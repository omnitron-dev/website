---
sidebar_position: 1
id: "ko/titan/migrations/index"
slug: "/ko/docs/titan/migrations"
title: "마이그레이션 가이드"
description: "기존 서비스를 한 번에 하나의 관심사씩 Titan으로 이전합니다."
locale: "ko"
canonicalId: "titan/migrations/index"
canonicalSha256: "088d37878bc1b182"
---

# 마이그레이션 가이드 {#migration-guides}

다른 프레임워크나 직접 구성한 Node 스택에서 넘어오셨나요? 이 가이드에서는 가장 일반적인 시작점을 다루며 Titan에서 이에 해당하는 구성 방식이 어떤 모습인지 보여줍니다.

모든 가이드에 공통으로 적용되는 조언은 **한 번에 하나의 관심사만 마이그레이션하라**는 것입니다. 단일 PR로 전체 코드베이스를 한꺼번에 Titan으로 전환하려 하지 마세요. 다음 중 하나로 시작하세요:

- 새 기능 모듈 — Titan 스타일로 작성하고, 나머지 기존 코드는 그대로 둡니다.
- 기존 관심사 하나(인증, 메트릭, 스케줄링) — 해당 부분만 교체하고 비즈니스 로직은 건드리지 않습니다.
- 부트스트랩 계층 — 앱 진입점을 Titan의 `Application.create`로 옮기고, 기존 서비스들은 `@Injectable` 프로바이더로 유지합니다.

## 가이드 {#guides}

| 소스                                             | 유지하는 부분과 교체하는 부분                                    |
| ------------------------------------------------ | ---------------------------------------------------------------- |
| [NestJS에서 마이그레이션](./from-nestjs.md)      | 대부분의 개념이 1:1로 매핑되며, 데코레이터 이름, RPC용 `Netron`, 라이프사이클이 다릅니다 |
| [순수 Express / Fastify에서 마이그레이션](./from-express.md) | 모듈 시스템, DI 컨테이너, 라이프사이클, 타입이 지정된 RPC 등 구조를 추가합니다 |
| [prom-client에서 마이그레이션](./from-prom-client.md) | 메트릭 계층만 교체하고 나머지는 모두 그대로 유지합니다           |

## 소스 프레임워크와 무관한 공통 패턴 {#common-patterns-regardless-of-source}

### 스트랭글러 피그 — 모듈 단위 전환 {#strangler-fig--module-by-module}

가장 안전한 마이그레이션 전략은 **스트랭글러 피그(strangler fig)** 패턴입니다:

```mermaid
flowchart LR
  subgraph T0["Today"]
    Old1[Legacy: auth]
    Old2[Legacy: orders]
    Old3[Legacy: payments]
    Old4[Legacy: notifications]
  end

  subgraph W1["Week 1"]
    New1[Titan: auth]
    Old2b[Legacy: orders]
    Old3b[Legacy: payments]
    Old4b[Legacy: notifications]
  end

  subgraph W4["Week 4"]
    New1c[Titan: auth]
    New2c[Titan: orders]
    Old3c[Legacy: payments]
    Old4c[Legacy: notifications]
  end

  subgraph W12["Week 12"]
    New1d[Titan: auth]
    New2d[Titan: orders]
    New3d[Titan: payments]
    New4d[Titan: notifications]
  end

  T0 --> W1 --> W4 --> W12
```

모든 체크포인트마다 앱이 정상 부팅되고 테스트를 통과하며 프로덕션 환경이 유지됩니다.

### 부트 타임 브리징 {#boot-time-bridging}

레거시 앱에 자체 부트스트랩이 있다면 Titan의 `Application.create({ providers: [...] })`로 감싸세요:

```typescript
import { Application } from '@omnitron-dev/titan';
import { existingService } from './legacy/services.js';

const app = await Application.create({
  providers: [
    [EXISTING_SERVICE_TOKEN, { useValue: existingService }],
  ],
  modules: [
    NewFeatureModule,                          // new code lives here
  ],
});

await app.start();
```

레거시 코드는 계속 동작하며, 새로운 Titan 모듈은 `@Inject`를 통해 이를 주입받을 수 있으므로 원하는 속도에 맞춰 마이그레이션할 수 있습니다.

### 양방향 브리지 {#two-way-bridges}

Titan 서비스는 레거시 함수를 호출할 수 있고, 레거시 함수는 컨테이너를 통해 Titan 서비스를 호출할 수 있습니다. 로직을 중복하지 않고 점진적으로 마이그레이션할 때 이 방식을 사용하세요.

```typescript
// In a Titan service:
constructor(@Inject(LEGACY_PAYMENT_TOKEN) private readonly pay: any) {}

// Or from legacy code:
const titanService = container.resolve(NewService);
await titanService.doSomething();
```

## 마이그레이션 중 테스트 {#testing-during-migration}

새 코드를 레거시 코드와 동일한 통합 테스트 환경에서 실행하세요. DI에서 구현체를 교체할 수 있다면 다음과 같이 진행할 수 있습니다:

1. 레거시 구현체에 대해 테스트를 실행합니다 — 통과(green).
2. DI 바인딩을 Titan 구현체로 전환하고 테스트를 다시 실행합니다 — 통과(green).
3. 레거시 코드를 삭제합니다.

이 방식을 사용하면 동작의 차이(behavioural drift)를 즉시 잡아낼 수 있습니다.

## 참고 항목 {#see-also}

- [모범 사례 / 서비스 구조화](../best-practices/structuring-services.md) — Titan 스타일 서비스가 자리 잡는 방식
- [모듈 시스템 / 모듈 정의](../modules-system/defining-modules.md) — 새로운 조합 단위
- [테스트](../testing/overview.md) — 마이그레이션 검증 방법
