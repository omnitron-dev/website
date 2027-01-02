---
sidebar_position: 1
id: "uk/titan/tracing"
slug: "/uk/docs/titan/tracing"
title: "Трасування"
description: "W3C-сумісне поширення контексту трасування без жодних залежностей."
locale: "uk"
canonicalId: "titan/tracing"
canonicalSha256: "ac8177a7643971ff"
---

# Трасування {#tracing}

Titan постачається з мінімальним шаром трасування, який передає сумісний із W3C `traceparent` контекст між асинхронними областями видимості за допомогою `AsyncLocalStorage`.
OpenTelemetry SDK не потрібен.

Це базовий рівень. Для повної спостережуваності (експорт спанів до колектора, екземпляри, семплювання) додайте поверх [`titan-telemetry-relay`](./modules/telemetry-relay) або власну інтеграцію з OTel.

## Публічний інтерфейс {#public-surface}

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

Поле має назву `flags` (не `traceFlags`), і поля `traceState` **немає** — тип містить лише ідентифікаційну частину контексту трасування W3C. Він є незмінним; створюйте дочірні контексти за допомогою `startSpan()`, а не змінюйте його безпосередньо.

Константи:

```typescript
INVALID_TRACE_ID     // '00000000000000000000000000000000'
INVALID_SPAN_ID      // '0000000000000000'
TRACE_FLAGS.SAMPLED  // 0x01
TRACE_FLAGS.NONE     // 0x00   (there is no TRACE_FLAGS.NOT_SAMPLED)
```

## Читання активного контексту {#reading-the-active-context}

```typescript
const trace = currentTrace();   // TraceContext | undefined
```

Повертає `undefined`, якщо в поточній асинхронній області видимості немає активного трасування.

## Встановлення контексту {#establishing-a-context}

```typescript
import { makeTraceContext, withTrace, TRACE_FLAGS } from '@omnitron-dev/titan/tracing';

await withTrace(
  makeTraceContext({ traceId, spanId, flags: TRACE_FLAGS.SAMPLED }),
  async () => {
    await this.doWork();    // currentTrace() returns the bound context inside this scope
  }
);
```

`withTrace(ctx, fn)` встановлює `ctx` на час виконання `fn` (синхронного або асинхронного) через `AsyncLocalStorage`, а потім відновлює попередній контекст.
`makeTraceContext` — це допоміжна функція для створення літералу контексту зі значенням `flags`, яке за замовчуванням дорівнює `SAMPLED`.

## Запуск спану {#starting-a-span}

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

`startSpan(parent?)` повертає новий `TraceContext`: той самий `traceId`, новий `spanId` і `parentSpanId`, встановлений на успадкований спан. Якщо батьківського спану (і поточного трасування) не існує, функція створює нове кореневе трасування.
Тут **немає** життєвого циклу спану, атрибутів чи `end()` — цей модуль відповідає лише за поширення контексту. Вимірювання часу, атрибути й експорт спанів належать до шару телеметрії (модуля ретрансляції або приймача OTel) поверх нього.

## Заголовок W3C `traceparent` {#w3c-traceparent-header}

```typescript
// Extract from an incoming headers object / Headers instance:
const traceFromHeaders = extractTraceparent(req.headers);

// Or parse a raw traceparent header string directly:
const trace = parseTraceparent('00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01');

// Serialise for an outgoing request header:
const header = trace ? formatTraceparent(trace) : undefined;
```

У версії `v0.4.48` модуль `@omnitron-dev/titan/tracing` є автономним примітивом поширення контексту — Netron **не** витягує та не вставляє заголовки `traceparent` автоматично під час RPC-викликів. Підключіть `extractTraceparent(req.headers)` + `withTrace` у вашому HTTP middleware та додавайте `formatTraceparent(currentTrace())` до вихідних викликів під час поширення трасувань між межами процесів.

## Ручне поширення {#manual-propagation}

`AsyncLocalStorage` не поширюється через робочі потоки (worker threads), межі черг або деякі реалізації пулів Promise. Зберігайте та відновлюйте контекст вручну:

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

## Антипатерни {#anti-patterns}

- **Читання контексту трасування вручну всередині бізнес-логіки.**
  Це нівелює сенс підходу. Підключіть `extractTraceparent` / `withTrace` один раз на вхідній межі та `formatTraceparent(currentTrace())` у вашій обгортці вихідного транспорту, щоб бізнес-методи залишалися незалежними від трасування.
- **Ідентифікатори трасування в корисному навантаженні помилок.** Помилки мають власну структуру. Кореляція трасувань відбувається в агрегаторі логів за допомогою `traceId`, а не через передавання ідентифікатора в самій помилці.
- **Пропуск `withTrace` на асинхронних межах.** Контекст трасування, який не поширюється через робочий потік, залишає подальшу роботу некорельованою. Зберігайте та відновлюйте його.

→ Назад до [Огляду Titan](./overview.md).
