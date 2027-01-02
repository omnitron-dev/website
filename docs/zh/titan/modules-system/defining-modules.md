---
sidebar_position: 1
id: "zh/titan/modules-system/defining-modules"
slug: "/zh/docs/titan/modules-system/defining-modules"
title: "定义模块"
description: "Titan 中的组合单元——什么是模块、模块如何组合，以及如何做好模块设计。"
locale: "zh"
canonicalId: "titan/modules-system/defining-modules"
canonicalSha256: "b2c522c391b4f57d"
---

# 定义模块 {#defining-modules}

模块是 Titan 中的组合单元。它是一个带有 `@Module` 装饰器的类，用于声明三个集合：

- **`providers`**——此模块向容器*提供*的内容。
- **`imports`**——此模块从其他模块*依赖*的内容。
- **`exports`**——此模块向导入方*公开*的内容。

```typescript
@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

对于大多数模块来说，这就是全部的接口定义。

## 可见性规则 {#the-visibility-rule}

Provider 对以下对象可见：

1. **同一模块中的其他 provider**——始终可见。
2. **导入此模块的模块中的 provider**——仅当该 provider 列在 `exports` 中时可见。

位于 `providers` 中但未列在 `exports` 中的 provider 是**模块私有的（module-private）**。它可以被当前模块中的服务注入，但导入此模块的其他模块无法看到它。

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

这与任何模块化系统所提供的封装规则是一致的。请善用这一规则。相比只导出公共接口的模块，把所有内容都导出的模块会更难重构。

## 组合规则 {#the-composition-rule}

`imports` 具有单向传递性：如果 `A` 导入 `B`，那么 `A` 可以使用 `B` 的导出内容。但它**不会**跨级传递——如果 `A` 导入 `B`，而 `B` 导入 `C`，除非 `B` 重新导出 `C` 的内容，否则 `A` 不会自动看到 `C` 的导出内容。

```typescript
@Module({
  imports: [LoggerModule, ConfigModule],
  exports: [LoggerModule],   // re-export so importers of MyModule see LoggerModule too
})
export class MyModule {}
```

当你希望将某个依赖*打包*到你的公共契约中时，再使用重新导出。否则，导入方应直接导入它们自己所需的模块。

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
    this.logger.info({ id }, 'findById');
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

- `UsersRepository` 是模块私有的。它持有一个注入的 `ConfigService`（由于我们导入了 `ConfigModule`，因此它是可见的）。
- `UsersService` 被导出。它依赖于 `UsersRepository`（同一模块内）和 `LoggerService`（来自导入模块）。
- `UsersModule` 导出 `UsersService`，从而让其他导入 `UsersModule` 的模块能够注入它。

## 根模块 {#the-root-module}

有一个模块比较特殊：即传递给 `Application.create` 的那个模块。它是**根模块**。根模块的传递性 `imports` 构成了整个容器。

根模块通常没有自己的 provider——它只是用来组合其他模块：

```typescript
@Module({
  imports: [
    AuthModule.forRoot({ jwtSecret: env.JWT_SECRET }),
    DatabaseModule.forRoot({
      connection: { dialect: 'postgres', connection: env.DATABASE_URL },
    }),
    UsersModule,
    OrdersModule,
    PaymentsModule,
  ],
})
export class AppModule {}

const app = await Application.create(AppModule);
```

这是一项重要的约定。这意味着根模块就是应用的“清单”——打开 `AppModule`，就能一目了然地看到应用由哪些部分组成。

## 静态模块与动态模块 {#static-vs-dynamic-modules}

上面的示例是一个**静态模块**——它在类定义时就声明了固定的结构。代码库中的大多数模块都会是静态模块。

**动态模块**由静态方法 `forRoot()` / `forFeature()` 创建，该方法返回一个 `DynamicModule`。动态模块可以接收配置：

```typescript
DatabaseModule.forRoot({
  connection: { dialect: 'postgres', connection: env.DATABASE_URL },
})
```

详情请参阅[动态模块](./dynamic-modules.md)。

## 模块标识 {#module-identity}

模块是通过**类引用**而非名称来识别的。将同一个模块类导入两次属于空操作，框架会自动去重。导入两个*不同的*类，但它们都导出了同一个 provider 类，则会产生冲突——容器将在注册时抛出明确的错误。

这意味着同一个应用中不能存在两个 `UsersModule`。如果你想组合两个互不相关但都负责管理“users”的服务，请为这些模块取不同的名称。

## 良好的模块设计 {#designing-well}

随着代码库不断增长，以下经验法则将带来长期收益：

### 每个限界上下文一个模块 {#one-module-per-bounded-context}

应按服务所属的领域概念而非技术分层来组织服务。`UsersModule` 包含 `UsersService`、`UsersRepository` 和 `UsersValidator`。即使 `UsersModule` 需要发送欢迎邮件，它也**不**应包含 `EmailService`——该服务应放在 `NotificationsModule` 中，并由 `UsersModule` 导入。

当一个模块中的 provider 数量超过 5–10 个时，通常意味着它实际上是两个伪装成一个的模块。请将其拆分。

### 保持最小化的 `exports` {#keep-exports-minimal}

如果某个 provider 不需要在模块外部可见，就不要导出它。更小的导出接口面更容易重构。

### 避免循环导入 {#avoid-circular-imports}

如果 `A` 导入 `B` 且 `B` 导入 `A`，则需要对这两个模块进行重构。框架会在启动时检测到这种情况并抛出包含清晰循环路径的错误。常见的解决方法有：

- 提取一个 `A` 和 `B` 共同依赖的第三个模块。
- 在单独的模块中定义一个共享接口，让两者分别实现。

请参阅[循环依赖](../di/circular-dependencies.md)。

### 使用 `forRoot` 打包相关的基础设施模块 {#bundle-related-infra-modules-with-forroot}

使用 `AuthModule.forRoot({ jwtSecret: env.JWT_SECRET })` 比要求每个调用方自行连接 `JwtSigner` 和 `JwtVerifier` 更好。请提供一个高层入口来组合这些底层 provider。
