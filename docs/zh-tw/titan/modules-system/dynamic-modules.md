---
sidebar_position: 2
id: "zh-tw/titan/modules-system/dynamic-modules"
slug: "/zh-tw/docs/titan/modules-system/dynamic-modules"
title: "動態模組"
description: "接收組態設定的模組 — forRoot、forFeature 與非同步工廠函式。"
locale: "zh-tw"
canonicalId: "titan/modules-system/dynamic-modules"
canonicalSha256: "e82eba5fdb790f86"
---

# 動態模組 {#dynamic-modules}

動態模組是由函式產生的模組。當模組的提供者相依於呼叫端提供的組態設定時，就適合使用動態模組。

## 結構形式 {#the-shape}

動態模組會回傳一個 `DynamicModule` 描述子：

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

`DynamicModule` 是一個執行時期的值；類別上的靜態 `@Module({})` 裝飾器僅用於讓該類別被識別為模組。

## `forRoot` 與 `forFeature` {#forroot-vs-forfeature}

這是一項廣為採用的慣例：

- **`forRoot(options)`** — 每個應用程式在根模組中呼叫一次，用來進行模組的全域組態設定。
- **`forFeature(options)`** — 可被多次呼叫，回傳專屬於特定功能的模組切片，其作用域僅限於匯入它的模組。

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

並非每個動態模組都需要同時提供這兩種方法。在多數情況下，僅使用 `forRoot` 就已足夠。

## 非同步動態模組 — `forRootAsync` {#async-dynamic-modules--forrootasync}

當組態設定本身來自非同步來源（例如遠端組態服務、機密資訊管理員或特定環境的設定檔案）時使用：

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

呼叫端寫法：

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

`useFactory` 會在啟動期間被呼叫一次，並傳入已解析的 `inject` 相依項目。它的回傳值將成為繫結至 `CACHE_OPTIONS` 的值。

## 全域模組 {#global-modules}

在 `DynamicModule` 上設定 `global: true`，會使其匯出項目對應用程式中的每個模組都可見，而無需額外加入 `imports`：

```typescript
return {
  module: ConfigModule,
  providers: [ConfigService],
  exports: [ConfigService],
  global: true,
};
```

請謹慎使用 — 全域模組適用於框架基礎設施（如 `ConfigModule`、`LoggerModule`）。領域模組仍應要求明確匯入。

## 跨 `forRoot` 呼叫組合選項 {#composing-options-across-forroot-calls}

部分模組會在 `forRoot` 中統一宣告具名資源，並在 `forFeature` 中繫結功能切片。以 `DatabaseModule` 為例，可在 `forRoot({ connections })` 中宣告多個具名連線（支援的方言為 `'postgres'`、`'mysql'` 與 `'sqlite'`），同時透過 `forFeature([...])` 將 `@Repository` 類別註冊到對應的連線：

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

其實作方式通常如下：

- `forRoot` 會在連線註冊表中註冊*預設*連線（以及任何具名連線）。
- `forFeature` 會在註冊表中註冊*額外*的連線，並公開使用該連線的功能作用域服務。

## 編寫動態模組 {#authoring-a-dynamic-module}

標準範本如下：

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

這套範本具有良好的擴充性：`@omnitron-dev/titan-*` 中的每個生態系模組都是基於相同的骨架建構而成。

> **型別安全的提供者與模組輔助函式：** `@omnitron-dev/titan/nexus` 亦匯出了 `defineFactory`、`defineClass`、`defineValue`、`defineExisting`、`defineProviders`、`createAsyncOptionsProvider`、`createServiceProvider`、`createAliasProvider`，以及 `ModuleBuilder` / `moduleBuilder`，讓您無需手動撰寫樣板程式碼即可建構強型別的提供者陣列與動態模組。

## 反模式 {#anti-patterns}

- **將組態設定放在模組層級的常數中。** 如果您的模組在載入檔案時就讀取 `process.env.X`，便會失去動態模組所提供的可組態性。請改在 `forRoot` 內部讀取組態（以便呼叫端覆寫），或透過 `ConfigService` 取得。
- **在呼叫 `forRoot` 後變更選項。** 選項會成為 `useValue` 提供者，在註冊時即會凍結。若要變更組態，請使用 [組態設定](../configuration/overview.md) 模組的熱重載功能。
- **混用 `forRoot` 與 `forFeature` 的語意。** 如果您的模組不需要功能作用域的組態設定，請勿硬是設計一個 `forFeature` — 這只會徒增 API 表面積而無任何益處。
