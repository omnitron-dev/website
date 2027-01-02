---
sidebar_position: 1
id: "zh/titan/configuration/overview"
slug: "/zh/docs/titan/configuration/overview"
title: "配置"
description: "适用于 Titan 应用的分层、可验证且支持热重载的配置系统。"
locale: "zh"
canonicalId: "titan/configuration/overview"
canonicalSha256: "416d07e754694a65"
---

# 配置 {#configuration}

`ConfigModule` 是每个 Titan 应用自动加载的核心服务之一（与 `LoggerModule` 以及 `NETRON_TOKEN` 对应的 `Netron` 单例并列）。如果你需要自行提供配置服务，可以通过 `disableCoreModules: true` 禁用默认加载。

本篇为配置模块的入口指南，详细内容请参阅：

- [配置源](./sources.md) — 文件、环境变量、命令行参数（argv）、对象及远程配置源。
- [配置验证](./validation.md) — 启动阶段的 Schema 配置校验。
- [热重载](./hot-reload.md) — `ConfigWatcherService` 与 `onChange` 回调。

## 心智模型 {#the-mental-model}

配置采用**分层**设计：多个配置源合并为一个强类型对象，后加载的配置源会覆盖先加载的配置源，并可选通过 Zod Schema 进行校验。

```typescript
import { ConfigModule } from '@omnitron-dev/titan/module/config';

@Module({
  imports: [
    ConfigModule.forRoot({
      schema: AppConfigSchema,
      sources: [
        { type: 'file', path: 'config/default.yaml' },
        { type: 'env',  prefix: 'APP_' },
      ],
      validateOnStartup: true,
      watchForChanges:   true,
    }),
  ],
})
class AppModule {}
```

`ConfigModule.forRoot` 还支持传入 `defaults`（简写的内联默认值）、`cache: { enabled, ttl }`、`global` 和 `environment`。如需异步初始化，请使用 `ConfigModule.forRootAsync({ useFactory, inject?, imports?, global? })`；如需强类型的特性子配置树，请使用 `ConfigModule.forFeature(name, schema)`。

> **`v0.4.47` 中使用 `ConfigModule` 的三个注意事项：**
> - **只要同时传入了 `sources`，`defaults` 就会被忽略** —— 如果你传入了 `sources`，请改将 `{ type: 'object', data: defaults }` 放在 `sources` 数组的第一项。
> - `ConfigModule.forRootAsync({ imports })` **不会**将 `imports` 附加到返回的 `DynamicModule` 上 —— 请直接在你的根模块或特性模块中导入 `inject` 所需的模块。
> - `ConfigModule.forFeature(name, schema)` 会将其经过校验的异步工厂 Provider 注册在 `createToken(\`Config:${name}\`)`（来自 `@omnitron-dev/titan/nexus`）下，因此请注入该 Token 以获取对应的强类型配置切片。

## 读取配置 {#reading-config}

### 通过 `ConfigService` {#through-configservice}

```typescript
import { Inject, Service } from '@omnitron-dev/titan';
import { ConfigService, CONFIG_SERVICE_TOKEN } from '@omnitron-dev/titan/module/config';

@Service({ name: 'Users' })
class UsersService {
  constructor(@Inject(CONFIG_SERVICE_TOKEN) private readonly config: ConfigService) {}

  @Public()
  async findById(id: string) {
    const ttl = this.config.get<number>('cache.ttlMs', 60_000);
    // For schema-validated, default-populated reads, use getTyped():
    const cache = this.config.getTyped(CacheConfigSchema, 'cache');
    // …
  }
}
```

`get<T>(path, default?)` 会使用调用方传入的泛型 `<T>` 返回点分路径对应的值（它**不会**根据模块级的 Zod Schema 自动推断类型）。如果你希望启用 Zod 校验、自动推断返回类型以及应用 Zod 的 `.default()` / `.prefault()` 默认值，请使用 `getTyped<T>(schema, path?)`（或 `ConfigModule.forFeature(name, schema)`）。

### 通过装饰器 {#through-decorators}

```typescript
import { Service } from '@omnitron-dev/titan';
import { ConfigService, InjectConfig } from '@omnitron-dev/titan/module/config';

@Service({ name: 'Users' })
class UsersService {
  constructor(@InjectConfig() private readonly config: ConfigService) {}
}
```

来自 `@omnitron-dev/titan/module/config` 的 `@InjectConfig()` 是 `@Inject(CONFIG_SERVICE_TOKEN)` 的参数装饰器简写形式 —— 它注入的是 **`ConfigService` 实例**，而不是原始配置对象。（注意：`@omnitron-dev/titan/decorators` 另行导出了一个由 Nexus 内部配置存储支持的 `@InjectConfig(path)` 装饰器。）

:::warning{title="`v0.4.47` 中仅含元数据的配置装饰器"}
`@omnitron-dev/titan/module/config` 中的 `@Config`、`@ConfigSchema`、`@Configuration`、`@ConfigWatch`、`@ConfigDefaults` 以及 `@ConfigProvider`（方法装饰器）在 `v0.4.47` 中仅为元数据存根（stub），**并未**接入 `ConfigModule`、`ConfigService` 或 Nexus DI（`@Config` 会读取 `this.__configService`，但没有任何地方设置该属性，因此它始终求值为 `undefined`）。请始终通过 `@Inject(CONFIG_SERVICE_TOKEN)`（或 `@InjectConfig()`）注入 `ConfigService`，并使用 `config.onChange(...)` 订阅配置变更。
:::

## 为何要在启动时验证 {#why-validate-at-boot}

为配置定义强类型 Schema 意味着：

- **配置错误会在启动时立即崩溃报错**，而不会等到首次调用需要该错误配置项的代码时才暴露问题。
- **强类型的子配置树读取** —— `config.getTyped(CacheConfigSchema, 'cache')` 和 `ConfigModule.forFeature('cache', CacheConfigSchema)` 会返回已应用默认值的推断 Zod 类型。
- **文档即 Schema** —— 阅读者只需查看 Zod Schema，就能清楚应用接受哪些配置项。

## 何时使用何种方式 {#when-to-use-what}

| 方式 | 适用场景 |
| -------- | ---- |
| `ConfigService.get(path, default?)` | 读取单个配置键或动态键路径 |
| `ConfigService.getTyped(schema, path?)` | 读取经校验、强类型的子配置树，并应用 Zod 默认值 |
| `ConfigModule.forFeature(name, schema)` | 向模块提供经过校验的特性配置切片 |
| 编译期常量 | 不随环境变化的编译期常量值 |

对于会随环境变化的值，**务必**使用配置系统 —— 在代码中硬编码 `localhost:5432` 会将你的应用绑定到单一部署环境中。

## 延伸阅读 {#read-on}

- [配置源](./sources.md) — 各种配置源类型及其支持的参数。
- [配置验证](./validation.md) — Schema 编写模式与错误处理。
- [热重载](./hot-reload.md) — `ConfigWatcherService` 与 `ConfigService.onChange()` 回调。
