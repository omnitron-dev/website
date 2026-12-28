---
sidebar_position: 2
id: "zh/titan/netron/transports"
slug: "/zh/docs/titan/netron/transports"
title: "传输协议"
description: "HTTP、WebSocket、TCP、Unix——如何选择以及如何配置。"
locale: "zh"
canonicalId: "titan/netron/transports"
canonicalSha256: "fc36c063e97b8338"
---

# 传输协议 {#transports}

传输协议（transport）是 Netron 使用的底层通信协议。内置提供四种传输协议，均需显式启用。无论绑定哪一种传输协议，同一个 `@Service` 类都可通过该协议访问，且保持一致的调用约定和中间件栈。

## 四种传输协议 {#the-four-transports}

| 传输协议   | 适用场景                                            | 延迟 | 吞吐量 | 流式传输 |
| ---------- | --------------------------------------------------- | ------- | ---------- | --------- |
| HTTP       | 浏览器、REST 集成、反向代理环境                      | 中      | 低–中      | 否        |
| WebSocket  | 浏览器订阅、持久客户端会话                           | 低      | 高         | 是        |
| TCP        | 集群内部的服务间通信                                 | 最低    | 最高       | 是        |
| Unix       | Sidecar、CLI ↔ 守护进程、低开销本地 IPC              | 最低    | 最高       | 是        |

## 配置传输协议 {#configuring-transports}

**启动前**在应用的 `Netron` 实例上注册传输协议。`registerTransportServer` 用于保存服务端配置；`app.start()` 会启动所有已注册的监听器：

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

`registerTransportServer(name, { name, options })` 接收一个传输协议键、一个服务端标签以及一个 `options` 配置对象（`{ host?, port?, path?, … }`）。只有已启动的传输协议才会被绑定。未受限制的已发布服务可通过每一个已绑定的传输协议访问。可在服务或成员声明处限制其远程暴露范围：

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

实际生效的暴露范围是服务限制与成员限制的交集。省略 `transports` 表示不加限制；`[]` 表示拒绝所有远程传输协议。`ws` 会规范化为 `websocket`。自定义传输协议使用其实现类的 `name`，而非监听器标签。无效的声明会在发布阶段失败。这些限制既不会启动监听器，也不能替代身份认证和权限控制。

服务端负责判定入站传输协议。请求头或 RPC 参数无法指定其他传输协议身份。HTTP 调用与批处理、持久连接上的方法调用以及属性操作均遵循同一边界。服务发现、OpenAPI 以及返回的嵌套服务接口都会展示对应的暴露范围；即使调用已知的服务名称或定义 ID 也无法绕过该限制。受信任的进程内调用仍作为本地操作处理。

如果接口发现被传输协议限制拒绝，客户端会收到与未知服务相同的“服务未找到”响应。服务端会记录一条包含所请求服务、对端 ID 以及实际入站传输协议的警告日志，使运维人员能够在不向调用方暴露私有服务的前提下，区分是被拒绝的路由还是缺失的发布。

转发的服务定义可携带可选的传输协议限制。网关无法放宽这些限制；来自较旧发布方、不含这些字段的服务定义仍不受传输协议限制。远程转发还需要显式配置[网关 ACL](./authentication.md#forwarding-through-a-gateway)。

## 如何选择 {#when-to-choose-what}

### HTTP {#http}

在以下情况下选择 HTTP：

- 浏览器需要直接调用你的服务。（仅当需要流式传输或长会话时才使用 WebSocket。）
- 客户端与服务端之间存在反向代理（NGINX、云负载均衡器、K8s Ingress）。HTTP/1.1 无需特殊配置即可穿透这些代理。
- 你希望端点可以直接通过 curl 调试。

开销：每次调用都会带来 HTTP 帧封装开销（约 50–200 µs）。对于人工触发的流量可以忽略不计；但对于服务间的高频热路径则影响显著。

### WebSocket {#websocket}

在以下情况下选择 WebSocket：

- 需要服务端推送（订阅、长周期事件）。
- 需要持久会话（每个连接只需完成一次鉴权，即可在多次调用间复用）。
- 希望在浏览器端获得较低的单次调用开销。

开销：需要在服务端维护连接状态。WebSocket 是有状态的，因此存在单 Pod 连接数上限。

### TCP {#tcp}

在以下情况下选择 TCP：

- 私有网络内集群内部的服务端到服务端通信。
- 需要尽可能低的延迟。
- 不需要经过反向代理（TCP 无法穿透大多数仅支持 HTTP 的代理）。

开销：每对对端之间保持一条持久 TCP 连接。RPC 调用会在该连接上多路复用，无需额外维护连接池。

### Unix 套接字 {#unix-sockets}

在以下情况下选择 Unix 套接字：

- 同一主机上的两个进程需要通信（Sidecar 模式、CLI ↔ 守护进程）。
- 希望通过文件系统权限实现操作系统级的访问控制。
- 希望实现零 TCP/TLS 开销。

限制：仅限同一主机内使用。Omnitron CLI 即通过 Unix 套接字与本地 supervisor 通信。

## 传输协议通用选项 {#transport-options--common}

所有传输协议都扩展自共享的 `TransportOptions` 基类（`netron/transport/types.ts`）。最常用的字段如下：

| 选项                | 默认值                                     | 作用                                                |
| ------------------- | ------------------------------------------ | --------------------------------------------------- |
| `port` / `path`     | —                                          | 监听地址（通过服务端 `options` 设置）               |
| `host`              | `'0.0.0.0'` (TCP/WS)、`'localhost'` (HTTP) | 要绑定的网络接口                                    |
| `maxPacketSize`     | `16 * 1024 * 1024` (16 MiB)                | 入站数据包的硬性上限，在解码前检查                  |
| `connectTimeout`    | `10_000`                                   | 客户端与服务端上建立传输连接与对端握手的超时时间    |
| `requestTimeout`    | `5_000`                                    | 单次请求超时时间                                    |
| `streamTimeout`     | `30_000`                                   | 空闲流超时时间                                      |
| `keepAlive`         | `{ enabled?, interval?, timeout? }`        | 保活配置对象                                        |
| `compression`       | `false`                                    | 启用消息压缩                                        |

各传输协议特有的选项会叠加在通用选项之上：

- **WebSocket** — `maxPayload`、`perMessageDeflate`、`handshakeTimeout`、`protocols`、`pathPrefix`。
- **TCP** — `noDelay`（禁用 Nagle 算法）、`keepAliveDelay`、`allowHalfOpen`。
- **HTTP** — `cors`、`maxRequestSize`（例如 `'10mb'`）、`keepAliveTimeout`、`customRoutes`、`maxAsyncGeneratorItems`、`pathPrefix`。

**不存在**统一的 `maxPayloadBytes` / `keepAliveMs` / `connectionTimeoutMs` 选项——这些名称并不存在，请使用上文列出的真实字段名。

## 在 HTTP 与 WebSocket 之间共享请求配额 {#share-a-request-budget-across-http-and-websocket}

每个进程创建一个限流器，并将同一个对象传递给服务相同客户端的各个监听器。单个客户端键在两种传输协议之间共享一个固定时间窗口。限流器同时还为所有客户端维护一个全局固定时间窗口。每个窗口均从收到首个被接受的请求时开始计时，并在经过 `windowMs` 后重置。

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

HTTP 在读取请求体之前会先预占 1 个配额单位。包含 N 次调用的批处理请求在第一个处理器运行前还需再消耗 N−1 个单位。如果批处理超出剩余额度，该入站请求仍会计入配额，但不会执行任何处理器。建立 WebSocket 连接以及发起一次调用或任务各自消耗 1 个单位。当窗口已满时，正在处理中的请求仍可完成响应。

默认的键是远端套接字地址。仅当监听器只能通过受信任的代理访问，且该代理会在普通请求与协议升级请求中覆写转发头时，才应启用 `trustProxy`。配额耗尽时的 HTTP 请求或协议升级请求会收到 `429` 状态码以及以秒为单位的 `Retry-After` 响应头。在已建立的 WebSocket 连接上，调用方会收到一个 Netron 限流错误。若某个流无法发送下一帧，或对端在拒绝响应尚未处理完时仍持续发送数据，连接将以 WebSocket 状态码 1013 关闭。处理该关闭事件时应采用有上限的重连退避策略。位于可选 `whitelist` 中的键会绕过这两项上限限制。各自独立的守护进程会维护彼此独立的计数窗口。通过传输层准入检查后，方法级授权校验仍会继续执行。

## 连接限制与生命周期 {#connection-limits-and-lifecycle}

`Netron` 通过同一个连接管理器强制执行 `maxTotalConnections`（默认 **100**）和 `maxConnectionsPerPeer`（默认 **10**）。待处理的入站握手请求同样占用配额。出站 HTTP 对端句柄也会计入统计；入站 HTTP 请求则使用各自传输中间件的限制。在从早期版本（这些配置在早期版本中仅输出警告）升级之前，请根据实测峰值并发量配置相应上限。

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()` 会报告实际连接数、按对端统计的连接数以及传输字节总数。连接断开、握手被拒以及关闭时都会释放配额槽位，这也包括从未启动监听服务端的客户端。

对端 ID 仅用作路由标识，**并非身份认证**。入站握手不能替换已经连接的身份。请为每个并发的已认证主体使用独立的 `Netron` 实例；在同一服务端上复用某身份之前，请先断开旧连接。ID 长度限制为 256 个字符，且不得包含空白字符或控制字符。握手消息的大小不得超过 4096 字节，且必须在 `connectTimeout` 内完成。

Netron 统一管理重连逻辑与对端握手。对于其接管的套接字，底层传输层的原始重连会被禁用，以避免出现相互竞争的恢复循环。停止 Netron 会取消所有待处理的握手与重连任务；随后才返回的结果会被直接关闭。

仅当所有已配置的服务端传输协议均可用并成功启动时，启动才会成功。如果任一监听器失败，Netron 会等待其余工厂函数全部完成状态落定，然后通过与 `stop()` 相同的清理路径关闭所有已创建的监听器和连接。即使某个工厂函数较晚返回，也不会在启动失败后遗留孤立套接字。WebSocket 就绪检测会等待原生监听器完成就绪，包括主机解析和外部 HTTP 服务器。绑定错误会直接拒绝启动，而不是返回一个看似就绪的适配器。无论是在选项中还是在 `ws://host:0` 地址中，端口 `0` 都表示向操作系统请求分配一个空闲端口，而绝不会选择协议默认端口。并发调用的 `stop()` 会加入同一清理生命周期；在清理进行期间，新的 `start()` 或 `connect()` 请求将被拒绝。相关配置会保留以便后续重试。

关闭过程中发生的失败会被明确上报，而不会被当作正常停止处理。其余资源仍会被正常释放；失败的监听器会保持注册状态，以便后续通过 `stop()` 重试。如果因清理未完成而遗留了监听器，`start()` 无法将其标记为就绪。在重试之前，请先排查最初的启动错误以及所有清理错误。

持久 RPC 连接在断开前会一直保持租用状态。连接池大小、空闲清理和连接池心跳等选项仅适用于直接通过 `connectionManager` 管理的未租用备用连接；它们既不会额外创建 RPC 套接字，也不会驱逐处于空闲状态的持久对端连接。其存活状态由传输层保活机制负责维护。

## TLS {#tls}

Netron 的传输协议目前尚未提供内置的 TLS/`tls` 选项。请在进程前端的负载均衡器、Ingress 或反向代理处终结 TLS——HTTP 和 WebSocket 可以顺畅地穿透这些组件。对于跨主机的 TCP 通信，请将其运行在私有网络或安全隧道之上。

Unix 套接字无需传输加密，其访问控制由文件系统权限负责。

## 同一服务、多种传输协议——有何差异？ {#same-service-multiple-transports--what-changes}

服务端业务代码无需任何修改。分发逻辑、中间件栈和错误映射完全相同。传输协议对方法体本身是透明的。

客户端方面存在以下几点差异：

- **浏览器**只能使用 HTTP 和 WebSocket。
- **流式方法**（返回 `AsyncIterable<T>`）需要 WS、TCP 或 Unix——HTTP 不支持流式传输。
- **WS 连接状态**在多次调用间持续存在。初始凭证会在每次调用前重新验证；凭证吊销与角色变更不会在建连时被固化。HTTP 则按请求逐次进行鉴权。

## 传输协议注册表 {#the-transport-registry}

传输协议是可插拔的。**每个 `Netron` 实例都拥有独立的注册表**（在构造函数中通过 `new TransportRegistry()` 创建），并自动注册 `tcp`、`ws`/`websocket` 和 `unix`。你可以通过实现传输协议接口并将其注册**到具体实例上**来扩展自定义传输协议：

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

如果该名称尚未先行注册，`registerTransportServer` 会抛出 `NotFound` 错误，因此这两个调用必须按顺序执行。

请在每个需要提供该服务的 Netron 实例上注册自定义传输协议。传输协议注册表归各实例所有。

## 跨运行时传输可用性 {#cross-runtime-transport-availability}

| 运行时 | HTTP | WebSocket | TCP | Unix |
| ------ | ---- | --------- | --- | ---- |
| Node   | ✓    | ✓         | ✓   | ✓    |
| Bun    | ✓    | ✓         | ✓   | ✓    |
| Deno   | ✓    | ✓         | ✓   | ✓    |
| 浏览器 | ✓    | ✓         | —   | —    |

新创建的 `Netron` 实例默认已包含 `tcp`、`ws`/`websocket` 和 `unix`。
**HTTP 永远不会自动注册**——在启动 HTTP 服务器之前，请先在实例上注册它：

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

在浏览器环境中，请使用 [Netron 浏览器客户端](../../frontend/netron/browser.md)。

## HTTP 故障与截止时间 {#http-failures-and-deadlines}

Titan 和浏览器客户端通过相同的 `netron-protocol` 契约解码 HTTP 错误。在对等节点、直连以及单次请求提示（per-request-hint）路径上，数字、十进制字符串和共享符号代码都会保留其类别。未知的应用符号会保留在 `details.errorCode` 中，并以 HTTP 失败状态作为类别。请求头、关联头和追踪头会在解码过程中保留下来。401/403 拒绝响应绝不能被转换为内部错误或可重试的服务中断。

请求截止时间同时涵盖响应头和响应体的读取。每个并发请求都有自己独立的取消控制器；关闭连接会取消所有待处理的请求。通过 `connection.send()` 发送的有效请求会将传输故障和远端拒绝传播给调用方。超时仅表示未收到确认，并不意味着远端变更已被撤销。

## 反模式 {#anti-patterns}

- **默认绑定全部四种传输协议。** 每个开放的传输都是一个端口和一个攻击面。请仅绑定所需的传输。
- **在服务间热路径中使用 HTTP。** 每次调用的成帧开销会成为主导瓶颈。在集群内部请使用 TCP 或 WS。
- **对短生命周期客户端使用 WebSocket。** 连接、发起一次调用后即断开的短生命周期客户端会反复付出建连开销。这种场景下 HTTP 更简单。
- **将数据包上限保留在默认的 16 MiB。** 请将 `maxPacketSize`（以及 HTTP 的 `maxRequestSize`）缩减到你的契约实际所需的大小——这可以防范不可信对等节点传输上的意外内存放大。
