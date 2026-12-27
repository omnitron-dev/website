---
sidebar_position: 4
id: "es/utilities/eventemitter"
slug: "/es/docs/utilities/eventemitter"
title: "Emisor de eventos"
description: "Emisor de eventos asíncrono con patrones en paralelo, en serie y de reducción."
locale: "es"
canonicalId: "utilities/eventemitter"
canonicalSha256: "68f3d536b02008db"
---

# @omnitron-dev/eventemitter {#omnitron-dev-eventemitter}

```bash
pnpm add @omnitron-dev/eventemitter
```

Un emisor de eventos orientado a la asincronía (implementación personalizada, sin dependencia de `eventemitter3`) que funciona en Node, Bun y el navegador. Añade patrones de emisión en paralelo, en serie y de reducción sobre un emisor síncrono estándar, además de una subclase `EnhancedEventEmitter` con comodines, historial, métricas y programación de tareas.

Verificado respecto a `packages/eventemitter/src/`.

## ¿Por qué no usar un simple emisor síncrono? {#why-not-just-a-plain-sync-emitter}

El `EventEmitter` integrado de Node invoca los manejadores de forma **síncrona** en el orden de registro. Eso resulta inadecuado en dos casos habituales:

1. **Manejadores asíncronos que deben ejecutarse en paralelo**: la emisión síncrona no espera (`await`); las promesas se pierden tras `.emit()`.
2. **Manejadores asíncronos que producen un resultado derivado**: no existe una forma integrada de realizar una reducción.

Este paquete resuelve ambos casos. Se conserva la interfaz estándar `on` / `once` / `emit` / `off`; los métodos asíncronos `emit*` son aditivos.

## Inicio rápido {#quick-start}

```typescript
import { EventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EventEmitter();

bus.on('user.created', async (user) => {
  await sendWelcomeEmail(user);
});

await bus.emitParallel('user.created', newUser);
```

> El `EventEmitter` base **no** es genérico sobre un mapa de eventos y utiliza un tipado laxo `(event, ...args)`. Para eventos mapeados con seguridad de tipos (`emitTyped`), comodines, historial y métricas, utiliza `EnhancedEventEmitter<TEventMap>` (más abajo).

## Cuatro patrones de emisión {#four-emission-patterns}

| Método | Comportamiento | Caso de uso |
| ------ | -------------- | ----------- |
| `emit(event, ...args)` | Síncrono, devuelve `boolean` | Dispara y olvida, manejadores síncronos |
| `emitParallel(event, ...args)` | Espera a todos los manejadores de forma concurrente; resuelve en un array de resultados | Efectos secundarios independientes (correo + registro + analíticas) |
| `emitSerial(event, ...args)` | Espera a los manejadores uno por uno en orden de registro; resuelve en un array de resultados | Flujos de procesamiento sensibles al orden |
| `emitReduce(event, ...args)` | Encadena manejadores; cada uno recibe el valor de retorno anterior | Construcción de un resultado mediante middleware |
| `emitReduceRight(event, ...args)` | Como `emitReduce`, pero en orden inverso | Flujos asociativos por la derecha |

### `emitParallel` {#emitparallel}

```typescript
bus.on('order.placed', async (order) => sendConfirmation(order));
bus.on('order.placed', async (order) => updateInventory(order));
bus.on('order.placed', async (order) => trackAnalytics(order));

await bus.emitParallel('order.placed', order);
// All three handlers run concurrently; resolves when all complete.
// If any throws, the others still run; the error propagates.
```

### `emitSerial` {#emitserial}

```typescript
bus.on('migration.run', async () => createTables());
bus.on('migration.run', async () => seedDefaults());
bus.on('migration.run', async () => buildIndexes());

await bus.emitSerial('migration.run');
// Runs in order; awaits each before next.
// If one throws, subsequent handlers don't run.
```

### `emitReduce` {#emitreduce}

```typescript
bus.on('request.transform', async (req) => ({ ...req, signed: true }));
bus.on('request.transform', async (req) => ({ ...req, compressed: true }));
bus.on('request.transform', async (req) => ({ ...req, retries: 3 }));

const final = await bus.emitReduce('request.transform', initialReq);
// final = { ...initialReq, signed: true, compressed: true, retries: 3 }
```

La semilla son los argumentos que pasas después del nombre del evento; cada manejador recibe el **valor de retorno** del anterior como argumento. Al estilo middleware.

## Control de concurrencia {#concurrency-control}

```typescript
const bus = new EventEmitter(3);     // or: bus.setConcurrency(3)

bus.on('image.process', heavyTransform);

// Even if you emit 100 events in a tight loop, at most 3
// instances of heavyTransform run concurrently.
for (const img of images) {
  bus.emitParallel('image.process', img);
}
```

Útil para evitar avalanchas de manejadores que acceden a recursos limitados (conexiones a bases de datos, API de terceros, tareas limitadas por CPU).

## Gestión de suscripciones {#subscription-management}

```typescript
const unsubscribe = bus.subscribe('user.created', handler);
// later:
unsubscribe();

// Or use once:
bus.once('user.created', handleFirstOnly);
```

`subscribe()` devuelve una función `() => void`, más limpia que `.off()` en la limpieza de `useEffect` de React.

## Suscripciones con comodines {#wildcard-subscriptions}

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();   // wildcards on by default; delimiter '.'

bus.on('user.*', (data, metadata) => {
  // wildcard handlers receive (data, metadata); the matched event
  // name is in metadata.event
  console.log(`user event: ${metadata.event}`, data);
});

bus.emit('user.created', user);    // matches
bus.emit('user.deleted', user);    // matches
bus.emit('order.placed', order);   // doesn't match
```

`EnhancedEventEmitter` (una subclase de `EventEmitter`) añade manejo de comodines y espacios de nombres, además de historial, métricas y programación. Su constructor acepta `{ wildcard?, delimiter?, concurrency? }`: los comodines están habilitados salvo que se indique `wildcard: false`. Usa `**` para hacer coincidir múltiples niveles separados por el delimitador.

## Historial {#history}

El historial está integrado en `EnhancedEventEmitter`; habilítalo y luego consúltalo o reprodúcelo:

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();
bus.enableHistory({ maxSize: 1_000, ttl: 60_000 });   // options: { maxSize?, ttl?, filter?, storage? }

bus.emit('user.created', user);

await bus.getHistory({ event: 'user.*' });   // EventFilter: { event?, from?, to?, tags?, correlationId? }
await bus.replay({ event: 'user.created' });
// Re-fires matching events through the bus (useful for debugging / disaster recovery)
```

Respaldado por defecto por `MemoryEventStorage` (un búfer acotado); pasa un `storage` personalizado que implemente la interfaz `EventStorage`. Las clases `EventHistory` y `MemoryEventStorage` también se exportan por si deseas conectar el historial manualmente.

## Métricas {#metrics}

Las métricas también están integradas en `EnhancedEventEmitter`:

```typescript
const bus = new EnhancedEventEmitter();
bus.enableMetrics({ slowThreshold: 100, sampleRate: 1 });

// Some time later:
const m = bus.getMetrics();
// {
//   eventsEmitted, eventsFailed,
//   eventCounts:       Map<event, count>,
//   errorCounts:       Map<event, count>,
//   avgProcessingTime: Map<event, ms>,
//   slowestEvents:     Array<{ event, duration }>,
//   listenerCount:     Map<event, count>,
//   memoryUsage,
// }

bus.getMetricsSummary();   // human-readable string
```

Recuentos por evento, recuentos de errores y latencia. La clase recolectora subyacente se exporta como `MetricsCollector`.

## Emisiones programadas {#scheduled-emissions}

La programación está integrada en `EnhancedEventEmitter` mediante `schedule()`:

```typescript
const bus = new EnhancedEventEmitter();

// Fire once in 5 seconds:
bus.schedule('reminder.fire', { userId }, { delay: 5_000 });

// Fire at a specific time:
const id = bus.schedule('report.run', {}, { at: new Date('2026-01-01T00:00:00Z') });

// Cancel:
bus.cancelSchedule(id);
```

`ScheduleOptions` es `{ delay?, at?, cron?, retry?, persistent? }`. También se exporta la clase independiente `EventScheduler` — `schedule(event, data, options, emitFn)`, `cancel(id)`, `cancelAll()`.

## Dónde se usa en el stack {#where-its-used-in-the-stack}

| Módulo | Propósito |
| ------ | --------- |
| `titan-events` | Base de `EventsService` / `EventBusService` |
| `titan-telemetry-relay` | Bus interno para entradas de telemetría (subclase de EventEmitter) |
| Demonio de Omnitron | Señalización entre subsistemas |
| `titan-pm` | Eventos del ciclo de vida de procesos (`process:crash`, `pool:scaled`, …) |
| `titan-discovery` | Eventos del registro de nodos |

## Cuándo usar este paquete frente a `titan-events` {#when-to-use-this-vs-titan-events}

| Si… | Usa |
| --- | --- |
| Necesitas un emisor en proceso dentro de una única clase o módulo | Este paquete directamente |
| Necesitas un módulo integrado con Titan con DI, validación de esquemas y persistencia | [`titan-events`](../titan/modules/events.mdx) |
| Necesitas eventos entre procesos con entrega al menos una vez | [`titan-notifications`](../titan/modules/notifications.mdx) |

Este paquete es la **primitiva**; `titan-events` es la integración con el framework construida sobre él.

## Rendimiento {#performance}

| Operación | Tiempo |
| --------- | ------ |
| `emit()` síncrono único | < 1 μs (búsqueda de listeners respaldada por Map) |
| `emitParallel` con N manejadores asíncronos | dominado por el manejador más lento |
| `emitSerial` con N manejadores asíncronos | suma de todos los manejadores + sobrecarga de Promise |
| Coincidencia de comodines | O(manejadores) por emisión (escaneo lineal) |
| Suscripción / cancelación | O(1) |

## Véase también {#see-also}

- [titan-events](../titan/modules/events.mdx) — Módulo de Titan construido sobre este paquete
- [common](./common.md) — Utilidad hermana (`pLimit` impulsa el limitador de concurrencia)
