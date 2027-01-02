---
sidebar_position: 7
id: "tr/titan/recipes/webhook-receiver"
slug: "/tr/docs/titan/recipes/webhook-receiver"
title: "Webhook alıcısı"
description: "İmzaları doğrulayın, idempotency sağlayın, işleyicilere yönlendirin ve kararsız alt akış işlerini izole edin."
locale: "tr"
canonicalId: "titan/recipes/webhook-receiver"
canonicalSha256: "7c87c629cddece03"
---

# Webhook alıcısı {#webhook-receiver}

Üçüncü bir taraftan (Stripe, GitHub, ödeme sağlayıcısı vb.) webhook almak basit gibi görünür — ancak üretim ortamında sorun çıkaran ince gereksinimleri vardır: imzalar, tekrar saldırısı (replay) koruması, idempotency ve yavaş alt akış (downstream) işlerinin onay penceresinden izole edilmesi.

## Temel yapı {#shape}

- **İmza doğrulama.** Beklenen gönderici tarafından imzalanmamış tüm istekleri reddedin — genellikle paylaşılan bir gizli anahtar (secret) ile HMAC kullanılır.
- **Idempotency.** Webhook göndericileri zaman aşımında isteği yeniden dener. Her olay kimliğini (event ID) en fazla bir kez işleyin.
- **Hızlı 2xx yanıtı.** Göndericiler yavaş onayı (ack) başarısızlık olarak değerlendirip yeniden dener. Hızlıca onaylayın; işlemi asenkron yürütün.
- **Hata durumunda dead-letter.** Başarısız işlemler kaybolmamalı; inceleme veya manuel yeniden deneme için bir yerde kalıcı olarak saklanmalıdır.

## Mimari {#architecture}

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

## Kurulum {#setup}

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

## İşleyici — doğrulama, tekilleştirme, kuyruğa alma {#handler--verify-deduplicate-enqueue}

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

> **Her zaman HAM gövde (RAW body) üzerinden doğrulayın**, herhangi bir JSON ayrıştırmasından önce. JSON serileştirmesi bayt düzeyinde kararlı değildir; yalnızca `JSON.parse → JSON.stringify` gidiş-dönüşü bile tek bir baytı değiştirip HMAC doğrulamasını bozabilir.

## İşleyici — asenkron işleme {#handler--async-processing}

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

## Modüller arası bağlantı notları {#cross-module-wiring-notes}

| Konu | Bağlantı detayı |
| ---- | --------------- |
| Ham gövde üzerinde imza | Ham istek gövdesini JSON ayrıştırmasından *önce* okuyun — `@Validate({ input: schema })` serileştirme çözüldükten (deserialise) sonra çalışır |
| Tekilleştirme anahtarı TTL'i | Göndericinin maksimum yeniden deneme penceresiyle eşleşmeli veya onu aşmalıdır (ör. Stripe = 3 gün, GitHub = 8 saat) |
| Gönderici başına hız limiti | Gönderici kimliğini içeren bir anahtar kullanın — aksi hâlde tek bir gönderici tüm göndericiler için kotayı doldurur |
| Yazma işlemlerinde idempotency | Alt akış işleyicileri de idempotent olmalıdır — tekilleştirme olsa bile webhook'lar en az bir kez (at-least-once) teslim edilir |
| Olay veri yolu ve kuyruk karşılaştırması | Tek pod için süreç içi `EventsService` yeterlidir; çoklu pod için Rotif üzerinde [`titan-notifications`](../modules/notifications.mdx) kullanın |
| DLQ | `titan-notifications` worker modunda `NotificationWorkerService`, `maxDeliveries` sonrasında zehirli (poison) mesajları ACK ile onaylayıp düşürür (otomatik Rotif DLQ yönlendirmesi yoktur) |
| Olay türü başına metrik | `metrics.recordTyped('counter', 'webhook_received_total', { type: eventType, status }, 1)` |

## Üretim kontrol listesi {#production-checklist}

- [ ] **Ham gövde** JSON ayrıştırmasından önce yakalandı — HMAC için zorunludur
- [ ] **Sabit zamanlı imza karşılaştırması** (`timingSafeEqual`) — gizli anahtarlarda asla `===` kullanmayın
- [ ] **Tekilleştirme TTL'i** ≥ göndericinin maksimum yeniden deneme penceresi
- [ ] **Tekilleştirme `SET NX EX` kullanıyor** — atomik kontrol ve atama (check-and-set)
- [ ] **Hızlı onay (ack)** — göndericinin zaman aşımı süresi içinde (genellikle 5-10 sn) 2xx döndürün
- [ ] Olay veri yolu veya kuyruk üzerinden **asenkron işleme** — onayı (ack) asla engellemeyin
- [ ] Geçici hatalar için **işleyici `@Retry`**
- [ ] **Yeniden denenemeyen hatalar için DLQ** — incelenebilir, yeniden oynatılabilir
- [ ] Birden çok kaynaktan alım yapıyorsanız **gönderici başına hız limiti**
- [ ] **Her adımda metrikler**: alındı (received), tekilleştirildi (deduplicated), kabul edildi (accepted), işlendi (processed), başarısız oldu (failed)
- [ ] **Hazırlık (staging) ortamında tekrar testi** — aynı olayı yeniden gönderin, tekilleştirildiğini doğrulayın

## Ayrıca bakınız {#see-also}

- [`titan-events`](../modules/events.mdx) — asenkron dağıtım
- [`titan-notifications`](../modules/notifications.mdx) — pod'lar arası kuyruklama + DLQ için
- [`titan-ratelimit`](../modules/ratelimit.mdx) — gönderici başına hız sınırlama
- [Dayanıklılık / Yeniden Deneme](../resilience/retry.md) — geçici hata yönetimi
