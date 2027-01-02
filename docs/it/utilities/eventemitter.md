---
sidebar_position: 4
id: "it/utilities/eventemitter"
slug: "/it/docs/utilities/eventemitter"
title: "Emettitore di eventi"
description: "Emettitore di eventi asincrono con pattern paralleli, seriali e reduce."
locale: "it"
canonicalId: "utilities/eventemitter"
canonicalSha256: "b266b752a53089e0"
---

# @omnitron-dev/eventemitter {#omnitron-dev-eventemitter}

```bash
pnpm add @omnitron-dev/eventemitter
```

Un emettitore di eventi async-first (implementazione personalizzata — senza dipendenza da `eventemitter3`) che funziona in Node, Bun e nel browser. Aggiunge pattern di emissione paralleli, seriali e reduce su un emettitore sincrono standard, oltre a una sottoclasse `EnhancedEventEmitter` con wildcard, cronologia, metriche e pianificazione.

Verificato su `packages/eventemitter/src/`.

## Perché non usare un semplice emettitore sincrono? {#why-not-just-a-plain-sync-emitter}

L'`EventEmitter` integrato in Node invoca gli handler **in modo sincrono** nell'ordine di registrazione. Questo approccio non è adatto a due casi comuni:

1. **Handler asincroni che devono essere eseguiti in parallelo** — l'emissione sincrona non attende; le Promise sfuggono a `.emit()`.
2. **Handler asincroni che producono un risultato derivato** — non esiste un meccanismo integrato per eseguire una riduzione (reduce).

Questo pacchetto risolve entrambi i problemi. L'interfaccia standard `on` / `once` / `emit` / `off` viene preservata; i metodi asincroni `emit*` sono aggiuntivi.

## Avvio rapido {#quick-start}

```typescript
import { EventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EventEmitter();

bus.on('user.created', async (user) => {
  await sendWelcomeEmail(user);
});

await bus.emitParallel('user.created', newUser);
```

> L'`EventEmitter` di base **non** è generico rispetto a una mappa di eventi e usa una tipizzazione lasca `(event, ...args)`. Per eventi mappati type-safe (`emitTyped`), wildcard, cronologia e metriche, usa `EnhancedEventEmitter<TEventMap>` (di seguito).

## Quattro pattern di emissione {#four-emission-patterns}

| Metodo | Comportamento | Caso d'uso |
| ------ | ------------- | ---------- |
| `emit(event, ...args)` | Sincrono, restituisce `boolean` | Fire-and-forget, handler sincroni |
| `emitParallel(event, ...args)` | Attende tutti gli handler contemporaneamente; si risolve in un array di risultati | Side-effect indipendenti (email + log + analytics) |
| `emitSerial(event, ...args)` | Attende gli handler uno alla volta nell'ordine di registrazione; si risolve in un array di risultati | Pipeline sensibili all'ordine |
| `emitReduce(event, ...args)` | Concatena gli handler; ciascuno riceve il valore restituito dal precedente | Costruzione progressiva di un risultato tramite middleware |
| `emitReduceRight(event, ...args)` | Come `emitReduce`, ma in ordine inverso | Pipeline associative a destra |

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

Il valore iniziale (seed) è rappresentato dagli argomenti passati dopo il nome dell'evento; ogni handler riceve il **valore di ritorno** del precedente come proprio argomento, in stile middleware.

## Controllo della concorrenza {#concurrency-control}

```typescript
const bus = new EventEmitter(3);     // or: bus.setConcurrency(3)

bus.on('image.process', heavyTransform);

// Even if you emit 100 events in a tight loop, at most 3
// instances of heavyTransform run concurrently.
for (const img of images) {
  bus.emitParallel('image.process', img);
}
```

Utile per evitare picchi di handler concorrenti che accedono a risorse limitate (connessioni al database, API di terze parti, operazioni CPU-bound).

## Gestione delle sottoscrizioni {#subscription-management}

```typescript
const unsubscribe = bus.subscribe('user.created', handler);
// later:
unsubscribe();

// Or use once:
bus.once('user.created', handleFirstOnly);
```

`subscribe()` restituisce una funzione `() => void` — più pulita rispetto a `.off()` nella pulizia di `useEffect` in React.

## Sottoscrizioni con wildcard {#wildcard-subscriptions}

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

`EnhancedEventEmitter<TEventMap>` (una sottoclasse di `EventEmitter`) aggiunge la gestione di wildcard e namespace, mappe tipizzate (`onTyped`, `emitTyped`), handler avanzati (`onEnhanced`, `subscribeEnhanced`), consegna con conferma (`emitAcknowledged`, che accetta sia `DeliverySubscriptions` statiche sia un supplier lazy `() => DeliverySubscriptions` valutato una volta dopo il completamento degli interceptor `before`, associando il proprio protocollo di consegna alla classe proprietaria tramite `Symbol.for('@omnitron-dev/eventemitter/ack-owner/v2')`), batching (`subscribeBatch`), interceptor (`addInterceptor`), `throttle`/`debounce`, `dispose()`, oltre a cronologia, metriche e pianificazione. Il suo costruttore accetta `{ wildcard?, delimiter?, concurrency? }` — le wildcard sono abilitate a meno che non si specifichi `wildcard: false`. Usa `**` per corrispondere su più livelli di delimitatori.

> **Importante:** Chiamare il semplice `.emit(event, ...args)` su `EnhancedEventEmitter` controlla soltanto throttle/debounce e delega direttamente a `super.emit()` — **non** invia mai ai listener wildcard, non allega `metadata` e non registra cronologia o metriche. Usa `emitEnhanced()`, `emitTyped()` o `emitAcknowledged()` per queste funzionalità. Nota inoltre che `EnhancedEventEmitter.emitReduce(event, data, initialValue, metadata?)` ha una firma degli argomenti diversa rispetto a `EventEmitter.emitReduce(event, ...args)` di base.

## Cronologia {#history}

La cronologia è integrata in `EnhancedEventEmitter` — abilitala, poi esegui query o replay:

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();
bus.enableHistory({ maxSize: 1_000, ttl: 60_000 });   // options: { maxSize?, ttl?, filter?, storage?, metadataOnly? }

bus.emitEnhanced('user.created', user);

await bus.getHistory({ event: 'user.*' });   // EventFilter: { event?, from?, to?, tags?, correlationId? }
await bus.replay({ event: 'user.created' });
// Re-fires matching events through the bus (useful for debugging / disaster recovery)
```

È supportata di default da `MemoryEventStorage` (un buffer a capacità limitata); passa un `storage` personalizzato che implementi l'interfaccia `EventStorage`. Anche le classi `EventHistory` / `MemoryEventStorage` sono esportate se desideri configurare la cronologia manualmente. L'impostazione `metadataOnly: true` su `enableHistory` rimane attiva in modo permanente una volta abilitata e omette i payload degli eventi dalle voci memorizzate (chiamare `replay()` genera quindi `'Cannot replay metadata-only history'`). Nota anche che `EmitOptions.propagate`, `WildcardOptions.maxListeners`, `ListenerOptions.priority`, `ListenerOptions.circuitBreaker` ed `ErrorHandlingOptions` sono dichiarati nei tipi come `NOT IMPLEMENTED` nella versione `v0.4.48`.

## Metriche {#metrics}

Anche le metriche sono integrate in `EnhancedEventEmitter`:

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

Conteggi per evento, conteggi degli errori, latenza. La classe di raccolta sottostante è esportata come `MetricsCollector`.

## Emissioni pianificate {#scheduled-emissions}

La pianificazione è integrata in `EnhancedEventEmitter` tramite `schedule()`:

```typescript
const bus = new EnhancedEventEmitter();

// Fire once in 5 seconds:
bus.schedule('reminder.fire', { userId }, { delay: 5_000 });

// Fire at a specific time:
const id = bus.schedule('report.run', {}, { at: new Date('2026-01-01T00:00:00Z') });

// Cancel:
bus.cancelSchedule(id);
```

`ScheduleOptions` supporta `{ delay?, at?, cron?, retry? }`. Tutte le emissioni pianificate risiedono esclusivamente in memoria e vengono perse al riavvio del processo (un campo opzionale `persistent` esiste solo sull'interfaccia TypeScript e **non è implementato**). Nota che il parser `cron` di `EventScheduler` è uno stub minimale che riconosce solo quattro espressioni letterali (`'* * * * *'`, `'*/5 * * * *'`, `'0 * * * *'`, `'0 0 * * *'`) e ripiega silenziosamente su un intervallo di 1 ora per qualsiasi altra stringa cron — usa [`@omnitron-dev/titan-scheduler`](../titan/modules/scheduler.mdx) per i job cron in produzione. È esportata anche la classe standalone `EventScheduler` — `schedule(event, data, options, emitFn)`, `cancel(id)`, `cancelAll()`.

## Dove viene utilizzato nello stack {#where-its-used-in-the-stack}

| Modulo | Scopo |
| ------ | ----- |
| `titan-events` | Base di `EventsService` / `EventBusService` |
| `titan-telemetry-relay` | Bus interno per le voci di telemetria (sottoclasse di EventEmitter) |
| Demone Omnitron | Segnalazione tra sottosistemi |
| `titan-pm` | Eventi del ciclo di vita dei processi (`process:crash`, `pool:scaled`, …) |
| `titan-discovery` | Eventi del registro dei nodi |

## Quando usare questo pacchetto rispetto a `titan-events` {#when-to-use-this-vs-titan-events}

| Se hai bisogno di… | Usa |
| ------------------ | --- |
| Un emettitore in-process in una singola classe o modulo | Direttamente questo pacchetto |
| Un modulo integrato in Titan con DI, validazione dello schema e persistenza | [`titan-events`](../titan/modules/events.mdx) |
| Eventi cross-process con consegna at-least-once | [`titan-notifications`](../titan/modules/notifications.mdx) |

Questo pacchetto è la **primitiva**; `titan-events` è l'integrazione con il framework costruita attorno ad esso.

## Prestazioni {#performance}

| Operazione | Tempo |
| ---------- | ----- |
| Singola `emit()` sincrona | < 1 μs (ricerca dei listener basata su Map) |
| `emitParallel` con N handler asincroni | determinato dall'handler più lento |
| `emitSerial` con N handler asincroni | somma di tutti gli handler + overhead delle Promise |
| Corrispondenza wildcard | O(handler) per emissione (scansione lineare) |
| Sottoscrizione / rimozione | O(1) |

## Vedi anche {#see-also}

- [titan-events](../titan/modules/events.mdx) — modulo Titan costruito su questo pacchetto
- [common](./common.md) — utility gemella (`pLimit` alimenta il limitatore di concorrenza)
