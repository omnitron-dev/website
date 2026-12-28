---
sidebar_position: 2
id: "zh/titan/netron/transports"
slug: "/zh/docs/titan/netron/transports"
title: "传输协议"
description: "HTTP、WebSocket、TCP、Unix——如何选择以及如何配置。"
locale: "zh"
canonicalId: "titan/netron/transports"
canonicalSha256: "7517a70b16ea8eb6"
---

# 传输协议 {#transports}

传输协议（transport）是 Netron 通信使用的线协议（wire protocol）。Netron 内置了四种传输协议，每种均为按需启用。同一个 `@Service` 类可通过你绑定的任意传输协议访问，且具有完全一致的调用约定与中间件栈。

## 四种传输协议 {#the-four-transports}

| 传输协议   | 适用场景                                            | 延迟 | 吞吐量 | 流式传输 |
| ---------- | --------------------------------------------------- | ---- | ------ | -------- |
| HTTP       | 浏览器、REST 集成、反向代理环境                      | 中   | 低–中  | 否       |
| WebSocket  | 浏览器订阅、持久客户端会话                           | 低   | 高     | 是       |
| TCP        | 集群内部的服务间通信                                 | 最低 | 最高   | 是       |
| Unix       | Sidecar、CLI ↔ 守护进程、低开销本地 IPC              | 最低 | 最高   | 是       |

## 配置传输协议 {#configuring-transports}

在**启动之前**，在应用的 `Netron` 实例上注册传输协议。`registerTransportServer` 用于保存服务端配置；`app.start()` 会启动所有已注册的监听器：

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

`registerTransportServer(name, { name, options })` 接收一个传输协议键名、一个服务端标签以及一个 `options` 配置对象（`{ host?, port?, path?, … }`）。只有你启动的传输协议才会被绑定。未受限的已发布服务可通过每个已绑定的传输协议访问。你可以在服务或成员声明处限制其远程暴露范围：

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

实际生效的暴露范围是服务级限制与成员级限制的交集。省略 `transports` 表示不添加限制；`[]` 表示拒绝所有远程传输协议。`ws` 会被规范化为 `websocket`。自定义传输协议使用的是其实现的 `name`，而非监听器标签。无效的声明会在发布阶段失败。这些限制不会启动监听器，也不能替代身份认证与权限控制。

服务端负责确定入口传输协议。请求头或 RPC 参数无法指定其他传输身份。HTTP 调用与批处理、持久连接上的方法调用以及属性操作都强制执行同一边界。服务发现、OpenAPI 以及返回的嵌套服务接口都会反映对应的暴露范围；直接调用已知的服务名或定义 ID 也无法绕过该限制。受信任的进程内调用仍保持为本地操作。

如果接口发现因传输限制而被拒绝，客户端会收到与未知服务相同的“服务未找到”响应。服务端则会记录一条警告日志，包含所请求的服务、对端 ID 和实际的入口传输协议，从而让运维人员在不向调用方暴露私有服务的前提下，区分“路由被拒绝”和“服务未发布”。

转发的定义可携带可选的传输限制。网关无法放宽这些限制；来自不支持这些字段的旧版发布者的定义仍不受传输协议限制。远程转发还需要显式的[网关 ACL](./authentication.md#forwarding-through-a-gateway)。

## 如何选择 {#when-to-choose-what}

### HTTP {#http}

在以下情况下选择 HTTP：

- 浏览器直接调用你的服务。（仅当需要流式传输或长会话时才使用 WebSocket。）
- 客户端与服务端之间存在反向代理（NGINX、云负载均衡器、K8s Ingress）。HTTP/1.1 无需特殊配置即可穿透这些代理。
- 你希望端点能够使用 curl 进行调试。

代价：每次调用的 HTTP 帧封装开销（约 50–200 µs）。对于人类触发的流量几乎可忽略不计，但对于高频服务间调用的热路径则影响显著。

### WebSocket {#websocket}

在以下情况下选择 WebSocket：

- 你需要服务端推送（订阅、长生命周期事件）。
- 你需要持久会话（每个连接只需完成一次认证设置，并在多次调用间复用）。
- 你希望从浏览器发起低单次调用开销的请求。

代价：服务端需要维护连接状态。WebSocket 是有状态的协议，受单 Pod 连接数上限约束。

### TCP {#tcp}

在以下情况下选择 TCP：

- 位于私有网络背后的集群内部服务端到服务端通信。
- 你需要尽可能低的延迟。
- 你不需要经过反向代理（TCP 无法穿透大多数纯 HTTP 代理）。

代价：每对对端之间建立一条持久 TCP 连接。RPC 调用在该连接上多路复用，无需额外的连接池。

### Unix 套接字 {#unix-sockets}

在以下情况下选择 Unix 套接字：

- 同一主机上的两个进程需要通信（Sidecar 模式、CLI ↔ 守护进程）。
- 你希望通过文件系统权限实现操作系统级别的访问控制。
- 你希望实现零 TCP/TLS 开销。

限制：仅限同一主机内使用。Omnitron CLI 即通过 Unix 套接字与本地守护进程管理器（supervisor）通信。

## 通用传输选项 {#transport-options--common}

所有传输协议都扩展自共享的 `TransportOptions` 基类（`netron/transport/types.ts`）。最常用的字段包括：

| 选项                | 默认值                                      | 作用                                              |
| ------------------- | ------------------------------------------- | ------------------------------------------------- |
| `port` / `path`     | —                                           | 监听位置（通过服务端 `options` 设置）             |
| `host`              | `'0.0.0.0'`（TCP/WS），`'localhost'`（HTTP） | 绑定的网络接口                                    |
| `maxPacketSize`     | `16 * 1024 * 1024`（16 MiB）                | 入站数据包的硬性上限，在解码前检查                |
| `connectTimeout`    | `10_000`                                    | 客户端与服务端的传输建立及对端握手超时时间        |
| `requestTimeout`    | `5_000`                                     | 单次请求超时时间                                  |
| `streamTimeout`     | `30_000`                                    | 空闲流超时时间                                    |
| `keepAlive`         | `{ enabled?, interval?, timeout? }`         | 保活配置对象                                      |
| `compression`       | `false`                                     | 是否启用消息压缩                                  |

各传输协议的专用选项叠加其上：

- **WebSocket** — `maxPayload`、`perMessageDeflate`、`handshakeTimeout`、`protocols`、`pathPrefix`。
- **TCP** — `noDelay`（禁用 Nagle 算法）、`keepAliveDelay`、`allowHalfOpen`。
- **HTTP** — `cors`、`maxRequestSize`（例如 `'10mb'`）、`keepAliveTimeout`、`customRoutes`、`maxAsyncGeneratorItems`、`pathPrefix`。

**不存在**统一的 `maxPayloadBytes` / `keepAliveMs` / `connectionTimeoutMs` 选项——这些名称并不存在，请使用上方列出的实际选项名。

## 在 HTTP 和 WebSocket 之间共享请求配额 {#share-a-request-budget-across-http-and-websocket}

每个进程创建一个限流器，并将同一个对象传递给服务同一批客户端的监听器。单个客户端键在两种传输协议之间共享一个固定时间窗口。限流器同时还为所有客户端维护一个全局固定时间窗口。每个窗口从首次接收请求时开始计时，并在 `windowMs` 后重置。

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

HTTP 会在读取请求体之前先预留 1 个配额单位。包含 N 个调用的批处理请求在首个处理函数运行前还需要额外预留 N−1 个单位。如果批处理大小超出剩余配额，该入口请求仍会计入配额，但不会运行任何处理函数。建立 WebSocket 连接以及发起一次调用或任务各自消耗 1 个单位。当窗口已满时，已在执行中的请求仍可正常返回响应。

默认键为远端套接字地址。仅当监听器完全位于会覆写普通请求与升级请求转发头的可信代理之后时，才应启用 `trustProxy`。配额耗尽的 HTTP 请求或升级请求会收到 `429` 状态码以及以秒为单位的 `Retry-After` 响应头（`HttpClient` 会将其解析为 `retryAfterMs`，且不会发起第二次调度）。当单客户端窗口与全局窗口同时耗尽时，限流器仅在 `clientRefusals` 中计入一次拒绝，不消耗任一预算，上报 `limit: maxRequests`，并计算 `resetAt = Math.max(client.resetAt, global.resetAt)`，使 `retryAfter` 覆盖两个窗口。

调用 `requestLimiter.getStats()` 可查看 `totals` 下的实时准入统计：`{ admitted, refunded, clientRefusals, globalRefusals }`（统计自创建以来或自上次调用 `destroy()` 以来已准入/退还的配额单位及拒绝次数；`destroy()` 会将这四个计数器全部重置为 `0`）。在已建立的 WebSocket 连接上，调用方会收到 Netron 限流错误。无法发送下一帧的流，或在拒绝仍处于挂起状态时持续发送数据的对端，将以 WebSocket 状态码 1013 关闭。请使用带上限的重连退避策略来处理该关闭。位于可选 `whitelist` 中的键可绕过这两项上限。独立的守护进程各自维护独立的时间窗口。在传输准入之后，仍会执行方法级授权检查。

## 连接限制与生命周期 {#connection-limits-and-lifecycle}

`Netron` 通过同一个连接管理器强制执行 `maxTotalConnections`（默认 **100**）和 `maxConnectionsPerPeer`（默认 **10**）。待处理的入站握手会占用连接容量。出站 HTTP 对端句柄同样计入总数；入站 HTTP 请求则使用其传输中间件的限制。在从仅发出警告的旧版本升级之前，请根据实测并发峰值配置这些限制。

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()` 会上报实际连接数、按对端统计的连接数以及传输字节总数。连接槽位会在断开连接、握手被拒绝以及关闭时释放，包括从未启动监听服务端的客户端。

对端 ID 是路由标识，**而非身份认证**。入站握手无法替换已连接的身份。请为每个并发的已认证主体使用独立的 `Netron` 实例；在同一服务端上复用同一身份前，需先断开旧连接。ID 长度限制为 256 个字符，且不得包含空白字符或控制字符。握手消息不得超过 4096 字节，且必须在 `connectTimeout` 内完成。

Netron 将重连机制与对端握手一并托管。对于其接管的套接字，底层传输重连会被禁用，以避免互相竞争的恢复循环。停止 Netron 会取消待处理的握手和重连；迟到的连接结果会被直接关闭。

只有当所有已配置的服务端传输协议均可用并成功启动时，启动才会成功。如果任一监听器启动失败，Netron 会等待其他工厂完成处理，然后通过与 `stop()` 相同的清理路径关闭所有已创建的监听器与连接。迟到的工厂无法在失败的启动后遗留未关闭的套接字。WebSocket 的就绪状态会等待原生监听器完成，包括主机解析和外部 HTTP 服务器。绑定错误会拒绝启动，而不会返回一个就绪的适配器。在选项或 `ws://host:0` 地址中将端口指定为 `0`，会向操作系统申请空闲端口，而绝不会回退为协议默认端口。并发调用 `stop()` 会加入同一生命周期；清理运行期间会拒绝新的 `start()` 或 `connect()` 调用，但配置会保留以便重试。

关闭失败会被直接上报，而不会被当作一次干净的停止。其余资源仍会被释放；失败的监听器会保持注册状态，以便通过 `stop()` 重试。`start()` 不会在未完成清理所遗留的监听器上宣告就绪。重试前请检查原始启动错误及任何清理错误。

持久 RPC 连接会保持租用状态直至断开。连接池大小、空闲清理以及连接池心跳选项仅适用于直接通过 `connectionManager` 管理的未租用备用连接；它们既不会创建额外的 RPC 套接字，也不会驱逐处于空闲状态的持久对端。持久连接的存活性由传输层保活机制负责。

## TLS {#tls}

Netron 传输协议目前未暴露内置的 TLS/`tls` 选项。请在进程前端的负载均衡器、Ingress 或反向代理处终结 TLS——HTTP 与 WebSocket 均可顺畅穿透这些组件。对于跨主机的 TCP 通信，请通过私有网络或隧道运行。

Unix 套接字无需传输加密；其访问控制由文件系统权限提供。

## 同一服务、多种传输协议——有何不同？ {#same-service-multiple-transports--what-changes}

服务代码无需做任何修改。调度逻辑、中间件栈和错误映射完全相同。传输协议对方法体完全透明。

客户端侧存在几点差异：

- **浏览器**仅能使用 HTTP 和 WebSocket。
- **流式方法**（返回 `AsyncIterable<T>`）需要 WS、TCP 或 Unix——HTTP 不支持流式传输。
- **WS 连接状态**会在多次调用间保持。初始凭据会在每次调用前重新校验；凭证吊销与角色变更不会在建立连接时被冻结。HTTP 则按每次请求进行认证。

## 传输注册表 {#the-transport-registry}

传输是可插拔的。**每个 `Netron` 实例都拥有自己的注册表**（在构造函数中通过 `new TransportRegistry()` 创建），并会自动注册 `tcp`、`ws`/`websocket` 和 `unix`。你可以通过实现传输接口并将其注册到**该实例**上来添加自定义传输：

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

除非先注册该名称，否则 `registerTransportServer` 会抛出 `NotFound`，因此这两个调用存在顺序要求。

请在每个提供自定义传输服务的 Netron 实例上注册这些传输。实例自身拥有其传输注册表。

## 跨运行时传输可用性 {#cross-runtime-transport-availability}

| 运行时 | HTTP | WebSocket | TCP | Unix |
| ------ | ---- | --------- | --- | ---- |
| Node   | ✓    | ✓         | ✓   | ✓    |
| Bun    | ✓    | ✓         | ✓   | ✓    |
| Deno   | ✓    | ✓         | ✓   | ✓    |
| 浏览器 | ✓    | ✓         | —   | —    |

新建的 `Netron` 实例已包含 `tcp`、`ws`/`websocket` 和 `unix`。
**HTTP 从不会自动注册**——请在启动 HTTP 服务器之前将其注册到实例上：

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

对于浏览器环境，请使用 [Netron 浏览器客户端](../../frontend/netron/browser.md)。

## HTTP 失败与截止时间 {#http-failures-and-deadlines}

Titan 和浏览器客户端通过同一套 `netron-protocol` 契约对 HTTP 错误进行解码。数字、十进制字符串以及共享符号错误码在对等端（peer）、直连和单次请求提示（per-request-hint）路径上均会保留其分类。未知的应用符号会保留在 `details.errorCode` 中，并以 HTTP 失败状态作为分类。请求头、关联头和追踪头在解码后会予以保留。401/403 拒绝响应绝不能被转换为内部错误或可重试的服务中断。

请求截止时间（deadline）同时涵盖响应头和响应体的读取。每个并发请求都有自己的取消控制器；关闭连接会取消所有待处理的请求。通过 `connection.send()` 发送的有效请求会将传输失败和远端拒绝传播给调用方。超时意味着尚未收到确认，并不代表远端的变更已被撤销。

## 反模式 {#anti-patterns}

- **默认绑定全部四种传输。** 每个开放的传输都对应一个端口和一处攻击面。请仅绑定所需的传输。
- **在服务间热路径中使用 HTTP。** 每次调用的成帧开销会成为主导瓶颈。在集群内部请使用 TCP 或 WS。
- **对短生命周期客户端使用 WebSocket。** 短生命周期客户端连接、发起一次调用后即断开，会反复付出建立连接的开销。此时 HTTP 更简单。
- **将数据包上限保留为默认的 16 MiB。** 请将 `maxPacketSize`（以及 HTTP 的 `maxRequestSize`）调低至契约实际所需的大小——这有助于防止不受信任对等端传输上的意外内存放大。
