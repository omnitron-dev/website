---
sidebar_position: 2
id: "zh/titan/modules-system/dynamic-modules"
slug: "/zh/docs/titan/modules-system/dynamic-modules"
title: "动态模块"
description: "接收配置的模块 — forRoot、forFeature 与异步工厂。"
locale: "zh"
canonicalId: "titan/modules-system/dynamic-modules"
canonicalSha256: "284b7e07cbc9ec47"
---

# 动态模块 {#dynamic-modules}

动态模块是由函数生成的模块。当模块的提供者（provider）依赖于调用方提供的配置时，可以使用动态模块。

## 模块结构 {#the-shape}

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

`DynamicModule` 是一个运行时值；类上的静态 `@Module({})` 装饰器仅用于将该类识别为模块。

## `forRoot` 与 `forFeature` {#forroot-vs-forfeature}

一条广为遵循的约定：

- **`forRoot(options)`** —— 每个应用在根模块中调用一次，用于全局配置该模块。
- **`forFeature(options)`** —— 可调用多次，返回限定于导入方模块作用域的特性切片。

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

## 异步动态模块 — `forRootAsync` {#async-dynamic-modules--forrootasync}

当配置本身来自异步数据源（例如远程配置服务、密钥管理器或特定环境的配置文件）时，可以使用异步动态模块：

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

`useFactory` 会在应用引导（bootstrap）期间使用解析后的 `inject` 依赖项调用一次。其返回值将成为绑定到 `CACHE_OPTIONS` 的值。

## 全局模块 {#global-modules}

在 `DynamicModule` 上设置 `global: true`，即可使其导出内容对应用中的每个模块都可见，无需再通过 `imports` 导入：

```typescript
return {
  module: ConfigModule,
  providers: [ConfigService],
  exports: [ConfigService],
  global: true,
};
```

请谨慎使用——全局模块通常仅用于框架级基础设施（如 `ConfigModule`、`LoggerModule`）。业务域模块应当要求显式导入。

## 跨 `forRoot` 调用组合配置选项 {#composing-options-across-forroot-calls}

有些模块会在 `forRoot` 中统一声明具名资源，并在 `forFeature` 中绑定特性切片。以 `DatabaseModule` 为例，多个具名连接在 `forRoot({ connections })` 中声明（支持的方言包括 `'postgres'`、`'mysql'` 和 `'sqlite'`），而 `forFeature([...])` 则用于将这些 `@Repository` 类注册到对应的连接上：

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

其实现方式通常如下：

- `forRoot` 在连接注册表中注册*默认*连接（以及所有具名连接）。
- `forFeature` 在注册表中注册一个*额外*连接，并暴露一个使用该连接的特性作用域服务。

## 编写动态模块 {#authoring-a-dynamic-module}

一个标准模板如下：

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

该模板具有良好的可扩展性：`@omnitron-dev/titan-*` 中的每个生态模块都是基于同一骨架构建的。

> **类型安全的提供者与模块辅助工具：** `@omnitron-dev/titan/nexus` 还导出了 `defineFactory`、`defineClass`、`defineValue`、`defineExisting`、`defineProviders`、`createAsyncOptionsProvider`、`createServiceProvider`、`createAliasProvider` 以及 `ModuleBuilder` / `moduleBuilder`，用于构建强类型的提供者数组和动态模块，避免手写样板代码。

## 反模式 {#anti-patterns}

- **将配置写入模块级常量。** 如果模块在文件加载时直接读取 `process.env.X`，就会失去动态模块带来的可配置性。请在 `forRoot` 内部读取配置（以便调用方能够覆盖），或通过 `ConfigService` 获取。
- **在调用 `forRoot` 之后修改配置选项。** 配置选项会成为一个 `useValue` 提供者，在注册时即被冻结。如需变更配置，请使用[配置](../configuration/overview.md)模块的热重载功能。
- **混淆 `forRoot` 与 `forFeature` 的语义。** 如果你的模块不需要特性作用域的配置，请不要强行设计 `forFeature`——这只会无端增加 API 表面积而毫无益处。
