---
sidebar_position: 3
id: "vi/titan/resilience/circuit-breaker"
slug: "/vi/docs/titan/resilience/circuit-breaker"
title: "Bộ ngắt mạch"
description: "Ngừng gọi dependency đang lỗi. Chờ hệ thống phục hồi. Khôi phục lưu lượng từng bước."
locale: "vi"
canonicalId: "titan/resilience/circuit-breaker"
canonicalSha256: "10a197e230f2a300"
---

# Bộ ngắt mạch {#circuit-breaker}

`CircuitBreaker` là một class từ `@omnitron-dev/titan/utils`. Không có
decorator `@CircuitBreaker` — hãy khởi tạo class và dùng
`.execute()` bọc quanh tác vụ bạn muốn bảo vệ.

## Các trạng thái {#states}

```typescript
enum CircuitState {
  Closed   = 'closed',
  Open     = 'open',
  HalfOpen = 'half-open',
}
```

| Trạng thái   | Hành vi                                                                       |
| ------------ | ----------------------------------------------------------------------------- |
| **Closed**   | Các lời gọi đi qua bình thường. Lỗi được đếm vào ngưỡng kích hoạt.            |
| **Open**     | Các lời gọi thất bại ngay lập tức. Không gửi yêu cầu xuống backend.           |
| **HalfOpen** | Cho phép một lời gọi thăm dò đi qua. Thành công → Closed. Thất bại → Open.    |

Chuyển đổi trạng thái:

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
`utils/resilience.ts`. Các tùy chọn phổ biến (xem mã nguồn để biết
danh sách chuẩn đầy đủ):

- `name` — tên định danh tùy chọn được đưa vào thông báo lỗi.
- `failureThreshold` — số lần lỗi liên tiếp trước khi ngắt mạch (mặc định `5`; bất kỳ
  một lần thành công nào cũng đặt lại `failureCount` về `0`).
- `resetTimeout` — thời gian (ms) ở trạng thái `Open` trước khi chuyển sang `HalfOpen`
  (mặc định `30000`).
- `successThreshold` — số lần thăm dò thành công ở trạng thái `HalfOpen` trước khi
  quay lại `Closed` (mặc định `1`). Ở trạng thái `HalfOpen`, tại một thời điểm chỉ có
  một lời gọi thăm dò được thực thi; các lời gọi đồng thời khác sẽ thất bại nhanh (`'... is testing recovery'`).
- `volumeThreshold` — tổng số lời gọi tối thiểu trong cửa sổ trượt (mặc định `10`),
  được kiểm tra trước khi đánh giá số lượng lỗi — nếu không thiết lập, cần ít nhất
  10 lời gọi trước khi 5 lần lỗi có thể làm mở mạch.
- `slidingWindowSize` — kích thước cửa sổ gọi cuốn chiếu (mặc định `100`).
- `failureRateThreshold` — mở mạch khi *tỷ lệ* lỗi (0–100)
  trên cửa sổ trượt vượt quá ngưỡng này, thay vì dựa vào số lần lỗi tuyệt đối.
- `requestTimeout` — thời gian chờ tùy chọn cho mỗi lời gọi (ms) được áp dụng bên trong
  `execute()` (bộ đếm hạn chót của nó được xóa ngay lập tức khi resolve hoặc reject).

## Trạng thái theo từng instance {#per-instance-state}

Mỗi instance `CircuitBreaker` có trạng thái riêng. Hãy dùng một instance riêng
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

Lỗi trong `chargeStripe` *chỉ* làm mở mạch của Stripe;
PayPal vẫn hoạt động bình thường.

## Khả năng quan sát {#observability}

`CircuitBreaker` kế thừa `EventEmitter`. Các sự kiện được phát ra gồm
`stateChange`, `success`, `failure`, `rejected` và `reset` — không có
các sự kiện riêng lẻ `open` / `close` / `halfOpen`. Hãy lắng nghe
`stateChange` và rẽ nhánh theo trạng thái mới:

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

Để điều tiết chủ động và can thiệp thủ công khi vận hành, bộ ngắt mạch còn cung cấp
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

Bộ ngắt mạch ở ngoài, retry ở trong. Khi mạch đang mở, cơ chế retry
sẽ không chạy — bộ ngắt mạch từ chối ngay trước khi `retry()` được gọi.

## Các lỗi thiết kế cần tránh {#anti-patterns}

- **Ngưỡng quá thấp.** Một bộ ngắt mạch mở ngay ở lần lỗi đầu tiên sẽ
  đóng/mở liên tục. Hãy kết hợp `failureThreshold` với `volumeThreshold`
  (hoặc đếm theo cửa sổ).
- **`resetTimeout` quá ngắn.** Dependency chưa kịp phục hồi; lời gọi
  thăm dò thất bại; mạch lại mở tiếp. Quá trình phục hồi thực tế mất từ
  vài giây đến vài phút.
- **Dùng chung một bộ ngắt mạch cho các dependency không liên quan.** Lỗi ở một
  service làm mở mạch của service khác. Hãy dùng một bộ ngắt mạch riêng cho mỗi
  dependency.
- **Không có phương án dự phòng (fallback).** Mọi bộ ngắt mạch đều cần kế hoạch cho
  tình huống "làm gì khi mạch mở". Dùng giá trị cache? Giá trị mặc định? Báo lỗi
  cho người dùng? Hãy quyết định rõ ràng.
