---
sidebar_position: 1
id: "ko/titan/recipes/index"
slug: "/ko/docs/titan/recipes"
title: "레시피"
description: "일반적인 백엔드를 위한 엔드투엔드 다중 모듈 구성 예제입니다."
locale: "ko"
canonicalId: "titan/recipes/index"
canonicalSha256: "b202da88fce0e083"
---

# 레시피 {#recipes}

모듈별 페이지는 각 모듈이 수행하는 역할을 다룹니다. 이 섹션에서는
가장 일반적인 백엔드 형태에 맞춘 실제 스택을 **조합**하는 방법과,
이들이 함께 동작하도록 하는 전체 `forRoot` 설정 및 모듈 간 연결 방식을 보여줍니다.

각 레시피는 위에서 아래로 순서대로 읽으면 됩니다. 워크로드에 맞는 레시피를
선택해 `AppModule`을 복사하고, 환경 변수 값을 교체한 뒤 바로 배포하세요.

## 레시피 목록 {#recipes-1}

| 레시피 | 사용 사례 |
| --- | --- |
| [API 서비스 스택](./api-service.md) | 공개 HTTP / WS API: 인증, 데이터베이스, 캐시, 속도 제한, 상태 확인, 메트릭 |
| [워커 플릿](./worker-fleet.md) | 파드 간 백그라운드 작업: 프로세스 매니저, 분산 락, 스케줄러, 메트릭 |
| [관측 가능성 스택](./observability-stack.md) | 릴레이를 통해 전송되는 로그 / 메트릭 / 트레이스 / 상태 확인 |
| [알림 파이프라인](./notifications-pipeline.md) | 프로듀서 → 큐 → 워커 → 채널, 속도 제한 + 환경 설정 포함 |
| [멀티 테넌트 SaaS](./multi-tenant-saas.md) | RLS 격리 데이터베이스, 컨텍스트 주입, 테넌트 범위 속도 제한 |

## 레시피 읽는 방법 {#how-to-read-a-recipe}

모든 레시피는 동일한 형식을 따릅니다:

1. **형태(Shape)** — 어떤 종류의 백엔드이며 언제 선택해야 하는지 설명합니다.
2. **아키텍처 다이어그램** — 관련된 모듈과 데이터 전달 방식을 보여줍니다.
3. **`AppModule`** — 필요한 모든 `forRoot`가 포함된 표준 루트 모듈입니다.
4. **모듈 간 연결 참고 사항** — 모듈 A의 어떤 토큰을 모듈 B가 소비하는지,
   어떤 순서가 중요한지, 어떤 설정 값이 일치해야 하는지 등 놓치기 쉬운 세부 사항을 다룹니다.
5. **프로덕션 체크리스트** — 배포 전에 검증해야 할 항목입니다.

## 모듈 의존성 맵 {#module-dependency-map}

```mermaid
flowchart LR
  subgraph Foundation
    Redis[titan-redis]
    Logger[LoggerModule built-in]
    Config[ConfigModule built-in]
  end

  subgraph Storage
    DB[titan-database]
    Cache[titan-cache]
  end

  subgraph Coordination
    Lock[titan-lock]
    Discovery[titan-discovery]
    Scheduler[titan-scheduler]
  end

  subgraph Edge
    Auth[titan-auth]
    RateLimit[titan-ratelimit]
  end

  subgraph Workflows
    Events[titan-events]
    Notify[titan-notifications]
    PM[titan-pm]
  end

  subgraph Observability
    Health[titan-health]
    Metrics[titan-metrics]
    Relay[titan-telemetry-relay]
  end

  Cache -.L2.-> Redis
  Lock --> Redis
  Discovery --> Redis
  RateLimit -.optional.-> Redis
  Notify --> Redis
  Notify --> Events
  Scheduler -.distributed.-> Lock
  Health -.indicator.-> DB
  Health -.indicator.-> Redis
  Metrics -.ships via.-> Relay
```

이 맵을 사용해 스택을 계획하세요. 워크로드(API / 워커 / 알림)에서 시작해
의존성을 따라가면 됩니다.
