---
sidebar_position: 2
id: "ru/titan/recipes/api-service"
slug: "/ru/docs/titan/recipes/api-service"
title: "Стек API-сервиса"
description: "Соберите инфраструктуру API с явными границами аутентификации, кэширования, проверок работоспособности и инструментирования."
locale: "ru"
canonicalId: "titan/recipes/api-service"
canonicalSha256: "c99eacfb70c5a8b5"
---

# Стек API-сервиса {#api-service-stack}

Этот рецепт объединяет провайдеры для API-приложения. Импорт модулей не запускает HTTP-сервер, не авторизует запросы и не инструментирует каждый метод. Приложение должно подключить эти провайдеры к своим сервисным и транспортным путям.

## Структура {#shape}

| Требование | Граница реализации |
| --- | --- |
| Аутентификация | Настройте аутентификацию Netron и авторизацию приложения; `titan-auth` предоставляет примитивы проверки |
| База данных | Предоставьте подключение, схему и политику репозитория |
| Кэш | Начните с локального кэша; для общего кэша L2 требуется `IL2CacheAdapter` |
| Ограничение частоты запросов | Проверяйте ключ, сформированный из подтверждённой идентификации вызывающей стороны; общее хранилище должно быть реально подключено |
| Проверки работоспособности | Зарегистрируйте индикаторы зависимостей и явно откройте необходимые HTTP-маршруты проб |
| Метрики | Записывайте наблюдения приложения и выберите хранилище истории; опциональный текстовый вывод настраивается отдельно |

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

Приложение реализует переходы от обработки запросов к ограничению частоты запросов, кэшу и метрикам. Настройте индикаторы работоспособности для зависимостей, необходимых политике готовности; импорт модулей не регистрирует каждую зависимость автоматически.

## `AppModule` {#appmodule}

Эта конфигурация провайдеров предполагает, что PostgreSQL и Redis доступны. Она использует кэш и историю метрик в памяти, чтобы их время жизни было явным.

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

Проверьте обязательную конфигурацию перед запуском. Зарегистрируйте провайдеры сервисов приложения и настройте его [аутентификацию Netron](../netron/authentication.md) до открытия слушателя. Настройку проверки см. в разделе [auth](../modules/auth.mdx); сам по себе импорт этого модуля не аутентифицирует вызовы Netron.

Фабрика ограничения частоты запросов использует сервис Redis по умолчанию. Если ей не удаётся получить клиент, она может переключиться на хранение в памяти, поэтому проверьте выбранное хранилище в работающем приложении. Имена Redis не назначают клиенты другим модулям неявно. Добавьте сохранение метрик в SQL с помощью [контракта адаптера хранилища](../modules/metrics.mdx#storage-and-commit-boundaries).

## Типичный `@Service` {#a-typical-service}

Сервис может создать такой читатель один раз и вызывать его после авторизации и проверки ограничения частоты запросов. Вызывающий код передаёт кэш, провайдер метрик и поиск в репозитории; этот вспомогательный класс относится к коду приложения, а не к экспортам Titan.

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

Для результатов, зависящих от арендатора, включайте подтверждённого арендатора в ключ и применяйте политику доступа репозитория перед возвратом данных. Не кэшируйте результат под ключом, общим для вызывающих сторон с разной областью видимости. Инвалидируйте затронутые ключи после успешной записи. Этот вспомогательный класс объединяет конкурентные загрузки только в пределах одного своего экземпляра; он не является распределённой транзакцией или журналом идемпотентности.

`recordTyped` обновляет реестр и ставит выборку истории в очередь. В отличие от этого, `@Metrics` требует вызова `attachMetricsService(instance, service)` и обновляет только реестр. Ни один из этих путей не устанавливается автоматически через `collection.rpc`.

## Замечания по межмодульному связыванию {#cross-module-wiring-notes}

| Аспект | Необходимое связывание |
| --- | --- |
| Общий кэш | Реализуйте или предоставьте `IL2CacheAdapter`; необработанный клиент `ioredis` не соответствует контракту адаптера кэша |
| Работоспособность базы данных | Предоставьте `execute`, `raw` или `query` через адаптер; объект Kysely нельзя передавать напрямую |
| Работоспособность Redis | Передайте выбранный клиент явно в индикатор |
| Отзыв JWT | Истечение срока кэша проверки не является отзывом токена; реализуйте необходимую политику отзыва и сессий отдельно |
| Декоратор авторизации метода | `@RequireAuth` требует `__authMiddleware__` и аргумент наподобие запроса с заголовками; произвольные RPC-аргументы не предоставляют такой контекст |
| Декоратор ограничения частоты запросов | Разрешает `__rateLimitService__` или настроенный сервис в окружении; при отсутствии сервиса вызов пропускается. Используйте подтверждённую идентификацию для ключа |
| Конечные точки работоспособности | `HealthService` возвращает результаты проверок; маршруты приложения выбирают HTTP-статус, доступ и политику живости и готовности |
| Очистка ресурсов | Остановите продюсеры и дождитесь сохранения данных; явно вызовите очистку, требуемую [контрактом жизненного цикла](../modules/lifecycle-reference.mdx) |

## Чек-лист для продакшена {#production-checklist}

- Проверьте путь аутентифицированного клиента и отклонение неавторизованных операций.
- Проверьте промахи кэша, запись, инвалидацию и разделение арендаторов через сервис.
- Проверьте ограничения частоты запросов между экземплярами приложения с использованием реального общего бэкенда.
- Зарегистрируйте и протестируйте индикаторы работоспособности зависимостей; не определяйте готовность только по проверкам в памяти.
- Запишите, сбросьте в хранилище и запросите известную метрику; история в памяти исчезает при перезапуске.
- Протестируйте завершение работы и восстановление с выбранным хранилищем и владельцами подключений.

В этих модулях нет встроенного HTTP-слушателя для `/metrics`, `/healthz` или `/readyz`. Откройте и защитите те маршруты, которые действительно нужны вашему развёртыванию.

## См. также {#see-also}

- [Парк воркеров](./worker-fleet.md) — когда нагрузка состоит из асинхронных задач, а не обработчиков запросов
- [Стек наблюдаемости](./observability-stack.md) — больше, чем метрики: трассировки + telemetry-relay для отправки между подами
- [Мультитенантный SaaS](./multi-tenant-saas.md) — расширяет этот стек изоляцией арендаторов на основе RLS
