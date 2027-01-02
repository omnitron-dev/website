---
sidebar_position: 1
id: "zh/titan/netron"
slug: "/zh/docs/titan/netron"
title: "Netron 远程过程调用（RPC）"
description: "传输无关的 RPC 平面 —— 在 HTTP、WebSocket、TCP 和 Unix 上提供一致的服务接口。"
locale: "zh"
canonicalId: "titan/netron"
canonicalSha256: "e7f0a9b5c103a74f"
---

# Netron 远程过程调用（RPC） {#netron-rpc}

Netron 是 Titan 内置的 RPC 平面。它只专注做一件事：接收一个 TypeScript 类，通过网络暴露其方法，并将传入的调用分发回对应的方法。持久化的分组传输（WebSocket、TCP、Unix）使用二进制 msgpack，而 HTTP 使用 JSON；契约本身即为 TypeScript 接口。

本页是 Netron 的入口指南，具体机制请参阅以下章节：

| 页面 | 主题 |
| ------------------------------------------------- | ------------------------------------------------------ |
| [服务](./netron/services.md) | 定义 `@Service` 类、描述符与对等端 |
| [传输层](./netron/transports.md) | HTTP / WebSocket / TCP / Unix —— 适用场景与选型 |
| [中间件](./netron/middleware.md) | 逐调用包装（认证、限流、链路追踪） |
| [身份认证](./netron/authentication.md) | 身份标识、声明（Claims）、策略 |
| [流式传输](./netron/streaming.md) | AsyncIterable 方法与背压控制 |
| [多后端](./netron/multi-backend.md) | 客户端 → 多服务端、故障转移、负载均衡 |
| [序列化](./netron/serialization.md) | 线缆格式、msgpack、自定义编解码器 |

## 快速概览 {#the-short-tour}

服务端 —— 定义服务，然后在运行中的 `Netron` 实例上绑定一个传输层服务器：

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

客户端 —— 建立连接以获取 `RemotePeer`，然后解析出一个类型化的代理对象：

```typescript
const peer  = await app.netron!.connect('http://127.0.0.1:3000');
const users = await peer.queryInterface<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');
```

这就是核心 API 接口。版本控制、路由、序列化以及错误映射都在底层自动完成（如需分布式链路追踪上下文传播，请在中间件和出站调用方中显式接入 `@omnitron-dev/titan/tracing`）。

> 浏览器端客户端是一个独立包（`@omnitron-dev/netron-browser`），拥有自己的连接 API；本页介绍的是服务端 `@omnitron-dev/titan/netron` 运行时。

## Netron 的定位 {#what-netron-is}

它包含以下几项明确且边界清晰的能力：

- **服务描述符系统。** `@Service` 用于注册类型化契约；客户端按名称和版本进行解析。
- **传输层抽象。** 内置四种传输协议，均共享同一套服务接口；同时支持扩展自定义传输层。
- **中间件管道（HTTP 传输）。** 为横切关注点提供逐调用包装 —— 如认证、限流、链路追踪、日志记录。持久化传输（WS/TCP/Unix）则在分发时以内联方式执行认证，而非通过管道。
- **认证策略框架。** 将身份认证与授权分离，可通过 `BuiltInPolicies`（`requireRole`、`requireAnyRole`、`requirePermission` 等）组合策略。
- **多后端客户端。** 单个客户端即可路由至多个服务端，支持基于健康状态的故障转移、熔断以及按服务粒度的路由规则。
- **流式原语。** `NetronReadableStream` / `NetronWritableStream`（基于 `readable-stream` 的对象模式 Node 流）通过 WebSocket / TCP / Unix 传输长生命周期数据。`async *` 生成器方法会自动包装为供远程调用方消费的流。

## Netron 不是什么 {#what-netron-is-not}

- **不是服务网格（Service Mesh）。** 集群级别的服务发现、mTLS、流量整形不在其职责范围内。这类需求请使用成熟的服务网格（Linkerd、Istio、Consul Connect）。
- **不是消息队列。** Netron 调用采用请求/响应模型；响应可以是一个流。如需解耦异步任务，请使用 [`titan-events`](./modules/events) 或 [`titan-notifications`](./modules/notifications)。
- **不是独立的 Schema 语言。** TypeScript 接口本身就是 Schema，无需 `.proto` 文件，也无需 OpenAPI YAML。

## 性能特征 {#performance-characteristics}

在已预热的连接上单次调用的开销（本地主机 `localhost`、使用 JSON 的 HTTP/1.1、无中间件 —— WebSocket/TCP/Unix 上的二进制 msgpack 编解码耗时约为 5–10 µs）：

| 操作 | 大致开销 |
| ------------------------------- | ----------------- |
| JSON 编码（小负载） | 5–15 µs |
| 服务描述符查找 | <1 µs |
| 参数校验（典型 Schema） | 1–5 µs |
| 方法执行（业务代码） | 视具体实现而定 |
| JSON 解码 | 5–15 µs |
| HTTP 帧封装开销 | 50–200 µs |

对于需要持续高吞吐的场景，请使用 WebSocket（无逐次调用的 HTTP 帧开销）或 TCP。对于突发性的短连接客户端，HTTP 完全够用，并且可以顺利穿透各类反向代理。
