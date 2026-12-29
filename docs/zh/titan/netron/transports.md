---
sidebar_position: 2
id: "zh/titan/netron/transports"
slug: "/zh/docs/titan/netron/transports"
title: "传输协议"
description: "HTTP、WebSocket、TCP、Unix — 如何选择以及如何配置。"
locale: "zh"
canonicalId: "titan/netron/transports"
canonicalSha256: "3bfd744d8d648b5a"
---

# 传输协议 {#transports}

传输协议是 Netron 所使用的线协议。Netron 内置了四种传输协议，每一种都需要显式启用。无论你绑定了哪种传输协议，同一个 `@Service` 类都可以通过相同的调用约定和相同的中间件栈来访问。

## 四种传输协议 {#the-four-transports}

| 传输协议   | 适用场景                                            | 延迟    | 吞吐量     | 流式传输  |
| ---------- | --------------------------------------------------- | ------- | ---------- | --------- |
| HTTP       | 浏览器、REST 集成、反向代理环境                     | 中      | 低–中      | 否        |
| WebSocket  | 浏览器订阅、持久客户端会话                          | 低      | 高         | 是        |
| TCP        | 集群内服务间通信                                    | 最低    | 最高       | 是        |
| Unix       | Sidecar、CLI ↔ 守护进程、低开销本地 IPC             | 最低    | 最高       | 是        |

## 配置传输协议 {#configuring-transports}

**在启动前**于应用的 `Netron` 实例上注册传输协议。`registerTransportServer` 用于保存服务器配置；`app.start()` 会启动所有已注册的监听器：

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

`registerTransportServer(name, { name, options })` 接收一个传输协议键名、一个服务器标签以及一个 `options` 配置对象（`{ host?, port?, path?, … }`）。只有你启动的传输协议才会被绑定。未受限的已发布服务可通过每一个已绑定的传输协议访问。你可以在服务或成员声明处限制其远程暴露面：

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

实际的暴露面是服务限制与成员限制的交集。省略 `transports` 表示不添加任何限制；`[]` 表示拒绝所有远程传输协议。`ws` 会规范化为 `websocket`。自定义传输协议使用的是其实现的 `name`，而非监听器标签。无效的声明会在发布阶段失败。这些限制既不会启动监听器，也不能替代身份认证和权限控制。

服务器会决定入站传输协议。请求头或 RPC 参数无法选择另一个传输协议身份。HTTP 调用与批处理、持久连接的方法调用以及属性操作都会强制执行相同的边界。服务发现、OpenAPI 以及返回的嵌套服务接口都会展示对应的暴露面；即使调用已知的服务名称或定义 ID 也无法绕过这一限制。受信任的进程内调用仍作为本地操作执行。

如果接口发现因传输限制而被拒绝，客户端会收到与未知服务相同的“服务未找到”响应。服务器会记录一条包含所请求服务、对等端 ID 以及实际入站传输协议的警告日志，以便运维人员区分路由被拒与未发布的服务，同时不会向调用方暴露私有服务信息。

转发的定义会携带可选的传输限制。网关无法放宽这些限制；来自早期发布者且不含这些字段的定义在传输层面仍保持不受限制。远程转发还需要显式的[网关 ACL](./authentication.md#forwarding-through-a-gateway)。

## 何时选择何种协议 {#when-to-choose-what}

### HTTP {#http}

在以下场景选择 HTTP：

- 浏览器直接调用你的服务。（仅当你需要流式传输或长连接会话时才使用 WebSocket。）
- 客户端与服务器之间存在反向代理（NGINX、云负载均衡器、K8s Ingress）。HTTP/1.1 无需特殊配置即可穿透这些代理。
- 你希望端点可以通过 curl 直接调试。

代价：每次调用都会有 HTTP 帧封装开销（约 50–200 µs）。对于人工操作触发的流量而言这微不足道，但在服务间高频热路径上则影响显著。在 Node.js 上，`HttpNativeServer` 会将较小的 HTTP `200` `application/json` `/netron/invoke` 响应（`<= 4096` 个字符，且不带 `content-encoding`）直接写入带背压排空机制的 `ServerResponse`，而不会将其包装在 Web `ReadableStream` 中。

### WebSocket {#websocket}

在以下场景选择 WebSocket：

- 你需要服务端推送（订阅、长周期事件）。
- 你需要持久会话（每个连接仅需完成一次认证，并在后续多次调用中复用）。
- 你希望从浏览器发起调用时拥有较低的单次调用开销。

代价：服务器需要维护连接状态。WebSocket 是有状态的；会受到单 Pod 连接数上限的约束。

### TCP {#tcp}

在以下场景选择 TCP：

- 位于私有网络背后的集群内部服务端到服务端通信。
- 你需要尽可能低的延迟。
- 你不需要经过反向代理（TCP 无法穿透大多数仅支持 HTTP 的代理）。

代价：每对对等端之间维护一条持久 TCP 连接。RPC 调用在该连接上多路复用；无需额外的连接池。

### Unix 套接字 {#unix-sockets}

在以下场景选择 Unix 套接字：

- 同一主机上的两个进程需要通信（sidecar 模式、CLI ↔ 守护进程）。
- 你希望通过文件系统权限实现操作系统级别的访问控制。
- 你希望实现零 TCP/TLS 开销。

限制：仅限同一主机。Omnitron CLI 即通过 Unix 套接字与本地监控器（supervisor）通信。

## 通用传输选项 {#transport-options--common}

所有传输协议都扩展自一个共享的 `TransportOptions` 基类（`netron/transport/types.ts`）。最常用的字段如下：

| 选项                | 默认值                                      | 作用                                              |
| ------------------- | ------------------------------------------- | ------------------------------------------------- |
| `port` / `path`     | —                                           | 监听位置（通过服务器 `options` 设置）             |
| `host`              | `'0.0.0.0'`（TCP/WS）、`'localhost'`（HTTP） | 绑定的网络接口                                    |
| `maxPacketSize`     | `16 * 1024 * 1024`（16 MiB）                | 入站数据包的硬性上限，在解码前检查                |
| `connectTimeout`    | `10_000`                                    | 客户端和服务器建立传输连接及对等端问候的超时期限  |
| `requestTimeout`    | `5_000`                                     | 单次请求超时时间                                  |
| `streamTimeout`     | `30_000`                                    | 空闲流超时时间                                    |
| `keepAlive`         | `{ enabled?, interval?, timeout? }`         | 保活配置对象                                      |
| `compression`       | `false`                                     | 启用消息压缩                                      |

特定传输协议的选项在此基础上叠加：

- **WebSocket** — `maxPayload`、`perMessageDeflate`、`handshakeTimeout`、`protocols`、`pathPrefix`。
- **TCP** — `noDelay`（禁用 Nagle 算法）、`keepAliveDelay`、`allowHalfOpen`。
- **HTTP** — `cors`、`maxRequestSize`（例如 `'10mb'`）、`keepAliveTimeout`、`customRoutes`、`maxAsyncGeneratorItems`、`pathPrefix`。

**不存在**统一的 `maxPayloadBytes` / `keepAliveMs` / `connectionTimeoutMs` 选项——这些名称并不存在；请使用上文列出的真实选项名称。

## 在 HTTP 和 WebSocket 之间共享请求预算 {#share-a-request-budget-across-http-and-websocket}

为每个进程创建一个限流器，并将同一个对象传递给服务相同客户端的监听器。一个客户端键在两种传输协议之间共享同一个固定时间窗口。限流器同时还为所有客户端维护一个全局固定时间窗口。每个窗口在收到首个被接纳的请求时开始计时，并在 `windowMs` 后重置。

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

HTTP 会在读取请求体之前预留 1 个配额单位。包含 N 次调用的批处理请求在第一个处理器运行之前需要额外消耗 N−1 个单位。如果该批处理超出了剩余配额，入站请求仍会被计入消耗，且不会执行任何处理器。打开一个 WebSocket 连接以及发起一次调用或任务，各自都会消耗 1 个单位。当窗口已满时，已经在途的请求仍可正常完成响应。

默认键为远端套接字地址。仅当监听器只能通过受信任的代理访问，且该代理会覆写普通请求和升级请求上的转发头时，才可启用 `trustProxy`。配额耗尽的 HTTP 请求或升级请求会收到 `429` 状态码及以秒为单位的 `Retry-After` 响应头（`HttpClient` 会将其解析为 `retryAfterMs`，而不会发起第二次派发；共享的 `RetryManager` 默认策略要求在自动重试 HTTP `429` 前具备 `idempotent: true`，因为处理器可能在提交写入之后才返回 `429`）。当单客户端窗口和全局窗口同时耗尽时，限流器会在 `clientRefusals` 下将该拒绝计为一次，同时不扣减任一预算，报告 `limit: maxRequests`，并计算 `resetAt = Math.max(client.resetAt, global.resetAt)` 以确保 `retryAfter` 覆盖两个窗口。

调用 `requestLimiter.getStats()` 可在 `totals` 下查看实时的准入统计总数：`{ admitted, refunded, clientRefusals, globalRefusals }`（统计自创建或上次调用 `destroy()` 以来被准入/退还的配额单位数及拒绝次数，`destroy()` 会将这四个计数器重置为 `0`）。在已建立的 WebSocket 连接上，调用方会收到 Netron 限流错误。如果某个流无法传递下一帧，或者对等端在拒绝仍处于待处理状态时继续发送数据，连接将以 WebSocket 状态码 1013 关闭。请使用带上限的重连退避策略来处理该关闭。位于可选 `whitelist` 中的键可绕过这两个上限。独立的守护进程各自维护独立的时间窗口。方法级授权检查仍会在传输层准入之后执行。

## 连接限制与生命周期 {#connection-limits-and-lifecycle}

`Netron` 通过单个连接管理器强制执行 `maxTotalConnections`（默认 **100**）和 `maxConnectionsPerPeer`（默认 **10**）。待处理的入站问候也会占用容量。出站 HTTP 对等端句柄同样计入配额；入站 HTTP 请求则使用其传输中间件自身的限制。若要从仅对这些设置发出警告的旧版本升级，请先根据实测并发峰值配置这些限制。

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()` 会报告实际连接数、单对等端连接数以及传输字节总数。在断开连接、握手被拒或关闭时，占用的槽位会被释放，从未启动过监听服务器的客户端也不例外。

对等端 ID 只是路由身份，**并非身份认证**。入站问候无法替换已连接的身份。请为每个并发的已认证主体使用独立的 `Netron` 实例；在同一服务器上复用同一身份之前，请先断开旧连接。ID 长度限制为 256 个字符以内，且不得包含空白字符或控制字符。问候消息必须控制在 4096 字节以内，并在 `connectTimeout` 内完成。

Netron 将重连与对等端握手一并纳入统一管理。由其托管的套接字会禁用底层原始传输的自动重连，从而避免相互竞争的恢复循环。停止 Netron 会取消待处理的握手和重连；延迟到达的结果会被直接关闭。

只有当所有已配置的服务器传输协议均可用并成功启动时，启动才会成功。如果任一监听器启动失败，Netron 会等待其他工厂完成处理，然后通过与 `stop()` 相同的清理路径关闭所有已创建的监听器和连接。延迟完成创建的工厂也不会在启动失败后遗留套接字。WebSocket 的就绪状态会等待原生监听器就绪，包括主机解析以及外部 HTTP 服务器。绑定错误会直接导致启动失败，而不会返回一个就绪的适配器。在选项或 `ws://host:0` 地址中指定端口 `0` 会向操作系统请求一个空闲端口；它绝不会选择协议默认端口。
并发调用 `stop()` 会汇入同一生命周期流程；当清理正在进行时，新的 `start()` 或 `connect()` 调用会被拒绝。原有配置仍会保留以便重试。

关闭失败会被报告出来，而不会被当作正常停止处理。其他资源仍会被释放；失败的监听器会保持注册状态，以便 `stop()` 能够重试。`start()` 无法在因清理不完整而遗留的监听器之上宣称就绪。在重试之前，请检查原始启动错误以及所有清理错误。

持久 RPC 连接在断开前会一直处于租用状态。连接池大小、空闲清理和连接池心跳选项仅适用于直接通过 `connectionManager` 管理的未租用备用连接；它们既不会创建额外的 RPC 套接字，也不会驱逐原本处于空闲状态的持久对等端。持久连接本身的存活性由传输层的保活机制负责。

## TLS {#tls}

Netron 传输协议目前不提供内置的 TLS/`tls` 选项。请在进程前端的负载均衡器、Ingress 或反向代理处终结 TLS——HTTP 和 WebSocket 均可顺畅穿透这些组件。对于跨主机的 TCP 通信，请将其运行在私有网络或隧道之上。

Unix 套接字无需传输加密；其访问控制通过文件系统权限实现。

## 同一服务，多种传输层——有哪些变化？ {#same-service-multiple-transports--what-changes}

服务代码无需任何改动。调度逻辑、中间件栈和错误映射均保持一致，传输层对方法体而言完全透明。

客户端存在以下几点差异：

- **浏览器** 仅能使用 HTTP 和 WebSocket。
- **流式方法**（返回 `AsyncIterable<T>`）需要 WS、TCP 或 Unix——HTTP 不支持流式传输。
- **WS 连接状态**在多次调用之间持续保持。每次调用前都会重新验证初始凭证；凭证吊销与角色变更不会在建立连接时被冻结。HTTP 则按每次请求进行身份认证。

## 传输层注册表 {#the-transport-registry}

传输层采用可插拔设计。**每个 `Netron` 实例都拥有独立的注册表**（在构造函数中通过 `new TransportRegistry()` 创建），并会自动注册 `tcp`、`ws`/`websocket` 和 `unix`。要添加自定义传输层，请实现传输层接口并将其注册**到实例上**：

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

除非对应名称已事先注册，否则 `registerTransportServer` 会抛出 `NotFound` 错误，因此这两个调用必须按顺序执行。

请在每个提供服务的 Netron 实例上注册自定义传输层。实例自身拥有其传输层注册表。

## 跨运行时传输层可用性 {#cross-runtime-transport-availability}

| 运行时 | HTTP | WebSocket | TCP | Unix |
| ------ | ---- | --------- | --- | ---- |
| Node   | ✓    | ✓         | ✓   | ✓    |
| Bun    | ✓    | ✓         | ✓   | ✓    |
| Deno   | ✓    | ✓         | ✓   | ✓    |
| 浏览器 | ✓    | ✓         | —   | —    |

新建的 `Netron` 实例默认已包含 `tcp`、`ws`/`websocket` 和 `unix`。
**HTTP 永远不会自动注册**——在启动 HTTP 服务器之前，需先在实例上注册它：

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

在浏览器环境中，请使用 [Netron 浏览器客户端](../../frontend/netron/browser.md)。

## HTTP 失败处理与截止时间 {#http-failures-and-deadlines}

Titan 与浏览器客户端通过相同的 `netron-protocol` 契约解码 HTTP 错误。无论在对等节点、直连还是单次请求提示路径上，数值、十进制字符串及共享符号错误码都会保留其错误类别。未知的应用层符号错误码保留在 `details.errorCode` 中，并以 HTTP 失败状态作为错误类别。请求、关联（correlation）与链路追踪（trace）请求头会在解码过程中得以保留。401/403 拒绝响应不得被转换为内部错误或可重试的服务中断。

请求截止时间同时涵盖响应头和响应体的读取消费。每个并发请求都拥有独立的取消控制器；关闭连接会取消所有待处理请求。通过 `connection.send()` 发送的有效请求会将传输层失败与远端拒绝传播给调用方。超时仅表示未收到确认，并不代表远端变更已被撤销。

## 反模式 {#anti-patterns}

- **默认绑定全部四种传输层。** 每个开放的传输层都对应一个端口和攻击面。请仅绑定实际需要的传输层。
- **在服务间热路径中使用 HTTP。** 每次调用的成帧开销会成为主要瓶颈。在集群内部请使用 TCP 或 WS。
- **为短生命周期客户端使用 WebSocket。** 连接、发起一次调用随即断开的短生命周期客户端会反复付出连接建立的开销。此时使用 HTTP 更为简单。
- **将数据包上限保留在默认的 16 MiB。** 请根据契约的实际需要调低 `maxPacketSize`（以及 HTTP 的 `maxRequestSize`）——这有助于防范不可信对等方传输层上的意外内存放大风险。
