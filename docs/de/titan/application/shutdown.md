---
sidebar_position: 3
id: "de/titan/application/shutdown"
slug: "/de/docs/titan/application/shutdown"
title: "Kontrolliertes Herunterfahren"
description: "Phasenweises Herunterfahren mit Hard-Exit-Garantien."
locale: "de"
canonicalId: "titan/application/shutdown"
canonicalSha256: "822c61fd9223dc66"
---

# Kontrolliertes Herunterfahren {#graceful-shutdown}

Produktivsysteme müssen unter drei Bedingungen sauber herunterfahren:

1. Der Orchestrator sendet `SIGTERM` (Deployment, Herunterskalieren, Neustart).
2. Ein Operator hat Strg-C (`SIGINT`) gedrückt.
3. Der Prozess-Supervisor signalisiert ein Reload (`SIGHUP`).

Titan verarbeitet alle drei Fälle über einen phasenweisen Shutdown-Koordinator, der einen Hard-Exit innerhalb von `gracefulShutdownTimeout` garantiert – unabhängig von laufenden Vorgängen.

## Hook-gesteuertes Herunterfahren {#hook-driven-shutdown}

Für die meisten Provider registrieren Sie Shutdown-Tasks nicht direkt – Sie implementieren `OnStop` und/oder `OnDestroy`:

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnStop, OnDestroy {
  async onStop()    { await this.queue.drain(); }
  async onDestroy() { await this.metrics.flush(); }
}
```

Der Shutdown-Koordinator führt zuerst `onStop` in umgekehrter Abhängigkeitsreihenfolge aus, danach `onDestroy` in derselben Reihenfolge und erzwingt schließlich einen garantierten Hard-Exit.

## Herunterfahren auslösen {#triggering-shutdown}

| Quelle                     | Auswirkung                                                      |
| -------------------------- | --------------------------------------------------------------- |
| `await app.stop()`         | Programmatisch; Grund = `ShutdownReason.Manual`                 |
| `SIGTERM`                  | Standard-Stopp durch Orchestrator; Grund = `SIGTERM`            |
| `SIGINT`                   | Strg-C; Grund = `SIGINT`                                        |
| `SIGHUP`                   | Reload; Grund = `SIGHUP`                                        |
| Uncaught Exception         | Grund = `UncaughtException`                                     |
| Unhandled Rejection        | Grund = `UnhandledRejection`                                    |

Gründe (aus dem Enum `ShutdownReason`): `Manual`, `SIGTERM`, `SIGINT`,
`SIGHUP`, `Signal`, `UncaughtException`, `UnhandledRejection`,
`Timeout`, `Error`, `Reload`, `Upgrade`, `Maintenance`.

## Optionen für `app.stop()` {#appstop-options}

`IShutdownOptions` hat die Struktur `{ timeout?, force?, graceful?, signal? }`:

```typescript
await app.stop({
  timeout:  10_000,   // override gracefulShutdownTimeout for this call
  force:    false,    // true → swallow hook/task/module errors, push to Stopped
  graceful: true,     // false → a module-stop error aborts (unless force)
});
```

Ein direkter Aufruf von `app.stop()` meldet an Shutdown-Task-Handler und das Event `ShutdownComplete` immer `ShutdownReason.Manual`. Die verschiedenen Grund-Varianten (`SIGTERM`, `Maintenance`, …) stammen aus dem Signal- bzw. programmatischen Pfad, der den internen Einstiegspunkt `shutdown(reason)` aufruft, und nicht aus einem `reason`-Feld in `stop()`.

## Netron-Vorgänge leerlaufen lassen (Draining) {#draining-netron-work}

Vor dem Abbau der Provider lehnt das eingehende Gate neue Aufrufe, Property-Lese-/-Schreibzugriffe sowie Netron-Tasks mit `SHUTTING_DOWN` ab. Bereits angenommene Vorgänge bleiben so lange erfasst, bis ihr Ergebnis oder Fehler in den Transport geschrieben wurde. Das Draining unterliegt einer Frist (Deadline); es kann nicht garantieren, dass eine Operation abgeschlossen wird, die das Herunterfahren überdauert.

Bricht eine Verbindung vorher ab, erhalten wartende Aufrufer einen `TransportLostError` mit der Paket-ID, statt auf das Request-Timeout zu warten. Eine verlorene Antwort gibt keinen Aufschluss darüber, ob eine Mutation übernommen (committed) wurde. Netron wiederholt sie nicht automatisch. Gleichen Sie den Zustand anhand der Operations-ID oder des Status ab und führen Sie einen Retry nur im Rahmen eines anwendungsseitig definierten Idempotenz-Vertrags durch.

Das Stoppen von Netron bricht zudem unvollständige Handshakes und Reconnect-Timer ab. Langlebige Streams und Event-Subscriptions sind an ihre ursprüngliche Verbindung gebunden und müssen explizit neu geöffnet werden; nutzen Sie ein durables Journal oder eine Outbox, wenn Nachrichten diese Verbindung überdauern müssen.

## Benutzerdefinierte Shutdown-Tasks {#custom-shutdown-tasks}

Für Aufgaben, die zu keinem einzelnen Provider gehören, registrieren Sie diese direkt bei der Application:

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

Ein Shutdown-Handler, der rejected, gilt als abgeschlossen. Wenn er nicht kritisch ist, protokolliert Titan den Fehlschlag und setzt das Aufräumen fort. Ein Handler, dessen Deadline abläuft, schreibt möglicherweise noch Daten oder greift noch auf Abhängigkeiten zu. Dieses Ergebnis stellt einen unvollständigen Shutdown dar, selbst wenn `critical` auf `false` steht: Nachfolgende Tasks und Disposal-Phasen starten nicht mehr, und der Shutdown schlägt mit `LifecycleTimeoutError` fehl. Ein eigenständiger Controller beendet sich mit einem Exit-Code ungleich null. Fehlgeschlagene Phasen lösen kein `phase-finish` aus.

Bereits angenommene parallele Tasks werden innerhalb des Phasenbudgets zusammengeführt (joined). Kritische Fehler bewahren ihre Ursachen (`cause`); mehrere Fehler werden aggregiert. Die Application verwendet dasselbe Controller-Ergebnis – ohne einen zweiten Timer oder eine Ableitung aus Telemetrie-Events. Aufrufer erhalten denselben Abschlussvertrag, unabhängig davon, ob sie den eigenständigen Controller oder Application-Shutdown-Tasks verwenden.

Eine Deadline kann weder beliebigen JavaScript-Code abbrechen noch einen Remote-Schreibvorgang rückgängig machen. Eingebettete Hosts müssen einen unvollständigen Shutdown als Fehler behandeln und dürfen Ressourcen, auf die unfertige Vorgänge möglicherweise noch zugreifen, nicht wiederverwenden oder freigeben. Eine explizite Force-Stop-Policy ist vom regulären Abschluss (Graceful Completion) getrennt. Wiederholen Sie einen zeitüberschrittenen geschäftlichen Effekt nicht ohne Nachweis der Gegenseite oder einen Idempotenz-Vertrag.

## Die Hard-Exit-Garantie {#the-hard-exit-guarantee}

Der Koordinator betreibt einen Watchdog-Timer für das gesamte Herunterfahren:

```typescript
gracefulShutdownTimeout: 30_000  // default
```

Läuft der Timer ab, bevor der Shutdown abgeschlossen ist, wird der Prozess mit einem Exit-Code ungleich null beendet. Ein fehlerhafter Handler kann den Prozess nicht dauerhaft am Leben halten.

> **Warum das wichtig ist.** Ein einzelnes `await db.disconnect()`, das aufgrund einer halb geschlossenen Verbindung hängt, kann den gesamten Prozess blockieren (Deadlock). In der Produktion bedeutet dies, dass die Neustart-Schleife des Orchestrators ins Stocken gerät, das Deployment hängt und der Bereitschaftsdienst alarmiert wird. Der Hard-Exit ist klar überlegen: Ein erzwungenes Beenden lässt sich automatisch beheben, ein endloses Hängen hingegen nicht.

## Auto-Binding deaktivieren {#disabling-auto-binding}

Wenn Sie Titan in einen größeren Node.js-Prozess einbetten (z. B. ein Test-Harness, ein anderes Framework oder einen Electron-Renderer), setzen Sie `disableGracefulShutdown: true`. Titan bindet dann keine Signal-Handler; Sie rufen `app.stop()` selbst auf.

```typescript
const app = await Application.create({
  modules: [AppModule],
  disableGracefulShutdown: true,
});
```

## Observability {#observability}

Der Shutdown-Koordinator sendet diese Events über den Event-Bus der Application:

| Event                                   | Payload                                       |
| --------------------------------------- | --------------------------------------------- |
| `ApplicationEvent.ShutdownStart`        | `{ reason, details }`                         |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }`                                    |
| `ApplicationEvent.ShutdownTaskError`    | `{ task, error }`                             |
| `ApplicationEvent.ShutdownComplete`     | `{ reason, success }`                         |
| `ApplicationEvent.ShutdownError`        | `{ reason, error }`                           |

Die Laufzeitmessung pro Phase erfolgt über `ApplicationEvent.LifecyclePhaseEvent`
(ein `LifecyclePhaseEvent` mit `phase`, `kind` und Timing-Feldern) – dort gehören auch Dauer-Histogramme hin. Abonnieren Sie diese Events in der Produktion, um Shutdown-Ergebnisse zu erfassen:

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.counter('app.shutdown', { reason, success: String(success) }).inc();
});
```

## Anti-Patterns {#anti-patterns}

- **Langlaufende Vorgänge außerhalb von `onStop`/`onDestroy`.** Alles, was beim Herunterfahren aufgeräumt werden muss, sollte über die Lifecycle-Interfaces eingebunden und nicht per `setTimeout` gestartet werden.
- **Fehler in Shutdown-Tasks abfangen und fortfahren.** Ein fehlgeschlagener Task sollte fehlschlagen (und den Koordinator weitermachen oder eskalieren lassen), statt Fehler stillschweigend zu verschlucken. Der Koordinator isoliert Fehler bereits.
- **Neue asynchrone Vorgänge während des Shutdowns starten.** Das Framework kann nicht auf Promises warten, die Sie nicht zurückgeben. Wenn Sie während des Shutdowns etwas mit `setTimeout` planen, wird es beim Hard-Exit abgebrochen.
- **Langer blockierender synchroner Code.** Der Koordinator kann nur asynchrone Vorgänge mit einem Timeout versehen. Eine 30-sekündige synchrone CPU-Schleife wird nicht unterbrochen.
