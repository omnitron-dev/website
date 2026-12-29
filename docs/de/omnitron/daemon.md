---
sidebar_position: 4
id: "de/omnitron/daemon"
slug: "/de/docs/omnitron/daemon"
title: "Daemon-Prozess"
description: "Der langlebige Supervisor – Lebenszyklus, Zustand und RPC-Schnittstelle."
locale: "de"
canonicalId: "omnitron/daemon"
canonicalSha256: "cfe593c26e9bbd78"
---

# Daemon-Prozess {#daemon}

Das Backend bedient die CLI, die Console und das Mesh. Im standardmäßigen gekoppelten Modus verwaltet es außerdem die Anwendungsprozesse. Die optionale residente Ausführung hält diese Prozesse in einem separaten Owner, sodass das Backend ersetzt werden kann, ohne die Prozesse neu zu starten. Informationen zum anfänglichen Wartungsfenster, zu unterstützten Umgebungen, zur Artefaktvalidierung und zur Wiederherstellung finden Sie unter [Backend-Austausch](./backend-handoff.md).

Der folgende Lebenszyklus beschreibt den gekoppelten Modus. Im residenten Modus bleibt der Owner beim Beenden des Backends erhalten; ein explizites Herunterfahren stoppt die Anwendungen dennoch.

Verifiziert gegen `src/daemon/`:

:::filetree{title="daemon/"}
- `daemon.ts` — Hauptklasse des Daemons
- `daemon.rpc-service.ts` — Netron-zugewandter Service
- `daemon.module.ts` — Titan-Modulverdrahtung
- `daemon-client.ts` — Typisierter RPC-Client (verwendet von der CLI)
- `daemon-entry.ts` — Eigenständiger Einstiegspunkt
- `daemon-scheduler.ts` — Scheduler für periodische Aufgaben
- `pid-manager.ts` — PID-Dateisperre + Liveness-Prüfung
- `daemon-state-store.service.ts` — Transaktionale SQLite-Zustandsspeicherung
- `state-store.ts` — Anwendungs-Snapshots und Ausführungsabsicht
- `execution-owner.ts` — Unabhängiger Anwendungs-Owner
- `backend-supervisor.ts` — Backend-Guardian
- `backend-upgrade.ts` — Validierte Backend-Übergabe
:::

## Lebenszyklus {#lifecycle}

```mermaid
sequenceDiagram
  participant Init as omnitron up
  participant PM as PID manager
  participant SS as State store
  participant N as Netron bus
  participant SVC as RPC services
  participant Orch as Orchestrator
  participant Apps

  Init->>PM: acquire ~/.omnitron/daemon.pid
  alt lock held by live process
    PM-->>Init: error — already running
    Init->>Init: exit 1
  end
  Init->>SS: open durable state and project registry
  Init->>Init: register cleanup before signal handlers
  Init->>N: bind Unix socket + [TCP / HTTP]
  Init->>SVC: register all services
  Init->>Orch: read registered projects and enabled stacks
  loop per enabled stack
    Orch->>Apps: resume selected release or development configuration
  end
  Init-->>Init: ready
  Note over Init: serve indefinitely
  Note over Init: SIGTERM
  Init->>Init: cancel remaining startup steps, join in-flight work
  Init->>Orch: stopAll (coupled mode)
  Init->>SS: persist final state
  Init->>PM: release lock
  Init->>Init: exit 0
```

## Startvorgang und Knotendiagnose {#startup-and-node-diagnostics}

Ein Master bereitet seine Control-Plane-Datenbank vor, bevor Titan die Provider vorab initialisiert. Die CLI im Vordergrund, die entkoppelte CLI und die native Überwachung teilen sich diesen Pfad. Eine konfigurierte `OMNITRON_DATABASE_URL` nutzt die angegebene Datenbank, ohne einen lokalen PostgreSQL-Container zu erstellen. `--no-infra` überspringt die Docker-Bereitstellung, initialisiert aber dennoch das Master-Schema über den gemeinsamen Kysera-Migrations-Runner. Ein Slave behält seinen SQLite-Lebenszyklus bei und verbindet sich nicht mit PostgreSQL.

Während einer Backend-Übergabe prüft diese Phase lediglich die Schema-Kompatibilität; sie führt weder eine Bereitstellung noch eine Migration durch. Datenbank- oder Migrationsfehler stoppen den Startvorgang, bevor der residente Owner beansprucht oder Listener veröffentlicht werden, und halten die konkrete Ursache in der Startdiagnose fest. Bereiten Sie Schema-Änderungen vor, bevor Sie ein Backend ersetzen.

`omnitron up` startet einen entkoppelten Daemon und gibt sowohl die Kindprozess- als auch die IPC-Event-Loop-Referenzen frei. Die CLI beendet sich nach ihren Bereitschaftsprüfungen, während der Daemon weiterläuft. Die stderr-Ausgabe beim Start wird an das vom Befehl gemeldete Boot-Protokoll angehängt, einschließlich Fehlern vor der Verfügbarkeit von RPC.

Die Nodes-API stellt `getNodeDaemonStatus`, `getNodeDaemonHealth` und `getNodeDaemonMetrics` für jeden registrierten Knoten bereit. Lokale Anfragen nutzen dieselben Live-Daemon-Reader wie die CLI; Remote-Anfragen laufen über das authentifizierte Mesh. `reachable: false` enthält den Fehlergrund und keine Antwort. Dies ist keine Gesundheitsbewertung, und ein Remote-Fehler greift niemals auf die Daten des lokalen Knotens zurück.

### Herunterfahren während des Startvorgangs {#shutdown-during-startup}

Der Daemon registriert die Bereinigung, bevor Titan seine Signal-Handler installiert. Wenn `SIGTERM` oder `SIGINT` während des Startvorgangs eintrifft, werden keine neuen Startphasen und aktivierten Stacks mehr begonnen. Die erste Shutdown-Aufgabe von Titan wartet auf die laufende Startoperation sowie auf jeden aktiven Start oder Neustart eines Health-Monitors, bevor die Bereinigung deren Ressourcen schließt. Die bestehende Shutdown-Frist von Titan gilt weiterhin: Eine Operation, die nicht abgeschlossen werden kann, wird als Shutdown-Fehler gemeldet und nicht als erfolgreiche Bereinigung.

Ein unterbrochener Startvorgang meldet weder `daemon.started` noch die Bereitschaft eines Ersatz-Backends. Die Startdiagnose bleibt ein Fehler, wenn während des anstehenden Herunterfahrens tatsächlich eine Operation fehlgeschlagen ist. Die Anwendungen eines residenten Owners laufen weiter, wenn nur sein Backend beendet wird; ein explizites `omnitron down` fordert weiterhin das Herunterfahren der Anwendungen an. Die Event-Loop-Überwachung und der Reload-Signal-Handler werden zusammen mit dem Backend freigegeben.

## PID-Manager — `pid-manager.ts` {#pid-manager--pid-managerts}

Verwaltet die Daemon-Sperrdatei `~/.omnitron/daemon.pid`. Verantwortlichkeiten:

- **Übernahme** beim Start: Schreibt `process.pid` mit einem exklusiven Öffnen in die Datei. Wenn die Datei bereits existiert und die darin enthaltene PID noch aktiv ist, wird der Vorgang abgebrochen.
- **Signaturprüfung.** Die PID-Datei speichert `${process.pid}\n${process.argv[1]}\n` (PID plus Pfad zum Einstiegspunkt-Skript, `PidManager.currentSignature()`). Bevor ein laufender Prozess signalisiert wird (`SIGTERM`/`SIGKILL`), überprüft `PidManager` dessen laufende Betriebssystem-Prozesslebenszeit (`readProcessLifetime(pid)`), sodass niemals versehentlich eine wiederverwendete PID signalisiert wird.
- **Bedarfsweise Bereinigung verwaister Sperren.** `cleanupStale(socketPath)` prüft bei Bedarf die Aktivität und Socket-Erreichbarkeit (etwa während `omnitron up` und `awaitExit`) und übernimmt die Sperre erneut, falls der vorherige Halter abgestürzt ist, ohne sie freizugeben.
- **Freigabe** bei `SIGTERM` / `SIGINT` / normalem Beenden.

Wenn `omnitron up` „daemon already running“ meldet, ist dies die Prüfung, die ausgelöst wurde.

## State-Store — `state-store.ts` {#state-store--state-storets}

Persistiert die Daemon-Absicht in einem **SQLite-gestützten** Schlüssel-Wert-Eintrag (`DaemonStateStore`, `state_kv`-Schlüssel `orchestrator:persisted-state`), der zusammen mit den übrigen Zustandsflächen des Daemons (PID-Sperre, Projekt-Registry, Node-Registry, Backup-Index) abgelegt ist. Transaktionen im SQLite-WAL-Modus beseitigen das Risiko unvollständiger Schreibvorgänge, vor dem das frühere Verfahren aus `fsync` und atomarer JSON-Umbenennung geschützt hat. Schreibvorgänge werden über eine interne Promise-Kette serialisiert, sodass unmittelbar aufeinanderfolgende `save()`-Aufrufe niemals überlappen; Aufrufer nutzen eine synchrone API, während der eigentliche Schreibvorgang im Hintergrund abgewartet wird.

Jeder persistierte App-Eintrag speichert `name`, `pid`, `status`, `mode` (`classic` | `bootstrap`), `startedAt`, `restarts` und `port`:

| Modus       | Wann                                                               | Aufbau                                                 |
| ----------- | ------------------------------------------------------------------ | ------------------------------------------------------ |
| `classic`   | App wurde über den klassischen Launcher gestartet (einzelner Fork) | Eine PID + Status pro App                              |
| `bootstrap` | App wurde über den PM-Supervisor gestartet (pro Prozess)           | PID + Status pro Prozess, übergeordnete App aggregiert |

**Legacy-Migration.** Beim ersten Start des SQLite-gestützten Codes wird eine gegebenenfalls vorhandene alte `~/.omnitron/state.json` einmalig eingelesen, in den SQLite-Eintrag migriert und gelöscht. Danach erscheint die JSON-Datei nicht wieder.

Der Zustand wird bei jedem Statusübergang (Start, Stopp, Absturz, Neustart) persistiert. Ein Absturz des Daemons selbst hinterlässt den Eintrag in einem konsistenten Zustand – beim nächsten Start stellt der Daemon den Zustand wieder her und startet alles erneut, was zuvor lief.

### Dateiberechtigungen und SQLite-Sperren {#file-permissions-and-sqlite-locks}

Zustand, Wiederherstellungszertifikate und das Log-Journal verwenden auf POSIX-Systemen Verzeichnisse (`0700`) und Dateien (`0600`), auf die nur der Eigentümer Zugriff hat. Berechtigungsprüfungen auf einer geöffneten SQLite-Datenbank untersuchen Metadaten, ohne einen weiteren Deskriptor zu öffnen oder zu schließen. Das Schließen eines beliebigen Deskriptors für denselben Inode kann die SQLite-Sperren des Prozesses aufheben – auch dann, wenn der Deskriptor nur geöffnet wurde, um Berechtigungen zu verschärfen ([SQLite-Hinweise zu Sperren](https://www.sqlite.org/howtocorrupt.html#_posix_advisory_locks_canceled_by_a_separate_thread_doing_close_)).

Müssen bestehende Berechtigungen korrigiert werden, führt Omnitron die Operation ohne Symlink-Verfolgung und mit Eigentümerprüfung in einem separaten, kurzlebigen Node-Prozess aus und verifiziert das Ergebnis. Bereits private Datenbanken benötigen keinen Subprozess. Symbolische Links und zusätzliche Hardlinks werden abgewiesen. Ein gleichwertiger Schutz unter Windows hängt von den ACLs des Betriebssystems ab; POSIX-Modi begründen keine Windows-Zugriffskontrolle.

Verwenden Sie für aktive Datenbanken die Online-Backup-API von SQLite. Kopieren, ersetzen oder entfernen Sie niemals die WAL-/SHM-Dateien einer aktiven Datenbank. Ein im Arbeitsspeicher gehaltener Wiederherstellungsstatus reicht als Nachweis für die Aktivierung nicht aus: Schema-Übergänge erfordern ein aktuelles, dauerhaft lesbares Zertifikat, das das laufende Backend und den Owner identifiziert. `pnpm --filter @omnitron-dev/omnitron test:private-storage` prüft den prozessübergreifenden Ausschluss mehrerer Schreibprozesse, wiederholte Lesezugriffe, die Sichtbarkeit bestätigter Transaktionen und Dateiberechtigungen gegen die kompilierte Runtime; der CI-Build führt diesen Test vor der Annahme von Änderungen aus.

## Daemon-Scheduler — `daemon-scheduler.ts` {#daemon-scheduler--daemon-schedulerts}

Eine kleine Sammlung periodischer Jobs, die bei `titan-scheduler` registriert und an den Lebenszyklus des Daemons gebunden sind. `registerDaemonJobs()` verdrahtet:

| Job                  | Kadenz                                             | Hinweise                                                                      |
| -------------------- | -------------------------------------------------- | ----------------------------------------------------------------------------- |
| `metrics-collection` | `monitoring.metrics.interval` (Standard: 5 s)      | Fragt den App-Zustand ab und zeichnet ihn über `titan-metrics` auf            |
| `log-rotation`       | 60 s                                               | `LogManager.checkRotation`                                                    |
| `session-cleanup`    | 5 min                                              | Nur Master (erfordert den Auth-Service / PG)                                  |
| `alert-evaluation`   | `monitoring.healthCheck.interval` (Standard: 15 s) | Master und Slave (läuft sofort bei Aufnahme, danach im `healthCheckInterval`) |
| `fleet-heartbeat`    | `monitoring.healthCheck.interval` (Standard: 15 s) | Nur Master (erfordert PG)                                                     |

Die nur für den Master bestimmten Jobs werden bei einem eigenständigen Einzelknoten-Setup übersprungen, bei dem die Auth-, Alert- und Fleet-Services nicht verdrahtet sind.

## Daemon-Konfiguration {#daemon-configuration}

Die eigene Konfiguration des Daemons (nicht die Projekt-/Ecosystem-Konfiguration)
befindet sich im Objekt `DEFAULT_DAEMON_CONFIG` — die meisten Betreiber fassen sie
nie an. Werte:

| Feld                                 | Standard                                        |
| ------------------------------------ | ----------------------------------------------- |
| `socketPath`                         | `~/.omnitron/daemon.sock`                       |
| `port` (TCP)                         | `9700`                                          |
| `host` (TCP)                         | `127.0.0.1`                                       |
| `httpPort`                           | `9800`                                          |
| `pidFile`                            | `~/.omnitron/daemon.pid`                        |
| `stateFile`                          | `~/.omnitron/state.json`                        |
| `logDir`                             | `~/.omnitron/logs`                              |
| `role`                               | `master`                                        |
| `cluster.enabled`                    | `false`                                         |
| `cluster.discovery`                  | `postgres`                                         |
| `cluster.clusterId`                  | `'default'`                                     |
| `cluster.leaseTtlMs`                 | `15 000 ms`                                     |
| `cluster.heartbeatInterval`          | `2 000 ms`                                      |
| `secrets.provider`                   | `file` (Live-Vault in SQLite `daemon-state.db`) |
| `secrets.path`                       | `~/.omnitron/secrets.enc` (Legacy-Importpfad)  |
| `healthMonitor.intervalMs`           | `60 000` (1/min)                                |
| `healthMonitor.concurrency`          | `20`                                            |
| `healthMonitor.offlineTimeoutMs`     | `90 000`                                        |
| `healthMonitor.startupTimeoutMs`     | `120 000`                                       |
| `healthMonitor.pingEnabled`          | `true` (`pingTimeout` `5 000`, `sshTimeout` `10 000`, `omnitronCheckTimeout` `15 000`) |
| `healthMonitor.retentionDays`        | `90` (Uptime-Verlauf)                           |
| `healthMonitor.uptimeIntervalMs`     | `86 400 000` (24 h pro Balkensegment)           |

Überschreiben Sie diese über CLI-Flags bei `omnitron up` oder über die
Daemon-Konfigurationsdatei (fortgeschritten — nicht Teil der Projekt-Ecosystem-Konfiguration).

### Request-Limits der Console {#console-request-limits}

Der Daemon teilt sich einen Netron-Limiter über HTTP und WebSocket hinweg. Konfigurieren Sie `requestRateLimit` in den Daemon-Einstellungen. Die Standardwerte betragen 3.000 Requests pro Client und 6.000 insgesamt pro 60-Sekunden-Fenster. Ein Wechsel des Transports oder das Öffnen eines weiteren Tabs verbraucht dasselbe Kontingent. Die Legacy-Einstellung `httpRateLimit` deckt beide Listener ab. Wenn beide Einstellungen vorhanden sind, hat `requestRateLimit` Vorrang.

Das Console-Gateway überschreibt `X-Forwarded-For` und `X-Real-IP` bei HTTP und WebSocket. Mit der Standardeinstellung `trustProxy: false` teilen sich Clients hinter demselben Proxy dessen Socket-Adressen-Kontingent. Setzen Sie `trustProxy: true` nur dann, wenn der Zugriff auf die Upstream-Listener auf diesen vertrauenswürdigen Proxy beschränkt ist. Der lokale administrative Unix-Socket hat seine eigene OS-Zugriffsgrenze. [Netron-Request-Budgets](../titan/netron/transports.md#share-a-request-budget-across-http-and-websocket)

## RPC-Oberfläche — `OmnitronDaemon`-Service {#rpc-surface--omnitrondaemon-service}

Der Daemon registriert `@Service({ name: 'OmnitronDaemon' })` auf dem
Netron-Bus. Verifiziert anhand von
[`src/daemon/daemon.rpc-service.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.43/apps/omnitron/src/daemon/daemon.rpc-service.ts).

Der Daemon prüft bei jedem Request diese Rollen.

| Rolle        | Mitglieder                           | Methoden                                                                |
| ------------ | ------------------------------------ | ----------------------------------------------------------------------- |
| Control-Plane-Lesezugriff | `viewer`, `operator`, `admin`, authentifiziertes `service_role` | `list`, `getApp`, `status`, `getMetrics`, `getHealth`, `getLogs`, `inspect`, `inspectInstalledArtifacts`, `getDependencyGraph`, `getWatchStatus`, `inspectSourceWatch` |
| Control-Plane-Betrieb | `operator`, `admin`, authentifiziertes `service_role` | `getEnv` (geschwärzte Werte), `attestApplicationOwner` |
| `operator`   | `operator`, `admin`                  | `startApp`, `startAll`, `stopApp`, `stopAll`, `restartApp`, `restartAfterChange`, `restartAll`, `reloadApp`, `scale`, `enableWatch`, `disableWatch`, `suspendSourceWatch`, `resumeSourceWatch` |
| `admin`      | nur `admin`                          | `shutdown`, `reloadConfig`, `setMetricsEnabled`, `exec`, `revealEnv` |
| anonym       | jeder mit Socket-Zugriff             | `ping` (allowAnonymous) |

### Methoden nach Verwendungszweck {#methods-by-intent}

#### App-Lifecycle (`operator`) {#app-lifecycle-operator}

| Methode                                                         | Rückgabewert                     |
| --------------------------------------------------------------- | -------------------------------- |
| `startApp({ name })`                                            | `ProcessInfoDto`                 |
| `startAll()`                                                    | `ProcessInfoDto[]`               |
| `stopApp({ name, force?, timeout? })`                           | `{ success: boolean }`           |
| `stopAll({ force? })`                                           | `{ count: number }`              |
| `restartApp({ name })`                                          | `ProcessInfoDto`                 |
| `restartAfterChange({ name, generation, definitionRevision })`   | `SourceRefreshReceipt`           |
| `restartAll()`                                                  | `ProcessInfoDto[]`               |
| `reloadApp({ name })`                                           | `ProcessInfoDto`                 |
| `scale({ name, process, instances })`                                    | `ProcessInfoDto`                 |

`scale` erfordert einen explizit deklarierten Pool-Prozess und eine positive sichere Ganzzahl.
Es gibt das bestehende `ProcessInfoDto` zurück; lesen Sie `processes` für die beobachteten
`instances` und unveränderten `declaredInstances` des ausgewählten Pools. Die Größenänderung gilt
bis zum Neustart und lässt die automatische Skalierung aktiviert. Der Owner erzwingt die
konfigurierten Grenzen des Pools und muss `processPoolResize@1` ankündigen; ein älterer Owner
lehnt vor der Mutation ab. Diese optionale Fähigkeit verhindert kein Backend-Update,
wenn der Owner unverändert bleibt.

`restartAfterChange` ist der automatische Source-Refresh-Vorgang, der vom SDK-Watch-Modus
verwendet wird. Geben Sie den kanonischen Anwendungsnamen, die Generation und die
Deklarationsrevision an, die in `getWatchStatus()` beobachtet wurden. Der Execution-Owner muss
`sourceRefresh@1` ankündigen; er lehnt veraltete Bindings, deaktiviertes Watching und angepinnte
Release-Anwendungen vor dem Neustart ab. Die Antwort ist genau das
`SourceRefreshReceipt` des Owners: `{ process, source }`. `process` bestätigt eine neue
Online-Generation; `source` trägt dieselbe Generation mit ihrem `name`, `directory` und
`definitionRevision`. Ein späteres Auslesen des Bestands darf diese Bestätigung nicht
ersetzen. Ein erfolgreicher Build allein beweist nicht, dass eine Anwendung ihn geladen hat.
Anwendungs-Health-Probes bleiben vom Refresh-Receipt getrennt.

#### Inspektion (`viewer`) {#inspection-viewer}

| Methode                                                         | Rückgabewert                     |
| --------------------------------------------------------------- | -------------------------------- |
| `list()`                                                        | `ProcessInfoDto[]`               |
| `getApp({ name })`                                              | `ProcessInfoDto`                 |
| `status()`                                                      | `DaemonStatusDto`                |
| `getMetrics({ name? })`                                         | `AggregatedMetricsDto`           |
| `getHealth({ name? })`                                          | `AggregatedHealthDto`            |
| `getLogs({ name?, lines? })`                                    | `LogEntryDto[]`                  |
| `inspect({ name })`                                             | `AppDiagnosticsDto`              |
| `inspectInstalledArtifacts({ names })`                          | Nachweis installierter Artefakte pro Anwendung |
| `getDependencyGraph({ name })`                                  | Graph-Objekt                     |
| `inspectSourceWatch({ name })` | Die aktuelle Source-Beobachtung der Anwendung und das letzte Owner-Receipt |
| `getWatchStatus()`                                              | `{ enabled, watching, apps: WatchedApplication[] }` |

#### Inspektion von Owner und Umgebung {#owner-and-environment-inspection}

`attestApplicationOwner({ owner: { id, pid, startedAt }, epoch })` gibt den
sauberen Build-Stempel des beobachteten Owners zurück. Der Node prüft sein aktives
Controller-Lease. Bei einem Legacy-Owner verifiziert er den überwachten Prozess und die versiegelte
Runtime, bevor er das Lease erneut prüft. Normales Status-Polling führt keinen Festplattenscan durch.
Siehe [Zulassung von Anwendungs-Releases](./releases.md#build-and-inspect).

`getEnv({ name })` gibt geschwärzte Umgebungswerte zurück. `revealEnv({ name })`
erfordert einen Administrator und gibt die Klartextwerte erst frei, nachdem die Audit-Datenbank
den Schreibvorgang bestätigt hat. Ein Node ohne Audit-Speicher kann weiterhin geschwärzte Werte zurückgeben.

#### Watch-Steuerung (`operator`) {#watch-control-operator}

| Methode                                                         | Rückgabewert                     |
| --------------------------------------------------------------- | -------------------------------- |
| `enableWatch({ apps? })`                                        | `{ watching: WatchedApplication[] }` |
| `suspendSourceWatch` | Pausiert die Beobachtung für eine Anwendung und gibt deren Receipt zurück |
| `resumeSourceWatch` | Stellt die durch dieses Receipt identifizierte Registrierung wieder her |
| `disableWatch()`                                                | `{ success: boolean }`           |

#### Admin (`admin`) {#admin-admin}

| Methode                                                         | Rückgabewert                     |
| --------------------------------------------------------------- | -------------------------------- |
| `shutdown({ force? })`                                          | `{ success: boolean }`           |
| `reloadConfig()`                                                | `{ success: boolean }`           |
| `setMetricsEnabled({ name?, enabled })`                         | `{ success: boolean }`           |

#### Heartbeat (anonym) {#heartbeat-anonymous}

| Methode                                                         | Rückgabewert                     |
| --------------------------------------------------------------- | -------------------------------- |
| `ping()`                                                        | `{ uptime, version, pid }`       |

#### RPC-Unterbau (`admin`) {#rpc-plumbing-admin}

| Methode                                                         | Rückgabewert                     |
| --------------------------------------------------------------- | -------------------------------- |
| `exec({ name, service, method, args })`                         | `unknown` (was auch immer die aufgerufene Methode zurückgibt) |

Über `exec` wird `omnitron exec api users findById u_42` geleitet.
Es ist **auf Admins beschränkt** — der Aufruf beliebiger Methoden auf einer
verwalteten App ist ein privilegierter Vorgang.

## Authentifizierungsablauf {#auth-flow}

Die Authentifizierung ist absichtlich zwischen den Transporten aufgeteilt:

```mermaid
flowchart LR
  CLI[CLI command]
  Webapp[Webapp]
  Remote[Remote daemon]

  CLI -- Unix socket<br/>OS-level identity --> AuthBypass[implicit admin]
  Webapp -- HTTP + JWT --> JWT
  Remote -- TCP + JWT --> JWT

  JWT[Verify JWT<br/>read roles]
  JWT --> RoleCheck{Role enough<br/>for method?}
  RoleCheck -- yes --> Invoke[Run method]
  RoleCheck -- no --> Reject[403 / FORBIDDEN]
```

Die Umgehung der Authentifizierung am Unix-Socket ist **beabsichtigt**: Der Dateimodus `0o600`
bedeutet, dass nur die UID des Daemons ihn öffnen kann. Wenn das Betriebssystem Ihnen vertraut,
in den Socket zu schreiben, vertraut der Daemon dem Request. TCP und HTTP
erfordern immer ein JWT.

## Daemon-Client — `daemon-client.ts` {#daemon-client--daemon-clientts}

Die Operator-API stellt den typisierten lokalen Client über
`@omnitron-dev/omnitron/operations` bereit. Er verbindet sich mit dem Unix-Socket
des Daemon-Owners und verfügt über dieselben Berechtigungen wie die lokale CLI.
Belassen Sie ihn auf dem Operator-Host und verwenden Sie ihn nicht in Browser-Code.

```typescript
import { createDaemonClient } from '@omnitron-dev/omnitron/operations';

const client = createDaemonClient();
try {
  await client.ping();
  await client.startApp({ name: 'api' });
  const metrics = await client.getMetrics({ name: 'api' });
  console.log(metrics);
} finally {
  await client.disconnect();
}
```

Lokale Clients und Flotten-TCP-Clients teilen sich die Verwaltung der
Verbindungslebensdauer. Gleichzeitige Aufrufe teilen sich einen
Verbindungsversuch; beibehaltene Service-Handles stellen nach einem
Backend-Austausch die Verbindung wieder her. Verbindungsaufbau, Erreichbarkeit
und Abbau haben separate Grenzwerte. Geht eine Antwort während der Übertragung
verloren, wird der Aufruf abgelehnt, ohne erneut ausgeführt zu werden.
`@omnitron-dev/omnitron/operations` exportiert außerdem `LONG_REQUEST_TIMEOUT`,
`assertExecutionCapabilities`, `PLATFORM_PROBE`, `parsePlatformProbe`,
`planProvisioning`, `summariseProvisioning` und `compileCustomRoutes` für die
Host-Automatisierung und Fähigkeitsprüfungen. Lesen Sie
[langlebige RPC-Clients](./backend-handoff.md#long-lived-rpc-clients), bevor Sie
ein Upgrade für eine Anwendung durchführen, die einen Client über
Backend-Austausche hinweg beibehält.

## Automatischer Neustart und Backoff {#auto-restart-and-backoff}

Anwendungen erben die `supervision`-Einstellungen des Ökosystems. Überschreiben
Sie diese für eine einzelne App mit `apps[].restartPolicy`. Standardmäßig können
innerhalb eines rollierenden 60-Sekunden-Fensters bis zu fünf automatische
Neustarts gestartet werden. Der erste Wiederholungsversuch wartet 1 s. Weitere
Wiederholungsversuche im selben Fenster verwenden ein exponentielles Backoff von
bis zu 30 s. Setzen Sie `maxRestarts: 0` oder `enabled: false` in der
Neustartrichtlinie der App, um automatische Wiederholungsversuche zu
deaktivieren.

Wenn ein klassisches Skript seine Wiederholungsversuche aufbraucht und erneut
fehlschlägt, markiert der Owner es als `crashed`, gibt `app:escalated` aus und
wartet zehn Minuten, bevor er einen neuen Versuch mit frischem Budget startet.
Bei von Titan überwachten Kindprozessen beendet ein erschöpftes Budget die
automatische Wiederherstellung dieses Kindprozesses. Ein kritischer Ausfall
eines Kindprozesses eskaliert an seinen Supervisor.

Verwenden Sie `omnitron stop <app>` während des Backoffs oder der Abkühlphase,
um den ausstehenden Start abzubrechen. Die App bleibt gestoppt, bis ein neuer
Start angefordert wird. Wenn Sie bereit sind, führen Sie `omnitron start <app>`
aus. Für einen gestoppten Stack verwenden Sie
`omnitron stack start <project> <stack>`, um dessen Anwendungen gemeinsam
wiederherzustellen.

## Fehlerszenarien {#failure-scenarios}

| Szenario                                                       | Verhalten des Daemons                                                                                                                                                                                                     |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Klassische App beendet sich während eines angeforderten Stopps | App als gestoppt markieren                                                                                                                                                                                                |
| Klassische App beendet sich unerwartet                         | Beendigung protokollieren und konfigurierte Neustartrichtlinie anwenden                                                                                                                                                   |
| Kindprozess hängt (kein Heartbeat)                             | Health-Probe schlägt fehl; Neustart nach Ablauf der Schonfrist                                                                                                                                                            |
| Daemon selbst stürzt ab                                        | systemd / launchd startet ihn neu; persistierter SQLite-Zustand wird wiederhergestellt                                                                                                                                    |
| PID der Lock-Datei lebt, aber Daemon hängt                     | `omnitron kill` entfernt das Lock zwangsweise                                                                                                                                                                             |
| Zwei `omnitron up` laufen gleichzeitig                         | Zweiter Prozess verliert PID-Lock und beendet sich mit Fehler                                                                                                                                                             |
| Speicherfehler beim Persistieren des Zustands                  | Protokollierung als Fehler; Zustand im Arbeitsspeicher läuft weiter; nächster Flush versucht es erneut                                                                                                                    |
| Festplatte voll                                                | Zustandspersistierung + Protokolle schlagen lautstark fehl                                                                                                                                                                |
| Cluster-Partitionierung (cluster.enabled)                      | Partitionierter Controller verliert seine PostgreSQL-Lease-Autorität und stuft sich zum Follower herab; Worker lehnen Operationen ohne Fencing oder mit veralteter Epoche ab (siehe [Cluster-Failover](./cluster.md#connectivity-loss-and-database-failover)) |

## Betriebshandbuch {#operating-runbook}

| Ziel                                        | Befehl                                                                                       |
| ------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Läuft der Daemon?                           | `omnitron ping`                                                                              |
| Was läuft gerade?                           | `omnitron status` / `omnitron --json status`                                                 |
| Herunterfahren erzwingen                    | `omnitron down` (kontrolliert) oder `omnitron kill` (gewaltsam)                              |
| Geänderte Daemon-Startrichtlinie anwenden   | [Backend-Austausch](./backend-handoff.md) vorbereiten und prüfen oder einen Neustart planen  |
| Lock-Inhaber anzeigen                       | `cat ~/.omnitron/daemon.pid`                                                                 |
| Austausch-/Wiederherstellungszustand prüfen | `omnitron backend status`                                                                    |

Löschen Sie `daemon-state.db` nicht, um einen Prozess zurückzusetzen: Sie enthält
Projekt- und Node-Registrierungen, den verschlüsselten Secrets-Tresor
(`state_kv`), den Execution-Intent sowie den Backup-Index (eine eventuell
vorhandene Legacy-Datei `secrets.enc` wird beim ersten Laden in `daemon-state.db`
importiert und anschließend entfernt). Stellen Sie diese Speicher nur aus einem
verifizierten Backup mit einem geprüften Datenverlust- und Rollback-Plan wieder
her. Verwenden Sie für Prozessänderungen die regulären Anwendungs- und
Stack-Lifecycle-Befehle.

## Anti-Patterns {#anti-patterns}

- **Manuelles Bearbeiten der Daemon-Zustandsdatenbank.** Der persistierte Zustand
  liegt in einer SQLite-Datenbank (`~/.omnitron/data/daemon-state.db`), nicht in
  einer manuell editierbaren JSON-Datei. Das Schema kann sich ändern; wer direkt
  darin eingreift, riskiert einen fehlerhaften nächsten Neustart. Verwenden Sie
  stattdessen die CLI, um Zustandsänderungen durchzuführen.
- **Ausführen zweier Daemons gegen dasselbe `~/.omnitron/`.** Sie konkurrieren um
  das Lock. Mehrere Daemons benötigen unterschiedliche Home-Verzeichnisse.
- **Freigeben des TCP-Ports ohne JWT-Secret.** Jeder, der den Port erreicht, kann
  mit den Standardrollen mindestens Daten einsehen sowie Betrieb und
  Administration übernehmen. Konfigurieren Sie die Authentifizierung, bevor Sie
  Port `9700` öffnen.
- **Verwendung von `kill` als Routine.** Ein erzwungenes Beenden überspringt das
  kontrollierte Herunterfahren — ausstehende Protokolle können verloren gehen und
  Kindprozesse können an init umgehängt werden. Verwenden Sie zuerst `down`.
- **Entfernen der Lock-Datei während der Daemon läuft.** Führt zu einem
  inkonsistenten Zustand, in dem anschließend zwei Daemons gleichzeitig starten
  können.

## Aktualisieren einer Source-Runtime {#updating-a-source-runtime}

Im gekoppelten Modus überwacht der Daemon die Anwendungsprozesse direkt. Ein
Austausch erfordert ein kontrolliertes Wartungsfenster. Ein residenter Owner kann
laufende Anwendungen über ein Backend-Update hinweg beibehalten. Prüfen Sie den
gemeldeten Ausführungsmodus, bevor Sie das
[Übergabeverfahren](./backend-handoff.md) wählen.

1. Erfassen Sie den aktiven Build, aktivierte Stacks, Anwendungszustände und
   Prozess-IDs entfernter Nodes. Sichern Sie die Daemon-Konfiguration, die
   Kontodatenbank, die Projekt-Registry, Runtime-Abhängigkeiten und die für ein
   Rollback erforderlichen Builds. Bewahren Sie persistente Datenvolumes und
   bestehende Experiment-Registrierungen auf.
2. Erstellen und validieren Sie die Zielrevision separat. Verwenden Sie exakt die
   im Repository angegebene `packageManager`-Version und testen Sie native
   Abhängigkeiten mit der Node-Programmdatei, die vom installierten Dienst
   genutzt wird. Halten Sie den Paketmanager in einem dauerhaften Pfad bereit,
   auf den dieser Dienst zugreifen kann.
3. Entladen Sie den OS-Supervisor, bevor Sie einen überwachten Checkout ersetzen.
   Warten Sie, bis die eigenen Anwendungsprozesse beendet sind. Führen Sie bei
   sauberen Arbeitskopien ein Fast-Forward durch und installieren Sie anhand der
   verifizierten Lockfiles; bewahren Sie andere Branches und lokale
   Konfigurationen auf.
4. Installieren Sie den Adapter jeder Source-Anwendung sowie Titan aus dem
   jeweiligen eingefrorenen Lockfile. Beide müssen auf dasselbe physische
   Titan-Paket auflösen. Der Daemon darf sein eigenes SDK verwenden. Prüfen Sie
   beim Upgrade einer älteren Installation die Fähigkeiten des aktiven Owners.
   Veröffentlichte Deployments verwenden ihre fixierten Framework-Artefakte.
5. Erstellen Sie den Daemon und die Console aus derselben Revision und stellen
   Sie anschließend die OS-Überwachung wieder her. Vergleichen Sie jeden
   aktivierten Stack und seine Kindprozesse mit der gespeicherten Baseline. Ein
   antwortender Daemon bedeutet noch nicht, dass alle Anwendungen ihren
   Startvorgang abgeschlossen haben.
6. Laden Sie die Console neu und überprüfen Sie
   [Zugriffskontrollen](./access.md),
   [SSH-Host-Identität und -Sitzungen](./terminal.md), Anwendungszustand sowie
   Audit-Aufzeichnungen. Bestätigen Sie bei einem lokalen Upgrade, dass Prozesse
   auf entfernten Nodes unverändert geblieben sind.

Belassen Sie unveränderliche Experiment-Manifeste intakt, wenn ihre
aufgezeichneten Paketbäume nicht verfügbar sind. Stellen Sie die ursprüngliche
Umgebung wieder her oder legen Sie ein separat registriertes Experiment an; das
Ändern alter Hashes würde die Reproduzierbarkeit ungültig machen.


### Ausführungsübergabe: Architekturgrenze {#execution-handoff-architecture-boundary}

Im gekoppelten Modus besitzt der Control-Daemon die Titan-PM-Supervisoren,
Fork-IPC-Kanäle, Worker-Threads und das Anwendungs-Routing. Fork-Worker werden
beendet, sobald die Verbindung zum Elternprozess abbricht; der
Parent-Death-Watchdog und der Cold-Start-Janitor setzen diese Eigentümerschaft
durch. Ein einfaches Deaktivieren von `stopAll` oder das Wiederverwenden von
PIDs würde entweder In-Process-Worker verlieren oder nicht verwaltete Prozesse
erzeugen.

Im residenten Modus nutzt ein separat überwachter Execution-Owner Titan PM, um
Anwendungsprozesse, Threads, Neustartrichtlinien, Log-Erfassung, Metriken und
die Kindprozess-Registry über Backend-Austausche hinweg zu verwalten. Omnitron
behält die Projekt-Orchestrierung sowie RBAC bei und kommuniziert über
authentifiziertes, lokales Netron-RPC. Bevor sich ein Controller verbinden kann,
müssen ein privater Socket und eine persistente Host-Identität verifiziert
werden; die bloße Existenz einer PID ist kein Identitätsnachweis.

Die Übertragung der Eigentümerschaft erfordert eine monoton steigende
Fencing-Epoche und genau einen aktiven Writer. Bereiten Sie den neuen
Controller vor, gleichen Sie dessen Soll-Konfiguration mit der tatsächlichen
Registry des Hosts ab und übertragen Sie das Writer-Lease anschließend atomar.
Befehle tragen Epoche und Operationsidentität mit sich; der Host lehnt alte
Writer ab und dedupliziert Wiederholungsversuche. Bei einem Ausfall des
Controllers bleibt bestehende Arbeit weiterhin überwacht, während neue
Änderungen gestoppt werden, bis Autorisierung und Eigentümerschaft verifiziert
werden können. Telemetriedaten verfügen über einen begrenzten, beobachtbaren
Puffer und werden mit Bestätigungen fortgesetzt, anstatt stillschweigend
verloren zu gehen.

Verwenden Sie das [Backend-Übergabeverfahren](./backend-handoff.md), um
Fähigkeiten zu prüfen, den Kandidaten vorzubereiten, Controller umzuschalten und
das Rollback zu verifizieren. Die Migration bestehender gekoppelter Worker
erfordert einen kontrollierten Neustart; nur Worker, die bereits dem
Execution-Host gehören, können spätere Updates des Control-Daemons überstehen.
Unveränderliche Anwendungs-Runtimes und Experiment-Registrierungen müssen von
Controller-Upgrades getrennt bleiben.

## Siehe auch {#see-also}

- [Architektur](./architecture.md) — wie sich der Daemon in das Gesamtbild
  einfügt
- [Orchestrator](./orchestrator.md) — woran der Daemon Apps übergibt
- [Services-Referenz](./services-reference.md) — alle 35 Daemon-RPC-Services (36 einschließlich des importierten `Health`, zuzüglich des hostlokalen `OmnitronPreservedDataOwner`)
- [CLI](./cli.md) — jeder Befehl, der mit diesem Daemon kommuniziert
