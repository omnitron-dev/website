---
sidebar_position: 4
id: "zh-tw/frontend/netron/transports"
slug: "/zh-tw/docs/frontend/netron/transports"
title: "傳輸方式"
description: "選擇 Netron 傳輸方式、限制呼叫的生命週期，並觀察連線復原狀態。"
locale: "zh-tw"
canonicalId: "frontend/netron/transports"
canonicalSha256: "9c09021dbb39c9a8"
---

# 傳輸方式 {#transports}

請選擇您所呼叫的 URL 上服務所公開的傳輸方式。閘道器可在一個路徑提供 HTTP RPC，並在另一個路徑提供 WebSocket 升級。

| 用戶端 | 用途 | 傳輸方式選擇 |
| --- | --- | --- |
| `createClient` / `NetronClient` | 與單一後端進行無關框架的 RPC | 預設為 `http`，或明確指定 `websocket` |
| `HttpClient` | 搭配驗證或自訂中介軟體的 HTTP RPC | HTTP |
| `WebSocketClient` | 二進位 RPC、伺服器發起的任務與重新連線事件 | WebSocket |
| `createMultiBackendClient` | 具有獨立端點與原則的多個後端 | 為每個後端設定 `http` 或 `websocket` |
| `NetronReactClient` | React 查詢、變更與事件訂閱 | `http`、`websocket` 或 React 專用的 `auto` |

## HTTP {#http}

請提供絕對基礎 URL。瀏覽器用戶端會附加 `/netron/invoke` 並傳送 JSON POST 請求。HTTP 的 `connect()` 會在本地端初始化用戶端。若要檢查服務是否可連線，請呼叫允許的讀取操作或其就緒探針（readiness probe）。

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

`signal` 是本地控制狀態，絕對不會成為線路酬載的一部分。取消操作會以 `signal.reason` 拒絕。期限涵蓋傳輸嘗試、退避、回應主體解碼以及回應中介軟體。即使標頭在期限前送達，回應仍可能在讀取主體時逾時。取消與期限到期不會觸發網路重試或驗證重新整理。中止呼叫端並不會回溯伺服器已經接受的操作。

網路重試需要**同時**設定用戶端的 `http.retry: true` 與呼叫的 `idempotent: true`。第二個選項是呼叫端對該操作的斷言，而非冪等性金鑰或伺服器重複資料刪除保證。切勿僅因連線失敗未傳回回應，就對寫入操作設定該選項。當寫入操作必須重試時，請使用具備伺服器端重播語意的領域操作 ID。直接 HTTP 用戶端不會從方法名稱推斷此屬性。

針對固定的 RPC 端點，請在 `createClient` 上使用 `http.redirect`，或直接將 `redirect: 'error'` 傳遞給 `HttpClient`。這樣 Fetch 就會在將請求重播至另一個位址前拒絕重新導向。這能保護發佈主體與自訂憑證標頭。若有多個後端，請在需要此原則的後端上設定 `http.redirect`。省略此選項將會保留預設的 Fetch 重新導向行為。

服務查詢勾點會轉發查詢取消訊號。元件卸載不會自動取消變更：其伺服器端結果可能已經提交。

### HTTP 線路格式 {#http-wire-format}

直接瀏覽器傳輸層會將 JSON POST 至 `/netron/invoke`：

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

成功的回覆會包含相同的 `id`、`success: true` 與 `data`。失敗的呼叫則會包含 `success: false` 與結構化的 `error`。Titan 也可能在 RPC 准入前以 HTTP 傳輸錯誤拒絕請求。用戶端會區分該拒絕回應與成功的 RPC 封裝。ID 不符、格式錯誤的封裝或帶有 RPC 成功的 HTTP 失敗都會被拒絕。應用程式酬載仍然需要各自的執行時期結構描述；TypeScript 回傳型別無法驗證透過網路接收的位元組。

## WebSocket {#websocket}

請使用二進位 Netron WebSocket 接聽器的 URL。在發出呼叫前請先 `await connect()`，它會等待 Netron 交握完成。請使用直接用戶端來處理連線事件、服務探索或伺服器發起的任務處理常式。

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

服務探索會在已連線的伺服器上解析服務的線路定義 ID。此功能為選擇性啟用，請僅針對受信任的端點啟用。或者，您也可以提供已知的 `serviceDefinitions` 對照表。當服務合約有要求時，請使用 `socket.onTask(name, handler)` 註冊具名的伺服器發起任務。

### 重新連線行為 {#reconnect-behaviour}

預設會啟用自動重新連線。基礎重試間隔為 1,000 毫秒，預設嘗試次數上限為 `Infinity`。一般重試會採用帶有抖動的指數退避，使用預設基礎值時上限為 30 秒。由關閉代碼 1012 宣告的伺服器重新啟動，會獲得 1–3 秒的初始抖動延遲。`reconnecting` 事件會公開實際的延遲時間。當耗盡有限的嘗試次數上限時，狀態會設為 `failed` 並發出 `reconnect-failed` 事件。明確呼叫 `disconnect()` 則會結束重新連線迴圈。

關閉的 Socket 會拒絕其待處理的呼叫。對於中斷的寫入操作，請在重新提交前檢查其記錄的結果。對於事件，React 訂閱管理員會在重新連線後重新註冊已訂閱的名稱。請使用服務的游標或全新的快照來復原斷線期間遺漏的事件。

## React 傳輸方式選擇 {#react-transport-selection}

對於僅支援 HTTP 的 API（包含位於 HTTP 閘道器後方的 React 應用程式），請使用 `transport: 'http'`。對於僅支援 WebSocket 的服務，請使用 `'websocket'`。

`NetronReactClient` 預設為 `'auto'`。在沒有瀏覽器 `window` 時，它會選擇 HTTP。在瀏覽器中，它會先開啟 WebSocket、等待交握完成，然後使用相同的設定 URL 初始化 HTTP。呼叫會優先使用已連線的 WebSocket，並在 Socket 中斷時使用已初始化的 HTTP 用戶端。若初始 WebSocket 連線失敗，`connect()` 會在 HTTP 初始化之前拒絕。針對此模式，請提供同時提供 WebSocket 升級與 HTTP RPC 路徑的絕對 HTTP(S) 基礎 URL。若端點各自獨立，請明確設定每個後端。

## 連線狀態與指標 {#connection-state-and-metrics}

直接瀏覽器用戶端會公開 `getState()` 與 `getMetrics()`。連線狀態包含 `disconnected`、`connecting`、`connected`、`reconnecting` 與 `failed`。位於 `NetronProvider` 內的 React 元件可從 `useNetronConnection()` 讀取 `state`、`error` 與 `reconnect`。

```typescript
const { transport, state, requestsSent, responsesReceived, errors, avgLatency } =
  client.getMetrics();
```

這些計數器屬於此用戶端。`avgLatency` 為選填項目，單位為毫秒。當個別讀取需要快取或重複資料刪除時，請使用查詢快取或[流暢 HTTP 介面](./browser.md#fluent-http-interface--caching-retry-circuit-breaking)。

## 延伸閱讀 {#see-also}

- [HTTP 與 WebSocket 用戶端](./browser.md)
- [驗證與 Cookie 傳輸](./auth.md)
- [React 訂閱](./react.md)
- [多後端路由](./multi-backend.md)
