---
sidebar_position: 4
id: "it/utilities/eventemitter"
slug: "/it/docs/utilities/eventemitter"
title: "Emettitore di eventi"
description: "Emettitore di eventi asincrono con pattern paralleli, seriali e di riduzione."
locale: "it"
canonicalId: "utilities/eventemitter"
canonicalSha256: "fffd34ced15dffa7"
---

# @omnitron-dev/eventemitter {#omnitron-dev-eventemitter}

```bash
pnpm add @omnitron-dev/eventemitter
```

Un emettitore di eventi async-first (implementazione personalizzata — nessuna dipendenza da `eventemitter3`) che funziona in Node, Bun e nel browser. Aggiunge pattern di emissione paralleli, seriali e reduce sopra un emettitore sincrono standard, oltre a una sottoclasse `EnhancedEventEmitter` con wildcard, cronologia, metriche e pianificazione.

Verificato rispetto a `packages/eventemitter/src/`.

## Perché non usare un semplice emettitore sincrono? {#why-not-just-a-plain-sync-emitter}

L'emettitore integrato `EventEmitter` di Node invoca gli handler **in modo sincrono** nell'ordine di registrazione. Questo comportamento è inadatto per due casi comuni:

1. **Handler asincroni che devono essere eseguiti in parallelo** — l'emissione sincrona non attende il completamento; le promise sfuggono a `.emit()`.
2. **Handler asincroni che producono un risultato derivato** — non esiste un meccanismo integrato per effettuare una riduzione (reduce).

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

> La classe base `EventEmitter` **non** è generica rispetto a una mappa di eventi e usa una tipizzazione permissiva `(event, ...args)`. Per eventi mappati type-safe (`emitTyped`), wildcard, cronologia e metriche, usa `EnhancedEventEmitter<TEventMap>` (di seguito).

## Quattro pattern di emissione {#four-emission-patterns}

| Metodo | Comportamento | Caso d'uso |
| ------ | ------------- | ---------- |
| `emit(event, ...args)` | Sincrono, restituisce `boolean` | Fire-and-forget, handler sincroni |
| `emitParallel(event, ...args)` | Attende tutti gli handler in parallelo; si risolve in un array di risultati | Effetti collaterali indipendenti (email + log + analytics) |
| `emitSerial(event, ...args)` | Attende gli handler uno alla volta nell'ordine di registrazione; si risolve in un array di risultati | Pipeline sensibili all'ordine |
| `emitReduce(event, ...args)` | Concatena gli handler; ciascuno riceve il valore restituito dal precedente | Costruzione incrementale di un risultato tramite middleware |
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

Il valore iniziale (seed) è rappresentato dagli argomenti passati dopo il nome dell'evento; ciascun handler riceve come argomento il **valore di ritorno** del precedente, in stile middleware.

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

Utile per evitare picchi incontrollati di handler che accedono a risorse limitate (connessioni al database, API di terze parti, attività CPU-bound).

## Gestione delle sottoscrizioni {#subscription-management}

```typescript
const unsubscribe = bus.subscribe('user.created', handler);
// later:
unsubscribe();

// Or use once:
bus.once('user.created', handleFirstOnly);
```

`subscribe()` restituisce una funzione `() => void` — più pulita rispetto a `.off()` nella funzione di cleanup di `useEffect` in React.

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
// history, and metrics.
await bus.emitEnhanced('user.created', user);    // matches
await bus.emitEnhanced('user.deleted', user);    // matches
await bus.emitEnhanced('order.placed', order);   // doesn't match
```

`EnhancedEventEmitter<TEventMap>` (una sottoclasse di `EventEmitter`) aggiunge la gestione di wildcard e namespace, mappe tipizzate (`onTyped`, `emitTyped`), handler avanzati (`onEnhanced`, `subscribeEnhanced`), consegna con conferma (`emitAcknowledged`, che accetta sia un oggetto `DeliverySubscriptions` statico sia un supplier lazy `() => DeliverySubscriptions` valutato una sola volta al termine degli interceptor `before`, e che associa il proprio protocollo di consegna alla classe proprietaria tramite `Symbol.for('@omnitron-dev/eventemitter/ack-owner/v2')`), batching (`subscribeBatch`), interceptor (`addInterceptor`), `throttle`/`debounce`, `dispose()`, oltre a cronologia, metriche e pianificazione. Il costruttore accetta `{ wildcard?, delimiter?, concurrency? }` — le wildcard sono abilitate a meno che non si specifichi `wildcard: false`. Usa `**` per effettuare il match attraverso più livelli di delimitatore.

> **Importante:** Chiamare il semplice `.emit(event, ...args)` su `EnhancedEventEmitter` controlla soltanto throttle/debounce e delega direttamente a `super.emit()` — **non** invia mai gli eventi ai listener con wildcard, non allega `metadata` né registra cronologia o metriche. Usa `emitEnhanced()`, `emitTyped()` o `emitAcknowledged()` per usufruire di queste funzionalità. Nota inoltre che `EnhancedEventEmitter.emitReduce(event, data, initialValue, metadata?)` accetta una firma degli argomenti diversa rispetto al metodo base `EventEmitter.emitReduce(event, ...args)`.

## Cronologia {#history}

La cronologia è integrata in `EnhancedEventEmitter` — abilitala, poi interroga o riesegui gli eventi:

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();
bus.enableHistory({ maxSize: 1_000, ttl: 60_000 });   // options: { maxSize?, ttl?, filter?, storage? }

await bus.emitEnhanced('user.created', user);

await bus.getHistory({ event: 'user.*' });   // EventFilter: { event?, from?, to?, tags?, correlationId? }
await bus.replay({ event: 'user.created' });
// Re-fires matching events through the bus (useful for debugging / disaster recovery)
```

È supportata in modo predefinito da `MemoryEventStorage` (un buffer a capacità limitata); in alternativa, passa un `storage` personalizzato che implementi l'interfaccia `EventStorage`. Anche le classi `EventHistory` / `MemoryEventStorage` sono esportate nel caso voglia configurare la cronologia manualmente.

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

Conteggi per singolo evento, conteggi degli errori e latenza. La classe di raccolta sottostante è esportata come `MetricsCollector`.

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

`ScheduleOptions` supporta `{ delay?, at?, cron?, retry? }`. Tutte le emissioni pianificate vivono esclusivamente in memoria e vanno perse al riavvio del processo (un campo opzionale `persistent` esiste soltanto sull'interfaccia TypeScript e **non è implementato**). È inoltre esportata la classe standalone `EventScheduler` — `schedule(event, data, options, emitFn)`, `cancel(id)`, `cancelAll()`.

## Dove viene usato nello stack {#where-its-used-in-the-stack}

| Modulo | Utilizzo |
| ------ | -------- |
| `titan-events` | Base di `EventsService` / `EventBusService` |
| `titan-telemetry-relay` | Bus interno per le voci di telemetria (sottoclasse di EventEmitter) |
| Demone Omnitron | Segnalazione tra sottosistemi |
| `titan-pm` | Eventi del ciclo di vita dei processi (`process:crash`, `pool:scaled`, …) |
| `titan-discovery` | Eventi del registro dei nodi |

## Quando usare questo pacchetto rispetto a `titan-events` {#when-to-use-this-vs-titan-events}

| Se… | Usa |
| --- | --- |
| Hai bisogno di un emettitore in-process in una singola classe o modulo | Direttamente questo pacchetto |
| Hai bisogno di un modulo integrato in Titan con DI, validazione dello schema e persistenza | [`titan-events`](../titan/modules/events.mdx) |
| Hai bisogno di eventi cross-process con consegna at-least-once | [`titan-notifications`](../titan/modules/notifications.mdx) |

Questo pacchetto è la **primitiva**; `titan-events` è l'integrazione con il framework costruita attorno ad esso.

## Prestazioni {#performance}

| Operazione | Tempo |
| ---------- | ----- |
| Singolo `emit()` sincrono | < 1 μs (ricerca dei listener basata su Map) |
| `emitParallel` con N handler asincroni | determinato dall'handler più lento |
| `emitSerial` con N handler asincroni | somma di tutti gli handler + overhead delle Promise |
| Match con wildcard | O(handler) per emissione (scansione lineare) |
| Sottoscrizione / annullamento sottoscrizione | O(1) |

## Vedi anche {#see-also}

- [titan-events](../titan/modules/events.mdx) — Modulo Titan basato su questo pacchetto
- [common](./common.md) — utility sorella (`pLimit` alimenta il limitatore di concorrenza)
