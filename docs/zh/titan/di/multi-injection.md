---
sidebar_position: 5
id: "zh/titan/di/multi-injection"
slug: "/zh/docs/titan/di/multi-injection"
title: "多重注入"
description: "一个令牌，多个提供者 —— 插件、验证器与中间件链的标准模式。"
locale: "zh"
canonicalId: "titan/di/multi-injection"
canonicalSha256: "eae7cd9002252d86"
---

# 多重注入 {#multi-injection}

多重注入是指一个令牌对应多个提供者。解析该令牌时，会返回包含所有提供者的数组。它是 Titan 中所有插件或注册表模式的基础。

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

（在运行时也可以通过 `defineExisting` / `@Module` 使用 `useExisting`，而 `ProviderWithToken` 类型将别名属性定义为 `useToken`。）

消费者使用来自 `@omnitron-dev/titan/decorators` 的 `@InjectAll`（或 `@InjectMany`）注入该数组 —— **不要**使用 `@Inject`，因为 `@Inject` 只会解析第一个提供者：

```typescript
@Service('signup@1.0.0')
class SignupService {
  constructor(@InjectAll(VALIDATORS) private readonly validators: IValidator[]) {}

  @Public()
  async signup(input: unknown) {
    for (const v of this.validators) {
      if (!v.validate(input)) throw Errors.validation(`${v.name} failed`);
    }
    // …
  }
}
```

该数组按照注册顺序包含注册到 `VALIDATORS` 的每一个提供者。非瞬态的多重提供者注册会获得私有的 `Symbol` 缓存键，从而使同一令牌上的多个提供者（或跨祖先容器的提供者）绝不会在 `instances` 或 `scopedInstances` 中发生冲突；`resolveAll` 和 `resolveMany` 会让子容器拥有继承的作用域（scoped）和请求（request）级资源的所有权，同时将单例保留在注册它的容器上。新增模块中的新验证器无需修改消费者即可无缝接入。

> **使用 `@InjectAll` / `resolveAll` —— 而不是 `@Inject` / `resolve`：**
> `@InjectAll(token)` 和 `@InjectMany(token)` 从 `@omnitron-dev/titan/decorators` 导出（而非从 `@omnitron-dev/titan` 根路径导出）。
> 以编程方式解析时，请调用 `container.resolveAll(VALIDATORS)` —— 普通的 `container.resolve(VALIDATORS)` **只会解析第一个**注册的提供者。在非多重令牌上以编程方式注册时，请将 `{ multi: true }` 作为第三个参数传递给 `container.register(token, provider, { multi: true })`（或使用 `createMultiToken<T>(name)` 创建令牌）。

## 为什么这很重要 {#why-this-matters}

另一种常见做法是由消费者维护一个注册表，但这会导致消费者与贡献者之间产生耦合。每增加一个新的验证器，就必须修改消费者。而采用多重注入后，消费者依赖于令牌，贡献者也依赖于令牌，双方无需直接产生联系。

这是 Titan 中所有可扩展接入点的核心机制：

- **健康检查指标** —— 各模块提供指标，聚合器统一消费。
- **DI 中间件** —— 各模块提供中间件，容器统一消费。
- **Netron RPC 中间件** —— 各模块提供中间件，Netron 统一消费。
- **生命周期阶段任务** —— 各模块提供任务，协调器统一消费。
- **自定义事件处理器** —— 各模块提供处理器，事件总线统一消费。

以上所有机制底层均使用了多重注入。

## 跨模块多重令牌 {#cross-module-multi-tokens}

多重令牌可以跨模块组合。如果模块 A 注册了两个提供者，模块 B 注册了一个提供者，那么同时导入这两个模块的消费者将获得全部三个提供者：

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

这种累积效果源于运行时对 `imports` 的组合。只要从根模块中移除 `ExtraValidatorsModule`，`SignupService` 就会只看到核心验证器 —— 无需修改任何其他代码。

## 顺序 {#order}

提供者按照其所属模块的发现顺序进行注册，而模块发现顺序遵循 `imports` 依赖图。在单个模块内部，注册顺序遵循 `providers` 数组中的顺序。结果是确定性的，但与导入顺序绑定；因此，如果顺序至关重要（例如中间件链），请显式指定顺序：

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

## 可选的空数组 {#optional-empty-arrays}

当没有任何提供者注册到 `VALIDATORS` 时，`container.resolveAll(VALIDATORS)` 会返回一个空数组 `[]`（而 `container.resolve(VALIDATORS)` 则会抛出 `DependencyNotFoundError`）。请始终使用 `resolveAll` / `@InjectAll`，以便优雅地处理没有任何贡献者的情况：

```typescript
const validators = container.resolveAll(VALIDATORS);  // [] if nothing registered
for (const v of validators) v.validate(input);         // loop is a no-op
```

## 混用多重注册与单一注册 {#mixing-multi-and-single}

向已经存在单一注册的令牌注册一个带有 `multi: true` 的提供者时，会将该令牌的注册转换为包含原提供者与新提供者的多重提供者列表（不会抛出异常）。如果在没有设置 `multi: true`（且没有 `{ override: true }`）的情况下注册*第二个*单一提供者，则会抛出 `DuplicateRegistrationError`。请保持每个令牌始终如一地作为单一令牌或多重令牌（`createMultiToken<T>`）使用，以避免歧义。

## 实际示例 —— 健康检查指标 {#a-real-example--health-indicators}

`titan-health` 生态模块使用了多重注入，因此任何模块都可以贡献一个健康检查指标，而无需修改消费者：

```typescript
import { Injectable } from '@omnitron-dev/titan';
import { createToken } from '@omnitron-dev/titan/nexus';

const HEALTH_INDICATOR = createMultiToken<IHealthIndicator>('HealthIndicator');

@Injectable()
class StripeHealth implements IHealthIndicator {
  async check() { /* … */ }
}

@Module({
  providers: [
    StripeHealth,
    { provide: HEALTH_INDICATOR, useToken: StripeHealth, multi: true },
  ],
  exports: [HEALTH_INDICATOR],
})
class PaymentsModule {}
```

将 `PaymentsModule` 添加到根模块，就会把该指标添加到健康检查聚合器中；移除该模块，则会随之移除该指标。无需修改任何其他代码。

具体的令牌名称与结构由 `titan-health` 定义；上述模式则是通用的多重注入实践方案。

## 反模式 {#anti-patterns}

- **忘记设置 `multi: true`。** 如果没有设置 `multi: true`（或在通过 `createMultiToken` 创建令牌后调用 `container.register` 时未显式传入 `{ multi: true }`），除非传入 `{ override: true }`，否则第二次注册会抛出 `DuplicateRegistrationError`。
- **对多重令牌使用 `@Inject` / `container.resolve`。** 二者都只会返回第一个提供者（且当列表为空时 `resolve` 会抛出异常）；请始终使用 `@InjectAll`（来自 `@omnitron-dev/titan/decorators`）和 `container.resolveAll`。
- **在没有显式排序的情况下依赖顺序。** `resolveAll` 每次调用都会按注册顺序返回一个新数组。如果你的消费者依赖特定顺序，请在提供者自身中编码该顺序（例如使用 `priority` 字段并执行排序步骤），不要依赖巧合的导入顺序。
