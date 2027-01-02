---
sidebar_position: 3
id: "vi/titan/best-practices/observability"
slug: "/vi/docs/titan/best-practices/observability"
title: "Khả năng quan sát"
description: "Log, metric và trace — ba trụ cột quan sát hệ thống và cách sử dụng từng thành phần."
locale: "vi"
canonicalId: "titan/best-practices/observability"
canonicalSha256: "4383fb4b669e4644"
---

# Khả năng quan sát {#observability}

Ba trụ cột, ba mục đích:

| Trụ cột | Trả lời câu hỏi                                                       | Chi phí mỗi sự kiện |
| ------- | --------------------------------------------------------------------- | ------------------- |
| Log     | "Chuyện gì đã xảy ra?" — ngữ cảnh chính xác cho một sự kiện           | Cao nhất            |
| Metric  | "Bao nhiêu, tần suất thế nào?" — tổng hợp trên nhiều sự kiện          | Thấp nhất           |
| Trace   | "Công việc đã luân chuyển như thế nào?" — mối quan hệ giữa các sự kiện | Trung bình          |

Mỗi trụ cột trả lời một câu hỏi mà các trụ cột khác không thể đáp ứng. Bạn cần cả ba.

## Nhật ký (Logs) {#logs}

Dành cho mọi sự kiện mà một ngày nào đó bạn có thể cần điều tra. Có cấu trúc,
đầy đủ ngữ cảnh, đúng mức độ log.

```typescript
this.logger.info({
  orderId:  order.id,
  userId:   order.userId,
  amount:   order.total,
  currency: order.currency,
}, 'order created');
```

Không nên:

- Ghi log trong các vòng lặp chặt mà không lấy mẫu (sampling).
- Ghi log thông tin bí mật (hãy sử dụng `RedactionProcessor`).
- Ghi log các đối tượng không giới hạn kích thước — chúng sẽ dài tới hàng megabyte.

→ Xem [Ghi log](../logging/overview.md).

## Chỉ số (Metrics) {#metrics}

Dành cho mọi đại lượng bạn muốn vẽ biểu đồ, thiết lập cảnh báo hoặc truy vấn
tổng hợp.

```typescript
metrics.recordTyped('histogram', 'order_processing_ms', { tier: order.tier }, durationMs);
metrics.recordTyped('counter', 'order_created_total', { source: 'web' }, 1);
metrics.recordTyped('gauge', 'cache_size', {}, this.cache.size);
```

Ba loại metric:

- **Counter** — tăng đơn điệu. Tổng số lượng sự kiện.
- **Gauge** — giá trị tại một thời điểm. Kích thước hiện tại, số kết nối hiện tại.
- **Histogram** — phân phối của các giá trị. Độ trễ, kích thước.

Số lượng giá trị phân biệt (cardinality) rất quan trọng: mỗi tổ hợp duy nhất của
các giá trị nhãn (label) sẽ tạo ra một chuỗi thời gian (time series) riêng biệt.
`tier=basic|pro|enterprise` thì ổn (3 chuỗi); `userId=…` thì không (hàng triệu chuỗi).

→ Xem [titan-metrics](../modules/metrics).

## Truy vết (Traces) {#traces}

Dùng để tìm xem lệnh gọi tới dịch vụ nào đã gây ra sự chậm trễ hoặc lỗi.
Một trace cho mỗi yêu cầu (request), các span cho những tác vụ con.

```typescript
import { startSpan, withTrace } from '@omnitron-dev/titan/tracing';

// startSpan(parent?) returns a child TraceContext; withTrace installs
// it for the duration of the work. The propagation layer carries the
// context — span timing/attributes/export belong to a telemetry layer
// (the relay module or an OTel sink) on top.
const span = startSpan();
return await withTrace(span, () => this.fetch());
```

Đừng tạo span cho mọi lời gọi hàm. Hãy tạo span cho:

- Các lệnh gọi RPC / HTTP đi vào (kết nối `extractTraceparent(req.headers)` +
  `withTrace` trong middleware đầu vào của bạn — Netron không tự động trích xuất
  `traceparent` ở phiên bản `v0.4.48`).
- Các lệnh gọi HTTP / DB / RPC đi ra (tiêm `formatTraceparent(currentTrace())`
  một cách tường minh).
- Các đơn vị công việc dài có thể gặp lỗi.

→ Xem [Truy vết](../tracing.md).

## Cần gắn đo lường những gì {#what-to-instrument}

Một dịch vụ chuẩn thường cung cấp các tín hiệu sau:

| Tín hiệu                                       | Loại      | Lý do                            |
| ---------------------------------------------- | --------- | -------------------------------- |
| `rpc_requests_total{method,status}`            | Counter   | Thông lượng, tỷ lệ lỗi           |
| `rpc_request_duration_seconds{method}`         | Histogram | Phân phối độ trễ                 |
| `db.query.duration_ms{table}`                  | Histogram | Độ trễ đuôi của cơ sở dữ liệu    |
| `outbound.duration_ms{provider}`               | Histogram | Hiệu năng bên thứ ba             |
| `cache.hit_rate{cache}`                        | Gauge     | Hiệu quả của bộ nhớ đệm (cache)  |
| `app.active_connections{transport}`            | Gauge     | Mức độ sử dụng tài nguyên        |
| `lifecycle.boot_ms`                            | Histogram | Cam kết thời gian khởi động (SLA) |

Cặp `rpc_requests_total` / `rpc_request_duration_seconds` được phát ra bởi
`titan-metrics` cho các phương thức được gắn decorator `@TrackMetrics` từ
`@omnitron-dev/titan-metrics` (không tự động áp dụng cho các phương thức RPC không
được gắn decorator; lưu ý rằng thời lượng được tính bằng **giây**, tuân theo quy ước
của Prometheus). Phần còn lại là các tên minh họa cho những tín hiệu bạn tự thiết lập
cho từng dịch vụ. Các metric tùy chỉnh dùng cho các đại lượng đặc thù của nghiệp vụ.

## Chính sách cảnh báo {#alerting-policy}

Thiết lập cảnh báo cho:

- **Tỷ lệ lỗi** — `rpc_requests_total{status=error}` chia cho
  `rpc_requests_total` vượt quá ngưỡng.
- **Độ trễ** — `rpc_request_duration_seconds` p99 > SLO.
- **Cạn kiệt tài nguyên** — connection pool đầy, độ sâu hàng đợi cao.
- **Tình trạng hệ thống (Health)** — trạng thái sẵn sàng (readiness) chuyển sang `unhealthy`.

Không thiết lập cảnh báo cho:

- Từng dòng log riêng lẻ (dùng log để điều tra, không dùng để cảnh báo).
- Thay đổi tốc độ của counter không phải là lỗi (những thay đổi ở mức thông tin không
  cần gọi trực sự cố).
- Sai lệch nhỏ không đáng kể (độ trễ tăng 5% chỉ là nhiễu thông thường).

## Tương quan dữ liệu {#correlation}

Ba trụ cột liên kết với nhau thông qua các định danh dùng chung:

- **`traceId`** — giống nhau trên mọi dòng log và mọi span trong cùng một trace.
- **`service` / `method`** — là nhãn (label) trên metric, và là trường (field) trên log.
- **`userId` / `requestId`** — là trường trên log và thuộc tính (attribute) của span.

Trong thực tế: một yêu cầu chậm trên bảng điều khiển (metric) sẽ có một `traceId`;
hãy kéo trace (các span) để xem thời gian bị tiêu tốn ở đâu; kéo log theo `traceId`
để xem chuyện gì đã xảy ra trong từng span.

## Các phản mẫu (Anti-patterns) {#anti-patterns}

- **Chỉ dùng một trụ cột.** Chỉ có log: không thể tổng hợp. Chỉ có metric:
  không thể điều tra chi tiết. Chỉ có trace: không thể định lượng. Hãy dùng cả ba.
- **Dùng log thay cho metric.** Đếm bằng `grep error /var/log/app.log` vừa chậm,
  dễ gãy, vừa dễ mất dữ liệu. Hãy phát ra một counter và cảnh báo trên counter đó.
- **Dùng metric thay cho log.** Một metric có nhãn `userId` sẽ tạo ra chuỗi thời
  gian với cardinality quá cao, làm quá tải hệ thống lưu trữ metric. Hãy dùng log cho
  dữ liệu theo từng người dùng.
- **Truy vết không lấy mẫu (sampling).** Mọi span đều đi vào bộ thu thập (collector);
  chi phí là có thật. Hãy lấy mẫu ở quy mô lớn (relay sẽ xử lý việc này).
