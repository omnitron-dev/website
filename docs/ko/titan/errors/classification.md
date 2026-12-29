---
sidebar_position: 4
id: "ko/titan/errors/classification"
slug: "/ko/docs/titan/errors/classification"
title: "오류 분류"
description: "텔레메트리, 재시도 및 알림 결정을 위해 오류를 분류합니다."
locale: "ko"
canonicalId: "titan/errors/classification"
canonicalSha256: "4627a2900d88ee32"
---

# 오류 분류 {#error-classification}

서로 다른 유형의 실패에는 각각 다른 대응이 필요합니다. 404는 500이 아니며, 타임아웃은 인증 실패가 아닙니다. Titan은 두 가지 위치에서 분류기(classifier) 헬퍼를 제공합니다.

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

이 헬퍼들은 전체 오류 인스턴스 없이 코드만으로 동작합니다(함께 내보내지는 항목에는 `toHttpStatus` 및 `ERROR_METADATA`가 포함됩니다). 코드만 가지고 있는 미들웨어 및 텔레메트리에서 유용합니다. 참고로 `isRetryableError(code)`는 `500 INTERNAL_SERVER_ERROR`를 포함해 `408`, `429`, `500`, `502`, `503`, `504`, `507`, `511`에 대해 `true`를 반환합니다.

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

`ErrorCode`에서 `ErrorCategory`로의 매핑은 구현체의 책임(`getErrorCategory(code)`)이며, 이 열거형(enum)은 분류 어휘를 정의합니다.

## `isOperationalError(error)` — 재시도 결정용 {#isoperationalerrorerror--for-retry-decisions}

운영 오류(operational error)는 프로그래밍 버그와 달리 외부 시스템(네트워크, 디스크, 데이터베이스, 서드파티 API)으로 인해 발생하는 오류입니다. 이러한 오류는 일반적으로 재시도가 가능합니다.

```typescript
import { isOperationalError } from '@omnitron-dev/titan/utils';

if (isOperationalError(e)) {
  // Retry, log, alert as transient.
} else {
  // Programming error — log with full stack and fix the bug.
}
```

분류기는 내보내진 두 가지 집합을 기준으로 `code` / `errno`(및 재귀적으로 `cause`)를 검사합니다:

- `OPERATIONAL_PG_SQLSTATES` — 운영 오류 집합에 속하는 Postgres `SQLSTATE` 코드(연결 실패, 타임아웃, 직렬화 등).
- `OPERATIONAL_NET_CODES` — 네트워크 오류 코드(`ECONNREFUSED`, `ETIMEDOUT`, `EHOSTUNREACH`, `ENETUNREACH`, …).

지속적인 운영 오류 폭주(storm)를 감지하려면 (`@omnitron-dev/titan/utils`에서 제공하는) `createOperationalErrorRecorder({ windowMs?, maxErrors? })`를 사용하세요. 이 함수는 `() => boolean` 슬라이딩 윈도우 카운터(기본값: `60_000`ms당 `25`개 오류)를 반환하며, 운영 오류 코드 집합을 확장하는 대신 오류 폭주의 확산을 추적합니다.

## 종합 활용 예제 {#putting-it-together}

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

즉시 사용할 수 있는 복원력(resilience) 기능을 사용하려면 `@omnitron-dev/titan/utils`의 `retry()`와 `CircuitBreaker`를 사용하세요. 자세한 내용은 [복원력](../resilience/overview.md)을 참고하세요.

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

이제 대시보드에서 "클라이언트 오류"와 "서버 오류"를 구분하여 표시할 수 있습니다. 전자는 대개 클라이언트 버그인 반면, 후자는 일반적으로 서버 측에 문제가 발생했음을 나타냅니다.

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

- **`instanceof Error`를 기준으로 재시도하기.** 프로그래밍 버그(다시 실패함)와 유효성 검사 오류(결과가 바뀌지 않음)를 포함한 모든 오류를 포착합니다. 재시도하기 전에 먼저 분류하세요.
- **오류 메시지 문자열 매칭하기.** 변경에 취약합니다. 다국어 지원(i18n)이나 라이브러리 업그레이드 등으로 메시지가 변경되면 분류 로직이 조용히 깨집니다. 오류 코드를 사용하세요.
- **`500 INTERNAL_ERROR`를 무조건 재시도하기.** `isRetryableError(500)`이 `true`를 반환하므로(재시도 가능한 집합은 `408, 429, 500, 502, 503, 504, 507, 511`), 멱등성(idempotency)이 없는 호출을 재시도하거나 500 오류가 일시적인 인프라 장애가 아니라 애플리케이션 버그를 나타내는 경우에는 조건자(predicate)에서 `ErrorCode.INTERNAL_ERROR`를 명시적으로 제외하세요.

→ [오류 개요](./overview.md)로 돌아가기.
