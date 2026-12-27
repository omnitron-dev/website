---
sidebar_position: 2
id: "zh-tw/titan/modules-system/dynamic-modules"
slug: "/zh-tw/docs/titan/modules-system/dynamic-modules"
title: "動態模組"
description: "接受設定的模組 — forRoot、forFeature 與非同步工廠函式。"
locale: "zh-tw"
canonicalId: "titan/modules-system/dynamic-modules"
canonicalSha256: "e9197e46911211b8"
---

# 動態模組 {#dynamic-modules}

動態模組是由函式所產生的模組。當模組的提供者（provider）相依於呼叫端所提供的設定時，請使用動態模組。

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

`DynamicModule` 是一個執行時期的值；類別上的靜態 `@Module({})` 裝飾器僅用來讓該類別被識別為模組。

## `forRoot` 與 `forFeature` 的比較 {#forroot-vs-forfeature}

一項廣為採用的慣例：

- **`forRoot(options)`** — 每個應用程式在根模組中呼叫一次，用來全域設定該模組。
- **`forFeature(options)`** — 可呼叫多次，回傳針對特定功能的片段，其作用域限定於匯入該模組的模組內。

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

並非每個動態模組都需要同時提供這兩種方法。在大多數情況下，僅使用 `forRoot` 就已足夠。

## 非同步動態模組 — `forRootAsync` {#async-dynamic-modules--forrootasync}

當設定本身來自非同步來源（例如遠端設定服務、密鑰管理員或特定環境的設定檔）時使用：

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

`useFactory` 會在啟動（bootstrap）期間被呼叫一次，並傳入解析後的 `inject` 相依項目。它的回傳值會成為繫結至 `CACHE_OPTIONS` 的設定值。

## 全域模組 {#global-modules}

在 `DynamicModule` 上設定 `global: true`，會使其匯出項目對應用程式中的每個模組都可見，無需額外加入 `imports`：

```typescript
return {
  module: ConfigModule,
  providers: [ConfigService],
  exports: [ConfigService],
  global: true,
};
```

請謹慎使用 — 全域模組應保留給框架基礎設施（例如 `ConfigModule`、`LoggerModule`）。領域模組則應要求明確匯入。

## 跨 `forRoot` 呼叫組合選項 {#composing-options-across-forroot-calls}

部分模組需要選項組合（例如多個 JWT 密鑰、多個資料庫連線）。其模式為呼叫一次 `forRoot`，再多次呼叫 `forFeature`：

```typescript
DatabaseModule.forRoot({ default: 'postgres' })

DatabaseModule.forFeature({ name: 'analytics', dialect: 'clickhouse' })
DatabaseModule.forFeature({ name: 'reports',   dialect: 'sqlite'     })
```

實作方式通常如下：

- `forRoot` 註冊*預設*連線與連線登錄表（registry）。
- `forFeature` 在登錄表中註冊*額外*的連線，並公開一個在該功能作用域內使用此連線的服務。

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

## 反模式 {#anti-patterns}

- **將設定放在模組層級的常數中。** 如果你的模組在載入檔案時就讀取 `process.env.X`，就會失去動態模組帶來的可設定性。請在 `forRoot` 內部讀取設定（讓呼叫端能夠覆寫），或透過 `ConfigService` 取得。
- **在呼叫 `forRoot` 之後修改選項物件。** 選項會成為 `useValue` 提供者，並在註冊時即被凍結。若要變更設定，請使用 [設定](../configuration/overview.md) 模組的熱重載（hot-reload）功能。
- **混用 `forRoot` 與 `forFeature` 的語意。** 如果你的模組不需要針對特定功能的設定，請勿硬是加上 `forFeature` — 這只會無謂增加 API 介面複雜度。
