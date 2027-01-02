---
sidebar_position: 4
id: "zh-tw/frontend/netron/transports"
slug: "/zh-tw/docs/frontend/netron/transports"
title: "傳輸方式"
description: "選擇 Netron 傳輸方式、限制呼叫的生命週期，並觀察連線復原狀態。"
locale: "zh-tw"
canonicalId: "frontend/netron/transports"
canonicalSha256: "04c16a36e3fcd684"
---

# 傳輸方式 {#transports}

請根據您所呼叫的 URL 上服務所公開的協定來選擇傳輸方式。閘道器可以在一個路徑提供 HTTP RPC，並在另一個路徑提供 WebSocket 升級。

| 用戶端 | 用途 | 傳輸選擇 |
| --- | --- | --- |
| `createClient` / `NetronClient` | 不限框架、連線至單一後端的 RPC | 預設為 `http`，或明確指定 `websocket` |
| `HttpClient` | 具備驗證或自訂中介軟體的 HTTP RPC | HTTP |
| `WebSocketClient` | 二進位 RPC、伺服器發起的任務與重新連線事件 | WebSocket |
| `createMultiBackendClient` | 具有獨立端點與原則的多個後端 | 為每個後端設定 `http` 或 `websocket` |
| `NetronReactClient` | React 查詢、變更操作與事件訂閱 | `http`、`websocket` 或 React 專屬的 `auto` |

## HTTP {#http}

請提供絕對基礎 URL。瀏覽器用戶端會附加 `/netron/invoke` 並傳送 JSON POST 請求。HTTP 的 `connect()` 只會在本機初始化用戶端。若要檢查服務是否可連線，請呼叫允許的讀取操作或其就緒探測（readiness probe）。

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

`signal` 屬於本機控制狀態，絕不會成為線路酬載（wire payload）的一部分。取消操作時會以 `signal.reason` 拒絕。呼叫期限（deadline）會在 **`PRE_REQUEST` 中介軟體之前**開始計算（中介軟體可以縮短 `ctx.request.timeout`，但無法重設或延長計時），涵蓋範圍包含 `PRE_REQUEST`、WebSocket 探索、傳輸嘗試、退避（backoff）、回應主體解碼以及 `POST_RESPONSE` 中介軟體。即使回應標頭在期限前送達，在讀取回應主體的過程中仍可能發生逾時。在 `HttpClient` 上呼叫 `disconnect()`，或關閉／中斷連線 `WebSocketClient`，都會中止所有作用中及佇列中的呼叫，使其絕不會在替代連線上恢復執行。取消呼叫與期限到期皆不會觸發網路重試或驗證重新整理。中止呼叫端並不會回復伺服器已經受理的操作。

網路重試需要**同時**設定用戶端的 `http.retry: true` 與呼叫端的 `idempotent: true`。第二個選項是呼叫端對該操作的斷言，而非冪等性金鑰或伺服器的去重保證。切勿僅因為連線失敗未收到回應，就對寫入操作設定此選項。當寫入操作必須重試時，請搭配具有伺服器端重播語意的領域操作 ID。直接使用的 HTTP 用戶端不會從方法名稱推斷此屬性。

對於固定的 RPC 端點，請在 `createClient` 上使用 `http.redirect`，或直接傳遞 `redirect: 'error'` 給 `HttpClient`。如此一來，Fetch 就會在將請求重播至另一個位址之前拒絕重新導向。這可以保護發布主體與自訂憑證標頭。若有多個後端，請在需要此原則的後端上設定 `http.redirect`。省略此選項將保留 Fetch 預設的重新導向行為。

服務查詢 Hook 會轉發查詢的取消訊號。元件卸載（unmount）不會自動取消變更操作（mutation）：其伺服器端結果可能已經提交。

### HTTP 線路格式 {#http-wire-format}

直接的瀏覽器傳輸層會將 JSON POST 至 `/netron/invoke`：

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

成功的回覆會包含相同的 `id`、`success: true` 與 `data`。失敗的呼叫則會包含 `success: false` 與結構化的 `error`。Titan 或上游閘道器也可能在進入 RPC 准入階段之前，以未關聯的 HTTP `429`/`503` 拒絕回應請求（不含 `id`/`data`/`result` 的 `{ success: false, error: { code, message, details? } }`，或 Titan 不含 `id`/`success`/`data`/`result` 的扁平結構 `error: true`），並將 `Retry-After` 保留為 `HttpRefusalError.retryAfterMs`。ID 不符、混雜或格式錯誤的封套，或是帶有 RPC 成功內容的 HTTP 失敗回應，都會被拒絕並拋出 `InvalidResponseError`。應用程式酬載仍需要各自的執行時期結構描述；TypeScript 回傳型別無法驗證透過網路接收的位元組資料。

## WebSocket {#websocket}

請使用二進位 Netron WebSocket 接聽器的 URL。在發出呼叫前請先 `await connect()`，它會等待 Netron 交握完成。若要處理連線事件、服務探索或伺服器發起的任務處理常式，請直接使用該用戶端。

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

服務探索會在已連線的伺服器上解析服務的線路定義 ID。此功能為選擇性啟用，請僅針對受信任的端點啟用。或者，您也可以直接提供已知的 `serviceDefinitions` 對照表。當服務合約要求時，請使用 `socket.onTask(name, handler)` 註冊具名的伺服器發起任務。`discoverServices()` 會將並行查詢與自動 `invoke()` 探索合併處理，而 `clearDiscoveryCache()` 與重新連線則會中止待處理的查詢（延遲抵達的回覆會以 `ConnectionError` 拒絕）。如果呼叫遇到過期定義錯誤，**僅當 `options.idempotent === true` 時**，`WebSocketClient` 才會清除快取的 `defId` 並在同一呼叫中自動重新探索與重試；非冪等呼叫只會使快取的定義失效並重新拋出錯誤。

`isConnected()` 僅在 Netron 交握完成後才會變為 `true` 並發出 `'connect'` 事件。Socket 接聽器嚴格繫結至目前的 Socket 執行個體，因此來自已汰換／已關閉 Socket 的回呼或任務回覆都會被忽略。

對於點對點 WebSocket 連線，`WebSocketPeer.connect()` 預設啟用 `netronHandshake: true`（在 `connectTimeout` 時間內處理文字或小型二進位 UTF-8 的 `{ type: 'id' }` / `{ type: 'client-id' }` 問候訊息；底層的 `WebSocketConnection` 預設將 `netronHandshake` 設為 `false`，在重新連線前會關閉任何處於 `CLOSING` 狀態的 Socket，並嚴格依據 `keepAlivePingId` 比對 keep-alive pong）。`WebSocketPeer` 會以 Titan 的位置陣列線路格式傳送 `set`、`get`、`call`、`query_interface` 與 `invalidate_cache`，將 `subscribe`/`unsubscribe`/傳入的 `emit` 任務委派給共用的 `RemoteSubscriptions`，並在呼叫 `invalidateDefinitionCache(pattern)` 或中斷連線時，同時清除定義快取與探索服務項目／別名。

### 重新連線行為 {#reconnect-behaviour}

自動重新連線預設為啟用狀態。基本重試間隔為 1,000 毫秒，預設嘗試次數上限為 `Infinity`。一般重試採用含隨機抖動（jitter）的指數退避演算法，在預設基準下上限為 30 秒。若伺服器以關閉碼 1012 宣告重新啟動，初始會取得 1–3 秒的隨機抖動延遲。`reconnecting` 事件會揭露實際的延遲時間。當有限的重試次數耗盡時，狀態會設為 `failed` 並發出 `reconnect-failed` 事件。明確呼叫 `disconnect()` 會結束重新連線迴圈。

已關閉的 Socket 會拒絕其待處理的呼叫。對於中斷的寫入操作，請先檢查其已記錄的結果，再決定是否重新送出。對於事件，React 訂閱管理員會在重新連線後重新註冊已訂閱的名稱。請使用服務的游標（cursor）或全新的快照來復原斷線期間錯過的事件。

直接用戶端類別也可以分別從 `@omnitron-dev/netron-browser/client/http` 與 `@omnitron-dev/netron-browser/client/websocket` 單獨匯入。

### 多分頁 WebSocket 領導者選舉 {#multi-tab-leader-election}

若要在單一瀏覽器設定檔的多個開啟分頁間維持一個共用的 WebSocket，請使用來自 `@omnitron-dev/netron-browser` 的 `createLeaderElection`（底層由 `createWebLocksAdapter` 與 `createBroadcastChannelAdapter` 支援，或在測試中注入 `ILeaderLock` / `ILeaderChannel` 配接器；當 Web Locks 與 BroadcastChannel 皆不存在時，除非您選擇啟用 `fallback: 'single-tab'`——它會以 `mode: 'single-tab'` 模式執行並透過本機微任務進行自我傳遞——否則會拋出 `LeaderElectionUnavailableError`）：

```typescript
import { createLeaderElection } from '@omnitron-dev/netron-browser';

export function startTabElection(userId: string, onOpen: () => void, onClose: () => void) {
  const election = createLeaderElection({
    lockName: `ws:${userId}`,
    channelName: `ws:${userId}:bus`,
    heartbeatIntervalMs: 5_000, // default 5000 ms; pass `heartbeatChannel` when supplying a custom `channel`
    fallback: 'single-tab',
  });

  election.onRoleChange((role) => {
    if (role === 'leader') onOpen();
    else onClose();
  });

  election.onLeaderStatusChange((status) => {
    console.debug('leader liveness:', status); // 'unknown' | 'alive' | 'stale' (after 3 missed intervals)
  });

  election.onMessage((data) => {
    console.debug('broadcast event', data);
  });

  return election;
}
```

該控制代碼會公開 `mode`（`'coordinated' | 'single-tab'`）與 `leaderStatus`（`LeaderStatus`：`'unknown' | 'alive' | 'stale'`），並使用獨立的心跳控制通道，以確保活躍度檢查絕不會搶佔 Web Lock 擁有權。在發生 `pagehide` 或文件 `freeze` 時，分頁會釋放其 Web Lock（中止任何排隊中的 `ILeaderLock.acquire(..., signal)`），並在隱藏或凍結期間暫停 `broadcast`/傳遞，之後於 `pageshow`/`resume` 時重新加入。當領導者分頁關閉或呼叫 `dispose()` 時，瀏覽器會釋放 Web Lock 並自動提升下一個等待中的分頁。

## React 傳輸方式選擇 {#react-transport-selection}

對於僅支援 HTTP 的 API（包含位於 HTTP 閘道器後方的 React 應用程式），請使用 `transport: 'http'`。對於僅支援 WebSocket 的服務，則請使用 `'websocket'`。

`NetronReactClient` 的預設值為 `'auto'`。在沒有瀏覽器 `window` 的環境下會選擇 HTTP。在瀏覽器中，它會先開啟 WebSocket、等待交握完成，然後使用相同的設定 URL 初始化 HTTP。呼叫會優先使用已連線的 WebSocket，並在 Socket 中斷時改用已初始化的 HTTP 用戶端。如果初始 WebSocket 連線失敗，`connect()` 會在 HTTP 初始化前拒絕。在此模式下，請提供一個同時服務 WebSocket 升級與 HTTP RPC 路徑的絕對 HTTP(S) 基礎 URL。若端點各自獨立，請分別明確設定每個後端。

## 連線狀態與指標 {#connection-state-and-metrics}

直接瀏覽器用戶端會公開 `getState()` 與 `getMetrics()`。連線狀態包含 `disconnected`、`connecting`、`connected`、`reconnecting` 與 `failed`。位於 `NetronProvider` 內的 React 元件可以從 `useNetronConnection()` 讀取 `state`、`error` 與 `reconnect`。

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
