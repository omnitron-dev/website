---
sidebar_position: 5
id: "ko/frontend/netron/middleware"
slug: "/ko/docs/frontend/netron/middleware"
title: "미들웨어"
description: "3단계 미들웨어 파이프라인, 내장 미들웨어 및 커스텀 미들웨어."
locale: "ko"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "924548cf75b1793b"
---

# 미들웨어 {#middleware}

미들웨어 파이프라인은 인증, 로깅, 타이밍 측정, 오류 변환, CSRF, 커스텀 훅 등 모든 RPC 호출을 감싸며 실행됩니다. 각 단계는 3단계로 나뉘며, 단계 내에서는 우선순위에 따라 실행됩니다.

`@omnitron-dev/netron-browser`의 미들웨어는 **`MiddlewareFunction`을 반환하는 팩토리 함수**이며, 미들웨어 클래스는 제공되지 않습니다. 미들웨어는 `HttpClient` 또는 `WebSocketClient`에 등록합니다(`NetronClient`에는 등록할 수 없습니다 — [미들웨어 등록하기](#registering-middleware) 참고).

## 3단계 파이프라인 {#three-stage-pipeline}

```mermaid
flowchart LR
  Inv["client.invoke(...)"] --> Pre[pre-request stage]
  Pre --> Send[transport.send]
  Send -- ok --> Post[post-response stage]
  Send -- throws --> Err[error stage]
  Post --> Out[return value]
  Err --> Out
```

| 단계 | 상수 | 실행 시점 | 주요 용도 |
| ----- | -------- | ---- | ------------ |
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | 전송(transport) 호출 전 | 인증 헤더 첨부, CSRF 토큰 첨부, 타이밍 측정 시작 |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | 전송 호출 성공 후 | 응답 로깅/측정, 응답 헤더 읽기 |
| `error` | `MiddlewareStage.ERROR` | 전송에서 예외 발생 후 | 토큰 갱신 및 재시도(인증), 오류 변환 |

같은 단계 내에서는 `priority` 값이 낮을수록 먼저 실행됩니다(기본값 `100`). `error` 단계에서는 등록한 오류 미들웨어가 실행되며, HTTP 전송에서 미들웨어가 인증 재시도를 알리면 요청이 정확히 **한 번** 다시 전송됩니다([`createAuthErrorMiddleware`](#createautherrormiddleware) 참고).

> 재시도, 캐싱, 서킷 브레이킹은 이 패키지에서 미들웨어가 **아닙니다** — [미들웨어가 아닌 기능](#not-middleware)을 참고하세요.

## 미들웨어 형태 {#middleware-shape}

미들웨어는 `(ctx, next) => …` 형태의 일반 함수입니다. 체인의 나머지 부분을 실행하려면 `await next()`를 호출하세요.

```typescript
import type {
  MiddlewareFunction,
  ClientMiddlewareContext,
} from '@omnitron-dev/netron-browser';

// type MiddlewareFunction =
//   (ctx: ClientMiddlewareContext, next: () => Promise<void>)
//     => Promise<void> | void;

const myMiddleware: MiddlewareFunction = async (ctx, next) => {
  // ...before
  await next();
  // ...after
};
```

컨텍스트(`ClientMiddlewareContext`):

```typescript
interface ClientMiddlewareContext {
  service: string;
  method: string;
  args: any[];

  request?: {
    headers?: Record<string, string>;
    timeout?: number;
    metadata?: Record<string, any>;
    credentials?: RequestCredentials; // cookie/hybrid mode → 'include'
  };

  response?: {
    data?: any;
    headers?: Record<string, string>;
    metadata?: Record<string, any>;
  };

  error?: Error;                       // populated in the error stage

  timing: {
    start: number;
    end?: number;
    middlewareTimes: Map<string, number>;
  };

  metadata: Map<string, any>;          // shared state across middleware
  skipRemaining?: boolean;             // set to short-circuit the chain
  transport: 'http' | 'websocket';
}
```

미들웨어별 설정(`MiddlewareConfig`, `name`을 제외한 모든 속성은 선택 사항):

```typescript
interface MiddlewareConfig {
  name: string;                                       // for metrics/debug
  priority?: number;                                  // default 100; lower runs first
  condition?: (ctx: ClientMiddlewareContext) => boolean;
  onError?: (error: Error, ctx: ClientMiddlewareContext) => void;
  services?: string[] | RegExp;                       // restrict to services
  methods?: string[] | RegExp;                        // restrict to methods
}
```

## 미들웨어 등록하기 {#registering-middleware}

`client.use(middleware, config?, stage?)`는 미들웨어를 등록하고 체이닝이 가능하도록 `this`를 반환합니다. `HttpClient`와 `WebSocketClient`에서 사용할 수 있으며, `stage`의 기본값은 `MiddlewareStage.PRE_REQUEST`입니다.

```typescript
import { HttpClient } from '@omnitron-dev/netron-browser/client';
import {
  createAuthMiddleware,
  createLoggingMiddleware,
  StorageTokenProvider,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser';

const client = new HttpClient({ url: 'https://api.example.com' });

client
  .use(createAuthMiddleware({
    tokenProvider: new StorageTokenProvider(localStorage, 'token'),
  }))
  .use(createLoggingMiddleware({ logRequestPayload: true }));
```

또는 미리 파이프라인을 구성해 전달할 수도 있습니다. `middleware` 옵션은 **배열이 아니라 단일** `IMiddlewareManager`(`MiddlewarePipeline` 인스턴스)를 받습니다.

```typescript
import {
  MiddlewarePipeline,
  createLoggingMiddleware,
  createTimingMiddleware,
} from '@omnitron-dev/netron-browser';

const pipeline = new MiddlewarePipeline();
pipeline.use(createLoggingMiddleware());
pipeline.use(createTimingMiddleware());

const client = new HttpClient({
  url: 'https://api.example.com',
  middleware: pipeline,
});
```

**`createClient()` / `NetronClient`에는 미들웨어 옵션이 없습니다.** 고수준 API인 `createClient()` / `NetronClient`는 미들웨어 옵션을 노출하지 **않습니다**. 미들웨어를 등록하려면 `HttpClient` 또는 `WebSocketClient`를 직접 생성하고 `.use(...)`(또는 위의 `middleware` 파이프라인 옵션)를 사용하세요.

## 내장 미들웨어 {#built-in-middleware}

대부분의 팩토리 함수는 패키지 루트(`@omnitron-dev/netron-browser`)에서 가져올 수 있습니다. 두 개의 인증 **오류** 헬퍼는 `/middleware` 하위 경로에만 존재하며, 해당 위치에 별도로 표기되어 있습니다.

### `createAuthMiddleware` {#createauthmiddleware}

**pre-request** 단계에서 나가는 요청에 인증 토큰을 첨부합니다. `tokenProvider`는 필수이며, 나머지 옵션은 모두 선택 사항입니다. T#176 쿠키 모드를 위해 `transport` 전략(bearer / cookie / hybrid)을 전달할 수 있으며, 생략하면 레거시 `headerName` / `tokenPrefix` 옵션으로부터 bearer 전송 전략이 자동으로 생성됩니다.

```typescript
import {
  createAuthMiddleware,
  StorageTokenProvider,
  SimpleTokenProvider,
} from '@omnitron-dev/netron-browser';

client.use(createAuthMiddleware({
  tokenProvider: new StorageTokenProvider(localStorage, 'access_token'),
  // headerName:  'Authorization',  // default
  // tokenPrefix: 'Bearer ',        // default
  skipServices: ['public'],
  skipMethods:  ['auth@1.0.0.signin'],
}));
```

| 옵션 | 기본값 | 비고 |
| ------ | ------- | ----- |
| `tokenProvider` | — | **필수.** `{ getToken(): string \| null \| Promise<string \| null>; getTokenType?(): string }` |
| `transport` | bearer (자동 생성) | `IClientTokenTransport` 전략; cookie/hybrid 모드는 `credentials: 'include'` 설정 |
| `headerName` | `'Authorization'` | 레거시 bearer 전용; `transport`가 제공되면 무시됨 |
| `tokenPrefix` | `'Bearer '` | 레거시 bearer 전용; `transport`가 제공되면 무시됨 |
| `skipServices` | `[]` | 건너뛸 서비스 이름 목록 |
| `skipMethods` | `[]` | 건너뛸 `service.method` 쌍 목록 |

토큰 프로바이더 헬퍼:

- `SimpleTokenProvider(token | () => string | null)` — 정적 문자열 또는 getter 함수를 감쌉니다.
- `StorageTokenProvider(storage, key)` — `localStorage` / `sessionStorage`에서 토큰을 읽습니다.

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> **`/middleware` 하위 경로**(`@omnitron-dev/netron-browser/middleware`)에서 가져오세요. 이 두 헬퍼는 패키지 루트에서 다시 내보내지 않습니다.

인증 실패를 처리하는 **error** 단계 미들웨어입니다. 401 응답 시 `AuthenticationClient`를 통해 토큰을 갱신하고 재시도를 알리며(HTTP 전송이 한 번 다시 요청함), 403 및 429 응답은 콜백을 통해 전달합니다. `ERROR` 단계에 등록하세요.

```typescript
import { AuthenticationClient } from '@omnitron-dev/netron-browser';
import {
  createAuthErrorMiddleware,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser/middleware';

const authClient = new AuthenticationClient({ autoRefresh: true });

client.use(
  createAuthErrorMiddleware({
    authClient,
    onSessionExpired: () => { window.location.href = '/login'; },
    onAccessDenied:   (details) => showNotification(details),
    onRateLimited:    (retryAfter) => warn(`Retry after ${retryAfter}s`),
    maxRetries: 1,
  }),
  { name: 'auth-error-handler', priority: 10 },
  MiddlewareStage.ERROR,
);
```

| 옵션 | 기본값 | 비고 |
| ------ | ------- | ----- |
| `authClient` | — | **필수.** 토큰 갱신에 사용되는 `AuthenticationClient` |
| `onSessionExpired` | — | 401 응답 후 토큰 갱신에 실패했을 때 호출 |
| `onAccessDenied` | — | 403 응답 시 `{ service, method, userId?, requiredPermissions?, details? }`와 함께 호출 |
| `onRateLimited` | — | 429 응답 시 `retryAfter`(초)와 함께 호출 |
| `maxRetries` | `1` | 최대 토큰 갱신 및 재시도 횟수 |
| `retryStatusCodes` | `[401]` | 갱신+재시도를 트리거할 상태 코드 |
| `emitEvents` | `true` | 인증 클라이언트에서 이벤트 발생 여부 |

단축 함수도 제공됩니다:

```typescript
import { createSimpleAuthErrorMiddleware } from '@omnitron-dev/netron-browser/middleware';

client.use(
  createSimpleAuthErrorMiddleware(authClient, {
    onSessionExpired: () => { window.location.href = '/login'; },
  }),
  undefined,
  MiddlewareStage.ERROR,
);
```

`/middleware` 하위 경로에서는 오류 분류 헬퍼인 `isAuthError(error)`와 `isRateLimitError(error)`, 그리고 `emitEvents: true`일 때 발생하는 이벤트 이름 상수인 `AuthErrorEvents`도 함께 내보냅니다.

### `createLoggingMiddleware` {#createloggingmiddleware}

요청, 응답 및 오류를 로깅합니다. `next()`를 감싸며 세 단계 모두에서 동작합니다.

```typescript
import {
  createLoggingMiddleware,
  ConsoleLogger,
} from '@omnitron-dev/netron-browser';

client.use(createLoggingMiddleware({
  logger: new ConsoleLogger('[netron]'),
  logRequestPayload:  true,
  logResponsePayload: false,
}));
```

| 옵션 | 기본값 | 비고 |
| ------ | ------- | ----- |
| `logger` | `new ConsoleLogger()` | 임의의 `Logger` (`debug`/`info`/`warn`/`error`) |
| `requestLogLevel` | `'info'` | `LogLevel` |
| `responseLogLevel` | `'info'` | `LogLevel` |
| `errorLogLevel` | `'error'` | `LogLevel` |
| `logRequestPayload` | `false` | `ctx.args` 포함 여부 — 프로덕션에서는 비활성화 권장 |
| `logResponsePayload` | `false` | `ctx.response.data` 포함 여부 |
| `skipServices` / `skipMethods` | `[]` | 건너뛸 목록 |

`Logger` 인터페이스, `ConsoleLogger` 클래스, `LogLevel` 타입도 함께 내보내집니다.

### `createTimingMiddleware` {#createtimingmiddleware}

`performance` API를 사용해 호출 소요 시간을 측정하고 수집기에 기록하며, 느린 호출을 감지할 수 있습니다.

```typescript
import {
  createTimingMiddleware,
  InMemoryMetricsCollector,
} from '@omnitron-dev/netron-browser';

const collector = new InMemoryMetricsCollector(1000);

client.use(createTimingMiddleware({
  collector,
  slowThreshold: 1000,
  onSlowRequest: (m) => console.warn('slow', m.service, m.method, m.duration),
  onMeasure:     (m) => analytics.record(m),
}));

collector.getAverageDuration('users', 'findById');
collector.getSlowestCalls(10);
```

| 옵션 | 기본값 | 비고 |
| ------ | ------- | ----- |
| `collector` | — | `MetricsCollector`; `InMemoryMetricsCollector` 기본 제공 |
| `onMeasure` | — | 호출마다 실행되는 `(metrics: PerformanceMetrics) => void` |
| `slowThreshold` | — | 느린 호출 콜백을 트리거할 임계값(ms) |
| `onSlowRequest` | console.warn | `duration > slowThreshold`일 때 호출 |
| `skipServices` / `skipMethods` | `[]` | 건너뛸 목록 |

`MetricsCollector` / `PerformanceMetrics` 타입과 `InMemoryMetricsCollector`도 패키지 루트에서 함께 내보내집니다. 생성된 `performance.measure` 항목을 관찰하기 위한 `createPerformanceObserver(cb)`도 제공되며, 이 함수는 패키지 루트가 아닌 `/middleware` 하위 경로(`@omnitron-dev/netron-browser/middleware`)에서만 내보내집니다.

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

발생한 오류를 일관된 `NormalizedError` 형태로 정규화하고, (선택적으로) 오류 코드를 사용자 친화적 메시지로 매핑하는 **error** 단계 미들웨어입니다.

```typescript
import {
  createErrorTransformMiddleware,
  CommonErrorMessages,
} from '@omnitron-dev/netron-browser';

client.use(createErrorTransformMiddleware({
  errorMessages: CommonErrorMessages,
  includeStack:  false,
  onError: (normalized) => Sentry.captureException(normalized),
}));
```

| 옵션 | 기본값 | 비고 |
| ------ | ------- | ----- |
| `transformer` | `defaultErrorTransformer` | `(error, { service, method, transport }) => NormalizedError \| Error` |
| `onError` | — | 정규화된 오류와 함께 호출 |
| `includeStack` | `true` | `error.stack` 포함 여부 |
| `includeContext` | `true` | `service` / `method` 포함 여부 |
| `errorMessages` | `{}` | 오류 코드 → 메시지 매핑 객체 |
| `skipServices` / `skipMethods` | `[]` | 건너뛸 목록 |

`defaultErrorTransformer`, `CommonErrorMessages`, 그리고 타입 가드인 `isRetryableError`, `isClientError`, `isServerError`도 함께 내보내집니다.

### `createCsrfMiddleware` {#createcsrfmiddleware}

쿠키 모드 인증(T#176)을 위한 pre-request 미들웨어입니다. CSRF 쿠키를 읽어 `X-CSRF-Token` 헤더에 그대로 담아 전송합니다(double-submit 방식). 브라우저 환경이 아니거나 쿠키가 아직 설정되지 않은 경우에는 아무 작업도 하지 않습니다.

```typescript
import { createCsrfMiddleware } from '@omnitron-dev/netron-browser';

client.use(createCsrfMiddleware({
  // cookieName: 'omni_csrf',   // default
  // headerName: 'X-CSRF-Token', // default
  skipMethods: ['auth@1.0.0.signin', 'auth@1.0.0.refresh'],
}));
```

| 옵션 | 기본값 | 비고 |
| ------ | ------- | ----- |
| `cookieName` | `'omni_csrf'` | 읽어올 CSRF 쿠키 이름 |
| `headerName` | `'X-CSRF-Token'` | 값을 담아 보낼 헤더 이름 |
| `skipMethods` | `[]` | 서버에서 제외된 `service.method` 쌍 목록 |

쿠키 토큰 전송 방식을 사용할 때는 `createAuthMiddleware`와 함께 등록하세요. bearer 모드에서는 필요하지 않습니다.

## 커스텀 미들웨어 {#custom-middleware}

`(ctx, next)` 형태의 함수라면 무엇이든 동작합니다. `next()` 호출 전에는 `ctx.request.headers`를 읽거나 쓸 수 있고, 호출 후에는 `ctx.response` / `ctx.error`를 검사할 수 있습니다.

```typescript
import type { MiddlewareFunction } from '@omnitron-dev/netron-browser';

const tenantMiddleware: MiddlewareFunction = async (ctx, next) => {
  if (!ctx.request) ctx.request = {};
  if (!ctx.request.headers) ctx.request.headers = {};
  ctx.request.headers['X-Tenant-ID'] = getCurrentTenant();
  await next();
};

client.use(tenantMiddleware, { name: 'tenant', priority: 50 });
```

### 유용한 패턴 {#useful-patterns}

**캐시 적중 시 전송 건너뛰기** (`skipRemaining`을 설정하고 `ctx.response`를 채웁니다):

```typescript
const cacheReadMiddleware: MiddlewareFunction = async (ctx, next) => {
  const key = `${ctx.service}.${ctx.method}:${JSON.stringify(ctx.args)}`;
  const hit = memoryCache.get(key);
  if (hit !== undefined) {
    ctx.response = { data: hit };
    ctx.skipRemaining = true;     // short-circuits the chain
    return;                        // do not call next()
  }
  await next();
};
```

**Sentry용 오류 태깅** (`ERROR` 단계에 등록):

```typescript
import { MiddlewareStage } from '@omnitron-dev/netron-browser';

const sentryMiddleware: MiddlewareFunction = async (ctx, next) => {
  try {
    await next();
  } catch (error) {
    Sentry.withScope((scope) => {
      scope.setTag('rpc.service', ctx.service);
      scope.setTag('rpc.method',  ctx.method);
      scope.setContext('rpc', { args: ctx.args });
      Sentry.captureException(error);
    });
    throw error;                   // re-throw
  }
};

client.use(sentryMiddleware, { name: 'sentry', priority: 200 }, MiddlewareStage.ERROR);
```

**설정을 통해 특정 서비스/메서드로 제한하기**:

```typescript
client.use(myMiddleware, {
  name: 'mutations-only',
  methods: /\.(create|update|delete)$/,
});
```

## 실행 순서 규칙 {#ordering-rules}

같은 단계 내에서는 `priority` 값이 낮을수록 먼저 실행됩니다(기본값 `100`). 서비스 및 메서드 범위로 지정된 미들웨어는 전역 미들웨어와 병합된 뒤 전체가 우선순위에 따라 다시 정렬됩니다. 일반적인 실행 순서는 다음과 같습니다:

| 단계 | 우선순위 | 미들웨어 | 이유 |
| ----- | -------- | ---------- | --- |
| pre-request | 10 | Auth | 전송 전 토큰 첨부 |
| pre-request | 20 | CSRF | CSRF 헤더 첨부 (쿠키 모드) |
| pre-request | 30 | Timing (시작) | 호출 구간 측정 시작 |
| pre-request | 50 | Tenant / context | 기타 요청 속성 설정 |
| post-response | 30 | Logging | 최종 로그 기록 |
| post-response | 50 | Timing (기록) | 지연 시간 기록 |
| error | 10 | Auth error handler | 401 시 토큰 갱신 + 재시도 |
| error | 100 | Error transform | 발생한 오류 정규화 |
| error | 200 | Sentry | 보고 후 오류 다시 던지기 |

## 미들웨어가 아닌 기능 {#not-middleware}

미들웨어처럼 *보이는* 일부 기능은 이 패키지의 다른 위치에서 설정됩니다. 해당 기능에 대해서는 미들웨어 팩토리를 찾지 마세요.

### 재시도 — `HttpClient` 옵션 {#retry--an-httpclient-option}

요청 재시도는 미들웨어가 **아닙니다**. 이는 `HttpClient`의 내장 옵션으로, `retry: true`와 `maxRetries`를 설정해 사용합니다. 백오프는 지수 백오프(`2^n × 1000ms`)이며 **HTTP 전송에만** 적용됩니다.

```typescript
const client = new HttpClient({
  url: 'https://api.example.com',
  retry: true,
  maxRetries: 3,   // default 3 when retry is enabled
});
```

전체 클라이언트 옵션은 [브라우저 클라이언트](./browser.md)를 참고하세요.

### 서킷 브레이킹 및 캐싱 — 플루언트 HTTP 인터페이스 {#circuit-breaking--caching--the-fluent-http-interface}

서킷 브레이킹과 응답 캐싱은 미들웨어 파이프라인이 아니라 **고급 플루언트 HTTP 인터페이스**(`HttpRemotePeer` / `FluentInterface`, `@omnitron-dev/netron-http-core`와 동일한 API 표면)에 속합니다:

- **캐싱** — `HttpCacheManager`, `CacheOptions` (및 호출별 `.cache({ ... })` 플루언트 빌더).
- **서킷 브레이킹** — `CircuitBreakerOptions`.
- **플루언트 재시도** — `attempts` 필드를 가지는 `RetryOptions` (예: `.retry({ attempts: 3 })`). 이 `attempts` 필드는 *플루언트* 재시도 옵션으로, 위의 `HttpClient` `retry`/`maxRetries` 옵션과는 무관하며 별도의 재시도 미들웨어는 없습니다.

이들은 고급 사용을 위해 패키지 루트에서 내보내집니다(`HttpCacheManager`, `RetryManager`, `FluentInterface`, `CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`). 자세한 내용은 여기가 아닌 플루언트 인터페이스 문서에 정리되어 있습니다.

## 모범 사례 {#best-practices}

- **항상 `await next()`를 호출하세요.** fire-and-forget 방식으로 호출하면 실행 순서가 깨지고 응답이나 오류를 잃게 됩니다.
- **쓰기 전에 `ctx.request.headers`를 초기화하세요.** 둘 다 `undefined`일 수 있습니다(`ctx.request ??= {}; ctx.request.headers ??= {}`).
- **오류 미들웨어에서는 실제로 복구한 경우가 아니라면 오류를 다시 던지세요.** 오류를 삼키면 장애 원인이 가려집니다.
- **미들웨어에 이름을 지정하세요.** `config.name`은 파이프라인의 미들웨어별 메트릭(`getMetrics()`)에 표시됩니다.
- **프로덕션에서는 페이로드를 로깅하지 마세요.** `logRequestPayload`는 꺼두거나, 민감한 호출에는 `skipServices` / `skipMethods`를 사용하세요.

## 함께 보기 {#see-also}

- [브라우저 클라이언트](./browser.md) — `retry` / `maxRetries`를 포함한 `HttpClient` 옵션
- [인증](./auth.md) — `AuthenticationClient`, 토큰 전송 전략, 쿠키 모드
- [오류 처리](./errors.md) — 오류 타입 및 코드
- [전송](./transports.md) — 미들웨어가 감싸는 대상
