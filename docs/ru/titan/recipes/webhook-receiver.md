---
sidebar_position: 7
id: "ru/titan/recipes/webhook-receiver"
slug: "/ru/docs/titan/recipes/webhook-receiver"
title: "Приёмник вебхуков"
description: "Проверка подписей, обеспечение идемпотентности, маршрутизация в обработчики и изоляция нестабильной последующей обработки."
locale: "ru"
canonicalId: "titan/recipes/webhook-receiver"
canonicalSha256: "7c87c629cddece03"
---

# Приёмник вебхуков {#webhook-receiver}

Приём вебхуков от сторонних сервисов (Stripe, GitHub, платёжных
шлюзов и т. д.) кажется тривиальной задачей, однако в продакшене
здесь легко допустить ошибки: проверка подписей, защита от
повторного воспроизведения, идемпотентность и изоляция медленной
последующей обработки от окна подтверждения получения.

## Общая схема {#shape}

- **Проверка подписи.** Отклоняйте любые запросы, не подписанные
  ожидаемым отправителем — обычно с помощью HMAC и общего секрета.
- **Идемпотентность.** Отправители вебхуков повторяют запрос при
  таймауте. Обрабатывайте каждый идентификатор события не более
  одного раза.
- **Быстрый ответ 2xx.** Отправители считают медленное подтверждение
  сбоем и повторяют отправку. Подтверждайте получение быстро, а
  обработку выполняйте асинхронно.
- **Очередь доставленных с ошибкой сообщений (DLQ).** Сбойные
  события сохраняются для анализа и ручного повторного запуска, а не
  теряются.

## Архитектура {#architecture}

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

## Настройка {#setup}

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

## Обработчик — проверка, дедупликация, постановка в очередь {#handler--verify-deduplicate-enqueue}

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

> **Всегда проверяйте подпись по СЫРОМУ телу запроса (raw body)**, до
> любого разбора JSON. Сериализация JSON не гарантирует побайтовой
> стабильности; даже последовательный вызов
> `JSON.parse → JSON.stringify` может изменить один байт и сломать
> проверку HMAC.

## Обработчик — асинхронная обработка {#handler--async-processing}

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

## Замечания по межмодульному связыванию {#cross-module-wiring-notes}

| Задача                             | Детали связывания                                                                                                                                                                                        |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Подпись по сырому телу запроса     | Читайте сырое тело запроса *до* разбора JSON — `@Validate({ input: schema })` выполняется после десериализации                                                                                           |
| TTL ключа дедупликации             | Задавайте не меньше максимального окна повторов отправителя (например, Stripe = 3 дня, GitHub = 8 часов)                                                                                                 |
| Ограничение частоты на отправителя | Включайте идентификатор отправителя в ключ — иначе один отправитель исчерпает лимит для всех остальных                                                                                                   |
| Идемпотентность при записи         | Последующие обработчики также должны быть идемпотентными — вебхуки доставляются минимум один раз даже с дедупликацией                                                                                    |
| Шина событий или очередь           | Внутрипроцессного `EventsService` достаточно для одного пода; для нескольких подов используйте [`titan-notifications`](../modules/notifications.mdx) поверх Rotif                                        |
| DLQ                                | В режиме воркера `titan-notifications` сервис `NotificationWorkerService` подтверждает (ACK) и отбрасывает проблемные сообщения после `maxDeliveries` (автоматическая маршрутизация в DLQ в Rotif отсутствует) |
| Метрика по типу события            | `metrics.recordTyped('counter', 'webhook_received_total', { type: eventType, status }, 1)`                                                                                                               |

## Чек-лист для продакшена {#production-checklist}

- [ ] **Сырое тело запроса** получено до разбора JSON — обязательно для HMAC
- [ ] **Сравнение подписи за постоянное время** (`timingSafeEqual`) — никогда не используйте `===` для секретов
- [ ] **TTL дедупликации** ≥ максимального окна повторов отправителя
- [ ] **Дедупликация использует `SET NX EX`** — атомарная операция проверки и установки
- [ ] **Быстрое подтверждение** — возвращайте 2xx в пределах таймаута отправителя (обычно 5–10 с)
- [ ] **Асинхронная обработка** через шину событий или очередь — никогда не блокируйте подтверждение
- [ ] **`@Retry` на обработчике** для временных сбоев
- [ ] **DLQ для неповторяемых сбоев** — с возможностью просмотра и повторного воспроизведения
- [ ] **Ограничение частоты для каждого отправителя**, если вы принимаете запросы от множества источников
- [ ] **Метрики на каждом этапе**: получено, дедуплицировано, принято, обработано, завершено с ошибкой
- [ ] **Тест повторного воспроизведения на стенде (staging)** — отправьте то же событие повторно и убедитесь, что оно дедуплицировано

## Смотрите также {#see-also}

- [`titan-events`](../modules/events.mdx) — асинхронная диспетчеризация
- [`titan-notifications`](../modules/notifications.mdx) — межподовая постановка в очередь и DLQ
- [`titan-ratelimit`](../modules/ratelimit.mdx) — ограничение частоты запросов на отправителя
- [Отказоустойчивость / Повторные попытки](../resilience/retry.md) — обработка временных сбоев
