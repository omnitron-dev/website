---
sidebar_position: 7
id: "de/titan/recipes/webhook-receiver"
slug: "/de/docs/titan/recipes/webhook-receiver"
title: "Webhook-Empfänger"
description: "Signaturen validieren, Idempotenz sicherstellen, an Handler weiterleiten und instabile Downstream-Verarbeitung isolieren."
locale: "de"
canonicalId: "titan/recipes/webhook-receiver"
canonicalSha256: "7c87c629cddece03"
---

# Webhook-Empfänger {#webhook-receiver}

Das Empfangen von Webhooks von Drittanbietern (Stripe, GitHub,
Zahlungsanbieter usw.) wirkt trivial — bringt jedoch subtile Anforderungen
mit sich, die in der Produktion schiefgehen: Signaturen, Replay-Schutz,
Idempotenz und die Isolierung langsamer Downstream-Verarbeitung vom
Bestätigungszeitfenster.

## Aufbau {#shape}

- **Signaturprüfung.** Lehnen Sie alles ab, was nicht vom erwarteten
  Absender signiert wurde — üblicherweise mittels HMAC und einem
  geteilten Geheimnis (Shared Secret).
- **Idempotenz.** Webhook-Absender wiederholen Zustellungen bei Timeouts.
  Verarbeiten Sie jede Event-ID höchstens einmal.
- **Schnelle 2xx-Antwort.** Absender werten eine langsame Bestätigung als
  Fehler und senden erneut. Bestätigen Sie schnell; verarbeiten Sie asynchron.
- **Dead-Letter-Queue bei Fehlern.** Fehlgeschlagene Events werden zur
  Analyse / manuellen Wiederholung persistent gespeichert — und gehen nicht
  verloren.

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

## Handler — Verifizieren, Deduplizieren, Einreihen {#handler--verify-deduplicate-enqueue}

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

> **Verifizieren Sie immer gegen den RAW-Body**, bevor irgendein JSON-Parsing
> stattfindet. JSON-Serialisierung ist nicht byte-stabil; selbst ein
> Roundtrip `JSON.parse → JSON.stringify` kann ein einzelnes Byte verändern
> und die HMAC-Signatur ungültig machen.

## Handler — Asynchrone Verarbeitung {#handler--async-processing}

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

## Hinweise zur modulübergreifenden Verdrahtung {#cross-module-wiring-notes}

| Aspekt                         | Verdrahtungsdetail                                                                                                                                             |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Signatur auf dem Raw-Body      | Lesen Sie den rohen Request-Body *vor* dem JSON-Parsing — `@Validate({ input: schema })` läuft erst nach der Deserialisierung                                  |
| TTL des Deduplizierungsschlüssels | Mindestens so lang wie das maximale Retry-Fenster des Absenders (z. B. Stripe = 3 Tage, GitHub = 8 Stunden)                                                   |
| Rate-Limit pro Absender        | Verwenden Sie einen Schlüssel mit der Absender-ID — sonst erschöpft ein einziger Absender das Kontingent für alle                                              |
| Idempotenz bei Schreibvorgängen | Auch Downstream-Handler sollten idempotent sein — Webhooks erfolgen trotz Deduplizierung nach At-least-once-Semantik                                           |
| Event-Bus vs. Queue            | Der prozessinterne `EventsService` reicht für Single-Pod; für Multi-Pod verwenden Sie [`titan-notifications`](../modules/notifications.mdx) über Rotif         |
| DLQ                            | Im Worker-Modus von `titan-notifications` bestätigt (`ACK`) und verwirft `NotificationWorkerService` Poison Messages nach `maxDeliveries` (es gibt kein automatisches Rotif-DLQ-Routing) |
| Metrik pro Event-Typ           | `metrics.recordTyped('counter', 'webhook_received_total', { type: eventType, status }, 1)`                                                                     |

## Checkliste für die Produktion {#production-checklist}

- [ ] **Raw-Body** vor dem JSON-Parsing erfasst — erforderlich für HMAC
- [ ] **Signaturvergleich in konstanter Zeit** (`timingSafeEqual`) — niemals `===` für Secrets
- [ ] **Deduplizierungs-TTL** ≥ maximales Retry-Fenster des Absenders
- [ ] **Deduplizierung nutzt `SET NX EX`** — atomares Check-and-Set
- [ ] **Schnelle Bestätigung** — 2xx-Antwort innerhalb des Absender-Timeouts (typischerweise 5–10 s)
- [ ] **Asynchrone Verarbeitung** über Event-Bus oder Queue — niemals die Bestätigung blockieren
- [ ] **Handler `@Retry`** für transiente Fehler
- [ ] **DLQ für nicht wiederholbare Fehler** — einsehbar, erneut abspielbar
- [ ] **Rate-Limit pro Absender**, wenn Sie Events aus vielen Quellen empfangen
- [ ] **Metriken für jeden Schritt**: empfangen, dedupliziert, akzeptiert, verarbeitet, fehlgeschlagen
- [ ] **Replay-Test im Staging** — dasselbe Event erneut senden und sicherstellen, dass es dedupliziert wird

## Siehe auch {#see-also}

- [`titan-events`](../modules/events.mdx) — asynchroner Versand
- [`titan-notifications`](../modules/notifications.mdx) — für Pod-übergreifendes Queueing + DLQ
- [`titan-ratelimit`](../modules/ratelimit.mdx) — Drosselung pro Absender
- [Resilienz / Retry](../resilience/retry.md) — Behandlung transienter Fehler
