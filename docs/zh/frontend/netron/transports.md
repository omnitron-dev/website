---
sidebar_position: 4
id: "zh/frontend/netron/transports"
slug: "/zh/docs/frontend/netron/transports"
title: "传输方式"
description: "选择 Netron 传输方式、限制调用生命周期并观测连接恢复。"
locale: "zh"
canonicalId: "frontend/netron/transports"
canonicalSha256: "31abc4a471d5b770"
---

# 传输方式 {#transports}

请根据所调用 URL 上暴露的服务接口选择对应的传输方式。网关可以在一个路径上提供 HTTP RPC，而在另一个路径上提供 WebSocket 升级服务。

| 客户端 | 用途 | 传输方式选择 |
| --- | --- | --- |
| `createClient` / `NetronClient` | 面向单个后端的框架无关 RPC | 默认为 `http`，或显式指定 `websocket` |
| `HttpClient` | 支持身份认证或自定义中间件的 HTTP RPC | HTTP |
| `WebSocketClient` | 二进制 RPC、服务端发起的任务与重连事件 | WebSocket |
| `createMultiBackendClient` | 具有独立端点与策略的多个后端 | 按后端配置 `http` 或 `websocket` |
| `NetronReactClient` | React 查询、变更与事件订阅 | `http`、`websocket` 或 React 专用的 `auto` |

## HTTP {#http}

请提供绝对基础 URL。浏览器客户端会追加 `/netron/invoke` 并发送 JSON POST 请求。HTTP 的 `connect()` 仅在本地初始化客户端。若要检查服务是否可达，请调用允许的读取接口或其就绪探针。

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

### 调用生命周期与重放 {#invocation-lifetime-and-replay}

```typescript
const controller = new AbortController();
const result = await client.invoke('Catalog', 'list', [], {
  signal: controller.signal,
  timeout: 10_000,
  idempotent: true,
});
```

`signal` 属于本地控制状态，绝不会作为传输负载的一部分发送。取消操作会以 `signal.reason` 拒绝。调用截止时间从 **`PRE_REQUEST` 中间件之前**开始计时（中间件可以收紧 `ctx.request.timeout`，但不能重置或延长计时），并涵盖 `PRE_REQUEST`、WebSocket 服务发现、传输尝试、退避等待、响应体解码以及 `POST_RESPONSE` 中间件。即使响应头在截止时间前到达，在读取响应体期间仍可能超时。在 `HttpClient` 上调用 `disconnect()`，或关闭/断开 `WebSocketClient`，会中止所有活动中和排队中的调用，确保它们绝不会通过替代连接恢复执行。取消操作和截止时间到期不会触发网络重试或身份认证刷新。中止调用方并不会回滚服务端已经接收的操作。

网络重试需要**同时**满足客户端配置 `http.retry: true` 且调用选项配置 `idempotent: true`。第二个选项是调用方对该操作性质的断言，而不是幂等键或服务端去重保证。切勿仅因为连接失败未返回响应就为写入操作设置该选项。当写入操作必须重试时，请使用具有服务端重放语义的领域操作 ID。直接 HTTP 客户端不会根据方法名推断此属性。

对于固定的 RPC 端点，请在 `createClient` 上使用 `http.redirect`，或直接向 `HttpClient` 传入 `redirect: 'error'`。这样 Fetch 会在将请求重放到其他地址之前拒绝重定向，从而保护提交的请求体和自定义凭据请求头。在多后端场景下，请在需要此策略的后端上设置 `http.redirect`。省略该选项则会保留 Fetch 默认的重定向行为。

服务查询钩子会转发查询的取消信号。组件卸载不会自动取消变更操作：其在服务端的结果可能已经提交。

### HTTP 传输格式 {#http-wire-format}

直接浏览器传输会向 `/netron/invoke` 发送 JSON POST 请求：

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

成功的响应包含相同的 `id`、`success: true` 以及 `data`。失败的调用包含 `success: false` 和结构化的 `error`。Titan 也可能在 RPC 准入前以 HTTP 传输错误拒绝请求。客户端会将此类拒绝与成功的 RPC 封包区分开来。ID 不匹配、封包格式错误，或携带 RPC 成功标识的 HTTP 失败响应都会被拒绝。应用负载仍需要各自的运行时模式（schema）进行校验；TypeScript 返回类型无法验证通过网络接收的字节。

## WebSocket {#websocket}

请使用二进制 Netron WebSocket 监听器的 URL。在发起调用前请等待 `connect()` 完成，它会等待 Netron 握手。如需连接事件、服务发现或服务端发起的任务处理器，请使用直接客户端。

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

服务发现会在已连接的服务端上解析服务的传输定义 ID。该功能为可选开启，仅应对受信任的端点启用。或者，您也可以提供已知的 `serviceDefinitions` 映射。当服务契约要求时，可使用 `socket.onTask(name, handler)` 注册具名的服务端发起任务。`discoverServices()` 会将并发查询与 `invoke()` 的自动发现合并，而 `clearDiscoveredDefinitions()` 与重连会终止挂起的查询（迟到的响应会以 `ConnectionError` 拒绝）。如果某次调用遇到定义过期错误，**仅当 `options.idempotent === true` 时**，`WebSocketClient` 才会在同一次调用中清除缓存的 `defId` 并自动重新发现和重试；非幂等调用则会使缓存的定义失效并重新抛出异常。

仅在 Netron 握手完成后，`isConnected()` 才会变为 `true` 并触发 `'connect'` 事件。Socket 监听器严格绑定到当前 Socket 实例，因此来自已退役或已关闭 Socket 的回调及任务响应都会被忽略。

### 重连行为 {#reconnect-behaviour}

自动重连默认开启。基础重试间隔为 1,000 ms，默认尝试次数上限为 `Infinity`。常规重试采用带抖动的指数退避算法，在默认基础间隔下上限为 30 秒。对于通过关闭码 1012 通知的服务端重启，初始带抖动延迟为 1–3 秒。`reconnecting` 事件会暴露实际的延迟时间。耗尽有限的重试次数上限后，状态会设为 `failed` 并触发 `reconnect-failed` 事件。显式调用 `disconnect()` 会终止重连循环。

已关闭的 Socket 会拒绝其所有挂起的调用。对于被中断的写入操作，请在重新提交前检查其已记录的执行结果。对于事件，React 订阅管理器会在重连后重新注册已订阅的事件名称。请使用服务的游标或全新的快照来恢复断连期间错过的事件。

直接客户端类也可以分别从 `@omnitron-dev/netron-browser/client/http` 和 `@omnitron-dev/netron-browser/client/websocket` 单独导入。

### 多标签页 WebSocket 领导者选举 {#multi-tab-leader-election}

若要在同一浏览器配置文件的多个打开标签页间共享单个 WebSocket 连接，请使用 `@omnitron-dev/netron-browser` 提供的 `createLeaderElection`（底层由 `createWebLocksAdapter` 和 `createBroadcastChannelAdapter` 支持，测试中也可注入 `ILeaderLock` / `ILeaderChannel` 适配器；当 Web Locks 与 BroadcastChannel 均不可用时，会抛出 `LeaderElectionUnavailableError`）：

```typescript
import { createLeaderElection } from '@omnitron-dev/netron-browser';

export function startTabElection(userId: string, onOpen: () => void, onClose: () => void) {
  const election = createLeaderElection({
    lockName: `ws:${userId}`,
    channelName: `ws:${userId}:bus`,
  });

  election.onRoleChange((role) => {
    if (role === 'leader') onOpen();
    else onClose();
  });

  election.onMessage((data) => {
    console.debug('broadcast event', data);
  });

  return election;
}
```

当领导者标签页关闭或调用 `dispose()` 时，浏览器会释放 Web Lock 并自动提升下一个等待中的标签页。

## React 传输方式选择 {#react-transport-selection}

对于仅支持 HTTP 的 API（包括位于 HTTP 网关之后的 React 应用），请使用 `transport: 'http'`。对于仅支持 WebSocket 的服务，请使用 `'websocket'`。

`NetronReactClient` 默认采用 `'auto'`。在没有浏览器 `window` 对象时，它会选择 HTTP。在浏览器中，它会先建立 WebSocket 连接，等待握手完成，然后使用同一配置的 URL 初始化 HTTP。调用会优先使用已连接的 WebSocket，并在 Socket 断开期间可使用已初始化的 HTTP 客户端。如果初始 WebSocket 连接失败，`connect()` 会在 HTTP 初始化之前拒绝。使用此模式时，请提供一个同时支持 WebSocket 升级和 HTTP RPC 路径的绝对 HTTP(S) 基础 URL。若端点相互独立，请分别为每个后端显式配置。

## 连接状态与指标 {#connection-state-and-metrics}

直接浏览器客户端暴露了 `getState()` 和 `getMetrics()` 方法。连接状态包括 `disconnected`、`connecting`、`connected`、`reconnecting` 和 `failed`。位于 `NetronProvider` 内部的 React 组件可以通过 `useNetronConnection()` 读取 `state`、`error` 和 `reconnect`。

```typescript
const { transport, state, requestsSent, responsesReceived, errors, avgLatency } =
  client.getMetrics();
```

这些计数器归属于当前客户端实例。`avgLatency` 为可选字段，单位为毫秒。当单次读取需要缓存或去重时，请使用查询缓存或[流式 HTTP 接口](./browser.md#fluent-http-interface--caching-retry-circuit-breaking)。

## 另请参阅 {#see-also}

- [HTTP 与 WebSocket 客户端](./browser.md)
- [身份认证与 Cookie 传输](./auth.md)
- [React 订阅](./react.md)
- [多后端路由](./multi-backend.md)
