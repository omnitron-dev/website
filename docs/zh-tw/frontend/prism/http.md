---
id: "zh-tw/frontend/prism/http"
slug: "/zh-tw/docs/frontend/prism/http"
title: "HTTP 用戶端"
description: "具備型別的 REST 請求、取消機制、攔截器與明確重試策略。"
locale: "zh-tw"
canonicalId: "frontend/prism/http"
canonicalSha256: "428a0fce9842bb7c"
---

# HTTP 用戶端 {#http-client}

`@omnitron-dev/prism/http` 為一般 HTTP API 提供了 `createHttpClient` 與共用的 `http` 執行個體。它與 Netron RPC 用戶端相互獨立。請將其用於 REST 端點與檔案下載；若是具名的 RPC 服務，請改用 [Prism 的 Netron 繫結](./index.md#netron-integration--omnitron-devprismnetron)。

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

回傳結果為 `HttpResponse<T>`，內含 `data`、`status`、`statusText`、`headers` 與原始 `config`。泛型參數僅用於描述預期的酬載型別，並不會在執行時期驗證 JSON 內容。對於未受信任的酬載，請於應用程式邊界進行驗證。

## 請求介面 {#request-surface}

| 方法 | 引數 |
| --- | --- |
| `get`, `delete`, `head`, `options` | URL 與選用的請求設定 |
| `post`, `put`, `patch` | URL、請求主體（body）與選用的請求設定 |
| `request` | 完整的 `HttpRequestConfig` |
| `extend` | 建立另一個合併設定後的新用戶端 |
| `getConfig` | 讀取目前的用戶端設定 |

可使用 `params` 傳遞查詢參數、`headers` 設定單次請求標頭，以及 `responseType` 指定 `json`、`text`、`blob` 或 `arraybuffer` 回應格式。`withCredentials` 用於控制 Cookie 認證資訊；當認證資訊需要跨來源（cross-origin）傳送時，請務必同時設定伺服器的 CORS 與 CSRF 原則。

## 釋放時取消作業 {#cancel-work-on-disposal}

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

`HttpError` 公開了選用的 `status`、`data`、`headers`、`cancelled` 與 `timeout` 欄位，以及請求的 `config`。網路連線失敗時可能沒有 HTTP 狀態碼，因此在讀取這些屬性之前，請先對捕獲的錯誤值進行型別縮窄（narrowing）。

## 攔截器與重試機制 {#interceptors-and-retries}

`addRequestInterceptor`、`addResponseInterceptor` 與 `addErrorInterceptor` 皆會回傳移除函式。長期使用的攔截器只需註冊一次；暫時性的攔截器則應在其擁有者被釋放時移除。

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

重試設定接受 `maxRetries`、`retryDelay` 與 `retryCondition(error, attempt)`。請針對具體操作明確設定重試原則：重送付款或建立資源的請求可能會造成重複的副作用。這類請求必須搭配冪等鍵（idempotency key）與伺服器端支援，才能安全地進行重試。

此用戶端僅提供傳輸機制，並不包含 React 快取功能。若要管理 Netron 伺服器狀態，請使用 [Netron 查詢掛鉤（query hooks）](../netron/react.md)；若是 REST API，則應由使用端應用程式自行負責快取與失效（invalidation）策略。
