---
sidebar_position: 2
id: "ko/titan/best-practices/error-handling"
slug: "/ko/docs/titan/best-practices/error-handling"
title: "오류 처리"
description: "올바른 호출자를 위해, 올바른 위치에서, 올바른 오류를 던지는 방법입니다."
locale: "ko"
canonicalId: "titan/best-practices/error-handling"
canonicalSha256: "66ddaf849fd68c89"
---

# 오류 처리 {#error-handling}

세 가지 원칙과 몇 가지 패턴을 소개합니다.

## 원칙 1 — 경계에서 타입이 지정된 오류 던지기 {#rule-1--throw-typed-errors-at-the-boundary}

모든 `@Public` 메서드는 클라이언트에 노출되는 실패에 대해 (`Errors` 네임스페이스
또는 그 하위 클래스를 통해) `TitanError`를 던져야 합니다. 네이티브 `Error`는
`INTERNAL_ERROR`(상태 코드 500)로 변환되므로, 클라이언트는 불투명한 서버 오류만
보게 됩니다.

```typescript
import { Errors } from '@omnitron-dev/titan/errors';

// Wrong
throw new Error('user not found');

// Right
throw Errors.notFound('user', id);
```

프레임워크는 전송 구간을 거쳐 오류 코드, 상태 코드, 상세 정보를 그대로 보존합니다.
클라이언트는 `instanceof TitanError && e.code === ErrorCode.NOT_FOUND`로 확인하고
타입이 지정된 오류에 맞춰 대응할 수 있습니다.

## 원칙 2 — 처리할 수 없는 오류는 잡지 않기 {#rule-2--dont-catch-what-you-cant-handle}

```typescript
// Wrong — catches and silences.
try {
  return await this.upstream.fetch();
} catch (e) {
  this.logger.error({ err: e }, 'upstream failed');
  return null;
}
```

이제 호출자는 서로 다른 두 가지 이유(데이터가 없거나, 실패했거나)로 인해
`null`을 받게 됩니다. 상위 계층의 실패 원인이 보이지 않게 됩니다.

더 나은 방법:

```typescript
return await this.upstream.fetch();   // let the error propagate
```

또는 폴백(fallback)이 필요한 경우:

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

처리할 수 있는 것만 잡으세요. 처리할 수 없는 것은 다시 던지세요.

## 원칙 3 — 실패 모드는 명시적이어야 합니다 {#rule-3--failure-modes-should-be-explicit}

서로 다른 방식으로 실패할 수 있는 메서드는 서로 다른 `ErrorCode` 값으로 이를
알려야 합니다. 호출자는 메시지를 파싱하는 대신 오류 코드를 기준으로 분기합니다.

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

클라이언트는 오류 코드를 확인하거나
`isDomainCode(e, BillingCodes, 'INSUFFICIENT_FUNDS')`를 사용하여 오류를
구분합니다.

## 패턴 {#patterns}

### 서드파티 오류 감싸기 {#wrap-third-party-errors}

외부 라이브러리는 각자 고유한 오류 클래스를 던집니다. 나머지 코드와
클라이언트가 Titan 오류를 일관되게 볼 수 있도록 경계에서 이를 감싸세요.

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

### cause 필드 사용하기 {#use-the-cause-field}

최신 JavaScript 오류는 `cause`를 지원합니다. `Errors.internal`은 두 번째
인수로 원본 오류를 받으므로, 근본 원인을 잃지 않고 실패를 연결할 수 있습니다.

```typescript
try {
  await this.upstream.fetch();
} catch (e) {
  throw Errors.internal('upstream down', e as Error);
}
```

### 유효성 검사 오류와 비즈니스 오류 구분하기 {#differentiate-validation-from-business-errors}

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

둘 다 "사용자 오류"처럼 보이지만 의미가 다릅니다.

### 도메인 오류 중앙화하기 {#centralise-domain-errors}

모듈별 오류 정의를 두면 반복을 줄일 수 있습니다.

```typescript
// users/errors.ts
import { Errors } from '@omnitron-dev/titan/errors';

export const usersErrors = {
  notFound:   (id: string)     => Errors.notFound('user', id),
  emailTaken: (email: string)  => Errors.alreadyExists('user', email),
  inactive:   (id: string)     => Errors.conflict('user not active', { id }),
};
```

어디서든 다음과 같이 던질 수 있습니다:

```typescript
throw usersErrors.notFound(id);
```

## 오류 로깅 {#logging-errors}

오류를 어떻게 처리할지 결정하는 경계에서 로깅하세요. 호출 스택의 모든 단계마다
로깅하지 마세요.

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

오류 하나당 한 번만 로깅하세요. 오류 하나에 여러 줄의 로그가 남으면 원인 파악이 흐려집니다.

## 안티패턴(요약) {#anti-patterns-consolidated}

- **일반 `Error` 사용.** 코드도, 상태 코드도, 구조도 없으므로 500 오류가 됩니다.
  항상 `Errors` 네임스페이스를 사용하세요.
- **잡고 삼키기(Catch-and-swallow).** 실패를 숨기고 조용히 잘못된 데이터를
  반환하는 버그를 만듭니다. 처리할 수 없는 오류는 다시 던지세요.
- **잡아서 로깅하고 다시 던지기(Catch-and-log-and-rethrow).** 로그 출력이
  중복되고 아무런 이점이 없습니다. 가장 바깥 경계에서 로깅하고, 내부에서는
  던지기만 하세요.
- **다형성 반환(Polymorphic returns).** `Promise<User | Error>`는 호출자가
  결과 타입을 매번 검사하게 만듭니다. 오류를 던져서 프레임워크가 실패를
  전달하도록 하세요.
