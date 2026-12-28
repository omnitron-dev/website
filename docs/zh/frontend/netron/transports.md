---
sidebar_position: 4
id: "zh/frontend/netron/transports"
slug: "/zh/docs/frontend/netron/transports"
title: "传输方式"
description: "选择 Netron 传输方式，限定调用生命周期，并观察连接恢复。"
locale: "zh"
canonicalId: "frontend/netron/transports"
canonicalSha256: "c1d29e861c45552e"
---

# 传输方式 {#transports}

选择服务在您所调用的 URL 上公开的传输方式。网关可以在一个路径上提供 HTTP RPC 服务，而在另一个路径上提供 WebSocket 升级服务。

| 客户端 | 适用场景 | 传输方式选择 |
| --- | --- | --- |
| `createClient` / `NetronClient` | 面向单个后端、与框架无关的 RPC | 默认为 `http`，或显式指定 `websocket` |
| `HttpClient` | 带身份验证或自定义中间件的 HTTP RPC | HTTP |
| `WebSocketClient` | 二进制 RPC、服务端发起的任务与重连事件 | WebSocket |
| `createMultiBackendClient` | 具有独立端点和策略的多个后端 | 按后端分别配置 `http` 或 `websocket` |
| `NetronReactClient` | React 查询、变更与事件订阅 | `http`、`websocket` 或 React 专用的 `auto` |

## HTTP {#http}

传入绝对基础 URL。浏览器客户端会追加 `/netron/invoke` 并发送 JSON POST 请求。HTTP 的 `connect()` 会在本地初始化客户端。若要检查服务是否可达，请调用允许的读取操作或其就绪探针。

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

`signal` 属于本地控制状态，绝不会成为传输负载的一部分。取消操作会以 `signal.reason` 拒绝 Promise。截止时间（deadline）涵盖传输尝试、退避等待、响应体解码以及响应中间件。响应头在截止时间前到达的请求，在读取响应体期间仍可能超时。取消操作和截止时间到期均不会触发网络重试或身份验证刷新。中止调用方并不会回滚服务端已受理的操作。

网络重试**同时**需要客户端配置 `http.retry: true` 以及调用选项 `idempotent: true`。第二个选项是调用方对操作幂等性的声明，而非幂等键或服务端去重保证。切勿仅仅因为连接失败未返回结果就对写操作设置该选项。当写操作必须重试时，请使用具备服务端重放语义的领域操作 ID。直接使用的 HTTP 客户端不会根据方法名推断该属性。

对于固定的 RPC 端点，请在 `createClient` 上使用 `http.redirect`，或直接向 `HttpClient` 传入 `redirect: 'error'`。
这样 Fetch 会在将请求重放到其他地址之前拒绝重定向，从而保护发布请求体和自定义凭据请求头。在多后端场景下，请为需要此策略的后端设置 `http.redirect`。省略该选项将保留 Fetch 默认的重定向行为。

服务查询 Hook 会转发查询取消信号。组件卸载不会自动取消变更（mutation）：其在服务端的执行结果可能已经提交。

### HTTP 传输格式 {#http-wire-format}

浏览器直接传输层会向 `/netron/invoke` 发送 JSON POST 请求：

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

成功的响应包含相同的 `id`、`success: true` 以及 `data`。
失败的调用包含 `success: false` 和结构化的 `error`。Titan 也可能在 RPC 准入之前以 HTTP 传输错误拒绝请求。客户端能够将该拒绝响应与成功的 RPC 信封区分开来。ID 不匹配、格式错误的信封，或携带 RPC 成功标识的 HTTP 失败响应都会被拒绝。应用层负载仍需要各自的运行时 Schema；TypeScript 返回类型无法校验通过网络接收的字节数据。

## WebSocket {#websocket}

请使用二进制 Netron WebSocket 监听器的 URL。在发起调用前请等待 `connect()` 完成，它会等待 Netron 握手完成。若需使用连接事件、服务发现或服务端发起的任务处理器，请使用直接客户端。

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

服务发现会在已连接的服务器上解析服务的传输定义 ID（wire definition ID）。该功能默认关闭，仅应对受信任的端点启用；或者，也可以直接提供已知的 `serviceDefinitions` 映射。当服务契约需要时，可使用 `socket.onTask(name, handler)` 注册命名的服务端发起任务。

### 重连行为 {#reconnect-behaviour}

默认启用自动重连。基础重试间隔为 1,000 ms，默认尝试次数上限为 `Infinity`。常规重试采用带抖动的指数退避策略，在默认基础间隔下上限为 30 秒。由关闭码 1012 通知的服务端重启会获得 1–3 秒的初始抖动延迟。`reconnecting` 事件会暴露实际延迟时间。耗尽有限的重试次数上限会将状态置为 `failed` 并触发 `reconnect-failed` 事件。显式调用 `disconnect()` 会终止重连循环。

已关闭的 Socket 会拒绝其待处理的调用。对于被中断的写操作，请在重新提交之前先检查其已记录的结果。对于事件，React 订阅管理器会在重连后重新注册已订阅的事件名称。请使用服务的游标或获取最新快照来恢复断连期间遗漏的事件。

直接客户端类也可以分别从 `@omnitron-dev/netron-browser/client/http` 和 `@omnitron-dev/netron-browser/client/websocket` 单独导入。

### 多标签页 WebSocket 主节点选举 {#multi-tab-leader-election}

若要在同一浏览器配置文件的多个打开标签页之间共享一个 WebSocket 连接，请使用 `@omnitron-dev/netron-browser` 中的 `createLeaderElection`（底层由 `createWebLocksAdapter` 和 `createBroadcastChannelAdapter` 支持，测试中也可注入 `ILeaderLock` / `ILeaderChannel` 适配器；当 Web Locks 和 BroadcastChannel 均不可用时，会抛出 `LeaderElectionUnavailableError`）：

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

当主标签页关闭或调用 `dispose()` 时，浏览器会释放 Web Lock，并自动提升下一个等待中的标签页为主节点。

## React 传输方式选择 {#react-transport-selection}

对于仅提供 HTTP 的 API（包括位于 HTTP 网关之后的 React 应用），请使用 `transport: 'http'`；对于仅提供 WebSocket 的服务，请使用 `'websocket'`。

`NetronReactClient` 默认使用 `'auto'`。在没有浏览器 `window` 对象的环境中，它会选择 HTTP。在浏览器中，它会先打开 WebSocket，等待握手完成，然后再使用同一配置的 URL 初始化 HTTP。调用会优先使用已连接的 WebSocket，并在 Socket 断开时使用已初始化的 HTTP 客户端。如果初始 WebSocket 连接失败，`connect()` 会在 HTTP 初始化之前拒绝。在此模式下，请提供一个同时支持 WebSocket 升级与 HTTP RPC 路径的绝对 HTTP(S) 基础 URL。对于分离的端点，请显式配置每个后端。

## 连接状态与指标 {#connection-state-and-metrics}

浏览器直接客户端提供了 `getState()` 和 `getMetrics()` 方法。连接状态包括 `disconnected`、`connecting`、`connected`、`reconnecting` 和 `failed`。`NetronProvider` 内部的 React 组件可以通过 `useNetronConnection()` 读取 `state`、`error` 和 `reconnect`。

```typescript
const { transport, state, requestsSent, responsesReceived, errors, avgLatency } =
  client.getMetrics();
```

这些计数器属于当前客户端。`avgLatency` 为可选项，单位为毫秒。当单次读取需要缓存或去重时，请使用查询缓存或[流式 HTTP 接口](./browser.md#fluent-http-interface--caching-retry-circuit-breaking)。

## 另请参阅 {#see-also}

- [HTTP 与 WebSocket 客户端](./browser.md)
- [身份验证与 Cookie 传输](./auth.md)
- [React 订阅](./react.md)
- [多后端路由](./multi-backend.md)
