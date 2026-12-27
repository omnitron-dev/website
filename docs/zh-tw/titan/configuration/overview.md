---
sidebar_position: 1
id: "zh-tw/titan/configuration/overview"
slug: "/zh-tw/docs/titan/configuration/overview"
title: "組態設定"
description: "適用於 Titan 應用程式的分層、經驗證且支援熱重載的組態設定。"
locale: "zh-tw"
canonicalId: "titan/configuration/overview"
canonicalSha256: "c0bf5c65f3708429"
---

# 組態設定 {#configuration}

`ConfigModule` 是每個 Titan 應用程式都會自動載入的兩個核心模組之一（另一個是 `LoggerModule`）。若您需要自行提供實作，可透過 `disableCoreModules: true` 停用自動載入。

此為組態設定的入門指南。詳細內容請參閱：

- [組態來源](./sources.md) —— 檔案、環境變數、命令列引數（argv）、物件與遠端來源。
- [驗證機制](./validation.md) —— 啟動時透過結構描述檢查組態。
- [熱重載](./hot-reload.md) —— `ConfigWatcherService` 與 `onChange` 回呼。

## 核心心智模型 {#the-mental-model}

組態設定是**分層（layered）**的：多個來源會合併為單一的具型別物件，較後載入的來源會覆寫較早的來源，並可選擇透過 Zod 結構描述進行驗證。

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

## 讀取組態設定 {#reading-config}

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
    // …
  }
}
```

`get<T>(path, default?)` 會回傳指定點號分隔路徑的具型別數值。若該鍵值不存在，則回傳預設值。

### 透過裝飾器 {#through-decorators}

```typescript
import { Config, InjectConfig } from '@omnitron-dev/titan/module/config';

@Service({ name: 'Users' })
class UsersService {
  @Config('cache.ttlMs', 60_000)
  private readonly cacheTtl!: number;

  @InjectConfig()
  private readonly fullConfig!: AppConfig;
}
```

`@Config(path, default?)` 會注入特定的組態值，而 `@InjectConfig()` 則會注入完整的組態物件。

其他組態設定裝飾器：

| 裝飾器 | 效果 |
| --- | --- |
| `@ConfigSchema(schema)` | 為此類別的組態子樹套用類別層級的 Zod 結構描述 |
| `@Configuration(prefix?)` | 將類別繫結至特定組態前綴（自動填入欄位） |
| `@ConfigWatch(path)` | 當受監看的路徑發生變更時執行該方法 |
| `@ConfigDefaults({...})` | 在類別層級提供預設值 |
| `@ConfigProvider(name)` | 將類別標記為自訂組態提供者 |

## 為何要在啟動時驗證 {#why-validate-at-boot}

為您的組態建立具型別的結構描述代表：

- **組態錯誤會在啟動時即刻失敗**，而非等到第一次呼叫需要該錯誤值的程式時才發生。
- **程式碼中的型別安全** —— `config.get('database.url')` 會回傳結構描述所定義的型別，而不是 `string | undefined`。
- **文件即結構描述** —— 閱讀者只需查看 Zod 結構描述，即可了解應用程式接受哪些組態設定。

## 各方式適用時機 {#when-to-use-what}

| 方式 | 適用情境 |
| --- | --- |
| `ConfigService.get(path)` | 讀取多個互不相關的鍵值；或需要動態組態路徑 |
| `@Config(path, default?)` | 類別僅需要一兩個特定的組態值 |
| `@Configuration(prefix)` | 類別作為某個組態子樹的*具型別檢視（typed view）* |
| 編譯時期常數 | 不會隨環境改變的編譯時期數值 |

對於會隨環境變動的數值，**請務必**使用組態設定——將 `localhost:5432` 硬編碼在程式碼中會將您綁死在單一部署環境。

## 延伸閱讀 {#read-on}

- [組態來源](./sources.md) —— 各類組態來源與其接受的格式。
- [驗證機制](./validation.md) —— 結構描述設計模式與錯誤處理。
- [熱重載](./hot-reload.md) —— `ConfigWatcherService` 與 `ConfigService.onChange()` 回呼。
