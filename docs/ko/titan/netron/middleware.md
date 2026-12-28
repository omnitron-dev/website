---
sidebar_position: 3
id: "ko/titan/netron/middleware"
slug: "/ko/docs/titan/netron/middleware"
title: "RPC 미들웨어"
description: "횡단 관심사를 위한 호출별 래핑입니다."
locale: "ko"
canonicalId: "titan/netron/middleware"
canonicalSha256: "dcd77b3bb2a25a96"
---

# RPC 미들웨어 {#rpc-middleware}

RPC 미들웨어는 HTTP를 통한 Netron 호출을 래핑합니다. 서버 측에서 디스패치(dispatch) 전후로 실행되며, 인증 검사, 속도 제한(rate limiting), 추적(tracing), 로깅, 메트릭과 같이 일관되게 적용되는 횡단 관심사(cross-cutting concerns)를 처리하는 데 사용합니다.

미들웨어는 **HTTP 전송 계층의 기능**입니다. 파이프라인은 `netron/transport/http/middleware/`에 위치하며, 실제 인터페이스는 `MiddlewarePipeline` 클래스(`netron/transport/http/middleware/pipeline.ts`의 `MiddlewarePipeline`)입니다. `INetronMiddleware` 인터페이스나 `netron.use()` 메서드는 존재하지 않습니다. 영구 연결 전송 계층(WebSocket / TCP / Unix)은 이 파이프라인을 인스턴스화하지 **않습니다**. 대신 패킷 디스패치 시점에 HTTP 인증 미들웨어가 사용하는 것과 동일한 호출 인가 함수를 호출하며, 등록된 ACL, 선언된 메서드 요구 사항, 선택적 기본 거부(default-deny) 정책을 적용합니다. 호출 래퍼는 그 결과로 생성된 권한 컨텍스트(authority context)를 전달받습니다. 따라서 이 페이지의 패턴은 HTTP를 통해 서비스를 제공할 때 적용됩니다. (아래에서 사용되는 전송 계층 독립적인 *컨텍스트* 타입인 `NetronMiddlewareContext`는 `netron/transport/http/middleware/types.ts`에 `NetronMiddlewareContext`로 한 번 정의되며, HTTP 전용 확장에서 이를 재사용합니다.)

> 컨테이너 해석을 래핑하는 **DI 미들웨어**와 혼동하지 마십시오. 두 개념의 차이는 [DI 미들웨어](../di/middleware.md)를 참고하시기 바랍니다.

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

`ctx`(`NetronMiddlewareContext`)는 다음 속성을 포함합니다:

- `peer` — 호출을 처리하는 `LocalPeer | RemotePeer`입니다.
- `serviceName` / `methodName` — 호출 대상 서비스와 메서드 이름입니다.
- `input` — 호출 입력값입니다. `result`는 반환값으로, `next()` 실행 전후에 설정됩니다.
- `error` — 디스패치 중 예외가 발생한 경우 설정됩니다.
- `metadata` — 호출별 데이터를 저장하는 `Map<string, unknown>`입니다. 인증 컨텍스트와 인가 헤더도 여기에 저장됩니다(`ctx.metadata.get('authContext')`).
- `timing` — `{ start, middlewareTimes }` 객체입니다.
- `skipRemaining` — `true`로 설정하면 현재 단계의 나머지 미들웨어 실행을 단락(short-circuit)합니다.

HTTP 전용 `HttpMiddlewareContext`는 이를 확장하여 `request`, `response`, `route`, `params`, `query`, `body`, `cookies`를 추가로 제공합니다.

`next()`는 다음 미들웨어(또는 디스패치)를 호출합니다. 반환 타입은 `Promise<void>`이므로 반환값을 직접 돌려주지 않으며, 대신 `ctx.result`를 읽거나 씁니다.

## 미들웨어 등록 {#registering-middleware}

미들웨어는 `Netron`이 아니라 HTTP 서버의 `MiddlewarePipeline`에 등록합니다. 파이프라인은 다음 메서드를 제공합니다:

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

각 등록 호출에는 선택적인 `MiddlewareConfig`(`{ name, priority?, condition?, onError?, services?, methods? }`)와 `MiddlewareStage`를 전달합니다. 실제로 HTTP 서버는 자체 기본 미들웨어(request-id, 토큰 추출, `NetronAuthMiddleware`)를 연결하며, 애플리케이션 부트스트랩 코드는 전송 계층을 구성하는 지점에서 커스텀 미들웨어를 추가합니다.

## 단계와 순서 {#stages-and-order}

파이프라인은 5개의 **단계**(`MiddlewareStage`)로 실행되며, 각 단계 내에서는 `priority` 값에 따라 순서가 결정됩니다(낮은 값이 먼저 실행되며 기본값은 `100`입니다):

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — 가장 먼저 실행됩니다. HTTP 서버가 request-id와 토큰 추출 미들웨어를 이 단계에 등록합니다.
- **`PRE_INVOKE`** — 메서드가 실행되기 전에 동작합니다. 인증/인가(`NetronAuthMiddleware`), 속도 제한, 유효성 검사 등이 여기에 속합니다.
- **`POST_INVOKE` / `POST_PROCESS`** — 디스패치 이후에 실행됩니다. 응답 가공, 압축, 로깅을 처리합니다.
- **`ERROR`** — 단계 실행 중 예외가 발생했을 때 실행됩니다.

비용이 적은 검사를 비용이 큰 작업보다 먼저 실행하려면(예: 무거운 파싱 전에 속도 제한 조회 수행) 더 낮은 `priority` 값을 지정하십시오.

## 커스텀 미들웨어 — 타이밍 측정 {#a-custom-middleware--timing}

```typescript
import { type MiddlewareFunction, MiddlewareStage } from '@omnitron-dev/titan/netron/transport/http/middleware';

const timingMiddleware: MiddlewareFunction = async (ctx, next) => {
  const t0 = performance.now();
  try {
    await next();
    metrics.histogram('rpc.duration_ms', {
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'ok',
    }).observe(performance.now() - t0);
  } catch (e) {
    metrics.histogram('rpc.duration_ms', {
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'error',
    }).observe(performance.now() - t0);
    throw e;
  }
};

pipeline.use(timingMiddleware, { name: 'timing', priority: 5 }, MiddlewareStage.PRE_INVOKE);
```

Titan은 `NetronBuiltinMiddleware`와 `HttpBuiltinMiddleware`(`@omnitron-dev/titan/netron/transport/http`)를 통해 바로 사용할 수 있는 기본 미들웨어 팩토리도 제공합니다:

| 네임스페이스 | 기본 제공 미들웨어 헬퍼 |
| --- | --- |
| `NetronBuiltinMiddleware` | `requestId`, `logging`, `metrics`, `tracingMiddleware`, `validationMiddleware`, `rateLimit`, `circuitBreaker`, `timeoutMiddleware`, `retryMiddleware`, `cachingMiddleware` |
| `HttpBuiltinMiddleware` | `cors`, `compression`, `bodyParserMiddleware`, `securityHeadersMiddleware`, `requestIdMiddleware`, `requestLoggingMiddleware` |

## 데코레이터를 통한 메서드별 정책 설정 {#per-method-policy-via-decorators}

메서드 데코레이터(`@Auth`, `@RateLimit`, `@Cache`)는 미들웨어 클래스가 **아니며**, 메서드에 `reflect-metadata`를 기록합니다(`decorators/core.ts`의 `Auth` 데코레이터 `:805`, `:822`에서 `METHOD_AUTH` / `METHOD_RATE_LIMIT` / `METHOD_CACHE` 저장). 인증 미들웨어(그리고 WS/TCP의 경우 인라인 디스패치 경로)는 이 메타데이터를 읽어 정책을 적용합니다:

```typescript
@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, window: 60_000 })
async dangerousOp() { /* … */ }
```

동일한 정책을 `@Public` 자체에 인라인으로 표현할 수도 있습니다(`@Public({ auth: { roles: ['admin'] }, rateLimit: { limit: 5, window: 60_000 } })`). 독립 데코레이터를 사용하면 관심사를 시각적으로 분리할 수 있습니다.

어느 방식을 사용하든 정책 적용은 파이프라인의 인증/속도 제한 단계 *내부*(또는 WS/TCP의 인라인 경로)에서 실행되며, 메서드별 별도 미들웨어 인스턴스는 생성되지 않습니다. 전역 단계가 토큰 검증 및 사용자 해석 같은 무거운 작업을 수행하고, 데코레이터 메타데이터가 세부 정책을 제공합니다.

## 특정 메서드로 미들웨어 범위 제한 {#scoping-middleware-to-specific-methods}

`@Skip` 데코레이터는 제공되지 않습니다. 미들웨어 적용 대상을 제한(또는 제외)하려면 `MiddlewareConfig`의 등록 필터인 `services` / `methods`(문자열 목록 또는 `RegExp`)와 `condition`을 사용하십시오:

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

내장 인증 미들웨어(`createAuthMiddleware` / `NetronAuthMiddleware`)도 `skipServices` / `skipMethods` 옵션(`AuthMiddlewareOptions`)을 지원하며, 모든 미들웨어는 `ctx.skipRemaining`을 설정해 해당 단계의 나머지 실행을 단락할 수 있습니다(파이프라인이 `MiddlewarePipeline`의 `ctx.skipRemaining`에서 이를 처리합니다).

## 요청 수정 {#modifying-the-request}

미들웨어는 `next()`를 호출하기 전에 `ctx.input`을 변경할 수 있습니다. 예를 들어 입력값을 정규화하거나 파생 데이터를 주입할 때 유용합니다:

```typescript
const trim: MiddlewareFunction = async (ctx, next) => {
  if (Array.isArray(ctx.input)) {
    ctx.input = ctx.input.map(a => typeof a === 'string' ? a.trim() : a);
  }
  await next();
};
```

입력값 변경은 필요한 경우에만 제한적으로 사용하십시오. 콘텐츠 규칙에는 메서드별 유효성 검사가 더 적합하며, 미들웨어는 정규화, 공백 제거(trimming), 표준 형식으로의 변환 같은 횡단 변환을 담당해야 합니다.

## 응답 수정 {#modifying-the-response}

`next()`는 디스패치를 실행하고 `ctx.result`를 채웁니다. 호출 이후에 이를 변환할 수 있습니다:

```typescript
const stamp: MiddlewareFunction = async (ctx, next) => {
  await next();
  if (typeof ctx.result === 'object' && ctx.result !== null) {
    ctx.result = { ...ctx.result, _serverTimeMs: Date.now() };
  }
};
```

응답 엔벨로프(envelope) 구성, 버전 스탬핑, 민감 정보 마스킹(redaction) 등에 유용합니다.

## 오류 가로채기 {#error-interception}

디스패치 오류는 `next()`에서 예외로 발생하며 `ctx.error`에도 설정됩니다. 일반적인 패턴은 다음과 같습니다:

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

오류를 그대로 삼키지 마십시오. 미들웨어가 오류를 억제하면 조용한 실패(silent failure)가 발생하여 클라이언트는 실제 결과가 없는 성공 응답을 받게 됩니다.

## 안티패턴 {#anti-patterns}

- **`next()`를 두 번 이상 호출하는 경우.** 결과가 정의되지 않습니다. 체인의 일부 미들웨어가 두 번 실행되며, 클라이언트가 두 개의 응답을 받거나 잘못된 형식의 응답을 받을 수 있습니다.
- **조건에 따라 `next()` 호출을 건너뛰는 경우.** 메서드 실행을 우회한다면 반드시 반환값을 생성해야 합니다. 우회는 캐싱 미들웨어(캐시된 값을 반환)에 적합한 패턴이며, 가드(guard)에서는 대신 오류를 발생시켜야 합니다.
- **장시간 실행되는 비동기 작업.** 모든 미들웨어는 호출 전체 지연 시간을 늘립니다. 미들웨어는 빠르게 유지하거나 `next()`가 반환된 후 비동기적으로 실행하십시오(예: 비동기 로깅).
- **전역 변수를 통해 미들웨어 간 상태를 공유하는 경우.** 호출별로 격리되어 있는 `ctx.metadata`를 사용하십시오.
