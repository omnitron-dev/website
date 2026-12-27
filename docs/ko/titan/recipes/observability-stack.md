---
sidebar_position: 4
id: "ko/titan/recipes/observability-stack"
slug: "/ko/docs/titan/recipes/observability-stack"
title: "관측 가능성 스택"
description: "로그, 메트릭, 트레이스, 헬스 체크를 텔레메트리 릴레이로 수집하고 전송합니다."
locale: "ko"
canonicalId: "titan/recipes/observability-stack"
canonicalSha256: "d9fc71f442e472e7"
---

# 관측 가능성 스택 {#observability-stack}

애플리케이션에 필요한 시그널(구조화된 로그, 명시적 메트릭, 트레이스 컨텍스트, 풀 기반 헬스 체크)을 조합하세요. 선택 사항인 텔레메트리 릴레이는 애플리케이션이 제공한 레코드를 애플리케이션이 지정한 싱크(sink)로 전달합니다. 이 모듈 중 어느 것도 외부 관측 가능성 백엔드를 자동으로 설치하지 않습니다.

## 구성 형태 {#shape}

| 컴포넌트 | 애플리케이션에 제공되는 기능 | 애플리케이션이 제공해야 하는 항목 |
| --- | --- | --- |
| 로거(Logger) | 구조화된 Pino 로그, 프로세서 및 트랜스포트 | 출력 대상(destination) 및 트레이스 컨텍스트 프로세서 |
| 메트릭(Metrics) | 레지스트리, 프로세스 샘플, 히스토리 큐 및 스토리지 어댑터 | 비즈니스/RPC 계측, 커스텀 `app` 레이블 및 SQL 연결/스키마 |
| 트레이싱(Tracing) | 트레이스 컨텍스트 및 비동기 스코프 전파 | 필요한 경우 스팬(span) 기록/내보내기 |
| 헬스(Health) | 인디케이터(indicator) 결과 및 선택적 Netron RPC 서비스 | HTTP 프로브 라우트 및 커스텀 의존성 검사 |
| 릴레이(Relay) | 제한된 버퍼(bounded buffer), 선택적 WAL, 재시도/확인 응답(ack) 처리 | 시그널 브리지, 인증된 트랜스포트 및 영구 싱크 |

## 아키텍처 {#architecture}

```mermaid
flowchart LR
  App[Application] --> Logs[Logger]
  App --> Metrics[MetricsService]
  App --> Context[Trace context]
  App --> Health[HealthService]
  Logs -- configured transport --> Dest[Log destination]
  Metrics -- flush --> History[(Metric storage)]
  History -- querySeries --> Charts[Application charts]
  App -- explicit emit calls --> Relay[Telemetry relay]
  Relay -- configured WAL and transport --> Sink[Application sink]
```

configured 또는 explicit으로 표시된 화살표는 애플리케이션 코드가 필요합니다. 트레이스 컨텍스트만으로는 내보내기(export)되는 지속 시간 스팬이 되지 않으며, 메트릭 히스토리도 레지스트리를 읽는 것만으로는 채워지지 않습니다.

## `AppModule` — 프로듀서 측 {#appmodule--producer-side}

```typescript
import { Module } from '@omnitron-dev/titan';
import { LoggerModule } from '@omnitron-dev/titan/module/logger';
import { TitanMetricsModule } from '@omnitron-dev/titan-metrics';
import { TitanHealthModule } from '@omnitron-dev/titan-health';

@Module({
  imports: [
    LoggerModule.forRoot({ level: 'info', redact: ['password', 'token'] }),
    TitanMetricsModule.forRoot({
      appName: 'my-service',
      collection: { enabled: true, process: true, system: false, interval: 10_000 },
      storage: { type: 'memory', batchSize: 500, flushInterval: 10_000 },
      retention: { maxAge: '24h' },
    }),
    TitanHealthModule.forRoot({
      enableMemoryIndicator: true,
      enableEventLoopIndicator: true,
      timeout: 3_000,
      enableCaching: true,
      cacheTtl: 1_000,
    }),
  ],
})
export class AppModule {}
```

이 설정은 메트릭 프로바이더가 생성될 때 로컬 프로세스 수집을 시작합니다. 메모리 히스토리는 재시작 시 사라집니다. 영속성을 확보하려면 [메트릭 스토리지](../modules/metrics.mdx#storage-and-commit-boundaries)에 설명된 SQL 어댑터, 연결 및 스키마를 제공하세요. `collection.rpc`와 `collection.custom`은 런타임 계측을 제어하지 않습니다.

## 텔레메트리 릴레이 연결하기 {#wiring-the-telemetry-relay}

```typescript
import { TelemetryRelayService } from '@omnitron-dev/titan-telemetry-relay';

const relay = new TelemetryRelayService({
  role: 'producer',
  nodeId: 'service-node-1',
  buffer: { maxBufferSize: 10_000, flushIntervalMs: 5_000, maxBatchSize: 500 },
  wal: { directory: './data/telemetry-wal', maxSizeBytes: 10 * 1024 * 1024, maxSegments: 7 },
});
relay.setTransport(myAuthenticatedTransport); // application implementation
await relay.start();
relay.emitMetric('jobs_completed_total', 1, { queue: 'default' }, 'my-service');
// After stopping all producers:
await relay.stop();
```

고정된 노드 ID와 영구 디렉터리를 사용하세요. `record`는 처음에 데이터를 메모리에 적재하며, WAL 쓰기는 플러시 시점에 발생합니다. 그 경계 이전의 크래시, 제한된 버퍼의 드롭, WAL 세그먼트 제거(eviction)로 인해 레코드가 유실될 수 있습니다. 이러한 상태는 `stats()`로 확인하세요. WAL은 producer/both 역할에서 기본적으로 활성화되며, `wal: false`로 비활성화할 수 있습니다. 릴레이에는 내장 Netron 트랜스포트나 로거/메트릭 브리지가 없습니다.

## 애그리게이터 파드 {#aggregator-pod}

`TelemetryAggregator.ingest(nodeId, entries)`와 `query(filter)`를 구현한 뒤 해당 객체를 `relay.setAggregator(...)`에 전달하세요. 인증된 수신 핸들러가 `relay.receive(nodeId, entries)`를 호출하며, 릴레이가 직접 포트를 열지는 않습니다.

필요한 영구 쓰기가 완료된 후에만 확인 응답된 개수를 반환하세요. 재시도된 배치에는 레코드가 중복될 수 있으므로 인증된 프로듀서별로 고정 엔트리 ID의 중복을 제거해야 합니다. 부분 확인 응답(partial acknowledgement) 시에는 재시도를 위해 전체 스냅샷이 유지됩니다. 패키지로 제공되는 OTLP, Loki, Tempo 또는 Prometheus remote-write 익스포터는 없으므로 해당 프로토콜을 사용하려면 별도의 싱크 구현이 필요합니다.

## 코드에서 트레이스 전파하기 {#trace-propagation-in-your-code}

```typescript
import { currentTrace, startSpan, withTrace } from '@omnitron-dev/titan/tracing';

await withTrace(startSpan(), async () => {
  const trace = currentTrace();
  logger.info({ traceId: trace?.traceId, spanId: trace?.spanId }, 'work started');
  await performWork();
});
```

`startSpan`은 컨텍스트를 생성하고, `withTrace`는 이를 비동기 작업 범위에 바인딩합니다. Netron은 지원되는 RPC 호출 전반에 걸쳐 해당 컨텍스트를 전달합니다. 로거 프로세서에서 `currentTrace()`를 읽으면 ID를 일관되게 첨부할 수 있습니다. 이 기능은 스팬 지속 시간을 측정하거나 외부 컬렉터로 트레이스를 전송하지는 않습니다.

## 일반적인 계측 서비스 예시 {#a-typical-instrumented-service}

서비스는 측정하려는 작업 전후로 다음과 같은 래퍼를 호출할 수 있습니다.

```typescript
import type { IMetricsService } from '@omnitron-dev/titan-metrics';

export async function measure<T>(
  metrics: IMetricsService,
  method: string,
  operation: () => Promise<T>,
): Promise<T> {
  const started = performance.now();
  const labels = { app: 'my-service', method };
  try {
    const result = await operation();
    metrics.recordTyped('counter', 'work_completed_total', labels, 1);
    return result;
  } catch (error) {
    metrics.recordTyped('counter', 'work_errors_total', labels, 1);
    throw error;
  } finally {
    metrics.recordTyped('histogram', 'work_duration_seconds', labels,
      (performance.now() - started) / 1000);
  }
}
```

`method` 값은 유한한 집합으로 유지하세요. `recordTyped`는 레지스트리와 히스토리 큐 모두에 기록하며, `await metrics.flush()`를 호출하면 수락된 관측치를 히스토리 쿼리에서 조회할 수 있습니다. 여기서 저장되는 카운터 관측치는 증가분인 반면, 레지스트리는 누적 합계를 노출합니다. `@Metrics`는 다른 경로이므로 서비스를 명시적으로 연결해야 하며 레지스트리 전용 출력만 생성됩니다.

## 모듈 간 연결 시 유의사항 {#cross-module-wiring-notes}

| 관심사 | 경계 |
| --- | --- |
| RPC 측정 | 명시적 계측 필요; `collection.rpc`에 의해 자동 핸들러가 설치되지 않음 |
| 헬스 프로브 | `isAlive()`는 호출 가능할 때 true를 반환; `isReady()`는 `unhealthy`를 거부하고 `degraded`를 허용; HTTP 라우팅은 애플리케이션 코드에서 처리 |
| 메트릭 텍스트 | `getPrometheusText()`는 SQL 히스토리와 별개인 선택적 레지스트리 내보내기 기능 |
| 릴레이 | 애플리케이션이 이미터(emitter)를 호출하거나 브리지를 제공해야 함; 자동 메트릭/로그/스팬 구독 없음 |
| SQL 저장 vs 릴레이 전송 | 메트릭 커밋과 릴레이 확인 응답은 별개의 작업임; 원자성이 중요한 경우 트랜잭셔널 아웃박스(transactional outbox)를 사용 |

## 프로덕션 체크리스트 {#production-checklist}

- 일반적인 기록, 플러시 및 쿼리 경로를 통해 커스텀 관측치를 검증하세요.
- 큐 유실/오류 수치를 확인하고 선택한 스토어의 재시작 복구 동작을 검증하세요.
- 실제 클라이언트에서 프로브 라우트와 접근 정책을 확인하세요.
- 릴레이를 드레이닝(draining)하기 전에 프로듀서를 중지하고 보류 중인 쓰기가 완료될 시간을 확보하세요.
- 장애 시뮬레이션 중에 싱크 확인 응답, 재시도 및 중복 처리를 테스트하세요.
- 배포 환경에 필요한 경우에만 스크레이퍼나 외부 익스포터를 구성하세요.

## 참고 항목 {#see-also}

- [로깅 / 개요](../logging/overview.md) 및 각 페이지 레퍼런스
- [트레이싱](../tracing.md) — 전체 트레이싱 프리미티브 레퍼런스
- [`titan-metrics`](../modules/metrics.mdx) — 전체 메트릭 레퍼런스
- [`titan-health`](../modules/health.mdx) — 전체 헬스 레퍼런스
- [`titan-telemetry-relay`](../modules/telemetry-relay.mdx) — 릴레이 레퍼런스
- [모범 사례 / 관측 가능성](../best-practices/observability.md)
