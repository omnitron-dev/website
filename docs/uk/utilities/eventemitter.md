---
sidebar_position: 4
id: "uk/utilities/eventemitter"
slug: "/uk/docs/utilities/eventemitter"
title: "Емітер подій"
description: "Асинхронний емітер подій із шаблонами паралельного, послідовного виконання та згортки (parallel/serial/reduce)."
locale: "uk"
canonicalId: "utilities/eventemitter"
canonicalSha256: "fd6ee606235d437f"
---

# @omnitron-dev/eventemitter {#omnitron-dev-eventemitter}

```bash
pnpm add @omnitron-dev/eventemitter
```

Асинхронний емітер подій (власна реалізація — без залежності від
`eventemitter3`), який працює в Node, Bun і браузері. Додає
шаблони паралельної, послідовної емісії та згортки (parallel/serial/reduce)
поверх стандартного синхронного емітера, а також підклас
`EnhancedEventEmitter` із шаблонами підстановки (wildcards), історією,
метриками та плануванням.

Перевірено за `packages/eventemitter/src/`.

## Чому недостатньо звичайного синхронного емітера? {#why-not-just-a-plain-sync-emitter}

Вбудований у Node `EventEmitter` викликає обробники **синхронно** в
порядку реєстрації. Це не підходить для двох поширених сценаріїв:

1. **Асинхронні обробники, які мають виконуватися паралельно** —
   синхронний виклик не очікує завершення; проміси «прослизають» крізь `.emit()`.
2. **Асинхронні обробники, які формують похідний результат** — немає
   вбудованого механізму згортки (reduce).

Цей пакет розв'язує обидві задачі. Стандартний інтерфейс `on` / `once` /
`emit` / `off` збережено, а асинхронні методи `emit*` додано поверх нього.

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
> використовує вільну типізацію `(event, ...args)`. Для типобезпечних
> типізованих подій (`emitTyped`), шаблонів підстановки, історії та
> метрик використовуйте `EnhancedEventEmitter<TEventMap>` (див. нижче).

## Чотири шаблони емісії {#four-emission-patterns}

| Метод | Поведінка | Сценарій використання |
| ------ | --------- | -------- |
| `emit(event, ...args)` | Синхронний, повертає `boolean` | Запуск без очікування (fire-and-forget), синхронні обробники |
| `emitParallel(event, ...args)` | Очікує всі обробники паралельно; повертає проміс із масивом результатів | Незалежні побічні ефекти (email + журнал + аналітика) |
| `emitSerial(event, ...args)` | Очікує обробники по черзі в порядку реєстрації; повертає проміс із масивом результатів | Конвеєри, чутливі до порядку виконання |
| `emitReduce(event, ...args)` | Зв'язує обробники в ланцюжок; кожен отримує результат попереднього | Побудова результату через проміжне ПЗ (middleware) |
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

Початковим значенням (seed) є аргумент або аргументи, які ви передаєте
після назви події; кожен обробник отримує **повернене значення**
попереднього як свій аргумент — у стилі middleware.

## Керування конкурентністю {#concurrency-control}

```typescript
const bus = new EventEmitter(3);     // or: bus.setConcurrency(3)

bus.on('image.process', heavyTransform);

// Even if you emit 100 events in a tight loop, at most 3
// instances of heavyTransform run concurrently.
for (const img of images) {
  bus.emitParallel('image.process', img);
}
```

Корисно для запобігання лавинному запуску обробників, які звертаються
до обмежених ресурсів (з'єднання з базою даних, сторонні API,
CPU-інтенсивні обчислення).

## Керування підписками {#subscription-management}

```typescript
const unsubscribe = bus.subscribe('user.created', handler);
// later:
unsubscribe();

// Or use once:
bus.once('user.created', handleFirstOnly);
```

`subscribe()` повертає функцію `() => void` — це зручніше, ніж `.off()`,
для очищення в React `useEffect`.

## Підписки з шаблонами підстановки {#wildcard-subscriptions}

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();   // wildcards on by default; delimiter '.'

bus.on('user.*', (data, metadata) => {
  // wildcard handlers receive (data, metadata); the matched event
  // name is in metadata.event
  console.log(`user event: ${metadata.event}`, data);
});

// Use emitEnhanced() / emitTyped() / emitAcknowledged() — plain sync emit()
// delegates to base EventEmitter.emit() and skips wildcards, metadata,
// history, and metrics.
await bus.emitEnhanced('user.created', user);    // matches
await bus.emitEnhanced('user.deleted', user);    // matches
await bus.emitEnhanced('order.placed', order);   // doesn't match
```

`EnhancedEventEmitter<TEventMap>` (підклас `EventEmitter`) додає обробку
шаблонів підстановки та просторів імен, типізовані карти подій
(`onTyped`, `emitTyped`), розширені обробники (`onEnhanced`,
`subscribeEnhanced`), підтверджену доставку (`emitAcknowledged`),
пакетну обробку (`subscribeBatch`), перехоплювачі (`addInterceptor`),
`throttle`/`debounce`, `dispose()`, а також історію, метрики й
планування. Його конструктор приймає
`{ wildcard?, delimiter?, concurrency? }` — шаблони підстановки увімкнено
за замовчуванням, якщо не задано `wildcard: false`. Використовуйте `**`
для відповідності через кілька рівнів роздільників.

> **Важливо:** Виклик звичайного `.emit(event, ...args)` у
> `EnhancedEventEmitter` лише перевіряє throttle/debounce і напряму
> делегує виконання до `super.emit()` — він **ніколи** не викликає
> слухачів за шаблонами підстановки, не додає `metadata` і не записує
> історію чи метрики. Для цих можливостей використовуйте
> `emitEnhanced()`, `emitTyped()` або `emitAcknowledged()`. Також
> зверніть увагу, що
> `EnhancedEventEmitter.emitReduce(event, data, initialValue, metadata?)`
> має іншу сигнатуру аргументів, ніж базовий
> `EventEmitter.emitReduce(event, ...args)`.

## Історія {#history}

Історія вбудована в `EnhancedEventEmitter` — увімкніть її, а потім
виконуйте запити або повторне відтворення:

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();
bus.enableHistory({ maxSize: 1_000, ttl: 60_000 });   // options: { maxSize?, ttl?, filter?, storage? }

await bus.emitEnhanced('user.created', user);

await bus.getHistory({ event: 'user.*' });   // EventFilter: { event?, from?, to?, tags?, correlationId? }
await bus.replay({ event: 'user.created' });
// Re-fires matching events through the bus (useful for debugging / disaster recovery)
```

За замовчуванням використовується `MemoryEventStorage` (обмежений буфер);
за потреби передайте власний `storage`, що реалізує інтерфейс
`EventStorage`. Класи `EventHistory` / `MemoryEventStorage` також
експортуються, якщо ви хочете налаштувати історію вручну.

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

Лічильники за подіями, кількість помилок, затримка (latency). Базовий
клас збирача експортується як `MetricsCollector`.

## Заплановані емісії {#scheduled-emissions}

Планування вбудоване в `EnhancedEventEmitter` через метод `schedule()`:

```typescript
const bus = new EnhancedEventEmitter();

// Fire once in 5 seconds:
bus.schedule('reminder.fire', { userId }, { delay: 5_000 });

// Fire at a specific time:
const id = bus.schedule('report.run', {}, { at: new Date('2026-01-01T00:00:00Z') });

// Cancel:
bus.cancelSchedule(id);
```

`ScheduleOptions` підтримує `{ delay?, at?, cron?, retry? }`. Усі
заплановані емісії зберігаються виключно в пам'яті та втрачаються при
перезапуску процесу (необов'язкове поле `persistent` існує лише в
інтерфейсі TypeScript і **не реалізоване**). Окремий клас
`EventScheduler` — `schedule(event, data, options, emitFn)`,
`cancel(id)`, `cancelAll()` — також експортується.

## Де використовується у стеку {#where-its-used-in-the-stack}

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
| Потрібен внутрішньопроцесний емітер в окремому класі / модулі | Безпосередньо цей пакет |
| Потрібен інтегрований із Titan модуль із DI, валідацією схем, збереженням стану | [`titan-events`](../titan/modules/events.mdx) |
| Потрібні міжпроцесні події з доставкою щонайменше один раз (at-least-once) | [`titan-notifications`](../titan/modules/notifications.mdx) |

Цей пакет є **базовим примітивом**, тоді як `titan-events` — це
фреймворкова інтеграція навколо нього.

## Продуктивність {#performance}

| Операція | Час |
| -- | ---- |
| Одиночний синхронний `emit()` | < 1 μs (пошук слухачів на основі Map) |
| `emitParallel` із N асинхронними обробниками | визначається найповільнішим обробником |
| `emitSerial` із N асинхронними обробниками | сума всіх обробників + накладні витрати на Promise |
| Зіставлення за шаблоном підстановки | O(handlers) на одну емісію (лінійний перебір) |
| Підписка / відписка | O(1) |

## Див. також {#see-also}

- [titan-events](../titan/modules/events.mdx) — модуль Titan, побудований на цьому пакеті
- [common](./common.md) — споріднена утиліта (`pLimit` забезпечує роботу обмежувача конкурентності)
