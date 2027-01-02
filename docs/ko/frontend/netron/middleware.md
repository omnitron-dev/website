---
sidebar_position: 5
id: "ko/frontend/netron/middleware"
slug: "/ko/docs/frontend/netron/middleware"
title: "미들웨어"
description: "3단계 미들웨어 파이프라인, 내장 미들웨어 및 커스텀 미들웨어"
locale: "ko"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "763816b799882ae3"
---

# 미들웨어 {#middleware}

미들웨어 파이프라인은 인증, 로깅, 타이밍 측정, 오류 변환, CSRF, 커스텀 훅 등 모든 RPC 호출 전후에 실행됩니다. 총 3단계로 구성되며, 각 단계 내에서는 우선순위에 따라 실행됩니다.

`@omnitron-dev/netron-browser`의 미들웨어는 **`MiddlewareFunction`을 반환하는 팩토리 함수**이며, 별도의 미들웨어 클래스는 없습니다. 미들웨어는 `NetronClient`가 아닌 `HttpClient` 또는 `WebSocketClient`에 등록합니다([미들웨어 등록하기](#registering-middleware) 참고).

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
| ---- | ---- | --------- | --------- |
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | 전송(transport) 호출 전 | 인증 헤더 추가, CSRF 토큰 추가, 타이밍 측정 시작 |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | 전송 호출 성공 후 | 응답 로깅/측정, 응답 헤더 읽기 |
| `error` | `MiddlewareStage.ERROR` | 전송 오류 발생 후 | 토큰 갱신 후 재시도(인증), 오류 변환 |

각 단계 내에서는 `priority` 값이 낮을수록 먼저 실행됩니다(기본값 `100`). `HttpClient`와 `WebSocketClient`는 `PRE_REQUEST`, 전송 호출, `POST_RESPONSE`, `ERROR`를 **서로 분리된** 파이프라인 패스로 실행합니다. 즉, `PRE_REQUEST` 미들웨어는 네트워크 요청을 `try { await next(); } catch`로 감싸지 않으며, `ERROR` 단계에서는 `ctx.error`가 이미 채워진 상태이고 `next()`가 예외를 던지지 않습니다(`ERROR` 미들웨어 내부에서 발생한 예외는 원래의 전송 오류를 보존하기 위해 `HttpClient`가 포착합니다). HTTP 전송에서 인증 재시도를 알리는 `ERROR` 단계 미들웨어는 `auth:revision` 세션이 변경되지 않았고 **동시에** 서버가 명시적인 pre-RPC Titan 401 엔벨로프(`id`, `success`, `data`가 없는 응답)를 반환했거나 호출에 `idempotent: true`가 표시된 경우에 한해 요청을 최대 **한 번**만 재전송합니다. 빈 HTTP 401 응답이나 RPC 실패의 경우 `idempotent: true`가 필요하며, `POST_RESPONSE` 미들웨어에서 발생한 오류는 성공한 RPC를 다시 실행하지 않습니다([`createAuthErrorMiddleware`](#createautherrormiddleware) 참고).

> 재시도, 캐싱, 서킷 브레이킹은 이 패키지에서 미들웨어가 **아닙니다** — [미들웨어가 아닌 기능](#not-middleware)을 참고하세요.

## 미들웨어 구조 {#middleware-shape}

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

`client.use(mw, config?, stage?)`에 전달되는 미들웨어별 설정은 `Partial<MiddlewareConfig>`입니다(`name`을 포함한 모든 필드는 선택 사항입니다):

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

`client.use(middleware, config?, stage?)`는 미들웨어를 등록하고 `this`를 반환합니다(체이닝 가능). `HttpClient`와 `WebSocketClient`에서 사용할 수 있으며, `stage`의 기본값은 `MiddlewareStage.PRE_REQUEST`입니다.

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

또는 파이프라인을 미리 구성하여 전달할 수도 있습니다. `middleware` 옵션은 배열이 **아니라** **단일** `IMiddlewareManager`(`MiddlewarePipeline` 인스턴스)입니다:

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

**`createClient()` / `NetronClient`에는 미들웨어 옵션이 없습니다.** 고수준 `createClient()` / `NetronClient` API는 미들웨어 옵션을 제공하지 **않습니다**. 미들웨어를 등록하려면 `HttpClient` 또는 `WebSocketClient`를 직접 생성한 뒤 `.use(...)`(또는 위의 `middleware` 파이프라인 옵션)를 사용하세요.

## 내장 미들웨어 {#built-in-middleware}

대부분의 팩토리 함수는 패키지 루트(`@omnitron-dev/netron-browser`)에서 가져올 수 있습니다. 두 개의 인증 **오류** 헬퍼만 `/middleware` 하위 경로에만 존재하며, 해당 항목에 별도로 표시되어 있습니다.

### `createAuthMiddleware` {#createauthmiddleware}

**pre-request** 단계에서 발신 요청에 인증 토큰을 추가합니다. `tokenProvider`는 필수이며 나머지는 모두 선택 사항입니다. T#176 쿠키 모드를 위해 `transport` 전략(bearer / cookie / hybrid)을 전달할 수 있으며, 생략하면 레거시 `headerName` / `tokenPrefix` 옵션으로 bearer 전송이 합성됩니다.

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

| 옵션 | 기본값 | 설명 |
| ---- | ------ | ---- |
| `tokenProvider` | — | **필수.** `{ getToken(): string \| null \| Promise<string \| null>; getTokenType?(): string }` |
| `transport` | bearer (합성됨) | `IClientTokenTransport` 전략; cookie/hybrid는 `credentials: 'include'`를 설정함 |
| `headerName` | `'Authorization'` | 레거시 bearer 전용; `transport`가 주어지면 무시됨 |
| `tokenPrefix` | `'Bearer '` | 레거시 bearer 전용; `transport`가 주어지면 무시됨 |
| `skipServices` | `[]` | 건너뛸 서비스 이름 목록 |
| `skipMethods` | `[]` | 건너뛸 `service.method` 쌍 목록 |

토큰 제공자(Token-provider) 헬퍼:

- `SimpleTokenProvider(token | () => string | null)` — 정적 문자열 또는 getter 함수를 감쌉니다.
- `StorageTokenProvider(storage, key)` — `localStorage` / `sessionStorage`에서 값을 읽습니다.

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> **`/middleware` 하위 경로**(`@omnitron-dev/netron-browser/middleware`)에서 가져오세요. 이 두 헬퍼는 패키지 루트에서 다시 내보내지 않습니다.

인증 실패를 처리하는 **error** 단계 미들웨어입니다. 401 응답 시 `refreshToken()` 전후 모두에서 `auth:revision`이 `authClient.getSessionRevision()`과 여전히 일치하는지 확인한 뒤(이전 세션의 오래된 401 응답이 새 세션을 초기화하거나 새 세션으로 재시도하는 일을 방지하기 위해) 재시도를 알립니다. HTTP 전송은 실패가 명시적인 pre-RPC Titan 401 엔벨로프였거나 호출에 `idempotent: true`가 포함된 경우에만 한 번 재전송합니다(빈 HTTP 401 응답과 RPC 오류는 `idempotent: true`가 필요하며, `POST_RESPONSE` 실패는 이미 커밋된 호출을 다시 실행하지 않습니다). 403은 `onAccessDenied`를 호출하고, 429는 `onRateLimited`를 호출합니다(초 단위의 `error.details?.retryAfter` 또는 `ctx.response?.headers?.['retry-after']`를 읽으며 기본값은 `60`초이고, `503`에서는 실행되지 않으며 `error.retryAfterMs`를 읽지 않습니다). `ERROR` 단계에 등록하세요.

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

| 옵션 | 기본값 | 설명 |
| ---- | ------ | ---- |
| `authClient` | — | **필수.** 토큰 갱신에 사용되는 `AuthenticationClient` |
| `onSessionExpired` | — | 401에서 토큰 갱신이 실패할 때 호출됨 |
| `onAccessDenied` | — | 403에서 `{ service, method, userId?, requiredPermissions?, details? }`와 함께 호출됨 |
| `onRateLimited` | — | 429에서 `retryAfter`(초 단위)와 함께 호출됨 |
| `maxRetries` | `1` | 최대 갱신 후 재시도 횟수 |
| `retryStatusCodes` | `[401]` | 갱신+재시도를 트리거하는 상태 코드 목록 |
| `emitEvents` | `true` | 인증 클라이언트에서 이벤트 발생 여부 |

축약형 헬퍼도 제공됩니다:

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

`/middleware` 하위 경로는 분류 헬퍼인 `errorStatus(error)`(매핑된 `httpStatus`보다 먼저 `TitanError.responseStatus`를 확인), `isAuthError(error)`, `isRateLimitError(error)`(`errorStatus`와 `isAuthError`는 `@omnitron-dev/prism/netron`에서도 다시 내보냄)와 함께 `emitEvents: true`일 때 발생하는 `AuthErrorEvents` 이벤트 이름 상수도 내보냅니다.

### `createLoggingMiddleware` {#createloggingmiddleware}

`next()`를 감싸는 래퍼(`try { await next(); } catch ...`)를 통해 요청 메타데이터와 응답을 로깅합니다. `PRE_REQUEST`, 전송 디스패치, `POST_RESPONSE`, `ERROR`는 별도의 파이프라인 패스로 실행되므로, `PRE_REQUEST`에 등록하면 전송 전에 로그가 기록되며(전송 지연 시간은 포함되지 않음) 같은 패스 내의 하위 미들웨어가 던진 오류만 포착하고 `ctx.error`는 읽지 않습니다. `MiddlewareStage.ERROR`에서 전송 또는 RPC 실패를 로깅하려면 `ctx.error`를 직접 확인하는 커스텀 오류 미들웨어를 등록하세요.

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

| 옵션 | 기본값 | 설명 |
| ---- | ------ | ---- |
| `logger` | `new ConsoleLogger()` | 임의의 `Logger` (`debug`/`info`/`warn`/`error`) |
| `requestLogLevel` | `'info'` | `LogLevel` |
| `responseLogLevel` | `'info'` | `LogLevel` |
| `errorLogLevel` | `'error'` | `LogLevel` |
| `logRequestPayload` | `false` | `ctx.args` 포함 여부 — 프로덕션에서는 지양 |
| `logResponsePayload` | `false` | `ctx.response.data` 포함 여부 |
| `skipServices` / `skipMethods` | `[]` | 건너뛸 목록 |

함께 내보내지는 항목: `Logger` 인터페이스, `ConsoleLogger` 클래스, `LogLevel` 타입.

### `createTimingMiddleware` {#createtimingmiddleware}

`performance` API를 통해 미들웨어 단계의 실행 시간을 측정하고 수집기(collector)에 기록하며, 느린 처리 시간을 감지해 표시할 수 있습니다. 전송 실행은 `PRE_REQUEST`의 `next()` 내부가 아니라 `PRE_REQUEST`와 `POST_RESPONSE` 패스 사이에서 이루어지므로, 종단 간 전송 지연 시간을 측정하려면 `POST_RESPONSE` 핸들러에서 `ctx.timing.start`를 사용하세요.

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

| 옵션 | 기본값 | 설명 |
| ---- | ------ | ---- |
| `collector` | — | `MetricsCollector`; `InMemoryMetricsCollector`가 기본 제공됨 |
| `onMeasure` | — | 호출마다 실행되는 `(metrics: PerformanceMetrics) => void` |
| `slowThreshold` | — | 느린 호출 콜백을 실행할 ms 기준치 |
| `onSlowRequest` | console.warn | `duration > slowThreshold`일 때 호출됨 |
| `skipServices` / `skipMethods` | `[]` | 건너뛸 목록 |

함께 내보내지는 항목: `MetricsCollector` / `PerformanceMetrics` 타입 및 `InMemoryMetricsCollector`(패키지 루트). 생성된 `performance.measure` 항목을 관찰하기 위한 `createPerformanceObserver(cb)`도 제공되며, 이는 패키지 루트가 아닌 `/middleware` 하위 경로(`@omnitron-dev/netron-browser/middleware`)에서만 내보내집니다.

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

`try { return await next(); } catch (error)` 내부에서 발생한 오류를 일관된 `NormalizedError` 형태로 정규화하고, (선택적으로) 오류 코드를 사용자에게 표시할 메시지로 매핑하는 래퍼 방식의 헬퍼입니다.

:::warning{title="래퍼 방식 파이프라인 전용"}
`createErrorTransformMiddleware`는 `next()`에서 던져진 오류를 포착하며 `ctx.error`를 읽지 **않습니다**. `HttpClient`와 `WebSocketClient`는 `ctx.error`가 이미 채워진 상태로 `MiddlewareStage.ERROR`를 별도 패스로 실행하므로(`ERROR` 핸들러가 던진 오류는 버리고 원래의 전송 오류를 다시 던짐), `HttpClient`나 `WebSocketClient`에 `createErrorTransformMiddleware`를 등록해도 아무 동작도 하지 않습니다. 이러한 클라이언트에서는 `ctx.error`를 직접 읽는 `MiddlewareStage.ERROR` 핸들러를 작성하고(예: Sentry 리포팅), `defaultErrorTransformer(ctx.error, { service: ctx.service, method: ctx.method, transport: ctx.transport })`를 호출하세요.
:::

```typescript
import {
  defaultErrorTransformer,
  CommonErrorMessages,
  MiddlewareStage,
  type MiddlewareFunction,
} from '@omnitron-dev/netron-browser';

const reportNormalizedError: MiddlewareFunction = async (ctx, next) => {
  if (ctx.error) {
    const normalized = defaultErrorTransformer(ctx.error, {
      service: ctx.service,
      method: ctx.method,
      transport: ctx.transport,
    });
    Sentry.captureException(normalized);
  }
  await next();
};

client.use(reportNormalizedError, { name: 'error-report', priority: 100 }, MiddlewareStage.ERROR);
```

| 옵션 | 기본값 | 설명 |
| ---- | ------ | ---- |
| `transformer` | `defaultErrorTransformer` | `(error, { service, method, transport }) => NormalizedError \| Error` |
| `onError` | — | 정규화된 오류와 함께 호출됨 |
| `includeStack` | `true` | `error.stack` 포함 여부 |
| `includeContext` | `true` | `service` / `method` 포함 여부 |
| `errorMessages` | `{}` | 오류 코드 → 메시지 매핑 |
| `skipServices` / `skipMethods` | `[]` | 건너뛸 목록 |

함께 내보내지는 항목: `defaultErrorTransformer`, `CommonErrorMessages`, 그리고 타입 가드 함수 `isRetryableError`, `isClientError`, `isServerError`.

### `createCsrfMiddleware` {#createcsrfmiddleware}

쿠키 모드 인증(T#176)을 위한 pre-request 미들웨어입니다. CSRF 쿠키를 읽어 `X-CSRF-Token` 헤더에 그대로 담아 전송합니다(double-submit 방식). 브라우저 환경이 아니거나 쿠키가 아직 설정되지 않은 경우에는 아무 동작도 하지 않습니다.

```typescript
import { createCsrfMiddleware } from '@omnitron-dev/netron-browser';

client.use(createCsrfMiddleware({
  // cookieName: 'omni_csrf',   // default
  // headerName: 'X-CSRF-Token', // default
  skipMethods: ['auth@1.0.0.signin', 'auth@1.0.0.refresh'],
}));
```

| 옵션 | 기본값 | 설명 |
| ---- | ------ | ---- |
| `cookieName` | `'omni_csrf'` | 읽을 CSRF 쿠키 이름 |
| `headerName` | `'X-CSRF-Token'` | 값을 담아 보낼 헤더 이름 |
| `skipMethods` | `[]` | 서버가 면제한 `service.method` 쌍 목록 |

쿠키 토큰 전송 방식을 사용할 때 `createAuthMiddleware`와 함께 등록하세요. bearer 모드에서는 필요하지 않습니다.

## 커스텀 미들웨어 {#custom-middleware}

모든 `(ctx, next)` 형태의 함수를 사용할 수 있습니다. `next()` 호출 전에는 `ctx.request.headers`를 읽거나 수정하고, 호출 후에는 `ctx.response` / `ctx.error`를 확인하세요.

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

**캐시 히트 시 전송 건너뛰기**(`skipRemaining`을 설정하고 `ctx.response` 채우기):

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

**Sentry용 오류 태깅**(`ERROR` 단계에 등록하고 `ctx.error`를 직접 확인 — 전송 오류는 `next()`에서 던져지지 않고 `ctx.error`를 통해 전달됨):

```typescript
import { MiddlewareStage } from '@omnitron-dev/netron-browser';

const sentryMiddleware: MiddlewareFunction = async (ctx, next) => {
  if (ctx.error) {
    Sentry.withScope((scope) => {
      scope.setTag('rpc.service', ctx.service);
      scope.setTag('rpc.method',  ctx.method);
      scope.setContext('rpc', { args: ctx.args });
      Sentry.captureException(ctx.error);
    });
  }
  await next();
};

client.use(sentryMiddleware, { name: 'sentry', priority: 200 }, MiddlewareStage.ERROR);
```

**설정을 통해 특정 서비스/메서드로 제한하기**(`methods`는 `service.method`가 아니라 순수 메서드 이름 `ctx.method`와 일치해야 함):

```typescript
client.use(myMiddleware, {
  name: 'mutations-only',
  methods: /^(create|update|delete)$/,
});
```

## 실행 순서 규칙 {#ordering-rules}

각 단계 내에서는 `priority` 값이 낮을수록 먼저 실행됩니다(기본값 `100`).
서비스 및 메서드 범위의 미들웨어는 전역 미들웨어와 병합된 후
전체가 우선순위(`priority`)에 따라 다시 정렬됩니다. 일반적인
실행 순서는 다음과 같습니다:

| 단계 | 우선순위 | 미들웨어 | 목적 |
| ----- | -------- | ---------- | --- |
| pre-request | 10 | Auth | 전송 전 토큰 첨부 |
| pre-request | 20 | CSRF | CSRF 헤더 첨부(쿠키 모드) |
| pre-request | 30 | Timing (start) | 호출 구간 측정 시작 |
| pre-request | 50 | Tenant / context | 기타 요청 속성 설정 |
| post-response | 30 | Logging | 최종 로그 기록 |
| post-response | 50 | Timing (record) | 지연 시간 기록 |
| error | 10 | Auth error handler | 401 응답 시 토큰 갱신 후 재시도 |
| error | 100 | Error transform | 발생한 오류 정규화 |
| error | 200 | Sentry | 오류 보고 후 다시 throw |

## 미들웨어가 아닌 기능 {#not-middleware}

미들웨어*처럼* 보이지만 이 패키지의 다른 위치에서 설정하는
기능들이 있습니다. 이러한 기능에 대해서는 미들웨어 팩토리를
찾지 마세요.

### 재시도 — `HttpClient` 옵션 {#retry--an-httpclient-option}

요청 재시도는 미들웨어가 **아닙니다**. 이는 `HttpClient`의
내장 옵션으로, `retry: true`와 `maxRetries`를 설정하고 재시도 가능한
각 호출에 `{ idempotent: true }`를 지정하여 사용합니다(`HttpClient`는
멱등성이 없는 호출을 자동으로 재시도하지 않습니다). `HttpClient`는 **네트워크 수준의
`fetch()` 실패에 대해서만** 지수 백오프(`Math.min(2 ** attempt * 1000, 30_000)` ms)로 재시도하며,
HTTP `429`/`503` 응답을 재시도하거나 `retryAfterMs`를 읽지 않습니다.
상태 코드를 인식하는 `429`/`503` 재시도와 `Retry-After` (`retryAfterMs`) 최소 대기 시간이 필요하면
아래의 플루언트 HTTP 인터페이스(`RetryManager` / `.retry({ ... })`)를 사용하세요.

```typescript
const client = new HttpClient({
  url: 'https://api.example.com',
  retry: true,
  maxRetries: 3,   // default 3 when retry is enabled
});

// Only calls marked idempotent are retried on transient failures:
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

전체 클라이언트 옵션은 [브라우저 클라이언트](./browser.md)를 참고하세요.

### 서킷 브레이커 및 캐싱 — 플루언트 HTTP 인터페이스 {#circuit-breaking--caching--the-fluent-http-interface}

서킷 브레이커와 응답 캐싱은 미들웨어 파이프라인이 아니라 **고급
플루언트 HTTP 인터페이스**(`HttpRemotePeer` / `FluentInterface`,
`@omnitron-dev/netron-http-core`와 동일한 API 표면)에
포함되어 있습니다:

- **캐싱** — `HttpCacheManager`, `CacheOptions`(및 호출별
  `.cache({ ... })` 플루언트 빌더).
- **서킷 브레이커** — `CircuitBreakerOptions`.
- **플루언트 재시도** — `attempts` 필드를 가진 `RetryOptions`
  (예: `.retry({ attempts: 3 })`). 이 `attempts` 필드는
  *플루언트* 재시도 옵션이므로 위의 `HttpClient` `retry`/`maxRetries`
  옵션과는 무관하며, 재시도 미들웨어는
  존재하지 않습니다.

이 항목들은 고급 사용을 위해 패키지 루트에서 내보내집니다
(`HttpCacheManager`, `RetryManager`, `FluentInterface`,
`CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`). 자세한 내용은
여기가 아닌 플루언트 인터페이스 문서에서 다룹니다.

## 모범 사례 {#best-practices}

- **항상 `await next()`를 호출하세요.** fire-and-forget 방식으로 호출하면
  실행 순서가 깨지고 응답이나 오류를 잃게 됩니다.
- **값을 쓰기 전에 `ctx.request.headers`를 초기화하세요.** 둘 다
  `undefined`일 수 있습니다(`ctx.request ??= {}; ctx.request.headers ??= {}`).
- **`MiddlewareStage.ERROR`에서 `ctx.error`를 관찰하되 오류가 대체될 것이라고 기대하지 마세요.**
  `HttpClient`와 `WebSocketClient`는 `ERROR` 미들웨어에서 throw된 오류를 무시하고,
  해당 단계가 완료된 후 원래의 전송 오류를 다시 throw합니다.
- **미들웨어에 이름을 지정하세요.** `config.name`은
  파이프라인의 미들웨어별 메트릭(`getMetrics()`)에 표시됩니다.
- **프로덕션 환경에서는 페이로드를 로깅하지 마세요.** `logRequestPayload`를
  꺼 두거나, 민감한 호출에 대해 `skipServices` / `skipMethods`를 사용하세요.

## 참고 문서 {#see-also}

- [브라우저 클라이언트](./browser.md) — `retry` / `maxRetries`를 포함한 `HttpClient` 옵션
- [인증](./auth.md) — `AuthenticationClient`, 토큰 전송 방식, 쿠키 모드
- [오류 처리](./errors.md) — 오류 유형 및 코드
- [전송 계층](./transports.md) — 미들웨어가 감싸는 대상
