---
sidebar_position: 4
id: "de/utilities/eventemitter"
slug: "/de/docs/utilities/eventemitter"
title: "Event-Emitter"
description: "Asynchroner Event-Emitter mit Parallel-, Serial- und Reduce-Mustern."
locale: "de"
canonicalId: "utilities/eventemitter"
canonicalSha256: "fd6ee606235d437f"
---

# @omnitron-dev/eventemitter {#omnitron-dev-eventemitter}

```bash
pnpm add @omnitron-dev/eventemitter
```

Ein Async-First-Event-Emitter (eigene Implementierung – ohne `eventemitter3`-Abhängigkeit), der in Node, Bun und im Browser funktioniert. Er erweitert einen regulären synchronen Emitter um Parallel-, Serial- und Reduce-Ausgabemuster sowie eine Unterklasse `EnhancedEventEmitter` mit Wildcards, Verlauf, Metriken und zeitgesteuerter Ausführung (Scheduling).

Verifiziert gegen `packages/eventemitter/src/`.

## Warum nicht einfach ein gewöhnlicher synchroner Emitter? {#why-not-just-a-plain-sync-emitter}

Der in Node integrierte `EventEmitter` ruft Handler **synchron** in der Registrierungsreihenfolge auf. Für zwei häufige Anwendungsfälle ist das ungeeignet:

1. **Asynchrone Handler, die parallel ausgeführt werden müssen** – synchrones Emittieren wartet nicht auf den Abschluss; Promises werden von `.emit()` einfach ignoriert.
2. **Asynchrone Handler, die ein abgeleitetes Ergebnis liefern** – es gibt keine integrierte Reduce-Funktion.

Dieses Paket löst beide Probleme. Die gewohnte `on`- / `once`- / `emit`- / `off`-Schnittstelle bleibt erhalten; die asynchronen `emit*`-Methoden ergänzen sie.

## Schnelleinstieg {#quick-start}

```typescript
import { EventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EventEmitter();

bus.on('user.created', async (user) => {
  await sendWelcomeEmail(user);
});

await bus.emitParallel('user.created', newUser);
```

> Der Basis-`EventEmitter` ist **nicht** generisch über eine Event-Map parametrisiert und verwendet eine lockere `(event, ...args)`-Typisierung. Für typsichere gemappte Events (`emitTyped`), Wildcards, Verlauf und Metriken verwenden Sie `EnhancedEventEmitter<TEventMap>` (siehe unten).

## Vier Ausgabemuster {#four-emission-patterns}

| Methode | Verhalten | Anwendungsfall |
| ------- | --------- | -------------- |
| `emit(event, ...args)` | Synchron, gibt `boolean` zurück | Fire-and-Forget, synchrone Handler |
| `emitParallel(event, ...args)` | Wartet gleichzeitig auf alle Handler; löst zu einem Array von Ergebnissen auf | Unabhängige Seiteneffekte (E-Mail + Protokoll + Analytics) |
| `emitSerial(event, ...args)` | Wartet nacheinander in Registrierungsreihenfolge auf die Handler; löst zu einem Array von Ergebnissen auf | Reihenfolgeabhängige Pipelines |
| `emitReduce(event, ...args)` | Verkettet Handler; jeder erhält den Rückgabewert des vorherigen | Schrittweiser Aufbau eines Ergebnisses über Middleware |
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

Der Startwert (Seed) besteht aus dem bzw. den Argumenten, die Sie nach dem Event-Namen übergeben; jeder Handler erhält den **Rückgabewert** des vorherigen Handlers als Argument – ganz nach dem Middleware-Prinzip.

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

Nützlich, um zu verhindern, dass zu viele gleichzeitige Handler begrenzte Ressourcen überlasten (Datenbankverbindungen, Drittanbieter-APIs, CPU-intensive Aufgaben).

## Verwaltung von Subscriptions {#subscription-management}

```typescript
const unsubscribe = bus.subscribe('user.created', handler);
// later:
unsubscribe();

// Or use once:
bus.once('user.created', handleFirstOnly);
```

`subscribe()` gibt eine Funktion `() => void` zurück – sauberer als `.off()` beim Cleanup in `useEffect` von React.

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
// history, and metrics.
await bus.emitEnhanced('user.created', user);    // matches
await bus.emitEnhanced('user.deleted', user);    // matches
await bus.emitEnhanced('order.placed', order);   // doesn't match
```

`EnhancedEventEmitter<TEventMap>` (eine Unterklasse von `EventEmitter`) ergänzt Wildcard- und Namespace-Verarbeitung, typisierte Maps (`onTyped`, `emitTyped`), erweiterte Handler (`onEnhanced`, `subscribeEnhanced`), bestätigte Zustellung (`emitAcknowledged`), Batching (`subscribeBatch`), Interceptoren (`addInterceptor`), `throttle`/`debounce`, `dispose()` sowie Verlauf, Metriken und Scheduling. Der Konstruktor akzeptiert `{ wildcard?, delimiter?, concurrency? }` – Wildcards sind standardmäßig aktiviert, sofern nicht `wildcard: false` gesetzt ist. Verwenden Sie `**`, um über mehrere Trennzeichen-Ebenen hinweg zu matchen.

> **Wichtig:** Der Aufruf des einfachen `.emit(event, ...args)` auf `EnhancedEventEmitter` prüft lediglich Throttle/Debounce und delegiert direkt an `super.emit()` – er benachrichtigt **niemals** Wildcard-Listener, hängt keine `metadata` an und erfasst weder Verlauf noch Metriken. Verwenden Sie für diese Funktionen `emitEnhanced()`, `emitTyped()` oder `emitAcknowledged()`. Beachten Sie außerdem, dass `EnhancedEventEmitter.emitReduce(event, data, initialValue, metadata?)` eine andere Argumentsignatur verwendet als die Basismethode `EventEmitter.emitReduce(event, ...args)`.

## Verlauf {#history}

Der Verlauf ist direkt in `EnhancedEventEmitter` integriert – aktivieren Sie ihn und führen Sie anschließend Abfragen oder Replays aus:

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();
bus.enableHistory({ maxSize: 1_000, ttl: 60_000 });   // options: { maxSize?, ttl?, filter?, storage? }

await bus.emitEnhanced('user.created', user);

await bus.getHistory({ event: 'user.*' });   // EventFilter: { event?, from?, to?, tags?, correlationId? }
await bus.replay({ event: 'user.created' });
// Re-fires matching events through the bus (useful for debugging / disaster recovery)
```

Standardmäßig wird dies durch `MemoryEventStorage` (einen begrenzten Puffer) gestützt; übergeben Sie bei Bedarf ein eigenes `storage`, das das Interface `EventStorage` implementiert. Die Klassen `EventHistory` / `MemoryEventStorage` werden ebenfalls exportiert, falls Sie den Verlauf manuell verdrahten möchten.

## Metriken {#metrics}

Metriken sind ebenfalls in `EnhancedEventEmitter` integriert:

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

Zähler pro Event, Fehlerzahlen und Latenz. Die zugrunde liegende Collector-Klasse wird als `MetricsCollector` exportiert.

## Zeitgesteuerte Ausgaben {#scheduled-emissions}

Zeitgesteuerte Ausführung (Scheduling) ist über `schedule()` direkt in `EnhancedEventEmitter` integriert:

```typescript
const bus = new EnhancedEventEmitter();

// Fire once in 5 seconds:
bus.schedule('reminder.fire', { userId }, { delay: 5_000 });

// Fire at a specific time:
const id = bus.schedule('report.run', {}, { at: new Date('2026-01-01T00:00:00Z') });

// Cancel:
bus.cancelSchedule(id);
```

`ScheduleOptions` unterstützt `{ delay?, at?, cron?, retry? }`. Alle zeitgesteuerten Ausgaben existieren ausschließlich im Arbeitsspeicher und gehen bei einem Prozessneustart verloren (ein optionales Feld `persistent` existiert nur im TypeScript-Interface und ist **nicht implementiert**). Die eigenständige Klasse `EventScheduler` – mit `schedule(event, data, options, emitFn)`, `cancel(id)`, `cancelAll()` – wird ebenfalls exportiert.

## Verwendung im Stack {#where-its-used-in-the-stack}

| Modul | Verwendungszweck |
| ----- | ---------------- |
| `titan-events` | Grundlage von `EventsService` / `EventBusService` |
| `titan-telemetry-relay` | Interner Bus für Telemetrie-Einträge (Unterklasse von EventEmitter) |
| Omnitron-Daemon | Signalisierung zwischen Subsystemen |
| `titan-pm` | Prozesslebenszyklus-Events (`process:crash`, `pool:scaled`, …) |
| `titan-discovery` | Node-Registry-Events |

## Wann dieses Paket statt `titan-events` verwenden {#when-to-use-this-vs-titan-events}

| Wenn Sie… | Verwenden Sie |
| --------- | ------------- |
| Einen In-Process-Emitter in einer einzelnen Klasse bzw. einem Modul benötigen | Direkt dieses Paket |
| Ein in Titan integriertes Modul mit DI, Schema-Validierung und Persistenz benötigen | [`titan-events`](../titan/modules/events.mdx) |
| Prozessübergreifende Events mit At-least-once-Zustellung benötigen | [`titan-notifications`](../titan/modules/notifications.mdx) |

Dieses Paket ist das **Primitiv**; `titan-events` bildet die Framework-Integration darum herum.

## Performance {#performance}

| Operation | Zeit |
| --------- | ---- |
| Einzelnes synchrones `emit()` | < 1 μs (Map-gestütztes Listener-Lookup) |
| `emitParallel` mit N asynchronen Handlern | bestimmt durch den langsamsten Handler |
| `emitSerial` mit N asynchronen Handlern | Summe aller Handler + Promise-Overhead |
| Wildcard-Abgleich | O(Handler) pro Ausgabe (linearer Scan) |
| Subscribe / Unsubscribe | O(1) |

## Siehe auch {#see-also}

- [titan-events](../titan/modules/events.mdx) – darauf aufbauendes Titan-Modul
- [common](./common.md) – verwandtes Hilfspaket (`pLimit` bildet die Grundlage für den Concurrency-Limiter)
