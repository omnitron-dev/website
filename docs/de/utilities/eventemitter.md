---
sidebar_position: 4
id: "de/utilities/eventemitter"
slug: "/de/docs/utilities/eventemitter"
title: "Event-Emitter"
description: "Asynchroner Event-Emitter mit Parallel-, Serial- und Reduce-Mustern."
locale: "de"
canonicalId: "utilities/eventemitter"
canonicalSha256: "68f3d536b02008db"
---

# @omnitron-dev/eventemitter {#omnitron-dev-eventemitter}

```bash
pnpm add @omnitron-dev/eventemitter
```

Ein Async-First-Event-Emitter (eigene Implementierung — keine
Abhängigkeit von `eventemitter3`), der in Node, Bun und im Browser
funktioniert. Erweitert einen Standard-Sync-Emitter um Parallel-,
Serial- und Reduce-Emissionsmuster sowie um eine
`EnhancedEventEmitter`-Unterklasse mit Wildcards, Historie, Metriken
und Zeitplanung.

Verifiziert gegen `packages/eventemitter/src/`.

## Warum nicht einfach ein normaler Sync-Emitter? {#why-not-just-a-plain-sync-emitter}

Der in Node integrierte `EventEmitter` ruft Handler **synchron** in der
Reihenfolge ihrer Registrierung auf. Für zwei häufige Anwendungsfälle
ist das ungeeignet:

1. **Asynchrone Handler, die parallel ausgeführt werden müssen** — ein
   synchrones `emit` wartet nicht (`await`); Promises rutschen durch
   `.emit()` hindurch.
2. **Asynchrone Handler, die ein abgeleitetes Ergebnis erzeugen** — es
   gibt keine integrierte Möglichkeit für ein `reduce`.

Dieses Paket löst beide Probleme. Die gewohnte Oberfläche mit `on` /
`once` / `emit` / `off` bleibt erhalten; die asynchronen `emit*`-Methoden
kommen ergänzend hinzu.

## Schnelleinstieg {#quick-start}

```typescript
import { EventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EventEmitter();

bus.on('user.created', async (user) => {
  await sendWelcomeEmail(user);
});

await bus.emitParallel('user.created', newUser);
```

> Der Basis-`EventEmitter` ist **nicht** generisch über eine Event-Map
> parametrisiert und verwendet eine lockere Typisierung mit
> `(event, ...args)`. Für typsichere gemappte Events (`emitTyped`),
> Wildcards, Historie und Metriken verwenden Sie
> `EnhancedEventEmitter<TEventMap>` (siehe unten).

## Vier Emissionsmuster {#four-emission-patterns}

| Methode | Verhalten | Anwendungsfall |
| ------- | --------- | -------------- |
| `emit(event, ...args)` | Synchron, gibt `boolean` zurück | Fire-and-Forget, synchrone Handler |
| `emitParallel(event, ...args)` | Erwartet alle Handler gleichzeitig (`await`); löst zu einem Array von Ergebnissen auf | Unabhängige Seiteneffekte (E-Mail + Log + Analytics) |
| `emitSerial(event, ...args)` | Erwartet Handler nacheinander in Registrierungsreihenfolge; löst zu einem Array von Ergebnissen auf | Reihenfolgeabhängige Pipelines |
| `emitReduce(event, ...args)` | Verkettet Handler; jeder erhält den vorherigen Rückgabewert | Schrittweiser Aufbau eines Ergebnisses durch Middleware |
| `emitReduceRight(event, ...args)` | Wie `emitReduce`, jedoch in umgekehrter Reihenfolge | Rechtsassoziative Pipelines |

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

Der Startwert (Seed) ist das bzw. sind die Argument(e), die Sie nach
dem Event-Namen übergeben; jeder Handler erhält den **Rückgabewert**
des vorherigen als Argument — im Middleware-Stil.

## Steuerung der Parallelität {#concurrency-control}

```typescript
const bus = new EventEmitter(3);     // or: bus.setConcurrency(3)

bus.on('image.process', heavyTransform);

// Even if you emit 100 events in a tight loop, at most 3
// instances of heavyTransform run concurrently.
for (const img of images) {
  bus.emitParallel('image.process', img);
}
```

Nützlich, um eine Überlastung durch gleichzeitig startende Handler zu
vermeiden, die auf begrenzte Ressourcen zugreifen (Datenbankverbindungen,
Drittanbieter-APIs, CPU-intensive Aufgaben).

## Verwaltung von Abonnements {#subscription-management}

```typescript
const unsubscribe = bus.subscribe('user.created', handler);
// later:
unsubscribe();

// Or use once:
bus.once('user.created', handleFirstOnly);
```

`subscribe()` gibt eine Funktion `() => void` zurück — sauberer als
`.off()` beim Cleanup in React `useEffect`.

## Wildcard-Abonnements {#wildcard-subscriptions}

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

`EnhancedEventEmitter` (eine Unterklasse von `EventEmitter`) ergänzt
Wildcard- und Namespace-Unterstützung sowie Historie, Metriken und
Zeitplanung. Sein Konstruktor akzeptiert
`{ wildcard?, delimiter?, concurrency? }` — Wildcards sind aktiviert,
sofern nicht `wildcard: false` gesetzt ist. Verwenden Sie `**`, um über
mehrere Delimiter-Ebenen hinweg zu matchen.

## Historie {#history}

Die Historie ist direkt in `EnhancedEventEmitter` integriert —
aktivieren Sie sie und fragen Sie Ereignisse ab oder spielen Sie sie
erneut ab:

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();
bus.enableHistory({ maxSize: 1_000, ttl: 60_000 });   // options: { maxSize?, ttl?, filter?, storage? }

bus.emit('user.created', user);

await bus.getHistory({ event: 'user.*' });   // EventFilter: { event?, from?, to?, tags?, correlationId? }
await bus.replay({ event: 'user.created' });
// Re-fires matching events through the bus (useful for debugging / disaster recovery)
```

Standardmäßig durch `MemoryEventStorage` (einen begrenzten Puffer)
gestützt; übergeben Sie ein eigenes `storage`, das das
`EventStorage`-Interface implementiert. Die Klassen `EventHistory` /
`MemoryEventStorage` werden ebenfalls exportiert, falls Sie die Historie
manuell verdrahten möchten.

## Metriken {#metrics}

Metriken sind ebenfalls direkt in `EnhancedEventEmitter` integriert:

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

Zähler pro Event, Fehlerzähler und Latenz. Die zugrunde liegende
Collector-Klasse wird als `MetricsCollector` exportiert.

## Zeitgesteuerte Emissionen {#scheduled-emissions}

Die Zeitplanung ist über `schedule()` direkt in `EnhancedEventEmitter`
integriert:

```typescript
const bus = new EnhancedEventEmitter();

// Fire once in 5 seconds:
bus.schedule('reminder.fire', { userId }, { delay: 5_000 });

// Fire at a specific time:
const id = bus.schedule('report.run', {}, { at: new Date('2026-01-01T00:00:00Z') });

// Cancel:
bus.cancelSchedule(id);
```

`ScheduleOptions` entspricht `{ delay?, at?, cron?, retry?, persistent? }`.
Die eigenständige Klasse `EventScheduler` — `schedule(event, data,
options, emitFn)`, `cancel(id)`, `cancelAll()` — wird ebenfalls exportiert.

## Einsatz im Stack {#where-its-used-in-the-stack}

| Modul | Verwendungszweck |
| ----- | ---------------- |
| `titan-events` | Grundlage für `EventsService` / `EventBusService` |
| `titan-telemetry-relay` | Interner Bus für Telemetrie-Einträge (Unterklasse von EventEmitter) |
| Omnitron Daemon | Signalisierung zwischen Subsystemen |
| `titan-pm` | Prozess-Lifecycle-Events (`process:crash`, `pool:scaled`, …) |
| `titan-discovery` | Node-Registry-Events |

## Wann dieses Paket vs. `titan-events` verwenden? {#when-to-use-this-vs-titan-events}

| Wenn Sie… | Verwenden Sie |
| --------- | ------------- |
| Einen In-Process-Emitter in einer einzelnen Klasse bzw. einem Modul benötigen | Direkt dieses Paket |
| Ein in Titan integriertes Modul mit DI, Schema-Validierung und Persistenz benötigen | [`titan-events`](../titan/modules/events.mdx) |
| Prozessübergreifende Events mit At-least-once-Zustellung benötigen | [`titan-notifications`](../titan/modules/notifications.mdx) |

Dieses Paket ist das **Basis-Primitiv**; `titan-events` ist die
Framework-Integration darum herum.

## Performance {#performance}

| Operation | Zeit |
| --------- | ---- |
| Einzelnes synchrones `emit()` | < 1 μs (Map-basiertes Listener-Lookup) |
| `emitParallel` mit N asynchronen Handlern | bestimmt durch den langsamsten Handler |
| `emitSerial` mit N asynchronen Handlern | Summe aller Handler + Promise-Overhead |
| Wildcard-Abgleich | O(handlers) pro Emission (linearer Scan) |
| Abonnieren / Abbestellen | O(1) |

## Siehe auch {#see-also}

- [titan-events](../titan/modules/events.mdx) — darauf aufbauendes Titan-Modul
- [common](./common.md) — Schwester-Utility (`pLimit` treibt den Concurrency-Limiter an)
