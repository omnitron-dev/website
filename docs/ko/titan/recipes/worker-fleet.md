---
sidebar_position: 3
id: "ko/titan/recipes/worker-fleet"
slug: "/ko/docs/titan/recipes/worker-fleet"
title: "워커 플릿"
description: "파드 간 백그라운드 작업 처리 — 프로세스 매니저, 분산 락, 스케줄러, 메트릭."
locale: "ko"
canonicalId: "titan/recipes/worker-fleet"
canonicalSha256: "dccf9408940b1294"
---

# 워커 플릿 {#worker-fleet}

백그라운드 작업을 위해 스케줄러 디스패치, Redis 리스(lease) 및 감독(supervised) 워커를 사용하세요.
리스는 시간 창(time window)을 조율할 뿐, 비즈니스 효과가 정확히 한 번(exactly-once) 실행되도록 보장하지는 않습니다. 멱등성(idempotency)과 완료 상태는 해당 작업을 소유하는 저장소에 영구 저장하세요.

## 구조 {#shape}

- `titan-scheduler`는 cron, interval 및 timeout 핸들러를 등록하고 호출합니다.
- `titan-lock`은 스케줄러의 실행별(per-fire) 조율 리스를 제공할 수 있습니다.
- `titan-pm`은 명시적인 API 호출을 통해 감독 워커(supervised worker) 또는 풀을 생성합니다.
- `titan-metrics`는 명시적으로 계측(instrumented)된 작업을 기록하고 커밋된 이력을 조회합니다.

부팅할 때마다 핸들러를 등록하세요. 직렬화된 스케줄러 상태는 임의의 함수 클로저를 재구성할 수 없습니다. 프로세스가 재시작되면 수락된(admitted) 작업이 중단될 수 있습니다.

## 아키텍처 {#architecture}

```mermaid
flowchart TB
  subgraph "Pod A"
    SchedA[titan-scheduler<br/>cron tick]
    SchedA --> WL_A{distributed lock?}
    WL_A -- acquired --> RunA[run job]
    WL_A -- held --> SkipA[skip]
    RunA --> PoolA[titan-pm worker pool]
    PoolA --> WorkerA1[Worker]
    PoolA --> WorkerA2[Worker]
  end

  subgraph "Pod B"
    SchedB[titan-scheduler<br/>cron tick]
    SchedB --> WL_B{distributed lock?}
    WL_B -- held --> SkipB[skip]
  end

  WL_A -.atomic.-> Redis[(Redis)]
  WL_B -.atomic.-> Redis
  RunA --> Metrics[titan-metrics]
  Health[titan-health] -.indicators.-> Redis
```

## `AppModule` {#appmodule}

```typescript
import { Module } from '@omnitron-dev/titan';
import { TitanRedisModule } from '@omnitron-dev/titan-redis';
import { TitanLockModule, LOCK_SERVICE_TOKEN, type IDistributedLockService }
  from '@omnitron-dev/titan-lock';
import { SchedulerModule } from '@omnitron-dev/titan-scheduler';
import { ProcessManagerModule } from '@omnitron-dev/titan-pm';
import { TitanMetricsModule } from '@omnitron-dev/titan-metrics';

@Module({
  imports: [
    TitanRedisModule.forRoot({ config: { url: process.env.REDIS_URL } }),
    TitanLockModule.forRoot({ keyPrefix: 'worker-locks', defaultTtl: 60_000 }),
    SchedulerModule.forRootAsync({
      inject: [LOCK_SERVICE_TOKEN],
      useFactory: (lockProvider: IDistributedLockService) => ({
        enabled: true,
        timezone: 'UTC',
        distributed: { enabled: true, lockTTL: 60_000 },
        lockProvider,
        shutdownTimeout: 30_000,
      }),
    }),
    ProcessManagerModule.forRoot({ isolation: 'worker', handleSignals: false }),
    TitanMetricsModule.forRoot({ appName: 'worker-fleet', storage: { type: 'memory' } }),
  ],
})
export class AppModule {}
```

작업 프로바이더를 기능 모듈이나 `SchedulerModule.forFeature([...])`에 추가하세요.
이 예제는 의도적으로 휘발성 메트릭 이력을 사용합니다. SQL을 사용하려면 어댑터, 연결 및 스키마를 명시적으로 설정해야 합니다. Redis 스케줄러 영속성 역시 명시적으로 구성된 프로바이더가 필요하며, 이를 사용한다고 해서 핸들러가 내구성 있는 워크플로(durable workflow)로 전환되는 것은 아닙니다.

## 조율된 예약 작업 {#a-scheduled-task-exactly-once}

```typescript
import { Injectable } from '@omnitron-dev/titan';
import { Schedulable, Cron, CronExpression } from '@omnitron-dev/titan-scheduler';

@Injectable()
@Schedulable()
class CleanupTasks {
  @Cron(CronExpression.EVERY_HOUR, { name: 'cleanup:hourly', timezone: 'UTC' })
  async hourlyCleanup() {
    await deleteExpiredRecords(); // application operation with idempotent effects
  }
}
```

위와 같이 `distributed.enabled`와 `lockProvider`를 구성하면, 예약된 실행(scheduled fire)은 작업과 시간 창에서 파생된 키를 두고 경쟁합니다. 스케줄러는 빠른 핸들러가 끝난 후 리스를 즉시 해제하는 대신 TTL이 만료될 때까지 해당 리스를 유지합니다. 일반 `@WithDistributedLock`은 반환 시 락을 해제하므로, 이후에 다른 파드가 이를 획득하여 같은 시간대에 다시 실행할 수 있습니다. 두 방식 모두 정확히 한 번(exactly-once) 실행을 보장하지는 않습니다. 일시 정지, TTL 만료, 부수 효과 실패 및 리스를 획득한 노드의 크래시에 대비해 복구 로직이 여전히 필요합니다. 수동 `triggerJob` 호출은 예약된 실행의 조율 과정을 우회합니다.

## CPU 바운드 워커 풀 {#a-cpu-bound-worker-pool}

풀은 한 번 생성하여 여러 요청에 걸쳐 재사용하세요. 풀 자체가 서비스 프록시이므로 풀 객체에서 워커의 공개 메서드를 호출합니다:

```typescript
import { Process, Public, ProcessManager } from '@omnitron-dev/titan-pm';

@Process({ name: 'calculation-worker' })
export class CalculationWorker {
  @Public()
  sumSquares(limit: number): number {
    if (!Number.isInteger(limit) || limit < 0 || limit > 100_000) {
      throw new RangeError('limit must be an integer from 0 to 100000');
    }
    let total = 0;
    for (let i = 0; i < limit; i++) total += i * i;
    return total;
  }
}

export async function createCalculationPool(pm: ProcessManager) {
  return pm.pool(CalculationWorker, { size: 2 });
}
```

[PM 진입점 요구 사항](../modules/pm.mdx)에 따라 임포트 가능한 모듈에 워커 클래스를 두세요. 호스트는 의존성이 여전히 사용 가능한 상태에서 새 작업 수락을 중지하고 `pm.shutdown()`을 대기합니다. `ProcessManagerModule`은 이러한 종료 브리지를 자동으로 설치하지 않으며, `handleSignals: true`는 별도의 선택(opt-in) 옵션입니다. 요청마다 새 풀을 생성하지 마세요.

## 모듈 간 연결 참고 사항 {#cross-module-wiring-notes}

| 항목 | 필수 동작 |
| --- | --- |
| 스케줄러 조율 | 락 프로바이더를 제공하고 분산 모드를 활성화하세요. Redis 연결만으로는 충분하지 않습니다 |
| 핸들러 복구 | 부팅할 때마다 호출 가능한 핸들러를 등록하세요. 영속성으로 클로저를 복원할 수 없습니다 |
| 비즈니스 효과 | 멱등성과 완료 상태를 트랜잭션으로 저장하세요. 리스 소유권은 완료 영수증이 아닙니다 |
| PM 종료 | 호스트가 `shutdown`을 대기합니다. 시그널 핸들러는 선택 사항(opt-in)입니다 |
| 리소스 제한 | 선택한 스포너(spawner)의 적용 여부를 확인하세요. `resources.maxCpu`는 CPU 할당량(quota) 구현이 아닙니다 |
| 메트릭 | 커스텀 `app` 레이블과 명시적 계측을 제공하세요. 영속성을 위해 SQL 어댑터를 구성하세요 |

## 프로덕션 체크리스트 {#production-checklist}

- 리스 보유자가 멈춘(stalled) 상황을 포함하여 경쟁하는 노드들에서 예약된 실행 경로를 테스트하세요.
- 비즈니스 작업 자체의 재시작 복구 및 멱등성을 검증하세요.
- 부팅 시 핸들러를 다시 등록하고 예상된 작업들이 검색되는지 확인하세요.
- 풀을 재사용하고, 작업 수락을 중지한 뒤 PM 종료를 대기하고, 그다음 공유 연결을 닫으세요.
- 기록(record), 플러시(flush) 및 조회(query)를 통해 메트릭 이력을 검증하고, 저장소 오류나 손실 여부를 확인하세요.
- 운영체제 수준의 할당량이 필요한 경우 호스트 또는 컨테이너 리소스 제한을 설정하세요.

## 참고 항목 {#see-also}

- [`titan-scheduler`](../modules/scheduler.mdx) — 스케줄러 전체 레퍼런스
- [`titan-lock`](../modules/lock.mdx) — 분산 락 동작 방식
- [`titan-pm`](../modules/pm.mdx) — 프로세스 매니저 전체 레퍼런스
- [복원력 / 재시도](../resilience/retry.md) — 일시적 장애 처리를 위한 재시도 기능과 함께 사용하세요
