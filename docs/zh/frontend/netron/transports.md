---
sidebar_position: 4
id: "zh/frontend/netron/transports"
slug: "/zh/docs/frontend/netron/transports"
title: "传输方式"
description: "选择 Netron 传输方式，限定调用的生命周期，并观测连接恢复。"
locale: "zh"
canonicalId: "frontend/netron/transports"
canonicalSha256: "4ff3413f5424bbb7"
---

# 传输方式 {#transports}

请根据所调用 URL 上服务暴露的协议选择对应的传输方式。网关可以在一个路径上提供 HTTP RPC 服务，而在另一个路径上提供 WebSocket 升级服务。

| 客户端 | 适用场景 | 传输方式选择 |
| --- | --- | --- |
| `createClient` / `NetronClient` | 面向单个后端的框架无关 RPC | 默认为 `http`，或显式指定 `websocket` |
| `HttpClient` | 支持身份验证或自定义中间件的 HTTP RPC | HTTP |
| `WebSocketClient` | 二进制 RPC、服务端发起的任务与重连事件 | WebSocket |
| `createMultiBackendClient` | 具有独立端点与策略的多个后端 | 按后端分别配置 `http` 或 `websocket` |
| `NetronReactClient` | React 查询、变更与事件订阅 | `http`、`websocket` 或 React 专用的 `auto` |

## HTTP {#http}

需提供一个绝对基础 URL。浏览器客户端会追加 `/netron/invoke` 并发送 JSON POST 请求。HTTP 的 `connect()` 仅在本地初始化客户端。若要检查服务是否可达，请调用允许访问的读取方法或其就绪探针。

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

`signal` 属于本地控制状态，绝不会作为网络传输负载的一部分。取消操作会以 `signal.reason` 拒绝。调用截止时间自 **`PRE_REQUEST` 中间件之前**开始计时（中间件可以收紧 `ctx.request.timeout`，但无法重置或延长计时器），并涵盖 `PRE_REQUEST`、WebSocket 发现、传输尝试、退避等待、响应体解码以及 `POST_RESPONSE` 中间件的整个过程。即使响应头在截止时间之前到达，在读取响应体期间仍可能发生超时。在 `HttpClient` 上调用 `disconnect()`，或关闭/断开 `WebSocketClient`，都会中止所有活跃及排队中的调用，确保它们绝不会在替换连接上恢复执行。取消操作和截止时间到期不会触发网络重试或认证刷新。中止调用方也不会回滚已被服务端接收的操作。

网络重试需要**同时**配置客户端的 `http.retry: true` 与调用选项的 `idempotent: true`。后一项是调用方对该操作性质的声明，而非幂等键或服务端去重保证。切勿仅仅因为连接失败未收到响应就为写操作设置该选项。当写操作必须支持重试时，请使用具备服务端重放语义的领域操作 ID。直接 HTTP 客户端不会根据方法名推断此属性。

对于固定的 RPC 端点，请在 `createClient` 上使用 `http.redirect`，或直接向 `HttpClient` 传入 `redirect: 'error'`。这样 Fetch 会在向另一个地址重放请求之前拒绝重定向，从而保护发布请求体和自定义凭据请求头。在多后端场景下，请为需要此策略的后端单独设置 `http.redirect`。省略该选项将保留 Fetch 默认的重定向行为。

服务查询 Hook 会转发查询取消信号。组件卸载不会自动取消变更（mutation）：其服务端结果可能已经提交。

### HTTP 线协议格式 {#http-wire-format}

直接浏览器传输层会向 `/netron/invoke` 发送 JSON POST 请求：

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

成功的响应包含相同的 `id`、`success: true` 以及 `data`。失败的调用包含 `success: false` 和结构化的 `error`。Titan 或上游网关也可能在 RPC 准入之前以无关联的 HTTP `429`/`503` 拒绝响应驳回请求（不包含 `id`/`data`/`result` 的 `{ success: false, error: { code, message, details? } }`，或 Titan 不包含 `id`/`success`/`data`/`result` 的扁平 `error: true`），并将 `Retry-After` 保留为 `HttpRefusalError.retryAfterMs`。ID 不匹配、混合/格式错误的信封，或携带 RPC 成功标识的 HTTP 失败响应，都会以 `InvalidResponseError` 拒绝。应用层负载仍需要各自的运行时模式（schema）进行校验；TypeScript 返回类型无法验证通过网络接收到的字节数据。

## WebSocket {#websocket}

请使用二进制 Netron WebSocket 监听器的 URL。在发起调用之前请先 await `connect()`，它会等待 Netron 握手完成。若需处理连接事件、服务发现或服务端发起的任务处理器，请使用直接客户端。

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

服务发现会在已连接的服务端上解析服务的线协议定义 ID。该功能默认关闭（opt-in），仅应对可信端点启用；也可以选择直接传入已知的 `serviceDefinitions` 映射。当服务契约有要求时，可使用 `socket.onTask(name, handler)` 注册具名的服务端发起任务。`discoverServices()` 会将并发查找与自动 `invoke()` 发现合并，而 `clearDiscoveredDefinitions()` 和重连会淘汰待处理的查找（迟到的响应会以 `ConnectionError` 拒绝）。如果某次调用遇到过期定义错误，`WebSocketClient` **仅在 `options.idempotent === true` 时**才会清除已缓存的 `defId` 并在同一次调用中自动重新发现并重试；非幂等调用则会使缓存定义失效并重新抛出异常。

只有在 Netron 握手完成后，`isConnected()` 才会变为 `true` 并触发 `'connect'` 事件。Socket 监听器严格绑定到当前的 Socket 实例，因此来自已淘汰或已关闭 Socket 的回调或任务回复都会被忽略。

对于点对点 WebSocket 连接，`WebSocketPeer.connect()` 默认启用 `netronHandshake: true`（在 `connectTimeout` 时间内覆盖文本或小型二进制 UTF-8 的 `{ type: 'id' }` / `{ type: 'client-id' }` 问候消息；原始 `WebSocketConnection` 默认将 `netronHandshake` 设为 `false`，在重连前关闭处于 `CLOSING` 状态的 Socket，并严格按 `keepAlivePingId` 匹配保活 pong）。`WebSocketPeer` 以 Titan 的位置数组线协议格式发送 `set`、`get`、`call`、`query_interface` 和 `invalidate_cache`，将 `subscribe`/`unsubscribe`/传入的 `emit` 任务委托给共享的 `RemoteSubscriptions`，并在调用 `invalidateDefinitionCache(pattern)` 或断开连接时同时驱逐定义缓存以及发现服务条目和别名。

### 重连行为 {#reconnect-behaviour}

自动重连默认启用。基础重试间隔为 1,000 毫秒，默认尝试次数上限为 `Infinity`。普通重试采用带抖动的指数退避策略，在默认基础间隔下上限为 30 秒。由关闭码 1012 通告的服务端重启会获得 1–3 秒的初始抖动延迟。`reconnecting` 事件会暴露实际延迟时间。当有限的尝试次数耗尽时，状态会置为 `failed` 并触发 `reconnect-failed` 事件。显式调用 `disconnect()` 会结束重连循环。

已关闭的 Socket 会拒绝其待处理的调用。对于被中断的写操作，请在重新提交之前先检查其已记录的结果。对于事件，React 订阅管理器会在重连后重新注册已订阅的事件名称。请使用服务的游标（cursor）或获取新的快照来恢复断连期间错过的事件。

直接客户端类也可以分别从 `@omnitron-dev/netron-browser/client/http` 和 `@omnitron-dev/netron-browser/client/websocket` 单独导入。

### 多标签页 WebSocket 主节点选举 {#multi-tab-leader-election}

若要在同一浏览器配置文件打开的多个标签页之间共用一个共享 WebSocket，请使用来自 `@omnitron-dev/netron-browser` 的 `createLeaderElection`（底层基于 `createWebLocksAdapter` 和 `createBroadcastChannelAdapter`，或在测试中可注入 `ILeaderLock` / `ILeaderChannel` 适配器；当 Web Locks 与 BroadcastChannel 均不可用时会抛出 `LeaderElectionUnavailableError`，除非显式启用 `fallback: 'single-tab'`，此时将在 `mode: 'single-tab'` 下通过本地微任务自投递运行）：

```typescript
import { createLeaderElection } from '@omnitron-dev/netron-browser';

export function startTabElection(userId: string, onOpen: () => void, onClose: () => void) {
  const election = createLeaderElection({
    lockName: `ws:${userId}`,
    channelName: `ws:${userId}:bus`,
    heartbeatIntervalMs: 5_000, // default 5000 ms; pass `heartbeatChannel` when supplying a custom `channel`
    fallback: 'single-tab',
  });

  election.onRoleChange((role) => {
    if (role === 'leader') onOpen();
    else onClose();
  });

  election.onLeaderStatusChange((status) => {
    console.debug('leader liveness:', status); // 'unknown' | 'alive' | 'stale' (after 3 missed intervals)
  });

  election.onMessage((data) => {
    console.debug('broadcast event', data);
  });

  return election;
}
```

该句柄暴露了 `mode`（`'coordinated' | 'single-tab'`）和 `leaderStatus`（`LeaderStatus`：`'unknown' | 'alive' | 'stale'`），并使用独立的心跳控制通道，确保活性探测绝不会抢占 Web Lock 的所有权。在触发 `pagehide` 或文档 `freeze` 时，标签页会释放其 Web Lock（中止所有排队中的 `ILeaderLock.acquire(..., signal)`），在处于隐藏或冻结状态期间暂停 `broadcast`/投递，并在 `pageshow`/`resume` 时重新加入。当主标签页关闭或调用 `dispose()` 时，浏览器会自动释放该 Web Lock 并提升下一个等待中的标签页。

## React 传输方式选择 {#react-transport-selection}

对于仅支持 HTTP 的 API（包括位于 HTTP 网关之后的 React 应用），请使用 `transport: 'http'`。对于仅支持 WebSocket 的服务，请使用 `'websocket'`。

`NetronReactClient` 默认使用 `'auto'`。在没有浏览器 `window` 的环境中，它会选择 HTTP。在浏览器中，它会先建立 WebSocket 连接并等待握手完成，随后使用相同的配置 URL 初始化 HTTP。调用会优先使用已连接的 WebSocket，并在 Socket 断开期间可以使用已初始化的 HTTP 客户端。如果初始 WebSocket 连接失败，`connect()` 会在 HTTP 初始化之前拒绝。使用此模式时，请提供一个同时承载 WebSocket 升级与 HTTP RPC 路径的绝对 HTTP(S) 基础地址。若需使用独立端点，请为每个后端显式配置。

## 连接状态与指标 {#connection-state-and-metrics}

直接浏览器客户端暴露了 `getState()` 和 `getMetrics()`。连接状态包括 `disconnected`、`connecting`、`connected`、`reconnecting` 和 `failed`。位于 `NetronProvider` 内部的 React 组件可以从 `useNetronConnection()` 中读取 `state`、`error` 和 `reconnect`。

```typescript
const { transport, state, requestsSent, responsesReceived, errors, avgLatency } =
  client.getMetrics();
```

这些计数器归属于当前客户端。`avgLatency` 为可选项，单位为毫秒。当单次读取需要缓存或去重时，请使用查询缓存或[流式 HTTP 接口](./browser.md#fluent-http-interface--caching-retry-circuit-breaking)。

## 另请参阅 {#see-also}

- [HTTP 与 WebSocket 客户端](./browser.md)
- [身份验证与 Cookie 传输](./auth.md)
- [React 订阅](./react.md)
- [多后端路由](./multi-backend.md)
