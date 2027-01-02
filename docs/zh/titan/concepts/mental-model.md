---
sidebar_position: 3
id: "zh/titan/concepts/mental-model"
slug: "/zh/docs/titan/concepts/mental-model"
title: "心智模型"
description: "从三个视角理解运行中的 Titan 应用——Netron 传输契约、依赖注入服务内部机制以及模块生命周期。"
locale: "zh"
canonicalId: "titan/concepts/mental-model"
canonicalSha256: "b5bc956ca8a9eacc"
---

# 心智模型 {#mental-model}

从三个视角认识一个运行中的 Titan 应用：

## 视角 1 — 从进程外部观察 {#viewpoint-1--from-outside-the-process}

从网络视角来看，Titan 服务就是**隐藏在带版本标识符背后的一组命名方法**。该标识符格式为 `name@semver`，暴露的方法是所有标记了 `@Public` 的方法，传输格式则是 Netron——传输层协议可由你自由选择。

```
http://localhost:3000  → service "users@1.0.0":
                          findById(id: string): Promise<User|null>
                          create(input: CreateInput): Promise<User>
                          remove(id: string): Promise<void>
```

客户端并不关心是哪个依赖注入（DI）容器实例化了该服务、哪个模块声明了它，或者当前正处于哪个生命周期阶段。客户端只关心传输契约（wire contract）。**而传输契约就是 TypeScript 接口本身。**

## 视角 2 — 从服务方法内部观察 {#viewpoint-2--from-inside-a-service-method}

在方法体内部，你的服务就是一个普通的 TypeScript 类：

```typescript
import { Inject } from '@omnitron-dev/titan';
import { Contract, Public, Service } from '@omnitron-dev/titan/decorators';
import { LOGGER_TOKEN, type ILogger } from '@omnitron-dev/titan/module/logger';
import { contract } from '@omnitron-dev/titan/validation';

const OrdersContract = contract({ findById: { input: IdSchema } });

@Contract(OrdersContract)
@Service('orders@1.0.0')
export class OrdersService {
  constructor(
    private readonly db:    Database,                       // injected
    private readonly cache: CacheService,                   // injected
    @Inject(LOGGER_TOKEN) private readonly logger: ILogger, // injected
  ) {}

  @Public()
  async findById(id: string): Promise<Order> {
    this.logger.debug({ id }, 'findById');
    const cache = this.cache.getCache<Order>();
    const key = `order:${id}`;
    const cached = await cache.get(key);
    if (cached !== undefined) return cached;
    const order = await this.db.findOrder(id);
    await cache.set(key, order);
    return order;
  }
}
```

方法体中*看不见*、但真实存在且在发挥作用的机制包括：

- 容器仅实例化该对象一次（默认作用域为 Singleton），并在后续每次调用中复用该实例。
- `this.logger` 来自 `LoggerModule`（并可通过 `logger.child({ service: 'orders' })` 或 `@Logger('orders')` 限定作用域）。
- 由于 `@Contract(OrdersContract)` 位于 `@Service` 之上，Netron 会在方法体执行*之前*根据 `IdSchema` 校验 `id` 参数（若不匹配则抛出 `TitanError` `400 INVALID_ARGUMENT`；若需针对 `@Validate` 或 `output` 校验返回 `422 ValidationError`，请使用 `ValidationMiddleware` 进行包装）。
- 如果你在入口中间件中配置了 `@omnitron-dev/titan/tracing`（`extractTraceparent` + `withTrace`），`currentTrace()` 会在整个异步作用域内保持绑定（请注意，在 `v0.4.51` 中 Netron 不会自动传播 `traceparent` 请求头——请通过 `formatTraceparent` 显式传递出站请求头）。
- 错误在网络传输时的行为取决于所使用的传输方式：
  - `TitanError`（包括 `NetronError`、`HttpError`、`ValidationError` 等子类）在所有传输方式下都会完整保留其 `code`、`httpStatus`、`message` 和 `details`。
  - 通过 **HTTP** 抛出的普通 `Error` / `TypeError` 会经过 `toTitanError` 转换，并以 `500 INTERNAL_ERROR` 返回。而在**二进制传输**（WebSocket、TCP、Unix）中，msgpack 序列化器会通过 ext `126` 编码标准 `Error` 子类，默认保留其类标识与错误消息并剥离堆栈跟踪信息（参见[序列化](../netron/serialization.md)）。

  这决定了你应该在错误消息中写入什么内容：在二进制传输中**消息会按原样传出**，因此 `throw new Error(\`bad password for ${user}\`)` 会把该字符串直接发送给调用方。对于预期内的失败，请抛出带有明确面向客户端消息的 `TitanError`，并将敏感细节单独记录到日志中。

编写方法时，你可以把这些机制当作完全不存在；框架会自动将它们串联就绪。

## 视角 3 — 从生命周期的角度观察 {#viewpoint-3--from-the-lifecycles-perspective}

生命周期状态机将应用视为**一组按拓扑排序的提供者（provider）**：

```
Container has these providers:
  ConfigService     (no deps)
  LoggerService     (depends on: ConfigService)
  Database          (depends on: ConfigService, LoggerService)
  CacheService      (depends on: ConfigService)
  OrdersService     (depends on: Database, CacheService, LoggerService)
  PaymentsService   (depends on: Database, OrdersService, LoggerService)

Topological order for onInit:
  ConfigService → LoggerService → Database → CacheService → OrdersService → PaymentsService

Topological order for onDestroy (reverse):
  PaymentsService → OrdersService → CacheService → Database → LoggerService → ConfigService
```

框架提供以下保证：

- 只有当某提供者的所有依赖的 `onInit` 都已解析完成后，才会调用该提供者的 `onInit`。
- 在所属模块按模块依赖逆序执行 `onStop` / `onDestroy` 之前，提供者会先被销毁（`onDestroy` / `dispose` / `@PreDestroy`）。
- 预加载阶段的 `onInit` 若发生失败，会导致 `Application.create()` 被拒绝；模块 `onStart` 阶段若发生失败，则会通过 `onStop` 回滚已启动的模块并销毁容器。
- `onStop` / `onDestroy` 阶段若发生失败（未触发超时的情况下），错误会被记录日志，其余模块与提供者的清理工作仍会继续执行。

这与现代 DI 框架（Spring、Guice、Dagger）提供的保证一致。生命周期状态机实现可在[源码仓库](https://github.com/omnitron-dev/omni/blob/v0.4.51/packages/titan/src/application/_internal/lifecycle-state.ts)中查看。该源文件并非受支持的包导入路径；请使用公开的[应用与生命周期 API](../../reference/api-index.mdx)。

## 需要牢记的三条原则 {#three-things-to-internalise}

### 1. 容器即世界 {#1-the-container-is-the-world}

当你疑惑“X 是从哪里来的？”时，答案永远是：“容器从某个模块声明的提供者中解析了它。”没有例外。这里没有全局变量，没有挂载在 `Object` 上的单例，也没有从 `state.ts` 文件导入的状态。如果你发现自己在尝试使用模块级状态，那就说明你已经偏离了 Titan 的模型。

### 2. 方法就是普通方法 {#2-methods-are-just-methods}

除了可以被 Netron 分发调用之外，`@Public` 方法与私有方法没有任何区别。你可以在同一个类内部调用 `this.findById(...)`——这就是一次普通的方法调用；你也可以在同一进程内的另一个服务中调用 `other.findById(...)`——同样只是一次普通的方法调用。只有当调用跨越网络边界时，Netron 才会介入——而且这种介入对方法体而言是完全无感的。

这也是测试 Titan 服务如此简单的原因：用模拟依赖实例化该类，然后直接调用方法即可。除非你在测试网络传输层本身，否则根本不需要“测试客户端”。

### 3. 框架退居幕后 {#3-the-framework-gets-out-of-the-way}

一旦 `Application` 启动完成，框架在请求处理期间几乎不做额外工作。Netron 只负责解码数据包、在映射表中查找服务、校验参数、调用方法、编码结果。每次调用都不会再去查询容器（服务默认为单例，实例早已驻留在内存中），也不会再去查询生命周期状态（`onStart` 已完成，只需等待 `onStop`）。

你运行的只是 Node.js 进程中的一个 TypeScript 方法。框架是外围的脚手架，而不是每次调用都要经过的解释器。

## 这对性能意味着什么 {#what-this-means-for-performance}

Titan 服务的热路径（hot path）如下：

1. 传输层接收字节流。
2. msgpack 将其反序列化为请求对象。
3. 查找服务描述符（一次 Map 查找）。
4. 参数校验（预编译的 Zod 校验器）。
5. 调用方法。
6. 序列化返回值。
7. 传输层发送字节流。

第 3–6 步是框架代码，每次调用的时间复杂度均为 O(1)。DI 容器不在热路径上，生命周期管理不在热路径上，事件总线也不在热路径上。

当你为 Titan 调优吞吐量时，你优化的其实是自己的方法体、校验模式以及传输层配置。框架本身在运行时的开销几乎可以忽略不计。

请参阅[应用引导](../application/bootstrap.md)，了解 Titan 构建容器和启动传输层的顺序。
