---
sidebar_position: 4
id: "vi/utilities/eventemitter"
slug: "/vi/docs/utilities/eventemitter"
title: "Bộ phát sự kiện (eventemitter)"
description: "Bộ phát sự kiện bất đồng bộ với các mô hình song song, tuần tự và rút gọn (parallel/serial/reduce)."
locale: "vi"
canonicalId: "utilities/eventemitter"
canonicalSha256: "5ff4f0de66354d58"
---

# @omnitron-dev/eventemitter {#omnitron-dev-eventemitter}

```bash
pnpm add @omnitron-dev/eventemitter
```

Một bộ phát sự kiện ưu tiên bất đồng bộ (triển khai tùy chỉnh — không phụ thuộc vào `eventemitter3`) hoạt động trên Node, Bun và trình duyệt. Gói này bổ sung các mô hình phát sự kiện song song/tuần tự/rút gọn (parallel/serial/reduce) trên nền một emitter đồng bộ tiêu chuẩn, cùng lớp con `EnhancedEventEmitter` hỗ trợ ký tự đại diện (wildcard), lịch sử, số liệu đo lường và lập lịch.

Đã kiểm chứng dựa trên mã nguồn tại `packages/eventemitter/src/`.

## Tại sao không chỉ dùng emitter đồng bộ thông thường? {#why-not-just-a-plain-sync-emitter}

Lớp `EventEmitter` tích hợp sẵn của Node gọi các handler một cách **đồng bộ** theo thứ tự đăng ký. Điều này không phù hợp cho hai trường hợp phổ biến sau:

1. **Các handler bất đồng bộ cần chạy song song** — lệnh phát đồng bộ không thực hiện await; các promise sẽ trôi qua `.emit()` mà không được chờ.
2. **Các handler bất đồng bộ tạo ra kết quả dẫn xuất** — không có cơ chế tích hợp sẵn để rút gọn (reduce) kết quả.

Gói này giải quyết cả hai vấn đề trên. Giao diện tiêu chuẩn `on` / `once` / `emit` / `off` vẫn được giữ nguyên; các phương thức bất đồng bộ `emit*` được bổ sung thêm.

## Bắt đầu nhanh {#quick-start}

```typescript
import { EventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EventEmitter();

bus.on('user.created', async (user) => {
  await sendWelcomeEmail(user);
});

await bus.emitParallel('user.created', newUser);
```

> Lớp cơ sở `EventEmitter` **không** sử dụng generic trên event map và dùng kiểu dữ liệu lỏng `(event, ...args)`. Để có sự kiện ánh xạ an toàn kiểu (`emitTyped`), ký tự đại diện, lịch sử và số liệu đo lường, hãy sử dụng `EnhancedEventEmitter<TEventMap>` (bên dưới).

## Bốn mô hình phát sự kiện {#four-emission-patterns}

| Phương thức | Hành vi | Trường hợp sử dụng |
| ------ | --------- | -------- |
| `emit(event, ...args)` | Đồng bộ, trả về `boolean` | Gửi và quên (fire-and-forget), các handler đồng bộ |
| `emitParallel(event, ...args)` | Chờ tất cả handler chạy đồng thời; trả về một mảng kết quả | Các tác vụ phụ độc lập (gửi email + ghi log + phân tích) |
| `emitSerial(event, ...args)` | Chờ từng handler lần lượt theo thứ tự đăng ký; trả về một mảng kết quả | Các pipeline nhạy cảm về thứ tự thực thi |
| `emitReduce(event, ...args)` | Nối chuỗi các handler; mỗi handler nhận giá trị trả về của handler trước đó | Xây dựng dần một kết quả qua các bước middleware |
| `emitReduceRight(event, ...args)` | Giống `emitReduce` nhưng theo thứ tự ngược lại | Các pipeline kết hợp từ phải sang trái |

### `emitParallel` {#emitparallel}

```typescript
bus.on('order.placed', async (order) => sendConfirmation(order));
bus.on('order.placed', async (order) => updateInventory(order));
bus.on('order.placed', async (order) => trackAnalytics(order));

await bus.emitParallel('order.placed', order);
// All three handlers run concurrently; resolves when all complete.
// If any throws, the others still run; the error propagates.
```

### `emitSerial` {#emitserial}

```typescript
bus.on('migration.run', async () => createTables());
bus.on('migration.run', async () => seedDefaults());
bus.on('migration.run', async () => buildIndexes());

await bus.emitSerial('migration.run');
// Runs in order; awaits each before next.
// If one throws, subsequent handlers don't run.
```

### `emitReduce` {#emitreduce}

```typescript
bus.on('request.transform', async (req) => ({ ...req, signed: true }));
bus.on('request.transform', async (req) => ({ ...req, compressed: true }));
bus.on('request.transform', async (req) => ({ ...req, retries: 3 }));

const final = await bus.emitReduce('request.transform', initialReq);
// final = { ...initialReq, signed: true, compressed: true, retries: 3 }
```

Giá trị khởi tạo (seed) là các tham số bạn truyền vào sau tên sự kiện; mỗi handler nhận **giá trị trả về** của handler trước đó làm tham số đầu vào, theo phong cách middleware.

## Kiểm soát đồng thời {#concurrency-control}

```typescript
const bus = new EventEmitter(3);     // or: bus.setConcurrency(3)

bus.on('image.process', heavyTransform);

// Even if you emit 100 events in a tight loop, at most 3
// instances of heavyTransform run concurrently.
for (const img of images) {
  bus.emitParallel('image.process', img);
}
```

Hữu ích để tránh tình trạng quá tải đồng loạt các handler truy cập vào tài nguyên giới hạn (kết nối cơ sở dữ liệu, API bên thứ ba, tác vụ nặng CPU).

## Quản lý đăng ký nhận sự kiện {#subscription-management}

```typescript
const unsubscribe = bus.subscribe('user.created', handler);
// later:
unsubscribe();

// Or use once:
bus.once('user.created', handleFirstOnly);
```

`subscribe()` trả về một hàm `() => void` — gọn gàng hơn so với `.off()` khi dọn dẹp trong `useEffect` của React.

## Đăng ký theo ký tự đại diện (Wildcard) {#wildcard-subscriptions}

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();   // wildcards on by default; delimiter '.'

bus.on('user.*', (data, metadata) => {
  // wildcard handlers receive (data, metadata); the matched event
  // name is in metadata.event
  console.log(`user event: ${metadata.event}`, data);
});

// Use emitEnhanced() / emitTyped() / emitAcknowledged() — plain sync emit()
// delegates to base EventEmitter.emit() and skips wildcards, metadata,
// history, and metrics. Note: emitEnhanced() and emitTyped() are synchronous
// and return boolean (only emitAcknowledged() returns Promise<void>).
bus.emitEnhanced('user.created', user);    // matches
bus.emitEnhanced('user.deleted', user);    // matches
bus.emitEnhanced('order.placed', order);   // doesn't match
```

`EnhancedEventEmitter<TEventMap>` (một lớp con của `EventEmitter`) bổ sung khả năng xử lý ký tự đại diện (wildcard) + namespace, bản đồ sự kiện định kiểu (`onTyped`, `emitTyped`), handler nâng cao (`onEnhanced`, `subscribeEnhanced`), gửi nhận có xác nhận (`emitAcknowledged`, chấp nhận `DeliverySubscriptions` tĩnh hoặc hàm cung cấp lười `() => DeliverySubscriptions` được đánh giá một lần sau khi các interceptor `before` hoàn tất, đồng thời gắn kết giao thức gửi nhận với lớp sở hữu thông qua `Symbol.for('@omnitron-dev/eventemitter/ack-owner/v2')`), xử lý theo lô (`subscribeBatch`), interceptor (`addInterceptor`), `throttle`/`debounce`, `dispose()`, cùng với lịch sử, số liệu đo lường và lập lịch. Hàm khởi tạo nhận `{ wildcard?, delimiter?, concurrency? }` — ký tự đại diện được bật mặc định trừ khi đặt `wildcard: false`. Dùng `**` để khớp xuyên qua nhiều cấp dấu phân cách (delimiter).

> **Quan trọng:** Việc gọi `.emit(event, ...args)` thông thường trên `EnhancedEventEmitter` chỉ kiểm tra throttle/debounce và ủy quyền trực tiếp cho `super.emit()` — nó **không bao giờ** điều phối các listener dùng ký tự đại diện, đính kèm `metadata`, hay ghi nhận lịch sử/số liệu đo lường. Hãy sử dụng `emitEnhanced()`, `emitTyped()`, hoặc `emitAcknowledged()` cho các tính năng đó. Lưu ý thêm rằng `EnhancedEventEmitter.emitReduce(event, data, initialValue, metadata?)` có chữ ký tham số khác với phương thức cơ sở `EventEmitter.emitReduce(event, ...args)`.

## Lịch sử sự kiện {#history}

Lịch sử sự kiện được tích hợp sẵn trong `EnhancedEventEmitter` — hãy bật tính năng này, sau đó truy vấn hoặc phát lại (replay):

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();
bus.enableHistory({ maxSize: 1_000, ttl: 60_000 });   // options: { maxSize?, ttl?, filter?, storage?, metadataOnly? }

bus.emitEnhanced('user.created', user);

await bus.getHistory({ event: /^user\./ });   // EventFilter: { event?: string (substring) | RegExp, from?, to?, tags?, correlationId? }
await bus.replay({ event: 'user.created' });
// Re-fires matching events through the bus (useful for debugging / disaster recovery)
```

Mặc định sử dụng `MemoryEventStorage` (một bộ đệm giới hạn dung lượng); bạn có thể truyền vào một `storage` tùy chỉnh triển khai giao diện `EventStorage`. Các lớp `EventHistory` / `MemoryEventStorage` cũng được xuất khẩu nếu bạn muốn tự kết nối phần lịch sử thủ công. Khi đặt `metadataOnly: true` trên `enableHistory`, thiết lập này sẽ giữ nguyên trạng thái một khi đã bật và bỏ qua payload của sự kiện khỏi các mục được lưu trữ (nếu gọi `replay()` sau đó sẽ ném lỗi `'Cannot replay metadata-only history'`). Cũng lưu ý rằng `EmitOptions.propagate`, `WildcardOptions.maxListeners`, `ListenerOptions.priority`, `ListenerOptions.circuit`, và `ErrorHandlingOptions` được khai báo trên các kiểu dữ liệu là `NOT IMPLEMENTED` trong phiên bản `v0.4.48`.

## Số liệu đo lường {#metrics}

Số liệu đo lường cũng được tích hợp sẵn trong `EnhancedEventEmitter`:

```typescript
const bus = new EnhancedEventEmitter();
bus.enableMetrics({ slowThreshold: 100, sampleRate: 1 });

// Some time later:
const m = bus.getMetrics();
// {
//   eventsEmitted, eventsFailed,
//   eventCounts:       Map<event, count>,
//   errorCounts:       Map<event, count>,
//   avgProcessingTime: Map<event, ms>,
//   slowestEvents:     Array<{ event, duration }>,
//   listenerCount:     Map<event, count>,
//   memoryUsage,
// }

bus.getMetricsSummary();   // human-readable string
```

Bao gồm số lượng theo từng sự kiện, số lượng lỗi và độ trễ. Lớp thu thập dữ liệu bên dưới được xuất khẩu dưới tên `MetricsCollector`.

## Lập lịch phát sự kiện {#scheduled-emissions}

Tính năng lập lịch được tích hợp sẵn trong `EnhancedEventEmitter` thông qua `schedule()`:

```typescript
const bus = new EnhancedEventEmitter();

// Fire once in 5 seconds:
bus.schedule('reminder.fire', { userId }, { delay: 5_000 });

// Fire at a specific time:
const id = bus.schedule('report.run', {}, { at: new Date('2026-01-01T00:00:00Z') });

// Cancel:
bus.cancelSchedule(id);
```

`ScheduleOptions` hỗ trợ `{ delay?, at?, cron?, retry? }`. Tất cả các sự kiện được lập lịch chỉ tồn tại trong bộ nhớ và sẽ bị mất khi tiến trình khởi động lại (một trường tùy chọn `persistent` chỉ tồn tại trên interface TypeScript và **chưa được triển khai**). Lưu ý rằng bộ phân tích `cron` của `EventScheduler` chỉ là một bản stub tối giản, chỉ nhận diện bốn biểu thức nguyên văn (`'* * * * *'`, `'*/5 * * * *'`, `'0 * * * *'`, `'0 0 * * *'`) và âm thầm quay về chu kỳ 1 giờ cho bất kỳ chuỗi cron nào khác — hãy dùng [`@omnitron-dev/titan-scheduler`](../titan/modules/scheduler.mdx) cho các tác vụ cron trên môi trường production. Lớp `EventScheduler` độc lập — `schedule(event, data, options, emitFn)`, `cancel(id)`, `cancelAll()` — cũng được xuất khẩu.

## Nơi sử dụng trong hệ thống {#where-its-used-in-the-stack}

| Mô-đun | Mục đích sử dụng |
| ------ | -------- |
| `titan-events` | Nền tảng của `EventsService` / `EventBusService` |
| `titan-telemetry-relay` | Bus nội bộ cho các mục telemetry (lớp con của EventEmitter) |
| Omnitron daemon | Truyền tín hiệu giữa các hệ thống con |
| `titan-pm` | Các sự kiện vòng đời tiến trình (`process:crash`, `pool:scaled`, …) |
| `titan-discovery` | Các sự kiện đăng ký node (node-registry) |

## Khi nào dùng gói này so với `titan-events` {#when-to-use-this-vs-titan-events}

| Nếu bạn… | Hãy dùng |
| ------- | --- |
| Cần một bộ phát sự kiện trong tiến trình cho một lớp / mô-đun đơn lẻ | Trực tiếp gói này |
| Cần một mô-đun tích hợp Titan với DI, xác thực schema, lưu trữ bền vững | [`titan-events`](../titan/modules/events.mdx) |
| Cần các sự kiện liên tiến trình với đảm bảo gửi ít nhất một lần (at-least-once) | [`titan-notifications`](../titan/modules/notifications.mdx) |

Gói này là **thành phần nền tảng (primitive)**; còn `titan-events` là lớp tích hợp framework xung quanh nó.

## Hiệu năng {#performance}

| Thao tác | Thời gian |
| -- | ---- |
| Một lần `emit()` đồng bộ đơn lẻ | < 1 μs (tra cứu listener dựa trên Map) |
| `emitParallel` với N handler bất đồng bộ | Phụ thuộc vào handler chậm nhất |
| `emitSerial` với N handler bất đồng bộ | Tổng thời gian các handler + chi phí phụ trội của Promise |
| Khớp ký tự đại diện (Wildcard match) | O(handlers) mỗi lần phát (duyệt tuyến tính) |
| Đăng ký / hủy đăng ký | O(1) |

## Xem thêm {#see-also}

- [titan-events](../titan/modules/events.mdx) — Mô-đun Titan được xây dựng trên gói này
- [common](./common.md) — Tiện ích cùng nhóm (`pLimit` cung cấp bộ giới hạn đồng thời)
