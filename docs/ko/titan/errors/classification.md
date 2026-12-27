---
sidebar_position: 4
id: "ko/titan/errors/classification"
slug: "/ko/docs/titan/errors/classification"
title: "오류 분류"
description: "텔레메트리, 재시도 및 알림 결정을 위해 오류를 범주화합니다."
locale: "ko"
canonicalId: "titan/errors/classification"
canonicalSha256: "b8c8d82a51ce02d2"
---

# 오류 분류 {#error-classification}

실패의 종류에 따라 다른 대응이 필요합니다. 404는 500이 아니며, 타임아웃은 인증 실패가 아닙니다. Titan은 두 곳에서 분류기(classifier) 헬퍼를 제공합니다.

## `ErrorCode` 기반 분류 {#errorcode-driven-classification}

가장 빠른 분류 방식은 오류 코드 자체를 사용하는 것입니다. 알려진 `ErrorCode`에 대해 다음과 같이 사용할 수 있습니다.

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

이 헬퍼들은 코드만으로 동작하므로 전체 오류 인스턴스가 필요하지 않습니다. 코드만 가지고 있는 미들웨어나 텔레메트리에서 유용합니다.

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

`ErrorCode`를 `ErrorCategory`로 매핑하는 것은 구현체의 책임(`getErrorCategory(code)`)이며, 열거형은 이를 표현하는 어휘 역할을 합니다.

## `isOperationalError(error)` — 재시도 결정용 {#isoperationalerrorerror--for-retry-decisions}

운영 오류(operational error)는 프로그래밍 버그와 달리 외부 시스템(네트워크, 디스크, 데이터베이스, 서드파티 API)에 의해 발생하는 오류를 의미합니다. 이러한 오류는 일반적으로 재시도가 가능합니다.

```typescript
import { isOperationalError } from '@omnitron-dev/titan/utils';

if (isOperationalError(e)) {
  // Retry, log, alert as transient.
} else {
  // Programming error — log with full stack and fix the bug.
}
```

분류기는 다음을 인식합니다.

- 운영 집합에 포함된 Postgres `SQLSTATE` 코드(연결 실패, 타임아웃, 직렬화 등).
- 네트워크 오류 코드(`ECONNREFUSED`, `ETIMEDOUT`, `EHOSTUNREACH`, `ENETUNREACH` 등).
- 재시도 힌트가 포함된 특정 프레임워크 오류.

`createOperationalErrorRecorder`를 사용하여 운영 오류 집합을 확장할 수 있습니다. 자세한 내용은 `utils/error-classification.ts`의 소스를 참조하십시오.

## 함께 사용하기 {#putting-it-together}

일반적인 재시도 / 텔레메트리 패턴입니다.

```typescript
import { isOperationalError } from '@omnitron-dev/titan/utils';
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
      await sleep(computeBackoff({ attempt, baseMs: 100, maxMs: 5_000 }));
    }
  }
  throw lastError;
}
```

즉시 사용할 수 있는 복원력 기능은 `@omnitron-dev/titan/utils/resilience.ts`의 `retry()`와 `CircuitBreaker`를 사용하십시오. 자세한 내용은 [복원력](../resilience/overview.md)을 참조하십시오.

## 텔레메트리 분할 {#telemetry-partitioning}

```typescript
catch (e) {
  const code =
    e instanceof TitanError ? e.code : ErrorCode.INTERNAL_ERROR;
  metrics.counter('rpc.errors', {
    code:    String(code),
    category: getErrorCategory(code),
  }).inc();
  throw e;
}
```

이제 대시보드에서 "클라이언트 오류"와 "서버 오류"를 구분하여 표시할 수 있습니다. 전자는 대개 클라이언트 버그이며, 후자는 대개 서비스 측의 문제를 나타냅니다.

## 알림 정책 {#alerting-policy}

```typescript
app.on(ApplicationEvent.Error, ({ error }) => {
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

- **`instanceof Error`를 기준으로 재시도하는 경우.** 다시 실패할 프로그래밍 버그와 값이 바뀌지 않는 유효성 검사 오류까지 포함해 모든 오류를 포착합니다. 재시도 전에 반드시 분류하십시오.
- **오류 메시지를 문자열 매칭하는 경우.** 매우 취약합니다. 메시지(다국어 지원, 라이브러리 업그레이드 등)가 변경되면 분류가 조용히 깨집니다. 코드를 사용하십시오.
- **모든 5xx를 일시적 오류로 취급하는 경우.** 500은 대개 일시적 실패가 아니라 버그입니다. 재시도가 필요한 코드를 구체적으로 지정하십시오(`isRetryableError(code)`가 안전한 기본값입니다).

→ [오류 개요](./overview.md)로 돌아가기.
