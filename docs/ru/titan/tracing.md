---
sidebar_position: 1
id: "ru/titan/tracing"
slug: "/ru/docs/titan/tracing"
title: "Трассировка"
description: "W3C-совместимое распространение контекста трассировки без внешних зависимостей."
locale: "ru"
canonicalId: "titan/tracing"
canonicalSha256: "e869e14c9f8a9f2f"
---

# Трассировка {#tracing}

Titan включает минимальный слой трассировки, который передаёт W3C `traceparent`-совместимый контекст через асинхронные области видимости с помощью `AsyncLocalStorage`. SDK OpenTelemetry не требуется.

Это базовая основа. Для полноценной распределённой трассировки (экспорт спанов в коллектор, атрибуты спанов, экземпляры, семплирование) используйте поверх неё SDK и экспортёр OpenTelemetry (обратите внимание, что [`titan-telemetry-relay`](./modules/telemetry-relay) пересылает логи, метрики, события, состояние работоспособности и оповещения, а не спаны трассировки).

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

Поле называется `flags` (а не `traceFlags`), и поле `traceState` **отсутствует** — этот тип содержит только часть контекста трассировки W3C с идентификаторами. Он иммутабелен; создавайте дочерние контексты с помощью `startSpan()`, а не изменяйте существующий.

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

`withTrace(ctx, fn)` устанавливает `ctx` на время выполнения `fn` (синхронной или асинхронной) через `AsyncLocalStorage`, а затем восстанавливает предыдущий контекст. `makeTraceContext` — вспомогательная функция для создания литерала контекста со значением `flags` по умолчанию, равным `SAMPLED`.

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

`startSpan(parent?)` возвращает новый объект `TraceContext`: с тем же `traceId`, новым `spanId` и полем `parentSpanId`, указывающим на унаследованный спан. Если родительского спана (и текущей трассировки) нет, создаётся новая корневая трассировка. Здесь **нет** жизненного цикла спана, атрибутов или метода `end()` — этот модуль отвечает только за распространение контекста. Замер времени спанов, атрибуты, семплирование и экспорт в коллектор относятся к уровню SDK/экспортёра OpenTelemetry, который накладывается поверх (`titan-telemetry-relay` обрабатывает логи, метрики, события, состояние работоспособности и оповещения, но не спаны трассировки).

## Заголовок W3C `traceparent` {#w3c-traceparent-header}

```typescript
// Extract from an incoming headers object / Headers instance:
const traceFromHeaders = extractTraceparent(req.headers);

// Or parse a raw traceparent header string directly:
const trace = parseTraceparent('00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01');

// Serialise for an outgoing request header:
const header = trace ? formatTraceparent(trace) : undefined;
```

В версии `v0.4.51` модуль `@omnitron-dev/titan/tracing` представляет собой самостоятельный примитив распространения контекста — Netron **не** извлекает и не внедряет заголовки `traceparent` автоматически при RPC-вызовах. Подключите `extractTraceparent(req.headers)` + `withTrace` в вашем HTTP middleware и добавляйте `formatTraceparent(currentTrace())` в исходящие вызовы, чтобы передавать трассировку через границы процессов.

## Ручное распространение контекста {#manual-propagation}

`AsyncLocalStorage` не передаётся через потоки воркеров (worker threads), границы очередей и некоторые реализации пулов Promise. Сохраняйте и восстанавливайте контекст вручную:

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

- **Ручное чтение контекста трассировки внутри бизнес-логики.**
  Это сводит на нет смысл такого подхода. Настройте `extractTraceparent` / `withTrace` один раз на входящей границе и `formatTraceparent(currentTrace())` в обёртке исходящего транспорта, чтобы бизнес-методы оставались независимыми от трассировки.
- **Идентификаторы трассировки в полезных нагрузках ошибок.** У ошибок своя собственная структура. Корреляция трассировок происходит в агрегаторе логов по `traceId`, а не путём передачи идентификатора внутри ошибки.
- **Пропуск `withTrace` на асинхронных границах.** Контекст трассировки, который не передаётся в поток воркера, оставляет последующую работу без корреляции. Обязательно сохраняйте и восстанавливайте его.

→ Назад к [обзору Titan](./overview.md).
