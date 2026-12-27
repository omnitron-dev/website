---
sidebar_position: 1
id: "pl/titan/tracing"
slug: "/pl/docs/titan/tracing"
title: "Śledzenie"
description: "Propagacja kontekstu śledzenia zgodna z W3C, zero zależności."
locale: "pl"
canonicalId: "titan/tracing"
canonicalSha256: "75c40e3c1c6758ac"
---

# Śledzenie {#tracing}

Titan zawiera minimalną warstwę śledzenia, która przenosi kontekst
zgodny z W3C `traceparent` między zakresami asynchronicznymi za pomocą
`AsyncLocalStorage`. Nie jest wymagany pakiet SDK OpenTelemetry.

Jest to warstwa bazowa. Aby uzyskać pełną obserwowalność (eksport
spanów do kolektora, egzemplarze, próbkowanie), nałóż na nią moduł
[`titan-telemetry-relay`](./modules/telemetry-relay) lub własną
integrację z OTel.

## Interfejs publiczny {#public-surface}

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

Pole nazywa się `flags` (nie `traceFlags`), a typ **nie** zawiera pola
`traceState` — udostępnia wyłącznie część identyfikacyjną kontekstu
śledzenia W3C. Jest niemutowalny; zamiast go modyfikować, twórz konteksty
potomne za pomocą `startSpan()`.

Stałe:

```typescript
INVALID_TRACE_ID     // '00000000000000000000000000000000'
INVALID_SPAN_ID      // '0000000000000000'
TRACE_FLAGS.SAMPLED  // 0x01
TRACE_FLAGS.NONE     // 0x00   (there is no TRACE_FLAGS.NOT_SAMPLED)
```

## Odczytywanie aktywnego kontekstu {#reading-the-active-context}

```typescript
const trace = currentTrace();   // TraceContext | undefined
```

Zwraca `undefined`, jeśli w bieżącym zakresie asynchronicznym nie ma
aktywnego śladu.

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

`withTrace(ctx, fn)` ustawia `ctx` na czas wykonania funkcji `fn`
(synchronicznej lub asynchronicznej) za pomocą `AsyncLocalStorage`,
a następnie przywraca poprzedni kontekst. `makeTraceContext` to funkcja
pomocnicza do tworzenia literału kontekstu z wartością `flags` ustawioną
domyślnie na `SAMPLED`.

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

`startSpan(parent?)` zwraca nowy obiekt `TraceContext`: ten sam `traceId`,
nowy `spanId` oraz `parentSpanId` ustawiony na dziedziczony span. Jeśli
nie podano kontekstu nadrzędnego (i nie istnieje bieżący ślad), tworzy
nowy ślad główny. Nie ma tu **żadnego** cyklu życia spana, atrybutów ani
metody `end()` — ten moduł odpowiada wyłącznie za propagację. Pomiar czasu,
atrybuty i eksport spanów należą do wyższej warstwy telemetrii (modułu
przekaźnika lub ujścia OTel).

## Nagłówek W3C `traceparent` {#w3c-traceparent-header}

```typescript
// Parse incoming header
const trace = extractTraceparent('00-T-S-01');     // returns TraceContext
// or:
const trace = parseTraceparent('00-T-S-01');

// Serialise for outgoing
const header = formatTraceparent(trace);            // '00-T-S-01'
```

Netron używa tych funkcji pomocniczych wewnętrznie do propagacji kontekstu
śledzenia między wywołaniami RPC.

## Ręczna propagacja {#manual-propagation}

`AsyncLocalStorage` nie propaguje kontekstu przez wątki robocze (worker
threads), granice kolejek ani niektóre implementacje pul obietnic
(Promise pool). Przechwytuj i przywracaj kontekst ręcznie:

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

- **Ręczne odczytywanie kontekstu śledzenia w logice biznesowej.**
  Mija się z celem. Zaufaj propagacji zapewnianej przez framework;
  pozwól, aby kontekst śledzenia dołączał się automatycznie do logów
  i wywołań podrzędnych.
- **Identyfikatory śladów w ładunkach błędów.** Błędy mają własną
  strukturę. Korelacja śladów odbywa się w agregatorze logów po
  `traceId`, a nie przez przekazywanie identyfikatora w obiekcie błędu.
- **Pomijanie `withTrace` na granicach asynchronicznych.** Kontekst
  śledzenia, który nie propaguje się przez wątek roboczy, pozostawia
  pracę podrzędną nieskorelowaną. Przechwytuj i przywracaj kontekst.

→ Powrót do [Przegląd Titan](./overview.md).
