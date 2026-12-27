---
sidebar_position: 1
id: "zh/titan/netron"
slug: "/zh/docs/titan/netron"
title: "Netron RPC 框架"
description: "传输无关的 RPC 平面 — 在 HTTP、WebSocket、TCP、Unix 之间提供一致的服务接口。"
locale: "zh"
canonicalId: "titan/netron"
canonicalSha256: "927e8164ab2fcdba"
---

# Netron RPC 框架 {#netron-rpc}

Netron 是 Titan 内置的 RPC 平面。它只做一件事：接收一个 TypeScript 类，通过网络暴露其方法，并将传入的调用分发回这些方法。其传输格式为二进制 msgpack；契约即为 TypeScript 接口。

本页是 Netron 的入口概览。具体机制分布在以下文档中：

| 页面 | 主题 |
| ------------------------------------------------- | ------------------------------------------------------ |
| [服务定义](./netron/services.md) | 定义 `@Service` 类、描述符与对端（peer） |
| [传输协议](./netron/transports.md) | HTTP / WebSocket / TCP / Unix — 适用场景与选型建议 |
| [中间件](./netron/middleware.md) | 单次调用包装（认证、限流、链路追踪） |
| [身份认证与鉴权](./netron/authentication.md) | 身份标识、声明（claims）与策略 |
| [流式传输](./netron/streaming.md) | AsyncIterable 方法与背压控制 |
| [多后端路由](./netron/multi-backend.md) | 客户端 → 多服务端、故障转移与负载均衡 |
| [序列化](./netron/serialization.md) | 传输格式、msgpack 与自定义编解码器 |

## 快速概览 {#the-short-tour}

服务端 — 定义服务，然后在运行中的 `Netron` 实例上绑定一个传输服务器：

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

客户端 — 建立连接以获取 `RemotePeer`，然后解析出一个带类型约束的代理：

```typescript
const peer  = await app.netron!.connect('http://127.0.0.1:3000');
const users = await peer.queryInterface<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');
```

这就是核心的 API 表面。版本控制、路由、序列化、错误映射以及链路追踪传播都在幕后自动完成。

> 浏览器端客户端是一个独立的包（`@omnitron-dev/netron-browser`），拥有自己的连接 API；本页介绍的是服务端 `@omnitron-dev/titan/netron` 运行时。

## Netron 的定位 {#what-netron-is}

Netron 专注于以下几项明确的核心能力：

- **服务描述符系统。** `@Service` 注册一个强类型契约；客户端按名称和版本解析该服务。
- **传输层抽象。** 内置四种传输协议，均共享同一套服务接口；同时支持插拔扩展自定义传输协议。
- **中间件管道（HTTP 传输）。** 为横切关注点提供单次调用包装——包括认证、限流、链路追踪与日志记录。长连接传输协议（WS/TCP/Unix）则在分发时内联强制执行认证，而非通过该管道。
- **鉴权策略框架。** 身份认证与权限控制分离，可通过 `BuiltInPolicies`（`requireRole`、`requireAnyRole`、`requirePermission` 等）组合使用策略。
- **多后端客户端。** 单个客户端可路由至多个服务端，支持健康感知的故障转移、熔断以及按服务粒度的路由规则。
- **流式传输原语。** `NetronReadableStream` / `NetronWritableStream`（Node Web Streams）可通过 WebSocket / TCP / Unix 传输长生命周期的数据。`async *` 生成器方法会自动包装为流供远程调用方消费。

## Netron 不是什么 {#what-netron-is-not}

- **不是服务网格（Service Mesh）。** 集群范围的服务发现、mTLS 以及流量整形不在其职责范围内。此类需求请使用专门的服务网格（Linkerd、Istio、Consul Connect）。
- **不是消息队列。** Netron 调用采用请求/响应模式；响应本身可以是流。对于需要解耦的异步任务，请使用 [`titan-events`](./modules/events) 或 [`titan-notifications`](./modules/notifications)。
- **不是独立的 Schema 语言。** TypeScript 接口本身就是 Schema。无需 `.proto` 文件，也无需 OpenAPI YAML。

## 性能特征 {#performance-characteristics}

预热后的连接上的单次调用开销（HTTP/1.1，localhost，无中间件）：

| 操作 | 估算耗时 |
| ------------------------------- | ----------------- |
| msgpack 编码（小负载） | 5–10 µs |
| 服务描述符查找 | <1 µs |
| 参数校验（典型 Schema） | 1–5 µs |
| 方法调用（业务代码） | 视具体实现而定 |
| msgpack 解码 | 5–10 µs |
| HTTP 组帧 | 50–200 µs |

对于高持续吞吐量场景，建议使用 WebSocket（无单次调用的 HTTP 组帧开销）或 TCP。对于突发性的短生命周期客户端，HTTP 即可满足需求，且能直接穿过任意反向代理。
