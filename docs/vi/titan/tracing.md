---
sidebar_position: 1
id: "vi/titan/tracing"
slug: "/vi/docs/titan/tracing"
title: "Truy vết"
description: "Lan truyền ngữ cảnh truy vết tương thích W3C, không phụ thuộc thư viện ngoài."
locale: "vi"
canonicalId: "titan/tracing"
canonicalSha256: "ac8177a7643971ff"
---

# Truy vết {#tracing}

Titan cung cấp một lớp truy vết tối giản giúp mang ngữ cảnh tương thích chuẩn W3C `traceparent` xuyên suốt các phạm vi bất đồng bộ thông qua `AsyncLocalStorage`. Không cần đến OpenTelemetry SDK.

Đây là lớp nền tảng. Để có khả năng quan sát toàn diện (xuất các span sang collector, exemplar, lấy mẫu), hãy tích hợp thêm [`titan-telemetry-relay`](./modules/telemetry-relay) hoặc giải pháp OTel của riêng bạn lên trên.

## Giao diện công khai {#public-surface}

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

Trường dữ liệu là `flags` (không phải `traceFlags`), và **không** có trường `traceState` — kiểu dữ liệu này chỉ chứa phần định danh của ngữ cảnh truy vết chuẩn W3C. Nó mang tính bất biến (immutable); hãy tạo các ngữ cảnh con bằng `startSpan()` thay vì sửa đổi trực tiếp.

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

`withTrace(ctx, fn)` thiết lập `ctx` trong suốt thời gian thực thi của `fn` (đồng bộ hoặc bất đồng bộ) thông qua `AsyncLocalStorage`, sau đó khôi phục lại ngữ cảnh trước đó. `makeTraceContext` là hàm tiện ích để tạo một đối tượng ngữ cảnh với `flags` mặc định là `SAMPLED`.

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

`startSpan(parent?)` trả về một `TraceContext` mới: giữ nguyên `traceId`, tạo mới `spanId`, và gán `parentSpanId` bằng span kế thừa. Nếu không có ngữ cảnh cha (và không có trace hiện tại nào tồn tại), hàm sẽ khởi tạo một root trace mới. Tại đây **không** có vòng đời span, thuộc tính (attributes) hay hàm `end()` — module này chỉ đảm nhiệm việc lan truyền ngữ cảnh. Việc đo thời gian span, gắn thuộc tính và xuất dữ liệu thuộc về lớp telemetry (module relay hoặc một OTel sink) ở tầng trên.

## Header `traceparent` theo chuẩn W3C {#w3c-traceparent-header}

```typescript
// Extract from an incoming headers object / Headers instance:
const traceFromHeaders = extractTraceparent(req.headers);

// Or parse a raw traceparent header string directly:
const trace = parseTraceparent('00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01');

// Serialise for an outgoing request header:
const header = trace ? formatTraceparent(trace) : undefined;
```

Ở phiên bản `v0.4.48`, `@omnitron-dev/titan/tracing` là một thành phần lan truyền độc lập — Netron **không** tự động trích xuất hoặc chèn header `traceparent` qua các lời gọi RPC. Hãy kết nối `extractTraceparent(req.headers)` + `withTrace` trong HTTP middleware của bạn và đính kèm `formatTraceparent(currentTrace())` vào các lời gọi đi ra ngoài khi cần lan truyền trace xuyên qua ranh giới giữa các tiến trình.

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

## Các phản mẫu (Anti-patterns) {#anti-patterns}

- **Đọc ngữ cảnh truy vết thủ công bên trong logic nghiệp vụ.**
  Làm mất đi ý nghĩa của cơ chế tự động. Hãy gắn `extractTraceparent` / `withTrace` một lần tại ranh giới tiếp nhận yêu cầu (ingress) và `formatTraceparent(currentTrace())` trong lớp bọc giao vận đầu ra để các phương thức nghiệp vụ không bị phụ thuộc vào chi tiết truy vết.
- **Đưa Trace ID vào payload lỗi.** Các đối tượng lỗi mang cấu trúc riêng của chúng. Việc đối chiếu trace diễn ra trong hệ thống tổng hợp log thông qua `traceId`, không phải bằng cách truyền ID vào trong lỗi.
- **Bỏ qua `withTrace` khi đi qua các ranh giới bất đồng bộ.** Một ngữ cảnh truy vết không được lan truyền qua worker thread sẽ khiến phần công việc phía sau không thể liên kết được với trace gốc. Hãy luôn lưu giữ và khôi phục ngữ cảnh.

→ Quay lại [Tổng quan về Titan](./overview.md).
