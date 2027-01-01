---
sidebar_position: 5
id: "zh/titan/di/multi-injection"
slug: "/zh/docs/titan/di/multi-injection"
title: "多重注入"
description: "一个令牌，多个提供者 —— 插件、验证器与中间件链的标准模式。"
locale: "zh"
canonicalId: "titan/di/multi-injection"
canonicalSha256: "0ef9d58757f4e4ac"
---

# 多重注入 {#multi-injection}

多重注入指的是将多个提供者绑定到同一个令牌上。解析该令牌时，会返回包含所有这些提供者的数组。它是 Titan 中所有插件模式与注册表模式的基础。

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

（在运行时，通过 `defineExisting` / `@Module` 同样支持 `useExisting`，而 `ProviderWithToken` 类型定义中将该别名属性命名为 `useToken`。）

消费方需从 `@omnitron-dev/titan/decorators` 导入并使用 `@InjectAll`（或 `@InjectMany`）来注入该数组——**不要**使用 `@Inject`，后者只会解析第一个提供者：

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

该数组按注册顺序包含注册到 `VALIDATORS` 的每一个提供者。非瞬态的多重提供者注册会分配私有的 `Symbol` 缓存键，因此同一令牌上的多个提供者（或跨祖先容器的提供者）绝不会在 `instances` 或 `scopedInstances` 中发生冲突；`resolveAll` 和 `resolveMany` 会让子容器拥有继承而来的作用域/请求级资源的所有权，同时将单例保留在执行注册的容器上。新模块中的新验证器无需修改消费方即可直接接入。

> **请使用 `@InjectAll` / `resolveAll`，而不是 `@Inject` / `resolve`：**
> `@InjectAll(token)` 和 `@InjectMany(token)` 是从 `@omnitron-dev/titan/decorators`
> 导出的（而非从 `@omnitron-dev/titan` 根路径导出）。在编程式调用中，请使用
> `container.resolveAll(VALIDATORS)`——普通的 `container.resolve(VALIDATORS)`
> **只会解析第一个**已注册的提供者。向非多重令牌进行编程式注册时，请将
> `{ multi: true }` 作为第三个参数传给 `container.register(token, provider, { multi: true })`
> （或使用 `createMultiToken<T>(name)` 创建该令牌）。

## 为什么这很重要 {#why-this-matters}

另一种替代方案——由消费方自行维护一个注册表——会将消费方与贡献方耦合在一起。每新增一个验证器，就必须修改消费方代码。而使用多重注入时，消费方依赖令牌，贡献方也依赖令牌，两者互不直接耦合。

这正是 Titan 中所有扩展点的核心设计：

- **健康指标** —— 各模块负责贡献，聚合器负责消费。
- **DI 中间件** —— 各模块负责贡献，容器负责消费。
- **Netron RPC 中间件** —— 各模块负责贡献，Netron 负责消费。
- **生命周期阶段任务** —— 各模块负责贡献，协调器负责消费。
- **自定义事件处理器** —— 各模块负责贡献，事件总线负责消费。

它们底层全部基于多重注入实现。

## 跨模块多重令牌 {#cross-module-multi-tokens}

多重令牌支持跨模块组合。如果模块 A 注册了两个提供者，模块 B 注册了一个提供者，那么同时导入这两个模块的消费方将会获得全部三个提供者：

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

这种聚合是通过 `imports` 在运行时动态组合而成的。只需从根模块中移除 `ExtraValidatorsModule`，`SignupService` 就只会看到核心验证器，无需修改任何其他代码。

## 顺序 {#order}

提供者的注册顺序取决于对应模块的发现顺序，即遵循 `imports` 依赖图。在单个模块内部，注册顺序则遵循 `providers` 数组的顺序。最终顺序是确定的，但依赖于导入顺序；因此，如果顺序至关重要（例如中间件链），请显式声明顺序：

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

当没有任何提供者注册到 `VALIDATORS` 时，`container.resolveAll(VALIDATORS)` 会返回一个空数组 `[]`（而 `container.resolve(VALIDATORS)` 则会抛出 `DependencyNotFoundError`）。请始终使用 `resolveAll` / `@InjectAll`，以确保在没有任何贡献方时也能正常运行：

```typescript
const validators = container.resolveAll(VALIDATORS);  // [] if nothing registered
for (const v of validators) v.validate(input);         // loop is a no-op
```

## 混用多重与单值注册 {#mixing-multi-and-single}

如果向一个已存在单值注册的令牌再次注册带有 `multi: true` 的提供者，该令牌的注册项会被转换为一个多重提供者列表，其中同时包含原提供者与新提供者（不会抛出异常）。而如果在未指定 `multi: true`（且未指定 `{ override: true }`）的情况下注册*第二个*单值提供者，则会抛出 `DuplicateRegistrationError`。请确保每个令牌始终保持单一用途——要么固定为单值令牌，要么固定为多重令牌（`createMultiToken<T>`），以避免歧义。

## 实际示例 — 健康指标 {#a-real-example--health-indicators}

`titan-health` 生态模块使用多重注入，使任意模块都可以贡献健康指标而无需修改消费方：

```typescript
import { Injectable } from '@omnitron-dev/titan';
import { createMultiToken } from '@omnitron-dev/titan/nexus';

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

将 `PaymentsModule` 添加到根模块，即可将该指标加入健康检查聚合器；移除该模块，则该指标随之移除。无需修改任何其他代码。

具体的令牌名称与数据结构由 `titan-health` 定义，上述模式则是通用的多重注入实现方式。

## 反模式 {#anti-patterns}

- **忘记设置 `multi: true`。** 如果未设置 `multi: true`（或在调用 `container.register` 时未配合 `createMultiToken` 显式传入 `{ multi: true }`），除非传入 `{ override: true }`，否则第二次注册会抛出 `DuplicateRegistrationError`。
- **对多重令牌使用 `@Inject` / `container.resolve`。** 两者都只会返回第一个提供者（且当列表为空时 `resolve` 会抛出异常）；请始终使用 `@InjectAll`（来自 `@omnitron-dev/titan/decorators`）和 `container.resolveAll`。
- **未显式指定顺序却依赖执行顺序。** `resolveAll` 每次调用都会返回一个按注册顺序排列的新数组。如果消费方依赖于特定顺序，请在提供者自身中明确编码该顺序（如 `priority` 字段和排序步骤），不要依赖巧合的模块导入顺序。
