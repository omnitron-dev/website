---
sidebar_position: 3
id: "zh/titan/decorators/method-traits"
slug: "/zh/docs/titan/decorators/method-traits"
title: "方法特性"
description: "在单个方法上组合装饰器——顺序、语义与常见组合。"
locale: "zh"
canonicalId: "titan/decorators/method-traits"
canonicalSha256: "e02e7eb3644a17d1"
---

# 方法特性 {#method-traits}

“方法特性”（method trait）是通过装饰器应用的横切关注点。大多数方法只有一个特性或没有特性；有些方法会叠加多个特性。

## 表达相同功能的两种方式 {#two-ways-to-express-the-same-thing}

`@Public(options)` 接受与 `@Auth`、`@RateLimit`、`@Cache` 和 `@Audit` 各自设置相同的配置。这两种写法是等价的。

### 内联式（单个装饰器）： {#inline-single-decorator}

```typescript
@Public({
  auth:      { roles: ['admin'] },
  rateLimit: { limit: 10, window: 60_000 },
  cache:     { ttl: 30_000 },
})
async dangerousOp(input: Input) { /* … */ }
```

### 组合式（叠加装饰器）： {#composed-stacked-decorators}

```typescript
@Public()
@Auth({ roles: ['admin'] })
@RateLimit({ limit: 10, window: 60_000 })
@Cache({ ttl: 30_000 })
async dangerousOp(input: Input) { /* … */ }
```

按项目选择一种风格。内联式更简洁；组合式自上而下阅读更直观，且易于分组。

## 顺序规则（组合使用时） {#the-order-rule-when-composing}

装饰器在声明时**由外向内**求值；在调用时**由内向外**执行。

```typescript
@Public()                                              //  ← outer, processes last
@Auth({ roles: ['admin'] })                            //
@RateLimit({ limit: 10, window: 60_000 })              //
@Validate({ input: InputSchema })                      //  ← inner, processes first
async dangerousOp(input: Input) { /* … */ }
```

`@Validate` 最先运行，其次是 `@RateLimit`，然后是 `@Auth`，最后由 `@Public` 完成分发。对于“先校验再限流”这类组合而言，运行时的执行顺序至关重要，这样格式错误的请求就不会消耗限流配额。

## 常见组合 {#common-stacks}

### 公开读取端点 {#public-read-endpoint}

```typescript
@Public({
  cache:     { ttl: 30_000 },
  rateLimit: { limit: 100, window: 60_000 },
})
@Validate({ input: IdSchema })
async findById(id: string) { /* … */ }
```

- 缓存位于最外层——命中缓存时会跳过其余所有处理。
- 先限流，再校验。

### 需认证的写入端点 {#authenticated-write-endpoint}

```typescript
@Public({
  auth:      { scopes: ['orders:write'] },
  rateLimit: { limit: 10, window: 60_000 },
})
@Validate({ input: CreateOrderSchema })
async create(input: z.infer<typeof CreateOrderSchema>) { /* … */ }
```

- 限流作用于*所有*调用方（无论是否已认证）。
- 认证强制要求特定权限范围（scope）。

### 仅限管理员的端点 {#admin-only-endpoint}

```typescript
@Public({ auth: { roles: ['admin'] } })
@Validate({ input: InputSchema })
async resetDatabase(input: Input) { /* … */ }
```

不设限流——管理员操作是审慎且低频的。不设缓存——管理员操作应当每次都实际执行。

### 内部方法（非 RPC） {#internal-method-not-rpc}

```typescript
// No @Public — not exposed.
@Retry({ attempts: 3, delay: 100 })
async fetchFromUpstream(id: string) { /* … */ }
```

内部方法使用 `@Retry`、`@Memoize`、`@Timeout`（来自 `/decorators/utility.ts`）等——但不要使用 `@Public`、`@Auth` 或 `@RateLimit`，因为它们仅在网络边界处才有意义。

## 与生命周期装饰器结合使用 {#combining-lifecycle-decorators}

`@PostConstruct` 和 `@PreDestroy` 用于标记处于生命周期阶段的方法。它们**不会**与方法特性叠加——被标记的方法会在生命周期阶段执行，而不是作为常规调用的包装器。

```typescript
// Wrong — @Memoize on a lifecycle hook.
@PostConstruct()
@Memoize()
async warm() { /* … */ }
```

如果在生命周期逻辑中需要记忆化，请提取出带记忆化的辅助方法：

```typescript
@PostConstruct()
async warm() {
  this.dictionary = await this.loadDictionary();
}

@Memoize()
private async loadDictionary() { /* … */ }
```

## 通过 `createMethodInterceptor` 自定义特性 {#custom-traits-via-createmethodinterceptor}

如果你需要内置特性未覆盖的功能，可以自行编写：

```typescript
import { createMethodInterceptor } from '@omnitron-dev/titan/decorators';

const AuditLog = createMethodInterceptor<{ resource: string }>(
  'AuditLog',
  async (originalMethod, args, context) => {
    const result = await originalMethod(...args);
    auditLog.append({
      resource: context.options?.resource,
      method:   context.propertyKey,
      args,
      at: Date.now(),
    });
    return result;
  },
);
```

用法：

```typescript
@Public()
@AuditLog({ resource: 'orders' })
async create(input: Input) { /* … */ }
```

自定义拦截器会与内置拦截器一起按由内向外的顺序叠加执行。

## 类级别与方法级别 {#class-level-vs-method-level}

许多特性也支持应用在类级别——它们会作用于该类上的每一个 `@Public` 方法：

```typescript
@Service('orders@1.0.0')
@Auth({ scopes: ['orders:*'] })                          // class-level
@RateLimit({ limit: 100, window: 60_000 })               // class-level
class OrdersService {
  @Public() async list() { /* inherits class-level traits */ }

  @Public()
  @Auth({ scopes: ['orders:write'] })                    // overrides class-level
  async create(input: CreateInput) { /* … */ }
}
```

方法级别的装饰器会为该方法**覆盖**类级别的装饰器。

## 反模式 {#anti-patterns}

- **将缓存置于受认证保护的方法外层。** 命中缓存会跳过认证检查——任何能触发缓存预热的人都可以读取其内容。请将 `@Auth` 放在 `@Cache` 外层，或者使用包含用户身份信息的 `keyGenerator` 按用户维度缓存。
- **将限流置于认证内层。** 未认证的恶意请求会以全速冲击你的认证后端。请*在*认证之前进行限流（或在类级别应用限流以覆盖所有方法）。
- **在低开销端点上先限流再校验。** 格式错误的请求应当在消耗限流配额之前被拒绝——`@Validate` 应该放在内层（最先执行）。
- **叠加功能相似的装饰器。** 同时使用 `@Cache` 和 `@Memoize` 会对同一次调用缓存两次。请二选一——共享缓存用 `@Cache`，单实例缓存用 `@Memoize`。

→ 返回[装饰器](./index.md)。
