---
sidebar_position: 2
id: "zh/titan/modules-system/dynamic-modules"
slug: "/zh/docs/titan/modules-system/dynamic-modules"
title: "动态模块"
description: "接收配置的模块——forRoot、forFeature 与异步工厂。"
locale: "zh"
canonicalId: "titan/modules-system/dynamic-modules"
canonicalSha256: "e82eba5fdb790f86"
---

# 动态模块 {#dynamic-modules}

动态模块是由函数生成的模块。当模块的提供者（provider）依赖于调用方提供的配置时，可以使用动态模块。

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

这是一项广为遵循的约定：

- **`forRoot(options)`** —— 每个应用在根模块中调用一次，用于全局配置该模块。
- **`forFeature(options)`** —— 可多次调用。返回一个特定于功能的切片，作用域限定在导入它的模块内。

```typescript
@Module({
  imports: [
    DatabaseModule.forRoot({
      connection: { dialect: 'postgres', connection: env.DATABASE_URL },
    }),                                                     // once, global
    UsersModule,                                            // imports DatabaseModule.forFeature internally
    OrdersModule,                                           // imports DatabaseModule.forFeature internally
  ],
})
export class AppModule {}

// Inside UsersModule:
@Module({
  imports: [
    DatabaseModule.forFeature([UsersRepository]),           // @Repository classes
  ],
  providers: [UsersService],
})
export class UsersModule {}
```

并非每个动态模块都需要同时提供这两种方法。在大多数情况下，仅提供 `forRoot` 就足够了。

## 异步动态模块——`forRootAsync` {#async-dynamic-modules--forrootasync}

当配置本身来自异步源（远程配置服务、密钥管理器、特定于环境的文件）时使用：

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

调用方写法：

```typescript
@Module({
  imports: [
    CacheModule.forRootAsync({
      imports: [ConfigModule],
      inject:  [CONFIG_SERVICE_TOKEN],
      useFactory: (config: ConfigService) => ({
        tier: config.get('cache.tier'),
        max:  config.get('cache.max'),
      }),
    }),
  ],
})
export class AppModule {}
```

`useFactory` 会在应用启动期间被调用一次，并传入已解析的 `inject` 依赖项。它的返回值将成为绑定到 `CACHE_OPTIONS` 的值。

## 全局模块 {#global-modules}

在 `DynamicModule` 上设置 `global: true` 会使其导出内容对应用中的每个模块可见，无需添加到 `imports` 中：

```typescript
return {
  module: ConfigModule,
  providers: [ConfigService],
  exports: [ConfigService],
  global: true,
};
```

请谨慎使用——全局模块适用于框架基础设施（`ConfigModule`、`LoggerModule`）。领域模块应当要求显式导入。

## 跨 `forRoot` 调用组合配置 {#composing-options-across-forroot-calls}

有些模块会在 `forRoot` 中一并声明具名资源，并在 `forFeature` 中绑定功能切片。对于 `DatabaseModule`，多个具名连接在 `forRoot({ connections })` 中声明（支持的方言为 `'postgres'`、`'mysql'` 和 `'sqlite'`），而 `forFeature([...])` 则针对这些连接注册 `@Repository` 类：

```typescript
DatabaseModule.forRoot({
  connections: {
    default: { dialect: 'postgres', connection: env.DATABASE_URL },
    reports: { dialect: 'sqlite',   connection: './reports.db' },
  },
})

DatabaseModule.forFeature([UsersRepository])
DatabaseModule.forFeature([ReportsRepository])
```

其实现通常如下：

- `forRoot` 在连接注册表中注册*默认*连接（以及所有具名连接）。
- `forFeature` 在注册表中注册一个*附加*连接，并暴露一个使用该连接的、作用域限定于功能的服务。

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

该模板具有良好的可扩展性：`@omnitron-dev/titan-*` 中的每一个生态模块都是基于相同的骨架构建的。

> **类型安全的提供者与模块辅助函数：** `@omnitron-dev/titan/nexus` 还导出了 `defineFactory`、`defineClass`、`defineValue`、`defineExisting`、`defineProviders`、`createAsyncOptionsProvider`、`createServiceProvider`、`createAliasProvider` 以及 `ModuleBuilder` / `moduleBuilder`，用于构建强类型的提供者数组和动态模块，避免手动编写样板代码。

## 反模式 {#anti-patterns}

- **将配置放在模块级常量中。** 如果你的模块在文件加载时就读取 `process.env.X`，你便失去了动态模块所提供的可配置性。请在 `forRoot` 内部读取配置（以便调用方能够覆盖），或通过 `ConfigService` 读取。
- **在调用 `forRoot` 后修改选项。** 选项会成为一个 `useValue` 提供者；它们在注册时即已冻结。如需更改配置，请使用[配置](../configuration/overview.md)模块的热重载功能。
- **混淆 `forRoot` 与 `forFeature` 的语义。** 如果你的模块不需要功能作用域的配置，请不要强行创造一个 `forFeature`——这只会毫无收益地增加 API 表面积。
