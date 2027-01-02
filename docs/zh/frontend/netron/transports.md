---
sidebar_position: 4
id: "zh/frontend/netron/transports"
slug: "/zh/docs/frontend/netron/transports"
title: "传输方式"
description: "选择 Netron 传输方式、限制调用生命周期并观察连接恢复。"
locale: "zh"
canonicalId: "frontend/netron/transports"
canonicalSha256: "04c16a36e3fcd684"
---

# 传输方式 {#transports}

选择服务在所调用 URL 上公开的传输方式。网关可以在一个路径上提供 HTTP RPC，而在另一个路径上提供 WebSocket 升级。

| 客户端 | 适用场景 | 传输方式选择 |
| --- | --- | --- |
| `createClient` / `NetronClient` | 面向单个后端、与框架无关的 RPC | 默认使用 `http`，也可显式指定 `websocket` |
| `HttpClient` | 带身份认证或自定义中间件的 HTTP RPC | HTTP |
| `WebSocketClient` | 二进制 RPC、服务端发起的任务与重连事件 | WebSocket |
| `createMultiBackendClient` | 具有各自端点和策略的多个后端 | 为每个后端配置 `http` 或 `websocket` |
| `NetronReactClient` | React 查询、变更和事件订阅 | `http`、`websocket` 或 React 专用的 `auto` |

## HTTP {#http}

提供一个绝对基础 URL。浏览器客户端会附加 `/netron/invoke` 并发送 JSON POST 请求。HTTP 的 `connect()` 仅在本地初始化客户端。要检查服务是否可达，请调用一个受允许的读取操作或其就绪探针。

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

`signal` 属于本地控制状态，绝不会成为网络负载的一部分。取消操作会以 `signal.reason` 拒绝 Promise。调用截止时间从 **`PRE_REQUEST` 中间件之前**开始计时（中间件可以缩短 `ctx.request.timeout`，但不能重置或延长计时器），覆盖 `PRE_REQUEST`、WebSocket 发现、传输尝试、退避等待、响应体解码以及 `POST_RESPONSE` 中间件。即使响应头在截止时间前到达，在读取响应体期间仍可能超时。在 `HttpClient` 上调用 `disconnect()`，或关闭/断开 `WebSocketClient` 连接，会中止所有活跃和排队中的调用，使其绝不会在替换连接上恢复。取消操作和截止时间到期不会触发网络重试或认证刷新。中止调用方并不会回滚已被服务端接受的操作。

网络重试需要**同时**满足客户端配置 `http.retry: true` 和调用选项 `idempotent: true`。第二个选项是调用方对该操作性质的断言，而非幂等键或服务端去重保证。切勿仅因连接失败未收到响应就为写操作设置该选项。当写操作必须支持重试时，请使用具备服务端重放语义的领域操作 ID。直接使用的 HTTP 客户端不会从方法名推断该属性。

对于固定的 RPC 端点，请在 `createClient` 上使用 `http.redirect`，或直接向 `HttpClient` 传入 `redirect: 'error'`。
这样 Fetch 会在将请求重放到其他地址之前拒绝重定向。
这可以保护发布请求体以及自定义凭据请求头。对于多后端场景，请仅在需要此策略的后端上设置 `http.redirect`。省略该选项将保留 Fetch 默认的重定向行为。

服务查询 Hook 会转发查询取消信号。组件卸载不会自动取消变更操作：其服务端结果可能已经提交。

### HTTP 传输格式 {#http-wire-format}

直接使用的浏览器传输层会向 `/netron/invoke` 发送 JSON POST 请求：

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

成功的响应包含相同的 `id`、`success: true` 以及 `data`。
失败的调用包含 `success: false` 和结构化的 `error`。Titan 或上游网关也可能在进入 RPC 准入前以未关联的 HTTP `429`/`503` 拒绝请求（返回不含 `id`/`data`/`result` 的 `{ success: false, error: { code, message, details? } }`，或 Titan 不含 `id`/`success`/`data`/`result` 的扁平格式 `error: true`），并将 `Retry-After` 保留为 `HttpRefusalError.retryAfterMs`。ID 不匹配、混合/畸形的信封格式，或携带 RPC 成功标识的 HTTP 失败响应，都会以 `InvalidResponseError` 拒绝。应用负载仍需要各自的运行时模式校验；TypeScript 返回类型无法验证通过网络接收到的字节。

## WebSocket {#websocket}

使用二进制 Netron WebSocket 监听器的 URL。在发起调用之前请先 await `connect()`，它会等待 Netron 握手完成。当需要监听连接事件、执行服务发现或注册服务端发起的任务处理器时，请使用直接客户端。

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

服务发现会在已连接的服务端上解析服务的传输定义 ID。该功能默认关闭，需显式开启，且仅应对受信任的端点启用。或者，也可以直接提供已知的 `serviceDefinitions` 映射。当服务契约需要时，使用 `socket.onTask(name, handler)` 注册具名的服务端发起任务。`discoverServices()` 会将并发查找与自动 `invoke()` 发现合并，而 `clearDiscoveryCache()` 和重连会淘汰挂起的查找（延迟到达的回复会以 `ConnectionError` 拒绝）。如果某次调用遇到过时定义错误，`WebSocketClient` 会清除缓存的 `defId`，并**仅当 `options.idempotent === true` 时**在同一调用内自动重新发现并重试；非幂等调用则会使缓存定义失效并重新抛出异常。

仅当 Netron 握手完成后，`isConnected()` 才会变为 `true` 并触发 `'connect'` 事件。Socket 监听器严格绑定到当前 Socket 实例，因此来自已退役或已关闭 Socket 的回调或任务回复都会被忽略。

对于点对点 WebSocket 连接，`WebSocketPeer.connect()` 默认启用 `netronHandshake: true`（在 `connectTimeout` 时间内覆盖文本或小型二进制 UTF-8 `{ type: 'id' }` / `{ type: 'client-id' }` 问候消息；原始 `WebSocketConnection` 默认将 `netronHandshake` 设为 `false`，在重连前关闭所有处于 `CLOSING` 状态的 Socket，并严格按 `keepAlivePingId` 匹配保活 pong）。`WebSocketPeer` 以 Titan 的位置数组传输格式发送 `set`、`get`、`call`、`query_interface` 和 `invalidate_cache`，将 `subscribe`/`unsubscribe`/传入的 `emit` 任务委托给共享的 `RemoteSubscriptions`，并在调用 `invalidateDefinitionCache(pattern)` 或断开连接时驱逐定义缓存以及发现服务条目/别名。

### 重连行为 {#reconnect-behaviour}

自动重连默认启用。基础重试间隔为 1,000 ms，默认重试次数上限为 `Infinity`。常规重试采用带抖动的指数退避策略，在使用默认基础间隔时上限为 30 秒。由关闭码 1012 通告的服务端重启会获得 1–3 秒的初始抖动延迟。`reconnecting` 事件会公开实际的延迟时间。达到有限的重试上限后，状态将变为 `failed` 并触发 `reconnect-failed` 事件。显式调用 `disconnect()` 会终止重连循环。

已关闭的 Socket 会拒绝其挂起的调用。对于中断的写操作，请先检查其已记录的结果，再决定是否重新提交。对于事件，React 订阅管理器会在重连后重新注册已订阅的事件名称。请使用服务的游标或获取最新快照来恢复断连期间错过的事件。

直接客户端类也可以从 `@omnitron-dev/netron-browser/client/http` 和 `@omnitron-dev/netron-browser/client/websocket` 单独导入。

### 多标签页 WebSocket 主节点选举 {#multi-tab-leader-election}

若要在同一浏览器配置文件下跨多个打开的标签页共享一个 WebSocket 连接，请使用 `@omnitron-dev/netron-browser` 中的 `createLeaderElection`（底层由 `createWebLocksAdapter` 和 `createBroadcastChannelAdapter` 支撑，或在测试中注入 `ILeaderLock` / `ILeaderChannel` 适配器；当 Web Locks 和 BroadcastChannel 均不可用时会抛出 `LeaderElectionUnavailableError`，除非选择启用 `fallback: 'single-tab'`，此时将以 `mode: 'single-tab'` 运行并通过本地微任务自投递消息）：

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

该句柄暴露 `mode`（`'coordinated' | 'single-tab'`）和 `leaderStatus`（`LeaderStatus`：`'unknown' | 'alive' | 'stale'`），并使用独立的心跳控制通道，确保活性检测绝不会抢占 Web Lock 所有权。在 `pagehide` 或文档 `freeze` 事件触发时，标签页会释放其 Web Lock（中止所有排队中的 `ILeaderLock.acquire(..., signal)`），在页面隐藏或冻结期间暂停 `broadcast`/消息投递，并在 `pageshow`/`resume` 时重新加入。当主标签页关闭或调用 `dispose()` 时，浏览器会释放 Web Lock 并自动晋升下一个等待中的标签页。

## React 传输方式选择 {#react-transport-selection}

对于仅提供 HTTP 的 API（包括位于 HTTP 网关后的 React 应用），请使用 `transport: 'http'`。对于仅提供 WebSocket 的服务，请使用 `'websocket'`。

`NetronReactClient` 默认使用 `'auto'`。在没有浏览器 `window` 对象时，它会选择 HTTP。在浏览器中，它会先打开 WebSocket，等待握手完成，然后使用相同的配置 URL 初始化 HTTP。调用优先使用已连接的 WebSocket，并在 Socket 断开期间可以使用已初始化的 HTTP 客户端。如果初始 WebSocket 连接失败，`connect()` 会在 HTTP 初始化之前拒绝。在此模式下，请提供一个同时承载 WebSocket 升级和 HTTP RPC 路径的绝对 HTTP(S) 基础 URL。若两者的端点相互独立，请分别为各个后端显式配置。

## 连接状态与指标 {#connection-state-and-metrics}

直接使用的浏览器客户端公开 `getState()` 和 `getMetrics()` 方法。
连接状态包括 `disconnected`、`connecting`、`connected`、`reconnecting` 和 `failed`。位于 `NetronProvider` 内的 React 组件可以通过 `useNetronConnection()` 读取 `state`、`error` 和 `reconnect`。

```typescript
const { transport, state, requestsSent, responsesReceived, errors, avgLatency } =
  client.getMetrics();
```

这些计数器归属于当前客户端实例。`avgLatency` 为可选项，单位为毫秒。当单个读取操作需要缓存或去重时，请使用查询缓存或[链式 HTTP 接口](./browser.md#fluent-http-interface--caching-retry-circuit-breaking)。

## 另请参阅 {#see-also}

- [HTTP 与 WebSocket 客户端](./browser.md)
- [身份认证与 Cookie 传输](./auth.md)
- [React 订阅](./react.md)
- [多后端路由](./multi-backend.md)
