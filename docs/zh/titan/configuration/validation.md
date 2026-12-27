---
sidebar_position: 3
id: "zh/titan/configuration/validation"
slug: "/zh/docs/titan/configuration/validation"
title: "配置校验"
description: "基于 Schema 校验的配置——在启动时快速失败，而不是在凌晨三点崩溃。"
locale: "zh"
canonicalId: "titan/configuration/validation"
canonicalSha256: "aa5b9356a2622c13"
---

# 配置校验 {#configuration-validation}

为配置定义类型化的 Schema 是提升可靠性最经济高效的手段。配置错误会在启动阶段直接暴露并失败，而不会潜伏数小时后才导致运行时崩溃。

## 定义 Schema {#defining-a-schema}

```typescript
import { z } from '@omnitron-dev/titan/validation';

export const AppConfigSchema = z.object({
  port:        z.number().int().min(1).max(65535),
  environment: z.enum(['development', 'staging', 'production']),
  database: z.object({
    url:  z.string().url(),
    pool: z.object({
      min: z.number().int().nonnegative().default(2),
      max: z.number().int().positive().default(20),
    }),
  }),
  cache: z.object({
    tier:  z.enum(['memory', 'redis']).default('memory'),
    ttlMs: z.number().int().positive().default(60_000),
  }).prefault({}),
  features: z.object({
    enableBilling: z.boolean().default(false),
  }).prefault({}),
});

export type AppConfig = z.infer<typeof AppConfigSchema>;
```

:::warning{title="在嵌套对象上使用 .default({}) 会丢弃内部默认值"}

在 Zod 4 中，`.default(v)` 是**输出**默认值：当该键缺失时，`v` 会原样返回，不会经过解析。因此 `z.object({ tier: …default('memory') }).default({})` 会得到 `{}`——内部默认值根本不会生效，导致 `config.cache.tier` 变为 `undefined`，而 Schema 看起来却像是保证有值。TypeScript 会拒绝这种写法（默认值必须满足输出类型），切勿用类型断言绕过该检查。

`.prefault({})` 才是**输入**默认值：该值会经过解析，因此内部默认值能够生效，最终得到 `{ tier: 'memory', ttlMs: 60000 }`。完整写出整个对象——`.default({ tier: 'memory', ttlMs: 60_000 })`——同样可行，只是需要把每个默认值写两遍。
:::

将其接入配置中。**`validateOnStartup` 为必填项**——它没有默认值，仅定义 Schema 不会触发任何解析，无效配置也会静默加载：

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  validateOnStartup: true,
  sources: [...],
})
```

## 启动时会发生什么 {#what-happens-at-boot}

1. 加载各个配置源并合并为候选配置对象。
2. 使用 Schema 解析该候选配置对象。
3. 校验成功：将类型化的结果冻结并通过 `ConfigService` 暴露。
4. 校验失败：`ConfigService.initialize()` 会抛出 `Errors.badRequest('Configuration validation failed', { errors })`，最终表现为错误码为 `BAD_REQUEST` 的 `TitanError`。框架中不存在 `ConfigValidationError` 类。

每个无效字段都会包含在 `details.errors` 中，对应每条 Zod 问题各占一项：

```typescript
try {
  await app.start();
} catch (err) {
  if (err instanceof TitanError && err.code === ErrorCode.BAD_REQUEST) {
    // [{ path, message, expected, received }, …]
    console.error(err.details.errors);
  }
}
```

```
[
  { path: 'port',          message: 'Expected number, received string', expected: 'number', received: 'string' },
  { path: 'database.url',  message: 'Required',                          expected: 'string', received: 'undefined' },
  { path: 'cache.tier',    message: "Invalid enum value. Expected 'memory' | 'redis', received 'redos'" }
]
```

`path` 是使用 `.` 拼接后的 Zod 问题路径，因此嵌套字段会表示为 `database.url`。可利用这一机制在 CI 中实现快速失败：在本地无法通过校验的配置，在生产环境中同样无法通过校验。

如上所示，仅当同时设置了 `validateOnStartup` 和 `schema` 时才会执行该校验。

## 默认值 {#defaults}

当没有任何配置源提供对应值时，Schema 级别的默认值（`z.number().default(60_000)`）就会生效。这里适合放置“适合开发环境的合理默认值”：

```typescript
cache: z.object({
  ttlMs: z.number().int().positive().default(60_000),
})
```

不要把生产环境的默认值放在这里——它们应该来自 `production.yaml`，从而保持显式明确。

## 类型强制转换 {#coercion}

`@omnitron-dev/titan/validation` 导出了已启用强制类型转换的 Zod，以适配环境变量配置源。`z.number()` 字段可以从字符串 `"3000"` 中读取值并自动转换。布尔值和日期类型也是如此。

如果需要更严格的解析（要求配置源必须提供正确的类型），可以使用 `z.number().strict()` 等方法。

## 分段校验 {#per-section-validation}

你也可以在不加载完整 Schema 的情况下，仅校验配置中的某一部分：

```typescript
const cacheConfig = this.config.getTyped<CacheConfig>(CacheConfigSchema, 'cache');
//      ^? CacheConfig (z.infer<typeof CacheConfigSchema>)
```

`getTyped<T>(schema, path?)` 会解析位于 `path` 的配置值（若省略 `path` 则解析整个配置），如果不匹配则会抛出异常。

这在选项仅为全局配置子树一部分的动态模块中非常实用。

## 使用品牌类型保障类型安全 {#branded-types-for-safety}

对于不应意外相互转换的值（例如 URL 与普通字符串），可以使用 Zod 的 `.brand`：

```typescript
const DatabaseUrl = z.string().url().brand<'DatabaseUrl'>();
type DatabaseUrl = z.infer<typeof DatabaseUrl>;

const Schema = z.object({
  database: z.object({ url: DatabaseUrl }),
});
```

现在 `DatabaseUrl` 与 `string` 已成为不同的类型；在需要 `DatabaseUrl` 的地方不能传入普通字符串。这可以在类型层面捕获“忘记读取正确配置键”的缺陷。

## 反模式 {#anti-patterns}

- **到处使用 `z.unknown()`。** 这会让校验失去意义。请使用具体的类型；如果某个值可能是多种形态之一，请使用联合类型。
- **在代码中校验而非通过 Schema 校验。** 在 `onInit` 中进行运行时检查适用于依赖状态的不变量（例如数据库 Schema 与代码是否匹配），但不适用于检查配置结构——配置结构正是 Schema 的职责。
- **生产环境配置项误用可选值或默认值。** 默认值仅用于提升开发便利性。生产环境的配置值应当设为必填，以确保在缺失时能够直接阻止启动。
