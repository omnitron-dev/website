---
sidebar_position: 4
id: "ru/utilities/eventemitter"
slug: "/ru/docs/utilities/eventemitter"
title: "Эмиттер событий (eventemitter)"
description: "Асинхронный эмиттер событий с паттернами parallel, serial и reduce."
locale: "ru"
canonicalId: "utilities/eventemitter"
canonicalSha256: "fffd34ced15dffa7"
---

# @omnitron-dev/eventemitter {#omnitron-dev-eventemitter}

```bash
pnpm add @omnitron-dev/eventemitter
```

Асинхронный в своей основе эмиттер событий (собственная реализация — без зависимости `eventemitter3`), работающий в Node, Bun и браузере. Добавляет паттерны параллельной, последовательной и сворачивающей (reduce) отправки событий поверх стандартного синхронного эмиттера, а также подкласс `EnhancedEventEmitter` с поддержкой подстановочных знаков (wildcard), истории, метрик и планирования.

Проверено по исходному коду `packages/eventemitter/src/`.

## Почему недостаточно обычного синхронного эмиттера? {#why-not-just-a-plain-sync-emitter}

Встроенный в Node `EventEmitter` вызывает обработчики **синхронно** в порядке их регистрации. Это не подходит для двух распространённых сценариев:

1. **Асинхронные обработчики, которые должны выполняться параллельно** — синхронная отправка не ждёт их завершения; промисы просто проскакивают мимо `.emit()`.
2. **Асинхронные обработчики, формирующие итоговое значение** — встроенного способа выполнить свёртку (reduce) нет.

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

> Базовый класс `EventEmitter` **не** является обобщённым (generic) по карте событий и использует нестрогую типизацию `(event, ...args)`. Для типобезопасных событий с картой типов (`emitTyped`), подстановочных знаков, истории и метрик используйте `EnhancedEventEmitter<TEventMap>` (описан ниже).

## Четыре паттерна отправки событий {#four-emission-patterns}

| Метод | Поведение | Сценарий использования |
| ----- | --------- | ---------------------- |
| `emit(event, ...args)` | Синхронный, возвращает `boolean` | Отправка без ожидания результата («выстрелил и забыл»), синхронные обработчики |
| `emitParallel(event, ...args)` | Ожидает все обработчики одновременно; возвращает массив результатов | Независимые побочные эффекты (email + журнал + аналитика) |
| `emitSerial(event, ...args)` | Ожидает обработчики по очереди в порядке регистрации; возвращает массив результатов | Конвейеры, чувствительные к порядку выполнения |
| `emitReduce(event, ...args)` | Выстраивает обработчики в цепочку; каждый получает возвращённое предыдущим значение | Поэтапное формирование результата через middleware |
| `emitReduceRight(event, ...args)` | Как `emitReduce`, но в обратном порядке | Правоассоциативные конвейеры |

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

Начальным значением служат аргумент или аргументы, переданные после имени события; каждый обработчик получает в качестве аргумента **возвращаемое значение** предыдущего. Подход в стиле middleware.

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

Полезно для предотвращения лавинообразной нагрузки от обработчиков, обращающихся к ограниченным ресурсам (подключения к БД, сторонние API, задачи с интенсивным использованием CPU).

## Управление подписками {#subscription-management}

```typescript
const unsubscribe = bus.subscribe('user.created', handler);
// later:
unsubscribe();

// Or use once:
bus.once('user.created', handleFirstOnly);
```

Метод `subscribe()` возвращает функцию `() => void` — это удобнее, чем `.off()`, при очистке в `useEffect` в React.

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
// history, and metrics.
await bus.emitEnhanced('user.created', user);    // matches
await bus.emitEnhanced('user.deleted', user);    // matches
await bus.emitEnhanced('order.placed', order);   // doesn't match
```

`EnhancedEventEmitter<TEventMap>` (подкласс `EventEmitter`) добавляет поддержку подстановочных знаков и пространств имён, типизированных карт событий (`onTyped`, `emitTyped`), расширенных обработчиков (`onEnhanced`, `subscribeEnhanced`), доставки с подтверждением (`emitAcknowledged`, принимающей либо статический объект `DeliverySubscriptions`, либо ленивую фабрику `() => DeliverySubscriptions`, которая вычисляется один раз после завершения перехватчиков `before` и привязывает протокол доставки к классу-владельцу через `Symbol.for('@omnitron-dev/eventemitter/ack-owner/v2')`), пакетной обработки (`subscribeBatch`), перехватчиков (`addInterceptor`), `throttle`/`debounce`, `dispose()`, а также истории, метрик и планирования. Его конструктор принимает `{ wildcard?, delimiter?, concurrency? }` — подстановочные знаки включены по умолчанию, если не указано `wildcard: false`. Используйте `**` для сопоставления через несколько уровней разделителей.

> **Важно:** вызов обычного `.emit(event, ...args)` у `EnhancedEventEmitter` проверяет только `throttle`/`debounce` и напрямую делегирует выполнение `super.emit()` — он **никогда** не вызывает слушателей с подстановочными знаками, не прикрепляет `metadata` и не записывает историю или метрики. Для этих возможностей используйте `emitEnhanced()`, `emitTyped()` или `emitAcknowledged()`. Также обратите внимание, что сигнатура `EnhancedEventEmitter.emitReduce(event, data, initialValue, metadata?)` отличается от базовой `EventEmitter.emitReduce(event, ...args)`.

## История {#history}

История встроена в `EnhancedEventEmitter` — включите её, а затем запрашивайте или воспроизводите события:

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();
bus.enableHistory({ maxSize: 1_000, ttl: 60_000 });   // options: { maxSize?, ttl?, filter?, storage? }

await bus.emitEnhanced('user.created', user);

await bus.getHistory({ event: 'user.*' });   // EventFilter: { event?, from?, to?, tags?, correlationId? }
await bus.replay({ event: 'user.created' });
// Re-fires matching events through the bus (useful for debugging / disaster recovery)
```

По умолчанию используется `MemoryEventStorage` (буфер ограниченного размера); вы можете передать собственную реализацию `storage`, соответствующую интерфейсу `EventStorage`. Классы `EventHistory` и `MemoryEventStorage` также экспортируются, если вы хотите подключить историю вручную.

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

Счётчики по каждому событию, количество ошибок, задержки. Базовый класс сборщика метрик экспортируется как `MetricsCollector`.

## Отправка событий по расписанию {#scheduled-emissions}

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

`ScheduleOptions` поддерживает `{ delay?, at?, cron?, retry? }`. Все запланированные отправки хранятся строго в памяти и теряются при перезапуске процесса (необязательное поле `persistent` существует только в TypeScript-интерфейсе и **не реализовано**). Отдельный класс `EventScheduler` — `schedule(event, data, options, emitFn)`, `cancel(id)`, `cancelAll()` — также экспортируется.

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
| Нужны межпроцессные события с гарантией доставки не менее одного раза (at-least-once) | [`titan-notifications`](../titan/modules/notifications.mdx) |

Этот пакет является **базовым примитивом**; `titan-events` — это интеграция с фреймворком вокруг него.

## Производительность {#performance}

| Операция | Время |
| -------- | ----- |
| Одиночный синхронный `emit()` | < 1 мкс (поиск слушателей на основе `Map`) |
| `emitParallel` с N асинхронными обработчиками | определяется самым медленным обработчиком |
| `emitSerial` с N асинхронными обработчиками | сумма времени всех обработчиков + накладные расходы на `Promise` |
| Сопоставление с подстановочным знаком | O(handlers) на отправку (линейный перебор) |
| Подписка / отписка | O(1) |

## Смотрите также {#see-also}

- [titan-events](../titan/modules/events.mdx) — модуль Titan, построенный на базе этого пакета
- [common](./common.md) — смежная утилита (`pLimit` обеспечивает работу ограничителя параллелизма)
