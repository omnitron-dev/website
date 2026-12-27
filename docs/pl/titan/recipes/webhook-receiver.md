---
sidebar_position: 7
id: "pl/titan/recipes/webhook-receiver"
slug: "/pl/docs/titan/recipes/webhook-receiver"
title: "Odbiornik webhooków"
description: "Weryfikuj podpisy, wymuszaj idempotentność, kieruj do handlerów i izoluj niestabilne operacje podrzędne."
locale: "pl"
canonicalId: "titan/recipes/webhook-receiver"
canonicalSha256: "db3468cde0984ad8"
---

# Odbiornik webhooków {#webhook-receiver}

Odbieranie webhooków od podmiotów trzecich (Stripe, GitHub, operator
płatności itd.) wydaje się trywialne — wiąże się jednak z subtelnymi wymaganiami,
które często zawodzą na produkcji: podpisami, ochroną przed ponownym odtworzeniem (replay),
idempotentnością oraz izolacją wolnych operacji podrzędnych od okna
potwierdzenia odbioru.

## Struktura rozwiązania {#shape}

- **Weryfikacja podpisu.** Odrzucaj wszystko, co nie zostało podpisane przez
  oczekiwanego nadawcę — zazwyczaj jest to HMAC ze wspólnym sekretem.
- **Idempotentność.** Nadawcy webhooków ponawiają żądania przy przekroczeniu limitu czasu. Przetwarzaj każde
  ID zdarzenia co najwyżej raz.
- **Szybka odpowiedź 2xx.** Nadawcy traktują powolne potwierdzenie jako błąd i
  ponawiają próbę. Potwierdzaj szybko; przetwarzaj asynchronicznie.
- **Kolejka dead-letter w razie błędu.** Niepowodzenia są trwale zapisywane do
  inspekcji / ręcznego ponowienia — nie przepadają.

## Architektura {#architecture}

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

## Konfiguracja {#setup}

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

## Handler — weryfikacja, deduplikacja, kolejkowanie {#handler--verify-deduplicate-enqueue}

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

> **Zawsze weryfikuj na SUROWYM ciele żądania (raw body)**, przed jakimkolwiek parsowaniem JSON. Serializacja
> JSON nie jest stabilna co do bajtu; nawet operacja w obie strony
> `JSON.parse → JSON.stringify` potrafi zmienić pojedynczy bajt i złamać
> sumę HMAC.

## Handler — przetwarzanie asynchroniczne {#handler--async-processing}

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

## Uwagi dotyczące łączenia modułów {#cross-module-wiring-notes}

| Zagadnienie               | Szczegóły konfiguracji                                                                                                       |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Podpis na surowym body    | Odczytaj surowe ciało żądania *przed* parsowaniem JSON — `@Validate({ input: schema })` uruchamia się po deserializacji       |
| TTL klucza deduplikacji   | Dopasuj do maksymalnego okna ponowień nadawcy lub je przekrocz (np. Stripe = 3 dni, GitHub = 8 godzin)                       |
| Limit żądań na nadawcę    | Użyj klucza zawierającego ID nadawcy — w przeciwnym razie jeden nadawca wyczerpie pulę dla wszystkich pozostałych           |
| Idempotentność zapisów    | Handlery podrzędne również powinny być idempotentne — webhooki są dostarczane co najmniej raz (at-least-once) nawet z deduplikacją |
| Szyna zdarzeń vs kolejka  | Wewnątrzprocesowe `EventsService` wystarcza dla pojedynczego poda; dla wielu podów użyj [`titan-notifications`](../modules/notifications.mdx) nad Rotif |
| DLQ                       | Przy użyciu trybu workera `titan-notifications` nieudane dostarczenia automatycznie trafiają do kolejki DLQ w Rotif          |
| Metryka per typ zdarzenia | `metrics.recordTyped('counter', 'webhook.received.total', { type: eventType, status }, 1)`                                   |

## Lista kontrolna przed produkcją {#production-checklist}

- [ ] **Surowe ciało żądania** przechwycone przed parsowaniem JSON — wymagane dla HMAC
- [ ] **Porównywanie podpisu w czasie stałym** (`timingSafeEqual`) — nigdy `===` na sekretach
- [ ] **TTL deduplikacji** ≥ maksymalne okno ponowień nadawcy
- [ ] **Deduplikacja używa `SET NX EX`** — atomowa operacja check-and-set
- [ ] **Szybkie potwierdzenie (ack)** — zwracaj 2xx w ramach limitu czasu nadawcy (zazwyczaj 5–10 s)
- [ ] **Przetwarzanie asynchroniczne** przez szynę zdarzeń lub kolejkę — nigdy nie blokuj potwierdzenia
- [ ] **Dekorator `@Retry` na handlerze** dla przejściowych błędów
- [ ] **DLQ dla błędów niepodlegających ponowieniu** — z możliwością inspekcji i ponownego odtworzenia
- [ ] **Limit żądań per nadawca**, jeśli odbierasz webhooki z wielu źródeł
- [ ] **Metryki na każdym etapie**: odebrane, zdeduplikowane, zaakceptowane, przetworzone, zakończone błędem
- [ ] **Test replay na środowisku staging** — wyślij ponownie to samo zdarzenie, upewnij się, że zostało zdeduplikowane

## Zobacz także {#see-also}

- [`titan-events`](../modules/events.mdx) — asynchroniczna dystrybucja zdarzeń
- [`titan-notifications`](../modules/notifications.mdx) — kolejkowanie między podami + DLQ
- [`titan-ratelimit`](../modules/ratelimit.mdx) — ograniczanie przepustowości (throttling) per nadawca
- [Odporność / Ponawianie (Retry)](../resilience/retry.md) — obsługa błędów przejściowych
