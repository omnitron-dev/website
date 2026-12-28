---
sidebar_position: 3
id: "ko/titan/application/shutdown"
slug: "/ko/docs/titan/application/shutdown"
title: "정상 종료 (Graceful Shutdown)"
description: "강제 종료가 보장되는 단계별 종료입니다."
locale: "ko"
canonicalId: "titan/application/shutdown"
canonicalSha256: "f99875d408b51cd2"
---

# 정상 종료 (Graceful Shutdown) {#graceful-shutdown}

프로덕션 시스템은 다음 세 가지 상황에서 깔끔하게 종료되어야 합니다.

1. 오케스트레이터가 `SIGTERM`을 보낼 때(배포, 스케일 다운, 재시작).
2. 운영자가 Ctrl-C(`SIGINT`)를 눌렀을 때.
3. 프로세스 슈퍼바이저가 리로드 시그널(`SIGHUP`)을 보낼 때.

Titan은 진행 중인 작업과 관계없이 `gracefulShutdownTimeout` 이내에 강제 종료(hard exit)를 보장하는 단계별 종료 코디네이터로 이 세 가지 상황을 모두 처리합니다.

## 훅 기반 종료 {#hook-driven-shutdown}

대부분의 프로바이더에서는 종료 작업을 직접 등록하지 않고 `OnStop` 및/또는 `OnDestroy`를 구현합니다.

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnStop, OnDestroy {
  async onStop()    { await this.queue.drain(); }
  async onDestroy() { await this.metrics.flush(); }
}
```

종료 코디네이터는 의존성 역순으로 `onStop`을 실행한 다음 같은 순서로 `onDestroy`를 실행하고, 마지막으로 최종 강제 종료 보장을 수행합니다.

## 종료 트리거 {#triggering-shutdown}

| 발생 원인 | 동작 결과 |
| --- | --- |
| `await app.stop()` | 프로그래밍 방식 호출; reason = `ShutdownReason.Manual` |
| `SIGTERM` | 표준 오케스트레이터 중지; reason = `SIGTERM` |
| `SIGINT` | Ctrl-C; reason = `SIGINT` |
| `SIGHUP` | 리로드; reason = `SIGHUP` |
| 처리되지 않은 예외(Uncaught exception) | reason = `UncaughtException` |
| 처리되지 않은 거부(Unhandled rejection) | reason = `UnhandledRejection` |

종료 사유(`ShutdownReason` 열거형): `Manual`, `SIGTERM`, `SIGINT`,
`SIGHUP`, `Signal`, `UncaughtException`, `UnhandledRejection`,
`Timeout`, `Error`, `Reload`, `Upgrade`, `Maintenance`.

## `app.stop()` 옵션 {#appstop-options}

`IShutdownOptions`는 `{ timeout?, force?, graceful?, signal? }` 형태입니다.

```typescript
await app.stop({
  timeout:  10_000,   // override gracefulShutdownTimeout for this call
  force:    false,    // true → swallow hook/task/module errors, push to Stopped
  graceful: true,     // false → a module-stop error aborts (unless force)
});
```

`app.stop()`을 직접 호출하면 종료 작업 핸들러와 `ShutdownComplete` 이벤트에는 항상 `ShutdownReason.Manual`이 전달됩니다. 그 외의 사유 값(`SIGTERM`, `Maintenance` 등)은 `stop()`의 `reason` 필드가 아니라 내부 `shutdown(reason)` 진입점을 호출하는 시그널 또는 프로그래밍 방식 경로에서 전달됩니다.

`force`가 지정되지 않았거나 `false`인 상태에서 유한한 양수 `timeout`으로 `app.stop({ timeout })`을 직접 호출하면, Titan은 단일 단조 증가 데드라인(`performance.now() + timeout`)을 계산하고 그 남은 예산을 모든 정상 종료 단계에 공유합니다. 여기에는 인바운드 Netron 드레인, 역순 중지 훅(`Math.min(remaining, hook.timeout)`으로 상한 제한), 사용자 종료 작업, DI 인스턴스 해제, 모듈 `onStop` 및 `onDestroy`, Netron 트랜스포트 중지, 정리(cleanup) 핸들러, 최종 로거 플러시 턴이 포함됩니다. 데드라인을 소진시키는 동기 이벤트 루프 블로킹은 제어권이 반환되자마자 감지됩니다. 컨테이너 해제, 모듈 해제, Netron 중지 또는 정리 과정에서 발생한 데드라인 오류는 삼켜지지 않고 그대로 전파되며, 이후의 정리 핸들러는 시작되지 않습니다. `force: true`를 전달하면 단계별 최선 노력(best-effort) 타임아웃이 유지됩니다. 시그널 기반 종료는 계속해서 `gracefulShutdownTimeout`(기본값 `30_000`ms)을 사용합니다.

## Netron 작업 드레인 {#draining-netron-work}

프로바이더가 해제되기 전에 인바운드 게이트는 새로운 호출, 프로퍼티 읽기/쓰기 및 Netron 작업을 `SHUTTING_DOWN`으로 거부합니다. 이미 수락된 작업은 결과 또는 오류가 트랜스포트에 기록될 때까지 카운트 상태로 유지됩니다. 드레인에는 데드라인이 있으므로 종료 시간보다 오래 걸리는 작업의 완료까지는 보장할 수 없습니다.

연결이 먼저 끊어지면 대기 중인 호출자는 요청 타임아웃을 기다리는 대신 패킷 ID가 포함된 `TransportLostError`를 받게 됩니다. 응답이 유실되었다고 해서 변경(mutation)이 커밋되었는지 여부를 알 수 있는 것은 아니며, Netron이 이를 자동으로 재실행하지도 않습니다. 작업 ID나 상태를 기준으로 대조(reconcile)하고, 애플리케이션에서 정의한 멱등성 계약 하에서만 재시도하세요.

Netron을 중지하면 완료되지 않은 핸드셰이크와 재연결 타이머도 취소됩니다. 장수명(long-lived) 스트림과 이벤트 구독은 원래 연결에 종속되므로 명시적으로 다시 열어야 합니다. 해당 연결이 끊어져도 메시지가 유지되어야 한다면 내구성 있는 저널이나 아웃박스(outbox)를 사용하세요.

## 사용자 정의 종료 작업 {#custom-shutdown-tasks}

단일 프로바이더에 속하지 않는 작업은 애플리케이션에 직접 등록할 수 있습니다.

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

`ShutdownPriority`는 숫자형 열거형(낮을수록 먼저 실행)입니다:
`First (0)`, `VeryHigh (10)`, `High (20)`, `AboveNormal (30)`,
`Normal (50)`, `BelowNormal (70)`, `Low (80)`, `VeryLow (90)`,
`Last (100)`.

### 완료와 데드라인 {#completion-and-deadlines}

거부(reject)된 종료 핸들러는 실행이 끝난 것으로 간주됩니다. 비중요(noncritical) 작업이라면 Titan은 실패를 기록하고 정리 작업을 계속 진행합니다. 반면 데드라인이 만료된 핸들러는 여전히 쓰기 작업을 수행하거나 의존성을 사용하고 있을 수 있습니다. 이 경우 `critical`이 `false`이더라도 불완전한 종료로 처리됩니다. 후속 작업과 해제 단계는 시작되지 않으며 종료 과정은 `LifecycleTimeoutError`로 거부됩니다. 독립 실행형 컨트롤러는 0이 아닌 종료 코드로 프로세스를 종료합니다. 실패한 단계는 `phase-finish`를 발생시키지 않습니다.

이미 수락된 병렬 작업들은 해당 단계의 예산 내에서 함께 대기(join)됩니다. 순차 작업은 단조 증가 `performance.now()` 타이밍을 사용하여 남은 단계 예산을 직접 할당받습니다(더 짧은 작업 타임아웃이 있으면 그 값으로 상한이 제한됨). 순차 작업이 시작되기 전에 단계 예산이 만료되면 `LifecycleController`는 `taskName` 없이 `phase-timeout`을 발생시키고 `LifecycleTimeoutError`를 던지며, 작업 제한 시간을 넘긴 동기 블로킹 역시 완료 정산 시점에 보고됩니다. 중요(critical) 실패는 원래 원인(cause)을 보존하며, 여러 실패가 발생하면 집계됩니다. Application은 별도의 두 번째 타이머를 두거나 텔레메트리 이벤트에서 추론하지 않고 이 동일한 컨트롤러 결과를 사용합니다. 호출자는 독립 실행형 컨트롤러를 사용하든 Application 종료 작업을 사용하든 동일한 완료 계약을 보장받습니다.

데드라인은 임의의 JavaScript 실행을 강제로 중단하거나 원격 쓰기를 되돌릴 수 없습니다. 임베디드 호스트는 불완전한 종료를 실패로 취급해야 하며, 끝나지 않은 작업이 여전히 접근할 수 있는 리소스를 재사용하거나 해제하지 말아야 합니다. 명시적인 강제 중지 정책은 정상 완료와 별개입니다. 수신 측의 증거나 멱등성 계약 없이 타임아웃된 비즈니스 효과를 재시도하지 마세요.

## 독립 실행형 `LifecycleController` (`@omnitron-dev/titan/lifecycle`) {#standalone-lifecycle-controller}

전체 Titan `Application`을 부팅하지 않는 스크립트와 워커 프로세스에서도 `@omnitron-dev/titan/lifecycle`(`LifecycleController`, `LifecycleTimeoutError`, `bucketOf`, `LifecycleControllerOptions`, `LifecyclePhase`, `LifecyclePhaseEvent`)에서 동일한 단계별 종료 코디네이터를 직접 사용할 수 있습니다.

```typescript
import {
  LifecycleController,
  LifecycleTimeoutError,
  bucketOf,
} from '@omnitron-dev/titan/lifecycle';

const lifecycle = new LifecycleController({
  bucketTimeoutMs: 10_000,
  totalTimeoutMs: 30_000,
  onPhaseEvent: (ev) => {
    console.info(ev.phase, ev.kind);
  },
});

const drainPhase = bucketOf(20); // maps numeric priority to its LifecyclePhase bucket
lifecycle.register({
  id: 'drain-worker',
  name: `drain-worker (${drainPhase})`,
  priority: 20,
  handler: async () => {
    // flush buffers and close connections
  },
});

lifecycle.installSignalHandlers();

export async function stopWorker() {
  try {
    await lifecycle.shutdown('manual');
  } catch (err) {
    if (err instanceof LifecycleTimeoutError) throw err;
    throw err;
  }
}
```

테스트에서는 `LifecycleController`가 테스트 러너 프로세스를 종료하는 대신 종료 코드를 보고하도록 `setExitOverride(fn)`를 사용하세요.

## 강제 종료 보장 {#the-hard-exit-guarantee}

코디네이터는 전체 종료 과정에 대해 워치독(watchdog) 타이머를 실행합니다.

```typescript
gracefulShutdownTimeout: 30_000  // default
```

종료가 완료되기 전에 타이머가 만료되면 프로세스는 0이 아닌 코드로 종료됩니다. 잘못 동작하는 핸들러가 프로세스를 영원히 붙잡아 둘 수 없도록 하기 위함입니다.

> **이것이 중요한 이유.** 절반만 닫힌(half-closed) 연결 때문에 `await db.disconnect()` 하나가 멈춰 버리면 전체 프로세스가 교착 상태(deadlock)에 빠질 수 있습니다. 프로덕션 환경에서 이는 오케스트레이터의 재시작 루프가 멈추고, 배포가 중단되며, 온콜 담당자에게 장애 호출이 간다는 것을 의미합니다. 강제 종료는 훨씬 나은 선택입니다. 강제 종료는 복구할 수 있지만, 기약 없는 행(hang) 상태는 복구할 수 없기 때문입니다.

## 자동 바인딩 비활성화 {#disabling-auto-binding}

테스트 하네스, 다른 프레임워크, Electron 렌더러 등 더 큰 Node.js 프로세스 내부에 Titan을 임베드하는 경우 `disableGracefulShutdown: true`를 설정하세요. Titan이 시그널 핸들러를 바인딩하지 않으므로 `app.stop()`을 직접 호출하면 됩니다.

```typescript
const app = await Application.create({
  modules: [AppModule],
  disableGracefulShutdown: true,
});
```

## 관찰 가능성 {#observability}

종료 코디네이터는 Application 이벤트 버스를 통해 다음 이벤트를 발행합니다.

| 이벤트 | 페이로드 |
| --- | --- |
| `ApplicationEvent.ShutdownStart` | `{ reason, details }` |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }` |
| `ApplicationEvent.ShutdownTaskError` | `{ task, error }` |
| `ApplicationEvent.ShutdownComplete` | `{ reason, success }` |
| `ApplicationEvent.ShutdownError` | `{ reason, error }` |

단계별 타이밍은 `ApplicationEvent.LifecyclePhaseEvent`(`phase`, `kind` 및 타이밍 필드를 포함한 `LifecyclePhaseEvent`)를 통해 전달되며, 소요 시간 히스토그램을 기록하기에 적합한 위치입니다. 프로덕션 환경에서 구독하여 종료 결과를 기록하세요.

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.counter('app.shutdown', { reason, success: String(success) }).inc();
});
```

## 안티패턴 {#anti-patterns}

- **`onStop`/`onDestroy` 외부에서 실행되는 장기 작업.** 종료 시 정리가 필요한 모든 작업은 `setTimeout`으로 시작하지 말고 라이프사이클 인터페이스를 통해 연결해야 합니다.
- **종료 작업에서 오류를 잡아(catch) 삼키고 계속 진행하기.** 실패한 작업은 오류를 조용히 삼키지 말고 실패해야 합니다(그래야 코디네이터가 다음 단계로 넘어가거나 에스컬레이션할 수 있습니다). 코디네이터는 이미 실패를 격리합니다.
- **종료 중에 새로운 비동기 작업 생성하기.** 프레임워크는 반환되지 않은 프로미스를 기다릴 수 없습니다. 종료 중에 `setTimeout` 등으로 작업을 예약하면 강제 종료 시 그대로 중단됩니다.
- **긴 블로킹 동기 코드.** 코디네이터는 비동기 작업에만 타임아웃을 적용할 수 있습니다. 30초짜리 동기 CPU 루프는 중단되지 않습니다.
