---
sidebar_position: 1
id: "uk/titan/recipes/index"
slug: "/uk/docs/titan/recipes"
title: "Рецепти"
description: "Наскрізні багатомодульні композиції для типових бекендів."
locale: "uk"
canonicalId: "titan/recipes/index"
canonicalSha256: "b202da88fce0e083"
---

# Рецепти {#recipes}

Сторінки окремих модулів описують, що робить кожен модуль. Цей розділ
показує, як вони **поєднуються разом** — реальні стеки для найпоширеніших
типів бекендів із повними конфігураціями `forRoot` та міжмодульними
зв'язками, що забезпечують їхню спільну роботу.

Кожен рецепт читається згори донизу: оберіть той, що відповідає вашому
робочому навантаженню, скопіюйте `AppModule`, замініть змінні середовища й запускайте.

## Рецепти {#recipes-1}

| Рецепт | Сценарій використання |
| --- | --- |
| [Стек API-сервісу](./api-service.md) | Публічний HTTP / WS API: автентифікація, база даних, кеш, обмеження частоти запитів, перевірка стану, метрики |
| [Флот воркерів](./worker-fleet.md) | Фонові завдання між подами: менеджер процесів, розподілене блокування, планувальник, метрики |
| [Стек спостережуваності](./observability-stack.md) | Логи / метрики / трасування / перевірка стану, що передаються через ретранслятор |
| [Конвеєр сповіщень](./notifications-pipeline.md) | Продюсер → черга → воркер → канали, з обмеженням частоти запитів і налаштуваннями вподобань |
| [Мультитенантний SaaS](./multi-tenant-saas.md) | База даних з ізоляцією RLS, контекстне впровадження, обмеження частоти запитів на рівні тенанта |

## Як читати рецепт {#how-to-read-a-recipe}

Кожен рецепт має однакову структуру:

1. **Профіль** — який це тип бекенду і коли його варто обирати.
2. **Діаграма архітектури** — залучені модулі та спосіб передачі даних між ними.
3. **`AppModule`** — канонічний кореневий модуль з усіма необхідними викликами `forRoot`.
4. **Примітки щодо міжмодульного зв'язування** — неочевидні деталі: який
   токен із модуля A споживається модулем B, який порядок важливий, які
   значення конфігурації повинні узгоджуватися.
5. **Контрольний список для продакшену** — що потрібно перевірити перед запуском у роботу.

## Карта залежностей модулів {#module-dependency-map}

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

Використовуйте цю карту для планування вашого стеку: почніть із робочого навантаження
(API / воркер / сповіщення) та простежте залежності.
