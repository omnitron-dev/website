---
sidebar_position: 2
id: "zh/titan/netron/transports"
slug: "/zh/docs/titan/netron/transports"
title: "传输协议"
description: "HTTP、WebSocket、TCP、Unix —— 如何选择与配置。"
locale: "zh"
canonicalId: "titan/netron/transports"
canonicalSha256: "20c1e87cf940b905"
---

# 传输协议 {#transports}

传输协议是 Netron 用于通信的底层线路协议。内置了四种传输协议，均需按需显式启用。同一个 `@Service` 类可通过你绑定的任意传输协议访问，且遵循相同的调用约定和中间件栈。

## 四种传输协议 {#the-four-transports}

| 传输协议   | 适用场景                                            | 延迟    | 吞吐量     | 流式传输  |
| ---------- | --------------------------------------------------- | ------- | ---------- | --------- |
| HTTP       | 浏览器、REST 集成、反向代理环境                     | 中等    | 低到中等   | 否        |
| WebSocket  | 浏览器订阅、持久客户端会话                          | 低      | 高         | 是        |
| TCP        | 集群内部的服务间通信                                | 最低    | 最高       | 是        |
| Unix       | Sidecar、CLI ↔ 守护进程、低开销本地 IPC             | 最低    | 最高       | 是        |

## 配置传输协议 {#configuring-transports}

在应用**启动之前**，先在应用的 `Netron` 实例上注册传输协议。`registerTransportServer` 用于保存服务端配置；`app.start()` 会启动所有已注册的监听器：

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

`registerTransportServer(name, { name, options })` 接收一个传输协议键、一个服务端标签以及一个 `options` 配置对象（`{ host?, port?, path?, … }`）。只有启动的传输协议才会被绑定。未受限制的已发布服务可通过每一个已绑定的传输协议访问。你可以在服务或成员声明处限制其远程暴露面：

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

最终生效的暴露面是服务级限制与成员级限制的交集。省略 `transports` 表示不添加限制；`[]` 表示拒绝所有远程传输协议。`ws` 会被规范化为 `websocket`。自定义传输协议使用其实现中的 `name`，而非监听器标签。无效声明会在发布阶段失败。这些限制不会自动启动监听器，也不能替代身份认证与权限控制。

服务端会自行判定入站传输协议。请求头或 RPC 参数无法伪造或选择其他传输协议身份。HTTP 调用与批处理、持久连接上的方法调用以及属性操作均强制执行相同的边界。服务发现、OpenAPI 文档以及返回的嵌套服务接口都会反映对应的暴露面；即使直接调用已知的服务名称或定义 ID 也无法绕过该限制。受信任的进程内调用仍作为本地操作执行。

如果接口发现被传输协议限制拒绝，客户端收到的响应与请求未知服务时完全相同（即未找到服务）。服务端会记录一条警告日志，包含所请求的服务、对端 ID（peer ID）以及实际的入站传输协议，从而让运维人员能够区分是被拒绝的路由还是缺失的服务发布，同时避免向调用方暴露私有服务。

转发的服务定义可携带可选的传输协议限制。网关无法放宽这些限制；来自早期发布者且不包含这些字段的定义仍不受传输协议限制。远程转发还需要显式配置[网关 ACL](./authentication.md#forwarding-through-a-gateway)。

## 如何选型 {#when-to-choose-what}

### HTTP {#http}

以下情况选择 HTTP：

- 浏览器直接调用你的服务（仅在需要流式传输或长连接会话时再使用 WebSocket）。
- 客户端与服务端之间存在反向代理（如 NGINX、云负载均衡器、K8s Ingress）。HTTP/1.1 无需特殊配置即可穿透这些代理。
- 需要能够直接使用 curl 调试的端点。

开销：每次调用都会产生 HTTP 帧封装开销（约 50–200 µs）。对于人工触发的流量来说可以忽略不计，但在服务间热路径上会比较明显。在 Node.js 上，`HttpNativeServer` 会将 `AbortController` 绑定到 `res.once('close', ...)`（若客户端在读取请求体期间断开连接，则以状态码 `499` 结算限流器），直接复用无请求体的 `Request` 实例而不进行克隆，并将较小的 HTTP `200` `application/json` `/netron/invoke` 响应（`<= 4096` 个字符且无 `content-encoding`）通过背压排空（backpressure draining）直接写入 `ServerResponse`，而不是将其包装在 Web `ReadableStream` 中。

### WebSocket {#websocket}

以下情况选择 WebSocket：

- 需要服务端推送（如订阅、长生命周期事件）。
- 需要持久会话（每个连接只需进行一次鉴权，即可在后续多次调用中复用）。
- 希望在浏览器端获得较低的单次调用开销。

开销：服务端需要维护连接状态。WebSocket 是有状态的协议，通常受单 Pod 连接数上限的约束。

### TCP {#tcp}

以下情况选择 TCP：

- 私有网络内、集群内部的服务端到服务端通信。
- 需要尽可能低的延迟。
- 不需要经过反向代理（TCP 无法穿透大多数仅支持 HTTP 的代理）。

开销：每对对端之间维持一条持久 TCP 连接。RPC 调用在该连接上多路复用，无需额外的连接池。

### Unix 套接字 {#unix-sockets}

以下情况选择 Unix 套接字：

- 同一主机上的两个进程需要通信（如 sidecar 模式、CLI ↔ 守护进程）。
- 希望通过文件系统权限实现操作系统级的访问控制。
- 希望零 TCP/TLS 开销。

限制：仅限同一主机内使用。Omnitron CLI 使用 Unix 套接字与本地监管进程（supervisor）通信。

## 通用传输选项 {#transport-options--common}

所有传输协议都扩展自共享的 `TransportOptions` 基类（`netron/transport/types.ts`）。最常用的字段如下：

| 选项                | 默认值                 | 作用                                            |
| ------------------- | ---------------------- | ----------------------------------------------- |
| `port` / `path`     | —                      | 监听地址（通过服务端 `options` 设置）           |
| `host`              | `'0.0.0.0'`（TCP/WS），`'localhost'`（HTTP） | 要绑定的网络接口             |
| `maxPacketSize`     | `16 * 1024 * 1024`（16 MiB） | 入站数据包的硬性上限，在解码前检查        |
| `connectTimeout`    | `10_000`               | 客户端和服务端的传输建立与对端握手超时时间      |
| `requestTimeout`    | 基础为 `5_000`；`HttpNativeServer` 上为 `30_000`（`0` 表示禁用） | 单次请求超时时间 |
| `streamTimeout`     | `30_000`               | 空闲流超时时间                                  |
| `keepAlive`         | `{ enabled?, interval?, timeout? }` | 保活配置对象                       |
| `compression`       | `false`                | 是否启用消息压缩                                |

各传输协议特有的选项叠加在其之上：

- **WebSocket** — `maxPayload`、`perMessageDeflate`、`handshakeTimeout`、`protocols`、`pathPrefix`。
- **TCP** — `noDelay`（禁用 Nagle 算法）、`keepAliveDelay`、`allowHalfOpen`。
- **HTTP** — `cors`、`maxRequestSize`（例如 `'10mb'`）、`keepAliveTimeout`、`customRoutes`、`maxAsyncGeneratorItems`、`pathPrefix`。

**不存在**统一的 `maxPayloadBytes` / `keepAliveMs` / `connectionTimeoutMs` 选项——这些名称并不存在，请使用上文列出的实际字段名。

## 在 HTTP 与 WebSocket 之间共享请求配额 {#share-a-request-budget-across-http-and-websocket}

每个进程创建一个限流器，并将同一个对象传递给服务于同一批客户端的各监听器。每个客户端键在两种传输协议之间共享一个固定时间窗口；限流器同时还为所有客户端维护一个全局固定时间窗口。每个窗口均从其首次接受请求时开始计时，并在 `windowMs` 后重置。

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

HTTP 在读取请求体之前会先预留 1 个配额单位。包含 N 次调用的批处理在第一个处理程序运行之前还需要额外预留 N−1 个单位。如果该批处理超出了剩余配额，入站请求仍会计入配额消耗，但不会执行任何处理程序。建立 WebSocket 连接以及发起一次调用或任务各自消耗 1 个单位。当窗口配额已满时，已经在处理中的请求仍可正常完成响应。

默认的限流键为远端套接字地址。仅当监听器只能通过可信代理访问，且该代理会在普通请求和协议升级请求上覆写转发头时，才应启用 `trustProxy`。配额耗尽的 HTTP 请求或升级请求会收到 `429` 状态码以及以秒为单位的 `Retry-After` 响应头（`HttpClient` 会将其解析为 `retryAfterMs`，而不会立即发起第二次分发；共享的 `RetryManager` 默认策略要求设置 `idempotent: true` 才会自动重试 HTTP `429`，因为处理程序可能在提交写入后才返回 `429`）。当单客户端窗口与全局窗口同时耗尽时，限流器会将此次拒绝仅记入 `clientRefusals` 一次且不消耗任一预算，返回 `limit: maxRequests`，并计算 `resetAt = Math.max(client.resetAt, global.resetAt)`，使 `retryAfter` 能够同时覆盖两个窗口。

调用 `requestLimiter.getStats()` 可在 `totals` 下查看实时的准入统计总数：`{ admitted, refunded, clientRefusals, globalRefusals }`（统计自创建或上次调用 `destroy()` 以来准入/退还的配额单位及拒绝次数；`destroy()` 会将这四个计数器全部重置为 `0`）。在已建立的 WebSocket 连接上，调用方会收到一个 Netron 限流错误。无法发送下一帧的流，或在拒绝响应尚未完成时仍持续发送数据的对端，会以 WebSocket 状态码 1013 关闭连接。处理此类关闭时应使用有界重连退避策略。位于可选 `whitelist` 中的键可绕过这两项上限。彼此独立的守护进程各自维护独立的窗口。传输层准入通过后，仍会执行方法级鉴权。

## 连接限制与生命周期 {#connection-limits-and-lifecycle}

`Netron` 通过单一的连接管理器强制执行 `maxTotalConnections`（默认为 **100**）和 `maxConnectionsPerPeer`（默认为 **10**）。等待中的入站握手（greeting）也会占用连接配额。出站 HTTP 对端句柄同样计入配额；入站 HTTP 请求则使用各自传输中间件的限制。在从仅输出警告的旧版本升级之前，请根据实测峰值并发量配置这些限制。

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()` 会报告实际连接数、各对端的连接计数以及传输字节总数。连接断开、握手被拒或关闭时均会释放槽位，从未启动监听服务端的客户端也不例外。

对端 ID（peer ID）是一种路由身份标识，**而非身份认证**。入站握手无法替换已连接的身份。请为每个并发的已认证主体使用独立的 `Netron` 实例；在同一服务端上复用某身份之前，须先断开旧连接。ID 长度限制为 256 个字符，且不得包含空白字符或控制字符。握手消息的大小不得超过 4096 字节，且必须在 `connectTimeout` 内完成。

Netron 统一负责重连以及对端握手流程。对于由其接管的套接字，底层原始传输协议的重连会被禁用，从而避免出现相互竞争的恢复循环。停止 Netron 会取消所有挂起的握手与重连；延迟返回的结果也会被立即关闭。

只有当所有已配置的服务端传输协议均可用并成功启动时，启动才会成功。如果任一监听器启动失败，Netron 会等待其他工厂完成收敛，随后通过与 `stop()` 相同的清理路径关闭所有已创建的监听器与连接。延迟完成的工厂不会在启动失败后遗留孤立套接字。WebSocket 就绪状态会等待原生监听器（包括主机解析及外部 HTTP 服务器）准备完成。绑定错误会直接拒绝启动，而不会返回看似就绪的适配器。无论是在配置选项中还是在 `ws://host:0` 地址中，端口 `0` 都表示向操作系统请求一个空闲端口，绝不会选用协议默认端口。并发调用的 `stop()` 会加入当前生命周期；在清理进行期间，新的 `start()` 或 `connect()` 调用将被拒绝。原有配置仍会保留以便重试。

关闭失败会被如实上报，而不会被当作正常停止处理。其他资源仍会被释放；关闭失败的监听器会保持注册状态，以便 `stop()` 可以重试。对于因不完整清理而遗留的监听器，`start()` 不能将其视为就绪。请在重试前检查最初的启动错误及所有清理错误。

持久 RPC 连接在断开之前会一直保持租用状态。连接池大小、空闲清理和连接池心跳等选项仅适用于直接通过 `connectionManager` 管理的未租用备用连接；它们既不会创建额外的 RPC 套接字，也不会驱逐处于空闲状态的持久对端。`ConnectionManager` 会在检出、获取、出错或关闭时取消过期的健康探测，串行化传输关闭流程（在 `stop()` 中等待已在关闭中的连接），在触发 `connection:idle` 后重新检查空闲候选连接，并隔离监听器异常。当仅存在单一 `BinaryTransportAdapter` → `RemotePeer` 监听器时，`BaseConnection` 会将解码后的二进制数据包直接交付给它而无需重新编码；若还注册了其他监听器，则会继续按序投递 `'packet'` / `'message'` 事件。连接活性由传输层保活机制负责维护。

## TLS {#tls}

Netron 传输层目前未暴露内置的 TLS/`tls` 选项。请在进程前端的负载均衡器、Ingress 或反向代理处终结 TLS——HTTP 和 WebSocket 可以顺畅地穿过这些组件。对于主机之间的 TCP 通信，请通过私有网络或隧道运行。

Unix 套接字不需要传输加密；其访问控制依靠文件系统权限。

## 同一服务、多种传输协议——有何变化？ {#same-service-multiple-transports--what-changes}

服务代码无需任何改动。分发逻辑、中间件栈和错误映射完全相同。传输层对方法体而言是不可见的。

客户端存在几点差异：

- **浏览器**只能使用 HTTP 和 WebSocket。
- **流式方法**（返回 `AsyncIterable<T>`）需要 WS、TCP 或 Unix——HTTP 不支持流式传输。
- **WS 连接状态**在多次调用间持续存在。初始凭据会在每次调用前重新验证；凭据吊销和角色变更不会在建立连接时被冻结。HTTP 则是按请求进行身份验证。

## 传输注册表 {#the-transport-registry}

传输协议是可插拔的。**每个 `Netron` 实例都拥有自己的注册表**（在构造函数中通过 `new TransportRegistry()` 创建），并会自动注册 `tcp`、`ws`/`websocket` 和 `unix`。你可以通过实现传输接口并将其注册**到实例上**来添加自定义传输：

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

除非先注册了该名称，否则 `registerTransportServer` 会抛出 `NotFound`，因此这两次调用是有先后顺序的。

请在提供自定义传输服务的每个 Netron 实例上注册该传输。实例拥有其自身的传输注册表。

## 跨运行时的传输协议可用性 {#cross-runtime-transport-availability}

| 运行时 | HTTP | WebSocket | TCP | Unix |
| ------- | ---- | --------- | --- | ---- |
| Node    | ✓    | ✓         | ✓   | ✓    |
| Bun     | ✓    | ✓         | ✓   | ✓    |
| Deno    | ✓    | ✓         | ✓   | ✓    |
| 浏览器  | ✓    | ✓         | —   | —    |

新建的 `Netron` 实例已经包含 `tcp`、`ws`/`websocket` 和 `unix`。**HTTP 永远不会自动注册**——请在启动 HTTP 服务器之前将其注册到实例上：

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

对于浏览器环境，请使用 [Netron 浏览器客户端](../../frontend/netron/browser.md)。

## HTTP 故障与截止时间 {#http-failures-and-deadlines}

Titan 和浏览器客户端通过相同的 `netron-protocol` 契约来解码 HTTP 错误。在对等节点（peer）、直连和单次请求提示（per-request-hint）路径上，数值型、十进制字符串型以及共享符号型错误码均会保留其类别。未知的应用层符号会保留在 `details.errorCode` 中，并以 HTTP 失败状态作为类别。请求头、关联头和追踪头在解码后仍会保留。401/403 拒绝响应绝不能被转换为内部错误或可重试的服务中断。

请求截止时间（deadline）同时涵盖响应头和响应体的读取消耗。在 HTTP 服务器上，实际生效的调用截止时间为 `requestTimeout` 与调用方 `hints.timeout` 两者中较小的正值（上限为 `2_147_483_647` 毫秒；`requestTimeout: 0` 会禁用服务端上限，但调用方传入的正数提示仍然生效）。顺序批处理中的每一项均从批处理开始时起算各自的截止时间，并在前驱任务超时回退时保持顺序。快速路径和中间件调用都会在 `getCurrentInvocationContext()` 和 `NetronMiddlewareContext` 上暴露 `signal`（`AbortSignal`）和 `deadline`（本地 `performance.now()` 时钟），并在中间件、处理程序及异步生成器 yield 前后检查取消状态；被中断的处理程序会继续保留在 `finishing` 追踪集合中，以便 `HttpServer.drain()` 等待它们完成（最多等待至排空超时）。Node Netron HTTP 客户端（`HttpTransportClient`、`HttpConnection`、`HttpRemotePeer`）会自动继承父调用的 `signal`/`deadline`，在线路上仅传输剩余的相对 `hints.timeout`，并在 `/netron/invoke` POST 请求上强制执行 `redirect: 'error'`。每个并发请求都有自己独立的取消控制器；关闭连接会取消所有待处理请求。通过 `connection.send()` 发送的有效请求会将传输故障和远端拒绝传播给调用方。超时仅意味着未收到确认，并不代表远端变更已被撤销。

## 反模式 {#anti-patterns}

- **默认绑定全部四种传输协议。** 每个开放的传输协议都意味着一个端口和一个攻击面。请仅绑定所需的传输协议。
- **在服务间热路径上使用 HTTP。** 单次调用的成帧开销会成为瓶颈。在集群内部请使用 TCP 或 WS。
- **对短生命周期客户端使用 WebSocket。** 连接、发起一次调用后即断开的短生命周期客户端会反复付出建连开销。此时使用 HTTP 更简单。
- **将报文上限保留为默认的 16 MiB。** 请将 `maxPacketSize`（以及 HTTP 的 `maxRequestSize`）调小至契约实际所需的规模——这有助于防御非受信任对等传输上的意外内存放大风险。
