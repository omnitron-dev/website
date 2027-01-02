---
sidebar_position: 4
id: "vi/utilities/eventemitter"
slug: "/vi/docs/utilities/eventemitter"
title: "Bộ phát sự kiện (eventemitter)"
description: "Bộ phát sự kiện bất đồng bộ với các mẫu song song, tuần tự và rút gọn (parallel/serial/reduce)."
locale: "vi"
canonicalId: "utilities/eventemitter"
canonicalSha256: "fbf1cccd06851386"
---

# @omnitron-dev/eventemitter {#omnitron-dev-eventemitter}

```bash
pnpm add @omnitron-dev/eventemitter
```

Một bộ phát sự kiện ưu tiên bất đồng bộ (tự triển khai — không phụ thuộc vào
`eventemitter3`) hoạt động trên Node, Bun và trình duyệt. Gói này bổ sung
các mẫu phát sự kiện song song/tuần tự/rút gọn (parallel/serial/reduce)
trên nền tảng một bộ phát đồng bộ tiêu chuẩn, cùng lớp con
`EnhancedEventEmitter` hỗ trợ ký tự đại diện (wildcard), lịch sử, chỉ số
đo lường và lập lịch.

Đã được kiểm chứng đối chiếu với `packages/eventemitter/src/`.

## Tại sao không chỉ dùng bộ phát đồng bộ thông thường? {#why-not-just-a-plain-sync-emitter}

`EventEmitter` tích hợp sẵn của Node gọi các hàm xử lý **một cách đồng bộ**
theo thứ tự đăng ký. Điều này không phù hợp cho hai trường hợp phổ biến:

1. **Các hàm xử lý bất đồng bộ cần chạy song song** — lệnh emit đồng bộ
   không await; các promise bị bỏ qua sau khi gọi `.emit()`.
2. **Các hàm xử lý bất đồng bộ tạo ra kết quả dẫn xuất** — không có cách
   tích hợp sẵn để rút gọn (reduce).

Gói này giải quyết cả hai vấn đề. Giao diện `on` / `once` / `emit` /
`off` tiêu chuẩn vẫn được giữ nguyên; các phương thức bất đồng bộ `emit*`
được bổ sung thêm.

## Bắt đầu nhanh {#quick-start}

```typescript
import { EventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EventEmitter();

bus.on('user.created', async (user) => {
  await sendWelcomeEmail(user);
});

await bus.emitParallel('user.created', newUser);
```

> Lớp cơ sở `EventEmitter` **không** hỗ trợ generic theo một event map và
> sử dụng kiểu dữ liệu lỏng `(event, ...args)`. Để có các sự kiện ánh xạ
> an toàn kiểu (`emitTyped`), ký tự đại diện, lịch sử và chỉ số đo lường,
> hãy dùng `EnhancedEventEmitter<TEventMap>` (bên dưới).

## Bốn mẫu phát sự kiện {#four-emission-patterns}

| Phương thức | Hành vi | Trường hợp sử dụng |
| ----------- | ------- | ------------------ |
| `emit(event, ...args)` | Đồng bộ, trả về `boolean` | Gọi và không chờ kết quả (fire-and-forget), hàm xử lý đồng bộ |
| `emitParallel(event, ...args)` | Chờ tất cả các hàm xử lý đồng thời; trả về một mảng các kết quả | Các tác vụ phụ độc lập (email + ghi log + phân tích) |
| `emitSerial(event, ...args)` | Chờ từng hàm xử lý một theo thứ tự đăng ký; trả về một mảng các kết quả | Các pipeline nhạy cảm với thứ tự |
| `emitReduce(event, ...args)` | Nối chuỗi các hàm xử lý; mỗi hàm nhận giá trị trả về của hàm trước | Xây dựng kết quả qua chuỗi middleware |
| `emitReduceRight(event, ...args)` | Giống `emitReduce` nhưng theo thứ tự ngược lại | Các pipeline kết hợp phải |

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

Giá trị khởi tạo (seed) là các đối số bạn truyền sau tên sự kiện; mỗi
hàm xử lý nhận **giá trị trả về** của hàm trước đó làm đối số của nó.
Theo phong cách middleware.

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

Hữu ích để tránh tình trạng dồn ứ (stampeding) các hàm xử lý truy cập vào
tài nguyên giới hạn (kết nối cơ sở dữ liệu, API bên thứ ba, tác vụ nặng CPU).

## Quản lý đăng ký {#subscription-management}

```typescript
const unsubscribe = bus.subscribe('user.created', handler);
// later:
unsubscribe();

// Or use once:
bus.once('user.created', handleFirstOnly);
```

`subscribe()` trả về một hàm `() => void` — gọn gàng hơn `.off()` khi
dọn dẹp trong `useEffect` của React.

## Đăng ký theo ký tự đại diện {#wildcard-subscriptions}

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

`EnhancedEventEmitter<TEventMap>` (một lớp con của `EventEmitter`) bổ sung
xử lý ký tự đại diện + không gian tên (namespace), bản đồ định kiểu
(`onTyped`, `emitTyped`), hàm xử lý nâng cao (`onEnhanced`,
`subscribeEnhanced`), phân phối có xác nhận (`emitAcknowledged`, chấp nhận
`DeliverySubscriptions` tĩnh hoặc một hàm cung cấp lười
`() => DeliverySubscriptions` được đánh giá một lần sau khi các interceptor
`before` hoàn tất, và ràng buộc giao thức phân phối của nó với lớp sở hữu
thông qua `Symbol.for('@omnitron-dev/eventemitter/ack-owner/v2')`), xử lý
theo lô (`subscribeBatch`), các interceptor (`addInterceptor`),
`throttle`/`debounce`, `dispose()`, cùng với lịch sử, chỉ số đo lường và
lập lịch. Hàm khởi tạo của nó nhận `{ wildcard?, delimiter?, concurrency? }`
— ký tự đại diện được bật trừ khi đặt `wildcard: false`. Dùng `**` để
khớp xuyên qua các cấp dấu phân cách.

> **Quan trọng:** Gọi `.emit(event, ...args)` thông thường trên
> `EnhancedEventEmitter` chỉ kiểm tra throttle/debounce và ủy quyền trực
> tiếp cho `super.emit()` — nó **không bao giờ** điều phối các listener
> ký tự đại diện, đính kèm `metadata`, hay ghi lại lịch sử/chỉ số đo lường.
> Hãy dùng `emitEnhanced()`, `emitTyped()`, hoặc `emitAcknowledged()` cho
> các tính năng đó. Cũng lưu ý rằng
> `EnhancedEventEmitter.emitReduce(event, data, initialValue, metadata?)`
> nhận chữ ký đối số khác với `EventEmitter.emitReduce(event, ...args)`
> của lớp cơ sở.

## Lịch sử {#history}

Tính năng lịch sử được tích hợp sẵn trong `EnhancedEventEmitter` — bật nó
lên, sau đó truy vấn hoặc phát lại:

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();
bus.enableHistory({ maxSize: 1_000, ttl: 60_000 });   // options: { maxSize?, ttl?, filter?, storage?, metadataOnly? }

bus.emitEnhanced('user.created', user);

await bus.getHistory({ event: 'user.*' });   // EventFilter: { event?, from?, to?, tags?, correlationId? }
await bus.replay({ event: 'user.created' });
// Re-fires matching events through the bus (useful for debugging / disaster recovery)
```

Mặc định sử dụng `MemoryEventStorage` (một bộ đệm giới hạn dung lượng);
truyền một `storage` tùy chỉnh triển khai giao diện `EventStorage`. Các lớp
`EventHistory` / `MemoryEventStorage` cũng được export nếu bạn muốn tự
tích hợp thủ công. Việc đặt `metadataOnly: true` trên `enableHistory` sẽ có
hiệu lực cố định (sticky) sau khi bật và lược bỏ payload sự kiện khỏi các
mục được lưu (gọi `replay()` sau đó sẽ ném lỗi
`'Cannot replay metadata-only history'`). Cũng lưu ý rằng
`EmitOptions.propagate`, `WildcardOptions.maxListeners`,
`ListenerOptions.priority`, `ListenerOptions.circuitBreaker`, và
`ErrorHandlingOptions` được khai báo trên các kiểu dữ liệu là
`NOT IMPLEMENTED` trong phiên bản `v0.4.47`.

## Chỉ số đo lường {#metrics}

Các chỉ số đo lường cũng được tích hợp sẵn trong `EnhancedEventEmitter`:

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

Thống kê số lượng theo từng sự kiện, số lỗi, độ trễ. Lớp thu thập bên dưới
được export dưới tên `MetricsCollector`.

## Phát sự kiện theo lịch trình {#scheduled-emissions}

Tính năng lập lịch được tích hợp sẵn trong `EnhancedEventEmitter` qua
`schedule()`:

```typescript
const bus = new EnhancedEventEmitter();

// Fire once in 5 seconds:
bus.schedule('reminder.fire', { userId }, { delay: 5_000 });

// Fire at a specific time:
const id = bus.schedule('report.run', {}, { at: new Date('2026-01-01T00:00:00Z') });

// Cancel:
bus.cancelSchedule(id);
```

`ScheduleOptions` hỗ trợ `{ delay?, at?, cron?, retry? }`. Mọi lượt phát
sự kiện theo lịch chỉ tồn tại trong bộ nhớ và sẽ bị mất khi tiến trình
khởi động lại (trường tùy chọn `persistent` chỉ tồn tại trên interface
TypeScript và **chưa được triển khai**). Lưu ý rằng trình phân tích `cron`
của `EventScheduler` chỉ là một bản sơ khai tối giản (stub) chỉ nhận diện
bốn biểu thức nguyên văn (`'* * * * *'`, `'*/5 * * * *'`, `'0 * * * *'`,
`'0 0 * * *'`) và âm thầm quay về chu kỳ 1 giờ cho bất kỳ chuỗi cron nào
khác — hãy dùng [`@omnitron-dev/titan-scheduler`](../titan/modules/scheduler.mdx)
cho các tác vụ cron ở môi trường production. Lớp `EventScheduler` độc lập —
`schedule(event, data, options, emitFn)`, `cancel(id)`, `cancelAll()` —
cũng được export.

## Nơi sử dụng trong stack {#where-its-used-in-the-stack}

| Mô-đun | Mục đích sử dụng |
| ------ | ---------------- |
| `titan-events` | Nền tảng của `EventsService` / `EventBusService` |
| `titan-telemetry-relay` | Bus nội bộ cho các mục telemetry (lớp con của EventEmitter) |
| Omnitron daemon | Truyền tín hiệu giữa các hệ thống con |
| `titan-pm` | Các sự kiện vòng đời tiến trình (`process:crash`, `pool:scaled`, …) |
| `titan-discovery` | Các sự kiện đăng ký node (node-registry) |

## Khi nào dùng gói này so với `titan-events` {#when-to-use-this-vs-titan-events}

| Nếu bạn… | Hãy dùng |
| -------- | -------- |
| Cần một bộ phát trong tiến trình (in-process) ở một lớp / mô-đun đơn lẻ | Trực tiếp gói này |
| Cần một mô-đun tích hợp Titan với DI, kiểm tra schema và lưu trữ bền vững | [`titan-events`](../titan/modules/events.mdx) |
| Cần sự kiện liên tiến trình với đảm bảo phân phối ít nhất một lần (at-least-once) | [`titan-notifications`](../titan/modules/notifications.mdx) |

Gói này là **thành phần nguyên thủy (primitive)**; `titan-events` là lớp
tích hợp framework bao quanh nó.

## Hiệu năng {#performance}

| Thao tác | Thời gian |
| -------- | --------- |
| Một lệnh `emit()` đồng bộ đơn lẻ | < 1 μs (tra cứu listener dựa trên Map) |
| `emitParallel` với N hàm xử lý bất đồng bộ | bị chi phối bởi hàm xử lý chậm nhất |
| `emitSerial` với N hàm xử lý bất đồng bộ | tổng thời gian của tất cả hàm xử lý + chi phí Promise |
| Khớp ký tự đại diện | O(handlers) mỗi lần phát (quét tuyến tính) |
| Đăng ký / hủy đăng ký | O(1) |

## Xem thêm {#see-also}

- [titan-events](../titan/modules/events.mdx) — Mô-đun Titan được xây dựng trên gói này
- [common](./common.md) — Tiện ích anh em (`pLimit` cung cấp bộ giới hạn đồng thời)
