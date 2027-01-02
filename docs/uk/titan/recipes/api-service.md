---
sidebar_position: 2
id: "uk/titan/recipes/api-service"
slug: "/uk/docs/titan/recipes/api-service"
title: "Стек API-сервісу"
description: "Побудуйте інфраструктуру API з чіткими межами автентифікації, кешування, перевірки працездатності та інструментування."
locale: "uk"
canonicalId: "titan/recipes/api-service"
canonicalSha256: "b357f04172e32e06"
---

# Стек API-сервісу {#api-service-stack}

Цей рецепт поєднує провайдери для API-застосунку. Імпортування модулів
не відкриває HTTP-сервер, не авторизує запити й не інструментує кожен метод.
Застосунок має самостійно підключити ці провайдери до своїх сервісних і транспортних шляхів.

## Структура {#shape}

| Вимога | Межа реалізації |
| --- | --- |
| Автентифікація | Налаштуйте автентифікацію Netron і авторизацію застосунку; `titan-auth` надає примітиви перевірки |
| База даних | Надайте підключення, схему та політику репозиторію |
| Кеш | Почніть із локального кешу; спільний L2 потребує `IL2CacheAdapter` |
| Обмеження частоти запитів | Перевіряйте ключ, отриманий із перевіреної ідентичності клієнта; спільне сховище має бути реально підключеним |
| Працездатність | Зареєструйте індикатори залежностей і явно відкрийте потрібні маршрути HTTP-перевірок |
| Метрики | Записуйте спостереження застосунку та оберіть сховище історії; необов’язковий текстовий вивід налаштовується окремо |

## Архітектура {#architecture}

```mermaid
flowchart LR
  Client[Client] --> Boundary[Configured Netron authentication]
  Boundary --> API[Application authorization and service methods]
  API --> Limit[RateLimitService]
  API --> Cache[Local cache]
  API --> DB[DatabaseManager and repositories]
  API --> Metrics[MetricsService]
  Limit --> Redis[(Configured Redis client)]
  DB --> PG[(PostgreSQL)]
  Metrics --> History[(Selected metric history store)]
  Probe[Application HTTP probe route] --> Health[HealthService indicators]
```

Застосунок реалізує стрілки від обробки запитів до обмеження частоти запитів,
кешу та метрик. Налаштуйте індикатори працездатності для залежностей, яких потребує політика
готовності; імпортування модулів не реєструє кожну залежність автоматично.

## `AppModule` {#appmodule}

Ця конфігурація провайдерів передбачає наявність PostgreSQL і Redis. Вона використовує
кеш та історію метрик у пам’яті, тому їхній час життя заданий явно.

```typescript
import { Module } from '@omnitron-dev/titan';
import { LoggerModule } from '@omnitron-dev/titan/module/logger';
import { TitanRedisModule } from '@omnitron-dev/titan-redis';
import { TitanDatabaseModule } from '@omnitron-dev/titan-database';
import { TitanCacheModule } from '@omnitron-dev/titan-cache';
import { TitanRateLimitModule } from '@omnitron-dev/titan-ratelimit';
import { TitanHealthModule } from '@omnitron-dev/titan-health';
import { TitanMetricsModule } from '@omnitron-dev/titan-metrics';

@Module({
  imports: [
    LoggerModule.forRoot({ level: 'info', redact: ['password', 'token'] }),
    TitanRedisModule.forRoot({
      config: { host: 'localhost', port: 6379, db: 0 },
    }),
    TitanDatabaseModule.forRoot({
      connection: {
        dialect: 'postgres',
        connection: process.env.DATABASE_URL!,
      },
    }),
    TitanCacheModule.forRoot({ maxSize: 5_000, defaultTtl: 60, evictionPolicy: 'lru' }),
    TitanRateLimitModule.forRoot({
      storageType: 'redis',
      strategy: 'sliding-window',
      defaultLimit: 100,
      defaultWindowMs: 60_000,
    }),
    TitanHealthModule.forRoot({
      enableMemoryIndicator: true,
      enableEventLoopIndicator: true,
      timeout: 3_000,
    }),
    TitanMetricsModule.forRoot({
      appName: 'my-api',
      collection: { process: true, system: false, interval: 10_000 },
      storage: { type: 'memory', batchSize: 500, flushInterval: 10_000 },
    }),
  ],
})
export class AppModule {}
```

Перевірте обов’язкову конфігурацію перед запуском. Зареєструйте сервісні
провайдери застосунку та налаштуйте його [автентифікацію Netron](../netron/authentication.md)
перед відкриттям слухача. Див. [auth](../modules/auth.mdx) щодо налаштування
перевірки; саме лише імпортування цього модуля не автентифікує виклики Netron.

Фабрика обмеження частоти запитів використовує сервіс Redis за замовчуванням, коли налаштовано `storageType: 'redis'`.
Якщо клієнт Titan Redis за замовчуванням не зареєстрований, фабрика викидає виняток
(вона **не** перемикається на пам’ять), тому зареєструйте `TitanRedisModule` перед
використанням обмеження частоти запитів на базі Redis. Імена Redis не призначають клієнтів
іншим модулям неявно. Додайте збереження метрик у SQL, використовуючи [контракт адаптера сховища](../modules/metrics.mdx#storage-and-commit-boundaries).

## Типовий `@Service` {#a-typical-service}

Сервіс може створити цей зчитувач один раз і викликати його після авторизації та обмеження
частоти запитів. Сторона виклику надає кеш, провайдер метрик і пошук у репозиторії;
цей допоміжний засіб є кодом застосунку, а не експортом Titan.

```typescript
import { createCacheGetOrSet, type ICache } from '@omnitron-dev/titan-cache';
import type { IMetricsService } from '@omnitron-dev/titan-metrics';

export function createCachedReader<T>(
  cache: ICache<T>,
  metrics: IMetricsService,
  load: (id: string) => Promise<T>,
) {
  const getOrSet = createCacheGetOrSet(cache);
  return async (id: string): Promise<T> => {
    const started = performance.now();
    const labels = { app: 'my-api', operation: 'read' };
    try {
      return await getOrSet(`record:${id}`, () => load(id), { ttl: 60 });
    } finally {
      metrics.recordTyped('histogram', 'api_read_duration_seconds', labels,
        (performance.now() - started) / 1000);
    }
  };
}
```

Для результатів, що залежать від тенанта, включайте перевірений ідентифікатор тенанта до ключа та застосовуйте
політику доступу репозиторію перед поверненням даних. Не кешуйте результат під
ключем, спільним для сторін виклику з різною видимістю. Інвалідуйте відповідні ключі після
успішного запису. Допоміжний засіб об’єднує конкурентні завантаження лише в межах цього екземпляра;
це не розподілена транзакція і не журнал ідемпотентності.

`recordTyped` оновлює реєстр і ставить у чергу зразок історії. Натомість `@Metrics`
потребує `attachMetricsService(instance, service)` і оновлює лише реєстр.
Жоден із цих шляхів не встановлюється автоматично через `collection.rpc`.

## Примітки щодо зв’язування між модулями {#cross-module-wiring-notes}

| Аспект | Необхідне зв’язування |
| --- | --- |
| Спільний кеш | Реалізуйте/надайте `IL2CacheAdapter`; необроблений клієнт `ioredis` не відповідає контракту адаптера кешу |
| Працездатність бази даних | Надайте `execute`, `raw` або `query` через адаптер; об’єкт Kysely не можна передавати напряму |
| Працездатність Redis | Передайте вибраний клієнт індикатору явно |
| Відкликання JWT | Закінчення терміну дії кешу перевірки не є відкликанням токена; реалізуйте необхідну політику відкликання/сесій окремо |
| Декоратор автентифікації методу | `@RequireAuth` потребує `__authMiddleware__` та аргументу на кшталт запиту із заголовками; довільні аргументи RPC не надають такого контексту |
| Декоратор обмеження частоти запитів | Отримує `__rateLimitService__` або налаштований сервіс із контексту; за відсутності сервісу виклик дозволяється. Використовуйте перевірену ідентичність для ключа |
| Кінцеві точки працездатності | `HealthService` надає результати; маршрути застосунку обирають HTTP-статус, доступ і політику перевірки активності/готовності |
| Очищення | Зупиніть виробників і дочекайтеся завершення збереження; явно викличте очищення, передбачене [контрактом життєвого циклу](../modules/lifecycle-reference.mdx) |

## Контрольний список для продакшену {#production-checklist}

- Перевірте шлях автентифікованого клієнта та відхилення неавторизованих операцій.
- Перевірте промахи кешу, записи, інвалідацію та ізоляцію тенантів через сервіс.
- Перевірте обмеження частоти запитів між екземплярами застосунку, використовуючи реальний спільний бекенд.
- Зареєструйте та протестуйте індикатори працездатності залежностей; не визначайте готовність лише за перевірками пам’яті.
- Запишіть, скиньте в сховище та запитайте відому метрику; історія в пам’яті зникає після перезапуску.
- Протестуйте завершення роботи й відновлення, використовуючи вибране сховище та власників підключень.

У цих модулях немає вбудованого HTTP-слухача `/metrics`, `/healthz` або `/readyz`.
Відкрийте й захистіть ті маршрути, які дійсно потрібні для розгортання.

## Див. також {#see-also}

- [Флот воркерів](./worker-fleet.md) — коли навантаження складається з асинхронних
  завдань, а не з обробників запитів
- [Стек спостережуваності](./observability-stack.md) — більше ніж метрики:
  трасування + telemetry-relay для надсилання між подами
- [Мультитенантний SaaS](./multi-tenant-saas.md) — розширює цей стек
  ізоляцією тенантів на основі RLS
