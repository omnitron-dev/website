---
sidebar_position: 4
id: "vi/utilities/eventemitter"
slug: "/vi/docs/utilities/eventemitter"
title: "Bộ phát sự kiện (eventemitter)"
description: "Bộ phát sự kiện bất đồng bộ với các mẫu thực thi song song, tuần tự và gộp chuỗi (parallel/serial/reduce)."
locale: "vi"
canonicalId: "utilities/eventemitter"
canonicalSha256: "fd6ee606235d437f"
---

# @omnitron-dev/eventemitter {#omnitron-dev-eventemitter}

```bash
pnpm add @omnitron-dev/eventemitter
```

Một bộ phát sự kiện ưu tiên bất đồng bộ (tự triển khai tùy chỉnh — không phụ thuộc vào `eventemitter3`), hoạt động trên Node, Bun và trình duyệt. Thư viện bổ sung các mẫu phát sự kiện song song/tuần tự/reduce trên nền bộ phát đồng bộ tiêu chuẩn, cùng với lớp con `EnhancedEventEmitter` hỗ trợ ký tự đại diện (wildcard), lịch sử, chỉ số đo lường và lập lịch.

Đã được xác minh dựa trên `packages/eventemitter/src/`.

## Tại sao không dùng bộ phát đồng bộ thuần túy? {#why-not-just-a-plain-sync-emitter}

`EventEmitter` tích hợp sẵn của Node gọi các handler **một cách đồng bộ** theo thứ tự đăng ký. Cách hoạt động này không phù hợp cho hai trường hợp phổ biến:

1. **Các handler bất đồng bộ cần chạy song song** — phương thức emit đồng bộ không chờ; các Promise bị bỏ qua khi đi qua `.emit()`.
2. **Các handler bất đồng bộ tạo ra một kết quả dẫn xuất** — không có cơ chế tích hợp sẵn để gộp (reduce).

Gói thư viện này giải quyết cả hai vấn đề đó. Bề mặt API chuẩn `on` / `once` / `emit` / `off` vẫn được giữ nguyên; các phương thức bất đồng bộ `emit*` được bổ sung thêm.

## Bắt đầu nhanh {#quick-start}

```typescript
import { EventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EventEmitter();

bus.on('user.created', async (user) => {
  await sendWelcomeEmail(user);
});

await bus.emitParallel('user.created', newUser);
```

> Lớp cơ sở `EventEmitter` **không** sử dụng kiểu generic theo bảng ánh xạ sự kiện và dùng kiểu dữ liệu lỏng lẻo `(event, ...args)`. Để có sự kiện được định kiểu an toàn theo bảng ánh xạ (`emitTyped`), ký tự đại diện, lịch sử và chỉ số đo lường, hãy sử dụng `EnhancedEventEmitter<TEventMap>` (bên dưới).

## Bốn mẫu phát sự kiện {#four-emission-patterns}

| Phương thức | Hành vi | Trường hợp sử dụng |
| ------ | --------- | -------- |
| `emit(event, ...args)` | Đồng bộ, trả về `boolean` | Gửi và bỏ qua (fire-and-forget), các handler đồng bộ |
| `emitParallel(event, ...args)` | Chờ tất cả các handler chạy đồng thời; trả về một mảng kết quả | Các tác vụ phụ độc lập (email + log + phân tích) |
| `emitSerial(event, ...args)` | Chờ từng handler một theo thứ tự đăng ký; trả về một mảng kết quả | Các pipeline nhạy cảm với thứ tự thực thi |
| `emitReduce(event, ...args)` | Xâu chuỗi các handler; mỗi handler nhận giá trị trả về của handler trước đó | Xây dựng dần kết quả thông qua chuỗi middleware |
| `emitReduceRight(event, ...args)` | Tương tự `emitReduce` nhưng theo thứ tự đảo ngược | Các pipeline kết hợp từ phải sang trái |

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

Giá trị khởi tạo (seed) là (các) đối số bạn truyền vào sau tên sự kiện; mỗi handler nhận **giá trị trả về** của handler trước đó làm đối số của mình. Hoạt động theo phong cách middleware.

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

Hữu ích để tránh tình trạng quá tải đồng loạt các handler cùng truy cập vào tài nguyên có giới hạn (kết nối cơ sở dữ liệu, API bên thứ ba, tác vụ tiêu tốn CPU).

## Quản lý đăng ký lắng nghe {#subscription-management}

```typescript
const unsubscribe = bus.subscribe('user.created', handler);
// later:
unsubscribe();

// Or use once:
bus.once('user.created', handleFirstOnly);
```

`subscribe()` trả về một hàm `() => void` — gọn gàng hơn `.off()` khi dọn dẹp trong `useEffect` của React.

## Đăng ký bằng ký tự đại diện {#wildcard-subscriptions}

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

`EnhancedEventEmitter<TEventMap>` (một lớp con của `EventEmitter`) bổ sung khả năng xử lý ký tự đại diện + không gian tên, bảng ánh xạ định kiểu (`onTyped`, `emitTyped`), các handler nâng cao (`onEnhanced`, `subscribeEnhanced`), gửi sự kiện có xác nhận (`emitAcknowledged`), gom nhóm theo lô (`subscribeBatch`), bộ chặn (`addInterceptor`), `throttle`/`debounce`, `dispose()`, cùng với lịch sử, chỉ số đo lường và lập lịch. Hàm khởi tạo của nó nhận `{ wildcard?, delimiter?, concurrency? }` — ký tự đại diện được bật theo mặc định trừ khi đặt `wildcard: false`. Sử dụng `**` để khớp xuyên qua nhiều cấp dấu phân cách.

> **Quan trọng:** Khi gọi `.emit(event, ...args)` thông thường trên `EnhancedEventEmitter`, phương thức này chỉ kiểm tra throttle/debounce và ủy quyền trực tiếp cho `super.emit()` — nó **không bao giờ** điều phối đến các listener dùng ký tự đại diện, không đính kèm `metadata`, và không ghi nhận lịch sử/chỉ số đo lường. Hãy sử dụng `emitEnhanced()`, `emitTyped()`, hoặc `emitAcknowledged()` cho các tính năng đó. Cũng cần lưu ý rằng `EnhancedEventEmitter.emitReduce(event, data, initialValue, metadata?)` nhận chữ ký đối số khác với phương thức cơ sở `EventEmitter.emitReduce(event, ...args)`.

## Lịch sử {#history}

Lịch sử được tích hợp sẵn trong `EnhancedEventEmitter` — chỉ cần bật lên, sau đó truy vấn hoặc phát lại:

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();
bus.enableHistory({ maxSize: 1_000, ttl: 60_000 });   // options: { maxSize?, ttl?, filter?, storage? }

await bus.emitEnhanced('user.created', user);

await bus.getHistory({ event: 'user.*' });   // EventFilter: { event?, from?, to?, tags?, correlationId? }
await bus.replay({ event: 'user.created' });
// Re-fires matching events through the bus (useful for debugging / disaster recovery)
```

Mặc định được lưu trữ bởi `MemoryEventStorage` (một bộ đệm giới hạn dung lượng); bạn có thể truyền vào một `storage` tùy chỉnh triển khai giao diện `EventStorage`. Các lớp `EventHistory` / `MemoryEventStorage` cũng được export nếu bạn muốn tự kết nối thủ công.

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

Bao gồm số lượt theo từng sự kiện, số lượng lỗi và độ trễ. Lớp thu thập nền tảng được export với tên `MetricsCollector`.

## Phát sự kiện theo lịch {#scheduled-emissions}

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

`ScheduleOptions` hỗ trợ `{ delay?, at?, cron?, retry? }`. Tất cả các lượt phát sự kiện đã lên lịch chỉ tồn tại trong bộ nhớ và sẽ bị mất khi tiến trình khởi động lại (một trường tùy chọn `persistent` chỉ tồn tại trên interface TypeScript và **chưa được triển khai**). Lớp độc lập `EventScheduler` — gồm `schedule(event, data, options, emitFn)`, `cancel(id)`, `cancelAll()` — cũng được export.

## Nơi sử dụng trong hệ thống {#where-its-used-in-the-stack}

| Mô-đun | Mục đích sử dụng |
| ------ | -------- |
| `titan-events` | Nền tảng của `EventsService` / `EventBusService` |
| `titan-telemetry-relay` | Bus nội bộ cho các bản ghi telemetry (lớp con của EventEmitter) |
| Daemon Omnitron | Truyền tín hiệu giữa các hệ thống con |
| `titan-pm` | Các sự kiện vòng đời tiến trình (`process:crash`, `pool:scaled`, …) |
| `titan-discovery` | Các sự kiện đăng ký node |

## Khi nào dùng gói này thay vì `titan-events` {#when-to-use-this-vs-titan-events}

| Nếu bạn… | Hãy dùng |
| ------- | --- |
| Cần một bộ phát sự kiện trong cùng tiến trình cho một lớp / mô-đun đơn lẻ | Trực tiếp gói thư viện này |
| Cần một mô-đun tích hợp Titan với DI, kiểm tra schema, lưu trữ bền vững | [`titan-events`](../titan/modules/events.mdx) |
| Cần các sự kiện liên tiến trình với cơ chế đảm bảo gửi ít nhất một lần | [`titan-notifications`](../titan/modules/notifications.mdx) |

Gói thư viện này là **thành phần nguyên thủy (primitive)**; `titan-events` là lớp tích hợp framework bao bọc xung quanh nó.

## Hiệu năng {#performance}

| Thao tác | Thời gian |
| -- | ---- |
| Một lần `emit()` đồng bộ đơn lẻ | < 1 μs (tra cứu listener dựa trên Map) |
| `emitParallel` với N handler bất đồng bộ | bị chi phối bởi handler chậm nhất |
| `emitSerial` với N handler bất đồng bộ | tổng thời gian của tất cả handler + chi phí phụ trội của Promise |
| Khớp ký tự đại diện | O(handlers) cho mỗi lần phát (duyệt tuyến tính) |
| Đăng ký / hủy đăng ký | O(1) |

## Xem thêm {#see-also}

- [titan-events](../titan/modules/events.mdx) — Mô-đun Titan được xây dựng trên nền thư viện này
- [common](./common.md) — Tiện ích đồng hành (`pLimit` cung cấp cơ chế giới hạn đồng thời)
