---
sidebar_position: 3
id: "zh/titan/concepts/mental-model"
slug: "/zh/docs/titan/concepts/mental-model"
title: "心智模型"
description: "如何理解正在运行的 Titan 应用。"
locale: "zh"
canonicalId: "titan/concepts/mental-model"
canonicalSha256: "54145ccc5e8ee099"
---

# 心智模型 {#mental-model}

从三个视角描绘一个正在运行的 Titan 应用：

## 视角 1 — 从进程外部看 {#viewpoint-1--from-outside-the-process}

从网络外部来看，一个 Titan 服务就是**置于带版本标识符背后的一组具名方法**。该标识符格式为 `name@semver`，公开的方法由 `@Public` 装饰器标出，通信格式为 Netron——传输方式可自由选择。

```
http://localhost:3000  → service "users@1.0.0":
                          findById(id: string): Promise<User|null>
                          create(input: CreateInput): Promise<User>
                          remove(id: string): Promise<void>
```

调用方并不关心是哪个 DI 容器实例化了该服务、哪个模块声明了它，也不关心当前正处于哪个生命周期阶段。它只关心通信契约。**TypeScript 接口本身就是通信契约。**

## 视角 2 — 从服务方法内部看 {#viewpoint-2--from-inside-a-service-method}

在方法体内部，你的服务只是一个普通的 TypeScript 类：

```typescript
@Service('orders@1.0.0')
export class OrdersService {
  constructor(
    private readonly db:    Database,    // injected
    private readonly cache: CacheService, // injected
    private readonly logger: Logger,     // injected
  ) {}

  @Public()
  @Validate({ input: IdSchema })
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

方法体中*看不见*但真实存在的机制包括：

- 容器仅实例化该对象一次（默认作用域为 Singleton），并在每次调用中复用该实例。
- `this.logger` 已绑定到当前服务名，因此每条日志都会自动附带 `service: 'orders'`。
- 参数 `id` 在方法体运行*之前*就已经通过了 `IdSchema` 的校验。
- 追踪上下文（trace context）已附加到当前异步作用域中；从该方法发起的对其他服务的调用会自动透传该上下文。
- 该方法抛出的任何异常都会**保持其原有类类型**到达客户端。`TitanError` 会作为 `TitanError` 连同其 `code`、`message` 和详细信息一同到达；普通的 `Error` 会作为 `Error` 到达，`TypeError` 也会作为 `TypeError` 到达——序列化器将标准错误类与 `TitanError` 一并注册，因此类的身份信息在跨网络传输后仍会保留。不存在 `NetronError` 类，也不存在 `InternalError` 包装器。

  这对你在错误消息中写入的内容至关重要：**错误消息会原样跨网络传递**，因此 `throw new Error(\`bad password for ${user}\`)` 会将该字符串直接发送给调用方。默认会被剥离的是堆栈跟踪（参见[序列化](../netron/serialization.md)），而非错误消息本身。凡是需要让客户端看到的内容，请抛出带有明确消息的 `TitanError`，并将详细信息单独记录到日志中。

编写方法时，你完全可以当作这些机制不存在。框架会在底层将它们自动接通。

## 视角 3 — 从生命周期的视角看 {#viewpoint-3--from-the-lifecycles-perspective}

生命周期状态机将整个应用视为**一组按拓扑顺序排列的提供者（provider）**：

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

Topological order for onStop (reverse):
  PaymentsService → OrdersService → CacheService → Database → LoggerService → ConfigService
```

框架提供以下保障：

- 只有当某个提供者的所有依赖项的 `onInit` 都已完成解析后，才会调用该提供者的 `onInit`。
- 某个提供者的 `onStop` 会在其任何依赖项的 `onStop` 之前被调用。
- `onInit` 期间的失败会中止整个启动流程；已部分完成初始化的提供者会在清理阶段依次调用其 `onStop`。
- `onStop` 期间的失败不会中止关闭流程；系统会记录该错误日志，然后继续执行下一个提供者的 `onStop`。

这与现代 DI 框架（Spring、Guice、Dagger）提供的保障一致。生命周期状态的实现可在[源码仓库](https://github.com/omnitron-dev/omni/blob/v0.4.46/packages/titan/src/application/_internal/lifecycle-state.ts)中查看。该源文件并非受支持的包导入路径；请使用公开的[应用与生命周期 API](../../reference/api-index.mdx)。

## 需要牢记的三件事 {#three-things-to-internalise}

### 1. 容器即全部 {#1-the-container-is-the-world}

每当你疑惑“X 是从哪里来的？”时，答案永远是：“容器从某个模块中声明的提供者里解析出了它。”没有例外。这里没有全局变量，也没有挂载在 `Object` 上或从 `state.ts` 文件中导入的单例。一旦你发现自己开始依赖模块级状态，就已经偏离了 Titan 的模型。

### 2. 方法只是普通方法 {#2-methods-are-just-methods}

`@Public` 方法与私有方法没有任何区别，唯一的差异在于 Netron 可以将请求分派给它。你可以在同一个类内部调用 `this.findById(...)`，这只是一次普通的方法调用。你也可以在同一进程内的另一个服务中调用 `other.findById(...)`，这同样只是一次普通的方法调用。只有当调用跨越网络边界时，Netron 才会介入——而且 Netron 的介入对方法体本身完全透明。

正因如此，测试 Titan 服务非常简单：用 mock 依赖实例化该类，然后直接调用方法即可。除非你要测试网络传输层本身，否则根本不需要“测试客户端”。

### 3. 框架退居幕后 {#3-the-framework-gets-out-of-the-way}

一旦 `Application` 启动完成，框架在请求处理期间几乎什么都不做。Netron 解码数据包、在映射表中查找服务、校验参数、调用方法、编码结果。每次调用都不会去查询容器（服务默认是单例，实例早已驻留在内存中），也不会去查询生命周期（它已完成 `onStart`，正等待 `onStop`）。

你只是在 Node.js 进程上运行一个 TypeScript 方法。框架只是外围的脚手架，而不是每次调用都要执行的解释器。

## 这对性能意味着什么 {#what-this-means-for-performance}

Titan 服务的热路径（hot path）如下：

1. 传输层接收字节流。
2. msgpack 将其反序列化为请求。
3. 查找服务描述符（一次 Map 查找）。
4. 校验参数（预编译的 Zod 校验器）。
5. 调用方法。
6. 序列化结果。
7. 传输层发送字节流。

第 3–6 步是框架代码，每次调用的时间复杂度均为 O(1)。DI 容器不在热路径上，生命周期不在热路径上，事件总线也不在热路径上。

当你针对吞吐量调优 Titan 时，你实际调优的是方法体、校验模式（validation schema）以及传输层配置。框架本身在运行时几乎没有存在感。

关于 Titan 构建容器和启动传输层的顺序，请参阅[应用引导](../application/bootstrap.md)。
