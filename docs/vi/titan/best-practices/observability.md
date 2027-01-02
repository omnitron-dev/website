---
sidebar_position: 3
id: "vi/titan/best-practices/observability"
slug: "/vi/docs/titan/best-practices/observability"
title: "Khả năng quan sát"
description: "Logs, metrics, traces — ba trụ cột và cách sử dụng từng loại."
locale: "vi"
canonicalId: "titan/best-practices/observability"
canonicalSha256: "505af4955782612e"
---

# Khả năng quan sát {#observability}

Ba trụ cột, ba mục đích:

| Trụ cột | Trả lời câu hỏi                                                        | Chi phí trên mỗi sự kiện |
| ------- | ---------------------------------------------------------------------- | ------------------------ |
| Logs    | "Chuyện gì đã xảy ra?" — ngữ cảnh chính xác cho một sự kiện           | Cao nhất                 |
| Metrics | "Bao nhiêu, tần suất thế nào?" — tổng hợp trên nhiều sự kiện          | Thấp nhất                |
| Traces  | "Công việc diễn ra theo luồng nào?" — mối quan hệ giữa các sự kiện    | Trung bình               |

Mỗi trụ cột trả lời một câu hỏi mà hai trụ cột còn lại không thể. Bạn cần cả ba.

## Nhật ký (Logs) {#logs}

Dành cho mọi sự kiện mà một ngày nào đó bạn có thể cần điều tra. Có cấu trúc, đầy đủ ngữ cảnh và đúng mức độ (level).

```typescript
this.logger.info({
  orderId:  order.id,
  userId:   order.userId,
  amount:   order.total,
  currency: order.currency,
}, 'order created');
```

Không nên:

- Ghi log trong các vòng lặp chặt (tight loop) mà không lấy mẫu (sampling).
- Ghi log thông tin bí mật (hãy dùng `RedactionProcessor`).
- Ghi log các object không giới hạn kích thước — chúng sẽ phình to đến hàng megabyte.

→ Xem [Ghi nhật ký (Logging)](../logging/overview.md).

## Chỉ số (Metrics) {#metrics}

Dành cho mọi đại lượng bạn muốn vẽ biểu đồ, thiết lập cảnh báo hoặc truy vấn tổng hợp.

```typescript
metrics.histogram('order.processing.ms', { tier: order.tier }, durationMs);
metrics.counter('order.created.total', { source: 'web' }, 1);
metrics.gauge('cache.size', {}, this.cache.size);
```

Ba loại metric:

- **Counter** — tăng đơn điệu. Tổng số lần xảy ra sự kiện.
- **Gauge** — giá trị tại một thời điểm. Kích thước hiện tại, số kết nối hiện tại.
- **Histogram** — phân phối của các giá trị. Độ trễ (latency), kích thước.

Số lượng giá trị phân biệt (cardinality) rất quan trọng: mỗi tổ hợp duy nhất của các giá trị nhãn (label) sẽ tạo ra một chuỗi thời gian (time series) riêng biệt. `tier=basic|pro|enterprise` là ổn (3 series); còn `userId=…` thì không (hàng triệu series).

→ Xem [titan-metrics](../modules/metrics).

## Truy vết (Traces) {#traces}

Dùng để tìm xem lời gọi nào tới service nào đã gây ra sự chậm trễ hoặc lỗi. Mỗi request có một trace, còn các thao tác con sử dụng span.

```typescript
import { startSpan, withTrace } from '@omnitron-dev/titan/tracing';

// startSpan(parent?) returns a child TraceContext; withTrace installs
// it for the duration of the work. The propagation layer carries the
// context — span timing/attributes/export belong to a telemetry layer
// (the relay module or an OTel sink) on top.
const span = startSpan();
return await withTrace(span, () => this.fetch());
```

Đừng tạo span cho mọi lời gọi hàm. Chỉ tạo span cho:

- Các lời gọi RPC / HTTP đi vào (gắn `extractTraceparent(req.headers)` + `withTrace` trong ingress middleware của bạn — Netron chưa tự động trích xuất `traceparent` ở phiên bản `v0.4.48`).
- Các lời gọi HTTP / DB / RPC đi ra (chủ động chèn `formatTraceparent(currentTrace())`).
- Các tác vụ kéo dài có khả năng xảy ra lỗi.

→ Xem [Truy vết (Tracing)](../tracing.md).

## Những gì cần gắn đo lường (instrument) {#what-to-instrument}

Một service chuẩn thường cung cấp:

| Tín hiệu                                       | Loại      | Mục đích                            |
| ---------------------------------------------- | --------- | ----------------------------------- |
| `rpc_requests_total{method,status}`            | Counter   | Thông lượng (throughput), tỉ lệ lỗi |
| `rpc_request_duration_seconds{method}`         | Histogram | Phân phối độ trễ                    |
| `db.query.duration_ms{table}`                  | Histogram | Độ trễ đuôi (tail latency) của CSDL |
| `outbound.duration_ms{provider}`               | Histogram | Hiệu năng của bên thứ ba            |
| `cache.hit_rate{cache}`                        | Gauge     | Hiệu quả của cache                  |
| `app.active_connections{transport}`            | Gauge     | Mức độ sử dụng tài nguyên           |
| `lifecycle.boot_ms`                            | Histogram | SLA khởi động                       |

Cặp `rpc_requests_total` / `rpc_request_duration_seconds` được `titan-metrics` tự động phát ra (lưu ý: thời lượng được tính bằng **giây**, theo quy ước của Prometheus). Các tín hiệu còn lại là tên minh họa cho những tín hiệu bạn tự thiết lập cho từng service. Các metric tùy chỉnh dùng cho những đại lượng đặc thù theo nghiệp vụ (domain).

## Chính sách cảnh báo {#alerting-policy}

Cảnh báo dựa trên:

- **Tỉ lệ lỗi (Error rate)** — `rpc_requests_total{status=error}` chia cho `rpc_requests_total` vượt quá ngưỡng.
- **Độ trễ (Latency)** — `rpc_request_duration_seconds` p99 > SLO.
- **Cạn kiệt tài nguyên** — connection pool đầy, độ sâu hàng đợi (queue depth) cao.
- **Sức khỏe hệ thống (Health)** — trạng thái readiness chuyển sang `unhealthy`.

Không cảnh báo dựa trên:

- Từng dòng log riêng lẻ (dùng log để điều tra, không dùng để cảnh báo).
- Sự thay đổi tốc độ của counter không phải lỗi (những thay đổi ở mức info không cần gọi trực xử lý).
- Các sai lệch nhỏ không đáng kể (độ trễ tăng 5% chỉ là nhiễu bình thường).

## Tương quan dữ liệu {#correlation}

Ba trụ cột liên kết với nhau thông qua các định danh dùng chung:

- **`traceId`** — giống nhau trên mọi dòng log và mọi span trong cùng một trace.
- **`service` / `method`** — là các label trên metric và các trường (field) trên log.
- **`userId` / `requestId`** — là các trường trên log và thuộc tính (attribute) của span.

Trong thực tế: một request chậm trên dashboard (metric) sẽ gắn kèm một `traceId`; lấy trace đó (các span) để xem thời gian bị tiêu tốn ở đâu; truy xuất các dòng log theo `traceId` để xem chuyện gì đã xảy ra trong từng span.

## Các phản mẫu (Anti-patterns) {#anti-patterns}

- **Chỉ dùng một trụ cột.** Chỉ có log: không thể tổng hợp. Chỉ có metric: không thể điều tra chi tiết. Chỉ có trace: không thể định lượng. Hãy sử dụng cả ba.
- **Dùng log thay cho metric.** Đếm bằng `grep error /var/log/app.log` vừa chậm, vừa dễ hỏng lại dễ mất dữ liệu. Hãy phát ra một counter và cảnh báo trên counter đó.
- **Dùng metric thay cho log.** Một metric có label `userId` sẽ tạo ra chuỗi thời gian có cardinality quá lớn, làm quá tải hệ thống lưu trữ metric. Hãy dùng log cho dữ liệu theo từng người dùng.
- **Truy vết không lấy mẫu (sampling).** Mọi span đều đi vào collector; chi phí là rất thực tế. Hãy lấy mẫu khi hệ thống ở quy mô lớn (relay sẽ xử lý việc này).
