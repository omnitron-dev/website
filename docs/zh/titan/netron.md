---
sidebar_position: 1
id: "zh/titan/netron"
slug: "/zh/docs/titan/netron"
title: "Netron 远程过程调用（RPC）"
description: "与传输层无关的 RPC 平面 —— 在 HTTP、WebSocket、TCP 与 Unix 上提供统一的服务接口。"
locale: "zh"
canonicalId: "titan/netron"
canonicalSha256: "2c1ba40b81d4213b"
---

# Netron 远程过程调用（RPC） {#netron-rpc}

Netron 是 Titan 内置的 RPC 平面。它只专注于一件事：接收一个 TypeScript 类，通过网络暴露其方法，并将传入的调用分派回对应的方法。其线缆传输格式为二进制 msgpack，接口契约即 TypeScript 接口。

本页是 Netron 的入口文档，具体机制请参阅：

| 页面                                              | 主题                                                   |
| ------------------------------------------------- | ------------------------------------------------------ |
| [服务](./netron/services.md)                      | 定义 `@Service` 类、描述符与对端（peer）               |
| [传输层](./netron/transports.md)                  | HTTP / WebSocket / TCP / Unix —— 适用场景与选型        |
| [中间件](./netron/middleware.md)                  | 每次调用的包装逻辑（鉴权、限流、链路追踪）             |
| [身份认证](./netron/authentication.md)            | 身份标识、声明（claim）与策略                          |
| [流式传输](./netron/streaming.md)                 | AsyncIterable 方法与背压控制                           |
| [多后端](./netron/multi-backend.md)               | 单客户端 → 多服务端、故障转移与负载均衡                |
| [序列化](./netron/serialization.md)               | 线缆格式、msgpack 与自定义编解码器                     |

## 快速上手 {#the-short-tour}

服务端 —— 定义服务，然后在运行中的 `Netron` 实例上绑定一个传输服务器：

```typescript
import { Service, Public } from '@omnitron-dev/titan/decorators';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

@Service('users@1.0.0')
class UsersService {
  @Public() async findById(id: string): Promise<User | null> { /* … */ }
}

const app = await Application.create(AppModule);
app.netron!.registerTransport('http', () => new HttpTransport());
app.netron!.registerTransportServer('http', { name: 'api', options: { host: '127.0.0.1', port: 3000 } });
await app.start();
```

客户端 —— 建立连接以获取 `RemotePeer`，随后解析出强类型代理：

```typescript
const peer  = await app.netron!.connect('http://127.0.0.1:3000');
const users = await peer.queryInterface<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');
```

这就是核心 API 接口面。版本控制、路由、序列化以及错误映射都在其底层自动完成（如需分布式链路追踪上下文传播，请在中间件与出站调用方中显式接入 `@omnitron-dev/titan/tracing`）。

> 浏览器端客户端是一个独立包（`@omnitron-dev/netron-browser`），拥有独立的连接 API；本页仅介绍服务端 `@omnitron-dev/titan/netron` 运行时。

## Netron 是什么 {#what-netron-is}

Netron 包含若干职责明确的核心能力：

- **服务描述符系统。** `@Service` 用于注册强类型契约；客户端按名称和版本进行解析。
- **传输层抽象。** 内置四种传输协议，共享同一套服务接口，并支持插拔扩展自定义传输层。
- **中间件管道（HTTP 传输）。** 为每次调用包装横切关注点 —— 身份认证、限流、链路追踪与日志记录。持久连接传输（WS/TCP/Unix）会在分派时内联强制执行身份认证，而不是通过该管道。
- **鉴权策略框架。** 身份认证与授权职责分离，可通过 `BuiltInPolicies`（`requireRole`、`requireAnyRole`、`requirePermission` 等）组合策略。
- **多后端客户端。** 单个客户端可将请求路由至多个服务端，具备健康感知故障转移、熔断以及按服务粒度的路由规则。
- **流式传输原语。** `NetronReadableStream` / `NetronWritableStream`（基于 `readable-stream` 的对象模式 Node 流）通过 WebSocket / TCP / Unix 承载长生命周期数据。`async *` 生成器方法会自动包装为面向远程调用方的流。

## Netron 不是什么 {#what-netron-is-not}

- **不是服务网格（Service Mesh）。** 集群范围的服务发现、mTLS、流量整形均不在其职责范围内。此类需求请使用专门的服务网格（Linkerd、Istio、Consul Connect）。
- **不是消息队列。** Netron 调用采用请求/响应模式（其中响应可以是流）。如需解耦异步任务，请使用 [`titan-events`](./modules/events) 或 [`titan-notifications`](./modules/notifications)。
- **不是模式定义语言（Schema Language）。** TypeScript 接口本身就是契约模式，无需 `.proto` 文件，也无需 OpenAPI YAML。

## 性能特征 {#performance-characteristics}

预热连接下的单次调用开销（HTTP/1.1、localhost、无中间件）：

| 操作                            | 大致开销          |
| ------------------------------- | ----------------- |
| msgpack 编码（小负载）          | 5–10 µs           |
| 服务描述符查找                  | <1 µs             |
| 参数校验（典型模式）            | 1–5 µs            |
| 方法执行（业务代码）            | 视情况而定        |
| msgpack 解码                    | 5–10 µs           |
| HTTP 帧封装                     | 50–200 µs         |

对于持续高吞吐场景，建议使用 WebSocket（无单次调用的 HTTP 帧封装开销）或 TCP。对于突发性的短生命周期客户端，HTTP 已足够胜任，并且能够无缝穿透各类反向代理。
