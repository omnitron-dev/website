---
sidebar_position: 4
id: "es/utilities/eventemitter"
slug: "/es/docs/utilities/eventemitter"
title: "Emisor de eventos"
description: "Emisor de eventos asíncrono con patrones paralelo, secuencial y de reducción."
locale: "es"
canonicalId: "utilities/eventemitter"
canonicalSha256: "fd6ee606235d437f"
---

# @omnitron-dev/eventemitter {#omnitron-dev-eventemitter}

```bash
pnpm add @omnitron-dev/eventemitter
```

Un emisor de eventos diseñado primero para asincronía (implementación propia, sin
dependencia de `eventemitter3`) que funciona en Node, Bun y el
navegador. Añade patrones de emisión en paralelo, secuencial y de reducción sobre un
emisor síncrono estándar, además de una subclase `EnhancedEventEmitter` con
comodines, historial, métricas y programación de eventos.

Verificado frente a `packages/eventemitter/src/`.

## ¿Por qué no usar un simple emisor síncrono? {#why-not-just-a-plain-sync-emitter}

El `EventEmitter` integrado de Node invoca a los manejadores de forma **síncrona** en
el orden de registro. Esto resulta inadecuado para dos casos habituales:

1. **Manejadores asíncronos que necesitan ejecutarse en paralelo**: la emisión
   síncrona no espera con `await`; las promesas se pierden a través de `.emit()`.
2. **Manejadores asíncronos que producen un resultado derivado**: no existe
   una forma integrada de realizar una reducción.

Este paquete resuelve ambos casos. Se conserva la interfaz estándar `on` / `once` / `emit` /
`off`; los métodos asíncronos `emit*` son aditivos.

## Inicio rápido {#quick-start}

```typescript
import { EventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EventEmitter();

bus.on('user.created', async (user) => {
  await sendWelcomeEmail(user);
});

await bus.emitParallel('user.created', newUser);
```

> El `EventEmitter` base **no** es genérico sobre un mapa de eventos y
> utiliza un tipado laxo `(event, ...args)`. Para eventos mapeados con seguridad de tipos
> (`emitTyped`), comodines, historial y métricas, utilice
> `EnhancedEventEmitter<TEventMap>` (véase más abajo).

## Cuatro patrones de emisión {#four-emission-patterns}

| Método | Comportamiento | Caso de uso |
| ------ | -------------- | ----------- |
| `emit(event, ...args)` | Síncrono, devuelve `boolean` | Emisión sin espera (*fire-and-forget*), manejadores síncronos |
| `emitParallel(event, ...args)` | Espera a todos los manejadores de forma concurrente; resuelve a un arreglo de resultados | Efectos secundarios independientes (correo + registro + analíticas) |
| `emitSerial(event, ...args)` | Espera a los manejadores uno por uno en orden de registro; resuelve a un arreglo de resultados | Tuberías sensibles al orden |
| `emitReduce(event, ...args)` | Encadena los manejadores; cada uno recibe el valor devuelto por el anterior | Construcción incremental de un resultado mediante middleware |
| `emitReduceRight(event, ...args)` | Igual que `emitReduce`, pero en orden inverso | Tuberías asociativas por la derecha |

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

La semilla es el argumento (o argumentos) que se pasan después del nombre del evento; cada
manejador recibe el **valor de retorno** del anterior como su
argumento. Al estilo de un middleware.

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

Útil para evitar avalanchas de manejadores que accedan a recursos limitados
(conexiones a bases de datos, API de terceros, tareas intensivas de CPU).

## Gestión de suscripciones {#subscription-management}

```typescript
const unsubscribe = bus.subscribe('user.created', handler);
// later:
unsubscribe();

// Or use once:
bus.once('user.created', handleFirstOnly);
```

`subscribe()` devuelve una función `() => void`, más limpia que `.off()` en
la limpieza de `useEffect` en React.

## Suscripciones con comodines {#wildcard-subscriptions}

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();   // wildcards on by default; delimiter '.'

bus.on('user.*', (data, metadata) => {
  // wildcard handlers receive (data, metadata); the matched event
  // name is in metadata.event
  console.log(`user event: ${metadata.event}`, data);
});

// Use emitEnhanced() / emitTyped() / emitAcknowledged() — plain sync emit()
// delegates to base EventEmitter.emit() and skips wildcards, metadata,
// history, and metrics.
await bus.emitEnhanced('user.created', user);    // matches
await bus.emitEnhanced('user.deleted', user);    // matches
await bus.emitEnhanced('order.placed', order);   // doesn't match
```

`EnhancedEventEmitter<TEventMap>` (una subclase de `EventEmitter`) añade manejo de comodines
y espacios de nombres, mapas tipados (`onTyped`, `emitTyped`), manejadores mejorados
(`onEnhanced`, `subscribeEnhanced`), entrega con confirmación
(`emitAcknowledged`), procesamiento por lotes (`subscribeBatch`), interceptores
(`addInterceptor`), `throttle`/`debounce`, `dispose()`, además de historial, métricas
y programación de eventos. Su constructor recibe `{ wildcard?, delimiter?, concurrency? }`:
los comodines están habilitados salvo que se indique `wildcard: false`. Utilice `**` para coincidir a través de
múltiples niveles de delimitador.

> **Importante:** Llamar al método `.emit(event, ...args)` estándar en
> `EnhancedEventEmitter` solo comprueba `throttle`/`debounce` y delega directamente
> en `super.emit()`; **nunca** despacha oyentes con comodines, adjunta
> `metadata` ni registra historial o métricas. Utilice `emitEnhanced()`, `emitTyped()`
> o `emitAcknowledged()` para esas capacidades. Tenga en cuenta también que
> `EnhancedEventEmitter.emitReduce(event, data, initialValue, metadata?)` acepta
> una firma de argumentos distinta a la del método base `EventEmitter.emitReduce(event, ...args)`.

## Historial {#history}

El historial viene integrado en `EnhancedEventEmitter`: habilítelo y luego
consúltelo o reprodúzcalo:

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();
bus.enableHistory({ maxSize: 1_000, ttl: 60_000 });   // options: { maxSize?, ttl?, filter?, storage? }

await bus.emitEnhanced('user.created', user);

await bus.getHistory({ event: 'user.*' });   // EventFilter: { event?, from?, to?, tags?, correlationId? }
await bus.replay({ event: 'user.created' });
// Re-fires matching events through the bus (useful for debugging / disaster recovery)
```

Respaldado por `MemoryEventStorage` (un búfer acotado) de forma predeterminada; pase
un `storage` personalizado que implemente la interfaz `EventStorage`. Las clases
`EventHistory` / `MemoryEventStorage` también se exportan por si
desea conectar el historial manualmente.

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

Conteos por evento, conteos de errores y latencia. La clase recolectora subyacente
se exporta como `MetricsCollector`.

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

`ScheduleOptions` admite `{ delay?, at?, cron?, retry? }`. Todas las emisiones
programadas residen estrictamente en memoria y se pierden al reiniciar el proceso (existe un campo
opcional `persistent` únicamente en la interfaz TypeScript y **no está
implementado**). También se exporta la clase independiente `EventScheduler` — `schedule(event, data,
options, emitFn)`, `cancel(id)`, `cancelAll()`.

## Dónde se utiliza en la pila {#where-its-used-in-the-stack}

| Módulo | Para qué se usa |
| ------ | --------------- |
| `titan-events` | Base de `EventsService` / `EventBusService` |
| `titan-telemetry-relay` | Bus interno para entradas de telemetría (subclase de EventEmitter) |
| Demonio de Omnitron | Señalización entre subsistemas |
| `titan-pm` | Eventos del ciclo de vida de procesos (`process:crash`, `pool:scaled`, …) |
| `titan-discovery` | Eventos del registro de nodos |

## Cuándo usar este paquete frente a `titan-events` {#when-to-use-this-vs-titan-events}

| Si usted… | Use |
| --------- | --- |
| Necesita un emisor dentro del proceso en una única clase o módulo | Este paquete directamente |
| Necesita un módulo integrado en Titan con DI, validación de esquemas y persistencia | [`titan-events`](../titan/modules/events.mdx) |
| Necesita eventos entre procesos con entrega al menos una vez | [`titan-notifications`](../titan/modules/notifications.mdx) |

Este paquete es la **primitiva**; `titan-events` es la
integración del framework construida a su alrededor.

## Rendimiento {#performance}

| Operación | Tiempo |
| --------- | ------ |
| `emit()` síncrono único | < 1 μs (búsqueda de oyentes respaldada por `Map`) |
| `emitParallel` con N manejadores asíncronos | dominado por el manejador más lento |
| `emitSerial` con N manejadores asíncronos | suma de todos los manejadores + sobrecarga de `Promise` |
| Coincidencia con comodines | O(manejadores) por emisión (recorrido lineal) |
| Suscripción / cancelación | O(1) |

## Véase también {#see-also}

- [titan-events](../titan/modules/events.mdx): módulo de Titan construido sobre este paquete
- [common](./common.md): utilidad hermana (`pLimit` impulsa el limitador de concurrencia)
