---
sidebar_position: 1
id: "zh-tw/titan/configuration/overview"
slug: "/zh-tw/docs/titan/configuration/overview"
title: "設定"
description: "適用於 Titan 應用程式的分層、經驗證且支援熱重載的設定系統。"
locale: "zh-tw"
canonicalId: "titan/configuration/overview"
canonicalSha256: "416d07e754694a65"
---

# 設定 {#configuration}

`ConfigModule` 是每個 Titan 應用程式會自動載入的核心服務之一（與 `LoggerModule` 和 `NETRON_TOKEN` `Netron` 單例一同載入）。若你需要自行提供實作，請使用 `disableCoreModules: true` 將其停用。

這裡是設定系統的入口總覽。詳細說明請參閱：

- [來源](./sources.md) — 檔案、環境變數、命令列參數（argv）、物件與遠端來源。
- [驗證](./validation.md) — 啟動時依據結構描述（schema）檢查設定。
- [熱重載](./hot-reload.md) — `ConfigWatcherService` 與 `onChange` 回呼函式。

## 心智模型 {#the-mental-model}

設定採用**分層**設計：多個來源會合併為單一的具型別物件，後面的來源會覆寫前面的來源，並可選擇性地依據 Zod 結構描述進行驗證。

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

`ConfigModule.forRoot` 也接受 `defaults`（內聯預設值的簡寫）、`cache: { enabled, ttl }`、`global` 與 `environment`。若需非同步初始化，請使用 `ConfigModule.forRootAsync({ useFactory, inject?, imports?, global? })`；若需具型別的功能子樹，請使用 `ConfigModule.forFeature(name, schema)`。

> **`v0.4.47` 中 `ConfigModule` 的三個注意事項：**
> - **只要同時提供了 `sources`，`defaults` 就會被忽略** — 如果你傳入了 `sources`，請改為將 `{ type: 'object', data: defaults }` 放在 `sources` 的第一個位置。
> - `ConfigModule.forRootAsync({ imports })` **不會**將 `imports` 附加到回傳的 `DynamicModule` — 請直接在你的根模組或功能模組中匯入 `inject` 所需的模組。
> - `ConfigModule.forFeature(name, schema)` 會將其經驗證的非同步工廠提供者註冊在 `createToken(\`Config:${name}\`)`（來自 `@omnitron-dev/titan/nexus`）之下，因此請注入該 token 以取得具型別的設定片段。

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

`get<T>(path, default?)` 會使用呼叫端提供的泛型 `<T>` 回傳點號路徑上的值（它**不會**自動從模組層級的 Zod 結構描述推導型別）。當你需要進行 Zod 驗證、取得推導出的回傳型別，以及套用 Zod `.default()` / `.prefault()` 預設值時，請使用 `getTyped<T>(schema, path?)`（或 `ConfigModule.forFeature(name, schema)`）。

### 透過裝飾器 {#through-decorators}

```typescript
import { Service } from '@omnitron-dev/titan';
import { ConfigService, InjectConfig } from '@omnitron-dev/titan/module/config';

@Service({ name: 'Users' })
class UsersService {
  constructor(@InjectConfig() private readonly config: ConfigService) {}
}
```

來自 `@omnitron-dev/titan/module/config` 的 `@InjectConfig()` 是 `@Inject(CONFIG_SERVICE_TOKEN)` 的參數裝飾器簡寫 — 它注入的是 **`ConfigService` 執行個體**，而非原始設定物件。（注意：`@omnitron-dev/titan/decorators` 另外匯出了一個名為 `@InjectConfig(path)` 的裝飾器，由 Nexus 的內部設定存放區支援。）

:::warning{title="`v0.4.47` 中僅含中繼資料的設定裝飾器"}
來自 `@omnitron-dev/titan/module/config` 的 `@Config`、`@ConfigSchema`、`@Configuration`、`@ConfigWatch`、`@ConfigDefaults` 以及 `@ConfigProvider`（方法裝飾器）在 `v0.4.47` 中僅為中繼資料存根（stub），並**未**接線至 `ConfigModule`、`ConfigService` 或 Nexus DI（`@Config` 會讀取 `this.__configService`，但沒有任何機制會設定它，因此它永遠會求值為 `undefined`）。請務必透過 `@Inject(CONFIG_SERVICE_TOKEN)`（或 `@InjectConfig()`）注入 `ConfigService`，並使用 `config.onChange(...)` 訂閱變更。
:::

## 為何要在啟動時驗證 {#why-validate-at-boot}

為設定定義具型別的結構描述意味著：

- **設定錯誤會在啟動時即刻失敗**，而不會等到第一次呼叫需要該錯誤數值的程式碼時才發生問題。
- **具型別的子樹讀取** — `config.getTyped(CacheConfigSchema, 'cache')` 與 `ConfigModule.forFeature('cache', CacheConfigSchema)` 會回傳已套用預設值的推導 Zod 型別。
- **文件即存在於結構描述中** — 開發者只要閱讀 Zod 結構描述，就能清楚知道應用程式接受哪些設定。

## 使用時機 {#when-to-use-what}

| 方式 | 使用時機 |
| -------- | ---- |
| `ConfigService.get(path, default?)` | 讀取個別鍵值或動態鍵路徑 |
| `ConfigService.getTyped(schema, path?)` | 讀取經 Zod 驗證、具型別且套用預設值的子樹 |
| `ConfigModule.forFeature(name, schema)` | 為模組提供經驗證的功能設定片段 |
| 編譯時期常數 | 不會隨環境變動的編譯時期數值 |

對於會隨環境變動的數值，**務必**使用設定系統 — 在程式碼中寫死 `localhost:5432` 會將你綁死在單一部署環境上。

## 延伸閱讀 {#read-on}

- [來源](./sources.md) — 每一種來源類型及其接受的選項。
- [驗證](./validation.md) — 結構描述模式與錯誤處理。
- [熱重載](./hot-reload.md) — `ConfigWatcherService` 與 `ConfigService.onChange()` 回呼函式。
