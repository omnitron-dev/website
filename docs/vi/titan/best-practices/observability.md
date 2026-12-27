---
sidebar_position: 3
id: "vi/titan/best-practices/observability"
slug: "/vi/docs/titan/best-practices/observability"
title: "Khả năng quan sát"
description: "Logs, metrics và traces — ba trụ cột và cách sử dụng từng trụ cột."
locale: "vi"
canonicalId: "titan/best-practices/observability"
canonicalSha256: "3aaf409da85e542b"
---

# Khả năng quan sát {#observability}

Ba trụ cột, ba mục đích:

| Trụ cột | Câu hỏi trả lời | Chi phí mỗi sự kiện |
| ------- | --------------------------------------------------------------------------- | ------------------- |
| Logs    | "Chuyện gì đã xảy ra?" — ngữ cảnh chính xác cho một sự kiện                 | Cao nhất            |
| Metrics | "Bao nhiêu, thường xuyên thế nào?" — tổng hợp trên nhiều sự kiện            | Thấp nhất           |
| Traces  | "Công việc đã luân chuyển như thế nào?" — mối quan hệ giữa các sự kiện      | Trung bình          |

Mỗi trụ cột trả lời một câu hỏi mà các trụ cột khác không thể trả lời. Bạn cần cả ba.

## Nhật ký (Logs) {#logs}

Dành cho mọi sự kiện mà một ngày nào đó bạn có thể cần điều tra. Có cấu trúc,
đầy đủ ngữ cảnh và phù hợp với mức độ (level).

```typescript
this.logger.info({
  orderId:  order.id,
  userId:   order.userId,
  amount:   order.total,
  currency: order.currency,
}, 'order created');
```

Không nên:

- Ghi log trong các vòng lặp chặt (tight loop) mà không lấy mẫu.
- Ghi log các thông tin bí mật (hãy dùng `RedactionProcessor`).
- Ghi log các đối tượng không giới hạn kích thước — chúng có thể phình to tới hàng megabyte.

→ Xem [Ghi log (Logging)](../logging/overview.md).

## Chỉ số (Metrics) {#metrics}

Dành cho mọi đại lượng bạn muốn vẽ biểu đồ, thiết lập cảnh báo hoặc truy vấn
tổng hợp.

```typescript
metrics.histogram('order.processing.ms', { tier: order.tier }, durationMs);
metrics.counter('order.created.total', { source: 'web' }, 1);
metrics.gauge('cache.size', {}, this.cache.size);
```

Ba loại metric:

- **Counter** — tăng đơn điệu. Tổng số lượng sự kiện.
- **Gauge** — giá trị tại một thời điểm. Kích thước hiện tại, số kết nối hiện tại.
- **Histogram** — phân phối của các giá trị. Độ trễ, kích thước.

Cardinality (số lượng giá trị phân biệt) rất quan trọng: mỗi tổ hợp duy nhất của các giá trị nhãn
sẽ tạo ra một chuỗi thời gian (time series) riêng biệt. `tier=basic|pro|enterprise` thì ổn
(3 chuỗi); còn `userId=…` thì không (hàng triệu chuỗi).

→ Xem [titan-metrics](../modules/metrics).

## Truy vết (Traces) {#traces}

Dành cho việc tìm xem lời gọi nào tới dịch vụ nào đã gây ra tình trạng chậm hoặc
lỗi. Một trace cho mỗi request, các span cho những tác vụ con.

```typescript
import { startSpan, withTrace } from '@omnitron-dev/titan/tracing';

// startSpan(parent?) returns a child TraceContext; withTrace installs
// it for the duration of the work. The propagation layer carries the
// context — span timing/attributes/export belong to a telemetry layer
// (the relay module or an OTel sink) on top.
const span = startSpan();
return await withTrace(span, () => this.fetch());
```

Không cần tạo span cho mọi lời gọi hàm. Hãy tạo span cho:

- Các lời gọi RPC đi vào (Netron tự động làm việc này).
- Các lời gọi HTTP / DB đi ra (trách nhiệm của bạn).
- Các đơn vị công việc dài có khả năng thất bại.

→ Xem [Truy vết (Tracing)](../tracing.md).

## Cần đo lường những gì {#what-to-instrument}

Một dịch vụ chuẩn thường cung cấp các tín hiệu sau:

| Tín hiệu                                       | Loại      | Lý do                                              |
| ---------------------------------------------- | --------- | -------------------------------------------------- |
| `rpc_requests_total{method,status}`            | Counter   | Thông lượng, tỷ lệ lỗi                             |
| `rpc_request_duration_seconds{method}`         | Histogram | Phân phối độ trễ                                   |
| `db.query.duration_ms{table}`                  | Histogram | Độ trễ đuôi (tail latency) của cơ sở dữ liệu       |
| `outbound.duration_ms{provider}`               | Histogram | Hiệu năng của bên thứ ba                           |
| `cache.hit_rate{cache}`                        | Gauge     | Hiệu quả của bộ nhớ đệm (cache)                    |
| `app.active_connections{transport}`            | Gauge     | Mức độ sử dụng tài nguyên                          |
| `lifecycle.boot_ms`                            | Histogram | SLA khởi động                                      |

Cặp `rpc_requests_total` / `rpc_request_duration_seconds` được
`titan-metrics` tự động phát (lưu ý: thời lượng được tính bằng **giây**,
theo quy ước của Prometheus). Các tên còn lại là ví dụ minh họa cho
những tín hiệu bạn tự kết nối theo từng dịch vụ. Custom metrics dành cho
các đại lượng đặc thù của nghiệp vụ.

## Chính sách cảnh báo {#alerting-policy}

Cảnh báo khi:

- **Tỷ lệ lỗi** — `rpc_requests_total{status=error}` chia cho
  `rpc_requests_total` vượt quá ngưỡng cho phép.
- **Độ trễ** — p99 của `rpc_request_duration_seconds` > SLO.
- **Cạn kiệt tài nguyên** — connection pool đầy, độ sâu hàng đợi (queue depth) cao.
- **Tình trạng (Health)** — trạng thái sẵn sàng (readiness) chuyển sang `unhealthy`.

Không cảnh báo dựa trên:

- Từng dòng log riêng lẻ (hãy dùng log để điều tra, không phải để cảnh báo).
- Các thay đổi tốc độ counter không phải lỗi (thay đổi ở mức info không
  cần phải gọi trực).
- Các sai lệch nhỏ mang tính hình thức (độ trễ tăng 5% chỉ là nhiễu thông thường).

## Tương quan dữ liệu {#correlation}

Ba trụ cột liên kết với nhau thông qua các định danh dùng chung:

- **`traceId`** — giống nhau trên mọi dòng log và mọi span trong cùng một
  trace.
- **`service` / `method`** — làm nhãn trên metric, làm trường trên log.
- **`userId` / `requestId`** — làm trường trên log và thuộc tính của span.

Trong thực tế: một request chậm trên bảng điều khiển (metric) sẽ có một
`traceId`; kéo trace (các span) ra để xem thời gian bị tiêu tốn ở đâu; truy vấn
log theo `traceId` để xem chuyện gì đã xảy ra trong từng span.

## Các phản mẫu (Anti-patterns) {#anti-patterns}

- **Chỉ dùng một trụ cột.** Chỉ có logs: không thể tổng hợp. Chỉ có metrics:
  không thể điều tra chi tiết. Chỉ có traces: không thể định lượng. Hãy dùng cả ba.
- **Dùng logs làm metrics.** Đếm bằng `grep error /var/log/app.log` vừa
  chậm, vừa dễ vỡ, lại dễ mất dữ liệu. Hãy phát ra một counter; cảnh báo dựa trên counter đó.
- **Dùng metrics làm logs.** Một metric có nhãn `userId` sẽ tạo ra
  chuỗi thời gian có cardinality cực cao làm quá tải hệ thống lưu trữ metrics.
  Hãy dùng logs cho dữ liệu theo từng người dùng.
- **Tracing không lấy mẫu.** Mọi span đều đổ về collector;
  chi phí thực tế rất lớn. Hãy lấy mẫu khi vận hành ở quy mô lớn (relay sẽ
  xử lý việc này).
