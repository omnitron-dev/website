---
sidebar_position: 7
id: "id/titan/recipes/webhook-receiver"
slug: "/id/docs/titan/recipes/webhook-receiver"
title: "Penerima webhook"
description: "Validasi tanda tangan, terapkan idempotensi, rutekan ke handler, isolasi pekerjaan downstream yang tidak stabil."
locale: "id"
canonicalId: "titan/recipes/webhook-receiver"
canonicalSha256: "7c87c629cddece03"
---

# Penerima webhook {#webhook-receiver}

Menerima webhook dari pihak ketiga (Stripe, GitHub, pemroses pembayaran, dll.) terlihat sepele — namun memiliki persyaratan halus yang sering bermasalah di produksi: tanda tangan, perlindungan replay, idempotensi, dan mengisolasi pekerjaan downstream yang lambat dari jendela acknowledgment.

## Bentuk {#shape}

- **Verifikasi tanda tangan.** Tolak apa pun yang tidak ditandatangani oleh pengirim yang diharapkan — biasanya menggunakan HMAC dengan secret bersama.
- **Idempotensi.** Pengirim webhook melakukan percobaan ulang saat terjadi timeout. Proses setiap ID event maksimal satu kali.
- **Respons 2xx yang cepat.** Pengirim menganggap ack yang lambat sebagai kegagalan dan melakukan percobaan ulang. Berikan acknowledgment dengan cepat; proses secara asinkron.
- **Dead-letter saat gagal.** Kegagalan disimpan di suatu tempat untuk inspeksi / percobaan ulang manual — tidak hilang begitu saja.

## Arsitektur {#architecture}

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

## Penyiapan {#setup}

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

## Handler — verifikasi, deduplikasi, antrekan {#handler--verify-deduplicate-enqueue}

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

> **Selalu lakukan verifikasi pada body MENTAH (raw body)**, sebelum parsing JSON apa pun. Serialisasi JSON tidak stabil secara byte; bahkan melakukan round-trip `JSON.parse → JSON.stringify` dapat mengubah satu byte saja dan merusak HMAC.

## Handler — pemrosesan asinkron {#handler--async-processing}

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

## Catatan penghubungan lintas modul {#cross-module-wiring-notes}

| Hal yang diperhatikan     | Detail penghubungan                                                                                 |
| ------------------------- | --------------------------------------------------------------------------------------------------- |
| Tanda tangan pada raw body | Baca body permintaan mentah *sebelum* parsing JSON — `@Validate({ input: schema })` berjalan setelah deserialisasi |
| TTL kunci deduplikasi     | Samakan atau lebihkan dari jendela percobaan ulang maksimum pengirim (misalnya Stripe = 3 hari, GitHub = 8 jam) |
| Batas laju per pengirim   | Gunakan kunci yang menyertakan ID pengirim — jika tidak, satu pengirim akan memenuhi bucket untuk semua pengirim lainnya |
| Idempotensi pada penulisan | Handler downstream sebaiknya juga bersifat idempoten — webhook dikirim at-least-once meskipun sudah ada deduplikasi |
| Event bus vs antrean      | `EventsService` dalam proses sudah cukup untuk single-pod; untuk multi-pod gunakan [`titan-notifications`](../modules/notifications.mdx) di atas Rotif |
| DLQ                       | Dalam mode worker `titan-notifications`, `NotificationWorkerService` melakukan ACK dan membuang pesan bermasalah (poison message) setelah `maxDeliveries` (tidak ada perutean DLQ Rotif otomatis) |
| Metrik per jenis event    | `metrics.recordTyped('counter', 'webhook_received_total', { type: eventType, status }, 1)`         |

## Daftar periksa produksi {#production-checklist}

- [ ] **Raw body** ditangkap sebelum parse JSON — diperlukan untuk HMAC
- [ ] **Perbandingan tanda tangan waktu konstan** (`timingSafeEqual`) — jangan pernah gunakan `===` pada secret
- [ ] **TTL deduplikasi** ≥ jendela percobaan ulang maksimum pengirim
- [ ] **Deduplikasi menggunakan `SET NX EX`** — check-and-set secara atomik
- [ ] **Ack cepat** — kembalikan 2xx dalam batas timeout pengirim (biasanya 5-10 detik)
- [ ] **Pemrosesan asinkron** melalui event bus atau antrean — jangan pernah memblokir ack
- [ ] **`@Retry` pada handler** untuk kegagalan sementara
- [ ] **DLQ untuk kegagalan yang tidak dapat diulang** — dapat diinspeksi, dapat diputar ulang
- [ ] **Batas laju per pengirim** jika Anda menerima dari banyak sumber
- [ ] **Metrik pada setiap langkah**: diterima, dideduplikasi, diterima untuk diproses, diproses, gagal
- [ ] **Pengujian replay di staging** — kirim ulang event yang sama, pastikan event tersebut dideduplikasi

## Lihat juga {#see-also}

- [`titan-events`](../modules/events.mdx) — pengiriman asinkron
- [`titan-notifications`](../modules/notifications.mdx) — untuk antrean lintas pod + DLQ
- [`titan-ratelimit`](../modules/ratelimit.mdx) — pembatasan laju per pengirim
- [Ketahanan / Retry](../resilience/retry.md) — penanganan kegagalan sementara
