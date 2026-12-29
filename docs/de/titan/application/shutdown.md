---
sidebar_position: 3
id: "de/titan/application/shutdown"
slug: "/de/docs/titan/application/shutdown"
title: "Geordneter Shutdown"
description: "Phasenweiser Shutdown mit Hard-Exit-Garantien."
locale: "de"
canonicalId: "titan/application/shutdown"
canonicalSha256: "e5834d4900fc2ccc"
---

# Geordneter Shutdown {#graceful-shutdown}

Produktivsysteme müssen unter drei Bedingungen sauber heruntergefahren werden:

1. Der Orchestrator sendet `SIGTERM` (Deployment, Scale-Down, Neustart).
2. Der Operator drückt Strg-C (`SIGINT`).
3. Der Prozess-Supervisor signalisiert einen Reload (`SIGHUP`).

Titan behandelt alle drei Fälle mit einem phasenweisen Shutdown-Koordinator, der einen harten Exit innerhalb von `gracefulShutdownTimeout` garantiert, unabhängig von noch laufender Arbeit.

## Hook-gesteuerter Shutdown {#hook-driven-shutdown}

Für die meisten Provider registrieren Sie Shutdown-Aufgaben nicht direkt – implementieren Sie `OnDestroy` (`onDestroy()` / `dispose()` / `@PreDestroy`) auf Providern und `onStop(app)` auf `@Module`-Klassen (oder `app.onStop(...)`) für Stopp-Arbeiten auf Modulebene. (Nexus DI ruft `onDestroy()` / `dispose()` auf `@Injectable()`- / `@Service()`-Providern auf, nicht `onStop()`, und wenn ein Provider sowohl `dispose()` als auch `onDestroy()` definiert, wird nur `dispose()` ausgeführt.)

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnDestroy {
  async onDestroy() {
    await this.queue.drain();
    await this.metrics.flush();
  }
}
```

Der Shutdown-Koordinator lässt eingehende Netron-Arbeit auslaufen, führt `app.onStop()`-Hooks sowie benutzerdefinierte Shutdown-Aufgaben aus, bereinigt DI-Provider-Instanzen (`onDestroy` / `dispose`) und führt `onStop`- / `onDestroy`-Hooks von Modulen in umgekehrter Abhängigkeitsreihenfolge aus, und setzt anschließend eine abschließende Hard-Exit-Garantie durch.

## Shutdown auslösen {#triggering-shutdown}

| Quelle                     | Auswirkung                                                  |
| -------------------------- | ----------------------------------------------------------- |
| `await app.stop()`         | Programmatisch; Grund = `ShutdownReason.Manual`             |
| `SIGTERM`                  | Standard-Stopp durch Orchestrator; Grund = `SIGTERM`        |
| `SIGINT`                   | Strg-C; Grund = `SIGINT`                                    |
| `SIGHUP`                   | Reload; Grund = `SIGHUP`                                    |
| Unbehandelte Exception     | Grund = `UncaughtException`                                 |
| Unbehandelte Rejection     | Grund = `UnhandledRejection`                                |

Gründe (aus dem Enum `ShutdownReason`): `Manual`, `SIGTERM`, `SIGINT`,
`SIGHUP`, `Signal`, `UncaughtException`, `UnhandledRejection`,
`Timeout`, `Error`, `Reload`, `Upgrade`, `Maintenance`.

## Optionen für `app.stop()` {#appstop-options}

`IShutdownOptions` ist `{ timeout?, drainTimeout?, force?, graceful?, signal? }`
(`drainTimeout` verwendet standardmäßig `TITAN_DRAIN_TIMEOUT_MS`, sofern gesetzt):

```typescript
await app.stop({
  timeout:      10_000, // override gracefulShutdownTimeout for this call
  drainTimeout: 5_000,  // bound inbound Netron drain wait
  force:        false,  // true → swallow hook/task/module errors, push to Stopped
  graceful:     true,   // false → a module-stop error aborts (unless force)
});
```

Ein direkter Aufruf von `app.stop()` meldet an Shutdown-Task-Handler und das Event `ShutdownComplete` immer `ShutdownReason.Manual`. Die Grund-Varianten (`SIGTERM`, `Maintenance`, …) stammen aus dem Signal- bzw. programmatischen Pfad, der den internen Einstiegspunkt `shutdown(reason)` aufruft, nicht aus einem Feld `reason` auf `stop()`.

Wenn Sie `app.stop({ timeout })` direkt mit einem endlichen positiven `timeout` aufrufen und `force` nicht gesetzt oder `false` ist, berechnet Titan eine einzige monotone Deadline (`performance.now() + timeout`) und teilt dieses verbleibende Budget über jede geordnete Stopp-Phase hinweg auf: eingehender Netron-Drain, Stop-Hooks in umgekehrter Reihenfolge (begrenzt auf `Math.min(remaining, hook.timeout)`), benutzerdefinierte Shutdown-Aufgaben, Abbau der DI-Instanzen, `onStop` und `onDestroy` der Module, Stopp des Netron-Transports, Cleanup-Handler sowie der abschließende Logger-Flush-Durchlauf. Synchrones Blockieren der Event Loop, das die Deadline aufbraucht, wird erkannt, sobald die Kontrolle zurückkehrt; Deadline-Fehler während der Container-Bereinigung, des Modul-Abbaus, des Netron-Stopps oder des Cleanups werden weitergeleitet statt verschluckt, und nachfolgende Cleanup-Handler starten nicht mehr. Die Übergabe von `force: true` behält Best-Effort-Timeouts pro Schritt bei. Ein durch Signale ausgelöster Shutdown verwendet weiterhin `gracefulShutdownTimeout` (Standardwert `30_000` ms).

## Netron-Arbeit auslaufen lassen {#draining-netron-work}

Vor dem Abbau der Provider weist das Inbound-Gate neue Aufrufe, Property-Lese-/-Schreibzugriffe sowie Netron-Aufgaben mit `SHUTTING_DOWN` ab. Bereits angenommene Arbeit bleibt gezählt, bis ihr Ergebnis oder Fehler in den Transport geschrieben wurde. Der Drain hat eine Deadline; er kann den Abschluss einer Operation, die den Shutdown überdauert, nicht garantieren.

Bricht eine Verbindung zuerst ab, erhalten wartende Aufrufer `TransportLostError` mit der Paket-ID, statt auf das Request-Timeout zu warten. Eine verlorene Antwort gibt keinen Aufschluss darüber, ob eine Mutation festgeschrieben wurde. Netron wiederholt sie nicht automatisch. Gleichen Sie anhand der Operations-ID oder des Zustands ab und wiederholen Sie den Vorgang nur im Rahmen eines anwendungsseitig definierten Idempotenz-Vertrags.

Das Stoppen von Netron bricht außerdem unvollständige Handshakes und Reconnect-Timer ab. Langlebige Streams und Event-Subscriptions gehören zu ihrer ursprünglichen Verbindung und müssen explizit neu geöffnet werden; verwenden Sie ein dauerhaftes Journal oder eine Outbox, wenn Nachrichten diese Verbindung überdauern müssen.

## Benutzerdefinierte Shutdown-Aufgaben {#custom-shutdown-tasks}

Für Aufgaben, die zu keinem einzelnen Provider gehören, registrieren Sie diese
direkt bei der Anwendung:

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

`ShutdownPriority` ist ein numerisches Enum (niedriger = läuft zuerst):
`First (0)`, `VeryHigh (10)`, `High (20)`, `AboveNormal (30)`,
`Normal (50)`, `BelowNormal (70)`, `Low (80)`, `VeryLow (90)`,
`Last (100)`.

### Abschluss und Deadlines {#completion-and-deadlines}

Ein Shutdown-Handler, der rejected, ist beendet. Ist er nicht kritisch, protokolliert Titan den Fehlschlag und setzt das Cleanup fort. Ein Handler, dessen Deadline abläuft, schreibt möglicherweise noch oder nutzt noch Abhängigkeiten. Dieses Ergebnis gilt als unvollständiger Shutdown, selbst wenn `critical` false ist: Nachfolgende Aufgaben und Bereinigungsphasen starten nicht, und der Shutdown wird mit `LifecycleTimeoutError` abgelehnt. Ein eigenständiger Controller beendet sich mit einem Exit-Code ungleich null. Fehlgeschlagene Phasen lösen kein `phase-finish` aus.

Bereits gestartete parallele Aufgaben werden innerhalb des Phasenbudgets zusammengeführt. Sequenzielle Aufgaben erhalten direkt das verbleibende Phasenbudget (begrenzt durch ein etwaiges kürzeres Task-Timeout) unter Verwendung monotoner `performance.now()`-Zeitmessung; läuft das Phasenbudget ab, bevor eine sequenzielle Aufgabe beginnt, löst `LifecycleController` `phase-timeout` ohne `taskName` aus und wirft `LifecycleTimeoutError`, und synchrones Blockieren über das Limit einer Aufgabe hinaus wird beim Abschluss ebenfalls gemeldet. Kritische Fehler behalten ihre Ursachen bei; mehrere Fehler werden aggregiert. Application nutzt dasselbe Controller-Ergebnis, ohne einen zweiten Timer oder eine Ableitung aus Telemetrie-Events. Aufrufer erhalten denselben Abschlussvertrag, unabhängig davon, ob sie den eigenständigen Controller oder Application-Shutdown-Aufgaben verwenden.

Eine Deadline kann weder beliebigen JavaScript-Code abbrechen noch einen entfernten Schreibvorgang rückgängig machen. Eingebettete Hosts müssen einen unvollständigen Shutdown als Fehler behandeln und vermeiden, Ressourcen wiederzuverwenden oder freizugeben, auf die unfertige Arbeit möglicherweise noch zugreift. Eine explizite Force-Stop-Policy ist vom geordneten Abschluss getrennt. Wiederholen Sie einen durch Timeout abgebrochenen Geschäftseffekt nicht ohne Bestätigung des Empfängers oder einen Idempotenz-Vertrag.

## Eigenständiger `LifecycleController` (`@omnitron-dev/titan/lifecycle`) {#standalone-lifecycle-controller}

Skripte und Worker-Prozesse, die keine vollständige Titan-`Application` starten, können denselben phasenweisen Shutdown-Koordinator direkt aus `@omnitron-dev/titan/lifecycle` verwenden (`LifecycleController`, `LifecycleTimeoutError`, `bucketOf`, `LifecycleControllerOptions`, `LifecyclePhase`, `LifecyclePhaseEvent`):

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

Verwenden Sie `setExitOverride(fn)` in Tests, damit `LifecycleController` seinen Exit-Code meldet, statt den Test-Runner-Prozess zu beenden.

## Die Hard-Exit-Garantie {#the-hard-exit-guarantee}

Der Koordinator betreibt einen Watchdog-Timer für den gesamten Shutdown:

```typescript
gracefulShutdownTimeout: 30_000  // default
```

Wenn der Timer abläuft, bevor der Shutdown abgeschlossen ist, beendet sich der Prozess mit einem Exit-Code ungleich null. Ein fehlerhafter Handler kann den Prozess nicht für immer am Leben halten.

> **Warum das wichtig ist.** Ein einzelnes `await db.disconnect()`, das hängt,
> weil die Verbindung halb geschlossen ist, kann den gesamten Prozess in einen
> Deadlock führen. In der Produktion bedeutet dies, dass die Neustartschleife
> des Orchestrators blockiert, das Deployment hängt und der Bereitschaftsdienst
> alarmiert wird. Der harte Exit ist eindeutig besser: Ein erzwungener Exit ist
> wiederherstellbar, ein unbegrenztes Hängen nicht.

## Automatisches Binden deaktivieren {#disabling-auto-binding}

Wenn Sie Titan in einen größeren Node.js-Prozess einbetten (Test-Harness, ein anderes Framework, ein Electron-Renderer), setzen Sie `processHandlers: false`, damit Titan weder `SIGTERM` / `SIGINT` / `SIGHUP` noch Fatal-Error-Handler bindet (Sie rufen `app.stop()` dann selbst auf). `disableGracefulShutdown: true` ist davon unabhängig: Es überspringt lediglich das Registrieren von Titans Standard-Shutdown-Aufgaben (`flushLogs` und `StateSave`).

```typescript
const app = await Application.create({
  modules:                 [AppModule],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

## Observability {#observability}

Der Shutdown-Koordinator gibt diese Events über den Event-Bus der Application aus:

| Event                                   | Payload                   |
| --------------------------------------- | ------------------------- |
| `ApplicationEvent.ShutdownStart`        | `{ reason, details }`     |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }`                |
| `ApplicationEvent.ShutdownTaskError`    | `{ task, error }`         |
| `ApplicationEvent.ShutdownComplete`     | `{ reason, success }`     |
| `ApplicationEvent.ShutdownError`        | `{ reason, error }`       |

Phasenbezogene Zeitmessungen laufen über `ApplicationEvent.LifecyclePhaseEvent`
(ein `LifecyclePhaseEvent` mit `phase`, `kind` und Timing-Feldern), wo
Dauer-Histogramme hingehören. Abonnieren Sie diese in der Produktion, um
Shutdown-Ergebnisse zu erfassen:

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

- **Langlaufende Arbeit außerhalb von `onStop`/`onDestroy`.** Alles, was beim Shutdown bereinigt werden muss, sollte über die Lifecycle-Interfaces eingebunden und nicht mit `setTimeout` gestartet werden.
- **Fehler in Shutdown-Aufgaben abfangen und fortfahren.** Eine fehlgeschlagene Aufgabe sollte fehlschlagen (und den Koordinator fortfahren oder eskalieren lassen), anstatt Fehler stillschweigend zu verschlucken. Der Koordinator isoliert Fehlschläge bereits.
- **Neue asynchrone Arbeit im Shutdown starten.** Das Framework kann nicht auf Promises warten, die Sie nicht zurückgeben. Wenn Sie während des Shutdowns etwas per `setTimeout` planen, wird es beim harten Exit abgebrochen.
- **Langer blockierender synchroner Code.** Der Koordinator kann nur asynchrone Arbeit per Timeout abbrechen. Eine 30 s dauernde synchrone CPU-Schleife wird nicht unterbrochen.
