---
sidebar_position: 4
id: "vi/titan/best-practices/performance"
slug: "/vi/docs/titan/best-practices/performance"
title: "Hiệu năng"
description: "Nơi các ứng dụng Titan tối ưu hoặc đánh mất độ trễ và thông lượng."
locale: "vi"
canonicalId: "titan/best-practices/performance"
canonicalSha256: "aa17cdc578ce6dee"
---

# Hiệu năng {#performance}

Chi phí của framework Titan là rất nhỏ. Phần lớn các vấn đề về hiệu năng nằm trong mã nguồn của bạn hoặc các thư viện phụ thuộc. Trang này trình bày những gì framework đóng góp — và những gì thuộc về phần việc của bạn.

## Nơi framework tiêu tốn thời gian {#where-the-framework-spends-time}

Với mỗi lời gọi Netron, framework cộng thêm:

| Bước                              | Chi phí điển hình |
| --------------------------------- | ----------------- |
| Nhận dữ liệu transport + giải mã  | 5–15 µs           |
| Tra cứu service descriptor        | <1 µs             |
| Kiểm tra hợp lệ (schema điển hình) | 1–5 µs            |
| Điều phối phương thức             | <1 µs             |
| Mã hóa kết quả + gửi transport    | 5–15 µs           |

Tổng chi phí phụ trội của framework trên mỗi lời gọi: khoảng 15–40 µs.

Đối với một phương thức thực hiện một truy vấn cơ sở dữ liệu đơn lẻ, cơ sở dữ liệu mới là nút thắt cổ chai — chi phí phụ trội của framework gần như vô hình. Đối với một phương thức không làm gì cả (một health check), chi phí phụ trội của framework sẽ chiếm ưu thế. Đừng tối ưu hóa nhầm tầng.

## Phần việc của bạn {#whats-on-you}

### Truy vấn cơ sở dữ liệu {#database-queries}

Đây là vấn đề hiệu năng phổ biến nhất. Các mẫu lỗi thường gặp:

- **N+1.** Tải một danh sách rồi thực hiện một truy vấn cho từng phần tử. Hãy dùng join hoặc tải theo lô (batch load).
- **Thiếu chỉ mục (index).** Truy vấn chậm trên các bảng lớn. Hãy phân tích hiệu năng và thêm chỉ mục cho các đường dẫn nóng (hot path).
- **Lấy dư dữ liệu (over-fetching).** Dùng SELECT * trên một bảng nhiều cột khi bạn chỉ cần ba cột. Hãy chọn lọc cột một cách tường minh.

Framework không hỗ trợ ở phần này. `titan-database` cung cấp Kysely; hãy viết các truy vấn hiệu quả.

### Chi phí kiểm tra hợp lệ {#validation-overhead}

Các trình kiểm tra biên dịch sẵn rất nhanh (1–5 µs) nhưng không hoàn toàn miễn phí. Với các đường dẫn cực kỳ nóng:

- Giữ schema nhỏ gọn.
- Tránh các bước tinh chỉnh tốn kém (`z.string().refine(asyncCheck)`).
- Với các lời gọi nội bộ đáng tin cậy, hãy bỏ qua `@Validate` (TypeScript đã đảm bảo kiểu dữ liệu rồi).

### Ghi log {#logging}

Mỗi dòng log tiêu tốn:

- ~1 µs để định dạng (với pino).
- ~5–10 µs để ghi ra transport.
- Nhiều hơn nữa nếu có bộ xử lý (processor) chạy kèm.

Trong một vòng lặp chặt, 1000 dòng log / giây thì ổn; nhưng 1 triệu dòng thì không. Hãy chuyển log trong vòng lặp sang mức `trace` (tắt ở môi trường production) hoặc lấy mẫu (sample).

### Bộ nhớ đệm (Cache) {#cache}

Cải tiến mang lại hiệu quả cao nhất cho các dịch vụ thiên về đọc. `titan-cache` với tầng LRU:

```typescript
@Public()
@Cacheable({ keyPrefix: 'user', keyGenerator: (id) => `${id}`, ttl: 30 })
async findById(id: string) { /* … */ }
```

`@Cacheable` nhận `ttl` tính bằng **giây** (không phải mili-giây) và một `keyGenerator` để tạo khóa cache. Tỷ lệ trúng cache 95% giúp giảm tải cơ sở dữ liệu đi 20 lần. Rất đáng để thiết lập.

## Đo lường {#measuring}

Bạn không thể tối ưu hóa những gì bạn không đo lường.

### Độ trễ theo từng phương thức {#per-method-latency}

Khi một phương thức dịch vụ được gắn annotation `@TrackMetrics` từ `@omnitron-dev/titan-metrics`, `titan-metrics` sẽ phát ra histogram `rpc_request_duration_seconds` (được gắn nhãn theo `method`) cùng với `rpc_requests_total`. Hãy theo dõi p99 / p99.9 — giá trị trung bình che giấu hành vi ở phần đuôi.

### Phân tích hiệu năng theo từng lời gọi {#per-call-profiling}

Với một phương thức cụ thể bị chậm, hãy bọc các tác vụ con trong các span con để ngữ cảnh truy vết (trace context) lan truyền tới từng tác vụ:

```typescript
import { startSpan, withTrace } from '@omnitron-dev/titan/tracing';

@Public()
async findById(id: string) {
  const user = await withTrace(startSpan(), () => this.repo.findById(id));
  await withTrace(startSpan(), () => this.cache.set(id, user));
  return user;
}
```

`startSpan(parent?)` trả về một `TraceContext` con; `withTrace` cài đặt ngữ cảnh đó cho công việc được bọc. Tầng truy vết của Titan chỉ làm nhiệm vụ lan truyền — việc đo thời gian span và xuất dữ liệu đến từ một tầng telemetry (module relay hoặc một OTel sink) xếp chồng lên trên, đó mới là nơi cho thấy thời gian đã tiêu tốn vào đâu.

### Phân tích hiệu năng cấp tiến trình {#process-level-profiling}

Node.js có sẵn công cụ phân tích CPU tích hợp:

```bash
node --prof src/main.js
```

Dùng để tìm các hàm tiêu tốn nhiều tài nguyên trên toàn bộ ứng dụng. Kết hợp với `--prof-process` để có kết quả dễ đọc cho con người.

Để phân tích an toàn trên môi trường production, hãy dùng `clinic.js` hoặc `0x`.

## Mở rộng theo chiều dọc và chiều ngang {#scaling-vertically-vs-horizontally}

Một ứng dụng Titan đơn lẻ có thể xử lý thoải mái vài nghìn lời gọi/giây trên một máy chủ cấu hình khiêm tốn. Khi bạn cần nhiều hơn:

- **Theo chiều dọc.** Máy chủ mạnh hơn, nhiều worker hơn thông qua `titan-pm`.
- **Theo chiều ngang.** Nhiều instance hơn đứng sau một bộ cân bằng tải.

Cả hai cách đều ổn. Mặc định framework là phi trạng thái (các singleton giữ hạ tầng chứ không giữ trạng thái của request); mở rộng theo chiều ngang là con đường dễ dàng.

## Các phản mẫu (Anti-patterns) {#anti-patterns}

- **Tối ưu hóa quá sớm.** Đừng tinh chỉnh những gì bạn chưa đo lường.
- **Cache mọi thứ.** Làm tăng độ phức tạp và phát sinh lỗi mất đồng bộ cache. Chỉ cache các đường dẫn nóng.
- **Tạo luồng bên trong Node.** Hãy dùng worker thread thông qua `titan-pm` cho các tác vụ thực sự bị giới hạn bởi CPU. Đừng dùng `Worker` thô trong mã dịch vụ.
- **Một trạng thái Singleton khổng lồ.** Một bộ nhớ đệm 1 GB trong singleton đồng nghĩa với 1 GB heap. Hãy dùng cache ngoài (tầng Redis) hoặc LRU có giới hạn kích thước.

## Đọc thêm {#read-also}

- [titan-cache](../modules/cache) — các chiến lược bộ nhớ đệm.
- [titan-pm](../modules/pm) — các worker pool cho tác vụ CPU.
- [Khả năng phục hồi / Timeout](../resilience/timeout.md) — giới hạn các lời gọi ra bên ngoài.

[Thực hành tốt nhất](/vi/docs/titan/best-practices) tổng hợp các hướng dẫn về cấu trúc dịch vụ, xử lý lỗi, khả năng quan sát và hiệu năng.
