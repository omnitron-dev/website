---
sidebar_position: 3
id: "de/titan/application/shutdown"
slug: "/de/docs/titan/application/shutdown"
title: "Geordnetes Herunterfahren"
description: "Phasenweises Herunterfahren mit Hard-Exit-Garantien."
locale: "de"
canonicalId: "titan/application/shutdown"
canonicalSha256: "a4f7299161014eb5"
---

# Geordnetes Herunterfahren {#graceful-shutdown}

Produktionssysteme müssen unter drei Bedingungen sauber heruntergefahren werden:

1. Der Orchestrator sendet `SIGTERM` (Deployment, Herunterskalieren, Neustart).
2. Ein Operator hat Strg-C (`SIGINT`) gedrückt.
3. Der Prozess-Supervisor signalisiert ein Neuladen (`SIGHUP`).

Titan verarbeitet alle drei Fälle mit einem phasenweisen Shutdown-Koordinator, der unabhängig von laufenden Aufträgen einen harten Prozessabbruch (Hard Exit) innerhalb von `gracefulShutdownTimeout` garantiert.

## Hook-gesteuertes Herunterfahren {#hook-driven-shutdown}

Bei den meisten Providern registrieren Sie Shutdown-Tasks nicht direkt — implementieren Sie `OnDestroy` (`onDestroy()` / `dispose()` / `@PreDestroy`) auf Providern sowie `onStop(app)` auf `@Module`-Klassen (oder `app.onStop(...)`) für Stop-Aufgaben auf Modulebene. (Nexus DI ruft `onDestroy()` / `dispose()` auf `@Injectable()`- / `@Service()`-Providern auf, nicht `onStop()`, und wenn ein Provider sowohl `dispose()` als auch `onDestroy()` definiert, wird nur `dispose()` ausgeführt.)

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnDestroy {
  async onDestroy() {
    await this.queue.drain();
    await this.metrics.flush();
  }
}
```

Der Shutdown-Koordinator lässt eingehende Netron-Aufträge auslaufen (Draining), führt `app.onStop()`-Hooks und benutzerdefinierte Shutdown-Tasks aus, gibt DI-Provider-Instanzen frei (`onDestroy` / `dispose`), führt die `onStop`- / `onDestroy`-Hooks der Module in umgekehrter Abhängigkeitsreihenfolge aus und erzwingt anschließend eine abschließende Hard-Exit-Garantie.

## Herunterfahren auslösen {#triggering-shutdown}

| Quelle                     | Auswirkung                                                                                          |
| -------------------------- | --------------------------------------------------------------------------------------------------- |
| `await app.stop()`         | Programmatisch; Grund = `ShutdownReason.Manual`                                                     |
| `SIGTERM`                  | Standard-Stopp durch den Orchestrator; Grund = `SIGTERM`                                            |
| `SIGINT`                   | Strg-C; Grund = `SIGINT`                                                                            |
| `SIGHUP`                   | Neuladen; Grund = `ShutdownReason.Reload` bei `Application` (eigenständiger `LifecycleController` verwendet `'SIGHUP'`) |
| Unbehandelte Exception     | Grund = `UncaughtException`                                                                         |
| Unbehandelte Rejection     | Grund = `UnhandledRejection`                                                                        |

Gründe (aus dem `ShutdownReason`-Enum): `Manual`, `SIGTERM`, `SIGINT`,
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

Ein direkter Aufruf von `app.stop()` meldet an Shutdown-Task-Handler und das Ereignis `ShutdownComplete` immer `ShutdownReason.Manual`. Die übrigen Grund-Varianten (`SIGTERM`, `Maintenance`, …) stammen aus dem Signal- oder programmatischen Pfad, der den internen Einstiegspunkt `shutdown(reason)` aufruft, und nicht aus einem `reason`-Feld in `stop()`.

Wenn `app.stop({ timeout })` direkt mit einem endlichen, positiven `timeout` und nicht gesetztem oder auf `false` gesetztem `force` aufgerufen wird, berechnet Titan eine einzelne monotone Frist (`performance.now() + timeout`) und teilt dieses verbleibende Zeitbudget auf alle Phasen des kontrollierten Stopps auf: das Auslaufen eingehender Netron-Aufträge, Stop-Hooks in umgekehrter Reihenfolge (begrenzt auf `Math.min(remaining, hook.timeout)`), benutzerdefinierte Shutdown-Tasks, den Abbau der DI-Instanzen, `onStop` und `onDestroy` der Module, den Stopp des Netron-Transports, Bereinigungs-Handler und den abschließenden Logger-Flush-Durchlauf. Eine synchrone Blockierung der Event Loop, die die Frist erschöpft, wird erkannt, sobald die Kontrolle zurückkehrt; Fristfehler während der Container-Freigabe, des Modul-Abbaus, des Netron-Stopps oder der Bereinigung werden weitergereicht statt verschluckt, und nachfolgende Bereinigungs-Handler werden nicht mehr gestartet. Die Übergabe von `force: true` behält Best-Effort-Timeouts pro Schritt bei. Ein signalgesteuertes Herunterfahren verwendet weiterhin `gracefulShutdownTimeout` (Standard: `30_000` ms).

## Laufende Netron-Aufträge abschließen {#draining-netron-work}

Vor dem Abbau der Provider lehnt das Eingangs-Gate neue Aufrufe, Property-Lese-/-Schreibzugriffe sowie Netron-Tasks mit `SHUTTING_DOWN` ab. Bereits angenommene Aufträge bleiben gezählt, bis ihr Ergebnis oder Fehler in den Transport geschrieben wurde. Das Draining unterliegt einer Frist; es kann den Abschluss eines Vorgangs, der länger als das Herunterfahren dauert, nicht garantieren.

Bricht eine Verbindung vorher ab, erhalten wartende Aufrufer einen `TransportLostError` mit der Paket-ID, statt auf das Request-Timeout zu warten. Eine verloren gegangene Antwort lässt nicht erkennen, ob eine Mutation festgeschrieben (committed) wurde. Netron wiederholt sie nicht automatisch. Gleichen Sie den Zustand anhand der Vorgangs-ID oder des Status ab und führen Sie Wiederholungsversuche nur im Rahmen eines anwendungsseitig definierten Idempotenzvertrags durch.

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

`ShutdownPriority` ist ein numerisches Enum (niedriger = wird zuerst ausgeführt):
`First (0)`, `VeryHigh (10)`, `High (20)`, `AboveNormal (30)`,
`Normal (50)`, `BelowNormal (70)`, `Low (80)`, `VeryLow (90)`,
`Last (100)`.

### Abschluss und Fristen {#completion-and-deadlines}

Ein Shutdown-Handler, der mit einem Fehler abschließt (rejects), ist beendet. Wenn er nicht kritisch ist, protokolliert Titan den Fehlschlag und setzt die Bereinigung fort. Ein Handler, dessen Frist abläuft, schreibt möglicherweise noch oder greift noch auf Abhängigkeiten zu. Dieses Ergebnis gilt als unvollständiges Herunterfahren, selbst wenn `critical` auf `false` steht: Nachfolgende Tasks und Freigabephasen starten nicht, und das Herunterfahren schlägt mit `LifecycleTimeoutError` fehl. Ein eigenständiger Controller beendet den Prozess mit einem Exit-Code ungleich null. Fehlgeschlagene Phasen lösen kein `phase-finish` aus.

Bereits angenommene parallele Tasks werden innerhalb des Phasenbudgets zusammengeführt (joined). Sequenzielle Tasks erhalten das verbleibende Phasenbudget direkt (begrenzt durch ein etwaiges kürzeres Task-Timeout) unter Verwendung monotoner `performance.now()`-Zeitmessung; läuft das Phasenbudget ab, bevor ein sequenzieller Task beginnt, löst `LifecycleController` `phase-timeout` ohne `taskName` aus und wirft `LifecycleTimeoutError`, und eine synchrone Blockierung über das Limit eines Tasks hinaus wird beim Abschluss ebenfalls gemeldet. Kritische Fehler behalten ihre Ursachen bei; mehrere Fehler werden aggregiert. `Application` verwendet dasselbe Controller-Ergebnis, ohne einen zweiten Timer oder eine Ableitung aus Telemetrie-Events. Aufrufer erhalten denselben Abschlussvertrag, unabhängig davon, ob sie den eigenständigen Controller oder `Application`-Shutdown-Tasks verwenden.

Eine Frist kann weder beliebigen JavaScript-Code abbrechen noch einen entfernten Schreibvorgang rückgängig machen. Eingebettete Hosts müssen ein unvollständiges Herunterfahren als Fehler behandeln und vermeiden, Ressourcen wiederzuverwenden oder freizugeben, auf die unfertige Aufträge möglicherweise noch zugreifen. Eine explizite Force-Stop-Richtlinie ist vom kontrollierten Abschluss getrennt. Wiederholen Sie eine zeitüberschrittene Geschäftsaktion nicht ohne Bestätigung des Empfängers oder einen Idempotenzvertrag.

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

Übergeben Sie in Tests `exitOverride: (code) => false` an `new LifecycleController({ exitOverride: (code) => false })`, damit `LifecycleController` seinen Exit-Code meldet, anstatt den Test-Runner-Prozess zu beenden.

### Gating vorbereiteter Aufträge (`PreparedWork`) {#prepared-work-gating}

`@omnitron-dev/titan/lifecycle` exportiert außerdem `PreparedWork` und `PreparedOperation`, um Hintergrundaufträge mit Seiteneffekten hinter einer verifizierten Bereitschaft der ausliefernden Generation abzusichern (verwendet vom Omnitron-Prozess-Hook `activation: 'after-ready'` `hooks.prepare(app, signal)`):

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

`PreparedWork.prepare(fn)` übergibt ein `AbortSignal` an `fn`, validiert die zurückgegebene `PreparedOperation` (`operationId`, `claim`, `activate`, `drain`) und führt bei einem Fehlschlag automatisch ein Draining durch. Rufen Sie `await work.claim()` vor `await work.activate()` auf, sodass nur die bestätigte ausliefernde Generation den Vorgang aktiviert (wiederholte RPC-Aufrufe schließen sich demselben Ergebnis an), und rufen Sie `await work.drain()` vor der Freigabe der Provider auf, damit vorbereitete oder aktive Aufträge während des Herunterfahrens sauber abschließen.

## Die Hard-Exit-Garantie {#the-hard-exit-guarantee}

Der Koordinator betreibt einen Watchdog-Timer für das gesamte Herunterfahren:

```typescript
gracefulShutdownTimeout: 30_000  // default
```

Wenn der Timer abläuft, bevor das Herunterfahren abgeschlossen ist, wird der Prozess mit einem Exit-Code ungleich null beendet. Ein fehlerhafter Handler kann den Prozess nicht dauerhaft am Leben halten.

> **Warum das wichtig ist.** Ein einziges `await db.disconnect()`, das hängt, weil die Verbindung halb geschlossen ist, kann den gesamten Prozess blockieren. In der Produktion bedeutet dies, dass die Neustartschleife des Orchestrators ins Stocken gerät, das Deployment hängt und die Bereitschaft (On-Call) alarmiert wird. Der harte Abbruch ist eindeutig besser: Ein erzwungener Exit ist wiederherstellbar, ein unbegrenztes Hängenbleiben nicht.

## Automatisches Binden deaktivieren {#disabling-auto-binding}

Wenn Sie Titan in einen größeren Node.js-Prozess einbetten (Test-Harness, ein anderes Framework, ein Electron-Renderer), setzen Sie `processHandlers: false`, damit Titan weder `SIGTERM` / `SIGINT` / `SIGHUP` noch Fatal-Error-Handler bindet (Sie rufen dann `app.stop()` selbst auf). `disableGracefulShutdown: true` ist davon getrennt: Es überspringt lediglich das Anlegen der drei Standard-Shutdown-Tasks von Titan (`flush-logs` mit `ShutdownPriority.Last`, `close-connections` mit `ShutdownPriority.High` und `save-state` mit `ShutdownPriority.VeryHigh`).

```typescript
const app = await Application.create({
  modules:                 [AppModule],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

## Observability {#observability}

Der Shutdown-Koordinator sendet diese Events über den Event-Bus der `Application`:

| Event                                   | Payload                   |
| --------------------------------------- | ------------------------- |
| `ApplicationEvent.ShutdownStart`        | `{ reason, details }`     |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }`                |
| `ApplicationEvent.ShutdownTaskError`    | `{ task, error }`         |
| `ApplicationEvent.ShutdownComplete`     | `{ reason, success }`     |
| `ApplicationEvent.ShutdownError`        | `{ reason, error }`       |

Zeitmessungen pro Phase fließen über `ApplicationEvent.LifecyclePhaseEvent`
(ein `LifecyclePhaseEvent` mit `phase`, `kind` und Timing-Feldern), wo auch
Dauer-Histogramme hingehören. Abonnieren Sie diese in der Produktion, um
Shutdown-Ergebnisse aufzuzeichnen:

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

- **Langlaufende Aufgaben außerhalb von `onStop`/`onDestroy`.** Alles, was beim Herunterfahren aufgeräumt werden muss, sollte über die Lifecycle-Schnittstellen eingebunden und nicht per `setTimeout` gestartet werden.
- **Fehler in Shutdown-Tasks abfangen und weitermachen.** Ein fehlgeschlagener Task sollte fehlschlagen (und den Koordinator fortfahren oder eskalieren lassen), anstatt Fehler stillschweigend zu verschlucken. Der Koordinator isoliert Fehler bereits.
- **Neue asynchrone Aufgaben beim Herunterfahren starten.** Das Framework kann nicht auf Promises warten, die Sie nicht zurückgeben. Wenn Sie während des Herunterfahrens etwas mit `setTimeout` anstoßen, wird es beim harten Abbruch beendet.
- **Langer blockierender synchroner Code.** Der Koordinator kann nur asynchrone Aufgaben mit einem Timeout versehen. Eine 30-sekündige synchrone CPU-Schleife wird nicht unterbrochen.
