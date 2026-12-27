---
sidebar_position: 2
id: "zh/titan/netron/transports"
slug: "/zh/docs/titan/netron/transports"
title: "传输协议"
description: "HTTP、WebSocket、TCP、Unix —— 如何选择与配置。"
locale: "zh"
canonicalId: "titan/netron/transports"
canonicalSha256: "98f84a6370ebdf1d"
---

# 传输协议 {#transports}

传输协议是 Netron 使用的底层线缆协议。框架内置了四种传输协议，均按需显式启用。同一个 `@Service` 类可以通过你绑定的任意传输协议访问，且调用约定和中间件栈完全一致。

## 四种传输协议 {#the-four-transports}

| 传输协议 | 最适用场景 | 延迟 | 吞吐量 | 流式传输 |
| ---------- | --------------------------------------------------- | ------- | ---------- | --------- |
| HTTP       | 浏览器、REST 集成、反向代理环境 | 中 | 低至中 | 否 |
| WebSocket  | 浏览器订阅、持久客户端会话 | 低 | 高 | 是 |
| TCP        | 集群内部的服务间通信 | 最低 | 最高 | 是 |
| Unix       | Sidecar、CLI ↔ 守护进程、低开销本地 IPC | 最低 | 最高 | 是 |

## 配置传输协议 {#configuring-transports}

**在启动之前**，在应用的 `Netron` 实例上注册传输协议。`registerTransportServer` 用于保存服务器配置；`app.start()` 会启动已注册的监听器：

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
// WebSocket / TCP / Unix transports auto-register in Node; HTTP must be
// registered explicitly.

const app = await Application.create(AppModule);
const netron = app.netron!;

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http',      { name: 'api',  options: { port: 3000 } });
netron.registerTransportServer('websocket', { name: 'ws',   options: { port: 3001 } });
netron.registerTransportServer('tcp',       { name: 'tcp',  options: { port: 4001 } });
netron.registerTransportServer('unix',      { name: 'sock', options: { path: '/tmp/myapp.sock' } });
await app.start();
```

`registerTransportServer(name, { name, options })` 接收一个传输协议键名、一个服务器标签以及一个 `options` 配置对象（`{ host?, port?, path?, … }`）。只有你启动的传输协议才会被绑定。未受限制的已发布服务可通过每个已绑定的传输协议访问。你可以在服务声明或成员声明处限制其远程暴露面：

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

实际生效的暴露面是服务级限制与成员级限制的交集。省略 `transports` 表示不添加限制；`[]` 表示拒绝所有远程传输协议。`ws` 会被规范化为 `websocket`。自定义传输协议使用的是其实现的 `name`，而非监听器标签。无效的声明会在发布阶段失败。限制配置不会自动启动监听器，也不能替代身份认证和权限控制。

服务器负责确定入站传输协议。请求头或 RPC 参数无法选择其他传输协议身份。HTTP 调用与批处理、持久连接的方法调用以及属性操作均强制执行相同的边界。服务发现、OpenAPI 以及返回的嵌套服务接口都会呈现相应的暴露面；直接调用已知的服务名或定义 ID 也无法绕过该限制。受信任的进程内调用仍保持为本地操作。

如果接口发现被传输协议限制拒绝，客户端会收到与未知服务相同的“服务未找到”响应。服务器会记录一条包含所请求服务、对端 ID 以及实际入站传输协议的警告日志，从而让运维人员能够区分被拒绝的路由和缺失的发布项，同时不会向调用方暴露私有服务。

转发的定义会携带可选的传输协议限制。网关无法放宽这些限制；来自不带这些字段的旧版发布者的定义在传输协议上仍不受限制。远程转发还需要显式的[网关 ACL](./authentication.md#forwarding-through-a-gateway)。

## 如何选择 {#when-to-choose-what}

### HTTP {#http}

在以下场景中选择 HTTP：

- 浏览器直接调用你的服务。（仅在需要流式传输或长连接会话时才使用 WebSocket。）
- 客户端与服务器之间存在反向代理（NGINX、云负载均衡器、K8s Ingress）。HTTP/1.1 无需特殊配置即可穿透这些代理。
- 你希望端点能够直接使用 curl 进行调试。

开销：每次调用的 HTTP 帧封装开销（约 50–200 µs）。对于人工触发的流量可以忽略不计；但对于服务间通信的热路径而言则较为显著。

### WebSocket {#websocket}

在以下场景中选择 WebSocket：

- 你需要服务端推送（订阅、长生命周期事件）。
- 你需要持久会话（每个连接只需进行一次认证初始化，随后在多次调用中复用）。
- 你希望浏览器端拥有较低的单次调用开销。

开销：服务器上的连接状态开销。WebSocket 是有状态的；通常会受到单 Pod 连接数上限的限制。

### TCP {#tcp}

在以下场景中选择 TCP：

- 位于私有网络之后、集群内部的服务端到服务端通信。
- 你需要尽可能低的延迟。
- 你不需要经过反向代理（TCP 无法穿透大多数仅支持 HTTP 的代理）。

开销：每对通信节点之间保持一条持久 TCP 连接。RPC 调用在该连接上多路复用；无需额外的连接池。

### Unix 套接字 {#unix-sockets}

在以下场景中选择 Unix 套接字：

- 同一主机上的两个进程需要通信（sidecar 模式、CLI ↔ 守护进程）。
- 你希望通过文件系统权限实现操作系统级的访问控制。
- 你希望实现零 TCP/TLS 开销。

限制：仅限同一主机内使用。Omnitron CLI 使用 Unix 套接字与本地监控守护进程通信。

## 传输协议通用选项 {#transport-options--common}

所有传输协议都继承自共享的 `TransportOptions` 基类（`netron/transport/types.ts`）。最常用的字段如下：

| 选项 | 默认值 | 作用 |
| ------------------- | ---------------------- | ----------------------------------------------- |
| `port` / `path`     | —                      | 监听地址（通过服务器 `options` 设置） |
| `host`              | `'0.0.0.0'`（TCP/WS）、`'localhost'`（HTTP） | 要绑定的网络接口 |
| `maxPacketSize`     | `16 * 1024 * 1024`（16 MiB） | 入站数据包的硬性上限，在解码前检查 |
| `connectTimeout`    | `10_000`               | 客户端与服务器端的传输建连及对端握手超时时间 |
| `requestTimeout`    | `5_000`                | 单次请求超时时间 |
| `streamTimeout`     | `30_000`               | 空闲流超时时间 |
| `keepAlive`         | `{ enabled?, interval?, timeout? }` | 保活配置对象 |
| `compression`       | `false`                | 是否启用消息压缩 |

各传输协议的专属选项在此基础上叠加：

- **WebSocket** —— `maxPayload`、`perMessageDeflate`、`handshakeTimeout`、`protocols`、`pathPrefix`。
- **TCP** —— `noDelay`（禁用 Nagle 算法）、`keepAliveDelay`、`allowHalfOpen`。
- **HTTP** —— `cors`、`maxRequestSize`（例如 `'10mb'`）、`keepAliveTimeout`、`customRoutes`、`maxAsyncGeneratorItems`、`pathPrefix`。

**不**存在统一的 `maxPayloadBytes` / `keepAliveMs` / `connectionTimeoutMs` 选项——这些名称并不存在，请使用上面列出的真实选项名称。

## 在 HTTP 和 WebSocket 之间共享请求配额 {#share-a-request-budget-across-http-and-websocket}

每个进程创建一个限流器，并将同一个对象传递给服务同一批客户端的监听器。一个客户端键在两种传输协议之间共享同一个固定时间窗口。限流器同时还为所有客户端维护一个全局固定时间窗口。每个时间窗口从首个被接受的请求开始计时，并在 `windowMs` 后重置。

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

HTTP 会在读取请求体之前预占 1 个配额单位。包含 N 个调用的批处理请求会在首个处理器运行前再消耗 N−1 个单位。如果批处理超出剩余配额，该入站请求仍会被计入配额，且不会运行任何处理器。建立 WebSocket 连接以及发起一次调用或任务各自消耗 1 个单位。当时间窗口已满时，正在处理中的请求仍可完成响应。

默认键为远端套接字地址。仅当监听器只能通过可信代理访问，且该代理会覆盖普通请求和协议升级请求上的转发头时，才启用 `trustProxy`。配额耗尽的 HTTP 请求或升级请求会收到 `429` 状态码以及以秒为单位的 `Retry-After` 响应头。在已建立的 WebSocket 连接上，调用方会收到 Netron 速率限制错误。无法发送下一帧的流，或在拒绝响应仍待处理时持续发送数据的对端，会以 WebSocket 状态码 1013 关闭连接。请使用有界重连退避处理此类关闭。位于可选 `whitelist` 中的键会绕过这两项上限限制。独立的守护进程各自维护独立的时间窗口。在传输准入之后，方法级授权依然适用。

## 连接限制与生命周期 {#connection-limits-and-lifecycle}

`Netron` 通过同一个连接管理器强制执行 `maxTotalConnections`（默认 **100**）和 `maxConnectionsPerPeer`（默认 **10**）。待处理的入站握手也会占用容量。出站 HTTP 对端句柄同样计入配额；入站 HTTP 请求则使用其传输中间件的限制。在从此前仅对这些设置发出警告的旧版本升级前，请根据实测峰值并发量配置这些限制。

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()` 会报告实际连接数、按对端统计的连接数以及传输字节总数。连接断开、握手被拒以及关闭时都会释放槽位，这同样适用于从未启动监听服务器的客户端。

对端 ID 是路由标识，**并非身份认证**。入站握手无法替换已经连接的标识。请为每个并发的已认证主体使用独立的 `Netron` 实例；在同一服务器上复用某个标识之前，需先断开旧连接。ID 长度限制为 256 个字符，且不得包含空白字符或控制字符。握手消息大小不得超过 4096 字节，且必须在 `connectTimeout` 内完成。

Netron 将重连与对端握手一并接管。由其管理的套接字会禁用底层原始传输的自动重连，以防止出现相互竞争的恢复循环。停止 Netron 会取消待处理的握手与重连；延迟到达的结果会被关闭。

只有当所有配置的服务器传输协议都可用并成功启动后，启动才算成功。如果任何监听器启动失败，Netron 会等待其他工厂完成收敛，然后通过与 `stop()` 相同的清理路径关闭所有已创建的监听器和连接。延迟完成的工厂不会在启动失败后遗留套接字。WebSocket 的就绪检查会等待原生监听器完成，包括主机解析和外部 HTTP 服务器。绑定错误会直接拒绝启动，而不会返回一个就绪的适配器。在选项中指定端口 `0` 或使用 `ws://host:0` 地址时，会向操作系统请求分配一个空闲端口；它绝不会回退选择协议默认端口。
并发调用的 `stop()` 会加入该生命周期流程；在清理运行期间，新的 `start()` 或 `connect()` 调用会被拒绝。原有配置仍会保留以便重试。

关闭失败会被报告出来，而不会被当作正常停止处理。其他资源仍会被释放；失败的监听器会保持注册状态，以便 `stop()` 重试。当不完整清理遗留了监听器时，`start()` 无法声明就绪。重试前请先检查原始启动错误以及所有清理错误。

持久 RPC 连接在断开前会一直保持租用状态。连接池大小、空闲清理以及连接池心跳选项仅适用于直接通过 `connectionManager` 管理的未租用备用连接；它们既不会创建额外的 RPC 套接字，也不会驱逐原本空闲的持久对端连接。传输层保活负责维护其存活性。

## TLS {#tls}

Netron 传输协议目前未提供内置的 TLS/`tls` 选项。请在进程前端的负载均衡器、Ingress 或反向代理处终止 TLS —— HTTP 和 WebSocket 可以顺畅地穿透这些组件。对于跨主机的 TCP 通信，请将其运行在私有网络或隧道之上。

Unix 套接字不需要传输层加密；其访问控制由文件系统权限提供。

## 同一服务支持多种传输协议——有何变化？ {#same-service-multiple-transports--what-changes}

服务代码无需任何修改。相同的分发逻辑、相同的中间件栈、相同的错误映射。传输协议对方法体完全透明。

客户端存在几点差异：

- **浏览器**只能使用 HTTP 和 WebSocket。
- **流式方法**（返回 `AsyncIterable<T>`）需要 WS、TCP 或 Unix —— HTTP 不支持流式传输。
- **WS 连接状态**在多次调用之间保持持久。每次调用前都会重新校验初始凭据；权限撤销和角色变更不会在连接建立时被固化。HTTP 则按每次请求进行认证。

## 传输协议注册表 {#the-transport-registry}

传输协议是可插拔的。**每个 `Netron` 实例都拥有自己的注册表**（在构造函数中通过 `new TransportRegistry()` 创建），其中自动注册了 `tcp`、`ws`/`websocket` 和 `unix`。你可以通过实现传输协议接口并将其注册**到实例上**来添加自定义传输协议：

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

除非指定名称已先完成注册，否则 `registerTransportServer` 会抛出 `NotFound`，因此这两个调用必须按顺序执行。

请在每个需要提供该服务的 Netron 实例上注册自定义传输协议。实例本身拥有其传输协议注册表。

## 跨运行时传输协议可用性 {#cross-runtime-transport-availability}

| 运行时  | HTTP | WebSocket | TCP | Unix |
| ------- | ---- | --------- | --- | ---- |
| Node    | ✓    | ✓         | ✓   | ✓    |
| Bun     | ✓    | ✓         | ✓   | ✓    |
| Deno    | ✓    | ✓         | ✓   | ✓    |
| 浏览器  | ✓    | ✓         | —   | —    |

新创建的 `Netron` 实例默认已内置 `tcp`、`ws`/`websocket` 和 `unix`。
**HTTP 永远不会自动注册**——请在启动 HTTP 服务器之前先在实例上注册它：

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

对于浏览器环境，请使用 [Netron 浏览器客户端](../../frontend/netron/browser.md)。

## HTTP 失败处理与截止时间 {#http-failures-and-deadlines}

Titan 与浏览器客户端通过相同的 `netron-protocol` 契约解码 HTTP 错误。在对等节点、直连以及按请求提示（per-request-hint）路径上，数值、十进制字符串和共享符号错误码均会保留其类别。未知的应用层符号错误码会保留在 `details.errorCode` 中，并以 HTTP 失败状态码作为其类别。请求标头、关联标头和追踪标头在解码后均会保留。401/403 拒绝响应绝不应被转换为内部错误或可重试的服务中断。

请求截止时间同时涵盖响应头接收和响应体读取过程。每个并发请求都有独立的取消控制器；关闭连接会取消所有待处理请求。通过 `connection.send()` 发送的有效请求会将传输失败和远端拒绝传播给调用方。超时仅表示未收到确认响应，并不意味着远端变更已被撤销。

## 反模式 {#anti-patterns}

- **默认绑定全部四种传输协议。** 每开启一种传输协议，就会多出一个开放端口和攻击面。请仅绑定实际需要的传输协议。
- **在服务间热路径中使用 HTTP。** 每次调用的帧封装开销会成为主要瓶颈。在集群内部请使用 TCP 或 WS。
- **针对短生命周期客户端使用 WebSocket。** 连接后仅发起一次调用便断开的短生命周期客户端，会反复承担连接建立的开销。这种场景下 HTTP 更简单。
- **将数据包上限保留在 16 MiB 默认值。** 请根据契约的实际需要调低 `maxPacketSize`（以及 HTTP 的 `maxRequestSize`）——这有助于在不可信对等节点传输上防范意外的内存放大攻击。
