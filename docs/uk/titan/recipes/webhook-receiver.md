---
sidebar_position: 7
id: "uk/titan/recipes/webhook-receiver"
slug: "/uk/docs/titan/recipes/webhook-receiver"
title: "Приймач вебхуків"
description: "Перевіряйте підписи, забезпечуйте ідемпотентність, маршрутизуйте до обробників та ізолюйте нестабільну подальшу обробку."
locale: "uk"
canonicalId: "titan/recipes/webhook-receiver"
canonicalSha256: "7c87c629cddece03"
---

# Приймач вебхуків {#webhook-receiver}

Прийом вебхуків від сторонніх сервісів (Stripe, GitHub, платіжного
провайдера тощо) здається тривіальним, але має тонкі вимоги,
які дають збій у продакшені: перевірка підписів, захист від повторного відтворення,
ідемпотентність та ізоляція повільної подальшої роботи від вікна
підтвердження отримання.

## Основні вимоги {#shape}

- **Перевірка підпису.** Відхиляйте все, що не підписане
  очікуваним відправником — зазвичай це HMAC зі спільним секретом.
- **Ідемпотентність.** Відправники вебхуків повторюють запити в разі тайм-ауту. Обробляйте кожен
  ідентифікатор події щонайбільше один раз.
- **Швидка відповідь 2xx.** Відправники вважають повільне підтвердження помилкою і
  повторюють спробу. Підтверджуйте отримання швидко; обробляйте асинхронно.
- **Черга недоставлених повідомлень (DLQ) у разі збою.** Збої десь зберігаються для
  перевірки або ручного повтору — вони не губляться.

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
      this.logger.info({ eventId, eventType }, 'webhook duplicate');
      return { status: 'duplicate' };          // 200 — already processed
    }

    // 3. Enqueue for async processing — acknowledge fast
    await this.events.emitAsync(`webhook.${eventType}`, { eventId, body: JSON.parse(body) });

    return { status: 'accepted', eventId };
  }
}
```

> **Завжди перевіряйте підпис на СИРОМУ (RAW) тілі запиту**, перед будь-яким парсингом JSON. Серіалізація
> JSON не є побайтово стабільною; навіть зворотне перетворення
> `JSON.parse → JSON.stringify` може змінити один байт і зламати
> HMAC.

## Обробник — асинхронна обробка {#handler--async-processing}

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

## Нотатки щодо міжмодульної інтеграції {#cross-module-wiring-notes}

| Аспект | Деталі підключення |
| --- | --- |
| Підпис на сирому тілі | Читайте сире тіло запиту *до* парсингу JSON — `@Validate({ input: schema })` виконується після десеріалізації |
| TTL ключа дедуплікації | Має дорівнювати або перевищувати максимальне вікно повторних спроб відправника (наприклад, Stripe = 3 дні, GitHub = 8 годин) |
| Ліміт запитів на відправника | Використовуйте ключ, що містить ідентифікатор відправника — інакше один відправник вичерпає ліміт для всіх інших |
| Ідемпотентність записів | Наступні обробники також мають бути ідемпотентними — вебхуки доставляються щонайменше один раз навіть із дедуплікацією |
| Шина подій чи черга | Внутрішньопроцесний `EventsService` достатній для одного пода; для кількох подів використовуйте [`titan-notifications`](../modules/notifications.mdx) поверх Rotif |
| DLQ | У режимі воркера `titan-notifications` сервіс `NotificationWorkerService` підтверджує (ACK) і відкидає проблемні повідомлення після `maxDeliveries` (автоматичної маршрутизації DLQ у Rotif немає) |
| Метрика за типом події | `metrics.recordTyped('counter', 'webhook_received_total', { type: eventType, status }, 1)` |

## Контрольний список для продакшену {#production-checklist}

- [ ] **Сире тіло** захоплюється до парсингу JSON — обов'язково для HMAC
- [ ] **Порівняння підписів за сталий час** (`timingSafeEqual`) — ніколи не використовуйте `===` для секретів
- [ ] **TTL дедуплікації** ≥ максимального вікна повторних спроб відправника
- [ ] **Дедуплікація використовує `SET NX EX`** — атомарна перевірка і встановлення
- [ ] **Швидке підтвердження** — повертайте 2xx у межах тайм-ауту відправника (зазвичай 5–10 с)
- [ ] **Асинхронна обробка** через шину подій або чергу — ніколи не блокуйте підтвердження
- [ ] **Декоратор `@Retry` на обробнику** для тимчасових збоїв
- [ ] **DLQ для непоправних збоїв** — із можливістю інспекції та повторного відтворення
- [ ] **Ліміт запитів на кожного відправника**, якщо ви приймаєте вебхуки з багатьох джерел
- [ ] **Метрики на кожному кроці**: отримано, дедупліковано, прийнято, оброблено, збій
- [ ] **Тест повторного відтворення на staging** — повторно надішліть ту саму подію та переконайтеся, що вона дедуплікована

## Див. також {#see-also}

- [`titan-events`](../modules/events.mdx) — асинхронна диспетчеризація
- [`titan-notifications`](../modules/notifications.mdx) — для міжподових черг + DLQ
- [`titan-ratelimit`](../modules/ratelimit.mdx) — обмеження частоти запитів на відправника
- [Стійкість / Повторні спроби](../resilience/retry.md) — обробка тимчасових збоїв
