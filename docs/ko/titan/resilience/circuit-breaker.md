---
sidebar_position: 3
id: "ko/titan/resilience/circuit-breaker"
slug: "/ko/docs/titan/resilience/circuit-breaker"
title: "서킷 브레이커"
description: "장애가 발생한 의존성 호출을 중단하고, 회복될 시간을 확보한 뒤, 점진적으로 재개합니다."
locale: "ko"
canonicalId: "titan/resilience/circuit-breaker"
canonicalSha256: "10a197e230f2a300"
---

# 서킷 브레이커 {#circuit-breaker}

`CircuitBreaker`는 `@omnitron-dev/titan/utils`에서 제공하는 클래스입니다. `@CircuitBreaker` 데코레이터는 제공되지 않으므로, 클래스 인스턴스를 생성한 뒤 보호하려는 작업 주위에 `.execute()`를 사용하세요.

## 상태 {#states}

```typescript
enum CircuitState {
  Closed   = 'closed',
  Open     = 'open',
  HalfOpen = 'half-open',
}
```

| 상태         | 동작                                                              |
| ------------ | ----------------------------------------------------------------- |
| **Closed**   | 호출이 통과됩니다. 실패가 임계치에 누적됩니다.                    |
| **Open**     | 호출이 즉시 실패합니다. 백엔드로 요청이 전달되지 않습니다.        |
| **HalfOpen** | 프로브 호출 하나만 통과됩니다. 성공 → Closed. 실패 → Open.        |

상태 전이:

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

전체 `CircuitBreakerConfig` 구조는 `utils/resilience.ts`에 정의되어 있습니다. 주요 설정 항목은 다음과 같습니다(정확한 전체 목록은 소스를 참고하세요):

- `name` — 오류 메시지에 포함되는 선택적 식별자입니다.
- `failureThreshold` — 회로가 열리기 전까지의 연속 실패 횟수입니다(기본값 `5`; 한 번이라도 성공하면 `failureCount`가 `0`으로 초기화됩니다).
- `resetTimeout` — `Open` 상태에서 `HalfOpen`으로 전이하기 전까지 대기하는 시간(밀리초)입니다(기본값 `30000`).
- `successThreshold` — `HalfOpen` 상태에서 `Closed`로 복귀하기 위해 필요한 프로브 성공 횟수입니다(기본값 `1`). `HalfOpen` 상태에서는 한 번에 하나의 프로브만 실행되며, 동시 호출자는 즉시 실패합니다(`'... is testing recovery'`).
- `volumeThreshold` — 슬라이딩 윈도우 내 최소 총 호출 횟수(기본값 `10`)로, 실패 횟수를 평가하기 전에 확인됩니다. 설정하지 않으면 5번의 실패로 회로를 열기 전에 최소 10번의 호출이 필요합니다.
- `slidingWindowSize` — 롤링 호출 윈도우 크기입니다(기본값 `100`).
- `failureRateThreshold` — 절대 횟수 대신 슬라이딩 윈도우 구간의 실패 *비율*(0–100)이 이 값을 초과할 때 회로를 엽니다.
- `requestTimeout` — `execute()` 내부에 적용되는 선택적 호출당 타임아웃(밀리초)입니다(데드라인 타이머는 이행 또는 거부 즉시 해제됩니다).

## 인스턴스별 상태 {#per-instance-state}

각 `CircuitBreaker` 인스턴스는 고유한 상태를 가집니다. 보호하려는 의존성마다 하나의 인스턴스를 사용하세요:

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

`chargeStripe`에서 실패가 발생하면 Stripe 회로*만* 열리며, PayPal은 계속 사용할 수 있습니다.

## 관측성 {#observability}

`CircuitBreaker`는 `EventEmitter`를 상속합니다. 발행되는 이벤트는 `stateChange`, `success`, `failure`, `rejected`, `reset`이며, 별도의 `open` / `close` / `halfOpen` 이벤트는 없습니다. `stateChange`를 구독하고 새 상태에 따라 분기하세요:

```typescript
breaker.on('stateChange', ({ previousState, newState }) => {
  if (newState === CircuitState.Open)     metrics.recordTyped('counter', 'breaker_open_total', { app: 'my-api' }, 1);
  if (newState === CircuitState.Closed)   metrics.recordTyped('counter', 'breaker_close_total', { app: 'my-api' }, 1);
  if (newState === CircuitState.HalfOpen) log.info('probing recovery');
});

breaker.on('rejected', () => metrics.recordTyped('counter', 'breaker_rejected_total', { app: 'my-api' }, 1));
```

## 상태 읽기 {#reading-state}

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

바깥쪽에 브레이커를, 안쪽에 재시도를 배치합니다. 회로가 열려 있을 때는 재시도가 실행되지 않으며, `retry()`가 호출되기 전에 브레이커가 요청을 거부합니다.

## 안티 패턴 {#anti-patterns}

- **너무 낮은 임계치.** 첫 번째 실패만으로 열리는 브레이커는 상태가 끊임없이 요동칩니다. `failureThreshold`를 `volumeThreshold`(또는 윈도우 단위 카운트)와 함께 사용하세요.
- **너무 짧은 `resetTimeout`.** 의존성이 아직 복구되지 않은 상태에서 프로브가 실패하면 회로가 다시 열립니다. 실제 복구에는 수초에서 수분이 걸립니다.
- **무관한 의존성에 동일한 브레이커 공유.** 한 서비스의 장애가 다른 서비스의 회로를 열어버립니다. 의존성마다 별도의 브레이커를 사용하세요.
- **폴백 부재.** 모든 브레이커에는 "회로가 열렸을 때 어떻게 처리할 것인가"에 대한 계획이 있어야 합니다. 캐시된 값 반환, 기본값 사용, 사용자에게 오류 반환 등 대응 방식을 명시적으로 결정하세요.
