---
sidebar_position: 1
id: "de/titan/tracing"
slug: "/de/docs/titan/tracing"
title: "Ablaufverfolgung (Tracing)"
description: "W3C-kompatible Propagation von Trace-Kontexten, ganz ohne Abhängigkeiten."
locale: "de"
canonicalId: "titan/tracing"
canonicalSha256: "6563aa71251bb62d"
---

# Ablaufverfolgung (Tracing) {#tracing}

Titan enthält eine minimale Tracing-Schicht, die einen W3C-`traceparent`-kompatiblen Kontext über `AsyncLocalStorage` hinweg durch asynchrone Scopes propagiert. Ein OpenTelemetry-SDK ist dafür nicht erforderlich.

Dies bildet die Grundlage. Für umfassende Observability (Export von Spans an einen Collector, Exemplars, Sampling) setzen Sie das [`titan-telemetry-relay`](./modules/telemetry-relay) oder Ihre eigene OTel-Integration darüber.

## Öffentliche Schnittstelle {#public-surface}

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

Das Feld heißt `flags` (nicht `traceFlags`), und es gibt **kein** Feld `traceState` – der Typ enthält ausschließlich den Identifier-Teil des W3C-Trace-Kontexts. Er ist unveränderlich; erzeugen Sie Kind-Kontexte mit `startSpan()`, anstatt ihn zu mutieren.

Konstanten:

```typescript
INVALID_TRACE_ID     // '00000000000000000000000000000000'
INVALID_SPAN_ID      // '0000000000000000'
TRACE_FLAGS.SAMPLED  // 0x01
TRACE_FLAGS.NONE     // 0x00   (there is no TRACE_FLAGS.NOT_SAMPLED)
```

## Aktiven Kontext auslesen {#reading-the-active-context}

```typescript
const trace = currentTrace();   // TraceContext | undefined
```

Gibt `undefined` zurück, wenn im aktuellen asynchronen Scope kein Trace aktiv ist.

## Einen Kontext setzen {#establishing-a-context}

```typescript
import { makeTraceContext, withTrace, TRACE_FLAGS } from '@omnitron-dev/titan/tracing';

await withTrace(
  makeTraceContext({ traceId, spanId, flags: TRACE_FLAGS.SAMPLED }),
  async () => {
    await this.doWork();    // currentTrace() returns the bound context inside this scope
  }
);
```

`withTrace(ctx, fn)` setzt `ctx` für die Dauer von `fn` (synchron oder asynchron) über `AsyncLocalStorage` und stellt anschließend den vorherigen Kontext wieder her. `makeTraceContext` ist eine Hilfsfunktion zum Erstellen eines Kontext-Literals, bei dem `flags` standardmäßig auf `SAMPLED` gesetzt ist.

## Einen Span starten {#starting-a-span}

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

`startSpan(parent?)` gibt einen neuen `TraceContext` zurück: dieselbe `traceId`, eine neue `spanId` und `parentSpanId` auf den geerbten Span gesetzt. Wenn kein Parent (und kein aktueller Trace) existiert, wird ein neuer Root-Trace erzeugt. Es gibt hier **keinen** Span-Lebenszyklus, keine Attribute und kein `end()` – dieses Modul dient ausschließlich der Propagation. Span-Timing, Attribute und Export gehören in eine darüberliegende Telemetrie-Schicht (das Relay-Modul oder ein OTel-Sink).

## W3C-`traceparent`-Header {#w3c-traceparent-header}

```typescript
// Extract from an incoming headers object / Headers instance:
const traceFromHeaders = extractTraceparent(req.headers);

// Or parse a raw traceparent header string directly:
const trace = parseTraceparent('00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01');

// Serialise for an outgoing request header:
const header = trace ? formatTraceparent(trace) : undefined;
```

In `v0.4.46` ist `@omnitron-dev/titan/tracing` ein eigenständiges Propagations-Primitiv – Netron extrahiert oder injiziert `traceparent`-Header bei RPC-Aufrufen **nicht** automatisch. Binden Sie `extractTraceparent(req.headers)` + `withTrace` in Ihrer HTTP-Middleware ein und hängen Sie `formatTraceparent(currentTrace())` bei ausgehenden Aufrufen an, wenn Sie Traces über Prozessgrenzen hinweg propagieren.

## Manuelle Propagation {#manual-propagation}

`AsyncLocalStorage` wird nicht über Worker-Threads, Queue-Grenzen oder manche Promise-Pool-Implementierungen hinweg propagiert. Erfassen und stellen Sie den Kontext manuell wieder her:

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

## Anti-Patterns {#anti-patterns}

- **Den Trace-Kontext manuell in der Geschäftslogik auslesen.** Das verfehlt den Zweck. Verdrahten Sie `extractTraceparent` / `withTrace` einmalig an der Eingangs-Grenze und `formatTraceparent(currentTrace())` in Ihrem ausgehenden Transport-Wrapper, sodass Geschäftsmethoden unabhängig vom Tracing bleiben.
- **Trace-IDs in Fehler-Payloads.** Fehler besitzen ihre eigene Struktur. Die Trace-Korrelation erfolgt im Log-Aggregator anhand der `traceId`, nicht durch das Weiterreichen der ID im Fehlerobjekt.
- **`withTrace` über asynchrone Grenzen hinweg auslassen.** Ein Trace-Kontext, der nicht über einen Worker-Thread hinweg propagiert wird, lässt die nachgelagerte Arbeit unkorreliert zurück. Erfassen Sie ihn und stellen Sie ihn wieder her.

→ Zurück zur [Titan-Übersicht](./overview.md).
