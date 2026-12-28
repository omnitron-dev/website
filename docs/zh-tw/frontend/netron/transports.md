---
sidebar_position: 4
id: "zh-tw/frontend/netron/transports"
slug: "/zh-tw/docs/frontend/netron/transports"
title: "傳輸層"
description: "選擇 Netron 傳輸層、限制呼叫的生命週期，並觀察連線復原狀態。"
locale: "zh-tw"
canonicalId: "frontend/netron/transports"
canonicalSha256: "c1d29e861c45552e"
---

# 傳輸層 {#transports}

請選擇服務在您呼叫的 URL 所公開的傳輸層。閘道器可以在一個路徑上提供 HTTP RPC，而在另一個路徑上提供 WebSocket 升級。

| 用戶端 | 用途 | 傳輸層選擇 |
| --- | --- | --- |
| `createClient` / `NetronClient` | 跨框架的單一後端 RPC | 預設為 `http`，或明確指定 `websocket` |
| `HttpClient` | 具備驗證或自訂中介軟體的 HTTP RPC | HTTP |
| `WebSocketClient` | 二進位 RPC、伺服器發起的任務與重新連線事件 | WebSocket |
| `createMultiBackendClient` | 具備各自端點與策略的多個後端 | 為每個後端設定 `http` 或 `websocket` |
| `NetronReactClient` | React 查詢、變更與事件訂閱 | `http`、`websocket` 或 React 專用的 `auto` |

## HTTP {#http}

請提供絕對基礎 URL。瀏覽器用戶端會附加 `/netron/invoke` 並傳送 JSON POST。HTTP `connect()` 僅會在本機初始化用戶端。若要檢查服務是否可連線，請呼叫允許的讀取操作或其就緒探測（readiness probe）。

```typescript
import { createClient } from '@omnitron-dev/netron-browser';

const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  timeout: 10_000,
  headers: { 'X-Client': 'web/1.0' },
  http: { retry: true, maxRetries: 3, redirect: 'error' },
});
await client.connect();
```

### 呼叫生命週期與重播 {#invocation-lifetime-and-replay}

```typescript
const controller = new AbortController();
const result = await client.invoke('Catalog', 'list', [], {
  signal: controller.signal,
  timeout: 10_000,
  idempotent: true,
});
```

`signal` 是本機控制狀態，絕不會成為線路負載的一部分。取消操作會以 `signal.reason` 拒絕（reject）。期限（deadline）涵蓋傳輸嘗試、退避等待（backoff）、回應主體解碼以及回應中介軟體。即使標頭在期限前抵達，回應在讀取其主體時仍可能逾時。取消與期限屆滿不會觸發網路重試或驗證更新。中止呼叫端並不會回滾已被伺服器接受的操作。

網路重試需要**同時**設定用戶端 `http.retry: true` 與呼叫選項 `idempotent: true`。第二個選項是呼叫端對該操作的斷言，而非冪等性金鑰（idempotency key）或伺服器重複資料刪除保證。切勿僅因連線失敗未傳回回應，就為寫入操作設定此選項。當寫入操作必須重試時，請使用具備伺服器端重播語意的網域操作 ID。直接 HTTP 用戶端不會從方法名稱推斷此屬性。

對於固定的 RPC 端點，請在 `createClient` 上使用 `http.redirect`，或直接將 `redirect: 'error'` 傳遞給 `HttpClient`。
Fetch 接著會在將請求重播到另一個位址之前拒絕重新導向。
這能保護發佈主體與自訂憑證標頭。若有多個後端，請在需要此策略的後端上設定 `http.redirect`。省略此選項會保留預設的 Fetch 重新導向行為。

服務查詢 Hook 會轉發查詢取消訊號。元件卸載（unmount）不會自動取消變更（mutation）：其伺服器端結果可能已經提交。

### HTTP 線路格式 {#http-wire-format}

直接瀏覽器傳輸層會將 JSON POST 至 `/netron/invoke`：

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

成功的回覆會包含相同的 `id`、`success: true` 與 `data`。
失敗的呼叫會包含 `success: false` 與結構化的 `error`。Titan 也可能在 RPC 准許之前，以 HTTP 傳輸錯誤拒絕請求。用戶端會將該拒絕與成功的 RPC 封包區分開來。ID 不符、格式錯誤的封包，或帶有 RPC 成功的 HTTP 失敗都會遭到拒絕。應用程式負載仍需要各自的執行時期結構描述（schema）；TypeScript 回傳型別無法驗證透過網路接收的位元組。

## WebSocket {#websocket}

請使用二進位 Netron WebSocket 接聽程式的 URL。在發出呼叫前請先 await `connect()`，它會等待 Netron 交握完成。若需要連線事件、服務探索或伺服器發起的任務處理常式，請使用直接用戶端。

```typescript
import { WebSocketClient } from '@omnitron-dev/netron-browser';

const socket = new WebSocketClient({
  url: 'wss://api.example.com/rpc',
  enableServiceDiscovery: true,
  reconnect: true,
  reconnectInterval: 1_000,
  maxReconnectAttempts: 12,
});

socket.on('reconnecting', ({ attempt, delay, announced }) => {
  console.info(announced ? 'Server restarting' : 'Connection lost', { attempt, delay });
});
await socket.connect();
try {
  const items = await socket.invoke('Catalog@1.0.0', 'list', []);
  console.info(items);
} finally {
  await socket.disconnect();
}
```

服務探索會在已連線的伺服器上解析服務的線路定義 ID。這是選擇性啟用（opt-in）的功能，請僅對受信任的端點啟用。或者，您也可以提供已知的 `serviceDefinitions` 對應表。當服務合約要求時，請使用 `socket.onTask(name, handler)` 註冊具名的伺服器發起任務。

### 重新連線行為 {#reconnect-behaviour}

系統預設啟用自動重新連線。基礎重試間隔為 1,000 毫秒，預設嘗試次數上限為 `Infinity`。一般重試會使用帶有隨機抖動（jitter）的指數退避（exponential backoff），在預設基礎下上限為 30 秒。由關閉代碼 1012 宣告的伺服器重新啟動，會獲得 1–3 秒的初始隨機抖動延遲。`reconnecting` 事件會公開實際的延遲時間。當耗盡有限的重試上限時，狀態會設為 `failed` 並發出 `reconnect-failed` 事件。明確呼叫 `disconnect()` 會結束重新連線迴圈。

已關閉的 Socket 會拒絕其擱置中的呼叫。對於中斷的寫入操作，請在重新提交前先檢查其已記錄的結果。至於事件，React 訂閱管理員會在重新連線後重新註冊已訂閱的名稱。請使用服務的游標（cursor）或全新快照來復原斷線期間遺漏的事件。

直接用戶端類別也可個別從 `@omnitron-dev/netron-browser/client/http` 與 `@omnitron-dev/netron-browser/client/websocket` 匯入。

### 多分頁 WebSocket 領導者選舉 {#multi-tab-leader-election}

若要在多個開啟的分頁之間為每個瀏覽器設定檔維持單一共享 WebSocket，請使用來自 `@omnitron-dev/netron-browser` 的 `createLeaderElection`（底層由 `createWebLocksAdapter` 與 `createBroadcastChannelAdapter` 支援，或在測試中注入 `ILeaderLock` / `ILeaderChannel` 配接器；當 Web Locks 與 BroadcastChannel 皆不存在時，會擲出 `LeaderElectionUnavailableError`）：

```typescript
import { createLeaderElection } from '@omnitron-dev/netron-browser';

export function startTabElection(userId: string, onOpen: () => void, onClose: () => void) {
  const election = createLeaderElection({
    lockName: `ws:${userId}`,
    channelName: `ws:${userId}:bus`,
  });

  election.onRoleChange((role) => {
    if (role === 'leader') onOpen();
    else onClose();
  });

  election.onMessage((data) => {
    console.debug('broadcast event', data);
  });

  return election;
}
```

當領導者分頁關閉或呼叫 `dispose()` 時，瀏覽器會釋放 Web Lock 並自動提升下一個等待中的分頁。

## React 傳輸層選擇 {#react-transport-selection}

對於僅支援 HTTP 的 API（包含位於 HTTP 閘道器後的 React 應用程式），請使用 `transport: 'http'`。對於僅支援 WebSocket 的服務，請使用 `'websocket'`。

`NetronReactClient` 預設為 `'auto'`。在沒有瀏覽器 `window` 的環境下，它會選擇 HTTP。在瀏覽器中，它會先開啟 WebSocket、等待交握完成，然後使用相同設定的 URL 初始化 HTTP。呼叫會優先使用已連線的 WebSocket，並在 Socket 中斷時使用已初始化的 HTTP 用戶端。如果初始 WebSocket 連線失敗，`connect()` 會在 HTTP 初始化之前拒絕。在此模式下，請提供同時提供 WebSocket 升級與 HTTP RPC 路徑的絕對 HTTP(S) 基礎位址。若為分開的端點，請明確設定每個後端。

## 連線狀態與指標 {#connection-state-and-metrics}

直接瀏覽器用戶端會公開 `getState()` 與 `getMetrics()`。
連線狀態包含 `disconnected`、`connecting`、`connected`、`reconnecting` 與 `failed`。位於 `NetronProvider` 內的 React 元件可以從 `useNetronConnection()` 讀取 `state`、`error` 與 `reconnect`。

```typescript
const { transport, state, requestsSent, responsesReceived, errors, avgLatency } =
  client.getMetrics();
```

這些計數器屬於此用戶端。`avgLatency` 為選填項目，並以毫秒為單位計算。當個別讀取操作需要快取或重複資料刪除時，請使用查詢快取或[流暢的 HTTP 介面](./browser.md#fluent-http-interface--caching-retry-circuit-breaking)。

## 延伸閱讀 {#see-also}

- [HTTP 與 WebSocket 用戶端](./browser.md)
- [驗證與 Cookie 傳輸層](./auth.md)
- [React 訂閱](./react.md)
- [多後端路由](./multi-backend.md)
