---
sidebar_position: 1
id: "zh/titan/configuration/overview"
slug: "/zh/docs/titan/configuration/overview"
title: "配置"
description: "面向 Titan 应用的分层、可校验且支持热重载的配置系统。"
locale: "zh"
canonicalId: "titan/configuration/overview"
canonicalSha256: "05dead749f17bccd"
---

# 配置 {#configuration}

`ConfigModule` 是每个 Titan 应用自动加载的两个核心模块之一（另一个是 `LoggerModule`）。如果需要自行提供配置模块，可以通过 `disableCoreModules: true` 禁用。

本文为入口概览。详细信息请参阅：

- [配置源](./sources.md) — 文件、环境变量、命令行参数、对象以及远程配置源。
- [配置校验](./validation.md) — 启动时基于 Schema 校验配置。
- [热重载](./hot-reload.md) — `ConfigWatcherService` 与 `onChange` 回调。

## 心智模型 {#the-mental-model}

配置是**分层**的：多个配置源会合并为一个带有类型信息的对象，后加载的配置源会覆盖先加载的配置源，并可选择使用 Zod Schema 进行校验。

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

`ConfigModule.forRoot` 还支持 `defaults`（内联默认值的简写形式）、`cache: { enabled, ttl }`、`global` 和 `environment` 选项。如需异步初始化，请使用 `ConfigModule.forRootAsync({ useFactory, inject?, imports?, global? })`；如需注册带类型的功能子树，请使用 `ConfigModule.forFeature(name, schema)`。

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

`get<T>(path, default?)` 会使用调用方传入的泛型 `<T>` 返回点分路径对应的值（它**不会**自动从模块级 Zod Schema 推导类型）。如果你需要 Zod 校验、自动推导的返回类型以及生效的 Zod `.default()` / `.prefault()` 默认值，请使用 `getTyped<T>(schema, path?)`（或 `ConfigModule.forFeature(name, schema)`）。

### 通过装饰器 {#through-decorators}

```typescript
import { Service } from '@omnitron-dev/titan';
import { ConfigService, InjectConfig } from '@omnitron-dev/titan/module/config';

@Service({ name: 'Users' })
class UsersService {
  constructor(@InjectConfig() private readonly config: ConfigService) {}
}
```

来自 `@omnitron-dev/titan/module/config` 的 `@InjectConfig()` 是 `@Inject(CONFIG_SERVICE_TOKEN)` 的参数装饰器简写——它注入的是 **`ConfigService` 实例**，而非原始配置对象。（注意：`@omnitron-dev/titan/decorators` 导出了另一个 `@InjectConfig(path)` 装饰器，底层基于 Nexus 的内部配置存储。）

:::warning{title="`v0.4.43` 中仅含元数据的配置装饰器"}
在 `v0.4.43` 中，来自 `@omnitron-dev/titan/module/config` 的 `@Config`、`@ConfigSchema`、`@Configuration`、`@ConfigWatch`、`@ConfigDefaults` 以及 `@ConfigProvider`（方法装饰器）仅为元数据占位符，**并未**接入 `ConfigModule`、`ConfigService` 或 Nexus 依赖注入（`@Config` 会读取 `this.__configService`，但没有任何逻辑对其赋值，因此始终求值为 `undefined`）。请始终通过 `@Inject(CONFIG_SERVICE_TOKEN)`（或 `@InjectConfig()`）注入 `ConfigService`，并通过 `config.onChange(...)` 订阅配置变更。
:::

## 为什么要在启动时校验 {#why-validate-at-boot}

为配置定义带类型的 Schema 意味着：

- **配置错误会在启动时立即报错退出**，而不是等到首次调用需要该错误配置项时才暴露。
- **带类型的子树读取** — `config.getTyped(CacheConfigSchema, 'cache')` 与 `ConfigModule.forFeature('cache', CacheConfigSchema)` 会返回已应用默认值的 Zod 推导类型。
- **Schema 即文档** — 阅读者只需查看 Zod Schema，即可了解应用接受哪些配置项。

## 如何选择使用方式 {#when-to-use-what}

| 方式 | 适用场景 |
| ---- | -------- |
| `ConfigService.get(path, default?)` | 读取单个键或动态键路径 |
| `ConfigService.getTyped(schema, path?)` | 读取经过校验、带类型且已应用 Zod 默认值的配置子树 |
| `ConfigModule.forFeature(name, schema)` | 向模块提供经过校验的功能配置切片 |
| 编译时常量 | 不会随环境变化的编译时常量 |

对于会随环境变化的值，请**始终**使用配置——在代码中硬编码 `localhost:5432` 会将应用锁定在单一部署环境中。

## 延伸阅读 {#read-on}

- [配置源](./sources.md) — 各类配置源及其接受的选项。
- [配置校验](./validation.md) — Schema 编写模式与错误处理。
- [热重载](./hot-reload.md) — `ConfigWatcherService` 与 `ConfigService.onChange()` 回调。
