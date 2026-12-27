---
sidebar_position: 4
id: "ru/utilities/eventemitter"
slug: "/ru/docs/utilities/eventemitter"
title: "Эмиттер событий (eventemitter)"
description: "Асинхронный эмиттер событий с поддержкой параллельного, последовательного и редуцирующего (reduce) выполнения."
locale: "ru"
canonicalId: "utilities/eventemitter"
canonicalSha256: "68f3d536b02008db"
---

# @omnitron-dev/eventemitter {#omnitron-dev-eventemitter}

```bash
pnpm add @omnitron-dev/eventemitter
```

Асинхронный эмиттер событий (собственная реализация без зависимости от `eventemitter3`), работающий в Node, Bun и браузере. Добавляет паттерны параллельной, последовательной и редуцирующей (reduce) генерации событий поверх стандартного синхронного эмиттера, а также подкласс `EnhancedEventEmitter` с подстановочными символами (wildcards), историей, метриками и планированием.

Проверено по исходному коду в `packages/eventemitter/src/`.

## Почему недостаточно обычного синхронного эмиттера? {#why-not-just-a-plain-sync-emitter}

Встроенный в Node класс `EventEmitter` вызывает обработчики **синхронно** в порядке их регистрации. Это не подходит для двух распространённых сценариев:

1. **Асинхронные обработчики, которые должны выполняться параллельно** — синхронный вызов не ожидает их завершения; промисы просто проскальзывают мимо `.emit()`.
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

> Базовый `EventEmitter` **не** параметризован картой событий и использует свободную типизацию `(event, ...args)`. Для типобезопасных событий с картой типов (`emitTyped`), подстановочных символов, истории и метрик используйте `EnhancedEventEmitter<TEventMap>` (см. ниже).

## Четыре паттерна генерации событий {#four-emission-patterns}

| Метод | Поведение | Сценарий использования |
| ------ | --------- | -------- |
| `emit(event, ...args)` | Синхронный, возвращает `boolean` | Запуск без ожидания результата (fire-and-forget), синхронные обработчики |
| `emitParallel(event, ...args)` | Ожидает выполнения всех обработчиков одновременно; возвращает массив результатов в промисе | Независимые побочные эффекты (email + логирование + аналитика) |
| `emitSerial(event, ...args)` | Ожидает обработчики по одному в порядке регистрации; возвращает массив результатов в промисе | Конвейеры, чувствительные к порядку выполнения |
| `emitReduce(event, ...args)` | Выстраивает обработчики в цепочку; каждый получает результат предыдущего | Поэтапная сборка результата через middleware |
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

Начальным значением (seed) выступают аргументы, переданные после имени события; каждый обработчик получает **возвращаемое значение** предыдущего в качестве своего аргумента — в стиле middleware.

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

Полезно для предотвращения лавинообразной нагрузки от обработчиков, обращающихся к ограниченным ресурсам (подключениям к базе данных, сторонним API, ресурсоёмким вычислениям на CPU).

## Управление подписками {#subscription-management}

```typescript
const unsubscribe = bus.subscribe('user.created', handler);
// later:
unsubscribe();

// Or use once:
bus.once('user.created', handleFirstOnly);
```

Метод `subscribe()` возвращает функцию `() => void` — это удобнее, чем вызов `.off()` при очистке в `useEffect` в React.

## Подписки с подстановочными символами {#wildcard-subscriptions}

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

`EnhancedEventEmitter` (подкласс `EventEmitter`) добавляет поддержку подстановочных символов и пространств имён, а также историю, метрики и планирование. Его конструктор принимает объект `{ wildcard?, delimiter?, concurrency? }` — подстановочные символы включены по умолчанию, если не задано `wildcard: false`. Используйте `**` для сопоставления через несколько уровней разделителей.

## История {#history}

История встроена в `EnhancedEventEmitter` — включите её, а затем выполняйте запросы или повторное воспроизведение:

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();
bus.enableHistory({ maxSize: 1_000, ttl: 60_000 });   // options: { maxSize?, ttl?, filter?, storage? }

bus.emit('user.created', user);

await bus.getHistory({ event: 'user.*' });   // EventFilter: { event?, from?, to?, tags?, correlationId? }
await bus.replay({ event: 'user.created' });
// Re-fires matching events through the bus (useful for debugging / disaster recovery)
```

По умолчанию используется `MemoryEventStorage` (ограниченный буфер); вы можете передать собственный `storage`, реализующий интерфейс `EventStorage`. Классы `EventHistory` и `MemoryEventStorage` также экспортируются, если вы хотите подключить историю вручную.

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

Счётчики по каждому событию, количество ошибок, задержка (latency). Базовый класс сборщика экспортируется как `MetricsCollector`.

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

`ScheduleOptions` имеет вид `{ delay?, at?, cron?, retry?, persistent? }`. Автономный класс `EventScheduler` с методами `schedule(event, data, options, emitFn)`, `cancel(id)` и `cancelAll()` также экспортируется.

## Где используется в стеке {#where-its-used-in-the-stack}

| Модуль | Назначение |
| ------ | -------- |
| `titan-events` | Основа для `EventsService` / `EventBusService` |
| `titan-telemetry-relay` | Внутренняя шина для записей телеметрии (подкласс EventEmitter) |
| Демон Omnitron | Сигнализация между подсистемами |
| `titan-pm` | События жизненного цикла процессов (`process:crash`, `pool:scaled`, …) |
| `titan-discovery` | События реестра узлов |

## Когда использовать этот пакет, а когда `titan-events` {#when-to-use-this-vs-titan-events}

| Если вам… | Используйте |
| ------- | --- |
| Нужен внутрипроцессный эмиттер в одном классе или модуле | Этот пакет напрямую |
| Нужен интегрированный с Titan модуль с DI, валидацией схем и сохранением состояния | [`titan-events`](../titan/modules/events.mdx) |
| Нужны межпроцессные события с гарантией доставки не менее одного раза (at-least-once) | [`titan-notifications`](../titan/modules/notifications.mdx) |

Этот пакет является **базовым примитивом**, а `titan-events` — это его интеграция в фреймворк.

## Производительность {#performance}

| Операция | Время |
| -- | ---- |
| Одиночный синхронный `emit()` | < 1 мкс (поиск слушателей на основе Map) |
| `emitParallel` с N асинхронными обработчиками | определяется самым медленным обработчиком |
| `emitSerial` с N асинхронными обработчиками | сумма времени всех обработчиков + накладные расходы Promise |
| Сопоставление по подстановочному символу | O(handlers) на каждую отправку (линейный перебор) |
| Подписка / отписка | O(1) |

## Смотрите также {#see-also}

- [titan-events](../titan/modules/events.mdx) — модуль Titan, построенный на базе этого пакета
- [common](./common.md) — родственная утилита (`pLimit` обеспечивает работу ограничителя параллелизма)
