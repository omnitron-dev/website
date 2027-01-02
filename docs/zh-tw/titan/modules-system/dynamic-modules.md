---
sidebar_position: 2
id: "zh-tw/titan/modules-system/dynamic-modules"
slug: "/zh-tw/docs/titan/modules-system/dynamic-modules"
title: "動態模組"
description: "接收組態設定的模組 — forRoot、forFeature 與非同步工廠函式。"
locale: "zh-tw"
canonicalId: "titan/modules-system/dynamic-modules"
canonicalSha256: "284b7e07cbc9ec47"
---

# 動態模組 {#dynamic-modules}

動態模組是由函式所產生的模組。當模組的提供者相依於呼叫端所提供的組態設定時，就適合使用動態模組。

## 結構形式 {#the-shape}

動態模組會回傳一個 `DynamicModule` 描述物件：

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

`DynamicModule` 是一個執行時期的值；類別上的靜態 `@Module({})` 裝飾器僅用來讓系統將該類別辨識為模組。

## `forRoot` 與 `forFeature` {#forroot-vs-forfeature}

一個廣為遵循的慣例：

- **`forRoot(options)`** — 每個應用程式僅在根模組中呼叫一次，用來進行全域模組組態設定。
- **`forFeature(options)`** — 可呼叫多次，回傳針對特定功能的切片，其作用域僅限於匯入它的模組。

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

並非每個動態模組都需要同時提供這兩種方法。在大多數情況下，僅提供 `forRoot` 就已足夠。

## 非同步動態模組 — `forRootAsync` {#async-dynamic-modules--forrootasync}

當組態設定本身來自非同步來源（例如遠端組態服務、密鑰管理員或依環境區分的檔案）時使用：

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

`useFactory` 會在啟動引導期間呼叫一次，並傳入已解析的 `inject` 相依項目。無論它回傳什麼，都會成為繫結至 `CACHE_OPTIONS` 的值。

## 全域模組 {#global-modules}

在 `DynamicModule` 上設定 `global: true`，會使其匯出項目對應用程式中的每個模組都可見，不需要額外透過 `imports` 匯入：

```typescript
return {
  module: ConfigModule,
  providers: [ConfigService],
  exports: [ConfigService],
  global: true,
};
```

請謹慎使用——全域模組屬於框架基礎設施（如 `ConfigModule`、`LoggerModule`）。領域模組應該要求明確匯入。

## 跨 `forRoot` 呼叫組合選項 {#composing-options-across-forroot-calls}

有些模組會在 `forRoot` 中一併宣告具名資源，並在 `forFeature` 中繫結功能切片。以 `DatabaseModule` 為例，可在 `forRoot({ connections })` 中宣告多個具名連線（支援的資料庫方言為 `'postgres'`、`'mysql'` 與 `'sqlite'`），而 `forFeature([...])` 則會將 `@Repository` 類別註冊至這些連線：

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

其實作通常為：

- `forRoot` 會在連線登錄檔中註冊*預設*連線（以及任何具名連線）。
- `forFeature` 會在登錄檔中註冊*額外*的連線，並公開使用該連線的功能作用域服務。

## 撰寫動態模組 {#authoring-a-dynamic-module}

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

這個範本具有良好的擴展性：`@omnitron-dev/titan-*` 中的每個生態系模組都是以相同的骨架建構而成。

> **型別安全的提供者與模組輔助函式：** `@omnitron-dev/titan/nexus` 亦匯出了
> `defineFactory`、`defineClass`、`defineValue`、`defineExisting`、
> `defineProviders`、`createAsyncOptionsProvider`、`createServiceProvider`、
> `createAliasProvider` 以及 `ModuleBuilder` / `moduleBuilder`，讓您無須手動撰寫樣板程式碼，即可建構強型別的提供者陣列與動態模組。

## 反模式 {#anti-patterns}

- **將組態設定寫在模組層級的常數中。** 如果您的模組在檔案載入時就讀取 `process.env.X`，就會失去動態模組所帶來的可組態性。請在 `forRoot` 內部讀取組態設定（讓呼叫端能夠覆寫），或透過 `ConfigService` 讀取。
- **在呼叫 `forRoot` 後變更選項物件。** 選項會成為 `useValue` 提供者，在註冊時即已凍結。若要變更組態設定，請使用[組態設定](../configuration/overview.md)模組的熱重載功能。
- **混用 `forRoot` 與 `forFeature` 的語意。** 如果您的模組不需要功能作用域的組態設定，請勿憑空設計 `forFeature`——這只會徒增 API 表面積而沒有任何好處。
