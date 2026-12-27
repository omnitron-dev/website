---
sidebar_position: 3
id: "ko/titan/netron/middleware"
slug: "/ko/docs/titan/netron/middleware"
title: "RPC 미들웨어"
description: "횡단 관심사를 처리하기 위한 호출별 래핑입니다."
locale: "ko"
canonicalId: "titan/netron/middleware"
canonicalSha256: "ecf71613ca05ed8b"
---

# RPC 미들웨어 {#rpc-middleware}

RPC 미들웨어는 HTTP를 통한 Netron 호출을 래핑합니다. 서버 측 디스패치 주변에서 실행되며, 인증 확인, 속도 제한, 추적, 로깅, 메트릭처럼 일관되게 적용되는 횡단 관심사에 사용합니다.

미들웨어는 **HTTP 전송(transport) 기능**입니다. 파이프라인은 `netron/transport/http/middleware/`에 위치하며, 실제 인터페이스는 `MiddlewarePipeline` 클래스(`netron/transport/http/middleware/pipeline.ts`의 `MiddlewarePipeline`)입니다. `INetronMiddleware` 인터페이스나 `netron.use()` 메서드는 존재하지 않습니다. 지속 연결 전송(WebSocket / TCP / Unix)은 이 파이프라인을 인스턴스화하지 **않습니다**. 대신 패킷 디스패치 시 HTTP 인증 미들웨어가 사용하는 것과 동일한 호출 인가 함수(등록된 ACL, 선언된 메서드 요구 사항, 선택적 기본 거부(default-deny))를 호출합니다. 호출 래퍼는 결과로 생성된 권한 컨텍스트를 전달받습니다. 따라서 이 페이지의 패턴은 HTTP로 서비스할 때 적용됩니다. (아래에서 사용되는 전송 독립적 *컨텍스트* 타입인 `NetronMiddlewareContext`는 `netron/transport/http/middleware/types.ts`의 `NetronMiddlewareContext`에 한 번 정의되어 HTTP 전용 확장에서 재사용됩니다.)

> 컨테이너 해석을 래핑하는 **DI 미들웨어**와 혼동하지 마세요. 차이점은 [DI 미들웨어](../di/middleware.md)를 참고하세요.

## 미들웨어 함수 {#the-middleware-function}

미들웨어는 `handle()`을 가진 클래스가 아니라 일반 함수입니다.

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

`ctx` (`NetronMiddlewareContext`)에는 다음 속성이 포함됩니다.

- `peer` — 호출을 처리하는 `LocalPeer | RemotePeer`입니다.
- `serviceName` / `methodName` — 호출 대상 서비스와 메서드 이름입니다.
- `input` — 호출 입력값이며, `result` — 반환값(`next()` 전후로 설정됨)입니다.
- `error` — 디스패치 중 예외가 발생했을 때 설정됩니다.
- `metadata` — 호출별 데이터를 담는 `Map<string, unknown>`입니다. 인증 컨텍스트와 인가 헤더가 여기에 저장됩니다(`ctx.metadata.get('authContext')`).
- `timing` — `{ start, middlewareTimes }`입니다.
- `skipRemaining` — `true`로 설정하면 현재 단계의 나머지 미들웨어 실행을 중단(short-circuit)합니다.

HTTP 전용 `HttpMiddlewareContext`는 여기에 `request`, `response`, `route`, `params`, `query`, `body`, `cookies`를 확장합니다.

`next()`는 다음 미들웨어(또는 디스패치)를 호출합니다. 반환 타입은 `Promise<void>`이므로 반환값은 없으며, 대신 `ctx.result`를 읽거나 씁니다.

## 미들웨어 등록 {#registering-middleware}

미들웨어는 `Netron`이 아니라 HTTP 서버의 `MiddlewarePipeline`에 등록합니다. 파이프라인은 다음 메서드를 제공합니다.

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

각 등록 시 선택적 `MiddlewareConfig`(`{ name, priority?, condition?, onError?, services?, methods? }`)와 `MiddlewareStage`를 전달합니다. 실제로는 HTTP 서버가 자체 기본 미들웨어(요청 ID, 토큰 추출, `NetronAuthMiddleware`)를 연결하고, 애플리케이션 부트스트랩 코드에서는 전송 계층을 구성할 때 커스텀 미들웨어를 추가합니다.

## 단계와 순서 {#stages-and-order}

파이프라인은 다섯 개의 **단계**(`MiddlewareStage`)로 실행되며, 각 단계 내부에서는 `priority` 순서로 정렬됩니다(값이 낮을수록 먼저 실행되며, 기본값은 `100`입니다).

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — 가장 먼저 실행됩니다. HTTP 서버가 요청 ID와 토큰 추출을 여기에 등록합니다.
- **`PRE_INVOKE`** — 메서드가 실행되기 전 단계입니다. 인증/인가(`NetronAuthMiddleware`), 속도 제한, 유효성 검사가 여기에 속합니다.
- **`POST_INVOKE` / `POST_PROCESS`** — 디스패치 이후 단계입니다. 응답 가공, 압축, 로깅을 처리합니다.
- **`ERROR`** — 어느 단계에서든 예외가 발생하면 실행됩니다.

비용이 큰 작업보다 가벼운 검사에 더 낮은 `priority`를 지정하여 먼저 실행되도록 하세요(예: 무거운 파싱 전에 속도 제한 조회 실행).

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

Titan은 또한 `NetronBuiltinMiddleware`(메트릭, 로깅, 서킷 브레이커, 재시도, 캐싱 등)와 `HttpBuiltinMiddleware`(CORS, 압축, 본문 파싱, 보안 헤더)에 바로 사용할 수 있는 팩토리를 제공합니다.

## 데코레이터를 통한 메서드별 정책 {#per-method-policy-via-decorators}

메서드 데코레이터(`@Auth`, `@RateLimit`, `@Cache`)는 미들웨어 클래스가 **아니며**, 메서드에 `reflect-metadata`를 기록합니다(`decorators/core.ts`의 `Auth` 데코레이터, `:805`, `:822`에서 `METHOD_AUTH` / `METHOD_RATE_LIMIT` / `METHOD_CACHE` 저장). 인증 미들웨어(그리고 WS/TCP에서는 인라인 디스패치 경로)가 이 메타데이터를 읽어 정책을 적용합니다.

```typescript
@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, window: 60_000 })
async dangerousOp() { /* … */ }
```

동일한 정책을 `@Public` 자체에 인라인으로 표현할 수도 있습니다(`@Public({ auth: { roles: ['admin'] }, rateLimit: { limit: 5, window: 60_000 } })`). 독립형 데코레이터를 사용하면 관심사를 시각적으로 분리할 수 있습니다.

어느 방식이든 정책 적용은 파이프라인의 인증/속도 제한 단계 *내부*(또는 WS/TCP의 인라인 경로)에서 실행되며, 메서드별로 별도의 미들웨어 인스턴스가 생성되지는 않습니다. 전역 단계가 무거운 작업(토큰 검증, 사용자 해석)을 처리하고, 데코레이터 메타데이터가 구체적인 정책을 제공합니다.

## 특정 메서드로 미들웨어 범위 지정 {#scoping-middleware-to-specific-methods}

`@Skip` 데코레이터는 존재하지 않습니다. 미들웨어를 제한하거나 제외하려면 `MiddlewareConfig`의 등록 필터인 `services` / `methods`(문자열 목록 또는 `RegExp`)와 `condition`을 사용하세요.

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

내장 인증 미들웨어(`createAuthMiddleware` / `NetronAuthMiddleware`)도 `skipServices` / `skipMethods` 옵션(`AuthMiddlewareOptions`)을 지원하며, 모든 미들웨어는 `ctx.skipRemaining`을 설정하여 현재 단계의 나머지 실행을 중단할 수 있습니다(파이프라인이 `MiddlewarePipeline`의 `ctx.skipRemaining`에서 이를 처리합니다).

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

변경은 꼭 필요한 경우에만 사용하세요. 내용 규칙에는 메서드별 유효성 검사가 더 적합하며, 미들웨어는 횡단 변환(정규화, 공백 제거, 표준 형식으로의 변환)을 담당하는 것이 좋습니다.

## 응답 수정 {#modifying-the-response}

`next()`가 디스패치를 실행하고 `ctx.result`를 채우므로, 호출 이후에 이를 변환할 수 있습니다.

```typescript
const stamp: MiddlewareFunction = async (ctx, next) => {
  await next();
  if (typeof ctx.result === 'object' && ctx.result !== null) {
    ctx.result = { ...ctx.result, _serverTimeMs: Date.now() };
  }
};
```

응답 엔벨로프(envelope) 구성, 버전 스탬핑, 민감 정보 마스킹(redaction)에 유용합니다.

## 에러 가로채기 {#error-interception}

디스패치 에러는 `next()`에서 throw로 전달됩니다(`ctx.error`에도 함께 설정됩니다). 일반적인 패턴은 다음과 같습니다.

```typescript
const mapErrors: MiddlewareFunction = async (ctx, next) => {
  try {
    await next();
  } catch (e) {
    if (e instanceof NotFoundError) {
      // Convert framework error to project-specific shape.
      throw new ProjectNotFoundError(e.message, { /* … */ });
    }
    throw e;
  }
};
```

에러를 삼키지 않도록 주의하세요. 미들웨어가 에러를 억누르면 조용한 실패(silent failure)가 발생하여 클라이언트는 실제 결과가 없는 성공 응답을 받게 됩니다.

## 안티패턴 {#anti-patterns}

- **`next()`를 두 번 이상 호출하는 경우.** 결과는 정의되지 않습니다(undefined). 체인의 일부 미들웨어가 두 번 실행되어 클라이언트가 두 개의 응답을 받거나 손상된 응답을 받을 수 있습니다.
- **조건에 따라 `next()`를 건너뛰는 경우.** 메서드를 우회한다면 반드시 반환값을 생성해야 합니다. 우회는 캐싱 미들웨어(캐시된 값을 반환)에 적합한 패턴이며, 가드(guard)에서는 대신 에러를 throw해야 합니다.
- **오래 걸리는 비동기 작업.** 모든 미들웨어는 호출 전체 지연 시간을 늘립니다. 미들웨어는 빠르게 유지하거나 `next()`가 반환된 후 비동기적으로 실행하세요(예: 비동기 로깅).
- **전역 변수를 통해 미들웨어 간 상태를 공유하는 경우.** 호출별로 격리된 `ctx.metadata`를 사용하세요.
