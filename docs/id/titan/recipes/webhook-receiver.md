---
sidebar_position: 7
id: "id/titan/recipes/webhook-receiver"
slug: "/id/docs/titan/recipes/webhook-receiver"
title: "Penerima webhook"
description: "Validasi tanda tangan, terapkan idempotensi, arahkan ke handler, isolasi pekerjaan hilir yang tidak stabil."
locale: "id"
canonicalId: "titan/recipes/webhook-receiver"
canonicalSha256: "db3468cde0984ad8"
---

# Penerima webhook {#webhook-receiver}

Menerima webhook dari pihak ketiga (Stripe, GitHub, pemroses
pembayaran, dan lainnya) terlihat sepele — namun memiliki persyaratan
halus yang sering bermasalah di produksi: tanda tangan, perlindungan replay,
idempotensi, serta mengisolasi pekerjaan hilir yang lambat dari jendela
konfirmasi (acknowledgement).

## Struktur {#shape}

- **Verifikasi tanda tangan.** Tolak apa pun yang tidak ditandatangani oleh
  pengirim yang diharapkan — biasanya menggunakan HMAC dengan shared secret.
- **Idempotensi.** Pengirim webhook mencoba ulang saat timeout. Proses setiap
  ID event maksimal satu kali.
- **Respons 2xx cepat.** Pengirim menganggap konfirmasi yang lambat sebagai
  kegagalan lalu mencoba ulang. Berikan konfirmasi dengan cepat; proses secara asinkron.
- **Dead-letter saat gagal.** Kegagalan disimpan di suatu tempat untuk
  inspeksi / percobaan ulang manual — tidak hilang begitu saja.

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
      this.logger.info('webhook duplicate', { eventId, eventType });
      return { status: 'duplicate' };          // 200 — already processed
    }

    // 3. Enqueue for async processing — acknowledge fast
    await this.events.emitAsync(`webhook.${eventType}`, { eventId, body: JSON.parse(body) });

    return { status: 'accepted', eventId };
  }
}
```

> **Selalu verifikasi pada body MENTAH (RAW)**, sebelum parsing JSON apa pun.
> Serialisasi JSON tidak stabil per byte; bahkan melakukan round-trip
> `JSON.parse → JSON.stringify` dapat mengubah satu byte dan merusak
> HMAC.

## Handler — pemrosesan asinkron {#handler--async-processing}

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

## Catatan penyambungan lintas modul {#cross-module-wiring-notes}

| Aspek | Detail penyambungan |
| ------------------------ | --------------------------------------------------------------------------------------------------- |
| Tanda tangan pada body mentah | Baca body permintaan mentah *sebelum* parsing JSON — `@Validate({ input: schema })` berjalan setelah deserialisasi |
| TTL kunci deduplikasi | Samakan atau lebihkan dari jendela percobaan ulang maksimal pengirim (mis. Stripe = 3 hari, GitHub = 8 jam) |
| Batas laju per pengirim | Gunakan kunci yang menyertakan ID pengirim — jika tidak, satu pengirim akan menghabiskan kuota untuk semuanya |
| Idempotensi pada penulisan | Handler hilir juga harus idempoten — webhook bersifat at-least-once meskipun sudah dideduplikasi |
| Event bus vs antrean | `EventsService` in-process cukup untuk single-pod; untuk multi-pod gunakan [`titan-notifications`](../modules/notifications.mdx) di atas Rotif |
| DLQ | Jika menggunakan mode worker `titan-notifications`, pengiriman yang gagal otomatis diarahkan ke DLQ Rotif |
| Metrik per tipe event | `metrics.recordTyped('counter', 'webhook.received.total', { type: eventType, status }, 1)` |

## Daftar periksa produksi {#production-checklist}

- [ ] **Body mentah** diambil sebelum parsing JSON — wajib untuk HMAC
- [ ] **Perbandingan tanda tangan waktu-konstan** (`timingSafeEqual`) — jangan pernah pakai `===` untuk secret
- [ ] **TTL deduplikasi** ≥ jendela percobaan ulang maksimal pengirim
- [ ] **Deduplikasi menggunakan `SET NX EX`** — check-and-set atomik
- [ ] **Konfirmasi cepat** — kembalikan 2xx dalam batas timeout pengirim (biasanya 5-10 dtk)
- [ ] **Pemrosesan asinkron** melalui event bus atau antrean — jangan pernah memblokir konfirmasi
- [ ] **`@Retry` pada handler** untuk kegagalan sementara (transient)
- [ ] **DLQ untuk kegagalan yang tidak dapat dicoba ulang** — dapat diinspeksi, dapat diputar ulang (replayable)
- [ ] **Batas laju per pengirim** jika Anda menerima dari banyak sumber
- [ ] **Metrik di setiap langkah**: received, deduplicated, accepted, processed, failed
- [ ] **Uji replay di staging** — kirim ulang event yang sama, pastikan terdeduplikasi

## Lihat juga {#see-also}

- [`titan-events`](../modules/events.mdx) — pengiriman asinkron
- [`titan-notifications`](../modules/notifications.mdx) — untuk antrean lintas pod + DLQ
- [`titan-ratelimit`](../modules/ratelimit.mdx) — pembatasan laju (throttling) per pengirim
- [Ketahanan / Retry](../resilience/retry.md) — penanganan kegagalan sementara
