---
sidebar_position: 4
id: "vi/titan/best-practices/performance"
slug: "/vi/docs/titan/best-practices/performance"
title: "Hiệu năng"
description: "Nơi các ứng dụng Titan tối ưu hoặc đánh mất độ trễ và thông lượng."
locale: "vi"
canonicalId: "titan/best-practices/performance"
canonicalSha256: "9e8bf9f14f02c829"
---

# Hiệu năng {#performance}

Chi phí từ framework của Titan là rất nhỏ. Phần lớn các vấn đề về hiệu năng nằm ở mã nguồn của bạn hoặc các thư viện phụ thuộc. Trang này trình bày những gì framework đóng góp — và những gì thuộc trách nhiệm của bạn.

## Nơi framework tiêu tốn thời gian {#where-the-framework-spends-time}

Với mỗi lời gọi Netron, framework bổ sung thêm:

| Bước                          | Chi phí điển hình |
| ----------------------------- | ----------------- |
| Nhận qua transport + giải mã  | 5–15 µs           |
| Tra cứu service descriptor    | <1 µs             |
| Xác thực (schema thông thường)| 1–5 µs            |
| Điều phối phương thức         | <1 µs             |
| Mã hóa kết quả + gửi qua transport | 5–15 µs      |

Tổng chi phí phụ trội của framework cho mỗi lời gọi: khoảng 15–40 µs.

Đối với một phương thức chỉ thực hiện một truy vấn cơ sở dữ liệu đơn lẻ, cơ sở dữ liệu mới là nút thắt cổ chai — chi phí phụ trội của framework gần như không đáng kể. Đối với một phương thức không làm gì (như health check), chi phí phụ trội của framework lại chiếm ưu thế. Đừng tối ưu nhầm tầng.

## Phần thuộc về bạn {#whats-on-you}

### Truy vấn cơ sở dữ liệu {#database-queries}

Đây là vấn đề hiệu năng phổ biến nhất. Các mẫu lỗi thường gặp:

- **N+1.** Tải một danh sách rồi thực hiện thêm một truy vấn cho mỗi phần tử. Hãy dùng join hoặc tải theo lô (batch load).
- **Thiếu chỉ mục (index).** Truy vấn chậm trên các bảng lớn. Hãy phân tích hiệu năng và thêm index cho các đường dẫn truy cập nóng (hot path).
- **Lấy dư dữ liệu (Over-fetching).** Dùng SELECT * trên một bảng có nhiều cột khi bạn chỉ cần ba cột. Hãy chọn cột (project) một cách tường minh.

Framework không can thiệp giúp bạn ở đây. `titan-database` cung cấp Kysely; hãy viết các truy vấn hiệu quả.

### Chi phí xác thực dữ liệu {#validation-overhead}

Các trình xác thực được biên dịch trước rất nhanh (1–5 µs) nhưng không miễn phí. Đối với các đường dẫn cực nóng (very hot paths):

- Giữ schema nhỏ gọn.
- Tránh các hàm tinh chỉnh tốn kém (`z.string().refine(asyncCheck)`).
- Đối với các lời gọi nội bộ đáng tin cậy, có thể bỏ qua `@Validate` (TypeScript đã đảm bảo kiểu dữ liệu rồi).

### Ghi log {#logging}

Mỗi dòng log tiêu tốn:

- ~1 µs để định dạng (với pino).
- ~5–10 µs để ghi ra transport.
- Nhiều hơn nếu có processor chạy kèm.

Trong một vòng lặp chặt, 1.000 dòng log / giây thì ổn; nhưng 1 triệu dòng thì không. Hãy chuyển log trong vòng lặp sang mức `trace` (tắt ở môi trường production) hoặc lấy mẫu (sample).

### Bộ nhớ đệm {#cache}

Khoản lợi lớn nhất cho các dịch vụ thiên về đọc. Dùng `titan-cache` với tầng LRU:

```typescript
@Public()
@Cacheable({ keyPrefix: 'user', keyGenerator: (id) => `${id}`, ttl: 30 })
async findById(id: string) { /* … */ }
```

`@Cacheable` nhận `ttl` tính bằng **giây** (không phải mili-giây) và một `keyGenerator` cho khóa cache. Tỷ lệ cache hit 95% giúp giảm tải cho cơ sở dữ liệu đi 20 lần. Hoàn toàn xứng đáng với công sức thiết lập.

## Đo lường {#measuring}

Bạn không thể tối ưu những gì mình không đo lường.

### Độ trễ theo từng phương thức {#per-method-latency}

`titan-metrics` mặc định phát ra một histogram `rpc_request_duration_seconds` cho từng phương thức (được gắn nhãn bởi `method`). Hãy xem các giá trị p99 / p99.9 — giá trị trung bình sẽ che giấu hành vi ở phần đuôi (tail latency).

### Phân tích hiệu năng theo từng lệnh gọi {#per-call-profiling}

Với một phương thức cụ thể bị chậm, hãy bọc các tác vụ con trong các child span để trace context được lan truyền tới từng tác vụ:

```typescript
import { startSpan, withTrace } from '@omnitron-dev/titan/tracing';

@Public()
async findById(id: string) {
  const user = await withTrace(startSpan(), () => this.repo.findById(id));
  await withTrace(startSpan(), () => this.cache.set(id, user));
  return user;
}
```

`startSpan(parent?)` trả về một `TraceContext` con; `withTrace` cài đặt ngữ cảnh đó cho công việc được bọc bên trong. Tầng tracing của Titan chỉ đảm nhiệm việc lan truyền — việc đo thời gian của span và xuất dữ liệu đến từ một tầng telemetry (module relay hoặc một OTel sink) nằm phía trên, và đó mới là nơi cho thấy thời gian đã tiêu tốn vào đâu.

### Phân tích hiệu năng ở mức tiến trình {#process-level-profiling}

Node.js có sẵn công cụ profiling CPU tích hợp:

```bash
node --prof src/main.js
```

Dùng để tìm các hàm chạy nóng (hot function) trên toàn bộ ứng dụng. Kết hợp với `--prof-process` để có đầu ra dễ đọc cho người dùng.

Để profiling an toàn trên môi trường production, hãy dùng `clinic.js` hoặc `0x`.

## Mở rộng theo chiều dọc hay chiều ngang {#scaling-vertically-vs-horizontally}

Một ứng dụng Titan đơn lẻ có thể xử lý thoải mái vài nghìn lời gọi/giây trên một máy chủ cấu hình khiêm tốn. Khi bạn cần nhiều hơn:

- **Theo chiều dọc.** Máy chủ lớn hơn, nhiều worker hơn thông qua `titan-pm`.
- **Theo chiều ngang.** Nhiều instance hơn phía sau một bộ cân bằng tải (load balancer).

Cả hai cách đều ổn. Framework mặc định là phi trạng thái (stateless — các singleton giữ hạ tầng chứ không giữ trạng thái của request); mở rộng theo chiều ngang là con đường dễ dàng.

## Các anti-pattern cần tránh {#anti-patterns}

- **Tối ưu quá sớm (Premature optimisation).** Đừng tinh chỉnh những gì bạn chưa đo lường.
- **Cache mọi thứ.** Làm tăng độ phức tạp và phát sinh lỗi mất đồng bộ cache (cache-invalidation). Chỉ cache các hot path.
- **Tạo thread thủ công trong Node.** Hãy dùng worker thread thông qua `titan-pm` cho các tác vụ thực sự nặng về CPU. Đừng dùng `Worker` thô trong mã nguồn dịch vụ.
- **Một trạng thái Singleton khổng lồ.** Một bộ nhớ đệm 1 GB nằm trong singleton đồng nghĩa với 1 GB heap. Hãy dùng cache ngoài (tầng Redis) hoặc LRU có giới hạn.

## Đọc thêm {#read-also}

- [titan-cache](../modules/cache) — các chiến lược lưu đệm (caching).
- [titan-pm](../modules/pm) — các worker pool cho tác vụ CPU.
- [Cơ chế phục hồi / Timeout](../resilience/timeout.md) — giới hạn các lời gọi ra bên ngoài.

[Các thực hành tốt nhất](/vi/docs/titan/best-practices) tổng hợp các hướng dẫn về cấu trúc dịch vụ, xử lý lỗi, khả năng quan sát và hiệu năng.
