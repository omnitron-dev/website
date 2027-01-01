---
id: "zh-tw/frontend/prism/http"
slug: "/zh-tw/docs/frontend/prism/http"
title: "HTTP 用戶端"
description: "具備型別的 REST 請求、取消機制、攔截器與明確重試策略。"
locale: "zh-tw"
canonicalId: "frontend/prism/http"
canonicalSha256: "3a435ec791ebd255"
---

# HTTP 用戶端 {#http-client}

`@omnitron-dev/prism/http` 為一般 HTTP API 提供 `createHttpClient` 與共用的 `http`
執行個體。它與 Netron RPC 用戶端相互獨立。
請將其用於 REST 端點與下載；具名 RPC 服務則請使用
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
`headers`（已正規化為小寫鍵名）以及原始 `config`。泛型僅用於描述預期的酬載型別，
並不會在執行時期驗證 JSON。請在應用程式邊界驗證不受信任的酬載。

請求 `data` 一律透過 `JSON.stringify` 序列化 —— `FormData`、`Blob`、
`URLSearchParams` 與原始字串主體不會直接原樣傳遞（多部分表單上傳或二進位請求主體請改用
原生 `fetch`）。自動附加 `Content-Type: application/json` 的檢查會測試小寫的 `headers['content-type']`。
當 `responseType` 為 `'json'` 時，無法讀取或非 JSON 的回應主體現在會以帶有 HTTP 狀態碼的
`HttpError` 拒絕（絕不會靜默回傳 `data: null`，也絕不會重播 2xx 回應）。

## 請求介面 {#request-surface}

| 方法 | 參數 |
| --- | --- |
| `get`, `delete`, `head`, `options` | URL 與選填的請求設定 |
| `post`, `put`, `patch` | URL、請求主體與選填的請求設定 |
| `request` | 完整的 `HttpRequestConfig` |
| `extend` | 建立一個合併設定的新用戶端 |
| `getConfig` | 讀取目前的用戶端設定 |

`createHttpClient` 接受 `baseUrl`、`headers`、`timeout`（預設為 `30_000` 毫秒）、
`retry`、`withCredentials`（預設為 `false`，對應至 `credentials: 'same-origin'`），
以及初始的 `requestInterceptors`、`responseInterceptors` 與 `errorInterceptors`。
單次請求設定（`HttpRequestConfig`）額外支援用於查詢參數的 `params`、
`headers`、`responseType`（`json`、`text`、`blob` 或 `arraybuffer`）、
`rawResponse`（略過回應解析），以及 `tags`（呼叫端中繼資料）。每當 `withCredentials: true`
跨來源發送請求時，請設定伺服器的 CORS 與 CSRF 原則。`extend()` 會建立父用戶端目前攔截器的快照，
並對 `headers` 進行淺層合併（不會深層合併巢狀的 `retry` 選項）。

## 處置時取消作業 {#cancel-work-on-disposal}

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

`HttpError` 是 TypeScript 介面而非執行時期類別（請使用
`err instanceof Error && err.name === 'HttpError'` 來限縮捕捉到的值），它公開了
選填的 `status`、`statusText`、`data`、`headers`、`cancelled` 與 `timeout`
欄位，以及請求 `config`。在讀取回應主體以及重試退避等待期間，`signal` 與 `timeout`
都會維持作用。網路失敗可能沒有 HTTP 狀態碼。
在讀取這些屬性之前，請先限縮捕捉到的值。

## 攔截器與重試 {#interceptors-and-retries}

`addRequestInterceptor`、`addResponseInterceptor` 與 `addErrorInterceptor`
都會回傳移除函式。長期存在的攔截器只需安裝一次；暫時性的攔截器則應在其擁有者被處置時移除。
請求攔截器會在每次重試時重新執行；錯誤攔截器僅在重試次數耗盡後執行，且一律會重新拋出錯誤
（無法替換為復原回應）。

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

重試設定接受 `maxRetries`（預設為 `0`）、`retryDelay`
（預設為指數退避 `Math.min(1000 * 2 ** attempt, 30_000)` 毫秒）與
`retryCondition(error, attempt)`。當啟用重試時，預設的 `retryCondition`
**僅針對安全的 HTTP 方法（`GET`、`HEAD`、`OPTIONS`）**在發生網路錯誤、`5xx` 與 `429` 時進行重試
（絕不會重試已取消或逾時的請求、2xx 回應主體解析失敗，或回應攔截器失敗）。寫入操作
（`POST`、`PUT`、`PATCH`、`DELETE`）必須搭配呼叫端明確指定的 `retryCondition`
以及伺服器端的冪等性支援，才能安全重播。預設的請求 `timeout` 為 `30_000` 毫秒。

此用戶端提供的是傳輸機制，而非 React 快取。針對 Netron 伺服器狀態請使用
[Netron 查詢掛鉤](../netron/react.md)，或由取用端的應用程式自行負責 REST API 的快取與失效控制。
