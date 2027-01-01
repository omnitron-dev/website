---
id: "zh/frontend/prism/http"
slug: "/zh/docs/frontend/prism/http"
title: "HTTP 客户端"
description: "类型化 REST 请求、请求取消、拦截器与显式重试。"
locale: "zh"
canonicalId: "frontend/prism/http"
canonicalSha256: "3a435ec791ebd255"
---

# HTTP 客户端 {#http-client}

`@omnitron-dev/prism/http` 为常规 HTTP API 提供了 `createHttpClient` 和共享的 `http`
实例。它独立于 Netron RPC 客户端。
请将其用于 REST 端点和文件下载；对于具名 RPC 服务，请使用
[Prism 的 Netron 绑定](./index.md#netron-integration--omnitron-devprismnetron)。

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

返回结果是 `HttpResponse<T>`，包含 `data`、`status`、`statusText`、
`headers`（键名已规范化为小写）以及原始的 `config`。该泛型仅用于描述预期的负载类型，
并不会在运行时校验 JSON。请在应用边界处对不受信任的负载进行校验。

请求 `data` 始终通过 `JSON.stringify` 进行序列化——`FormData`、`Blob`、
`URLSearchParams` 以及原始字符串请求体不会按原样透传（如需多部分上传或二进制请求体，
请使用原生 `fetch`）。自动添加 `Content-Type: application/json` 时的检查会匹配小写的 `headers['content-type']`。
当 `responseType` 为 `'json'` 时，无法读取或非 JSON 格式的响应体如今会以携带 HTTP 状态码的
`HttpError` 拒绝（绝不会静默返回 `data: null`，也绝不会重放 2xx 响应）。

## 请求接口 {#request-surface}

| 方法 | 参数 |
| --- | --- |
| `get`, `delete`, `head`, `options` | URL 与可选的请求配置 |
| `post`, `put`, `patch` | URL、请求体与可选的请求配置 |
| `request` | 完整的 `HttpRequestConfig` |
| `extend` | 使用合并后的配置创建另一个客户端 |
| `getConfig` | 读取当前客户端配置 |

`createHttpClient` 接受 `baseUrl`、`headers`、`timeout`（默认 `30_000` 毫秒）、
`retry`、`withCredentials`（默认 `false`，映射为 `credentials: 'same-origin'`），
以及初始的 `requestInterceptors`、`responseInterceptors` 和 `errorInterceptors`。
单次请求配置（`HttpRequestConfig`）额外支持用于查询参数的 `params`、
`headers`、`responseType`（`json`、`text`、`blob` 或 `arraybuffer`）、
`rawResponse`（跳过响应解析）以及 `tags`（调用方元数据）。每当 `withCredentials: true`
涉及跨域请求时，请务必配置服务器的 CORS 和 CSRF 策略。`extend()` 会为父级客户端当前的拦截器创建快照，
并对 `headers` 进行浅合并（不会对嵌套的 `retry` 选项执行深合并）。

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

`HttpError` 是一个 TypeScript 接口而非运行时类（请使用
`err instanceof Error && err.name === 'HttpError'` 收窄捕获到的异常值），
它暴露了可选的 `status`、`statusText`、`data`、`headers`、`cancelled` 和 `timeout`
字段，以及请求 `config`。在读取响应体期间以及重试退避等待期间，`signal` 和 `timeout`
均保持有效。网络故障可能没有 HTTP 状态码。
在读取这些属性之前，请先收窄捕获到的异常值类型。

## 拦截器与重试 {#interceptors-and-retries}

`addRequestInterceptor`、`addResponseInterceptor` 和 `addErrorInterceptor`
均返回用于移除的函数。长生命周期的拦截器只需安装一次；临时拦截器则应在其所有者销毁时移除。
每次重试时都会重新执行请求拦截器；错误拦截器仅在重试次数耗尽后运行，
且始终会重新抛出错误（无法替换为恢复响应）。

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

重试配置接受 `maxRetries`（默认 `0`）、`retryDelay`
（默认为指数退避 `Math.min(1000 * 2 ** attempt, 30_000)` 毫秒）以及
`retryCondition(error, attempt)`。启用重试时，默认的 `retryCondition`
**仅针对安全 HTTP 方法（`GET`、`HEAD`、`OPTIONS`）**在发生网络错误、`5xx` 和 `429`
时进行重试（绝不会重试已取消或超时的请求、2xx 响应体解析失败或响应拦截器失败）。
写操作（`POST`、`PUT`、`PATCH`、`DELETE`）必须由调用方显式提供 `retryCondition`，
并具备服务端幂等性支持，重放才是安全的。默认请求 `timeout` 为 `30_000` 毫秒。

该客户端提供的是传输机制，而非 React 缓存。对于 Netron 服务端状态，
请使用 [Netron 查询钩子](../netron/react.md)；对于 REST API，
则由消费方应用自行管理缓存与失效逻辑。
