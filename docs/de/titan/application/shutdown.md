---
sidebar_position: 3
id: "de/titan/application/shutdown"
slug: "/de/docs/titan/application/shutdown"
title: "Geordnetes Herunterfahren"
description: "Phasenweises Herunterfahren mit Hard-Exit-Garantien."
locale: "de"
canonicalId: "titan/application/shutdown"
canonicalSha256: "62ecab78fe7b508c"
---

# Geordnetes Herunterfahren {#graceful-shutdown}

Produktivsysteme müssen unter drei Bedingungen sauber herunterfahren:

1. Der Orchestrator sendet `SIGTERM` (Deployment, Scale-down, Neustart).
2. Die bedienende Person drückt Strg-C (`SIGINT`).
3. Der Prozess-Supervisor signalisiert einen Reload (`SIGHUP`).

Titan deckt alle drei Fälle über einen phasenweisen Shutdown-Koordinator ab, der unabhängig von noch laufenden Vorgängen einen harten Prozessabbruch (Hard Exit) innerhalb von `gracefulShutdownTimeout` garantiert.

## Hook-gesteuertes Herunterfahren {#hook-driven-shutdown}

Für die meisten Provider registrieren Sie Shutdown-Tasks nicht direkt — Sie implementieren stattdessen `OnStop` und/oder `OnDestroy`:

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnStop, OnDestroy {
  async onStop()    { await this.queue.drain(); }
  async onDestroy() { await this.metrics.flush(); }
}
```

Der Shutdown-Koordinator führt `onStop` in umgekehrter Abhängigkeitsreihenfolge aus, danach `onDestroy` in derselben Reihenfolge, und löst schließlich die abschließende Hard-Exit-Garantie aus.

## Herunterfahren auslösen {#triggering-shutdown}

| Quelle                 | Wirkung                                                  |
| ---------------------- | -------------------------------------------------------- |
| `await app.stop()`     | Programmatisch; Grund = `ShutdownReason.Manual`          |
| `SIGTERM`              | Standard-Stopp durch den Orchestrator; Grund = `SIGTERM` |
| `SIGINT`               | Strg-C; Grund = `SIGINT`                                 |
| `SIGHUP`               | Reload; Grund = `SIGHUP`                                 |
| Unbehandelte Exception | Grund = `UncaughtException`                              |
| Unbehandelte Rejection | Grund = `UnhandledRejection`                             |

Mögliche Gründe (aus dem Enum `ShutdownReason`): `Manual`, `SIGTERM`, `SIGINT`,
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

Ein direkter Aufruf von `app.stop()` meldet an Shutdown-Task-Handler und das Ereignis `ShutdownComplete` immer `ShutdownReason.Manual`. Die übrigen Grund-Varianten (`SIGTERM`, `Maintenance`, …) stammen aus dem Signal- oder programmatischen Pfad, der den internen Einstiegspunkt `shutdown(reason)` aufruft, und nicht aus einem `reason`-Feld bei `stop()`.

Wenn Sie `app.stop({ timeout })` direkt mit einem endlichen, positiven `timeout` aufrufen und `force` nicht gesetzt oder `false` ist, berechnet Titan eine einzelne monotone Deadline (`performance.now() + timeout`) und teilt dieses verbleibende Zeitbudget auf alle Phasen des kontrollierten Stopps auf: das Leerlaufen eingehender Netron-Aufgaben, Stop-Hooks in umgekehrter Reihenfolge (begrenzt auf `Math.min(remaining, hook.timeout)`), benutzerdefinierte Shutdown-Tasks, den Abbau der DI-Instanzen, Modul-`onStop` und -`onDestroy`, das Stoppen des Netron-Transports, Cleanup-Handler sowie den abschließenden Logger-Flush-Durchlauf. Eine synchrone Blockierung des Event Loops, die das Zeitlimit überschreitet, wird erkannt, sobald die Kontrolle zurückkehrt; Fristüberschreitungsfehler während des Container-Abbaus, des Modul-Teardowns, des Netron-Stopps oder der Bereinigung werden nach außen propagiert, anstatt verschluckt zu werden, und nachfolgende Cleanup-Handler werden nicht mehr gestartet. Durch Übergabe von `force: true` bleiben Best-Effort-Timeouts pro Einzelschritt erhalten. Signalgesteuertes Herunterfahren verwendet weiterhin `gracefulShutdownTimeout` (Standard `30_000` ms).

## Laufende Netron-Vorgänge abschließen {#draining-netron-work}

Vor dem Abbau der Provider weist das Eingangs-Gate neue Aufrufe, Property-Lese-/Schreibzugriffe sowie Netron-Tasks mit `SHUTTING_DOWN` ab. Bereits angenommene Vorgänge bleiben so lange erfasst, bis ihr Ergebnis oder Fehler in den Transport geschrieben wurde. Dieser Drain-Vorgang unterliegt einer Frist und kann nicht garantieren, dass eine Operation abgeschlossen wird, die länger dauert als das Herunterfahren.

Bricht eine Verbindung vorher ab, erhalten wartende Aufrufer `TransportLostError` mit der Paket-ID, anstatt auf das Request-Timeout zu warten. Eine verlorene Antwort gibt keinen Aufschluss darüber, ob eine Mutation ausgeführt wurde. Netron wiederholt sie nicht automatisch. Gleichen Sie den Zustand über die Operations-ID oder den Systemstatus ab und führen Sie Wiederholungsversuche nur unter einem anwendungsseitig definierten Idempotenz-Vertrag durch.

Das Stoppen von Netron bricht außerdem unvollständige Handshakes und Reconnect-Timer ab. Langlebige Streams und Event-Abonnements sind an ihre ursprüngliche Verbindung gebunden und müssen explizit neu geöffnet werden; verwenden Sie ein dauerhaftes Journal oder eine Outbox, wenn Nachrichten diese Verbindung überdauern müssen.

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

Ein Shutdown-Handler, der ein Promise zurückweist, ist beendet. Ist er nicht kritisch, protokolliert Titan seinen Fehlschlag und setzt die Bereinigung fort. Ein Handler, dessen Frist abläuft, schreibt möglicherweise noch Daten oder greift noch auf Abhängigkeiten zu. Dieses Ergebnis gilt als unvollständiges Herunterfahren, selbst wenn `critical` auf `false` steht: Nachfolgende Tasks und Abbauphasen werden nicht gestartet, und der Shutdown wird mit `LifecycleTimeoutError` abgelehnt. Ein eigenständiger Controller beendet sich mit einem Exit-Code ungleich null. Fehlgeschlagene Phasen emittieren kein `phase-finish`.

Bereits gestartete parallele Tasks werden innerhalb des Phasenbudgets zusammengeführt. Sequenzielle Tasks erhalten das verbleibende Phasenbudget direkt (begrenzt durch ein etwaiges kürzeres Task-Timeout) unter Verwendung der monotonen Zeitmessung über `performance.now()`. Läuft das Phasenbudget ab, bevor ein sequenzieller Task beginnt, emittiert `LifecycleController` `phase-timeout` ohne `taskName` und wirft `LifecycleTimeoutError`; eine synchrone Blockierung über das Limit eines Tasks hinaus wird nach Abschluss entsprechend gemeldet. Bei kritischen Fehlern bleiben die Ursachen erhalten; mehrere Fehler werden aggregiert. Die Application verwendet dasselbe Controller-Ergebnis, ohne einen zweiten Timer oder eine Ableitung aus Telemetrie-Events. Aufrufer erhalten denselben Abschlussvertrag, unabhängig davon, ob sie den eigenständigen Controller oder die Shutdown-Tasks der Application nutzen.

Eine Frist kann beliebigen JavaScript-Code nicht abbrechen und keinen bereits ausgelösten Remote-Schreibvorgang rückgängig machen. Eingebettete Hosts müssen ein unvollständiges Herunterfahren als Fehler behandeln und vermeiden, Ressourcen wiederzuverwenden oder freizugeben, auf die noch laufende Vorgänge zugreifen könnten. Eine explizite Force-Stop-Richtlinie ist vom geordneten Abschluss getrennt. Wiederholen Sie einen wegen Zeitüberschreitung abgebrochenen Geschäftsprozess nicht ohne Bestätigung des Empfängers oder einen Idempotenz-Vertrag.

## Die Hard-Exit-Garantie {#the-hard-exit-guarantee}

Der Koordinator führt für das gesamte Herunterfahren einen Watchdog-Timer aus:

```typescript
gracefulShutdownTimeout: 30_000  // default
```

Löst der Timer aus, bevor das Herunterfahren abgeschlossen ist, beendet sich der Prozess mit einem Exit-Code ungleich null. Ein fehlerhafter Handler kann den Prozess nicht dauerhaft am Leben halten.

> **Warum das wichtig ist:** Ein einziges `await db.disconnect()`, das aufgrund einer halb geschlossenen Verbindung hängt, kann den gesamten Prozess blockieren. In der Produktion bedeutet dies, dass die Neustartschleife des Orchestrators ins Stocken gerät, das Deployment hängt und die Bereitschaft alarmiert wird. Der harte Prozessabbruch ist eindeutig besser: Ein erzwungener Exit lässt sich beheben, ein endloses Hängenbleiben nicht.

## Auto-Binding deaktivieren {#disabling-auto-binding}

Wenn Sie Titan in einen größeren Node.js-Prozess einbetten (Test-Harness, ein anderes Framework, ein Electron-Renderer), setzen Sie `disableGracefulShutdown: true`. Titan bindet dann keine Signal-Handler; Sie rufen `app.stop()` selbst auf.

```typescript
const app = await Application.create({
  modules: [AppModule],
  disableGracefulShutdown: true,
});
```

## Observability {#observability}

Der Shutdown-Koordinator emittiert diese Events über den Event-Bus der Application:

| Event                                   | Payload               |
| --------------------------------------- | --------------------- |
| `ApplicationEvent.ShutdownStart`        | `{ reason, details }` |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }`            |
| `ApplicationEvent.ShutdownTaskError`    | `{ task, error }`     |
| `ApplicationEvent.ShutdownComplete`     | `{ reason, success }` |
| `ApplicationEvent.ShutdownError`        | `{ reason, error }`   |

Die Zeitmessungen pro Phase laufen über `ApplicationEvent.LifecyclePhaseEvent` (ein `LifecyclePhaseEvent` mit `phase`, `kind` und Zeitfeldern) – genau dort gehören auch Dauer-Histogramme hin. Abonnieren Sie diese in der Produktion, um die Ergebnisse des Herunterfahrens zu protokollieren:

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.counter('app.shutdown', { reason, success: String(success) }).inc();
});
```

## Anti-Patterns {#anti-patterns}

- **Langlaufende Vorgänge außerhalb von `onStop`/`onDestroy`.** Alles, was beim Herunterfahren bereinigt werden muss, sollte über die Lifecycle-Interfaces eingebunden und nicht mit `setTimeout` gestartet werden.
- **Fehler in Shutdown-Tasks abfangen und fortfahren.** Ein fehlgeschlagener Task sollte fehlschlagen (und es dem Koordinator überlassen, fortzufahren oder zu eskalieren), statt den Fehler stillschweigend zu verschlucken. Der Koordinator isoliert Fehlschläge bereits selbst.
- **Neue asynchrone Arbeit während des Shutdowns starten.** Das Framework kann nicht auf Promises warten, die Sie nicht zurückgeben. Wenn Sie während des Herunterfahrens etwas über `setTimeout` planen, wird es beim harten Exit abgebrochen.
- **Langer blockierender synchroner Code.** Der Koordinator kann nur asynchrone Vorgänge mit einem Timeout versehen. Eine 30 Sekunden dauernde synchrone CPU-Schleife wird nicht unterbrochen.
