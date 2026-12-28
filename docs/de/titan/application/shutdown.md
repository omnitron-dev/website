---
sidebar_position: 3
id: "de/titan/application/shutdown"
slug: "/de/docs/titan/application/shutdown"
title: "Kontrolliertes Herunterfahren"
description: "Phasenweises Herunterfahren mit Hard-Exit-Garantien."
locale: "de"
canonicalId: "titan/application/shutdown"
canonicalSha256: "f99875d408b51cd2"
---

# Kontrolliertes Herunterfahren {#graceful-shutdown}

Produktivsysteme müssen unter drei Bedingungen sauber herunterfahren:

1. Der Orchestrator sendet `SIGTERM` (Deployment, Herunterskalieren, Neustart).
2. Der Operator drückt Strg-C (`SIGINT`).
3. Der Prozess-Supervisor signalisiert ein Neuladen (`SIGHUP`).

Titan behandelt alle drei Fälle mit einem phasenweisen Shutdown-Coordinator, der unabhängig von laufenden Vorgängen einen Hard-Exit innerhalb von `gracefulShutdownTimeout` garantiert.

## Hook-gesteuertes Herunterfahren {#hook-driven-shutdown}

Bei den meisten Providern registrieren Sie Shutdown-Tasks nicht direkt – Sie implementieren `OnStop` und/oder `OnDestroy`:

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnStop, OnDestroy {
  async onStop()    { await this.queue.drain(); }
  async onDestroy() { await this.metrics.flush(); }
}
```

Der Shutdown-Coordinator führt `onStop` in umgekehrter Abhängigkeitsreihenfolge aus, anschließend `onDestroy` in derselben Reihenfolge, und sorgt abschließend für eine finale Hard-Exit-Garantie.

## Herunterfahren auslösen {#triggering-shutdown}

| Quelle                     | Wirkung                                                      |
| -------------------------- | ------------------------------------------------------------ |
| `await app.stop()`         | Programmatisch; Grund = `ShutdownReason.Manual`              |
| `SIGTERM`                  | Standard-Stopp durch den Orchestrator; Grund = `SIGTERM`     |
| `SIGINT`                   | Strg-C; Grund = `SIGINT`                                     |
| `SIGHUP`                   | Reload; Grund = `SIGHUP`                                     |
| Uncaught Exception         | Grund = `UncaughtException`                                  |
| Unhandled Rejection        | Grund = `UnhandledRejection`                                 |

Gründe (aus dem Enum `ShutdownReason`): `Manual`, `SIGTERM`, `SIGINT`,
`SIGHUP`, `Signal`, `UncaughtException`, `UnhandledRejection`,
`Timeout`, `Error`, `Reload`, `Upgrade`, `Maintenance`.

## Optionen für `app.stop()` {#appstop-options}

`IShutdownOptions` ist `{ timeout?, force?, graceful?, signal? }`:

```typescript
await app.stop({
  timeout:  10_000,   // override gracefulShutdownTimeout for this call
  force:    false,    // true → swallow hook/task/module errors, push to Stopped
  graceful: true,     // false → a module-stop error aborts (unless force)
});
```

Ein direkter Aufruf von `app.stop()` meldet an Shutdown-Task-Handler und das Ereignis `ShutdownComplete` immer `ShutdownReason.Manual`. Die übrigen Varianten (`SIGTERM`, `Maintenance`, …) stammen aus dem Signal- bzw. programmatischen Pfad, der den internen Einstiegspunkt `shutdown(reason)` aufruft, und nicht aus einem Feld `reason` bei `stop()`.

Wenn Sie `app.stop({ timeout })` direkt mit einem endlichen, positiven `timeout` aufrufen und `force` nicht gesetzt oder `false` ist, berechnet Titan eine einzelne monotone Deadline (`performance.now() + timeout`) und teilt dieses verbleibende Zeitbudget über jede Phase des kontrollierten Stopps hinweg auf: eingehender Netron-Drain, Stop-Hooks in umgekehrter Reihenfolge (begrenzt auf `Math.min(remaining, hook.timeout)`), benutzerdefinierte Shutdown-Tasks, Abbau von DI-Instanzen, Modul-`onStop` und -`onDestroy`, Stopp des Netron-Transports, Cleanup-Handler sowie der abschließende Logger-Flush-Durchlauf. Synchrones Blockieren der Event-Loop, das die Deadline aufbraucht, wird erkannt, sobald die Kontrolle zurückkehrt; Deadline-Fehler während der Container-Freigabe, des Modul-Abbaus, des Netron-Stopps oder des Cleanups werden weitergegeben, statt unterdrückt zu werden, und nachfolgende Cleanup-Handler starten nicht mehr. Die Übergabe von `force: true` behält Best-Effort-Timeouts pro Schritt bei. Ein signalgesteuertes Herunterfahren verwendet weiterhin `gracefulShutdownTimeout` (Standard: `30_000` ms).

## Netron-Vorgänge leerlaufen lassen {#draining-netron-work}

Vor dem Abbau der Provider weist das Eingangs-Gate neue Aufrufe, Property-Lese-/Schreibvorgänge sowie Netron-Tasks mit `SHUTTING_DOWN` ab. Bereits angenommene Vorgänge bleiben gezählt, bis ihr Ergebnis oder Fehler auf den Transport geschrieben wurde. Der Drain hat eine Deadline; er kann den Abschluss einer Operation, die das Herunterfahren überdauert, nicht garantieren.

Bricht eine Verbindung vorher ab, erhalten wartende Aufrufer einen `TransportLostError` mit der Paket-ID, anstatt auf das Request-Timeout zu warten. Eine verlorene Antwort gibt keinen Aufschluss darüber, ob eine Mutation festgeschrieben wurde. Netron wiederholt sie nicht automatisch. Gleichen Sie den Zustand anhand der Operations-ID oder des Status ab und wiederholen Sie den Vorgang nur im Rahmen eines anwendungsseitig definierten Idempotenzvertrags.

Das Stoppen von Netron bricht außerdem unvollständige Handshakes und Reconnect-Timer ab. Langlebige Streams und Event-Subscriptions gehören zu ihrer ursprünglichen Verbindung und müssen explizit neu geöffnet werden; verwenden Sie ein dauerhaftes Journal oder eine Outbox, wenn Nachrichten diese Verbindung überdauern müssen.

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

`ShutdownPriority` ist ein numerisches Enum (niedriger = läuft zuerst):
`First (0)`, `VeryHigh (10)`, `High (20)`, `AboveNormal (30)`,
`Normal (50)`, `BelowNormal (70)`, `Low (80)`, `VeryLow (90)`,
`Last (100)`.

### Abschluss und Fristen {#completion-and-deadlines}

Ein Shutdown-Handler, der rejected, ist abgeschlossen. Ist er nicht kritisch, protokolliert Titan den Fehler und setzt das Cleanup fort. Ein Handler, dessen Deadline abläuft, schreibt möglicherweise noch oder nutzt noch Abhängigkeiten. Dieses Ergebnis gilt als unvollständiges Herunterfahren, selbst wenn `critical` false ist: Nachfolgende Tasks und Freigabephasen starten nicht mehr, und das Herunterfahren wird mit `LifecycleTimeoutError` abgelehnt. Ein eigenständiger Controller beendet den Prozess mit einem Exit-Code ungleich null. Fehlgeschlagene Phasen lösen kein `phase-finish` aus.

Bereits gestartete parallele Tasks werden innerhalb des Phasenbudgets zusammengeführt. Sequenzielle Tasks erhalten das verbleibende Phasenbudget direkt (begrenzt durch ein etwaiges kürzeres Task-Timeout) unter Verwendung monotoner `performance.now()`-Zeitmessung; läuft das Phasenbudget ab, bevor ein sequenzieller Task beginnt, emittiert `LifecycleController` `phase-timeout` ohne `taskName` und wirft `LifecycleTimeoutError`, und synchrones Blockieren über das Limit eines Tasks hinaus wird beim Abschluss ebenfalls gemeldet. Kritische Fehler bewahren ihre Ursachen; mehrere Fehler werden aggregiert. Application verwendet dasselbe Controller-Ergebnis, ohne einen zweiten Timer oder eine Ableitung aus Telemetrie-Ereignissen. Aufrufer erhalten denselben Abschlussvertrag, unabhängig davon, ob sie den eigenständigen Controller oder Application-Shutdown-Tasks verwenden.

Eine Deadline kann weder beliebigen JavaScript-Code abbrechen noch einen entfernten Schreibvorgang rückgängig machen. Eingebettete Hosts müssen ein unvollständiges Herunterfahren als Fehler behandeln und vermeiden, Ressourcen wiederzuverwenden oder freizugeben, auf die unfertige Vorgänge möglicherweise noch zugreifen. Eine explizite Force-Stop-Richtlinie ist vom regulären Abschluss getrennt. Wiederholen Sie einen zeitüberschrittenen geschäftlichen Effekt nicht ohne Bestätigung der Gegenseite oder einen Idempotenzvertrag.

## Eigenständiger `LifecycleController` (`@omnitron-dev/titan/lifecycle`) {#standalone-lifecycle-controller}

Skripte und Worker-Prozesse, die keine vollständige Titan-`Application` starten, können denselben phasenweisen Shutdown-Coordinator direkt aus `@omnitron-dev/titan/lifecycle` verwenden (`LifecycleController`, `LifecycleTimeoutError`, `bucketOf`, `LifecycleControllerOptions`, `LifecyclePhase`, `LifecyclePhaseEvent`):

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

Der Coordinator betreibt einen Watchdog-Timer für das gesamte Herunterfahren:

```typescript
gracefulShutdownTimeout: 30_000  // default
```

Läuft der Timer ab, bevor das Herunterfahren abgeschlossen ist, beendet sich der Prozess mit einem Exit-Code ungleich null. Ein fehlerhafter Handler kann den Prozess nicht endlos am Leben halten.

> **Warum das wichtig ist.** Ein einziges `await db.disconnect()`, das aufgrund einer halb geschlossenen Verbindung hängt, kann den gesamten Prozess blockieren. In der Produktion bedeutet das, dass die Neustartschleife des Orchestrators ins Stocken gerät, das Deployment hängt und die Bereitschaft alarmiert wird. Der Hard-Exit ist eindeutig die bessere Lösung: Ein erzwungener Exit ist wiederherstellbar, ein unbegrenztes Hängenbleiben nicht.

## Automatische Bindung deaktivieren {#disabling-auto-binding}

Wenn Sie Titan in einen größeren Node.js-Prozess einbetten (Test-Harness, ein anderes Framework, ein Electron-Renderer), setzen Sie `disableGracefulShutdown: true`. Titan bindet dann keine Signal-Handler; Sie rufen `app.stop()` selbst auf.

```typescript
const app = await Application.create({
  modules: [AppModule],
  disableGracefulShutdown: true,
});
```

## Observability {#observability}

Der Shutdown-Coordinator emittiert diese Ereignisse über den Event-Bus der Application:

| Ereignis                             | Payload                                       |
| ------------------------------------ | --------------------------------------------- |
| `ApplicationEvent.ShutdownStart`     | `{ reason, details }`                         |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }`                                 |
| `ApplicationEvent.ShutdownTaskError` | `{ task, error }`                             |
| `ApplicationEvent.ShutdownComplete`  | `{ reason, success }`                         |
| `ApplicationEvent.ShutdownError`     | `{ reason, error }`                           |

Die Zeitmessung pro Phase läuft über `ApplicationEvent.LifecyclePhaseEvent` (ein `LifecyclePhaseEvent` mit `phase`, `kind` und Timing-Feldern), wo auch Dauer-Histogramme hingehören. Abonnieren Sie diese Ereignisse in der Produktion, um Shutdown-Ergebnisse zu erfassen:

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.counter('app.shutdown', { reason, success: String(success) }).inc();
});
```

## Anti-Patterns {#anti-patterns}

- **Langlaufende Aufgaben außerhalb von `onStop`/`onDestroy`.** Alles, was beim Herunterfahren aufgeräumt werden muss, sollte über die Lifecycle-Interfaces eingebunden werden und nicht über `setTimeout` gestartet werden.
- **Fehler in Shutdown-Tasks abfangen und weitermachen.** Ein fehlgeschlagener Task sollte fehlschlagen (und den Coordinator fortfahren oder eskalieren lassen), statt Fehler stillschweigend zu unterdrücken. Der Coordinator isoliert Fehler bereits.
- **Neue asynchrone Arbeit während des Herunterfahrens starten.** Das Framework kann nicht auf Promises warten, die Sie nicht zurückgeben. Wenn Sie während des Herunterfahrens etwas per `setTimeout` planen, wird es beim Hard-Exit abgebrochen.
- **Langer blockierender synchroner Code.** Der Coordinator kann nur asynchrone Arbeit mit einem Timeout belegen. Eine 30-sekündige synchrone CPU-Schleife wird nicht unterbrochen.
