---
sidebar_position: 1
id: "pl/titan/tracing"
slug: "/pl/docs/titan/tracing"
title: "Śledzenie"
description: "Propagacja kontekstu śledzenia zgodna z W3C, bez zewnętrznych zależności."
locale: "pl"
canonicalId: "titan/tracing"
canonicalSha256: "ac8177a7643971ff"
---

# Śledzenie {#tracing}

Titan dostarcza minimalną warstwę śledzenia, która przenosi kontekst zgodny z nagłówkiem W3C `traceparent` pomiędzy zakresami asynchronicznymi za pomocą `AsyncLocalStorage`. Nie jest wymagany żaden pakiet OpenTelemetry SDK.

Jest to warstwa bazowa. Aby uzyskać pełną obserwowalność (eksport spanów do kolektora, egzemplarze, próbkowanie), nałóż na nią moduł [`titan-telemetry-relay`](./modules/telemetry-relay) lub własną integrację z OTel.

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

Pole nosi nazwę `flags` (a nie `traceFlags`) i **nie ma** pola `traceState` — typ przechowuje wyłącznie część identyfikatorową kontekstu śledzenia W3C. Jest niemutowalny; twórz konteksty potomne za pomocą `startSpan()` zamiast go modyfikować.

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

Zwraca `undefined`, jeśli w bieżącym zakresie asynchronicznym nie jest aktywny żaden ślad.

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

`withTrace(ctx, fn)` instaluje `ctx` na czas wykonania `fn` (synchronicznego lub asynchronicznego) poprzez `AsyncLocalStorage`, a następnie przywraca poprzedni kontekst. `makeTraceContext` to funkcja pomocnicza do budowania literału kontekstu z wartością `flags` ustawioną domyślnie na `SAMPLED`.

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

`startSpan(parent?)` zwraca nowy obiekt `TraceContext`: ten sam `traceId`, nowy `spanId` oraz `parentSpanId` ustawiony na dziedziczony span. Jeśli nie istnieje żaden rodzic (ani bieżący ślad), tworzy nowy ślad główny (root trace). Nie ma tu cyklu życia spana, atrybutów ani metody `end()` — ten moduł odpowiada wyłącznie za propagację. Pomiar czasu, atrybuty i eksport spanów należą do warstwy telemetrii (modułu relay lub eksportera OTel) działającej wyżej.

## Nagłówek W3C `traceparent` {#w3c-traceparent-header}

```typescript
// Extract from an incoming headers object / Headers instance:
const traceFromHeaders = extractTraceparent(req.headers);

// Or parse a raw traceparent header string directly:
const trace = parseTraceparent('00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01');

// Serialise for an outgoing request header:
const header = trace ? formatTraceparent(trace) : undefined;
```

W wersji `v0.4.48` pakiet `@omnitron-dev/titan/tracing` jest samodzielnym prymitywem propagacji — Netron **nie** wyodrębnia ani nie wstrzykuje automatycznie nagłówków `traceparent` w wywołaniach RPC. Podepnij `extractTraceparent(req.headers)` + `withTrace` w swoim middleware HTTP i dołączaj `formatTraceparent(currentTrace())` w wywołaniach wychodzących, gdy propagujesz ślady między granicami procesów.

## Ręczna propagacja {#manual-propagation}

`AsyncLocalStorage` nie propaguje się przez wątki robocze (worker threads), granice kolejek ani niektóre implementacje pul Promise. Przechwytuj i przywracaj kontekst ręcznie:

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
  Zaprzecza to idei rozwiązania. Podepnij `extractTraceparent` / `withTrace` raz na granicy wejściowej oraz `formatTraceparent(currentTrace())` w wrapperze transportu wychodzącego, aby metody biznesowe pozostały niezależne od śledzenia.
- **Identyfikatory śledzenia w strukturze błędów.** Błędy mają własną strukturę. Korelacja śladów odbywa się w agregatorze logów po polu `traceId`, a nie przez przekazywanie identyfikatora w obiekcie błędu.
- **Pomijanie `withTrace` na granicach asynchronicznych.** Kontekst śledzenia, który nie propaguje się przez wątek roboczy, pozostawia dalszą pracę nieskorelowaną. Przechwytuj i przywracaj kontekst.

→ Powrót do [Przegląd Titan](./overview.md).
