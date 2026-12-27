---
sidebar_position: 2
id: "zh-tw/titan/best-practices/error-handling"
slug: "/zh-tw/docs/titan/best-practices/error-handling"
title: "錯誤處理"
description: "在正確的位置，為正確的呼叫端拋出正確的錯誤。"
locale: "zh-tw"
canonicalId: "titan/best-practices/error-handling"
canonicalSha256: "66ddaf849fd68c89"
---

# 錯誤處理 {#error-handling}

三項原則與數種常見模式。

## 規則 1 — 在邊界拋出具型別的錯誤 {#rule-1--throw-typed-errors-at-the-boundary}

每個 `@Public` 方法在發生用戶端可見的失敗時，都應該拋出 `TitanError`（透過 `Errors` 命名空間或其子類別）。原生的 `Error` 會被轉換為 `INTERNAL_ERROR`（狀態碼 500）——您的用戶端只會看到一個不透明的伺服器錯誤。

```typescript
import { Errors } from '@omnitron-dev/titan/errors';

// Wrong
throw new Error('user not found');

// Right
throw Errors.notFound('user', id);
```

框架會在傳輸過程中保留錯誤碼、狀態碼與詳細資訊。用戶端可以透過 `instanceof TitanError && e.code === ErrorCode.NOT_FOUND` 來判斷並針對該具型別錯誤採取對應處理。

## 規則 2 — 不要攔截無法處理的錯誤 {#rule-2--dont-catch-what-you-cant-handle}

```typescript
// Wrong — catches and silences.
try {
  return await this.upstream.fetch();
} catch (e) {
  this.logger.error({ err: e }, 'upstream failed');
  return null;
}
```

此時呼叫端收到 `null` 可能有兩種完全不同的原因（沒有資料，或發生了失敗）。上游的失敗會因此變得無聲無息。

更好的寫法：

```typescript
return await this.upstream.fetch();   // let the error propagate
```

或者，如果您需要備援方案：

```typescript
import { isOperationalError } from '@omnitron-dev/titan/utils';

try {
  return await this.upstream.fetch();
} catch (e) {
  if (isOperationalError(e)) {
    this.logger.warn({ err: e }, 'upstream unavailable, using cache');
    return await this.cache.get();
  }
  throw e;
}
```

攔截您能處理的錯誤，重新拋出您無法處理的錯誤。

## 規則 3 — 失敗模式應明確定義 {#rule-3--failure-modes-should-be-explicit}

一個可能因不同原因而失敗的方法，應該以不同的 `ErrorCode` 值來發出訊號。呼叫端應依據錯誤碼進行分支處理，而不是解析錯誤訊息字串。

```typescript
import { Errors, DomainError, defineDomainCodes } from '@omnitron-dev/titan/errors';

const BillingCodes = defineDomainCodes('BILLING', {
  INSUFFICIENT_FUNDS: { status: 409, message: 'Insufficient funds' },
  ACCOUNT_FROZEN:     { status: 403, message: 'Account frozen'    },
});

class BillingAccounts {
  constructor(private readonly repo: AccountRepository) {}

  @Public()
  async transfer(from: string, to: string, amount: number) {
    const fromAcct = await this.repo.find(from);
    if (!fromAcct) throw Errors.notFound('account', from);

    const toAcct = await this.repo.find(to);
    if (!toAcct) throw Errors.notFound('account', to);

    if (fromAcct.balance < amount) {
      throw new DomainError({
        domainCode: BillingCodes.INSUFFICIENT_FUNDS,
        httpStatus: 409,
        message:    'Insufficient funds',
        details:    { available: fromAcct.balance, required: amount },
      });
    }

    if (fromAcct.frozen) {
      throw new DomainError({
        domainCode: BillingCodes.ACCOUNT_FROZEN,
        httpStatus: 403,
        message:    'Account frozen',
        details:    { accountId: from },
      });
    }

    return this.repo.transfer(from, to, amount);
  }
}
```

用戶端可檢查錯誤碼（或使用 `isDomainCode(e, BillingCodes, 'INSUFFICIENT_FUNDS')`）來區分失敗類型。

## 常見模式 {#patterns}

### 封裝第三方錯誤 {#wrap-third-party-errors}

外部函式庫會拋出各自的錯誤類別。請在邊界將它們封裝起來，讓其餘的程式碼（以及您的用戶端）看到的是 Titan 錯誤：

```typescript
import { Errors } from '@omnitron-dev/titan/errors';

async findById(id: string) {
  try {
    return await this.db.users.findOne({ id });
  } catch (e) {
    if (e instanceof MongoNetworkError) {
      throw Errors.unavailable('database', String(e));
    }
    throw e;          // unknown — let the framework wrap as INTERNAL_ERROR
  }
}
```

### 使用 cause 欄位 {#use-the-cause-field}

現代 JavaScript 錯誤物件支援 `cause` 屬性。`Errors.internal` 接受原始錯誤作為第二個引數，讓您可以串連失敗原因而不遺失底層的根本問題：

```typescript
try {
  await this.upstream.fetch();
} catch (e) {
  throw Errors.internal('upstream down', e as Error);
}
```

### 區分驗證錯誤與業務錯誤 {#differentiate-validation-from-business-errors}

```typescript
// Schema validation — input is malformed (422).
@Validate({ input: InputSchema })    // throws via the framework

// Business validation — input is well-formed but invalid in context (409).
if (input.endDate < input.startDate) {
  throw Errors.conflict('end before start', {
    startDate: input.startDate,
    endDate:   input.endDate,
  });
}
```

兩者看起來都像是「使用者錯誤」，但代表著不同的含義。

### 集中管理領域錯誤 {#centralise-domain-errors}

為每個模組定義專屬錯誤可減少重複程式碼：

```typescript
// users/errors.ts
import { Errors } from '@omnitron-dev/titan/errors';

export const usersErrors = {
  notFound:   (id: string)     => Errors.notFound('user', id),
  emailTaken: (email: string)  => Errors.alreadyExists('user', email),
  inactive:   (id: string)     => Errors.conflict('user not active', { id }),
};
```

可在任何地方拋出：

```typescript
throw usersErrors.notFound(id);
```

## 記錄錯誤日誌 {#logging-errors}

在您決定如何處置錯誤的邊界處記錄日誌——而不是在呼叫堆疊的每一層都記錄。

```typescript
// Service — does not log; throws.
@Public()
async create(input: CreateInput) {
  if (await this.repo.findByEmail(input.email)) {
    throw Errors.alreadyExists('user', input.email);
  }
  return this.repo.create(input);
}

// Middleware / interceptor — logs the error and lets it propagate
// to the client.
class ErrorLoggingInterceptor {
  async handle(ctx, next) {
    try {
      return await next();
    } catch (e) {
      this.logger.error({
        service: ctx.service,
        method:  ctx.method,
        err:     e,
      }, 'rpc.error');
      throw e;
    }
  }
}
```

每個錯誤只記錄一次。針對同一個錯誤輸出多筆日誌只會干擾問題排查。

## 反模式（彙整） {#anti-patterns-consolidated}

- **泛型 `Error`。** 沒有錯誤碼、沒有狀態碼、沒有結構——最終會變成 500 錯誤。請一律使用 `Errors` 命名空間。
- **攔截並吞掉錯誤（Catch-and-swallow）。** 這會隱藏失敗並造成難以察覺的錯誤資料問題。請重新拋出無法處理的錯誤。
- **攔截、記錄並重新拋出（Catch-and-log-and-rethrow）。** 這會產生雙倍的日誌輸出且毫無幫助。請在最外層記錄日誌，在內部直接拋出。
- **多型回傳值。** `Promise<User | Error>` 會迫使呼叫端對結果進行型別檢查。請直接拋出錯誤，交由框架發出失敗訊號。
