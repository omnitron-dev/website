---
sidebar_position: 4
id: "ru/utilities/eventemitter"
slug: "/ru/docs/utilities/eventemitter"
title: "Эмиттер событий (eventemitter)"
description: "Асинхронный эмиттер событий с паттернами parallel, serial и reduce."
locale: "ru"
canonicalId: "utilities/eventemitter"
canonicalSha256: "b266b752a53089e0"
---

# @omnitron-dev/eventemitter {#omnitron-dev-eventemitter}

```bash
pnpm add @omnitron-dev/eventemitter
```

Асинхронный в своей основе эмиттер событий (собственная реализация без зависимости от `eventemitter3`), работающий в Node, Bun и браузере. Расширяет стандартный синхронный эмиттер паттернами параллельной, последовательной и сворачивающей (reduce) отправки событий, а также предоставляет подкласс `EnhancedEventEmitter` с поддержкой масок (wildcard), истории, метрик и планировщика.

Проверено по `packages/eventemitter/src/`.

## Почему не обычный синхронный эмиттер? {#why-not-just-a-plain-sync-emitter}

Встроенный в Node класс `EventEmitter` вызывает обработчики **синхронно** в порядке их регистрации. Это не подходит для двух распространённых сценариев:

1. **Асинхронные обработчики, которые нужно запускать параллельно** — синхронный вызов `emit` не ожидает завершения; промисы просто теряются при вызове `.emit()`.
2. **Асинхронные обработчики, формирующие итоговый результат** — встроенного механизма свёртки (reduce) нет.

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

> Базовый `EventEmitter` **не** параметризован картой событий и использует свободную типизацию `(event, ...args)`. Для типобезопасной работы с картой событий (`emitTyped`), масок (wildcard), истории и метрик используйте `EnhancedEventEmitter<TEventMap>` (описан ниже).

## Четыре паттерна отправки событий {#four-emission-patterns}

| Метод | Поведение | Сценарий использования |
| ----- | --------- | ---------------------- |
| `emit(event, ...args)` | Синхронный, возвращает `boolean` | «Выстрелил и забыл», синхронные обработчики |
| `emitParallel(event, ...args)` | Конкурентно ожидает все обработчики; возвращает массив результатов | Независимые побочные эффекты (email + лог + аналитика) |
| `emitSerial(event, ...args)` | Последовательно ожидает обработчики в порядке регистрации; возвращает массив результатов | Конвейеры, чувствительные к порядку выполнения |
| `emitReduce(event, ...args)` | Связывает обработчики в цепочку; каждый получает возвращённое предыдущим значение | Поэтапное формирование результата в стиле middleware |
| `emitReduceRight(event, ...args)` | То же, что `emitReduce`, но в обратном порядке | Правоассоциативные конвейеры |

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

Начальное значение (seed) передаётся аргументом (или аргументами) после имени события; каждый обработчик получает **возвращаемое значение** предыдущего обработчика в качестве своего аргумента — по принципу middleware.

## Управление параллелизмом {#concurrency-control}

```typescript
const bus = new EventEmitter(3);     // or: bus.setConcurrency(3)

bus.on('image.process', heavyTransform);

// Even if you emit 100 events in a tight loop, at most 3
// instances of heavyTransform run concurrently.
for (const img of images) {
  bus.emitParallel('image.process', img);
}
```

Полезно для предотвращения лавинообразной нагрузки от обработчиков, обращающихся к ограниченным ресурсам (подключениям к БД, сторонним API, задачам с высокой нагрузкой на CPU).

## Управление подписками {#subscription-management}

```typescript
const unsubscribe = bus.subscribe('user.created', handler);
// later:
unsubscribe();

// Or use once:
bus.once('user.created', handleFirstOnly);
```

Метод `subscribe()` возвращает функцию `() => void` — это удобнее, чем `.off()`, например при очистке эффекта в `useEffect` в React.

## Подписки по шаблону (wildcard) {#wildcard-subscriptions}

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

`EnhancedEventEmitter<TEventMap>` (подкласс `EventEmitter`) добавляет поддержку масок и пространств имён, типизированных карт событий (`onTyped`, `emitTyped`), расширенных обработчиков (`onEnhanced`, `subscribeEnhanced`), доставки с подтверждением (`emitAcknowledged`, принимающего либо статический объект `DeliverySubscriptions`, либо ленивую фабрику `() => DeliverySubscriptions`, которая вычисляется один раз после завершения перехватчиков `before`, и привязывающего свой протокол доставки к классу-владельцу через `Symbol.for('@omnitron-dev/eventemitter/ack-owner/v2')`), пакетной обработки (`subscribeBatch`), перехватчиков (`addInterceptor`), `throttle`/`debounce`, `dispose()`, а также истории, метрик и планирования. Его конструктор принимает `{ wildcard?, delimiter?, concurrency? }` — маски включены по умолчанию, если не передано `wildcard: false`. Используйте `**` для сопоставления через несколько уровней разделителей.

> **Важно:** Вызов обычного `.emit(event, ...args)` на `EnhancedEventEmitter` лишь проверяет `throttle`/`debounce` и делегирует выполнение напрямую в `super.emit()` — он **никогда** не вызывает wildcard-слушателей, не прикрепляет `metadata` и не записывает историю или метрики. Для этих возможностей используйте `emitEnhanced()`, `emitTyped()` или `emitAcknowledged()`. Также обратите внимание, что `EnhancedEventEmitter.emitReduce(event, data, initialValue, metadata?)` принимает другую сигнатуру аргументов, нежели базовый `EventEmitter.emitReduce(event, ...args)`.

## История событий {#history}

История встроена в `EnhancedEventEmitter` — включите её, а затем делайте запросы или воспроизводите события:

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();
bus.enableHistory({ maxSize: 1_000, ttl: 60_000 });   // options: { maxSize?, ttl?, filter?, storage?, metadataOnly? }

bus.emitEnhanced('user.created', user);

await bus.getHistory({ event: 'user.*' });   // EventFilter: { event?, from?, to?, tags?, correlationId? }
await bus.replay({ event: 'user.created' });
// Re-fires matching events through the bus (useful for debugging / disaster recovery)
```

По умолчанию используется `MemoryEventStorage` (ограниченный буфер); при необходимости передайте собственное хранилище `storage`, реализующее интерфейс `EventStorage`. Классы `EventHistory` и `MemoryEventStorage` также экспортируются, если вы хотите настроить историю вручную. Параметр `metadataOnly: true` в `enableHistory` после включения остаётся активным и исключает полезную нагрузку событий из сохраняемых записей (вызов `replay()` в этом режиме выбрасывает ошибку `'Cannot replay metadata-only history'`). Также учтите, что поля `EmitOptions.propagate`, `WildcardOptions.maxListeners`, `ListenerOptions.priority`, `ListenerOptions.circuitBreaker` и `ErrorHandlingOptions` в версии `v0.4.48` объявлены в типах с пометкой `NOT IMPLEMENTED`.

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

Собираются счётчики по каждому событию, число ошибок и задержка (latency). Базовый класс сборщика экспортируется как `MetricsCollector`.

## Запланированная отправка событий {#scheduled-emissions}

Планирование встроено в `EnhancedEventEmitter` через метод `schedule()`:

```typescript
const bus = new EnhancedEventEmitter();

// Fire once in 5 seconds:
bus.schedule('reminder.fire', { userId }, { delay: 5_000 });

// Fire at a specific time:
const id = bus.schedule('report.run', {}, { at: new Date('2026-01-01T00:00:00Z') });

// Cancel:
bus.cancelSchedule(id);
```

`ScheduleOptions` поддерживает `{ delay?, at?, cron?, retry? }`. Все запланированные отправки хранятся строго в памяти и теряются при перезапуске процесса (опциональное поле `persistent` присутствует только в TypeScript-интерфейсе и **не реализовано**). Учтите, что парсер `cron` в `EventScheduler` представляет собой минимальную заглушку, распознающую лишь четыре буквальных выражения (`'* * * * *'`, `'*/5 * * * *'`, `'0 * * * *'`, `'0 0 * * *'`) и без предупреждения откатывающуюся к интервалу в 1 час для любой другой cron-строки — для промышленных cron-задач используйте [`@omnitron-dev/titan-scheduler`](../titan/modules/scheduler.mdx). Отдельный класс `EventScheduler` — с методами `schedule(event, data, options, emitFn)`, `cancel(id)`, `cancelAll()` — также экспортируется.

## Где используется в стеке {#where-its-used-in-the-stack}

| Модуль | Назначение |
| ------ | ---------- |
| `titan-events` | Основа для `EventsService` / `EventBusService` |
| `titan-telemetry-relay` | Внутренняя шина для записей телеметрии (подкласс EventEmitter) |
| Демон Omnitron | Межподсистемная сигнализация |
| `titan-pm` | События жизненного цикла процессов (`process:crash`, `pool:scaled`, …) |
| `titan-discovery` | События реестра узлов |

## Когда использовать этот пакет, а когда `titan-events` {#when-to-use-this-vs-titan-events}

| Если вам нужно… | Используйте |
| --------------- | ----------- |
| Внутрипроцессный эмиттер в одном классе или модуле | Напрямую этот пакет |
| Модуль, интегрированный с Titan, с DI, валидацией схем и персистентностью | [`titan-events`](../titan/modules/events.mdx) |
| Межпроцессные события с гарантией доставки «хотя бы один раз» | [`titan-notifications`](../titan/modules/notifications.mdx) |

Этот пакет — **базовый примитив**, а `titan-events` — интеграция с фреймворком поверх него.

## Производительность {#performance}

| Операция | Время |
| -------- | ----- |
| Одиночный синхронный `emit()` | < 1 мкс (поиск слушателей на основе `Map`) |
| `emitParallel` с N асинхронными обработчиками | определяется самым медленным обработчиком |
| `emitSerial` с N асинхронными обработчиками | сумма времени всех обработчиков + накладные расходы Promise |
| Сопоставление с маской (wildcard) | O(handlers) на каждую отправку (линейный перебор) |
| Подписка / отписка | O(1) |

## См. также {#see-also}

- [titan-events](../titan/modules/events.mdx) — модуль Titan, построенный на базе этого пакета
- [common](./common.md) — родственная утилита (`pLimit` обеспечивает работу ограничителя параллелизма)
