---
sidebar_position: 1
id: "de/titan/tracing"
slug: "/de/docs/titan/tracing"
title: "Ablaufverfolgung"
description: "W3C-kompatible Weitergabe von Trace-Kontexten ohne Abhängigkeiten."
locale: "de"
canonicalId: "titan/tracing"
canonicalSha256: "75c40e3c1c6758ac"
---

# Ablaufverfolgung {#tracing}

Titan liefert eine minimale Tracing-Schicht mit, die einen zu W3C `traceparent` kompatiblen Kontext über `AsyncLocalStorage` hinweg durch asynchrone Scopes transportiert. Ein OpenTelemetry-SDK ist nicht erforderlich.

Dies bildet die Grundlage. Für vollständige Observability (Export von Spans an einen Collector, Exemplars, Sampling) setzen Sie [`titan-telemetry-relay`](./modules/telemetry-relay) oder Ihre eigene OTel-Integration darauf auf.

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

Das Feld heißt `flags` (nicht `traceFlags`), und es gibt **kein** `traceState`-Feld – der Typ enthält ausschließlich den Identifier-Teil des W3C-Trace-Kontexts. Er ist unveränderlich; erzeugen Sie untergeordnete Kontexte mit `startSpan()`, anstatt ihn zu mutieren.

Konstanten:

```typescript
INVALID_TRACE_ID     // '00000000000000000000000000000000'
INVALID_SPAN_ID      // '0000000000000000'
TRACE_FLAGS.SAMPLED  // 0x01
TRACE_FLAGS.NONE     // 0x00   (there is no TRACE_FLAGS.NOT_SAMPLED)
```

## Aktiven Kontext lesen {#reading-the-active-context}

```typescript
const trace = currentTrace();   // TraceContext | undefined
```

Gibt `undefined` zurück, wenn im aktuellen asynchronen Scope kein Trace aktiv ist.

## Kontext einrichten {#establishing-a-context}

```typescript
import { makeTraceContext, withTrace, TRACE_FLAGS } from '@omnitron-dev/titan/tracing';

await withTrace(
  makeTraceContext({ traceId, spanId, flags: TRACE_FLAGS.SAMPLED }),
  async () => {
    await this.doWork();    // currentTrace() returns the bound context inside this scope
  }
);
```

`withTrace(ctx, fn)` setzt `ctx` über `AsyncLocalStorage` für die Dauer von `fn` (synchron oder asynchron) und stellt anschließend den vorherigen Kontext wieder her. `makeTraceContext` ist eine Hilfsfunktion zum Erstellen eines Kontext-Literals mit dem Standardwert `SAMPLED` für `flags`.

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

`startSpan(parent?)` gibt einen neuen `TraceContext` zurück: dieselbe `traceId`, eine neue `spanId` und `parentSpanId` auf den geerbten Span gesetzt. Wenn kein übergeordneter Kontext (und kein aktueller Trace) vorhanden ist, wird ein neuer Root-Trace erzeugt. Hier gibt es **keinen** Span-Lebenszyklus, keine Attribute und kein `end()` – dieses Modul dient ausschließlich der Weitergabe. Zeitmessung, Attribute und Export von Spans gehören in eine darüberliegende Telemetrie-Schicht (das Relay-Modul oder ein OTel-Sink).

## W3C-Header `traceparent` {#w3c-traceparent-header}

```typescript
// Parse incoming header
const trace = extractTraceparent('00-T-S-01');     // returns TraceContext
// or:
const trace = parseTraceparent('00-T-S-01');

// Serialise for outgoing
const header = formatTraceparent(trace);            // '00-T-S-01'
```

Netron verwendet diese Hilfsfunktionen intern, um den Trace-Kontext über RPC-Aufrufe hinweg weiterzugeben.

## Manuelle Weitergabe {#manual-propagation}

`AsyncLocalStorage` wird nicht über Worker-Threads, Queue-Grenzen oder bestimmte Promise-Pool-Implementierungen hinweg weitergegeben. Erfassen und stellen Sie den Kontext manuell wieder her:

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

- **Manuelles Auslesen des Trace-Kontexts in der Geschäftslogik.** Verfehlt den Zweck. Vertrauen Sie auf die Weitergabe durch das Framework und lassen Sie den Trace-Kontext automatisch an Logs und nachgelagerte Aufrufe anhängen.
- **Trace-IDs in Fehler-Payloads.** Fehler besitzen ihre eigene Struktur. Die Trace-Korrelation erfolgt im Log-Aggregator anhand der `traceId`, nicht durch die Übergabe der ID im Fehlerobjekt.
- **Auslassen von `withTrace` über asynchrone Grenzen hinweg.** Ein Trace-Kontext, der nicht über einen Worker-Thread hinweg weitergegeben wird, lässt nachgelagerte Arbeit unkorreliert. Erfassen und wiederherstellen.

→ Zurück zur [Titan-Übersicht](./overview.md).
