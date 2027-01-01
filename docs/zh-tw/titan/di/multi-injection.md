---
sidebar_position: 5
id: "zh-tw/titan/di/multi-injection"
slug: "/zh-tw/docs/titan/di/multi-injection"
title: "多重注入"
description: "單一 Token、多個提供者——用於外掛程式、驗證器與中介軟體鏈的標準模式。"
locale: "zh-tw"
canonicalId: "titan/di/multi-injection"
canonicalSha256: "0ef9d58757f4e4ac"
---

# 多重注入 {#multi-injection}

多重注入是指將多個提供者註冊至同一個 Token。解析該 Token 時會回傳包含所有提供者的陣列。這是 Titan 中所有外掛程式或登錄檔模式的基礎。

## 基本模式 {#the-basic-pattern}

```typescript
import { createMultiToken } from '@omnitron-dev/titan/nexus';
import { Injectable, Module, Service } from '@omnitron-dev/titan';
import { InjectAll, Public } from '@omnitron-dev/titan/decorators';

interface IValidator {
  name: string;
  validate(input: unknown): boolean;
}

const VALIDATORS = createMultiToken<IValidator>('Validators');

@Injectable()
class EmailValidator implements IValidator {
  name = 'email';
  validate(input: unknown) { return typeof input === 'string' && input.includes('@'); }
}

@Injectable()
class PasswordValidator implements IValidator {
  name = 'password';
  validate(input: unknown) { return typeof input === 'string' && input.length >= 8; }
}

@Module({
  providers: [
    EmailValidator,
    PasswordValidator,
    { provide: VALIDATORS, useToken: EmailValidator,    multi: true },
    { provide: VALIDATORS, useToken: PasswordValidator, multi: true },
  ],
  exports: [VALIDATORS],
})
class ValidationModule {}
```

（執行時期透過 `defineExisting` / `@Module` 也接受 `useExisting`，而 `ProviderWithToken` 則將別名屬性型別定義為 `useToken`。）

取用端透過來自 `@omnitron-dev/titan/decorators` 的 `@InjectAll`（或 `@InjectMany`）注入該陣列——**而非**僅會解析第一個提供者的 `@Inject`：

```typescript
@Service('signup@1.0.0')
class SignupService {
  constructor(@InjectAll(VALIDATORS) private readonly validators: IValidator[]) {}

  @Public()
  async signup(input: unknown) {
    for (const v of this.validators) {
      if (!v.validate(input)) throw Errors.validation(`${v.name} failed`);
    }
    // …
  }
}
```

該陣列依註冊順序包含所有針對 `VALIDATORS` 註冊的提供者。非暫時性（non-transient）的多重提供者註冊會取得私有的 `Symbol` 快取鍵，因此同一個 Token 上（或跨上層容器）的多個提供者永遠不會在 `instances` 或 `scopedInstances` 中發生衝突；`resolveAll` 與 `resolveMany` 會讓子容器擁有繼承之作用域（scoped）／請求（request）資源的所有權，同時將單例（singleton）保留在註冊該提供者的容器中。新模組中的新驗證器可以直接接入，無需修改取用端。

> **請使用 `@InjectAll` / `resolveAll` — 而非 `@Inject` / `resolve`：**
> `@InjectAll(token)` 與 `@InjectMany(token)` 是從
> `@omnitron-dev/titan/decorators` 匯出（並非從 `@omnitron-dev/titan` 根套件）。
> 以程式設計方式使用時，請呼叫 `container.resolveAll(VALIDATORS)`——單純的
> `container.resolve(VALIDATORS)` **僅會解析第一個**已註冊的
> 提供者。在非多重 Token 上以程式設計方式註冊時，請將
> `{ multi: true }` 作為第三個引數傳入 `container.register(token, provider, { multi: true })`
> （或使用 `createMultiToken<T>(name)` 建立 Token）。

## 為何這很重要 {#why-this-matters}

另一種做法——由取用端自行維護登錄檔——會使取用端與提供端產生耦合。每新增一個驗證器，就必須修改取用端程式碼。透過多重注入，取用端相依於 Token，提供端也相依於 Token，兩者互不直接相依。

這是 Titan 中所有可擴充接合點的核心機制：

- **健康指標（Health indicators）** — 由各模組提供，由彙總器取用。
- **DI 中介軟體（DI middleware）** — 由各模組提供，由容器取用。
- **Netron RPC 中介軟體** — 由各模組提供，由 Netron 取用。
- **生命週期階段任務** — 由各模組提供，由協調器取用。
- **自訂事件處理常式** — 由各模組提供，由事件匯流排取用。

它們在底層全都使用了多重注入。

## 跨模組多重 Token {#cross-module-multi-tokens}

多重 Token 可跨模組進行組合。若模組 A 註冊了兩個提供者，而模組 B 註冊了一個，則同時匯入兩者的取用端將會取得全部三個提供者：

```typescript
@Module({
  providers: [
    { provide: VALIDATORS, useExisting: EmailValidator,    multi: true },
    { provide: VALIDATORS, useExisting: PasswordValidator, multi: true },
  ],
  exports: [VALIDATORS],
})
class CoreValidatorsModule {}

@Module({
  providers: [
    { provide: VALIDATORS, useExisting: PhoneNumberValidator, multi: true },
  ],
  exports: [VALIDATORS],
})
class ExtraValidatorsModule {}

@Module({
  imports: [CoreValidatorsModule, ExtraValidatorsModule],
  providers: [SignupService],
})
class AppModule {}

// SignupService gets [EmailValidator, PasswordValidator, PhoneNumberValidator]
```

這種累積效果正是 `imports` 在執行時期的組合結果。只要從根模組移除 `ExtraValidatorsModule`，`SignupService` 就只會看到核心驗證器——無需修改其他程式碼。

## 順序 {#order}

提供者會依照其所屬模組被探索的順序進行註冊，該順序遵循 `imports` 依賴圖。在同一個模組內部，註冊則依照 `providers` 陣列中的順序。結果具決定性，但與匯入順序綁定；因此如果順序很重要（例如中介軟體鏈），請明確指定順序：

```typescript
interface IMiddleware {
  priority: number;        // explicit ordering
  handle(ctx: any, next: () => any): any;
}

@Service('orders@1.0.0')
class OrdersService {
  constructor(@InjectAll(MIDDLEWARE) private readonly middleware: IMiddleware[]) {
    this.middleware.sort((a, b) => a.priority - b.priority);
  }
}
```

## 選用的空陣列 {#optional-empty-arrays}

當沒有任何提供者針對 `VALIDATORS` 註冊時，`container.resolveAll(VALIDATORS)` 會回傳空陣列 `[]`（而 `container.resolve(VALIDATORS)` 則會拋出 `DependencyNotFoundError`）。請一律使用 `resolveAll` / `@InjectAll`，讓無提供者的情況也能乾淨俐落地運作：

```typescript
const validators = container.resolveAll(VALIDATORS);  // [] if nothing registered
for (const v of validators) v.validate(input);         // loop is a no-op
```

## 混用多重與單一註冊 {#mixing-multi-and-single}

針對已經有單一註冊的 Token 再註冊一個 `multi: true` 的提供者，會將該 Token 的註冊轉換為包含原本提供者與新提供者的多重提供者清單（不會拋出錯誤）。若在未設定 `multi: true`（且未設定 `{ override: true }`）的情況下註冊*第二個*單一提供者，則會拋出 `DuplicateRegistrationError`。請讓每個 Token 一致地維持單一或多重（`createMultiToken<T>`），以避免產生歧義。

## 實際範例——健康指標 {#a-real-example--health-indicators}

`titan-health` 生態系模組使用多重注入，讓任何模組都能在不修改取用端的情況下提供指標：

```typescript
import { Injectable } from '@omnitron-dev/titan';
import { createMultiToken } from '@omnitron-dev/titan/nexus';

const HEALTH_INDICATOR = createMultiToken<IHealthIndicator>('HealthIndicator');

@Injectable()
class StripeHealth implements IHealthIndicator {
  async check() { /* … */ }
}

@Module({
  providers: [
    StripeHealth,
    { provide: HEALTH_INDICATOR, useToken: StripeHealth, multi: true },
  ],
  exports: [HEALTH_INDICATOR],
})
class PaymentsModule {}
```

將 `PaymentsModule` 加入根模組後，該指標就會自動加入健康檢查彙總器；移除該模組，指標也會隨之移除。無需修改任何其他程式碼。

確切的 Token 名稱與結構由 `titan-health` 定義；上述展示的模式則是一般性的多重注入做法。

## 反模式 {#anti-patterns}

- **忘記加上 `multi: true`。** 若未設定 `multi: true`（或未使用 `createMultiToken` 搭配 `container.register` 的明確 `{ multi: true }`），除非傳入 `{ override: true }`，否則第二次註冊會拋出 `DuplicateRegistrationError`。
- **在多重 Token 上使用 `@Inject` / `container.resolve`。** 兩者都只會回傳第一個提供者（且在為空時 `resolve` 會拋出錯誤）；請一律使用 `@InjectAll`（來自 `@omnitron-dev/titan/decorators`）與 `container.resolveAll`。
- **未明確排序卻依賴順序的行為。** `resolveAll` 每次呼叫都會依註冊順序回傳一個新的陣列。如果取用端假設了特定順序，請在提供者本身編碼該順序（例如 `priority` 欄位、排序步驟）——切勿依賴匯入順序的巧合。
