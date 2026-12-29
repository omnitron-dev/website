---
sidebar_position: 3
id: "zh/titan/configuration/validation"
slug: "/zh/docs/titan/configuration/validation"
title: "配置校验"
description: "经 Schema 校验的配置——在启动时即时失败，而不是在凌晨三点突然崩溃。"
locale: "zh"
canonicalId: "titan/configuration/validation"
canonicalSha256: "f3e5405c5cfb8e15"
---

# 配置校验 {#configuration-validation}

为配置定义强类型的 Schema，是提升系统可靠性成本最低的方式。配置错误会在启动阶段直接暴露为失败，而不会潜伏数小时后在运行时引发崩溃。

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

在 zod 4 中，`.default(v)` 是**输出（output）**默认值：当该键缺失时，`v` 会原样返回，不会经过解析。因此，`z.object({ tier: …default('memory') }).default({})` 的结果是 `{}`——内部默认值根本不会生效，`config.cache.tier` 会变成 `undefined`，而 Schema 表面上却让人以为它不可能为 `undefined`。TypeScript 会对此报错（默认值必须满足输出类型），千万不要通过类型断言将其绕过。

`.prefault({})` 则是**输入（input）**默认值：该值会先经过解析，因此内部默认值能够生效，最终得到 `{ tier: 'memory', ttlMs: 60000 }`。完整写出对象（即 `.default({ tier: 'memory', ttlMs: 60_000 })`）同样可行，只是代价在于每个默认值都要重复声明一遍。
:::

将其接入配置模块。**必须显式设置 `validateOnStartup`**——该选项没有默认值，如果仅提供 Schema，配置不会被任何逻辑校验，无效配置也会悄无声息地被加载：

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  validateOnStartup: true,
  sources: [...],
})
```

## 启动时的执行流程 {#what-happens-at-boot}

1. 各个配置源加载并合并为一个候选配置对象。
2. 当同时设置了 `validateOnStartup: true` 和 `schema` 时，`ConfigService.onInit()` 会根据该 Schema 校验合并后的配置（注意：`ConfigValidatorService` 会执行 `schema.parse(config)` 检查合法性，并丢弃解析后的副本——它**不会**冻结 `this.config`，也**不会**把 Zod 的 `.default()` / `.prefault({})` 默认值写回原始的 `ConfigService` 存储中）。
3. 校验成功时：已加载的配置会通过 `ConfigService` 对外暴露（请使用 `config.getTyped(AppConfigSchema)` 或 `ConfigModule.forFeature(name, schema)` 获取已应用 Schema 默认值的 Zod 解析对象）。
4. 校验失败时：`ConfigService.onInit()` 会抛出 `Errors.badRequest('Configuration validation failed', { errors })`，最终表现为错误码为 `BAD_REQUEST` 的 `TitanError`。框架中不存在 `ConfigValidationError` 类。

每个无效字段都会包含在 `details.errors` 中，每条 Zod 校验问题对应其中一项：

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

`path` 是以 `.` 拼接的 Zod 问题路径，因此嵌套字段会显示为 `database.url`。你可以利用这一点在 CI 中实现快速失败：在本地无法通过校验的配置，在生产环境中同样无法通过校验。

如上所述，只有当 `validateOnStartup` 和 `schema` 同时设置时，上述校验流程才会运行。

## 默认值 {#defaults}

Schema 级别的默认值（如 `z.number().default(60_000)`）会在通过 `config.getTyped(schema, path?)` 或 `ConfigModule.forFeature(name, schema)` 读取配置时生效（仅启用启动校验不会把 Zod 默认值写回原始的 `config.get(...)` 查询——若要用于原始查询，请向 `config.get(path, fallback)` 传入回退值参数，或使用 `ConfigModule.forRoot({ defaults })`）。这里是配置“适用于开发环境的合理默认值”的理想位置：

```typescript
cache: z.object({
  ttlMs: z.number().int().positive().default(60_000),
})
```

不要把生产环境的默认值放在这里——它们应该明确配置在 `production.yaml` 中。

## 类型转换 {#coercion}

`@omnitron-dev/titan/validation` 直接重导出了标准 Zod（`export { z } from 'zod'`），并未额外封装自定义类型转换包装器。相反，`ConfigLoaderService.parseEnvValue()` 会将环境变量字符串预先解析为布尔值（`true` / `false`）、整数/浮点数、`null` 以及 JSON 数组/对象——因此来自 `env` 配置源的 `z.number()` 或 `z.boolean()` 字段会直接收到解析后的原始类型值。日期**不会**由 `parseEnvValue()` 自动解析（除非你的 Schema 使用了 `z.coerce.date()`，否则它们仍保持为字符串）。

## 分段校验 {#per-section-validation}

你也可以在不加载完整 Schema 的情况下，仅对配置的某一部分进行校验：

```typescript
const cacheConfig = this.config.getTyped<CacheConfig>(CacheConfigSchema, 'cache');
//      ^? CacheConfig (z.infer<typeof CacheConfigSchema>)
```

`getTyped<T>(schema, path?)` 会解析位于 `path` 处的值（省略 `path` 时则解析整个配置），如果不匹配则会抛出异常。

这在选项属于全局配置某个子树的动态模块中非常有用。

## 使用品牌类型保障类型安全 {#branded-types-for-safety}

对于绝不应该意外混用的值（例如 URL 与普通字符串），可以使用 Zod 的 `.brand`：

```typescript
const DatabaseUrl = z.string().url().brand<'DatabaseUrl'>();
type DatabaseUrl = z.infer<typeof DatabaseUrl>;

const Schema = z.object({
  database: z.object({ url: DatabaseUrl }),
});
```

此时 `DatabaseUrl` 与 `string` 已经成为彼此独立的类型；你无法把普通字符串传给期望 `DatabaseUrl` 的位置。这能在类型层面提前捕获“误读了错误配置键”的问题。

## 反模式 {#anti-patterns}

- **到处使用 `z.unknown()`。** 这会完全失去 Schema 校验的意义。请使用具体的类型；如果某个值可能具有多种结构，请使用联合类型。
- **在代码而不是 Schema 中进行校验。** 对于基于状态推导出的不变量（例如数据库表结构与当前代码一致），在 `onInit` 中做运行时检查是合理的；但配置结构校验不应放在这里——这正是 Schema 的职责。
- **在生产配置值中混用可选与默认值。** 默认值仅用于简化本地开发体验。生产环境的关键配置值应当设为必填，这样一旦缺失就会在启动时立即失败。
