---
sidebar_position: 3
id: "zh/titan/di/scopes"
slug: "/zh/docs/titan/di/scopes"
title: "作用域"
description: "Transient、Singleton、Scoped、Request —— Nexus 如何决定何时复用实例。"
locale: "zh"
canonicalId: "titan/di/scopes"
canonicalSha256: "605aed8b6f093a03"
---

# 作用域 {#scopes}

作用域（Scope）是容器用来回答“何时创建新实例”的机制。Nexus 提供四种作用域：

```typescript
import { Scope } from '@omnitron-dev/titan/nexus';

Scope.Transient   // 'transient'
Scope.Singleton   // 'singleton'  (default)
Scope.Scoped      // 'scoped'
Scope.Request     // 'request'
```

```mermaid
flowchart LR
  Resolve[container.resolve]
  Resolve --> CheckScope{Scope?}
  CheckScope -->|Singleton| GlobalCache[(Global instance cache)]
  CheckScope -->|Transient| New[Construct fresh]
  CheckScope -->|Scoped| ChildCache[(Child-container cache)]
  CheckScope -->|Request| ReqCache[(Per-request cache)]
  GlobalCache --> Return
  New --> Return
  ChildCache --> Return
  ReqCache --> Return
```

| 作用域 | 新建实例的时机 | 适用场景 |
| ------------- | -------------------------------------------------- | ------------------------------------------------ |
| `Singleton` | 每个容器（整个应用仅一个） | 无状态服务、基础设施（logger、数据库连接池） |
| `Transient` | 每次调用 `resolve()` 时 | 轻量级值对象、构建器 |
| `Scoped` | 每个子容器作用域 | 按功能划分的状态、感知请求的工厂 |
| `Request` | 每个请求作用域 | 按请求划分的数据 —— 当前用户、请求 ID |

`Singleton` 为默认作用域。作用域优先级从高到低依次为：显式指定的提供者 `scope` > 类装饰器元数据 > 注册选项（`useValue` 始终直接返回传入的值）。并发异步解析会按 `(scopeId, registration)` 划分正在进行的 Promise，因此不同作用域之间绝不会共享未决的 Promise。

## Singleton（单例） {#singleton}

在容器的整个生命周期内仅存在一个实例。容器会缓存首次调用 `resolve()` 的结果，并在后续每次调用时返回该缓存实例。

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,        // default; can omit
});
```

**适用场景**：无状态服务、持有共享基础设施（连接池、客户端、注册表）的服务，以及构造开销较大的服务。

**避免用于**：持有单次请求状态（如当前用户、事务句柄）的服务。此类场景请改用 `Request`。

## Transient（瞬态） {#transient}

每次容器解析该令牌时都会创建一个新实例。

```typescript
container.register(REQUEST_BUILDER, {
  useClass: RequestBuilder,
  scope:    Scope.Transient,
});

const a = container.resolve(REQUEST_BUILDER);
const b = container.resolve(REQUEST_BUILDER);
a === b;  // false
```

**适用场景**：实例化开销很低的轻量级值对象（构建器、格式化器、短生命周期计算器）。

**避免用于**：会分配资源（文件句柄、套接字、大型缓存）的服务。除非显式释放，否则每个实例都会造成资源泄漏。

## Scoped（作用域） {#scoped}

每个子容器作用域对应一个实例，用于隔离某个功能模块或某个请求处理器的状态。

```typescript
container.register(FEATURE_STATE, {
  useClass: FeatureState,
  scope:    Scope.Scoped,
});
```

在日常 Titan 代码中，`Scoped` 与模块级封装存在一定重叠；通常只需在拥有该作用域的模块中声明提供者而不将其导出，即可实现相同的隔离效果。

## Request（请求） {#request}

每个请求作用域对应一个实例。容器会为每个请求（通常为每次 Netron 调用）创建一个子作用域；`Request` 作用域中的提供者其生命周期与该作用域完全一致。

```typescript
container.register(REQUEST_CONTEXT, {
  useClass: RequestContext,
  scope:    Scope.Request,
});
```

**适用场景**：
- 保存当前用户信息（由鉴权中间件设置，由业务逻辑读取）。
- 在单次请求的多个处理器之间传递链路追踪上下文。
- 数据库模块中按请求划分的事务句柄。

**避免用于**：共享基础设施。将数据库连接池设为 `Request` 作用域会导致每个请求都新建一次连接——这恰恰违背了连接池的设计初衷。

## 混合作用域——“窄作用域注入宽作用域”规则 {#mixing-scopes--the-narrower-into-wider-rule}

生命周期更宽的提供者**不应**依赖生命周期更窄的提供者（例如，单例对象注入请求作用域对象）：

```typescript
@Service({ name: 'users' })                 // Singleton (wider)
class UsersService {
  constructor(private ctx: RequestContext) {}   // Request (narrower) — avoid
}
```

原因：单例贯穿整个应用的生命周期。一旦它捕获了请求作用域的对象，该对象就会超出自身原本的作用域继续存活，导致后续请求读到过期数据。

> **约束说明：** 尽管 `@omnitron-dev/titan/nexus` 导出了 `ScopeMismatchError`，但当单例依赖请求作用域的提供者时，容器目前**不会**在运行时检测或抛出该错误。请通过代码审查和测试来保证这一边界。

解决方法：注入一个按需解析更窄作用域的*工厂*，或使用 `@Lazy`（参见[令牌](./tokens.md)）。

## 按作用域划分的生命周期 {#lifetime-by-scope}

| 作用域 | 创建时机 | 销毁时机 |
| ------------- | ----------------------------- | --------------------------------------------------- |
| `Singleton` | 首次解析时 | `container.dispose()` |
| `Transient` | 每次解析时 | 永不自动销毁（由调用方负责） |
| `Scoped` | 作用域内首次解析时 | 子作用域销毁时 |
| `Request` | 请求内首次解析时 | 请求结束时 |

`Transient` 实例不受容器追踪。如果它们持有资源，调用方必须自行释放。

## 反模式 {#anti-patterns}

- **将 `Singleton` 用于单次请求状态。** 这是常见失误；通常可通过将状态封装在注入了 `Request` 作用域上下文的服务中来修复。
- **将 `Transient` 用于持有资源的服务。** 每个实例都会造成泄漏。请改用 `Singleton` 或显式对象池。
- **将 `Request` 用于无状态计算器。** 这会造成不必要的浪费——每次请求都新建实例，却没有任何收益。
