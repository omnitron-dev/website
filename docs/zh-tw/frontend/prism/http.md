---
id: "zh-tw/frontend/prism/http"
slug: "/zh-tw/docs/frontend/prism/http"
title: "HTTP 用戶端"
description: "具備型別的 REST 請求、取消控制、攔截器與明確的重試機制。"
locale: "zh-tw"
canonicalId: "frontend/prism/http"
canonicalSha256: "249a24d7607e2dd4"
---

# HTTP 用戶端 {#http-client}

`@omnitron-dev/prism/http` 提供 `createHttpClient` 與共用的 `http` 執行個體，用於一般的 HTTP API。它與 Netron RPC 用戶端相互獨立。REST 端點與下載請使用此模組；具名 RPC 服務則請使用 [Prism 的 Netron 繫結](./index.md#netron-integration--omnitron-devprismnetron)。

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

回傳結果為 `HttpResponse<T>`，包含 `data`、`status`、`statusText`、`headers` 與原始的 `config`。泛型僅描述預期的承載資料型別；它不會在執行時期驗證 JSON。請於應用程式邊界處驗證不受信任的承載資料。

## 請求介面 {#request-surface}

| 方法 | 參數 |
| --- | --- |
| `get`、`delete`、`head`、`options` | URL 與選用的請求組態 |
| `post`、`put`、`patch` | URL、主體與選用的請求組態 |
| `request` | 完整的 `HttpRequestConfig` |
| `extend` | 建立另一個合併組態的用戶端 |
| `getConfig` | 讀取目前的用戶端組態 |

使用 `params` 傳遞查詢參數、`headers` 設定個別請求標頭，並以 `responseType` 指定 `json`、`text`、`blob` 或 `arraybuffer`。`withCredentials` 用於控制 Cookie 憑證；當憑證跨來源傳遞時，也請同時設定伺服器的 CORS 與 CSRF 原則。

## 在釋放時取消操作 {#cancel-work-on-disposal}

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

`HttpError` 公開選用的 `status`、`data`、`headers`、`cancelled` 與 `timeout` 欄位，以及請求的 `config`。網路失敗可能沒有 HTTP 狀態碼。在讀取這些屬性之前，請先對擷取到的值進行型別縮小。

## 攔截器與重試 {#interceptors-and-retries}

`addRequestInterceptor`、`addResponseInterceptor` 與 `addErrorInterceptor` 會回傳移除函式。長期使用的攔截器僅需安裝一次；暫時性的攔截器則應在其擁有者釋放時移除。

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

重試組態接受 `maxRetries`（預設為 `0`）、`retryDelay`（預設為指數退避 `Math.min(1000 * 2 ** attempt, 30_000)` 毫秒）與 `retryCondition(error, attempt)`（預設會重試網路錯誤、`5xx` 與 `429`，且絕不重試已取消或逾時的請求）。預設請求 `timeout` 為 `30_000` 毫秒。請針對具體操作明確設定重試原則：重播付款或建立請求可能會重複產生副作用。在安全重試此類請求之前，需要具備冪等鍵及伺服器端的支援。

此用戶端提供傳輸機制，而非 React 快取。針對 Netron 伺服器狀態請使用 [Netron 查詢 Hook](../netron/react.md)，或針對 REST API 由取用的應用程式自行負責快取與失效機制。
