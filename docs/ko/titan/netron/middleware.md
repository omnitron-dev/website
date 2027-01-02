---
sidebar_position: 3
id: "ko/titan/netron/middleware"
slug: "/ko/docs/titan/netron/middleware"
title: "RPC 미들웨어"
description: "횡단 관심사 처리를 위한 호출별 래핑을 제공합니다."
locale: "ko"
canonicalId: "titan/netron/middleware"
canonicalSha256: "fbe0f4f73137e58c"
---

# RPC 미들웨어 {#rpc-middleware}

RPC 미들웨어는 HTTP를 통해 전달되는 Netron 호출을 감쌉니다. 서버 측에서 디스패치(dispatch) 전후로 실행되며, 인증 확인, 속도 제한(rate limiting), 추적(tracing), 로깅, 메트릭 수집과 같이 일관되게 적용해야 하는 횡단 관심사(cross-cutting concerns)에 사용합니다.

미들웨어는 **HTTP 전송(transport) 기능**입니다. 파이프라인은 `netron/transport/http/middleware/`에 위치하며, 실제 인터페이스는 `MiddlewarePipeline` 클래스(`netron/transport/http/middleware/pipeline.ts`의 `MiddlewarePipeline`)입니다. `INetronMiddleware` 인터페이스나 `netron.use()` 메서드는 존재하지 않습니다. 지속 연결 전송 계층(WebSocket / TCP / Unix)은 이 파이프라인을 인스턴스화하지 **않습니다**. 대신 패킷 디스패치 시점에 HTTP 인증 미들웨어와 동일한 호출 권한 부여 함수를 호출하여 등록된 ACL, 선언된 메서드 요구 사항 및 선택적 기본 거부(default-deny) 정책을 적용합니다. 호출 래퍼는 그 결과로 생성된 권한 컨텍스트(authority context)를 전달받습니다. 따라서 이 페이지의 패턴은 HTTP를 통해 서비스를 제공할 때 적용됩니다. (아래에서 사용되는 전송 독립적인 *컨텍스트* 타입인 `NetronMiddlewareContext`는 `netron/transport/http/middleware/types.ts`의 `NetronMiddlewareContext`에 한 번 정의되며 HTTP 전용 확장에서 재사용됩니다.)

> 컨테이너 해결(resolution)을 감싸는 **DI 미들웨어**와 혼동하지 마세요. 차이점은 [DI 미들웨어](../di/middleware.md)를 참고하세요.

## 미들웨어 함수 {#the-middleware-function}

미들웨어는 `handle()` 메서드를 가진 클래스가 아니라 일반 함수입니다:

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

`ctx` (`NetronMiddlewareContext`)에는 다음 속성이 포함됩니다:

- `peer` — 호출을 처리하는 `LocalPeer | RemotePeer`입니다.
- `serviceName` / `methodName` — 호출 대상 서비스와 메서드 이름입니다.
- `input` — 호출 입력값이며, `result`는 반환값(`next()` 전후에 설정)입니다.
- `error` — 디스패치 중 예외가 발생했을 때 설정됩니다.
- `metadata` — 호출별 데이터를 담는 `Map<string, unknown>`입니다. 인증 컨텍스트와 authorization 헤더가 여기에 저장됩니다(`ctx.metadata.get('authContext')`).
- `timing` — `{ start, middlewareTimes }` 객체입니다.
- `signal` / `deadline` — `getCurrentInvocationContext()`와 공유되는 선택적 `AbortSignal` 및 로컬 `performance.now()` 호출 마감 시간입니다.
- `skipRemaining` — `true`로 설정하면 현재 단계(stage)의 나머지 미들웨어 실행을 건너뜁니다.

HTTP 전용 `HttpMiddlewareContext`는 여기에 `request`, `response`, `route`, `params`, `query`, `body`, `cookies`를 추가로 확장합니다.

`next()`는 다음 미들웨어(또는 디스패치)를 호출합니다. 반환 타입은 `Promise<void>`이므로 별도의 반환값이 없으며, 대신 `ctx.result`를 읽거나 수정합니다.

## 미들웨어 등록하기 {#registering-middleware}

미들웨어는 `Netron`이 아니라 HTTP 서버의 `MiddlewarePipeline`(`httpServer.globalPipeline`)에 등록합니다. 파이프라인은 다음 메서드를 제공합니다:

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

각 등록 호출은 선택적 `MiddlewareConfig`(`{ name, priority?, condition?, onError?, services?, methods? }`)와 `MiddlewareStage`를 인자로 받습니다. 실제로 HTTP 서버는 기본 미들웨어(request-id, 토큰 추출, `NetronAuthMiddleware`)를 자체적으로 연결하며, 애플리케이션 부트스트랩 코드는 전송 계층을 구성할 때 커스텀 미들웨어를 추가합니다.

## 단계와 실행 순서 {#stages-and-order}

파이프라인은 다섯 개의 **단계**(`MiddlewareStage`)로 실행되며, 각 단계 내에서는 `priority`에 따라 정렬되어 실행됩니다(낮은 숫자가 먼저 실행되며 기본값은 `100`입니다):

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — 가장 먼저 실행됩니다. HTTP 서버가 request-id와 토큰 추출을 여기에 등록합니다.
- **`PRE_INVOKE`** — 메서드 실행 직전에 실행됩니다. 인증/권한 부여(`NetronAuthMiddleware`), 속도 제한, 유효성 검사가 여기에 속합니다.
- **`POST_INVOKE` / `POST_PROCESS`** — 디스패치 이후에 실행됩니다. 응답 가공, 압축, 로깅 등에 사용합니다.
- **`ERROR`** — 어떤 단계에서든 예외가 발생하면 실행됩니다.

비용이 적게 드는 검사를 비용이 큰 작업보다 먼저 실행하려면(예: 무거운 파싱 전에 속도 제한 조회 수행) 더 낮은 `priority` 값을 지정하세요.

## 커스텀 미들웨어 예제 — 실행 시간 측정 {#a-custom-middleware--timing}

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

Titan은 `NetronBuiltinMiddleware`와 `HttpBuiltinMiddleware`(`@omnitron-dev/titan/netron/transport/http`)를 통해 기본 제공 미들웨어 팩토리도 함께 제공합니다:

| 네임스페이스 | 기본 제공 미들웨어 헬퍼 |
| --- | --- |
| `NetronBuiltinMiddleware` | `requestId`, `logging`, `metrics`, `tracingMiddleware`, `validationMiddleware`, `rateLimit`, `circuitBreaker`, `timeoutMiddleware`, `retryMiddleware`, `cachingMiddleware`, `authenticationMiddleware`, `authorizationMiddleware`, `compressionMiddleware` (및 `*Middleware` 별칭) |
| `HttpBuiltinMiddleware` | `cors`, `compression`, `bodyParserMiddleware`, `securityHeadersMiddleware`, `requestIdMiddleware`, `requestLoggingMiddleware` |

## 데코레이터를 통한 메서드별 정책 지정 {#per-method-policy-via-decorators}

`@omnitron-dev/titan/decorators`의 메서드 데코레이터(`@Auth`, `@RateLimit`, `@Cache`)는 미들웨어 클래스가 **아니며**, 메서드에 `reflect-metadata`(`METHOD_AUTH`, `METHOD_RATE_LIMIT`, `METHOD_CACHE`)를 기록합니다.

- **`@Auth`(및 `@Public({ auth })`)** 는 Netron의 HTTP 인증 미들웨어와 WebSocket / TCP / Unix의 인라인 디스패치 경로에서 자동으로 강제 적용됩니다.
- **`@omnitron-dev/titan/decorators`의 `@RateLimit`과 `@Cache`** 는 `v0.4.47` 기준으로 메타데이터만 부착하며, Netron 디스패처가 이를 자동으로 강제하지 **않습니다**. 메서드별 속도 제한을 적용하려면 [`@omnitron-dev/titan-ratelimit`](../modules/ratelimit.mdx)의 `@RateLimit`이나 `@Auth({ policies })` 내부의 `BuiltInPolicies.rateLimit`을 사용하세요. 리스너 전체의 요청 예산을 제어하려면 전송 서버에서 `TransportRequestLimiter` / `options.rateLimit`을 설정하세요.

```typescript
import { Public, Auth } from '@omnitron-dev/titan/decorators';
import { RateLimit } from '@omnitron-dev/titan-ratelimit';

@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, windowMs: 60_000 })
async dangerousOp() { /* … */ }
```

권한 부여 정책은 `@Public` 자체에 인라인으로 표현할 수도 있습니다(`@Public({ auth: { roles: ['admin'], scopes: ['write:users'] } })`).

## 특정 메서드로 미들웨어 범위 지정 {#scoping-middleware-to-specific-methods}

`@Skip` 데코레이터는 존재하지 않습니다. 미들웨어 적용 대상을 제한하거나 제외하려면 `MiddlewareConfig`의 등록 필터인 `services` / `methods`(문자열 목록 또는 `RegExp`)와 `condition`을 사용하세요:

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

내장 인증 미들웨어(`createAuthMiddleware` / `NetronAuthMiddleware`)도 `skipServices` / `skipMethods` 옵션(`AuthMiddlewareOptions`)을 지원하며, 모든 미들웨어는 `ctx.skipRemaining`을 설정하여 현재 단계의 나머지 실행을 단락(short-circuit)시킬 수 있습니다(`MiddlewarePipeline`의 `ctx.skipRemaining` 처리에서 이를 존중합니다).

## 요청 수정하기 {#modifying-the-request}

미들웨어는 `next()`를 호출하기 전에 `ctx.input`을 변경할 수 있습니다. 예를 들어 입력값을 정규화하거나 파생 데이터를 주입할 수 있습니다:

```typescript
const trim: MiddlewareFunction = async (ctx, next) => {
  if (Array.isArray(ctx.input)) {
    ctx.input = ctx.input.map(a => typeof a === 'string' ? a.trim() : a);
  }
  await next();
};
```

입력값 변경은 꼭 필요한 경우에만 사용하세요. 세부 콘텐츠 규칙에는 메서드별 유효성 검사가 더 적합하며, 미들웨어는 정규화, 공백 제거, 표준 형식 변환과 같은 횡단 변환 작업에 사용하는 것이 좋습니다.

## 응답 수정하기 {#modifying-the-response}

`next()`는 디스패치를 실행하고 `ctx.result`를 채웁니다. 이후에 이 값을 변환할 수 있습니다:

```typescript
const stamp: MiddlewareFunction = async (ctx, next) => {
  await next();
  if (typeof ctx.result === 'object' && ctx.result !== null) {
    ctx.result = { ...ctx.result, _serverTimeMs: Date.now() };
  }
};
```

응답 래퍼(envelope) 구성, 버전 스탬핑, 민감 정보 마스킹(redaction) 등에 유용합니다.

## 오류 가로채기 {#error-interception}

디스패치에서 발생한 오류는 `next()`에서 예외로 던져지며, 동시에 `ctx.error`에도 설정됩니다. 일반적인 패턴은 다음과 같습니다:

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

오류를 삼키지 않도록 주의하세요. 미들웨어가 오류를 무시해 버리면 조용한 실패(silent failure)가 발생하여, 클라이언트는 실제 결과 없이 성공 응답을 받게 됩니다.

## 안티패턴 {#anti-patterns}

- **`next()`를 두 번 이상 호출하는 행위.** 결과가 정의되지 않으며 체인의 일부 미들웨어가 중복 실행되고, 클라이언트가 두 개의 응답이나 잘못된 응답을 받을 수 있습니다.
- **조건에 따라 `next()`를 건너뛰면서 결과를 반환하지 않는 행위.** 메서드 실행을 우회한다면 반드시 반환값을 생성해야 합니다. 캐싱 미들웨어에서는 캐시된 값을 반환하는 우회 패턴이 적절하지만, 가드(guard) 역할이라면 대신 오류를 던지세요.
- **오래 걸리는 비동기 작업.** 모든 미들웨어는 호출 지연 시간을 늘립니다. 미들웨어는 빠르게 유지하거나, `next()`가 반환된 뒤 비동기로 실행하세요(예: 비동기 로깅).
- **전역 변수를 통해 미들웨어 간 상태를 공유하는 행위.** 호출별로 격리된 `ctx.metadata`를 사용하세요.
