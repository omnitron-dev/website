---
sidebar_position: 5
id: "vi/titan/application/events"
slug: "/vi/docs/titan/application/events"
title: "Sự kiện Application"
description: "Event bus của framework — những sự kiện nào được phát ra, nên đăng ký lắng nghe gì và nên bỏ qua gì."
locale: "vi"
canonicalId: "titan/application/events"
canonicalSha256: "eef849f0b9763539"
---

# Sự kiện Application {#application-events}

Kernel phát ra một tập hợp các sự kiện có định kiểu thông qua event bus
của `Application`. Hãy đăng ký lắng nghe (subscribe) khi bạn cần quan sát
hành vi của framework hoặc đo đạc (instrument) runtime.

## API {#api}

```typescript
import { ApplicationEvent } from '@omnitron-dev/titan';

app.on(ApplicationEvent.Started, (data) => { /* … */ });
app.off(ApplicationEvent.Started, handler);
app.once(ApplicationEvent.Started, (data) => { /* … */ });
app.emit('user.created', { id, email });   // user events too
```

`on` nhận một giá trị enum `ApplicationEvent` có định kiểu (hoặc một chuỗi
cho các sự kiện tùy chỉnh). Các handler nhận `(data, meta?)` trong đó
`meta` chứa siêu dữ liệu của sự kiện. Giá trị trả về của handler sẽ bị bỏ qua.

## Các sự kiện do framework phát ra {#framework-emitted-events}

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
| `ApplicationEvent.HealthCheck`    | `'health:check'`         | _(dành riêng; bản thân kernel không phát ra)_    |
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
| `ApplicationEvent.Custom`         | `'custom'`               | tùy thuộc vào bên phát sự kiện                   |

Toàn bộ enum được export dưới tên `ApplicationEvent` từ
`@omnitron-dev/titan/application` hoặc thông qua root barrel.

## Handler có định kiểu {#typed-handlers}

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.counter('app.shutdown', { reason, success: String(success) }).inc();
});
```

Kiểu dữ liệu là dữ liệu thực tế mà kernel phát ra cho sự kiện đó;
cấu trúc trường chính xác có thể thay đổi giữa các phiên bản minor, vì vậy
các handler đọc các trường lồng sâu nên xử lý phòng thủ (sử dụng optional chaining).

## Sự kiện tùy chỉnh {#custom-events}

Các module có thể phát và đăng ký lắng nghe các sự kiện riêng của chúng. Tên sự kiện
là một chuỗi tự do; payload được định kiểu bởi bên phát sự kiện.

```typescript
app.emit('user.created', { id, email });

app.on('user.created', (data) => { /* … */ });
```

Hãy sử dụng một cách tiết chế. Đối với các domain event giữa các service, hãy ưu tiên
module [`titan-events`](../modules/events) — module này cung cấp kiểm tra schema,
gửi theo lịch trình và kết hợp handler có cấu trúc.
Event bus của application dành cho việc báo hiệu *ở cấp độ framework* và
các thông báo gọn nhẹ tức thời, không dành cho luồng nghiệp vụ.

## Các đăng ký lắng nghe phổ biến {#common-subscriptions}

### Đo thời gian khởi động {#boot-timing}

`Started` không mang theo payload — hãy đọc `app.uptime` (tính bằng ms kể từ lúc bắt đầu)
tại thời điểm sự kiện được phát ra:

```typescript
app.on(ApplicationEvent.Started, () => {
  metrics.histogram('app.boot.ms').observe(app.uptime);
});
```

### Tín hiệu sự cố {#crash-signals}

`Error` truyền `Error` gốc (event bus trong tiến trình có thể bọc nó thành
`{ error }` — hãy xử lý phòng thủ):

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

### Theo dõi quá trình tắt ứng dụng {#shutdown-bookkeeping}

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.counter('app.shutdown', { reason, success: String(success) }).inc();
});
```

## Đảm bảo về thứ tự sự kiện {#event-ordering-guarantees}

- Các sự kiện của framework cho cùng một giai đoạn (phase) được phát theo thứ tự phụ thuộc
  (giống như chính các hook).
- Các sự kiện được phát ra từ bên trong một handler sẽ được đưa vào hàng đợi; chúng chạy sau khi
  handler hiện tại kết thúc.
- `emit` **không** `await` các handler. Để điều phối đồng bộ,
  hãy sử dụng các lifecycle hook thay thế.

## Các phản mẫu (Anti-patterns) {#anti-patterns}

- **Thay đổi trạng thái ứng dụng từ bên trong handler.** Các handler đóng vai trò là
  bên quan sát. Nếu bạn thấy mình đang khởi động / dừng các provider
  từ một handler, rất có thể thứ bạn cần là một lifecycle hook.
- **Chạy tác vụ bất đồng bộ kéo dài trong handler.** Các handler không được
  `await`. Một `async` handler thực hiện tác vụ nặng vẫn sẽ chạy, nhưng
  event bus sẽ không trì hoãn các sự kiện tiếp theo để chờ nó. Đối với tác vụ dài,
  hãy sử dụng scheduled job và kích hoạt nó từ handler.
- **Coi sự kiện người dùng như một tầng truyền tải (transport).** Event bus của
  application hoạt động trong cùng tiến trình và không có đảm bảo gửi nhận. Đối với
  sự kiện liên tiến trình, hãy sử dụng `titan-events` qua redis hoặc
  module notifications.

[Định nghĩa module](../modules-system/defining-modules.md) giải thích nơi đăng ký các provider dùng để phát và xử lý sự kiện.
