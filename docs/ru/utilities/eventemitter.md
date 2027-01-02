---
sidebar_position: 4
id: "ru/utilities/eventemitter"
slug: "/ru/docs/utilities/eventemitter"
title: "Эмиттер событий (eventemitter)"
description: "Асинхронный эмиттер событий с паттернами parallel/serial/reduce."
locale: "ru"
canonicalId: "utilities/eventemitter"
canonicalSha256: "5ff4f0de66354d58"
---

# @omnitron-dev/eventemitter {#omnitron-dev-eventemitter}

```bash
pnpm add @omnitron-dev/eventemitter
```

Асинхронный по умолчанию эмиттер событий (собственная реализация — без зависимости от `eventemitter3`), который работает в Node, Bun и браузере. Добавляет паттерны параллельной, последовательной и свёрточной (reduce) отправки событий поверх стандартного синхронного эмиттера, а также подкласс `EnhancedEventEmitter` с поддержкой подстановочных знаков, истории, метрик и планировщика.

Проверено по `packages/eventemitter/src/`.

## Почему недостаточно обычного синхронного эмиттера? {#why-not-just-a-plain-sync-emitter}

Встроенный в Node `EventEmitter` вызывает обработчики **синхронно** в порядке их регистрации. Это не подходит для двух распространённых сценариев:

1. **Асинхронные обработчики, которые нужно запускать параллельно** — синхронный вызов не ожидает завершения; промисы просто теряются при вызове `.emit()`.
2. **Асинхронные обработчики, формирующие итоговый результат** — встроенного механизма свёртки нет.

Этот пакет решает обе задачи. Стандартный интерфейс `on` / `once` / `emit` / `off` сохранён, а асинхронные методы `emit*` дополняют его.

## Быстрый старт {#quick-start}

```typescript
import { EventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EventEmitter();

bus.on('user.created', async (user) => {
  await sendWelcomeEmail(user);
});

await bus.emitParallel('user.created', newUser);
```

> Базовый `EventEmitter` **не** параметризован картой событий и использует свободную типизацию `(event, ...args)`. Для типобезопасных событий по карте (`emitTyped`), подстановочных знаков, истории и метрик используйте `EnhancedEventEmitter<TEventMap>` (описан ниже).

## Четыре паттерна отправки событий {#four-emission-patterns}

| Метод | Поведение | Сценарий использования |
| ----- | --------- | ---------------------- |
| `emit(event, ...args)` | Синхронный, возвращает `boolean` | Отправка без ожидания результата (fire-and-forget), синхронные обработчики |
| `emitParallel(event, ...args)` | Ожидает все обработчики одновременно; возвращает массив результатов | Независимые побочные эффекты (email + лог + аналитика) |
| `emitSerial(event, ...args)` | Ожидает обработчики по очереди в порядке регистрации; возвращает массив результатов | Конвейеры, чувствительные к порядку выполнения |
| `emitReduce(event, ...args)` | Выстраивает обработчики в цепочку; каждый получает результат предыдущего | Пошаговая сборка результата в стиле middleware |
| `emitReduceRight(event, ...args)` | Аналогично `emitReduce`, но в обратном порядке | Правоассоциативные конвейеры |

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

Начальное значение (seed) передаётся в аргументе (или аргументах) сразу после имени события; каждый обработчик получает **возвращаемое значение** предыдущего обработчика в качестве своего аргумента. В стиле middleware.

## Ограничение параллелизма {#concurrency-control}

```typescript
const bus = new EventEmitter(3);     // or: bus.setConcurrency(3)

bus.on('image.process', heavyTransform);

// Even if you emit 100 events in a tight loop, at most 3
// instances of heavyTransform run concurrently.
for (const img of images) {
  bus.emitParallel('image.process', img);
}
```

Полезно, чтобы избежать лавинообразного запуска обработчиков, обращающихся к ограниченным ресурсам (подключения к базе данных, сторонние API, ресурсоёмкие вычисления на CPU).

## Управление подписками {#subscription-management}

```typescript
const unsubscribe = bus.subscribe('user.created', handler);
// later:
unsubscribe();

// Or use once:
bus.once('user.created', handleFirstOnly);
```

`subscribe()` возвращает функцию `() => void` — это удобнее, чем `.off()`, при очистке в React `useEffect`.

## Подписки с подстановочными знаками {#wildcard-subscriptions}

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

`EnhancedEventEmitter<TEventMap>` (подкласс `EventEmitter`) добавляет поддержку подстановочных знаков и пространств имён, типизированные карты событий (`onTyped`, `emitTyped`), расширенные обработчики (`onEnhanced`, `subscribeEnhanced`), доставку с подтверждением (`emitAcknowledged`, принимающий либо статический объект `DeliverySubscriptions`, либо ленивую функцию-поставщик `() => DeliverySubscriptions`, которая вычисляется один раз после завершения перехватчиков `before` и привязывает свой протокол доставки к классу-владельцу через `Symbol.for('@omnitron-dev/eventemitter/ack-owner/v2')`), пакетную обработку (`subscribeBatch`), перехватчики (`addInterceptor`), `throttle`/`debounce`, `dispose()`, а также историю, метрики и планирование. Его конструктор принимает `{ wildcard?, delimiter?, concurrency? }` — подстановочные знаки включены по умолчанию, если не передано `wildcard: false`. Используйте `**` для сопоставления через несколько уровней разделителей.

> **Важно:** Вызов обычного `.emit(event, ...args)` на `EnhancedEventEmitter` проверяет только `throttle`/`debounce` и делегирует выполнение напрямую в `super.emit()` — он **никогда** не вызывает слушателей с подстановочными знаками, не прикрепляет `metadata` и не записывает историю или метрики. Для этих возможностей используйте `emitEnhanced()`, `emitTyped()` или `emitAcknowledged()`. Также учтите, что `EnhancedEventEmitter.emitReduce(event, data, initialValue, metadata?)` принимает другую сигнатуру аргументов по сравнению с базовым `EventEmitter.emitReduce(event, ...args)`.

## История событий {#history}

История событий встроена в `EnhancedEventEmitter` — включите её, а затем делайте выборки или воспроизводите события:

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();
bus.enableHistory({ maxSize: 1_000, ttl: 60_000 });   // options: { maxSize?, ttl?, filter?, storage?, metadataOnly? }

bus.emitEnhanced('user.created', user);

await bus.getHistory({ event: /^user\./ });   // EventFilter: { event?: string (substring) | RegExp, from?, to?, tags?, correlationId? }
await bus.replay({ event: 'user.created' });
// Re-fires matching events through the bus (useful for debugging / disaster recovery)
```

По умолчанию используется хранилище `MemoryEventStorage` (ограниченный буфер); при необходимости передайте собственный `storage`, реализующий интерфейс `EventStorage`. Классы `EventHistory` и `MemoryEventStorage` также экспортируются, если вы хотите настроить историю вручную. Параметр `metadataOnly: true` в `enableHistory` после включения остаётся активным и исключает полезную нагрузку событий из сохраняемых записей (вызов `replay()` в этом случае выбрасывает ошибку `'Cannot replay metadata-only history'`). Также обратите внимание, что `EmitOptions.propagate`, `WildcardOptions.maxListeners`, `ListenerOptions.priority`, `ListenerOptions.circuit` и `ErrorHandlingOptions` объявлены в типах как `NOT IMPLEMENTED` в версии `v0.4.48`.

## Метрики {#metrics}

Метрики также встроены в `EnhancedEventEmitter`:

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

Считаются количество событий каждого типа, количество ошибок и задержка. Внутренний класс сборщика экспортируется как `MetricsCollector`.

## Отложенная и периодическая отправка {#scheduled-emissions}

Планирование отправки встроено в `EnhancedEventEmitter` через метод `schedule()`:

```typescript
const bus = new EnhancedEventEmitter();

// Fire once in 5 seconds:
bus.schedule('reminder.fire', { userId }, { delay: 5_000 });

// Fire at a specific time:
const id = bus.schedule('report.run', {}, { at: new Date('2026-01-01T00:00:00Z') });

// Cancel:
bus.cancelSchedule(id);
```

`ScheduleOptions` поддерживает `{ delay?, at?, cron?, retry? }`. Все запланированные события хранятся строго в памяти и теряются при перезапуске процесса (необязательное поле `persistent` присутствует только в TypeScript-интерфейсе и **не реализовано**). Учтите, что парсер `cron` в `EventScheduler` представляет собой минимальную заглушку, распознающую только четыре буквальных выражения (`'* * * * *'`, `'*/5 * * * *'`, `'0 * * * *'`, `'0 0 * * *'`) и без предупреждения переключающуюся на интервал в 1 час для любых других cron-строк — для промышленных cron-задач используйте [`@omnitron-dev/titan-scheduler`](../titan/modules/scheduler.mdx). Отдельный класс `EventScheduler` — с методами `schedule(event, data, options, emitFn)`, `cancel(id)`, `cancelAll()` — также экспортируется.

## Где используется в стеке {#where-its-used-in-the-stack}

| Модуль | Назначение |
| ------ | ---------- |
| `titan-events` | Основа для `EventsService` / `EventBusService` |
| `titan-telemetry-relay` | Внутренняя шина для записей телеметрии (подкласс EventEmitter) |
| Демон Omnitron | Сигнализация между подсистемами |
| `titan-pm` | События жизненного цикла процессов (`process:crash`, `pool:scaled`, …) |
| `titan-discovery` | События реестра узлов |

## Когда использовать этот пакет, а когда `titan-events` {#when-to-use-this-vs-titan-events}

| Если вам… | Используйте |
| --------- | ----------- |
| Нужен внутрипроцессный эмиттер в одном классе или модуле | Этот пакет напрямую |
| Нужен интегрированный с Titan модуль с DI, валидацией схем и сохранением состояния | [`titan-events`](../titan/modules/events.mdx) |
| Нужны межпроцессные события с гарантией доставки не менее одного раза | [`titan-notifications`](../titan/modules/notifications.mdx) |

Этот пакет — **примитив**; `titan-events` — интеграция уровня фреймворка вокруг него.

## Производительность {#performance}

| Операция | Время |
| -------- | ----- |
| Одиночный синхронный `emit()` | < 1 мкс (поиск слушателей через `Map`) |
| `emitParallel` с N асинхронными обработчиками | определяется самым медленным обработчиком |
| `emitSerial` с N асинхронными обработчиками | сумма всех обработчиков + накладные расходы Promise |
| Сопоставление с подстановочным знаком | O(число обработчиков) на событие (линейный перебор) |
| Подписка / отписка | O(1) |

## Смотрите также {#see-also}

- [titan-events](../titan/modules/events.mdx) — модуль Titan, построенный на этом пакете
- [common](./common.md) — родственная утилита (`pLimit` лежит в основе ограничителя параллелизма)
