---
sidebar_position: 4
id: "ko/titan/resilience/timeout"
slug: "/ko/docs/titan/resilience/timeout"
title: "타임아웃"
description: "제한된 호출 — 모든 외부 의존성에는 마감 시한이 필요합니다."
locale: "ko"
canonicalId: "titan/resilience/timeout"
canonicalSha256: "b858bcb9484c719a"
---

# 타임아웃 {#timeout}

외부 의존성에 대한 모든 호출에는 타임아웃이 있어야 합니다. 타임아웃이 없는 호출은 요청 슬롯, 연결, 워커 스레드를 점유한 채 무한정 멈춰 있을 수 있습니다.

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

`TimeoutOptions`는 `{ timeout: number; errorMessage?: string }`입니다(자세한 내용은 `utils/resilience.ts`를 참고하세요. 일치하는 타임아웃 에러를 수동으로 생성하려면 `createTimeoutError(message)`를 사용하세요). 타임아웃이 발생하면 `withTimeout`은 `name`이 `'TimeoutError'`인 `Error`로 거부(reject)됩니다(`e instanceof Error && isTimeoutError(e)`로 확인하세요). 입력 프로미스가 이행되거나 거부되는 즉시 내부 마감 타이머가 해제되므로, 빠른 호출에서는 대기 중인 타이머가 남아 있지 않습니다.

기반 작업은 자동으로 취소되지 **않습니다** — 아래 "취소"를 참고하세요.

## `@Timeout` — 데코레이터 {#timeout--the-decorator}

`@omnitron-dev/titan/decorators`는 `Timeout` 메서드 인터셉터를 내보냅니다(기본값 `ms: 5_000`, 만료 시 `@omnitron-dev/titan/decorators`의 `TimeoutError` 클래스를 던집니다):

```typescript
import { Timeout } from '@omnitron-dev/titan/decorators';

@Timeout({ ms: 5_000 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

메서드 본문을 타임아웃으로 감쌉니다. `withTimeout`과 마찬가지로 기반 작업은 취소하지 않습니다.

## 취소 {#cancellation}

기반 작업을 취소하지 않는 타임아웃은 결과를 단순히 *무시*할 뿐이며, 작업은 리소스를 점유한 채 계속 실행됩니다. 협력적 취소를 위해서는 `AbortSignal`을 전달하세요:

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

중단(abort)을 지원하지 않는 라이브러리의 경우 작업은 백그라운드에서 완료될 때까지 실행됩니다. 그럼에도 메서드는 타임아웃 에러를 반환합니다.

## 타임아웃 선택하기 {#choosing-a-timeout}

타임아웃은 예상되는 최악의 정상 지연 시간보다 여유분을 더해 더 길어야 합니다:

| 작업 | 적정 범위 |
| ------------------------------------------ | ----------------- |
| 캐시 조회 | 100 ms |
| 클러스터 내 RPC | 1–5 s |
| 외부 HTTP API | 5–30 s |
| 장기 실행 업스트림 | 60 s+ |

너무 짧으면 → 정상적인 느린 경로에서도 불필요한 타임아웃이 발생합니다.
너무 길면 → 의존성이 멈췄을 때 리소스가 고갈됩니다.

먼저 측정한 뒤, p99.9 × 2 수준으로 타임아웃을 선택하세요.

## 연쇄 타임아웃 {#cascading-timeouts}

호출 체인(내 서비스 → A → B → C)에서의 타임아웃은 체인 전체를 따라 형성되는 *최솟값*입니다. 내부의 C가 30 s 타임아웃을 가지고 있고 내 서비스가 10 s 타임아웃을 가지고 있다면, 사용자는 10 s를 겪게 되지만 백그라운드에서는 C가 여전히 실행 중이게 됩니다.

패턴: 마감 시한을 하위 호출로 전파하세요. 내부 타임아웃을 외부 타임아웃보다 일정 여유만큼 더 짧게 설정하세요.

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

- **아웃바운드 호출에 타임아웃 미설정.** 분산 시스템에서 가장 흔한 프로덕션 버그입니다.
- **모든 곳에 동일한 타임아웃 사용.** 캐시 조회에 30 s 타임아웃은 무의미하며, 대용량 업로드에 5 s 타임아웃은 오작동을 일으킵니다. 작업 특성에 맞게 설정하세요.
- **타임아웃만 두고 취소를 구현하지 않음.** 프레임워크는 즉시 반환하지만 작업은 계속 실행됩니다. 리소스가 누적되므로 abort 시그널을 사용하세요.
- **`TimeoutError`를 catch하고 계속 진행.** 타임아웃된 작업이 백그라운드에서 여전히 완료될 수 있습니다. 이를 catch하면 두 경로가 모두 실행되면서 중복 부작용(side effect)이 발생할 수 있습니다.

→ [복원력 개요](./overview.md)로 돌아가기.
