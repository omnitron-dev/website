---
sidebar_position: 1
id: "zh/titan/concepts/design-principles"
slug: "/zh/docs/titan/concepts/design-principles"
title: "设计原则"
description: "塑造 Titan 每个 API 的七项工程决策。"
locale: "zh"
canonicalId: "titan/concepts/design-principles"
canonicalSha256: "c26af7e112795a5f"
---

# 设计原则 {#design-principles}

每个框架都有几项起承重墙作用的核心决策。Titan 有七项。它们在框架内部是不容妥协的——它们决定了框架的设计方式、API 呈现如今形态的原因，以及当你基于它构建应用时会发生哪些变化。

## 1. 显式优先于隐式魔法 {#1-explicitness-over-magic}

显式注册应用的提供者与导入模块：

```typescript
import { Module } from '@omnitron-dev/titan';

@Module({ providers: [UsersService] })
export class AppModule {}
```

部分 API 也会使用发现机制与约定：调度器/事件装饰器会扫描已注册的提供者，模块发现可以加载配置的路径，某些方法装饰器会读取约定的实例字段或环境回退值。请检查每个装饰器的装配契约，而不要默认构造函数注入是依赖的唯一来源。

## 2. 仅为所用功能付出开销 {#2-pay-only-for-what-you-use}

Titan 模块是独立的工作区包，但 Titan 核心已经依赖了 Pino、Zod、WebSocket 支持及其他运行时库。除非禁用核心模块，否则 Config 和 Logger 默认会被加载。未使用的集成可以避免初始化，但不会从安装依赖图中移除其所在的包。

请参阅[模块依赖清单](../modules/module-map.mdx#install-footprint)与包清单文件（package manifest），以了解安装体积开销。仅靠包拆分本身并不能证明更小的运行时开销或独立的版本兼容性。

## 3. 同一套原语驱动整个系统 {#3-the-same-primitives-operate-the-system}

Omnitron 构建在 Titan 的生命周期、DI 和 Netron RPC 之上。CLI 和 Console 使用已发布的守护进程服务。独立的 Titan 服务仍然需要自己的装配、认证和可观测性插桩；它们不会仅因为导入了某个模块就自动获得守护进程的 HTTP 指标服务器或编排器桥接能力。

健康检查 RPC 与 HTTP 探针是不同的入口点。在将某个行为归因于特定模块之前，请先追踪操作方实际使用的路由或服务方法。

## 4. 契约即 TypeScript 类型 {#4-the-contract-is-a-typescript-type}

服务端与任何调用方（浏览器、移动端、服务间调用、CLI）之间的通信契约，就是 **TypeScript 服务接口本身**。没有代码生成步骤，没有需要保持同步的 OpenAPI 规范，也没有 protobuf 编译。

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

服务端的签名变更会在同一次 `tsc` 调用中让所有调用方的构建失败。契约漂移是一个编译期错误，而不是凌晨 3 点的线上告警。

## 5. 错误即值 {#5-errors-are-values}

可能失败的服务方法会抛出带类型的错误（`TitanError` 及其子类），每个错误都携带类似 HTTP 的状态码、结构化的 `details` 载荷以及稳定的 `code`。客户端会收到带有相同载荷的同类型错误。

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

在 **HTTP** 传输层上，从你的代码中冒泡出来的原生 `Error` 实例会通过 `toTitanError` 转换为 `ErrorCode.INTERNAL_ERROR`（状态码 `500`）并在服务端记录日志。在 **Netron 二进制传输层**（WebSocket、TCP、Unix）上，标准 `Error` 子类会通过 msgpack ext `126` 序列化，完整保留其类标识与消息（默认省略堆栈跟踪）。对于面向客户端的错误，请显式抛出带有明确消息的 `TitanError` 实例，而不要让原始 `Error` 消息跨越传输边界。

## 6. 生命周期可观测 {#6-lifecycle-is-observable}

提供者声明 `onInit` 和 `onDestroy`（或 `@PostConstruct` / `@PreDestroy`），而 `@Module` 类声明 `onStart(app)` 和 `onStop(app)`。Titan 按依赖顺序启动模块、按逆向依赖顺序停止模块，并在模块拆解之前销毁 DI 提供者实例。启动过程中的任何失败都会中止状态转换，并回滚已启动的模块，从而确保不会出现“半初始化”的运行状态。

```typescript
@Service('users@1.0.0')
export class UsersService implements OnInit, OnDestroy {
  async onInit() { await this.cache.warm(); }
  async onDestroy() { await this.queue.flush(); }
}
```

关停阶段会按逆序执行生命周期钩子，并受全局 `gracefulShutdownTimeout` 看门狗保护。强制退出机制确保不会残留僵尸进程。

## 7. 容器是唯一可信来源 {#7-the-container-is-the-single-source-of-truth}

每一个由 Titan 管理的对象都归 Nexus 容器所有。容器负责解析依赖、管理作用域、应用中间件以及触发生命周期钩子。由此得出三条推论：

- **没有全局状态。** 所谓的“全局服务”只是容器中的一个单例作用域提供者。
- **没有实例泄漏。** 测试会为每个测试用例实例化一个全新的容器；测试之间不会传递任何状态。
- **单一查寻入口。** 当你问“这个应用包含什么？”时，答案就是“容器中所持有的一切，以及模块所声明的拓扑结构。”

## 这些决策塑造的系统形态 {#the-shape-these-decisions-produce}

从外部视角看，一个 Titan 应用是：

- 一个拥有全部资源的单一 `Application` 对象。
- 一棵声明了 imports / exports / providers 的模块树。
- 一组通过 Netron 暴露的服务。
- 一组可选的生态模块（config、logger、db、cache 等）。
- 零隐式环境状态。

从服务方法内部视角看，一个 Titan 应用是：

- `this` 是服务实例，其依赖已通过构造函数注入。
- 当在 `@Service` 上方声明类级 `@Contract` 时，输入参数会自动校验（或通过 `ValidationMiddleware` 进行完整的输入/输出校验）。
- 在入口中间件（`extractTraceparent` + `withTrace`）中完成装配后，W3C 追踪上下文会通过 `@omnitron-dev/titan/tracing` 持续绑定到当前异步作用域。
- 结构化日志记录器通过 `LOGGER_TOKEN`（`ILogger`）或 `@Logger()` 注入。
- 抛出的错误会在传输层上变成结构化响应（所有传输层上均为 `TitanError`；HTTP 会将普通 `Error` 包装为 `500 INTERNAL_ERROR`）。

这就是整个框架的全貌。请继续阅读以了解具体机制。
