---
sidebar_position: 7
id: "vi/titan/recipes/webhook-receiver"
slug: "/vi/docs/titan/recipes/webhook-receiver"
title: "Bộ nhận webhook"
description: "Xác thực chữ ký, đảm bảo tính lũy đẳng (idempotency), định tuyến tới các handler và cô lập các tác vụ downstream không ổn định."
locale: "vi"
canonicalId: "titan/recipes/webhook-receiver"
canonicalSha256: "7c87c629cddece03"
---

# Bộ nhận webhook {#webhook-receiver}

Việc nhận webhook từ bên thứ ba (Stripe, GitHub, cổng thanh toán, v.v.) tưởng chừng đơn giản — nhưng lại có những yêu cầu tinh vi dễ gặp sự cố trong môi trường production: xác thực chữ ký, chống phát lại, tính lũy đẳng (idempotency) và cô lập các tác vụ downstream chậm khỏi cửa sổ xác nhận (acknowledgement window).

## Cấu trúc tổng thể {#shape}

- **Xác minh chữ ký.** Từ chối mọi yêu cầu không được ký bởi bên gửi hợp lệ — thường sử dụng HMAC với một shared secret.
- **Tính lũy đẳng (Idempotency).** Bên gửi webhook sẽ thử lại khi bị timeout. Mỗi event ID chỉ được xử lý tối đa một lần.
- **Phản hồi 2xx nhanh chóng.** Bên gửi coi việc xác nhận chậm là lỗi và sẽ thử lại. Hãy xác nhận nhanh chóng và xử lý bất đồng bộ.
- **Đưa vào dead-letter khi thất bại.** Các lỗi cần được lưu lại ở đâu đó để kiểm tra / thử lại thủ công — không để bị mất.

## Kiến trúc {#architecture}

```mermaid
flowchart LR
  Sender[Webhook sender]
  Sender -->|POST /webhooks/...| Edge[HTTP handler]
  Edge --> Verify{Signature valid?}
  Verify -- no --> R401[401]
  Verify -- yes --> Dedup{Event ID seen?}
  Dedup -- yes --> R200a[200 — already processed]
  Dedup -- no --> Mark[Mark seen<br/>Redis SETEX]
  Mark --> Enqueue[Emit event for worker]
  Enqueue --> R200b[200]
  Enqueue --> Q[(Queue / event bus)]
  Q --> Worker[Worker]
  Worker --> Handler[Domain handler]
  Worker -- failure --> DLQ[(DLQ)]
```

## Thiết lập {#setup}

```typescript
import { Module } from '@omnitron-dev/titan';
import { ConfigModule } from '@omnitron-dev/titan/module/config';
import { LoggerModule } from '@omnitron-dev/titan/module/logger';

import { TitanRedisModule } from '@omnitron-dev/titan-redis';
import { TitanRateLimitModule } from '@omnitron-dev/titan-ratelimit';
import { EventsModule } from '@omnitron-dev/titan-events';
import { TitanMetricsModule } from '@omnitron-dev/titan-metrics';

@Module({
  imports: [
    ConfigModule.forRoot({/* … */}),
    LoggerModule.forRoot({ level: 'info' }),
    TitanRedisModule.forRoot({ config: { url: env.REDIS_URL } }),
    TitanRateLimitModule.forRoot({
      enabled:         true,
      storageType:     'redis',
      strategy:        'sliding-window',
      defaultLimit:    500,
      defaultWindowMs: 60_000,
    }),
    EventsModule.forRoot({ wildcard: true, maxListeners: 50 }),
    TitanMetricsModule.forRoot({ appName: 'webhooks' }),
    WebhooksModule,                          // your handlers
  ],
})
export class AppModule {}
```

## Handler — xác minh, khử trùng lặp, đưa vào hàng đợi {#handler--verify-deduplicate-enqueue}

```typescript
import { Service, Inject } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/netron';
import { Errors } from '@omnitron-dev/titan/errors';
import { InjectRedis, type IRedisClient } from '@omnitron-dev/titan-redis';
import { RateLimit, RATE_LIMIT_SERVICE_TOKEN, type IRateLimitService } from '@omnitron-dev/titan-ratelimit';
import { EVENTS_SERVICE_TOKEN, type EventsService }
  from '@omnitron-dev/titan-events';
import { LOGGER_SERVICE_TOKEN, type ILoggerModule } from '@omnitron-dev/titan/module/logger';
import { createHmac, timingSafeEqual } from 'node:crypto';

const SIGNING_SECRET = process.env.WEBHOOK_SIGNING_SECRET!;
const DEDUP_TTL_S    = 7 * 24 * 60 * 60;     // 7 days

@Service({ name: 'webhooks' })
class WebhooksService {
  // ILoggerModule exposes create(); the child ILogger is what has
  // .info/.warn/.error.
  //
  // A GETTER, not a field initializer. `private readonly logger =
  // this.loggerModule.create(…)` looks equivalent and crashes: field
  // initializers run BEFORE constructor parameter properties are assigned, so
  // `this.loggerModule` is still undefined and construction throws
  // "Cannot read properties of undefined". A getter defers the read to first
  // use, by which time the constructor has run.
  private get logger() {
    return this.loggerModule.create('webhooks');
  }

  constructor(
    @InjectRedis() private readonly redis: IRedisClient,
    @Inject(EVENTS_SERVICE_TOKEN) private readonly events: EventsService,
    @Inject(LOGGER_SERVICE_TOKEN) private readonly loggerModule: ILoggerModule,
    // @RateLimit reads the limiter off this exact property name.
    @Inject(RATE_LIMIT_SERVICE_TOKEN) private readonly __rateLimitService__: IRateLimitService,
  ) {}

  @Public()
  @RateLimit({ limit: 1_000, windowMs: 60_000 })   // options object only; no string key
  async receive(
    body:      string,                       // raw body for signature verification
    signature: string,
    eventId:   string,
    eventType: string,
  ) {
    // 1. Verify signature — constant-time comparison
    const expected = createHmac('sha256', SIGNING_SECRET).update(body).digest('hex');
    const ok = signature.length === expected.length &&
               timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
    if (!ok) throw Errors.unauthorized('invalid webhook signature');

    // 2. Deduplicate — SETEX returns OK on first set, nil on existing key
    const key = `webhook:seen:${eventId}`;
    const wasSet = await this.redis.set(key, '1', 'EX', DEDUP_TTL_S, 'NX');
    if (wasSet === null) {
      this.logger.info({ eventId, eventType }, 'webhook duplicate');
      return { status: 'duplicate' };          // 200 — already processed
    }

    // 3. Enqueue for async processing — acknowledge fast
    await this.events.emitAsync(`webhook.${eventType}`, { eventId, body: JSON.parse(body) });

    return { status: 'accepted', eventId };
  }
}
```

> **Luôn xác minh trên phần thân RAW**, trước bất kỳ bước phân tích cú pháp JSON nào. Quá trình tuần tự hóa JSON không ổn định ở mức từng byte; ngay cả việc chuyển đổi qua lại `JSON.parse → JSON.stringify` cũng có thể làm thay đổi một byte duy nhất và làm hỏng chữ ký HMAC.

## Handler — xử lý bất đồng bộ {#handler--async-processing}

```typescript
import { Inject, Injectable } from '@omnitron-dev/titan';
import { LOGGER_TOKEN, type ILogger } from '@omnitron-dev/titan/module/logger';
import { OnEvent } from '@omnitron-dev/titan-events';
import { Retry } from '@omnitron-dev/titan/decorators';

@Injectable()
class StripePaymentHandler {
  constructor(@Inject(LOGGER_TOKEN) private readonly logger: ILogger) {}

  @OnEvent({ event: 'webhook.charge.succeeded', async: true })
  @Retry({ attempts: 3, delay: 500 })
  async onChargeSucceeded(payload: { eventId: string; body: any }) {
    try {
      await this.applyPayment(payload.body);
    } catch (e) {
      this.logger.error({ eventId: payload.eventId, error: e }, 'payment processing failed');
      throw e;
    }
  }
}
```

## Lưu ý khi kết nối liên module {#cross-module-wiring-notes}

| Vấn đề                       | Chi tiết kết nối                                                                                     |
| ---------------------------- | ---------------------------------------------------------------------------------------------------- |
| Chữ ký trên raw body         | Đọc phần thân yêu cầu thô *trước* khi phân tích JSON — `@Validate({ input: schema })` chạy sau bước giải tuần tự hóa |
| TTL của khóa khử trùng lặp   | Khớp hoặc lớn hơn cửa sổ thử lại tối đa của bên gửi (ví dụ: Stripe = 3 ngày, GitHub = 8 giờ)         |
| Giới hạn tốc độ theo bên gửi | Sử dụng khóa có chứa ID bên gửi — nếu không, một bên gửi sẽ làm cạn kiệt bucket cho tất cả các bên khác |
| Tính lũy đẳng khi ghi dữ liệu | Các handler downstream cũng nên đảm bảo tính lũy đẳng — webhook có ngữ nghĩa at-least-once ngay cả khi đã khử trùng lặp |
| Event bus so với hàng đợi    | `EventsService` trong tiến trình là đủ cho một pod đơn lẻ; với đa pod, hãy dùng [`titan-notifications`](../modules/notifications.mdx) qua Rotif |
| DLQ                          | Trong chế độ worker của `titan-notifications`, `NotificationWorkerService` sẽ ACK và loại bỏ các poison message sau `maxDeliveries` (không có định tuyến DLQ Rotif tự động) |
| Metric theo từng loại sự kiện | `metrics.recordTyped('counter', 'webhook_received_total', { type: eventType, status }, 1)`           |

## Danh sách kiểm tra cho production {#production-checklist}

- [ ] **Raw body** được thu thập trước khi parse JSON — bắt buộc đối với HMAC
- [ ] **So sánh chữ ký theo thời gian hằng số** (`timingSafeEqual`) — không bao giờ dùng `===` trên các giá trị bí mật
- [ ] **TTL khử trùng lặp** ≥ cửa sổ thử lại tối đa của bên gửi
- [ ] **Khử trùng lặp dùng `SET NX EX`** — thao tác kiểm tra và thiết lập nguyên tử (atomic check-and-set)
- [ ] **Xác nhận nhanh** — trả về 2xx trong giới hạn timeout của bên gửi (thường là 5–10 giây)
- [ ] **Xử lý bất đồng bộ** qua event bus hoặc hàng đợi — không bao giờ chặn bước xác nhận
- [ ] **Handler `@Retry`** cho các lỗi tạm thời
- [ ] **DLQ cho các lỗi không thể thử lại** — có thể kiểm tra và phát lại
- [ ] **Giới hạn tốc độ theo từng bên gửi** nếu bạn nhận webhook từ nhiều nguồn
- [ ] **Metric ở mọi bước**: đã nhận, đã khử trùng lặp, đã chấp nhận, đã xử lý, thất bại
- [ ] **Kiểm thử phát lại trên môi trường staging** — gửi lại cùng một sự kiện và xác nhận rằng nó đã được khử trùng lặp

## Xem thêm {#see-also}

- [`titan-events`](../modules/events.mdx) — điều phối bất đồng bộ
- [`titan-notifications`](../modules/notifications.mdx) — dùng cho hàng đợi đa pod + DLQ
- [`titan-ratelimit`](../modules/ratelimit.mdx) — điều tiết lưu lượng theo bên gửi
- [Khả năng phục hồi / Retry](../resilience/retry.md) — xử lý lỗi tạm thời
