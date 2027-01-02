---
sidebar_position: 2
id: "ru/titan/recipes/api-service"
slug: "/ru/docs/titan/recipes/api-service"
title: "Стек API-сервиса"
description: "Сборка инфраструктуры API с явными границами аутентификации, кэширования, проверок состояния и инструментации."
locale: "ru"
canonicalId: "titan/recipes/api-service"
canonicalSha256: "b357f04172e32e06"
---

# Стек API-сервиса {#api-service-stack}

Этот рецепт объединяет провайдеры для API-приложения. Импорт модулей сам по себе не запускает HTTP-сервер, не авторизует запросы и не инструментирует каждый метод. Приложение должно самостоятельно подключить эти провайдеры к своим сервисным и транспортным путям.

## Структура {#shape}

| Требование | Граница реализации |
| --- | --- |
| Аутентификация | Настройте аутентификацию Netron и авторизацию приложения; `titan-auth` предоставляет примитивы проверки |
| База данных | Предоставьте подключение, схему и политику репозитория |
| Кэш | Начните с локального кэша; общий кэш L2 требует `IL2CacheAdapter` |
| Ограничение частоты запросов | Проверяйте ключ, сформированный на основе подтверждённой идентичности вызывающего; общее хранилище должно быть реально подключено |
| Проверка состояния | Зарегистрируйте индикаторы зависимостей и явно опубликуйте нужные HTTP-маршруты проб |
| Метрики | Записывайте наблюдения приложения и выберите хранилище истории; необязательный текстовый вывод настраивается отдельно |

## Архитектура {#architecture}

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

Приложение реализует переходы от обработки запроса к ограничению частоты запросов, кэшу и метрикам. Настройте индикаторы состояния для тех зависимостей, которые требуются вашей политике готовности; импорт модулей не регистрирует каждую зависимость автоматически.

## `AppModule` {#appmodule}

Эта конфигурация провайдеров предполагает доступность PostgreSQL и Redis. В ней используются кэш и история метрик в памяти, чтобы время их жизни было явным.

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

Проверьте обязательную конфигурацию до запуска. Зарегистрируйте сервисные провайдеры приложения и настройте [аутентификацию Netron](../netron/authentication.md) до открытия сетевого слушателя. Подробнее о настройке проверки см. в разделе [auth](../modules/auth.mdx); сам по себе импорт этого модуля не аутентифицирует вызовы Netron.

Фабрика ограничения частоты запросов использует сервис Redis по умолчанию, если задано `storageType: 'redis'`. Если клиент Titan Redis по умолчанию не зарегистрирован, фабрика выбрасывает исключение (она **не** переключается автоматически на хранение в памяти), поэтому зарегистрируйте `TitanRedisModule` до использования ограничения частоты запросов на базе Redis. Имена Redis не привязывают клиентов к другим модулям неявно. Для сохранения метрик в SQL подключите [контракт адаптера хранилища](../modules/metrics.mdx#storage-and-commit-boundaries).

## Типичный `@Service` {#a-typical-service}

Сервис может создать такой ридер один раз и вызывать его после авторизации и проверки ограничения частоты запросов. Вызывающая сторона передаёт кэш, провайдер метрик и поиск в репозитории; этот вспомогательный код является частью приложения, а не экспортом Titan.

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

Для результатов, зависящих от тенанта, включайте подтверждённого тенанта в ключ и применяйте политику доступа репозитория перед возвратом данных. Не кэшируйте результат под ключом, который разделяют вызывающие стороны с разной областью видимости. Инвалидируйте затронутые ключи после успешной записи. Этот вспомогательный механизм объединяет параллельные загрузки только в пределах своего экземпляра; он не является распределённой транзакцией или журналом идемпотентности.

`recordTyped` обновляет реестр и ставит выборку истории в очередь. В свою очередь `@Metrics` требует вызова `attachMetricsService(instance, service)` и обновляет только реестр. Ни один из этих механизмов не подключается автоматически через `collection.rpc`.

## Особенности связывания модулей {#cross-module-wiring-notes}

| Аспект | Требуемое связывание |
| --- | --- |
| Общий кэш | Реализуйте или передайте `IL2CacheAdapter`; сырой клиент `ioredis` не соответствует контракту адаптера кэша |
| Состояние базы данных | Передайте `execute`, `raw` или `query` через адаптер; объект Kysely нельзя передавать напрямую |
| Состояние Redis | Явно передайте выбранный клиент в индикатор |
| Отзыв JWT | Истечение срока кэша проверки не равно отзыву токена; реализуйте необходимую политику отзыва или сессий отдельно |
| Декоратор авторизации метода | `@RequireAuth` требует `__authMiddleware__` и аргумент, подобный запросу, с заголовками; произвольные аргументы RPC не предоставляют такой контекст |
| Декоратор ограничения частоты | Разрешает `__rateLimitService__` или настроенный в окружении сервис; при отсутствии сервиса вызов пропускается. Используйте для ключа подтверждённую идентичность |
| Эндпоинты состояния | `HealthService` возвращает результаты; маршруты приложения определяют HTTP-статус, доступ и политику liveness/readiness |
| Завершение работы | Остановите поставщиков событий и дождитесь сохранения данных; явно вызовите очистку, требуемую [контрактом жизненного цикла](../modules/lifecycle-reference.mdx) |

## Чек-лист для продакшена {#production-checklist}

- Проверьте путь аутентифицированного клиента и отклонение неавторизованных операций.
- Протестируйте промахи кэша, записи, инвалидацию и изоляцию тенантов через сервис.
- Проверьте ограничения частоты запросов между экземплярами приложения с использованием реального общего бэкенда.
- Зарегистрируйте и протестируйте индикаторы состояния зависимостей; не определяйте готовность только по проверкам памяти.
- Запишите, сбросьте в хранилище и запросите известную метрику; история в памяти исчезает при перезапуске.
- Протестируйте завершение работы и восстановление с выбранным хранилищем и владельцами подключений.

В этих модулях нет встроенного HTTP-слушателя для `/metrics`, `/healthz` или `/readyz`. Опубликуйте и защитите те маршруты, которые действительно нужны при развёртывании.

## Смотрите также {#see-also}

- [Пул воркеров](./worker-fleet.md) — когда рабочая нагрузка состоит из асинхронных задач, а не обработчиков запросов
- [Стек наблюдаемости](./observability-stack.md) — не только метрики: трассировки и telemetry-relay для доставки между подами
- [Мультитенантный SaaS](./multi-tenant-saas.md) — расширяет этот стек изоляцией тенантов на основе RLS
