---
sidebar_position: 1
id: "vi/titan/tracing"
slug: "/vi/docs/titan/tracing"
title: "Truy vết"
description: "Lan truyền ngữ cảnh truy vết tương thích W3C, không phụ thuộc thư viện ngoài."
locale: "vi"
canonicalId: "titan/tracing"
canonicalSha256: "9e1756775f37fbb6"
---

# Truy vết {#tracing}

Titan cung cấp một lớp truy vết tối giản giúp truyền ngữ cảnh tương thích với W3C `traceparent` xuyên suốt các phạm vi bất đồng bộ thông qua `AsyncLocalStorage`. Không cần đến OpenTelemetry SDK.

Đây là phần nền tảng. Để có khả năng truy vết phân tán đầy đủ (xuất các span sang collector, thuộc tính span, exemplar, lấy mẫu), hãy tích hợp thêm OpenTelemetry SDK và exporter ở lớp trên (lưu ý rằng [`titan-telemetry-relay`](./modules/telemetry-relay) chuyển tiếp log, metric, sự kiện, trạng thái health và cảnh báo chứ không chuyển tiếp trace span).

## Bề mặt API công khai {#public-surface}

```typescript
import {
  // From '@omnitron-dev/titan' main entry (re-exports a subset):
  createSpanId,
  createTraceId,
  currentTrace,
  extractTraceparent,
  formatTraceparent,
  parseTraceparent,
  startSpan,
  withTrace,
  type TraceContext,
} from '@omnitron-dev/titan';

// From '@omnitron-dev/titan/tracing' (the full surface):
import {
  INVALID_SPAN_ID,
  INVALID_TRACE_ID,
  TRACE_FLAGS,
  makeTraceContext,
} from '@omnitron-dev/titan/tracing';
```

## `TraceContext` {#tracecontext}

```typescript
interface TraceContext {
  readonly traceId:       string;   // 32 hex chars (16 bytes)
  readonly spanId:        string;   // 16 hex chars (8 bytes)
  readonly parentSpanId?: string;   // undefined for a root span
  readonly flags:         number;   // W3C trace-flags byte; bit 0 = sampled
}
```

Tên trường là `flags` (không phải `traceFlags`), và **không có** trường `traceState` — kiểu dữ liệu này chỉ chứa phần định danh của ngữ cảnh truy vết W3C. Nó là bất biến; hãy tạo các ngữ cảnh con bằng `startSpan()` thay vì sửa đổi trực tiếp.

Các hằng số:

```typescript
INVALID_TRACE_ID     // '00000000000000000000000000000000'
INVALID_SPAN_ID      // '0000000000000000'
TRACE_FLAGS.SAMPLED  // 0x01
TRACE_FLAGS.NONE     // 0x00   (there is no TRACE_FLAGS.NOT_SAMPLED)
```

## Đọc ngữ cảnh đang hoạt động {#reading-the-active-context}

```typescript
const trace = currentTrace();   // TraceContext | undefined
```

Trả về `undefined` nếu không có trace nào đang hoạt động trong phạm vi bất đồng bộ hiện tại.

## Thiết lập ngữ cảnh {#establishing-a-context}

```typescript
import { makeTraceContext, withTrace, TRACE_FLAGS } from '@omnitron-dev/titan/tracing';

await withTrace(
  makeTraceContext({ traceId, spanId, flags: TRACE_FLAGS.SAMPLED }),
  async () => {
    await this.doWork();    // currentTrace() returns the bound context inside this scope
  }
);
```

`withTrace(ctx, fn)` thiết lập `ctx` trong suốt thời gian thực thi `fn` (đồng bộ hoặc bất đồng bộ) thông qua `AsyncLocalStorage`, sau đó khôi phục lại ngữ cảnh trước đó. `makeTraceContext` là hàm tiện ích để khởi tạo một đối tượng ngữ cảnh với `flags` mặc định là `SAMPLED`.

## Bắt đầu một span {#starting-a-span}

```typescript
import { startSpan, withTrace } from '@omnitron-dev/titan/tracing';

// startSpan(parent?) returns a NEW TraceContext (a child of the
// current trace, or of `parent` if given). It does not take a name
// or attributes, and does not return an `end()` callback.
const span = startSpan();

await withTrace(span, async () => {
  await db.query('SELECT 1');
});
```

`startSpan(parent?)` trả về một `TraceContext` mới: giữ nguyên `traceId`, tạo `spanId` mới và đặt `parentSpanId` bằng span kế thừa. Nếu không có span cha (và cũng không có trace hiện tại), hàm sẽ tạo một trace gốc mới. Ở đây **không có** vòng đời của span, thuộc tính hay `end()` — module này chỉ phụ trách việc lan truyền ngữ cảnh. Việc đo thời gian span, gắn thuộc tính, lấy mẫu và xuất dữ liệu sang collector thuộc về OpenTelemetry SDK/exporter ở lớp trên (`titan-telemetry-relay` xử lý log, metric, sự kiện, trạng thái health và cảnh báo, không xử lý trace span).

## Header `traceparent` theo chuẩn W3C {#w3c-traceparent-header}

```typescript
// Extract from an incoming headers object / Headers instance:
const traceFromHeaders = extractTraceparent(req.headers);

// Or parse a raw traceparent header string directly:
const trace = parseTraceparent('00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01');

// Serialise for an outgoing request header:
const header = trace ? formatTraceparent(trace) : undefined;
```

Ở phiên bản `v0.4.48`, `@omnitron-dev/titan/tracing` là một thành phần lan truyền độc lập — Netron **không** tự động trích xuất hay chèn các header `traceparent` qua các lời gọi RPC. Hãy kết nối `extractTraceparent(req.headers)` + `withTrace` trong HTTP middleware của bạn và đính kèm `formatTraceparent(currentTrace())` vào các lời gọi đi ra ngoài khi lan truyền trace xuyên ranh giới tiến trình.

## Lan truyền thủ công {#manual-propagation}

`AsyncLocalStorage` không tự động lan truyền qua các worker thread, ranh giới hàng đợi (queue), hoặc một số triển khai Promise pool. Hãy lưu giữ và khôi phục thủ công:

```typescript
const captured = currentTrace();
worker.postMessage({ work, trace: captured });

// On the worker side:
worker.on('message', async ({ work, trace }) => {
  await withTrace(trace, async () => {
    await processWork(work);
  });
});
```

## Các anti-pattern {#anti-patterns}

- **Đọc ngữ cảnh trace thủ công bên trong logic nghiệp vụ.**
  Làm mất đi mục đích của cơ chế này. Chỉ cần gắn `extractTraceparent` / `withTrace` một lần tại ranh giới đầu vào (ingress) và `formatTraceparent(currentTrace())` trong lớp bọc giao vận đầu ra (outbound) để các phương thức nghiệp vụ không phụ thuộc vào việc truy vết.
- **Đưa Trace ID vào payload lỗi.** Lỗi có cấu trúc riêng của nó. Việc đối chiếu truy vết diễn ra trong hệ thống tổng hợp log dựa trên `traceId`, không phải bằng cách truyền ID vào trong lỗi.
- **Bỏ qua `withTrace` qua các ranh giới bất đồng bộ.** Một ngữ cảnh trace không được lan truyền qua worker thread sẽ khiến các tác vụ phía sau không thể liên kết được. Hãy lưu giữ và khôi phục ngữ cảnh.

→ Quay lại [Tổng quan về Titan](./overview.md).
