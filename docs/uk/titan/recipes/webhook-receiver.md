---
sidebar_position: 7
id: "uk/titan/recipes/webhook-receiver"
slug: "/uk/docs/titan/recipes/webhook-receiver"
title: "Приймач вебхуків"
description: "Перевіряйте підписи, забезпечуйте ідемпотентність, маршрутизуйте до обробників, ізолюйте нестабільну подальшу роботу."
locale: "uk"
canonicalId: "titan/recipes/webhook-receiver"
canonicalSha256: "db3468cde0984ad8"
---

# Приймач вебхуків {#webhook-receiver}

Отримання вебхуків від сторонніх сервісів (Stripe, GitHub, платіжного
провайдера тощо) здається тривіальним, але воно має неочевидні вимоги,
які дають збій у продакшені: перевірка підписів, захист від повторного
відтворення, ідемпотентність та ізоляція повільної подальшої обробки
від вікна підтвердження.

## Загальна схема {#shape}

- **Перевірка підпису.** Відхиляйте все, що не підписане очікуваним
  відправником — зазвичай це HMAC зі спільним секретом.
- **Ідемпотентність.** Відправники вебхуків повторюють запит у разі
  тайм-ауту. Обробляйте кожен ідентифікатор події щонайбільше один раз.
- **Швидка відповідь 2xx.** Відправники сприймають повільне підтвердження
  як збій і повторюють запит. Підтверджуйте швидко; обробляйте асинхронно.
- **Черга недоставлених повідомлень (DLQ) у разі збою.** Помилкові події
  зберігаються для перевірки та ручного повторного запуску, а не губляться.

## Архітектура {#architecture}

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

## Налаштування {#setup}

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

## Обробник — перевірка, дедуплікація, постановка в чергу {#handler--verify-deduplicate-enqueue}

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

> **Завжди перевіряйте підпис на СИРОМУ (RAW) тілі запиту**, до будь-якого
> парсингу JSON. Серіалізація JSON не є побайтово стабільною; навіть
> подвійне перетворення `JSON.parse → JSON.stringify` може змінити один
> байт і зламати HMAC.

## Обробник — асинхронна обробка {#handler--async-processing}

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

## Примітки щодо міжмодульної взаємодії {#cross-module-wiring-notes}

| Аспект                        | Деталі підключення                                                                                                   |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Підпис на сирому тілі         | Зчитуйте сире тіло запиту *до* парсингу JSON — `@Validate({ input: schema })` виконується після десеріалізації      |
| TTL ключа дедуплікації        | Має відповідати або перевищувати максимальне вікно повторних спроб відправника (наприклад, Stripe = 3 дні, GitHub = 8 годин) |
| Обмеження частоти на відправника | Використовуйте ключ, який містить ідентифікатор відправника — інакше один відправник вичерпає ліміт для всіх інших |
| Ідемпотентність операцій запису | Подальші обробники також мають бути ідемпотентними — вебхуки доставляються щонайменше один раз навіть із дедуплікацією |
| Шина подій чи черга           | Внутрішньопроцесний `EventsService` достатній для одного пода; для кількох подів використовуйте [`titan-notifications`](../modules/notifications.mdx) поверх Rotif |
| DLQ                           | У разі використання режиму воркера `titan-notifications` невдалі доставки автоматично спрямовуються до Rotif DLQ    |
| Метрика за типом події        | `metrics.recordTyped('counter', 'webhook.received.total', { type: eventType, status }, 1)`                           |

## Чекліст для продакшену {#production-checklist}

- [ ] **Сире тіло** захоплене до парсингу JSON — обов'язково для HMAC
- [ ] **Порівняння підпису за сталий час** (`timingSafeEqual`) — ніколи не використовуйте `===` для секретів
- [ ] **TTL дедуплікації** ≥ максимального вікна повторних спроб відправника
- [ ] **Дедуплікація використовує `SET NX EX`** — атомарна перевірка та встановлення
- [ ] **Швидке підтвердження** — повертайте 2xx у межах тайм-ауту відправника (зазвичай 5–10 с)
- [ ] **Асинхронна обробка** через шину подій або чергу — ніколи не блокуйте підтвердження
- [ ] **Обробник із `@Retry`** для тимчасових збоїв
- [ ] **DLQ для помилок, що не підлягають повтору** — з можливістю інспекції та повторного відтворення
- [ ] **Обмеження частоти на кожного відправника**, якщо ви приймаєте вебхуки з багатьох джерел
- [ ] **Метрики на кожному кроці**: отримано, дедупліковано, прийнято, оброблено, збій
- [ ] **Тест повторного відтворення на стейджингу** — надішліть ту саму подію повторно та переконайтеся, що вона дедуплікована

## Див. також {#see-also}

- [`titan-events`](../modules/events.mdx) — асинхронна диспетчеризація
- [`titan-notifications`](../modules/notifications.mdx) — для міжподових черг + DLQ
- [`titan-ratelimit`](../modules/ratelimit.mdx) — обмеження частоти запитів для кожного відправника
- [Відмовостійкість / Повторні спроби](../resilience/retry.md) — обробка тимчасових збоїв
