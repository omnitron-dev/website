---
sidebar_position: 5
id: "zh/titan/di/multi-injection"
slug: "/zh/docs/titan/di/multi-injection"
title: "多重注入"
description: "一个令牌，多个提供者 —— 插件、验证器和中间件链的标准模式。"
locale: "zh"
canonicalId: "titan/di/multi-injection"
canonicalSha256: "d7ac8bb991f35e76"
---

# 多重注入 {#multi-injection}

多重注入是指将多个提供者绑定到同一个令牌。解析该令牌时，会返回一个包含所有这些提供者的数组。它是 Titan 中所有插件模式和注册表模式的基础。

## 基本模式 {#the-basic-pattern}

```typescript
import { createToken } from '@omnitron-dev/titan/nexus';

interface IValidator {
  name: string;
  validate(input: unknown): boolean;
}

const VALIDATORS = createToken<IValidator[]>('Validators');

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
    { provide: VALIDATORS, useExisting: EmailValidator,    multi: true },
    { provide: VALIDATORS, useExisting: PasswordValidator, multi: true },
  ],
  exports: [VALIDATORS],
})
class ValidationModule {}
```

消费者注入该数组：

```typescript
@Service('signup@1.0.0')
class SignupService {
  constructor(@Inject(VALIDATORS) private readonly validators: IValidator[]) {}

  @Public()
  async signup(input: unknown) {
    for (const v of this.validators) {
      if (!v.validate(input)) throw Errors.validation(`${v.name} failed`);
    }
    // …
  }
}
```

该数组按注册顺序包含注册到 `VALIDATORS` 的每一个提供者。新模块中的新验证器无需修改消费者即可无缝接入。

> Titan 还提供了一个专用的 `@InjectAll(token)` 装饰器（`@omnitron-dev/titan`），
> 用于显式地将绑定到令牌的*所有*提供者解析为一个数组 —— 当你希望在注入点明确表达这一意图时，可以使用它。

## 为什么这很重要 {#why-this-matters}

另一种替代方案 —— 由消费者自己维护一个注册表 —— 会将消费者和贡献者耦合在一起。每添加一个新验证器，就意味着要修改消费者代码。而借助多重注入，消费者只依赖令牌，贡献者也只依赖令牌，两者互不耦合。

这是 Titan 中所有可扩展接入点的核心机制：

- **健康检查指标** —— 各个模块负责提供，聚合器负责消费。
- **DI 中间件** —— 各个模块负责提供，容器负责消费。
- **Netron RPC 中间件** —— 各个模块负责提供，Netron 负责消费。
- **生命周期阶段任务** —— 各个模块负责提供，协调器负责消费。
- **自定义事件处理器** —— 各个模块负责提供，事件总线负责消费。

它们底层全部使用了多重注入。

## 跨模块多重令牌 {#cross-module-multi-tokens}

多重令牌支持跨模块组合。如果模块 A 注册了两个提供者，模块 B 注册了一个提供者，那么同时导入这两个模块的消费者将获得全部三个提供者：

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

这种聚合效果是在运行时通过 `imports` 组合而成的。只要从根模块中移除 `ExtraValidatorsModule`，`SignupService` 就只会看到核心验证器 —— 无需修改任何其他代码。

## 顺序 {#order}

提供者按照其所属模块的发现顺序进行注册，而模块发现遵循 `imports` 依赖图。在单个模块内部，注册顺序遵循 `providers` 数组中的顺序。结果是确定性的，但它依赖于导入顺序；因此，如果顺序至关重要（例如中间件链），请显式指定顺序：

```typescript
interface IMiddleware {
  priority: number;        // explicit ordering
  handle(ctx: any, next: () => any): any;
}

@Service('orders@1.0.0')
class OrdersService {
  constructor(@Inject(MIDDLEWARE) private readonly middleware: IMiddleware[]) {
    this.middleware.sort((a, b) => a.priority - b.priority);
  }
}
```

## 可选的空数组 {#optional-empty-arrays}

如果没有注册任何提供者，解析多重令牌会返回一个空数组 —— 既不是 `undefined`，也不会抛出异常。这意味着消费者可以自然地编写处理“无贡献者”情况的代码：

```typescript
const validators = container.resolve(VALIDATORS);   // [] if nothing registered
for (const v of validators) v.validate(input);       // loop is a no-op
```

## 混合使用多重与单一提供者 {#mixing-multi-and-single}

一个令牌要么是多重令牌，要么是单一令牌。你不能针对同一个令牌同时注册一个不带 `multi: true` 的提供者和另一个带 `multi: true` 的提供者 —— 框架会在注册阶段直接抛出异常。

如果你需要“先到先得”模式，请使用普通的单一令牌并结合 `useExisting` 将其别名为选定的实现。如果你需要“全部收集”模式，请使用多重注入。

## 真实示例 —— 健康检查指标 {#a-real-example--health-indicators}

`titan-health` 生态模块使用了多重注入，使任何模块都能在不修改消费者的情况下提供健康检查指标：

```typescript
import { Injectable } from '@omnitron-dev/titan';
import { createToken } from '@omnitron-dev/titan/nexus';

const HEALTH_INDICATOR = createToken<IHealthIndicator[]>('HealthIndicator');

@Injectable()
class StripeHealth implements IHealthIndicator {
  async check() { /* … */ }
}

@Module({
  providers: [
    StripeHealth,
    { provide: HEALTH_INDICATOR, useExisting: StripeHealth, multi: true },
  ],
  exports: [HEALTH_INDICATOR],
})
class PaymentsModule {}
```

将 `PaymentsModule` 添加到根模块，该指标就会被纳入健康聚合器；移除该模块，该指标也随之移除。无需修改其他代码。

具体的令牌名称和结构由 `titan-health` 定义；上面展示的是通用的多重注入写法。

## 反模式 {#anti-patterns}

- **忘记配置 `multi: true`。** 如果缺少该配置，第二次注册会直接覆盖第一次注册。具体表现为：数组中只出现一个提供者。
- **修改解析得到的数组。** 容器不会对数组进行防御性拷贝。直接修改该数组会同步修改缓存中的解析结果。请将解析得到的数组视为只读。
- **在没有显式排序的情况下依赖顺序行为。** 如果你的消费者假设了特定的执行顺序，请在提供者自身中显式编码该顺序（例如 `priority` 字段或排序步骤）—— 不要依赖偶然的模块导入顺序。
