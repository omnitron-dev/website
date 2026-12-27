---
sidebar_position: 5
id: "zh-tw/titan/di/multi-injection"
slug: "/zh-tw/docs/titan/di/multi-injection"
title: "多重注入"
description: "單一權杖搭配多個提供者——外掛程式、驗證器與中介軟體鏈的標準模式。"
locale: "zh-tw"
canonicalId: "titan/di/multi-injection"
canonicalSha256: "d7ac8bb991f35e76"
---

# 多重注入 {#multi-injection}

多重注入（Multi-injection）是指單一權杖對應多個提供者（provider）。解析該權杖時，會回傳包含所有已註冊提供者的陣列。這是 Titan 中所有外掛程式或登錄檔（registry）模式的基礎。

## 基本模式 {#the-basic-pattern}

```typescript
import { createToken } from '@omnitron-dev/titan/nexus';

interface IValidator {
  name: string;
  validate(input: unknown): boolean;
}

const VALIDATORS = createToken<IValidator[]>('Validators');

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
    { provide: VALIDATORS, useExisting: EmailValidator,    multi: true },
    { provide: VALIDATORS, useExisting: PasswordValidator, multi: true },
  ],
  exports: [VALIDATORS],
})
class ValidationModule {}
```

取用端（consumer）會注入該陣列：

```typescript
@Service('signup@1.0.0')
class SignupService {
  constructor(@Inject(VALIDATORS) private readonly validators: IValidator[]) {}

  @Public()
  async signup(input: unknown) {
    for (const v of this.validators) {
      if (!v.validate(input)) throw Errors.validation(`${v.name} failed`);
    }
    // …
  }
}
```

該陣列包含所有針對 `VALIDATORS` 註冊的提供者，並依照註冊順序排列。新增模組中的新驗證器可以直接接入，無需修改取用端程式碼。

> Titan 也隨附了專用的 `@InjectAll(token)` 裝飾器（`@omnitron-dev/titan`），可明確將繫結至權杖的*所有*提供者解析為陣列——當您希望在注入位置清楚表達此意圖時，即可使用它。

## 為什麼這很重要 {#why-this-matters}

另一種做法是由取用端自行維護登錄檔，但這會使取用端與貢獻端（contributor）產生耦合——每當需要新增驗證器時，就必須修改取用端。透過多重注入，取用端相依於權杖，貢獻端也相依於同一個權杖，兩者彼此完全解耦、互不相見。

這是 Titan 中每一個擴充介面的核心機制：

- **健康狀態指標** —— 各模組負責提供，彙總器（aggregator）負責取用。
- **DI 中介軟體** —— 各模組負責提供，容器負責取用。
- **Netron RPC 中介軟體** —— 各模組負責提供，Netron 負責取用。
- **生命週期階段任務** —— 各模組負責提供，協調器（coordinator）負責取用。
- **自訂事件處理函式** —— 各模組負責提供，事件匯流排（bus）負責取用。

這些機制在底層全都採用了多重注入。

## 跨模組的多重權杖 {#cross-module-multi-tokens}

多重權杖可以跨模組組合。如果模組 A 註冊了兩個提供者，而模組 B 註冊了一個，則同時匯入這兩個模組的取用端將會取得全部三個提供者：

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

這種累積效果是 `imports` 在執行時期的組合結果。只要從根模組移除 `ExtraValidatorsModule`，`SignupService` 就只會看到核心驗證器——不需要變更任何其他程式碼。

## 順序 {#order}

提供者的註冊順序取決於模組被探索的順序，亦即遵循 `imports` 依賴圖。在單一模組內部，註冊順序則依循 `providers` 陣列的排列順序。雖然結果是確定的，但它會受到匯入順序的影響；因此，如果順序至關重要（例如中介軟體鏈），請明確指定順序：

```typescript
interface IMiddleware {
  priority: number;        // explicit ordering
  handle(ctx: any, next: () => any): any;
}

@Service('orders@1.0.0')
class OrdersService {
  constructor(@Inject(MIDDLEWARE) private readonly middleware: IMiddleware[]) {
    this.middleware.sort((a, b) => a.priority - b.priority);
  }
}
```

## 可選的空陣列 {#optional-empty-arrays}

如果沒有註冊任何提供者，解析多重權杖會回傳一個空陣列——不會是 `undefined`，也不會拋出例外。這代表取用端可以自然地撰寫處理「無貢獻者」情境的程式碼：

```typescript
const validators = container.resolve(VALIDATORS);   // [] if nothing registered
for (const v of validators) v.validate(input);       // loop is a no-op
```

## 混用多重與單一註冊 {#mixing-multi-and-single}

一個權杖要嘛是多重註冊，要嘛是單一註冊。您無法對同一個權杖同時註冊一個未設定 `multi: true` 的提供者與另一個設定了 `multi: true` 的提供者——框架會在註冊時期拋出錯誤。

如果您需要的是「先到先贏（first one wins）」模式，請使用一般的單一權杖搭配 `useExisting` 來別名指向選定的實作。如果您需要的是「取得全部」模式，則請使用多重註冊。

## 實際範例——健康狀態指標 {#a-real-example--health-indicators}

`titan-health` 生態系模組使用多重注入，讓任何模組都能在不修改取用端的情況下提供指標：

```typescript
import { Injectable } from '@omnitron-dev/titan';
import { createToken } from '@omnitron-dev/titan/nexus';

const HEALTH_INDICATOR = createToken<IHealthIndicator[]>('HealthIndicator');

@Injectable()
class StripeHealth implements IHealthIndicator {
  async check() { /* … */ }
}

@Module({
  providers: [
    StripeHealth,
    { provide: HEALTH_INDICATOR, useExisting: StripeHealth, multi: true },
  ],
  exports: [HEALTH_INDICATOR],
})
class PaymentsModule {}
```

將 `PaymentsModule` 加入根模組後，該指標就會自動加入健康狀態彙總器；移除該模組後，指標也會隨之移除，無需修改任何其他程式碼。

確切的權杖名稱與結構由 `titan-health` 定義；上方展示的模式則是一般通用的多重注入實作方式。

## 反模式 {#anti-patterns}

- **忘記加上 `multi: true`。** 若未加上此設定，第二次註冊會覆蓋第一次註冊。症狀是陣列中只會出現一個提供者。
- **修改解析後的陣列。** 容器不會進行防禦性複製（defensive copy），修改該陣列會直接更動快取中的解析結果。請將解析出的陣列視為唯讀。
- **在未明確排序的情況下依賴順序的行為。** 如果您的取用端假設了特定順序，請將該順序明確編碼在提供者本身（例如 `priority` 欄位或排序步驟），切勿仰賴匯入順序的巧合。
