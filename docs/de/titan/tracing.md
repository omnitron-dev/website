---
sidebar_position: 1
id: "de/titan/tracing"
slug: "/de/docs/titan/tracing"
title: "Trace-Verfolgung"
description: "W3C-kompatible Weitergabe von Trace-Kontexten, ohne Abhängigkeiten."
locale: "de"
canonicalId: "titan/tracing"
canonicalSha256: "936331cb8f91b894"
---

# Trace-Verfolgung {#tracing}

Titan enthält eine minimale Tracing-Schicht, die einen mit W3C `traceparent` kompatiblen Kontext über `AsyncLocalStorage` hinweg über asynchrone Gültigkeitsbereiche transportiert. Es ist kein OpenTelemetry SDK erforderlich.

Dies bildet das Fundament. Für vollständiges verteiltes Tracing (an einen Collector exportierte Spans, Span-Attribute, Exemplars, Sampling) schichten Sie ein OpenTelemetry SDK und einen Exporter darüber (beachten Sie, dass [`titan-telemetry-relay`](./modules/telemetry-relay) Logs, Metriken, Events, Health-Daten und Alerts weiterleitet und keine Trace-Spans).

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

Das Feld heißt `flags` (nicht `traceFlags`), und es gibt **kein** Feld `traceState` – der Typ enthält ausschließlich den Identifier-Teil des W3C-Trace-Kontexts. Er ist unveränderlich; erzeugen Sie Kind-Elemente mit `startSpan()`, statt ihn zu mutieren.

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

Gibt `undefined` zurück, wenn im aktuellen asynchronen Gültigkeitsbereich kein Trace aktiv ist.

## Kontext festlegen {#establishing-a-context}

```typescript
import { makeTraceContext, withTrace, TRACE_FLAGS } from '@omnitron-dev/titan/tracing';

await withTrace(
  makeTraceContext({ traceId, spanId, flags: TRACE_FLAGS.SAMPLED }),
  async () => {
    await this.doWork();    // currentTrace() returns the bound context inside this scope
  }
);
```

`withTrace(ctx, fn)` setzt `ctx` für die Dauer von `fn` (synchron oder asynchron) über `AsyncLocalStorage` und stellt anschließend den vorherigen Kontext wieder her. `makeTraceContext` ist eine Hilfsfunktion zum Erstellen eines Kontext-Literals mit `flags` auf `SAMPLED` als Standardwert.

## Span starten {#starting-a-span}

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

`startSpan(parent?)` gibt einen neuen `TraceContext` zurück: dieselbe `traceId`, eine neue `spanId` und `parentSpanId` auf den geerbten Span gesetzt. Wenn kein übergeordnetes Element (und kein aktueller Trace) existiert, wird ein neuer Root-Trace erzeugt. Hier gibt es **keinen** Span-Lebenszyklus, keine Attribute und kein `end()` – dieses Modul dient ausschließlich der Kontextweitergabe. Span-Zeitmessung, Attribute, Sampling und Collector-Export gehören in ein darüber geschichtetes OpenTelemetry SDK bzw. einen Exporter (`titan-telemetry-relay` verarbeitet Logs, Metriken, Events, Health-Daten und Alerts, jedoch keine Trace-Spans).

## W3C-Header `traceparent` {#w3c-traceparent-header}

```typescript
// Extract from an incoming headers object / Headers instance:
const traceFromHeaders = extractTraceparent(req.headers);

// Or parse a raw traceparent header string directly:
const trace = parseTraceparent('00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01');

// Serialise for an outgoing request header:
const header = trace ? formatTraceparent(trace) : undefined;
```

In `v0.4.49` ist `@omnitron-dev/titan/tracing` ein eigenständiges Propagation-Primitiv – Netron extrahiert oder injiziert `traceparent`-Header **nicht** automatisch über RPC-Aufrufe hinweg. Binden Sie `extractTraceparent(req.headers)` + `withTrace` in Ihrer HTTP-Middleware ein und hängen Sie `formatTraceparent(currentTrace())` an ausgehende Aufrufe an, wenn Traces über Prozessgrenzen hinweg weitergegeben werden sollen.

## Manuelle Weitergabe {#manual-propagation}

`AsyncLocalStorage` wird nicht über Worker-Threads, Queue-Grenzen oder bestimmte Promise-Pool-Implementierungen hinweg weitergegeben. Erfassen Sie den Kontext und stellen Sie ihn manuell wieder her:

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

- **Manuelles Auslesen des Trace-Kontexts in der Geschäftslogik.**
  Das verfehlt den Zweck. Binden Sie `extractTraceparent` / `withTrace` einmalig an der Ingress-Grenze und `formatTraceparent(currentTrace())` in Ihrem ausgehenden Transport-Wrapper ein, damit Geschäftsmethoden unabhängig vom Tracing bleiben.
- **Trace-IDs in Fehler-Payloads.** Fehler tragen ihre eigene Struktur. Die Trace-Korrelation erfolgt im Log-Aggregator über `traceId`, nicht durch Weitergabe der ID im Fehlerobjekt.
- **Überspringen von `withTrace` über asynchrone Grenzen hinweg.** Ein Trace-Kontext, der nicht über einen Worker-Thread hinweg weitergegeben wird, lässt die nachgelagerte Arbeit unkorreliert. Erfassen Sie ihn und stellen Sie ihn wieder her.

→ Zurück zur [Titan-Übersicht](./overview.md).
