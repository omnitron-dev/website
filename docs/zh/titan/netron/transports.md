---
sidebar_position: 2
id: "zh/titan/netron/transports"
slug: "/zh/docs/titan/netron/transports"
title: "传输层"
description: "HTTP、WebSocket、TCP、Unix —— 如何选型与配置。"
locale: "zh"
canonicalId: "titan/netron/transports"
canonicalSha256: "7fab247f93d7e835"
---

# 传输层 {#transports}

传输层（transport）是 Netron 所使用的底层线协议（wire protocol）。系统内置了四种传输方式，均需按需启用（opt-in）。同一个 `@Service` 类可通过你绑定的任意传输方式访问，并共用完全相同的调用约定和中间件栈。

## 四种传输方式 {#the-four-transports}

| 传输方式   | 适用场景                                   | 延迟 | 吞吐量 | 流式传输 |
| ---------- | ------------------------------------------ | ---- | ------ | -------- |
| HTTP       | 浏览器、REST 集成、反向代理环境            | 中   | 低–中  | 否       |
| WebSocket  | 浏览器订阅、持久客户端会话                 | 低   | 高     | 是       |
| TCP        | 集群内部的服务间通信                       | 最低 | 最高   | 是       |
| Unix       | Sidecar、CLI ↔ 守护进程、低开销本地 IPC    | 最低 | 最高   | 是       |

## 配置传输层 {#configuring-transports}

在应用**启动前**，向应用的 `Netron` 实例注册传输层。`registerTransportServer` 用于保存服务器配置；调用 `app.start()` 时则会启动已注册的监听器：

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

`registerTransportServer(name, { name, options })` 接收传输方式键名、服务器标签以及一个 `options` 配置对象（`{ host?, port?, path?, … }`）。只有实际启动的传输层才会被绑定。未受限的已发布服务可通过每一个已绑定的传输层访问。你可以在服务或成员声明处限制其远程暴露范围：

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

实际生效的暴露范围是服务限制与成员限制的交集。省略 `transports` 表示不添加限制；`[]` 表示拒绝所有远程传输。`ws` 会被规范化为 `websocket`。自定义传输层使用其实现的 `name`，而非监听器标签。无效的声明会在发布阶段失败。这些限制不会启动监听器，也不能替代身份认证与权限控制。

入站传输方式由服务器决定，请求头或 RPC 参数无法指定其他传输身份。HTTP 调用与批处理、持久连接上的方法调用以及属性操作均强制执行同一边界。服务发现、OpenAPI 以及返回的嵌套服务接口都会反映对应的暴露范围；即使调用已知的服务名或定义 ID，也无法绕过该限制。可信的进程内调用仍保持为本地操作。

如果接口发现因传输限制而被拒绝，客户端收到的响应与请求未知服务时相同（均为未找到服务）。服务器会记录一条包含请求服务、对等节点 ID 和实际入站传输方式的警告日志，使运维人员能够在不向调用方暴露私有服务的前提下，区分“路由被拒绝”和“服务未发布”。

转发的服务定义可携带可选的传输限制。网关无法放宽这些限制；来自旧版发布端且不含这些字段的定义在传输层面上仍不受限制。远程转发还需要显式配置[网关 ACL](./authentication.md#forwarding-through-a-gateway)。

## 如何选型 {#when-to-choose-what}

### HTTP {#http}

在以下场景选择 HTTP：

- 浏览器直接调用你的服务。（仅在需要流式传输或长会话时使用 WebSocket。）
- 客户端与服务器之间存在反向代理（NGINX、云负载均衡器、K8s Ingress）。HTTP/1.1 无需特殊配置即可穿透这些代理。
- 你希望端点能够直接用 curl 调试。

代价：每次调用都会产生 HTTP 帧开销（约 50–200 µs）。这对人工交互流量来说可以忽略不计，但对服务间的热点调用路径影响显著。在 Node.js 上，对于较小的 HTTP `200` `application/json` `/netron/invoke` 响应（`<= 4096` 个字符，且无 `content-encoding`），`HttpNativeServer` 会通过背压排空（backpressure draining）直接将其写入 `ServerResponse`，而不是包装为 Web `ReadableStream`。

### WebSocket {#websocket}

在以下场景选择 WebSocket：

- 你需要服务端推送（订阅、长生命周期事件）。
- 你需要持久会话（每个连接仅需完成一次认证，即可在多次调用中复用）。
- 你希望浏览器端拥有较低的单次调用开销。

代价：服务端需要维护连接状态。WebSocket 是有状态协议，因此会受限于单个 Pod 的连接数上限。

### TCP {#tcp}

在以下场景选择 TCP：

- 位于私有网络之后的集群内部服务端对服务端通信。
- 你需要尽可能低的延迟。
- 你不需要经过反向代理（TCP 无法穿透大多数仅支持 HTTP 的代理）。

代价：每对对等节点之间建立一条持久 TCP 连接。RPC 调用会在该连接上多路复用，因此不需要额外的连接池。

### Unix 套接字 {#unix-sockets}

在以下场景选择 Unix 套接字：

- 同一主机上的两个进程需要通信（Sidecar 模式、CLI ↔ 守护进程）。
- 你希望通过文件系统权限实现操作系统级别的访问控制。
- 你希望完全消除 TCP/TLS 开销。

限制：仅限同一主机内使用。Omnitron CLI 即通过 Unix 套接字与本地监管进程（supervisor）通信。

## 传输层通用选项 {#transport-options--common}

所有传输层都继承自共享的 `TransportOptions` 基类（`netron/transport/types.ts`）。最常用的字段如下：

| 选项 | 默认值 | 作用 |
| --- | --- | --- |
| `port` / `path` | — | 监听地址（通过服务器 `options` 设置） |
| `host` | `'0.0.0.0'` (TCP/WS), `'localhost'` (HTTP) | 要绑定的网络接口 |
| `maxPacketSize` | `16 * 1024 * 1024` (16 MiB) | 入站数据包大小硬上限，在解码前检查 |
| `connectTimeout` | `10_000` | 客户端与服务端的传输建立及对等握手（greeting）超时时间 |
| `requestTimeout` | `5_000` (基础默认值); `HttpNativeServer` 上为 `30_000` (`0` 表示禁用) | 单次请求超时时间 |
| `streamTimeout` | `30_000` | 空闲流超时时间 |
| `keepAlive` | `{ enabled?, interval?, timeout? }` | 保活（Keepalive）配置对象 |
| `compression` | `false` | 启用消息压缩 |

各传输层特有的选项会叠加在其之上：

- **WebSocket** — `maxPayload`、`perMessageDeflate`、`handshakeTimeout`、`protocols`、`pathPrefix`。
- **TCP** — `noDelay`（禁用 Nagle 算法）、`keepAliveDelay`、`allowHalfOpen`。
- **HTTP** — `cors`、`maxRequestSize`（例如 `'10mb'`）、`keepAliveTimeout`、`customRoutes`、`maxAsyncGeneratorItems`、`pathPrefix`。

**不存在**统一的 `maxPayloadBytes` / `keepAliveMs` / `connectionTimeoutMs` 选项——这些名称并不存在，请使用上文列出的实际选项名。

## 在 HTTP 与 WebSocket 之间共享请求配额 {#share-a-request-budget-across-http-and-websocket}

每个进程创建一个限流器（limiter），并将同一个对象传递给服务于同一批客户端的监听器。单个客户端键在两种传输方式之间共享一个固定时间窗口。限流器同时还为所有客户端维护一个全局固定窗口。每个窗口均在首个被放行的请求到达时启动，并在经过 `windowMs` 后重置。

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

HTTP 会在读取请求体之前预扣一个配额单位。包含 N 个调用的批处理在首个处理器运行前还需要再扣除 N−1 个单位。如果批处理超出剩余配额，该入站请求仍会计入配额，但不会运行任何处理器。建立 WebSocket 连接以及发起调用或任务各消耗一个单位。当窗口已满时，正在进行中的请求仍可正常完成响应。

默认的键是远端套接字地址。仅当监听器只能通过可信代理访问，且该代理会覆写普通请求与升级请求上的转发头时，才应启用 `trustProxy`。配额耗尽的 HTTP 请求或升级请求会收到 `429` 状态码及以秒为单位的 `Retry-After` 响应头（`HttpClient` 会将其解析为 `retryAfterMs` 而不会发起第二次分发；共享的 `RetryManager` 默认策略要求设置 `idempotent: true` 才会自动重试 HTTP `429`，因为处理器可能在提交写操作后才返回 `429`）。当单个客户端窗口与全局窗口同时耗尽时，限流器会将此次拒绝计入 `clientRefusals` 一次且不扣减任一配额，返回 `limit: maxRequests`，并计算 `resetAt = Math.max(client.resetAt, global.resetAt)`，使 `retryAfter` 能够覆盖两个窗口。

调用 `requestLimiter.getStats()` 可查看 `totals` 下的实时准入统计：`{ admitted, refunded, clientRefusals, globalRefusals }`（分别统计自创建或上次调用 `destroy()` 以来准入/退还的配额单位数以及拒绝次数；调用 `destroy()` 会将这四个计数器全部重置为 `0`）。在已建立的 WebSocket 连接上，调用方会收到 Netron 限流错误。无法发送下一帧的流，或者在拒绝仍处于挂起状态时继续发送数据的对等节点，将以 WebSocket 关闭码 1013 关闭连接。请使用有界重连退避（bounded reconnect backoff）策略处理此类关闭。位于可选 `whitelist` 中的键可绕过这两个上限。不同的守护进程各自维护独立的窗口。在通过传输层准入之后，方法级授权仍会继续执行。

## 连接限制与生命周期 {#connection-limits-and-lifecycle}

`Netron` 通过一个连接管理器强制执行 `maxTotalConnections`（默认为 **100**）和 `maxConnectionsPerPeer`（默认为 **10**）。待处理的入站握手会占用连接容量。出站 HTTP 对等节点句柄也会计入其中；入站 HTTP 请求则使用其自身的传输中间件限制。如果你是从仅发出警告的旧版本升级而来，请先根据实测峰值并发量配置这些限制。

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()` 会报告当前实际连接数、每个对等节点的连接计数以及传输字节总数。在连接断开、握手被拒及关闭时，占用的名额会被释放，从未启动监听服务器的客户端也是如此。

对等节点 ID（peer ID）只是路由标识，**并非身份认证**。入站握手无法替换已经连接的同名标识。请为每一个并发的已认证主体使用独立的 `Netron` 实例；在同一服务器上复用同一标识之前，请先断开旧连接。ID 长度限制为 256 个字符，且不得包含空白字符或控制字符。握手消息大小必须不超过 4096 字节，并在 `connectTimeout` 内完成。

Netron 统一负责重连与对等节点握手。由其接管的套接字会禁用原始传输层的重连机制，以防止出现相互竞争的恢复循环。停止 Netron 会取消待处理的握手与重连；迟到的连接结果会被关闭。

只有当所有已配置的服务器传输层均可用并成功启动时，启动才会成功。如果任意监听器失败，Netron 会等待其他工厂（factory）完成结算，然后通过与 `stop()` 相同的清理路径关闭所有已创建的监听器与连接。延迟完成的工厂不会在启动失败后留下孤立的套接字。WebSocket 就绪状态会等待原生监听器完成，包括主机解析和外部 HTTP 服务器就绪。绑定错误会拒绝启动，而不会返回一个就绪的适配器。在选项或 `ws://host:0` 地址中将端口设为 `0` 会向操作系统请求空闲端口；它绝不会选用协议默认端口。并发调用 `stop()` 会加入当前清理生命周期；在清理运行期间，新的 `start()` 或 `connect()` 调用会被拒绝。配置信息会保留以便后续重试。

关闭失败会被如实报告，而不会被当作正常停止处理。其他资源仍会被释放；失败的监听器会保持注册状态，以便后续通过 `stop()` 重试。对于清理未完成而残留的监听器，`start()` 不能声明其已就绪。请在重试前先排查原始启动错误及任何清理错误。

持久 RPC 连接在断开前会一直保持租用（leased）状态。连接池大小、空闲清理及连接池心跳选项仅适用于直接通过 `connectionManager` 管理的未租用备用连接；它们既不会额外创建 RPC 套接字，也不会驱逐原本处于空闲状态的持久对等连接。其存活性由传输层的保活（keepalive）机制负责维护。

## TLS {#tls}

Netron 传输层目前未暴露内置的 TLS/`tls` 选项。请在进程前端的负载均衡器、Ingress 或反向代理处终结 TLS——HTTP 与 WebSocket 可以顺畅地穿透这些组件。对于主机之间的 TCP 通信，请通过私有网络或隧道运行。

Unix 套接字无需传输层加密；其访问控制由文件系统权限负责。

## 同一服务，多种传输方式——有何变化？ {#same-service-multiple-transports--what-changes}

服务代码中没有任何变化。相同的分发逻辑、相同的中间件栈、相同的错误映射。传输层对方法体是不可见的。

客户端存在几点差异：

- **浏览器**只能使用 HTTP 和 WebSocket。
- **流式方法**（返回 `AsyncIterable<T>`）需要 WS、TCP 或 Unix——HTTP 无法进行流式传输。
- **WS 连接状态**在多次调用之间持续存在。每次调用前都会重新验证初始凭据；凭据吊销和角色变更不会在连接建立时冻结。HTTP 则按请求逐次鉴权。

## 传输注册表 {#the-transport-registry}

传输方式是可插拔的。**每个 `Netron` 实例都拥有自己的注册表**（在构造函数中调用 `new TransportRegistry()`），该注册表会自动注册 `tcp`、`ws`/`websocket` 和 `unix`。要添加自定义传输，只需实现传输接口并将其注册**到实例上**：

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

如果尚未注册该名称，`registerTransportServer` 会抛出 `NotFound` 异常，因此这两次调用是有顺序要求的。

请在每个提供对应传输服务的 Netron 实例上注册自定义传输。实例拥有其自身的传输注册表。

## 跨运行时传输可用性 {#cross-runtime-transport-availability}

| 运行时 | HTTP | WebSocket | TCP | Unix |
| ------ | ---- | --------- | --- | ---- |
| Node   | ✓    | ✓         | ✓   | ✓    |
| Bun    | ✓    | ✓         | ✓   | ✓    |
| Deno   | ✓    | ✓         | ✓   | ✓    |
| 浏览器 | ✓    | ✓         | —   | —    |

全新的 `Netron` 实例已内置注册 `tcp`、`ws`/`websocket` 和 `unix`。
**HTTP 从不会自动注册**——请在启动 HTTP 服务器之前先在实例上注册它：

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

对于浏览器环境，请使用 [Netron 浏览器客户端](../../frontend/netron/browser.md)。

## HTTP 故障与截止时间 {#http-failures-and-deadlines}

Titan 和浏览器客户端通过相同的 `netron-protocol` 契约解码 HTTP 错误。数值错误码、十进制字符串错误码和共享符号错误码在对等节点（peer）、直连以及按请求提示（per-request-hint）路径上均保留其错误类别。未知的应用层符号错误码会保留在 `details.errorCode` 中，并以 HTTP 失败状态码作为错误类别。请求头、关联头和追踪头在解码后仍然保留。401/403 拒绝响应绝不能被转换为内部错误或可重试的服务中断。

请求截止时间同时涵盖响应头接收和响应体读取过程。每个并发请求都有各自的取消控制器；关闭连接会取消所有待处理的请求。通过 `connection.send()` 发送的有效请求会将传输故障和远端拒绝传播给调用方。超时仅表示未收到确认，并不代表远端的变更操作已被撤销。

## 反模式 {#anti-patterns}

- **默认绑定全部四种传输方式。** 每个开放的传输方式都意味着一个端口和一处攻击面。请仅绑定实际需要的传输方式。
- **在服务间热路径上使用 HTTP。** 每次调用的成帧开销会成为主导瓶颈。在集群内部请使用 TCP 或 WS。
- **对短生命周期客户端使用 WebSocket。** 连接、发起一次调用然后断开的短生命周期客户端会反复承担建立连接的开销。此时 HTTP 更简单。
- **将数据包上限保留为默认的 16 MiB。** 请根据契约实际需要调低 `maxPacketSize`（以及 HTTP 的 `maxRequestSize`）——这有助于防止不受信任对等节点传输上的意外内存放大。
