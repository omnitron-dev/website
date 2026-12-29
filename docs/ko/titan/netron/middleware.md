---
sidebar_position: 3
id: "ko/titan/netron/middleware"
slug: "/ko/docs/titan/netron/middleware"
title: "RPC 미들웨어"
description: "횡단 관심사를 처리하기 위한 호출별 래핑입니다."
locale: "ko"
canonicalId: "titan/netron/middleware"
canonicalSha256: "a5b6c4846798488b"
---

# RPC 미들웨어 {#rpc-middleware}

RPC 미들웨어는 HTTP를 통한 Netron 호출을 래핑합니다. 서버 측의 디스패치(dispatch) 전후에서 실행되며, 인증 검사, 속도 제한, 트레이싱, 로깅, 메트릭과 같이 일관되게 적용해야 하는 횡단 관심사(cross-cutting concerns)에 사용합니다.

미들웨어는 **HTTP 전송(transport) 기능**입니다. 파이프라인은 `netron/transport/http/middleware/`에 위치하며, 실제 인터페이스는 `MiddlewarePipeline` 클래스(`netron/transport/http/middleware/pipeline.ts`의 `MiddlewarePipeline`)입니다. `INetronMiddleware` 인터페이스나 `netron.use()` 메서드는 존재하지 않습니다. 영구 연결 전송 방식(WebSocket / TCP / Unix)은 이 파이프라인을 인스턴스화하지 **않습니다**. 대신 패킷 디스패치 시점에 HTTP 인증 미들웨어가 사용하는 것과 동일한 호출 권한 부여 함수(등록된 ACL, 선언된 메서드 요구 사항, 선택적 기본 거부(default-deny))를 호출합니다. 호출 래퍼는 그 결과로 생성된 권한 컨텍스트를 전달받습니다. 따라서 이 페이지의 패턴은 HTTP로 서비스를 제공할 때 적용됩니다. (아래에서 사용하는 전송 독립적인 *컨텍스트* 타입인 `NetronMiddlewareContext`는 `netron/transport/http/middleware/types.ts`의 `NetronMiddlewareContext`에 한 번 정의되어 HTTP 전용 확장에서 재사용됩니다.)

> 컨테이너 해석(resolution)을 래핑하는 **DI 미들웨어**와 혼동하지 마세요. 차이점은 [DI 미들웨어](../di/middleware.md)를 참고하시기 바랍니다.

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

`ctx`(`NetronMiddlewareContext`)에는 다음 속성이 포함됩니다.

- `peer` — 호출을 처리하는 `LocalPeer | RemotePeer`입니다.
- `serviceName` / `methodName` — 호출되는 대상입니다.
- `input` — 호출 입력값입니다. `result` — 반환값입니다(`next()` 전후로 설정됩니다).
- `error` — 디스패치 중 예외가 발생한 경우 설정됩니다.
- `metadata` — 호출별 데이터를 저장하는 `Map<string, unknown>`입니다. 인증 컨텍스트와 권한 부여 헤더가 여기에 저장됩니다(`ctx.metadata.get('authContext')`).
- `timing` — `{ start, middlewareTimes }`입니다.
- `skipRemaining` — `true`로 설정하면 현재 단계의 나머지 미들웨어 실행을 단락(short-circuit)합니다.

HTTP 전용 `HttpMiddlewareContext`는 여기에 `request`, `response`, `route`, `params`, `query`, `body`, `cookies`를 확장합니다.

`next()`는 다음 미들웨어(또는 디스패치)를 호출합니다. 반환 타입은 `Promise<void>`이므로 반환값은 없으며, 대신 `ctx.result`를 읽거나 수정해야 합니다.

## 미들웨어 등록 {#registering-middleware}

미들웨어는 `Netron`이 아니라 HTTP 서버의 `MiddlewarePipeline`(`httpServer.globalPipeline`)에 등록합니다. 파이프라인은 다음 메서드를 제공합니다.

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

각 등록 호출은 선택적인 `MiddlewareConfig`(`{ name, priority?, condition?, onError?, services?, methods? }`)와 `MiddlewareStage`를 인수로 받습니다. 실제로 HTTP 서버는 자체 기본 미들웨어(요청 ID, 토큰 추출, `NetronAuthMiddleware`)를 연결하며, 애플리케이션 부트스트랩 코드는 전송 계층을 구성하는 위치에서 커스텀 미들웨어를 추가합니다.

## 단계와 실행 순서 {#stages-and-order}

파이프라인은 다섯 개의 **단계**(`MiddlewareStage`)로 실행되며, 한 단계 내에서는 `priority`에 따라 정렬됩니다(값이 낮을수록 먼저 실행되며, 기본값은 `100`입니다).

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — 가장 먼저 실행됩니다. HTTP 서버는 요청 ID 및 토큰 추출을 이 단계에 등록합니다.
- **`PRE_INVOKE`** — 메서드가 실행되기 전 단계입니다. 인증/권한 부여(`NetronAuthMiddleware`), 속도 제한, 유효성 검사가 여기에 속합니다.
- **`POST_INVOKE` / `POST_PROCESS`** — 디스패치 이후 단계입니다. 응답 형태 가공, 압축, 로깅을 처리합니다.
- **`ERROR`** — 어느 단계에서든 예외가 발생하면 실행됩니다.

`priority`를 더 낮게 설정하여 비용이 적게 드는 검사(예: 무거운 파싱 전 속도 제한 조회)를 비용이 큰 작업보다 먼저 실행하도록 배치하세요.

## 커스텀 미들웨어 — 타이밍 측정 {#a-custom-middleware--timing}

```typescript
import { type MiddlewareFunction, MiddlewareStage } from '@omnitron-dev/titan/netron/transport/http/middleware';

const timingMiddleware: MiddlewareFunction = async (ctx, next) => {
  const t0 = performance.now();
  try {
    await next();
    metrics.recordTyped('histogram', 'rpc_duration_ms', {
      app:     'my-api',
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'ok',
    }, performance.now() - t0);
  } catch (e) {
    metrics.recordTyped('histogram', 'rpc_duration_ms', {
      app:     'my-api',
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'error',
    }, performance.now() - t0);
    throw e;
  }
};

pipeline.use(timingMiddleware, { name: 'timing', priority: 5 }, MiddlewareStage.PRE_INVOKE);
```

Titan은 `NetronBuiltinMiddleware`와 `HttpBuiltinMiddleware`(`@omnitron-dev/titan/netron/transport/http`)를 통해 기본 제공 미들웨어 팩토리도 제공합니다.

| 네임스페이스 | 기본 제공 미들웨어 헬퍼 |
| --- | --- |
| `NetronBuiltinMiddleware` | `requestId`, `logging`, `metrics`, `tracingMiddleware`, `validationMiddleware`, `rateLimit`, `circuitBreaker`, `timeoutMiddleware`, `retryMiddleware`, `cachingMiddleware`, `authenticationMiddleware`, `authorizationMiddleware`, `compressionMiddleware` (및 `*Middleware` 별칭) |
| `HttpBuiltinMiddleware` | `cors`, `compression`, `bodyParserMiddleware`, `securityHeadersMiddleware`, `requestIdMiddleware`, `requestLoggingMiddleware` |

## 데코레이터를 통한 메서드별 정책 설정 {#per-method-policy-via-decorators}

`@omnitron-dev/titan/decorators`에서 가져오는 메서드 데코레이터(`@Auth`, `@RateLimit`, `@Cache`)는 미들웨어 클래스가 **아니라**, 메서드에 `reflect-metadata`(`METHOD_AUTH`, `METHOD_RATE_LIMIT`, `METHOD_CACHE`)를 기록하는 역할을 합니다.

- **`@Auth`(및 `@Public({ auth })`)**는 Netron의 HTTP 인증 미들웨어와 WebSocket / TCP / Unix의 인라인 디스패치 경로에서 자동으로 강제 적용됩니다.
- **`@omnitron-dev/titan/decorators`의 `@RateLimit` 및 `@Cache`**는 `v0.4.43`에서 메타데이터만 연결할 뿐, Netron 디스패처가 이를 자동으로 적용하지는 **않습니다**. 메서드별 속도 제한을 적용하려면 [`@omnitron-dev/titan-ratelimit`](../modules/ratelimit.mdx)의 `@RateLimit` 또는 `@Auth({ policies })` 내부의 `BuiltInPolicies.rateLimit`을 사용하세요. 리스너 전역의 요청 예산을 설정하려면 전송 서버에서 `TransportRequestLimiter` / `options.rateLimit`을 구성하시기 바랍니다.

```typescript
import { Public, Auth } from '@omnitron-dev/titan/decorators';
import { RateLimit } from '@omnitron-dev/titan-ratelimit';

@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, windowMs: 60_000 })
async dangerousOp() { /* … */ }
```

권한 부여 정책은 `@Public` 자체에 인라인으로 표현할 수도 있습니다(`@Public({ auth: { roles: ['admin'], scopes: ['write:users'] } })`).

## 특정 메서드에 미들웨어 범위 지정 {#scoping-middleware-to-specific-methods}

`@Skip` 데코레이터는 존재하지 않습니다. 미들웨어를 제한하거나 제외하려면 `MiddlewareConfig`의 등록 필터인 `services` / `methods`(문자열 목록 또는 `RegExp`)와 `condition`을 사용하세요.

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

내장 인증 미들웨어(`createAuthMiddleware` / `NetronAuthMiddleware`) 역시 `skipServices` / `skipMethods` 옵션(`AuthMiddlewareOptions`)을 지원하며, 모든 미들웨어는 `ctx.skipRemaining`을 설정하여 해당 단계의 나머지 미들웨어 실행을 단락할 수 있습니다(파이프라인은 `MiddlewarePipeline`의 `ctx.skipRemaining`에서 이를 반영합니다).

## 요청 수정 {#modifying-the-request}

미들웨어는 `next()`를 호출하기 전에 `ctx.input`을 변경할 수 있습니다. 예를 들어 입력값을 정규화하거나 파생 데이터를 주입할 수 있습니다.

```typescript
const trim: MiddlewareFunction = async (ctx, next) => {
  if (Array.isArray(ctx.input)) {
    ctx.input = ctx.input.map(a => typeof a === 'string' ? a.trim() : a);
  }
  await next();
};
```

입력값 변경은 필요한 경우에만 제한적으로 사용하세요. 콘텐츠 규칙에는 메서드별 유효성 검사가 더 적합하며, 미들웨어는 횡단적인 변환(정규화, 공백 제거, 표준 형식으로의 변환)을 담당해야 합니다.

## 응답 수정 {#modifying-the-response}

`next()`는 디스패치를 실행하고 `ctx.result`를 채웁니다. 호출 이후에 응답을 변환할 수 있습니다.

```typescript
const stamp: MiddlewareFunction = async (ctx, next) => {
  await next();
  if (typeof ctx.result === 'object' && ctx.result !== null) {
    ctx.result = { ...ctx.result, _serverTimeMs: Date.now() };
  }
};
```

응답 래핑(envelope), 버전 기록, 민감 정보 마스킹(redaction) 등에 유용합니다.

## 오류 가로채기 {#error-interception}

디스패치 오류는 `next()`에서 throw로 전달되며, `ctx.error`에도 설정됩니다. 일반적인 패턴은 다음과 같습니다.

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

const mapErrors: MiddlewareFunction = async (ctx, next) => {
  try {
    await next();
  } catch (e) {
    if (e instanceof TitanError && e.code === ErrorCode.NOT_FOUND) {
      // Convert framework NOT_FOUND error to project-specific shape.
      throw new ProjectNotFoundError(e.message, { /* … */ });
    }
    throw e;
  }
};
```

오류를 무작정 삼키지 마세요. 미들웨어가 억제한 오류는 조용한 실패(silent failure)가 되어, 클라이언트에게는 실제 결과가 없는 성공 응답으로 보이게 됩니다.

## 안티패턴 {#anti-patterns}

- **`next()`를 두 번 이상 호출하는 경우.** 결과는 정의되지 않습니다. 체인의 일부 미들웨어가 두 번 실행되어 클라이언트가 두 개의 응답을 받거나 손상된 응답을 받을 수 있습니다.
- **조건에 따라 `next()`를 건너뛰는 경우.** 메서드 실행을 우회한다면 반드시 반환값을 생성해야 합니다. 캐싱 미들웨어(캐시된 값 반환)에는 우회가 적절한 패턴이지만, 가드(guard)의 경우에는 대신 오류를 throw해야 합니다.
- **오래 걸리는 비동기 작업을 수행하는 경우.** 모든 미들웨어는 호출 지연 시간을 늘립니다. 미들웨어는 빠르게 유지하거나 `next()`가 반환된 후 비동기적으로 실행하세요(예: 비동기 로깅).
- **전역 변수를 통해 미들웨어 간 상태를 공유하는 경우.** 호출별로 격리된 `ctx.metadata`를 사용하세요.
