---
sidebar_position: 1
id: "ru/titan/recipes/index"
slug: "/ru/docs/titan/recipes"
title: "Рецепты"
description: "Готовые многомодульные композиции для типовых бэкендов."
locale: "ru"
canonicalId: "titan/recipes/index"
canonicalSha256: "b202da88fce0e083"
---

# Рецепты {#recipes}

На страницах отдельных модулей описано, что делает каждый модуль. В этом разделе показано, как они **компонуются** — реальные стеки для наиболее распространённых типов бэкендов с полными конфигурациями `forRoot` и межмодульным связыванием, которое заставляет их работать вместе.

Каждый рецепт читается сверху вниз: выберите тот, который соответствует вашей нагрузке, скопируйте `AppModule`, замените переменные окружения и запускайте в продакшен.

## Рецепты {#recipes-1}

| Рецепт                                                                       | Сценарий использования                                                |
| ---------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| [Стек API-сервиса](./api-service.md)                                         | Публичный HTTP / WS API: аутентификация, база данных, кэш, ограничение частоты запросов, проверки работоспособности, метрики |
| [Парк воркеров](./worker-fleet.md)                                           | Фоновые задачи на нескольких подах: менеджер процессов, распределённая блокировка, планировщик, метрики |
| [Стек наблюдаемости](./observability-stack.md)                               | Логи, метрики, трассировки и проверки работоспособности, отправляемые через ретранслятор |
| [Конвейер уведомлений](./notifications-pipeline.md)                          | Продюсер → очередь → воркер → каналы, с ограничением частоты запросов и настройками |
| [Мультитенантный SaaS](./multi-tenant-saas.md)                               | База данных с изоляцией на уровне строк (RLS), контекстное внедрение, ограничение частоты запросов по тенантам |

## Как читать рецепт {#how-to-read-a-recipe}

Каждый рецепт имеет одинаковую структуру:

1. **Профиль** — к какому типу бэкенда он относится и когда его стоит выбирать.
2. **Диаграмма архитектуры** — задействованные модули и схема передачи данных между ними.
3. **`AppModule`** — канонический корневой модуль со всеми необходимыми вызовами `forRoot`.
4. **Заметки по межмодульному связыванию** — неочевидные детали: какой токен из модуля A потребляется модулем B, какой порядок важен и какие значения конфигурации должны совпадать.
5. **Чек-лист для продакшена** — что необходимо проверить перед выпуском.

## Карта зависимостей модулей {#module-dependency-map}

```mermaid
flowchart LR
  subgraph Foundation
    Redis[titan-redis]
    Logger[LoggerModule built-in]
    Config[ConfigModule built-in]
  end

  subgraph Storage
    DB[titan-database]
    Cache[titan-cache]
  end

  subgraph Coordination
    Lock[titan-lock]
    Discovery[titan-discovery]
    Scheduler[titan-scheduler]
  end

  subgraph Edge
    Auth[titan-auth]
    RateLimit[titan-ratelimit]
  end

  subgraph Workflows
    Events[titan-events]
    Notify[titan-notifications]
    PM[titan-pm]
  end

  subgraph Observability
    Health[titan-health]
    Metrics[titan-metrics]
    Relay[titan-telemetry-relay]
  end

  Cache -.L2.-> Redis
  Lock --> Redis
  Discovery --> Redis
  RateLimit -.optional.-> Redis
  Notify --> Redis
  Notify --> Events
  Scheduler -.distributed.-> Lock
  Health -.indicator.-> DB
  Health -.indicator.-> Redis
  Metrics -.ships via.-> Relay
```

Используйте эту карту для планирования вашего стека: начните с типа нагрузки (API / воркеры / уведомления) и отследите зависимости.
