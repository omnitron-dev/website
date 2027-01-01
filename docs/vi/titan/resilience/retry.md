---
sidebar_position: 2
id: "vi/titan/resilience/retry"
slug: "/vi/docs/titan/resilience/retry"
title: "Thử lại"
description: "Hàm retry(), decorator @Retry, và các hàm trợ giúp backoff."
locale: "vi"
canonicalId: "titan/resilience/retry"
canonicalSha256: "54a398a445cda470"
---

# Thử lại {#retry}

Ba giao diện thử lại, từ đơn giản nhất đến linh hoạt nhất.

## Decorator `@Retry` (đơn giản nhất) {#the-retry-decorator-simplest}

Thử lại với độ trễ cố định trên một phương thức. Mặc định thử 3 lần, cách nhau
1000 ms.

```typescript
import { Retry } from '@omnitron-dev/titan/decorators';

@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

| Tùy chọn   | Mặc định | Tác dụng                                      |
| ---------- | -------- | --------------------------------------------- |
| `attempts` | `3`      | Tổng số lần thử (bao gồm cả lần thử đầu tiên) |
| `delay`    | `1000`   | Số ms giữa các lần thử                        |

`@Retry` thử lại khi có **bất kỳ** lỗi nào được ném ra với độ trễ cố định. Để dùng
exponential backoff và lọc lỗi dựa trên decorator, hãy sử dụng `@Retryable` từ cùng
đường dẫn con `@omnitron-dev/titan/decorators`:

```typescript
import { Retryable } from '@omnitron-dev/titan/decorators';
import { isOperationalError } from '@omnitron-dev/titan/utils';

@Retryable({
  attempts: 4,
  delay:    100,
  maxDelay: 5_000,
  backoff:  2,
  retryOn:  (err) => isOperationalError(err),
})
async fetchUpstream() {
  return await fetch(this.url);
}
```

Khi bạn cần kiểm soát theo từng lần gọi, kết hợp với circuit breaker, hoặc dùng
callback khi thử lại, hãy bọc tác vụ bằng hàm `retry()` được mô tả dưới đây.

## Hàm `retry()` (linh hoạt) {#the-retry-function-flexible}

Từ `@omnitron-dev/titan/utils`:

```typescript
import { retry, BackoffStrategy } from '@omnitron-dev/titan/utils';
import { isOperationalError } from '@omnitron-dev/titan/utils';

await retry(
  () => fetch(url),
  {
    maxRetries:       3,
    initialDelay:     100,
    maxDelay:         5_000,
    backoffMultiplier: 2,
    jitterFactor:     0.1,
    backoffStrategy:  BackoffStrategy.Exponential,
    shouldRetry:      (error) => isOperationalError(error),
    onRetry:          (error, attempt, delay) => log.warn('retry', { attempt, delay }),
  },
);
```

Cấu trúc thực tế của `RetryOptions` nằm trong `utils/resilience.ts`. Các tham số
tùy chỉnh phổ biến (lưu ý đúng tên trường):

- `maxRetries` — số lần thử lại tối đa (ngoài lần thử đầu tiên). Mặc định `3`.
- `initialDelay` / `maxDelay` — các ngưỡng giới hạn (ms). Mặc định `100` / `30_000`.
- `backoffMultiplier` — hệ số nhân cho exponential backoff. Mặc định `2`.
- `jitterFactor` — độ biến thiên ngẫu nhiên `0..1` áp dụng cho độ trễ. Mặc định `0.1`
  (vì vậy `BackoffStrategy.Exponential` mặc định đã áp dụng jitter ±10% trừ khi bạn đặt
  `jitterFactor: 0`).
- `backoffStrategy` — `BackoffStrategy.Fixed | .Linear | .Exponential |
  .ExponentialWithJitter`. Mặc định `.Exponential`.
- `shouldRetry(error, attempt)` — hàm vị từ phân loại; mặc định thử lại với mọi lỗi.
- `onRetry(error, attempt, delay)` — callback cho mỗi lần thử lại.

## Hàm trợ giúp `computeBackoff` {#the-computebackoff-helper}

Dành cho các vòng lặp thử lại tùy chỉnh khi `retry()` không phù hợp:

```typescript
import { delay } from '@omnitron-dev/common';
import { computeBackoff } from '@omnitron-dev/titan/utils';

let attempt = 0;
while (true) {
  try {
    return await fetch(url);
  } catch (e) {
    const delayMs = computeBackoff({
      attempt,            // 0-indexed (0 on first retry, 1 on second, …)
      baseMs: 100,
      maxMs:  5_000,
      factor: 2,          // exponential growth factor (not `multiplier`)
      jitter: 0.25,       // 0..1 fraction (optional `jitterMode`: 'additive' | 'centered')
    });
    if (++attempt >= 3) throw e;
    await delay(delayMs);
  }
}
```

`IBackoffOptions` cũng chấp nhận `jitterMode` (`'additive' | 'centered'`),
`minMs` và `random` (để kiểm thử có tính xác định).

`computeBackoff` cũng cung cấp một overload thứ hai thống nhất, dùng chung với
`@omnitron-dev/titan-pm`: `computeBackoff(attempt: number, config?: BackoffConfig): number`
(`attempt` bắt đầu từ 1, trả về số mili-giây nguyên; `BackoffConfig` chấp nhận
`type: 'fixed' | 'linear' | 'exponential'` [mặc định `'exponential'`],
`initial` [mặc định `300` ms], `max` [mặc định `30_000` ms], `factor` [mặc định `2`
cho exponential, `1` cho linear] và `jitter` đối xứng [mặc định `0`]).

## Bộ đăng ký chiến lược thử lại {#retry-strategies-registry}

`utils/retry.ts` cung cấp một nhóm các hàm factory tạo chiến lược có tên:

```typescript
import {
  RetryStrategies,
  calculateStrategyDelay,
  createRetryDelayFn,
  addJitter,
  getFibonacciDelay,
} from '@omnitron-dev/titan/utils';

const nextDelay = createRetryDelayFn(RetryStrategies.aggressive());
```

`RetryStrategies` cung cấp các phương thức factory có tên (`aggressive`, `conservative`,
`immediate`, `linear`, `fibonacci`, `none`, `exponential`) trả về các đối tượng
`RetryStrategyConfig` — hãy truyền cấu hình trả về vào
`createRetryDelayFn()` hoặc `calculateStrategyDelay()`.

## Khi nào KHÔNG nên thử lại {#when-not-to-retry}

- **Lỗi xác thực dữ liệu (validation).** Chúng sẽ vẫn thất bại khi thử lại.
- **Lỗi xác thực / phân quyền (401, 403).** Kết quả sẽ không thay đổi khi thử lại.
- **Các thao tác không đảm bảo tính lũy đẳng (idempotency-unsafe).** Một yêu cầu POST
  tạo tài nguyên không nên được thử lại trừ khi bạn có khóa lũy đẳng (idempotency key).

Theo mặc định, `retry()` đặt `shouldRetry = () => true`, nên nó thử lại **mọi**
lỗi được ném ra trừ khi bạn truyền vào một hàm vị từ. Hãy luôn truyền
`shouldRetry: isOperationalError` (từ `@omnitron-dev/titan/utils`) để dừng ngay
lập tức khi gặp lỗi validation và lỗi xác thực, đồng thời bọc các thao tác ghi
nhạy cảm về tính lũy đẳng bằng một khóa lũy đẳng mà backend của bạn hỗ trợ.

## Kết hợp với circuit breaker {#compose-with-a-circuit-breaker}

Việc thử lại mà không có circuit breaker có thể dồn tải liên tục lên một backend đang gặp sự cố:

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Khi mạch ở trạng thái mở (open), các lần thử lại sẽ thất bại nhanh (fail fast) — chúng
không bao giờ gọi đến backend, nhờ đó tránh được tình trạng dồn ứ theo cấp số nhân.

## Các anti-pattern cần tránh {#anti-patterns}

- **Thử lại không giới hạn.** Luôn giới hạn bằng `maxRetries`.
- **Thử lại với mọi lỗi.** Luôn cung cấp hàm vị từ `shouldRetry`
  (`isOperationalError` là lựa chọn được khuyến nghị, vì mặc định tích hợp sẵn
  sẽ thử lại tất cả lỗi).
- **Không có backoff.** Việc thử lại ngay lập tức gây ra hiệu ứng bầy đàn
  (thundering herd). Hãy sử dụng một trong các chiến lược có tên.
- **Không có jitter.** Các lần thử lại đồng bộ từ nhiều client tạo ra các đợt
  tăng tải đột biến. Hãy đặt `jitterFactor` khác 0 (ví dụ `0.3`), hoặc dùng
  `BackoffStrategy.ExponentialWithJitter`.
