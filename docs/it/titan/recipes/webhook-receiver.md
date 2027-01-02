---
sidebar_position: 7
id: "it/titan/recipes/webhook-receiver"
slug: "/it/docs/titan/recipes/webhook-receiver"
title: "Ricevitore di webhook"
description: "Validare le firme, garantire l'idempotenza, instradare verso gli handler e isolare le elaborazioni downstream instabili."
locale: "it"
canonicalId: "titan/recipes/webhook-receiver"
canonicalSha256: "7c87c629cddece03"
---

# Ricevitore di webhook {#webhook-receiver}

Ricevere webhook da terze parti (Stripe, GitHub, processori di pagamento, ecc.) sembra banale — ma comporta requisiti sottili che in produzione causano problemi: verifica delle firme, protezione dai replay, idempotenza e isolamento delle elaborazioni downstream lente dalla finestra di acknowledgement.

## Struttura {#shape}

- **Verifica della firma.** Rifiuta qualsiasi richiesta non firmata dal mittente atteso — di solito tramite HMAC con un segreto condiviso.
- **Idempotenza.** I mittenti dei webhook ritentano in caso di timeout. Elabora ciascun ID evento al massimo una volta.
- **Risposta 2xx rapida.** I mittenti trattano un ack lento come un errore e ritentano. Conferma la ricezione rapidamente; elabora in modo asincrono.
- **Dead-letter in caso di errore.** Gli errori vengono salvati in modo persistente per l'ispezione o il ritentativo manuale — senza andare persi.

## Architettura {#architecture}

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

## Configurazione {#setup}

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

## Handler — verifica, deduplicazione e accodamento {#handler--verify-deduplicate-enqueue}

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

> **Verifica sempre sul corpo RAW**, prima di qualsiasi parsing JSON. La serializzazione
> JSON non è stabile a livello di byte; persino un round-trip
> `JSON.parse → JSON.stringify` può modificare un singolo byte e invalidare
> l'HMAC.

## Handler — elaborazione asincrona {#handler--async-processing}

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

## Note di integrazione tra moduli {#cross-module-wiring-notes}

| Aspetto                      | Dettaglio di integrazione                                                                           |
| ---------------------------- | --------------------------------------------------------------------------------------------------- |
| Firma sul corpo raw          | Leggi il corpo raw della richiesta *prima* del parsing JSON — `@Validate({ input: schema })` viene eseguito dopo la deserializzazione |
| TTL chiave di deduplicazione | Impostalo uguale o superiore alla finestra massima di retry del mittente (es. Stripe = 3 giorni, GitHub = 8 ore) |
| Rate limit per mittente      | Usa una chiave che includa l'ID del mittente — altrimenti un singolo mittente satura il bucket per tutti gli altri |
| Idempotenza sulle scritture  | Anche gli handler downstream dovrebbero essere idempotenti — i webhook sono at-least-once persino con la deduplicazione |
| Event bus vs coda            | `EventsService` in-process è sufficiente per un singolo pod; per scenari multi-pod usa [`titan-notifications`](../modules/notifications.mdx) su Rotif |
| DLQ                          | In modalità worker di `titan-notifications`, `NotificationWorkerService` invia l'ACK e scarta i messaggi poison dopo `maxDeliveries` (non esiste un instradamento automatico verso la DLQ su Rotif) |
| Metrica per tipo di evento   | `metrics.recordTyped('counter', 'webhook_received_total', { type: eventType, status }, 1)`         |

## Checklist per la produzione {#production-checklist}

- [ ] **Corpo raw** acquisito prima del parsing JSON — necessario per HMAC
- [ ] **Confronto della firma a tempo costante** (`timingSafeEqual`) — mai usare `===` sui segreti
- [ ] **TTL di deduplicazione** ≥ finestra massima di retry del mittente
- [ ] **La deduplicazione usa `SET NX EX`** — check-and-set atomico
- [ ] **Ack rapido** — restituisci 2xx entro il timeout del mittente (tipicamente 5-10 s)
- [ ] **Elaborazione asincrona** tramite event bus o coda — non bloccare mai l'ack
- [ ] **`@Retry` sull'handler** per i guasti transitori
- [ ] **DLQ per errori non ritentabili** — ispezionabile e rieseguibile
- [ ] **Rate limit per mittente** se ricevi eventi da molte fonti
- [ ] **Metriche su ogni fase**: ricevuto, deduplicato, accettato, elaborato, fallito
- [ ] **Test di replay in staging** — reinvia lo stesso evento e verifica che venga deduplicato

## Vedi anche {#see-also}

- [`titan-events`](../modules/events.mdx) — dispatch asincrono
- [`titan-notifications`](../modules/notifications.mdx) — per accodamento cross-pod + DLQ
- [`titan-ratelimit`](../modules/ratelimit.mdx) — throttling per mittente
- [Resilienza / Retry](../resilience/retry.md) — gestione dei guasti transitori
