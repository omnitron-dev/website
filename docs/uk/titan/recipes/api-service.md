---
sidebar_position: 2
id: "uk/titan/recipes/api-service"
slug: "/uk/docs/titan/recipes/api-service"
title: "Стек API-сервісу"
description: "Побудуйте інфраструктуру API з чіткими межами автентифікації, кешування, перевірки працездатності та інструментування."
locale: "uk"
canonicalId: "titan/recipes/api-service"
canonicalSha256: "c99eacfb70c5a8b5"
---

# Стек API-сервісу {#api-service-stack}

Цей рецепт об'єднує провайдери для API-застосунку. Імпорт модулів не запускає
HTTP-сервер, не авторизує запити й не інструментує кожен метод. Застосунок має
самостійно підключити ці провайдери до своїх сервісних і транспортних шляхів.

## Структура {#shape}

| Вимога | Межа реалізації |
| --- | --- |
| Автентифікація | Налаштуйте автентифікацію Netron та авторизацію застосунку; `titan-auth` надає примітиви перевірки |
| База даних | Надайте з'єднання, схему та політику репозиторію |
| Кеш | Почніть із локального кешу; для спільного L2-кешу потрібен `IL2CacheAdapter` |
| Обмеження частоти запитів | Перевіряйте ключ, отриманий із перевіреної ідентичності викликача; спільне сховище має бути реально підключене |
| Працездатність | Зареєструйте індикатори залежностей і явно відкрийте потрібні маршрути HTTP-перевірок |
| Метрики | Записуйте спостереження застосунку та оберіть сховище історії; опційний текстовий вивід налаштовується окремо |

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

Застосунок реалізує зв'язки від обробки запиту до обмеження частоти, кешу та
метрик. Налаштуйте індикатори працездатності для залежностей, необхідних
політиці готовності; імпорт модулів не реєструє кожну залежність автоматично.

## `AppModule` {#appmodule}

Ця конфігурація провайдерів передбачає наявність PostgreSQL і Redis. Вона
використовує кеш у пам'яті та історію метрик у пам'яті, щоб їхній час життя був
явним.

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

Перевірте обов'язкову конфігурацію перед запуском. Зареєструйте сервісні
провайдери застосунку та налаштуйте його [автентифікацію Netron](../netron/authentication.md)
до відкриття слухача. Див. [auth](../modules/auth.mdx) щодо налаштування
перевірки; сам лише імпорт цього модуля не автентифікує виклики Netron.

Фабрика обмеження частоти запитів використовує сервіс Redis за замовчуванням.
Якщо їй не вдається отримати клієнт, вона може перейти на сховище в пам'яті,
тож перевіряйте обране сховище в запущеному застосунку. Імена Redis не
призначають клієнти іншим модулям неявно. Додайте збереження метрик у SQL за
допомогою [контракту адаптера сховища](../modules/metrics.mdx#storage-and-commit-boundaries).

## Типовий `@Service` {#a-typical-service}

Сервіс може створити такий зчитувач один раз і викликати його після
авторизації та перевірки обмеження частоти. Викликач передає кеш, провайдер
метрик і пошук у репозиторії; ця допоміжна функція є кодом застосунку, а не
експортом Titan.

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

Для результатів, що залежать від орендаря, включайте перевіреного орендаря в
ключ і застосовуйте політику доступу репозиторію перед поверненням даних. Не
кешуйте результат за ключем, спільним для викликачів із різною видимістю.
Інвалідуйте зачеплені ключі після успішного запису. Допоміжний об'єкт об'єднує
одночасні завантаження лише в межах свого екземпляра; це не розподілена
транзакція і не журнал ідемпотентності.

`recordTyped` оновлює реєстр і додає вибірку історії до черги. Натомість
`@Metrics` вимагає виклику `attachMetricsService(instance, service)` і оновлює
лише реєстр. Жоден із цих шляхів не встановлюється автоматично через
`collection.rpc`.

## Примітки щодо міжмодульного зв'язування {#cross-module-wiring-notes}

| Аспект | Необхідне зв'язування |
| --- | --- |
| Спільний кеш | Реалізуйте/передайте `IL2CacheAdapter`; сирий клієнт `ioredis` не відповідає контракту адаптера кешу |
| Працездатність бази даних | Надайте `execute`, `raw` або `query` через адаптер; об'єкт Kysely не можна передавати безпосередньо |
| Працездатність Redis | Явно передайте обраний клієнт до індикатора |
| Відкликання JWT | Закінчення терміну дії кешу перевірки не є відкликанням токена; реалізуйте потрібну політику відкликання/сесій окремо |
| Декоратор авторизації методу | `@RequireAuth` потребує `__authMiddleware__` та аргументу на кшталт запиту із заголовками; довільні RPC-аргументи не надають такого контексту |
| Декоратор обмеження частоти | Розпізнає `__rateLimitService__` або налаштований у контексті сервіс; за відсутності сервісу виклик дозволяється. Використовуйте перевірену ідентичність для ключа |
| Ендпоїнти працездатності | `HealthService` повертає результати; маршрути застосунку визначають HTTP-статус, доступ і політику liveness/readiness |
| Очищення ресурсів | Зупиніть продюсери та дочекайтеся завершення збереження даних; явно викликайте очищення, якого вимагає [контракт життєвого циклу](../modules/lifecycle-reference.mdx) |

## Контрольний список для продакшену {#production-checklist}

- Перевірте шлях автентифікованого клієнта та відхилення неавторизованих операцій.
- Протестуйте промахи кешу, записи, інвалідацію та ізоляцію орендарів через сервіс.
- Перевірте обмеження частоти запитів між екземплярами застосунку, використовуючи реальний спільний бекенд.
- Зареєструйте й протестуйте індикатори працездатності залежностей; не позначайте готовність лише на основі перевірок пам'яті.
- Запишіть, скиньте в сховище та запитайте відому метрику; історія в пам'яті зникає після перезапуску.
- Протестуйте зупинку та відновлення, використовуючи обрані сховища й власників з'єднань.

У цих модулях немає вбудованого HTTP-слухача `/metrics`, `/healthz` або
`/readyz`. Відкрийте та захистіть маршрути, які реально потрібні для вашого
розгортання.

## Дивіться також {#see-also}

- [Флот воркерів](./worker-fleet.md) — коли навантаження складається з
  асинхронних завдань, а не обробників запитів
- [Стек спостережуваності](./observability-stack.md) — більше ніж метрики:
  трасування + telemetry-relay для передавання між подами
- [Мультитенантний SaaS](./multi-tenant-saas.md) — розширює цей стек
  ізоляцією орендарів на основі RLS
