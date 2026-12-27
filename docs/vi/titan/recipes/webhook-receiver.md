---
sidebar_position: 7
id: "vi/titan/recipes/webhook-receiver"
slug: "/vi/docs/titan/recipes/webhook-receiver"
title: "Bộ tiếp nhận webhook"
description: "Xác thực chữ ký, đảm bảo tính idempotency, định tuyến đến các handler và cô lập tác vụ downstream không ổn định."
locale: "vi"
canonicalId: "titan/recipes/webhook-receiver"
canonicalSha256: "db3468cde0984ad8"
---

# Bộ tiếp nhận webhook {#webhook-receiver}

Việc tiếp nhận webhook từ bên thứ ba (Stripe, GitHub, cổng thanh toán, v.v.) có vẻ đơn giản — nhưng lại ẩn chứa những yêu cầu tinh tế dễ gặp sự cố trong môi trường production: chữ ký, chống phát lại (replay protection), tính idempotency và cô lập các tác vụ downstream chậm khỏi cửa sổ xác nhận (acknowledgement window).

## Cấu trúc tổng quan {#shape}

- **Xác minh chữ ký.** Từ chối mọi yêu cầu không được ký bởi bên gửi dự kiến — thường sử dụng HMAC với shared secret.
- **Tính idempotency.** Bên gửi webhook sẽ thử lại khi bị timeout. Mỗi event ID chỉ được xử lý tối đa một lần.
- **Phản hồi 2xx nhanh chóng.** Bên gửi xem phản hồi ack chậm là lỗi và sẽ thử lại. Hãy xác nhận nhanh và xử lý bất đồng bộ.
- **Đưa vào dead-letter khi thất bại.** Các trường hợp lỗi cần được lưu trữ lại để kiểm tra / thử lại thủ công — không để thất lạc.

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
      this.logger.info('webhook duplicate', { eventId, eventType });
      return { status: 'duplicate' };          // 200 — already processed
    }

    // 3. Enqueue for async processing — acknowledge fast
    await this.events.emitAsync(`webhook.${eventType}`, { eventId, body: JSON.parse(body) });

    return { status: 'accepted', eventId };
  }
}
```

> **Luôn xác minh trên RAW body**, trước khi parse JSON. Quá trình tuần tự hóa (serialisation) JSON không bảo toàn từng byte; ngay cả việc chuyển đổi khứ hồi `JSON.parse → JSON.stringify` cũng có thể làm thay đổi một byte và khiến HMAC bị lỗi.

## Handler — xử lý bất đồng bộ {#handler--async-processing}

```typescript
import { Injectable } from '@omnitron-dev/titan';
import { OnEvent } from '@omnitron-dev/titan-events';
import { Retry } from '@omnitron-dev/titan/decorators';

@Injectable()
class StripePaymentHandler {
  @OnEvent({ event: 'webhook.charge.succeeded', async: true })
  @Retry({ attempts: 3, delay: 500 })
  async onChargeSucceeded(payload: { eventId: string; body: any }) {
    try {
      await this.applyPayment(payload.body);
    } catch (e) {
      // Failure persisted to DLQ by the metrics + logger combo
      this.logger.error('payment processing failed', { eventId: payload.eventId, error: e });
      throw e;
    }
  }
}
```

## Lưu ý kết nối liên module {#cross-module-wiring-notes}

| Vấn đề | Chi tiết kết nối |
| --- | --- |
| Chữ ký trên raw body | Đọc raw request body *trước khi* parse JSON — `@Validate({ input: schema })` chạy sau khi giải tuần tự hóa (deserialise) |
| TTL của khóa khử trùng lặp | Khớp hoặc vượt quá khoảng thời gian thử lại tối đa của bên gửi (ví dụ: Stripe = 3 ngày, GitHub = 8 giờ) |
| Giới hạn tốc độ theo bên gửi | Sử dụng khóa có chứa ID bên gửi — nếu không, một bên gửi có thể làm cạn kiệt bucket của tất cả các bên khác |
| Tính idempotency khi ghi | Các handler ở downstream cũng nên có tính idempotency — webhook hoạt động theo cơ chế ít nhất một lần (at-least-once) ngay cả khi đã khử trùng lặp |
| Event bus hay hàng đợi | `EventsService` nội bộ tiến trình là đủ cho một pod đơn lẻ; với đa pod, hãy dùng [`titan-notifications`](../modules/notifications.mdx) qua Rotif |
| DLQ | Nếu dùng chế độ worker của `titan-notifications`, các lần gửi thất bại sẽ tự động định tuyến đến Rotif DLQ |
| Metric theo từng loại sự kiện | `metrics.recordTyped('counter', 'webhook.received.total', { type: eventType, status }, 1)` |

## Danh sách kiểm tra production {#production-checklist}

- [ ] Thu thập **Raw body** trước khi parse JSON — bắt buộc cho HMAC
- [ ] **So sánh chữ ký theo thời gian hằng số** (`timingSafeEqual`) — không bao giờ dùng `===` cho secret
- [ ] **TTL khử trùng lặp** ≥ khoảng thời gian thử lại tối đa của bên gửi
- [ ] **Khử trùng lặp dùng `SET NX EX`** — thao tác kiểm tra-và-thiết-lập nguyên tử (atomic)
- [ ] **Xác nhận nhanh (Fast ack)** — trả về 2xx trong giới hạn timeout của bên gửi (thường là 5-10 giây)
- [ ] **Xử lý bất đồng bộ** qua event bus hoặc hàng đợi — không bao giờ chặn phản hồi ack
- [ ] **Handler `@Retry`** cho các lỗi tạm thời (transient failures)
- [ ] **DLQ cho các lỗi không thể thử lại** — có thể kiểm tra và phát lại (replay)
- [ ] **Giới hạn tốc độ theo từng bên gửi** nếu bạn tiếp nhận từ nhiều nguồn
- [ ] **Ghi nhận metric ở mọi bước**: đã nhận, đã khử trùng lặp, đã chấp nhận, đã xử lý, thất bại
- [ ] **Kiểm thử phát lại (replay test) trên staging** — gửi lại cùng một sự kiện và xác nhận rằng nó được khử trùng lặp

## Xem thêm {#see-also}

- [`titan-events`](../modules/events.mdx) — điều phối bất đồng bộ
- [`titan-notifications`](../modules/notifications.mdx) — dùng cho hàng đợi liên pod + DLQ
- [`titan-ratelimit`](../modules/ratelimit.mdx) — điều tiết lưu lượng theo từng bên gửi
- [Phục hồi / Thử lại](../resilience/retry.md) — xử lý lỗi tạm thời
