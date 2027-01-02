---
sidebar_position: 1
id: "pl/titan/tracing"
slug: "/pl/docs/titan/tracing"
title: "Śledzenie"
description: "Propagacja kontekstu śledzenia zgodna z W3C, bez żadnych zależności."
locale: "pl"
canonicalId: "titan/tracing"
canonicalSha256: "e869e14c9f8a9f2f"
---

# Śledzenie {#tracing}

Titan dostarcza minimalną warstwę śledzenia, która przenosi kontekst zgodny z nagłówkiem W3C `traceparent` pomiędzy zakresami asynchronicznymi za pomocą `AsyncLocalStorage`. Nie wymaga ona pakietu OpenTelemetry SDK.

Stanowi to warstwę bazową. Aby uzyskać pełne śledzenie rozproszone (eksport spanów do kolektora, atrybuty spanów, egzemplarze, próbkowanie), nałóż na wierzch OpenTelemetry SDK wraz z eksporterem (zwróć uwagę, że [`titan-telemetry-relay`](./modules/telemetry-relay) przekazuje logi, metryki, zdarzenia, stan zdrowia i alerty, a nie spany śledzenia).

## Publiczny interfejs {#public-surface}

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

Pole nazywa się `flags` (nie `traceFlags`) i **nie ma** tu pola `traceState` — ten typ udostępnia wyłącznie część identyfikacyjną kontekstu śledzenia W3C. Jest niemutowalny; zamiast go modyfikować, twórz obiekty potomne za pomocą `startSpan()`.

Stałe:

```typescript
INVALID_TRACE_ID     // '00000000000000000000000000000000'
INVALID_SPAN_ID      // '0000000000000000'
TRACE_FLAGS.SAMPLED  // 0x01
TRACE_FLAGS.NONE     // 0x00   (there is no TRACE_FLAGS.NOT_SAMPLED)
```

## Odczyt aktywnego kontekstu {#reading-the-active-context}

```typescript
const trace = currentTrace();   // TraceContext | undefined
```

Zwraca `undefined`, jeśli w bieżącym zakresie asynchronicznym nie ma aktywnego śledzenia.

## Ustanawianie kontekstu {#establishing-a-context}

```typescript
import { makeTraceContext, withTrace, TRACE_FLAGS } from '@omnitron-dev/titan/tracing';

await withTrace(
  makeTraceContext({ traceId, spanId, flags: TRACE_FLAGS.SAMPLED }),
  async () => {
    await this.doWork();    // currentTrace() returns the bound context inside this scope
  }
);
```

`withTrace(ctx, fn)` ustawia `ctx` na czas wykonywania `fn` (synchronicznego lub asynchronicznego) za pomocą `AsyncLocalStorage`, a następnie przywraca poprzedni kontekst. `makeTraceContext` to funkcja pomocnicza do budowania literału kontekstu z wartością `flags` ustawioną domyślnie na `SAMPLED`.

## Rozpoczynanie spana {#starting-a-span}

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

`startSpan(parent?)` zwraca nowy obiekt `TraceContext`: z tym samym `traceId`, nowym `spanId` oraz polem `parentSpanId` ustawionym na odziedziczony span. Jeśli nie ma obiektu nadrzędnego (ani bieżącego śledzenia), tworzony jest nowy główny ślad (root trace). Nie ma tu **żadnego** cyklu życia spana, atrybutów ani metody `end()` — ten moduł odpowiada wyłącznie za propagację. Pomiar czasu trwania spanów, atrybuty, próbkowanie oraz eksport do kolektora należą do nałożonego wyżej pakietu OpenTelemetry SDK i eksportera (`titan-telemetry-relay` obsługuje logi, metryki, zdarzenia, stan zdrowia i alerty, a nie spany śledzenia).

## Nagłówek W3C `traceparent` {#w3c-traceparent-header}

```typescript
// Extract from an incoming headers object / Headers instance:
const traceFromHeaders = extractTraceparent(req.headers);

// Or parse a raw traceparent header string directly:
const trace = parseTraceparent('00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01');

// Serialise for an outgoing request header:
const header = trace ? formatTraceparent(trace) : undefined;
```

W wersji `v0.4.51` moduł `@omnitron-dev/titan/tracing` jest samodzielnym prymitywem propagacji — Netron **nie** wyodrębnia ani nie wstrzykuje automatycznie nagłówków `traceparent` w wywołaniach RPC. Podłącz `extractTraceparent(req.headers)` oraz `withTrace` w swoim middleware HTTP i dołączaj `formatTraceparent(currentTrace())` do wywołań wychodzących, gdy propagujesz śledzenie między granicami procesów.

## Ręczna propagacja {#manual-propagation}

`AsyncLocalStorage` nie propaguje się przez wątki robocze (worker threads), granice kolejek ani niektóre implementacje puli Promise. Przechwytuj i przywracaj kontekst ręcznie:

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

## Antywzorce {#anti-patterns}

- **Ręczne odczytywanie kontekstu śledzenia wewnątrz logiki biznesowej.**
  Mija się to z celem. Podłącz `extractTraceparent` / `withTrace` raz na granicy wejściowej oraz `formatTraceparent(currentTrace())` w warstwie transportu wychodzącego, aby metody biznesowe pozostały niezależne od mechanizmu śledzenia.
- **Identyfikatory śledzenia w ładunkach błędów.** Błędy mają własną strukturę. Korelacja śledzenia odbywa się w agregatorze logów na podstawie `traceId`, a nie poprzez przekazywanie identyfikatora w obiekcie błędu.
- **Pomijanie `withTrace` na granicach asynchronicznych.** Kontekst śledzenia, który nie propaguje się przez wątek roboczy, pozostawia dalszą pracę nieskorelowaną. Przechwytuj go i przywracaj.

→ Powrót do [Przeglądu Titan](./overview.md).
