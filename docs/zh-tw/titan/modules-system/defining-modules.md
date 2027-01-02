---
sidebar_position: 1
id: "zh-tw/titan/modules-system/defining-modules"
slug: "/zh-tw/docs/titan/modules-system/defining-modules"
title: "定義模組"
description: "Titan 中的組合單元 — 什麼是模組、如何進行組合，以及如何設計良好的模組。"
locale: "zh-tw"
canonicalId: "titan/modules-system/defining-modules"
canonicalSha256: "b2c522c391b4f57d"
---

# 定義模組 {#defining-modules}

模組是 Titan 中的組合單元。它是一個帶有 `@Module` 裝飾器的類別，用來宣告三個集合：

- **`providers`** — 此模組向容器*提供*的內容。
- **`imports`** — 此模組*相依於*其他模組的內容。
- **`exports`** — 此模組向匯入方*公開*的內容。

```typescript
@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

對大多數模組而言，這就是其全部的介面。

## 可見性規則 {#the-visibility-rule}

提供者（provider）的可見範圍如下：

1. **同一模組中的其他提供者** — 總是可見。
2. **匯入此模組的其他模組中的提供者** — 僅當該提供者列於 `exports` 中時才可見。

位於 `providers` 中但不在 `exports` 中的提供者屬於**模組私有（module-private）**。它可以被此模組內的服務注入，但匯入此模組的其他模組無法看見它。

```typescript
@Module({
  providers: [
    UsersService,         // exported below — public
    UsersRepository,      // not exported — private to this module
    UsersValidator,       // not exported — private
  ],
  exports: [UsersService],
})
export class UsersModule {}
```

這與任何模組化系統提供給你的封裝規則相同。請善加利用。相較於只匯出公開介面的模組，將所有內容都匯出的模組更難重構。

## 組合規則 {#the-composition-rule}

`imports` 僅具備單向傳遞性：若 `A` 匯入 `B`，則 `A` 可以使用 `B` 的匯出內容。但它**不會**跨層傳遞 — 若 `A` 匯入 `B` 且 `B` 匯入 `C`，除非 `B` 重新匯出（re-export）`C` 的內容，否則 `A` 不會自動看見 `C` 的匯出。

```typescript
@Module({
  imports: [LoggerModule, ConfigModule],
  exports: [LoggerModule],   // re-export so importers of MyModule see LoggerModule too
})
export class MyModule {}
```

當你希望將某個相依性*打包*進你的公開合約時，請使用重新匯出。否則，匯入方應該直接匯入它們所需的模組。

## 完整範例 {#a-complete-example}

```typescript
import { Module, Service, Injectable, Inject } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { LoggerModule, type LoggerService } from '@omnitron-dev/titan/module/logger';
import { ConfigModule, type ConfigService } from '@omnitron-dev/titan/module/config';

@Injectable()
class UsersRepository {
  constructor(private readonly config: ConfigService) {}
  async findById(id: string) { /* … */ }
}

@Service('users@1.0.0')
class UsersService {
  constructor(
    private readonly repo: UsersRepository,
    private readonly logger: LoggerService,
  ) {}

  @Public()
  async findById(id: string) {
    this.logger.info({ id }, 'findById');
    return this.repo.findById(id);
  }
}

@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

由上到下閱讀這個結構：

- `UsersRepository` 是模組私有的。它持有透過注入取得的 `ConfigService`（因為我們匯入了 `ConfigModule`，所以它對本模組可見）。
- `UsersService` 則被匯出。它相依於 `UsersRepository`（同一模組）與 `LoggerService`（透過匯入取得）。
- `UsersModule` 匯出 `UsersService`，讓其他匯入 `UsersModule` 的模組都能注入它。

## 根模組 {#the-root-module}

有一個模組比較特別：你傳遞給 `Application.create` 的那個模組。它就是**根模組（root）**。根模組的遞移 `imports` 構成了整個容器。

根模組通常沒有屬於自己的提供者 — 它只負責組合其他模組：

```typescript
@Module({
  imports: [
    AuthModule.forRoot({ jwtSecret: env.JWT_SECRET }),
    DatabaseModule.forRoot({
      connection: { dialect: 'postgres', connection: env.DATABASE_URL },
    }),
    UsersModule,
    OrdersModule,
    PaymentsModule,
  ],
})
export class AppModule {}

const app = await Application.create(AppModule);
```

這是一項強烈的慣例。這代表根模組就是應用程式的「清單」— 打開 `AppModule`，就能一眼看出整個應用程式由哪些部分組成。

## 靜態模組與動態模組 {#static-vs-dynamic-modules}

上述範例是一個**靜態模組（static module）** — 它在類別定義時期就宣告了固定的結構。程式碼庫中的大多數模組都會是靜態模組。

**動態模組（dynamic module）**則是由回傳 `DynamicModule` 的靜態 `forRoot()` / `forFeature()` 方法所建立。動態模組可以接收組態設定：

```typescript
DatabaseModule.forRoot({
  connection: { dialect: 'postgres', connection: env.DATABASE_URL },
})
```

詳情請參閱[動態模組](./dynamic-modules.md)。

## 模組識別 {#module-identity}

模組是以**類別參照（class reference）**來識別，而非名稱。重複匯入同一個模組類別不會產生額外效果；框架會自動去重。若匯入兩個*不同*的模組類別，但它們都匯出相同的提供者類別，則會構成衝突 — 容器會在註冊時期拋出明確的錯誤。

這表示你無法在同一個應用程式中擁有兩個 `UsersModule`。如果你想組合兩個彼此無關、但都負責管理「使用者」的服務，請為這兩個模組賦予不同的名稱。

## 良好設計原則 {#designing-well}

隨著程式碼庫不斷成長，以下幾項經驗法則會帶來長遠的回報：

### 每個限界上下文一個模組 {#one-module-per-bounded-context}

請依據服務所對應的領域概念來分組，而非依技術分層。`UsersModule` 包含 `UsersService`、`UsersRepository` 與 `UsersValidator`。即使使用者模組會寄送歡迎電子郵件，它也**不**應該包含 `EmailService` — 那應該放在 `NotificationsModule` 中，再由 `UsersModule` 匯入。

當一個模組膨脹到超過 5–10 個提供者時，通常代表有兩個模組偽裝成了一個模組。請將它拆分。

### 保持 `exports` 精簡 {#keep-exports-minimal}

如果某個提供者不需要在模組外部可見，就不要匯出它。較小的匯出介面更容易重構。

### 避免循環匯入 {#avoid-circular-imports}

如果 `A` 匯入 `B` 且 `B` 匯入 `A`，就需要重新調整這兩個模組的結構。框架會在啟動時偵測到此情況並拋出包含明確循環路徑的錯誤。常見的解決方式包括：

- 抽出第三個模組，讓 `A` 和 `B` 都相依於它。
- 在獨立模組中定義一個共用介面，由兩者各自實作。

請參閱[循環相依性](../di/circular-dependencies.md)。

### 使用 `forRoot` 打包相關的基礎設施模組 {#bundle-related-infra-modules-with-forroot}

`AuthModule.forRoot({ jwtSecret: env.JWT_SECRET })` 遠比要求每個呼叫端自行串接 `JwtSigner` 和 `JwtVerifier` 來得好。請提供一個高階進入點，將底層的提供者組合起來。
