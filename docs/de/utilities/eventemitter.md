---
sidebar_position: 4
id: "de/utilities/eventemitter"
slug: "/de/docs/utilities/eventemitter"
title: "Event-Emitter"
description: "Asynchroner Event-Emitter mit Parallel-, Serial- und Reduce-Mustern."
locale: "de"
canonicalId: "utilities/eventemitter"
canonicalSha256: "a7726bf76cc0b42d"
---

# @omnitron-dev/eventemitter {#omnitron-dev-eventemitter}

```bash
pnpm add @omnitron-dev/eventemitter
```

Ein Async-First-Event-Emitter (eigene Implementierung — ohne
`eventemitter3`-Abhängigkeit), der in Node, Bun und im
Browser funktioniert. Erweitert einen Standard-Sync-Emitter um
Parallel-, Serial- und Reduce-Emissionsmuster sowie eine
`EnhancedEventEmitter`-Unterklasse mit Wildcards, Verlauf, Metriken
und Scheduling.

Verifiziert anhand von `packages/eventemitter/src/`.

## Warum nicht einfach ein gewöhnlicher synchroner Emitter? {#why-not-just-a-plain-sync-emitter}

Der in Node integrierte `EventEmitter` ruft Handler **synchron** in
der Registrierungsreihenfolge auf. Für zwei häufige Anwendungsfälle
ist das ungeeignet:

1. **Asynchrone Handler, die parallel laufen müssen** — ein synchrones
   Emit wartet nicht (`await`); Promises gehen bei `.emit()` einfach durch.
2. **Asynchrone Handler, die ein abgeleitetes Ergebnis erzeugen** — es gibt
   keine eingebaute Möglichkeit für ein Reduce.

Dieses Paket löst beide Probleme. Die standardmäßige Oberfläche mit
`on` / `once` / `emit` / `off` bleibt erhalten; die asynchronen
`emit*`-Methoden kommen ergänzend hinzu.

## Schnellstart {#quick-start}

```typescript
import { EventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EventEmitter();

bus.on('user.created', async (user) => {
  await sendWelcomeEmail(user);
});

await bus.emitParallel('user.created', newUser);
```

> Der Basis-`EventEmitter` ist **nicht** über eine Event-Map generisch
> typisiert und verwendet eine lockere `(event, ...args)`-Typisierung. Für
> typsichere gemappte Events (`emitTyped`), Wildcards, Verlauf und Metriken
> verwenden Sie `EnhancedEventEmitter<TEventMap>` (siehe unten).

## Vier Emissionsmuster {#four-emission-patterns}

| Methode | Verhalten | Anwendungsfall |
| ------- | --------- | -------------- |
| `emit(event, ...args)` | Synchron, gibt `boolean` zurück | Fire-and-Forget, synchrone Handler |
| `emitParallel(event, ...args)` | Wartet gleichzeitig auf alle Handler; liefert ein Array der Ergebnisse | Unabhängige Seiteneffekte (E-Mail + Log + Analytics) |
| `emitSerial(event, ...args)` | Wartet nacheinander in Registrierungsreihenfolge auf die Handler; liefert ein Array der Ergebnisse | Reihenfolgeabhängige Pipelines |
| `emitReduce(event, ...args)` | Verkettet Handler; jeder erhält den Rückgabewert des vorherigen | Schrittweiser Aufbau eines Ergebnisses durch Middleware |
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

Der Startwert (Seed) sind das bzw. die Argument(e), die Sie nach dem
Event-Namen übergeben; jeder Handler erhält den **Rückgabewert** des
vorherigen Handlers als Argument. Im Middleware-Stil.

## Nebenläufigkeitssteuerung {#concurrency-control}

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
APIs von Drittanbietern, CPU-intensive Aufgaben).

## Subscription-Verwaltung {#subscription-management}

```typescript
const unsubscribe = bus.subscribe('user.created', handler);
// later:
unsubscribe();

// Or use once:
bus.once('user.created', handleFirstOnly);
```

`subscribe()` gibt eine Funktion `() => void` zurück — sauberer als
`.off()` beim Cleanup in React-`useEffect`.

## Wildcard-Subscriptions {#wildcard-subscriptions}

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

`EnhancedEventEmitter<TEventMap>` (eine Unterklasse von `EventEmitter`) ergänzt
Wildcard- und Namespace-Verarbeitung, typisierte Maps (`onTyped`, `emitTyped`),
erweiterte Handler (`onEnhanced`, `subscribeEnhanced`), bestätigte Zustellung
(`emitAcknowledged`, akzeptiert entweder statische `DeliverySubscriptions` oder
einen Lazy-Supplier `() => DeliverySubscriptions`, der einmalig nach Abschluss
der `before`-Interceptors ausgewertet wird und sein Zustellprotokoll über
`Symbol.for('@omnitron-dev/eventemitter/ack-owner/v2')` an die besitzende Klasse
bindet), Batching (`subscribeBatch`), Interceptors (`addInterceptor`),
`throttle`/`debounce`, `dispose()` sowie Verlauf, Metriken und Scheduling. Der
Konstruktor akzeptiert `{ wildcard?, delimiter?, concurrency? }` — Wildcards
sind aktiviert, sofern nicht `wildcard: false` gesetzt ist. Verwenden Sie `**`,
um über mehrere Delimiter-Ebenen hinweg zu matchen.

> **Wichtig:** Der Aufruf von einfachem `.emit(event, ...args)` auf
> `EnhancedEventEmitter` prüft lediglich Throttle/Debounce und delegiert direkt
> an `super.emit()` — dabei werden **niemals** Wildcard-Listener ausgelöst,
> `metadata` angehängt oder Verlauf/Metriken erfasst. Verwenden Sie für diese
> Funktionen `emitEnhanced()`, `emitTyped()` oder `emitAcknowledged()`. Beachten
> Sie außerdem, dass
> `EnhancedEventEmitter.emitReduce(event, data, initialValue, metadata?)` eine
> andere Argumentsignatur besitzt als das Basis-`EventEmitter.emitReduce(event, ...args)`.

## Verlauf {#history}

Der Verlauf ist direkt in `EnhancedEventEmitter` integriert — aktivieren
Sie ihn und fragen Sie ihn anschließend ab oder spielen Sie Events erneut ab:

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();
bus.enableHistory({ maxSize: 1_000, ttl: 60_000 });   // options: { maxSize?, ttl?, filter?, storage?, metadataOnly? }

bus.emitEnhanced('user.created', user);

await bus.getHistory({ event: /^user\./ });   // EventFilter: { event?: string (substring) | RegExp, from?, to?, tags?, correlationId? }
await bus.replay({ event: 'user.created' });
// Re-fires matching events through the bus (useful for debugging / disaster recovery)
```

Standardmäßig wird dies über `MemoryEventStorage` (einen begrenzten Puffer)
abgebildet; übergeben Sie ein eigenes `storage`, das das
`EventStorage`-Interface implementiert. Die Klassen `EventHistory` /
`MemoryEventStorage` sind ebenfalls exportiert, falls Sie den Verlauf manuell
verdrahten möchten. Das Setzen von `metadataOnly: true` bei `enableHistory`
bleibt nach der Aktivierung dauerhaft aktiv und lässt Event-Payloads in den
gespeicherten Einträgen weg (der Aufruf von `replay()` wirft dann
`'Cannot replay metadata-only history'`). Beachten Sie außerdem, dass
`EmitOptions.propagate`, `WildcardOptions.maxListeners`,
`ListenerOptions.priority`, `ListenerOptions.circuit` und
`ErrorHandlingOptions` in `v0.4.51` in den Typdefinitionen als
`NOT IMPLEMENTED` deklariert sind.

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

Zähler pro Event, Fehlerzähler, Latenz. Die zugrunde liegende Collector-Klasse
ist als `MetricsCollector` exportiert.

## Zeitgesteuerte Emissionen {#scheduled-emissions}

Scheduling ist über `schedule()` direkt in `EnhancedEventEmitter` integriert:

```typescript
const bus = new EnhancedEventEmitter();

// Fire once in 5 seconds:
bus.schedule('reminder.fire', { userId }, { delay: 5_000 });

// Fire at a specific time:
const id = bus.schedule('report.run', {}, { at: new Date('2026-01-01T00:00:00Z') });

// Cancel:
bus.cancelSchedule(id);
```

`ScheduleOptions` unterstützt `{ delay?, at?, cron?, retry? }`. Alle geplanten
Emissionen liegen ausschließlich im Arbeitsspeicher und gehen bei einem
Prozessneustart verloren (ein optionales Feld `persistent` existiert nur im
TypeScript-Interface und ist **nicht implementiert**). Beachten Sie, dass der
`cron`-Parser von `EventScheduler` ein minimaler Stub ist, der lediglich vier
literale Ausdrücke erkennt (`'* * * * *'`, `'*/5 * * * *'`, `'0 * * * *'`,
`'0 0 * * *'`) und bei jedem anderen Cron-String stillschweigend auf ein
1-Stunden-Intervall zurückfällt — verwenden Sie
[`@omnitron-dev/titan-scheduler`](../titan/modules/scheduler.mdx) für Cron-Jobs
im Produktivbetrieb. Die eigenständige Klasse `EventScheduler` —
`schedule(event, data, options, emitFn)`, `cancel(id)`, `cancelAll()` — ist
ebenfalls exportiert.

## Verwendung im Stack {#where-its-used-in-the-stack}

| Modul | Zweck |
| ----- | ----- |
| `titan-events` | Grundlage von `EventsService` / `EventBusService` |
| `titan-telemetry-relay` | Interner Bus für Telemetrie-Einträge (Unterklasse von EventEmitter) |
| Omnitron Daemon | Signalgebung zwischen Subsystemen |
| `titan-pm` | Prozess-Lifecycle-Events (`process:crash`, `pool:scaled`, …) |
| `titan-discovery` | Node-Registry-Events |

## Wann dieses Paket und wann `titan-events` verwenden? {#when-to-use-this-vs-titan-events}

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
| Einzelnes synchrones `emit()` | < 1 μs (Map-gestützter Listener-Lookup) |
| `emitParallel` mit N asynchronen Handlern | bestimmt durch den langsamsten Handler |
| `emitSerial` mit N asynchronen Handlern | Summe aller Handler + Promise-Overhead |
| Wildcard-Abgleich | O(Handler) pro Emission (linearer Scan) |
| Subscribe / Unsubscribe | O(1) |

## Siehe auch {#see-also}

- [titan-events](../titan/modules/events.mdx) — darauf aufbauendes Titan-Modul
- [common](./common.md) — verwandtes Hilfspaket (`pLimit` treibt den Nebenläufigkeits-Limiter an)
