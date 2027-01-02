---
sidebar_position: 2
id: "zh/titan/netron/transports"
slug: "/zh/docs/titan/netron/transports"
title: "传输协议"
description: "HTTP、WebSocket、TCP、Unix —— 如何选择以及如何配置。"
locale: "zh"
canonicalId: "titan/netron/transports"
canonicalSha256: "fda5b2ac3cad52a5"
---

# 传输协议 {#transports}

传输协议是 Netron 使用的底层通信协议。系统内置了四种传输协议，每种均需按需启用。同一个 `@Service` 类可通过你绑定的任意传输协议访问，且遵循相同的调用约定、调用鉴权与错误映射机制（HTTP 还会额外执行 `MiddlewarePipeline`）。

## 四种传输协议 {#the-four-transports}

| 传输协议  | 适用场景                                            | 延迟 | 吞吐量 | 流式传输 |
| --------- | --------------------------------------------------- | ---- | ------ | -------- |
| HTTP      | 浏览器、REST 集成、反向代理环境                     | 中   | 低–中  | 不支持   |
| WebSocket | 浏览器订阅、持久化客户端会话                        | 低   | 高     | 支持     |
| TCP       | 集群内部的服务间通信                                | 最低 | 最高   | 支持     |
| Unix      | Sidecar 模式、CLI ↔ 守护进程、低开销本地 IPC        | 最低 | 最高   | 支持     |

## 配置传输协议 {#configuring-transports}

请在**应用启动前**在应用的 `Netron` 实例上注册传输协议。`registerTransportServer` 用于保存服务器配置，`app.start()` 则会启动所有已注册的监听器：

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
// WebSocket / TCP / Unix transports auto-register in Node (and are also
// directly importable from `@omnitron-dev/titan/netron/transport/websocket`,
// `/transport/tcp`, and `/transport/unix`). HTTP must be registered explicitly.

const app = await Application.create(AppModule);
const netron = app.netron!;

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http',      { name: 'api',  options: { port: 3000 } });
netron.registerTransportServer('websocket', { name: 'ws',   options: { port: 3001 } });
netron.registerTransportServer('tcp',       { name: 'tcp',  options: { port: 4001 } });
netron.registerTransportServer('unix',      { name: 'sock', options: { path: '/tmp/myapp.sock' } });
await app.start();
```

`registerTransportServer(name, { name, options })` 接收三个参数：传输协议键、服务器标签以及一个 `options` 配置对象（`{ host?, port?, path?, … }`）。只有你启动的传输协议才会被绑定。未加限制的已发布服务可通过每一个已绑定的传输协议进行访问。你可以在服务或成员声明处限制其远程暴露面：

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

最终生效的暴露面是服务级限制与成员级限制的交集。省略 `transports` 表示不添加任何限制；`[]` 表示拒绝所有远程传输协议。`ws` 会被规范化为 `websocket`。自定义传输协议使用其实现中定义的 `name`，而非监听器标签。无效的声明会在发布阶段失败。传输限制不会自动启动监听器，也不能替代身份认证与权限校验。

服务端负责确定入站传输协议。请求头或 RPC 参数无法指定或切换为其他传输身份。无论是 HTTP 单次调用与批量调用，还是持久连接上的方法调用与属性操作，均强制执行相同的边界。服务发现、OpenAPI 文档以及返回的嵌套服务接口都会反映对应的暴露面；即使直接调用已知的服务名称或定义 ID，也无法绕过此限制。受信任的进程内调用仍作为本地操作执行。

如果接口发现因传输限制而被拒绝，客户端会收到与未知服务相同的“未找到服务”响应。服务端则会记录一条包含请求服务名、对端 ID 以及实际入站传输协议的警告日志，以便运维人员区分路由被拒绝与服务未发布的情况，同时避免向调用方暴露私有服务信息。

转发的服务定义可携带可选的传输限制。网关无法放宽这些限制；来自早期发布者、不包含这些字段的服务定义仍不受传输协议限制。此外，远程转发还需要配置显式的 [网关 ACL](./authentication.md#forwarding-through-a-gateway)。

## 如何选型 {#when-to-choose-what}

### HTTP {#http}

在以下场景选择 HTTP：

- 浏览器需要直接调用你的服务（仅在需要流式传输或长会话时才使用 WebSocket）。
- 客户端与服务端之间存在反向代理（如 NGINX、云负载均衡器、K8s Ingress）。HTTP/1.1 无需特殊配置即可穿透这些代理。
- 希望端点能够直接通过 curl 进行调试。

开销：每次调用都会产生 HTTP 帧封装开销（约 50–200 µs）。对于人工交互流量而言几乎可以忽略不计，但在服务间高频热路径上则较为显著。在 Node.js 上，`HttpNativeServer` 会将 `AbortController` 绑定到 `res.once('close', ...)`（若客户端在读取请求体期间断开连接，则以状态码 `499` 结算限流器），直接复用无请求体的 `Request` 实例而不进行克隆，并将较小的 HTTP `200` `application/json` `/netron/invoke` 响应（`<= 4096` 个字符且不含 `content-encoding`）通过背压排空直接写入 `ServerResponse`，而不是将其包装进 Web `ReadableStream` 中。

### WebSocket {#websocket}

在以下场景选择 WebSocket：

- 需要服务端推送（如事件订阅、长期事件流）。
- 需要持久化会话（每个连接只需完成一次身份认证，随后可在多次调用中复用）。
- 希望在浏览器端获得较低的单次调用开销。

开销：服务端需要维护连接状态。WebSocket 是有状态协议，因此受限于单个 Pod 的连接数上限。

### TCP {#tcp}

在以下场景选择 TCP：

- 集群内部私有网络中的服务间通信。
- 需要尽可能低的延迟。
- 不需要经过反向代理（TCP 无法穿透大多数仅支持 HTTP 的代理）。

开销：每对通信节点之间维护一条持久 TCP 连接。RPC 调用会在该连接上多路复用，无需额外的连接池。

### Unix 套接字 {#unix-sockets}

在以下场景选择 Unix 套接字：

- 同一主机上的两个进程需要通信（例如 sidecar 模式、CLI ↔ 守护进程）。
- 希望通过文件系统权限实现操作系统级的访问控制。
- 希望消除 TCP/TLS 协议开销。

限制：仅限同一主机内使用。Omnitron CLI 即是通过 Unix 套接字与本地监控守护进程通信。

## 通用传输配置项 {#transport-options--common}

所有传输协议均继承自共享的 `TransportOptions` 基类（`netron/transport/types.ts`）。最常用的字段如下：

| 配置项           | 默认值                                                  | 作用                                                                                       |
| ---------------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `port` / `path`  | —                                                       | 监听地址（通过服务器 `options` 设置）                                                      |
| `host`           | `'0.0.0.0'`（TCP/WS）、`'localhost'`（HTTP）            | 要绑定的网络接口                                                                           |
| `maxPacketSize`  | `16 * 1024 * 1024`（16 MiB）                            | 入站数据包的硬性大小上限，在解码前检查                                                     |
| `connectTimeout` | `10_000`                                                | 客户端与服务端的传输连接建立及对端握手超时时间                                             |
| `requestTimeout` | `5_000`（基础默认值）；`HttpNativeServer` 上为 `30_000`（`0` 表示禁用） | 单次请求超时时间                                                                           |
| `streamTimeout`  | `60_000`（位于 `NetronOptions`）                        | 空闲流超时时间（`NetronReadableStream` 读取 `NetronOptions.streamTimeout`，而非各传输协议的 `TransportOptions`） |
| `keepAlive`      | `{ enabled?, interval?, timeout? }`                     | 保活配置对象                                                                               |
| `compression`    | `false`                                                 | 是否启用消息压缩                                                                           |

各传输协议特有的配置项在此基础上叠加：

- **WebSocket** — `maxPayload`、`perMessageDeflate`、`handshakeTimeout`、`protocols`、`pathPrefix`。
- **TCP** — `noDelay`（禁用 Nagle 算法）、`keepAliveDelay`、`allowHalfOpen`。
- **HTTP** — `cors`、`maxRequestSize`（例如 `'10mb'`）、`keepAliveTimeout`、`customRoutes`、`maxAsyncGeneratorItems`、`pathPrefix`。

**不存在**统一的 `maxPayloadBytes` / `keepAliveMs` / `connectionTimeoutMs` 配置项 —— 这些名称并不存在，请使用上方列出的实际配置项名称。

## 在 HTTP 与 WebSocket 之间共享请求预算 {#share-a-request-budget-across-http-and-websocket}

每个进程创建一个限流器，并将同一个限流器对象传递给服务同一批客户端的各个监听器。每个客户端键在两种传输协议之间共享同一个固定时间窗口，限流器同时还针对所有客户端维护一个全局固定时间窗口。每个窗口均从其首个被放行的请求开始计时，并在 `windowMs` 后重置。

```typescript
import { TransportRequestLimiter } from '@omnitron-dev/titan/netron';

const requestLimiter = new TransportRequestLimiter({
  enabled: true, windowMs: 60_000, maxRequests: 300, globalMaxRequests: 2_000,
});
netron.registerTransportServer('http', {
  name: 'api', options: { host: '127.0.0.1', port: 8010, requestLimiter },
});
netron.registerTransportServer('websocket', {
  name: 'events', options: { host: '127.0.0.1', port: 8011, requestLimiter },
});
```

HTTP 会在读取请求体之前先预留 1 个额度单位。包含 N 次调用的批量请求在首个处理函数执行前还需额外预留 N−1 个额度单位。如果批量请求超出剩余可用额度，该入站请求仍会被计入消耗，但不会执行任何处理函数。建立 WebSocket 连接以及发起一次调用或任务各自消耗 1 个额度单位。当时间窗口已满时，已处于处理中的请求仍可正常完成响应。

默认的限流键为对端套接字地址。仅当监听器只能通过受信任的代理访问，且该代理会在普通请求与协议升级请求上覆盖转发头时，才应启用 `trustProxy`。额度耗尽的 HTTP 请求或升级请求会收到 `429` 状态码以及以秒为单位的 `Retry-After` 响应头（`HttpClient` 会将其解析为 `retryAfterMs`，而不会立即发起第二次派发；由于处理函数可能在提交写入操作后才返回 `429`，共享的 `RetryManager` 默认策略要求设置 `idempotent: true` 才会自动重试 HTTP `429`）。当单客户端窗口与全局窗口同时耗尽时，限流器仅在 `clientRefusals` 下记录一次拒绝而不扣除任一预算，返回 `limit: maxRequests`，并按 `resetAt = Math.max(client.resetAt, global.resetAt)` 计算重置时间，以确保 `retryAfter` 覆盖两个窗口。

调用 `requestLimiter.getStats()` 可查看 `totals` 下的实时准入统计总量：`{ admitted, refunded, clientRefusals, globalRefusals }`（统计自创建或上次调用 `destroy()` 以来准入/退还的额度单位数以及拒绝次数；`destroy()` 会将这四个计数器重置为 `0`）。在已建立的 WebSocket 连接上，调用方会收到 Netron 限流错误。无法发送下一帧的流，或者在拒绝响应尚未处理完期间仍持续发送数据的对端，会以 WebSocket 状态码 `1013` 关闭连接。对于此类关闭，应采用有界退避重连策略进行处理。位于可选 `whitelist` 中的键可绕过上述两项上限。独立的守护进程各自维护独立的时间窗口。在通过传输层准入检查后，方法级鉴权仍会照常执行。

## 连接限制与生命周期 {#connection-limits-and-lifecycle}

`Netron` 通过单个连接管理器强制实施 `maxTotalConnections`（默认 **100**）和 `maxConnectionsPerPeer`（默认 **10**）。待处理的入站问候（greeting）也会占用容量。出站 HTTP 对等端句柄同样计入限制；入站 HTTP 请求则使用其传输中间件的限制。在从仅针对这些设置发出警告的旧版本升级之前，请根据实测峰值并发量配置限制。

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()` 会报告实际连接数、各对等端连接数以及传输字节总数。在断开连接、握手被拒绝和关闭时，槽位都会被释放，包括从未启动监听服务器的客户端。

对等端 ID 仅作为路由标识，**并非身份认证**。入站问候无法替换已连接的标识。请为每个并发的已认证主体使用单独的 `Netron` 实例；在同一服务器上复用某个标识之前，需先断开旧连接。ID 长度限制在 256 个字符以内，且不能包含空白字符或控制字符。问候消息必须小于等于 4096 字节，并在 `connectTimeout` 内完成。

Netron 统一负责重连以及对等端握手。对于其管理的套接字，原始传输层重连会被禁用，以防止出现相互竞争的恢复循环。停止 Netron 会取消待处理的握手和重连；迟到完成的结果将被关闭。

只有当所有已配置的服务器传输都可用并成功启动时，启动才会成功。如果任一监听器启动失败，Netron 会等待其余工厂（factory）完成处理，然后通过与 `stop()` 相同的清理路径关闭所有已创建的监听器和连接。迟到的工厂不会在启动失败后遗留套接字。WebSocket 的就绪状态会等待原生监听器完成，包括主机解析以及外部 HTTP 服务器。绑定错误会拒绝启动，而不是返回一个就绪的适配器。在选项或 `ws://host:0` 地址中使用端口 `0` 会向操作系统请求一个空闲端口；它绝不会选择协议默认端口。
并发调用的 `stop()` 会加入该生命周期；在清理运行期间，新的 `start()` 或 `connect()` 调用会被拒绝。配置仍保留以供重试。

关闭失败会被如实上报，而不会被视为正常停止。其他资源仍会被释放；关闭失败的监听器会保持注册状态，以便 `stop()` 可以重试。对于因清理不完整而遗留的监听器，`start()` 不能将其视为就绪状态。重试前请检查原始启动错误以及任何清理错误。

持久化的 RPC 连接在断开前会一直处于租借状态。连接池大小、空闲清理和连接池心跳选项适用于直接通过 `connectionManager` 管理的未租借备用连接；它们既不会创建额外的 RPC 套接字，也不会驱逐原本处于空闲状态的持久化对等端。`ConnectionManager` 会在检出（checkout）/获取（acquire）/出错/关闭时取消过时的健康探测，对传输关闭操作进行串行化（在 `stop()` 中等待正在关闭的连接），在 `connection:idle` 后重新检查空闲候选连接，并隔离监听器异常。`BaseConnection` 会将解码后的二进制数据包直接交给唯一的 `BinaryTransportAdapter` → `RemotePeer` 监听器，无需重新编码，同时只要注册了额外的监听器，仍会按顺序派发 `'packet'` / `'message'` 事件。传输层的保活机制（keepalive）负责维护其存活性。

## TLS {#tls}

Netron 传输目前暂未暴露内置的 TLS/`tls` 选项。请在进程前端的负载均衡器、入口网关（ingress）或反向代理处终止 TLS——HTTP 和 WebSocket 可以顺畅地穿过这些组件。对于主机之间的 TCP 通信，请通过私有网络或隧道运行。

Unix 套接字不需要传输加密；其访问控制由文件系统权限负责。

## 同一服务，多种传输方式——有何变化？ {#same-service-multiple-transports--what-changes}

服务代码中没有任何变化。相同的分发逻辑、相同的调用授权，以及相同的错误映射（HTTP 会额外执行 `MiddlewarePipeline`）。传输层对方法体是不可见的。

客户端存在几点差异：

- **浏览器**只能使用 HTTP 和 WebSocket。
- **流式方法**（返回 `AsyncIterable<T>`）需要 WS、TCP 或 Unix —— HTTP 无法进行流式传输。
- **WS 连接状态**在多次调用之间持续存在。初始凭据会在每次调用前重新验证；凭据吊销和角色变更不会在连接时被冻结。HTTP 则按请求进行认证。

## 传输注册表 {#the-transport-registry}

传输是可插拔的。**每个 `Netron` 实例都拥有自己的注册表**（在构造函数中通过 `new TransportRegistry()` 创建），它会自动注册 `tcp`、`ws`/`websocket` 和 `unix`。你可以通过实现传输接口并将其注册**到该实例上**来添加自定义传输：

```typescript
import { Netron } from '@omnitron-dev/titan/netron';
// ITransport ships from the http entry point — that is currently its only
// public path, though the interface itself is transport-agnostic.
import type {
  ITransport, ITransportConnection, ITransportServer,
  TransportOptions, TransportAddress,
} from '@omnitron-dev/titan/netron/transport/http';

class QuicTransport implements ITransport {
  readonly name = 'quic';
  readonly capabilities = {
    streaming: true, bidirectional: true, binary: true,
    reconnection: true, multiplexing: true, server: true,
  };

  async connect(address: string, options?: TransportOptions): Promise<ITransportConnection> {
    throw new Error('not implemented');
  }
  async createServer(options?: TransportOptions): Promise<ITransportServer> {
    throw new Error('not implemented');
  }
  isValidAddress(address: string) { return address.startsWith('quic://'); }
  parseAddress(address: string): TransportAddress {
    return { protocol: 'quic', host: 'localhost', port: 4433 };
  }
}

// registerTransport takes a *factory*, not the class itself.
netron.registerTransport('quic', () => new QuicTransport());
netron.registerTransportServer('quic', { name: 'quic', options: { port: 4433 } });
```

除非先注册了该名称，否则 `registerTransportServer` 会抛出 `NotFound`，因此这两个调用是有顺序要求的。

请在每个提供自定义传输服务的 Netron 实例上注册这些传输。实例拥有其自身的传输注册表。

## 跨运行时传输可用性 {#cross-runtime-transport-availability}

| 运行时 | HTTP | WebSocket | TCP | Unix |
| ------- | ---- | --------- | --- | ---- |
| Node    | ✓    | ✓         | ✓   | ✓    |
| Bun     | ✓    | ✓         | ✓   | ✓    |
| Deno    | ✓    | ✓         | ✓   | ✓    |
| 浏览器  | ✓    | ✓         | —   | —    |

新建的 `Netron` 实例已经内置了 `tcp`、`ws`/`websocket` 和 `unix`。**HTTP 永远不会自动注册**——在启动 HTTP 服务器之前，请先在实例上注册它：

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

对于浏览器环境，请使用 [Netron 浏览器客户端](../../frontend/netron/browser.md)。

## HTTP 故障与截止时间 {#http-failures-and-deadlines}

Titan 和浏览器客户端通过相同的 `netron-protocol` 契约解码 HTTP 错误。数字错误码、十进制字符串错误码以及共享符号错误码在对等端、直连和每请求提示（per-request-hint）路径上都会保留其类别。未知的应用符号会保留在 `details.errorCode` 中，并以 HTTP 失败状态作为类别。请求头、关联头（correlation header）和链路追踪头（trace header）在解码后仍会保留。401/403 拒绝响应绝不能被转换为内部错误或可重试的服务中断。

请求截止时间涵盖响应头和响应体读取全过程。在 HTTP 服务器上，有效的调用截止时间取 `requestTimeout` 与调用方 `hints.timeout` 中较小的正值（上限为 `2_147_483_647` 毫秒；`requestTimeout: 0` 会禁用服务器上限，而调用方传入的正值提示依然生效）。顺序批处理中的每一项都从批处理开始时计算各自的截止时间，并在超时的前序项进行回退清理时保持顺序。快速路径和中间件调用都会在 `getCurrentInvocationContext()` 和 `NetronMiddlewareContext` 上暴露 `signal`（`AbortSignal`）和 `deadline`（本地 `performance.now()` 时钟），并在中间件、处理器和异步生成器 yield 前后检查取消状态；被中断的处理器会持续在 `finishing` 中被跟踪，以便 `HttpServer.drain()` 等待它们完成（最长不超过排空超时时间）。Node Netron HTTP 客户端（`HttpTransportClient`、`HttpConnection`、`HttpRemotePeer`）会自动继承父调用的 `signal`/`deadline`，仅在网络传输中发送剩余的相对 `hints.timeout`，并在 `/netron/invoke` 的 POST 请求上强制执行 `redirect: 'error'`。每个并发请求都有自己独立的取消控制器；关闭连接会取消所有待处理的请求。通过 `connection.send()` 发送的有效请求会将传输故障和远端拒绝传播给其调用方。超时仅表示未收到确认，并不意味着远端变更已被撤销。

## 反模式 {#anti-patterns}

- **默认绑定全部四种传输方式。** 每开启一种传输方式就意味着多一个端口和一处攻击面。请仅绑定所需的传输。
- **在服务间热路径中使用 HTTP。** 每次调用的成帧开销会成为主导瓶颈。在集群内部请使用 TCP 或 WS。
- **为短生命周期客户端使用 WebSocket。** 连接、发起一次调用然后断开的短生命周期客户端会反复付出建立连接的开销。HTTP 会更简单。
- **将数据包上限保留为默认的 16 MiB。** 请将 `maxPacketSize`（以及 HTTP 的 `maxRequestSize`）调低至你的契约实际所需的规模——这能防止不可信对等端传输上的意外内存放大。
