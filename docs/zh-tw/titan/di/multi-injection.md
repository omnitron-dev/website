---
sidebar_position: 5
id: "zh-tw/titan/di/multi-injection"
slug: "/zh-tw/docs/titan/di/multi-injection"
title: "多重注入"
description: "單一 Token、多個提供者——用於外掛程式、驗證器與中介軟體鏈的標準模式。"
locale: "zh-tw"
canonicalId: "titan/di/multi-injection"
canonicalSha256: "073a9fcea4bd091b"
---

# 多重注入 {#multi-injection}

多重注入是指一個 Token 對應多個提供者。解析該 Token 時會傳回包含所有提供者的陣列。這是 Titan 中所有外掛程式或登錄檔模式的基礎。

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

（執行時期透過 `defineExisting` / `@Module` 也可接受 `useExisting`，而 `ProviderWithToken` 則將別名屬性型別定義為 `useToken`。）

取用端會從 `@omnitron-dev/titan/decorators` 使用 `@InjectAll`（或 `@InjectMany`）來注入該陣列——**而不是** `@Inject`，因為 `@Inject` 只會解析第一個提供者：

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

該陣列包含所有註冊於 `VALIDATORS` 的提供者，並依照註冊順序排列。新模組中的新驗證器可以直接接入，無需修改取用端。

> **請使用 `@InjectAll` / `resolveAll`，而非 `@Inject` / `resolve`：**
> `@InjectAll(token)` 與 `@InjectMany(token)` 是從
> `@omnitron-dev/titan/decorators` 匯出（而非從 `@omnitron-dev/titan` 根目錄匯出）。
> 若以程式碼呼叫，請使用 `container.resolveAll(VALIDATORS)`——單純的
> `container.resolve(VALIDATORS)` **只會解析第一個**已註冊的提供者。
> 在對非多重 Token 以程式碼方式註冊時，請將 `{ multi: true }`
> 作為第三個引數傳遞給 `container.register(token, provider, { multi: true })`
> （或使用 `createMultiToken<T>(name)` 建立 Token）。

## 為何這很重要 {#why-this-matters}

另一種做法——由取用端自行維護登錄檔——會讓取用端與提供端產生耦合。新增驗證器就意味著必須修改取用端程式碼。透過多重注入，取用端只依賴 Token，提供端也只依賴 Token，兩者完全不會直接接觸。

這是 Titan 中所有擴充介面的核心機制：

- **健康指標** — 模組負責提供，彙總器負責取用。
- **DI 中介軟體** — 模組負責提供，容器負責取用。
- **Netron RPC 中介軟體** — 模組負責提供，Netron 負責取用。
- **生命週期階段任務** — 模組負責提供，協調器負責取用。
- **自訂事件處理常式** — 模組負責提供，事件匯流排負責取用。

這些機制在底層全都使用多重注入。

## 跨模組多重 Token {#cross-module-multi-tokens}

多重 Token 可以跨模組組合。如果模組 A 註冊了兩個提供者，而模組 B 註冊了一個，同時匯入兩者的取用端就會取得全部三個：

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

這種累積效果是由執行時期的 `imports` 組合而成。只要從根模組移除 `ExtraValidatorsModule`，`SignupService` 就會只看到核心驗證器——不需要修改任何其他程式碼。

## 順序 {#order}

提供者會依照其所屬模組被探索到的順序進行註冊，也就是遵循 `imports` 關係圖的順序。在單一模組內部，註冊順序則遵循 `providers` 中的順序。這個結果是具決定性的，但會與匯入順序綁定；因此如果順序很重要（例如中介軟體鏈），請明確指定順序：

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

## 選擇性的空陣列 {#optional-empty-arrays}

當沒有任何提供者註冊至 `VALIDATORS` 時，`container.resolveAll(VALIDATORS)` 會傳回空陣列 `[]`（相對地，`container.resolve(VALIDATORS)` 則會擲出 `DependencyNotFoundError`）。請一律使用 `resolveAll` / `@InjectAll`，以確保在沒有任何提供者的情況下也能順暢運作：

```typescript
const validators = container.resolveAll(VALIDATORS);  // [] if nothing registered
for (const v of validators) v.validate(input);         // loop is a no-op
```

## 混用多重與單一註冊 {#mixing-multi-and-single}

對已經有單一註冊的 Token 再註冊一個 `multi: true` 的提供者，會將該 Token 的註冊轉換為包含原始提供者與新提供者的多重提供者清單（不會擲出錯誤）。若在沒有設定 `multi: true`（且沒有 `{ override: true }`）的情況下註冊*第二個*單一提供者，則會擲出 `DuplicateRegistrationError`。請讓每個 Token 一致地保持為單一或多重（`createMultiToken<T>`），以避免混淆。

## 實際範例——健康指標 {#a-real-example--health-indicators}

`titan-health` 生態系模組使用多重注入，讓任何模組都能在不修改取用端的情況下提供健康指標：

```typescript
import { Injectable } from '@omnitron-dev/titan';
import { createToken } from '@omnitron-dev/titan/nexus';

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

將 `PaymentsModule` 加入根模組，就會將該指標加入健康狀態彙總器中；移除該模組，指標也會隨之移除。不需變更任何其他程式碼。

確切的 Token 名稱與結構由 `titan-health` 定義；上方展示的模式則是一般性的多重注入實作方式。

## 反模式 {#anti-patterns}

- **忘記加上 `multi: true`。** 若未加上 `multi: true`（或未在 `container.register` 中為 `createMultiToken` 明確傳入 `{ multi: true }`），除非傳入 `{ override: true }`，否則第二次註冊會擲出 `DuplicateRegistrationError`。
- **對多重 Token 使用 `@Inject` / `container.resolve`。** 兩者都只會傳回第一個提供者（且 `resolve` 在為空時會擲出錯誤）；請務必使用 `@InjectAll`（來自 `@omnitron-dev/titan/decorators`）與 `container.resolveAll`。
- **未明確指定順序卻依賴順序的行為。** `resolveAll` 每次呼叫都會傳回一個依註冊順序排列的新陣列。如果取用端假設了特定的順序，請在提供者本身中明確定義該順序（例如 `priority` 欄位、排序步驟）——切勿依賴碰巧一致的匯入順序。
