---
sidebar_position: 4
id: "ko/utilities/eventemitter"
slug: "/ko/docs/utilities/eventemitter"
title: "이벤트 이미터"
description: "병렬/순차/리듀스 패턴을 지원하는 비동기 이벤트 이미터입니다."
locale: "ko"
canonicalId: "utilities/eventemitter"
canonicalSha256: "fffd34ced15dffa7"
---

# @omnitron-dev/eventemitter {#omnitron-dev-eventemitter}

```bash
pnpm add @omnitron-dev/eventemitter
```

Node, Bun, 브라우저 환경에서 동작하는 비동기 우선 이벤트 이미터입니다(`eventemitter3` 의존성 없이 자체 구현). 표준 동기 이미터 위에 병렬/순차/리듀스 발행(emission) 패턴을 추가했으며, 와일드카드, 히스토리, 메트릭, 스케줄링을 지원하는 `EnhancedEventEmitter` 하위 클래스도 함께 제공합니다.

`packages/eventemitter/src/` 기준으로 검증되었습니다.

## 일반 동기 이미터를 그대로 쓰지 않는 이유 {#why-not-just-a-plain-sync-emitter}

Node 내장 `EventEmitter`는 등록 순서대로 핸들러를 **동기적으로** 호출합니다. 이는 흔히 마주치는 두 가지 경우에 적합하지 않습니다.

1. **병렬로 실행되어야 하는 비동기 핸들러** — 동기식 발행은 완료를 기다리지 않으므로 `.emit()` 호출에서 프로미스가 그대로 빠져나갑니다.
2. **파생 결과를 만들어 내는 비동기 핸들러** — 결과를 축약(reduce)하는 내장 방법이 없습니다.

이 패키지는 두 가지 문제를 모두 해결합니다. 표준 `on` / `once` / `emit` / `off` 인터페이스는 그대로 유지되며, 비동기 `emit*` 메서드가 추가로 제공됩니다.

## 빠른 시작 {#quick-start}

```typescript
import { EventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EventEmitter();

bus.on('user.created', async (user) => {
  await sendWelcomeEmail(user);
});

await bus.emitParallel('user.created', newUser);
```

> 기본 `EventEmitter`는 이벤트 맵에 대한 제네릭이 **아니며** 느슨한 `(event, ...args)` 타이핑을 사용합니다. 타입 안전한 매핑 이벤트(`emitTyped`), 와일드카드, 히스토리 및 메트릭이 필요한 경우 아래에 설명된 `EnhancedEventEmitter<TEventMap>`을 사용하시기 바랍니다.

## 네 가지 발행 패턴 {#four-emission-patterns}

| 메서드 | 동작 | 사용 사례 |
| ------ | ---- | -------- |
| `emit(event, ...args)` | 동기식 실행, `boolean` 반환 | 실행 후 무시(Fire-and-forget), 동기 핸들러 |
| `emitParallel(event, ...args)` | 모든 핸들러를 동시에 `await`하고 결과 배열로 이행(resolve) | 독립적인 부수 효과(이메일 + 로그 + 분석) |
| `emitSerial(event, ...args)` | 등록 순서대로 핸들러를 하나씩 `await`하고 결과 배열로 이행 | 순서에 민감한 파이프라인 |
| `emitReduce(event, ...args)` | 핸들러를 체이닝하며 각 핸들러가 이전 반환값을 전달받음 | 미들웨어를 통해 결과를 누적 생성 |
| `emitReduceRight(event, ...args)` | `emitReduce`와 동일하지만 역순으로 실행 | 우측 결합(Right-associative) 파이프라인 |

### `emitParallel` {#emitparallel}

```typescript
bus.on('order.placed', async (order) => sendConfirmation(order));
bus.on('order.placed', async (order) => updateInventory(order));
bus.on('order.placed', async (order) => trackAnalytics(order));

await bus.emitParallel('order.placed', order);
// All three handlers run concurrently; resolves when all complete.
// If any throws, the others still run; the error propagates.
```

### `emitSerial` {#emitserial}

```typescript
bus.on('migration.run', async () => createTables());
bus.on('migration.run', async () => seedDefaults());
bus.on('migration.run', async () => buildIndexes());

await bus.emitSerial('migration.run');
// Runs in order; awaits each before next.
// If one throws, subsequent handlers don't run.
```

### `emitReduce` {#emitreduce}

```typescript
bus.on('request.transform', async (req) => ({ ...req, signed: true }));
bus.on('request.transform', async (req) => ({ ...req, compressed: true }));
bus.on('request.transform', async (req) => ({ ...req, retries: 3 }));

const final = await bus.emitReduce('request.transform', initialReq);
// final = { ...initialReq, signed: true, compressed: true, retries: 3 }
```

시드(seed) 값은 이벤트 이름 뒤에 전달하는 인수이며, 각 핸들러는 이전 핸들러의 **반환값**을 자신의 인수로 전달받습니다. 미들웨어와 유사한 방식입니다.

## 동시성 제어 {#concurrency-control}

```typescript
const bus = new EventEmitter(3);     // or: bus.setConcurrency(3)

bus.on('image.process', heavyTransform);

// Even if you emit 100 events in a tight loop, at most 3
// instances of heavyTransform run concurrently.
for (const img of images) {
  bus.emitParallel('image.process', img);
}
```

제한된 리소스(데이터베이스 연결, 서드파티 API, CPU 집약적 작업)에 접근하는 핸들러가 한꺼번에 몰리는 현상을 방지하는 데 유용합니다.

## 구독 관리 {#subscription-management}

```typescript
const unsubscribe = bus.subscribe('user.created', handler);
// later:
unsubscribe();

// Or use once:
bus.once('user.created', handleFirstOnly);
```

`subscribe()`는 `() => void` 함수를 반환하므로 React의 `useEffect` 정리(cleanup) 함수에서 `.off()`를 사용하는 것보다 훨씬 깔끔합니다.

## 와일드카드 구독 {#wildcard-subscriptions}

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();   // wildcards on by default; delimiter '.'

bus.on('user.*', (data, metadata) => {
  // wildcard handlers receive (data, metadata); the matched event
  // name is in metadata.event
  console.log(`user event: ${metadata.event}`, data);
});

// Use emitEnhanced() / emitTyped() / emitAcknowledged() — plain sync emit()
// delegates to base EventEmitter.emit() and skips wildcards, metadata,
// history, and metrics.
await bus.emitEnhanced('user.created', user);    // matches
await bus.emitEnhanced('user.deleted', user);    // matches
await bus.emitEnhanced('order.placed', order);   // doesn't match
```

`EventEmitter`의 하위 클래스인 `EnhancedEventEmitter<TEventMap>`은 와일드카드와 네임스페이스 처리, 타입이 지정된 맵(`onTyped`, `emitTyped`), 확장 핸들러(`onEnhanced`, `subscribeEnhanced`), 수신 확인 전달(`emitAcknowledged` — 정적 `DeliverySubscriptions` 또는 `before` 인터셉터가 완료된 후 한 번 평가되는 지연 `() => DeliverySubscriptions` 공급자를 모두 허용하며, `Symbol.for('@omnitron-dev/eventemitter/ack-owner/v2')`를 통해 전달 프로토콜을 소유 클래스에 바인딩함), 배칭(`subscribeBatch`), 인터셉터(`addInterceptor`), `throttle`/`debounce`, `dispose()`, 그리고 히스토리, 메트릭, 스케줄링 기능을 추가합니다. 생성자는 `{ wildcard?, delimiter?, concurrency? }` 옵션을 받으며 `wildcard: false`로 설정하지 않는 한 와일드카드가 활성화됩니다. 여러 구분자 계층을 걸쳐 매칭하려면 `**`를 사용합니다.

> **중요:** `EnhancedEventEmitter`에서 일반 `.emit(event, ...args)`를 호출하면 스로틀/디바운스만 확인한 뒤 곧바로 `super.emit()`으로 위임됩니다. 즉, 와일드카드 리스너를 디스패치하거나 `metadata`를 첨부하거나 히스토리/메트릭을 기록하지 **않습니다**. 해당 기능을 사용하려면 `emitEnhanced()`, `emitTyped()` 또는 `emitAcknowledged()`를 사용해야 합니다. 또한 `EnhancedEventEmitter.emitReduce(event, data, initialValue, metadata?)`는 기본 `EventEmitter.emitReduce(event, ...args)`와 인수 시그니처가 다르다는 점에 유의하시기 바랍니다.

## 히스토리 {#history}

히스토리 기능은 `EnhancedEventEmitter`에 내장되어 있습니다. 활성화한 다음 조회하거나 재생할 수 있습니다.

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();
bus.enableHistory({ maxSize: 1_000, ttl: 60_000 });   // options: { maxSize?, ttl?, filter?, storage? }

await bus.emitEnhanced('user.created', user);

await bus.getHistory({ event: 'user.*' });   // EventFilter: { event?, from?, to?, tags?, correlationId? }
await bus.replay({ event: 'user.created' });
// Re-fires matching events through the bus (useful for debugging / disaster recovery)
```

기본적으로 제한된 버퍼(bounded buffer)인 `MemoryEventStorage`를 저장소로 사용하며, `EventStorage` 인터페이스를 구현한 커스텀 `storage`를 전달할 수도 있습니다. 히스토리를 직접 구성하려는 경우를 위해 `EventHistory` 및 `MemoryEventStorage` 클래스도 내보내집니다(export).

## 메트릭 {#metrics}

메트릭 기능 역시 `EnhancedEventEmitter`에 내장되어 있습니다.

```typescript
const bus = new EnhancedEventEmitter();
bus.enableMetrics({ slowThreshold: 100, sampleRate: 1 });

// Some time later:
const m = bus.getMetrics();
// {
//   eventsEmitted, eventsFailed,
//   eventCounts:       Map<event, count>,
//   errorCounts:       Map<event, count>,
//   avgProcessingTime: Map<event, ms>,
//   slowestEvents:     Array<{ event, duration }>,
//   listenerCount:     Map<event, count>,
//   memoryUsage,
// }

bus.getMetricsSummary();   // human-readable string
```

이벤트별 호출 횟수, 오류 횟수, 지연 시간(latency)을 수집합니다. 기반이 되는 수집기 클래스는 `MetricsCollector`로 내보내집니다.

## 예약 발행 {#scheduled-emissions}

스케줄링 기능은 `EnhancedEventEmitter`의 `schedule()` 메서드를 통해 내장되어 있습니다.

```typescript
const bus = new EnhancedEventEmitter();

// Fire once in 5 seconds:
bus.schedule('reminder.fire', { userId }, { delay: 5_000 });

// Fire at a specific time:
const id = bus.schedule('report.run', {}, { at: new Date('2026-01-01T00:00:00Z') });

// Cancel:
bus.cancelSchedule(id);
```

`ScheduleOptions`는 `{ delay?, at?, cron?, retry? }` 옵션을 지원합니다. 예약된 모든 발행 작업은 메모리에만 유지되므로 프로세스가 재시작되면 손실됩니다(선택적 `persistent` 필드는 TypeScript 인터페이스에만 존재하며 **구현되어 있지 않습니다**). 독립 실행형 `EventScheduler` 클래스(`schedule(event, data, options, emitFn)`, `cancel(id)`, `cancelAll()`)도 함께 내보내집니다.

## 스택 내 사용처 {#where-its-used-in-the-stack}

| 모듈 | 용도 |
| ---- | ---- |
| `titan-events` | `EventsService` / `EventBusService`의 기반 |
| `titan-telemetry-relay` | 텔레메트리 항목을 위한 내부 버스(`EventEmitter`의 하위 클래스) |
| Omnitron 데몬 | 하위 시스템 간 시그널링 |
| `titan-pm` | 프로세스 수명 주기 이벤트(`process:crash`, `pool:scaled` 등) |
| `titan-discovery` | 노드 레지스트리 이벤트 |

## 이 패키지와 `titan-events` 사용 기준 {#when-to-use-this-vs-titan-events}

| 요구 사항 | 권장 선택 |
| --------- | --------- |
| 단일 클래스/모듈 내에서 프로세스 내부 이미터가 필요한 경우 | 이 패키지 직접 사용 |
| DI, 스키마 검증, 영속성을 갖춘 Titan 통합 모듈이 필요한 경우 | [`titan-events`](../titan/modules/events.mdx) |
| 최소 한 번(at-least-once) 전달을 보장하는 프로세스 간 이벤트가 필요한 경우 | [`titan-notifications`](../titan/modules/notifications.mdx) |

이 패키지는 **기본 프리미티브(primitive)**이며, `titan-events`는 이를 감싸는 프레임워크 통합 계층입니다.

## 성능 {#performance}

| 연산 | 소요 시간 |
| ---- | -------- |
| 단일 동기 `emit()` | < 1 μs(`Map` 기반 리스너 조회) |
| N개의 비동기 핸들러가 있는 `emitParallel` | 가장 느린 핸들러의 소요 시간에 의해 결정됨 |
| N개의 비동기 핸들러가 있는 `emitSerial` | 모든 핸들러 소요 시간의 합 + Promise 오버헤드 |
| 와일드카드 매칭 | 발행당 O(handlers)(선형 탐색) |
| 구독 / 구독 해지 | O(1) |

## 참고 항목 {#see-also}

- [titan-events](../titan/modules/events.mdx) — 이 패키지를 기반으로 구축된 Titan 모듈
- [common](./common.md) — 형제 유틸리티(`pLimit`이 동시성 제한 기능을 구동함)
