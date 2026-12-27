---
sidebar_position: 4
id: "ko/titan/resilience/timeout"
slug: "/ko/docs/titan/resilience/timeout"
title: "타임아웃"
description: "제한된 호출 — 모든 외부 종속성에는 데드라인이 필요합니다."
locale: "ko"
canonicalId: "titan/resilience/timeout"
canonicalSha256: "d797467ef22d7695"
---

# 타임아웃 {#timeout}

외부 종속성에 대한 모든 호출에는 타임아웃이 있어야 합니다. 타임아웃이 없는 호출은 무한정 대기하면서 요청 슬롯, 연결, 워커 스레드를 점유할 수 있습니다.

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

`TimeoutOptions`는 `{ timeout: number; errorMessage?: string }`입니다(`utils/resilience.ts` 참고). 타임아웃이 발생하면 `withTimeout`은 `name`이 `'TimeoutError'`인 `Error`로 거부됩니다(`isTimeoutError(e)`를 사용하여 확인합니다).

기저 작업은 자동으로 취소되지 **않습니다**. 아래의 "취소"를 참고하세요.

## `@Timeout` — 데코레이터 {#timeout--the-decorator}

`@omnitron-dev/titan/decorators`는 `Timeout` 메서드 인터셉터를 내보냅니다.

```typescript
import { Timeout } from '@omnitron-dev/titan/decorators';

@Timeout({ ms: 5_000 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

메서드 본문을 타임아웃으로 감쌉니다. `withTimeout`과 마찬가지로 기저 작업을 취소하지는 않습니다.

## 취소 {#cancellation}

기저 작업을 취소하지 않는 타임아웃은 단순히 결과를 *무시*할 뿐이며, 작업은 리소스를 점유한 채 계속 실행됩니다. 협력적 취소(cooperative cancellation)를 위해서는 `AbortSignal`을 전달하세요.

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

중단(abort)을 지원하지 않는 라이브러리의 경우, 작업은 백그라운드에서 완료될 때까지 실행됩니다. 어쨌든 메서드는 타임아웃 오류를 반환합니다.

## 타임아웃 선택하기 {#choosing-a-timeout}

타임아웃은 예상되는 최악의 정상 지연 시간(latency)에 여유분을 더한 값보다 길어야 합니다.

| 작업 | 적절한 범위 |
| ------------------------------------------ | ----------------- |
| 캐시 조회 | 100 ms |
| 클러스터 내 RPC | 1–5 s |
| 외부 HTTP API | 5–30 s |
| 장기 실행 업스트림 | 60 s+ |

너무 짧으면 정상적인 느린 경로에서 불필요한 타임아웃이 발생합니다.
너무 길면 종속성이 응답하지 않을 때 리소스가 고갈됩니다.

먼저 측정한 다음, p99.9 × 2 수준으로 타임아웃을 선택하세요.

## 연쇄 타임아웃 {#cascading-timeouts}

호출 체인(자신의 서비스 → A → B → C)의 타임아웃은 체인 전체에서의 *최솟값*입니다. 내부의 C가 30초 타임아웃을 가지고 있고 자신의 서비스가 10초 타임아웃을 가지고 있다면, 사용자는 10초를 보게 되지만 C는 여전히 백그라운드에서 계속 실행됩니다.

패턴: 데드라인을 하위로 전달하세요. 내부 타임아웃을 외부 타임아웃보다 일정한 여유를 두고 더 짧게 설정하세요.

## 타임아웃 감지하기 {#detecting-timeouts}

```typescript
import { isTimeoutError } from '@omnitron-dev/titan/utils';

catch (e) {
  if (isTimeoutError(e)) {
    // handle timeout specifically
  }
}
```

## 안티패턴 {#anti-patterns}

- **아웃바운드 호출에 타임아웃이 없음.** 분산 시스템에서 가장 흔한 프로덕션 버그입니다.
- **모든 곳에 동일한 타임아웃 적용.** 캐시 조회에 30초 타임아웃은 무의미하며, 대용량 업로드에 5초 타임아웃은 오작동을 유발합니다. 작업 특성에 맞추세요.
- **타임아웃은 있지만 취소가 없음.** 프레임워크는 반환하지만 작업은 계속 실행되어 리소스가 누적됩니다. Abort 시그널을 사용하세요.
- **`TimeoutError`를 catch하고 계속 진행함.** 타임아웃된 작업이 백그라운드에서 여전히 완료될 수 있습니다. 두 경로가 모두 실행되면 중복된 부수 효과(side effect)가 발생할 수 있습니다.

→ [복원력 개요](./overview.md)로 돌아가기.
