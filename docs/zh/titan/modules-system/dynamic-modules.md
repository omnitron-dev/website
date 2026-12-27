---
sidebar_position: 2
id: "zh/titan/modules-system/dynamic-modules"
slug: "/zh/docs/titan/modules-system/dynamic-modules"
title: "动态模块"
description: "接收配置的模块——forRoot、forFeature 与异步工厂。"
locale: "zh"
canonicalId: "titan/modules-system/dynamic-modules"
canonicalSha256: "e9197e46911211b8"
---

# 动态模块 {#dynamic-modules}

动态模块是由函数生成的模块。当模块中的提供者（provider）依赖于调用方传入的配置时，请使用动态模块。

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

`DynamicModule` 是一个运行时值；类上的静态 `@Module({})` 装饰器仅用于将该类识别为一个模块。

## `forRoot` 与 `forFeature` {#forroot-vs-forfeature}

一条被广泛遵循的约定：

- **`forRoot(options)`** —— 每个应用在根模块中调用一次，用于全局配置该模块。
- **`forFeature(options)`** —— 可调用多次，返回限定在当前导入模块作用域内的特性切片。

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

并非每个动态模块都需要同时提供这两种方法。大多数情况下仅使用 `forRoot` 就足够了。

## 异步动态模块 — `forRootAsync` {#async-dynamic-modules--forrootasync}

当配置本身来自异步源（远程配置服务、密钥管理器、特定环境的配置文件）时使用：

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

调用方用法：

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

`useFactory` 会在引导期间被调用一次，并传入已解析的 `inject` 依赖项。无论其返回什么值，都会成为绑定到 `CACHE_OPTIONS` 的值。

## 全局模块 {#global-modules}

在 `DynamicModule` 上设置 `global: true` 会使其导出项对应用中的每个模块都可见，无需在 `imports` 中显式声明：

```typescript
return {
  module: ConfigModule,
  providers: [ConfigService],
  exports: [ConfigService],
  global: true,
};
```

请谨慎使用——全局模块属于框架级基础设施（如 `ConfigModule`、`LoggerModule`）。业务域模块应当要求显式导入。

## 跨 `forRoot` 调用组合选项 {#composing-options-across-forroot-calls}

某些模块需要支持组合配置（例如多个 JWT 密钥、多个数据库连接）。常见模式是调用一次 `forRoot`，再多次调用 `forFeature`：

```typescript
DatabaseModule.forRoot({ default: 'postgres' })

DatabaseModule.forFeature({ name: 'analytics', dialect: 'clickhouse' })
DatabaseModule.forFeature({ name: 'reports',   dialect: 'sqlite'     })
```

其实现通常会按如下方式工作：

- `forRoot` 注册*默认*连接以及连接注册表。
- `forFeature` 在注册表中注册一个*额外*连接，并暴露一个使用该连接的、作用域限定于当前特性的服务。

## 编写动态模块 {#authoring-a-dynamic-module}

标准模板如下：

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

该模板具有良好的可扩展性：`@omnitron-dev/titan-*` 中的每个生态模块都是基于同一套骨架构建的。

## 反模式 {#anti-patterns}

- **将配置写在模块级常量中。** 如果你的模块在文件加载时就读取 `process.env.X`，便会失去动态模块提供的可配置性。请在 `forRoot` 内部读取配置（以便调用方覆盖），或通过 `ConfigService` 读取。
- **在 `forRoot` 之后修改选项对象。** 选项会成为一个 `useValue` 提供者；它们在注册时即被冻结。如需更改配置，请使用[配置](../configuration/overview.md)模块的热重载功能。
- **混淆 `forRoot` 与 `forFeature` 的语义。** 如果你的模块不需要按特性作用域进行配置，请不要硬造一个 `forFeature`——这只会毫无收益地增加 API 表面积。
