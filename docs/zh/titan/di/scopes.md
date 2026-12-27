---
sidebar_position: 3
id: "zh/titan/di/scopes"
slug: "/zh/docs/titan/di/scopes"
title: "作用域"
description: "Transient、Singleton、Scoped、Request —— Nexus 如何决定何时复用实例。"
locale: "zh"
canonicalId: "titan/di/scopes"
canonicalSha256: "262ad769fe9bf46b"
---

# 作用域 {#scopes}

作用域（Scope）回答了容器的这样一个问题：“何时应该创建一个新实例？”
Nexus 提供了四种作用域：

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

| 作用域 | 何时创建新实例 | 适用场景 |
| --- | --- | --- |
| `Singleton` | 每个容器（整个应用共用一个） | 无状态服务、基础设施（日志器、数据库连接池） |
| `Transient` | 每次 `resolve()` 调用 | 轻量级值对象、构建器 |
| `Scoped` | 每个子容器作用域 | 按功能模块隔离的状态、请求感知的工厂 |
| `Request` | 每个请求作用域 | 按请求隔离的数据 —— 当前用户、请求 ID |

`Singleton` 为默认作用域。

## Singleton {#singleton}

在容器的整个生命周期内仅存在一个实例。容器会缓存首次 `resolve()` 的结果，并在后续每次调用时返回该实例。

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,        // default; can omit
});
```

**适用场景**：无状态服务、持有共享基础设施的服务（连接池、客户端、注册表），以及构造开销较大的服务。

**避免用于**：持有按请求隔离状态的服务（当前用户、事务句柄）。请改用 `Request`。

## Transient {#transient}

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

**适用场景**：实例化开销很小的轻量级值对象（构建器、格式化器、短生命周期计算器）。

**避免用于**：会分配资源的服务（文件句柄、套接字、大型缓存）。除非显式释放，否则每个实例都会发生资源泄漏。

## Scoped {#scoped}

每个子容器作用域对应一个实例。用于为某个功能模块或请求处理器隔离状态。

```typescript
container.register(FEATURE_STATE, {
  useClass: FeatureState,
  scope:    Scope.Scoped,
});
```

在日常的 Titan 代码中，`Scoped` 与模块级封装有所重叠；通常你可以直接在拥有该作用域的模块中声明提供者且不将其导出，从而实现相同的隔离效果。

## Request {#request}

每个请求作用域对应一个实例。容器会为每个请求（通常为每次 Netron 调用）创建一个子作用域；位于 `Request` 作用域中的提供者其生命周期与该作用域完全一致。

```typescript
container.register(REQUEST_CONTEXT, {
  useClass: RequestContext,
  scope:    Scope.Request,
});
```

**适用场景**：
- 保存当前用户（由鉴权中间件设置，由业务逻辑读取）。
- 在单个请求内的多个处理器之间传递追踪上下文。
- 数据库模块中按请求隔离的事务句柄。

**避免用于**：共享基础设施。处于 `Request` 作用域的数据库连接池会为每个请求创建一个新连接 —— 这恰恰违背了连接池的设计初衷。

## 混合使用作用域 —— “窄作用域注入宽作用域”规则 {#mixing-scopes--the-narrower-into-wider-rule}

作用域更宽的提供者**绝不能**依赖作用域更窄的提供者。这种情况下会抛出 `ScopeMismatchError`：

```typescript
@Service({ name: 'users' })                 // Singleton (wider)
class UsersService {
  constructor(private ctx: RequestContext) {}   // Request (narrower) — invalid
}
```

原因：单例存在于整个应用的生命周期内。如果它捕获了一个请求作用域的对象，该对象的存活时间就会超出其自身作用域，导致后续请求读到过期数据。

解决方法：注入一个按需从更窄作用域中解析实例的*工厂*，或者使用 `Lazy`（参见[令牌](./tokens.md)）。

## 按作用域划分的生命周期 {#lifetime-by-scope}

| 作用域 | 创建时机 | 销毁时机 |
| --- | --- | --- |
| `Singleton` | 首次解析时 | `container.dispose()` |
| `Transient` | 每次解析时 | 从不自动销毁（由调用方负责） |
| `Scoped` | 在当前作用域内首次解析时 | 子作用域销毁时 |
| `Request` | 在当前请求内首次解析时 | 请求结束时 |

容器不会跟踪 `Transient` 实例。如果这些实例持有资源，调用方必须自行释放。

## 反模式 {#anti-patterns}

- **使用 `Singleton` 存储按请求隔离的状态。** 这是很容易犯的错误；通常可以通过将状态封装在注入了 `Request` 作用域上下文的服务中来解决。
- **对持有资源的服务使用 `Transient`。** 每个实例都会造成泄漏。请改用 `Singleton` 或显式对象池。
- **对无状态计算器使用 `Request`。** 这是一种浪费 —— 每次请求都新建实例却没有任何收益。
