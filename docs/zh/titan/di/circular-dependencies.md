---
sidebar_position: 8
id: "zh/titan/di/circular-dependencies"
slug: "/zh/docs/titan/di/circular-dependencies"
title: "循环依赖"
description: "检测、诊断并打破 DI 图中的循环依赖。"
locale: "zh"
canonicalId: "titan/di/circular-dependencies"
canonicalSha256: "4b3ec005aa876c7d"
---

# 循环依赖 {#circular-dependencies}

循环依赖是构造函数依赖图中的环：A 的构造函数需要 B，而 B 的构造函数又需要 A。在另一方尚未构造完成之前，容器无法构造其中任何一方。Nexus 会检测到此类情况并抛出 `CircularDependencyError`。

```typescript
import { CircularDependencyError, forwardRef } from '@omnitron-dev/titan/nexus';
```

## 报错输出 {#what-you-see}

```
CircularDependencyError: Circular dependency detected: UsersService
  The dependency chain forms a cycle:
  UsersService -> SessionService -> AuthService -> UsersService
```

该错误信息（由 Nexus 的可操作错误格式化器生成）按顺序列出了环中的每个节点，并给出了修复建议——提取共享服务、使用延迟注入、改用属性注入或使用 `forwardRef()`。

## 为什么循环依赖是有害的 {#why-cycles-are-bad}

除了“容器无法正常工作”之外：

- **构造顺序未定义。** 即使 A 和 B 能够按某种顺序构造，这种顺序也会渗透到运行时语义中。测试在一种顺序下能通过，在另一种顺序下却可能失败。
- **重构非常脆弱。** 将一个方法从 A 移到 B，循环就可能突然闭合。构建会中断，而没人知道原因。
- **架构异味。** 相互依赖的两个模块通常包含一个双方都需要了解的共享概念。将其提取出来几乎总是正确的选择。

## 打破循环的三种方法 {#three-ways-to-break-a-cycle}

### 1. 提取共享概念 {#1-extract-the-shared-concept}

大多数循环都隐藏着第三个概念，它本应独立成为一个模块。

```typescript
// Before — cycle:
//   UsersService → AuthService
//   AuthService  → UsersService

// After — extract:
class UsersDirectory { /* read-only user lookup */ }

class UsersService { constructor(private dir: UsersDirectory, private auth: AuthService) {} }
class AuthService  { constructor(private dir: UsersDirectory) {} }
// Now AuthService no longer depends on UsersService.
```

这是最干净的修复方式。这第三个概念通常是领域中的“directory”、“registry”、“context”或“core”。

### 2. 反转依赖关系 {#2-invert-the-dependency}

如果 A 和 B 在运行时确实需要彼此，可以重构代码使构造函数依赖变成单向的：

```typescript
// Before:
class A { constructor(private b: B) {} foo() { this.b.bar(); } }
class B { constructor(private a: A) {} bar() { this.a.foo(); } }

// After: B publishes a callback, A injects nothing from B.
interface BarHandler { bar(): void; }

class A {
  private barHandler?: BarHandler;
  registerBarHandler(h: BarHandler) { this.barHandler = h; }
  foo() { this.barHandler?.bar(); }
}

class B {
  constructor(private a: A) { a.registerBarHandler(this); }
  bar() { /* … */ }
}
```

### 3. 使用 `@Lazy` 或 `resolveLazy` 进行延迟解析 {#3-lazy-resolution-with-forwardref}

使用来自 `@omnitron-dev/titan/decorators` 的 `@Lazy(() => Token)` **属性装饰器**（或 `container.resolveLazy(token)`），将提供者的解析推迟到首次访问属性时再执行：

```typescript
import { Lazy } from '@omnitron-dev/titan/decorators';

class UsersService {
  @Lazy(() => AuthService)
  private auth!: AuthService;
}
```

> **`forwardRef()` 仅用于模块的 `imports`。** 在 Nexus 中，`forwardRef(() => OtherModule)` 会返回箭头函数本身，并且仅由模块加载器在 `@Module({ imports: [...] })` 内部解包。将 `forwardRef(() => AuthService)` 传给 `@Inject(...)` 会把该箭头函数注册为字面量 DI 令牌，并在运行时因 `DependencyNotFoundError` 而失败。对于提供者循环，请改用属性上的 `@Lazy(() => AuthService)` 或 `container.resolveLazy(token)`（配合 `createLazyToken` 使用）。

请谨慎使用延迟解析——它会隐藏装配关系，使依赖图比提取共享服务更难理清。

## 模块间循环与提供者间循环 {#cycles-between-modules-vs-cycles-between-providers}

| 错误 | 发生位置 | 检测时机 |
| --- | --- | --- |
| 模块导入循环 | `@Module({ imports: [...] })` | 模块发现阶段（启动时） |
| 提供者构造函数循环 | 构造函数签名 | 容器依赖图分析阶段 |

两者都会在启动时抛出异常，都会列出环中的节点，也都可以采用相同的三种方式修复。

## 在设计阶段避免循环 {#avoiding-cycles-in-design}

### 对模块进行分层 {#layer-your-modules}

将模块划分为不同层级：core（无领域依赖）、domain（依赖 core）、feature（依赖 domain）。出现循环意味着违反了分层约束。

| 层级 | 示例模块 | 依赖方向 |
| --- | --- | --- |
| Feature | `BillingModule`、`UsersModule`、`OrdersModule` | Domain 与 core |
| Domain | `AuthModule` | Core |
| Core | `LoggerModule`、`ConfigModule`、`DatabaseModule` | 共享基础设施 |

上层可以导入下层，绝不允许反向导入。

### 将领域类型放入独立模块 {#domain-types-in-their-own-module}

如果 `UsersModule` 和 `OrdersModule` 都需要 `User` 类型，请将该类型放入 `UsersTypesModule`（或一个仅导出类型而不包含任何提供者的共享 `domain/users.types` 文件）中。两个模块都可以导入这些类型，而无需依赖具体实现。

## 在大型依赖图中诊断循环 {#diagnosing-a-cycle-in-a-large-graph}

当循环路径较长时，可使用 [DevTools](./devtools.md) 渲染完整的容器依赖图并直观地定位循环。
