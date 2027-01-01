---
sidebar_position: 2
id: "zh/titan/modules-system/dynamic-modules"
slug: "/zh/docs/titan/modules-system/dynamic-modules"
title: "动态模块"
description: "接收配置的模块 — forRoot、forFeature 与异步工厂。"
locale: "zh"
canonicalId: "titan/modules-system/dynamic-modules"
canonicalSha256: "9cd1e09fcb47e308"
---

# 动态模块 {#dynamic-modules}

动态模块是由函数生成的模块。当模块的提供者依赖于调用方传入的配置时，应使用动态模块。

## 基本结构 {#the-shape}

动态模块返回一个 `DynamicModule` 描述符：

```typescript
import { type DynamicModule, Module } from '@omnitron-dev/titan';

@Module({})
export class CacheModule {
  static forRoot(options: ICacheOptions): DynamicModule {
    return {
      module: CacheModule,
      providers: [
        { provide: CACHE_OPTIONS, useValue: options },
        CacheService,
      ],
      exports: [CacheService],
      global: false,
    };
  }
}
```

`DynamicModule` 是一个运行时值；类上的静态 `@Module({})` 装饰器仅用于将该类标识为模块。

## `forRoot` 与 `forFeature` {#forroot-vs-forfeature}

一项广泛遵循的约定：

- **`forRoot(options)`** — 每个应用在根模块中调用一次，用于全局配置模块。
- **`forFeature(options)`** — 可多次调用。返回特定于功能的切片，作用域限定在导入它的模块内。

```typescript
@Module({
  imports: [
    DatabaseModule.forRoot({ url: env.DATABASE_URL }),     // once, global
    UsersModule,                                            // imports DatabaseModule.forFeature internally
    OrdersModule,                                           // imports DatabaseModule.forFeature internally
  ],
})
export class AppModule {}

// Inside UsersModule:
@Module({
  imports: [
    DatabaseModule.forFeature({ entities: [User, UserSession] }),
  ],
  providers: [UsersService],
})
export class UsersModule {}
```

并非每个动态模块都需要同时提供这两个方法。大多数情况下，仅提供 `forRoot` 就足够了。

## 异步动态模块 — `forRootAsync` {#async-dynamic-modules--forrootasync}

当配置本身来自异步源（如远程配置服务、密钥管理器、特定环境的配置文件）时使用：

```typescript
@Module({})
export class CacheModule {
  static forRootAsync(options: IAsyncCacheOptions): DynamicModule {
    return {
      module: CacheModule,
      imports: options.imports ?? [],
      providers: [
        {
          provide: CACHE_OPTIONS,
          useFactory: options.useFactory,
          inject:     options.inject ?? [],
        },
        CacheService,
      ],
      exports: [CacheService],
    };
  }
}
```

调用方示例：

```typescript
@Module({
  imports: [
    CacheModule.forRootAsync({
      imports: [ConfigModule],
      inject:  [ConfigService],
      useFactory: (config: ConfigService) => ({
        tier: config.get('cache.tier'),
        max:  config.get('cache.max'),
      }),
    }),
  ],
})
export class AppModule {}
```

`useFactory` 会在引导阶段结合解析后的 `inject` 依赖调用一次。其返回值将绑定到 `CACHE_OPTIONS`。

## 全局模块 {#global-modules}

在 `DynamicModule` 上设置 `global: true` 后，其导出的内容无需 `imports` 即可在应用中的每个模块中可见：

```typescript
return {
  module: ConfigModule,
  providers: [ConfigService],
  exports: [ConfigService],
  global: true,
};
```

请谨慎使用——全局模块通常仅用于框架基础设施（如 `ConfigModule`、`LoggerModule`）。领域模块应当要求显式导入。

## 跨 `forRoot` 调用组合选项 {#composing-options-across-forroot-calls}

有些模块需要支持组合配置（例如多个 JWT 密钥、多个数据库连接）。常见模式是调用一次 `forRoot`，然后多次调用 `forFeature`：

```typescript
DatabaseModule.forRoot({ default: 'postgres' })

DatabaseModule.forFeature({ name: 'analytics', dialect: 'clickhouse' })
DatabaseModule.forFeature({ name: 'reports',   dialect: 'sqlite'     })
```

其实现通常为：

- `forRoot` 注册*默认*连接以及连接注册表。
- `forFeature` 在注册表中注册一个*额外*连接，并暴露一个使用该连接、作用域限定在当前功能模块内的服务。

## 编写动态模块 {#authoring-a-dynamic-module}

一个标准模板：

```typescript
import { Module, type DynamicModule } from '@omnitron-dev/titan';
import { createToken } from '@omnitron-dev/titan/nexus';

export interface IMyModuleOptions {
  apiKey: string;
  timeout?: number;
}

// Hand-write the async-options shape, or use ModuleAsyncOptions from
// '@omnitron-dev/titan/nexus'. There is no IAsyncOptions / createOptionsToken
// export — use createToken<T>(name) for the options token.
export interface IMyModuleAsyncOptions {
  imports?: any[];
  useFactory: (...args: any[]) => IMyModuleOptions | Promise<IMyModuleOptions>;
  inject?: any[];
}

const MY_MODULE_OPTIONS = createToken<IMyModuleOptions>('MyModuleOptions');

@Module({})
export class MyModule {
  static forRoot(options: IMyModuleOptions): DynamicModule {
    return {
      module: MyModule,
      providers: [
        { provide: MY_MODULE_OPTIONS, useValue: options },
        MyService,
      ],
      exports: [MyService],
    };
  }

  static forRootAsync(options: IMyModuleAsyncOptions): DynamicModule {
    return {
      module: MyModule,
      imports: options.imports ?? [],
      providers: [
        {
          provide: MY_MODULE_OPTIONS,
          useFactory: options.useFactory,
          inject:     options.inject ?? [],
        },
        MyService,
      ],
      exports: [MyService],
    };
  }
}

@Injectable()
export class MyService {
  constructor(@Inject(MY_MODULE_OPTIONS) private readonly options: IMyModuleOptions) {}
}
```

该模板具备良好的可扩展性：`@omnitron-dev/titan-*` 中的每个生态模块都基于相同的骨架构建。

> **类型安全的提供者与模块辅助工具：** `@omnitron-dev/titan/nexus` 还导出了 `defineFactory`、`defineClass`、`defineValue`、`defineExisting`、`defineProviders`、`createAsyncOptionsProvider`、`createServiceProvider`、`createAliasProvider` 以及 `ModuleBuilder` / `moduleBuilder`，无需手写样板代码即可构建强类型的提供者数组与动态模块。

## 反模式 {#anti-patterns}

- **将配置放在模块级常量中。** 如果你的模块在文件加载时读取 `process.env.X`，就会失去动态模块带来的可配置性。应当在 `forRoot` 内部读取配置（以便调用方覆盖）或通过 `ConfigService` 获取。
- **在调用 `forRoot` 后修改选项对象。** 选项会成为一个 `useValue` 提供者，并在注册时被冻结。如需更改配置，请使用 [配置](../configuration/overview.md) 模块的热重载功能。
- **混淆 `forRoot` 与 `forFeature` 的语义。** 如果你的模块不需要按功能作用域进行配置，请不要强行设计 `forFeature`——这只会徒增 API 表面积而毫无益处。
