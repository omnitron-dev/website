---
sidebar_position: 3
id: "zh/titan/concepts/mental-model"
slug: "/zh/docs/titan/concepts/mental-model"
title: "心智模型"
description: "如何理解运行中的 Titan 应用。"
locale: "zh"
canonicalId: "titan/concepts/mental-model"
canonicalSha256: "f99bc149764d3fb8"
---

# 心智模型 {#mental-model}

从三个视角来看一个运行中的 Titan 应用：

## 视角 1 —— 从进程外部看 {#viewpoint-1--from-outside-the-process}

从网络视角来看，一个 Titan 服务就是**一组位于带版本标识符背后的命名方法**。该标识符为 `name@semver`，暴露的方法是所有标记了 `@Public` 的方法，通信协议格式为 Netron —— 传输层可自行选择。

```
http://localhost:3000  → service "users@1.0.0":
                          findById(id: string): Promise<User|null>
                          create(input: CreateInput): Promise<User>
                          remove(id: string): Promise<void>
```

客户端不关心是哪个依赖注入（DI）容器实例化了该服务、哪个模块声明了它，也不关心当前处于哪个生命周期阶段。它只关心通信契约。**而通信契约就是 TypeScript 接口。**

## 视角 2 —— 从服务方法内部看 {#viewpoint-2--from-inside-a-service-method}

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

在方法体中*看不见*但真实存在的机制包括：

- 容器仅实例化该对象一次（默认作用域为 Singleton），并在每次调用中复用它。
- `this.logger` 来自 `LoggerModule`（并可通过 `logger.child({ service: 'orders' })` 或 `@Logger('orders')` 限定作用域）。
- 由于 `@Contract(OrdersContract)` 位于 `@Service` 之上，Netron 会在方法体执行*之前*根据 `IdSchema` 校验 `id` 参数（若不匹配则抛出 `TitanError` `400 INVALID_ARGUMENT`；若需使用 `@Validate` 或带 `422 ValidationError` 的 `output` 校验，请使用 `ValidationMiddleware` 进行包装）。
- 如果在入口中间件中安装了 `@omnitron-dev/titan/tracing`（`extractTraceparent` + `withTrace`），`currentTrace()` 会在整个异步作用域内保持绑定（请注意，Netron 在 `v0.4.48` 中不会自动传播 `traceparent` 请求头 —— 请通过 `formatTraceparent` 显式连接出站请求头）。
- 错误在网络传输中的行为取决于所使用的传输层：
  - `TitanError`（包括 `NetronError`、`HttpError`、`ValidationError` 等子类）在所有传输层中都会完整保留其 `code`、`httpStatus`、`message` 和 `details`。
  - 通过 **HTTP** 抛出的普通 `Error` / `TypeError` 会经过 `toTitanError` 处理，并以 `500 INTERNAL_ERROR` 返回。而通过**二进制传输层**（WebSocket、TCP、Unix）时，msgpack 序列化器会通过 ext `126` 编码标准的 `Error` 子类，保留其类身份和 `message`，同时默认剥离堆栈跟踪（参见[序列化](../netron/serialization.md)）。

  这一点决定了你在错误消息中应放入什么内容：在二进制传输层上，**错误消息会原封不动地传递**，因此 `throw new Error(\`bad password for ${user}\`)` 会将该字符串直接发送给调用方。对于可预期的失败情况，请抛出带有明确面向客户端消息的 `TitanError`，并将敏感细节单独记录到日志中。

编写方法时，你可以把这些机制当成不存在一样；框架会自动将它们接入。

## 视角 3 —— 从生命周期的视角看 {#viewpoint-3--from-the-lifecycles-perspective}

生命周期状态机将应用视为**一组按拓扑排序的 provider**：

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

框架保证：

- 只有在所有依赖项的 `onInit` 都已解析完成后，才会调用某个 provider 的 `onInit`。
- provider 会按模块依赖的逆序，在其所属模块执行 `onStop` / `onDestroy` 之前完成销毁（`onDestroy` / `dispose` / `@PreDestroy`）。
- 在立即初始化（eager `onInit`）阶段发生失败会导致 `Application.create()` 被拒绝；在模块 `onStart` 阶段发生失败则会通过 `onStop` 回滚已启动的模块，并释放（dispose）容器。
- 在 `onStop` / `onDestroy` 阶段发生失败（未超时的情况下）会被记录到日志中，同时继续清理其余模块和 provider。

这与现代 DI 框架（Spring、Guice、Dagger）提供的保证一致。生命周期状态的具体实现可在[源码仓库](https://github.com/omnitron-dev/omni/blob/v0.4.48/packages/titan/src/application/_internal/lifecycle-state.ts)中查看。该源文件并非受支持的包导入路径；请使用公开的[应用与生命周期 API](../../reference/api-index.mdx)。

## 需要内化的三件事 {#three-things-to-internalise}

### 1. 容器即一切 {#1-the-container-is-the-world}

当你疑惑“X 是从哪里来的？”时，答案永远是：“容器从某个模块中声明的 provider 解析而来的。”始终如此。没有全局变量，没有挂载在 `Object` 上或从 `state.ts` 文件导入的单例。如果你发现自己想要使用模块级状态，那你就已经偏离了 Titan 的模型。

### 2. 方法就是普通方法 {#2-methods-are-just-methods}

除了 Netron 可以将请求分派到它之外，`@Public` 方法与私有方法没有任何区别。你可以在同一个类内部调用 `this.findById(...)`，这只是一次普通的方法调用；你也可以在同一进程的另一个服务中调用 `other.findById(...)`，这也是一次普通的方法调用。只有当调用跨越网络边界时，Netron 才会介入 —— 而且 Netron 的介入对方法体来说是完全无感的。

这就是测试 Titan 服务如此简单的原因：用模拟依赖实例化该类，然后直接调用方法即可。除非你在测试网络传输层本身，否则不需要任何“测试客户端”。

### 3. 框架退居幕后 {#3-the-framework-gets-out-of-the-way}

一旦 `Application` 启动完成，框架在请求处理期间几乎什么都不做。Netron 解码数据包、在映射表中查找服务、校验参数、调用方法，再编码结果。每次调用都不会去查询容器（服务默认是单例，实例早已驻留在内存中），也不会去查询生命周期（`onStart` 已完成，只等 `onStop`）。

你是在 Node.js 进程上运行一个 TypeScript 方法。框架只是外围的脚手架，而不是逐次调用的解释器。

## 这对性能意味着什么 {#what-this-means-for-performance}

Titan 服务的热路径为：

1. 传输层接收字节流。
2. msgpack 反序列化为请求对象。
3. 服务描述符查找（一次 Map 查找）。
4. 参数校验（预编译的 Zod 校验器）。
5. 方法调用。
6. 结果序列化。
7. 传输层发送字节流。

第 3–6 步是框架代码，每次调用的时间复杂度均为 O(1)。DI 容器不在热路径上，生命周期不在热路径上，事件总线也不在热路径上。

当你为了吞吐量调优 Titan 时，你实际调优的是你的方法体、校验 schema 以及传输层配置。框架本身在运行时几乎没有存在感。

请参阅[应用引导](../application/bootstrap.md)，了解 Titan 构建容器与启动传输层的顺序。
