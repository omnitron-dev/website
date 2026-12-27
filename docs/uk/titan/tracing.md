---
sidebar_position: 1
id: "uk/titan/tracing"
slug: "/uk/docs/titan/tracing"
title: "Трасування"
description: "W3C-сумісне поширення контексту трасування без жодних залежностей."
locale: "uk"
canonicalId: "titan/tracing"
canonicalSha256: "75c40e3c1c6758ac"
---

# Трасування {#tracing}

Titan постачається з мінімальним рівнем трасування, який передає W3C `traceparent`-сумісний контекст між асинхронними областями видимості за допомогою `AsyncLocalStorage`.
OpenTelemetry SDK не потрібен.

Це базова основа. Для повної спостережуваності (експорт спанів до колектора, екземпляри, семплювання) підключіть поверх
[`titan-telemetry-relay`](./modules/telemetry-relay) або власну
інтеграцію з OTel.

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

Поле має назву `flags` (а не `traceFlags`), і поля `traceState` **немає** — тип містить лише ідентифікаційну частину
контексту трасування W3C. Він є незмінним; створюйте дочірні елементи за допомогою
`startSpan()`, замість того щоб змінювати його.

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

`withTrace(ctx, fn)` встановлює `ctx` на час виконання `fn` (синхронно або
асинхронно) через `AsyncLocalStorage`, а потім відновлює попередній контекст.
`makeTraceContext` — це допоміжна функція для створення літерала контексту
зі значенням `flags`, за замовчуванням рівним `SAMPLED`.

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

`startSpan(parent?)` повертає новий `TraceContext`: той самий `traceId`,
новий `spanId` та `parentSpanId`, установлений на успадкований спан. Якщо
батьківського спану (і поточного трасування) не існує, функція створює нове кореневе трасування.
Тут **немає** життєвого циклу спану, атрибутів чи `end()` — цей
модуль відповідає лише за поширення контексту. Часові мітки, атрибути та експорт спанів належать
рівню телеметрії (модулю ретрансляції або OTel-приймачу) поверх нього.

## Заголовок W3C `traceparent` {#w3c-traceparent-header}

```typescript
// Parse incoming header
const trace = extractTraceparent('00-T-S-01');     // returns TraceContext
// or:
const trace = parseTraceparent('00-T-S-01');

// Serialise for outgoing
const header = formatTraceparent(trace);            // '00-T-S-01'
```

Netron використовує ці допоміжні функції внутрішньо для поширення контексту трасування
через RPC-виклики.

## Ручне поширення {#manual-propagation}

`AsyncLocalStorage` не поширюється через робочі потоки (worker threads),
межі черг або деякі реалізації пулів Promise. Зберігайте
та відновлюйте контекст вручну:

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
  Нівелює весь сенс. Довіряйте поширенню на рівні фреймворку; нехай
  контекст трасування автоматично прикріплюється до логів і подальших викликів.
- **Ідентифікатори трасування в корисному навантаженні помилок.** Помилки мають власну
  структуру. Кореляція трасувань відбувається в агрегаторі логів за
  `traceId`, а не шляхом передачі ідентифікатора в помилці.
- **Пропуск `withTrace` на асинхронних межах.** Контекст
  трасування, який не поширюється через робочий потік, залишає
  подальшу роботу некорельованою. Зберігайте та відновлюйте його.

→ Назад до [Огляд Titan](./overview.md).
