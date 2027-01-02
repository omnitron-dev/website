---
sidebar_position: 1
id: "es/titan/tracing"
slug: "/es/docs/titan/tracing"
title: "Trazado"
description: "Propagación de contexto de traza compatible con W3C, sin dependencias."
locale: "es"
canonicalId: "titan/tracing"
canonicalSha256: "e869e14c9f8a9f2f"
---

# Trazado {#tracing}

Titan incluye una capa mínima de trazado que transporta un contexto compatible con `traceparent` del W3C a través de ámbitos asíncronos mediante `AsyncLocalStorage`.
No se requiere ningún SDK de OpenTelemetry.

Esta es la base. Para un trazado distribuido completo (spans exportados a un recolector, atributos de span, ejemplares, muestreo), añade encima un SDK y un exportador de OpenTelemetry (ten en cuenta que
[`titan-telemetry-relay`](./modules/telemetry-relay) reenvía registros, métricas,
eventos, estado de salud y alertas en lugar de spans de traza).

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

El campo es `flags` (no `traceFlags`), y **no** existe el campo
`traceState`: el tipo incluye únicamente la parte identificadora del
contexto de traza del W3C. Es inmutable; genera hijos con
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

Devuelve `undefined` si no hay ninguna traza activa en el ámbito asíncrono
actual.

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

`withTrace(ctx, fn)` instala `ctx` durante la ejecución de `fn` (síncrona o
asíncrona) mediante `AsyncLocalStorage` y luego restaura el contexto anterior.
`makeTraceContext` es una función auxiliar para construir un literal de contexto
con `flags` establecido por defecto en `SAMPLED`.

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
un nuevo `spanId` y `parentSpanId` asignado al span heredado. Si no existe
ningún padre (ni ninguna traza actual), crea una nueva traza raíz.
Aquí **no** hay ciclo de vida del span, atributos ni `end()`: este
módulo es únicamente de propagación. La medición de tiempos del span, los atributos, el muestreo y la exportación al recolector corresponden a un SDK/exportador de OpenTelemetry superpuesto
(`titan-telemetry-relay` gestiona registros, métricas, eventos, estado de salud y alertas,
no spans de traza).

## Cabecera W3C `traceparent` {#w3c-traceparent-header}

```typescript
// Extract from an incoming headers object / Headers instance:
const traceFromHeaders = extractTraceparent(req.headers);

// Or parse a raw traceparent header string directly:
const trace = parseTraceparent('00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01');

// Serialise for an outgoing request header:
const header = trace ? formatTraceparent(trace) : undefined;
```

En `v0.4.51`, `@omnitron-dev/titan/tracing` es una primitiva de propagación
independiente: Netron **no** extrae ni inyecta automáticamente cabeceras `traceparent`
en las llamadas RPC. Conecta `extractTraceparent(req.headers)` + `withTrace`
en tu middleware HTTP y adjunta `formatTraceparent(currentTrace())` en las llamadas
salientes cuando propagues trazas entre límites de proceso.

## Propagación manual {#manual-propagation}

`AsyncLocalStorage` no se propaga a través de hilos worker,
límites de colas ni algunas implementaciones de grupos de promesas (Promise pools). Captura
y restaura manualmente:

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

- **Leer manualmente el contexto de traza dentro de la lógica de negocio.**
  Desvirtúa el propósito. Conecta `extractTraceparent` / `withTrace` una sola vez en el
  límite de entrada y `formatTraceparent(currentTrace())` en tu envoltorio de transporte
  saliente para que los métodos de negocio permanezcan agnósticos a la traza.
- **IDs de traza en las cargas útiles de error.** Los errores tienen su propia
  estructura. La correlación de trazas ocurre en el agregador de registros mediante
  `traceId`, no pasando el ID dentro del error.
- **Omitir `withTrace` entre límites asíncronos.** Un contexto de traza
  que no se propaga a través de un hilo worker deja el trabajo posterior
  sin correlación. Captura y restaura.

→ Volver a la [Descripción general de Titan](./overview.md).
