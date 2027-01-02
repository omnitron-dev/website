---
sidebar_position: 4
id: "ko/titan/resilience/timeout"
slug: "/ko/docs/titan/resilience/timeout"
title: "타임아웃"
description: "호출 시간 제한 — 모든 외부 의존성에는 마감 시한(deadline)이 필요합니다."
locale: "ko"
canonicalId: "titan/resilience/timeout"
canonicalSha256: "ddee2a96557903d7"
---

# 타임아웃 {#timeout}

외부 의존성에 대한 모든 호출에는 타임아웃이 있어야 합니다. 타임아웃이 없는 호출은 요청 슬롯, 연결, 워커 스레드를 점유한 채 영원히 멈춰 있을 수 있습니다.

## `withTimeout()` — 함수 {#withtimeout--the-function}

```typescript
import { withTimeout } from '@omnitron-dev/titan/utils';

// withTimeout takes a Promise (already-invoked), and either a number
// of milliseconds or a { timeout, errorMessage } object.
const result = await withTimeout(fetch(url), 5_000);

// With a custom message:
const result2 = await withTimeout(
  fetch(url),
  { timeout: 5_000, errorMessage: 'upstream fetch timed out' },
);
```

`TimeoutOptions`는 `{ timeout: number; errorMessage?: string }`입니다(`utils/resilience.ts` 참고. 일치하는 타임아웃 오류를 수동으로 생성하려면 `createTimeoutError(operation, timeoutMs)`를 사용합니다). 타임아웃이 발생하면 `withTimeout`은 `name`이 `'TimeoutError'`인 `Error`로 reject됩니다(`e instanceof Error && isTimeoutError(e)`로 확인). 입력 프로미스가 resolve되거나 reject되는 즉시 내부 마감 타이머가 정리되므로, 빠른 호출에서는 대기 중인 타이머가 남아 있지 않습니다.

기저 작업(underlying operation)은 자동으로 취소되지 **않습니다** — 아래의 "취소" 절을 참고하시기 바랍니다.

## `@Timeout` — 데코레이터 {#timeout--the-decorator}

`@omnitron-dev/titan/decorators`는 `Timeout` 메서드 인터셉터를 내보냅니다(기본값 `ms: 5_000`, 만료 시 `@omnitron-dev/titan/decorators`의 `TimeoutError` 클래스를 throw함):

```typescript
import { Timeout } from '@omnitron-dev/titan/decorators';

@Timeout({ ms: 5_000 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

메서드 본문을 타임아웃으로 감쌉니다. `withTimeout`과 마찬가지로 기저 작업은 취소하지 않습니다.

## 취소 {#cancellation}

기저 작업을 취소하지 않는 타임아웃은 단지 결과를 *무시*할 뿐이며, 작업은 리소스를 점유한 채 계속 실행됩니다. 협력적 취소(cooperative cancellation)를 위해서는 `AbortSignal`을 전달해야 합니다:

```typescript
async function fetchWithDeadline(url: string, signal: AbortSignal) {
  return fetch(url, { signal });
}

const controller = new AbortController();
setTimeout(() => controller.abort(), 5_000);

try {
  await fetchWithDeadline(url, controller.signal);
} catch (e) {
  if (e.name === 'AbortError') {
    // cleanly aborted
  }
}
```

중단(abort)을 지원하지 않는 라이브러리의 경우 작업이 백그라운드에서 완료될 때까지 계속 실행됩니다. 그럼에도 메서드는 타임아웃 오류를 반환합니다.

## 타임아웃 선택하기 {#choosing-a-timeout}

타임아웃은 예상되는 최악의 정상 지연 시간보다 여유분을 더해 더 길게 설정해야 합니다:

| 작업 | 적절한 범위 |
| --- | --- |
| 캐시 조회 | 100 ms |
| 클러스터 내부 RPC | 1–5 s |
| 외부 HTTP API | 5–30 s |
| 장기 실행 업스트림 | 60 s+ |

너무 짧으면 → 정상적인 느린 경로에서 불필요한 타임아웃이 발생합니다.
너무 길면 → 의존성이 멈췄을 때 리소스가 고갈됩니다.

먼저 측정한 뒤, p99.9 × 2 수준으로 타임아웃을 선택합니다.

## 연쇄 타임아웃 {#cascading-timeouts}

호출 체인(내 서비스 → A → B → C)의 타임아웃은 체인 전체에서의 *최솟값*입니다. 내부의 C가 30 s 타임아웃을 가지고 있고 내 서비스가 10 s 타임아웃을 가지고 있다면, 사용자는 10 s 만에 타임아웃을 보게 되지만 C는 여전히 백그라운드에서 계속 실행됩니다.

권장 패턴: 마감 시한(deadline)을 하위 호출로 전달합니다. 내부 타임아웃을 외부 타임아웃보다 일정 여유만큼 더 짧게 설정합니다.

## 타임아웃 감지하기 {#detecting-timeouts}

```typescript
import { isTimeoutError } from '@omnitron-dev/titan/utils';

catch (e) {
  // isTimeoutError expects an Error instance, not `unknown`
  if (e instanceof Error && isTimeoutError(e)) {
    // handle timeout specifically
  }
}
```

## 안티패턴 {#anti-patterns}

- **외부 호출에 타임아웃 미설정.** 분산 시스템에서 가장 흔한 프로덕션 버그입니다.
- **모든 곳에 동일한 타임아웃 적용.** 캐시 조회에 30 s 타임아웃을 거는 것은 무의미하며, 긴 업로드에 5 s 타임아웃을 거는 것은 장애를 유발합니다. 작업 특성에 맞게 설정해야 합니다.
- **취소 없는 타임아웃.** 프레임워크는 반환되지만 작업은 계속 실행되어 리소스가 누적됩니다. 어보트 시그널(abort signal)을 사용해야 합니다.
- **`TimeoutError`를 catch하고 계속 진행.** 타임아웃된 작업은 백그라운드에서 여전히 완료될 수 있습니다. 이를 catch하면 두 경로가 모두 실행되어 중복된 부수 효과(side effect)가 발생할 수 있습니다.

→ [복원력 개요](./overview.md)로 돌아가기.
