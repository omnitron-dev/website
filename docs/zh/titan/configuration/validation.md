---
sidebar_position: 3
id: "zh/titan/configuration/validation"
slug: "/zh/docs/titan/configuration/validation"
title: "配置校验"
description: "基于 Schema 校验配置——让问题在启动时暴露，而不是在凌晨三点崩溃。"
locale: "zh"
canonicalId: "titan/configuration/validation"
canonicalSha256: "fe27845eded521eb"
---

# 配置校验 {#configuration-validation}

为配置定义强类型的 Schema，是提升系统可靠性成本最低的手段。配置错误将在启动阶段直接失败，而不会潜伏到数小时后才导致运行时崩溃。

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

在 zod 4 中，`.default(v)` 属于**输出端**默认值：当该键缺失时，会直接按原样返回 `v`，而不对其进行解析。因此，`z.object({ tier: …default('memory') }).default({})` 的结果会是 `{}`——内部默认值根本不会生效，导致 `config.cache.tier` 为 `undefined`，尽管从 Schema 表面看它似乎不可能缺失。TypeScript 会拒绝这种写法（因为默认值必须满足输出类型），请不要用类型断言强行绕过该检查。

`.prefault({})` 属于**输入端**默认值：传入的值会被重新解析，因此内部默认值会正常生效，最终得到 `{ tier: 'memory', ttlMs: 60000 }`。完整写出整个默认对象——例如 `.default({ tier: 'memory', ttlMs: 60_000 })`——同样可行，但代价是每个默认值都需要书写两遍。
:::

将其接入配置模块。**`validateOnStartup` 是必填项**——它没有默认值，因此仅配置 `schema` 并不会触发解析，无效配置仍会被静默加载：

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  validateOnStartup: true,
  sources: [...],
})
```

## 启动时的执行流程 {#what-happens-at-boot}

1. 各个配置源完成加载并合并为候选配置对象。
2. 当同时设置了 `validateOnStartup: true` 和 `schema` 时，`ConfigService.onInit()` 会根据 Schema 校验合并后的配置（注意：`ConfigValidatorService` 会运行 `schema.parse(config)` 来检查有效性并丢弃解析后的副本——它**不会**冻结 `this.config`，也**不会**将 Zod 的 `.default()` / `.prefault({})` 值写回原始的 `ConfigService` 存储中）。
3. 校验成功时：已加载的配置会通过 `ConfigService` 暴露（使用 `config.getTyped(AppConfigSchema)` 或 `ConfigModule.forFeature(name, schema)` 获取已应用 Schema 默认值的 Zod 解析结果对象）。
4. 校验失败时：`ConfigService.onInit()` 会抛出 `Errors.badRequest('Configuration validation failed', { errors })`，最终表现为错误码为 `BAD_REQUEST` 的 `TitanError`。系统中不存在 `ConfigValidationError` 类。

每个无效字段都会包含在 `details.errors` 中，对应每一条 Zod 问题（issue）：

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

`path` 是用 `.` 连接的 Zod 问题路径，因此嵌套字段会显示为 `database.url`。利用这一点可以在 CI 中实现快速失败：在本地无法通过校验的配置，在生产环境中同样无法通过校验。

如前所述，该校验仅在同时设置了 `validateOnStartup` 和 `schema` 时运行。

## 默认值 {#defaults}

Schema 级别的默认值（`z.number().default(60_000)`）仅在通过 `config.getTyped(schema, path?)` 或 `ConfigModule.forFeature(name, schema)` 读取时生效（仅启用启动校验并不会将 Zod 默认值写回原始的 `config.get(...)` 查询——如需在原始查询中使用默认值，请向 `config.get(path, fallback)` 传入回退参数、在省略 `sources` 时使用 `ConfigModule.forRoot({ defaults })`，或在显式指定 `sources` 时将 `{ type: 'object', data: { ... } }` 作为第一项）。这里是放置“适用于开发环境的合理默认值”的理想位置：

```typescript
cache: z.object({
  ttlMs: z.number().int().positive().default(60_000),
})
```

不要在这里放置生产环境的默认值——它们应当明确配置在 `production.yaml` 中。

## 类型转换 {#coercion}

`@omnitron-dev/titan/validation` 直接重新导出了标准 Zod（`export { z } from 'zod'`），没有添加自定义的强制类型转换包装器。相反，`ConfigLoaderService.parseEnvValue()` 会预先将环境变量字符串解析为布尔值（`true` / `false`）、整数/浮点数、`null` 以及 JSON 数组/对象——因此来自 `env` 配置源的 `z.number()` 或 `z.boolean()` 字段会直接接收到已解析的原始类型值。日期**不会**被 `parseEnvValue()` 自动解析（除非你的 Schema 使用了 `z.coerce.date()`，否则它们仍保持为字符串）。

## 按分节校验 {#per-section-validation}

你可以只校验配置中的某一个片段，而无需加载整个 Schema：

```typescript
const cacheConfig = this.config.getTyped<CacheConfig>(CacheConfigSchema, 'cache');
//      ^? CacheConfig (z.infer<typeof CacheConfigSchema>)
```

`getTyped<T>(schema, path?)` 会解析 `path` 对应位置的值（省略 `path` 时则解析整个配置），如果不匹配则抛出异常。

当动态模块的选项只是全局配置中的一棵子树时，这种做法非常实用。

## 使用品牌类型保障类型安全 {#branded-types-for-safety}

对于绝不应意外混用的值（例如 URL 与普通字符串），可以使用 Zod 的 `.brand`：

```typescript
const DatabaseUrl = z.string().url().brand<'DatabaseUrl'>();
type DatabaseUrl = z.infer<typeof DatabaseUrl>;

const Schema = z.object({
  database: z.object({ url: DatabaseUrl }),
});
```

此时 `DatabaseUrl` 与 `string` 成为了截然不同的类型；你无法将普通字符串传递给期望接收 `DatabaseUrl` 的参数。这能在类型层面直接捕获“忘记读取正确配置键”的错误。

## 反模式 {#anti-patterns}

- **随处使用 `z.unknown()`。** 这完全违背了配置校验的初衷。请使用具体类型；如果一个值可能是多种结构之一，请使用联合类型（union）。
- **在代码而非 Schema 中进行校验。** 在 `onInit` 中做运行时检查适合处理依赖运行状态的不变量（例如检查数据库 Schema 与代码是否匹配），但不适合校验配置结构——这正是 Schema 的职责。
- **在生产环境配置中使用可选值或默认值。** 默认值仅应用于简化开发环境配置。生产环境的值应当设为必填，以便在缺失时于启动阶段直接失败。
