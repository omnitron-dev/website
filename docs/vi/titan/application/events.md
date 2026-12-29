---
sidebar_position: 5
id: "vi/titan/application/events"
slug: "/vi/docs/titan/application/events"
title: "Sự kiện ứng dụng"
description: "Event bus của framework — những sự kiện nào được phát, nên đăng ký theo dõi gì và nên bỏ qua gì."
locale: "vi"
canonicalId: "titan/application/events"
canonicalSha256: "d561ccfb09d44367"
---

# Sự kiện ứng dụng {#application-events}

Kernel phát ra một tập hợp các sự kiện định kiểu sẵn thông qua event bus của `Application`. Hãy đăng ký lắng nghe khi bạn cần quan sát hành vi của framework hoặc đo lường runtime.

## API {#api}

```typescript
import { ApplicationEvent } from '@omnitron-dev/titan';

app.on(ApplicationEvent.Started, (data) => { /* … */ });
app.off(ApplicationEvent.Started, handler);
app.once(ApplicationEvent.Started, (data) => { /* … */ });
app.emit(ApplicationEvent.Custom, { type: 'user.created', id, email });
```

`on`, `once` và `off` được định kiểu theo các giá trị enum `ApplicationEvent` (trong khi `emit` và `emitAsync` chấp nhận `ApplicationEvent | string`). Các handler nhận `(data, meta?)` trong đó `meta` chứa metadata của sự kiện. Giá trị trả về của handler bị bỏ qua.

## Các sự kiện do framework phát {#framework-emitted-events}

| Enum                              | Giá trị chuỗi            | Payload (do kernel phát ra)                      |
| --------------------------------- | ------------------------ | ------------------------------------------------ |
| `ApplicationEvent.Starting`       | `'starting'`             | _(không có)_                                     |
| `ApplicationEvent.Started`        | `'started'`              | _(không có)_                                     |
| `ApplicationEvent.Stopping`       | `'stopping'`             | _(không có)_                                     |
| `ApplicationEvent.Stopped`        | `'stopped'`              | _(không có)_                                     |
| `ApplicationEvent.Error`          | `'error'`                | `Error` gốc (hoặc `{ error }` từ bus)            |
| `ApplicationEvent.ModuleRegistered` | `'module:registered'`  | `{ module }`                                     |
| `ApplicationEvent.ModuleStarted`  | `'module:started'`       | `{ module }`                                     |
| `ApplicationEvent.ModuleStopped`  | `'module:stopped'`       | `{ module }`                                     |
| `ApplicationEvent.ConfigChanged`  | `'config:changed'`       | `{ config }` (cấu hình lại toàn bộ) hoặc `{ key, value }` (`setConfig`) |
| `ApplicationEvent.HealthCheck`    | `'health:check'`         | _(dành riêng; bản thân kernel không tự phát ra)_ |
| `ApplicationEvent.Signal`         | `'signal'`               | `{ signal }`                                     |
| `ApplicationEvent.UncaughtException` | `'uncaughtException'` | `{ error }` (hoặc `{ error, recovered: true }`)    |
| `ApplicationEvent.UnhandledRejection` | `'unhandledRejection'` | `{ reason, promise }`                          |
| `ApplicationEvent.StateSave`      | `'state:save'`           | _(không có)_                                     |
| `ApplicationEvent.ShutdownStart`  | `'shutdown:start'`       | `{ reason, details }`                            |
| `ApplicationEvent.ShutdownComplete` | `'shutdown:complete'`  | `{ reason, success }`                            |
| `ApplicationEvent.ShutdownError`  | `'shutdown:error'`       | `{ reason, error }`                              |
| `ApplicationEvent.ShutdownTaskComplete` | `'shutdown:task:complete'` | `{ task }`                               |
| `ApplicationEvent.ShutdownTaskError` | `'shutdown:task:error'` | `{ task, error }`                               |
| `ApplicationEvent.LifecyclePhaseEvent` | `'lifecycle:phase'`   | `LifecyclePhaseEvent` (`{ phase, kind, taskName?, error?, … }`) |
| `ApplicationEvent.ProcessExit`    | `'process:exit'`         | `{ code }`                                       |
| `ApplicationEvent.Custom`         | `'custom'`               | tùy thuộc vào bên phát                           |

Toàn bộ enum được export dưới tên `ApplicationEvent` từ `@omnitron-dev/titan/application` hoặc qua root barrel.

## Handler định kiểu sẵn {#typed-handlers}

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.recordTyped('counter', 'app_shutdown_total', {
    app:     'my-api',
    reason,
    success: String(success),
  }, 1);
});
```

Kiểu dữ liệu là những gì kernel thực sự phát ra cho sự kiện đó; cấu trúc trường chi tiết có thể thay đổi giữa các phiên bản minor, vì vậy các handler đọc các trường lồng sâu nên xử lý phòng ngừa (sử dụng optional chaining).

## Sự kiện tùy chỉnh {#custom-events}

Các module có thể phát payload tùy chỉnh trên `ApplicationEvent.Custom` (hoặc ép kiểu tên sự kiện chuỗi tùy chỉnh sang `ApplicationEvent` khi đăng ký, vì `on` / `once` / `off` giới hạn kiểu tham số ở `ApplicationEvent` trong khi `emit` / `emitAsync` chấp nhận `ApplicationEvent | string`):

```typescript
app.emit(ApplicationEvent.Custom, { type: 'user.created', id, email });
app.on(ApplicationEvent.Custom, (data) => { /* … */ });

// Or with a custom string channel (requires cast on `on` in strict TS):
app.emit('user.created', { id, email });
app.on('user.created' as ApplicationEvent, (data) => { /* … */ });
```

Hãy dùng một cách chừng mực. Đối với các domain event giữa các service, hãy ưu tiên sử dụng module [`titan-events`](../modules/events) — nó cung cấp kiểm tra schema, gửi theo lịch trình và kết hợp handler có cấu trúc. Event bus của ứng dụng dành cho việc báo hiệu *ở cấp framework* và các thông báo gọn nhẹ phát sinh tức thời, không dành cho các luồng nghiệp vụ.

## Các đăng ký phổ biến {#common-subscriptions}

### Đo thời gian khởi động {#boot-timing}

`Started` không mang theo payload — hãy đọc `app.uptime` (tính bằng ms kể từ lúc bắt đầu) tại thời điểm sự kiện được phát:

```typescript
app.on(ApplicationEvent.Started, () => {
  metrics.recordTyped('histogram', 'app_boot_ms', { app: 'my-api' }, app.uptime);
});
```

### Tín hiệu sự cố {#crash-signals}

`Error` truyền `Error` gốc (event bus nội bộ tiến trình có thể bọc nó thành `{ error }` — hãy xử lý phòng ngừa):

```typescript
app.on(ApplicationEvent.Error, (data) => {
  const error = data instanceof Error ? data : (data as { error?: Error }).error;
  oncall.page({ message: 'Titan lifecycle error', error });
});
```

### Kiểm toán thay đổi cấu hình {#config-change-audit}

```typescript
app.on(ApplicationEvent.ConfigChanged, (data) => {
  // `{ config }` on a full reconfigure, `{ key, value }` on setConfig().
  audit.log('config.changed', data);
});
```

### Ghi nhận quá trình tắt ứng dụng {#shutdown-bookkeeping}

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.recordTyped('counter', 'app_shutdown_total', {
    app:     'my-api',
    reason,
    success: String(success),
  }, 1);
});
```

## Đảm bảo thứ tự sự kiện {#event-ordering-guarantees}

- Các sự kiện của framework cho cùng một giai đoạn được phát theo thứ tự phụ thuộc (giống như chính các hook).
- Các sự kiện được phát từ bên trong một handler sẽ được đưa vào hàng đợi; chúng chạy sau khi handler hiện tại trả về.
- `emit` **không** await các handler. Để phối hợp đồng bộ, hãy sử dụng các lifecycle hook thay thế.

## Các anti-pattern cần tránh {#anti-patterns}

- **Thay đổi trạng thái ứng dụng từ bên trong handler.** Handler đóng vai trò là bên quan sát (observer). Nếu bạn thấy mình đang khởi động / dừng các provider từ một handler, rất có thể thứ bạn cần là một lifecycle hook.
- **Tác vụ bất đồng bộ chạy dài trong handler.** Handler không được await. Một handler `async` thực hiện tác vụ nặng vẫn sẽ chạy, nhưng event bus sẽ không trì hoãn các sự kiện tiếp theo để chờ nó. Với tác vụ dài, hãy dùng scheduled job và kích hoạt nó từ handler.
- **Coi sự kiện người dùng như một lớp truyền tải (transport).** Event bus của ứng dụng hoạt động nội bộ trong tiến trình (in-process) và không có đảm bảo gửi thành công. Đối với các sự kiện xuyên tiến trình, hãy dùng `titan-events` qua redis hoặc module notifications.

[Định nghĩa module](../modules-system/defining-modules.md) giải thích nơi đăng ký các provider chịu trách nhiệm phát và xử lý sự kiện.
