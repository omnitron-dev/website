---
sidebar_position: 4
id: "zh-tw/frontend/netron/transports"
slug: "/zh-tw/docs/frontend/netron/transports"
title: "傳輸層"
description: "選擇 Netron 傳輸層、限制呼叫的生命週期，並觀察連線復原機制。"
locale: "zh-tw"
canonicalId: "frontend/netron/transports"
canonicalSha256: "31abc4a471d5b770"
---

# 傳輸層 {#transports}

選擇服務在您呼叫的 URL 所公開的傳輸層。閘道器可以在一個路徑提供 HTTP RPC，而在另一個路徑提供 WebSocket 升級。

| 用戶端 | 適用情境 | 傳輸層選擇 |
| --- | --- | --- |
| `createClient` / `NetronClient` | 與單一後端進行與框架無關的 RPC | 預設為 `http`，或明確指定 `websocket` |
| `HttpClient` | 具備驗證或自訂中介軟體的 HTTP RPC | HTTP |
| `WebSocketClient` | 二進位 RPC、伺服器啟動的任務與重新連線事件 | WebSocket |
| `createMultiBackendClient` | 具備各自端點與原則的多個後端 | 為每個後端設定 `http` 或 `websocket` |
| `NetronReactClient` | React 查詢、變更操作與事件訂閱 | `http`、`websocket` 或 React 專用的 `auto` |

## HTTP {#http}

請提供絕對基礎 URL。瀏覽器用戶端會附加 `/netron/invoke` 並傳送 JSON POST 請求。HTTP 的 `connect()` 僅會在本機初始化用戶端。若要檢查服務是否可連線，請呼叫允許的讀取操作或其就緒探測（readiness probe）。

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

`signal` 是本機控制狀態，絕不會成為網路傳輸承載（wire payload）的一部分。取消時會以 `signal.reason` 拒絕（reject）。呼叫的截止時間會**在 `PRE_REQUEST` 中介軟體之前**開始計算（中介軟體可縮短 `ctx.request.timeout`，但無法重設或延長計時），涵蓋範圍包括 `PRE_REQUEST`、WebSocket 探索、傳輸嘗試、輪詢退避（backoff）、回應主體解碼以及 `POST_RESPONSE` 中介軟體。即使回應標頭在截止時間前送達，在讀取回應主體的過程中仍可能發生逾時。在 `HttpClient` 上呼叫 `disconnect()`，或關閉／中斷連線 `WebSocketClient`，將會中止所有執行中及佇列中的呼叫，使其絕不會透過替代連線繼續執行。取消與截止時間到期皆不會觸發網路重試或驗證更新。中止呼叫端並不會復原（roll back）伺服器已接受的操作。

網路重試需要**同時**設定用戶端的 `http.retry: true` 與呼叫端的 `idempotent: true`。第二個選項是呼叫端對該操作的斷言，而非冪等性金鑰（idempotency key）或伺服器端去重保證。切勿僅因連線失敗未回傳結果，就對寫入操作設定此選項。當寫入操作必須重試時，請使用具備伺服器端重播語意的領域操作 ID。直接 HTTP 用戶端不會從方法名稱推斷此屬性。

針對固定的 RPC 端點，請在 `createClient` 上使用 `http.redirect`，或直接將 `redirect: 'error'` 傳遞給 `HttpClient`。如此一來，Fetch 會在將請求重播至另一個位址前拒絕重新導向，以保護發佈主體與自訂憑證標頭。在多後端情境下，請在需要此原則的後端上設定 `http.redirect`。省略此選項則會保留預設的 Fetch 重新導向行為。

服務查詢勾點（query hooks）會轉發查詢取消訊號。元件卸載（unmount）不會自動取消變更操作（mutation）：其在伺服器端的結果可能已經提交。

### HTTP 網路傳輸格式 {#http-wire-format}

直接瀏覽器傳輸層會將 JSON POST 至 `/netron/invoke`：

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

成功的回覆會包含相同的 `id`、`success: true` 與 `data`。失敗的呼叫則會包含 `success: false` 與結構化的 `error`。Titan 也可能在 RPC 准入前以 HTTP 傳輸錯誤拒絕請求。用戶端會區分此類拒絕與成功的 RPC 封套（envelope）。ID 不符、格式錯誤的封套，或夾帶 RPC 成功狀態的 HTTP 失敗都會遭到拒絕。應用程式承載仍需要各自的執行時期結構描述（runtime schemas）；TypeScript 回傳型別無法驗證透過網路接收的位元組。

## WebSocket {#websocket}

請使用二進位 Netron WebSocket 接聽器的 URL。在發出呼叫前請先 await `connect()`，它會等待 Netron 交握完成。若需使用連線事件、服務探索或伺服器啟動的任務處理函式，請使用直接用戶端。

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

服務探索會在已連線的伺服器上解析服務的網路傳輸定義 ID（wire definition ID）。此功能預設為停用（opt-in），請僅針對受信任的端點啟用；或者，您也可以直接提供已知的 `serviceDefinitions` 對照表。當服務合約有要求時，請使用 `socket.onTask(name, handler)` 註冊具名的伺服器啟動任務。`discoverServices()` 會將並行查詢與自動 `invoke()` 探索合併執行，而 `clearDiscoveredDefinitions()` 與重新連線則會中止待處理的查詢（延遲抵達的回覆會以 `ConnectionError` 拒絕）。若呼叫遇到過期定義錯誤（stale definition error），`WebSocketClient` 會清除快取的 `defId`，並**僅在 `options.idempotent === true` 時**於同一次呼叫中自動重新探索並重試；非冪等呼叫則會使快取定義失效並重新拋出錯誤。

唯有在 Netron 交握完成後，`isConnected()` 才會變為 `true` 並發出 `'connect'` 事件。Socket 接聽器會嚴格繫結至目前的 socket 執行個體，因此來自已淘汰／已關閉 socket 的回呼或任務回覆都會遭到忽略。

### 重新連線行為 {#reconnect-behaviour}

預設已啟用自動重新連線。基礎重試間隔為 1,000 毫秒，預設嘗試次數上限為 `Infinity`。一般重試採用含抖動（jitter）的指數退避（exponential backoff），在預設基礎值下上限為 30 秒。若伺服器以關閉碼 1012 宣告重啟，則會獲得 1–3 秒的初始抖動延遲。`reconnecting` 事件會公開實際的延遲時間。若耗盡有限的嘗試次數上限，狀態會設為 `failed` 並發出 `reconnect-failed` 事件。明確呼叫 `disconnect()` 則會結束重新連線迴圈。

已關閉的 socket 會拒絕其待處理的呼叫。對於中斷的寫入操作，請先檢查其已記錄的結果，再決定是否重新提交。對於事件，React 訂閱管理員會在重新連線後重新註冊已訂閱的名稱。請使用服務的游標（cursor）或取得新的快照（snapshot），以復原在斷線期間錯過的事件。

直接用戶端類別也可分別從 `@omnitron-dev/netron-browser/client/http` 與 `@omnitron-dev/netron-browser/client/websocket` 單獨匯入。

### 多分頁 WebSocket 領導者選舉 {#multi-tab-leader-election}

若要在同一瀏覽器設定檔的多個開啟分頁之間共用單一 WebSocket，請使用來自 `@omnitron-dev/netron-browser` 的 `createLeaderElection`（底層由 `createWebLocksAdapter` 與 `createBroadcastChannelAdapter` 支援，或在測試中可注入 `ILeaderLock` / `ILeaderChannel` 配接器；當 Web Locks 與 BroadcastChannel 皆不可用時會拋出 `LeaderElectionUnavailableError`）：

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

當領導者分頁關閉或呼叫 `dispose()` 時，瀏覽器會釋放 Web Lock，並自動將下一個等待中的分頁提升為領導者。

## React 傳輸層選擇 {#react-transport-selection}

對於僅支援 HTTP 的 API（包含位於 HTTP 閘道器後的 React 應用程式），請使用 `transport: 'http'`。對於僅支援 WebSocket 的服務，則請使用 `'websocket'`。

`NetronReactClient` 預設為 `'auto'`。在沒有瀏覽器 `window` 的環境下會選擇 HTTP。在瀏覽器中，它會先開啟 WebSocket、等待交握完成，接著再以相同設定的 URL 初始化 HTTP。呼叫時會優先使用已連線的 WebSocket，並在 socket 斷線期間改用已初始化的 HTTP 用戶端。若初始 WebSocket 連線失敗，`connect()` 會在 HTTP 初始化前拒絕。使用此模式時，請提供同時服務 WebSocket 升級與 HTTP RPC 路徑的絕對 HTTP(S) 基礎位址。若端點各自獨立，請分別明確設定每個後端。

## 連線狀態與指標 {#connection-state-and-metrics}

直接瀏覽器用戶端會公開 `getState()` 與 `getMetrics()`。連線狀態包含 `disconnected`、`connecting`、`connected`、`reconnecting` 與 `failed`。位於 `NetronProvider` 內的 React 元件可從 `useNetronConnection()` 讀取 `state`、`error` 與 `reconnect`。

```typescript
const { transport, state, requestsSent, responsesReceived, errors, avgLatency } =
  client.getMetrics();
```

這些計數器專屬於此用戶端。`avgLatency` 為選填項目，單位為毫秒。當個別讀取操作需要快取或去重時，請使用查詢快取或[流暢式 HTTP 介面](./browser.md#fluent-http-interface--caching-retry-circuit-breaking)。

## 延伸閱讀 {#see-also}

- [HTTP 與 WebSocket 用戶端](./browser.md)
- [驗證與 Cookie 傳輸](./auth.md)
- [React 訂閱](./react.md)
- [多後端路由](./multi-backend.md)
