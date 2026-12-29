---
sidebar_position: 3
id: "ko/titan/resilience/circuit-breaker"
slug: "/ko/docs/titan/resilience/circuit-breaker"
title: "서킷 브레이커"
description: "장애가 발생한 의존성 호출을 중단하고, 회복 시간을 거친 뒤, 점진적으로 재개합니다."
locale: "ko"
canonicalId: "titan/resilience/circuit-breaker"
canonicalSha256: "9084f4a78415b111"
---

# 서킷 브레이커 {#circuit-breaker}

`CircuitBreaker`는 `@omnitron-dev/titan/utils`에서 제공하는 클래스입니다. `@CircuitBreaker` 데코레이터는 없으므로 클래스를 인스턴스화한 뒤, 보호하려는 작업 주위에서 `.execute()`를 사용합니다.

## 상태 {#states}

```typescript
enum CircuitState {
  Closed   = 'closed',
  Open     = 'open',
  HalfOpen = 'half-open',
}
```

| 상태         | 동작                                                                                  |
| ------------ | ------------------------------------------------------------------------------------- |
| **Closed**   | 호출이 그대로 통과합니다. 실패 횟수가 임계값에 누적됩니다.                            |
| **Open**     | 호출이 즉시 실패합니다. 백엔드에 요청이 전달되지 않습니다.                            |
| **HalfOpen** | 프로브(probe) 호출이 한 번 통과합니다. 성공 시 Closed, 실패 시 Open으로 전환됩니다.   |

상태 전환:

```mermaid
stateDiagram-v2
  [*] --> Closed
  Closed --> Open: volumeThreshold met & failures >= threshold
  Open --> HalfOpen: resetTimeout elapsed
  HalfOpen --> Closed: probe success
  HalfOpen --> Open: probe failure
```

## 기본 사용법 {#basic-usage}

```typescript
import { CircuitBreaker, CircuitState } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({
  failureThreshold: 5,             // consecutive failures needed to open
  volumeThreshold:  5,             // min calls in window (default is 10 — set <= failureThreshold if opening on 5 calls)
  resetTimeout:     60_000,        // ms in Open before allowing a probe
  // …additional knobs in CircuitBreakerConfig
});

// Use it to wrap calls.
try {
  const result = await breaker.execute(() => callStripe(req));
} catch (e) {
  // If the circuit is open (or a HalfOpen probe is already in flight),
  // .execute throws a plain Error immediately (not a TitanError).
}
```

전체 `CircuitBreakerConfig` 구조는 `utils/resilience.ts`에 정의되어 있습니다. 주요 설정 옵션은 다음과 같습니다(전체 정식 목록은 소스를 참고하세요):

- `name` — 오류 메시지에 포함되는 선택적 식별자입니다.
- `failureThreshold` — 서킷이 열리기 전까지 허용되는 연속 실패 횟수입니다(기본값 `5`; 한 번이라도 성공하면 `failureCount`가 `0`으로 초기화됩니다).
- `resetTimeout` — `Open` 상태에서 `HalfOpen` 상태로 전환되기까지 대기하는 시간(ms)입니다(기본값 `30000`).
- `successThreshold` — `HalfOpen` 상태에서 `Closed` 상태로 복귀하기 위해 필요한 프로브 성공 횟수입니다(기본값 `1`). `HalfOpen` 상태에서는 한 번에 하나의 프로브만 실행되며, 동시 호출은 빠르게 실패(`'... is testing recovery'`)합니다.
- `volumeThreshold` — 슬라이딩 윈도우 내 최소 총 호출 횟수(기본값 `10`)로, 실패 횟수를 평가하기 전에 먼저 확인합니다. 이 값을 설정하지 않으면 실패 5회로 서킷이 열리기 전에 최소 10회의 호출이 필요합니다.
- `slidingWindowSize` — 롤링 호출 윈도우 크기입니다(기본값 `100`).
- `failureRateThreshold` — 절대 횟수 대신 슬라이딩 윈도우 내 실패 *비율*(0–100)이 이 값을 초과할 때 서킷을 엽니다.
- `requestTimeout` — `execute()` 내부에 적용되는 선택적 호출당 타임아웃(ms)입니다(데드라인 타이머는 resolve 또는 reject 시 즉시 해제됩니다).

## 인스턴스별 상태 {#per-instance-state}

각 `CircuitBreaker` 인스턴스는 독립적인 상태를 가집니다. 보호하려는 의존성마다 별도의 인스턴스를 사용하세요:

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

`chargeStripe`에서 실패가 발생하면 Stripe 서킷*만* 열리며, PayPal은 계속 정상적으로 사용할 수 있습니다.

## 관측성 {#observability}

`CircuitBreaker`는 `EventEmitter`를 상속합니다. 발생하는 이벤트는 `stateChange`, `success`, `failure`, `rejected`, `reset`이며, 별도의 `open` / `close` / `halfOpen` 이벤트는 없습니다. `stateChange`를 구독하고 새 상태에 따라 분기하세요:

```typescript
breaker.on('stateChange', ({ previousState, newState }) => {
  if (newState === CircuitState.Open)     metrics.recordTyped('counter', 'breaker_open_total', { app: 'my-api' }, 1);
  if (newState === CircuitState.Closed)   metrics.recordTyped('counter', 'breaker_close_total', { app: 'my-api' }, 1);
  if (newState === CircuitState.HalfOpen) log.info('probing recovery');
});

breaker.on('rejected', () => metrics.recordTyped('counter', 'breaker_rejected_total', { app: 'my-api' }, 1));
```

## 상태 조회 {#reading-state}

```typescript
breaker.getState()             // CircuitState (state is private — use the getter)
breaker.getMetrics()           // CircuitBreakerMetrics — total calls, failures, etc.
```

명령형 게이팅과 운영자의 수동 제어를 위해 브레이커는 `isOpen()`, `recordSuccess()`, `recordFailure()`, `forceOpen()`, `forceClosed()`, `reset()` 메서드도 제공합니다.

## 재시도와 조합하기 {#composing-with-retry}

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

브레이커를 바깥쪽에, 재시도를 안쪽에 배치합니다. 서킷이 열려 있으면 `retry()`가 호출되기 전에 브레이커가 요청을 거부하므로 재시도가 실행되지 않습니다.

## 안티패턴 {#anti-patterns}

- **너무 낮은 임계값.** 첫 번째 실패만으로 서킷이 열리면 상태가 계속 반복해서 전환(flapping)됩니다. `failureThreshold`를 `volumeThreshold`(또는 윈도우당 횟수)와 함께 설정하세요.
- **너무 짧은 `timeout`.** 의존성이 아직 회복되지 않아 프로브가 실패하고 서킷이 다시 열립니다. 실제 복구에는 수 초에서 수 분이 걸립니다.
- **서로 무관한 의존성에 동일한 브레이커 공유.** 한 서비스의 장애가 다른 서비스의 서킷까지 열어 버립니다. 의존성마다 별도의 브레이커를 사용하세요.
- **폴백(fallback) 부재.** 모든 브레이커에는 "서킷이 열렸을 때 어떻게 처리할 것인가"에 대한 계획이 있어야 합니다. 캐시된 값을 반환할지, 기본값을 사용할지, 사용자에게 오류를 반환할지 명확히 결정하세요.
