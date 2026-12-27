---
sidebar_position: 1
id: "ru/titan/tracing"
slug: "/ru/docs/titan/tracing"
title: "Трассировка"
description: "W3C-совместимое распространение контекста трассировки без внешних зависимостей."
locale: "ru"
canonicalId: "titan/tracing"
canonicalSha256: "75c40e3c1c6758ac"
---

# Трассировка {#tracing}

Titan включает минималистичный слой трассировки, который передаёт
контекст, совместимый со стандартом W3C `traceparent`, через асинхронные
области видимости с помощью `AsyncLocalStorage`.
OpenTelemetry SDK не требуется.

Это базовый уровень. Для полноценной наблюдаемости (экспорт спанов
в коллектор, экземпляры (exemplars), семплирование) добавьте поверх модуль
[`titan-telemetry-relay`](./modules/telemetry-relay) или собственную
интеграцию с OTel.

## Публичный интерфейс {#public-surface}

```typescript
import {
  // From '@omnitron-dev/titan' main entry (re-exports a subset):
  createSpanId,
  createTraceId,
  currentTrace,
  extractTraceparent,
  formatTraceparent,
  parseTraceparent,
  startSpan,
  withTrace,
  type TraceContext,
} from '@omnitron-dev/titan';

// From '@omnitron-dev/titan/tracing' (the full surface):
import {
  INVALID_SPAN_ID,
  INVALID_TRACE_ID,
  TRACE_FLAGS,
  makeTraceContext,
} from '@omnitron-dev/titan/tracing';
```

## `TraceContext` {#tracecontext}

```typescript
interface TraceContext {
  readonly traceId:       string;   // 32 hex chars (16 bytes)
  readonly spanId:        string;   // 16 hex chars (8 bytes)
  readonly parentSpanId?: string;   // undefined for a root span
  readonly flags:         number;   // W3C trace-flags byte; bit 0 = sampled
}
```

Используется поле `flags` (а не `traceFlags`), а поле `traceState`
**отсутствует** — этот тип содержит только часть контекста трассировки W3C
с идентификаторами. Объект неизменяем: создавайте дочерние контексты
с помощью `startSpan()`, а не мутируйте существующий.

Константы:

```typescript
INVALID_TRACE_ID     // '00000000000000000000000000000000'
INVALID_SPAN_ID      // '0000000000000000'
TRACE_FLAGS.SAMPLED  // 0x01
TRACE_FLAGS.NONE     // 0x00   (there is no TRACE_FLAGS.NOT_SAMPLED)
```

## Чтение активного контекста {#reading-the-active-context}

```typescript
const trace = currentTrace();   // TraceContext | undefined
```

Возвращает `undefined`, если в текущей асинхронной области видимости
нет активной трассы.

## Установка контекста {#establishing-a-context}

```typescript
import { makeTraceContext, withTrace, TRACE_FLAGS } from '@omnitron-dev/titan/tracing';

await withTrace(
  makeTraceContext({ traceId, spanId, flags: TRACE_FLAGS.SAMPLED }),
  async () => {
    await this.doWork();    // currentTrace() returns the bound context inside this scope
  }
);
```

Вызов `withTrace(ctx, fn)` устанавливает `ctx` на время выполнения `fn`
(синхронной или асинхронной функции) через `AsyncLocalStorage`, после чего
восстанавливает предыдущий контекст. Функция `makeTraceContext` служит
для удобного создания литерала контекста со значением `flags` по
умолчанию, равным `SAMPLED`.

## Запуск спана {#starting-a-span}

```typescript
import { startSpan, withTrace } from '@omnitron-dev/titan/tracing';

// startSpan(parent?) returns a NEW TraceContext (a child of the
// current trace, or of `parent` if given). It does not take a name
// or attributes, and does not return an `end()` callback.
const span = startSpan();

await withTrace(span, async () => {
  await db.query('SELECT 1');
});
```

Функция `startSpan(parent?)` возвращает новый объект `TraceContext`
с тем же `traceId`, новым `spanId` и полем `parentSpanId`, указывающим
на унаследованный спан. Если родительский контекст (и текущая трасса)
отсутствует, создаётся новая корневая трасса. Здесь **нет** жизненного
цикла спана, атрибутов или метода `end()` — этот модуль отвечает только
за распространение контекста. Замеры времени, атрибуты и экспорт спанов
относятся к вышележащему слою телеметрии (модулю relay или приёмнику
OTel).

## Заголовок W3C `traceparent` {#w3c-traceparent-header}

```typescript
// Parse incoming header
const trace = extractTraceparent('00-T-S-01');     // returns TraceContext
// or:
const trace = parseTraceparent('00-T-S-01');

// Serialise for outgoing
const header = formatTraceparent(trace);            // '00-T-S-01'
```

Netron использует эти вспомогательные функции внутри себя для передачи
контекста трассировки при RPC-вызовах.

## Ручное распространение контекста {#manual-propagation}

`AsyncLocalStorage` не передаёт контекст через рабочие потоки
(worker threads), границы очередей и некоторые реализации пулов
промисов. Сохраняйте и восстанавливайте контекст вручную:

```typescript
const captured = currentTrace();
worker.postMessage({ work, trace: captured });

// On the worker side:
worker.on('message', async ({ work, trace }) => {
  await withTrace(trace, async () => {
    await processWork(work);
  });
});
```

## Антипаттерны {#anti-patterns}

- **Ручное чтение контекста трассировки в бизнес-логике.**
  Это лишает механизм смысла. Доверьтесь автоматическому распространению
  во фреймворке — пусть контекст трассировки прикрепляется к логам
  и исходящим вызовам автоматически.
- **Идентификаторы трасс в теле ошибок.** У ошибок своя структура.
  Корреляция трасс выполняется в агрегаторе логов по полю `traceId`,
  а не путём передачи идентификатора внутри объекта ошибки.
- **Пропуск `withTrace` при пересечении асинхронных границ.** Если
  контекст трассировки не передаётся в рабочий поток, последующая
  работа остаётся несвязанной с исходной трассой. Обязательно
  сохраняйте и восстанавливайте контекст.

→ Назад к [Обзору Titan](./overview.md).
