---
sidebar_position: 1
id: "vi/titan/resilience/overview"
slug: "/vi/docs/titan/resilience/overview"
title: "Khả năng phục hồi"
description: "Phòng vệ trước lỗi cục bộ — thử lại (retry), ngắt mạch (circuit breaker), giới hạn thời gian (timeout) và backoff."
locale: "vi"
canonicalId: "titan/resilience/overview"
canonicalSha256: "71115f2637b13ed6"
---

# Khả năng phục hồi {#resilience}

Titan cung cấp một bộ nhỏ các thành phần cơ bản về khả năng phục hồi trong
`@omnitron-dev/titan/utils`. Chúng là **các hàm và lớp**, không phải
decorator — được thiết kế để kết hợp bên trong các phương thức dịch vụ của bạn tại
ranh giới gọi hàm.

| Thành phần cơ bản | Chức năng | Trang tài liệu |
| --------------- | ----------------------------------------------------- | --------------------------------- |
| `computeBackoff` | Tính toán độ trễ giữa các lần thử lại | dùng chung trong [Thử lại (Retry)](./retry.md) |
| `retry()` | Thực hiện lại một thao tác thất bại | [Thử lại (Retry)](./retry.md) |
| Lớp `CircuitBreaker` | Ngừng gọi đến backend sau nhiều lần thất bại | [Ngắt mạch (Circuit Breaker)](./circuit-breaker.md) |
| `withTimeout()` | Hủy bỏ một lời gọi mất quá nhiều thời gian | [Giới hạn thời gian (Timeout)](./timeout.md) |
| `FailureTracker` | Máy trạng thái chuỗi lỗi liên tiếp để giảm spam log (`first` / `continuing` / `persistent` / `suppress` / `recovery`) | mã nguồn: `utils/failure-tracker.ts` |
| `PeriodicProbe` | Tác vụ kiểm tra sức khỏe / trạng thái định kỳ ở nền với vòng đời được giới hạn | mã nguồn: `utils/periodic-probe.ts` |
| `ResilientHandle` | Handle được cache có khả năng tự phục hồi tới tài nguyên ngoài không ổn định (tự động tạo lại khi gặp lỗi nghiêm trọng) | mã nguồn: `utils/resilience.ts` |

`@omnitron-dev/titan/decorators` cũng xuất ra hai method decorator: `@Retry`
cho cơ chế thử lại đơn giản với độ trễ cố định, và `@Retryable({ attempts?, delay?, maxDelay?, backoff?, retryOn? })`
cho cơ chế exponential backoff kèm bộ phân loại lỗi. Đối với chuỗi kết hợp retry +
circuit-breaker + timeout có thể lắp ghép linh hoạt, hãy dùng các thành phần cơ bản từ `@omnitron-dev/titan/utils`.

> **Các thành phần xuất khác của `@omnitron-dev/titan/utils`:** Ngoài các thành phần phục hồi,
> cùng subpath này còn xuất ra `LRUCache`, `WheelTimer` / `HierarchicalWheelTimer` /
> `createCacheWheelTimer`, `dependencyBatches` / `DependencyGraphError`,
> `getAvailablePort` / `isPortAvailable` / `waitForPort`, `safeJsonParse*` /
> `tryJsonParse` / `safeJsonStringify*`, `isProcessAlive` và `fallbackLog`.

## Khi nào cần dùng từng loại {#when-you-need-each}

- **Retry** — dành cho các lỗi tạm thời: lỗi mạng, lỗi 503,
  timeout. Dùng `isOperationalError(e)` để phân loại.
- **Circuit breaker** — khi việc thử lại một dependency đang lỗi làm
  tình hình tệ hơn. Ngắt mạch; để hệ thống có thời gian hạ nhiệt.
- **Timeout** — dành cho mọi lời gọi ra bên ngoài. Một lời gọi không có timeout có thể
  treo vô thời hạn, chiếm giữ luôn một slot xử lý request.
- **FailureTracker** — khi một thao tác chạy nền định kỳ có thể thất bại
  lặp đi lặp lại và bạn muốn có các bước chuyển trạng thái chuỗi lỗi có cấu trúc (`first`, `continuing`,
  `persistent`, `suppress`, `recovery`) để ngăn spam log.

Các thành phần này kết hợp được với nhau. Một mẫu "lời gọi ra ngoài" điển hình:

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

- Timeout ở lớp ngoài cùng — ngay cả các lần thử lại cũng không được kéo dài quá hạn chót.
- Circuit breaker ở lớp kế tiếp — nếu mạch đang mở, thất bại nhanh (không thử lại).
- Retry — thực hiện lại khi gặp lỗi tạm thời.

Hãy kết hợp trực tiếp các thành phần cơ bản (như trong ví dụ bên dưới). Lưu ý
rằng `ResilientHandle` **không** phải là một gói gộp retry+breaker+timeout —
nó là một bộ nhớ đệm tự phục hồi cho một tài nguyên ngoài đơn lẻ (một Redis
client, esbuild sidecar, hay kênh gRPC) tự động tạo lại
instance thông qua một `factory` khi lời gọi ném ra lỗi nghiêm trọng. Xem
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

- [Thử lại (Retry)](./retry.md) — các chiến lược backoff, hàm `retry()`,
  decorator `@Retry`.
- [Ngắt mạch (Circuit Breaker)](./circuit-breaker.md) — ngữ nghĩa của lớp
  `CircuitBreaker`.
- [Giới hạn thời gian (Timeout)](./timeout.md) — `withTimeout()`, các abort signal.
