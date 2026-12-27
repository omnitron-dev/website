---
sidebar_position: 4
id: "zh/frontend/netron/transports"
slug: "/zh/docs/frontend/netron/transports"
title: "传输层"
description: "选择 Netron 传输方式、限制调用生命周期并观测连接恢复过程。"
locale: "zh"
canonicalId: "frontend/netron/transports"
canonicalSha256: "9c09021dbb39c9a8"
---

# 传输层 {#transports}

请选择目标 URL 上服务实际暴露的传输方式。网关可以在一个路径上提供 HTTP RPC 服务，而在另一个路径上提供 WebSocket 升级服务。

| 客户端 | 适用场景 | 传输方式选择 |
| --- | --- | --- |
| `createClient` / `NetronClient` | 面向单个后端、与框架无关的 RPC | 默认使用 `http`，或显式指定 `websocket` |
| `HttpClient` | 需要身份认证或自定义中间件的 HTTP RPC | HTTP |
| `WebSocketClient` | 二进制 RPC、服务端发起的任务与重连事件 | WebSocket |
| `createMultiBackendClient` | 具有独立端点与策略的多个后端 | 按后端分别配置 `http` 或 `websocket` |
| `NetronReactClient` | React 查询、变更操作与事件订阅 | `http`、`websocket` 或 React 专用的 `auto` |

## HTTP {#http}

请提供绝对基础 URL。浏览器客户端会追加 `/netron/invoke` 并发送 JSON POST 请求。HTTP 的 `connect()` 仅在本地初始化客户端。若要检查服务是否可达，请调用已获授权的读取接口或其就绪探针。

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

`signal` 属于本地控制状态，绝不会包含在线路传输载荷中。取消调用时将抛出 `signal.reason` 拒绝 Promise。截止时间覆盖传输尝试、退避等待、响应体解码以及响应中间件的整个过程。即使响应头在截止时间前到达，在读取响应体期间仍可能发生超时。取消操作和截止时间到期均不会触发网络重试或身份认证刷新。在调用方中止操作并不会回滚服务端已经接收并受理的操作。

网络重试需要**同时**满足客户端配置 `http.retry: true` 和调用选项 `idempotent: true`。后一个选项仅代表调用方对该操作幂等性的声明，并非幂等键或服务端去重保证。切勿仅仅因为连接失败而未收到响应就为写操作设置该选项。当写操作必须支持重试时，请使用具备服务端重放语义的领域操作 ID。直接使用的 HTTP 客户端不会根据方法名推断这一属性。

对于固定的 RPC 端点，请在 `createClient` 中配置 `http.redirect`，或直接向 `HttpClient` 传入 `redirect: 'error'`。
这样一来，Fetch 会在向另一个地址重放请求之前拒绝重定向，从而保护发布载荷与自定义凭据请求头。在多后端场景下，请为需要该策略的后端单独设置 `http.redirect`。省略该选项则会保留默认的 Fetch 重定向行为。

服务查询 Hook 会转发查询的取消信号。组件卸载不会自动取消变更操作：其在服务端的结果可能已经提交。

### HTTP 线协议格式 {#http-wire-format}

直接浏览器传输层会向 `/netron/invoke` 发送 JSON POST 请求：

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

成功的响应包含相同的 `id`、`success: true` 以及 `data`。
失败的调用则包含 `success: false` 和结构化的 `error`。Titan 也可能在 RPC 准入之前直接以 HTTP 传输错误拒绝请求。客户端会将此类拒绝响应与成功的 RPC 封装格式区分开来。ID 不匹配、封装格式异常或状态为 HTTP 失败却携带 RPC 成功标识的响应都将被拒绝。应用层载荷仍需要各自独立的运行时模式校验；TypeScript 返回类型无法验证通过网络接收到的字节流。

## WebSocket {#websocket}

请使用二进制 Netron WebSocket 监听器的 URL。在发起调用前请先 `await connect()`，该方法会等待 Netron 握手完成。若需使用连接事件、服务发现或服务端发起的任务处理器，请直接使用该客户端。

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

服务发现会在已连接的服务器上解析服务的线协议定义 ID。该功能默认关闭，仅应针对受信任的端点启用。或者，也可以直接提供已知的 `serviceDefinitions` 映射。当服务契约有要求时，请通过 `socket.onTask(name, handler)` 注册具名的服务端发起任务。

### 重连行为 {#reconnect-behaviour}

自动重连默认启用。基础重试间隔为 1,000 ms，默认最大尝试次数为 `Infinity`。常规重试采用带抖动的指数退避策略，在默认基础间隔下上限为 30 秒。若服务端通过关闭码 1012 宣告重启，客户端会获得 1–3 秒的初始抖动延迟。`reconnecting` 事件会暴露实际使用的延迟时间。耗尽有限的重试次数后，连接状态将变为 `failed` 并触发 `reconnect-failed` 事件。显式调用 `disconnect()` 会终止重连循环。

连接关闭时，其所有挂起中的调用都会被拒绝。对于被中断的写操作，请先检查其已记录的结果再决定是否重新提交。对于事件订阅，React 订阅管理器会在重连后重新注册已订阅的事件名称。请使用服务的游标或获取最新快照来恢复断连期间遗漏的事件。

## React 传输选择 {#react-transport-selection}

对于仅提供 HTTP 的 API（包括位于 HTTP 网关之后的 React 应用），请使用 `transport: 'http'`；对于仅支持 WebSocket 的服务，请使用 `'websocket'`。

`NetronReactClient` 默认使用 `'auto'`。在不存在浏览器 `window` 对象时，它会选择 HTTP。在浏览器环境中，它会先打开 WebSocket 并等待握手完成，随后使用同一配置 URL 初始化 HTTP。调用会优先使用已连接的 WebSocket，并在套接字断开期间回退使用已初始化的 HTTP 客户端。如果初始 WebSocket 连接失败，`connect()` 会在 HTTP 初始化之前拒绝。在此模式下，请提供一个同时支持 WebSocket 升级与 HTTP RPC 路径的绝对 HTTP(S) 基础地址。若两端点分离，请为各个后端分别显式配置。

## 连接状态与指标 {#connection-state-and-metrics}

直接使用的浏览器客户端暴露了 `getState()` 和 `getMetrics()` 方法。
连接状态包括 `disconnected`、`connecting`、`connected`、`reconnecting` 和 `failed`。位于 `NetronProvider` 内部的 React 组件可以通过 `useNetronConnection()` 读取 `state`、`error` 和 `reconnect`。

```typescript
const { transport, state, requestsSent, responsesReceived, errors, avgLatency } =
  client.getMetrics();
```

这些计数器归属于当前客户端实例。`avgLatency` 为可选项，单位为毫秒。当单次读取需要缓存或请求去重时，请使用查询缓存或[流式 HTTP 接口](./browser.md#fluent-http-interface--caching-retry-circuit-breaking)。

## 另请参阅 {#see-also}

- [HTTP 与 WebSocket 客户端](./browser.md)
- [身份认证与 Cookie 传输](./auth.md)
- [React 订阅](./react.md)
- [多后端路由](./multi-backend.md)
