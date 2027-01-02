---
sidebar_position: 5
id: "zh/titan/di/multi-injection"
slug: "/zh/docs/titan/di/multi-injection"
title: "多重注入"
description: "一个令牌，多个提供者——用于插件、验证器和中间件链的标准模式。"
locale: "zh"
canonicalId: "titan/di/multi-injection"
canonicalSha256: "61da007f1ccde30f"
---

# 多重注入 {#multi-injection}

多重注入（Multi-injection）是指一个令牌对应多个提供者。解析该令牌时，会返回包含所有提供者的数组。它是 Titan 中所有插件或注册表模式的基础。

## 基本模式 {#the-basic-pattern}

```typescript
import { createMultiToken } from '@omnitron-dev/titan/nexus';
import { Injectable, Module, Service } from '@omnitron-dev/titan';
import { InjectAll, Public } from '@omnitron-dev/titan/decorators';

interface IValidator {
  name: string;
  validate(input: unknown): boolean;
}

const VALIDATORS = createMultiToken<IValidator>('Validators');

@Injectable()
class EmailValidator implements IValidator {
  name = 'email';
  validate(input: unknown) { return typeof input === 'string' && input.includes('@'); }
}

@Injectable()
class PasswordValidator implements IValidator {
  name = 'password';
  validate(input: unknown) { return typeof input === 'string' && input.length >= 8; }
}

@Module({
  providers: [
    EmailValidator,
    PasswordValidator,
    { provide: VALIDATORS, useToken: EmailValidator,    multi: true },
    { provide: VALIDATORS, useToken: PasswordValidator, multi: true },
  ],
  exports: [VALIDATORS],
})
class ValidationModule {}
```

（运行时也会通过 `defineExisting` / `@Module` 接受 `useExisting`，而 `ProviderWithToken` 类型将别名属性定义为 `useToken`。）

消费方使用 `@omnitron-dev/titan/decorators` 中的 `@InjectAll`（或 `@InjectMany`）注入数组——**不要**使用 `@Inject`，它只会解析第一个提供者：

```typescript
// Import `Errors` from '@omnitron-dev/titan/errors'
@Service('signup@1.0.0')
class SignupService {
  constructor(@InjectAll(VALIDATORS) private readonly validators: IValidator[]) {}

  @Public()
  async signup(input: unknown) {
    for (const v of this.validators) {
      if (!v.validate(input)) {
        throw Errors.validation([{ field: v.name, message: `${v.name} failed` }]);
      }
    }
    // …
  }
}
```

返回的数组按注册顺序包含针对 `VALIDATORS` 注册的每一个提供者。非瞬态（non-transient）的多提供者注册会获得私有的 `Symbol` 缓存键，因此同一令牌上的多个提供者（或跨祖先容器的提供者）绝不会在 `instances` 或 `scopedInstances` 中发生冲突；`resolveAll` 和 `resolveMany` 会让子容器拥有所继承的 scoped/request 资源的所有权，同时将单例保留在注册容器中。新模块中的新验证器无需修改消费方即可直接接入。

> **请使用 `@InjectAll` / `resolveAll`——而非 `@Inject` / `resolve`：**
> `@InjectAll(token)` 和 `@InjectMany(token)` 从 `@omnitron-dev/titan/decorators` 导出（而非从 `@omnitron-dev/titan` 根路径导出）。
> 在编程式调用中，请使用 `container.resolveAll(VALIDATORS)`——普通的 `container.resolve(VALIDATORS)` **只会**解析第一个注册的提供者。在非多值令牌上进行编程式注册时，请将 `{ multi: true }` 作为第三个参数传给 `container.register(token, provider, { multi: true })`（或使用 `createMultiToken<T>(name)` 创建令牌）。

## 为何如此重要 {#why-this-matters}

另一种做法——由消费方自己维护注册表——会将消费方与贡献方耦合在一起。每增加一个新的验证器，都意味着需要修改消费方代码。而使用多重注入时，消费方依赖令牌，贡献方也依赖同一令牌，两者互不直接耦合。

这种模式非常适合由应用主导的可扩展接入点，让多个功能模块无需修改消费服务即可贡献实现：

- **输入/领域验证器**——功能模块注册校验规则，应用服务统一执行全部规则。
- **插件钩子或审计接收器（audit sinks）**——模块贡献观察者，调度器将事件扇出分发给所有已注册的处理程序。
- **报表/导出格式化器**——模块按输出格式提供格式化器，导出器通过 `@InjectAll` 收集它们。

（内置的 Titan 子系统，如 `titan-health`、Netron RPC 中间件以及事件处理程序，使用的是显式模块选项或装饰器/注册表 API，而非 DI 多重注入令牌。）

## 跨模块多值令牌 {#cross-module-multi-tokens}

多值令牌可以跨模块组合。如果模块 A 注册了两个提供者，模块 B 注册了一个，那么同时导入两者的消费方将获得全部三个提供者：

```typescript
@Module({
  providers: [
    { provide: VALIDATORS, useExisting: EmailValidator,    multi: true },
    { provide: VALIDATORS, useExisting: PasswordValidator, multi: true },
  ],
  exports: [VALIDATORS],
})
class CoreValidatorsModule {}

@Module({
  providers: [
    { provide: VALIDATORS, useExisting: PhoneNumberValidator, multi: true },
  ],
  exports: [VALIDATORS],
})
class ExtraValidatorsModule {}

@Module({
  imports: [CoreValidatorsModule, ExtraValidatorsModule],
  providers: [SignupService],
})
class AppModule {}

// SignupService gets [EmailValidator, PasswordValidator, PhoneNumberValidator]
```

这种累积效果是在运行时根据 `imports` 组合而成的。从根模块中移除 `ExtraValidatorsModule`，`SignupService` 就只会看到核心验证器——无需修改其他任何代码。

## 顺序 {#order}

提供者按照其所属模块被发现的顺序进行注册，这遵循 `imports` 图的顺序。在模块内部，注册顺序遵循 `providers` 数组中的顺序。结果是确定性的，但依赖于导入顺序，因此如果顺序很重要（例如中间件链），请将其显式化：

```typescript
interface IMiddleware {
  priority: number;        // explicit ordering
  handle(ctx: any, next: () => any): any;
}

@Service('orders@1.0.0')
class OrdersService {
  constructor(@InjectAll(MIDDLEWARE) private readonly middleware: IMiddleware[]) {
    this.middleware.sort((a, b) => a.priority - b.priority);
  }
}
```

## 可选空数组 {#optional-empty-arrays}

当没有任何提供者针对 `VALIDATORS` 注册时，`container.resolveAll(VALIDATORS)` 会返回空数组 `[]`（而 `container.resolve(VALIDATORS)` 会抛出 `DependencyNotFoundError`）。请始终使用 `resolveAll` / `@InjectAll`，以确保在没有贡献方时也能正常运行：

```typescript
const validators = container.resolveAll(VALIDATORS);  // [] if nothing registered
for (const v of validators) v.validate(input);         // loop is a no-op
```

## 混用多值与单值注册 {#mixing-multi-and-single}

向一个已有单值注册的令牌注册 `multi: true` 提供者时，会将该令牌的注册转换为一个多提供者列表，其中同时包含原有提供者与新提供者（不会抛出错误）。如果在未使用 `multi: true`（且未传入 `{ override: true }`）的情况下注册*第二个*单值提供者，则会抛出 `DuplicateRegistrationError`。请始终保持每个令牌要么是单值，要么是多值（`createMultiToken<T>`），以避免歧义。

## 真实示例——应用插件与审计注册表 {#a-real-example--health-indicators}

假设你的应用允许独立的领域模块贡献审计接收器或导出插件，而无需修改核心服务（注：`titan-health` 是通过 `HealthModule.forRoot({ indicators })`、`HealthModule.forFeature([...])` 或 `healthService.registerIndicator(...)` 显式注册指标的，而非使用 DI 多值令牌）：

```typescript
import { Injectable, Module } from '@omnitron-dev/titan';
import { createMultiToken } from '@omnitron-dev/titan/nexus';

interface IAuditSink {
  write(event: { action: string; actorId: string }): Promise<void>;
}

const AUDIT_SINKS = createMultiToken<IAuditSink>('AuditSink');

@Injectable()
class BillingAuditSink implements IAuditSink {
  async write(_event: { action: string; actorId: string }) { /* … */ }
}

@Module({
  providers: [
    BillingAuditSink,
    { provide: AUDIT_SINKS, useToken: BillingAuditSink, multi: true },
  ],
  exports: [AUDIT_SINKS],
})
class BillingAuditModule {}
```

将 `BillingAuditModule` 添加到根模块后，`BillingAuditSink` 会自动提供给任何注入 `@InjectAll(AUDIT_SINKS)` 的服务。移除该模块即可移除该接收器，消费方无需做任何改动。

## 反模式 {#anti-patterns}

- **忘记传入 `multi: true`。** 如果没有 `multi: true`（或者使用 `createMultiToken` 时仍在 `container.register` 中需要显式传入 `{ multi: true }`），第二次注册会抛出 `DuplicateRegistrationError`，除非传入了 `{ override: true }`。
- **对多值令牌使用 `@Inject` / `container.resolve`。** 两者都只会返回第一个提供者（且列表为空时 `resolve` 会抛出异常）；请始终使用 `@InjectAll`（来自 `@omnitron-dev/titan/decorators`）和 `container.resolveAll`。
- **在没有显式排序的情况下依赖顺序。** `resolveAll` 每次调用都会返回一个按注册顺序排列的新数组。如果消费方假定存在特定顺序，请将该顺序编码到提供者自身中（例如 `priority` 字段、排序步骤）——不要依赖偶然的导入顺序。
