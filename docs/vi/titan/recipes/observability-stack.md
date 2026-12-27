---
sidebar_position: 4
id: "vi/titan/recipes/observability-stack"
slug: "/vi/docs/titan/recipes/observability-stack"
title: "Ngăn xếp quan sát"
description: "Log, metric, trace và health check — được thu thập và chuyển đi qua telemetry relay."
locale: "vi"
canonicalId: "titan/recipes/observability-stack"
canonicalSha256: "d9fc71f442e472e7"
---

# Ngăn xếp quan sát {#observability-stack}

Kết hợp các tín hiệu mà ứng dụng cần: log có cấu trúc, metric tường minh,
ngữ cảnh trace và kiểm tra sức khỏe theo cơ chế kéo (pull-based). Thành phần
telemetry relay tùy chọn sẽ chuyển các bản ghi do ứng dụng cung cấp đến nơi lưu
trữ đích (sink) cũng do ứng dụng cung cấp. Không có module nào trong số này tự
động cài đặt một backend quan sát bên ngoài.

## Cấu trúc tổng thể {#shape}

| Thành phần | Những gì ứng dụng nhận được | Những gì ứng dụng cần cung cấp |
| --- | --- | --- |
| Logger | Log Pino có cấu trúc, các processor và transport | Các đích xuất log và processor xử lý trace-context (nếu có) |
| Metrics | Registry, mẫu dữ liệu tiến trình, hàng đợi lịch sử và bộ điều hợp lưu trữ | Đo đạc nghiệp vụ/RPC, nhãn `app` tùy chỉnh và kết nối/schema SQL |
| Tracing | Ngữ cảnh trace và lan truyền phạm vi bất đồng bộ | Ghi nhận/xuất span nếu cần |
| Health | Kết quả các bộ chỉ báo và dịch vụ Netron RPC tùy chọn | Các route HTTP probe và những kiểm tra phụ thuộc tùy chỉnh |
| Relay | Bộ đệm giới hạn, WAL tùy chọn, xử lý thử lại/xác nhận (retry/ack) | Cầu nối từ các tín hiệu, transport có xác thực và đích lưu trữ bền vững |

## Kiến trúc {#architecture}

```mermaid
flowchart LR
  App[Application] --> Logs[Logger]
  App --> Metrics[MetricsService]
  App --> Context[Trace context]
  App --> Health[HealthService]
  Logs -- configured transport --> Dest[Log destination]
  Metrics -- flush --> History[(Metric storage)]
  History -- querySeries --> Charts[Application charts]
  App -- explicit emit calls --> Relay[Telemetry relay]
  Relay -- configured WAL and transport --> Sink[Application sink]
```

Các mũi tên được gắn nhãn là cấu hình sẵn hoặc tường minh đều đòi hỏi mã nguồn
của ứng dụng. Bản thân ngữ cảnh trace không phải là một span đo thời lượng được
xuất ra; lịch sử metric cũng không tự động được nạp dữ liệu chỉ bằng cách đọc
registry.

## `AppModule` — phía producer {#appmodule--producer-side}

```typescript
import { Module } from '@omnitron-dev/titan';
import { LoggerModule } from '@omnitron-dev/titan/module/logger';
import { TitanMetricsModule } from '@omnitron-dev/titan-metrics';
import { TitanHealthModule } from '@omnitron-dev/titan-health';

@Module({
  imports: [
    LoggerModule.forRoot({ level: 'info', redact: ['password', 'token'] }),
    TitanMetricsModule.forRoot({
      appName: 'my-service',
      collection: { enabled: true, process: true, system: false, interval: 10_000 },
      storage: { type: 'memory', batchSize: 500, flushInterval: 10_000 },
      retention: { maxAge: '24h' },
    }),
    TitanHealthModule.forRoot({
      enableMemoryIndicator: true,
      enableEventLoopIndicator: true,
      timeout: 3_000,
      enableCaching: true,
      cacheTtl: 1_000,
    }),
  ],
})
export class AppModule {}
```

Cấu hình này bắt đầu thu thập dữ liệu tiến trình cục bộ khi metrics provider
được khởi tạo. Dữ liệu lịch sử trong bộ nhớ sẽ biến mất khi khởi động lại. Để
lưu trữ bền vững, hãy cung cấp SQL adapter, kết nối và schema như được mô tả
trong phần [lưu trữ metrics](../modules/metrics.mdx#storage-and-commit-boundaries).
`collection.rpc` và `collection.custom` không kiểm soát việc đo đạc tại thời
điểm chạy (runtime instrumentation).

## Kết nối telemetry relay {#wiring-the-telemetry-relay}

```typescript
import { TelemetryRelayService } from '@omnitron-dev/titan-telemetry-relay';

const relay = new TelemetryRelayService({
  role: 'producer',
  nodeId: 'service-node-1',
  buffer: { maxBufferSize: 10_000, flushIntervalMs: 5_000, maxBatchSize: 500 },
  wal: { directory: './data/telemetry-wal', maxSizeBytes: 10 * 1024 * 1024, maxSegments: 7 },
});
relay.setTransport(myAuthenticatedTransport); // application implementation
await relay.start();
relay.emitMetric('jobs_completed_total', 1, { queue: 'default' }, 'my-service');
// After stopping all producers:
await relay.stop();
```

Hãy sử dụng một ID node ổn định và một thư mục lưu trữ bền vững. Ban đầu
`record` tiếp nhận dữ liệu vào bộ nhớ; việc ghi WAL diễn ra khi flush. Sự cố
sập hệ thống trước ranh giới đó, việc loại bỏ do đầy bộ đệm giới hạn và việc đẩy
ra khỏi phân đoạn WAL có thể làm mất bản ghi. Hãy kiểm tra `stats()` để phát
hiện các tình trạng này. WAL được bật theo mặc định cho vai trò producer/both;
`wal: false` sẽ tắt tính năng này. Relay không tích hợp sẵn Netron transport
hay cầu nối cho logger/metrics.

## Pod tổng hợp (Aggregator pod) {#aggregator-pod}

Triển khai `TelemetryAggregator.ingest(nodeId, entries)` và `query(filter)`, sau
đó truyền đối tượng vào `relay.setAggregator(...)`. Một handler tiếp nhận có xác
thực sẽ gọi `relay.receive(nodeId, entries)`; bản thân relay không mở cổng mạng.

Chỉ trả về số lượng bản ghi đã xác nhận sau khi quá trình ghi bền vững bắt buộc
đã hoàn tất. Các lô (batch) được thử lại có thể chứa bản ghi trùng lặp, vì vậy
hãy khử trùng lặp các ID bản ghi ổn định theo từng producer đã xác thực. Việc
xác nhận một phần sẽ giữ lại toàn bộ snapshot để thử lại. Không có sẵn các bộ
xuất (exporter) đóng gói sẵn cho OTLP, Loki, Tempo hoặc Prometheus remote-write;
việc sử dụng các giao thức đó đòi hỏi phải tự triển khai một sink riêng.

## Lan truyền trace trong mã nguồn của bạn {#trace-propagation-in-your-code}

```typescript
import { currentTrace, startSpan, withTrace } from '@omnitron-dev/titan/tracing';

await withTrace(startSpan(), async () => {
  const trace = currentTrace();
  logger.info({ traceId: trace?.traceId, spanId: trace?.spanId }, 'work started');
  await performWork();
});
```

`startSpan` tạo ngữ cảnh; `withTrace` giới hạn phạm vi ngữ cảnh đó cho các tác
vụ bất đồng bộ. Netron mang theo ngữ cảnh đó xuyên suốt các lời gọi RPC được hỗ
trợ. Việc đọc `currentTrace()` trong một logger processor có thể đính kèm các ID
một cách nhất quán. Điều này không đo thời lượng span hay gửi trace tới một
collector bên ngoài.

## Một dịch vụ được đo đạc điển hình {#a-typical-instrumented-service}

Một dịch vụ có thể gọi hàm bao bọc (wrapper) này xung quanh thao tác mà nó muốn
đo đạc:

```typescript
import type { IMetricsService } from '@omnitron-dev/titan-metrics';

export async function measure<T>(
  metrics: IMetricsService,
  method: string,
  operation: () => Promise<T>,
): Promise<T> {
  const started = performance.now();
  const labels = { app: 'my-service', method };
  try {
    const result = await operation();
    metrics.recordTyped('counter', 'work_completed_total', labels, 1);
    return result;
  } catch (error) {
    metrics.recordTyped('counter', 'work_errors_total', labels, 1);
    throw error;
  } finally {
    metrics.recordTyped('histogram', 'work_duration_seconds', labels,
      (performance.now() - started) / 1000);
  }
}
```

Hãy giữ số lượng giá trị của `method` trong phạm vi giới hạn. `recordTyped` ghi
vào cả registry lẫn hàng đợi lịch sử; `await metrics.flush()` giúp các quan sát
đã được tiếp nhận sẵn sàng cho các truy vấn lịch sử. Các quan sát bộ đếm
(counter) được lưu tại đây là giá trị tăng thêm, trong khi registry cung cấp
tổng tích lũy của chúng. `@Metrics` là một hướng tiếp cận khác: gắn dịch vụ một
cách tường minh và chỉ kỳ vọng đầu ra từ registry.

## Lưu ý kết nối liên module {#cross-module-wiring-notes}

| Mối quan tâm | Ranh giới |
| --- | --- |
| Đo đạc RPC | Đo đạc tường minh; không có handler tự động nào được cài đặt bởi `collection.rpc` |
| Health probe | `isAlive()` trả về true khi có thể gọi được; `isReady()` từ chối `unhealthy`, chấp nhận `degraded`; việc định tuyến HTTP thuộc về mã nguồn ứng dụng |
| Văn bản metric | `getPrometheusText()` là tùy chọn xuất dữ liệu từ registry, tách biệt với lịch sử SQL |
| Relay | Ứng dụng tự gọi các emitter hoặc tự cung cấp cầu nối; không có đăng ký theo dõi tự động cho metric/log/span |
| SQL và phân phối qua relay | Commit metric và xác nhận relay là hai thao tác riêng biệt; hãy dùng transactional outbox ở những nơi cần tính nguyên tử |

## Danh sách kiểm tra cho môi trường production {#production-checklist}

- Xác minh một quan sát tùy chỉnh đi qua luồng ghi, flush và truy vấn thông thường.
- Kiểm tra các chỉ số mất dữ liệu/lỗi hàng đợi và chứng minh khả năng phục hồi sau khởi động lại đối với kho lưu trữ đã chọn.
- Xác minh các route probe và chính sách truy cập từ một client thực tế.
- Dừng các producer trước khi xả hết dữ liệu trong relay; dành đủ thời gian cho các thao tác ghi đang chờ xử lý.
- Kiểm thử cơ chế xác nhận của sink, thử lại và xử lý trùng lặp trong một kịch bản mất kết nối giả lập.
- Chỉ cấu hình scraper hoặc exporter bên ngoài khi việc triển khai thực sự cần.

## Xem thêm {#see-also}

- [Logging / Tổng quan](../logging/overview.md) và tài liệu tham chiếu từng trang
- [Tracing](../tracing.md) — tài liệu tham chiếu đầy đủ về các thành phần cơ bản của tracing
- [`titan-metrics`](../modules/metrics.mdx) — tài liệu tham chiếu đầy đủ về metrics
- [`titan-health`](../modules/health.mdx) — tài liệu tham chiếu đầy đủ về health
- [`titan-telemetry-relay`](../modules/telemetry-relay.mdx) — tài liệu tham chiếu về relay
- [Thực hành tốt nhất / Khả năng quan sát](../best-practices/observability.md)
