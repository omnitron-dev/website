---
sidebar_position: 1
id: "zh/titan/concepts/design-principles"
slug: "/zh/docs/titan/concepts/design-principles"
title: "设计原则"
description: "塑造 Titan 中每个 API 的七项工程决策。"
locale: "zh"
canonicalId: "titan/concepts/design-principles"
canonicalSha256: "f03494cb9d62041c"
---

# 设计原则 {#design-principles}

每个框架都有几项起支撑作用的核心决策。Titan 有七项。它们在框架内部是不可妥协的——它们决定了框架的设计方式、API 呈现的形态，以及你在其上构建应用时将发生的变化。

## 1. 显式优先于隐式魔法 {#1-explicitness-over-magic}

显式注册应用的提供者（provider）与导入（import）：

```typescript
import { Module } from '@omnitron-dev/titan';

@Module({ providers: [UsersService] })
export class AppModule {}
```

部分 API 也会使用自动发现与约定机制：调度器/事件装饰器会扫描已注册的提供者，模块发现机制可以加载配置的路径，某些方法装饰器则会读取约定的实例字段或环境回退项（ambient fallback）。请检查每个装饰器的装配契约，而不要假定构造函数注入是依赖的唯一来源。

## 2. 只为你使用的部分付费 {#2-pay-only-for-what-you-use}

Titan 模块是各自独立的 workspace 包，但 Titan 核心已经依赖了 Pino、Zod、WebSocket 支持及其他运行时库。除非禁用核心模块，否则 Config 和 Logger 会默认加载。未使用的集成模块可以在不从安装依赖图中移除其包的情况下避免初始化。

请通过[模块依赖清单](../modules/module-map.mdx#install-footprint)和包清单文件来了解安装开销。仅仅将包拆分开来，并不能保证更小的运行时占用或独立的版本兼容性。

## 3. 同一套原语驱动整个系统 {#3-the-same-primitives-operate-the-system}

Omnitron 构建在 Titan 的生命周期、依赖注入（DI）和 Netron RPC 之上。CLI 和 Console 使用的是已发布的守护进程（daemon）服务。独立的 Titan 服务仍然需要自行完成装配、鉴权和可观测性埋点（instrumentation）；它们不会仅因导入了某个模块就获得守护进程的 HTTP 指标服务器或编排器桥接能力。

健康检查 RPC 和 HTTP 探针是不同的入口点。在将某个行为归因于特定模块之前，请先追踪运维人员实际调用的路由或服务方法。

## 4. 契约即 TypeScript 类型 {#4-the-contract-is-a-typescript-type}

服务端与任何调用方（浏览器、移动端、服务间调用、CLI）之间的线缆传输契约，就是 **TypeScript 服务接口本身**。没有代码生成步骤，不需要手动保持同步的 OpenAPI 规范，也没有 protobuf 编译过程。

```typescript
// Server — the contract is the class.
@Service('users@1.0.0')
export class UsersService {
  @Public()
  async findById(id: string): Promise<User | null> { … }
}

// Client — the same type, imported from a shared package.
const users = await client.queryInterface<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');
//    ^? User | null   — the *server's* return type
```

服务端上的签名变更会在同一次 `tsc` 调用中让所有调用方构建失败。接口漂移会直接表现为编译错误，而不是凌晨三点的线上告警。

## 5. 错误即值 {#5-errors-are-values}

可能失败的服务方法会抛出带类型的错误（`TitanError` 及其子类），每个错误都带有 HTTP 风格的状态码、结构化的 `details` 载荷以及稳定的 `code`。客户端会收到带有相同载荷的同类型错误。

```typescript
// Server — typed failure.
import { Errors, ErrorCode, TitanError } from '@omnitron-dev/titan/errors';

class Users {
  @Public()
  async findById(id: string): Promise<User> {
    const user = await usersRepo.findById(id);
    if (!user) throw Errors.notFound('user', id);
    return user;
  }
}

// Client — discriminate by code (or by class for AuthError /
// PermissionError / RateLimitError subclasses).
try {
  await users.findById('missing');
} catch (e) {
  if (e instanceof TitanError && e.code === ErrorCode.NOT_FOUND) {
    /* handle */
  }
}
```

从你的代码中冒泡出来的原生 `Error` 实例会被包装为 `ErrorCode.INTERNAL_ERROR`（状态码 500），并在服务端连同原始调用栈一起记录日志。客户端永远不会看到毫无结构信息的不透明 500 错误。

## 6. 生命周期是可观测的 {#6-lifecycle-is-observable}

每个服务都可以声明 `onInit`、`onStart`、`onStop`、`onDestroy`。容器会按**依赖顺序**触发它们——拥有更多依赖的服务会在其依赖项之后初始化，并在其依赖项之前关闭。任何阶段发生失败都会以带类型的错误中止对应的状态转换。不存在“部分初始化”的中间状态——即一部分服务已就绪而另一部分尚未就绪。

```typescript
@Service('users@1.0.0')
export class UsersService implements OnInit, OnStop {
  async onInit() { await this.cache.warm(); }
  async onStop() { await this.queue.flush(); }
}
```

关闭流程会按逆序执行生命周期钩子，并配有全局 `gracefulShutdownTimeout` 看门狗机制。硬退出机制可确保不会残留僵尸进程。

## 7. 容器是唯一的事实来源 {#7-the-container-is-the-single-source-of-truth}

每个由 Titan 托管的对象都归 Nexus 容器所有。容器负责解析依赖、管理作用域、应用中间件以及触发生命周期钩子。由此得出三条推论：

- **没有全局状态。** 所谓的“全局服务”只是容器中的单例作用域（singleton-scoped）提供者。
- **没有实例泄漏。** 测试会为每个用例实例化一个全新的容器；测试之间不会有任何状态残留。
- **唯一的查看入口。** 当你问“这个应用包含什么？”时，答案就是“容器中所持有的全部内容，并遵循模块所声明的拓扑结构。”

## 这些决策塑造的应用形态 {#the-shape-these-decisions-produce}

从外部视角看，一个 Titan 应用是这样的：

- 一个统筹一切的 `Application` 对象。
- 一棵声明了 imports / exports / providers 的模块树。
- 一组通过 Netron 暴露的服务。
- 一组可选的生态模块（config、logger、db、cache 等）。
- 零隐式全局状态（ambient state）。

从服务方法内部看，一个 Titan 应用是这样的：

- `this` 是已通过构造函数注入全部依赖的服务实例。
- 方法参数会依据你声明的 schema 进行校验。
- 追踪上下文（trace context）已附加到当前异步作用域。
- 可通过 `this.logger` 访问的日志器已绑定当前服务名称。
- 抛出的错误会转化为线缆传输上的带类型响应。

这就是整个框架的全貌。继续阅读以深入了解其内部机制。
