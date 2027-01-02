---
sidebar_position: 4
id: "uk/utilities/eventemitter"
slug: "/uk/docs/utilities/eventemitter"
title: "Емітер подій"
description: "Асинхронний емітер подій із патернами паралельного, послідовного виконання та згортання."
locale: "uk"
canonicalId: "utilities/eventemitter"
canonicalSha256: "b266b752a53089e0"
---

# @omnitron-dev/eventemitter {#omnitron-dev-eventemitter}

```bash
pnpm add @omnitron-dev/eventemitter
```

Асинхронний (async-first) емітер подій (власна реалізація — без залежності
`eventemitter3`), який працює в Node, Bun та браузері. Додає патерни
паралельної, послідовної емісії та емісії зі згортанням поверх стандартного
синхронного емітера, а також підклас `EnhancedEventEmitter` із підтримкою
wildcard-шаблонів, історії, метрик і планування.

Перевірено за `packages/eventemitter/src/`.

## Чому не звичайний синхронний емітер? {#why-not-just-a-plain-sync-emitter}

Вбудований у Node `EventEmitter` викликає обробники **синхронно** у порядку
реєстрації. Це не підходить для двох поширених сценаріїв:

1. **Асинхронні обробники, які мають виконуватися паралельно** — синхронний
   виклик не очікує завершення; проміси (promises) прослизають крізь `.emit()`.
2. **Асинхронні обробники, які формують похідний результат** — немає
   вбудованого способу для згортання (reduce).

Цей пакет вирішує обидві проблеми. Стандартний інтерфейс `on` / `once` / `emit` /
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

> Базовий `EventEmitter` **не є** узагальненим (generic) відносно карти подій і
> використовує вільну типізацію `(event, ...args)`. Для типобезпечних подій із
> картою типів (`emitTyped`), wildcard-шаблонів, історії та метрик використовуйте
> `EnhancedEventEmitter<TEventMap>` (нижче).

## Чотири патерни емісії {#four-emission-patterns}

| Метод | Поведінка | Сценарій використання |
| ------ | --------- | -------- |
| `emit(event, ...args)` | Синхронний, повертає `boolean` | Запуск без очікування (fire-and-forget), синхронні обробники |
| `emitParallel(event, ...args)` | Очікує всі обробники одночасно; повертає масив результатів | Незалежні побічні ефекти (email + журнал + аналітика) |
| `emitSerial(event, ...args)` | Очікує обробники по черзі в порядку реєстрації; повертає масив результатів | Конвеєри, чутливі до порядку виконання |
| `emitReduce(event, ...args)` | Пов'язує обробники в ланцюжок; кожен отримує попереднє повернене значення | Поступове формування результату через middleware |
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
кожен обробник отримує **повернене значення** попереднього як свій аргумент. У
стилі middleware.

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

Корисно, щоб уникнути лавиноподібного запуску обробників, які звертаються до
обмежених ресурсів (з'єднання з базою даних, сторонні API, CPU-інтенсивні
завдання).

## Керування підписками {#subscription-management}

```typescript
const unsubscribe = bus.subscribe('user.created', handler);
// later:
unsubscribe();

// Or use once:
bus.once('user.created', handleFirstOnly);
```

`subscribe()` повертає `() => void` — зручніше, ніж `.off()` під час очищення в
`useEffect` у React.

## Підписки за шаблонами (wildcard) {#wildcard-subscriptions}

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
// history, and metrics. Note: emitEnhanced() and emitTyped() are synchronous
// and return boolean (only emitAcknowledged() returns Promise<void>).
bus.emitEnhanced('user.created', user);    // matches
bus.emitEnhanced('user.deleted', user);    // matches
bus.emitEnhanced('order.placed', order);   // doesn't match
```

`EnhancedEventEmitter<TEventMap>` (підклас `EventEmitter`) додає обробку
wildcard-шаблонів і просторів імен, типізовані карти подій (`onTyped`,
`emitTyped`), розширені обробники (`onEnhanced`, `subscribeEnhanced`),
підтверджену доставку (`emitAcknowledged`, що приймає статичний
`DeliverySubscriptions` або лінивий постачальник `() => DeliverySubscriptions`,
який обчислюється один раз після завершення інтерсепторів `before`, і прив'язує
свій протокол доставки до класу-власника через
`Symbol.for('@omnitron-dev/eventemitter/ack-owner/v2')`), пакетну обробку
(`subscribeBatch`), інтерсептори (`addInterceptor`), `throttle`/`debounce`,
`dispose()`, а також історію, метрики та планування. Його конструктор приймає
`{ wildcard?, delimiter?, concurrency? }` — wildcard-шаблони увімкнені, якщо не
вказано `wildcard: false`. Використовуйте `**` для зіставлення через кілька
рівнів роздільників.

> **Важливо:** Виклик звичайного `.emit(event, ...args)` на
> `EnhancedEventEmitter` лише перевіряє `throttle`/`debounce` і напряму
> делегує виконання `super.emit()` — він **ніколи** не викликає
> wildcard-слухачів, не додає `metadata` і не записує історію чи метрики. Для
> цих можливостей використовуйте `emitEnhanced()`, `emitTyped()` або
> `emitAcknowledged()`. Також зауважте, що
> `EnhancedEventEmitter.emitReduce(event, data, initialValue, metadata?)` має
> іншу сигнатуру аргументів, ніж базовий `EventEmitter.emitReduce(event, ...args)`.

## Історія {#history}

Історія вбудована в `EnhancedEventEmitter` — увімкніть її, щоб виконувати
запити або повторне відтворення:

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();
bus.enableHistory({ maxSize: 1_000, ttl: 60_000 });   // options: { maxSize?, ttl?, filter?, storage?, metadataOnly? }

bus.emitEnhanced('user.created', user);

await bus.getHistory({ event: 'user.*' });   // EventFilter: { event?, from?, to?, tags?, correlationId? }
await bus.replay({ event: 'user.created' });
// Re-fires matching events through the bus (useful for debugging / disaster recovery)
```

За замовчуванням використовується `MemoryEventStorage` (обмежений буфер); ви
можете передати власний `storage`, що реалізує інтерфейс `EventStorage`. Класи
`EventHistory` / `MemoryEventStorage` також експортуються, якщо ви хочете
налаштувати історію вручну. Встановлення `metadataOnly: true` в `enableHistory`
фіксується після увімкнення та виключає корисне навантаження подій зі збережених
записів (виклик `replay()` у цьому разі викине помилку
`'Cannot replay metadata-only history'`). Також зверніть увагу, що
`EmitOptions.propagate`, `WildcardOptions.maxListeners`,
`ListenerOptions.priority`, `ListenerOptions.circuitBreaker` та
`ErrorHandlingOptions` оголошені в типах із позначкою `NOT IMPLEMENTED` у версії
`v0.4.48`.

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

Кількість викликів за кожною подією, кількість помилок, затримка. Базовий клас
збирача експортується як `MetricsCollector`.

## Запланована емісія подій {#scheduled-emissions}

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

`ScheduleOptions` підтримує `{ delay?, at?, cron?, retry? }`. Усі заплановані
емісії зберігаються виключно в пам'яті та втрачаються при перезапуску процесу
(необов'язкове поле `persistent` існує лише в TypeScript-інтерфейсі та **не
реалізоване**). Зауважте, що парсер `cron` в `EventScheduler` є мінімальною
заглушкою, яка розпізнає лише чотири літеральні вирази (`'* * * * *'`,
`'*/5 * * * *'`, `'0 * * * *'`, `'0 0 * * *'`) і мовчки переходить на
1-годинний інтервал для будь-якого іншого cron-рядка — для продакшн-завдань за
розкладом використовуйте
[`@omnitron-dev/titan-scheduler`](../titan/modules/scheduler.mdx). Окремий клас
`EventScheduler` — `schedule(event, data, options, emitFn)`, `cancel(id)`,
`cancelAll()` — також експортується.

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
| Потрібен внутрішньопроцесний емітер в окремому класі або модулі | Цей пакет напряму |
| Потрібен інтегрований із Titan модуль із DI, валідацією схем, персистентністю | [`titan-events`](../titan/modules/events.mdx) |
| Потрібні міжпроцесні події з доставкою щонайменше один раз (at-least-once) | [`titan-notifications`](../titan/modules/notifications.mdx) |

Цей пакет — це **примітив**; `titan-events` — фреймворкова інтеграція навколо
нього.

## Продуктивність {#performance}

| Операція | Час |
| -- | ---- |
| Одиночний синхронний `emit()` | < 1 мкс (пошук слухачів на основі Map) |
| `emitParallel` з N асинхронними обробниками | визначається найповільнішим обробником |
| `emitSerial` з N асинхронними обробниками | сума всіх обробників + накладні витрати Promise |
| Зіставлення wildcard | O(handlers) на одну емісію (лінійний прохід) |
| Підписка / відписка | O(1) |

## Дивіться також {#see-also}

- [titan-events](../titan/modules/events.mdx) — модуль Titan, побудований на цьому пакеті
- [common](./common.md) — споріднена утиліта (`pLimit` забезпечує обмежувач конкурентності)
