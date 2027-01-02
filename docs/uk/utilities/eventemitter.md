---
sidebar_position: 4
id: "uk/utilities/eventemitter"
slug: "/uk/docs/utilities/eventemitter"
title: "Емітер подій (eventemitter)"
description: "Асинхронний емітер подій із підтримкою патернів parallel, serial та reduce."
locale: "uk"
canonicalId: "utilities/eventemitter"
canonicalSha256: "eed3481b70e18c44"
---

# @omnitron-dev/eventemitter {#omnitron-dev-eventemitter}

```bash
pnpm add @omnitron-dev/eventemitter
```

Асинхронно-орієнтований емітер подій (власна реалізація — без залежності від `eventemitter3`), який працює в Node, Bun та браузері. Додає патерни паралельної, послідовної та редукційної (reduce) емісії поверх стандартного синхронного емітера, а також підклас `EnhancedEventEmitter` із шаблонами (wildcards), історією, метриками та плануванням.

Перевірено відповідно до `packages/eventemitter/src/`.

## Чому б не використати звичайний синхронний емітер? {#why-not-just-a-plain-sync-emitter}

Вбудований у Node `EventEmitter` викликає обробники **синхронно** у порядку їхньої реєстрації. Це не підходить для двох поширених сценаріїв:

1. **Асинхронні обробники, які мають виконуватися паралельно** — синхронна емісія не очікує завершення; проміси просто прослизають крізь `.emit()`.
2. **Асинхронні обробники, що формують похідний результат** — немає вбудованого способу виконати згортку (reduce).

Цей пакет вирішує обидві проблеми. Стандартний інтерфейс `on` / `once` / `emit` / `off` збережено, а асинхронні методи `emit*` доповнюють його.

## Швидкий старт {#quick-start}

```typescript
import { EventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EventEmitter();

bus.on('user.created', async (user) => {
  await sendWelcomeEmail(user);
});

await bus.emitParallel('user.created', newUser);
```

> Базовий `EventEmitter` **не** є узагальненим (generic) відносно карти подій і використовує нестрогу типізацію `(event, ...args)`. Для типобезпечних типізованих подій (`emitTyped`), шаблонів (wildcards), історії та метрик використовуйте `EnhancedEventEmitter<TEventMap>` (нижче).

## Чотири патерни емісії {#four-emission-patterns}

| Метод | Поведінка | Сценарій використання |
| ------ | --------- | -------- |
| `emit(event, ...args)` | Синхронний, повертає `boolean` | «Викликати й забути» (fire-and-forget), синхронні обробники |
| `emitParallel(event, ...args)` | Очікує всі обробники одночасно; повертає проміс із масивом результатів | Незалежні побічні ефекти (email + лог + аналітика) |
| `emitSerial(event, ...args)` | Очікує обробники по черзі в порядку реєстрації; повертає проміс із масивом результатів | Конвеєри, чутливі до порядку виконання |
| `emitReduce(event, ...args)` | Послідовно поєднує обробники в ланцюжок; кожен отримує результат попереднього | Формування результату через middleware |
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

Початковим значенням (seed) є аргумент(и), які ви передаєте після назви події; кожен обробник отримує **повернуте значення** попереднього обробника як свій аргумент. У стилі middleware.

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

Корисно, щоб уникнути лавиноподібного запуску обробників, які звертаються до обмежених ресурсів (з’єднань із базою даних, сторонніх API, ресурсомістких для CPU обчислень).

## Керування підписками {#subscription-management}

```typescript
const unsubscribe = bus.subscribe('user.created', handler);
// later:
unsubscribe();

// Or use once:
bus.once('user.created', handleFirstOnly);
```

`subscribe()` повертає функцію `() => void` — це зручніше, ніж `.off()`, під час очищення в React `useEffect`.

## Підписки з шаблонами (wildcard) {#wildcard-subscriptions}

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

`EnhancedEventEmitter<TEventMap>` (підклас `EventEmitter`) додає обробку шаблонів (wildcards) + просторів імен, типізовані карти подій (`onTyped`, `emitTyped`), розширені обробники (`onEnhanced`, `subscribeEnhanced`), підтверджену доставку (`emitAcknowledged`, що приймає або статичний `DeliverySubscriptions`, або лінивого постачальника `() => DeliverySubscriptions`, який обчислюється один раз після завершення перехоплювачів `before` і прив’язує свій протокол доставки до класу-власника через `Symbol.for('@omnitron-dev/eventemitter/ack-owner/v2')`), пакетну обробку (`subscribeBatch`), перехоплювачі (`addInterceptor`), `throttle`/`debounce`, `dispose()`, а також історію, метрики та планування. Його конструктор приймає `{ wildcard?, delimiter?, concurrency? }` — шаблони ввімкнені за замовчуванням, якщо не задано `wildcard: false`. Використовуйте `**` для зіставлення через кілька рівнів розділювачів.

> **Важливо:** Виклик звичайного `.emit(event, ...args)` на `EnhancedEventEmitter` лише перевіряє throttle/debounce і напряму делегує виконання до `super.emit()` — він **ніколи** не викликає слухачів за шаблонами (wildcards), не додає `metadata` і не записує історію чи метрики. Використовуйте `emitEnhanced()`, `emitTyped()` або `emitAcknowledged()` для цих можливостей. Також зверніть увагу, що `EnhancedEventEmitter.emitReduce(event, data, initialValue, metadata?)` має іншу сигнатуру аргументів, ніж базовий `EventEmitter.emitReduce(event, ...args)`.

## Історія {#history}

Історія вбудована в `EnhancedEventEmitter` — увімкніть її, а потім виконуйте запити або повторне відтворення:

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();
bus.enableHistory({ maxSize: 1_000, ttl: 60_000 });   // options: { maxSize?, ttl?, filter?, storage?, metadataOnly? }

bus.emitEnhanced('user.created', user);

await bus.getHistory({ event: /^user\./ });   // EventFilter: { event?: string (substring) | RegExp, from?, to?, tags?, correlationId? }
await bus.replay({ event: 'user.created' });
// Re-fires matching events through the bus (useful for debugging / disaster recovery)
```

За замовчуванням використовується `MemoryEventStorage` (обмежений буфер); за потреби передайте власне сховище `storage`, що реалізує інтерфейс `EventStorage`. Класи `EventHistory` та `MemoryEventStorage` також експортуються, якщо ви хочете налаштувати історію вручну. Параметр `metadataOnly: true` у `enableHistory` фіксується після ввімкнення та пропускає корисне навантаження подій зі збережених записів (виклик `replay()` у такому разі викидає `'Cannot replay metadata-only history'`). Також зверніть увагу, що `EmitOptions.propagate`, `WildcardOptions.maxListeners`, `ListenerOptions.priority`, `ListenerOptions.circuit` та `ErrorHandlingOptions` оголошені в типах як `NOT IMPLEMENTED` у версії `v0.4.49`.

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

Лічильники за подіями, лічильники помилок, затримки. Базовий клас збирача експортується як `MetricsCollector`.

## Заплановані події {#scheduled-emissions}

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

`ScheduleOptions` підтримує `{ delay?, at?, cron?, retry? }`. Усі заплановані події зберігаються виключно в пам’яті та втрачаються при перезапуску процесу (необов’язкове поле `persistent` існує лише в TypeScript-інтерфейсі й **не реалізоване**). Зверніть увагу, що парсер `cron` у `EventScheduler` є мінімальною заглушкою, яка розпізнає лише чотири літеральні вирази (`'* * * * *'`, `'*/5 * * * *'`, `'0 * * * *'`, `'0 0 * * *'`) і мовчки повертається до 1-годинного інтервалу для будь-якого іншого cron-рядка — для продакшн cron-завдань використовуйте [`@omnitron-dev/titan-scheduler`](../titan/modules/scheduler.mdx). Окремий клас `EventScheduler` — `schedule(event, data, options, emitFn)`, `cancel(id)`, `cancelAll()` — також експортується.

## Де використовується в стеку {#where-its-used-in-the-stack}

| Модуль | Для чого |
| ------ | -------- |
| `titan-events` | Основа для `EventsService` / `EventBusService` |
| `titan-telemetry-relay` | Внутрішня шина для записів телеметрії (підклас EventEmitter) |
| Демон Omnitron | Міжпідсистемна сигналізація |
| `titan-pm` | Події життєвого циклу процесів (`process:crash`, `pool:scaled`, …) |
| `titan-discovery` | Події реєстру вузлів |

## Коли використовувати цей пакет, а коли `titan-events` {#when-to-use-this-vs-titan-events}

| Якщо вам… | Використовуйте |
| ------- | --- |
| Потрібен внутрішньопроцесний емітер в одному класі чи модулі | Безпосередньо цей пакет |
| Потрібен інтегрований у Titan модуль із DI, валідацією схем, персистентністю | [`titan-events`](../titan/modules/events.mdx) |
| Потрібні міжпроцесні події з гарантією доставки щонайменше один раз (at-least-once) | [`titan-notifications`](../titan/modules/notifications.mdx) |

Цей пакет є **примітивом**; `titan-events` — це фреймворкова інтеграція навколо нього.

## Продуктивність {#performance}

| Операція | Час |
| -- | ---- |
| Одиночний синхронний `emit()` | < 1 мкс (пошук слухачів на основі `Map`) |
| `emitParallel` з N асинхронними обробниками | визначається найповільнішим обробником |
| `emitSerial` з N асинхронними обробниками | сума всіх обробників + накладні витрати на Promise |
| Зіставлення шаблонів (wildcard) | O(handlers) на кожну подію (лінійний перебір) |
| Підписка / відписка | O(1) |

## Дивіться також {#see-also}

- [titan-events](../titan/modules/events.mdx) — модуль Titan, побудований на цьому пакеті
- [common](./common.md) — споріднена утиліта (`pLimit` забезпечує обмежувач паралелізму)
