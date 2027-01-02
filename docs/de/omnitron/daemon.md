---
sidebar_position: 4
id: "de/omnitron/daemon"
slug: "/de/docs/omnitron/daemon"
title: "Daemon-Prozess"
description: "Der langlebige Supervisor – Lebenszyklus, Zustand und RPC-Schnittstelle."
locale: "de"
canonicalId: "omnitron/daemon"
canonicalSha256: "760cb12c992f2e35"
---

# Daemon-Prozess {#daemon}

Das Backend bedient die CLI, die Console und das Mesh. Im standardmäßigen gekoppelten Modus besitzt es außerdem die Anwendungsprozesse. Die optionale residente Ausführung hält diese Prozesse in einem separaten Owner, sodass das Backend ersetzt werden kann, ohne sie neu zu starten. Weitere Informationen zum initialen Wartungsfenster, den unterstützten Umgebungen, der Artefaktvalidierung und der Wiederherstellung finden Sie unter [Backend-Ersetzung](./backend-handoff.md).

Der unten beschriebene Lebenszyklus gilt für den gekoppelten Modus. Im residenten Modus bleibt der Owner beim Beenden des Backends erhalten; ein expliziter Shutdown stoppt die Anwendungen dennoch.

Verifiziert anhand von `src/daemon/`:

:::filetree{title="daemon/"}
- `daemon.ts` — Haupt-Daemon-Klasse
- `daemon.rpc-service.ts` — Netron-zugewandter Service
- `daemon.module.ts` — Titan-Modulverdrahtung
- `daemon-client.ts` — Typisierter RPC-Client (verwendet von der CLI)
- `daemon-entry.ts` — Eigenständiger Einstiegspunkt
- `daemon-scheduler.ts` — Periodischer Task-Scheduler
- `pid-manager.ts` — PID-Dateisperre + Liveness-Sweep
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

Ein Master bereitet seine Control-Plane-Datenbank vor, bevor Titan Provider eager initialisiert. Vordergrund-CLI, losgelöste CLI und native Supervision teilen sich diesen Pfad. Eine konfigurierte `OMNITRON_DATABASE_URL` verwendet die angegebene Datenbank, ohne einen lokalen PostgreSQL-Container zu erstellen. `--no-infra` überspringt die Docker-Bereitstellung, initialisiert aber dennoch das Master-Schema über den gemeinsamen Kysera-Migrations-Runner. Ein Slave behält seinen SQLite-Lebenszyklus bei und verbindet sich nicht mit PostgreSQL.

Während der Backend-Übergabe überprüft diese Phase lediglich die Schemakompatibilität; es findet keine Bereitstellung oder Migration statt. Datenbank- oder Migrationsfehler stoppen den Startvorgang, bevor der residente Owner beansprucht oder Listener veröffentlicht werden, und bewahren die konkrete Ursache in der Boot-Diagnose auf. Bereiten Sie Schemaänderungen vor, bevor Sie ein Backend ersetzen.

`omnitron up` startet einen losgelösten Daemon und gibt sowohl die Kindprozess- als auch die IPC-Event-Loop-Referenzen frei. Die CLI beendet sich nach ihren Bereitschaftsprüfungen, während der Daemon weiterläuft. Die Standardfehlerausgabe des Startvorgangs wird an das vom Befehl gemeldete Boot-Log angehängt, einschließlich Fehlern, bevor RPC verfügbar ist.

Die Nodes-API stellt `getNodeDaemonStatus`, `getNodeDaemonHealth` und `getNodeDaemonMetrics` für jeden registrierten Node bereit. Lokale Anfragen verwenden dieselben Live-Daemon-Reader wie die CLI; Remote-Anfragen nutzen das authentifizierte Mesh. `reachable: false` enthält den Fehlergrund und keine Antwort. Dies ist kein Health-Urteil, und ein Remote-Fehler fällt niemals auf die Daten des lokalen Nodes zurück.

### Shutdown während des Startvorgangs {#shutdown-during-startup}

Der Daemon registriert die Bereinigung, bevor Titan seine Signal-Handler installiert. Wenn während des Startvorgangs `SIGTERM` oder `SIGINT` eintrifft, beginnt er keine neuen Startphasen und aktivierten Stacks mehr. Die erste Shutdown-Aufgabe von Titan wartet auf die aktuelle Startoperation sowie auf jeden laufenden Health-Monitor-Spawn oder -Neustart, bevor die Bereinigung deren Ressourcen schließt. Die bestehende Titan-Shutdown-Frist gilt weiterhin: Eine Operation, die nicht abgeschlossen werden kann, wird als Shutdown-Fehler gemeldet, nicht als erfolgreiche Bereinigung.

Ein unterbrochener Startvorgang kündigt weder `daemon.started` noch die Bereitschaft eines Ersatz-Backends an. Die Startdiagnose bleibt ein Fehler, wenn während eines ausstehenden Shutdowns tatsächlich eine Operation fehlgeschlagen ist. Die Anwendungen eines residenten Owners laufen weiter, wenn nur sein Backend beendet wird; ein explizites `omnitron down` fordert weiterhin das Herunterfahren der Anwendungen an. Die Event-Loop-Überwachung und der Reload-Signal-Handler werden zusammen mit dem Backend freigegeben.

## PID-Manager — `pid-manager.ts` {#pid-manager--pid-managerts}

Verwaltet die Daemon-Sperrdatei `~/.omnitron/daemon.pid`. Zuständigkeiten:

- **Belegung (Acquire)** beim Booten: Schreibt `process.pid` mit einem exklusiven Open-Aufruf in die Datei. Wenn die Datei existiert und die darin enthaltene PID noch aktiv ist, wird abgebrochen.
- **Signaturprüfung.** Die PID-Datei speichert `${process.pid}\n${process.argv[1]}\n` (PID plus Pfad des Einstiegspunkt-Skripts, `PidManager.currentSignature()`). Vor dem Signalisieren eines laufenden Prozesses (`SIGTERM`/`SIGKILL`) überprüft `PidManager` dessen Live-OS-Prozesslebensdauer (`readProcessLifetime(pid)`), sodass eine wiederverwendete PID niemals versehentlich signalisiert wird.
- **Bedarfsweise Bereinigung verwaister Sperren.** `cleanupStale(socketPath)` prüft bei Bedarf die Aktivität und Socket-Erreichbarkeit (wie etwa während `omnitron up` und `awaitExit`) und fordert die Sperre zurück, falls der vorherige Inhaber abgestürzt ist, ohne sie freizugeben.
- **Freigabe (Release)** bei `SIGTERM` / `SIGINT` / normalem Beenden.

Wenn `omnitron up` „daemon already running“ meldet, ist dies die Prüfung, die ausgelöst wurde.

## State Store — `state-store.ts` {#state-store--state-storets}

Persistiert die Daemon-Absicht in einer **SQLite-gestützten** Schlüssel/Wert-Zeile (`DaemonStateStore`, `state_kv`-Schlüssel `orchestrator:persisted-state`), die zusammen mit den anderen Zustandsflächen des Daemons (PID-Sperre, Projektregister, Node-Register, Backup-Index) abgelegt ist. SQLite-Transaktionen im WAL-Modus beseitigen das Risiko unvollständiger Schreibvorgänge, vor dem das frühere JSON-Verfahren mit `fsync` + atomarem Umbenennen schützte. Schreibvorgänge werden über eine interne Promise-Kette serialisiert, sodass aufeinanderfolgende `save()`-Aufrufe niemals überlappen; Aufrufer verwenden eine synchrone API, und der eigentliche Schreibvorgang wird im Hintergrund abgewartet.

Jeder persistierte App-Eintrag speichert `name`, `pid`, `status`, `mode` (`classic` | `bootstrap`), `startedAt`, `restarts` und `port`:

| Modus       | Wann                                                             | Layout                                                      |
| ----------- | ---------------------------------------------------------------- | ----------------------------------------------------------- |
| `classic`   | App wurde über den klassischen Launcher gestartet (einzelner Fork) | Eine PID + Status pro App                                 |
| `bootstrap` | App wurde über den PM-Supervisor gestartet (pro Prozess)         | PID + Status pro Prozess, übergeordnete App aggregiert      |

**Legacy-Migration.** Beim ersten Booten des SQLite-gestützten Codes wird eine eventuell vorhandene alte `~/.omnitron/state.json` einmalig eingelesen, in die SQLite-Zeile migriert und entfernt. Danach erscheint die JSON-Datei nie wieder.

Der Zustand wird bei jedem Statusübergang (Start, Stopp, Absturz, Neustart) persistiert. Ein Absturz des Daemons selbst hinterlässt die Zeile in einem konsistenten Zustand — beim nächsten Booten rehydriert der Daemon und startet alles neu, was zuvor lief.

### Dateiberechtigungen und SQLite-Sperren {#file-permissions-and-sqlite-locks}

Zustand, Wiederherstellungszertifikate und das Log-Journal verwenden auf POSIX-Systemen Verzeichnisse (`0700`) und Dateien (`0600`), auf die nur der Eigentümer Zugriff hat. Berechtigungsprüfungen an einer geöffneten SQLite-Datenbank untersuchen Metadaten, ohne einen weiteren Deskriptor zu öffnen oder zu schließen. Das Schließen eines beliebigen Deskriptors für denselben Inode kann die SQLite-Sperren des Prozesses aufheben – auch dann, wenn der Deskriptor nur geöffnet wurde, um Berechtigungen zu verschärfen ([SQLite-Sperrrichtlinien](https://www.sqlite.org/howtocorrupt.html#_posix_advisory_locks_canceled_by_a_separate_thread_doing_close_)).

Wenn bestehende Berechtigungen repariert werden müssen, führt Omnitron die No-Follow-, Eigentümer-geprüfte Operation in einem separaten, kurzlebigen Node-Prozess aus und verifiziert das Ergebnis. Bereits private Datenbanken benötigen keinen Subprozess. Symbolische Links und zusätzliche Hardlinks werden abgelehnt. Ein entsprechender Schutz unter Windows hängt von OS-ACLs ab; POSIX-Modi stellen keine Windows-Zugriffskontrolle her.

Verwenden Sie die Online-Backup-API von SQLite für aktive Datenbanken. Kopieren, ersetzen oder entfernen Sie niemals die WAL-/SHM-Dateien einer aktiven Datenbank. Ein im Arbeitsspeicher gehaltener Wiederherstellungsstatus ist kein ausreichender Nachweis für die Aktivierung: Schemaübergänge erfordern ein aktuelles, dauerhaft lesbares Zertifikat, das das laufende Backend und den Owner identifiziert. `pnpm --filter @omnitron-dev/omnitron test:private-storage` prüft den prozessübergreifenden Schreiberausschluss, wiederholte Leser, Sichtbarkeit nach Commit und Dateiberechtigungen gegen die kompilierte Runtime; der CI-Build führt diesen Test vor der Annahme von Änderungen aus. Vertrauenswürdige Batch-Scheduler, die [`openStorageJournal`](./infrastructure.md#trusted-storage-jobs) verwenden, wenden dieselben `0700`/`0600`-Single-Link-Invarianten sowie den SQLite-Defensive-Modus (`enableDefensive`) an.

## Daemon-Scheduler — `daemon-scheduler.ts` {#daemon-scheduler--daemon-schedulerts}

Eine kleine Gruppe periodischer Jobs, die bei `titan-scheduler` registriert und an den Lebenszyklus des Daemons gebunden sind. `registerDaemonJobs()` verdrahtet:

| Job                  | Taktung                                             | Hinweise                                                                                                                                                     |
| -------------------- | --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `metrics-collection` | `monitoring.metrics.interval` (Standard: 5 s)       | Fragt App-Zustand ab, zeichnet über `titan-metrics` auf (auf verwalteten Mastern mit virtuellen `storageRoots`, gesteuert durch [`ControllerMetricsStorage`](./observability.md#virtual-host-reserve-protection)) |
| `log-rotation`       | 60 s                                                | `LogManager.checkRotation`                                                                                                                                   |
| `session-cleanup`    | 5 min                                               | Nur Master (erfordert den Auth-Service / PG)                                                                                                                 |
| `alert-evaluation`   | `monitoring.healthCheck.interval` (Standard: 15 s)  | Master und Slave (läuft sofort bei Aufnahme, danach im `healthCheckInterval`)                                                                                |
| `fleet-heartbeat`    | `monitoring.healthCheck.interval` (Standard: 15 s)  | Nur Master (erfordert PG)                                                                                                                                    |

Die reinen Master-Jobs werden in einem eigenständigen Single-Node-Setup übersprungen, in dem die Auth- / Alert- / Fleet-Services nicht verdrahtet sind.

## Daemon-Konfiguration {#daemon-configuration}

Die eigene Konfiguration des Daemons (nicht die Projekt-/Ökosystem-Konfiguration) befindet sich im Objekt `DEFAULT_DAEMON_CONFIG` – die meisten Operatoren fassen sie nie an. Werte:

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
| `cluster.discovery`                  | `postgres`                                      |
| `cluster.clusterId`                  | `'default'`                                     |
| `cluster.leaseTtlMs`                 | `15 000 ms`                                     |
| `cluster.heartbeatInterval`          | `2 000 ms`                                      |
| `secrets.provider`                   | `file` (Live-Vault in SQLite `daemon-state.db`) |
| `secrets.path`                       | `~/.omnitron/secrets.enc` (Legacy-Importpfad)   |
| `healthMonitor.intervalMs`           | `60 000` (1/min)                                |
| `healthMonitor.concurrency`          | `20`                                            |
| `healthMonitor.offlineTimeoutMs`     | `90 000`                                        |
| `healthMonitor.startupTimeoutMs`     | `120 000`                                       |
| `healthMonitor.pingEnabled`          | `true` (`pingTimeout` `5 000`, `sshTimeout` `10 000`, `omnitronCheckTimeout` `15 000`) |
| `healthMonitor.retentionDays`        | `90` (Uptime-Verlauf)                           |
| `healthMonitor.uptimeIntervalMs`     | `86 400 000` (24 h pro Balkensegment)           |

Überschreiben Sie diese über CLI-Flags bei `omnitron up` oder über die Daemon-Konfigurationsdatei (fortgeschritten – nicht Teil der Projekt-Ökosystem-Konfiguration).

### Anfrage-Limits der Console {#console-request-limits}

Der Daemon teilt sich einen gemeinsamen Netron-Limiter für HTTP und WebSocket. Konfigurieren Sie `requestRateLimit` in den Daemon-Einstellungen. Die Standardwerte betragen 3.000 Anfragen pro Client und 6.000 insgesamt pro 60-Sekunden-Fenster. Ein Wechsel des Transports oder das Öffnen eines weiteren Tabs beansprucht dasselbe Kontingent. Die veraltete Einstellung `httpRateLimit` gilt für beide Listener. Sind beide Einstellungen vorhanden, hat `requestRateLimit` Vorrang.

Das Console-Gateway überschreibt `X-Forwarded-For` und `X-Real-IP` bei HTTP und WebSocket. Mit dem Standardwert `trustProxy: false` teilen sich Clients hinter demselben Proxy das Kontingent seiner Socket-Adresse. Setzen Sie `trustProxy: true` nur dann, wenn der Zugriff auf die Upstream-Listener auf diesen vertrauenswürdigen Proxy beschränkt ist. Der lokale administrative Unix-Socket besitzt eine eigene Zugriffsgrenze auf Betriebssystemebene. [Netron-Anfragebudgets](../titan/netron/transports.md#share-a-request-budget-across-http-and-websocket)

## RPC-Schnittstelle – Service `OmnitronDaemon` {#rpc-surface--omnitrondaemon-service}

Der Daemon registriert `@Service({ name: 'OmnitronDaemon' })` auf dem Netron-Bus. Verifiziert anhand von [`src/daemon/daemon.rpc-service.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/src/daemon/daemon.rpc-service.ts).

Der Daemon prüft bei jeder Anfrage die folgenden Rollen.

| Rolle                    | Mitglieder                                                   | Methoden                                                                 |
| ------------------------ | ------------------------------------------------------------ | ------------------------------------------------------------------------ |
| Control-Plane-Lesezugriff | `viewer`, `operator`, `admin`, authentifizierte `service_role` | `list`, `getApp`, `status`, `getMetrics`, `getHealth`, `getLogs`, `inspect`, `inspectInstalledArtifacts`, `getDependencyGraph`, `getWatchStatus`, `inspectSourceWatch` |
| Control-Plane-Betrieb    | `operator`, `admin`, authentifizierte `service_role`         | `getEnv` (geschwärzte Werte), `attestApplicationOwner`                   |
| `operator`               | `operator`, `admin`                                          | `startApp`, `startAll`, `stopApp`, `stopAll`, `restartApp`, `restartAfterChange`, `restartAll`, `reloadApp`, `scale`, `enableWatch`, `disableWatch`, `suspendSourceWatch`, `resumeSourceWatch` |
| `admin`                  | nur `admin`                                                  | `shutdown`, `reloadConfig`, `setMetricsEnabled`, `exec`, `revealEnv`     |
| anonym                   | alle mit Socket-Zugriff                                      | `ping` (allowAnonymous)                                                  |

### Methoden nach Verwendungszweck {#methods-by-intent}

#### App-Lebenszyklus (`operator`) {#app-lifecycle-operator}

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
| `scale({ name, process, instances })`                           | `ProcessInfoDto`                 |

`scale` erfordert einen explizit deklarierten Pool-Prozess und eine positive sichere Ganzzahl (Safe Integer). Es gibt das bestehende `ProcessInfoDto` zurück; lesen Sie `processes` aus, um die beobachteten `instances` und unveränderten `declaredInstances` des ausgewählten Pools zu erhalten. Die Größenänderung bleibt bis zum Neustart wirksam und lässt die automatische Skalierung aktiviert. Der Owner setzt die konfigurierten Grenzen des Pools durch und muss `processPoolResize@1` ankündigen; ein älterer Owner lehnt die Anfrage vor einer Änderung ab. Diese optionale Fähigkeit verhindert kein Backend-Update, wenn der Owner unverändert bleibt.

`restartAfterChange` ist die automatische Quellcode-Aktualisierungsoperation, die vom SDK-Watch-Modus verwendet wird. Geben Sie den kanonischen Anwendungsnamen, die Generation und die Deklarationsrevision an, die in `getWatchStatus()` beobachtet wurden. Der Execution-Owner muss `sourceRefresh@1` ankündigen; er lehnt veraltete Bindungen, deaktiviertes Watching und gepinnte Release-Anwendungen vor einem Neustart ab. Die Antwort ist der exakte `SourceRefreshReceipt` des Owners: `{ process, source }`. `process` bestätigt eine neue Online-Generation; `source` enthält dieselbe Generation mit ihrem `name`, `directory` und `definitionRevision`. Ein späteres Auslesen des Inventars darf diese Bestätigung nicht ersetzen. Ein erfolgreicher Build allein beweist nicht, dass eine Anwendung ihn geladen hat. Health-Probes der Anwendung bleiben vom Refresh-Receipt getrennt.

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
| `inspectSourceWatch({ name })`                                  | Die aktuelle Quellcode-Beobachtung der Anwendung und das letzte Owner-Receipt |
| `getWatchStatus()`                                              | `{ enabled, watching, apps: WatchedApplication[] }` |

#### Owner- und Umgebungsinspektion {#owner-and-environment-inspection}

`attestApplicationOwner({ owner: { id, pid, startedAt }, epoch })` gibt den sauberen Build-Stempel des beobachteten Owners zurück. Der Node prüft sein aktives Controller-Lease. Bei einem Legacy-Owner verifiziert er den überwachten Prozess und die versiegelte Runtime, bevor er das Lease erneut prüft. Normales Status-Polling führt keinen Festplatten-Scan durch. Siehe [Zulassung von Anwendungs-Releases](./releases.md#build-and-inspect).

`getEnv({ name })` gibt geschwärzte Umgebungswerte zurück. `revealEnv({ name })` erfordert einen Administrator und gibt die Klartextwerte erst frei, nachdem die Audit-Datenbank den Schreibvorgang bestätigt hat. Ein Node ohne Audit-Speicher kann weiterhin geschwärzte Werte zurückgeben.

#### Watch-Steuerung (`operator`) {#watch-control-operator}

| Methode                                                         | Rückgabewert                     |
| --------------------------------------------------------------- | -------------------------------- |
| `enableWatch({ apps? })`                                        | `{ watching: WatchedApplication[] }` |
| `suspendSourceWatch`                                            | Pausiert die Beobachtung für eine Anwendung und gibt deren Receipt zurück |
| `resumeSourceWatch`                                             | Stellt die durch dieses Receipt identifizierte Registrierung wieder her |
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

#### RPC-Grundlagen (`admin`) {#rpc-plumbing-admin}

| Methode                                                         | Rückgabewert                     |
| --------------------------------------------------------------- | -------------------------------- |
| `exec({ name, service, method, args })`                         | `unknown` (was immer die aufgerufene Methode zurückgibt) |

`exec` ist das, worüber `omnitron exec api users findById u_42` geleitet wird. Der Aufruf ist **auf Admins beschränkt** – das Ausführen beliebiger Methoden auf einer verwalteten App ist eine privilegierte Operation.

## Auth-Flow {#auth-flow}

Die Authentifizierung ist bewusst zwischen den Transports aufgeteilt:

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

Die Umgehung der Authentifizierung beim Unix-Socket ist **beabsichtigt**: Der Dateimodus `0o600` bedeutet, dass nur die UID des Daemons ihn öffnen kann. Wenn das Betriebssystem Ihnen vertraut, in den Socket zu schreiben, vertraut der Daemon der Anfrage. TCP und HTTP erfordern immer ein JWT.

## Daemon-Client — `daemon-client.ts` {#daemon-client--daemon-clientts}

Die Operator-API stellt den typisierten lokalen Client über `@omnitron-dev/omnitron/operations` bereit. Er verbindet sich mit dem Unix-Socket des Daemon-Owners und besitzt dieselben Berechtigungen wie die lokale CLI. Belassen Sie ihn auf dem Operator-Host und verwenden Sie ihn nicht im Browser-Code.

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

Lokale und Flotten-TCP-Clients teilen sich die Verwaltung der Verbindungslebensdauer. Gleichzeitige Aufrufe teilen sich einen gemeinsamen Verbindungsversuch; beibehaltene Service-Handles stellen die Verbindung nach einem Backend-Austausch wieder her. Verbindungsaufbau, Erreichbarkeit und Abbau haben separate Grenzwerte. Eine verlorene Antwort während eines laufenden Aufrufs (In-Flight-Reply) lehnt den Aufruf ab, ohne ihn erneut abzuspielen.
`@omnitron-dev/omnitron/operations` exportiert außerdem `LONG_REQUEST_TIMEOUT`, `assertExecutionCapabilities`, `PLATFORM_PROBE`, `parsePlatformProbe`, `planProvisioning`, `summariseProvisioning`, `compileCustomRoutes` und `verifyLocalAssets` (`LocalAssetProof`) für die Host-Automatisierung, die Überprüfung statischer Assets und Capability-Checks. Lesen Sie [langlebige RPC-Clients](./backend-handoff.md#long-lived-rpc-clients), bevor Sie ein Upgrade für eine Anwendung durchführen, die einen Client über Backend-Austausche hinweg beibehält.

## Automatischer Neustart und Backoff {#auto-restart-and-backoff}

Anwendungen erben die `supervision`-Einstellungen des Ökosystems. Überschreiben Sie diese für eine einzelne App mit `apps[].restartPolicy`. Standardmäßig dürfen bis zu fünf automatische Neustarts in einem rollierenden 60-Sekunden-Fenster beginnen. Der erste Wiederholungsversuch wartet 1 s. Spätere Versuche im selben Fenster verwenden einen exponentiellen Backoff von bis zu 30 s.
Setzen Sie `maxRestarts: 0` oder `enabled: false` in der Restart-Policy der App, um automatische Wiederholungsversuche zu deaktivieren.

Wenn ein klassisches Skript seine Wiederholungsversuche aufbraucht und erneut fehlschlägt, markiert der Owner es als `crashed`, emittiert `app:escalated` und wartet zehn Minuten, bevor er es mit einem frischen Budget erneut versucht. Bei von Titan überwachten Child-Prozessen beendet ein erschöpftes Budget die automatische Wiederherstellung dieses Child-Prozesses. Ein kritischer Ausfall eines Child-Prozesses eskaliert an dessen Supervisor.

Verwenden Sie `omnitron stop <app>` während des Backoffs oder der Abkühlphase, um den ausstehenden Start abzubrechen. Die App bleibt gestoppt, bis ein neuer Start angefordert wird. Wenn Sie bereit sind, führen Sie `omnitron start <app>` aus. Für einen gestoppten Stack verwenden Sie `omnitron stack start <project> <stack>`, um dessen Anwendungen gemeinsam wiederherzustellen.

## Fehlerszenarien {#failure-scenarios}

| Szenario | Was der Daemon tut |
| ----------------------------------------- | ----------------------------------------------------------------- |
| Klassische App beendet sich während eines angeforderten Stopps | Die App als gestoppt markieren |
| Klassische App beendet sich unerwartet | Den Exit protokollieren und die konfigurierte Restart-Policy anwenden |
| Child-Prozess hängt (kein Heartbeat) | Health-Probe schlägt fehl; Neustart nach Ablauf der Grace Period |
| Daemon selbst stürzt ab | systemd / launchd startet neu; persistierter SQLite-Zustand wird rehydriert |
| PID in der Lock-Datei lebt, aber Daemon hängt | `omnitron kill` entfernt das Lock zwangsweise |
| Zwei `omnitron up` konkurrieren | Der zweite verliert das PID-Lock und beendet sich mit einem Fehler |
| Speicherfehler beim Persistieren des Zustands | Protokolliert auf Error-Level; In-Memory-Zustand läuft weiter; nächster Flush versucht es erneut |
| Festplatte voll | Zustandspersistierung und Logs schlagen deutlich sichtbar fehl |
| Cluster-Partitionierung (cluster.enabled) | Partitionierter Controller verliert seine PostgreSQL-Lease-Autorität und stuft sich zum Follower herab; Worker lehnen nicht gefencte Operationen oder Operationen mit veralteter Epoche ab (siehe [Cluster-Failover](./cluster.md#connectivity-loss-and-database-failover)) |

## Betriebs-Runbook {#operating-runbook}

| Ziel | Befehl |
| ------------------------------------- | ------------------------------------------------ |
| Läuft der Daemon? | `omnitron ping` |
| Was läuft gerade? | `omnitron status` / `omnitron --json status` |
| Herunterfahren erzwingen | `omnitron down` (graceful) oder `omnitron kill` (erzwungen) |
| Geänderte Daemon-Startrichtlinie anwenden | Einen [Backend-Austausch](./backend-handoff.md) vorbereiten und prüfen oder einen Neustart einplanen |
| Lock-Inhaber anzeigen | `cat ~/.omnitron/daemon.pid` |
| Austausch-/Wiederherstellungszustand prüfen | `omnitron backend status` |

Löschen Sie `daemon-state.db` nicht, um einen Prozess zurückzusetzen: Die Datei enthält Projekt- und Node-Registrierungen, den verschlüsselten Secrets-Vault (`state_kv`), die Ausführungsabsicht (Execution Intent) sowie den Backup-Index (eine eventuell vorhandene Legacy-Datei `secrets.enc` wird beim ersten Laden in `daemon-state.db` importiert und anschließend entfernt). Stellen Sie diese Speicher nur aus einem verifizierten Backup mit einem geprüften Datenverlust- und Rollback-Plan wieder her. Verwenden Sie für Prozessänderungen die regulären Lebenszyklusbefehle für Anwendungen und Stacks.

## Anti-Patterns {#anti-patterns}

- **Die Daemon-Zustandsdatenbank manuell bearbeiten.** Der persistierte Zustand liegt in einer SQLite-DB (`~/.omnitron/data/daemon-state.db`), nicht in einer manuell editierbaren JSON-Datei. Das Schema kann sich weiterentwickeln; wenn Sie direkt darin eingreifen, riskieren Sie einen fehlerhaften nächsten Neustart. Nutzen Sie stattdessen die CLI, um Zustandsänderungen vorzunehmen.
- **Zwei Daemons gegen dasselbe `~/.omnitron/` ausführen.** Sie konkurrieren um das Lock. Mehrere Daemons benötigen unterschiedliche Home-Verzeichnisse.
- **Den TCP-Port ohne JWT-Secret freigeben.** Jeder, der den Port erreicht, kann mindestens Daten einsehen und mit Standardrollen Operationen bzw. Admin-Aktionen ausführen. Konfigurieren Sie die Authentifizierung, bevor Sie Port `9700` öffnen.
- **`kill` als Routinebehandlung nutzen.** Ein Force-Kill überspringt das kontrollierte Herunterfahren — ausstehende Logs können verloren gehen und Child-Prozesse können an init umgehängt werden. Verwenden Sie immer zuerst `down`.
- **Die Lock-Datei entfernen, während der Daemon läuft.** Verursacht einen inkonsistenten Zustand, in dem anschließend zwei Daemons gleichzeitig starten können.

## Aktualisieren einer Source-Runtime {#updating-a-source-runtime}

Im gekoppelten Modus (Coupled Mode) überwacht der Daemon die Anwendungsprozesse direkt. Ein Austausch erfordert ein kontrolliertes Wartungsfenster. Ein residenter Owner kann laufende Anwendungen über ein Backend-Update hinweg beibehalten. Prüfen Sie den gemeldeten Ausführungsmodus, bevor Sie das [Übergabeverfahren](./backend-handoff.md) wählen.

1. Erfassen Sie den aktiven Build, aktivierte Stacks, Anwendungszustände und Prozess-IDs entfernter Nodes. Sichern Sie die Daemon-Konfiguration, Kontodatenbank, Projektregistrierung, Runtime-Abhängigkeiten sowie die für einen Rollback benötigten Builds. Bewahren Sie persistente Datenvolumes und bestehende Experiment-Registrierungen auf.
2. Erstellen und validieren Sie die Zielrevision separat. Verwenden Sie exakt die `packageManager`-Version des Repositorys und testen Sie native Abhängigkeiten mit dem Node-Executable, das vom installierten Dienst verwendet wird. Halten Sie den Paketmanager in einem dauerhaften Pfad bereit, auf den dieser Dienst zugreifen kann.
3. Entladen Sie den OS-Supervisor, bevor Sie einen überwachten Checkout ersetzen. Warten Sie, bis die vom Dienst verwalteten Anwendungsprozesse gestoppt sind. Führen Sie ein Fast-Forward für saubere Arbeitskopien aus und installieren Sie aus den verifizierten Lockfiles; bewahren Sie andere Branches und lokale Konfigurationen auf.
4. Installieren Sie den Adapter jeder Source-Anwendung und Titan aus dem jeweiligen Frozen-Lockfile. Sie müssen auf dasselbe physische Titan-Paket auflösen. Der Daemon darf sein eigenes SDK verwenden. Prüfen Sie beim Upgrade einer älteren Installation die Capabilities des aktiven Owners. Veröffentlichte Deployments verwenden ihre gepinnten Framework-Artefakte.
5. Erstellen Sie den Daemon und die Console aus derselben Revision und stellen Sie anschließend die OS-Überwachung wieder her. Gleichen Sie jeden aktivierten Stack und seine Child-Prozesse mit der gesicherten Baseline ab. Ein antwortender Daemon bedeutet noch nicht, dass seine Anwendungen den Startvorgang abgeschlossen haben.
6. Laden Sie die Console neu und prüfen Sie [Zugriffskontrollen](./access.md), [SSH-Host-Identität und -Sitzungen](./terminal.md), Anwendungszustand (Health) und Audit-Einträge. Bestätigen Sie, dass Prozesse entfernter Nodes bei einem lokalen Upgrade unverändert bleiben.

Lassen Sie unveränderliche Experiment-Manifeste intakt, wenn ihre aufgezeichneten Paketbäume nicht verfügbar sind. Stellen Sie die ursprüngliche Umgebung wieder her oder legen Sie ein separat registriertes Experiment an; eine Änderung alter Hashes würde die Reproduzierbarkeit ungültig machen.

### Ausführungsübergabe: Architekturgrenze {#execution-handoff-architecture-boundary}

Im gekoppelten Modus besitzt der Control-Daemon Titan-PM-Supervisoren, Fork-IPC-Kanäle, Worker-Threads und das Anwendungs-Routing. Fork-Worker beenden sich bei einem Verbindungsabbruch zum Elternprozess; der Parent-Death-Watchdog und der Cold-Start-Janitor setzen diese Eigentümerschaft durch. Ein einfaches Deaktivieren von `stopAll` oder das Wiederverwenden von PIDs würde entweder In-Process-Worker verlieren oder unverwaltete Prozesse erzeugen.

Im residenten Modus nutzt ein separat überwachter Execution-Owner Titan PM, um Anwendungsprozesse, Threads, Restart-Policy, Log-Erfassung, Metriken und die Child-Registry über Backend-Austausche hinweg zu verwalten. Omnitron behält die Projektorchestrierung und RBAC und kommuniziert über authentifiziertes, lokales Netron-RPC. Ein privater Socket und eine persistente Host-Identität müssen verifiziert werden, bevor sich ein Controller verbinden kann; die bloße Existenz einer PID ist kein Identitätsnachweis.

Die Übertragung der Eigentümerschaft erfordert eine monoton steigende Fencing-Epoche und genau einen aktiven Writer. Bereiten Sie den neuen Controller vor, gleichen Sie seine gewünschte Konfiguration mit der tatsächlichen Registry des Hosts ab und übertragen Sie dann das Writer-Lease atomar. Befehle tragen Epoche und Operationsidentität; der Host lehnt alte Writer ab und dedupliziert Wiederholungsversuche. Bei einem Ausfall des Controllers bleibt bestehende Arbeit überwacht, während neue Mutationen gestoppt werden, bis Autorisierung und Eigentümerschaft verifiziert werden können. Telemetrie verfügt über einen begrenzten, beobachtbaren Puffer und wird mit Bestätigungen (Acknowledgements) fortgesetzt, statt stillschweigend verloren zu gehen.

Verwenden Sie das [Verfahren für den Backend-Handoff](./backend-handoff.md), um Capabilities zu inspizieren, den Kandidaten vorzubereiten, Controller umzuschalten und das Rollback zu verifizieren. Die Migration bestehender gekoppelter Worker erfordert einen kontrollierten Neustart; nur Worker, die bereits vom Execution-Host verwaltet werden, können spätere Updates des Control-Daemons überdauern. Unveränderliche Anwendungs-Runtimes und Experiment-Registrierungen müssen von Controller-Upgrades getrennt bleiben.

## Siehe auch {#see-also}

- [Architektur](./architecture.md) — wo sich der Daemon in das Gesamtbild einfügt
- [Orchestrator](./orchestrator.md) — woran der Daemon Apps übergibt
- [Services-Referenz](./services-reference.md) — alle 35 Daemon-RPC-Services (36 einschließlich importiertem `Health`, plus host-lokaler `OmnitronPreservedDataOwner`)
- [CLI](./cli.md) — jeder Befehl, der mit diesem Daemon kommuniziert
