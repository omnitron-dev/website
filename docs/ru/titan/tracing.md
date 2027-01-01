---
sidebar_position: 1
id: "ru/titan/tracing"
slug: "/ru/docs/titan/tracing"
title: "Трассировка"
description: "W3C-совместимое распространение контекста трассировки без зависимостей."
locale: "ru"
canonicalId: "titan/tracing"
canonicalSha256: "6563aa71251bb62d"
---

# Трассировка {#tracing}

Titan включает минимальный слой трассировки, который передаёт контекст, совместимый с W3C `traceparent`, через асинхронные области видимости с помощью `AsyncLocalStorage`. SDK OpenTelemetry не требуется.

Это базовая основа. Для полноценной наблюдаемости (экспорт спанов в коллектор, экземпляры, семплирование) подключите поверх [`titan-telemetry-relay`](./modules/telemetry-relay) или собственную интеграцию с OTel.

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

Поле называется `flags` (а не `traceFlags`), и поле `traceState` **отсутствует** — тип содержит только идентификационную часть контекста трассировки W3C. Он неизменяем; создавайте дочерние контексты с помощью `startSpan()`, а не мутируйте его.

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

Возвращает `undefined`, если в текущей асинхронной области видимости нет активной трассировки.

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

`withTrace(ctx, fn)` устанавливает `ctx` на время выполнения `fn` (синхронного или асинхронного) через `AsyncLocalStorage`, а затем восстанавливает предыдущий контекст. `makeTraceContext` — вспомогательная функция для создания литерала контекста со значением `flags` по умолчанию `SAMPLED`.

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

`startSpan(parent?)` возвращает новый `TraceContext`: с тем же `traceId`, новым `spanId` и полем `parentSpanId`, указывающим на унаследованный спан. Если родительского контекста (и текущей трассировки) нет, создаётся новая корневая трассировка. Здесь **нет** жизненного цикла спана, атрибутов или метода `end()` — этот модуль отвечает только за распространение контекста. Замеры времени, атрибуты и экспорт спанов относятся к слою телеметрии поверх него (модуль relay или приёмник OTel).

## Заголовок W3C `traceparent` {#w3c-traceparent-header}

```typescript
// Extract from an incoming headers object / Headers instance:
const traceFromHeaders = extractTraceparent(req.headers);

// Or parse a raw traceparent header string directly:
const trace = parseTraceparent('00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01');

// Serialise for an outgoing request header:
const header = trace ? formatTraceparent(trace) : undefined;
```

В `v0.4.46` `@omnitron-dev/titan/tracing` является автономным примитивом распространения контекста — Netron **не** извлекает и не внедряет заголовки `traceparent` автоматически при RPC-вызовах. Подключите `extractTraceparent(req.headers)` + `withTrace` в вашем HTTP-middleware и добавляйте `formatTraceparent(currentTrace())` к исходящим вызовам при передаче трассировки между процессами.

## Ручное распространение {#manual-propagation}

`AsyncLocalStorage` не распространяется через рабочие потоки (worker threads), границы очередей или некоторые реализации пулов Promise. Сохраняйте и восстанавливайте контекст вручную:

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

- **Ручное чтение контекста трассировки внутри бизнес-логики.** Это теряет смысл. Подключите `extractTraceparent` / `withTrace` один раз на входящей границе и `formatTraceparent(currentTrace())` в обёртке исходящего транспорта, чтобы бизнес-методы оставались независимыми от трассировки.
- **Идентификаторы трассировки в данных ошибок.** Ошибки имеют собственную структуру. Корреляция трассировок происходит в агрегаторе логов по `traceId`, а не путём передачи идентификатора внутри ошибки.
- **Пропуск `withTrace` на асинхронных границах.** Контекст трассировки, который не передаётся в рабочий поток, оставляет последующую работу некоррелированной. Обязательно сохраняйте и восстанавливайте его.

→ Назад к [Обзору Titan](./overview.md).
