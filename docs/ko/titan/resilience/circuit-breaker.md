---
sidebar_position: 3
id: "ko/titan/resilience/circuit-breaker"
slug: "/ko/docs/titan/resilience/circuit-breaker"
title: "서킷 브레이커"
description: "실패하는 종속성 호출을 중단하고, 회복 시간을 거친 뒤 점진적으로 재개합니다."
locale: "ko"
canonicalId: "titan/resilience/circuit-breaker"
canonicalSha256: "eb843eba3538cef6"
---

# 서킷 브레이커 {#circuit-breaker}

`CircuitBreaker`는 `@omnitron-dev/titan/utils`에서 제공하는 클래스입니다.
`@CircuitBreaker` 데코레이터는 없으므로 클래스를 인스턴스화하고 보호하려는
작업 주위에 `.execute()`를 사용합니다.

## 상태 {#states}

```typescript
enum CircuitState {
  Closed   = 'closed',
  Open     = 'open',
  HalfOpen = 'half-open',
}
```

| 상태         | 동작                                                           |
| ------------ | -------------------------------------------------------------- |
| **Closed**   | 호출이 정상적으로 통과합니다. 실패 횟수가 임계값에 누적됩니다. |
| **Open**     | 호출이 즉시 실패합니다. 백엔드로 요청이 전달되지 않습니다.     |
| **HalfOpen** | 하나의 탐색 호출만 통과합니다. 성공 시 Closed, 실패 시 Open으로 전환됩니다. |

상태 전환:

```mermaid
stateDiagram-v2
  [*] --> Closed
  Closed --> Open: N consecutive failures
  Open --> HalfOpen: timeout elapsed
  HalfOpen --> Closed: probe success
  HalfOpen --> Open: probe failure
```

## 기본 사용법 {#basic-usage}

```typescript
import { CircuitBreaker, CircuitState } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({
  failureThreshold: 5,             // 5 failures opens the circuit
  resetTimeout:     60_000,        // ms in Open before allowing a probe
  // …additional knobs in CircuitBreakerConfig
});

// Use it to wrap calls.
try {
  const result = await breaker.execute(() => callStripe(req));
} catch (e) {
  // If the circuit is open, .execute throws immediately.
}
```

`CircuitBreakerConfig`의 전체 구조는 `utils/resilience.ts`에 정의되어
있습니다. 자주 사용되는 주요 설정은 다음과 같습니다(정확한 전체 목록은
소스를 참고하세요).

- `failureThreshold` — 회로를 열기(Open) 전까지의 실패 횟수 (기본값 `5`).
- `resetTimeout` — `Open` 상태에서 `HalfOpen`으로 전환되기 전까지의 대기 시간(ms)
  (기본값 `30000`).
- `successThreshold` — `HalfOpen` 상태에서 `Closed`로 복귀하기 위해
  성공해야 하는 탐색 호출 수 (기본값 `1`).
- `volumeThreshold` — 실패 임계값이 적용되기 위한 최소 호출 수
  (기본값 `10`, 단일 실패 표본으로 회로가 열리는 것을 방지).
- `failureRateThreshold` — 절대 횟수 대신 슬라이딩 윈도우 내의 실패 *비율*(0–100)이
  이 값을 초과할 때 회로를 엽니다.
- `requestTimeout` — `execute()` 내부에서 적용되는 선택적 호출별 타임아웃(ms).

## 인스턴스별 상태 {#per-instance-state}

각 `CircuitBreaker` 인스턴스는 고유한 상태를 가집니다. 보호하려는
종속성마다 하나의 인스턴스를 사용하세요.

```typescript
@Service({ name: 'Payments' })
class PaymentsService {
  private readonly stripeBreaker  = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });
  private readonly paypalBreaker  = new CircuitBreaker({ failureThreshold: 3, resetTimeout: 30_000 });

  @Public()
  async chargeStripe(req: ChargeRequest) {
    return this.stripeBreaker.execute(() => this.stripe.charge(req));
  }

  @Public()
  async chargePaypal(req: ChargeRequest) {
    return this.paypalBreaker.execute(() => this.paypal.charge(req));
  }
}
```

`chargeStripe`에서 발생한 실패는 Stripe 회로*만* 열며,
PayPal은 계속 사용할 수 있습니다.

## 관측 가능성 {#observability}

`CircuitBreaker`는 `EventEmitter`를 상속합니다. 발생하는 이벤트는
`stateChange`, `success`, `failure`, `rejected`, `reset`이며,
별도의 `open` / `close` / `halfOpen` 이벤트는 없습니다. `stateChange`를
구독하여 새 상태에 따라 분기하세요.

```typescript
breaker.on('stateChange', ({ previousState, newState }) => {
  if (newState === CircuitState.Open)     metrics.counter('breaker.open').inc();
  if (newState === CircuitState.Closed)   metrics.counter('breaker.close').inc();
  if (newState === CircuitState.HalfOpen) log.info('probing recovery');
});

breaker.on('rejected', () => metrics.counter('breaker.rejected').inc());
```

## 상태 조회 {#reading-state}

```typescript
breaker.getState()             // CircuitState (state is private — use the getter)
breaker.getMetrics()           // CircuitBreakerMetrics — total calls, failures, etc.
```

`execute()` 없이 명령형으로 게이팅해야 하는 경우를 위해, 브레이커는
`isOpen()`, `recordSuccess()`, `recordFailure()` 메서드도 제공합니다.

## 재시도와 조합하기 {#composing-with-retry}

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

바깥쪽에 서킷 브레이커를 두고 안쪽에 재시도를 배치합니다. 회로가 열려
있을 때는 재시도가 실행되지 않으며, `retry()`가 호출되기 전에 브레이커가
요청을 거부합니다.

## 안티패턴 {#anti-patterns}

- **너무 낮은 임계값.** 첫 번째 실패만으로 열리는 브레이커는 상태를
  끊임없이 반복 전환(flapping)하게 됩니다. `failureThreshold`를
  `volumeThreshold`(또는 윈도우별 카운트)와 함께 설정하세요.
- **너무 짧은 `timeout`.** 종속성이 아직 복구되지 않은 상태에서 탐색 호출이
  실패하여 회로가 다시 열립니다. 실제 복구에는 수 초에서 수 분이 걸립니다.
- **서로 관련 없는 종속성에 동일한 브레이커 공유.** 한 서비스의 장애가
  다른 서비스의 회로까지 열어버립니다. 종속성별로 별도의 브레이커를 사용하세요.
- **폴백(fallback) 부재.** 모든 브레이커에는 "회로가 열렸을 때 어떻게
  처리할 것인가"에 대한 계획이 있어야 합니다. 캐시된 값을 반환할지, 기본값을
  쓸지, 사용자에게 오류를 표시할지 명시적으로 결정하세요.
