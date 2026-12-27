---
sidebar_position: 4
id: "ko/titan/application/health"
slug: "/ko/docs/titan/application/health"
title: "상태 확인"
description: "생존성(liveness), 준비성(readiness) 및 지표(indicator) 기반 상태 집계."
locale: "ko"
canonicalId: "titan/application/health"
canonicalSha256: "c5d16fd9d6df0f12"
---

# 상태 확인 {#health}

Titan 애플리케이션은 세 가지 독립적인 신호를 보고합니다:

| 신호 | 답하는 질문 | 실패 시 의미 |
| ------------ | ----------------------------------------------------------- | ------------------------------------------ |
| **생존성(Liveness)** | 프로세스가 살아 있고 응답할 수 있나요? | 프로세스를 재시작해야 함 |
| **준비성(Readiness)** | 로드 밸런서가 지금 트래픽을 보내도 되나요? | 로테이션에서 제외하되 프로세스는 계속 실행 |
| **정상 여부(Healthy)** | 의존하는 모든 구성 요소가 현재 정상 작동 중인가요? | 조사 필요; 서비스 성능 저하 가능성 있음 |

커널은 집계된 요약을 직접 노출합니다. `app.health()`는 등록된 모든 모듈의 상태를 결합한 `IHealthStatus`를 반환하고, `app.checkHealth(moduleName)`은 단일 모듈의 상태를 반환합니다. 더 풍부한 지표(indicator) 등록과 HTTP 프로브 기능은 [`titan-health`](../modules/health) 에코시스템 모듈에서 제공합니다.

## 앱 내부에서 상태 읽기 {#reading-health-from-inside-the-app}

`titan-health`는 `HealthService`를 제공하며 애플리케이션에 지표를 등록합니다. 집계된 상태를 읽어야 하는 곳에 이를 주입하세요:

```typescript
import { Inject, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { HEALTH_SERVICE_TOKEN, type HealthService }
  from '@omnitron-dev/titan-health';

@Service({ name: 'Admin' })
class AdminService {
  constructor(@Inject(HEALTH_SERVICE_TOKEN) private readonly health: HealthService) {}

  @Public()
  async status() {
    return this.health.check();
  }
}
```

반환값의 정확한 형태와 토큰 이름은 `titan-health` 패키지에 정의되어 있으므로, 공식 API는 해당 소스를 참고하세요.

## 지표 {#indicators}

*지표(indicator)*는 "이 의존성이 정상인가요?"라는 질문에 답합니다. 집계기(aggregator)는 등록된 소스에서 지표를 수집하고 최악 상태 우선(worst-status-wins) 규칙으로 결합합니다:

| 구성 | 결과 |
| ------------------------------ | ------------- |
| 모두 `healthy` | `healthy` |
| 일부 `degraded`, `unhealthy` 없음 | `degraded` |
| 하나라도 `unhealthy` | `unhealthy` |

`degraded`는 경고를 보고하고, `unhealthy`는 검사 실패를 보고합니다. 준비성(readiness)은 애플리케이션이 특정 워크로드를 처리할 수 있는지 결정합니다. 다른 검사가 통과했다는 이유만으로 운영 장애가 경고로 격하되어서는 안 되며, 준비성이 트래픽을 허용하는 경우에도 경고는 계속 표시되어야 합니다.

## 지표 추가하기 {#adding-an-indicator}

지표 인터페이스와 등록 헬퍼는 `titan-health`에 있습니다. 일반적으로 다음과 같이 작성합니다:

```typescript
import { Injectable } from '@omnitron-dev/titan';
import type { IHealthIndicator } from '@omnitron-dev/titan-health';

@Injectable()
export class StripeHealth implements IHealthIndicator {
  // Required. `registerIndicator` throws BadRequest without it —
  // it is also the key the indicator is reported under.
  readonly name = 'stripe';

  constructor(private readonly stripe: Stripe) {}

  async check() {
    try {
      await this.stripe.balance.retrieve();
      return { status: 'healthy' as const };
    } catch (e) {
      return {
        status:  'degraded' as const,
        details: { error: String(e) },
      };
    }
  }
}
```

그런 다음 지표를 등록합니다. 등록 경로는 두 가지가 있으며, 서로 동일하게 동작하지 않습니다:

```typescript
// 1. Module options — the module does `new IndicatorClass()` itself.
HealthModule.forRoot({ indicators: [ClockSkewHealth] });

// 2. Through DI, for an indicator that HAS dependencies.
@Inject(HEALTH_SERVICE_TOKEN) private readonly health: IHealthService;
// …then, once your own dependencies are resolved:
this.health.registerIndicator(this.stripeHealth);
```

`indicators` 배열은 **인자 없이** 인스턴스를 생성하므로(`new IndicatorClass()`), 이 방식으로 등록된 `StripeHealth`는 등록 시점이 아니라 첫 번째 검사 시점에 `stripe === undefined` 상태가 되어 실패하게 됩니다. 아무런 의존성도 필요 없는 지표에만 이 방식을 사용하고, 나머지 지표는 DI에서 해석하여 인스턴스를 직접 전달하세요.

## 생존성 vs 준비성 {#liveness-vs-readiness}

커널은 이 두 가지를 의도적으로 분리합니다. 다음 두 시나리오가 그 구분이 중요한 이유를 보여줍니다:

- **느린 시작** — 앱이 살아 있지만(liveness ✓) 아직 캐시를 예열하고 의존성에 연결하는 중입니다(readiness ✗). 오케스트레이터는 프로세스를 계속 실행하되 아직 트래픽을 보내지 않아야 합니다.
- **일시적인 의존성 장애** — 앱이 살아 있고(liveness ✓) 캐시된 응답을 제공할 수 있지만(readiness ✓), Stripe가 중단된 상태입니다(healthy ✗). 오케스트레이터는 트래픽을 계속 흘려보내야 하며, 모니터링 시스템은 알림을 발생시켜야 합니다.

이 신호들을 하나로 합쳐버리면, 의존성에 일시적인 문제가 생겼을 때 오케스트레이터가 앱을 재시작하게 됩니다(좋은 상태 → 나쁜 상태).

## 개발 중 데이터 출처 {#data-origin-during-development}

작업 트리(working-tree) 실행과 설치된 불변(immutable) 릴리스는 서로 다른 출처(origin) 증거를 제공합니다. 실행 중인 프로세스나 성공한 상태 확인 프로브만으로는 데이터가 검증된 아티팩트에서 비롯되었음을 입증하지 못합니다. 출처는 데이터베이스, 전송 계층(transport), 워커 가용성과 별도로 보고하세요.

애플리케이션의 준비성 정책을 명시적으로 정의하세요. 검증된 프로듀서(producer)가 필요한 워크로드는 기본적으로 누락된 출처 증거를 거부해야 합니다. 로컬 개발 스택에서는 출처 경고를 유지하면서도 운영 준비성을 명시적으로 허용할 수 있습니다. 이러한 선택이 영속화된 출처 이력(provenance)을 변경하거나, 기존 레코드에 새 레이블을 붙이거나, 검증된 데이터를 요구하는 컨슈머에게 미검증 관측 데이터를 허용해서는 안 됩니다. 단순히 프로젝트 이름이나 누락된 환경 변수만으로 이 예외를 추론하지 마세요.

모든 어댑터 전반에서 검사 심각도를 유지하세요. 경고는 프로세스 상태 확인, CLI, Console에서 모두 경고로 남아야 하며, 실제 실패한 의존성은 그대로 실패로 유지되어야 합니다. 운영자가 지금 사용할 수 있는 것, 누락된 증거, 그리고 경고를 해소할 방법을 문서화하세요. 실제 설정 로더와 공유 프로세스 상태 확인 어댑터를 통해 두 정책을 모두 테스트하세요.

## 프로브 라우트 {#probe-routes}

`titan-health`가 HTTP 프로브 지원과 함께 로드되면 세 가지 신호에 매핑되는 라우트(일반적으로 `/healthz`, `/readyz`, 그리고 상세 JSON 변형)를 노출합니다. 정확한 경로 이름과 상태 코드는 프로젝트별로 구성되므로 `titan-health`를 참고하세요.

Kubernetes 예시:

```yaml
livenessProbe:
  httpGet: { path: /healthz, port: 3000 }
  initialDelaySeconds: 5
  periodSeconds: 10

readinessProbe:
  httpGet: { path: /readyz, port: 3000 }
  initialDelaySeconds: 0
  periodSeconds: 3
```

## 비정상 상태 시 프로그래밍 방식 종료 {#programmatic-shutdown-on-unhealthy}

```typescript
const status = await app.health();   // aggregate IHealthStatus
if (status.status === 'unhealthy' && status.modules?.['database']?.status === 'unhealthy') {
  void app.stop();   // graceful stop; supervisor restarts the process
}
```

`app.health()`는 집계된 `IHealthStatus`(`{ status, message?, modules?, details? }`)를 반환하며, `app.checkHealth(name)`은 단일 모듈의 상태를 반환합니다. `HealthCheck`(`'health:check'`)는 커널이 자체적으로 발생시키지 않는 예약된 이벤트이므로, 이를 구독하지 말고(`app.health()`를 준비성 프로브나 주기적 인터벌 등에서 호출하여) 상태 확인을 구동하세요. 이 패턴은 드물게 사용되며, 일반적으로는 준비성 프로브가 이를 투명하게 처리하도록 두는 것이 바람직하지만 필요할 때 사용할 수 있습니다.

## 안티패턴 {#anti-patterns}

- **지표 내부의 무거운 작업.** 지표는 자주 호출됩니다(준비성 프로브의 경우 몇 초마다). 전체 통합 테스트가 아니라 가벼운 핑(ping)이어야 합니다.
- **모든 의존성을 치명적으로 취급.** 대부분의 의존성은 실패가 아니라 성능 저하(degraded)로 처리되어야 합니다. 캐시가 중단되었다고 해서 요청을 처리할 수 없는 것은 아니며, 단지 더 느리게 처리할 뿐입니다.
- **생존성(liveness) 무시.** 교착 상태에 빠졌지만 생존성 응답만 계속 보내는 프로세스는 재시작되지 않습니다. 생존성 검사는 멈춘 이벤트 루프를 감지할 수 있을 만큼 충분한 요청 경로를 실행해야 합니다.
