---
sidebar_position: 4
id: "vi/utilities/eventemitter"
slug: "/vi/docs/utilities/eventemitter"
title: "Bộ phát sự kiện eventemitter"
description: "Bộ phát sự kiện bất đồng bộ với các mẫu xử lý song song, tuần tự và reduce."
locale: "vi"
canonicalId: "utilities/eventemitter"
canonicalSha256: "68f3d536b02008db"
---

# @omnitron-dev/eventemitter {#omnitron-dev-eventemitter}

```bash
pnpm add @omnitron-dev/eventemitter
```

Một bộ phát sự kiện ưu tiên bất đồng bộ (tự triển khai — không phụ thuộc vào `eventemitter3`) hoạt động trên Node, Bun và trình duyệt. Bổ sung các mẫu phát sự kiện song song/tuần tự/reduce lên trên một bộ phát đồng bộ tiêu chuẩn, cùng với lớp con `EnhancedEventEmitter` hỗ trợ ký tự đại diện (wildcard), lịch sử, chỉ số đo lường và lập lịch.

Đã được kiểm chứng đối chiếu với `packages/eventemitter/src/`.

## Tại sao không chỉ dùng bộ phát đồng bộ thuần túy? {#why-not-just-a-plain-sync-emitter}

`EventEmitter` tích hợp sẵn của Node gọi các hàm xử lý một cách **đồng bộ** theo thứ tự đăng ký. Điều này không phù hợp cho hai trường hợp phổ biến:

1. **Các hàm xử lý bất đồng bộ cần chạy song song** — lệnh phát đồng bộ không `await`; các promise bị bỏ qua khi đi qua `.emit()`.
2. **Các hàm xử lý bất đồng bộ tạo ra kết quả suy diễn** — không có cơ chế tích hợp sẵn để thực hiện reduce.

Gói này giải quyết cả hai vấn đề đó. Bề mặt API chuẩn `on` / `once` / `emit` / `off` vẫn được giữ nguyên; các phương thức bất đồng bộ `emit*` được bổ sung thêm.

## Bắt đầu nhanh {#quick-start}

```typescript
import { EventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EventEmitter();

bus.on('user.created', async (user) => {
  await sendWelcomeEmail(user);
});

await bus.emitParallel('user.created', newUser);
```

> Lớp `EventEmitter` cơ sở **không** sử dụng generic theo event map và dùng kiểu dữ liệu lỏng lẻo `(event, ...args)`. Để sử dụng các sự kiện ánh xạ an toàn kiểu (`emitTyped`), ký tự đại diện, lịch sử và chỉ số đo lường, hãy dùng `EnhancedEventEmitter<TEventMap>` (bên dưới).

## Bốn mẫu phát sự kiện {#four-emission-patterns}

| Phương thức | Hành vi | Trường hợp sử dụng |
| ------ | --------- | -------- |
| `emit(event, ...args)` | Đồng bộ, trả về `boolean` | Gửi và bỏ qua (fire-and-forget), các hàm xử lý đồng bộ |
| `emitParallel(event, ...args)` | Chờ tất cả hàm xử lý chạy đồng thời; trả về một mảng kết quả | Các tác vụ phụ độc lập (email + log + analytics) |
| `emitSerial(event, ...args)` | Chờ từng hàm xử lý chạy lần lượt theo thứ tự đăng ký; trả về một mảng kết quả | Các pipeline nhạy cảm với thứ tự |
| `emitReduce(event, ...args)` | Nối chuỗi các hàm xử lý; mỗi hàm nhận giá trị trả về của hàm trước | Xây dựng kết quả từng bước qua middleware |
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

Giá trị khởi tạo (seed) là (các) tham số bạn truyền sau tên sự kiện; mỗi hàm xử lý sẽ nhận **giá trị trả về** của hàm trước đó làm tham số đầu vào. Theo phong cách middleware.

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

Hữu ích để tránh tình trạng quá tải đồng loạt khi các hàm xử lý truy cập vào tài nguyên có giới hạn (kết nối cơ sở dữ liệu, API bên thứ ba, tác vụ tiêu tốn CPU).

## Quản lý đăng ký lắng nghe {#subscription-management}

```typescript
const unsubscribe = bus.subscribe('user.created', handler);
// later:
unsubscribe();

// Or use once:
bus.once('user.created', handleFirstOnly);
```

`subscribe()` trả về một hàm `() => void` — gọn gàng hơn so với `.off()` trong phần dọn dẹp `useEffect` của React.

## Đăng ký theo ký tự đại diện {#wildcard-subscriptions}

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();   // wildcards on by default; delimiter '.'

bus.on('user.*', (data, metadata) => {
  // wildcard handlers receive (data, metadata); the matched event
  // name is in metadata.event
  console.log(`user event: ${metadata.event}`, data);
});

bus.emit('user.created', user);    // matches
bus.emit('user.deleted', user);    // matches
bus.emit('order.placed', order);   // doesn't match
```

`EnhancedEventEmitter` (một lớp con của `EventEmitter`) bổ sung tính năng xử lý ký tự đại diện + namespace, cùng với lịch sử, chỉ số đo lường và lập lịch. Hàm khởi tạo của nó nhận `{ wildcard?, delimiter?, concurrency? }` — ký tự đại diện được bật mặc định trừ khi đặt `wildcard: false`. Dùng `**` để khớp xuyên qua nhiều cấp dấu phân cách.

## Lịch sử {#history}

Lịch sử được tích hợp sẵn vào `EnhancedEventEmitter` — chỉ cần bật lên, sau đó truy vấn hoặc phát lại:

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();
bus.enableHistory({ maxSize: 1_000, ttl: 60_000 });   // options: { maxSize?, ttl?, filter?, storage? }

bus.emit('user.created', user);

await bus.getHistory({ event: 'user.*' });   // EventFilter: { event?, from?, to?, tags?, correlationId? }
await bus.replay({ event: 'user.created' });
// Re-fires matching events through the bus (useful for debugging / disaster recovery)
```

Được lưu trữ mặc định bằng `MemoryEventStorage` (một bộ đệm giới hạn kích thước); bạn có thể truyền vào một `storage` tùy chỉnh triển khai giao diện `EventStorage`. Các lớp `EventHistory` / `MemoryEventStorage` cũng được export nếu bạn muốn tự kết nối lịch sử thủ công.

## Chỉ số đo lường {#metrics}

Chỉ số đo lường cũng được tích hợp sẵn trong `EnhancedEventEmitter`:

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

Đếm số lượng theo từng sự kiện, số lượng lỗi và độ trễ. Lớp thu thập bên dưới được export với tên `MetricsCollector`.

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

`ScheduleOptions` có dạng `{ delay?, at?, cron?, retry?, persistent? }`. Lớp `EventScheduler` độc lập — `schedule(event, data, options, emitFn)`, `cancel(id)`, `cancelAll()` — cũng được export.

## Nơi được sử dụng trong stack {#where-its-used-in-the-stack}

| Mô-đun | Mục đích sử dụng |
| ------ | -------- |
| `titan-events` | Nền tảng của `EventsService` / `EventBusService` |
| `titan-telemetry-relay` | Bus nội bộ cho các bản ghi telemetry (lớp con của EventEmitter) |
| Omnitron daemon | Truyền tín hiệu giữa các hệ thống con |
| `titan-pm` | Các sự kiện vòng đời tiến trình (`process:crash`, `pool:scaled`, …) |
| `titan-discovery` | Các sự kiện đăng ký node |

## Khi nào dùng gói này so với `titan-events` {#when-to-use-this-vs-titan-events}

| Nếu bạn… | Hãy dùng |
| ------- | --- |
| Cần một bộ phát trong cùng tiến trình cho một lớp / mô-đun đơn lẻ | Trực tiếp gói này |
| Cần một mô-đun tích hợp Titan với DI, xác thực schema và lưu trữ bền vững | [`titan-events`](../titan/modules/events.mdx) |
| Cần các sự kiện liên tiến trình với cơ chế gửi ít nhất một lần (at-least-once) | [`titan-notifications`](../titan/modules/notifications.mdx) |

Gói này là **thành phần cơ sở (primitive)**; `titan-events` là lớp tích hợp framework xung quanh nó.

## Hiệu năng {#performance}

| Thao tác | Thời gian |
| -- | ---- |
| Một lần `emit()` đồng bộ | < 1 μs (tra cứu listener dựa trên Map) |
| `emitParallel` với N hàm xử lý bất đồng bộ | bị chi phối bởi hàm xử lý chậm nhất |
| `emitSerial` với N hàm xử lý bất đồng bộ | tổng thời gian của tất cả hàm xử lý + chi phí phụ trội của Promise |
| Khớp ký tự đại diện | O(handlers) mỗi lần phát (duyệt tuyến tính) |
| Đăng ký / hủy đăng ký | O(1) |

## Xem thêm {#see-also}

- [titan-events](../titan/modules/events.mdx) — Mô-đun Titan được xây dựng trên gói này
- [common](./common.md) — Tiện ích cùng nhóm (`pLimit` cung cấp cơ chế giới hạn đồng thời)
