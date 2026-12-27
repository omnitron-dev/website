---
sidebar_position: 3
id: "ko/titan/application/shutdown"
slug: "/ko/docs/titan/application/shutdown"
title: "정상 종료 (Graceful Shutdown)"
description: "강제 종료를 보장하는 단계별 종료 처리입니다."
locale: "ko"
canonicalId: "titan/application/shutdown"
canonicalSha256: "822c61fd9223dc66"
---

# 정상 종료 (Graceful Shutdown) {#graceful-shutdown}

프로덕션 시스템은 다음 세 가지 상황에서 깔끔하게 종료되어야 합니다.

1. 오케스트레이터가 `SIGTERM`을 전송하는 경우(배포, 스케일 다운, 재시작).
2. 운영자가 Ctrl-C(`SIGINT`)를 누른 경우.
3. 프로세스 슈퍼바이저가 리로드 시그널(`SIGHUP`)을 보내는 경우.

Titan은 진행 중인 작업과 관계없이 `gracefulShutdownTimeout` 내에 강제 종료(hard exit)를 보장하는 단계별 종료 코디네이터를 통해 이 세 가지 상황을 모두 처리합니다.

## 훅 기반 종료 {#hook-driven-shutdown}

대부분의 프로바이더에서는 종료 작업을 직접 등록할 필요 없이 `OnStop` 및/또는 `OnDestroy`를 구현하면 됩니다.

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnStop, OnDestroy {
  async onStop()    { await this.queue.drain(); }
  async onDestroy() { await this.metrics.flush(); }
}
```

종료 코디네이터는 의존성 역순으로 `onStop`을 실행한 뒤, 같은 순서로 `onDestroy`를 실행하고, 마지막으로 강제 종료 보장을 수행합니다.

## 종료 트리거 {#triggering-shutdown}

| 트리거 소스 | 동작 |
| -------------------------- | ----------------------------------------------------------- |
| `await app.stop()` | 프로그래밍 방식 호출; reason = `ShutdownReason.Manual` |
| `SIGTERM` | 표준 오케스트레이터 중지; reason = `SIGTERM` |
| `SIGINT` | Ctrl-C; reason = `SIGINT` |
| `SIGHUP` | 리로드; reason = `SIGHUP` |
| 처리되지 않은 예외 (Uncaught exception) | reason = `UncaughtException` |
| 처리되지 않은 거부 (Unhandled rejection) | reason = `UnhandledRejection` |

종료 사유(`ShutdownReason` 열거형): `Manual`, `SIGTERM`, `SIGINT`, `SIGHUP`, `Signal`, `UncaughtException`, `UnhandledRejection`, `Timeout`, `Error`, `Reload`, `Upgrade`, `Maintenance`.

## `app.stop()` 옵션 {#appstop-options}

`IShutdownOptions`의 형태는 `{ timeout?, force?, graceful?, signal? }`입니다.

```typescript
await app.stop({
  timeout:  10_000,   // override gracefulShutdownTimeout for this call
  force:    false,    // true → swallow hook/task/module errors, push to Stopped
  graceful: true,     // false → a module-stop error aborts (unless force)
});
```

`app.stop()`을 직접 호출하면 종료 작업 핸들러와 `ShutdownComplete` 이벤트에는 항상 `ShutdownReason.Manual`이 전달됩니다. 그 외 사유 값(`SIGTERM`, `Maintenance` 등)은 `stop()`의 `reason` 필드가 아니라 내부 `shutdown(reason)` 진입점을 호출하는 시그널 또는 프로그래밍 방식 경로에서 전달됩니다.

## Netron 작업 드레이닝 {#draining-netron-work}

프로바이더 정리에 앞서 인바운드 게이트(inbound gate)는 새로운 호출, 프로퍼티 읽기/쓰기, Netron 작업을 `SHUTTING_DOWN`으로 거부합니다. 이미 수락된 작업은 결과나 오류가 전송 계층에 기록될 때까지 카운트가 유지됩니다. 드레이닝에는 제한 시간이 있으므로 종료 시점을 넘겨 실행되는 작업의 완료까지는 보장할 수 없습니다.

연결이 먼저 끊어지면 대기 중인 호출자는 요청 타임아웃을 기다리지 않고 패킷 ID가 포함된 `TransportLostError`를 받습니다. 응답이 유실되었다고 해서 변경(mutation)이 커밋되었는지 여부는 알 수 없으며, Netron은 이를 자동으로 재전송하지 않습니다. 작업 ID 또는 상태를 기준으로 정합성을 맞추고, 애플리케이션에서 정의한 멱등성(idempotency) 계약이 있는 경우에만 재시도하세요.

Netron을 중지하면 완료되지 않은 핸드셰이크와 재연결 타이머도 취소됩니다. 수명이 긴 스트림과 이벤트 구독은 원래 연결에 종속되므로 명시적으로 다시 열어야 하며, 메시지가 해당 연결 종료 이후에도 유지되어야 한다면 내구성 있는 저널이나 아웃박스(outbox)를 사용하세요.

## 커스텀 종료 작업 {#custom-shutdown-tasks}

특정 단일 프로바이더에 속하지 않는 작업은 애플리케이션에 직접 등록합니다.

```typescript
import { ShutdownPriority } from '@omnitron-dev/titan';

app.registerShutdownTask({
  id:       'audit.flush',
  name:     'Flush audit log',
  priority: ShutdownPriority.High,
  timeout:  5_000,
  handler:  async () => {
    await auditClient.flush();
  },
});

// Later, if you no longer want this task:
app.unregisterShutdownTask('audit.flush');
```

`ShutdownPriority`는 숫자형 열거형입니다(값이 낮을수록 먼저 실행됩니다):
`First (0)`, `VeryHigh (10)`, `High (20)`, `AboveNormal (30)`, `Normal (50)`, `BelowNormal (70)`, `Low (80)`, `VeryLow (90)`, `Last (100)`.

### 완료 및 제한 시간 {#completion-and-deadlines}

오류로 거부(reject)된 종료 핸들러는 실행이 완료된 것으로 간주됩니다. 비핵심(noncritical) 작업이라면 Titan은 실패를 기록하고 정리 작업을 계속 진행합니다. 반면 제한 시간이 만료된 핸들러는 여전히 데이터를 기록 중이거나 의존성을 사용 중일 수 있습니다. 이 경우 `critical`이 false더라도 불완전한 종료로 처리되어 후속 작업과 리소스 해제 단계가 시작되지 않으며, 종료는 `LifecycleTimeoutError`와 함께 거부됩니다. 독립 실행형 컨트롤러는 0이 아닌 종료 코드로 프로세스를 종료합니다. 실패한 단계는 `phase-finish` 이벤트를 발생시키지 않습니다.

이미 수락된 병렬 작업들은 단계 예산(phase budget) 내에서 조인(join)됩니다. 핵심(critical) 실패는 원인을 보존하며, 여러 실패가 발생하면 함께 집계됩니다. Application은 별도의 두 번째 타이머를 두거나 텔레메트리 이벤트에서 추론하지 않고 동일한 컨트롤러 결과를 그대로 사용합니다. 호출자는 독립 실행형 컨트롤러를 사용하든 Application 종료 작업을 사용하든 동일한 완료 계약을 보장받습니다.

제한 시간은 임의의 JavaScript 실행을 강제로 중단시키거나 이미 전송된 원격 쓰기를 되돌릴 수 없습니다. 임베디드 호스트는 불완전한 종료를 실패로 취급해야 하며, 완료되지 않은 작업이 여전히 접근할 수 있는 리소스를 재사용하거나 해제하지 않아야 합니다. 명시적 강제 중지(force-stop) 정책은 정상 완료와 별개입니다. 수신 측의 증거나 멱등성 계약 없이 타임아웃된 비즈니스 효과를 재시도하지 마세요.

## 강제 종료 보장 {#the-hard-exit-guarantee}

코디네이터는 전체 종료 과정에 대해 워치독(watchdog) 타이머를 실행합니다.

```typescript
gracefulShutdownTimeout: 30_000  // default
```

종료가 완료되기 전에 타이머가 만료되면 프로세스는 0이 아닌 종료 코드로 종료됩니다. 오작동하는 핸들러가 프로세스를 영원히 붙잡아 둘 수 없도록 하기 위함입니다.

> **이것이 중요한 이유.** 연결이 반쯤 닫힌(half-closed) 상태여서 멈춰 버린
> 단 하나의 `await db.disconnect()` 호출이 전체 프로세스를 교착 상태에 빠뜨릴
> 수 있습니다. 프로덕션 환경에서는 이로 인해 오케스트레이터의 재시작 루프가
> 멈추고, 배포가 중단되며, 온콜(on-call) 담당자에게 장애 알림이 울립니다.
> 강제 종료는 훨씬 나은 선택입니다. 강제 종료는 복구할 수 있지만, 무한 대기는
> 복구할 수 없기 때문입니다.

## 자동 바인딩 비활성화 {#disabling-auto-binding}

더 큰 Node.js 프로세스(테스트 하네스, 다른 프레임워크, Electron 렌더러 등) 내부에 Titan을 임베드하는 경우 `disableGracefulShutdown: true`를 설정하세요. Titan이 시그널 핸들러를 바인딩하지 않으므로 직접 `app.stop()`을 호출하면 됩니다.

```typescript
const app = await Application.create({
  modules: [AppModule],
  disableGracefulShutdown: true,
});
```

## 관측성 {#observability}

종료 코디네이터는 Application 이벤트 버스를 통해 다음 이벤트를 발생시킵니다.

| 이벤트 | 페이로드 |
| ------------------------------------ | --------------------------------------------- |
| `ApplicationEvent.ShutdownStart` | `{ reason, details }` |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }` |
| `ApplicationEvent.ShutdownTaskError` | `{ task, error }` |
| `ApplicationEvent.ShutdownComplete` | `{ reason, success }` |
| `ApplicationEvent.ShutdownError` | `{ reason, error }` |

단계별 소요 시간은 `ApplicationEvent.LifecyclePhaseEvent`(`phase`, `kind` 및 타이밍 필드를 포함하는 `LifecyclePhaseEvent`)를 통해 전달되며, 소요 시간 히스토그램을 기록하기에 적합한 지점입니다. 프로덕션 환경에서 이를 구독하여 종료 결과를 기록하세요.

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.counter('app.shutdown', { reason, success: String(success) }).inc();
});
```

## 안티패턴 {#anti-patterns}

- **`onStop`/`onDestroy` 외부에서 장시간 실행되는 작업.** 종료 시 정리가
  필요한 모든 작업은 `setTimeout`으로 시작하지 말고 생명주기 인터페이스를
  통해 연결해야 합니다.
- **종료 작업에서 오류를 잡아 넘기고 계속 진행하는 행위.** 실패한 작업은
  조용히 오류를 삼키지 말고 실패로 처리해야 코디네이터가 다음 단계로
  넘어가거나 상위 수준으로 전파할 수 있습니다. 코디네이터는 이미 실패를
  격리해 처리합니다.
- **종료 중에 새로운 비동기 작업을 생성하는 행위.** 프레임워크는 반환되지
  않은 프로미스를 기다릴 수 없습니다. 종료 중에 `setTimeout` 등으로 새 작업을
  예약하면 강제 종료 시 그대로 중단됩니다.
- **장시간 블로킹되는 동기 코드.** 코디네이터는 비동기 작업에만 타임아웃을
  적용할 수 있습니다. 30초 동안 실행되는 동기식 CPU 루프는 중단되지 않습니다.
