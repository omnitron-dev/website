---
sidebar_position: 1
id: "ko/titan/resilience/overview"
slug: "/ko/docs/titan/resilience/overview"
title: "복원력"
description: "부분 장애에 대한 방어 — 재시도, 서킷 브레이커, 타임아웃, 백오프."
locale: "ko"
canonicalId: "titan/resilience/overview"
canonicalSha256: "eefc46a29748e286"
---

# 복원력 {#resilience}

Titan은 `@omnitron-dev/titan/utils`에 소규모 복원력 기본 요소(primitive) 집합을
제공합니다. 이들은 데코레이터가 아니라 **함수와 클래스**이며, 호출 경계에서
서비스 메서드 내부에 조합하여 사용할 수 있도록 설계되었습니다.

| 기본 요소 | 역할 | 페이지 |
| --------------- | ----------------------------------------------------- | --------------------------------- |
| `computeBackoff` | 시도 간 지연 시간 계산 | [재시도](./retry.md)에서 함께 설명 |
| `retry()` | 실패한 작업 재시도 | [재시도](./retry.md) |
| `CircuitBreaker` 클래스 | 장애 발생 후 백엔드 호출 중단 | [서킷 브레이커](./circuit-breaker.md) |
| `withTimeout()` | 너무 오래 걸리는 호출 중단 (데드라인 경합용 `raceWithDeadline`) | [타임아웃](./timeout.md) |
| `FailureTracker` | 로그 스팸 억제를 위한 연속 실패 상태 머신 (`first` / `continuing` / `persistent` / `suppress` / `recovery`) | 소스: `utils/failure-tracker.ts` |
| `PeriodicProbe` | 수명 주기가 제한된 예약 백그라운드 상태/헬스 프로브 | 소스: `utils/periodic-probe.ts` |
| `ResilientHandle` | 불안정한 외부 리소스에 대한 자가 치유 캐시 핸들 (치명적 오류 시 자동 재생성) | 소스: `utils/resilience.ts` |

`@omnitron-dev/titan/decorators` 역시 두 가지 메서드 데코레이터를 내보냅니다.
단순 고정 지연 재시도를 위한 `@Retry`와, 오류 분류기(error classifier)와 함께
지수 백오프를 적용하는 `@Retryable({ attempts?, delay?, maxDelay?, backoff?, retryOn? })`입니다.
조합 가능한 재시도 + 서킷 브레이커 + 타임아웃 체인을 구성하려면 `@omnitron-dev/titan/utils`의
기본 요소를 사용하세요.

## 각 요소를 사용해야 할 때 {#when-you-need-each}

- **재시도(Retry)** — 네트워크 오류, 503 응답, 타임아웃 같은 일시적 장애에
  사용합니다. `isOperationalError(e)`로 오류를 분류하세요.
- **서킷 브레이커(Circuit breaker)** — 실패하는 의존성을 계속 재시도할수록
  문제가 악화될 때 사용합니다. 회로를 열어(open) 복구할 시간을 줍니다.
- **타임아웃(Timeout)** — 모든 외부 호출에 사용합니다. 타임아웃이 없는 호출은
  영원히 멈춰 요청 슬롯을 점유할 수 있습니다.
- **FailureTracker** — 반복적인 백그라운드 작업이 연속해서 실패할 수 있고,
  로그 스팸을 방지하기 위해 구조화된 연속 실패 상태 전환(`first`, `continuing`,
  `persistent`, `suppress`, `recovery`)이 필요할 때 사용합니다.

이들은 서로 조합할 수 있습니다. 일반적인 "아웃바운드 호출" 패턴은 다음과 같습니다:

```mermaid
flowchart LR
  Call[Outbound call]
  Call --> T{withTimeout}
  T --> CB{CircuitBreaker}
  CB -- closed --> R{retry}
  R --> Op[the actual operation]
  CB -- open --> Fail1[fail fast]
  T -. deadline elapsed .-> Fail2[TimeoutError]
  Op -- success --> Result[result]
  Op -- transient err --> R
  R -- exhausted --> Fail3[last error]
```

- 가장 바깥쪽에 타임아웃 — 재시도가 전체 데드라인을 연장해서는 안 됩니다.
- 그다음 서킷 브레이커 — 회로가 열려 있으면 재시도 없이 즉시 실패(fail fast)합니다.
- 재시도 — 일시적인 장애 발생 시 다시 시도합니다.

아래 예시처럼 기본 요소를 직접 조합하세요. `ResilientHandle`은 재시도+서킷 브레이커+타임아웃
번들이 **아니라**, 호출에서 치명적 오류가 발생할 때 `factory`를 통해 인스턴스를 재생성하는
단일 외부 리소스(Redis 클라이언트, esbuild 사이드카, gRPC 채널)용 자가 치유 캐시라는 점에
유의하세요. API는 `utils/resilience.ts`를 참고하세요.

## 최소 예제 {#the-minimal-example}

```typescript
import { retry, withTimeout, CircuitBreaker } from '@omnitron-dev/titan/utils';

@Service({ name: 'Payments' })
class PaymentsService {
  private readonly stripeBreaker = new CircuitBreaker({
    failureThreshold: 5,
    resetTimeout:     60_000,   // ms in Open before a probe
  });

  @Public()
  async charge(req: ChargeRequest) {
    // withTimeout takes a Promise (not a thunk) and a number of ms
    // (or { timeout, errorMessage }).
    return withTimeout(
      this.stripeBreaker.execute(() =>
        retry(() => this.stripe.charge(req), { maxRetries: 3 })
      ),
      5_000,
    );
  }
}
```

## 더 읽어보기 {#read-on}

- [재시도](./retry.md) — 백오프 전략, `retry()` 함수, `@Retry` 데코레이터.
- [서킷 브레이커](./circuit-breaker.md) — `CircuitBreaker` 클래스 동작 방식.
- [타임아웃](./timeout.md) — `withTimeout()`, 중단 시그널(abort signals).
