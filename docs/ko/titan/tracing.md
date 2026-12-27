---
sidebar_position: 1
id: "ko/titan/tracing"
slug: "/ko/docs/titan/tracing"
title: "트레이싱"
description: "의존성 없이 구현된 W3C 호환 트레이스 컨텍스트 전파."
locale: "ko"
canonicalId: "titan/tracing"
canonicalSha256: "75c40e3c1c6758ac"
---

# 트레이싱 {#tracing}

Titan은 `AsyncLocalStorage`를 통해 비동기 스코프 전반에 걸쳐 W3C `traceparent` 호환 컨텍스트를 전달하는 경량 트레이싱 레이어를 제공합니다. OpenTelemetry SDK는 필요하지 않습니다.

이 레이어는 기반 계층입니다. 수집기(collector)로 스팬 내보내기, 이그젬플러(exemplar), 샘플링 등 전체 관측 가능성이 필요하다면 이 위에 [`titan-telemetry-relay`](./modules/telemetry-relay) 또는 자체 OTel 연동을 추가하세요.

## 공개 API {#public-surface}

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

필드 이름은 (`traceFlags`가 아니라) `flags`이며, `traceState` 필드는 **없습니다**. 이 타입은 W3C 트레이스 컨텍스트의 식별자 부분만 포함합니다. 불변 객체이므로 직접 변경하지 말고 `startSpan()`으로 자식 컨텍스트를 생성해야 합니다.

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

현재 비동기 스코프에 활성화된 트레이스가 없으면 `undefined`를 반환합니다.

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

`withTrace(ctx, fn)`은 `AsyncLocalStorage`를 통해 (동기 또는 비동기) `fn`이 실행되는 동안 `ctx`를 설정한 뒤, 실행이 끝나면 이전 컨텍스트를 복원합니다. `makeTraceContext`는 `flags`의 기본값을 `SAMPLED`로 설정하여 컨텍스트 리터럴을 생성하는 편의 함수입니다.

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

`startSpan(parent?)`는 동일한 `traceId`, 새로운 `spanId`, 그리고 상속받은 스팬으로 설정된 `parentSpanId`를 가진 새 `TraceContext`를 반환합니다. 부모(및 현재 트레이스)가 없으면 새 루트 트레이스를 생성합니다. 여기에는 스팬 라이프사이클, 속성(attributes), `end()`가 **없습니다**. 이 모듈은 전파 전용입니다. 스팬 타이밍, 속성, 내보내기는 상위 텔레메트리 레이어(릴레이 모듈 또는 OTel 싱크)의 역할입니다.

## W3C `traceparent` 헤더 {#w3c-traceparent-header}

```typescript
// Parse incoming header
const trace = extractTraceparent('00-T-S-01');     // returns TraceContext
// or:
const trace = parseTraceparent('00-T-S-01');

// Serialise for outgoing
const header = formatTraceparent(trace);            // '00-T-S-01'
```

Netron은 RPC 호출 전반에 걸쳐 트레이스 컨텍스트를 전파하기 위해 내부적으로 이 헬퍼 함수들을 사용합니다.

## 수동 전파 {#manual-propagation}

`AsyncLocalStorage`는 워커 스레드, 큐 경계 또는 일부 Promise 풀 구현을 넘어서는 전파되지 않습니다. 다음과 같이 수동으로 캡처하고 복원하세요:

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

- **비즈니스 로직 내부에서 트레이스 컨텍스트를 수동으로 읽는 행위.**
  추상화의 의미를 퇴색시킵니다. 프레임워크의 전파 메커니즘을 신뢰하고, 트레이스 컨텍스트가 로그와 하위 호출에 자동으로 첨부되도록 두세요.
- **에러 페이로드에 트레이스 ID를 포함하는 행위.** 에러는 고유의 구조를 갖습니다. 트레이스 상관관계 분석은 에러에 ID를 담아 전달하는 것이 아니라 로그 수집기에서 `traceId`를 기준으로 이루어집니다.
- **비동기 경계에서 `withTrace`를 생략하는 행위.** 워커 스레드 등으로 전파되지 않은 트레이스 컨텍스트는 하위 작업과의 상관관계를 끊습니다. 반드시 캡처하고 복원하세요.

→ [Titan 개요](./overview.md)로 돌아가기.
