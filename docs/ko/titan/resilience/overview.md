---
sidebar_position: 1
id: "ko/titan/resilience/overview"
slug: "/ko/docs/titan/resilience/overview"
title: "복원력"
description: "재시도, 서킷 브레이커, 타임아웃, 백오프를 통해 부분 장애에 대비합니다."
locale: "ko"
canonicalId: "titan/resilience/overview"
canonicalSha256: "69f3c095ba27c78f"
---

# 복원력 {#resilience}

Titan은 `@omnitron-dev/titan/utils`에 소규모의 복원력 기본 요소를 제공합니다.
이들은 데코레이터가 아닌 **함수와 클래스** 형태로 제공되며, 호출 경계에서
서비스 메서드 내부에 조합해 사용하도록 설계되었습니다.

| 기본 요소        | 역할                                                  | 문서                              |
| ---------------- | ----------------------------------------------------- | --------------------------------- |
| `computeBackoff` | 시도 간 지연 시간 계산                                | [재시도](./retry.md)에 함께 포함  |
| `retry()`        | 실패한 작업 재시도                                    | [재시도](./retry.md)              |
| `CircuitBreaker` 클래스 | 실패 후 백엔드 호출 중단                        | [서킷 브레이커](./circuit-breaker.md) |
| `withTimeout()`  | 너무 오래 걸리는 호출 중단                            | [타임아웃](./timeout.md)          |
| `FailureTracker` | 슬라이딩 윈도우 기반 오류 카운팅                      | 소스: `utils/failure-tracker.ts`  |
| `ResilientHandle` | 불안정한 외부 리소스에 대한 자가 치유 캐시 핸들(치명적 오류 시 자동 재생성) | 소스: `utils/resilience.ts` |

메서드에 고정 지연 재시도를 간단히 적용할 수 있는 `@Retry` 데코레이터도
`@omnitron-dev/titan/decorators`에 있으나, 의도적으로 최소한의 기능만
제공합니다(지수 백오프 및 오류 분류기 미지원). 정교한 복원력 제어가
필요하다면 `utils/`의 기본 요소를 사용하세요.

## 각 기능의 사용 시점 {#when-you-need-each}

- **재시도** — 네트워크 오류, 503 응답, 타임아웃 같은 일시적 장애에
  사용합니다. `isOperationalError(e)`로 오류를 분류하세요.
- **서킷 브레이커** — 실패 중인 종속성에 재시도를 반복하면 문제가
  악화될 때 사용합니다. 회로를 열어두고 회복될 시간을 확보하세요.
- **타임아웃** — 모든 외부 호출에 필수입니다. 타임아웃이 없는 호출은
  무한정 대기하면서 요청 슬롯을 계속 점유할 수 있습니다.
- **FailureTracker** — 최근 오류율에 기반한 동적 스로틀링 등 사용자 지정
  로직을 위해 슬라이딩 윈도우 오류 횟수가 필요할 때 사용합니다.

이 요소들은 서로 조합할 수 있습니다. 전형적인 "아웃바운드 호출" 패턴은 다음과 같습니다.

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

- 타임아웃을 가장 바깥쪽에 둡니다. 재시도조차 전체 제한 시간을 연장해서는 안 됩니다.
- 그다음에 서킷 브레이커를 둡니다. 회로가 열려 있으면 즉시 실패합니다(재시도 안 함).
- 가장 안쪽에 재시도를 둡니다. 일시적 장애 발생 시 다시 시도합니다.

아래 예제처럼 기본 요소를 직접 조합하세요. 참고로 `ResilientHandle`은
재시도+서킷 브레이커+타임아웃을 묶은 번들이 **아니라**, 단일 외부 리소스(Redis
클라이언트, esbuild 사이드카, gRPC 채널 등)에 대한 자가 치유 캐시로,
호출 시 치명적 오류가 발생하면 `factory`를 통해 인스턴스를 다시 생성합니다.
자세한 API는 `utils/resilience.ts`를 참고하세요.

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
- [서킷 브레이커](./circuit-breaker.md) — `CircuitBreaker` 클래스의 동작 방식.
- [타임아웃](./timeout.md) — `withTimeout()`, 중단 신호(abort signals).
