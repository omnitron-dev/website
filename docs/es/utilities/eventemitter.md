---
sidebar_position: 4
id: "es/utilities/eventemitter"
slug: "/es/docs/utilities/eventemitter"
title: "Emisor de eventos"
description: "Emisor de eventos asíncrono con patrones paralelo, en serie y de reducción."
locale: "es"
canonicalId: "utilities/eventemitter"
canonicalSha256: "b266b752a53089e0"
---

# @omnitron-dev/eventemitter {#omnitron-dev-eventemitter}

```bash
pnpm add @omnitron-dev/eventemitter
```

Un emisor de eventos centrado en la asincronía (implementación personalizada — sin
dependencia de `eventemitter3`) que funciona en Node, Bun y el
navegador. Añade patrones de emisión en paralelo, en serie y de reducción sobre un
emisor síncrono estándar, además de una subclase `EnhancedEventEmitter` con
comodines, historial, métricas y programación de emisiones.

Verificado respecto a `packages/eventemitter/src/`.

## ¿Por qué no usar simplemente un emisor síncrono básico? {#why-not-just-a-plain-sync-emitter}

El `EventEmitter` integrado de Node invoca a los manejadores de forma **síncrona** en
orden de registro. Esto resulta inadecuado para dos casos habituales:

1. **Manejadores asíncronos que necesitan ejecutarse en paralelo** — la emisión
   síncrona no espera a que finalicen; las promesas pasan de largo por `.emit()`.
2. **Manejadores asíncronos que producen un resultado derivado** — no existe una
   forma integrada de realizar una reducción.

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
> utiliza un tipado flexible `(event, ...args)`. Para eventos mapeados con seguridad de tipos
> (`emitTyped`), comodines, historial y métricas, utiliza
> `EnhancedEventEmitter<TEventMap>` (más abajo).

## Cuatro patrones de emisión {#four-emission-patterns}

| Método | Comportamiento | Caso de uso |
| ------ | -------------- | ----------- |
| `emit(event, ...args)` | Síncrono, devuelve `boolean` | Dispara y olvida, manejadores síncronos |
| `emitParallel(event, ...args)` | Espera a todos los manejadores de forma concurrente; resuelve a un arreglo de resultados | Efectos secundarios independientes (correo electrónico + registro + analíticas) |
| `emitSerial(event, ...args)` | Espera a los manejadores uno por uno en orden de registro; resuelve a un arreglo de resultados | Tuberías sensibles al orden |
| `emitReduce(event, ...args)` | Encadena manejadores; cada uno recibe el valor de retorno del anterior | Construcción progresiva de un resultado mediante middleware |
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

El valor inicial (seed) son los argumentos que pasas después del nombre del evento; cada
manejador recibe el **valor de retorno** del anterior como su
argumento. Al estilo middleware.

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

Resulta útil para evitar avalanchas de manejadores que acceden a recursos limitados
(conexiones de base de datos, API de terceros o tareas intensivas de CPU).

## Gestión de suscripciones {#subscription-management}

```typescript
const unsubscribe = bus.subscribe('user.created', handler);
// later:
unsubscribe();

// Or use once:
bus.once('user.created', handleFirstOnly);
```

`subscribe()` devuelve una función `() => void` — más limpia que `.off()` en
la función de limpieza de `useEffect` en React.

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
// history, and metrics. Note: emitEnhanced() and emitTyped() are synchronous
// and return boolean (only emitAcknowledged() returns Promise<void>).
bus.emitEnhanced('user.created', user);    // matches
bus.emitEnhanced('user.deleted', user);    // matches
bus.emitEnhanced('order.placed', order);   // doesn't match
```

`EnhancedEventEmitter<TEventMap>` (una subclase de `EventEmitter`) añade manejo de comodines
y espacios de nombres, mapas tipados (`onTyped`, `emitTyped`), manejadores mejorados
(`onEnhanced`, `subscribeEnhanced`), entrega con acuse de recibo
(`emitAcknowledged`, que acepta tanto `DeliverySubscriptions` estático como un proveedor
diferido `() => DeliverySubscriptions` evaluado una vez después de que se completen los
interceptores `before`, y que vincula su protocolo de entrega a la clase propietaria mediante
`Symbol.for('@omnitron-dev/eventemitter/ack-owner/v2')`), procesamiento por lotes
(`subscribeBatch`), interceptores
(`addInterceptor`), `throttle`/`debounce`, `dispose()`, además de historial, métricas
y programación. Su constructor acepta `{ wildcard?, delimiter?, concurrency? }`
— los comodines están habilitados a menos que se indique `wildcard: false`. Usa `**` para coincidir a través de
niveles de delimitador.

> **Importante:** Llamar directamente a `.emit(event, ...args)` en
> `EnhancedEventEmitter` solo comprueba `throttle`/`debounce` y delega directamente
> en `super.emit()` — **nunca** despacha listeners con comodines, adjunta
> `metadata` ni registra historial o métricas. Usa `emitEnhanced()`, `emitTyped()`
> o `emitAcknowledged()` para esas funcionalidades. Ten en cuenta también que
> `EnhancedEventEmitter.emitReduce(event, data, initialValue, metadata?)` acepta
> una firma de argumentos diferente a la de `EventEmitter.emitReduce(event, ...args)` en la clase base.

## Historial {#history}

El historial está integrado en `EnhancedEventEmitter` — actívalo y luego
consulta o reproduce eventos:

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();
bus.enableHistory({ maxSize: 1_000, ttl: 60_000 });   // options: { maxSize?, ttl?, filter?, storage?, metadataOnly? }

bus.emitEnhanced('user.created', user);

await bus.getHistory({ event: 'user.*' });   // EventFilter: { event?, from?, to?, tags?, correlationId? }
await bus.replay({ event: 'user.created' });
// Re-fires matching events through the bus (useful for debugging / disaster recovery)
```

Respaldado por `MemoryEventStorage` (un búfer acotado) de forma predeterminada; pasa
un `storage` personalizado que implemente la interfaz `EventStorage`. Las clases
`EventHistory` / `MemoryEventStorage` también se exportan por si
deseas conectar el historial manualmente. Establecer `metadataOnly: true` en
`enableHistory` es persistente una vez habilitado y omite las cargas útiles de los eventos en las entradas
almacenadas (llamar a `replay()` lanzará entonces `'Cannot replay metadata-only history'`).
Ten en cuenta también que `EmitOptions.propagate`, `WildcardOptions.maxListeners`,
`ListenerOptions.priority`, `ListenerOptions.circuitBreaker` y
`ErrorHandlingOptions` están declarados en los tipos como `NOT IMPLEMENTED` en `v0.4.48`.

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

Conteos por evento, conteos de errores y latencia. La clase recolectora
subyacente se exporta como `MetricsCollector`.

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
programadas residen estrictamente en memoria y se pierden al reiniciar el proceso (existe un
campo opcional `persistent` únicamente en la interfaz de TypeScript y **no está
implementado**). Ten en cuenta que el analizador `cron` de `EventScheduler` es un stub mínimo
que solo reconoce cuatro expresiones literales (`'* * * * *'`, `'*/5 * * * *'`,
`'0 * * * *'`, `'0 0 * * *'`) y recurre de forma silenciosa a un intervalo de 1 hora para
cualquier otra cadena cron — usa [`@omnitron-dev/titan-scheduler`](../titan/modules/scheduler.mdx)
para trabajos cron en producción. También se exporta la clase independiente `EventScheduler` —
`schedule(event, data, options, emitFn)`, `cancel(id)`, `cancelAll()`.

## Dónde se utiliza en el stack {#where-its-used-in-the-stack}

| Módulo | Para qué |
| ------ | -------- |
| `titan-events` | Base de `EventsService` / `EventBusService` |
| `titan-telemetry-relay` | Bus interno para entradas de telemetría (subclase de EventEmitter) |
| Demonio de Omnitron | Señalización entre subsistemas |
| `titan-pm` | Eventos del ciclo de vida de procesos (`process:crash`, `pool:scaled`, …) |
| `titan-discovery` | Eventos del registro de nodos |

## Cuándo usar este paquete frente a `titan-events` {#when-to-use-this-vs-titan-events}

| Si… | Usa |
| --- | --- |
| Necesitas un emisor dentro del proceso en una sola clase o módulo | Este paquete directamente |
| Necesitas un módulo integrado con Titan con inyección de dependencias, validación de esquemas y persistencia | [`titan-events`](../titan/modules/events.mdx) |
| Necesitas eventos entre procesos con entrega al menos una vez | [`titan-notifications`](../titan/modules/notifications.mdx) |

Este paquete es la **primitiva**; `titan-events` es la
integración del framework a su alrededor.

## Rendimiento {#performance}

| Operación | Tiempo |
| --------- | ------ |
| `emit()` síncrono único | < 1 μs (búsqueda de listeners respaldada por `Map`) |
| `emitParallel` con N manejadores asíncronos | dominado por el manejador más lento |
| `emitSerial` con N manejadores asíncronos | suma de todos los manejadores + sobrecarga de `Promise` |
| Coincidencia de comodines | O(manejadores) por emisión (recorrido lineal) |
| Suscripción / cancelación de suscripción | O(1) |

## Véase también {#see-also}

- [titan-events](../titan/modules/events.mdx) — Módulo de Titan construido sobre este paquete
- [common](./common.md) — Utilidad hermana (`pLimit` impulsa el limitador de concurrencia)
