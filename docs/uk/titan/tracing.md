---
sidebar_position: 1
id: "uk/titan/tracing"
slug: "/uk/docs/titan/tracing"
title: "Трасування"
description: "Поширення контексту трасування, сумісного з W3C, без жодних залежностей."
locale: "uk"
canonicalId: "titan/tracing"
canonicalSha256: "936331cb8f91b894"
---

# Трасування {#tracing}

Titan постачається з мінімальним шаром трасування, який передає
сумісний із W3C `traceparent` контекст крізь асинхронні області
видимості за допомогою `AsyncLocalStorage`.
OpenTelemetry SDK не потрібен.

Це базова основа. Для повноцінного розподіленого трасування (експорт
спанів до колектора, атрибути спанів, зразки (exemplars), семплінг)
додайте поверх OpenTelemetry SDK та експортер (зверніть увагу, що
[`titan-telemetry-relay`](./modules/telemetry-relay) ретранслює логи,
метрики, події, стан здоров’я та сповіщення, а не спани трасування).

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

Поле має назву `flags` (не `traceFlags`), і поля `traceState` **немає** —
тип містить лише ідентифікаторну частину контексту трасування W3C. Він
незмінний; створюйте дочірні контексти за допомогою `startSpan()`, а не
змінюйте його напряму.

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

Повертає `undefined`, якщо в поточній асинхронній області видимості
немає активного трасування.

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

`withTrace(ctx, fn)` встановлює `ctx` на час виконання `fn` (синхронного
або асинхронного) через `AsyncLocalStorage`, а потім відновлює попередній
контекст. `makeTraceContext` — це допоміжна функція для створення
літерала контексту, де `flags` за замовчуванням має значення `SAMPLED`.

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

`startSpan(parent?)` повертає новий `TraceContext`: той самий `traceId`,
новий `spanId` і `parentSpanId`, встановлений на успадкований спан. Якщо
батьківського спана (і поточного трасування) не існує, функція створює
нове кореневе трасування. Тут **немає** життєвого циклу спана, атрибутів
чи `end()` — цей модуль призначений лише для поширення контексту.
Вимірювання часу спанів, атрибути, семплінг та експорт до колектора
належать OpenTelemetry SDK або експортеру поверх цього модуля
(`titan-telemetry-relay` обробляє логи, метрики, події, стан здоров’я та
сповіщення, а не спани трасування).

## Заголовок W3C `traceparent` {#w3c-traceparent-header}

```typescript
// Extract from an incoming headers object / Headers instance:
const traceFromHeaders = extractTraceparent(req.headers);

// Or parse a raw traceparent header string directly:
const trace = parseTraceparent('00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01');

// Serialise for an outgoing request header:
const header = trace ? formatTraceparent(trace) : undefined;
```

У `v0.4.49` `@omnitron-dev/titan/tracing` є автономним примітивом
поширення контексту — Netron **не** витягує та не додає заголовки
`traceparent` автоматично під час RPC-викликів. Підключіть
`extractTraceparent(req.headers)` + `withTrace` у вашому HTTP-проміжному
ПЗ (middleware) та додавайте `formatTraceparent(currentTrace())` до
вихідних викликів, коли поширюєте трасування між межами процесів.

## Ручне поширення {#manual-propagation}

`AsyncLocalStorage` не поширюється крізь потоки воркерів (worker threads),
межі черг або деякі реалізації пулів Promise. Зберігайте та відновлюйте
контекст вручну:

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
  Це нівелює саму ідею. Підключіть `extractTraceparent` / `withTrace`
  один раз на вхідній межі та `formatTraceparent(currentTrace())` в
  обгортці вихідного транспорту, щоб методи бізнес-логіки залишалися
  незалежними від трасування.
- **Ідентифікатори трасування у вмісті помилок.** Помилки мають власну
  структуру. Кореляція трасувань відбувається в агрегаторі логів за
  `traceId`, а не через передавання ID в об’єкті помилки.
- **Ігнорування `withTrace` на асинхронних межах.** Контекст трасування,
  який не поширюється крізь потік воркера, залишає подальшу роботу
  некорельованою. Захоплюйте та відновлюйте його.

→ Назад до [Огляду Titan](./overview.md).
