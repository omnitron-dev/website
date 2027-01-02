---
sidebar_position: 3
id: "ko/titan/netron/middleware"
slug: "/ko/docs/titan/netron/middleware"
title: "RPC 미들웨어"
description: "공통 관심사를 위한 호출 단위 래핑입니다."
locale: "ko"
canonicalId: "titan/netron/middleware"
canonicalSha256: "26a1d039a205535d"
---

# RPC 미들웨어 {#rpc-middleware}

RPC 미들웨어는 HTTP를 통한 Netron 호출을 감쌉니다. 서버 측 디스패치 전후로 실행됩니다. 인증 검사, 속도 제한(rate limiting), 추적(tracing), 로깅, 메트릭처럼 일괄적으로 적용되는 공통 관심사에 사용합니다.

미들웨어는 **HTTP 전송(transport) 전용 기능**입니다. 파이프라인은 `netron/transport/http/middleware/`에 있으며, 실제 인터페이스는 `MiddlewarePipeline` 클래스(`netron/transport/http/middleware/pipeline.ts`의 `MiddlewarePipeline`)입니다. `INetronMiddleware` 인터페이스나 `netron.use()` 메서드는 존재하지 않습니다. 지속 연결 전송 계층(WebSocket / TCP / Unix)은 이 파이프라인을 인스턴스화하지 **않습니다**. 대신 패킷 디스패치 시 HTTP 인증 미들웨어가 사용하는 것과 동일한 호출 인가(authorization) 함수를 호출하여 등록된 ACL, 선언된 메서드 요구 사항 및 선택적 기본 거부(default-deny)를 적용합니다. 호출 래퍼는 그 결과로 생성된 권한 컨텍스트를 전달받습니다. 따라서 이 페이지의 패턴들은 HTTP로 서비스를 제공할 때 적용됩니다. (아래에서 사용되는 전송 계층 비종속 *컨텍스트* 타입인 `NetronMiddlewareContext`는 `netron/transport/http/middleware/types.ts`의 `NetronMiddlewareContext`에 한 번 정의되어 HTTP 전용 확장에서 재사용됩니다.)

> 컨테이너 해석(resolution)을 감싸는 **DI 미들웨어**와 혼동하지 마십시오. 차이점은 [DI 미들웨어](../di/middleware.md)를 참고하십시오.

## 미들웨어 함수 {#the-middleware-function}

미들웨어는 `handle()` 메서드를 가진 클래스가 아니라 일반 함수입니다.

```typescript
import {
  type MiddlewareFunction,
  type NetronMiddlewareContext,
  MiddlewareStage,
} from '@omnitron-dev/titan/netron/transport/http/middleware';

const timing: MiddlewareFunction = async (ctx, next) => {
  const t0 = performance.now();
  await next();                       // returns void; result lives on ctx.result
  record(ctx.serviceName, ctx.methodName, performance.now() - t0);
};
```

`ctx`(`NetronMiddlewareContext`)에는 다음 필드가 포함됩니다.

- `peer` — 호출을 처리하는 `LocalPeer | RemotePeer`입니다.
- `serviceName` / `methodName` — 호출 대상 서비스와 메서드 이름입니다.
- `input` — 호출 입력값이며, `result` — 반환값입니다(`next()` 전후로 설정됩니다).
- `error` — 디스패치 중 예외가 발생했을 때 설정됩니다.
- `metadata` — 호출별 데이터를 저장하는 `Map<string, unknown>`입니다. 인증 컨텍스트와 인가 헤더가 여기에 저장됩니다(`ctx.metadata.get('authContext')`).
- `timing` — `{ start, middlewareTimes }` 객체입니다.
- `signal` / `deadline` — `getCurrentInvocationContext()`와 공유되는 선택적 `AbortSignal` 및 로컬 `performance.now()` 호출 데드라인입니다.
- `skipRemaining` — 해당 단계의 나머지 미들웨어 실행을 단락(short-circuit) 평가하려면 `true`로 설정합니다.

HTTP 전용 `HttpMiddlewareContext`는 여기에 `request`, `response`, `route`, `params`, `query`, `body`, `cookies`를 추가하여 확장합니다.

`next()`는 **동일한 단계(stage)** 내의 다음 미들웨어만 호출합니다. `HttpServer`는 `PRE_PROCESS`, `PRE_INVOKE`, 메서드 디스패치, `POST_INVOKE`, `POST_PROCESS`, `ERROR`를 별도의 파이프라인 패스로 실행하므로 `next()`가 메서드 디스패치를 감싸지는 않습니다. `next()`는 `Promise<void>`를 반환합니다(HTTP 응답 페이로드의 경우 `HttpServer`는 `ctx.result`가 아니라 `(ctx as { output?: unknown }).output`을 직렬화합니다).

## 미들웨어 등록 {#registering-middleware}

미들웨어는 `Netron`이 아니라 HTTP 서버의 `MiddlewarePipeline`(`httpServer.globalPipeline`)에 등록합니다. 파이프라인은 다음 메서드를 제공합니다.

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

각 등록 호출에는 선택적 `MiddlewareConfig`(`{ name, priority?, condition?, onError?, services?, methods? }`)와 `MiddlewareStage`를 전달합니다. 실제로 HTTP 서버는 자체 기본 미들웨어(request-id, 토큰 추출, `NetronAuthMiddleware`)를 연결하며, 애플리케이션 부트스트랩 코드에서 전송 계층을 구성할 때 커스텀 미들웨어를 추가합니다.

## 단계와 순서 {#stages-and-order}

파이프라인은 다섯 개의 **단계**(`MiddlewareStage`)로 실행되며, 한 단계 내에서는 `priority` 순으로 정렬됩니다(값이 낮을수록 먼저 실행되며, 기본값은 `100`입니다).

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — 가장 이른 단계입니다. HTTP 서버는 여기에 request-id와 토큰 추출 미들웨어를 등록합니다.
- **`PRE_INVOKE`** — 메서드 실행 전 단계입니다. 인증/인가(`NetronAuthMiddleware`), 속도 제한, 유효성 검증이 여기에 속합니다.
- **`POST_INVOKE` / `POST_PROCESS`** — 디스패치 이후 단계입니다. 응답 가공(shaping), 압축, 로깅을 수행합니다.
- **`ERROR`** — 어느 단계에서든 예외가 발생하면 실행됩니다.

비용이 큰 작업보다 가벼운 검사가 먼저 실행되도록(예: 무거운 파싱 전에 속도 제한 조회) 더 낮은 `priority` 값을 부여하십시오.

## 커스텀 미들웨어 — 타이밍 {#a-custom-middleware--timing}

```typescript
import { type MiddlewareFunction, MiddlewareStage } from '@omnitron-dev/titan/netron/transport/http/middleware';

// Because each MiddlewareStage runs as a separate pass (next() does not wrap
// dispatch), measure end-to-end call duration using ctx.timing.start across
// POST_INVOKE (success) and ERROR (failure):
const recordSuccessTiming: MiddlewareFunction = async (ctx, next) => {
  metrics.recordTyped('histogram', 'rpc_duration_ms', {
    app:     'my-api',
    service: ctx.serviceName,
    method:  ctx.methodName,
    outcome: 'ok',
  }, performance.now() - ctx.timing.start);
  await next();
};

const recordErrorTiming: MiddlewareFunction = async (ctx, next) => {
  metrics.recordTyped('histogram', 'rpc_duration_ms', {
    app:     'my-api',
    service: ctx.serviceName,
    method:  ctx.methodName,
    outcome: 'error',
  }, performance.now() - ctx.timing.start);
  await next();
};

pipeline.use(recordSuccessTiming, { name: 'timing-ok', priority: 5 }, MiddlewareStage.POST_INVOKE);
pipeline.use(recordErrorTiming,   { name: 'timing-err', priority: 5 }, MiddlewareStage.ERROR);
```

Titan은 또한 `NetronBuiltinMiddleware`와 `HttpBuiltinMiddleware`(`@omnitron-dev/titan/netron/transport/http`)를 통해 바로 사용할 수 있는 미들웨어 팩토리를 제공합니다.

| 네임스페이스 | 기본 제공 미들웨어 헬퍼 |
| --- | --- |
| `NetronBuiltinMiddleware` | `requestId`, `logging`, `metrics`, `tracingMiddleware`, `validationMiddleware`, `rateLimit`, `circuitBreaker`, `timeoutMiddleware`, `retryMiddleware`, `cachingMiddleware`, `authenticationMiddleware`, `authorizationMiddleware`, `compressionMiddleware` (및 `*Middleware` 별칭) |
| `HttpBuiltinMiddleware` | `cors`, `compression`, `bodyParserMiddleware`, `securityHeadersMiddleware`, `requestIdMiddleware`, `requestLoggingMiddleware` |

## 데코레이터를 통한 메서드별 정책 {#per-method-policy-via-decorators}

`@omnitron-dev/titan/decorators`의 메서드 데코레이터(`@Auth`, `@RateLimit`, `@Cache`)는 미들웨어 클래스가 **아닙니다**. 이들은 메서드에 `reflect-metadata` 메타데이터(`METHOD_AUTH`, `METHOD_RATE_LIMIT`, `METHOD_CACHE`)를 기록합니다.

- **`@Auth`(및 `@Public({ auth })`)**는 Netron의 HTTP 인증 미들웨어와 WebSocket / TCP / Unix의 인라인 디스패치 경로에서 자동으로 적용됩니다.
- **`@omnitron-dev/titan/decorators`의 `@RateLimit`과 `@Cache`**는 `v0.4.51` 기준으로 메타데이터만 첨부하며, Netron 디스패처가 이를 자동으로 강제하지 **않습니다**. 메서드별 속도 제한을 적용하려면 [`@omnitron-dev/titan-ratelimit`](../modules/ratelimit.mdx)의 `@RateLimit`을 사용하거나 `@Auth({ policies })` 내부에서 `BuiltInPolicies.rateLimit`을 사용하십시오. 리스너 전역 요청 한도를 설정하려면 전송 서버에서 `TransportRequestLimiter` / `options.rateLimit`을 구성하십시오.

```typescript
import { Public, Auth } from '@omnitron-dev/titan/decorators';
import { RateLimit } from '@omnitron-dev/titan-ratelimit';

@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, windowMs: 60_000 })
async dangerousOp() { /* … */ }
```

인가 정책은 `@Public` 자체에 인라인으로 표현할 수도 있습니다(`@Public({ auth: { roles: ['admin'], scopes: ['write:users'] } })`).

## 특정 메서드로 미들웨어 범위 지정 {#scoping-middleware-to-specific-methods}

`@Skip` 데코레이터는 존재하지 않습니다. 미들웨어 적용을 제한(또는 제외)하려면 `MiddlewareConfig`의 등록 필터인 `services` / `methods`(문자열 목록 또는 `RegExp`)와 `condition`을 사용하십시오.

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

기본 제공 인증 미들웨어(`createAuthMiddleware` / `NetronAuthMiddleware`) 역시 `skipServices` / `skipMethods` 옵션(`AuthMiddlewareOptions`)을 지원하며, 모든 미들웨어는 `ctx.skipRemaining`을 설정하여 해당 단계의 나머지 미들웨어 실행을 단락 평가할 수 있습니다(`MiddlewarePipeline`의 `ctx.skipRemaining`에서 처리됩니다).

## 요청 수정 {#modifying-the-request}

`v0.4.51`에서는 `HttpServer.invokeMethod`가 `PRE_PROCESS`와 `PRE_INVOKE` 이후에 `message.input`을 검증하고 `ctx.input`을 덮어쓴 뒤 검증된 페이로드를 서비스 핸들러로 전달합니다. 따라서 미들웨어에서 `ctx.input`을 변경해도 서비스 메서드에 도달하지 **않습니다**. 요청별로 파생된 데이터를 파이프라인 아래로 전달하려면 `ctx.metadata`에 첨부하고, RPC 인자를 정규화하거나 공백을 제거하려면 컨트랙트에 Zod `.transform(...)` 스키마를 적용하거나 핸들러 내부에서 정규화하십시오.

```typescript
const attachRequestMeta: MiddlewareFunction = async (ctx, next) => {
  ctx.metadata.set('receivedAt', Date.now());
  await next();
};

pipeline.use(attachRequestMeta, { name: 'request-meta' }, MiddlewareStage.PRE_INVOKE);
```

## 응답 수정 {#modifying-the-response}

응답 가공 미들웨어는 `MiddlewareStage.POST_INVOKE`(또는 `POST_PROCESS`)에 등록하십시오. `HttpServer`는 `ctx.result`가 아니라 `(ctx as { output?: unknown }).output`을 HTTP 응답으로 직렬화합니다.

```typescript
const stamp: MiddlewareFunction = async (ctx, next) => {
  const httpCtx = ctx as { output?: unknown };
  if (typeof httpCtx.output === 'object' && httpCtx.output !== null) {
    httpCtx.output = { ...httpCtx.output, _serverTimeMs: Date.now() };
  }
  await next();
};

pipeline.use(stamp, { name: 'stamp' }, MiddlewareStage.POST_INVOKE);
```

응답 엔벨로프(envelope) 구성, 버전 스탬핑, 민감 정보 마스킹(redaction) 등에 유용합니다.

## 오류 가로채기 {#error-interception}

`PRE_INVOKE`는 디스패치 전에 완료되므로 `PRE_INVOKE` 내부의 `try { await next(); } catch` 구문은 핸들러에서 발생한 예외를 포착하지 못합니다. 대신 `HttpServer`는 포착된 `TitanError`를 `ctx.error`에 할당하고 로깅, 메트릭 수집, 알림 전송을 위해 `MiddlewareStage.ERROR`를 실행합니다(`v0.4.51`에서는 HTTP 응답이 여전히 원래 포착된 `TitanError`를 기준으로 포맷되므로 `MiddlewareStage.ERROR`는 응답 본문을 재매핑하지 않고 오류를 관찰하는 역할을 합니다).

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

const observeErrors: MiddlewareFunction = async (ctx, next) => {
  if (ctx.error instanceof TitanError && ctx.error.code === ErrorCode.NOT_FOUND) {
    logger.warn({ service: ctx.serviceName, method: ctx.methodName }, ctx.error.message);
  }
  await next();
};

pipeline.use(observeErrors, { name: 'observe-errors' }, MiddlewareStage.ERROR);
```

## 안티패턴 {#anti-patterns}

- **`next()`를 두 번 이상 호출하는 경우.** 결과는 정의되지 않습니다(undefined). 체인 내 일부 미들웨어가 두 번 실행되어 클라이언트가 응답을 두 번 받거나 잘못된 형식의 응답을 받을 수 있습니다.
- **조건에 따라 `next()` 호출을 건너뛰는 경우.** 메서드 실행을 우회하려면 반드시 반환값을 생성해야 합니다. 우회는 캐싱 미들웨어(캐시된 값을 반환)에 적합한 패턴이며, 가드(guard)의 경우에는 대신 오류를 던지십시오(throw).
- **장시간 실행되는 비동기 작업.** 모든 미들웨어는 호출 지연 시간을 늘립니다. 미들웨어는 빠르게 유지하거나 `next()`가 반환된 후 비동기로 실행하십시오(예: 비동기 로깅).
- **전역 변수를 통해 미들웨어 간 상태를 공유하는 경우.** `ctx.metadata`를 사용하십시오. 호출 단위로 격리되어 있습니다.
