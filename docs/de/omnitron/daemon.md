---
sidebar_position: 4
id: "de/omnitron/daemon"
slug: "/de/docs/omnitron/daemon"
title: "Der Daemon"
description: "Der dauerhaft laufende Supervisor – sein Lebenszyklus, sein Zustand und seine RPC-Schnittstelle."
locale: "de"
canonicalId: "omnitron/daemon"
canonicalSha256: "3668e8ff6a657443"
---

# Der Daemon {#daemon}

Das Backend bedient die CLI, die Console und das Mesh. Im standardmäßigen gekoppelten Modus verwaltet es außerdem die Anwendungsprozesse. Die optionale residente Ausführung hält diese Prozesse in einem separaten Owner, sodass das Backend ersetzt werden kann, ohne die Anwendungen neu zu starten. Weitere Informationen zum anfänglichen Wartungsfenster, zu unterstützten Umgebungen, zur Artefaktvalidierung und zur Wiederherstellung finden Sie unter [Backend-Austausch](./backend-handoff.md).

Der nachfolgende Lebenszyklus beschreibt den gekoppelten Modus. Im residenten Modus bleibt der Owner beim Ausscheiden des Backends erhalten; ein explizites Herunterfahren beendet die Anwendungen dennoch.

Geprüft gegen `src/daemon/`:

:::filetree{title="daemon/"}
- `daemon.ts` — Hauptklasse des Daemons
- `daemon.rpc-service.ts` — Netron-zugewandter Dienst
- `daemon.module.ts` — Titan-Modulverknüpfung
- `daemon-client.ts` — Typisierter RPC-Client (verwendet von der CLI)
- `daemon-entry.ts` — Eigenständiger Einstiegspunkt
- `daemon-scheduler.ts` — Periodischer Task-Scheduler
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

## Startvorgang und Node-Diagnose {#startup-and-node-diagnostics}

Ein Master bereitet seine Control-Plane-Datenbank vor, bevor Titan Provider vorab (eager) initialisiert. Die Vordergrund-CLI, die losgelöste CLI und die native Überwachung teilen sich diesen Pfad. Eine konfigurierte `OMNITRON_DATABASE_URL` verwendet die bereitgestellte Datenbank, ohne einen lokalen PostgreSQL-Container zu erstellen. `--no-infra` überspringt die Docker-Bereitstellung, initialisiert aber dennoch das Master-Schema über den gemeinsamen Kysera-Migrations-Runner. Ein Slave behält seinen SQLite-Lebenszyklus bei und stellt keine Verbindung zu PostgreSQL her.

Während einer Backend-Übergabe prüft diese Phase lediglich die Schema-Kompatibilität; sie führt weder eine Bereitstellung noch eine Migration durch. Datenbank- oder Migrationsfehler stoppen den Startvorgang, bevor der residente Owner beansprucht oder Listener veröffentlicht werden, und bewahren die konkrete Ursache in der Boot-Diagnose. Bereiten Sie Schema-Änderungen vor, bevor Sie ein Backend ersetzen.

`omnitron up` startet einen losgelösten Daemon und gibt sowohl die Kindprozess- als auch die IPC-Event-Loop-Referenzen frei. Die CLI wird nach ihren Bereitschaftsprüfungen beendet, während der Daemon weiterläuft. Die stderr-Ausgabe beim Start wird an das vom Befehl gemeldete Boot-Protokoll angehängt, einschließlich Fehlern, die auftreten, bevor RPC verfügbar ist.

Die Nodes-API stellt `getNodeDaemonStatus`, `getNodeDaemonHealth` und `getNodeDaemonMetrics` für jeden registrierten Node bereit. Lokale Anfragen nutzen dieselben Live-Daemon-Reader wie die CLI; entfernte Anfragen nutzen das authentifizierte Mesh. `reachable: false` enthält den Fehlergrund und keine Antwort. Dies ist keine Gesundheitsbewertung, und bei einem entfernten Fehler wird niemals auf die Daten des lokalen Nodes zurückgegriffen.

### Herunterfahren während des Startvorgangs {#shutdown-during-startup}

Der Daemon registriert die Bereinigung, bevor Titan seine Signal-Handler installiert. Trifft `SIGTERM` oder `SIGINT` während des Startvorgangs ein, werden keine neuen Startphasen und aktivierten Stacks mehr begonnen. Die erste Shutdown-Aufgabe von Titan wartet auf den laufenden Startvorgang sowie auf jeden laufenden Start oder Neustart des Health-Monitors, bevor die Bereinigung deren Ressourcen schließt. Die bestehende Shutdown-Frist von Titan gilt weiterhin: Ein Vorgang, der nicht abgeschlossen werden kann, wird als Shutdown-Fehler gemeldet und nicht als erfolgreiche Bereinigung.

Ein unterbrochener Startvorgang meldet weder `daemon.started` noch die Bereitschaft eines Ersatz-Backends. Die Start-Diagnose bleibt ein Fehler, wenn während des anstehenden Herunterfahrens tatsächlich ein Vorgang fehlgeschlagen ist. Die Anwendungen eines residenten Owners laufen weiter, wenn nur dessen Backend beendet wird; ein explizites `omnitron down` fordert weiterhin das Herunterfahren der Anwendungen an. Die Überwachung der Event-Loop und der Reload-Signal-Handler werden zusammen mit dem Backend freigegeben.

## PID-Manager — `pid-manager.ts` {#pid-manager--pid-managerts}

Verwaltet die Daemon-Sperrdatei `~/.omnitron/daemon.pid`. Zuständigkeiten:

- **Übernahme (Acquire)** beim Start: Schreibt `process.pid` mit einem exklusiven Open-Aufruf in die Datei. Wenn die Datei existiert und die darin enthaltene PID noch aktiv ist, wird abgebrochen.
- **Signaturprüfung.** Die PID-Datei erfasst `${process.pid}\n${process.argv[1]}\n` (PID plus Pfad des Einstiegspunkt-Skripts, `PidManager.currentSignature()`). Bevor ein laufender Prozess signalisiert wird (`SIGTERM`/`SIGKILL`), überprüft `PidManager` dessen aktuelle OS-Prozesslebensdauer (`readProcessLifetime(pid)`), sodass niemals versehentlich eine wiederverwendete PID signalisiert wird.
- **Bedarfsgesteuerte Bereinigung verwaister Sperren.** `cleanupStale(socketPath)` prüft bei Bedarf Liveness und Socket-Erreichbarkeit (etwa während `omnitron up` und `awaitExit`) und beansprucht die Sperre erneut, falls der vorherige Inhaber abgestürzt ist, ohne sie freizugeben.
- **Freigabe (Release)** bei `SIGTERM` / `SIGINT` / normalem Beenden.

Wenn `omnitron up` „daemon already running“ meldet, ist dies die Prüfung, die ausgelöst wurde.

## State Store — `state-store.ts` {#state-store--state-storets}

Persistiert die Daemon-Absicht in einer **SQLite-gestützten** Schlüssel-Wert-Zeile (`DaemonStateStore`, `state_kv`-Schlüssel `orchestrator:persisted-state`), die am selben Ort wie die übrigen Zustandsspeicher des Daemons (PID-Sperre, Projekt-Registry, Node-Registry, Backup-Index) liegt. SQLite-Transaktionen im WAL-Modus beseitigen das Risiko unvollständiger Schreibvorgänge (Torn Writes), vor dem die frühere Kombination aus `fsync` und atomarer JSON-Umbenennung geschützt hat. Schreibvorgänge werden über eine interne Promise-Kette serialisiert, sodass unmittelbar aufeinanderfolgende `save()`-Aufrufe sich niemals überschneiden; Aufrufer nutzen eine synchrone API, während der eigentliche Schreibvorgang im Hintergrund abgewartet wird.

Jeder persistierte App-Eintrag erfasst `name`, `pid`, `status`, `mode` (`classic` | `bootstrap`), `startedAt`, `restarts` und `port`:

| Modus | Wann | Struktur |
| --- | --- | --- |
| `classic` | App wurde über den klassischen Launcher gestartet (einzelner Fork) | Eine PID + Status pro App |
| `bootstrap` | App wurde über den PM-Supervisor gestartet (pro Prozess) | PID + Status pro Prozess, übergeordnete App aggregiert |

**Legacy-Migration.** Beim ersten Start des SQLite-gestützten Codes wird eine eventuell noch vorhandene alte `~/.omnitron/state.json` einmalig eingelesen, in die SQLite-Zeile migriert und anschließend entfernt (Unlink). Danach erscheint die JSON-Datei nie wieder.

Der Zustand wird bei jedem Statusübergang (Start, Stopp, Absturz, Neustart) persistiert. Ein Absturz des Daemons selbst hinterlässt die Zeile in einem konsistenten Zustand – beim nächsten Start stellt der Daemon den Zustand wieder her und startet alle zuvor laufenden Anwendungen erneut.

### Dateiberechtigungen und SQLite-Sperren {#file-permissions-and-sqlite-locks}

Zustandsdaten, Wiederherstellungszertifikate und das Log-Journal verwenden auf POSIX-Systemen Verzeichnisse (`0700`) und Dateien (`0600`), auf die ausschließlich der Eigentümer Zugriff hat. Berechtigungsprüfungen für eine geöffnete SQLite-Datenbank untersuchen Metadaten, ohne einen weiteren Deskriptor zu öffnen oder zu schließen. Das Schließen eines beliebigen Deskriptors für denselben Inode kann die SQLite-Sperren des Prozesses aufheben – selbst dann, wenn der Deskriptor nur geöffnet wurde, um Berechtigungen einzuschränken ([Hinweise zu SQLite-Sperren](https://www.sqlite.org/howtocorrupt.html#_posix_advisory_locks_canceled_by_a_separate_thread_doing_close_)).

Falls bestehende Berechtigungen korrigiert werden müssen, führt Omnitron den No-Follow-Vorgang mit Eigentümerprüfung in einem separaten, kurzlebigen Node-Prozess aus und verifiziert das Ergebnis. Bereits private Datenbanken benötigen keinen Subprozess. Symbolische Links und zusätzliche Hardlinks werden abgelehnt. Ein gleichwertiger Schutz unter Windows hängt von OS-ACLs ab; POSIX-Modi begründen unter Windows keine Zugriffskontrolle.

Verwenden Sie für aktive Datenbanken die Online-Backup-API von SQLite. Kopieren, ersetzen oder entfernen Sie niemals die WAL-/SHM-Dateien einer aktiven Datenbank. Ein nur im Arbeitsspeicher gehaltener Wiederherstellungsstatus ist kein ausreichender Nachweis für eine Aktivierung: Schema-Übergänge erfordern ein aktuelles, dauerhaft lesbares Zertifikat, das das laufende Backend und den Owner identifiziert. `pnpm --filter @omnitron-dev/omnitron test:private-storage` prüft den prozessübergreifenden Schreiberausschluss, wiederholte Lesevorgänge, die Sichtbarkeit bestätigter Transaktionen (Committed Visibility) sowie Dateiberechtigungen gegen die kompilierte Runtime; der CI-Build führt diesen Test vor der Annahme von Änderungen aus.

## Daemon-Scheduler — `daemon-scheduler.ts` {#daemon-scheduler--daemon-schedulerts}

Eine kleine Gruppe periodischer Jobs, die bei `titan-scheduler` registriert und an den Lebenszyklus des Daemons gebunden sind. `registerDaemonJobs()` verknüpft:

| Job | Intervall | Hinweise |
| --- | --- | --- |
| `metrics-collection` | `monitoring.metrics.interval` (Standard: 5 s) | Fragt den App-Zustand ab und erfasst ihn über `titan-metrics` |
| `log-rotation` | 60 s | `LogManager.checkRotation` |
| `session-cleanup` | 5 min | Nur Master (erfordert den Auth-Dienst / PG) |
| `alert-evaluation` | `monitoring.healthCheck.interval` (Standard: 15 s) | Master und Slave (läuft sofort bei Aufnahme, danach im `healthCheckInterval`) |
| `fleet-heartbeat` | `monitoring.healthCheck.interval` (Standard: 15 s) | Nur Master (erfordert PG) |

Die reinen Master-Jobs werden in einem eigenständigen Single-Node-Setup übersprungen, in dem die Auth-, Alert- und Fleet-Dienste nicht verdrahtet sind.

## Daemon-Konfiguration {#daemon-configuration}

Die eigene Konfiguration des Daemons (nicht die Projekt- / Ecosystem-Konfiguration) liegt im
Objekt `DEFAULT_DAEMON_CONFIG` — die meisten Betreiber fassen sie nie
an. Werte:

| Feld                                 | Standardwert                                    |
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
| `secrets.path`                       | `~/.omnitron/secrets.enc` (Legacy-Importpfad)   |
| `healthMonitor.intervalMs`           | `60 000` (1/Min.)                               |
| `healthMonitor.concurrency`          | `20`                                            |
| `healthMonitor.offlineTimeoutMs`     | `90 000`                                        |
| `healthMonitor.startupTimeoutMs`     | `120 000`                                       |
| `healthMonitor.pingEnabled`          | `true` (`pingTimeout` `5 000`, `sshTimeout` `10 000`, `omnitronCheckTimeout` `15 000`) |
| `healthMonitor.retentionDays`        | `90` (Uptime-Verlauf)                           |
| `healthMonitor.uptimeIntervalMs`     | `86 400 000` (24 h pro Balkensegment)           |

Überschreiben Sie Werte über CLI-Flags bei `omnitron up` oder über die
Daemon-Konfigurationsdatei (erweitert — nicht Teil der Projekt-Ecosystem-Konfiguration).

### Console-Anfragelimits {#console-request-limits}

Der Daemon teilt sich einen gemeinsamen Netron-Limiter über HTTP und WebSocket. Konfigurieren Sie `requestRateLimit` in den Daemon-Einstellungen. Die Standardwerte betragen 3.000 Anfragen pro Client und 6.000 insgesamt pro 60-Sekunden-Zeitfenster. Ein Transportwechsel oder das Öffnen eines weiteren Tabs verbraucht dasselbe Kontingent. Die ältere Einstellung `httpRateLimit` deckt beide Listener ab. Wenn beide Einstellungen vorhanden sind, hat `requestRateLimit` Vorrang.

Das Console-Gateway überschreibt `X-Forwarded-For` und `X-Real-IP` bei HTTP und WebSocket. Mit dem Standardwert `trustProxy: false` teilen sich Clients hinter demselben Proxy das Kontingent seiner Socket-Adresse. Setzen Sie `trustProxy: true` nur dann, wenn der Zugriff auf die Upstream-Listener auf diesen vertrauenswürdigen Proxy beschränkt ist. Der lokale administrative Unix-Socket verfügt über eine eigene Betriebssystem-Zugriffsgrenze. [Netron-Anfragebudgets](../titan/netron/transports.md#share-a-request-budget-across-http-and-websocket)

## RPC-Oberfläche — `OmnitronDaemon`-Service {#rpc-surface--omnitrondaemon-service}

Der Daemon registriert `@Service({ name: 'OmnitronDaemon' })` auf dem
Netron-Bus. Verifiziert anhand von
[`src/daemon/daemon.rpc-service.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.45/apps/omnitron/src/daemon/daemon.rpc-service.ts).

Der Daemon prüft bei jeder Anfrage die folgenden Rollen.

| Rolle        | Mitglieder                           | Methoden                                                                |
| ------------ | ------------------------------------ | ----------------------------------------------------------------------- |
| Control-Plane-Lesezugriff | `viewer`, `operator`, `admin`, authentifizierte `service_role` | `list`, `getApp`, `status`, `getMetrics`, `getHealth`, `getLogs`, `inspect`, `inspectInstalledArtifacts`, `getDependencyGraph`, `getWatchStatus`, `inspectSourceWatch` |
| Control-Plane-Betrieb | `operator`, `admin`, authentifizierte `service_role` | `getEnv` (geschwärzte Werte), `attestApplicationOwner` |
| `operator`   | `operator`, `admin`                  | `startApp`, `startAll`, `stopApp`, `stopAll`, `restartApp`, `restartAfterChange`, `restartAll`, `reloadApp`, `scale`, `enableWatch`, `disableWatch`, `suspendSourceWatch`, `resumeSourceWatch` |
| `admin`      | nur `admin`                          | `shutdown`, `reloadConfig`, `setMetricsEnabled`, `exec`, `revealEnv` |
| anonym       | alle mit Socket-Zugriff              | `ping` (allowAnonymous) |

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
Es gibt das bestehende `ProcessInfoDto` zurück; lesen Sie `processes`, um die beobachteten
`instances` und unveränderten `declaredInstances` des ausgewählten Pools abzurufen. Die Größenänderung bleibt bis
zum Neustart bestehen und belässt die automatische Skalierung aktiviert. Der Owner setzt die konfigurierten
Grenzen des Pools durch und muss `processPoolResize@1` ankündigen; ein älterer Owner
lehnt die Anfrage vor einer Änderung ab. Diese optionale Fähigkeit verhindert kein Backend-Update,
solange der Owner unverändert bleibt.

`restartAfterChange` ist die automatische Quell-Aktualisierungsoperation, die vom SDK-Watch-Modus
verwendet wird. Übergeben Sie den kanonischen Anwendungsnamen, die Generation und die Deklarationsrevision,
die in `getWatchStatus()` beobachtet wurden. Der Execution Owner muss
`sourceRefresh@1` ankündigen; er lehnt veraltete Bindungen, deaktiviertes Watching und fixierte Release-Anwendungen
vor dem Neustart ab. Die Antwort ist die exakte
`SourceRefreshReceipt` des Owners: `{ process, source }`. `process` bestätigt eine neue Online-Generation;
`source` enthält dieselbe Generation mit `name`, `directory` und
`definitionRevision`. Eine spätere Bestandsabfrage darf nicht als Ersatz für diese
Bestätigung herangezogen werden. Ein erfolgreicher Build allein beweist noch nicht, dass eine Anwendung
ihn geladen hat. Anwendungs-Health-Probes bleiben von der Aktualisierungsquittung getrennt.

#### Inspektion (`viewer`) {#inspection-viewer}

| Methode                                                         | Rückgabewert                     |
| --------------------------------------------------------------- | -------------------------------- |
| `list()`                                                        | `ProcessInfoDto[]`               |
| `getApp({ name })`                                              | `ProcessInfoDto`                 |
| `status()`                                                      | `DaemonStatusDto`                |
| `getMetrics({ name? })`                                         | `AggregatedMetricsDto`           |
| `getHealth({ name? })`                                          | `AggregatedHealthDto` (Einträge pro App enthalten optionales `observedAt`) |
| `getLogs({ name?, lines? })`                                    | `LogEntryDto[]`                  |
| `inspect({ name })`                                             | `AppDiagnosticsDto`              |
| `inspectInstalledArtifacts({ names })`                          | Nachweis installierter Artefakte pro Anwendung |
| `getDependencyGraph({ name })`                                  | Graph-Objekt                     |
| `inspectSourceWatch({ name })` | Aktuelle Quellbeobachtung der Anwendung und letzte Owner-Quittung |
| `getWatchStatus()`                                              | `{ enabled, watching, apps: WatchedApplication[] }` |

#### Owner- und Umgebungsinspektion {#owner-and-environment-inspection}

`attestApplicationOwner({ owner: { id, pid, startedAt }, epoch })` gibt den
sauberen Build-Stempel des beobachteten Owners zurück. Der Node prüft sein aktives Controller-Lease.
Bei einem Legacy-Owner verifiziert er den überwachten Prozess und die versiegelte Runtime,
bevor er das Lease erneut prüft. Normales Status-Polling führt keinen Festplattenscan durch.
Siehe [Zulassung von Anwendungs-Releases](./releases.md#build-and-inspect).

`getEnv({ name })` gibt geschwärzte Umgebungsvariablen zurück. `revealEnv({ name })`
erfordert einen Administrator und gibt die Klartextwerte erst frei, nachdem die Audit-Datenbank
den Schreibvorgang bestätigt hat. Ein Node ohne Audit-Speicher kann weiterhin geschwärzte Werte zurückgeben.

#### Watch-Steuerung (`operator`) {#watch-control-operator}

| Methode                                                         | Rückgabewert                     |
| --------------------------------------------------------------- | -------------------------------- |
| `enableWatch({ apps? })`                                        | `{ watching: WatchedApplication[] }` |
| `suspendSourceWatch` | Pausiert die Beobachtung für eine Anwendung und gibt deren Quittung zurück |
| `resumeSourceWatch` | Stellt die durch diese Quittung identifizierte Registrierung wieder her |
| `disableWatch()`                                                | `{ success: boolean }`           |

#### Administration (`admin`) {#admin-admin}

| Methode                                                         | Rückgabewert                     |
| --------------------------------------------------------------- | -------------------------------- |
| `shutdown({ force? })`                                          | `{ success: boolean }`           |
| `reloadConfig()`                                                | `{ success: boolean }`           |
| `setMetricsEnabled({ name?, enabled })`                         | `{ success: boolean }`           |

#### Heartbeat (anonym) {#heartbeat-anonymous}

| Methode                                                         | Rückgabewert                     |
| --------------------------------------------------------------- | -------------------------------- |
| `ping()`                                                        | `{ uptime, version, pid }`       |

#### RPC-Infrastruktur (`admin`) {#rpc-plumbing-admin}

| Methode                                                         | Rückgabewert                     |
| --------------------------------------------------------------- | -------------------------------- |
| `exec({ name, service, method, args })`                         | `unknown` (alles, was die aufgerufene Methode zurückgibt) |

`exec` ist der Mechanismus, über den `omnitron exec api users findById u_42` geleitet
wird. Er ist **admin-geschützt** — das Aufrufen beliebiger Methoden einer
verwalteten App ist eine privilegierte Operation.

## Authentifizierungsablauf {#auth-flow}

Die Authentifizierung ist bewusst zwischen den Transportwegen aufgeteilt:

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

Der Auth-Bypass beim Unix-Socket ist **beabsichtigt**: Der Dateimodus `0o600`
bedeutet, dass nur die UID des Daemons ihn öffnen kann. Wenn das Betriebssystem Ihnen vertraut,
in den Socket zu schreiben, vertraut der Daemon der Anfrage. TCP und HTTP
erfordern immer ein JWT.

## Daemon-Client — `daemon-client.ts` {#daemon-client--daemon-clientts}

Die Operator-API stellt den typisierten lokalen Client über
`@omnitron-dev/omnitron/operations` bereit. Er verbindet sich mit dem Unix-Socket
des Daemon-Owners und besitzt dieselbe Berechtigung wie die lokale CLI. Belassen
Sie ihn auf dem Operator-Host und verwenden Sie ihn nicht in Browser-Code.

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

Lokale Clients und Fleet-TCP-Clients teilen sich das Connection-Lifetime-Handling.
Gleichzeitige Aufrufe teilen sich einen gemeinsamen Verbindungsversuch;
beibehaltene Service-Handles stellen nach einem Backend-Austausch die Verbindung
wieder her. Verbindungsaufbau, Erreichbarkeit und Abbau haben jeweils eigene
Zeitlimits. Geht eine laufende Antwort verloren, wird der Aufruf abgelehnt, ohne
ihn erneut auszuführen. `@omnitron-dev/omnitron/operations` exportiert außerdem
`LONG_REQUEST_TIMEOUT`, `assertExecutionCapabilities`, `PLATFORM_PROBE`,
`parsePlatformProbe`, `planProvisioning`, `summariseProvisioning`,
`compileCustomRoutes` und `verifyLocalAssets` (`LocalAssetProof`) für
Host-Automatisierung, die Verifizierung statischer Assets und
Capability-Prüfungen. Lesen Sie
[langlebige RPC-Clients](./backend-handoff.md#long-lived-rpc-clients), bevor Sie
ein Upgrade einer Anwendung durchführen, die einen Client über einen
Backend-Austausch hinweg beibehält.

## Automatischer Neustart und Backoff {#auto-restart-and-backoff}

Anwendungen erben die `supervision`-Einstellungen des Ökosystems. Überschreiben
Sie diese für eine einzelne App mit `apps[].restartPolicy`. Standardmäßig dürfen
innerhalb eines rollierenden 60-Sekunden-Fensters bis zu fünf automatische
Neustarts beginnen. Der erste erneute Versuch wartet 1 s. Spätere Versuche im
selben Zeitfenster verwenden einen exponentiellen Backoff von bis zu 30 s.
Setzen Sie `maxRestarts: 0` oder `enabled: false` in der Restart-Policy der App,
um automatische Wiederholungsversuche zu deaktivieren.

Wenn ein klassisches Skript seine Wiederholungsversuche aufbraucht und erneut
fehlschlägt, markiert der Owner es als `crashed`, gibt `app:escalated` aus und
wartet zehn Minuten, bevor er es mit einem frischen Budget erneut versucht. Bei
von Titan überwachten Kindprozessen beendet ein erschöpftes Budget die
automatische Wiederherstellung dieses Kindprozesses. Ein kritischer Ausfall
eines Kindprozesses eskaliert an dessen Supervisor.

Verwenden Sie `omnitron stop <app>` während des Backoffs oder der Abkühlphase,
um den ausstehenden Start abzubrechen. Die App bleibt gestoppt, bis ein neuer
Start angefordert wird. Wenn Sie bereit sind, führen Sie `omnitron start <app>`
aus. Verwenden Sie für einen gestoppten Stack `omnitron stack start <project> <stack>`,
um dessen Anwendungen gemeinsam wiederherzustellen.

## Fehlerszenarien {#failure-scenarios}

| Szenario                                  | Verhalten des Daemons                                             |
| ----------------------------------------- | ----------------------------------------------------------------- |
| Klassische App wird während eines angeforderten Stopps beendet | App als gestoppt markieren |
| Klassische App wird unerwartet beendet    | Beendigung protokollieren und konfigurierte Restart-Policy anwenden |
| Kindprozess hängt (kein Heartbeat)        | Health-Probe schlägt fehl; Neustart nach Ablauf der Grace-Period  |
| Daemon selbst stürzt ab                   | systemd / launchd startet neu; persistierter SQLite-Zustand wird wiederhergestellt |
| PID der Lock-Datei lebt, aber Daemon hängt | `omnitron kill` entfernt das Lock zwangsweise                    |
| Zwei `omnitron up`-Aufrufe konkurrieren   | Der zweite verliert das PID-Lock und beendet sich mit einem Fehler |
| Speicherfehler beim Persistieren des Zustands | Protokolliert auf Error-Ebene; In-Memory-Zustand läuft weiter; nächster Flush versucht es erneut |
| Datenträger voll                          | Zustandspersistierung und Logs schlagen ausdrücklich fehl         |
| Cluster-Partitionierung (cluster.enabled) | Der partitionierte Controller verliert seine PostgreSQL-Lease-Autorität und stuft sich zum Follower herab; Worker lehnen Operationen ohne Fencing oder mit veralteter Epoche ab (siehe [Cluster-Failover](./cluster.md#connectivity-loss-and-database-failover)) |

## Betriebshandbuch {#operating-runbook}

| Ziel                                  | Befehl                                           |
| ------------------------------------- | ------------------------------------------------ |
| Läuft der Daemon?                     | `omnitron ping`                                  |
| Was läuft gerade?                     | `omnitron status` / `omnitron --json status`     |
| Herunterfahren erzwingen              | `omnitron down` (geordnet) oder `omnitron kill` (erzwungen) |
| Geänderte Daemon-Start-Policy anwenden | Einen [Backend-Austausch](./backend-handoff.md) vorbereiten und prüfen oder einen Neustart planen |
| Lock-Inhaber anzeigen                 | `cat ~/.omnitron/daemon.pid`                     |
| Austausch-/Wiederherstellungszustand prüfen | `omnitron backend status`                  |

Löschen Sie `daemon-state.db` nicht, um einen Prozess zurückzusetzen: Die Datei
enthält Projekt- und Node-Registrierungen, den verschlüsselten Secrets-Vault
(`state_kv`), Ausführungsabsichten sowie den Backup-Index (eine eventuell
vorhandene Legacy-Datei `secrets.enc` wird beim ersten Laden in `daemon-state.db`
importiert und anschließend entfernt). Stellen Sie diese Speicher ausschließlich
aus einem verifizierten Backup mit einem geprüften Datenverlust- und
Rollback-Plan wieder her. Verwenden Sie für Prozessänderungen die regulären
Lebenszyklus-Befehle für Anwendungen und Stacks.

## Anti-Patterns {#anti-patterns}

- **Die Daemon-Status-DB von Hand bearbeiten.** Der persistierte Zustand liegt
  in einer SQLite-DB (`~/.omnitron/data/daemon-state.db`), nicht in einer
  manuell editierbaren JSON-Datei. Das Schema kann sich weiterentwickeln; wenn
  Sie direkt darin eingreifen, riskieren Sie einen fehlerhaften nächsten
  Neustart. Verwenden Sie stattdessen die CLI, um Zustandsänderungen
  vorzunehmen.
- **Zwei Daemons gegen dasselbe `~/.omnitron/` ausführen.** Sie konkurrieren
  um das Lock. Mehrere Daemons benötigen unterschiedliche Home-Verzeichnisse.
- **Den TCP-Port ohne JWT-Secret freigeben.** Jeder, der den Port erreicht,
  kann mindestens Daten einsehen und mit Standardrollen Operationen sowie
  Administrator-Aktionen ausführen. Konfigurieren Sie die Authentifizierung,
  bevor Sie Port `9700` öffnen.
- **`kill` als Routinebehandlung nutzen.** Ein Force-Kill überspringt das
  geordnete Herunterfahren — ausstehende Logs können verloren gehen und
  Kindprozesse werden unter Umständen an init umgehängt. Verwenden Sie zuerst
  `down`.
- **Die Lock-Datei entfernen, während der Daemon läuft.** Führt zu einem
  inkonsistenten Zustand, in dem anschließend zwei Daemons gleichzeitig starten
  können.

## Aktualisieren einer Source-Runtime {#updating-a-source-runtime}

Im gekoppelten Modus überwacht der Daemon die Anwendungsprozesse direkt. Sein
Austausch erfordert ein kontrolliertes Wartungsfenster. Ein residenter Owner
kann laufende Anwendungen über ein Backend-Update hinweg beibehalten. Prüfen Sie
den gemeldeten Ausführungsmodus, bevor Sie das
[Handoff-Verfahren](./backend-handoff.md) wählen.

1. Zeichnen Sie den aktiven Build, aktivierte Stacks, Anwendungszustände und
   Prozess-IDs auf Remote-Nodes auf. Sichern Sie die Daemon-Konfiguration, die
   Account-Datenbank, die Projekt-Registry, Runtime-Abhängigkeiten und die für
   ein Rollback benötigten Builds. Bewahren Sie persistente Datenvolumes und
   bestehende Experiment-Registrierungen auf.
2. Erstellen und validieren Sie die Zielrevision separat. Verwenden Sie die
   exakte `packageManager`-Version des Repositorys und testen Sie native
   Abhängigkeiten mit derselben Node-Programmdatei, die auch vom installierten
   Dienst verwendet wird. Halten Sie den Paketmanager in einem dauerhaften
   Pfad vor, der diesem Dienst zur Verfügung steht.
3. Entladen Sie den OS-Supervisor, bevor Sie einen überwachten Checkout
   ersetzen. Warten Sie, bis eigene Anwendungsprozesse beendet sind. Führen Sie
   bei sauberen Arbeitskopien ein Fast-Forward durch und installieren Sie aus
   den verifizierten Lockfiles; bewahren Sie andere Branches und lokale
   Konfigurationen auf.
4. Installieren Sie den Adapter jeder Source-Anwendung sowie Titan aus deren
   eingefrorenem Lockfile. Sie müssen auf genau ein physisches Titan-Paket
   auflösen. Der Daemon darf sein eigenes SDK verwenden. Prüfen Sie bei einem
   Upgrade einer älteren Installation die Capabilities des aktiven Owners.
   Veröffentlichte Deployments verwenden ihre gepinnten Framework-Artefakte.
5. Bauen Sie den Daemon und die Console aus derselben Revision und stellen Sie
   anschließend die OS-Überwachung wieder her. Prüfen Sie jeden aktivierten
   Stack und seine Kindprozesse anhand der gespeicherten Baseline. Ein
   antwortender Daemon bedeutet noch nicht, dass seine Anwendungen den Start
   abgeschlossen haben.
6. Laden Sie die Console neu und überprüfen Sie die
   [Zugriffskontrollen](./access.md), die
   [SSH-Host-Identität und Sitzungen](./terminal.md), den Zustand der
   Anwendungen sowie die Audit-Einträge. Bestätigen Sie bei einem lokalen
   Upgrade, dass Remote-Node-Prozesse unverändert bleiben.

Halten Sie unveränderliche Experiment-Manifeste intakt, wenn ihre
aufgezeichneten Paketbäume nicht verfügbar sind. Stellen Sie die ursprüngliche
Umgebung wieder her oder legen Sie ein separat registriertes Experiment an; eine
Änderung alter Hashes würde die Reproduzierbarkeit ungültig machen.


### Execution-Handoff: Architekturgrenze {#execution-handoff-architecture-boundary}

Im gekoppelten Modus besitzt der Control-Daemon die Titan-PM-Supervisoren,
Fork-IPC-Kanäle, Worker-Threads und das Anwendungs-Routing. Fork-Worker werden
beendet, sobald die Verbindung zum Elternprozess abreißt; der
Parent-Death-Watchdog und der Cold-Start-Janitor setzen diese Eigentümerschaft
durch. Ein bloßes Deaktivieren von `stopAll` oder das Wiederverwenden von PIDs
würde entweder In-Process-Worker verlieren oder unverwaltete Prozesse erzeugen.

Im residenten Modus verwendet ein separat überwachter Execution-Owner Titan PM,
um Anwendungsprozesse, Threads, Restart-Policies, Log-Erfassung, Metriken und die
Child-Registry über Backend-Austausche hinweg zu verwalten. Omnitron behält die
Projekt-Orchestrierung sowie RBAC und kommuniziert über authentifiziertes,
lokales Netron-RPC. Bevor sich ein Controller verbinden kann, müssen ein
privater Socket und eine persistente Host-Identität verifiziert werden; die bloße
Existenz einer PID ist kein Identitätsnachweis.

Die Übertragung der Eigentümerschaft erfordert eine monoton steigende
Fencing-Epoche und genau einen aktiven Writer. Bereiten Sie den neuen
Controller vor, gleichen Sie dessen Soll-Konfiguration mit der tatsächlichen
Registry des Hosts ab und übertragen Sie anschließend das Writer-Lease atomar.
Befehle tragen die Epoche sowie die Operations-Identität; der Host lehnt alte
Writer ab und dedupliziert Wiederholungsversuche. Bei einem Controller-Ausfall
bleiben bestehende Aufgaben weiterhin überwacht, während neue Mutationen
ausgesetzt werden, bis Autorisierung und Eigentümerschaft verifiziert werden
können. Die Telemetrie verfügt über einen begrenzten, überwachbaren Puffer und
setzt die Übertragung mit Bestätigungen fort, statt Daten stillschweigend zu
verlieren.

Verwenden Sie das [Backend-Handoff-Verfahren](./backend-handoff.md), um
Capabilities zu prüfen, den Kandidaten vorzubereiten, Controller umzuschalten
und das Rollback zu verifizieren. Die Migration bestehender gekoppelter Worker
erfordert einen kontrollierten Neustart; nur Worker, die bereits dem
Execution-Host gehören, können spätere Updates des Control-Daemons überdauern.
Unveränderliche Anwendungs-Runtimes und Experiment-Registrierungen müssen von
Controller-Upgrades getrennt bleiben.

## Siehe auch {#see-also}

- [Architektur](./architecture.md) — wo sich der Daemon in das Gesamtbild einfügt
- [Orchestrator](./orchestrator.md) — an wen der Daemon Apps übergibt
- [Services-Referenz](./services-reference.md) — alle 35 Daemon-RPC-Services (36 einschließlich des importierten `Health`, plus Host-lokalem `OmnitronPreservedDataOwner`)
- [CLI](./cli.md) — jeder Befehl, der mit diesem Daemon kommuniziert
