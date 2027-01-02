---
sidebar_position: 1
id: "ko/titan/tracing"
slug: "/ko/docs/titan/tracing"
title: "트레이싱"
description: "의존성 없는 W3C 호환 트레이스 컨텍스트 전파."
locale: "ko"
canonicalId: "titan/tracing"
canonicalSha256: "936331cb8f91b894"
---

# 트레이싱 {#tracing}

Titan은 `AsyncLocalStorage`를 통해 비동기 스코프 전반에 걸쳐 W3C `traceparent`
호환 컨텍스트를 전달하는 최소한의 트레이싱 레이어를 제공합니다.
OpenTelemetry SDK는 필요하지 않습니다.

이는 기반이 되는 레이어입니다. 전체 분산 트레이싱(컬렉터로 내보내는 스팬,
스팬 속성, 이그젬플러(exemplar), 샘플링)이 필요한 경우, 그 위에 OpenTelemetry
SDK와 익스포터를 계층화하여 사용하세요([`titan-telemetry-relay`](./modules/telemetry-relay)는
트레이스 스팬이 아니라 로그, 메트릭, 이벤트, 상태 정보, 알림을 릴레이한다는 점에 유의하세요).

## 공개 인터페이스 {#public-surface}

```typescript
import {
  // From '@omnitron-dev/titan' main entry (re-exports a subset):
  createSpanId,
  createTraceId,
  currentTrace,
  extractTraceparent,
  formatTraceparent,
  parseTraceparent,
  startSpan,
  withTrace,
  type TraceContext,
} from '@omnitron-dev/titan';

// From '@omnitron-dev/titan/tracing' (the full surface):
import {
  INVALID_SPAN_ID,
  INVALID_TRACE_ID,
  TRACE_FLAGS,
  makeTraceContext,
} from '@omnitron-dev/titan/tracing';
```

## `TraceContext` {#tracecontext}

```typescript
interface TraceContext {
  readonly traceId:       string;   // 32 hex chars (16 bytes)
  readonly spanId:        string;   // 16 hex chars (8 bytes)
  readonly parentSpanId?: string;   // undefined for a root span
  readonly flags:         number;   // W3C trace-flags byte; bit 0 = sampled
}
```

필드 이름은 `traceFlags`가 아니라 `flags`이며, `traceState` 필드는
**없습니다**. 이 타입은 W3C 트레이스 컨텍스트의 식별자 부분만 제공합니다.
불변(immutable) 객체이므로, 직접 변경하지 말고 `startSpan()`으로 자식 컨텍스트를 생성하세요.

상수:

```typescript
INVALID_TRACE_ID     // '00000000000000000000000000000000'
INVALID_SPAN_ID      // '0000000000000000'
TRACE_FLAGS.SAMPLED  // 0x01
TRACE_FLAGS.NONE     // 0x00   (there is no TRACE_FLAGS.NOT_SAMPLED)
```

## 활성 컨텍스트 읽기 {#reading-the-active-context}

```typescript
const trace = currentTrace();   // TraceContext | undefined
```

현재 비동기 스코프에 활성 트레이스가 없으면 `undefined`를 반환합니다.

## 컨텍스트 설정 {#establishing-a-context}

```typescript
import { makeTraceContext, withTrace, TRACE_FLAGS } from '@omnitron-dev/titan/tracing';

await withTrace(
  makeTraceContext({ traceId, spanId, flags: TRACE_FLAGS.SAMPLED }),
  async () => {
    await this.doWork();    // currentTrace() returns the bound context inside this scope
  }
);
```

`withTrace(ctx, fn)`은 `AsyncLocalStorage`를 통해 `fn`(동기 또는 비동기)이
실행되는 동안 `ctx`를 설정한 뒤, 이전 컨텍스트를 복원합니다.
`makeTraceContext`는 `flags`가 기본값 `SAMPLED`로 설정된 컨텍스트 리터럴을
생성하기 위한 편의 함수입니다.

## 스팬 시작 {#starting-a-span}

```typescript
import { startSpan, withTrace } from '@omnitron-dev/titan/tracing';

// startSpan(parent?) returns a NEW TraceContext (a child of the
// current trace, or of `parent` if given). It does not take a name
// or attributes, and does not return an `end()` callback.
const span = startSpan();

await withTrace(span, async () => {
  await db.query('SELECT 1');
});
```

`startSpan(parent?)`는 동일한 `traceId`, 새로운 `spanId`, 그리고 상속받은 스팬으로
설정된 `parentSpanId`를 가진 새 `TraceContext`를 반환합니다. 부모 컨텍스트(및 현재
트레이스)가 존재하지 않으면 새로운 루트 트레이스를 생성합니다.
여기에는 스팬 수명 주기, 속성, `end()`가 **없으며**, 이 모듈은 전파 전용입니다.
스팬 타이밍, 속성, 샘플링, 컬렉터 내보내기는 그 위에 계층화되는 OpenTelemetry
SDK/익스포터의 역할입니다(`titan-telemetry-relay`는 트레이스 스팬이 아니라
로그, 메트릭, 이벤트, 상태 정보, 알림을 처리합니다).

## W3C `traceparent` 헤더 {#w3c-traceparent-header}

```typescript
// Extract from an incoming headers object / Headers instance:
const traceFromHeaders = extractTraceparent(req.headers);

// Or parse a raw traceparent header string directly:
const trace = parseTraceparent('00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01');

// Serialise for an outgoing request header:
const header = trace ? formatTraceparent(trace) : undefined;
```

`v0.4.49`에서 `@omnitron-dev/titan/tracing`은 독립 실행형 전파 프리미티브입니다.
Netron은 RPC 호출 간에 `traceparent` 헤더를 자동으로 추출하거나 주입하지 **않습니다**.
프로세스 경계를 넘어 트레이스를 전파하려면 HTTP 미들웨어에
`extractTraceparent(req.headers)`와 `withTrace`를 연결하고, 아웃바운드 호출 시
`formatTraceparent(currentTrace())`를 첨부하세요.

## 수동 전파 {#manual-propagation}

`AsyncLocalStorage`는 워커 스레드, 큐 경계 또는 일부 Promise 풀 구현에서는
전파되지 않습니다. 수동으로 캡처하고 복원하세요:

```typescript
const captured = currentTrace();
worker.postMessage({ work, trace: captured });

// On the worker side:
worker.on('message', async ({ work, trace }) => {
  await withTrace(trace, async () => {
    await processWork(work);
  });
});
```

## 안티패턴 {#anti-patterns}

- **비즈니스 로직 내부에서 트레이스 컨텍스트를 수동으로 읽는 경우.**
  취지에 어긋납니다. 수신(ingress) 경계에서 `extractTraceparent` / `withTrace`를
  한 번만 연결하고 아웃바운드 전송 래퍼에서 `formatTraceparent(currentTrace())`를
  사용하여 비즈니스 메서드가 트레이스에 종속되지 않도록 유지하세요.
- **오류 페이로드에 트레이스 ID를 포함하는 경우.** 오류는 자체 구조를 가집니다.
  트레이스 상관관계 연결은 오류에 ID를 전달하는 것이 아니라 로그 수집기에서
  `traceId`를 기준으로 수행됩니다.
- **비동기 경계에서 `withTrace`를 건너뛰는 경우.** 워커 스레드 간에 트레이스
  컨텍스트가 전파되지 않으면 다운스트림 작업의 상관관계가 끊어집니다. 컨텍스트를
  캡처하고 복원하세요.

→ [Titan 개요](./overview.md)로 돌아가기.
