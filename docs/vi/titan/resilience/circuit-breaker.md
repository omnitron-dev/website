---
sidebar_position: 3
id: "vi/titan/resilience/circuit-breaker"
slug: "/vi/docs/titan/resilience/circuit-breaker"
title: "Bộ ngắt mạch (Circuit Breaker)"
description: "Ngừng gọi một dependency đang gặp sự cố. Để nó hạ nhiệt. Khôi phục dần dần."
locale: "vi"
canonicalId: "titan/resilience/circuit-breaker"
canonicalSha256: "eb843eba3538cef6"
---

# Bộ ngắt mạch (Circuit Breaker) {#circuit-breaker}

`CircuitBreaker` là một class từ `@omnitron-dev/titan/utils`. Không có
decorator `@CircuitBreaker` nào — hãy khởi tạo class này và dùng
`.execute()` bao quanh tác vụ bạn muốn bảo vệ.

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
| **Closed**   | Các lệnh gọi đi qua bình thường. Các lỗi được đếm vào ngưỡng kích hoạt.       |
| **Open**     | Các lệnh gọi thất bại ngay lập tức. Không gửi yêu cầu đến backend.            |
| **HalfOpen** | Một lệnh gọi thăm dò được cho đi qua. Thành công → Closed. Thất bại → Open.   |

Quá trình chuyển trạng thái:

```mermaid
stateDiagram-v2
  [*] --> Closed
  Closed --> Open: N consecutive failures
  Open --> HalfOpen: timeout elapsed
  HalfOpen --> Closed: probe success
  HalfOpen --> Open: probe failure
```

## Cách dùng cơ bản {#basic-usage}

```typescript
import { CircuitBreaker, CircuitState } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({
  failureThreshold: 5,             // 5 failures opens the circuit
  resetTimeout:     60_000,        // ms in Open before allowing a probe
  // …additional knobs in CircuitBreakerConfig
});

// Use it to wrap calls.
try {
  const result = await breaker.execute(() => callStripe(req));
} catch (e) {
  // If the circuit is open, .execute throws immediately.
}
```

Cấu trúc đầy đủ của `CircuitBreakerConfig` nằm trong
`utils/resilience.ts`. Các tùy chọn phổ biến (hãy tham khảo mã nguồn
để xem danh sách chuẩn):

- `failureThreshold` — số lần lỗi trước khi chuyển sang trạng thái mở mạch (mặc định `5`).
- `resetTimeout` — thời gian (ms) ở trạng thái `Open` trước khi chuyển sang `HalfOpen`
  (mặc định `30000`).
- `successThreshold` — số lần thăm dò thành công ở trạng thái `HalfOpen` trước khi
  quay lại `Closed` (mặc định `1`).
- `volumeThreshold` — số lượng lệnh gọi tối thiểu trước khi ngưỡng lỗi
  có hiệu lực (mặc định `10`; giúp tránh kích hoạt ngắt mạch chỉ vì một
  mẫu lỗi đơn lẻ).
- `failureRateThreshold` — mở mạch khi *tỷ lệ* lỗi (0–100)
  trong cửa sổ trượt vượt quá ngưỡng này, thay vì dựa trên số lần lỗi tuyệt đối.
- `requestTimeout` — timeout tùy chọn cho mỗi lệnh gọi (ms) được áp dụng bên trong
  `execute()`.

## Trạng thái theo từng instance {#per-instance-state}

Mỗi instance `CircuitBreaker` có trạng thái riêng. Hãy dùng một instance
cho mỗi dependency mà bạn muốn bảo vệ:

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

Một lỗi trong `chargeStripe` *chỉ* mở mạch của Stripe;
PayPal vẫn hoạt động bình thường.

## Khả năng quan sát {#observability}

`CircuitBreaker` kế thừa `EventEmitter`. Các sự kiện được phát ra gồm
`stateChange`, `success`, `failure`, `rejected` và `reset` — không có
các sự kiện riêng lẻ `open` / `close` / `halfOpen`. Hãy lắng nghe
`stateChange` và rẽ nhánh theo trạng thái mới:

```typescript
breaker.on('stateChange', ({ previousState, newState }) => {
  if (newState === CircuitState.Open)     metrics.counter('breaker.open').inc();
  if (newState === CircuitState.Closed)   metrics.counter('breaker.close').inc();
  if (newState === CircuitState.HalfOpen) log.info('probing recovery');
});

breaker.on('rejected', () => metrics.counter('breaker.rejected').inc());
```

## Đọc trạng thái {#reading-state}

```typescript
breaker.getState()             // CircuitState (state is private — use the getter)
breaker.getMetrics()           // CircuitBreakerMetrics — total calls, failures, etc.
```

Để kiểm soát điều kiện theo kiểu mệnh lệnh (imperative gating) mà không dùng `execute()`,
bộ ngắt mạch cũng cung cấp `isOpen()`, `recordSuccess()` và `recordFailure()`.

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

## Các anti-pattern {#anti-patterns}

- **Ngưỡng quá thấp.** Một bộ ngắt mạch mở ngay ở lỗi đầu tiên
  sẽ đóng/mở liên tục. Hãy kết hợp `failureThreshold` với `volumeThreshold`
  (hoặc đếm theo từng cửa sổ thời gian).
- **`timeout` quá ngắn.** Dependency chưa kịp phục hồi; lệnh thăm dò
  thất bại; mạch lại mở tiếp. Quá trình phục hồi thực tế mất từ vài giây
  đến vài phút.
- **Dùng chung một bộ ngắt mạch cho các dependency không liên quan.** Lỗi ở một
  dịch vụ lại làm mở mạch cho dịch vụ khác. Hãy dùng một bộ ngắt mạch cho mỗi
  dependency.
- **Không có fallback.** Mọi bộ ngắt mạch đều nên có phương án xử lý cho
  tình huống "chúng ta làm gì khi mạch đang mở". Trả về giá trị cache? Giá trị mặc định?
  Trả lỗi cho người dùng? Hãy quyết định rõ ràng.
