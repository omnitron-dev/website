---
sidebar_position: 2
id: "zh/titan/best-practices/error-handling"
slug: "/zh/docs/titan/best-practices/error-handling"
title: "错误处理"
description: "在正确的位置为正确的调用方抛出正确的错误。"
locale: "zh"
canonicalId: "titan/best-practices/error-handling"
canonicalSha256: "14bbfe9226cecb5a"
---

# 错误处理 {#error-handling}

三条核心规则与若干常用模式。

## 规则 1 — 在边界处抛出类型化错误 {#rule-1--throw-typed-errors-at-the-boundary}

对于客户端可见的失败，每个 `@Public` 方法都应当抛出 `TitanError`（通过 `Errors` 命名空间或其子类）。在 HTTP 传输下，原生的 `Error` 会变成不透明的 `500 INTERNAL_ERROR`；而在二进制传输（WebSocket、TCP、Unix）下，其原始消息会通过 msgpack ext `126` 在网络中传递。抛出 `TitanError` 能够为客户端在所有传输方式下提供一致且意图明确的契约。

```typescript
import { Errors } from '@omnitron-dev/titan/errors';

// Wrong
throw new Error('user not found');

// Right
throw Errors.notFound('user', id);
```

框架会在网络传输过程中保留错误码、状态码和详细信息。客户端可以使用 `instanceof TitanError && e.code === ErrorCode.NOT_FOUND` 来识别并处理这些类型化错误。

## 规则 2 — 不要捕获无法处理的错误 {#rule-2--dont-catch-what-you-cant-handle}

```typescript
// Wrong — catches and silences.
try {
  return await this.upstream.fetch();
} catch (e) {
  this.logger.error({ err: e }, 'upstream failed');
  return null;
}
```

此时调用方收到 `null` 可能是因为两种截然不同的原因（无数据，或发生故障），上游故障因此变得不可见。

更好的做法：

```typescript
return await this.upstream.fetch();   // let the error propagate
```

或者，如果你确实需要回退值：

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

只捕获你能处理的错误，不能处理的则重新抛出。

## 规则 3 — 失败模式应当明确 {#rule-3--failure-modes-should-be-explicit}

如果一个方法可能以多种不同方式失败，应当通过不同的 `ErrorCode` 值来区分。调用方应当根据错误码分支处理，而不是解析错误消息。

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

客户端通过检查错误码（或使用 `isDomainCode(e, BillingCodes, 'INSUFFICIENT_FUNDS')`）来区分具体原因。

## 常用模式 {#patterns}

### 包装第三方错误 {#wrap-third-party-errors}

外部库会抛出各自自定义的错误类。请在边界处将其包装，以便其余代码（以及客户端）看到的都是 Titan 错误：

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

现代 JavaScript 错误支持 `cause`。`Errors.internal` 接收原始错误作为第二个参数，从而在串联失败链路时不会丢失底层原因：

```typescript
try {
  await this.upstream.fetch();
} catch (e) {
  throw Errors.internal('upstream down', e as Error);
}
```

### 区分校验错误与业务错误 {#differentiate-validation-from-business-errors}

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

两者看似都是“用户错误”，但语义并不相同。

### 集中定义领域错误 {#centralise-domain-errors}

按模块集中定义错误可以减少重复代码：

```typescript
// users/errors.ts
import { Errors } from '@omnitron-dev/titan/errors';

export const usersErrors = {
  notFound:   (id: string)     => Errors.notFound('user', id),
  emailTaken: (email: string)  => Errors.alreadyExists('user', email),
  inactive:   (id: string)     => Errors.conflict('user not active', { id }),
};
```

可在任意位置抛出：

```typescript
throw usersErrors.notFound(id);
```

## 记录错误日志 {#logging-errors}

只在你决定如何处理错误的边界处记录错误日志，而不要在调用栈的每一层都打印日志。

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

每个错误只记录一次日志。同一错误产生多条日志会干扰问题排查。

## 反模式（汇总） {#anti-patterns-consolidated}

- **使用通用 `Error`。** 没有错误码、没有状态码、没有结构化信息——最终会变成 500。请始终使用 `Errors` 命名空间。
- **捕获并吞掉错误。** 这会隐藏故障并引发静默的错误数据缺陷。对于无法处理的错误，请重新抛出。
- **捕获、记日志再重新抛出。** 会导致日志重复输出且毫无价值。应在最外层记录日志，在内部直接抛出。
- **多态返回值。** `Promise<User | Error>` 会迫使调用方对结果做类型检查。直接抛出错误，让框架来传递失败信号。
