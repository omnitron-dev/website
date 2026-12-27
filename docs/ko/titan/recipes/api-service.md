---
sidebar_position: 2
id: "ko/titan/recipes/api-service"
slug: "/ko/docs/titan/recipes/api-service"
title: "API 서비스 스택"
description: "명시적인 인증, 캐싱, 헬스 체크 및 계측 경계를 갖춘 API 인프라를 구성합니다."
locale: "ko"
canonicalId: "titan/recipes/api-service"
canonicalSha256: "c99eacfb70c5a8b5"
---

# API 서비스 스택 {#api-service-stack}

이 레시피에서는 API 애플리케이션을 위한 프로바이더를 구성하는 방법을 다룹니다. 모듈을 가져오는 것만으로는 HTTP 서버가 노출되거나 요청이 인가되거나 모든 메서드가 계측되지 않습니다. 애플리케이션에서 이러한 프로바이더를 서비스 및 전송 경로에 직접 연결해야 합니다.

## 구성 형태 {#shape}

| 요구 사항 | 구현 경계 |
| --- | --- |
| 인증 | Netron 인증과 애플리케이션 인가를 구성합니다. 검증 프리미티브는 `titan-auth`가 제공합니다 |
| 데이터베이스 | 연결, 스키마 및 리포지토리 정책을 제공합니다 |
| 캐시 | 로컬 캐시로 시작하며, 공유 L2 캐시에는 `IL2CacheAdapter`가 필요합니다 |
| 속도 제한 | 검증된 호출자 신원에서 파생된 키를 확인하며, 공유 스토리지가 실제로 연결되어 있어야 합니다 |
| 헬스 체크 | 의존성 지표를 등록하고 필요한 HTTP 프로브 라우트를 명시적으로 노출합니다 |
| 메트릭 | 애플리케이션 관측치를 기록하고 이력 스토리지를 선택합니다. 선택적인 텍스트 출력은 별도로 구성합니다 |

## 아키텍처 {#architecture}

```mermaid
flowchart LR
  Client[Client] --> Boundary[Configured Netron authentication]
  Boundary --> API[Application authorization and service methods]
  API --> Limit[RateLimitService]
  API --> Cache[Local cache]
  API --> DB[DatabaseManager and repositories]
  API --> Metrics[MetricsService]
  Limit --> Redis[(Configured Redis client)]
  DB --> PG[(PostgreSQL)]
  Metrics --> History[(Selected metric history store)]
  Probe[Application HTTP probe route] --> Health[HealthService indicators]
```

애플리케이션은 요청 처리에서 속도 제한, 캐시 및 메트릭으로 이어지는 흐름을 직접 구현합니다. 준비(readiness) 정책에 필요한 의존성에 대해 헬스 지표를 구성하세요. 모듈을 가져온다고 해서 모든 의존성이 자동으로 등록되지는 않습니다.

## `AppModule` {#appmodule}

이 프로바이더 구성은 PostgreSQL과 Redis를 사용할 수 있는 환경을 전제로 합니다. 수명을 명시적으로 관리하기 위해 인메모리 캐시와 메트릭 이력을 사용합니다.

```typescript
import { Module } from '@omnitron-dev/titan';
import { LoggerModule } from '@omnitron-dev/titan/module/logger';
import { TitanRedisModule } from '@omnitron-dev/titan-redis';
import { TitanDatabaseModule } from '@omnitron-dev/titan-database';
import { TitanCacheModule } from '@omnitron-dev/titan-cache';
import { TitanRateLimitModule } from '@omnitron-dev/titan-ratelimit';
import { TitanHealthModule } from '@omnitron-dev/titan-health';
import { TitanMetricsModule } from '@omnitron-dev/titan-metrics';

@Module({
  imports: [
    LoggerModule.forRoot({ level: 'info', redact: ['password', 'token'] }),
    TitanRedisModule.forRoot({
      config: { host: 'localhost', port: 6379, db: 0 },
    }),
    TitanDatabaseModule.forRoot({
      connection: {
        dialect: 'postgres',
        connection: process.env.DATABASE_URL!,
      },
    }),
    TitanCacheModule.forRoot({ maxSize: 5_000, defaultTtl: 60, evictionPolicy: 'lru' }),
    TitanRateLimitModule.forRoot({
      storageType: 'redis',
      strategy: 'sliding-window',
      defaultLimit: 100,
      defaultWindowMs: 60_000,
    }),
    TitanHealthModule.forRoot({
      enableMemoryIndicator: true,
      enableEventLoopIndicator: true,
      timeout: 3_000,
    }),
    TitanMetricsModule.forRoot({
      appName: 'my-api',
      collection: { process: true, system: false, interval: 10_000 },
      storage: { type: 'memory', batchSize: 500, flushInterval: 10_000 },
    }),
  ],
})
export class AppModule {}
```

부팅하기 전에 필수 구성을 검증하세요. 리스너를 노출하기 전에 애플리케이션의 서비스 프로바이더를 등록하고 [Netron 인증](../netron/authentication.md)을 구성해야 합니다. 검증 구성에 대해서는 [auth](../modules/auth.mdx)를 참조하세요. 해당 모듈을 가져오는 것만으로는 Netron 호출이 인증되지 않습니다.

속도 제한 팩토리는 기본 Redis 서비스를 사용합니다. 클라이언트를 가져올 수 없는 경우 팩토리가 메모리 방식으로 폴백(fallback)할 수 있으므로, 실행 중인 애플리케이션에서 선택된 스토리지를 확인하세요. Redis 이름이 다른 모듈에 클라이언트를 암묵적으로 할당하지는 않습니다. [스토리지 어댑터 계약](../modules/metrics.mdx#storage-and-commit-boundaries)을 사용하여 SQL 메트릭 영속성을 추가할 수 있습니다.

## 일반적인 `@Service` {#a-typical-service}

서비스는 이 리더(reader)를 한 번 생성한 뒤 인가 및 속도 제한 이후에 호출할 수 있습니다. 호출 측에서 캐시, 메트릭 프로바이더 및 리포지토리 조회 함수를 제공하며, 이 헬퍼는 Titan에서 내보내는 기능이 아니라 애플리케이션 코드입니다.

```typescript
import { createCacheGetOrSet, type ICache } from '@omnitron-dev/titan-cache';
import type { IMetricsService } from '@omnitron-dev/titan-metrics';

export function createCachedReader<T>(
  cache: ICache<T>,
  metrics: IMetricsService,
  load: (id: string) => Promise<T>,
) {
  const getOrSet = createCacheGetOrSet(cache);
  return async (id: string): Promise<T> => {
    const started = performance.now();
    const labels = { app: 'my-api', operation: 'read' };
    try {
      return await getOrSet(`record:${id}`, () => load(id), { ttl: 60 });
    } finally {
      metrics.recordTyped('histogram', 'api_read_duration_seconds', labels,
        (performance.now() - started) / 1000);
    }
  };
}
```

테넌트에 따라 달라지는 결과의 경우 검증된 테넌트를 키에 포함하고, 데이터를 반환하기 전에 리포지토리의 접근 정책을 적용하세요. 서로 다른 가시성 권한을 가진 호출자들이 공유하는 키 아래에 결과를 캐싱하지 마세요. 쓰기 작업이 성공한 후에는 영향을 받는 키를 무효화해야 합니다. 이 헬퍼는 해당 헬퍼 인스턴스 내에서만 동시 로드를 병합(coalesce)하며, 분산 트랜잭션이나 멱등성 원장(idempotency ledger) 역할을 하지는 않습니다.

`recordTyped`는 레지스트리를 업데이트하고 이력 샘플을 대기열에 추가합니다. 반면 `@Metrics`는 `attachMetricsService(instance, service)`가 필요하며 레지스트리만 업데이트합니다. 두 경로 모두 `collection.rpc`에 의해 자동으로 설치되지는 않습니다.

## 모듈 간 연결 참고 사항 {#cross-module-wiring-notes}

| 고려 사항 | 필수 연결 구성 |
| --- | --- |
| 공유 캐시 | `IL2CacheAdapter`를 구현하거나 제공하세요. 순수 `ioredis` 클라이언트는 캐시 어댑터 계약을 충족하지 않습니다 |
| 데이터베이스 헬스 | 어댑터를 통해 `execute`, `raw` 또는 `query`를 제공하세요. Kysely 객체는 직접 전달할 수 없습니다 |
| Redis 헬스 | 선택한 클라이언트를 지표에 명시적으로 전달하세요 |
| JWT 폐기 | 검증 캐시 만료는 토큰 폐기가 아닙니다. 필요한 폐기 및 세션 정책을 별도로 구현하세요 |
| 메서드 인증 데코레이터 | `@RequireAuth`에는 `__authMiddleware__`와 헤더가 포함된 요청(request) 형태의 인자가 필요합니다. 임의의 RPC 인자는 해당 컨텍스트를 제공하지 않습니다 |
| 속도 제한 데코레이터 | `__rateLimitService__` 또는 주변에 구성된 서비스를 해석하며, 서비스가 없으면 호출이 허용됩니다. 키에는 검증된 신원을 사용하세요 |
| 헬스 엔드포인트 | `HealthService`가 결과를 제공하며, 애플리케이션 라우트에서 HTTP 상태 코드, 접근 제어 및 활성(liveness)/준비(readiness) 정책을 결정합니다 |
| 정리(Cleanup) | 프로듀서를 중지하고 영속성 완료를 대기하세요. [수명 주기 계약](../modules/lifecycle-reference.mdx)에서 요구하는 정리 작업을 명시적으로 호출해야 합니다 |

## 프로덕션 체크리스트 {#production-checklist}

- 인증된 클라이언트 경로와 인가되지 않은 작업에 대한 거부를 검증하세요.
- 서비스를 통해 캐시 미스, 쓰기, 무효화 및 테넌트 분리를 테스트하세요.
- 실제 공유 백엔드를 사용하여 여러 애플리케이션 인스턴스 전반에서 속도 제한이 동작하는지 검증하세요.
- 의존성 헬스 지표를 등록하고 테스트하세요. 메모리 확인만으로 준비 상태(readiness)를 표시하지 마세요.
- 알려진 메트릭을 기록, 플러시 및 조회하세요. 메모리 이력은 재시작 시 사라집니다.
- 선택한 스토리지와 연결 소유자를 사용하여 종료 및 복구를 테스트하세요.

이 모듈들에는 기본 제공되는 `/metrics`, `/healthz` 또는 `/readyz` HTTP 리스너가 없습니다. 배포 환경에 실제로 필요한 라우트를 직접 노출하고 보안을 설정하세요.

## 관련 문서 {#see-also}

- [워커 플릿](./worker-fleet.md) — 워크로드가 요청 핸들러가 아닌 비동기 작업인 경우
- [관측성 스택](./observability-stack.md) — 메트릭을 넘어 파드 간 전송을 위한 트레이스 및 telemetry-relay 구성
- [멀티 테넌트 SaaS](./multi-tenant-saas.md) — RLS 기반 테넌트 격리로 이 스택 확장
