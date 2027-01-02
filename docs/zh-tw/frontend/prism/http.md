---
id: "zh-tw/frontend/prism/http"
slug: "/zh-tw/docs/frontend/prism/http"
title: "HTTP 用戶端"
description: "具備型別定義的 REST 請求、取消機制、攔截器與明確重試機制。"
locale: "zh-tw"
canonicalId: "frontend/prism/http"
canonicalSha256: "6dc484fe8bca384d"
---

# HTTP 用戶端 {#http-client}

`@omnitron-dev/prism/http` 為一般 HTTP API 提供 `createHttpClient` 與共用的 `http`
執行個體。它與 Netron RPC 用戶端相互獨立。REST 端點與下載操作請使用此模組；具名
RPC 服務請使用
[Prism 的 Netron 繫結](./index.md#netron-integration--omnitron-devprismnetron)。

## 發送請求 {#make-a-request}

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

回傳結果為 `HttpResponse<T>`，包含 `data`、`status`、`statusText`、
`headers`（鍵名已正規化為小寫）以及原始的 `config`。泛型參數僅用於描述預期的酬載型別，
不會在執行時期驗證 JSON。請在應用程式邊界驗證不受信任的酬載。

請求的 `data` 一律透過 `JSON.stringify` 進行序列化——`FormData`、`Blob`、
`URLSearchParams` 與原始字串主體不會直接原封不動傳遞（multipart 上傳或二進位請求主體請改用原生 `fetch`）。
自動檢查 `Content-Type: application/json` 時會比對小寫的 `headers['content-type']`。
當 `responseType` 為 `'json'` 時，若遇到無法讀取或非 JSON 格式的回應主體，
現在會拒絕並擲出帶有 HTTP 狀態碼的 `HttpError`（絕不會靜默回傳 `data: null`，也絕不會重播 2xx 回應）。

## 請求介面 {#request-surface}

| 方法 | 參數 |
| --- | --- |
| `get`、`delete`、`head`、`options` | URL 與選用的請求組態 |
| `post`、`put`、`patch` | URL、請求主體與選用的請求組態 |
| `request` | 完整的 `HttpRequestConfig` |
| `extend` | 使用合併後的組態建立另一個用戶端 |
| `getConfig` | 讀取目前的用戶端組態 |

`createHttpClient` 接受 `baseUrl`、`headers`、`timeout`（預設為 `30_000` 毫秒）、
`retry`、`withCredentials`（預設為 `false`，對應至 `credentials: 'same-origin'`），
以及初始的 `requestInterceptors`、`responseInterceptors` 與 `errorInterceptors`。
個別請求的組態（`HttpRequestConfig`）額外提供用於查詢參數的 `params`、
`headers`、`responseType`（`json`、`text`、`blob` 或 `arraybuffer`）、
`rawResponse`（略過回應解析），以及 `tags`（呼叫端中繼資料）。每當 `withCredentials: true`
用於跨來源請求時，請設定伺服器的 CORS 與 CSRF 原則。`extend()` 會擷取父層用戶端目前的攔截器快照並淺層合併
`headers`（不會深層合併巢狀的 `retry` 選項）。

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

`HttpError` 是一個 TypeScript 介面而非執行時期類別（請使用
`err instanceof Error && err.name === 'HttpError'` 來限縮擷取到的錯誤值），
它公開了選用的 `status`、`statusText`、`data`、`headers`、`cancelled` 與 `timeout`
欄位，以及請求的 `config`。`timeout` 套用於單次嘗試（涵蓋 `fetch` 與回應主體讀取，並在進入重試退避等待前清除），
而 `signal` 則在回應主體讀取與重試退避等待期間持續有效。網路連線失敗可能沒有 HTTP 狀態碼。
請在讀取這些屬性前先限縮擷取到的錯誤值型別。

## 攔截器與重試 {#interceptors-and-retries}

`addRequestInterceptor`、`addResponseInterceptor` 與 `addErrorInterceptor`
會回傳移除函式。長期有效的攔截器僅需安裝一次；暫時性的攔截器則應在其擁有者釋放時予以移除。
請求攔截器會在每次重試嘗試時重新執行；錯誤攔截器只會在所有重試次數耗盡後才執行，
且必定會重新擲出錯誤（無法替代為復原回應）。

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

重試組態接受 `maxRetries`（預設為 `0`）、`retryDelay`
（預設為指數退避 `Math.min(1000 * 2 ** attempt, 30_000)` 毫秒）以及
`retryCondition(error, attempt)`。啟用重試時，預設的
`retryCondition` 針對網路錯誤、`5xx` 與 `429` **僅會重試安全的 HTTP 方法（`GET`、`HEAD`、`OPTIONS`）**
（絕不會重試已取消或逾時的請求、2xx 回應主體解析失敗，或回應攔截器失敗）。
寫入操作（`POST`、`PUT`、`PATCH`、`DELETE`）必須由呼叫端明確提供 `retryCondition`
並具備伺服器端冪等性支援，才能安全地重播請求。預設的請求 `timeout` 為 `30_000` 毫秒。

此用戶端僅提供傳輸層機制，並非 React 快取。針對 Netron 伺服器狀態請使用
[Netron 查詢勾點](../netron/react.md)，或是讓使用端應用程式自行管理 REST API 的快取與失效機制。
