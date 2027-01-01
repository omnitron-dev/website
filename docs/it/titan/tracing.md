---
sidebar_position: 1
id: "it/titan/tracing"
slug: "/it/docs/titan/tracing"
title: "Tracciamento"
description: "Propagazione del contesto di trace compatibile con W3C, senza dipendenze."
locale: "it"
canonicalId: "titan/tracing"
canonicalSha256: "6563aa71251bb62d"
---

# Tracciamento {#tracing}

Titan include un livello di tracciamento minimale che propaga un contesto
compatibile con `traceparent` W3C attraverso gli scope asincroni tramite `AsyncLocalStorage`.
Non è richiesto alcun SDK OpenTelemetry.

Questa è la base. Per un'osservabilità completa (span esportati verso un
collector, exemplar, campionamento), sovrapponi
[`titan-telemetry-relay`](./modules/telemetry-relay) o la tua
integrazione OTel.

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

Il campo è `flags` (non `traceFlags`), e **non** esiste alcun
campo `traceState` — il tipo trasporta solo la parte identificativa del
contesto di trace W3C. È immutabile; produci i figli con
`startSpan()` anziché mutarlo.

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

## Impostazione di un contesto {#establishing-a-context}

```typescript
import { makeTraceContext, withTrace, TRACE_FLAGS } from '@omnitron-dev/titan/tracing';

await withTrace(
  makeTraceContext({ traceId, spanId, flags: TRACE_FLAGS.SAMPLED }),
  async () => {
    await this.doWork();    // currentTrace() returns the bound context inside this scope
  }
);
```

`withTrace(ctx, fn)` installa `ctx` per la durata di `fn` (sincrona o
asincrona) tramite `AsyncLocalStorage`, quindi ripristina il contesto precedente.
`makeTraceContext` è una funzione di comodità per costruire un letterale di contesto
con `flags` impostato in modo predefinito su `SAMPLED`.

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
esiste alcun genitore (né alcun trace corrente), genera un nuovo trace radice.
Qui **non** ci sono ciclo di vita dello span, attributi o `end()` — questo
modulo gestisce solo la propagazione. Temporizzazione, attributi ed esportazione degli span appartengono
a un livello di telemetria sovrastante (il modulo relay o un sink OTel).

## Header W3C `traceparent` {#w3c-traceparent-header}

```typescript
// Extract from an incoming headers object / Headers instance:
const traceFromHeaders = extractTraceparent(req.headers);

// Or parse a raw traceparent header string directly:
const trace = parseTraceparent('00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01');

// Serialise for an outgoing request header:
const header = trace ? formatTraceparent(trace) : undefined;
```

Nella `v0.4.46`, `@omnitron-dev/titan/tracing` è una primitiva di propagazione
autonoma — Netron **non** estrae né inietta automaticamente gli header `traceparent`
nelle chiamate RPC. Collega `extractTraceparent(req.headers)` + `withTrace`
nel tuo middleware HTTP e allega `formatTraceparent(currentTrace())` alle
chiamate in uscita quando propaghi i trace oltre i confini di processo.

## Propagazione manuale {#manual-propagation}

`AsyncLocalStorage` non si propaga attraverso i worker thread,
i confini delle code o alcune implementazioni di pool di Promise. Cattura
e ripristina manualmente:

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
  Vanifica lo scopo. Collega `extractTraceparent` / `withTrace` una sola volta al
  confine di ingresso e `formatTraceparent(currentTrace())` nel wrapper del
  trasporto in uscita, così i metodi di business restano indipendenti dal trace.
- **ID di trace nei payload degli errori.** Gli errori hanno la propria
  struttura. La correlazione dei trace avviene nell'aggregatore di log tramite
  `traceId`, non passando l'ID nell'errore.
- **Omettere `withTrace` oltre i confini asincroni.** Un contesto di trace
  che non si propaga attraverso un worker thread lascia il lavoro
  a valle non correlato. Cattura e ripristina.

→ Torna alla [Panoramica di Titan](./overview.md).
