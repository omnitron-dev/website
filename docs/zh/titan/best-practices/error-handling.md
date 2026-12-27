---
sidebar_position: 2
id: "zh/titan/best-practices/error-handling"
slug: "/zh/docs/titan/best-practices/error-handling"
title: "错误处理"
description: "在合适的位置，为合适的调用方抛出合适的错误。"
locale: "zh"
canonicalId: "titan/best-practices/error-handling"
canonicalSha256: "66ddaf849fd68c89"
---

# 错误处理 {#error-handling}

三条原则与若干常用模式。

## 原则 1 — 在边界处抛出带类型的错误 {#rule-1--throw-typed-errors-at-the-boundary}

对于客户端可见的失败，每个 `@Public` 方法都应当抛出 `TitanError`（通过 `Errors` 命名空间或其子类）。原生的 `Error` 会被转换为 `INTERNAL_ERROR`（状态码 500）——客户端只会看到一个不透明的服务端错误。

```typescript
import { Errors } from '@omnitron-dev/titan/errors';

// Wrong
throw new Error('user not found');

// Right
throw Errors.notFound('user', id);
```

框架会在网络传输中保留错误码、状态码和详细信息。客户端可以通过 `instanceof TitanError && e.code === ErrorCode.NOT_FOUND` 来判断并根据带类型的错误采取相应处理。

## 原则 2 — 不要捕获自己无法处理的错误 {#rule-2--dont-catch-what-you-cant-handle}

```typescript
// Wrong — catches and silences.
try {
  return await this.upstream.fetch();
} catch (e) {
  this.logger.error({ err: e }, 'upstream failed');
  return null;
}
```

此时，调用方看到 `null` 可能是出于两种截然不同的原因（确实没有数据，或者发生了故障）。上游的失败因此变得不可见。

更好的做法：

```typescript
return await this.upstream.fetch();   // let the error propagate
```

或者，如果你需要降级兜底：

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

只捕获你能处理的错误，将无法处理的错误重新抛出。

## 原则 3 — 失败模式应当显式表达 {#rule-3--failure-modes-should-be-explicit}

一个可能以不同方式失败的方法，应当使用不同的 `ErrorCode` 值加以区分。调用方根据错误码进行分支处理，而不是去解析错误消息文本。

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

客户端通过检查错误码（或使用 `isDomainCode(e, BillingCodes, 'INSUFFICIENT_FUNDS')`）来区分具体错误原因。

## 常用模式 {#patterns}

### 包装第三方错误 {#wrap-third-party-errors}

外部库会抛出各自自定义的错误类。请在边界处对它们进行包装，使你其余的代码（以及你的客户端）统一看到 Titan 错误：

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

### 使用 cause 字段 {#use-the-cause-field}

现代 JavaScript 错误支持 `cause` 属性。`Errors.internal` 接收原始错误作为第二个参数，因此你可以串联错误链而不丢失根本原因：

```typescript
try {
  await this.upstream.fetch();
} catch (e) {
  throw Errors.internal('upstream down', e as Error);
}
```

### 区分校验错误与业务错误 {#differentiate-validation-from-business-errors}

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

两者看似都是“用户错误”，但语义截然不同。

### 集中管理领域错误 {#centralise-domain-errors}

按模块定义错误可以减少重复代码：

```typescript
// users/errors.ts
import { Errors } from '@omnitron-dev/titan/errors';

export const usersErrors = {
  notFound:   (id: string)     => Errors.notFound('user', id),
  emailTaken: (email: string)  => Errors.alreadyExists('user', email),
  inactive:   (id: string)     => Errors.conflict('user not active', { id }),
};
```

在任意位置抛出：

```typescript
throw usersErrors.notFound(id);
```

## 记录错误日志 {#logging-errors}

仅在决定如何处理错误的边界处记录错误日志——不要在调用栈的每一层都重复记录。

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

每个错误只记录一次日志。针对同一错误输出多行日志只会干扰排查。

## 反模式（汇总） {#anti-patterns-consolidated}

- **通用 `Error`。** 没有错误码、没有状态码、没有结构化信息——最终会变成 500 错误。请始终使用 `Errors` 命名空间。
- **捕获并吞掉错误。** 会掩盖故障并导致静默的错误数据 bug。将你无法处理的错误重新抛出。
- **捕获、记日志再重新抛出。** 会使日志输出翻倍且毫无价值。在最外层记录日志，在内层直接抛出。
- **多态返回值。** `Promise<User | Error>` 会迫使调用方对结果做类型检查。请直接抛出错误，交由框架来传递失败状态。
