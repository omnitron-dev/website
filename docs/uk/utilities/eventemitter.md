---
sidebar_position: 4
id: "uk/utilities/eventemitter"
slug: "/uk/docs/utilities/eventemitter"
title: "Емітер подій"
description: "Асинхронний емітер подій із патернами паралельного, послідовного виконання та згортання (reduce)."
locale: "uk"
canonicalId: "utilities/eventemitter"
canonicalSha256: "68f3d536b02008db"
---

# @omnitron-dev/eventemitter {#omnitron-dev-eventemitter}

```bash
pnpm add @omnitron-dev/eventemitter
```

Асинхронний емітер подій (власна реалізація — без залежності від
`eventemitter3`), який працює в Node, Bun і браузері. Додає патерни
паралельного, послідовного виклику та згортання (reduce) поверх
стандартного синхронного емітера, а також підклас `EnhancedEventEmitter`
із підтримкою шаблонів підстановки (wildcards), історії, метрик і планування.

Перевірено відповідно до `packages/eventemitter/src/`.

## Чому недостатньо звичайного синхронного емітера? {#why-not-just-a-plain-sync-emitter}

Вбудований у Node клас `EventEmitter` викликає обробники **синхронно** в
порядку реєстрації. Це не підходить для двох поширених випадків:

1. **Асинхронні обробники, які мають виконуватися паралельно** — синхронне
   надсилання події не очікує завершення (`await`); проміси прослизають крізь `.emit()`.
2. **Асинхронні обробники, що формують похідний результат** — вбудованого
   механізму для згортання (reduce) немає.

Цей пакет вирішує обидві задачі. Стандартний інтерфейс `on` / `once` / `emit` /
`off` збережено; асинхронні методи `emit*` є доповненням.

## Швидкий старт {#quick-start}

```typescript
import { EventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EventEmitter();

bus.on('user.created', async (user) => {
  await sendWelcomeEmail(user);
});

await bus.emitParallel('user.created', newUser);
```

> Базовий `EventEmitter` **не** параметризується картою подій і
> використовує нестрогу типізацію `(event, ...args)`. Для типобезпечних
> типізованих подій (`emitTyped`), шаблонів підстановки, історії та метрик
> використовуйте `EnhancedEventEmitter<TEventMap>` (нижче).

## Чотири патерни надсилання подій {#four-emission-patterns}

| Метод | Поведінка | Сценарій використання |
| ------ | --------- | -------- |
| `emit(event, ...args)` | Синхронний, повертає `boolean` | «Вистрілив і забув» (fire-and-forget), синхронні обробники |
| `emitParallel(event, ...args)` | Очікує всі обробники одночасно; повертає масив результатів | Незалежні побічні ефекти (email + журнал + аналітика) |
| `emitSerial(event, ...args)` | Очікує обробники по черзі в порядку реєстрації; повертає масив результатів | Конвеєри, чутливі до порядку виконання |
| `emitReduce(event, ...args)` | Пов'язує обробники в ланцюжок; кожен отримує значення, повернуте попереднім | Формування результату через проміжні обробники (middleware) |
| `emitReduceRight(event, ...args)` | Як `emitReduce`, але у зворотному порядку | Правоасоціативні конвеєри |

### `emitParallel` {#emitparallel}

```typescript
bus.on('order.placed', async (order) => sendConfirmation(order));
bus.on('order.placed', async (order) => updateInventory(order));
bus.on('order.placed', async (order) => trackAnalytics(order));

await bus.emitParallel('order.placed', order);
// All three handlers run concurrently; resolves when all complete.
// If any throws, the others still run; the error propagates.
```

### `emitSerial` {#emitserial}

```typescript
bus.on('migration.run', async () => createTables());
bus.on('migration.run', async () => seedDefaults());
bus.on('migration.run', async () => buildIndexes());

await bus.emitSerial('migration.run');
// Runs in order; awaits each before next.
// If one throws, subsequent handlers don't run.
```

### `emitReduce` {#emitreduce}

```typescript
bus.on('request.transform', async (req) => ({ ...req, signed: true }));
bus.on('request.transform', async (req) => ({ ...req, compressed: true }));
bus.on('request.transform', async (req) => ({ ...req, retries: 3 }));

const final = await bus.emitReduce('request.transform', initialReq);
// final = { ...initialReq, signed: true, compressed: true, retries: 3 }
```

Початкове значення (seed) — це аргумент(и), які ви передаєте після назви події;
кожен обробник отримує **повернуте значення** попереднього як свій
аргумент. У стилі middleware.

## Керування паралелізмом {#concurrency-control}

```typescript
const bus = new EventEmitter(3);     // or: bus.setConcurrency(3)

bus.on('image.process', heavyTransform);

// Even if you emit 100 events in a tight loop, at most 3
// instances of heavyTransform run concurrently.
for (const img of images) {
  bus.emitParallel('image.process', img);
}
```

Корисно, щоб уникнути лавиноподібного навантаження обробників на обмежені ресурси
(підключення до бази даних, сторонні API, CPU-інтенсивні операції).

## Керування підписками {#subscription-management}

```typescript
const unsubscribe = bus.subscribe('user.created', handler);
// later:
unsubscribe();

// Or use once:
bus.once('user.created', handleFirstOnly);
```

`subscribe()` повертає `() => void` — це зручніше за `.off()` під час
очищення в React `useEffect`.

## Підписки з шаблонами підстановки {#wildcard-subscriptions}

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();   // wildcards on by default; delimiter '.'

bus.on('user.*', (data, metadata) => {
  // wildcard handlers receive (data, metadata); the matched event
  // name is in metadata.event
  console.log(`user event: ${metadata.event}`, data);
});

bus.emit('user.created', user);    // matches
bus.emit('user.deleted', user);    // matches
bus.emit('order.placed', order);   // doesn't match
```

`EnhancedEventEmitter` (підклас `EventEmitter`) додає підтримку шаблонів
підстановки та просторів імен, а також історію, метрики й планування. Його
конструктор приймає `{ wildcard?, delimiter?, concurrency? }` —
шаблони підстановки увімкнені, якщо не передано `wildcard: false`. Використовуйте `**` для зіставлення
через кілька рівнів розділювачів.

## Історія {#history}

Історія вбудована в `EnhancedEventEmitter` — увімкніть її, а потім
виконуйте запити або відтворюйте події:

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();
bus.enableHistory({ maxSize: 1_000, ttl: 60_000 });   // options: { maxSize?, ttl?, filter?, storage? }

bus.emit('user.created', user);

await bus.getHistory({ event: 'user.*' });   // EventFilter: { event?, from?, to?, tags?, correlationId? }
await bus.replay({ event: 'user.created' });
// Re-fires matching events through the bus (useful for debugging / disaster recovery)
```

Типово використовується `MemoryEventStorage` (обмежений буфер); передайте
власний `storage`, що реалізує інтерфейс `EventStorage`. Класи
`EventHistory` / `MemoryEventStorage` також експортуються, якщо ви
хочете підключити історію вручну.

## Метрики {#metrics}

Метрики так само вбудовані в `EnhancedEventEmitter`:

```typescript
const bus = new EnhancedEventEmitter();
bus.enableMetrics({ slowThreshold: 100, sampleRate: 1 });

// Some time later:
const m = bus.getMetrics();
// {
//   eventsEmitted, eventsFailed,
//   eventCounts:       Map<event, count>,
//   errorCounts:       Map<event, count>,
//   avgProcessingTime: Map<event, ms>,
//   slowestEvents:     Array<{ event, duration }>,
//   listenerCount:     Map<event, count>,
//   memoryUsage,
// }

bus.getMetricsSummary();   // human-readable string
```

Лічильники для кожної події, кількість помилок, затримка (latency). Базовий клас
збирача експортується як `MetricsCollector`.

## Заплановані події {#scheduled-emissions}

Планування вбудоване в `EnhancedEventEmitter` через `schedule()`:

```typescript
const bus = new EnhancedEventEmitter();

// Fire once in 5 seconds:
bus.schedule('reminder.fire', { userId }, { delay: 5_000 });

// Fire at a specific time:
const id = bus.schedule('report.run', {}, { at: new Date('2026-01-01T00:00:00Z') });

// Cancel:
bus.cancelSchedule(id);
```

`ScheduleOptions` має вигляд `{ delay?, at?, cron?, retry?, persistent? }`.
Окремий клас `EventScheduler` — `schedule(event, data,
options, emitFn)`, `cancel(id)`, `cancelAll()` — також експортується.

## Де використовується в стеку {#where-its-used-in-the-stack}

| Модуль | Призначення |
| ------ | -------- |
| `titan-events` | Основа для `EventsService` / `EventBusService` |
| `titan-telemetry-relay` | Внутрішня шина для записів телеметрії (підклас EventEmitter) |
| Демон Omnitron | Міжпідсистемна сигналізація |
| `titan-pm` | Події життєвого циклу процесів (`process:crash`, `pool:scaled`, …) |
| `titan-discovery` | Події реєстру вузлів |

## Коли використовувати цей пакет, а коли `titan-events` {#when-to-use-this-vs-titan-events}

| Якщо вам… | Використовуйте |
| ------- | --- |
| Потрібен внутрішньопроцесний емітер в одному класі / модулі | Безпосередньо цей пакет |
| Потрібен інтегрований із Titan модуль із DI, валідацією схем і персистентністю | [`titan-events`](../titan/modules/events.mdx) |
| Потрібні міжпроцесні події з доставкою щонайменше один раз (at-least-once) | [`titan-notifications`](../titan/modules/notifications.mdx) |

Цей пакет є **примітивом**; `titan-events` — це
інтеграція фреймворку навколо нього.

## Продуктивність {#performance}

| Операція | Час |
| -- | ---- |
| Одиничний синхронний `emit()` | < 1 μs (пошук слухачів на основі Map) |
| `emitParallel` з N асинхронними обробниками | визначається найповільнішим обробником |
| `emitSerial` з N асинхронними обробниками | сума всіх обробників + накладні витрати Promise |
| Зіставлення шаблону підстановки | O(handlers) на подію (лінійний прохід) |
| Підписка / відписка | O(1) |

## Дивіться також {#see-also}

- [titan-events](../titan/modules/events.mdx) — модуль Titan, побудований на основі цього пакета
- [common](./common.md) — сусідня утиліта (`pLimit` забезпечує роботу обмежувача паралелізму)
