---
sidebar_position: 1
id: "ko/titan/resilience/overview"
slug: "/ko/docs/titan/resilience/overview"
title: "복원력"
description: "부분 장애 방어 — 재시도, 서킷 브레이커, 타임아웃, 백오프."
locale: "ko"
canonicalId: "titan/resilience/overview"
canonicalSha256: "71115f2637b13ed6"
---

# 복원력 {#resilience}

Titan은 `@omnitron-dev/titan/utils`에서 소규모 복원력 프리미티브 세트를 제공합니다. 이들은 데코레이터가 아니라 **함수와 클래스**이며, 호출 경계에서 서비스 메서드 내부에 조합해 사용하도록 설계되었습니다.

| 프리미티브 | 역할 | 페이지 |
| --------------- | ----------------------------------------------------- | --------------------------------- |
| `computeBackoff` | 시도 간 대기 시간 계산 | [재시도](./retry.md)에서 공유 |
| `retry()` | 실패한 작업 재시도 | [재시도](./retry.md) |
| `CircuitBreaker` 클래스 | 장애 발생 후 백엔드 호출 중단 | [서킷 브레이커](./circuit-breaker.md) |
| `withTimeout()` | 너무 오래 걸리는 호출 중단 | [타임아웃](./timeout.md) |
| `FailureTracker` | 로그 스팸 억제를 위한 연속 실패 상태 머신(`first` / `continuing` / `persistent` / `suppress` / `recovery`) | 소스: `utils/failure-tracker.ts` |
| `PeriodicProbe` | 수명 주기가 제한된 예약형 백그라운드 상태/헬스 프로브 | 소스: `utils/periodic-probe.ts` |
| `ResilientHandle` | 불안정한 외부 리소스에 대한 자가 복구 캐시 핸들(치명적 오류 시 자동 재생성) | 소스: `utils/resilience.ts` |

`@omnitron-dev/titan/decorators` 역시 두 가지 메서드 데코레이터를 내보냅니다. 단순한 고정 지연 재시도를 위한 `@Retry`와 오류 분류기를 갖춘 지수 백오프용 `@Retryable({ attempts?, delay?, maxDelay?, backoff?, retryOn? })`입니다. 조합 가능한 재시도 + 서킷 브레이커 + 타임아웃 체인을 구성하려면 `@omnitron-dev/titan/utils`의 프리미티브를 사용하십시오.

> **기타 `@omnitron-dev/titan/utils` 내보내기:** 복원력 프리미티브 외에도 동일한 서브패스에서 `LRUCache`, `WheelTimer` / `HierarchicalWheelTimer` / `createCacheWheelTimer`, `dependencyBatches` / `DependencyGraphError`, `getAvailablePort` / `isPortAvailable` / `waitForPort`, `safeJsonParse*` / `tryJsonParse` / `safeJsonStringify*`, `isProcessAlive`, `fallbackLog`를 내보냅니다.

## 각 도구가 필요한 시점 {#when-you-need-each}

- **재시도(Retry)** — 네트워크 오류, 503 응답, 타임아웃과 같은 일시적 장애에 사용합니다. 오류 분류에는 `isOperationalError(e)`를 사용하십시오.
- **서킷 브레이커(Circuit breaker)** — 실패하는 의존성을 재시도할수록 문제가 악화될 때 사용합니다. 서킷을 열어 일정 시간 냉각되도록 합니다.
- **타임아웃(Timeout)** — 모든 외부 호출에 사용합니다. 타임아웃이 없는 호출은 영원히 멈춰 요청 슬롯을 계속 점유할 수 있습니다.
- **FailureTracker** — 반복되는 백그라운드 작업이 연속으로 실패할 수 있고, 로그 스팸을 방지하기 위해 구조화된 연속 실패 상태 전환(`first`, `continuing`, `persistent`, `suppress`, `recovery`)이 필요할 때 사용합니다.

이 요소들은 서로 조합할 수 있습니다. 전형적인 "아웃바운드 호출" 패턴은 다음과 같습니다:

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

- 타임아웃을 가장 바깥쪽에 배치합니다 — 재시도를 하더라도 전체 마감 시간을 초과해서는 안 됩니다.
- 그다음은 서킷 브레이커입니다 — 서킷이 열려 있으면 재시도 없이 즉시 실패 처리합니다(fail fast).
- 재시도입니다 — 일시적 장애가 발생하면 다시 시도합니다.

아래 예제처럼 프리미티브를 직접 조합하십시오. 참고로 `ResilientHandle`은 재시도+서킷 브레이커+타임아웃 번들이 **아닙니다**. 이는 호출 시 치명적 오류가 발생하면 `factory`를 통해 인스턴스를 다시 생성하는 단일 외부 리소스(Redis 클라이언트, esbuild 사이드카, gRPC 채널 등)용 자가 복구 캐시입니다. 해당 API는 `utils/resilience.ts`를 참고하십시오.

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

## 더 알아보기 {#read-on}

- [재시도](./retry.md) — 백오프 전략, `retry()` 함수, `@Retry` 데코레이터.
- [서킷 브레이커](./circuit-breaker.md) — `CircuitBreaker` 클래스 동작 방식.
- [타임아웃](./timeout.md) — `withTimeout()`, 중단 시그널(abort signal).
