---
sidebar_position: 2
id: "vi/titan/resilience/retry"
slug: "/vi/docs/titan/resilience/retry"
title: "Thử lại (Retry)"
description: "Hàm retry(), decorator @Retry và các helper tính backoff."
locale: "vi"
canonicalId: "titan/resilience/retry"
canonicalSha256: "29ac66d39ac77f95"
---

# Thử lại (Retry) {#retry}

Ba cách sử dụng cơ chế thử lại, từ đơn giản nhất đến linh hoạt nhất.

## Decorator `@Retry` (đơn giản nhất) {#the-retry-decorator-simplest}

Thử lại với độ trễ cố định trên một phương thức. Mặc định thử 3 lần, cách nhau 1000 ms.

```typescript
import { Retry } from '@omnitron-dev/titan/decorators';

@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

| Tùy chọn   | Mặc định | Tác dụng                                 |
| ---------- | -------- | ---------------------------------------- |
| `attempts` | `3`      | Tổng số lần thử (bao gồm cả lần thử đầu) |
| `delay`    | `1000`   | Số ms giữa các lần thử                   |

`@Retry` sẽ thử lại với **bất kỳ** lỗi nào được ném ra — decorator này không có
bộ phân loại lỗi. Nếu bạn chỉ muốn thử lại với các lỗi cụ thể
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

Cấu trúc thực tế của `RetryOptions` nằm trong `utils/resilience.ts`. Các tùy chọn
phổ biến (lưu ý đúng tên trường):

- `maxRetries` — số lần thử lại tối đa (ngoài lần thử đầu tiên). Mặc định `3`.
- `initialDelay` / `maxDelay` — các ngưỡng giới hạn (ms). Mặc định `100` / `30_000`.
- `backoffMultiplier` — hệ số nhân cho exponential backoff. Mặc định `2`.
- `jitterFactor` — độ biến thiên ngẫu nhiên `0..1` áp dụng cho độ trễ. Mặc định `0.1`.
- `backoffStrategy` — `BackoffStrategy.Fixed | .Linear | .Exponential | .ExponentialWithJitter`. Mặc định `.Exponential`.
- `shouldRetry(error, attempt)` — hàm kiểm tra phân loại lỗi; mặc định thử lại mọi lỗi.
- `onRetry(error, attempt, delay)` — callback được gọi ở mỗi lần thử lại.

## Helper `computeBackoff` {#the-computebackoff-helper}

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

`IBackoffOptions` hỗ trợ exponential backoff kèm jitter — sử dụng cùng
công thức toán học mà `retry()` dùng bên trong.

## Registry các chiến lược thử lại {#retry-strategies-registry}

`utils/retry.ts` cung cấp một họ các chiến lược được đặt tên phong phú hơn:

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
(exponential, linear, fixed, fibonacci, custom). Hãy dùng khi bạn muốn
gắn một chiến lược theo tên từ cấu hình.

## Khi nào KHÔNG nên thử lại {#when-not-to-retry}

- **Lỗi xác thực dữ liệu (validation).** Chúng sẽ vẫn thất bại y như vậy khi thử lại.
- **Lỗi xác thực / phân quyền (401, 403).** Chúng sẽ không thay đổi khi thử lại.
- **Các thao tác không an toàn về tính lũy đẳng (idempotency).** Một yêu cầu POST tạo tài nguyên
  không nên được thử lại trừ khi bạn có idempotency key.

Giá trị mặc định `shouldRetry: (e) => isOperationalError(e)` xử lý hai
trường hợp đầu tiên. Trường hợp thứ ba là trách nhiệm của bạn — hãy bọc các lệnh gọi
nhạy cảm với tính lũy đẳng bằng một idempotency key mà backend của bạn tuân thủ.

## Kết hợp với bộ ngắt mạch {#compose-with-a-circuit-breaker}

Thử lại mà không có bộ ngắt mạch có thể dồn tải làm quá tải thêm một backend đang gặp sự cố:

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Khi mạch đang mở, các lần thử lại sẽ thất bại nhanh — chúng không bao giờ gọi đến
backend, nên không xảy ra hiện tượng dồn ứ yêu cầu theo cấp số nhân.

## Các anti-pattern {#anti-patterns}

- **Thử lại không giới hạn.** Luôn giới hạn bằng `maxRetries`.
- **Thử lại với mọi lỗi.** Hãy dùng một hàm điều kiện `shouldRetry`
  (`isOperationalError` là lựa chọn mặc định an toàn).
- **Không có backoff.** Thử lại ngay lập tức sẽ gây ra hiệu ứng bầy đàn (thundering herd). Hãy dùng một trong
  các chiến lược được đặt tên.
- **Không có jitter.** Các lần thử lại đồng bộ từ nhiều client cùng lúc sẽ tạo ra
  các đợt tăng đột biến (burst). Hãy đặt `jitterFactor` khác 0 (ví dụ `0.3`), hoặc dùng
  `BackoffStrategy.ExponentialWithJitter`.
