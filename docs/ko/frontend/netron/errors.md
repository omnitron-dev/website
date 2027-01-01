---
sidebar_position: 9
id: "ko/frontend/netron/errors"
slug: "/ko/docs/frontend/netron/errors"
title: "오류 처리"
description: "네트워크를 통한 타입 지정 오류, 재시도 분류, 복구 패턴."
locale: "ko"
canonicalId: "frontend/netron/errors"
canonicalSha256: "7a62a57e6b259680"
---

# 오류 처리 {#error-handling}

원격 실패는 `TitanError`와 안정적인 숫자 `code`를 사용합니다. 바이너리 RPC는 등록된 생성자를 복원할 수 있지만, HTTP 클라이언트는 원래의 서버 측 하위 클래스를 보장하지 않습니다. 생성자 이름이나 메시지가 아니라 `code`를 기준으로 분기하세요.

## TitanError {#titanerror}

`TitanError`와 `ErrorCode`는 패키지 루트가 아닌 `/errors` 하위 경로에서 제공됩니다. 루트는 클라이언트 자체에서 발생하는 전송 계층 오류(`NetronError`, `ConnectionError`, `TimeoutError`, …)를 내보내며, `/errors`는 `ErrorCode`, `Errors` 팩토리, `toTitanError` 등 서버가 전송한 오류 요소를 제공합니다.

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/netron-browser/errors';

try {
  await users.findById('missing');
} catch (e) {
  if (!(e instanceof TitanError)) throw e;

  switch (e.code) {
    case ErrorCode.NOT_FOUND:         return null;
    case ErrorCode.UNAUTHORIZED:      return reauth();
    case ErrorCode.FORBIDDEN:         return showAccessDenied();
    case ErrorCode.TOO_MANY_REQUESTS: return scheduleRetry(e);
    case ErrorCode.VALIDATION_ERROR:  return showFieldErrors(e.details?.errors);
    case ErrorCode.SERVICE_UNAVAILABLE: return showOutage();
    case ErrorCode.REQUEST_TIMEOUT:   return showTimeout();
    default:                          throw e;
  }
}
```

전체 `ErrorCode` 열거형은 HTTP 상태 코드를 그대로 반영합니다. 전체 레퍼런스는 [Titan / 오류 카탈로그](../../titan/modules/errors-catalog.mdx)를 참조하세요.

## HTTP 오류 계약 {#http-error-contract}

Node 및 브라우저 HTTP 클라이언트는 `netron-protocol`의 디코더(`decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs`)를 공유합니다. 피어, 연결 및 요청별 힌트 경로는 숫자 코드, 10진수 코드 문자열, 그리고 `FORBIDDEN`과 같은 공유 심볼릭 코드를 보존합니다. 애플리케이션별 심볼은 `details.errorCode`에 유지되며, 숫자 카테고리는 HTTP 상태에서 결정됩니다. `TitanError.responseStatus`는 매핑된 `httpStatus`와 별도로 실제 HTTP 전송 상태를 기록합니다(HTTP 503 페이로드 내부의 속도 제한 코드가 실행 전 429 거부로 위장할 수 없도록 RPC 와이어 엔벨로프에서는 생략됩니다). HTTP `429` 및 `503` 응답에서 `decodeHttpError`는 `parseRetryAfterMs`를 통해 `Retry-After`를 파싱하고 더 긴 기간을 `details.retryAfter`에 병합합니다. `retryDelayFloorMs(error)`는 결합된 밀리초 하한값을 계산하며(재시도 호출자가 즉시 타이머를 예약하지 않도록 잘못된 값이나 음수 값에 대해서는 `Infinity`를 반환), `TitanError.getRetryStrategy()`는 `2_147_483_647` ms를 초과하는 지연을 거부합니다. 또한 `HttpClient`는 `@omnitron-dev/netron-browser` 및 `/client`에서 `HttpRefusalError`를 내보내며, 선택적 `retryAfterMs`가 포함된 상관되지 않은 HTTP `429`/`503` 게이트웨이 거부(`id`/`data`/`result`가 없는 `{ success: false, error }`)를 허용하고 혼합된 RPC 엔벨로프는 `InvalidResponseError`로 엄격하게 거부합니다.
잘못된 형식의 코드는 `NaN`이나 성공 상태가 아니라 실패 카테고리로 폴백됩니다.
인증 및 속도 제한 실패를 포함하여, 진단을 위해 `X-Request-Id`, `X-Correlation-Id`, `X-Trace-Id`, `X-Span-Id`는 오류 객체에 그대로 유지됩니다.

권한 거부는 403으로, 권한(authority) 장애는 503으로 유지됩니다. 이 구분은 운영자에게 표시되는 메시지와 에이전트가 내릴 수 있는 결정을 모두 제어합니다. 거부된 뮤테이션을 반복하거나 타임아웃을 취소의 증거로 해석하지 마세요. 요청 데드라인에는 헤더 수신뿐만 아니라 본문 읽기도 포함되며, 만료된 하나의 요청이 같은 연결의 다른 요청을 취소하지는 않습니다.

## 전송 계층 오류 {#transport-level-errors}

서버의 `TitanError` 시스템에서 발생하지 않은 오류는 다음과 같습니다:

| Class | When | Recoverable? |
| ----- | ---- | :----------: |
| `NetworkError` | DNS 실패, 연결 거부, 브라우저 오프라인 | ✓ (대체로 가능) |
| `TimeoutError` | 요청이 `timeout`을 초과함 | ⚠ (경우에 따라 다름) |
| `ConnectionError` | WS 업그레이드 실패, HTTP 인증서 유효하지 않음 | ✗ |
| `TransportError` | 일반적인 전송 계층 실패 | ⚠ |

이 오류들은 다른 Netron 오류 클래스(`NetronError`, `ProtocolError`, `ServiceError`, `MethodNotFoundError`, `InvalidArgumentsError`, `SerializationError`)와 함께 패키지 루트에서 내보내집니다.

> `CircuitOpenError` 클래스는 **존재하지 않습니다**. 플루언트 HTTP 인터페이스의 서킷 브레이커가 열려 있을 때는 `code: ErrorCode.SERVICE_UNAVAILABLE`(메시지 `"Circuit breaker is open"`)인 `TitanError`를 던집니다. 클래스가 아니라 코드를 확인하세요.

```typescript
import { NetworkError, TimeoutError, ConnectionError }
  from '@omnitron-dev/netron-browser';
import { TitanError, ErrorCode } from '@omnitron-dev/netron-browser/errors';

try {
  await users.findById(id);
} catch (e) {
  if (e instanceof NetworkError) {
    return showOfflineBanner();
  }
  if (e instanceof TimeoutError) {
    return showSlowNetworkWarning();
  }
  // Circuit breaker open (fluent HTTP interface):
  if (e instanceof TitanError && e.code === ErrorCode.SERVICE_UNAVAILABLE) {
    return showServiceUnavailable();
  }
  throw e;
}
```

## `useQuery` / `useMutation`에서의 오류 {#errors-in-usequery--usemutation}

오류는 `error` 속성에 전달됩니다:

```tsx
const { data, error, isError } = users.getUser.useQuery([id]);

if (isError) {
  if (error instanceof TitanError && error.code === ErrorCode.NOT_FOUND) {
    return <NotFoundCard />;
  }
  return <ErrorCard error={error} onRetry={() => refetch()} />;
}
```

뮤테이션의 경우:

```tsx
const invite = users.invite.useMutation({
  onError: (error) => {
    if (error instanceof TitanError && error.code === ErrorCode.VALIDATION_ERROR) {
      for (const fieldErr of error.details?.errors ?? []) {
        form.setError(fieldErr.path, { type: 'server', message: fieldErr.message });
      }
    } else {
      toast.error('Could not send invite');
    }
  },
});
```

## 서버 측 유효성 검사 오류 {#server-side-validation-errors}

서버의 `@Validate({ input: schema })`가 입력을 거부하면 오류에 필드 수준 세부 정보가 포함됩니다:

```typescript
{
  code: ErrorCode.VALIDATION_ERROR,
  message: 'Validation failed',
  details: {
    errors: [
      { path: 'email',    message: 'Invalid email format',  expected: 'email', received: 'foo' },
      { path: 'password', message: 'Must be ≥ 8 characters' },
    ],
  },
}
```

이를 폼 필드에 매핑합니다:

```tsx
catch (e) {
  if (e instanceof TitanError && e.code === ErrorCode.VALIDATION_ERROR) {
    for (const err of e.details?.errors ?? []) {
      form.setError(err.path as any, { type: 'server', message: err.message });
    }
    return;
  }
  form.setError('root', { message: 'Something went wrong' });
}
```

오류는 클라이언트 측 오류와 정확히 동일하게 일치하는 `<Field>` 아래에 표시되며, 별도의 UI 경로가 필요하지 않습니다.

## 재시도 분류 {#retry-classification}

플루언트 HTTP 인터페이스의 재시도(`.retry({ ... })`를 통한 `RetryOptions`)는 요청이 서버에 도달하지 않았음이 입증된 경우와 서버에서 처리되었을 가능성이 있는 *모호한(ambiguous)* 실패를 구분하는 기본 `shouldRetry`를 제공합니다. 뮤테이션이 조용히 재실행되는 것을 방지하기 위해, 모호한 실패는 **호출을 `idempotent: true`로 표시한 경우에만** 재시도됩니다:

| Failure | Retried by default? | Why |
| ------- | :-----------------: | --- |
| 연결 거부 / DNS / 연결 불가 | ✓ | 요청이 서버에 도달하지 않았음이 입증됨 |
| `429 TOO_MANY_REQUESTS` | `idempotent`인 경우에만 | 핸들러나 호출 후 훅이 쓰기를 커밋한 뒤 `429`를 반환할 수 있음; `Retry-After` 준수(`retryDelayFloorMs`) |
| 연결 재설정 / 타임아웃 | `idempotent`인 경우에만 | 모호함 — 이미 처리되었을 수 있음 |
| `5xx` (서버) / `408` | `idempotent`인 경우에만 | 모호함 |
| `SERVICE_UNAVAILABLE` / `REQUEST_TIMEOUT` / `INTERNAL_ERROR` | `idempotent`인 경우에만 | 모호함 |
| 기타 `4xx` (`400`/`403`/`404`/`409`/`422`) | ✗ | 결정적인 클라이언트 오류 — 재시도해도 결과가 바뀌지 않음 |
| `TypeError` / `ReferenceError` | ✗ | 프로그래밍 버그 |
| `401 UNAUTHORIZED` | 특수 처리 | 인증 오류 미들웨어가 토큰을 갱신하고 한 번 재호출함(재시도와 별개) |

재시도 분류 시 전송 `responseStatus`(존재하는 경우)가 디코딩된 오류 코드보다 우선하며, `maxDelay` 또는 `2_147_483_647` ms를 초과하는 `Retry-After` 지연은 무기한 대기하지 않고 즉시 거부됩니다.

사용자 정의 `shouldRetry`는 기본 게이트를 완전히 재정의하며, 결정 권한을 직접 가집니다(시그니처 `(error, attempt) => boolean | Promise<boolean>`):

```typescript
const users = await peer.queryFluentInterface<UserService>('users@1.0.0');

await users
  .retry({
    attempts: 3,
    shouldRetry: (error, attempt) => {
      // Cap retries on timeout (it may have succeeded server-side):
      if (error instanceof TimeoutError && attempt >= 2) return false;
      // Retry network failures and 5xx:
      return error instanceof NetworkError ||
             (error instanceof TitanError && error.code >= 500);
    },
  })
  .api.findById(id);
```

## 서킷 브레이커 통합 {#circuit-breaker-integration}

서킷 브레이커는 미들웨어가 **아니며**, `CircuitBreakerOptions`로 구성된 `RetryManager`(플루언트 HTTP 인터페이스)에 존재합니다:

```typescript
import { RetryManager } from '@omnitron-dev/netron-browser';

const retryManager = new RetryManager({
  circuitBreaker: {
    threshold:    5,         // open after 5 failures…
    windowTime:   10_000,    // …within a 10s window
    cooldownTime: 30_000,    // try half-open after 30s
  },
});

peer.setRetryManager(retryManager);

const users = await peer.queryFluentInterface<UserService>('users@1.0.0');
await users.retry({ attempts: 3 }).api.findById(id);
```

브레이커는 **각 시도 전에** 확인됩니다. 열려 있는 동안에는 요청을 시도하지 않고 빠르게 실패하며, `RetryManager`가 `code: ErrorCode.SERVICE_UNAVAILABLE`(메시지 `"Circuit breaker is open"`)인 `TitanError`를 던집니다. `cooldownTime` 이후 프로브가 한 번 실행되며, 성공하면 브레이커가 닫힙니다. `CircuitOpenError` 클래스는 없으므로 코드로 일치 여부를 확인하세요.

## 오류 UI 패턴 {#error-ui-patterns}

### 인라인 폼 오류 (뮤테이션) {#inline-form-errors-mutations}

`FormAlert`는 메시지를 **children**으로 받으며, `error` prop은 존재하지 않습니다. 이 차이는 겉보기보다 훨씬 중요합니다. 이 컴포넌트는 마운트 해제되는 대신 빈 children 상태로 렌더링되어(조건부 슬롯으로 인한 레이아웃 시프트 방지) `role="alert"`, `aria-live="assertive"`, `aria-atomic="true"`로 스스로를 알립니다. 따라서 존재하지 않는 prop에 오류 객체를 전달하면 스크린 리더가 빈 알림으로 읽게 되어 실패가 발생했음에도 아무런 안내가 나오지 않게 됩니다.

```tsx
<form>
  {form.formState.errors.root && (
    <FormAlert title="Couldn't sign in">
      {form.formState.errors.root.message}
    </FormAlert>
  )}
  <Field name="email" />
  <Field name="password" />
</form>
```

### 페이지 수준 오류 (쿼리 실패) {#page-level-error-query-failure}

```tsx
if (error instanceof TitanError && error.code === ErrorCode.NOT_FOUND) {
  return <EmptyContent
    illustration="error-404"
    title="Not found"
    description="The thing you're looking for doesn't exist."
    action={<Button onClick={() => navigate('/')}>Home</Button>}
  />;
}

if (error) {
  return <EmptyContent
    illustration="error-500"
    title="Something broke"
    description={error.message}
    action={<Button onClick={() => refetch()}>Try again</Button>}
  />;
}
```

### 토스트 (백그라운드 실패) {#toast-background-failure}

```tsx
const save = useMutation({
  onError: (error) => {
    toast.error(`Save failed: ${error instanceof TitanError ? error.message : 'unknown'}`);
  },
});
```

**백그라운드 이벤트**(자동 저장 실패, 웹훅 오류)에는 토스트를, 기본 콘텐츠에는 페이지 수준 카드를, 폼 제출에는 인라인 알림을 사용하세요.

## 오류 바운더리 {#error-boundaries}

동기적 렌더링 오류의 경우(적절한 데이터 페칭을 사용하면 드물게 발생):

```tsx
import Button from '@mui/material/Button';
import { EmptyContent, ErrorBoundary } from '@omnitron-dev/prism';

<ErrorBoundary
  fallback={({ error, resetErrorBoundary }) => (
    <EmptyContent
      title="Something broke"
      description={error.message}
      action={<Button onClick={resetErrorBoundary}>Reload section</Button>}
    />
  )}
  onError={(error, info) => recordRenderFailure(error, info)}
>
  <SuspectComponent />
</ErrorBoundary>
```

바운더리는 **렌더링 시점**의 오류만 포착합니다. 비동기 실패는 표준 `useQuery` `error` 흐름을 따릅니다.

## 전역 오류 처리 {#global-error-handling}

```typescript
client.on('error', (error, ctx) => {
  if (error instanceof TitanError && error.code === ErrorCode.UNAUTHORIZED) {
    auth.clearAuth();
    navigate('/sign-in');
    return;
  }
  reportToSentry(error, { service: ctx.service, method: ctx.method });
});
```

컨텍스트가 더 풍부한 호출 지점에서 대부분의 오류를 처리해야 하므로, 전역 처리는 꼭 필요한 경우에만 사용하세요.

## Sentry로 보고하기 {#reporting-to-sentry}

```typescript
import {
  type MiddlewareFunction,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser';

const sentryMiddleware: MiddlewareFunction = async (ctx, next) => {
  Sentry.withScope((scope) => {
    scope.setTag('rpc.service', ctx.service);
    scope.setTag('rpc.method',  ctx.method);
    scope.setContext('rpc',     { args: ctx.args });
    Sentry.captureException(ctx.error);   // populated in the error stage
  });
  await next();        // re-throw
};

// Register on the error stage:
client.use(sentryMiddleware, { name: 'sentry', priority: 200 }, MiddlewareStage.ERROR);
```

노이즈를 필터링하세요. `NOT_FOUND`나 `UNAUTHORIZED`는 버그가 아니므로 보고하지 마세요.

## 안티패턴 {#anti-patterns}

- **`Error`를 포괄적으로 catch하기.** 타입이 지정된 식별 정보를 잃게 됩니다. 항상 `instanceof TitanError`를 확인하세요.
- **모든 오류를 "문제가 발생했습니다"로 매핑하기.** 사용자가 취할 수 있는 조치 정보를 얻지 못합니다. `code`를 확인하고 그에 맞게 분기하세요.
- **`4xx`에서 재시도하기.** 도움이 되지 않으며 사용자의 인내심만 소진시킵니다.
- **클라이언트 측에서 전체 `TitanError` 세부 정보 로깅하기.** 서버 세부 정보에는 민감한 정보가 포함될 수 있으므로 `code` + `message`만 로깅하세요.
- **등록하지 않고 사용자 정의 오류 클래스 던지기.** 와이어 형식은 수신자가 알고 있는 클래스만 보존합니다. 앱 전용 오류의 경우 `TitanError`를 확장하고 양쪽에서 동일한 정의를 임포트하도록 하세요.
- **`useQuery`에 대한 오류 UI 누락.** 백엔드 실패 시 사용자에게 무한 스피너가 표시됩니다. 항상 `isError`를 처리하세요.

## 모범 사례 {#best-practices}

- **`message`가 아니라 `code`로 분기하세요.** 메시지는 사람이 읽기 위한 것이고, 코드는 안정적입니다.
- **필드 수준 오류는 필드 옆에**, 폼 수준 오류는 폼 위에, 일시적/백그라운드 오류는 토스트에 표시하세요.
- **전역 보고를 위해 `sentryMiddleware`를 한 번만 연결하고**, UI 처리는 호출 지점에 맡기세요.
- **재시도와 서킷 브레이커를 함께 사용하세요.** 재시도가 불안정한 백엔드의 실패 부하를 증폭시키지 않도록 `circuitBreaker`로 `RetryManager`를 구성하세요.
- **멱등성 호출에는 `idempotent: true`를 표시하세요.** 기본 플루언트 재시도는 멱등성 호출에 대해서만 모호한 실패(`429`, `5xx`, `408`, 재설정, 타임아웃)를 재시도하므로 뮤테이션이 안전하게 보호됩니다.
- **`TOO_MANY_REQUESTS`에서 `Retry-After`를 준수하세요.** 플루언트 `RetryManager`는 이를 자동으로 읽지만, 직접 재시도 루프를 작성하는 경우에는 수동으로 처리해야 합니다.

## 참고 항목 {#see-also}

- [Titan / 오류 카탈로그](../../titan/modules/errors-catalog.mdx) — 전체 서버 측 오류 레퍼런스
- [브라우저 클라이언트 / 플루언트 HTTP 인터페이스](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — 플루언트 재시도 및 서킷 브레이킹
- [미들웨어 / 미들웨어가 아닌 것](./middleware.md#not-middleware) — 재시도/캐시/서킷 브레이킹이 미들웨어가 아닌 이유
- [인증 / 401 처리](./auth.md#auto-refresh-flow)
