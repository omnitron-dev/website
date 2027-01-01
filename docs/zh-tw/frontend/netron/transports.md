---
sidebar_position: 4
id: "zh-tw/frontend/netron/transports"
slug: "/zh-tw/docs/frontend/netron/transports"
title: "傳輸方式"
description: "選擇 Netron 傳輸方式、限制呼叫的生命週期，並觀察連線復原狀態。"
locale: "zh-tw"
canonicalId: "frontend/netron/transports"
canonicalSha256: "4ff3413f5424bbb7"
---

# 傳輸方式 {#transports}

請選擇服務在您呼叫的 URL 上所開放的傳輸方式。閘道器可以在一個路徑提供 HTTP RPC，並在另一個路徑提供 WebSocket 升級連線。

| 客戶端 | 適用情境 | 傳輸方式選擇 |
| --- | --- | --- |
| `createClient` / `NetronClient` | 獨立於框架的單一後端 RPC | 預設為 `http`，或明確指定 `websocket` |
| `HttpClient` | 具備驗證或自訂中介軟體的 HTTP RPC | HTTP |
| `WebSocketClient` | 二進位 RPC、伺服器發起的任務與重新連線事件 | WebSocket |
| `createMultiBackendClient` | 具有各自端點與原則的多個後端 | 為每個後端設定 `http` 或 `websocket` |
| `NetronReactClient` | React 查詢、變更操作與事件訂閱 | `http`、`websocket` 或 React 專用的 `auto` |

## HTTP {#http}

請提供絕對的基底 URL。瀏覽器客戶端會附加 `/netron/invoke` 並傳送 JSON POST 請求。HTTP `connect()` 會在本地初始化客戶端。若要檢查服務是否可連線，請呼叫允許的讀取操作或其就緒探測（readiness probe）。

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

`signal` 是本地控制狀態，絕不會成為線上酬載的一部分。取消時會以 `signal.reason` 拒絕（reject）。呼叫的截止時間（deadline）會在 **`PRE_REQUEST` 中介軟體之前**開始計算（中介軟體可縮短 `ctx.request.timeout`，但無法重設或延長計時），並涵蓋 `PRE_REQUEST`、WebSocket 探索、傳輸嘗試、退避（backoff）、回應主體解碼以及 `POST_RESPONSE` 中介軟體。即使回應標頭在截止時間前抵達，在讀取回應主體的過程中仍可能逾時。對 `HttpClient` 呼叫 `disconnect()`，或關閉／中斷連線 `WebSocketClient`，會中止所有進行中與排隊中的呼叫，使其永遠不會在替代連線上恢復執行。取消與截止時間到期都不會觸發網路重試或驗證重新整理。中止呼叫端並不會復原（roll back）伺服器已接受的操作。

網路重試需要**同時**設定客戶端的 `http.retry: true` 與呼叫端的 `idempotent: true`。第二個選項是呼叫端對該操作的斷言，而非冪等金鑰或伺服器的重複消除保證。請勿僅因連線失敗而未收到回應，就為寫入操作設定此選項。當寫入操作必須重試時，請使用具備伺服器端重播語意的領域操作 ID。直接 HTTP 客戶端不會從方法名稱推斷此屬性。

對於固定的 RPC 端點，請在 `createClient` 上使用 `http.redirect`，或直接將 `redirect: 'error'` 傳遞給 `HttpClient`。如此一來，Fetch 會在將請求重播到另一個位址之前拒絕重新導向，藉此保護發布主體與自訂憑證標頭。在多後端架構中，請在需要此原則的後端上設定 `http.redirect`。省略此選項則會保留預設的 Fetch 重新導向行為。

服務查詢（query）hook 會轉送查詢取消訊號。元件卸載（unmount）不會自動取消變更操作（mutation）：其伺服器端結果可能已經認可（committed）。

### HTTP 連線格式 {#http-wire-format}

直接瀏覽器傳輸會將 JSON POST 至 `/netron/invoke`：

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

成功的回覆包含相同的 `id`、`success: true` 與 `data`。失敗的呼叫包含 `success: false` 與結構化的 `error`。Titan 或上游閘道器也可能在 RPC 准入前以無關聯的 HTTP `429`/`503` 拒絕回應來駁回請求（不含 `id`/`data`/`result` 的 `{ success: false, error: { code, message, details? } }`，或 Titan 不含 `id`/`success`/`data`/`result` 的扁平 `error: true`），並將 `Retry-After` 保留為 `HttpRefusalError.retryAfterMs`。ID 不相符、混合或格式錯誤的封裝（envelope），或是夾帶 RPC 成功的 HTTP 失敗，皆會以 `InvalidResponseError` 拒絕。應用程式酬載仍需要各自建立執行時期綱要（runtime schema）；TypeScript 回傳型別無法驗證透過網路接收的位元組。

## WebSocket {#websocket}

請使用二進位 Netron WebSocket 接聽器的 URL。發出呼叫前請先 await `connect()`，該方法會等待 Netron 交握完成。若需處理連線事件、服務探索或伺服器發起的任務處理常式，請使用直接客戶端。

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

服務探索會在已連線的伺服器上解析服務的連線定義 ID。此功能為選擇性啟用，請僅針對受信任的端點啟用；或者，您也可以提供已知的 `serviceDefinitions` 對應表。當服務合約有需要時，請使用 `socket.onTask(name, handler)` 註冊具名的伺服器發起任務。`discoverServices()` 會將並行查詢與自動 `invoke()` 探索合併處理，而 `clearDiscoveredDefinitions()` 與重新連線則會淘汰擱置中的查詢（延遲抵達的回覆會以 `ConnectionError` 拒絕）。如果呼叫遇到過期定義錯誤，`WebSocketClient` 會清除快取的 `defId`，並**僅在 `options.idempotent === true` 時**於同一次呼叫中自動重新探索並重試；非冪等呼叫則會使快取定義失效並重新擲回錯誤。

只有在 Netron 交握完成後，`isConnected()` 才會變為 `true` 並發出 `'connect'` 事件。Socket 接聽器會嚴格繫結至目前的 socket 執行個體，因此來自已淘汰或已關閉 socket 的回呼或任務回覆都會被忽略。

針對點對點 WebSocket 連線，`WebSocketPeer.connect()` 預設會啟用 `netronHandshake: true`（在 `connectTimeout` 內涵蓋文字或小型二進位 UTF-8 `{ type: 'id' }` / `{ type: 'client-id' }` 問候訊息；底層的 `WebSocketConnection` 預設將 `netronHandshake` 設為 `false`，會在重新連線前關閉任何處於 `CLOSING` 狀態的 socket，並嚴格依據 `keepAlivePingId` 配對 keep-alive pong）。`WebSocketPeer` 會以 Titan 的位置陣列連線格式傳送 `set`、`get`、`call`、`query_interface` 與 `invalidate_cache`，將 `subscribe`/`unsubscribe`/傳入的 `emit` 任務委派給共用的 `RemoteSubscriptions`，並在呼叫 `invalidateDefinitionCache(pattern)` 或中斷連線時，同時逐出定義快取與探索服務項目／別名。

### 重新連線行為 {#reconnect-behaviour}

預設已啟用自動重新連線。基礎重試間隔為 1,000 毫秒，預設嘗試次數上限為 `Infinity`。一般重試採用含隨機抖動（jitter）的指數退避，使用預設基礎間隔時上限為 30 秒。由關閉代碼 1012 宣告的伺服器重新啟動，會獲得 1–3 秒的初始抖動延遲。`reconnecting` 事件會公開實際的延遲時間。當有限的重試次數耗盡時，狀態會設為 `failed` 並發出 `reconnect-failed` 事件。明確呼叫 `disconnect()` 則會結束重新連線迴圈。

已關閉的 socket 會拒絕其擱置中的呼叫。對於中斷的寫入操作，請先檢查其已記錄的結果，再決定是否重新送出。對於事件，React 訂閱管理員會在重新連線後重新註冊已訂閱的名稱。請使用服務的游標（cursor）或取得新的快照（snapshot）來復原斷線期間錯過的事件。

直接客戶端類別也可以分別從 `@omnitron-dev/netron-browser/client/http` 與 `@omnitron-dev/netron-browser/client/websocket` 單獨匯入。

### 多分頁 WebSocket 領導者選舉 {#multi-tab-leader-election}

若要在多個開啟的分頁之間為每個瀏覽器設定檔維護一條共用的 WebSocket 連線，請使用來自 `@omnitron-dev/netron-browser` 的 `createLeaderElection`（底層由 `createWebLocksAdapter` 與 `createBroadcastChannelAdapter` 支援，或在測試中可注入 `ILeaderLock` / `ILeaderChannel` 配接器；當 Web Locks 與 BroadcastChannel 皆不存在時會擲回 `LeaderElectionUnavailableError`，除非您選擇啟用 `fallback: 'single-tab'`，此時會以 `mode: 'single-tab'` 搭配本地微任務自我傳遞來執行）：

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

此控制代碼（handle）會公開 `mode`（`'coordinated' | 'single-tab'`）與 `leaderStatus`（`LeaderStatus`：`'unknown' | 'alive' | 'stale'`），並使用獨立的心跳控制通道，使活躍度檢查永遠不會搶佔 Web Lock 擁有權。在發生 `pagehide` 或文件 `freeze` 時，分頁會釋放其 Web Lock（中止任何排隊中的 `ILeaderLock.acquire(..., signal)`）、在隱藏或凍結期間暫停 `broadcast`／傳遞，並在 `pageshow`/`resume` 時重新加入。當領導者分頁關閉或呼叫 `dispose()` 時，瀏覽器會釋放 Web Lock 並自動提升下一個等待中的分頁。

## React 傳輸方式選擇 {#react-transport-selection}

對於僅支援 HTTP 的 API（包含位於 HTTP 閘道器後方的 React 應用程式），請使用 `transport: 'http'`。對於僅支援 WebSocket 的服務，請使用 `'websocket'`。

`NetronReactClient` 預設為 `'auto'`。在沒有瀏覽器 `window` 的環境下會選擇 HTTP。在瀏覽器中，它會先開啟 WebSocket、等待交握完成，再以相同的設定 URL 初始化 HTTP。呼叫時會優先使用已連線的 WebSocket，並在 socket 中斷時改用已初始化的 HTTP 客戶端。若初始 WebSocket 連線失敗，`connect()` 會在 HTTP 初始化之前拒絕。使用此模式時，請提供一個同時服務 WebSocket 升級與 HTTP RPC 路徑的絕對 HTTP(S) 基底 URL。若為分離的端點，請為每個後端明確進行設定。

## 連線狀態與指標 {#connection-state-and-metrics}

直接瀏覽器客戶端會公開 `getState()` 與 `getMetrics()`。連線狀態包含 `disconnected`、`connecting`、`connected`、`reconnecting` 與 `failed`。位於 `NetronProvider` 內的 React 元件可以從 `useNetronConnection()` 讀取 `state`、`error` 與 `reconnect`。

```typescript
const { transport, state, requestsSent, responsesReceived, errors, avgLatency } =
  client.getMetrics();
```

這些計數器屬於此客戶端。`avgLatency` 為選填，單位為毫秒。當個別讀取需要快取或重複消除時，請使用查詢快取或[流暢 HTTP 介面](./browser.md#fluent-http-interface--caching-retry-circuit-breaking)。

## 延伸閱讀 {#see-also}

- [HTTP 與 WebSocket 客戶端](./browser.md)
- [驗證與 Cookie 傳輸](./auth.md)
- [React 訂閱](./react.md)
- [多後端路由](./multi-backend.md)
