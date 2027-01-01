---
sidebar_position: 2
id: "zh-tw/titan/best-practices/error-handling"
slug: "/zh-tw/docs/titan/best-practices/error-handling"
title: "錯誤處理"
description: "在正確的位置，為正確的呼叫端拋出正確的錯誤。"
locale: "zh-tw"
canonicalId: "titan/best-practices/error-handling"
canonicalSha256: "14bbfe9226cecb5a"
---

# 錯誤處理 {#error-handling}

三項規則與數種模式。

## 規則 1 — 在邊界拋出型別化錯誤 {#rule-1--throw-typed-errors-at-the-boundary}

每個 `@Public` 方法對於用戶端可見的失敗，都應該拋出 `TitanError`
（透過 `Errors` 命名空間或其子類別）。透過 HTTP 傳輸時，原生的
`Error` 會變成不透明的 `500 INTERNAL_ERROR`；透過二進位傳輸協定
（WebSocket、TCP、Unix）時，其原始訊息會經由 msgpack ext `126` 傳送。
拋出 `TitanError` 能讓用戶端在各種傳輸協定上獲得一致且明確的契約。

```typescript
import { Errors } from '@omnitron-dev/titan/errors';

// Wrong
throw new Error('user not found');

// Right
throw Errors.notFound('user', id);
```

框架會在網路傳輸過程中保留錯誤代碼、狀態與詳細資訊。
用戶端可以透過 `instanceof TitanError && e.code === ErrorCode.NOT_FOUND`
來針對型別化錯誤採取對應處理。

## 規則 2 — 不要捕捉無法處理的錯誤 {#rule-2--dont-catch-what-you-cant-handle}

```typescript
// Wrong — catches and silences.
try {
  return await this.upstream.fetch();
} catch (e) {
  this.logger.error({ err: e }, 'upstream failed');
  return null;
}
```

呼叫端現在會因為兩種不同的原因（沒有資料，或是發生失敗）
而看到 `null`。上游的失敗就這樣變得無從察覺。

更好的做法：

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

捕捉您能處理的錯誤；重新拋出您無法處理的錯誤。

## 規則 3 — 失敗模式應該明確定義 {#rule-3--failure-modes-should-be-explicit}

一個可能以不同方式失敗的方法，應該用不同的 `ErrorCode` 值來表示。
呼叫端是根據錯誤代碼進行分支判斷，而不是去解析錯誤訊息。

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

用戶端會檢查錯誤代碼（或使用
`isDomainCode(e, BillingCodes, 'INSUFFICIENT_FUNDS')`）來進行區分。

## 模式 {#patterns}

### 包裝第三方錯誤 {#wrap-third-party-errors}

外部函式庫會拋出它們自己的錯誤類別。請在邊界處將它們包裝起來，
讓您其餘的程式碼（以及您的用戶端）只會看到 Titan 錯誤：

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

現代 JavaScript 錯誤支援 `cause`。`Errors.internal` 可接收
原始錯誤作為第二個參數，讓您能夠串接失敗資訊而不會遺失底層原因：

```typescript
try {
  await this.upstream.fetch();
} catch (e) {
  throw Errors.internal('upstream down', e as Error);
}
```

### 區分驗證錯誤與商業邏輯錯誤 {#differentiate-validation-from-business-errors}

```typescript
// Schema validation — input is malformed:
// - Automatic Netron RPC `@Contract` (placed above `@Service`) throws `400 INVALID_ARGUMENT`
// - `@Validate({ input: InputSchema })` wrapped with `ValidationMiddleware` throws `422 ValidationError`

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

以每個模組為單位定義錯誤可減少重複：

```typescript
// users/errors.ts
import { Errors } from '@omnitron-dev/titan/errors';

export const usersErrors = {
  notFound:   (id: string)     => Errors.notFound('user', id),
  emailTaken: (email: string)  => Errors.alreadyExists('user', email),
  inactive:   (id: string)     => Errors.conflict('user not active', { id }),
};
```

從任何地方拋出：

```typescript
throw usersErrors.notFound(id);
```

## 記錄錯誤 {#logging-errors}

在您決定如何處理錯誤的邊界處記錄錯誤——
而非在呼叫堆疊的每一層都記錄。

```typescript
// Service — does not log; throws.
@Public()
async create(input: CreateInput) {
  if (await this.repo.findByEmail(input.email)) {
    throw Errors.alreadyExists('user', input.email);
  }
  return this.repo.create(input);
}
```

```typescript
// Netron HTTP middleware — logs the error and lets it propagate
// to the client.
import type { MiddlewareFunction } from '@omnitron-dev/titan/netron/transport/http';

const errorLoggingMiddleware: MiddlewareFunction = async (ctx, next) => {
  try {
    return await next();
  } catch (e) {
    logger.error({
      service: ctx.serviceName,
      method:  ctx.methodName,
      err:     e,
    }, 'rpc.error');
    throw e;
  }
};
pipeline.use(errorLoggingMiddleware);
```

每個錯誤只記錄一次。同一個錯誤產生多筆日誌會干擾問題排查。

## 反模式（彙整） {#anti-patterns-consolidated}

- **泛型 `Error`。** 沒有代碼、沒有狀態、沒有結構——會變成
  500 錯誤。請一律使用 `Errors` 命名空間。
- **捕捉並吞掉錯誤（Catch-and-swallow）。** 隱藏失敗並導致靜默的
  錯誤資料問題。請重新拋出您無法處理的錯誤。
- **捕捉、記錄又重新拋出（Catch-and-log-and-rethrow）。** 使日誌輸出加倍且
  毫無價值。請在最外層記錄，在內部只負責拋出。
- **多型回傳值。** `Promise<User | Error>` 會強迫呼叫端
  對結果進行型別檢查。請直接拋出錯誤，讓框架負責傳達失敗。
