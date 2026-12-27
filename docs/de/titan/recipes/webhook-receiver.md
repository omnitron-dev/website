---
sidebar_position: 7
id: "de/titan/recipes/webhook-receiver"
slug: "/de/docs/titan/recipes/webhook-receiver"
title: "Webhook-Empfänger"
description: "Signaturen validieren, Idempotenz sicherstellen, an Handler routen und instabile nachgelagerte Verarbeitung isolieren."
locale: "de"
canonicalId: "titan/recipes/webhook-receiver"
canonicalSha256: "db3468cde0984ad8"
---

# Webhook-Empfänger {#webhook-receiver}

Der Empfang von Webhooks von Drittanbietern (Stripe, GitHub, Zahlungsanbieter usw.) wirkt zunächst trivial — stellt in der Produktion jedoch subtile Anforderungen, die leicht fehlschlagen können: Signaturen, Replay-Schutz, Idempotenz sowie die Entkopplung langsamer nachgelagerter Verarbeitung vom Bestätigungszeitfenster.

## Aufbau {#shape}

- **Signaturprüfung.** Lehnen Sie alles ab, was nicht vom erwarteten Absender signiert wurde — üblicherweise per HMAC mit einem Shared Secret.
- **Idempotenz.** Webhook-Absender wiederholen Zustellungen bei Timeouts. Verarbeiten Sie jede Event-ID höchstens einmal.
- **Schnelle 2xx-Antwort.** Absender werten eine langsame Bestätigung als Fehler und senden erneut. Bestätigen Sie schnell und verarbeiten Sie asynchron.
- **Dead-Letter bei Fehlern.** Fehlgeschlagene Events werden zur Analyse oder für manuelle Wiederholungsversuche gespeichert — und gehen nicht verloren.

## Architektur {#architecture}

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

## Einrichtung {#setup}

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

## Handler — prüfen, deduplizieren, in die Queue stellen {#handler--verify-deduplicate-enqueue}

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

> **Prüfen Sie immer den RAW-Body**, noch vor dem JSON-Parsing. Die
> JSON-Serialisierung ist nicht byte-stabil; selbst ein Roundtrip über
> `JSON.parse → JSON.stringify` kann ein einzelnes Byte verändern und
> die HMAC-Prüfung fehlschlagen lassen.

## Handler — asynchrone Verarbeitung {#handler--async-processing}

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

## Hinweise zur modulübergreifenden Verdrahtung {#cross-module-wiring-notes}

| Aspekt                         | Detail zur Verdrahtung                                                                                                                               |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Signatur auf dem Raw-Body      | Lesen Sie den rohen Request-Body *vor* dem JSON-Parsing — `@Validate({ input: schema })` wird erst nach der Deserialisierung ausgeführt              |
| TTL für Deduplizierungs-Keys   | Mindestens so lang wie das maximale Retry-Fenster des Absenders (z. B. Stripe = 3 Tage, GitHub = 8 Stunden)                                          |
| Rate-Limit pro Absender        | Verwenden Sie einen Key mit der Absender-ID — andernfalls schöpft ein einzelner Absender das Kontingent für alle aus                                 |
| Idempotenz bei Schreibvorgängen | Nachgelagerte Handler sollten ebenfalls idempotent sein — Webhooks folgen auch mit Deduplizierung der At-least-once-Semantik                         |
| Event-Bus vs. Queue            | Für Single-Pod-Umgebungen genügt der In-Process-Service `EventsService`; verwenden Sie bei Multi-Pod [`titan-notifications`](../modules/notifications.mdx) über Rotif |
| DLQ                            | Im Worker-Modus von `titan-notifications` werden fehlgeschlagene Zustellungen automatisch in die Rotif-DLQ weitergeleitet                            |
| Metrik pro Event-Typ           | `metrics.recordTyped('counter', 'webhook.received.total', { type: eventType, status }, 1)`                                                           |

## Checkliste für die Produktion {#production-checklist}

- [ ] **Raw-Body** vor dem JSON-Parsing erfasst — erforderlich für HMAC
- [ ] **Signaturvergleich in konstanter Zeit** (`timingSafeEqual`) — niemals `===` bei Secrets verwenden
- [ ] **Dedup-TTL** ≥ maximales Retry-Fenster des Absenders
- [ ] **Deduplizierung nutzt `SET NX EX`** — atomares Check-and-Set
- [ ] **Schnelle Bestätigung** — 2xx-Antwort innerhalb des Absender-Timeouts (typischerweise 5–10 s)
- [ ] **Asynchrone Verarbeitung** über Event-Bus oder Queue — die Bestätigung niemals blockieren
- [ ] **Handler mit `@Retry`** für vorübergehende Fehler
- [ ] **DLQ für nicht wiederholbare Fehler** — einsehbar und erneut abspielbar (Replay)
- [ ] **Rate-Limit pro Absender**, wenn Sie Webhooks aus vielen Quellen empfangen
- [ ] **Metriken in jedem Schritt**: empfangen, dedupliziert, akzeptiert, verarbeitet, fehlgeschlagen
- [ ] **Replay-Test im Staging** — dasselbe Event erneut senden und sicherstellen, dass es dedupliziert wird

## Siehe auch {#see-also}

- [`titan-events`](../modules/events.mdx) — asynchrones Dispatching
- [`titan-notifications`](../modules/notifications.mdx) — für Pod-übergreifendes Queueing + DLQ
- [`titan-ratelimit`](../modules/ratelimit.mdx) — Throttling pro Absender
- [Resilienz / Retry](../resilience/retry.md) — Behandlung vorübergehender Fehler
