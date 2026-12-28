---
sidebar_position: 3
id: "zh/titan/decorators/method-traits"
slug: "/zh/docs/titan/decorators/method-traits"
title: "方法特性"
description: "在单个方法上组合装饰器 — 顺序、语义与常见组合栈。"
locale: "zh"
canonicalId: "titan/decorators/method-traits"
canonicalSha256: "3d4bd23db5bdbc11"
---

# 方法特性 {#method-traits}

“方法特性”是通过装饰器应用的横切关注点。大多数方法只有一个特性或没有特性；有些方法会叠加多个特性。

## 表达同一语义的两种方式 {#two-ways-to-express-the-same-thing}

`@Public(options)` 接受与 `@Auth`、`@RateLimit` 和 `@Cache` 各自单独设置的相同元数据（不存在 `@Audit` 装饰器；`audit` 和 `prefetch` 仅作为 `@Public(options)` 内部的元数据键存在）。

> **运行时执行说明：** Netron 会在分发期间强制执行 `@Auth` / `@Public({ auth })`、
> `transports`、`readonly` 和 `holds`。来自 `@omnitron-dev/titan/decorators` 的
> `@RateLimit`、`@Cache`、`audit` 和 `prefetch` 仅存储 Reflect 元数据 ——
> Netron **不会**根据它们执行速率限制或响应缓存。请通过
> `TransportRequestLimiter`、HTTP 中间件或 `@omnitron-dev/titan-ratelimit`
> 强制执行速率限制，并使用 `@omnitron-dev/titan-cache` 实现共享缓存。

### 内联式（单个装饰器）： {#inline-single-decorator}

```typescript
@Public({
  auth:       { roles: ['admin'] },
  transports: ['http', 'ws'],
})
async dangerousOp(input: Input) { /* … */ }
```

### 组合式（叠加装饰器）： {#composed-stacked-decorators}

```typescript
@Public({ transports: ['http', 'ws'] })
@Auth({ roles: ['admin'] })
async dangerousOp(input: Input) { /* … */ }
```

每个项目可选择一种风格。内联式更简洁；组合式则自上而下阅读更直观，也便于分组。

## 顺序规则（组合使用时） {#the-order-rule-when-composing}

元数据装饰器（`@Public`、`@Auth`、`@Validate`、`@RateLimit`、`@Cache`）仅调用 `Reflect.defineMetadata(...)` —— 重新排列它们的顺序**不会**改变调用时的执行顺序，执行顺序由 Netron 固定的请求管道控制（传输准入 → 身份认证/授权 → 参数校验 → 方法调用）。

包装拦截器（`@Memoize`、`@Retry`、`@Retryable`、`@Timeout`、`@Log`、`@Monitor`、`@Deprecated` 以及自定义的 `createMethodInterceptor` 装饰器）会替换 `descriptor.value`：TypeScript 自下而上应用装饰器，因此最外层的包装器在进入调用时**最先**执行，在返回时**最后**执行。

```typescript
@Public()
@Auth({ roles: ['admin'] })
@Validate({ input: InputSchema })
@Timeout({ ms: 5_000 })                // wrapper: outermost enters first
@Retry({ attempts: 2, delay: 100 })    // wrapper: runs inside Timeout
async dangerousOp(input: Input) { /* … */ }
```

## 常见组合 {#common-stacks}

### 公开读取端点 {#public-read-endpoint}

```typescript
@Public()
@Validate({ input: IdSchema })
async findById(id: string) {
  return this.cache.getOrSet(`user:${id}`, () => this.repo.findById(id), 30_000);
}
```

### 需认证写入端点 {#authenticated-write-endpoint}

```typescript
@Public({
  auth: { scopes: ['orders:write'] },
})
@Validate({ input: CreateOrderSchema })
async create(input: z.infer<typeof CreateOrderSchema>) { /* … */ }
```

- 使用 `TransportRequestLimiter` 或 `@omnitron-dev/titan-ratelimit` 强制执行传输层或单客户端的速率配额。
- 认证会在处理程序运行之前强制校验所需的权限范围（scope）。

### 仅管理员端点 {#admin-only-endpoint}

```typescript
@Public({ auth: { roles: ['admin'] } })
@Validate({ input: InputSchema })
async resetDatabase(input: Input) { /* … */ }
```

无速率限制 —— 管理员操作通常经过审慎考量且频率较低。
无缓存 —— 管理员操作应当每次都实际执行。

### 内部方法（非 RPC） {#internal-method-not-rpc}

```typescript
// No @Public — not exposed.
@Retry({ attempts: 3, delay: 100 })
async fetchFromUpstream(id: string) { /* … */ }
```

内部方法使用 `@Retry`、`@Retryable`、`@Memoize`、`@Timeout`（均从 `@omnitron-dev/titan/decorators` 导出）—— 而不是应用于 RPC 边界的 `@Public` 或 `@Auth`。

## 与生命周期装饰器结合使用 {#combining-lifecycle-decorators}

`@PostConstruct` 和 `@PreDestroy` 用于标记生命周期阶段的方法。它们**不会**与方法特性叠加 —— 被标记的方法是在生命周期阶段执行的，而不是作为常规调用的包装器。

```typescript
// Wrong — @Memoize on a lifecycle hook.
@PostConstruct()
@Memoize()
async warm() { /* … */ }
```

如果需要在生命周期逻辑中使用记忆化缓存（memoisation），请将带记忆化的逻辑提取为辅助方法：

```typescript
@PostConstruct()
async warm() {
  this.dictionary = await this.loadDictionary();
}

@Memoize()
private async loadDictionary() { /* … */ }
```

## 通过 `createMethodInterceptor` 自定义特性 {#custom-traits-via-createmethodinterceptor}

如果内置特性无法满足需求，可以自行编写：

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

用法如下：

```typescript
@Public()
@AuditLog({ resource: 'orders' })
async create(input: Input) { /* … */ }
```

自定义拦截器会与内置拦截器由内向外叠加。

## 类级别与方法级别 {#class-level-vs-method-level}

`@Auth`、`@RateLimit` 和 `@Cache` **仅适用于方法装饰器** —— 将它们应用于类会导致 TypeScript 编译失败，并且写入的元数据也永远不会被 Netron 的方法读取器查阅。服务级别的默认配置应放在 `@Service(...)`（例如 `transports`）或 Netron 中间件中，而针对单个方法的授权则应直接放在每个 `@Public()` 方法上：

```typescript
@Service({ name: 'orders', version: '1.0.0', transports: ['http', 'ws'] })
class OrdersService {
  @Public()
  @Auth({ scopes: ['orders:read'] })
  async list() { /* ... */ }

  @Public()
  @Auth({ scopes: ['orders:write'] })
  async create(input: CreateInput) { /* ... */ }
}
```

## 反模式 {#anti-patterns}

- **将 `@Auth` 或 `@RateLimit` 应用于类。** 两者均为仅限方法的装饰器；请将 `@Auth` 放在每个受保护的 `@Public()` 方法上。
- **依赖仅存储元数据的 `@RateLimit` / `@Cache` 来强制执行策略。** 两者在 Netron 运行时均不会实际执行；请改用 `TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit` 和 `@omnitron-dev/titan-cache`。
- **误以为装饰器声明顺序会改变 Netron 的管道顺序。** 元数据装饰器（`@Public`、`@Auth`、`@Validate`）不会包装方法；只有 `createMethodInterceptor` 包装器才会按顺序叠加。
- **在已认证的不同主体之间共享实例级 `@Memoize`。** `@Memoize` 仅根据序列化后的参数生成缓存键 —— 如果方法结果因调用方身份而异，且未将主体身份包含在键中，切勿在该方法上使用它。

→ 返回 [装饰器](./index.md)。
