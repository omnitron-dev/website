---
sidebar_position: 5
id: "vi/titan/recipes/notifications-pipeline"
slug: "/vi/docs/titan/recipes/notifications-pipeline"
title: "Luồng xử lý thông báo"
description: "Phân biệt phân phối qua kênh cục bộ, worker xử lý sự kiện thông báo và mail outbox bền vững."
locale: "vi"
canonicalId: "titan/recipes/notifications-pipeline"
canonicalSha256: "26b65c1f0272e43c"
---

# Luồng xử lý thông báo {#notifications-pipeline}

Gói thư viện cung cấp nhiều luồng gửi thông báo với các giao ước (contract) khác nhau. Hãy chọn một luồng một cách tường minh: `NotificationsService.send` có thể phân phối trực tiếp trong tiến trình gọi, event worker lưu trữ bền vững và phát tín hiệu cho các bản ghi ứng dụng, còn `titan-mailer` cung cấp một worker SMTP outbox bền vững riêng biệt. Đây không phải là các giai đoạn có thể hoán đổi cho nhau của một pipeline được lắp ráp tự động.

## Cấu trúc các luồng {#shape}

| Luồng | Đầu vào | Tác vụ thực hiện |
| --- | --- | --- |
| `NotificationsService.send` | Người nhận `{ id }`, payload `{ type, title, message }`, các tùy chọn gửi | Kiểm tra giới hạn tần suất/tùy chọn người dùng/router (tùy chọn), phát hành qua transport và gọi các kênh cục bộ |
| `NotificationPublisher` / event worker | `NotificationEvent` kèm thông tin đối tượng đích, `category`, `body`, `sourceApp` | Phát hành lên stream; worker tường minh sẽ phân giải người dùng, lưu trữ và phát tín hiệu |
| Mail outbox worker | ID phân phối bền vững dạng mờ (opaque) | Nhận quyền xử lý bản ghi SQL, gửi qua MailerService, ghi nhận kết quả và thử lại |

Template yêu cầu gọi tường minh `TemplateEngine.render`. Event worker không cài đặt sẵn các nhà cung cấp SMTP, SMS hay push.

## Kiến trúc {#architecture}

```mermaid
flowchart LR
  Request[Request handler] --> Send[NotificationsService.send]
  Send --> Channel[Local channel delivery]
  Send --> Bus[Transport publication]
  Business[Business transaction] --> Outbox[(Mail outbox)]
  Outbox -- opaque IDs / reconciliation --> MailWorker[MailDeliveryWorker]
  MailWorker --> SMTP[MailerService / SMTP]
  MailWorker -- committed result --> Outbox
```

Luồng SMTP outbox tách biệt việc phân phối khỏi request và bảo toàn tính nguyên tử của trạng thái nghiệp vụ. Việc SMTP chấp nhận thư và thao tác commit SQL vẫn không thể tạo thành một giao dịch phân tán duy nhất; cam kết phân phối theo tài liệu là ít nhất một lần (at-least-once) khi khôi phục sự cố.

## `AppModule` — phía producer (pod API) {#appmodule--producer-api-pod}

Một module để phân phối trực tiếp trong ứng dụng (in-app):

```typescript
import { Module } from '@omnitron-dev/titan';
import { NotificationsModule } from '@omnitron-dev/titan-notifications';

@Module({
  imports: [NotificationsModule.forRoot({
    redis: process.env.REDIS_URL,
    enableInApp: true,
    enableWebhook: false,
    rateLimiterConfig: {
      defaultLimits: { perMinute: 10, perHour: 100 },
    },
    preferenceStoreConfig: {
      defaultPreferences: { channels: { inApp: { enabled: true } } },
    },
  })],
})
export class AppModule {}
```

Sử dụng chính xác ID kênh đã đăng ký là `inApp`. `NotificationsService.send` sẽ quay về dùng `defaultChannels` khi bỏ qua `options.channels` (hoặc truyền tường minh `channels` trong lời gọi / cung cấp một router). Nếu cần các consumer cho transport, hãy đăng ký chúng một cách tường minh và xác minh phản hồi xác nhận phát hành (acknowledgement).

## Phía producer — phát thông báo {#producer-side--emitting-a-notification}

```typescript
import { Inject, Service } from '@omnitron-dev/titan';
import { NOTIFICATIONS_SERVICE, type NotificationsService }
  from '@omnitron-dev/titan-notifications';

@Service({ name: 'welcome.notifications' })
class WelcomeNotifications {
  constructor(@Inject(NOTIFICATIONS_SERVICE) private readonly notify: NotificationsService) {}

  async sendWelcome(id: string, name: string) {
    return this.notify.send(
      { id },
      { type: 'announcement', title: 'Welcome', message: `Welcome, ${name}!` },
      { channels: ['inApp'] },
    );
  }
}
```

Thao tác này chờ luồng gửi hoàn tất, bao gồm mọi lời gọi đến các kênh cục bộ. Hãy kiểm tra trạng thái trả về và kết quả theo từng kênh; một promise được giải quyết (resolved) không đồng nghĩa với việc thông báo đã đến tay người nhận. Hãy đăng ký các bản triển khai email/SMS/push trước khi chọn các ID kênh đó.

## Pod worker — tiếp nhận và phân phối {#worker-pod--consuming-and-delivering}

`NotificationsModule.forWorker({ targetResolver, persister, realtimeSignaler, workerOptions })` tạo bí danh cho các token provider của ứng dụng và đăng ký worker. Phương thức này không khởi chạy worker và cũng không cấu hình transport nhắn tin. Tiến trình host sẽ gọi `start(rawRedis, options?)`; `stop()` chờ tối đa mười giây cho vòng lặp tiếp nhận (consume loop) và không hủy các tác vụ tùy ý của ứng dụng vẫn đang chạy.

Worker kỳ vọng các bản ghi `NotificationEvent` và ghi dữ liệu thông qua persister được cung cấp trước khi phát tín hiệu cho client. Nó không render template, không gọi các kênh email/SMS/push, và cũng không kích hoạt các chính sách tùy chọn người dùng hoặc giới hạn tần suất của service phía producer.

Ngoài ra còn có một khoảng trống khi khởi động: worker tạo stream/group của riêng nó nhưng không đăng ký mẫu stream (stream pattern) vào danh sách đăng ký active-pattern của Rotif. Publisher sẽ bỏ qua các mẫu không khớp và lớp bọc (wrapper) của nó bỏ qua kết quả đó. Đừng coi sự kết hợp giữa `forWorker` và `NotificationPublisher` là một thiết lập phân phối hoàn chỉnh trên một máy chủ Redis trống. Hãy xác minh định tuyến, consumer group, bản ghi được lưu trữ và hành vi thử lại thông qua luồng thông thường của ứng dụng. Gói thư viện hiện tại chưa cung cấp một module factory đơn lẻ nào thiết lập toàn bộ giao ước này.

## Kênh tùy chỉnh — ví dụ email SMTP {#a-custom-channel--eg-smtp-email}

Đối với SMTP, hãy sử dụng gói [titan-mailer](../modules/mailer.mdx) hiện có. `MailerEmailChannel` từ `@omnitron-dev/titan-mailer/notifications` chuyển đổi `MailerService` cho phù hợp với registry kênh. Để phân phối bền vững theo cơ chế trì hoãn (deferred), hãy sử dụng `MailDeliveryWorker` của gói này cùng với outbox của ứng dụng hoặc `PostgresMailOutbox`.

Các lớp `AbstractEmailChannel`, `AbstractSMSChannel` và `AbstractPushChannel` của gói thông báo là các điểm mở rộng. Các peer dependency tùy chọn của thư viện không tự cài đặt các nhà cung cấp cho SendGrid, SES, Twilio, FCM hoặc APNS. Một kênh tùy chỉnh phải tự quản lý việc khởi tạo transport, xử lý lỗi và tắt kết nối; chỉ đăng ký kênh thôi sẽ không tự động mang lại một giao dịch thử lại bền vững.

## Lưu ý kết nối liên module {#cross-module-wiring-notes}

| Thành phần / Mối quan tâm | Bên phụ trách thực tế |
| --- | --- |
| Kiểm tra tùy chọn và giới hạn tần suất | Luồng `NotificationsService.send`; các port ứng dụng của event worker cần tự có chính sách riêng |
| Render nội dung | Bên gọi kích hoạt `TemplateEngine`; `send` nhận payload đã được render |
| Phân phối theo kênh | Kênh đã đăng ký được gọi trong `send`; cần consumer/outbox riêng cho tác vụ trì hoãn |
| Khởi động/dừng worker | Tiến trình host gọi các phương thức tường minh với một Redis client do bên gọi quản lý |
| Kiểm tra sức khỏe (Health) | Phân giải `NOTIFICATIONS_HEALTH` và đăng ký tường minh với HealthService |
| Topic vòng đời | `titan-events` tùy chọn; tách biệt với các topic transport của Rotif |
| Thử lại và DLQ | Phụ thuộc vào từng transport; event worker xác nhận (acknowledge) các thông điệp lỗi độc hại (poison message) sau `maxDeliveries` thay vì dùng chung chính sách DLQ của Rotif |
| Lên lịch gửi | `RotifTransport` trì hoãn toàn bộ quá trình điều phối (bao gồm cả các kênh cục bộ) thông qua `scheduledDelivery`; các transport không có `scheduledDelivery` sẽ từ chối các lệnh gửi hẹn giờ trong tương lai khi có kênh cục bộ được cấu hình |

## Danh sách kiểm tra cho môi trường production {#production-checklist}

- Chọn một giao ước thông điệp duy nhất và truy vết từ producer, định tuyến, consumer đến kết quả cuối cùng.
- Kiểm thử với một Redis instance trống để các đăng ký pattern có sẵn không che giấu phần thiết lập bị thiếu.
- Đăng ký chính xác các ID kênh và các bản triển khai cụ thể bắt buộc.
- Đặt chính sách tùy chọn người dùng và cơ chế thử lại bền vững tại đúng tầng thực sự thực hiện phân phối.
- Thiết lập thời gian lưu giữ (retention) cho luồng đã chọn: giá trị mặc định của event worker khác với cấu hình Rotif/DLQ thông thường.
- Theo dõi riêng biệt các kết quả đang chờ (pending), thất bại (failed) và đã chấp nhận (accepted); không đánh đồng việc broker chấp nhận với việc đã giao đến hộp thư người nhận.
- Ngừng tiếp nhận yêu cầu mới và xử lý hết các tác vụ tồn đọng trước khi đóng các dependency.

## Xem thêm {#see-also}

- [`titan-notifications`](../modules/notifications.mdx) — tài liệu tham chiếu đầy đủ
- [`titan-events`](../modules/events.mdx) — các sự kiện nội tiến trình mà producer phát ra
- [`titan-ratelimit`](../modules/ratelimit.mdx) — nền tảng lưu trữ thay thế cho giới hạn tần suất
- [`titan-redis`](../modules/redis.mdx) — nền tảng mà Rotif transport vận hành trên đó
