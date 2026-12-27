---
sidebar_position: 1
id: "zh-tw/titan/modules-system/defining-modules"
slug: "/zh-tw/docs/titan/modules-system/defining-modules"
title: "定義模組"
description: "Titan 中的組合單元——什麼是模組、它如何進行組合，以及如何設計出良好的模組。"
locale: "zh-tw"
canonicalId: "titan/modules-system/defining-modules"
canonicalSha256: "3d04a36975e5d779"
---

# 定義模組 {#defining-modules}

模組是 Titan 中的組合單元。它是一個帶有 `@Module` 裝飾器的類別，用於宣告三個集合：

- **`providers`** — 此模組向容器*貢獻*的項目。
- **`imports`** — 此模組從其他模組*相依*的項目。
- **`exports`** — 此模組向匯入方*公開*的項目。

```typescript
@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

這就是大多數模組的完整介面。

## 可見性規則 {#the-visibility-rule}

提供者對以下對象可見：

1. **同一模組中的其他提供者** — 始終可見。
2. **匯入此模組的模組中的提供者** — 僅當該提供者列於 `exports` 中時才可見。

位於 `providers` 中但不在 `exports` 中的提供者屬於**模組私有**。它可以被此模組中的服務注入，但匯入此模組的其他模組無法看見它。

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

這與任何模組化系統中模組所提供的封裝規則相同。請善加利用它。一個將所有內容都匯出的模組，會比僅匯出其公開介面的模組更難重構。

## 組合規則 {#the-composition-rule}

`imports` 具有單向傳遞性：如果 `A` 匯入 `B`，那麼 `A` 就可以使用 `B` 的匯出項目。但它**不會**跨層級自動傳遞——如果 `A` 匯入 `B` 且 `B` 匯入 `C`，除非 `B` 重新匯出它們，否則 `A` 不會自動看見 `C` 的匯出項目。

```typescript
@Module({
  imports: [LoggerModule, ConfigModule],
  exports: [LoggerModule],   // re-export so importers of MyModule see LoggerModule too
})
export class MyModule {}
```

當你想將某個相依性*打包*進你的公開合約時，再進行重新匯出。否則，匯入方應直接匯入它們所需的項目。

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
    this.logger.info('findById', { id });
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

由上往下閱讀此結構：

- `UsersRepository` 為模組私有。它持有一個注入的 `ConfigService`（因為我們匯入了 `ConfigModule` 所以可見）。
- `UsersService` 被匯出。它相依於 `UsersRepository`（同一模組）與 `LoggerService`（已匯入）。
- `UsersModule` 匯出 `UsersService`，使匯入 `UsersModule` 的其他模組可以注入它。

## 根模組 {#the-root-module}

有一個模組非常特別：你傳遞給 `Application.create` 的那一個。它就是**根模組**。根模組的傳遞性 `imports` 構成了整個容器。

根模組通常沒有屬於自己的提供者——它只負責組合其他模組：

```typescript
@Module({
  imports: [
    AuthModule.forRoot({ jwt: { secret: env.JWT_SECRET } }),
    DatabaseModule.forRoot({ url: env.DATABASE_URL }),
    UsersModule,
    OrdersModule,
    PaymentsModule,
  ],
})
export class AppModule {}

const app = await Application.create(AppModule);
```

這是一個非常明確的慣例。這意味著根模組就是你應用程式的「清單」——只要打開 `AppModule`，就能看見整個應用程式是由哪些部分組成的。

## 靜態與動態模組 {#static-vs-dynamic-modules}

上述範例是一個**靜態模組**——它在類別定義時就宣告了固定的結構。你程式碼庫中的大多數模組都會是靜態模組。

**動態模組**是由回傳 `DynamicModule` 的靜態 `forRoot()` / `forFeature()` 方法所建立。動態模組可以接收設定：

```typescript
DatabaseModule.forRoot({ url: env.DATABASE_URL, dialect: 'postgres' })
```

詳情請參閱[動態模組](./dynamic-modules.md)。

## 模組識別 {#module-identity}

模組是透過**類別參考**來識別，而非透過名稱。重複匯入同一個模組類別不會產生額外效果；框架會自動去重。如果匯入兩個*不同*的類別，而它們都匯出了相同的提供者類別，則會造成衝突——容器會在註冊時期擲出明確的錯誤。

這表示在同一個應用程式中，你不能有兩個同名的 `UsersModule`。如果你想組合兩個各自管理「使用者」但互不相關的服務，請為這些模組取不同的名稱。

## 良好的設計實踐 {#designing-well}

隨著程式碼庫不斷成長，以下幾項經驗法則會帶來長遠的回報：

### 每個限界上下文一個模組 {#one-module-per-bounded-context}

依據服務所屬的領域概念來分組，而不是依據技術分層。`UsersModule` 包含 `UsersService`、`UsersRepository` 和 `UsersValidator`。即使使用者模組需要發送歡迎電子郵件，它也**不**應該包含 `EmailService`——該服務應放在 `NotificationsModule` 中，再由 `UsersModule` 匯入。

當一個模組的提供者數量超過 5–10 個時，通常代表它其實是兩個偽裝在一起的模組。請將其拆分。

### 保持 `exports` 精簡 {#keep-exports-minimal}

如果某個提供者不需要在模組外部可見，就不要匯出它。較小的匯出介面更容易進行重構。

### 避免循環匯入 {#avoid-circular-imports}

如果 `A` 匯入 `B` 且 `B` 匯入 `A`，則這兩個模組都需要重新組織。框架會在啟動時偵測到此情況，並擲出包含明確循環路徑的錯誤。常見的解決方式有：

- 抽取出一個 `A` 和 `B` 都相依的第三個模組。
- 在獨立模組中定義一個共用介面，讓雙方各自實作。

請參閱[循環相依](../di/circular-dependencies.md)。

### 使用 `forRoot` 打包相關的基礎設施模組 {#bundle-related-infra-modules-with-forroot}

`AuthModule.forRoot({ jwt: { … } })` 比要求每個呼叫方自行接線 `JwtSigner` 和 `JwtVerifier` 更好。請提供一個高階進入點來組合底層提供者。
