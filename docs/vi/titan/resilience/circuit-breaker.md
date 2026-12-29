---
sidebar_position: 3
id: "vi/titan/resilience/circuit-breaker"
slug: "/vi/docs/titan/resilience/circuit-breaker"
title: "Bộ ngắt mạch"
description: "Ngừng gọi dependency đang lỗi. Để nó tạm nghỉ phục hồi. Khôi phục lại dần dần."
locale: "vi"
canonicalId: "titan/resilience/circuit-breaker"
canonicalSha256: "9084f4a78415b111"
---

# Bộ ngắt mạch {#circuit-breaker}

`CircuitBreaker` là một class từ `@omnitron-dev/titan/utils`. Không có
decorator `@CircuitBreaker` — hãy khởi tạo class này và dùng
`.execute()` bọc quanh tác vụ bạn muốn bảo vệ.

## Các trạng thái {#states}

```typescript
enum CircuitState {
  Closed   = 'closed',
  Open     = 'open',
  HalfOpen = 'half-open',
}
```

| Trạng thái   | Hành vi                                                                 |
| ------------ | ----------------------------------------------------------------------- |
| **Closed**   | Các lời gọi đi qua bình thường. Lỗi được tính vào ngưỡng kích hoạt.     |
| **Open**     | Các lời gọi thất bại ngay lập tức. Không gửi yêu cầu đến backend.       |
| **HalfOpen** | Một lời gọi thăm dò được cho qua. Thành công → Closed. Thất bại → Open. |

Quá trình chuyển trạng thái:

```mermaid
stateDiagram-v2
  [*] --> Closed
  Closed --> Open: volumeThreshold met & failures >= threshold
  Open --> HalfOpen: resetTimeout elapsed
  HalfOpen --> Closed: probe success
  HalfOpen --> Open: probe failure
```

## Cách dùng cơ bản {#basic-usage}

```typescript
import { CircuitBreaker, CircuitState } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({
  failureThreshold: 5,             // consecutive failures needed to open
  volumeThreshold:  5,             // min calls in window (default is 10 — set <= failureThreshold if opening on 5 calls)
  resetTimeout:     60_000,        // ms in Open before allowing a probe
  // …additional knobs in CircuitBreakerConfig
});

// Use it to wrap calls.
try {
  const result = await breaker.execute(() => callStripe(req));
} catch (e) {
  // If the circuit is open (or a HalfOpen probe is already in flight),
  // .execute throws a plain Error immediately (not a TitanError).
}
```

Cấu trúc đầy đủ của `CircuitBreakerConfig` nằm trong
`utils/resilience.ts`. Các tùy chọn phổ biến (hãy xem mã nguồn để có
danh sách chuẩn):

- `name` — tên định danh tùy chọn được đưa vào thông báo lỗi.
- `failureThreshold` — số lần lỗi liên tiếp trước khi chuyển sang mở mạch (mặc định `5`;
  chỉ cần một lần thành công là `failureCount` được đặt lại về `0`).
- `resetTimeout` — số ms ở trạng thái `Open` trước khi chuyển sang `HalfOpen`
  (mặc định `30000`).
- `successThreshold` — số lượt thăm dò thành công ở trạng thái `HalfOpen` trước khi
  quay lại `Closed` (mặc định `1`). Trong trạng thái `HalfOpen`, chỉ một lượt thăm dò
  được thực thi tại một thời điểm; các lời gọi đồng thời sẽ thất bại nhanh (`'... is testing recovery'`).
- `volumeThreshold` — tổng số lời gọi tối thiểu trong cửa sổ trượt (mặc định `10`),
  được kiểm tra trước khi đánh giá số lần lỗi — nếu không đặt tùy chọn này thì cần ít nhất
  10 lời gọi trước khi 5 lần lỗi có thể làm mở mạch.
- `slidingWindowSize` — kích thước cửa sổ cuốn cho các lời gọi (mặc định `100`).
- `failureRateThreshold` — mở mạch khi *tỷ lệ* lỗi (0–100)
  trên cửa sổ trượt vượt quá ngưỡng này, thay vì dùng số đếm tuyệt đối.
- `requestTimeout` — thời gian chờ tùy chọn cho mỗi lời gọi (ms) được áp dụng bên trong
  `execute()` (bộ đếm thời hạn của nó được xóa ngay khi resolve hoặc reject).

## Trạng thái theo từng instance {#per-instance-state}

Mỗi instance `CircuitBreaker` có trạng thái riêng. Hãy dùng một instance
cho mỗi dependency bạn muốn bảo vệ:

```typescript
@Service({ name: 'Payments' })
class PaymentsService {
  private readonly stripeBreaker  = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });
  private readonly paypalBreaker  = new CircuitBreaker({ failureThreshold: 3, resetTimeout: 30_000 });

  @Public()
  async chargeStripe(req: ChargeRequest) {
    return this.stripeBreaker.execute(() => this.stripe.charge(req));
  }

  @Public()
  async chargePaypal(req: ChargeRequest) {
    return this.paypalBreaker.execute(() => this.paypal.charge(req));
  }
}
```

Lỗi trong `chargeStripe` *chỉ* mở mạch của Stripe;
PayPal vẫn hoạt động bình thường.

## Khả năng quan sát {#observability}

`CircuitBreaker` kế thừa từ `EventEmitter`. Các sự kiện được phát ra gồm
`stateChange`, `success`, `failure`, `rejected` và `reset` — không
có các sự kiện riêng biệt cho `open` / `close` / `halfOpen`. Hãy lắng nghe
`stateChange` và rẽ nhánh dựa trên trạng thái mới:

```typescript
breaker.on('stateChange', ({ previousState, newState }) => {
  if (newState === CircuitState.Open)     metrics.recordTyped('counter', 'breaker_open_total', { app: 'my-api' }, 1);
  if (newState === CircuitState.Closed)   metrics.recordTyped('counter', 'breaker_close_total', { app: 'my-api' }, 1);
  if (newState === CircuitState.HalfOpen) log.info('probing recovery');
});

breaker.on('rejected', () => metrics.recordTyped('counter', 'breaker_rejected_total', { app: 'my-api' }, 1));
```

## Đọc trạng thái {#reading-state}

```typescript
breaker.getState()             // CircuitState (state is private — use the getter)
breaker.getMetrics()           // CircuitBreakerMetrics — total calls, failures, etc.
```

Để kiểm soát luồng chủ động và ghi đè thủ công bởi người vận hành, bộ ngắt mạch còn cung cấp
`isOpen()`, `recordSuccess()`, `recordFailure()`, `forceOpen()`,
`forceClosed()` và `reset()`.

## Kết hợp với retry {#composing-with-retry}

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Bộ ngắt mạch ở ngoài, retry ở trong. Khi mạch đang mở, các lượt retry
sẽ không chạy — bộ ngắt mạch từ chối ngay trước khi `retry()` được gọi.

## Các anti-pattern {#anti-patterns}

- **Ngưỡng quá thấp.** Một bộ ngắt mạch mở ngay ở lần lỗi đầu tiên
  sẽ đóng/mở liên tục. Hãy kết hợp `failureThreshold` với `volumeThreshold`
  (hoặc số đếm theo cửa sổ).
- **`timeout` quá ngắn.** Dependency chưa kịp phục hồi; lượt
  thăm dò thất bại; mạch lại mở tiếp. Quá trình phục hồi thực tế mất từ vài giây
  đến vài phút.
- **Dùng chung một bộ ngắt mạch cho các dependency không liên quan.** Lỗi ở một
  dịch vụ lại làm mở mạch cho dịch vụ khác. Hãy dùng một bộ ngắt mạch riêng cho từng
  dependency.
- **Không có phương án dự phòng (fallback).** Mọi bộ ngắt mạch đều cần có kế hoạch
  "làm gì khi mạch đang mở". Giá trị cache? Giá trị mặc định? Báo lỗi cho
  người dùng? Hãy quyết định rõ ràng.
