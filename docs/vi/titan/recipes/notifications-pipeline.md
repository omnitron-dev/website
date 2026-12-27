---
sidebar_position: 5
id: "vi/titan/recipes/notifications-pipeline"
slug: "/vi/docs/titan/recipes/notifications-pipeline"
title: "Pipeline thông báo"
description: "Phân biệt việc gửi qua kênh cục bộ, worker sự kiện thông báo và outbox thư bền vững."
locale: "vi"
canonicalId: "titan/recipes/notifications-pipeline"
canonicalSha256: "2b04b38af95a3724"
---

# Pipeline thông báo {#notifications-pipeline}

Gói này cung cấp nhiều luồng thông báo với các giao ước khác nhau. Hãy chọn rõ ràng một luồng: `NotificationsService.send` có thể thực hiện gửi ngay tại phía gọi, worker sự kiện thực hiện lưu trữ và phát tín hiệu cho các bản ghi ứng dụng, còn `titan-mailer` cung cấp một worker SMTP outbox bền vững riêng biệt. Chúng không phải là các giai đoạn có thể thay thế cho nhau trong một pipeline được lắp ráp tự động.

## Cấu trúc tổng quan {#shape}

| Luồng | Đầu vào | Công việc thực hiện |
| --- | --- | --- |
| `NotificationsService.send` | Người nhận `{ id }`, payload `{ type, title, message }`, các tùy chọn gửi | Kiểm tra giới hạn tần suất/tùy chọn cá nhân/bộ định tuyến (tùy chọn), phát hành qua transport và gọi kênh cục bộ |
| `NotificationPublisher` / worker sự kiện | `NotificationEvent` kèm thông tin đích nhận, `category`, `body`, `sourceApp` | Phát hành lên stream; worker tường minh phân giải người dùng, lưu trữ và phát tín hiệu |
| Worker outbox thư | ID gửi bền vững dạng mờ (opaque) | Chiếm quyền xử lý bản ghi SQL, gửi qua MailerService, ghi nhận kết quả và thử lại |

Các template yêu cầu một lời gọi `TemplateEngine.render` tường minh. Worker sự kiện không cài đặt sẵn các nhà cung cấp SMTP, SMS hay push.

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

Luồng SMTP outbox tách biệt việc gửi khỏi các request và bảo toàn tính nguyên tử của trạng thái nghiệp vụ. Việc máy chủ SMTP chấp nhận thư và thao tác commit SQL vẫn không thể tạo thành một giao dịch phân tán duy nhất; cơ chế đảm bảo gửi được ghi nhận trong tài liệu là ít nhất một lần (at-least-once) khi phục hồi.

## `AppModule` — producer (API pod) {#appmodule--producer-api-pod}

Một module dành cho việc gửi trực tiếp trong ứng dụng (in-app):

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

Hãy sử dụng đúng ID kênh đã đăng ký là `inApp`. `defaultChannels` được khai báo trong các tùy chọn nhưng không được `send` sử dụng; hãy truyền danh sách kênh trực tiếp vào lời gọi hoặc cung cấp một bộ định tuyến. Nếu cần các consumer cho transport, hãy đăng ký chúng một cách tường minh và kiểm tra xác nhận phát hành (acknowledgement).

## Phía producer — phát ra thông báo {#producer-side--emitting-a-notification}

```typescript
import { Inject, Service } from '@omnitron-dev/titan';
import { NOTIFICATIONS_SERVICE, type NotificationsService }
  from '@omnitron-dev/titan-notifications';

@Service({ name: 'welcome-notifications' })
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

Thao tác này chờ toàn bộ luồng gửi hoàn tất, bao gồm mọi lời gọi kênh cục bộ. Hãy kiểm tra trạng thái trả về và kết quả theo từng kênh; một promise được resolve không đồng nghĩa với việc người nhận đã nhận được thông báo. Hãy đăng ký các bản triển khai email/SMS/push trước khi chọn các ID kênh đó.

## Worker pod — tiêu thụ và gửi thông báo {#worker-pod--consuming-and-delivering}

`NotificationsModule.forWorker({ targetResolver, persister, realtimeSignaler,
workerOptions })` ánh xạ các token provider của ứng dụng và đăng ký worker. Phương thức này không khởi chạy worker và cũng không cấu hình transport nhắn tin. Phía host sẽ gọi `start(rawRedis, options?)`; `stop()` chờ tối đa mười giây cho vòng lặp tiêu thụ (consume loop) và không hủy các tác vụ ứng dụng tùy ý vẫn đang chạy.

Worker kỳ vọng nhận các bản ghi `NotificationEvent` và ghi dữ liệu thông qua persister được cung cấp trước khi phát tín hiệu cho client. Nó không render template, không gọi các kênh email/SMS/push, và cũng không kích hoạt các chính sách tùy chọn cá nhân/giới hạn tần suất của dịch vụ producer.

Ngoài ra còn có một khoảng trống khi khởi động: worker tạo stream/group của riêng mình nhưng không đăng ký mẫu stream (stream pattern) vào registry mẫu đang hoạt động của Rotif. Publisher sẽ bỏ qua các mẫu không khớp và lớp bọc (wrapper) của nó cũng phớt lờ kết quả đó. Đừng coi `forWorker` kết hợp với `NotificationPublisher` là một cấu hình gửi hoàn chỉnh trên một máy chủ Redis trống. Hãy xác minh định tuyến, consumer group, bản ghi đã lưu và hành vi thử lại thông qua luồng thông thường của ứng dụng. Hiện tại gói này không cung cấp một module factory đơn lẻ nào thiết lập toàn bộ giao ước này.

## Kênh tùy chỉnh — ví dụ: email SMTP {#a-custom-channel--eg-smtp-email}

Đối với SMTP, hãy sử dụng gói [titan-mailer](../modules/mailer.mdx) có sẵn. `MailerEmailChannel` từ `@omnitron-dev/titan-mailer/notifications` chuyển đổi một `MailerService` để tương thích với registry kênh. Để gửi bền vững theo cơ chế trì hoãn, hãy dùng `MailDeliveryWorker` của gói đó cùng với outbox của ứng dụng hoặc `PostgresMailOutbox`.

Các lớp `AbstractEmailChannel`, `AbstractSMSChannel` và `AbstractPushChannel` của gói thông báo đóng vai trò là các điểm mở rộng. Các thư viện phụ thuộc tùy chọn (optional peer) không cài đặt sẵn nhà cung cấp cho SendGrid, SES, Twilio, FCM hay APNS. Một kênh tùy chỉnh phải tự quản lý việc khởi tạo transport, xử lý lỗi và tắt kết nối; chỉ riêng việc đăng ký không cung cấp giao dịch thử lại bền vững.

## Lưu ý kết nối liên module {#cross-module-wiring-notes}

| Khía cạnh | Bên sở hữu thực tế |
| --- | --- |
| Tùy chọn cá nhân và kiểm tra giới hạn tần suất | Luồng `NotificationsService.send`; các port ứng dụng của worker sự kiện cần chính sách riêng |
| Render nội dung | Bên gọi kích hoạt `TemplateEngine`; `send` nhận payload đã được render |
| Gửi qua kênh | Kênh đã đăng ký được gọi trong `send`; cần consumer/outbox riêng cho tác vụ trì hoãn |
| Khởi động/dừng worker | Host gọi các phương thức tường minh với một Redis client thuộc quyền quản lý của bên gọi |
| Kiểm tra sức khỏe (Health) | Phân giải `NOTIFICATIONS_HEALTH` và đăng ký nó với HealthService một cách tường minh |
| Các topic vòng đời | Tùy chọn `titan-events`; tách biệt với các topic transport của Rotif |
| Thử lại và DLQ | Phụ thuộc từng transport; worker sự kiện xác nhận (acknowledge) các thông điệp lỗi độc hại (poison message) sau `maxDeliveries` thay vì dùng chung chính sách DLQ của Rotif |
| Lập lịch gửi | Làm trễ việc phát hành qua transport; các kênh cục bộ trong `send` vẫn chạy ngay lập tức |

## Danh sách kiểm tra cho production {#production-checklist}

- Chọn một giao ước thông điệp duy nhất và truy vết xuyên suốt từ producer, định tuyến, consumer đến kết quả cuối cùng.
- Kiểm thử với một thực thể Redis trống để các đăng ký mẫu có sẵn từ trước không che khuất phần thiết lập bị thiếu.
- Đăng ký chính xác các ID kênh và các bản triển khai cụ thể bắt buộc.
- Giữ chính sách tùy chọn cá nhân và cơ chế thử lại bền vững tại đúng tầng trực tiếp thực hiện việc gửi.
- Thiết lập thời gian lưu giữ (retention) cho luồng đã chọn: các giá trị mặc định của worker sự kiện khác với cấu hình Rotif/DLQ thông thường.
- Theo dõi riêng biệt các kết quả đang chờ, thất bại và đã chấp nhận; không đánh đồng việc broker chấp nhận thông điệp với việc đã gửi tới hộp thư người nhận.
- Dừng tiếp nhận yêu cầu mới và xử lý hết các công việc còn tồn đọng trước khi đóng các dependency.

## Xem thêm {#see-also}

- [`titan-notifications`](../modules/notifications.mdx) — tài liệu tham chiếu đầy đủ
- [`titan-events`](../modules/events.mdx) — các sự kiện nội bộ trong tiến trình do producer phát ra
- [`titan-ratelimit`](../modules/ratelimit.mdx) — giải pháp lưu trữ thay thế cho giới hạn tần suất
- [`titan-redis`](../modules/redis.mdx) — nền tảng chạy transport của Rotif
