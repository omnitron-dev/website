---
sidebar_position: 3
id: "zh/titan/di/scopes"
slug: "/zh/docs/titan/di/scopes"
title: "作用域"
description: "Transient、Singleton、Scoped、Request —— Nexus 如何决定何时复用实例。"
locale: "zh"
canonicalId: "titan/di/scopes"
canonicalSha256: "988d770355a2a23a"
---

# 作用域 {#scopes}

作用域是容器对“何时创建新实例？”这一问题的回答。Nexus 共有四种作用域：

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

| 作用域 | 创建新实例的时机 | 适用场景 |
| ------------- | -------------------------------------------------- | ------------------------------------------------ |
| `Singleton` | 每个容器（整个应用共用一个） | 无状态服务、基础设施（logger、数据库连接池） |
| `Transient` | 每次调用 `resolve()` 时 | 轻量级值对象、构建器（builder） |
| `Scoped` | 每个子容器作用域 | 按功能划分的状态、感知请求上下文的工厂 |
| `Request` | 每个请求作用域 | 按请求隔离的数据——当前用户、请求 ID |

默认作用域为 `Singleton`。

## 单例（Singleton） {#singleton}

在容器的整个生命周期内仅存在一个实例。容器会缓存首次调用 `resolve()` 的结果，并在后续每次调用时返回该实例。

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,        // default; can omit
});
```

**适用场景**：无状态服务、持有共享基础设施的服务（连接池、客户端、注册表）、构造开销较大的服务。

**避免用于**：持有单次请求状态的服务（当前用户、事务句柄）。此类场景请改用 `Request`。

## 瞬态（Transient） {#transient}

每次容器解析该令牌（token）时都会创建一个新实例。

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

**避免用于**：分配系统资源的服务（文件句柄、套接字、大型缓存）。除非显式释放，否则每个实例都会造成资源泄漏。

## 局部作用域（Scoped） {#scoped}

每个子容器作用域内仅存在一个实例。用于为某个功能模块或请求处理程序隔离状态。

```typescript
container.register(FEATURE_STATE, {
  useClass: FeatureState,
  scope:    Scope.Scoped,
});
```

在日常的 Titan 代码中，`Scoped` 与模块级封装存在功能重叠；通常只需在拥有该作用域的模块中声明提供者（provider）且不将其导出，即可实现相同的隔离效果。

## 请求级（Request） {#request}

每个请求作用域内仅存在一个实例。容器会为每个请求（通常是每次 Netron 调用）创建一个子作用域；处于 `Request` 作用域中的提供者生命周期与该作用域完全一致。

```typescript
container.register(REQUEST_CONTEXT, {
  useClass: RequestContext,
  scope:    Scope.Request,
});
```

**适用场景**：
- 保存当前用户信息（由鉴权中间件设置，供业务逻辑读取）。
- 在单次请求内的多个处理程序之间传递链路追踪上下文。
- 数据库模块中按请求隔离的事务句柄。

**避免用于**：共享基础设施。处于 `Request` 作用域的数据库连接池会为每个请求新建连接——这恰恰违背了连接池的设计初衷。

## 混合使用作用域——“窄作用域注入宽作用域”规则 {#mixing-scopes--the-narrower-into-wider-rule}

作用域更宽泛的提供者**不应**依赖作用域更狭窄的提供者（例如，单例注入了一个请求级作用域的对象）：

```typescript
@Service({ name: 'users' })                 // Singleton (wider)
class UsersService {
  constructor(private ctx: RequestContext) {}   // Request (narrower) — avoid
}
```

原因：单例贯穿整个应用的生命周期。如果它捕获了请求级作用域的对象，该对象就会脱离原本的作用域继续存活，导致后续请求读取到过期数据。

> **强制执行说明：** 尽管 `@omnitron-dev/titan/nexus` 导出了 `ScopeMismatchError`，但当单例依赖请求级作用域的提供者时，容器目前**不会**在运行时检测或抛出该错误。请通过代码评审和测试来保障这一边界。

解决方法：注入一个按需解析更窄作用域的*工厂*，或者使用 `@Lazy`（参见[令牌](./tokens.md)）。

## 按作用域划分的生命周期 {#lifetime-by-scope}

| 作用域 | 创建时机 | 销毁时机 |
| ------------- | ----------------------------- | --------------------------------------------------- |
| `Singleton` | 首次解析时 | `container.dispose()` |
| `Transient` | 每次解析时 | 从不（由调用方负责） |
| `Scoped` | 作用域内首次解析时 | 子作用域销毁时 |
| `Request` | 请求内首次解析时 | 请求结束时 |

容器不会追踪 `Transient` 实例。如果它们持有资源，调用方必须自行释放。

## 反模式 {#anti-patterns}

- **使用 `Singleton` 保存单次请求状态。** 这是常见错误；通常可以通过将状态封装在注入了 `Request` 作用域上下文的服务中来解决。
- **使用 `Transient` 管理持有资源的服务。** 每个实例都会造成泄漏。请改用 `Singleton` 或显式对象池。
- **使用 `Request` 管理无状态计算器。** 这会造成不必要的浪费——每次请求都新建实例，却没有任何收益。
