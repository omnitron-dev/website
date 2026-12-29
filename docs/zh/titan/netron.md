---
sidebar_position: 1
id: "zh/titan/netron"
slug: "/zh/docs/titan/netron"
title: "Netron RPC 平面"
description: "传输层无关的 RPC 平面 —— 在 HTTP、WebSocket、TCP 和 Unix 之间提供统一的服务接口。"
locale: "zh"
canonicalId: "titan/netron"
canonicalSha256: "c5e69ee0023764c0"
---

# Netron RPC 平面 {#netron-rpc}

Netron 是 Titan 内置的 RPC 平面。它只专注做一件事：接收一个 TypeScript 类，通过网络暴露其方法，并将传入的调用分发回对应的方法。其传输格式为二进制 msgpack，契约则是 TypeScript 接口。

本页是 Netron 的入门指南。具体机制请参阅以下页面：

| 页面                                                    | 主题                                             |
| ------------------------------------------------------- | ------------------------------------------------ |
| [服务（Services）](./netron/services.md)                | 定义 `@Service` 类、描述符与对端（peer）         |
| [传输协议（Transports）](./netron/transports.md)        | HTTP / WebSocket / TCP / Unix —— 适用场景与选型  |
| [中间件（Middleware）](./netron/middleware.md)          | 单次调用包装（认证、限流、链路追踪）             |
| [身份认证（Authentication）](./netron/authentication.md) | 身份标识、声明（claims）与策略                   |
| [流式传输（Streaming）](./netron/streaming.md)          | AsyncIterable 方法与背压（backpressure）控制     |
| [多后端（Multi-backend）](./netron/multi-backend.md)    | 客户端 → 多服务端路由、故障转移与负载均衡        |
| [序列化（Serialization）](./netron/serialization.md)    | 线协议格式、msgpack 与自定义编解码器             |

## 快速上手 {#the-short-tour}

服务端 —— 定义服务，然后在运行中的 `Netron` 实例上绑定一个传输服务端：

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

客户端 —— 建立连接以获取 `RemotePeer`，然后解析出一个类型化代理：

```typescript
const peer  = await app.netron!.connect('http://127.0.0.1:3000');
const users = await peer.queryInterface<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');
```

这就是核心 API 接口。版本控制、路由、序列化、错误映射以及链路追踪传播都在其底层自动完成。

> 浏览器端客户端是一个独立的包（`@omnitron-dev/netron-browser`），拥有自己的连接 API；本页仅介绍服务端的 `@omnitron-dev/titan/netron` 运行时。

## Netron 的定位 {#what-netron-is}

几项明确的功能特性，每项都有清晰的边界：

- **服务描述符系统。** `@Service` 注册一个类型化契约；客户端按名称和版本进行解析。
- **传输层抽象。** 内置四种传输协议，全部共享同一套服务接口；并支持插件化扩展自定义传输协议。
- **中间件管道（HTTP 传输）。** 为认证、限流、链路追踪、日志等横切关注点提供单次调用包装。长连接传输协议（WS/TCP/Unix）则在分发时内联执行认证，而不经过中间件管道。
- **认证与鉴权策略框架。** 身份认证（Authentication）与访问授权（Authorisation）彼此分离，可通过 `BuiltInPolicies`（`requireRole`、`requireAnyRole`、`requirePermission` 等）组合策略。
- **多后端客户端。** 单个客户端可路由至多个服务端，支持感知健康状态的故障转移、熔断器以及按服务粒度配置的路由规则。
- **流式传输原语。** `NetronReadableStream` / `NetronWritableStream`（基于 `readable-stream` 的对象模式 Node 流）通过 WebSocket / TCP / Unix 承载长生命周期数据。`async *` 生成器方法会自动包装为流供远程调用方消费。

## Netron 不是什么 {#what-netron-is-not}

- **不是服务网格（Service Mesh）。** 集群级别的服务发现、mTLS 和流量整形不在其职责范围内。这类需求请使用专门的服务网格（如 Linkerd、Istio、Consul Connect）。
- **不是消息队列。** Netron 调用采用请求/响应模式（响应可以是流）。对于解耦的异步任务，请使用 [`titan-events`](./modules/events) 或 [`titan-notifications`](./modules/notifications)。
- **不是模式定义语言（Schema Language）。** TypeScript 接口本身就是模式定义。无需 `.proto` 文件，也无需 OpenAPI YAML。

## 性能特征 {#performance-characteristics}

在预热后的连接上单次调用的开销（HTTP/1.1，localhost，无中间件）：

| 操作                     | 大致开销       |
| ------------------------ | -------------- |
| msgpack 编码（小型载荷） | 5–10 µs        |
| 服务描述符查找           | <1 µs          |
| 参数校验（典型模式）     | 1–5 µs         |
| 方法调用（你的业务代码） | 视具体实现而定 |
| msgpack 解码             | 5–10 µs        |
| HTTP 帧封装              | 50–200 µs      |

对于持续高吞吐场景，建议使用 WebSocket（无单次调用的 HTTP 帧封装开销）或 TCP。对于突发型短连接客户端，HTTP 完全适用，且可穿透任意反向代理。
