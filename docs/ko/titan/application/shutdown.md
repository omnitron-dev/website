---
sidebar_position: 3
id: "ko/titan/application/shutdown"
slug: "/ko/docs/titan/application/shutdown"
title: "그레이스풀 셧다운"
description: "강제 종료가 보장되는 단계별 종료 처리."
locale: "ko"
canonicalId: "titan/application/shutdown"
canonicalSha256: "a4f7299161014eb5"
---

# 그레이스풀 셧다운 {#graceful-shutdown}

운영 환경의 시스템은 다음 세 가지 조건에서 정상적으로 종료되어야 합니다.

1. 오케스트레이터가 `SIGTERM`을 전송할 때(배포, 스케일 다운, 재시작).
2. 운영자가 Ctrl-C(`SIGINT`)를 눌렀을 때.
3. 프로세스 슈퍼바이저가 리로드(`SIGHUP`) 신호를 보낼 때.

Titan은 진행 중인 작업 여부와 관계없이 `gracefulShutdownTimeout` 내에 강제 종료를 보장하는 단계별 종료 코디네이터로 이 세 가지 상황을 모두 처리합니다.

## 훅 기반 종료 {#hook-driven-shutdown}

대부분의 프로바이더에서는 종료 작업을 직접 등록할 필요가 없습니다. 프로바이더에는 `OnDestroy`(`onDestroy()` / `dispose()` / `@PreDestroy`)를 구현하고, 모듈 수준 종료 작업에는 `@Module` 클래스의 `onStop(app)`(또는 `app.onStop(...)`)을 구현하면 됩니다. (Nexus DI는 `@Injectable()` / `@Service()` 프로바이더에서 `onStop()`이 아니라 `onDestroy()` / `dispose()`를 호출하며, 프로바이더가 `dispose()`와 `onDestroy()`를 모두 정의한 경우 `dispose()`만 실행됩니다.)

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnDestroy {
  async onDestroy() {
    await this.queue.drain();
    await this.metrics.flush();
  }
}
```

종료 코디네이터는 인바운드 Netron 작업을 드레이닝(drain)하고, `app.onStop()` 훅과 사용자 정의 종료 작업을 실행한 뒤, 역순 의존성 순서로 DI 프로바이더 인스턴스(`onDestroy` / `dispose`)를 정리하고 모듈의 `onStop` / `onDestroy` 훅을 실행하며, 마지막으로 최종 강제 종료 보장을 적용합니다.

## 종료 트리거 {#triggering-shutdown}

| 소스 | 동작 |
| -------------------------- | ----------------------------------------------------------- |
| `await app.stop()` | 프로그래밍 방식 호출; 사유 = `ShutdownReason.Manual` |
| `SIGTERM` | 표준 오케스트레이터 중지; 사유 = `SIGTERM` |
| `SIGINT` | Ctrl-C; 사유 = `SIGINT` |
| `SIGHUP` | 리로드; `Application`에서의 사유 = `ShutdownReason.Reload` (독립형 `LifecycleController`는 `'SIGHUP'` 사용) |
| Uncaught exception | 사유 = `UncaughtException` |
| Unhandled rejection | 사유 = `UnhandledRejection` |

사유 목록(`ShutdownReason` 열거형): `Manual`, `SIGTERM`, `SIGINT`,
`SIGHUP`, `Signal`, `UncaughtException`, `UnhandledRejection`,
`Timeout`, `Error`, `Reload`, `Upgrade`, `Maintenance`.

## `app.stop()` 옵션 {#appstop-options}

`IShutdownOptions`의 형태는 `{ timeout?, drainTimeout?, force?, graceful?, signal? }`입니다
(`drainTimeout`은 설정된 경우 `TITAN_DRAIN_TIMEOUT_MS`를 기본값으로 사용합니다):

```typescript
await app.stop({
  timeout:      10_000, // override gracefulShutdownTimeout for this call
  drainTimeout: 5_000,  // bound inbound Netron drain wait
  force:        false,  // true → swallow hook/task/module errors, push to Stopped
  graceful:     true,   // false → a module-stop error aborts (unless force)
});
```

`app.stop()`을 직접 호출하면 종료 작업 핸들러와 `ShutdownComplete` 이벤트에 항상
`ShutdownReason.Manual`이 보고됩니다. 다른 사유 변형(`SIGTERM`, `Maintenance` 등)은
`stop()`의 `reason` 필드가 아니라 내부 `shutdown(reason)` 진입점을 호출하는
시그널 또는 프로그래밍 방식 경로에서 전달됩니다.

`force`가 지정되지 않았거나 `false`인 상태에서 유한한 양수의 `timeout`을 지정하여
`app.stop({ timeout })`을 직접 호출하면, Titan은 단일 단조(monotonic) 데드라인
(`performance.now() + timeout`)을 계산하고 남은 예산을 모든 그레이스풀 중지 단계에 공유합니다.
여기에는 인바운드 Netron 드레이닝, 역순 중지 훅(`Math.min(remaining, hook.timeout)`으로
상한 제한), 사용자 종료 작업, DI 인스턴스 해제, 모듈 `onStop` 및 `onDestroy`, Netron
트랜스포트 중지, 정리(cleanup) 핸들러, 그리고 최종 로거 플러시 턴이 포함됩니다.
데드라인을 소진시키는 동기식 이벤트 루프 블로킹은 제어권이 반환되는 즉시 감지되며,
컨테이너 해제, 모듈 해제, Netron 중지 또는 정리 중에 발생한 데드라인 오류는 삼켜지지 않고
그대로 전파되며 이후 정리 핸들러는 시작되지 않습니다. `force: true`를 전달하면
단계별 최선형(best-effort) 타임아웃이 유지됩니다. 시그널 기반 종료는 계속해서
`gracefulShutdownTimeout`(기본값 `30_000` ms)을 사용합니다.

## Netron 작업 드레이닝 {#draining-netron-work}

프로바이더 해제 전에 인바운드 게이트는 새로운 호출, 프로퍼티 읽기/쓰기 및 Netron 작업을 `SHUTTING_DOWN`으로 거부합니다. 이미 수락된 작업은 그 결과 또는 오류가 트랜스포트에 기록될 때까지 카운트 상태로 유지됩니다. 드레이닝에는 데드라인이 있으므로 종료 시간을 초과하는 작업의 완료까지 보장할 수는 없습니다.

연결이 먼저 끊어지면 대기 중인 호출자는 요청 타임아웃을 기다리는 대신 패킷 ID가 포함된 `TransportLostError`를 받습니다. 응답이 유실되었다고 해서 변경(mutation)이 커밋되었는지 여부를 알 수는 없으며, Netron은 이를 자동으로 재실행하지 않습니다. 작업 ID나 상태를 기준으로 조정(reconcile)하고, 애플리케이션에 정의된 멱등성(idempotency) 계약 하에서만 재시도하십시오.

Netron을 중지하면 완료되지 않은 핸드셰이크와 재연결 타이머도 취소됩니다. 수명이 긴 스트림과 이벤트 구독은 원래 연결에 종속되므로 명시적으로 다시 열어야 하며, 메시지가 해당 연결을 넘어 유지되어야 하는 경우에는 영속 저널(durable journal) 또는 아웃박스(outbox)를 사용하십시오.

## 사용자 정의 종료 작업 {#custom-shutdown-tasks}

단일 프로바이더에 속하지 않는 작업은 애플리케이션에 직접 등록하십시오:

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

`ShutdownPriority`는 숫자형 열거형입니다(낮을수록 먼저 실행됨):
`First (0)`, `VeryHigh (10)`, `High (20)`, `AboveNormal (30)`,
`Normal (50)`, `BelowNormal (70)`, `Low (80)`, `VeryLow (90)`,
`Last (100)`.

### 완료 및 데드라인 {#completion-and-deadlines}

reject된 종료 핸들러는 이미 완료된 상태입니다. 해당 작업이 critical하지 않다면 Titan은
실패를 기록하고 정리 작업을 계속 진행합니다. 반면 데드라인이 만료된 핸들러는 여전히
쓰기 작업을 수행하거나 의존성을 사용 중일 수 있습니다. 이 결과는 `critical`이 `false`인
경우에도 미완료 종료(incomplete shutdown)로 간주되며, 후속 작업과 해제 단계는 시작되지 않고
종료 프로세스는 `LifecycleTimeoutError`로 reject됩니다. 독립형 컨트롤러는 0이 아닌
종료 코드로 종료됩니다. 실패한 단계는 `phase-finish`를 발생시키지 않습니다.

이미 수락된 병렬 작업은 단계 예산 내에서 합류(join)됩니다. 순차 작업은
단조 `performance.now()` 타이밍을 사용하여 남은 단계 예산을 직접 할당받습니다
(더 짧은 작업 타임아웃이 있으면 그 값으로 상한 제한됨). 순차 작업이 시작되기 전에
단계 예산이 만료되면 `LifecycleController`는 `taskName` 없이 `phase-timeout`을 발생시키고
`LifecycleTimeoutError`를 throw하며, 작업 제한을 초과하는 동기식 블로킹 역시 정산(settlement)
시점에 보고됩니다. critical한 실패는 원인(cause)을 보존하며, 여러 실패가 발생한 경우
집계됩니다. `Application`은 두 번째 타이머를 두거나 텔레메트리 이벤트에서 추론하지 않고
동일한 컨트롤러 결과를 그대로 사용합니다. 호출자는 독립형 컨트롤러를 사용하든
`Application` 종료 작업을 사용하든 동일한 완료 계약을 적용받습니다.

데드라인은 임의의 JavaScript 실행을 강제 중단하거나 원격 쓰기를 되돌릴 수 없습니다.
임베디드 호스트는 미완료 종료를 실패로 취급해야 하며, 끝나지 않은 작업이 여전히
접근할 수 있는 리소스를 재사용하거나 해제하지 않아야 합니다. 명시적 강제 중지 정책은
정상 완료와 별개입니다. 수신 측의 확인 증거나 멱등성 계약 없이는 타임아웃된 비즈니스 효과를
재시도하지 마십시오.

## 독립형 `LifecycleController` (`@omnitron-dev/titan/lifecycle`) {#standalone-lifecycle-controller}

전체 Titan `Application`을 부팅하지 않는 스크립트나 워커 프로세스에서도
`@omnitron-dev/titan/lifecycle`의 동일한 단계별 종료 코디네이터
(`LifecycleController`, `LifecycleTimeoutError`, `bucketOf`, `LifecycleControllerOptions`,
`LifecyclePhase`, `LifecyclePhaseEvent`)를 직접 사용할 수 있습니다:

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

테스트에서는 `LifecycleController`가 테스트 러너 프로세스를 종료하지 않고
종료 코드만 보고하도록 `new LifecycleController({ exitOverride: (code) => false })`처럼
`exitOverride: (code) => false`를 전달하십시오.

### 준비된 작업 게이팅 (`PreparedWork`) {#prepared-work-gating}

`@omnitron-dev/titan/lifecycle`은 검증된 서빙 세대(serving-generation) 준비 상태 뒤에서
부수 효과를 동반하는 백그라운드 작업을 게이팅하기 위한 `PreparedWork`와
`PreparedOperation`도 내보냅니다(Omnitron의 `activation: 'after-ready'`
프로세스 훅 `hooks.prepare(app, signal)`에서 사용됨):

```typescript
import { PreparedWork, type PreparedOperation } from '@omnitron-dev/titan/lifecycle';

export async function runPreparedPoller(operationId: string) {
  const work = await PreparedWork.prepare(async (): Promise<PreparedOperation> => ({
    operationId,
    claim:    async () => 'claimed',
    activate: async () => { /* start polling once all workers & probes pass */ },
    drain:    async () => { /* stop accepting work & await active cycle */ },
  }));

  await work.claim();
  await work.activate();
  await work.drain();
}
```

`PreparedWork.prepare(fn)`은 `fn`에 `AbortSignal`을 전달하고, 반환된
`PreparedOperation`(`operationId`, `claim`, `activate`, `drain`)을 검증하며,
실패 시 자동으로 드레이닝합니다. 확인된 서빙 세대만 작업을 활성화하도록
`await work.activate()` 전에 `await work.claim()`을 호출하고(반복되는 RPC 호출은
동일한 결과에 합류함), 종료 중 준비되었거나 활성 상태인 작업이 깔끔하게 정산되도록
프로바이더 해제 전에 `await work.drain()`을 호출하십시오.

## 강제 종료 보장 {#the-hard-exit-guarantee}

코디네이터는 전체 종료 과정에 대해 워치독(watchdog) 타이머를 실행합니다:

```typescript
gracefulShutdownTimeout: 30_000  // default
```

종료가 완료되기 전에 타이머가 만료되면 프로세스는 0이 아닌 코드로 종료됩니다.
오작동하는 핸들러가 프로세스를 영원히 붙잡아 둘 수 없습니다.

> **이것이 중요한 이유.** 연결이 반열림(half-closed) 상태여서 멈춰 버린
> 단 하나의 `await db.disconnect()` 호출만으로도 전체 프로세스가 데드락에
> 빠질 수 있습니다. 운영 환경에서는 이로 인해 오케스트레이터의 재시작 루프가
> 멈추고, 배포가 중단되며, 온콜 담당자에게 장애 알림이 울리게 됩니다. 강제 종료가
> 훨씬 낫습니다. 강제 종료는 복구할 수 있지만 무한 대기는 복구할 수 없기 때문입니다.

## 자동 바인딩 비활성화 {#disabling-auto-binding}

더 큰 Node.js 프로세스(테스트 하네스, 다른 프레임워크, Electron 렌더러) 내부에
Titan을 임베드하는 경우 `processHandlers: false`를 설정하여 Titan이
`SIGTERM` / `SIGINT` / `SIGHUP` 또는 치명적 오류 핸들러를 바인딩하지 않도록 하십시오
(이 경우 `app.stop()`은 직접 호출해야 합니다). `disableGracefulShutdown: true`는 이와 별개입니다.
이는 Titan의 세 가지 기본 종료 작업(`ShutdownPriority.Last`의 `flush-logs`,
`ShutdownPriority.High`의 `close-connections`, `ShutdownPriority.VeryHigh`의
`save-state`)을 시딩하는 것만 건너뜁니다.

```typescript
const app = await Application.create({
  modules:                 [AppModule],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

## 관측 가능성 {#observability}

종료 코디네이터는 `Application` 이벤트 버스를 통해 다음 이벤트를 발생시킵니다:

| 이벤트 | 페이로드 |
| ------------------------------------ | --------------------------------------------- |
| `ApplicationEvent.ShutdownStart` | `{ reason, details }` |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }` |
| `ApplicationEvent.ShutdownTaskError` | `{ task, error }` |
| `ApplicationEvent.ShutdownComplete` | `{ reason, success }` |
| `ApplicationEvent.ShutdownError` | `{ reason, error }` |

단계별 타이밍은 `ApplicationEvent.LifecyclePhaseEvent`
(`phase`, `kind`, 그리고 타이밍 필드를 포함하는 `LifecyclePhaseEvent`)를 통해
전달되며, 소요 시간 히스토그램을 기록하기에 적합한 지점입니다. 운영 환경에서 구독하여
종료 결과를 기록하십시오:

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.recordTyped('counter', 'app_shutdown_total', {
    app:     'my-api',
    reason,
    success: String(success),
  }, 1);
});
```

## 안티패턴 {#anti-patterns}

- **`onStop`/`onDestroy` 외부에서의 장기 실행 작업.** 종료 시 정리해야 하는
  모든 작업은 `setTimeout`으로 시작하지 말고 수명 주기 인터페이스를 통해
  연결해야 합니다.
- **종료 작업에서 오류를 catch하고 계속 진행하기.** 실패한 작업은
  오류를 조용히 삼키지 말고 실패해야 합니다(그래야 코디네이터가 다음 단계로
  넘어가거나 에스컬레이션할 수 있습니다). 코디네이터는 이미 실패를 격리합니다.
- **종료 중에 새로운 비동기 작업 생성하기.** 프레임워크는 반환되지 않은
  Promise를 기다릴 수 없습니다. 종료 중에 `setTimeout`으로 무언가를 예약하면
  강제 종료 시 강제로 중단됩니다.
- **오래 블로킹되는 동기 코드.** 코디네이터는 비동기 작업에만 타임아웃을
  적용할 수 있습니다. 30초 동안 실행되는 동기식 CPU 루프는 중단되지 않습니다.
