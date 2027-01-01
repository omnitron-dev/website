---
sidebar_position: 5
id: "zh-tw/titan/di/multi-injection"
slug: "/zh-tw/docs/titan/di/multi-injection"
title: "多重注入"
description: "單一權杖、多個提供者 — 外掛程式、驗證器與中介軟體鏈的標準模式。"
locale: "zh-tw"
canonicalId: "titan/di/multi-injection"
canonicalSha256: "eae7cd9002252d86"
---

# 多重注入 {#multi-injection}

多重注入（Multi-injection）是指將多個提供者註冊到同一個權杖上。解析該權杖時，會傳回包含所有提供者的陣列。這是 Titan 中所有外掛程式或登錄表模式的基礎。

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

（執行時期也會透過 `defineExisting` / `@Module` 接受 `useExisting`，而 `ProviderWithToken` 則將別名屬性型別定義為 `useToken`。）

取用端會使用來自 `@omnitron-dev/titan/decorators` 的 `@InjectAll`（或 `@InjectMany`）來注入該陣列 — **而非**僅會解析第一個提供者的 `@Inject`：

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

該陣列會依照註冊順序，包含所有註冊於 `VALIDATORS` 的提供者。非暫態的多重提供者註冊會取得私有的 `Symbol` 快取鍵，因此同一個權杖上（或跨祖先容器之間）的多個提供者絕不會在 `instances` 或 `scopedInstances` 中發生衝突；`resolveAll` 與 `resolveMany` 會將繼承而來的範圍／請求資源擁有權交給子容器，同時將單例（singleton）保留在註冊該提供者的容器上。新增模組中的新驗證器可以直接接入，無須修改取用端。

> **請使用 `@InjectAll` / `resolveAll` — 而非 `@Inject` / `resolve`：**
> `@InjectAll(token)` 與 `@InjectMany(token)` 是從
> `@omnitron-dev/titan/decorators` 匯出（而非從 `@omnitron-dev/titan` 根路徑匯出）。
> 若以程式碼手動解析，請呼叫 `container.resolveAll(VALIDATORS)` — 一般的
> `container.resolve(VALIDATORS)` **只會解析第一個**註冊的提供者。
> 當以程式碼將提供者註冊至非多重權杖時，請將
> `{ multi: true }` 作為第三個引數傳給 `container.register(token, provider, { multi: true })`
> （或使用 `createMultiToken<T>(name)` 建立權杖）。

## 為何這很重要 {#why-this-matters}

另一種做法 — 由取用端自行維護登錄表 — 會讓取用端與提供端產生耦合，每次新增驗證器都必須修改取用端程式碼。採用多重注入時，取用端相依於權杖，提供端也相依於同一個權杖，兩者彼此完全解耦、互不相識。

這是 Titan 中所有可擴充接合點的核心設計：

- **健康指標（Health indicators）** — 各模組負責提供，彙總器負責取用。
- **DI 中介軟體** — 各模組負責提供，容器負責取用。
- **Netron RPC 中介軟體** — 各模組負責提供，Netron 負責取用。
- **生命週期階段任務** — 各模組負責提供，協調器負責取用。
- **自訂事件處理常式** — 各模組負責提供，事件匯流排負責取用。

以上機制底層全數皆採用多重注入。

## 跨模組多重權杖 {#cross-module-multi-tokens}

多重權杖可跨模組組合。若模組 A 註冊了兩個提供者，而模組 B 註冊了一個，則同時匯入這兩個模組的取用端就會取得全部三個提供者：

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

這種累積效果源自 `imports` 在執行時期的組合。只要從根模組移除 `ExtraValidatorsModule`，`SignupService` 便只會看到核心驗證器 — 完全不需要修改其他程式碼。

## 順序 {#order}

提供者會依照其所屬模組被探索的順序進行註冊，也就是遵循 `imports` 依賴圖的順序；而在單一模組內，則依照 `providers` 陣列中的順序註冊。結果雖然是可預期的，但仍與匯入順序綁定；因此如果執行順序至關重要（例如中介軟體鏈），請明確指定順序：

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

當沒有任何提供者註冊於 `VALIDATORS` 時，`container.resolveAll(VALIDATORS)` 會傳回空陣列 `[]`（而 `container.resolve(VALIDATORS)` 則會擲出 `DependencyNotFoundError`）。請務必使用 `resolveAll` / `@InjectAll`，讓沒有任何提供者的情況也能順暢運作：

```typescript
const validators = container.resolveAll(VALIDATORS);  // [] if nothing registered
for (const v of validators) v.validate(input);         // loop is a no-op
```

## 混用多重與單一註冊 {#mixing-multi-and-single}

若針對已有單一註冊的權杖再註冊一個 `multi: true` 提供者，系統會將該權杖的註冊轉換為同時包含原提供者與新提供者的多重提供者清單（不會擲出錯誤）。但若在沒有 `multi: true`（且沒有 `{ override: true }`）的情況下註冊*第二個*單一提供者，則會擲出 `DuplicateRegistrationError`。請保持每個權杖一致地作為單一或多重權杖（`createMultiToken<T>`）使用，以避免產生歧義。

## 實務範例 — 健康指標 {#a-real-example--health-indicators}

`titan-health` 生態系模組使用多重注入，讓任何模組都能在不修改取用端的前提下提供健康指標：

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

將 `PaymentsModule` 加入根模組，就會將該指標加入健康彙總器；移除該模組，指標也會隨之移除。其餘程式碼完全不需變動。

實際的權杖名稱與結構由 `titan-health` 定義；上述呈現的則是通用的多重注入實作模式。

## 反模式 {#anti-patterns}

- **忘記加上 `multi: true`。**若未設定 `multi: true`（或在 `container.register` 中搭配 `createMultiToken` 時未明確傳入 `{ multi: true }`），除非傳入 `{ override: true }`，否則第二次註冊時會擲出 `DuplicateRegistrationError`。
- **對多重權杖使用 `@Inject` / `container.resolve`。**兩者都只會傳回第一個提供者（且 `resolve` 在空值時會擲出錯誤）；請一律使用 `@InjectAll`（來自 `@omnitron-dev/titan/decorators`）與 `container.resolveAll`。
- **依賴順序的行為卻未明確指定順序。**`resolveAll` 每次呼叫都會傳回依照註冊順序排列的新陣列。如果取用端假設了特定順序，請在提供者本身中明確編碼該順序（例如 `priority` 欄位、排序步驟）— 切勿依賴碰巧的匯入順序。
