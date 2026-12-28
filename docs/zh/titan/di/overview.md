---
sidebar_position: 1
id: "zh/titan/di/overview"
slug: "/zh/docs/titan/di/overview"
title: "依赖注入"
description: "Nexus —— 管理所有 Titan 托管对象的 IoC 容器。"
locale: "zh"
canonicalId: "titan/di/overview"
canonicalSha256: "d4c36f631f53f358"
---

# 依赖注入 {#dependency-injection}

DI 容器是 Titan 应用中所有对象的单一事实来源。它名为 **Nexus**，通过 `@omnitron-dev/titan/nexus` 子路径提供。

```typescript
import { Container, createContainer } from '@omnitron-dev/titan/nexus';
```

本页为概述入口，具体机制请参阅各分主题参考文档。

## DI 容器的作用 {#what-a-di-container-does}

主要有三项职责：

1. **注册（Registration）** —— 告诉容器“此令牌（token）映射到该提供者（provider）”。
2. **解析（Resolution）** —— 向容器请求某个令牌；容器会根据提供者的定义构造实例（或返回已缓存的实例）。
3. **生命周期（Lifetime）** —— 容器决定已构造的实例何时被复用、限定作用域或销毁。

在 Titan 应用中，你几乎不需要手动调用 `container.resolve`。只需声明一个带有构造函数依赖的类，容器便会遍历构造函数签名，逐一解析并注入每个依赖。

```typescript
@Service({ name: 'users' })
export class UsersService {
  // The container resolves Database and LoggerService from the
  // module's import graph and injects them here.
  constructor(
    private readonly db:     Database,
    private readonly logger: LoggerService,
  ) {}
}
```

## Nexus 超越基础 DI 容器的能力 {#what-nexus-brings-beyond-a-basic-di-container}

```mermaid
flowchart LR
  subgraph Core
    Reg[Registration]
    Res[Resolution]
    Sc[Scoping]
    Lc[Lifecycle]
  end
  subgraph Advanced
    Mt[Multi-tokens]
    Cx[Contextual injection]
    Mw[DI middleware pipeline]
    Ld[Lazy / Async / Conditional]
  end
  subgraph Diagnostics
    Dt[Dependency-graph export]
    Lc2[Lifecycle observers]
  end
  Core --> Advanced
  Advanced --> Diagnostics
```

> 实验性的服务网格（Service Mesh）、分布式追踪（Distributed Tracing）与 DevTools 调试器模块已被移除（`NEXUS_FEATURES.SERVICE_MESH`、`DISTRIBUTED_TRACING` 和 `DEVTOOLS` 均为 `false`）。依赖图导出与生命周期观察器作为稳定的诊断能力保留了下来——请参阅 [DevTools](./devtools.md)。

- **多值令牌（Multi-tokens）** —— 单个令牌可以关联多个提供者（`createMultiToken<T>('Validators')`，通过 `resolveAll` 或 `@InjectAll` 解析）。
- **上下文注入（Contextual injection）** —— `ContextManager` 结合各类策略（`RoleBasedStrategy`、`EnvironmentStrategy`、`FeatureFlagStrategy`、`TenantStrategy`），可按请求 / 租户 / 功能开关解析不同的提供者。
- **DI 中间件（DI middleware）** —— `RetryMiddleware`、`CachingMiddleware`、`LoggingMiddleware`、`RateLimitMiddleware`、`CircuitBreakerMiddleware`、`ValidationMiddleware`、`TransactionMiddleware` 可直接对解析过程本身进行包装。
- **跨平台支持** —— 支持 Node、Bun、Deno 和浏览器。可通过 `Runtime`、`detectRuntime()`、`isBun()`、`isNode()`、`isDeno()`、`isBrowser()` 进行运行时检测。
- **生命周期钩子（Lifecycle hooks）** —— 提供 `LifecycleManager`、`LifecycleEvent`、`LifecycleObserver`，以及内置观察器（`AuditObserver`、`MemoryObserver`、`PerformanceObserver`）。

你无需学习全新的心智模型——Nexus 遵循“你早已熟知的 DI”模式——而深入章节将介绍超越基础用法的高级特性。

## 完整示例 {#a-complete-example}

```typescript
import {
  Container,
  createContainer,
  createToken,
  Scope,
} from '@omnitron-dev/titan/nexus';

interface ILogger {
  info(message: string): void;
}

const LOGGER = createToken<ILogger>('Logger');

class ConsoleLogger implements ILogger {
  info(message: string) { console.log(message); }
}

class UsersService {
  constructor(private readonly logger: ILogger) {}
  list() { this.logger.info('listing users'); return []; }
}

const container = createContainer();

container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
});

container.register(UsersService, {
  useClass: UsersService,
  inject:   [LOGGER],
  scope:    Scope.Singleton,
});

const users = container.resolve(UsersService);
users.list();
```

在 Titan 应用中，你无需手动编写 `container.register` 调用——`@Module`、`@Service` 和 `@Injectable` 会在底层自动转换为相同的注册操作。

## 容器保证 {#what-the-container-guarantees}

| 保证 | 说明 |
| --- | --- |
| **拓扑解析** | 依赖项会在依赖方之前完成构造 |
| **循环检测** | 在解析阶段抛出 `CircularDependencyError` |
| **作用域正确性** | `Singleton` 每次都会返回同一个实例 |
| **销毁处理** | `container.dispose()` 会执行生命周期清理 |
| **类型安全** | 令牌均带有类型约束；`resolve(LOGGER)` 返回 `ILogger` |
| **异步解析** | 使用 `resolveAsync<T>(token)` 解析异步提供者 |

## 公开的错误类型 {#error-types-exposed}

Nexus 错误体系（`NexusError` → 各类专用子类）：

| 错误类 | 触发时机 |
| --- | --- |
| `RegistrationError` | 无效的提供者注册 |
| `ResolutionError` | 通用解析失败 |
| `DependencyNotFoundError` | 未找到该令牌对应的已注册提供者 |
| `CircularDependencyError` | 检测到构造函数循环依赖 |
| `ScopeMismatchError` | 较宽作用域捕获了较窄作用域的实例 |
| `NotInjectableError` | 类缺少 `@Injectable` 装饰器 |
| `DuplicateRegistrationError` | 同一个单值令牌注册了两个提供者 |
| `InvalidProviderError` | 提供者定义格式不正确 |
| `InitializationError` | 提供者构造过程中抛出异常 |
| `AsyncResolutionError` | 对异步提供者调用了同步的 `resolve()` |
| `ContainerDisposedError` | 容器销毁后仍尝试解析 |
| `DisposalError` | 清理销毁阶段发生错误 |
| `NexusAggregateError` | 批量汇总多个错误（例如并行销毁时） |
| `ModuleError` | 模块级配置错误 |

## 深入阅读各专题 {#read-the-deep-pages}

| 主题 | 适用场景 |
| --- | --- |
| [提供者（Providers）](./providers.md) | 各类提供者类型及其适用时机 |
| [作用域（Scopes）](./scopes.md) | Transient / Singleton / Scoped / Request |
| [令牌（Tokens）](./tokens.md) | 类令牌、Symbol 令牌、多值令牌、延迟令牌、异步令牌与可选令牌 |
| [多重注入（Multi-injection）](./multi-injection.md) | 插件模式与中间件链 |
| [上下文注入（Contextual injection）](./contextual-injection.md) | 按请求 / 按租户 / 按环境解析 |
| [中间件（Middleware）](./middleware.md) | 包装解析过程本身 |
| [循环依赖（Circular Dependencies）](./circular-dependencies.md) | 诊断与修复循环依赖 |
| [DevTools](./devtools.md) | 在运行时检查容器状态 |
