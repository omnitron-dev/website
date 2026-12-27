---
sidebar_position: 8
id: "zh/titan/di/circular-dependencies"
slug: "/zh/docs/titan/di/circular-dependencies"
title: "循环依赖"
description: "检测、诊断并打破 DI 图中的循环依赖。"
locale: "zh"
canonicalId: "titan/di/circular-dependencies"
canonicalSha256: "00a038a7791a49a1"
---

# 循环依赖 {#circular-dependencies}

循环依赖是指构造函数依赖图中出现环路：A 的构造函数需要 B，B 的构造函数需要 A。若其中一方尚未构造完成，容器就无法构造另一方。Nexus 会检测到这种情况并抛出 `CircularDependencyError`。

```typescript
import { CircularDependencyError, forwardRef } from '@omnitron-dev/titan/nexus';
```

## 你会看到什么 {#what-you-see}

```
CircularDependencyError: Circular dependency detected: UsersService
  The dependency chain forms a cycle:
  UsersService -> SessionService -> AuthService -> UsersService
```

该错误消息（由 Nexus 的可操作错误格式化器生成）会按顺序列出环路中的每一个节点，并给出修复方案——提取共享服务、使用延迟注入、改用属性注入，或使用 `forwardRef()`。

## 为什么循环依赖是有害的 {#why-cycles-are-bad}

除了“容器无法完成工作”之外：

- **构造顺序未定义。** 即使 A 和 B 能按某种顺序完成构造，该顺序也会泄漏到运行时语义中。测试在一种顺序下能通过，在另一种顺序下就会失败。
- **重构变得脆弱。** 把一个方法从 A 移到 B，循环依赖就突然闭环了。构建随之失败，而没人知道原因。
- **架构坏味道。** 两个相互依赖的模块，通常共享了某个它们都需要了解的概念。将该概念提取出来几乎总是正确的做法。

## 打破循环依赖的三种方法 {#three-ways-to-break-a-cycle}

### 1. 提取共享概念 {#1-extract-the-shared-concept}

大多数循环依赖背后都隐藏着第三个概念，它本应独立为一个单独的模块。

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

这是最干净的修复方式。这第三个概念通常是该领域的“directory（目录）”、“registry（注册表）”、“context（上下文）”或“core（核心）”。

### 2. 反转依赖关系 {#2-invert-the-dependency}

如果 A 和 B 在运行时确实需要彼此，可以重构代码，使构造函数的依赖变为单向：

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

### 3. 使用 `forwardRef` 进行延迟解析 {#3-lazy-resolution-with-forwardref}

`forwardRef` 会将引用解析推迟到首次使用时，从而打破构造期的循环依赖：

```typescript
import { forwardRef } from '@omnitron-dev/titan/nexus';
import { Inject } from '@omnitron-dev/titan';

class UsersService {
  constructor(
    @Inject(forwardRef(() => AuthService)) private auth: AuthService,
  ) {}
}
```

容器会在首次*访问*该字段时解析 `AuthService`，而不是在构造 `UsersService` 时。请谨慎使用——它会隐藏依赖连线，日后的阅读者将难以追踪依赖图。

延迟令牌（`createLazyToken`）通过不同的 API 实现同样的目的。

## 模块间循环与提供者间循环 {#cycles-between-modules-vs-cycles-between-providers}

| 错误                         | 位置                           | 检测阶段                               |
| ---------------------------- | ------------------------------ | -------------------------------------- |
| 模块导入循环                 | `@Module({ imports: [...] })`  | 模块发现阶段（启动时）                 |
| 提供者构造函数循环           | 构造函数签名                   | 容器依赖图分析                         |

两者都会在启动时抛出异常，都会指出具体的环路，也都适用上述三种修复方式。

## 在设计阶段避免循环依赖 {#avoiding-cycles-in-design}

### 为模块分层 {#layer-your-modules}

将模块划分到不同层级：core（核心层，无领域依赖）、domain（领域层，依赖 core）、feature（功能层，依赖 domain）。出现循环依赖通常意味着违反了分层约束。

| 层级 | 示例模块 | 依赖方向 |
| --- | --- | --- |
| Feature（功能层） | `BillingModule`, `UsersModule`, `OrdersModule` | 领域层与核心层 |
| Domain（领域层） | `AuthModule` | 核心层 |
| Core（核心层） | `LoggerModule`, `ConfigModule`, `DatabaseModule` | 共享基础设施 |

下层模块可以被上层模块导入，绝不能反向导入。

### 将领域类型放在独立模块中 {#domain-types-in-their-own-module}

如果 `UsersModule` 和 `OrdersModule` 都需要使用 `User` 类型，可以将该类型放入 `UsersTypesModule`（或一个只导出类型、不包含提供者的共享 `domain/users.types` 文件）中。这样两个模块都能导入该类型，而无需依赖彼此的实现。

## 在大型依赖图中诊断循环依赖 {#diagnosing-a-cycle-in-a-large-graph}

当循环路径较长时，可以使用 [DevTools](./devtools.md) 渲染完整的容器依赖图，从而直观地定位环路。
