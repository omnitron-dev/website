---
sidebar_position: 2
id: "vi/titan/resilience/retry"
slug: "/vi/docs/titan/resilience/retry"
title: "Cơ chế thử lại"
description: "Hàm retry(), decorator @Retry và các hàm hỗ trợ backoff."
locale: "vi"
canonicalId: "titan/resilience/retry"
canonicalSha256: "6e53d1c69345ab35"
---

# Cơ chế thử lại {#retry}

Ba cách tiếp cận để thử lại, từ đơn giản nhất đến linh hoạt nhất.

## Decorator `@Retry` (đơn giản nhất) {#the-retry-decorator-simplest}

Thử lại một phương thức với độ trễ cố định. Mặc định thử 3 lần, cách nhau 1000 ms.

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
| `delay`    | `1000`   | Khoảng thời gian chờ giữa các lần thử (ms)    |

`@Retry` thử lại khi có **bất kỳ** lỗi nào được ném ra — decorator này không có
bộ phân loại lỗi. Nếu bạn chỉ muốn thử lại với một số lỗi cụ thể
(lỗi tạm thời), hãy tự bọc tác vụ bằng hàm `retry()` được mô tả bên dưới.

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
cấu hình phổ biến (lưu ý đúng tên trường):

- `maxRetries` — số lần thử lại tối đa (không tính lần thử đầu tiên). Mặc định `3`.
- `initialDelay` / `maxDelay` — ngưỡng giới hạn (ms). Mặc định `100` / `30_000`.
- `backoffMultiplier` — hệ số nhân cho exponential backoff. Mặc định `2`.
- `jitterFactor` — độ nhiễu ngẫu nhiên trong khoảng `0..1` áp dụng lên thời gian chờ. Mặc định `0.1`.
- `backoffStrategy` — `BackoffStrategy.Fixed | .Linear | .Exponential |
  .ExponentialWithJitter`. Mặc định `.Exponential`.
- `shouldRetry(error, attempt)` — hàm kiểm tra phân loại lỗi; mặc định thử lại với mọi lỗi.
- `onRetry(error, attempt, delay)` — hàm callback được gọi ở mỗi lần thử lại.

## Hàm hỗ trợ `computeBackoff` {#the-computebackoff-helper}

Dành cho các vòng lặp thử lại tùy chỉnh khi `retry()` không phù hợp:

```typescript
import { computeBackoff } from '@omnitron-dev/titan/utils';

let attempt = 0;
while (true) {
  try {
    return await fetch(url);
  } catch (e) {
    if (++attempt >= 3) throw e;
    const delayMs = computeBackoff({
      attempt,            // 0-indexed
      baseMs: 100,
      maxMs:  5_000,
      factor: 2,          // exponential growth factor (not `multiplier`)
      jitter: 0.25,       // 0..1 fraction, additive by default
    });
    await sleep(delayMs);
  }
}
```

`IBackoffOptions` hỗ trợ exponential backoff kèm jitter — cùng công thức mà
`retry()` sử dụng bên trong.

## Registry các chiến lược thử lại {#retry-strategies-registry}

`utils/retry.ts` cung cấp một tập hợp phong phú hơn các chiến lược được đặt tên:

```typescript
import {
  RetryStrategies,
  calculateStrategyDelay,
  createRetryDelayFn,
  addJitter,
  getFibonacciDelay,
} from '@omnitron-dev/titan/utils';
```

`RetryStrategies` là một registry gồm các hàm tính độ trễ được đặt tên
(exponential, linear, fixed, fibonacci, custom). Sử dụng khi bạn muốn
gắn một chiến lược theo tên từ cấu hình.

## Khi KHÔNG nên thử lại {#when-not-to-retry}

- **Lỗi xác thực dữ liệu (validation).** Thử lại cũng sẽ tiếp tục thất bại.
- **Lỗi xác thực quyền (401, 403).** Việc thử lại sẽ không làm thay đổi kết quả.
- **Các thao tác không đảm bảo tính bất biến (idempotency-unsafe).** Không nên thử lại
  một yêu cầu POST tạo tài nguyên mới trừ khi bạn có idempotency key.

Mặc định, `retry()` đặt `shouldRetry = () => true`, vì vậy nó sẽ thử lại với **mọi**
lỗi được ném ra trừ khi bạn truyền vào một hàm điều kiện. Luôn truyền
`shouldRetry: isOperationalError` (từ `@omnitron-dev/titan/utils`) để dừng
ngay lập tức khi gặp lỗi validation và xác thực quyền, đồng thời bọc các thao tác ghi
nhạy cảm với tính bất biến bằng một idempotency key mà backend của bạn hỗ trợ.

## Kết hợp với circuit breaker {#compose-with-a-circuit-breaker}

Cơ chế thử lại nếu không đi kèm circuit breaker có thể dồn tải liên tục lên một backend đang gặp sự cố:

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Khi circuit đang ở trạng thái mở (open), các lần thử lại sẽ thất bại nhanh (fail fast) —
chúng không bao giờ gọi xuống backend, nhờ đó tránh được tình trạng dồn ứ yêu cầu theo cấp số nhân.

## Các mẫu thiết kế cần tránh (Anti-patterns) {#anti-patterns}

- **Thử lại không giới hạn.** Luôn đặt giới hạn bằng `maxRetries`.
- **Thử lại với mọi lỗi.** Luôn cung cấp hàm điều kiện `shouldRetry`
  (`isOperationalError` là lựa chọn được khuyến nghị, vì mặc định tích hợp sẵn
  sẽ thử lại tất cả các lỗi).
- **Không có backoff.** Thử lại ngay lập tức sẽ gây ra hiệu ứng bầy đàn (thundering herd).
  Hãy sử dụng một trong các chiến lược đã đặt tên.
- **Không có jitter.** Các lần thử lại đồng bộ từ nhiều client sẽ tạo ra
  các đợt bùng phát lưu lượng. Hãy đặt `jitterFactor` khác 0 (ví dụ `0.3`), hoặc sử dụng
  `BackoffStrategy.ExponentialWithJitter`.
