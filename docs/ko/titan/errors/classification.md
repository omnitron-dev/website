---
sidebar_position: 4
id: "ko/titan/errors/classification"
slug: "/ko/docs/titan/errors/classification"
title: "오류 분류"
description: "텔레메트리, 재시도 및 알림 결정을 위해 오류를 분류합니다."
locale: "ko"
canonicalId: "titan/errors/classification"
canonicalSha256: "9a6923c73c35b95c"
---

# 오류 분류 {#error-classification}

실패의 종류가 다르면 그에 맞는 대응도 달라야 합니다. 404는 500과 다르며, 타임아웃은 인증 실패와 다릅니다. Titan은 두 가지 영역에서 분류기(classifier) 헬퍼를 제공합니다.

## `ErrorCode` 기반 분류 {#errorcode-driven-classification}

가장 빠른 분류 방법은 오류 코드 자체를 사용하는 것입니다. 알려진 `ErrorCode`에 대해 다음과 같이 사용할 수 있습니다:

```typescript
import {
  ErrorCode,
  ErrorCategory,
  getErrorCategory,
  isClientError,
  isServerError,
  isRetryableError,
  getErrorName,
  getDefaultMessage,
} from '@omnitron-dev/titan/errors';

const code = ErrorCode.SERVICE_UNAVAILABLE;

getErrorCategory(code);   // ErrorCategory.SERVER
isClientError(code);      // false  — 5xx
isServerError(code);      // true
isRetryableError(code);   // true   — 503 is retryable
getErrorName(code);       // 'SERVICE_UNAVAILABLE'
getDefaultMessage(code);  // 'The service is temporarily unavailable'
```

이 헬퍼들은 전체 오류 인스턴스 없이 코드만으로 동작합니다(함께 내보내지는 항목에는 `toHttpStatus`와 `ERROR_METADATA`가 포함됩니다). 코드만 보유하고 있는 미들웨어나 텔레메트리에서 유용합니다. `isRetryableError(code)`는 `500 INTERNAL_SERVER_ERROR`를 포함해 `408`, `429`, `500`, `502`, `503`, `504`, `507`, `511`에 대해 `true`를 반환한다는 점에 유의하십시오.

## `ErrorCategory` 열거형 {#errorcategory-enum}

```typescript
import { ErrorCategory } from '@omnitron-dev/titan/errors';

ErrorCategory.CLIENT       // 4xx
ErrorCategory.SERVER       // 5xx
ErrorCategory.AUTH         // 401, 403, 407
ErrorCategory.VALIDATION   // 422
ErrorCategory.RATE_LIMIT   // 429
ErrorCategory.SUCCESS      // 2xx
ErrorCategory.CUSTOM       // 600+
```

`ErrorCode`에서 `ErrorCategory`로의 매핑은 구현체의 역할(`getErrorCategory(code)`)이며, 이 열거형(enum)은 분류 체계의 어휘를 정의합니다.

## `isOperationalError(error)` — 재시도 결정용 {#isoperationalerrorerror--for-retry-decisions}

운영 오류(operational error)는 프로그래밍 버그와 달리 외부 시스템(네트워크, 디스크, 데이터베이스, 서드파티 API 등)으로 인해 발생하는 오류입니다. 이러한 오류는 일반적으로 재시도할 수 있습니다.

```typescript
import { isOperationalError } from '@omnitron-dev/titan/utils';

if (isOperationalError(e)) {
  // Retry, log, alert as transient.
} else {
  // Programming error — log with full stack and fix the bug.
}
```

이 분류기는 내보내진 다음 두 가지 집합을 기준으로 `code` / `errno`(그리고 재귀적으로 `cause`)를 검사합니다:

- `OPERATIONAL_PG_SQLSTATES` — 연결 및 서버 종료 장애에 대한 Postgres `SQLSTATE` 코드입니다(`08000`–`08007` 연결 예외, `57P01`–`57P03` 관리자/충돌/연결 불가 종료, `53300` 과다 연결). `40001`(직렬화 실패)과 `57014`(`query_canceled` / 구문 타임아웃)는 이 집합에 **포함되지 않으므로**, 재시도 정책에서 이를 다룬다면 명시적으로 매칭해야 합니다.
- `OPERATIONAL_NET_CODES` — 네트워크 오류 코드(`ECONNREFUSED`, `ETIMEDOUT`, `EHOSTUNREACH`, `ENETUNREACH` 등)입니다.

지속적인 운영 오류 폭증(storm)을 감지하려면 `@omnitron-dev/titan/utils`에서 제공하는 `createOperationalErrorRecorder({ windowMs?, maxErrors? })`를 사용하십시오. 이 함수는 `() => boolean` 슬라이딩 윈도우 카운터(기본값: `60_000`ms당 `25`개 오류)를 반환하며, 운영 코드 집합을 확장하는 대신 오류 폭증의 심화 여부를 추적합니다.

## 종합 예제 {#putting-it-together}

일반적인 재시도 / 텔레메트리 패턴은 다음과 같습니다:

```typescript
import { delay } from '@omnitron-dev/common';
import { computeBackoff, isOperationalError } from '@omnitron-dev/titan/utils';
import { TitanError, isRetryableError } from '@omnitron-dev/titan/errors';

async function callWithRetry<T>(fn: () => Promise<T>, maxAttempts = 3): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (e) {
      lastError = e;
      const retryable =
        isOperationalError(e) ||
        (e instanceof TitanError && isRetryableError(e.code));
      if (!retryable) throw e;
      await delay(computeBackoff({ attempt, baseMs: 100, maxMs: 5_000 }));
    }
  }
  throw lastError;
}
```

즉시 사용할 수 있는 복원력(resilience) 기능이 필요하다면 `@omnitron-dev/titan/utils`의 `retry()`와 `CircuitBreaker`를 사용하십시오. 자세한 내용은 [복원력](../resilience/overview.md)을 참조하십시오.

## 텔레메트리 분할 {#telemetry-partitioning}

```typescript
catch (e) {
  const code =
    e instanceof TitanError ? e.code : ErrorCode.INTERNAL_ERROR;
  metrics.recordTyped('counter', 'rpc_errors_total', {
    app:      'my-api',
    code:     String(code),
    category: getErrorCategory(code),
  }, 1);
  throw e;
}
```

이제 대시보드에서 "클라이언트 오류"와 "서버 오류"를 분리하여 표시할 수 있습니다. 전자는 대개 클라이언트 측 버그이고, 후자는 대개 서버 측에 문제가 있음을 나타냅니다.

## 알림 정책 {#alerting-policy}

```typescript
app.on(ApplicationEvent.Error, (data) => {
  const error = data instanceof Error ? data : (data as { error?: Error }).error;
  const code = error instanceof TitanError ? error.code : ErrorCode.INTERNAL_ERROR;

  if (isServerError(code) || isRetryableError(code)) {
    oncall.page({ error });
  }
  if (code === ErrorCode.UNAUTHORIZED || code === ErrorCode.FORBIDDEN) {
    securityFeed.report(error);
  }
});
```

## 안티패턴 {#anti-patterns}

- **`instanceof Error`를 기준으로 재시도하는 경우.** 다시 실패할 프로그래밍 버그와 결과가 바뀌지 않을 유효성 검사 오류까지 포함해 모든 오류를 포착하게 됩니다. 재시도하기 전에 먼저 분류하십시오.
- **오류 메시지에 대해 문자열 매칭을 사용하는 경우.** 변경에 매우 취약합니다. 국제화(i18n)나 라이브러리 업그레이드 등으로 메시지가 변경되면 분류가 조용히 깨지게 됩니다. 오류 코드를 사용하십시오.
- **`500 INTERNAL_ERROR`를 무조건 재시도하는 경우.** `isRetryableError(500)`은 `true`를 반환하므로(재시도 가능 집합은 `408, 429, 500, 502, 503, 504, 507, 511`입니다), 멱등성이 없는 호출을 재시도하거나 500 오류가 일시적인 인프라 장애가 아니라 애플리케이션 버그를 의미하는 경우 조건자(predicate)에서 `ErrorCode.INTERNAL_ERROR`를 명시적으로 제외하십시오.

→ [오류 개요](./overview.md)로 돌아갑니다.
