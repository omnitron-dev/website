---
sidebar_position: 1
id: "vi/titan/resilience/overview"
slug: "/vi/docs/titan/resilience/overview"
title: "Khả năng phục hồi"
description: "Phòng vệ trước lỗi cục bộ — thử lại, ngắt mạch (circuit breaker), giới hạn thời gian (timeout), độ trễ lùi (backoff)."
locale: "vi"
canonicalId: "titan/resilience/overview"
canonicalSha256: "eefc46a29748e286"
---

# Khả năng phục hồi {#resilience}

Titan cung cấp một tập nhỏ các thành phần cơ sở về khả năng phục hồi (resilience) trong `@omnitron-dev/titan/utils`. Chúng là **các hàm và lớp**, không phải decorator — được thiết kế để kết hợp bên trong các phương thức service tại ranh giới lời gọi.

| Thành phần cơ sở | Chức năng | Trang |
| --------------- | ----------------------------------------------------- | --------------------------------- |
| `computeBackoff` | Tính toán độ trễ giữa các lần thử | dùng chung trong [Thử lại](./retry.md) |
| `retry()` | Thử thực hiện lại một thao tác thất bại | [Thử lại](./retry.md) |
| Lớp `CircuitBreaker` | Ngừng gọi một backend sau các lần thất bại | [Ngắt mạch (Circuit Breaker)](./circuit-breaker.md) |
| `withTimeout()` | Hủy bỏ lời gọi mất quá nhiều thời gian (`raceWithDeadline` cho các cuộc đua theo hạn chót) | [Giới hạn thời gian (Timeout)](./timeout.md) |
| `FailureTracker` | Máy trạng thái chuỗi lỗi liên tiếp để chống spam log (`first` / `continuing` / `persistent` / `suppress` / `recovery`) | mã nguồn: `utils/failure-tracker.ts` |
| `PeriodicProbe` | Bộ thăm dò sức khỏe / trạng thái định kỳ chạy nền với vòng đời có giới hạn | mã nguồn: `utils/periodic-probe.ts` |
| `ResilientHandle` | Handle được lưu đệm có khả năng tự phục hồi cho tài nguyên bên ngoài không ổn định (tự động tạo lại khi gặp lỗi nghiêm trọng) | mã nguồn: `utils/resilience.ts` |

`@omnitron-dev/titan/decorators` cũng export hai method decorator: `@Retry` cho việc thử lại đơn giản với độ trễ cố định, và `@Retryable({ attempts?, delay?, maxDelay?, backoff?, retryOn? })` cho độ trễ lùi theo hàm mũ (exponential backoff) kèm bộ phân loại lỗi. Đối với các chuỗi kết hợp thử lại + ngắt mạch + giới hạn thời gian, hãy dùng các thành phần cơ sở từ `@omnitron-dev/titan/utils`.

## Khi nào cần dùng từng thành phần {#when-you-need-each}

- **Thử lại (Retry)** — dành cho các lỗi tạm thời: lỗi mạng, lỗi 503, lỗi timeout. Dùng `isOperationalError(e)` để phân loại.
- **Ngắt mạch (Circuit breaker)** — khi việc thử lại một thành phần phụ thuộc đang lỗi làm vấn đề trầm trọng hơn. Hãy mở mạch; để hệ thống hạ nhiệt.
- **Giới hạn thời gian (Timeout)** — dành cho mọi lời gọi ra bên ngoài. Một lời gọi không có timeout có thể bị treo vô thời hạn, chiếm giữ luôn một slot xử lý request.
- **FailureTracker** — khi một tác vụ nền định kỳ có thể thất bại lặp đi lặp lại và bạn muốn có các bước chuyển trạng thái chuỗi lỗi có cấu trúc (`first`, `continuing`, `persistent`, `suppress`, `recovery`) để ngăn spam log.

Các thành phần này kết hợp được với nhau. Một mẫu "lời gọi đi" (outbound call) điển hình:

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

- Timeout ở lớp ngoài cùng — ngay cả các lần thử lại cũng không được phép kéo dài quá hạn chót (deadline).
- Ngắt mạch ở lớp kế tiếp — nếu mạch đang mở, thất bại nhanh (fail fast, không thử lại).
- Thử lại — thực hiện lại khi gặp các lỗi tạm thời.

Hãy kết hợp trực tiếp các thành phần cơ sở (như trong ví dụ bên dưới). Lưu ý rằng `ResilientHandle` **không phải** là một gói gộp thử lại + ngắt mạch + timeout — nó là một bộ đệm tự phục hồi cho một tài nguyên bên ngoài đơn lẻ (như Redis client, sidecar esbuild, kênh gRPC), giúp tạo lại instance thông qua một `factory` khi lời gọi ném ra lỗi nghiêm trọng (fatal error). Xem `utils/resilience.ts` để biết API của nó.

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

- [Thử lại](./retry.md) — các chiến lược backoff, hàm `retry()`, decorator `@Retry`.
- [Ngắt mạch (Circuit Breaker)](./circuit-breaker.md) — ngữ nghĩa của lớp `CircuitBreaker`.
- [Giới hạn thời gian (Timeout)](./timeout.md) — `withTimeout()`, các tín hiệu hủy (abort signal).
