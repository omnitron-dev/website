---
sidebar_position: 1
id: "zh-tw/titan/configuration/overview"
slug: "/zh-tw/docs/titan/configuration/overview"
title: "設定"
description: "為 Titan 應用程式提供分層、經過驗證且支援熱重載的設定系統。"
locale: "zh-tw"
canonicalId: "titan/configuration/overview"
canonicalSha256: "958386782e4de57f"
---

# 設定 {#configuration}

`ConfigModule` 是每個 Titan 應用程式自動載入的兩個核心模組之一（另一個是 `LoggerModule`）。如果您需要自行提供設定模組，可透過 `disableCoreModules: true` 停用。

本篇為設定系統的入門指南。詳細內容請參閱：

- [來源](./sources.md) — 檔案、環境變數、argv、物件與遠端來源。
- [驗證](./validation.md) — 在啟動時依據結構描述檢查設定。
- [熱重載](./hot-reload.md) — `ConfigWatcherService` 與 `onChange` 回呼函式。

## 心智模型 {#the-mental-model}

設定採用**分層**架構：多個來源會合併成單一個具型別的物件，較晚載入的來源會覆寫先前的來源，並可選擇性地透過 Zod 結構描述進行驗證。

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

`ConfigModule.forRoot` 也接受 `defaults`（內嵌預設值的簡寫）、`cache: { enabled, ttl }`、`global` 與 `environment`。若需非同步設定，請使用 `ConfigModule.forRootAsync({ useFactory, inject?, imports?, global? })`；若需使用具型別的功能子樹，請使用 `ConfigModule.forFeature(name, schema)`。

## 讀取設定 {#reading-config}

### 透過 `ConfigService` {#through-configservice}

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

`get<T>(path, default?)` 會使用呼叫端提供的泛型 `<T>` 回傳點號路徑上的值（它**不會**自動從模組層級的 Zod 結構描述推斷型別）。當您需要執行 Zod 驗證、推斷回傳型別，以及套用 Zod 的 `.default()` / `.prefault()` 預設值時，請使用 `getTyped<T>(schema, path?)`（或 `ConfigModule.forFeature(name, schema)`）。

### 透過裝飾器 {#through-decorators}

```typescript
import { Service } from '@omnitron-dev/titan';
import { ConfigService, InjectConfig } from '@omnitron-dev/titan/module/config';

@Service({ name: 'Users' })
class UsersService {
  constructor(@InjectConfig() private readonly config: ConfigService) {}
}
```

來自 `@omnitron-dev/titan/module/config` 的 `@InjectConfig()` 是 `@Inject(CONFIG_SERVICE_TOKEN)` 的參數裝飾器簡寫——它會注入 **`ConfigService` 執行個體**，而非原始設定物件。（注意：`@omnitron-dev/titan/decorators` 另外匯出了一個 `@InjectConfig(path)` 裝飾器，其底層由 Nexus 的內部設定儲存區支援。）

:::warning{title="在 `v0.4.46` 中僅含中繼資料的設定裝飾器"}
來自 `@omnitron-dev/titan/module/config` 的 `@Config`、`@ConfigSchema`、`@Configuration`、`@ConfigWatch`、`@ConfigDefaults` 與 `@ConfigProvider`（方法裝飾器），在 `v0.4.46` 中皆為僅含中繼資料的虛設（stub）實作，**並未**連接至 `ConfigModule`、`ConfigService` 或 Nexus 相依性注入（`@Config` 會讀取 `this.__configService`，但沒有任何機制會設定該屬性，因此它永遠會求值為 `undefined`）。請務必透過 `@Inject(CONFIG_SERVICE_TOKEN)`（或 `@InjectConfig()`）注入 `ConfigService`，並使用 `config.onChange(...)` 訂閱變更。
:::

## 為何要在啟動時驗證 {#why-validate-at-boot}

為您的設定定義具型別的結構描述意味著：

- **設定錯誤會在啟動時立即失敗**，而不會等到第一個需要該錯誤值的呼叫發生時才出錯。
- **具型別的子樹讀取** — `config.getTyped(CacheConfigSchema, 'cache')` 與 `ConfigModule.forFeature('cache', CacheConfigSchema)` 會回傳已套用預設值的推斷 Zod 型別。
- **文件直接存在於結構描述中** — 閱讀者只需查看 Zod 結構描述，就能知道應用程式接受哪些設定。

## 各方式的使用時機 {#when-to-use-what}

| 方式 | 使用時機 |
| ---- | -------- |
| `ConfigService.get(path, default?)` | 讀取個別鍵或動態鍵路徑 |
| `ConfigService.getTyped(schema, path?)` | 讀取經過驗證、具型別的子樹並套用 Zod 預設值 |
| `ConfigModule.forFeature(name, schema)` | 為模組提供經過驗證的功能設定片段 |
| 編譯時期常數 | 不會隨環境變動的編譯時期數值 |

對於會因環境而異的值，請**務必**使用設定系統——在程式碼中寫死 `localhost:5432` 會將您限制在單一部署環境中。

## 延伸閱讀 {#read-on}

- [來源](./sources.md) — 各種來源類型及其可接受的項目。
- [驗證](./validation.md) — 結構描述模式與錯誤處理。
- [熱重載](./hot-reload.md) — `ConfigWatcherService` 與 `ConfigService.onChange()` 回呼函式。
