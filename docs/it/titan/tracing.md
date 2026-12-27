---
sidebar_position: 1
id: "it/titan/tracing"
slug: "/it/docs/titan/tracing"
title: "Tracciamento"
description: "Propagazione del contesto di trace compatibile con W3C, a zero dipendenze."
locale: "it"
canonicalId: "titan/tracing"
canonicalSha256: "75c40e3c1c6758ac"
---

# Tracciamento {#tracing}

Titan include un livello di tracciamento minimale che trasporta un contesto
compatibile con W3C `traceparent` attraverso gli scope asincroni tramite
`AsyncLocalStorage`. Non è richiesto alcun SDK OpenTelemetry.

Questa è la base. Per un'osservabilità completa (span esportati verso un
collector, exemplar, campionamento), integra sopra
[`titan-telemetry-relay`](./modules/telemetry-relay) oppure la tua
integrazione OTel personalizzata.

## Superficie pubblica {#public-surface}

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

Il campo si chiama `flags` (non `traceFlags`) e **non** esiste alcun campo
`traceState`: il tipo trasporta solo la parte identificativa del contesto di
trace W3C. È immutabile; genera contesti figli con `startSpan()` anziché
mutarlo.

Costanti:

```typescript
INVALID_TRACE_ID     // '00000000000000000000000000000000'
INVALID_SPAN_ID      // '0000000000000000'
TRACE_FLAGS.SAMPLED  // 0x01
TRACE_FLAGS.NONE     // 0x00   (there is no TRACE_FLAGS.NOT_SAMPLED)
```

## Lettura del contesto attivo {#reading-the-active-context}

```typescript
const trace = currentTrace();   // TraceContext | undefined
```

Restituisce `undefined` se non è attivo alcun trace nello scope asincrono
corrente.

## Definizione di un contesto {#establishing-a-context}

```typescript
import { makeTraceContext, withTrace, TRACE_FLAGS } from '@omnitron-dev/titan/tracing';

await withTrace(
  makeTraceContext({ traceId, spanId, flags: TRACE_FLAGS.SAMPLED }),
  async () => {
    await this.doWork();    // currentTrace() returns the bound context inside this scope
  }
);
```

`withTrace(ctx, fn)` installa `ctx` per tutta la durata di `fn` (sincrona o
asincrona) tramite `AsyncLocalStorage`, quindi ripristina il contesto precedente.
`makeTraceContext` è un helper pratico per costruire un letterale di contesto
con `flags` impostato per impostazione predefinita su `SAMPLED`.

## Avvio di uno span {#starting-a-span}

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

`startSpan(parent?)` restituisce un nuovo `TraceContext`: stesso `traceId`,
un nuovo `spanId` e `parentSpanId` impostato sullo span ereditato. Se non
esiste alcun genitore (e nessun trace corrente), crea un nuovo trace radice.
Qui **non** esistono ciclo di vita dello span, attributi o `end()`: questo
modulo si occupa esclusivamente della propagazione. Temporizzazione, attributi
ed esportazione degli span appartengono a un livello di telemetria superiore
(il modulo relay o un sink OTel).

## Header W3C `traceparent` {#w3c-traceparent-header}

```typescript
// Parse incoming header
const trace = extractTraceparent('00-T-S-01');     // returns TraceContext
// or:
const trace = parseTraceparent('00-T-S-01');

// Serialise for outgoing
const header = formatTraceparent(trace);            // '00-T-S-01'
```

Netron utilizza questi helper internamente per propagare il contesto di trace
attraverso le chiamate RPC.

## Propagazione manuale {#manual-propagation}

`AsyncLocalStorage` non si propaga attraverso worker thread, confini di code
o alcune implementazioni di pool di Promise. Cattura e ripristina manualmente
il contesto:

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

## Anti-pattern {#anti-patterns}

- **Leggere manualmente il contesto di trace nella logica di business.**
  Vanifica lo scopo. Affidati alla propagazione del framework; lascia che il
  contesto di trace venga allegato automaticamente ai log e alle chiamate a
  valle.
- **ID di trace nei payload degli errori.** Gli errori hanno una propria
  struttura. La correlazione dei trace avviene nell'aggregatore di log tramite
  `traceId`, non passando l'ID nell'errore.
- **Omettere `withTrace` oltre i confini asincroni.** Un contesto di trace
  che non si propaga attraverso un worker thread lascia il lavoro a valle
  privo di correlazione. Cattura e ripristina il contesto.

→ Torna a [Panoramica di Titan](./overview.md).
