---
sidebar_position: 1
id: "es/titan/tracing"
slug: "/es/docs/titan/tracing"
title: "Trazado"
description: "Propagación de contexto de traza compatible con W3C, sin dependencias."
locale: "es"
canonicalId: "titan/tracing"
canonicalSha256: "75c40e3c1c6758ac"
---

# Trazado {#tracing}

Titan incluye una capa mínima de trazado que transporta un contexto
compatible con `traceparent` de W3C entre ámbitos asíncronos mediante
`AsyncLocalStorage`. No se requiere ningún SDK de OpenTelemetry.

Esta es la base. Para una observabilidad completa (spans exportados
a un recolector, ejemplares, muestreo), añade encima
[`titan-telemetry-relay`](./modules/telemetry-relay) o tu propia
integración con OTel.

## Superficie pública {#public-surface}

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

El campo es `flags` (no `traceFlags`), y **no** hay campo
`traceState` — el tipo incluye únicamente la parte identificadora del
contexto de traza W3C. Es inmutable; genera hijos con
`startSpan()` en lugar de mutarlo.

Constantes:

```typescript
INVALID_TRACE_ID     // '00000000000000000000000000000000'
INVALID_SPAN_ID      // '0000000000000000'
TRACE_FLAGS.SAMPLED  // 0x01
TRACE_FLAGS.NONE     // 0x00   (there is no TRACE_FLAGS.NOT_SAMPLED)
```

## Lectura del contexto activo {#reading-the-active-context}

```typescript
const trace = currentTrace();   // TraceContext | undefined
```

Devuelve `undefined` si no hay ninguna traza activa en el ámbito
asíncrono actual.

## Establecimiento de un contexto {#establishing-a-context}

```typescript
import { makeTraceContext, withTrace, TRACE_FLAGS } from '@omnitron-dev/titan/tracing';

await withTrace(
  makeTraceContext({ traceId, spanId, flags: TRACE_FLAGS.SAMPLED }),
  async () => {
    await this.doWork();    // currentTrace() returns the bound context inside this scope
  }
);
```

`withTrace(ctx, fn)` instala `ctx` durante la ejecución de `fn` (síncrona
o asíncrona) mediante `AsyncLocalStorage` y luego restaura el contexto
anterior. `makeTraceContext` es una utilidad para construir un literal
de contexto con `flags` establecido por defecto en `SAMPLED`.

## Inicio de un span {#starting-a-span}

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

`startSpan(parent?)` devuelve un nuevo `TraceContext`: el mismo `traceId`,
un nuevo `spanId` y `parentSpanId` asignado al span heredado. Si no
existe ningún padre (ni ninguna traza actual), crea una nueva traza raíz.
Aquí **no** hay ciclo de vida del span, atributos ni `end()` — este
módulo es únicamente de propagación. La medición de tiempos, los atributos
y la exportación pertenecen a una capa de telemetría superior (el módulo
relay o un destino OTel).

## Cabecera `traceparent` de W3C {#w3c-traceparent-header}

```typescript
// Parse incoming header
const trace = extractTraceparent('00-T-S-01');     // returns TraceContext
// or:
const trace = parseTraceparent('00-T-S-01');

// Serialise for outgoing
const header = formatTraceparent(trace);            // '00-T-S-01'
```

Netron utiliza estos helpers internamente para propagar el contexto de
traza entre llamadas RPC.

## Propagación manual {#manual-propagation}

`AsyncLocalStorage` no se propaga a través de worker threads, límites
de colas ni algunas implementaciones de pools de Promesas. Captura y
restaura el contexto manualmente:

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

## Antipatrones {#anti-patterns}

- **Leer el contexto de traza manualmente dentro de la lógica de negocio.**
  Anula su propósito. Confía en la propagación del framework; deja que
  el contexto de traza se adjunte automáticamente a los registros y a las
  llamadas descendentes.
- **IDs de traza en los payloads de error.** Los errores llevan su propia
  estructura. La correlación de trazas ocurre en el agregador de registros
  mediante `traceId`, no pasando el ID en el error.
- **Omitir `withTrace` entre límites asíncronos.** Un contexto de traza
  que no se propaga a través de un worker thread deja el trabajo
  posterior sin correlación. Captura y restaura.

→ Volver a la [Descripción general de Titan](./overview.md).
