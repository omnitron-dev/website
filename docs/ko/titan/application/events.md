---
sidebar_position: 5
id: "ko/titan/application/events"
slug: "/ko/docs/titan/application/events"
title: "애플리케이션 이벤트"
description: "프레임워크 이벤트 버스 — 어떤 이벤트가 발생하고, 무엇을 구독하며, 무엇을 무시해야 하는지 알아봅니다."
locale: "ko"
canonicalId: "titan/application/events"
canonicalSha256: "62090be699f21db4"
---

# 애플리케이션 이벤트 {#application-events}

커널은 `Application` 이벤트 버스를 통해 타입이 지정된 일련의 이벤트를 발행합니다. 프레임워크의 동작을 관찰하거나 런타임을 계측해야 할 때 구독해 사용할 수 있습니다.

## API {#api}

```typescript
import { ApplicationEvent } from '@omnitron-dev/titan';

app.on(ApplicationEvent.Started, (data) => { /* … */ });
app.off(ApplicationEvent.Started, handler);
app.once(ApplicationEvent.Started, (data) => { /* … */ });
app.emit(ApplicationEvent.Custom, { type: 'user.created', id, email });
```

`on`, `once`, `off`는 `ApplicationEvent` 열거형(enum) 값으로 타입이 지정되어 있습니다(반면 `emit`과 `emitAsync`는 `ApplicationEvent | string`을 받습니다). 핸들러는 `(data, meta?)`를 인자로 받으며, 여기서 `meta`는 이벤트 메타데이터를 전달합니다. 핸들러의 반환값은 무시됩니다.

## 프레임워크에서 발행하는 이벤트 {#framework-emitted-events}

| 열거형(Enum) | 문자열 값 | 페이로드 (커널이 발행하는 형태) |
| --- | --- | --- |
| `ApplicationEvent.Starting` | `'starting'` | _(없음)_ |
| `ApplicationEvent.Started` | `'started'` | _(없음)_ |
| `ApplicationEvent.Stopping` | `'stopping'` | _(없음)_ |
| `ApplicationEvent.Stopped` | `'stopped'` | _(없음)_ |
| `ApplicationEvent.Error` | `'error'` | 원본 `Error` (또는 버스에서 전달된 `{ error }`) |
| `ApplicationEvent.ModuleRegistered` | `'module:registered'` | `{ module }` |
| `ApplicationEvent.ModuleStarted` | `'module:started'` | `{ module }` |
| `ApplicationEvent.ModuleStopped` | `'module:stopped'` | `{ module }` |
| `ApplicationEvent.ConfigChanged` | `'config:changed'` | `{ config }` (전체 재구성) 또는 `{ key, value }` (`setConfig`) |
| `ApplicationEvent.HealthCheck` | `'health:check'` | _(예약됨; 커널 자체에서는 발행하지 않음)_ |
| `ApplicationEvent.Signal` | `'signal'` | `{ signal }` |
| `ApplicationEvent.UncaughtException` | `'uncaughtException'` | `{ error }` (또는 `{ error, recovered: true }`) |
| `ApplicationEvent.UnhandledRejection` | `'unhandledRejection'` | `{ reason, promise }` (또는 복구된 운영상 거부의 경우 `{ reason, promise, recovered: true }`) |
| `ApplicationEvent.StateSave` | `'state:save'` | _(없음)_ |
| `ApplicationEvent.ShutdownStart` | `'shutdown:start'` | `{ reason, details }` |
| `ApplicationEvent.ShutdownComplete` | `'shutdown:complete'` | `{ reason, success }` |
| `ApplicationEvent.ShutdownError` | `'shutdown:error'` | `{ reason, error }` |
| `ApplicationEvent.ShutdownTaskComplete` | `'shutdown:task:complete'` | `{ task }` |
| `ApplicationEvent.ShutdownTaskError` | `'shutdown:task:error'` | `{ task, error }` |
| `ApplicationEvent.LifecyclePhaseEvent` | `'lifecycle:phase'` | `LifecyclePhaseEvent` (`{ phase, kind, taskName?, error?, … }`) |
| `ApplicationEvent.ProcessExit` | `'process:exit'` | `{ code }` |
| `ApplicationEvent.Custom` | `'custom'` | 발행 주체에 따라 다름 |

전체 열거형은 `@omnitron-dev/titan/application` 또는 루트 배럴(root barrel)에서 `ApplicationEvent`로 내보내집니다.

## 타입이 지정된 핸들러 {#typed-handlers}

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.recordTyped('counter', 'app_shutdown_total', {
    app:     'my-api',
    reason,
    success: String(success),
  }, 1);
});
```

데이터 타입은 커널이 해당 이벤트에 대해 실제로 발행하는 형태를 따릅니다. 세부 필드 구조는 마이너 버전 간에 변경될 수 있으므로, 깊은 중첩 필드를 읽는 핸들러는 방어적으로 작성(옵셔널 체이닝 사용)하는 것이 좋습니다.

## 커스텀 이벤트 {#custom-events}

모듈은 `ApplicationEvent.Custom`을 통해 커스텀 페이로드를 발행할 수 있습니다(또는 `on` / `once` / `off`가 파라미터 타입을 `ApplicationEvent`로 제한하는 반면 `emit` / `emitAsync`는 `ApplicationEvent | string`을 허용하므로, 구독 시 커스텀 문자열 이벤트 이름을 `ApplicationEvent`로 캐스팅할 수도 있습니다):

```typescript
app.emit(ApplicationEvent.Custom, { type: 'user.created', id, email });
app.on(ApplicationEvent.Custom, (data) => { /* … */ });

// Or with a custom string channel (requires cast on `on` in strict TS):
app.emit('user.created', { id, email });
app.on('user.created' as ApplicationEvent, (data) => { /* … */ });
```

커스텀 이벤트는 꼭 필요한 경우에만 사용하세요. 서비스 간 도메인 이벤트에는 [`titan-events`](../modules/events) 모듈을 사용하는 편이 좋습니다. 이 모듈은 스키마 검증, 예약 전달, 구조화된 핸들러 구성을 제공합니다. 애플리케이션 이벤트 버스는 비즈니스 워크플로가 아니라 *프레임워크 수준*의 시그널링과 즉석의 경량 알림을 위한 것입니다.

## 주요 구독 패턴 {#common-subscriptions}

### 부팅 시간 측정 {#boot-timing}

`Started`는 페이로드를 전달하지 않으므로, 이벤트가 발생하는 시점에 `app.uptime`(시작 이후 경과 시간, ms)을 읽습니다:

```typescript
app.on(ApplicationEvent.Started, () => {
  metrics.recordTyped('histogram', 'app_boot_ms', { app: 'my-api' }, app.uptime);
});
```

### 충돌 시그널 {#crash-signals}

`Error`는 원본 `Error`를 전달합니다(인프로세스 이벤트 버스가 이를 `{ error }`로 감싸 전달할 수도 있으므로 방어적으로 처리하세요):

```typescript
app.on(ApplicationEvent.Error, (data) => {
  const error = data instanceof Error ? data : (data as { error?: Error }).error;
  oncall.page({ message: 'Titan lifecycle error', error });
});
```

### 설정 변경 감사 {#config-change-audit}

```typescript
app.on(ApplicationEvent.ConfigChanged, (data) => {
  // `{ config }` on a full reconfigure, `{ key, value }` on setConfig().
  audit.log('config.changed', data);
});
```

### 종료 기록 관리 {#shutdown-bookkeeping}

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.recordTyped('counter', 'app_shutdown_total', {
    app:     'my-api',
    reason,
    success: String(success),
  }, 1);
});
```

## 이벤트 순서 보장 {#event-ordering-guarantees}

- 동일한 단계(phase)에 대한 프레임워크 이벤트는 의존성 순서대로 발생합니다(라이프사이클 훅 자체의 순서와 동일합니다).
- 핸들러 내부에서 발행된 이벤트는 **동기적이고 재진입 가능한(re-entrant) 방식**으로 디스패치됩니다(내부 큐가 없으며, 중첩 이벤트의 리스너는 `emit()`이 외부 핸들러로 반환되기 전에 즉시 실행됩니다).
- `emit`은 핸들러의 완료를 **기다리지(await)** 않습니다. 동기적인 조정이 필요하다면 대신 라이프사이클 훅을 사용하세요.

## 안티패턴 {#anti-patterns}

- **핸들러에서 애플리케이션 상태 변경하기.** 핸들러는 관찰자입니다. 핸들러 내부에서 프로바이더를 시작하거나 중지하고 있다면, 실제로 필요한 것은 라이프사이클 훅일 가능성이 높습니다.
- **핸들러에서 오래 실행되는 비동기 작업 수행하기.** 핸들러는 대기(await)되지 않습니다. 무거운 작업을 수행하는 `async` 핸들러는 실행되겠지만, 이벤트 버스가 그 작업을 기다리며 후속 이벤트를 지연시키지는 않습니다. 오래 걸리는 작업은 예약된 작업(scheduled job)을 사용하고 핸들러에서 이를 트리거하세요.
- **사용자 이벤트를 전송 계층(transport)처럼 취급하기.** 애플리케이션 이벤트 버스는 인프로세스로 동작하며 전달 보장을 제공하지 않습니다. 프로세스 간 이벤트에는 Redis 기반의 `titan-events` 또는 notifications 모듈을 사용하세요.

이벤트를 발행하고 처리하는 프로바이더를 어디에 등록해야 하는지는 [모듈 정의하기](../modules-system/defining-modules.md)에서 설명합니다.
