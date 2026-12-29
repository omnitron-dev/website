---
id: "zh-tw/frontend/prism/http"
slug: "/zh-tw/docs/frontend/prism/http"
title: "HTTP 用戶端"
description: "具型別的 REST 請求、取消機制、攔截器與明確的重試設定。"
locale: "zh-tw"
canonicalId: "frontend/prism/http"
canonicalSha256: "3623bf3da928200c"
---

# HTTP 用戶端 {#http-client}

`@omnitron-dev/prism/http` 提供 `createHttpClient` 與共用的 `http` 執行個體，用於一般的 HTTP API。它獨立於 Netron RPC 用戶端之外。REST 端點與下載作業請使用此模組；具名 RPC 服務則請使用 [Prism 的 Netron 繫結](./index.md#netron-integration--omnitron-devprismnetron)。

## 發起請求 {#make-a-request}

```typescript
import { createHttpClient } from '@omnitron-dev/prism/http';

const api = createHttpClient({
  baseUrl: '/api',
  timeout: 10_000,
  retry: { maxRetries: 0 },
});

interface Profile { id: string; displayName: string }
const response = await api.get<Profile>('/profile');
console.log(response.data.displayName, response.status);
```

回傳結果為 `HttpResponse<T>`，包含 `data`、`status`、`statusText`、`headers`（已正規化為小寫鍵名）與原始 `config`。泛型僅描述預期的負載型別，不會在執行時期驗證 JSON。請於應用程式邊界驗證未受信任的負載。

請求的 `data` 一律透過 `JSON.stringify` 序列化——`FormData`、`Blob`、`URLSearchParams` 與原始字串主體不會原封不動地傳遞（多部分上傳或二進位請求主體請使用原生 `fetch`）。自動檢查 `Content-Type: application/json` 時會測試小寫的 `headers['content-type']`。當 `responseType` 為 `'json'` 時，非 JSON 的回應主體會安靜地以 `data: null` 解析完成，而不會擲出錯誤。

## 請求介面 {#request-surface}

| 方法 | 參數 |
| --- | --- |
| `get`, `delete`, `head`, `options` | URL 與選用的請求設定 |
| `post`, `put`, `patch` | URL、主體與選用的請求設定 |
| `request` | 完整的 `HttpRequestConfig` |
| `extend` | 建立另一個具有合併設定的用戶端 |
| `getConfig` | 讀取目前的用戶端設定 |

`createHttpClient` 接受 `baseUrl`、`headers`、`timeout`（預設 `30_000` 毫秒）、`retry`、`withCredentials`（預設 `false`，對應至 `credentials: 'same-origin'`），以及初始的 `requestInterceptors`、`responseInterceptors` 與 `errorInterceptors`。單次請求設定（`HttpRequestConfig`）額外提供用於查詢參數的 `params`、`headers`、`responseType`（`json`、`text`、`blob` 或 `arraybuffer`）、`rawResponse`（略過回應解析），以及 `tags`（呼叫端中繼資料）。每當 `withCredentials: true` 跨來源請求時，請設定伺服器的 CORS 與 CSRF 原則。`extend()` 會為父用戶端目前的攔截器建立快照並淺層合併 `headers`（不會深層合併巢狀的 `retry` 選項）。

## 在釋放時取消作業 {#cancel-work-on-disposal}

```typescript
const controller = new AbortController();
const pending = api.get('/reports', { signal: controller.signal });
// On navigation or component cleanup:
controller.abort();
try {
  await pending;
} catch (error) {
  // Distinguish cancellation from an actionable request failure.
}
```

`HttpError` 是 TypeScript 介面而非執行時期類別（請使用 `err instanceof Error && err.name === 'HttpError'` 縮小攔截到的值範圍），其公開選用的 `status`、`statusText`、`data`、`headers`、`cancelled` 與 `timeout` 欄位，以及請求 `config`。網路失敗時可能沒有 HTTP 狀態碼。讀取這些屬性前請先縮小攔截到的值型別。

## 攔截器與重試 {#interceptors-and-retries}

`addRequestInterceptor`、`addResponseInterceptor` 與 `addErrorInterceptor` 會回傳移除函式。長期使用的攔截器請只安裝一次；暫時性的攔截器則在其擁有者被釋放時移除。請求攔截器會在每次重試嘗試時重新執行；錯誤攔截器僅會在所有重試耗盡後執行，且一律會重新擲出錯誤（無法以復原回應替代）。

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

重試設定接受 `maxRetries`（預設 `0`）、`retryDelay`（預設指數退避 `Math.min(1000 * 2 ** attempt, 30_000)` 毫秒）與 `retryCondition(error, attempt)`（預設重試網路錯誤、`5xx` 與 `429`，但絕不重試已取消或逾時的請求）。預設請求 `timeout` 為 `30_000` 毫秒。請針對具體操作明確設定重試原則：重播付款或建立資源的請求可能會重複產生副作用。必須具備冪等鍵（idempotency key）與伺服器支援後，這類請求才能安全重試。

此用戶端僅提供傳輸機制，並非 React 快取。若需處理 Netron 伺服器狀態，請使用 [Netron 查詢 Hook](../netron/react.md)；若為 REST API，則由取用端應用程式自行管理快取與失效機制。
