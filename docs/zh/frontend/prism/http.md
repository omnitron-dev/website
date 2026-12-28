---
id: "zh/frontend/prism/http"
slug: "/zh/docs/frontend/prism/http"
title: "HTTP 客户端"
description: "类型化 REST 请求、请求取消、拦截器与显式重试。"
locale: "zh"
canonicalId: "frontend/prism/http"
canonicalSha256: "249a24d7607e2dd4"
---

# HTTP 客户端 {#http-client}

`@omnitron-dev/prism/http` 提供了 `createHttpClient` 以及用于普通 HTTP API 的共享 `http` 实例。它与 Netron RPC 客户端相互独立。REST 端点和文件下载请使用该模块；具名 RPC 服务请使用[Prism 的 Netron 绑定](./index.md#netron-integration--omnitron-devprismnetron)。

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

返回结果为 `HttpResponse<T>`，包含 `data`、`status`、`statusText`、`headers` 以及原始的 `config`。泛型参数用于描述预期的负载类型，但不会在运行时校验 JSON。请在应用边界处对不可信的负载进行校验。

## 请求接口 {#request-surface}

| 方法 | 参数 |
| --- | --- |
| `get`、`delete`、`head`、`options` | URL 及可选的请求配置 |
| `post`、`put`、`patch` | URL、请求体及可选的请求配置 |
| `request` | 完整的 `HttpRequestConfig` |
| `extend` | 使用合并后的配置创建另一个客户端 |
| `getConfig` | 读取当前客户端配置 |

使用 `params` 传递查询参数，使用 `headers` 设置单次请求头，使用 `responseType` 指定 `json`、`text`、`blob` 或 `arraybuffer`。`withCredentials` 用于控制 Cookie 凭据；当凭据跨域发送时，还需配置服务端的 CORS 和 CSRF 策略。

## 在销毁时取消请求 {#cancel-work-on-disposal}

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

`HttpError` 暴露了可选的 `status`、`data`、`headers`、`cancelled` 和 `timeout` 字段，以及请求 `config`。网络故障可能没有 HTTP 状态码。读取这些属性前，请先对捕获到的错误值进行类型收窄。

## 拦截器与重试 {#interceptors-and-retries}

`addRequestInterceptor`、`addResponseInterceptor` 和 `addErrorInterceptor` 都会返回一个移除函数。长期生效的拦截器只需安装一次；临时拦截器则应在其宿主销毁时移除。

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

重试配置支持 `maxRetries`（默认 `0`）、`retryDelay`（默认指数退避 `Math.min(1000 * 2 ** attempt, 30_000)` 毫秒）以及 `retryCondition(error, attempt)`（默认对网络错误、`5xx` 和 `429` 重试，绝不对已取消或超时的请求重试）。默认的请求 `timeout` 为 `30_000` 毫秒。请根据具体操作显式设置重试策略：重放支付或创建类请求可能会重复产生副作用。在这类请求能够安全重试之前，需要提供幂等键并获得服务端支持。

该客户端仅提供传输层机制，而非 React 缓存。对于 Netron 服务端状态，请使用 [Netron 查询 Hook](../netron/react.md)；对于 REST API，则由消费端应用自行管理缓存与失效策略。
