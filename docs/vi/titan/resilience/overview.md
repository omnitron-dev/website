---
sidebar_position: 1
id: "vi/titan/resilience/overview"
slug: "/vi/docs/titan/resilience/overview"
title: "Khả năng phục hồi (Resilience)"
description: "Phòng vệ trước lỗi cục bộ — retry, circuit breaker, timeout, backoff."
locale: "vi"
canonicalId: "titan/resilience/overview"
canonicalSha256: "69f3c095ba27c78f"
---

# Khả năng phục hồi (Resilience) {#resilience}

Titan cung cấp một tập hợp nhỏ các thành phần cơ bản về khả năng phục hồi trong
`@omnitron-dev/titan/utils`. Chúng là **các hàm và class**, không phải
decorator — được thiết kế để kết hợp bên trong các phương thức service của bạn tại
ranh giới gọi hàm.

| Thành phần             | Chức năng                                                                                                  | Trang                                      |
| ---------------------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| `computeBackoff`       | Tính toán độ trễ giữa các lần thử                                                                          | dùng chung trong [Thử lại](./retry.md)     |
| `retry()`              | Thử lại một thao tác bị thất bại                                                                           | [Thử lại](./retry.md)                      |
| Class `CircuitBreaker` | Ngừng gọi backend sau nhiều lần lỗi                                                                        | [Bộ ngắt mạch](./circuit-breaker.md)       |
| `withTimeout()`        | Hủy bỏ một lệnh gọi mất quá nhiều thời gian                                                                | [Timeout](./timeout.md)                    |
| `FailureTracker`       | Đếm lỗi theo cửa sổ trượt                                                                                 | mã nguồn: `utils/failure-tracker.ts`       |
| `ResilientHandle`      | Handle có bộ nhớ đệm tự phục hồi cho tài nguyên ngoài không ổn định (tự tạo lại khi gặp lỗi nghiêm trọng) | mã nguồn: `utils/resilience.ts`            |

Ngoài ra còn có decorator `@Retry` trong
`@omnitron-dev/titan/decorators` để thử lại với độ trễ cố định đơn giản trên một
phương thức — nhưng nó cố ý được giữ ở mức tối giản (không có exponential backoff, không
có bộ phân loại lỗi). Với nhu cầu phục hồi nâng cao, hãy dùng các thành phần cơ bản từ
`utils/`.

## Khi nào cần dùng từng thành phần {#when-you-need-each}

- **Retry** — cho các lỗi tạm thời: lỗi mạng, lỗi 503,
  timeout. Dùng `isOperationalError(e)` để phân loại.
- **Circuit breaker** — khi việc thử lại một dependency đang lỗi càng làm
  vấn đề tệ hơn. Hãy mở mạch và để nó hạ nhiệt.
- **Timeout** — cho bất kỳ lệnh gọi ra bên ngoài nào. Một lệnh gọi không có timeout có thể
  bị treo mãi mãi, chiếm giữ một slot xử lý request theo nó.
- **FailureTracker** — khi bạn cần đếm lỗi theo cửa sổ trượt
  cho logic tùy chỉnh (ví dụ: điều tiết lưu lượng động dựa trên tỷ lệ lỗi
  gần đây).

Các thành phần này có thể kết hợp với nhau. Một mẫu "lệnh gọi ra bên ngoài" điển hình:

```mermaid
flowchart LR
  Call[Outbound call]
  Call --> T{withTimeout}
  T --> CB{CircuitBreaker}
  CB -- closed --> R{retry}
  R --> Op[the actual operation]
  CB -- open --> Fail1[fail fast]
  T -. deadline elapsed .-> Fail2[TimeoutError]
  Op -- success --> Result[result]
  Op -- transient err --> R
  R -- exhausted --> Fail3[last error]
```

- Timeout ở lớp ngoài cùng — ngay cả các lần thử lại cũng không được phép kéo dài quá thời hạn.
- Circuit breaker ở lớp kế tiếp — nếu đang mở, thất bại nhanh (không thử lại).
- Retry — thử lại khi gặp các lỗi tạm thời.

Hãy kết hợp trực tiếp các thành phần cơ bản (như trong ví dụ bên dưới). Lưu ý
rằng `ResilientHandle` **không phải** là gói gộp retry+breaker+timeout —
nó là một cache tự phục hồi cho một tài nguyên ngoài đơn lẻ (một Redis
client, esbuild sidecar, một kênh gRPC) giúp khởi tạo lại
instance thông qua một `factory` khi một lệnh gọi ném ra lỗi nghiêm trọng. Xem
`utils/resilience.ts` để biết API của nó.

## Ví dụ tối giản {#the-minimal-example}

```typescript
import { retry, withTimeout, CircuitBreaker } from '@omnitron-dev/titan/utils';

@Service({ name: 'Payments' })
class PaymentsService {
  private readonly stripeBreaker = new CircuitBreaker({
    failureThreshold: 5,
    resetTimeout:     60_000,   // ms in Open before a probe
  });

  @Public()
  async charge(req: ChargeRequest) {
    // withTimeout takes a Promise (not a thunk) and a number of ms
    // (or { timeout, errorMessage }).
    return withTimeout(
      this.stripeBreaker.execute(() =>
        retry(() => this.stripe.charge(req), { maxRetries: 3 })
      ),
      5_000,
    );
  }
}
```

## Đọc tiếp {#read-on}

- [Thử lại](./retry.md) — các chiến lược backoff, hàm `retry()`,
  decorator `@Retry`.
- [Bộ ngắt mạch](./circuit-breaker.md) — ngữ nghĩa của class `CircuitBreaker`.
- [Timeout](./timeout.md) — `withTimeout()`, các abort signal.
