---
sidebar_position: 1
id: "zh/titan/modules-system/defining-modules"
slug: "/zh/docs/titan/modules-system/defining-modules"
title: "定义模块"
description: "Titan 中的组合单元 —— 什么是模块、模块如何组合，以及如何做好模块设计。"
locale: "zh"
canonicalId: "titan/modules-system/defining-modules"
canonicalSha256: "3d04a36975e5d779"
---

# 定义模块 {#defining-modules}

模块是 Titan 中的组合单元。它是一个带有 `@Module` 装饰器的类，用于声明三个集合：

- **`providers`** —— 该模块向容器*贡献*的内容。
- **`imports`** —— 该模块对其他模块的*依赖*。
- **`exports`** —— 该模块向导入方*暴露*的内容。

```typescript
@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

对于大多数模块来说，这就是其全部的接口契约。

## 可见性规则 {#the-visibility-rule}

提供者在以下范围内可见：

1. **同一模块中的其他提供者** —— 始终可见。
2. **导入了该模块的模块中的提供者** —— 仅当该提供者被列入 `exports` 时可见。

位于 `providers` 中但未在 `exports` 中声明的提供者属于**模块私有（module-private）**。它可以被本模块内的服务注入，但导入本模块的其他模块无法看到它。

```typescript
@Module({
  providers: [
    UsersService,         // exported below — public
    UsersRepository,      // not exported — private to this module
    UsersValidator,       // not exported — private
  ],
  exports: [UsersService],
})
export class UsersModule {}
```

这与任何模块化系统所提供的封装规则一致。请善用这一特性：仅导出公共接口的模块，比导出全部内容的模块更容易重构。

## 组合规则 {#the-composition-rule}

`imports` 具有单向传递性：如果 `A` 导入了 `B`，那么 `A` 可以使用 `B` 的导出内容。但它**不会**跨层自动传递——如果 `A` 导入 `B` 且 `B` 导入 `C`，那么除非 `B` 重新导出了 `C` 的内容，否则 `A` 不会自动看到 `C` 的导出。

```typescript
@Module({
  imports: [LoggerModule, ConfigModule],
  exports: [LoggerModule],   // re-export so importers of MyModule see LoggerModule too
})
export class MyModule {}
```

当你希望将某个依赖*打包*进自己的公共契约时，再进行重新导出；否则，导入方应当直接导入各自所需的模块。

## 完整示例 {#a-complete-example}

```typescript
import { Module, Service, Injectable, Inject } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { LoggerModule, type LoggerService } from '@omnitron-dev/titan/module/logger';
import { ConfigModule, type ConfigService } from '@omnitron-dev/titan/module/config';

@Injectable()
class UsersRepository {
  constructor(private readonly config: ConfigService) {}
  async findById(id: string) { /* … */ }
}

@Service('users@1.0.0')
class UsersService {
  constructor(
    private readonly repo: UsersRepository,
    private readonly logger: LoggerService,
  ) {}

  @Public()
  async findById(id: string) {
    this.logger.info('findById', { id });
    return this.repo.findById(id);
  }
}

@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

从上到下阅读该结构：

- `UsersRepository` 是模块私有的。它持有一个注入的 `ConfigService`（之所以可见，是因为我们导入了 `ConfigModule`）。
- `UsersService` 已导出。它依赖于 `UsersRepository`（同一模块内）和 `LoggerService`（来自导入的模块）。
- `UsersModule` 导出了 `UsersService`，从而允许其他导入 `UsersModule` 的模块对其进行注入。

## 根模块 {#the-root-module}

有一个模块比较特殊：即传递给 `Application.create` 的那个模块。它是**根模块（root）**。根模块通过 `imports` 传递聚合出的所有模块共同构成了整个容器。

根模块通常不拥有自己的提供者——它只负责组合其他模块：

```typescript
@Module({
  imports: [
    AuthModule.forRoot({ jwt: { secret: env.JWT_SECRET } }),
    DatabaseModule.forRoot({ url: env.DATABASE_URL }),
    UsersModule,
    OrdersModule,
    PaymentsModule,
  ],
})
export class AppModule {}

const app = await Application.create(AppModule);
```

这是一项重要的约定。这意味着根模块就是你应用程序的“清单”——打开 `AppModule`，就能一目了然地看出应用由哪些部分构成。

## 静态模块与动态模块 {#static-vs-dynamic-modules}

上面的示例是一个**静态模块**——它在类定义时就具有固定的声明结构。代码库中的大多数模块都会是静态模块。

**动态模块**则通过静态 `forRoot()` / `forFeature()` 方法创建，并返回一个 `DynamicModule`。动态模块接受配置参数：

```typescript
DatabaseModule.forRoot({ url: env.DATABASE_URL, dialect: 'postgres' })
```

详情请参阅[动态模块](./dynamic-modules.md)。

## 模块标识 {#module-identity}

模块通过**类引用**而非名称来标识。将同一个模块类导入两次属于无操作（no-op），框架会自动去重。如果导入了两个*不同*的类，而它们又都导出了同一个提供者类，则会发生冲突——容器将在注册阶段抛出明确的错误。

这意味着在同一个应用中不能存在两个同类的 `UsersModule`。如果你需要组合两个同样管理“users”但互不相关的服务，请为这些模块赋予不同的类名。

## 良好设计实践 {#designing-well}

随着代码库不断增长，以下经验法则将带来长期收益：

### 每个限界上下文一个模块 {#one-module-per-bounded-context}

按服务所承载的领域概念而非技术分层来组织模块。`UsersModule` 应包含 `UsersService`、`UsersRepository` 和 `UsersValidator`。即使该模块需要发送欢迎邮件，它也**不应**包含 `EmailService`——邮件服务应当放在 `NotificationsModule` 中，由 `UsersModule` 导入使用。

一个模块内的提供者如果超过 5–10 个，通常意味着它实际上是伪装成单一模块的两个模块，此时应当进行拆分。

### 保持 `exports` 最小化 {#keep-exports-minimal}

如果某个提供者不需要在模块外部可见，就不要将其导出。更小的导出接口更容易重构。

### 避免循环导入 {#avoid-circular-imports}

如果 `A` 导入 `B` 同时 `B` 导入 `A`，则需要对这两个模块进行重构。框架会在启动时检测到这一问题，并抛出带有清晰循环路径的异常。常见的修复方法包括：

- 提取出 `A` 和 `B` 共同依赖的第三个模块。
- 在一个独立模块中定义共享接口，并由两者分别实现。

请参阅[循环依赖](../di/circular-dependencies.md)。

### 使用 `forRoot` 打包关联的基础设施模块 {#bundle-related-infra-modules-with-forroot}

使用 `AuthModule.forRoot({ jwt: { … } })` 远胜于要求每个调用方自行装配 `JwtSigner` 和 `JwtVerifier`。请提供一个高层入口来组合这些底层提供者。
