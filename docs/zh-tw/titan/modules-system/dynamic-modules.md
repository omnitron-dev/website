---
sidebar_position: 2
id: "zh-tw/titan/modules-system/dynamic-modules"
slug: "/zh-tw/docs/titan/modules-system/dynamic-modules"
title: "動態模組"
description: "接收設定的模組 — forRoot、forFeature 與非同步工廠函式。"
locale: "zh-tw"
canonicalId: "titan/modules-system/dynamic-modules"
canonicalSha256: "9cd1e09fcb47e308"
---

# 動態模組 {#dynamic-modules}

動態模組是由函式所產生的模組。當模組的 providers 依賴於
呼叫端所提供的設定時，請使用動態模組。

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

`DynamicModule` 是一個執行時期的值；類別上的靜態 `@Module({})`
裝飾器僅用於讓該類別被識別為模組。

## `forRoot` 與 `forFeature` {#forroot-vs-forfeature}

一個廣泛採用的慣例：

- **`forRoot(options)`** — 每個應用程式在根模組中呼叫一次。
  用於全域設定該模組。
- **`forFeature(options)`** — 可呼叫多次。回傳一個限定於匯入模組範圍內的
  功能專屬切片。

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

並非每個動態模組都需要同時提供這兩者。大多數情況下，
僅提供 `forRoot` 就足夠了。

## 非同步動態模組 — `forRootAsync` {#async-dynamic-modules--forrootasync}

當設定本身來自非同步來源（遠端設定服務、密鑰管理器、
依環境而定的設定檔案）時使用：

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

呼叫端：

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

`useFactory` 會在啟動引導期間使用已解析的 `inject` 相依項目呼叫一次。
它回傳的任何內容都會成為繫結至 `CACHE_OPTIONS` 的值。

## 全域模組 {#global-modules}

在 `DynamicModule` 上設定 `global: true`，會使其匯出內容對
應用程式中的每個模組都可見，無需額外加入 `imports`：

```typescript
return {
  module: ConfigModule,
  providers: [ConfigService],
  exports: [ConfigService],
  global: true,
};
```

請謹慎使用——全域模組屬於框架基礎設施（如 `ConfigModule`、`LoggerModule`）。
領域模組應該要求明確匯入。

## 跨 `forRoot` 呼叫組合選項 {#composing-options-across-forroot-calls}

某些模組需要組合能力（例如多個 JWT 密鑰、多個資料庫連線）。
其模式為呼叫一次 `forRoot`，並多次呼叫 `forFeature`：

```typescript
DatabaseModule.forRoot({ default: 'postgres' })

DatabaseModule.forFeature({ name: 'analytics', dialect: 'clickhouse' })
DatabaseModule.forFeature({ name: 'reports',   dialect: 'sqlite'     })
```

實作方式通常為：

- `forRoot` 註冊*預設*連線與連線登錄檔（connection registry）。
- `forFeature` 在登錄檔中註冊*額外*的連線，並公開一個使用該連線的功能範圍服務。

## 撰寫動態模組 {#authoring-a-dynamic-module}

標準範本：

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

此範本具有良好的擴展性：`@omnitron-dev/titan-*` 中的每個生態系模組
都是基於相同的骨架建構而成。

> **型別安全的 provider 與模組輔助函式：** `@omnitron-dev/titan/nexus` 也匯出了
> `defineFactory`、`defineClass`、`defineValue`、`defineExisting`、
> `defineProviders`、`createAsyncOptionsProvider`、`createServiceProvider`、
> `createAliasProvider`，以及 `ModuleBuilder` / `moduleBuilder`，用於在無需手動撰寫樣板程式碼的情況下建構強型別的 provider 陣列與動態模組。

## 反模式 {#anti-patterns}

- **將設定放在模組層級的常數中。** 如果您的模組在檔案載入時就讀取
  `process.env.X`，您就失去了動態模組所賦予的可設定性。請在
  `forRoot` 內部讀取設定（讓呼叫端可以覆寫），或透過 `ConfigService` 讀取。
- **在 `forRoot` 之後修改選項。** 選項會成為一個 `useValue`
  provider；它們在註冊時即已凍結。若要變更設定，請使用
  [設定](../configuration/overview.md)模組的熱重載功能。
- **混淆 `forRoot` 與 `forFeature` 的語意。** 如果您的模組
  不需要功能範圍的設定，請不要自行發明一個 `forFeature`——這只會增加 API 介面卻毫無益處。
