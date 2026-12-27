---
sidebar_position: 1
id: "vi/titan/tracing"
slug: "/vi/docs/titan/tracing"
title: "Truy vết"
description: "Lan truyền ngữ cảnh truy vết tương thích W3C, không phụ thuộc thư viện ngoài."
locale: "vi"
canonicalId: "titan/tracing"
canonicalSha256: "75c40e3c1c6758ac"
---

# Truy vết {#tracing}

Titan đi kèm một tầng truy vết tối giản giúp mang theo ngữ cảnh tương thích với `traceparent` của W3C xuyên suốt các phạm vi bất đồng bộ thông qua `AsyncLocalStorage`. Không cần cài đặt OpenTelemetry SDK.

Đây là lớp nền tảng. Để có khả năng quan sát toàn diện (xuất các span tới collector, exemplar, sampling), hãy tích hợp thêm [`titan-telemetry-relay`](./modules/telemetry-relay) hoặc giải pháp OTel của riêng bạn ở tầng trên.

## API công khai {#public-surface}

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

Tên trường là `flags` (không phải `traceFlags`), và **không** có trường `traceState` — kiểu dữ liệu này chỉ chứa phần định danh của ngữ cảnh truy vết W3C. Nó có tính bất biến (immutable); hãy tạo các ngữ cảnh con bằng `startSpan()` thay vì sửa đổi trực tiếp.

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

Trả về `undefined` nếu không có truy vết nào đang hoạt động trong phạm vi bất đồng bộ hiện tại.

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

`withTrace(ctx, fn)` thiết lập `ctx` trong suốt thời gian thực thi của `fn` (đồng bộ hoặc bất đồng bộ) thông qua `AsyncLocalStorage`, sau đó khôi phục lại ngữ cảnh trước đó. `makeTraceContext` là hàm tiện ích để khởi tạo nhanh một đối tượng ngữ cảnh với `flags` mặc định là `SAMPLED`.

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

`startSpan(parent?)` trả về một `TraceContext` mới: giữ nguyên `traceId`, tạo `spanId` mới và gán `parentSpanId` bằng span được kế thừa. Nếu không có span cha (và không có truy vết hiện tại), hàm sẽ khởi tạo một truy vết gốc (root trace) mới. Tại đây **không** có vòng đời span, thuộc tính hay `end()` — module này chỉ đảm nhiệm việc lan truyền ngữ cảnh. Việc đo thời gian, gắn thuộc tính và xuất span thuộc về tầng telemetry (module relay hoặc một OTel sink) ở phía trên.

## Header `traceparent` theo chuẩn W3C {#w3c-traceparent-header}

```typescript
// Parse incoming header
const trace = extractTraceparent('00-T-S-01');     // returns TraceContext
// or:
const trace = parseTraceparent('00-T-S-01');

// Serialise for outgoing
const header = formatTraceparent(trace);            // '00-T-S-01'
```

Netron sử dụng các hàm hỗ trợ này ở nội bộ để lan truyền ngữ cảnh truy vết qua các lời gọi RPC.

## Lan truyền thủ công {#manual-propagation}

`AsyncLocalStorage` không tự động lan truyền qua các worker thread, ranh giới hàng đợi (queue), hoặc một số cơ chế Promise pool nhất định. Hãy nắm bắt và khôi phục ngữ cảnh một cách thủ công:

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

## Các anti-pattern cần tránh {#anti-patterns}

- **Đọc ngữ cảnh truy vết thủ công bên trong logic nghiệp vụ.**
  Điều này làm mất đi ý nghĩa của cơ chế tự động. Hãy tin tưởng vào khả năng lan truyền của framework; để ngữ cảnh truy vết tự động gắn vào log và các lời gọi ở tầng dưới.
- **Đưa trace ID vào payload lỗi.** Lỗi có cấu trúc riêng của nó. Việc đối chiếu truy vết diễn ra tại hệ thống tổng hợp log dựa trên `traceId`, không phải bằng cách truyền ID vào đối tượng lỗi.
- **Bỏ qua `withTrace` khi vượt qua ranh giới bất đồng bộ.** Một ngữ cảnh truy vết không được lan truyền qua worker thread sẽ khiến các tác vụ phía sau bị mất liên kết. Hãy nắm bắt và khôi phục ngữ cảnh đầy đủ.

→ Quay lại [Tổng quan Titan](./overview.md).
