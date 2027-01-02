---
sidebar_position: 5
id: "zh-tw/titan/di/multi-injection"
slug: "/zh-tw/docs/titan/di/multi-injection"
title: "多重注入"
description: "單一權杖、多個提供者 —— 外掛程式、驗證器與中介軟體鏈的標準模式。"
locale: "zh-tw"
canonicalId: "titan/di/multi-injection"
canonicalSha256: "61da007f1ccde30f"
---

# 多重注入 {#multi-injection}

多重注入是指由單一權杖對應多個提供者。解析該權杖時，會回傳包含所有提供者的陣列。這是 Titan 中所有外掛程式與註冊表模式的基礎。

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

（透過 `defineExisting` / `@Module` 在執行時期也支援 `useExisting`，而 `ProviderWithToken` 則將別名屬性型別定義為 `useToken`。）

取用端透過來自 `@omnitron-dev/titan/decorators` 的 `@InjectAll`（或 `@InjectMany`）注入該陣列 —— **而非**只會解析第一個提供者的 `@Inject`：

```typescript
// Import `Errors` from '@omnitron-dev/titan/errors'
@Service('signup@1.0.0')
class SignupService {
  constructor(@InjectAll(VALIDATORS) private readonly validators: IValidator[]) {}

  @Public()
  async signup(input: unknown) {
    for (const v of this.validators) {
      if (!v.validate(input)) {
        throw Errors.validation([{ field: v.name, message: `${v.name} failed` }]);
      }
    }
    // …
  }
}
```

該陣列包含所有註冊至 `VALIDATORS` 的提供者，並依照註冊順序排列。非暫時性（non-transient）的多重提供者註冊會取得私有的 `Symbol` 快取鍵，確保同一個權杖上的多個提供者（或跨上層容器）永遠不會在 `instances` 或 `scopedInstances` 中發生衝突；`resolveAll` 與 `resolveMany` 會將繼承的 scoped／request 資源擁有權交給子容器，同時將單例（singleton）保留在註冊該單例的容器中。只要在新模組中加入新的驗證器，無須修改取用端即可直接整合。

> **請使用 `@InjectAll` / `resolveAll` —— 而非 `@Inject` / `resolve`：**
> `@InjectAll(token)` 與 `@InjectMany(token)` 皆匯出自 `@omnitron-dev/titan/decorators`（而非 `@omnitron-dev/titan` 根套件）。若以程式化方式呼叫，請使用 `container.resolveAll(VALIDATORS)` —— 單純呼叫 `container.resolve(VALIDATORS)` **只會解析第一個**註冊的提供者。當對非多重權杖進行程式化註冊時，請將 `{ multi: true }` 作為第三個參數傳入 `container.register(token, provider, { multi: true })`（或使用 `createMultiToken<T>(name)` 建立權杖）。

## 為何重要 {#why-this-matters}

另一種替代方案 —— 由取用端自行維護註冊表 —— 會將取用端與提供端耦合在一起。每次新增驗證器都必須修改取用端程式碼。透過多重注入，取用端只依賴權杖，各提供端也只依賴權杖，兩者彼此完全解耦。

此模式適合由應用程式自行定義的擴充介面，讓多個功能模組能各自提供實作，而無須修改取用該服務的程式碼：

- **輸入／領域驗證器** —— 各功能模組註冊驗證規則，應用程式服務則統一執行所有規則。
- **外掛程式勾點或稽核接收器（audit sinks）** —— 各模組註冊觀察者，分派器則將事件扇出至所有已註冊的處理常式。
- **報表／匯出格式器** —— 各模組註冊依輸出格式區分的格式器，匯出器則透過 `@InjectAll` 收集並取用。

（內建的 Titan 子系統如 `titan-health`、Netron RPC 中介軟體與事件處理常式，使用的是明確的模組選項或裝飾器／註冊表 API，而非 DI 多重注入權杖。）

## 跨模組多重權杖 {#cross-module-multi-tokens}

多重權杖可跨模組組合。如果模組 A 註冊了兩個提供者，而模組 B 註冊了一個，則同時匯入兩者的取用端將會取得全部三個提供者：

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

這種累積效果正是 `imports` 在執行時期組合的結果。只要從根模組移除 `ExtraValidatorsModule`，`SignupService` 就只會看到核心驗證器 —— 不需要修改任何其他程式碼。

## 順序 {#order}

提供者會依照其所屬模組被探索的順序進行註冊，也就是遵循 `imports` 圖譜的順序。在單一模組內部，註冊順序則遵循 `providers` 陣列的順序。雖然結果是具決定性的，但仍與匯入順序綁定；因此若順序至關重要（例如中介軟體鏈），請明確定義順序：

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

當沒有任何提供者註冊至 `VALIDATORS` 時，`container.resolveAll(VALIDATORS)` 會回傳空陣列 `[]`（相對地，`container.resolve(VALIDATORS)` 則會拋出 `DependencyNotFoundError`）。請務必使用 `resolveAll` / `@InjectAll`，以確保在沒有任何提供者註冊的情況下也能正常運作：

```typescript
const validators = container.resolveAll(VALIDATORS);  // [] if nothing registered
for (const v of validators) v.validate(input);         // loop is a no-op
```

## 混用多重與單一註冊 {#mixing-multi-and-single}

對已存在單一註冊的權杖註冊一個 `multi: true` 的提供者時，該權杖的註冊會被轉換為多重提供者清單，同時包含原本的提供者與新的提供者（不會拋出錯誤）。但若在未指定 `multi: true`（且未指定 `{ override: true }`）的情況下註冊*第二個*單一提供者，則會拋出 `DuplicateRegistrationError`。請讓每個權杖始終維持單一或多重（`createMultiToken<T>`）的單一角色，以避免產生歧義。

## 實際範例 —— 應用程式外掛程式 / 稽核註冊表 {#a-real-example--health-indicators}

假設你的應用程式允許各個獨立的領域模組註冊稽核接收器或匯出外掛程式，而無須修改核心服務（注意：`titan-health` 是透過 `HealthModule.forRoot({ indicators })`、`HealthModule.forFeature([...])` 或 `healthService.registerIndicator(...)` 明確註冊指標，而非使用 DI 多重權杖）：

```typescript
import { Injectable, Module } from '@omnitron-dev/titan';
import { createMultiToken } from '@omnitron-dev/titan/nexus';

interface IAuditSink {
  write(event: { action: string; actorId: string }): Promise<void>;
}

const AUDIT_SINKS = createMultiToken<IAuditSink>('AuditSink');

@Injectable()
class BillingAuditSink implements IAuditSink {
  async write(_event: { action: string; actorId: string }) { /* … */ }
}

@Module({
  providers: [
    BillingAuditSink,
    { provide: AUDIT_SINKS, useToken: BillingAuditSink, multi: true },
  ],
  exports: [AUDIT_SINKS],
})
class BillingAuditModule {}
```

將 `BillingAuditModule` 加入根模組後，便會將 `BillingAuditSink` 提供給任何使用 `@InjectAll(AUDIT_SINKS)` 注入的服務。移除該模組即可移除該接收器，完全不需要更改取用端。

## 反模式 {#anti-patterns}

- **忘記加上 `multi: true`。** 若未加上 `multi: true`（或使用 `createMultiToken` 並在呼叫 `container.register` 時明確傳入 `{ multi: true }`），第二次註冊時除非有傳入 `{ override: true }`，否則將會拋出 `DuplicateRegistrationError`。
- **對多重權杖使用 `@Inject` / `container.resolve`。** 兩者都只會回傳第一個提供者（且當清單為空時 `resolve` 會拋出錯誤）；請務必使用 `@InjectAll`（來自 `@omnitron-dev/titan/decorators`）與 `container.resolveAll`。
- **在未明確指定順序的情況下依賴順序行為。** `resolveAll` 每次呼叫都會回傳一個依照註冊順序排列的新陣列。如果取用端假設了特定順序，請在提供者本身編碼該順序（例如 `priority` 欄位與排序步驟），切勿依賴匯入順序的巧合。
