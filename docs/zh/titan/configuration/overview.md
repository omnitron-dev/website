---
sidebar_position: 1
id: "zh/titan/configuration/overview"
slug: "/zh/docs/titan/configuration/overview"
title: "配置"
description: "面向 Titan 应用的分层、可校验且支持热重载的配置系统。"
locale: "zh"
canonicalId: "titan/configuration/overview"
canonicalSha256: "c0bf5c65f3708429"
---

# 配置 {#configuration}

`ConfigModule` 是每个 Titan 应用都会自动加载的两个核心模块之一（另一个是 `LoggerModule`）。如果你需要自行提供配置模块，可以通过 `disableCoreModules: true` 禁用它。

本文为配置系统的总览入口。详细内容请参阅：

- [配置源](./sources.md) — 文件、环境变量、命令行参数、对象、远程配置。
- [校验](./validation.md) — 在启动阶段进行 Schema 校验的配置。
- [热重载](./hot-reload.md) — `ConfigWatcherService` 与 `onChange` 回调。

## 心智模型 {#the-mental-model}

配置采用**分层**设计：多个配置源会合并为一个带有类型定义的对象，后加载的配置源会覆盖先加载的配置源，并可选择通过 Zod schema 进行校验。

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
    // …
  }
}
```

`get<T>(path, default?)` 会返回点分路径对应位置上的类型化配置值。如果该配置键不存在，则返回默认值。

### 通过装饰器 {#through-decorators}

```typescript
import { Config, InjectConfig } from '@omnitron-dev/titan/module/config';

@Service({ name: 'Users' })
class UsersService {
  @Config('cache.ttlMs', 60_000)
  private readonly cacheTtl!: number;

  @InjectConfig()
  private readonly fullConfig!: AppConfig;
}
```

`@Config(path, default?)` 用于注入指定的配置值。`@InjectConfig()` 用于注入完整的配置对象。

其他配置装饰器：

| 装饰器 | 作用 |
| --- | --- |
| `@ConfigSchema(schema)` | 为当前类的配置子树指定类级别的 Zod schema |
| `@Configuration(prefix?)` | 将类绑定到指定的配置前缀（自动填充字段） |
| `@ConfigWatch(path)` | 当所监听路径发生变化时运行该方法 |
| `@ConfigDefaults({...})` | 在类级别提供默认值 |
| `@ConfigProvider(name)` | 将类标记为自定义配置提供者 |

## 为什么要在启动时进行校验 {#why-validate-at-boot}

为配置定义类型化的 schema 意味着：

- **配置错误会在启动时立即崩溃**，而不是等到首次调用需要使用错误值的代码时才暴露。
- **代码中的类型安全** —— `config.get('database.url')` 返回的是 schema 中定义的类型，而不是 `string | undefined`。
- **文档即在 schema 中** —— 读者只需查看 Zod schema 即可了解应用接受哪些配置项。

## 何时使用哪种方式 {#when-to-use-what}

| 方式 | 适用场景 |
| --- | --- |
| `ConfigService.get(path)` | 读取多个互不相关的配置键；动态键路径 |
| `@Config(path, default?)` | 类中只需要一两个特定的配置值 |
| `@Configuration(prefix)` | 类本身作为某个配置子树的*类型化视图* |
| 编译期常量 | 不随环境变化的编译期固定值 |

对于随环境变化的值，**务必**使用配置——在代码中硬编码 `localhost:5432` 会将应用死锁在单一部署环境中。

## 延伸阅读 {#read-on}

- [配置源](./sources.md) — 每种配置源类型及其支持的参数。
- [校验](./validation.md) — schema 设计模式与错误处理。
- [热重载](./hot-reload.md) — `ConfigWatcherService` 与 `ConfigService.onChange()` 回调。
