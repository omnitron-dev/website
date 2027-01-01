---
sidebar_position: 3
id: "de/titan/application/shutdown"
slug: "/de/docs/titan/application/shutdown"
title: "Geordnetes Herunterfahren"
description: "Phasenweises Herunterfahren mit Hard-Exit-Garantien."
locale: "de"
canonicalId: "titan/application/shutdown"
canonicalSha256: "d0fad211651e770b"
---

# Geordnetes Herunterfahren {#graceful-shutdown}

Produktivsysteme müssen unter drei Bedingungen sauber heruntergefahren werden:

1. Der Orchestrator sendet `SIGTERM` (Deployment, Herunterskalieren, Neustart).
2. Eine Bedienperson drückt Strg-C (`SIGINT`).
3. Der Prozess-Supervisor signalisiert ein Neuladen (`SIGHUP`).

Titan verarbeitet alle drei Fälle mit einem phasenweisen Shutdown-Koordinator, der unabhängig von noch laufenden Vorgängen ein hartes Beenden (Hard Exit) innerhalb von `gracefulShutdownTimeout` garantiert.

## Hook-gesteuertes Herunterfahren {#hook-driven-shutdown}

Für die meisten Provider registrieren Sie Shutdown-Tasks nicht direkt – implementieren Sie stattdessen `OnDestroy` (`onDestroy()` / `dispose()` / `@PreDestroy`) auf Providern sowie `onStop(app)` auf `@Module`-Klassen (oder `app.onStop(...)`) für Stopp-Logik auf Modulebene. (Nexus DI ruft `onDestroy()` / `dispose()` auf `@Injectable()`- / `@Service()`-Providern auf, nicht `onStop()`, und wenn ein Provider sowohl `dispose()` als auch `onDestroy()` definiert, wird nur `dispose()` ausgeführt.)

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnDestroy {
  async onDestroy() {
    await this.queue.drain();
    await this.metrics.flush();
  }
}
```

Der Shutdown-Koordinator lässt eingehende Netron-Arbeit auslaufen, führt `app.onStop()`-Hooks sowie benutzerdefinierte Shutdown-Tasks aus, baut DI-Provider-Instanzen ab (`onDestroy` / `dispose`), führt Modul-Hooks (`onStop` / `onDestroy`) in umgekehrter Abhängigkeitsreihenfolge aus und erzwingt anschließend eine abschließende Hard-Exit-Garantie.

## Herunterfahren auslösen {#triggering-shutdown}

| Quelle                     | Auswirkung                                                  |
| -------------------------- | ----------------------------------------------------------- |
| `await app.stop()`         | Programmatisch; Grund = `ShutdownReason.Manual`             |
| `SIGTERM`                  | Standard-Stopp durch den Orchestrator; Grund = `SIGTERM`    |
| `SIGINT`                   | Strg-C; Grund = `SIGINT`                                    |
| `SIGHUP`                   | Neuladen; Grund = `SIGHUP`                                  |
| Uncaught Exception         | Grund = `UncaughtException`                                 |
| Unhandled Rejection        | Grund = `UnhandledRejection`                                |

Gründe (aus dem Enum `ShutdownReason`): `Manual`, `SIGTERM`, `SIGINT`,
`SIGHUP`, `Signal`, `UncaughtException`, `UnhandledRejection`,
`Timeout`, `Error`, `Reload`, `Upgrade`, `Maintenance`.

## Optionen für `app.stop()` {#appstop-options}

`IShutdownOptions` hat die Struktur `{ timeout?, drainTimeout?, force?, graceful?, signal? }`
(`drainTimeout` verwendet standardmäßig `TITAN_DRAIN_TIMEOUT_MS`, sofern gesetzt):

```typescript
await app.stop({
  timeout:      10_000, // override gracefulShutdownTimeout for this call
  drainTimeout: 5_000,  // bound inbound Netron drain wait
  force:        false,  // true → swallow hook/task/module errors, push to Stopped
  graceful:     true,   // false → a module-stop error aborts (unless force)
});
```

Ein direkter Aufruf von `app.stop()` meldet an Shutdown-Task-Handler und das Ereignis `ShutdownComplete` immer `ShutdownReason.Manual`. Die übrigen Varianten (`SIGTERM`, `Maintenance`, …) stammen aus dem Signal- oder programmatischen Pfad, der den internen Einstiegspunkt `shutdown(reason)` aufruft, und nicht aus einem `reason`-Feld von `stop()`.

Wenn Sie `app.stop({ timeout })` direkt mit einem endlichen, positiven `timeout` aufrufen und `force` nicht gesetzt oder `false` ist, berechnet Titan eine einzige monotone Frist (`performance.now() + timeout`) und teilt dieses verbleibende Budget auf jede Phase des geordneten Stopps auf: Auslaufen eingehender Netron-Anfragen, Stop-Hooks in umgekehrter Reihenfolge (begrenzt auf `Math.min(remaining, hook.timeout)`), benutzerdefinierte Shutdown-Tasks, Abbau der DI-Instanzen, `onStop` und `onDestroy` der Module, Stopp des Netron-Transports, Cleanup-Handler sowie der abschließende Logger-Flush-Durchlauf. Eine synchrone Blockierung der Event-Loop, die das Zeitbudget aufbraucht, wird erkannt, sobald die Kontrolle zurückkehrt; Fristüberschreitungsfehler während der Container-Entsorgung, des Modul-Abbaus, des Netron-Stopps oder der Bereinigung werden nach außen gereicht, statt verschluckt zu werden, und nachfolgende Cleanup-Handler starten nicht mehr. Die Übergabe von `force: true` behält Best-Effort-Timeouts pro Schritt bei. Ein durch Signale ausgelöstes Herunterfahren verwendet weiterhin `gracefulShutdownTimeout` (Standard: `30_000` ms).

## Auslaufen laufender Netron-Vorgänge {#draining-netron-work}

Vor dem Abbau der Provider lehnt das Eingangs-Gate neue Aufrufe, Property-Lese-/-Schreibzugriffe sowie Netron-Tasks mit `SHUTTING_DOWN` ab. Bereits angenommene Vorgänge bleiben gezählt, bis ihr Ergebnis oder Fehler in den Transport geschrieben wurde. Das Auslaufen (Draining) unterliegt einer Frist; es kann nicht garantieren, dass eine Operation abgeschlossen wird, die das Herunterfahren überdauert.

Bricht eine Verbindung vorher ab, erhalten wartende Aufrufer einen `TransportLostError` mit der Paket-ID, anstatt auf das Request-Timeout zu warten. Eine verloren gegangene Antwort lässt nicht erkennen, ob eine Mutation festgeschrieben wurde. Netron wiederholt sie nicht automatisch. Gleichen Sie den Zustand anhand der Operations-ID oder des Systemstatus ab und wiederholen Sie den Vorgang nur im Rahmen eines anwendungsseitig definierten Idempotenzvertrags.

Das Stoppen von Netron bricht außerdem unvollständige Handshakes und Reconnect-Timer ab. Langlebige Streams und Event-Abonnements gehören zu ihrer ursprünglichen Verbindung und müssen explizit neu geöffnet werden; verwenden Sie ein dauerhaftes Journal oder eine Outbox, wenn Nachrichten diese Verbindung überdauern müssen.

## Benutzerdefinierte Shutdown-Tasks {#custom-shutdown-tasks}

Für Aufgaben, die zu keinem einzelnen Provider gehören, registrieren Sie diese direkt bei der Anwendung:

```typescript
import { ShutdownPriority } from '@omnitron-dev/titan';

app.registerShutdownTask({
  id:       'audit.flush',
  name:     'Flush audit log',
  priority: ShutdownPriority.High,
  timeout:  5_000,
  handler:  async () => {
    await auditClient.flush();
  },
});

// Later, if you no longer want this task:
app.unregisterShutdownTask('audit.flush');
```

`ShutdownPriority` ist ein numerisches Enum (niedrigerer Wert = wird zuerst ausgeführt):
`First (0)`, `VeryHigh (10)`, `High (20)`, `AboveNormal (30)`,
`Normal (50)`, `BelowNormal (70)`, `Low (80)`, `VeryLow (90)`,
`Last (100)`.

### Abschluss und Fristen {#completion-and-deadlines}

Ein Shutdown-Handler, der mit einer Rejection endet, ist abgeschlossen. Ist er nicht kritisch, protokolliert Titan den Fehler und setzt die Bereinigung fort. Ein Handler, dessen Frist abläuft, schreibt möglicherweise noch oder greift weiterhin auf Abhängigkeiten zu. Dieses Ergebnis gilt als unvollständiges Herunterfahren, selbst wenn `critical` auf `false` steht: Nachfolgende Tasks und Abbauphasen starten nicht, und das Herunterfahren wird mit `LifecycleTimeoutError` abgelehnt. Ein eigenständiger Controller beendet sich mit einem Exit-Code ungleich null. Fehlgeschlagene Phasen lösen kein `phase-finish` aus.

Bereits gestartete parallele Tasks werden innerhalb des Phasenbudgets zusammengeführt. Sequenzielle Tasks erhalten direkt das verbleibende Phasenbudget (begrenzt durch ein eventuell kürzeres Task-Timeout) unter Verwendung monotoner Zeitmessung via `performance.now()`; läuft das Phasenbudget ab, bevor ein sequenzieller Task beginnt, löst `LifecycleController` ein `phase-timeout` ohne `taskName` aus und wirft `LifecycleTimeoutError`, und eine synchrone Blockierung über das Limit eines Tasks hinaus wird bei Abschluss (Settlement) ebenso gemeldet. Kritische Fehler bewahren ihre Ursachen; mehrere Fehler werden aggregiert. `Application` nutzt dasselbe Controller-Ergebnis, ohne einen zweiten Timer oder eine Ableitung aus Telemetrie-Events. Aufrufer erhalten denselben Abschlussvertrag, unabhängig davon, ob sie den eigenständigen Controller oder die Shutdown-Tasks von `Application` verwenden.

Eine Frist kann weder beliebigen JavaScript-Code abbrechen noch einen bereits erfolgten Remote-Schreibvorgang zurücknehmen. Eingebettete Hosts müssen ein unvollständiges Herunterfahren als Fehler behandeln und vermeiden, Ressourcen wiederzuverwenden oder abzubauen, auf die unvollendete Vorgänge möglicherweise noch zugreifen. Eine explizite Force-Stop-Richtlinie ist vom geordneten Abschluss getrennt zu betrachten. Wiederholen Sie einen durch Timeout abgebrochenen geschäftlichen Effekt nicht ohne Empfangsbestätigung oder einen Idempotenzvertrag.

## Eigenständiger `LifecycleController` (`@omnitron-dev/titan/lifecycle`) {#standalone-lifecycle-controller}

Skripte und Worker-Prozesse, die keine vollständige Titan-`Application` starten, können denselben phasenweisen Shutdown-Koordinator direkt aus `@omnitron-dev/titan/lifecycle` verwenden
(`LifecycleController`, `LifecycleTimeoutError`, `bucketOf`, `LifecycleControllerOptions`,
`LifecyclePhase`, `LifecyclePhaseEvent`):

```typescript
import {
  LifecycleController,
  LifecycleTimeoutError,
  bucketOf,
} from '@omnitron-dev/titan/lifecycle';

const lifecycle = new LifecycleController({
  bucketTimeoutMs: 10_000,
  totalTimeoutMs: 30_000,
  onPhaseEvent: (ev) => {
    console.info(ev.phase, ev.kind);
  },
});

const drainPhase = bucketOf(20); // maps numeric priority to its LifecyclePhase bucket
lifecycle.register({
  id: 'drain-worker',
  name: `drain-worker (${drainPhase})`,
  priority: 20,
  handler: async () => {
    // flush buffers and close connections
  },
});

lifecycle.installSignalHandlers();

export async function stopWorker() {
  try {
    await lifecycle.shutdown('manual');
  } catch (err) {
    if (err instanceof LifecycleTimeoutError) throw err;
    throw err;
  }
}
```

Verwenden Sie `setExitOverride(fn)` in Tests, damit `LifecycleController` seinen Exit-Code meldet, anstatt den Prozess des Test-Runners zu beenden.

### Steuerung vorbereiteter Arbeit (`PreparedWork`) {#prepared-work-gating}

`@omnitron-dev/titan/lifecycle` exportiert außerdem `PreparedWork` und
`PreparedOperation`, um seiteneffektbehaftete Hintergrundarbeit hinter der verifizierten Bereitschaft der ausliefernden Generation abzusichern (verwendet vom Omnitron-Prozess-Hook `activation: 'after-ready'` über `hooks.prepare(app, signal)`):

```typescript
import { PreparedWork, type PreparedOperation } from '@omnitron-dev/titan/lifecycle';

export async function runPreparedPoller(operationId: string) {
  const work = await PreparedWork.prepare(async (): Promise<PreparedOperation> => ({
    operationId,
    claim:    async () => 'claimed',
    activate: async () => { /* start polling once all workers & probes pass */ },
    drain:    async () => { /* stop accepting work & await active cycle */ },
  }));

  await work.claim();
  await work.activate();
  await work.drain();
}
```

`PreparedWork.prepare(fn)` übergibt ein `AbortSignal` an `fn`, validiert die zurückgegebene `PreparedOperation` (`operationId`, `claim`, `activate`, `drain`) und führt bei einem Fehler automatisch ein Drain durch. Rufen Sie `await work.claim()` vor `await work.activate()` auf, sodass nur die bestätigte ausliefernde Generation die Operation aktiviert (wiederholte RPC-Aufrufe schließen sich demselben Ergebnis an), und rufen Sie `await work.drain()` vor dem Abbau der Provider auf, damit vorbereitete oder aktive Arbeit während des Herunterfahrens sauber abgeschlossen wird.

## Die Hard-Exit-Garantie {#the-hard-exit-guarantee}

Der Koordinator betreibt einen Watchdog-Timer für das gesamte Herunterfahren:

```typescript
gracefulShutdownTimeout: 30_000  // default
```

Läuft der Timer ab, bevor das Herunterfahren abgeschlossen ist, beendet sich der Prozess mit einem Exit-Code ungleich null. Ein fehlerhaft arbeitender Handler kann den Prozess nicht dauerhaft am Leben halten.

> **Warum das wichtig ist.** Ein einzelnes `await db.disconnect()`, das aufgrund einer halb geschlossenen Verbindung hängt, kann den gesamten Prozess blockieren (Deadlock). In der Produktion bedeutet dies, dass die Neustartschleife des Orchestrators ins Stocken gerät, das Deployment hängt und der Bereitschaftsdienst alarmiert wird. Der harte Abbruch ist eindeutig besser: Ein erzwungener Exit ist wiederherstellbar, ein endloses Hängen nicht.

## Auto-Binding deaktivieren {#disabling-auto-binding}

Wenn Sie Titan in einen größeren Node.js-Prozess einbetten (Test-Harness, ein anderes Framework, ein Electron-Renderer), setzen Sie `processHandlers: false`, damit Titan weder `SIGTERM` / `SIGINT` / `SIGHUP` noch Fatal-Error-Handler bindet (Sie rufen `app.stop()` dann selbst auf). `disableGracefulShutdown: true` ist davon unabhängig: Es überspringt lediglich das Anlegen der Standard-Shutdown-Tasks von Titan (`flushLogs` und `StateSave`).

```typescript
const app = await Application.create({
  modules:                 [AppModule],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

## Observability {#observability}

Der Shutdown-Koordinator sendet die folgenden Events über den Event-Bus von `Application`:

| Event                                   | Payload                                       |
| --------------------------------------- | --------------------------------------------- |
| `ApplicationEvent.ShutdownStart`        | `{ reason, details }`                         |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }`                                    |
| `ApplicationEvent.ShutdownTaskError`    | `{ task, error }`                             |
| `ApplicationEvent.ShutdownComplete`     | `{ reason, success }`                         |
| `ApplicationEvent.ShutdownError`        | `{ reason, error }`                           |

Die Zeitmessung pro Phase fließt über `ApplicationEvent.LifecyclePhaseEvent`
(ein `LifecyclePhaseEvent` mit `phase`, `kind` und Zeitfeldern), wo auch Dauer-Histogramme erfasst werden sollten. Abonnieren Sie diese Events in der Produktion, um Shutdown-Ergebnisse aufzuzeichnen:

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.recordTyped('counter', 'app_shutdown_total', {
    app:     'my-api',
    reason,
    success: String(success),
  }, 1);
});
```

## Anti-Patterns {#anti-patterns}

- **Langlebige Vorgänge außerhalb von `onStop`/`onDestroy`.** Alles, was beim Herunterfahren aufgeräumt werden muss, sollte über die Lifecycle-Schnittstellen eingebunden und nicht mit `setTimeout` gestartet werden.
- **Fehler in Shutdown-Tasks abfangen und weitermachen.** Ein fehlgeschlagener Task sollte fehlschlagen (und den Koordinator fortfahren oder eskalieren lassen), statt Fehler stillschweigend zu verschlucken. Der Koordinator isoliert Fehler bereits.
- **Neue asynchrone Arbeit während des Herunterfahrens starten.** Das Framework kann nicht auf Promises warten, die Sie nicht zurückgeben. Wenn Sie während des Herunterfahrens etwas über `setTimeout` anstoßen, wird es beim Hard Exit abgebrochen.
- **Langer blockierender synchroner Code.** Der Koordinator kann nur asynchrone Arbeit mit Timeouts versehen. Eine 30 Sekunden dauernde synchrone CPU-Schleife wird nicht unterbrochen.
