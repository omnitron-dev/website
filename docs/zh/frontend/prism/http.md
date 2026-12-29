---
id: "zh/frontend/prism/http"
slug: "/zh/docs/frontend/prism/http"
title: "HTTP 客户端"
description: "类型安全的 REST 请求、取消机制、拦截器与显式重试。"
locale: "zh"
canonicalId: "frontend/prism/http"
canonicalSha256: "3623bf3da928200c"
---

# HTTP 客户端 {#http-client}

`@omnitron-dev/prism/http` 提供了 `createHttpClient` 和共享的 `http` 实例，用于常规 HTTP API 调用。它与 Netron RPC 客户端相互独立：请使用它来调用 REST 端点和执行下载，而具名 RPC 服务请使用 [Prism 的 Netron 绑定](./index.md#netron-integration--omnitron-devprismnetron)。

## 发起请求 {#make-a-request}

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

返回结果为 `HttpResponse<T>`，包含 `data`、`status`、`statusText`、`headers`（键名已规范化为小写）以及原始的 `config`。泛型参数仅用于描述预期的载荷类型，并不会在运行时校验 JSON；请在应用边界处对不受信任的载荷进行校验。

请求的 `data` 始终通过 `JSON.stringify` 进行序列化——`FormData`、`Blob`、`URLSearchParams` 以及原始字符串请求体不会原样透传（对于 multipart 上传或二进制请求体，请使用原生的 `fetch`）。自动检测 `Content-Type: application/json` 时会检查小写的 `headers['content-type']`。当 `responseType` 为 `'json'` 时，非 JSON 格式的响应体不会抛出异常，而是静默解析为 `data: null`。

## 请求接口 {#request-surface}

| 方法 | 参数 |
| --- | --- |
| `get`, `delete`, `head`, `options` | URL 及可选的请求配置 |
| `post`, `put`, `patch` | URL、请求体及可选的请求配置 |
| `request` | 完整的 `HttpRequestConfig` |
| `extend` | 使用合并后的配置创建另一个客户端 |
| `getConfig` | 读取当前客户端配置 |

`createHttpClient` 接受 `baseUrl`、`headers`、`timeout`（默认 `30_000` 毫秒）、`retry`、`withCredentials`（默认 `false`，对应 `credentials: 'same-origin'`），以及初始的 `requestInterceptors`、`responseInterceptors` 和 `errorInterceptors`。单次请求配置（`HttpRequestConfig`）额外支持用于查询参数的 `params`、`headers`、`responseType`（`json`、`text`、`blob` 或 `arraybuffer`）、`rawResponse`（跳过响应解析）以及 `tags`（调用方元数据）。每当 `withCredentials: true` 涉及跨域请求时，请务必配置服务端的 CORS 和 CSRF 策略。`extend()` 会为父客户端当前的拦截器创建快照，并对 `headers` 进行浅合并（不会对嵌套的 `retry` 选项进行深合并）。

## 销毁时取消请求 {#cancel-work-on-disposal}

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

`HttpError` 是一个 TypeScript 接口而非运行时类（可使用 `err instanceof Error && err.name === 'HttpError'` 对捕获的值进行类型收窄），它公开了可选的 `status`、`statusText`、`data`、`headers`、`cancelled` 和 `timeout` 字段，以及请求的 `config`。网络故障可能没有 HTTP 状态码，因此在读取这些属性前请先对捕获的错误进行类型收窄。

## 拦截器与重试 {#interceptors-and-retries}

`addRequestInterceptor`、`addResponseInterceptor` 和 `addErrorInterceptor` 会返回移除函数。长生命周期的拦截器只需安装一次；临时拦截器则应在所属对象销毁时移除。请求拦截器会在每次重试时重新执行；错误拦截器仅在重试次数耗尽后执行，且始终会重新抛出错误（无法替换返回恢复响应）。

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

重试配置接受 `maxRetries`（默认 `0`）、`retryDelay`（默认采用指数退避 `Math.min(1000 * 2 ** attempt, 30_000)` 毫秒）以及 `retryCondition(error, attempt)`（默认仅重试网络错误、`5xx` 和 `429`，绝不重试已取消或超时的请求）。默认的请求 `timeout` 为 `30_000` 毫秒。请根据具体操作显式设置重试策略：重放支付或创建类请求可能会重复产生副作用，只有在具备幂等键且服务端提供相应支持时，才能安全地重试这类请求。

该客户端仅提供传输层机制，不负责 React 缓存。对于 Netron 服务端状态，请使用 [Netron 查询 Hook](../netron/react.md)；对于 REST API，请由消费端应用自行管理缓存与失效策略。
