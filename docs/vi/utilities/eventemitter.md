---
sidebar_position: 4
id: "vi/utilities/eventemitter"
slug: "/vi/docs/utilities/eventemitter"
title: "Bộ phát sự kiện"
description: "Bộ phát sự kiện bất đồng bộ hỗ trợ các mẫu phát song song, tuần tự và tích lũy (reduce)."
locale: "vi"
canonicalId: "utilities/eventemitter"
canonicalSha256: "fffd34ced15dffa7"
---

# @omnitron-dev/eventemitter {#omnitron-dev-eventemitter}

```bash
pnpm add @omnitron-dev/eventemitter
```

Đây là một bộ phát sự kiện ưu tiên bất đồng bộ (triển khai tùy chỉnh — không
phụ thuộc vào `eventemitter3`) hoạt động trên Node, Bun và trình duyệt. Gói này
bổ sung các mẫu phát sự kiện song song/tuần tự/tích lũy (parallel/serial/reduce)
trên nền một bộ phát đồng bộ tiêu chuẩn, cùng lớp con `EnhancedEventEmitter` hỗ
trợ ký tự đại diện (wildcard), lịch sử, chỉ số đo lường và lập lịch.

Đã được kiểm chứng dựa trên `packages/eventemitter/src/`.

## Tại sao không dùng một bộ phát đồng bộ thông thường? {#why-not-just-a-plain-sync-emitter}

`EventEmitter` tích hợp sẵn của Node gọi các handler **một cách đồng bộ** theo
thứ tự đăng ký. Điều này không phù hợp cho hai trường hợp phổ biến sau:

1. **Các handler bất đồng bộ cần chạy song song** — lệnh phát đồng bộ không
   `await`; các promise bị trôi qua `.emit()`.
2. **Các handler bất đồng bộ tạo ra một kết quả dẫn xuất** — không có cơ chế
   tích hợp sẵn để thực hiện reduce.

Gói này giải quyết cả hai vấn đề. Giao diện `on` / `once` / `emit` / `off` tiêu
chuẩn vẫn được giữ nguyên; các phương thức bất đồng bộ `emit*` được bổ sung
thêm.

## Bắt đầu nhanh {#quick-start}

```typescript
import { EventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EventEmitter();

bus.on('user.created', async (user) => {
  await sendWelcomeEmail(user);
});

await bus.emitParallel('user.created', newUser);
```

> `EventEmitter` cơ sở **không** sử dụng generic theo một event map và dùng
> kiểu lỏng `(event, ...args)`. Để có các sự kiện được ánh xạ an toàn kiểu
> (`emitTyped`), ký tự đại diện, lịch sử và chỉ số đo lường, hãy sử dụng
> `EnhancedEventEmitter<TEventMap>` (bên dưới).

## Bốn mẫu phát sự kiện {#four-emission-patterns}

| Phương thức | Hành vi | Trường hợp sử dụng |
| ----------- | ------- | ------------------ |
| `emit(event, ...args)` | Đồng bộ, trả về `boolean` | Fire-and-forget, các handler đồng bộ |
| `emitParallel(event, ...args)` | Chờ tất cả handler hoàn thành đồng thời; resolve thành mảng kết quả | Các tác vụ phụ độc lập (email + log + analytics) |
| `emitSerial(event, ...args)` | Chờ từng handler một theo thứ tự đăng ký; resolve thành mảng kết quả | Các pipeline nhạy cảm về thứ tự |
| `emitReduce(event, ...args)` | Nối chuỗi các handler; mỗi handler nhận giá trị trả về của handler trước đó | Xây dựng dần kết quả qua middleware |
| `emitReduceRight(event, ...args)` | Tương tự `emitReduce` nhưng theo thứ tự ngược lại | Các pipeline kết hợp phải |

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

Giá trị khởi tạo (seed) là (các) đối số bạn truyền sau tên sự kiện; mỗi handler
nhận **giá trị trả về** của handler trước đó làm đối số của mình, theo phong
cách middleware.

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

Hữu ích để tránh tình trạng quá tải đồng loạt ở các handler truy cập tài nguyên
giới hạn (kết nối cơ sở dữ liệu, API bên thứ ba, tác vụ nặng về CPU).

## Quản lý đăng ký lắng nghe {#subscription-management}

```typescript
const unsubscribe = bus.subscribe('user.created', handler);
// later:
unsubscribe();

// Or use once:
bus.once('user.created', handleFirstOnly);
```

`subscribe()` trả về một hàm `() => void` — gọn gàng hơn `.off()` khi dọn dẹp
trong `useEffect` của React.

## Đăng ký với ký tự đại diện {#wildcard-subscriptions}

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
// history, and metrics.
await bus.emitEnhanced('user.created', user);    // matches
await bus.emitEnhanced('user.deleted', user);    // matches
await bus.emitEnhanced('order.placed', order);   // doesn't match
```

`EnhancedEventEmitter<TEventMap>` (một lớp con của `EventEmitter`) bổ sung khả
năng xử lý ký tự đại diện + không gian tên (namespace), bản đồ sự kiện có kiểu
(`onTyped`, `emitTyped`), các handler nâng cao (`onEnhanced`,
`subscribeEnhanced`), truyền phát có xác nhận (`emitAcknowledged`, chấp nhận
`DeliverySubscriptions` tĩnh hoặc hàm cung cấp lười `() => DeliverySubscriptions`
được đánh giá một lần sau khi các interceptor `before` hoàn tất, và gắn kết giao
thức truyền phát của nó với lớp sở hữu thông qua
`Symbol.for('@omnitron-dev/eventemitter/ack-owner/v2')`), gom lô
(`subscribeBatch`), interceptor (`addInterceptor`), `throttle`/`debounce`,
`dispose()`, cùng với lịch sử, chỉ số đo lường và lập lịch. Constructor của nó
nhận `{ wildcard?, delimiter?, concurrency? }` — ký tự đại diện được bật mặc
định trừ khi đặt `wildcard: false`. Dùng `**` để khớp xuyên qua nhiều cấp dấu
phân cách.

> **Quan trọng:** Việc gọi `.emit(event, ...args)` thông thường trên
> `EnhancedEventEmitter` chỉ kiểm tra throttle/debounce và ủy quyền trực tiếp
> cho `super.emit()` — nó **không bao giờ** điều phối các listener dùng ký tự
> đại diện, đính kèm `metadata`, hay ghi lại lịch sử/chỉ số đo lường. Hãy sử
> dụng `emitEnhanced()`, `emitTyped()`, hoặc `emitAcknowledged()` cho các tính
> năng đó. Ngoài ra, lưu ý rằng
> `EnhancedEventEmitter.emitReduce(event, data, initialValue, metadata?)` nhận
> chữ ký đối số khác với `EventEmitter.emitReduce(event, ...args)` của lớp cơ sở.

## Lịch sử {#history}

Lịch sử được tích hợp sẵn trong `EnhancedEventEmitter` — hãy bật lên, sau đó
truy vấn hoặc phát lại:

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();
bus.enableHistory({ maxSize: 1_000, ttl: 60_000 });   // options: { maxSize?, ttl?, filter?, storage? }

await bus.emitEnhanced('user.created', user);

await bus.getHistory({ event: 'user.*' });   // EventFilter: { event?, from?, to?, tags?, correlationId? }
await bus.replay({ event: 'user.created' });
// Re-fires matching events through the bus (useful for debugging / disaster recovery)
```

Mặc định được lưu trữ bởi `MemoryEventStorage` (một bộ đệm giới hạn kích
thước); bạn có thể truyền vào một `storage` tùy chỉnh triển khai giao diện
`EventStorage`. Các lớp `EventHistory` / `MemoryEventStorage` cũng được export
nếu bạn muốn tự kết nối thủ công.

## Chỉ số đo lường {#metrics}

Chỉ số đo lường cũng được tích hợp sẵn vào `EnhancedEventEmitter`:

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

Thống kê số lượng theo từng sự kiện, số lượng lỗi và độ trễ. Lớp thu thập nền
tảng được export dưới tên `MetricsCollector`.

## Phát sự kiện theo lịch trình {#scheduled-emissions}

Tính năng lập lịch được tích hợp vào `EnhancedEventEmitter` thông qua `schedule()`:

```typescript
const bus = new EnhancedEventEmitter();

// Fire once in 5 seconds:
bus.schedule('reminder.fire', { userId }, { delay: 5_000 });

// Fire at a specific time:
const id = bus.schedule('report.run', {}, { at: new Date('2026-01-01T00:00:00Z') });

// Cancel:
bus.cancelSchedule(id);
```

`ScheduleOptions` hỗ trợ `{ delay?, at?, cron?, retry? }`. Mọi lượt phát theo
lịch trình chỉ tồn tại trong bộ nhớ và sẽ mất khi tiến trình khởi động lại
(trường tùy chọn `persistent` chỉ tồn tại trên interface TypeScript và **không
được triển khai**). Lớp độc lập `EventScheduler` — gồm
`schedule(event, data, options, emitFn)`, `cancel(id)`, `cancelAll()` — cũng
được export.

## Nơi gói được sử dụng trong stack {#where-its-used-in-the-stack}

| Mô-đun | Mục đích sử dụng |
| ------ | ---------------- |
| `titan-events` | Nền tảng của `EventsService` / `EventBusService` |
| `titan-telemetry-relay` | Bus nội bộ cho các bản ghi telemetry (lớp con của EventEmitter) |
| Daemon Omnitron | Truyền tín hiệu giữa các hệ thống con |
| `titan-pm` | Các sự kiện vòng đời tiến trình (`process:crash`, `pool:scaled`, …) |
| `titan-discovery` | Các sự kiện sổ đăng ký node |

## Khi nào dùng gói này so với `titan-events` {#when-to-use-this-vs-titan-events}

| Nếu bạn… | Hãy dùng |
| -------- | -------- |
| Cần một bộ phát trong cùng tiến trình cho một lớp / mô-đun đơn lẻ | Trực tiếp gói này |
| Cần một mô-đun tích hợp Titan có DI, xác thực schema và lưu trữ bền vững | [`titan-events`](../titan/modules/events.mdx) |
| Cần các sự kiện liên tiến trình với đảm bảo gửi ít nhất một lần | [`titan-notifications`](../titan/modules/notifications.mdx) |

Gói này là **thành phần nguyên thủy (primitive)**; `titan-events` là lớp tích
hợp framework xoay quanh nó.

## Hiệu năng {#performance}

| Thao tác | Thời gian |
| -------- | --------- |
| Một lệnh `emit()` đồng bộ đơn lẻ | < 1 μs (tra cứu listener dựa trên Map) |
| `emitParallel` với N handler bất đồng bộ | Phụ thuộc vào handler chậm nhất |
| `emitSerial` với N handler bất đồng bộ | Tổng thời gian của tất cả handler + chi phí phụ trợ Promise |
| Khớp ký tự đại diện | O(handlers) cho mỗi lần phát (quét tuyến tính) |
| Đăng ký / hủy đăng ký | O(1) |

## Xem thêm {#see-also}

- [titan-events](../titan/modules/events.mdx) — Mô-đun Titan được xây dựng trên gói này
- [common](./common.md) — Tiện ích đồng hành (`pLimit` cung cấp bộ giới hạn đồng thời)
