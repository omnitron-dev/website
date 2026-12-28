---
sidebar_position: 5
id: "zh/titan/di/multi-injection"
slug: "/zh/docs/titan/di/multi-injection"
title: "多重注入"
description: "一个令牌，多个提供者 —— 插件、验证器和中间件链的标准模式。"
locale: "zh"
canonicalId: "titan/di/multi-injection"
canonicalSha256: "073a9fcea4bd091b"
---

# 多重注入 {#multi-injection}

多重注入是指一个令牌对应多个提供者。解析该令牌会返回由所有提供者组成的数组。它是 Titan 中所有插件或注册表模式的基础。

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

（运行时通过 `defineExisting` / `@Module` 也同样接受 `useExisting`，而 `ProviderWithToken` 将该别名属性类型定义为 `useToken`。）

消费方使用来自 `@omnitron-dev/titan/decorators` 的 `@InjectAll`（或 `@InjectMany`）来注入该数组 —— **不要**使用 `@Inject`，后者只会解析第一个提供者：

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

该数组包含所有注册到 `VALIDATORS` 的提供者，并按照它们的注册顺序排列。新模块中的新验证器无需修改消费方即可直接接入。

> **请使用 `@InjectAll` / `resolveAll`，而不是 `@Inject` / `resolve`：**
> `@InjectAll(token)` 和 `@InjectMany(token)` 是从
> `@omnitron-dev/titan/decorators` 导出的（而非 `@omnitron-dev/titan` 根路径）。
> 在编程式调用中，请调用 `container.resolveAll(VALIDATORS)` —— 普通的
> `container.resolve(VALIDATORS)` **只会解析第一个**已注册的提供者。
> 当以编程方式在非多重令牌上注册时，请将 `{ multi: true }` 作为第三个参数传给
> `container.register(token, provider, { multi: true })`
> （或使用 `createMultiToken<T>(name)` 创建该令牌）。

## 为什么这很重要 {#why-this-matters}

另一种替代方案 —— 由消费方自行维护一个注册表 —— 会将消费方与贡献方耦合在一起。
添加新的验证器就意味着必须修改消费方。
而采用多重注入时，消费方依赖的是令牌，贡献方依赖的也是令牌，两者之间无需直接发生关联。

这正是 Titan 中每一个可扩展接缝的核心机制：

- **健康指标** —— 各模块提供贡献，聚合器负责消费。
- **DI 中间件** —— 各模块提供贡献，容器负责消费。
- **Netron RPC 中间件** —— 各模块提供贡献，Netron 负责消费。
- **生命周期阶段任务** —— 各模块提供贡献，协调器负责消费。
- **自定义事件处理器** —— 各模块提供贡献，事件总线负责消费。

它们在底层全部使用了多重注入。

## 跨模块多重令牌 {#cross-module-multi-tokens}

多重令牌支持跨模块组合。如果模块 A 注册了两个提供者，模块 B 注册了一个，那么同时导入这两个模块的消费方将会获得全部三个提供者：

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

这种累积是 `imports` 在运行时的组合结果。只要从根模块中移除 `ExtraValidatorsModule`，`SignupService` 就只会看到核心验证器 —— 无需修改任何其他代码。

## 顺序 {#order}

提供者按照其所属模块的发现顺序进行注册，该顺序遵循 `imports` 依赖图。在单个模块内部，注册则遵循 `providers` 中的排列顺序。结果虽然是确定性的，但与导入顺序绑定；因此，如果顺序至关重要（例如中间件链），请显式指定顺序：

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

当没有任何提供者注册到 `VALIDATORS` 时，`container.resolveAll(VALIDATORS)` 会返回一个空数组 `[]`（而 `container.resolve(VALIDATORS)` 则会抛出 `DependencyNotFoundError`）。请始终使用 `resolveAll` / `@InjectAll`，以确保在没有任何贡献方时也能正常运行：

```typescript
const validators = container.resolveAll(VALIDATORS);  // [] if nothing registered
for (const v of validators) v.validate(input);         // loop is a no-op
```

## 混用多重注册与单一注册 {#mixing-multi-and-single}

如果向一个已存在单一注册的令牌注册一个带 `multi: true` 的提供者，该令牌的注册会被转换为包含原提供者与新提供者的多重提供者列表（不会抛出异常）。而如果在没有 `multi: true`（且没有 `{ override: true }`）的情况下注册*第二个*单一提供者，则会抛出 `DuplicateRegistrationError`。请保持每个令牌始终仅用于单一注册或多重注册（`createMultiToken<T>`），以避免产生歧义。

## 实际示例 —— 健康指标 {#a-real-example--health-indicators}

`titan-health` 生态模块正是利用多重注入，使任意模块都能在不修改消费方的情况下贡献健康指标：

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

将 `PaymentsModule` 添加到根模块后，该指标便会自动加入健康状态聚合器。移除该模块则会移除该指标。无需修改任何其他代码。

具体的令牌名称和结构由 `titan-health` 定义；上面展示的模式则是通用的多重注入实现方式。

## 反模式 {#anti-patterns}

- **忘记传 `multi: true`。** 如果没有 `multi: true`（或在调用 `container.register` 时未使用 `createMultiToken` 并显式传入 `{ multi: true }`），除非传入了 `{ override: true }`，否则第二次注册会抛出 `DuplicateRegistrationError`。
- **对多重令牌使用 `@Inject` / `container.resolve`。** 两者都只会返回第一个提供者（且 `resolve` 在为空时会抛出异常）；请始终使用 `@InjectAll`（来自 `@omnitron-dev/titan/decorators`）和 `container.resolveAll`。
- **在没有显式排序的情况下依赖顺序行为。** `resolveAll` 每次调用都会返回一个按注册顺序排列的新数组。如果你的消费方假定了特定顺序，请在提供者自身中显式表达该顺序（例如 `priority` 字段、排序步骤）—— 不要依赖偶然的导入顺序。
