---
sidebar_position: 2
id: "vi/titan/resilience/retry"
slug: "/vi/docs/titan/resilience/retry"
title: "Thử lại"
description: "Hàm retry(), decorator @Retry và các hàm hỗ trợ backoff."
locale: "vi"
canonicalId: "titan/resilience/retry"
canonicalSha256: "4e9cbae4dc2097b5"
---

# Thử lại {#retry}

Ba cách tiếp cận để thực hiện thử lại, từ đơn giản nhất đến linh hoạt nhất.

## Decorator `@Retry` (đơn giản nhất) {#the-retry-decorator-simplest}

Thử lại phương thức với độ trễ cố định. Mặc định thử 3 lần, mỗi lần cách nhau 1000 ms.

```typescript
import { Retry } from '@omnitron-dev/titan/decorators';

@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

| Tùy chọn   | Mặc định | Tác dụng                                  |
| ---------- | -------- | ----------------------------------------- |
| `attempts` | `3`      | Tổng số lần thử (bao gồm cả lần đầu tiên) |
| `delay`    | `1000`   | Số ms chờ giữa các lần thử                |

`@Retry` thử lại đối với **bất kỳ** lỗi nào được ném ra với độ trễ cố định. Để dùng
exponential backoff và lọc lỗi dựa trên decorator, hãy sử dụng `@Retryable` từ cùng
subpath `@omnitron-dev/titan/decorators`:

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

Khi bạn cần kiểm soát theo từng lời gọi, kết hợp với circuit breaker hoặc dùng các
callback thử lại, hãy bọc tác vụ bằng hàm `retry()` được mô tả bên dưới.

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
    onRetry:          (error, attempt, delay) => log.warn({ attempt, delay }, 'retry'),
  },
);
```

Cấu trúc thực tế của `RetryOptions` nằm trong `utils/resilience.ts`. Các tùy chỉnh
phổ biến (lưu ý đúng tên trường):

- `maxRetries` — số lần thử lại tối đa (ngoài lần thử đầu tiên). Mặc định `3`.
- `initialDelay` / `maxDelay` — giới hạn dưới và trên (ms). Mặc định `100` / `30_000`.
- `backoffMultiplier` — hệ số nhân cho exponential backoff. Mặc định `2`.
- `jitterFactor` — độ dao động ngẫu nhiên trong khoảng `0..1` áp dụng lên độ trễ. Mặc định `0.1`
  (do đó `BackoffStrategy.Exponential` đã tự động áp dụng ±10% jitter trừ khi bạn đặt
  `jitterFactor: 0`).
- `backoffStrategy` — `BackoffStrategy.Fixed | .Linear | .Exponential |
  .ExponentialWithJitter`. Mặc định `.Exponential`.
- `shouldRetry(error, attempt)` — hàm vị từ phân loại lỗi; mặc định thử lại mọi lỗi.
- `onRetry(error, attempt, delay)` — callback được gọi ở mỗi lần thử lại.

## Hàm hỗ trợ `computeBackoff` {#the-computebackoff-helper}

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
`minMs` và `random` (phục vụ kiểm thử xác định).

`computeBackoff` cũng cung cấp một overload thứ hai thống nhất, dùng chung với
`@omnitron-dev/titan-pm`: `computeBackoff(attempt: number, config?: BackoffConfig): number`
(`attempt` đánh số từ 1, trả về số nguyên mili-giây; `BackoffConfig` chấp nhận
`type: 'fixed' | 'linear' | 'exponential'` [mặc định `'exponential'`],
`initial` [mặc định `300` ms], `max` [mặc định `30_000` ms], `factor` [mặc định `2`
cho exponential, `1` cho linear] và `jitter` đối xứng [mặc định `0`]).

## Danh mục chiến lược thử lại {#retry-strategies-registry}

`utils/retry.ts` cung cấp một nhóm các hàm tạo chiến lược đặt tên sẵn:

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

`RetryStrategies` cung cấp các phương thức factory đặt tên sẵn (`aggressive`, `conservative`,
`immediate`, `linear`, `fibonacci`, `none`, `exponential`) trả về các đối tượng
`RetryStrategyConfig` — truyền cấu hình trả về này vào
`createRetryDelayFn()` hoặc `calculateStrategyDelay()`.

## Khi nào KHÔNG nên thử lại {#when-not-to-retry}

- **Lỗi kiểm tra tính hợp lệ (validation).** Các lỗi này sẽ tiếp tục thất bại khi thử lại.
- **Lỗi xác thực/phân quyền (401, 403).** Kết quả sẽ không thay đổi dù có thử lại.
- **Các thao tác không đảm bảo tính bất biến (idempotency-unsafe).** Một yêu cầu POST tạo tài nguyên
  không nên được thử lại trừ khi bạn có idempotency key.

Mặc định, `retry()` đặt `shouldRetry = () => true`, nên nó sẽ thử lại **mọi**
lỗi được ném ra trừ khi bạn truyền vào một hàm vị từ. Hãy luôn truyền
`shouldRetry: isOperationalError` (từ `@omnitron-dev/titan/utils`) để dừng
ngay lập tức khi gặp lỗi validation và xác thực, đồng thời bọc các thao tác ghi
nhạy cảm với tính bất biến bằng một idempotency key mà backend của bạn hỗ trợ.

## Kết hợp với circuit breaker {#compose-with-a-circuit-breaker}

Thử lại mà không có circuit breaker có thể gây quá tải dồn dập lên một backend đang gặp sự cố:

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Khi mạch (circuit) đang mở, các lần thử lại sẽ thất bại nhanh (fail fast) — chúng không bao giờ gọi tới
backend, nhờ đó tránh được tình trạng dồn ứ yêu cầu theo cấp số nhân.

## Các mẫu phản thiết kế (anti-pattern) {#anti-patterns}

- **Thử lại không giới hạn.** Luôn đặt giới hạn bằng `maxRetries`.
- **Thử lại với mọi lỗi.** Luôn cung cấp một hàm vị từ `shouldRetry`
  (`isOperationalError` là lựa chọn được khuyến nghị, vì mặc định tích hợp sẵn
  sẽ thử lại tất cả các lỗi).
- **Không có backoff.** Việc thử lại ngay lập tức gây ra hiệu ứng thundering herd. Hãy sử dụng một trong
  các chiến lược đặt tên sẵn.
- **Không có jitter.** Các lần thử lại đồng bộ từ nhiều client tạo ra các đợt
  lưu lượng tăng vọt. Hãy đặt `jitterFactor` khác 0 (ví dụ `0.3`), hoặc sử dụng
  `BackoffStrategy.ExponentialWithJitter`.
