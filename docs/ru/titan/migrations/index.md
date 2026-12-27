---
sidebar_position: 1
id: "ru/titan/migrations/index"
slug: "/ru/docs/titan/migrations"
title: "Руководства по миграции"
description: "Переносите существующий сервис на Titan постепенно — по одному аспекту за раз."
locale: "ru"
canonicalId: "titan/migrations/index"
canonicalSha256: "088d37878bc1b182"
---

# Руководства по миграции {#migration-guides}

Переходите с другого фреймворка или самописного стека Node? В этих
руководствах рассмотрены наиболее частые отправные точки и показано,
как аналогичные элементы выглядят в Titan.

Общий совет для всех случаев: **переносите по одному аспекту за раз**.
Не пытайтесь перевести всю кодовую базу на Titan за один PR. Начните
с одного из вариантов:

- Новый функциональный модуль — напишите его в стиле Titan, а всё
  остальное оставьте как есть.
- Один из существующих аспектов (аутентификация, метрики, планирование) —
  замените только его, не затрагивая бизнес-логику.
- Слой инициализации — перенесите точку входа приложения в
  `Application.create` из Titan, сохранив существующие сервисы в виде
  провайдеров `@Injectable`.

## Руководства {#guides}

| Источник                                           | Что остаётся, а что заменяется                                                                                     |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| [Из NestJS](./from-nestjs.md)                      | Большинство концепций сопоставляются 1:1; отличия касаются имён декораторов, `Netron` для RPC и жизненного цикла   |
| [Из обычного Express / Fastify](./from-express.md) | Добавьте структуру: систему модулей, DI-контейнер, жизненный цикл, типизированный RPC                              |
| [Из prom-client](./from-prom-client.md)            | Замените только слой метрик — всё остальное оставьте без изменений                                                 |

## Общие паттерны независимо от источника {#common-patterns-regardless-of-source}

### Паттерн «душитель» (Strangler fig) — модуль за модулем {#strangler-fig--module-by-module}

Самая безопасная стратегия миграции — паттерн **«душитель» (strangler fig)**:

```mermaid
flowchart LR
  subgraph T0["Today"]
    Old1[Legacy: auth]
    Old2[Legacy: orders]
    Old3[Legacy: payments]
    Old4[Legacy: notifications]
  end

  subgraph W1["Week 1"]
    New1[Titan: auth]
    Old2b[Legacy: orders]
    Old3b[Legacy: payments]
    Old4b[Legacy: notifications]
  end

  subgraph W4["Week 4"]
    New1c[Titan: auth]
    New2c[Titan: orders]
    Old3c[Legacy: payments]
    Old4c[Legacy: notifications]
  end

  subgraph W12["Week 12"]
    New1d[Titan: auth]
    New2d[Titan: orders]
    New3d[Titan: payments]
    New4d[Titan: notifications]
  end

  T0 --> W1 --> W4 --> W12
```

На каждом контрольном этапе приложение запускается, тесты проходят, а продакшен продолжает работать.

### Связывание на этапе запуска {#boot-time-bridging}

Если у вашего унаследованного приложения есть собственная инициализация,
оберните её с помощью `Application.create({ providers: [...] })` из Titan:

```typescript
import { Application } from '@omnitron-dev/titan';
import { existingService } from './legacy/services.js';

const app = await Application.create({
  providers: [
    [EXISTING_SERVICE_TOKEN, { useValue: existingService }],
  ],
  modules: [
    NewFeatureModule,                          // new code lives here
  ],
});

await app.start();
```

Унаследованный код продолжает работать; новые модули Titan могут
использовать `@Inject` для работы с ним; вы выполняете миграцию в комфортном для вас темпе.

### Двусторонние мосты {#two-way-bridges}

Сервис Titan может вызывать унаследованную функцию, а унаследованная
функция может обращаться к сервису Titan через контейнер. Используйте этот
подход для поэтапной миграции без дублирования логики.

```typescript
// In a Titan service:
constructor(@Inject(LEGACY_PAYMENT_TOKEN) private readonly pay: any) {}

// Or from legacy code:
const titanService = container.resolve(NewService);
await titanService.doSomething();
```

## Тестирование во время миграции {#testing-during-migration}

Запускайте новый код с теми же интеграционными тестами, что и
унаследованный код. Если в DI можно подменять реализации, вы можете:

1. Запустить тесты на унаследованной реализации — всё зелёное.
2. Переключить привязку DI на реализацию Titan и перезапустить
   тесты — всё зелёное.
3. Удалить унаследованный код.

Это позволяет сразу выявить расхождения в поведении.

## См. также {#see-also}

- [Лучшие практики / Структурирование сервисов](../best-practices/structuring-services.md) — где размещаются сервисы в стиле Titan
- [Система модулей / Определение модулей](../modules-system/defining-modules.md) — новая единица композиции
- [Тестирование](../testing/overview.md) — как проверить миграцию
