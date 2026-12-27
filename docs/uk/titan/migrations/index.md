---
sidebar_position: 1
id: "uk/titan/migrations/index"
slug: "/uk/docs/titan/migrations"
title: "Посібники з міграції"
description: "Перенесіть наявний сервіс на Titan — по одному аспекту за раз."
locale: "uk"
canonicalId: "titan/migrations/index"
canonicalSha256: "088d37878bc1b182"
---

# Посібники з міграції {#migration-guides}

Переходите з іншого фреймворку або самописного стеку на Node? Ці посібники охоплюють найпоширеніші стартові сценарії та показують, як виглядає еквівалентна частина в Titan.

Загальна порада для всіх випадків: **мігруйте по одному аспекту за раз**. Не намагайтеся перевести всю кодову базу на Titan за один PR. Почніть з одного з наведеного:

- Новий функціональний модуль — напишіть його у стилі Titan; усе інше залишається на місці.
- Один наявний аспект (автентифікація, метрики, планування завдань) — замініть лише його, не чіпаючи бізнес-логіку.
- Рівень початкового завантаження — перенесіть точку входу застосунку в `Application.create` від Titan; збережіть наявні сервіси як провайдери `@Injectable`.

## Посібники {#guides}

| Джерело                                       | Що ви зберігаєте, а що замінюєте                               |
| --------------------------------------------- | -------------------------------------------------------------- |
| [З NestJS](./from-nestjs.md)                  | Більшість концепцій відображаються 1:1; відмінності полягають у назвах декораторів, `Netron` для RPC та життєвому циклі |
| [Зі звичайного Express / Fastify](./from-express.md) | Додайте структуру: систему модулів, DI-контейнер, життєвий цикл, типізований RPC |
| [З prom-client](./from-prom-client.md)        | Замініть лише шар метрик — усе інше залиште без змін           |

## Загальні патерни незалежно від джерела {#common-patterns-regardless-of-source}

### Патерн «фікус-душитель» (strangler fig) — модуль за модулем {#strangler-fig--module-by-module}

Найбезпечнішою стратегією міграції є патерн **strangler fig** («фікус-душитель»):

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

На кожній контрольній точці застосунок запускається, тести проходять, продакшн продовжує працювати.

### Зв’язування під час запуску {#boot-time-bridging}

Якщо ваш застарілий застосунок має власну ініціалізацію, обгорніть її за допомогою `Application.create({ providers: [...] })` від Titan:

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

Застарілий код продовжує працювати; нові модулі Titan можуть виконувати `@Inject` у нього; ви мігруєте у власному темпі.

### Двосторонні мости {#two-way-bridges}

Сервіс Titan може викликати застарілу функцію; застаріла функція може викликати сервіс Titan через контейнер. Використовуйте це для поступової міграції без дублювання логіки.

```typescript
// In a Titan service:
constructor(@Inject(LEGACY_PAYMENT_TOKEN) private readonly pay: any) {}

// Or from legacy code:
const titanService = container.resolve(NewService);
await titanService.doSomething();
```

## Тестування під час міграції {#testing-during-migration}

Запускайте новий код під тими самими інтеграційними тестами, що й застарілий код. Якщо ви можете підміняти реалізації в DI, ви зможете:

1. Запустити тести проти застарілої реалізації — усе зелене.
2. Перемкнути прив’язку DI на реалізацію Titan — повторно запустити тести — усе зелене.
3. Видалити застарілий код.

Це дозволяє миттєво виявити розбіжності в поведінці.

## Див. також {#see-also}

- [Найкращі практики / Структурування сервісів](../best-practices/structuring-services.md) — де розміщуються сервіси у стилі Titan
- [Система модулів / Визначення модулів](../modules-system/defining-modules.md) — нова одиниця композиції
- [Тестування](../testing/overview.md) — як перевірити міграцію
