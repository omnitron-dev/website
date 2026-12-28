---
sidebar_position: 4
id: "de/omnitron/daemon"
slug: "/de/docs/omnitron/daemon"
title: "Hintergrunddienst (Daemon)"
description: "Der dauerhaft laufende Supervisor – sein Lebenszyklus, Zustand und seine RPC-Schnittstelle."
locale: "de"
canonicalId: "omnitron/daemon"
canonicalSha256: "b3b1ebe167fa0d69"
---

# Hintergrunddienst (Daemon) {#daemon}

Das Backend bedient die CLI, die Console und das Mesh. Im standardmäßigen gekoppelten Modus verwaltet es außerdem die Anwendungsprozesse. Durch die optionale residente Ausführung (Opt-in) verbleiben diese Prozesse in einem separaten Owner, sodass das Backend ausgetauscht werden kann, ohne die Prozesse neu zu starten. Weitere Informationen zum anfänglichen Wartungsfenster, den unterstützten Umgebungen, der Artefaktvalidierung und der Wiederherstellung finden Sie unter [Backend-Austausch](./backend-handoff.md).

Der unten dargestellte Lebenszyklus beschreibt den gekoppelten Modus. Im residenten Modus bleibt der Owner beim Beenden des Backends erhalten; ein explizites Herunterfahren stoppt jedoch weiterhin die Anwendungen.

Verifiziert gegen `src/daemon/`:

:::filetree{title="daemon/"}
- `daemon.ts` – Hauptklasse des Daemons
- `daemon.rpc-service.ts` – Netron-seitiger Service
- `daemon.module.ts` – Titan-Modulverdrahtung
- `daemon-client.ts` – Typisierter RPC-Client (verwendet von der CLI)
- `daemon-entry.ts` – Eigenständiger Einstiegspunkt
- `daemon-scheduler.ts` – Scheduler für periodische Aufgaben
- `pid-manager.ts` – PID-Dateisperre + Liveness-Prüfung
- `daemon-state-store.service.ts` – Transaktionale SQLite-Zustandsspeicherung
- `state-store.ts` – Anwendungs-Snapshots und Ausführungsabsicht
- `execution-owner.ts` – Unabhängiger Application Owner
- `backend-supervisor.ts` – Backend-Guardian
- `backend-upgrade.ts` – Validierte Backend-Übergabe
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

Ein Master bereitet seine Control-Plane-Datenbank vor, bevor Titan Provider eager initialisiert. Die Vordergrund-CLI, die losgelöste (detached) CLI und die native Überwachung teilen sich diesen Pfad. Eine konfigurierte `OMNITRON_DATABASE_URL` verwendet die angegebene Datenbank, ohne einen lokalen PostgreSQL-Container zu erstellen. `--no-infra` überspringt die Docker-Bereitstellung, initialisiert aber dennoch das Master-Schema über den gemeinsamen Kysera-Migrations-Runner. Ein Slave behält seinen SQLite-Lebenszyklus bei und verbindet sich nicht mit PostgreSQL.

Während einer Backend-Übergabe prüft diese Phase lediglich die Schema-Kompatibilität; es finden weder eine Bereitstellung noch Migrationen statt. Datenbank- oder Migrationsfehler stoppen den Startvorgang, bevor der residente Owner beansprucht oder Listener veröffentlicht werden, und halten die konkrete Ursache in der Boot-Diagnose fest. Bereiten Sie Schema-Änderungen vor dem Austausch eines Backends vor.

`omnitron up` startet einen losgelösten Daemon und gibt sowohl die Kindprozess- als auch die IPC-Event-Loop-Referenzen frei. Die CLI beendet sich nach ihren Bereitschaftsprüfungen, während der Daemon weiterläuft. Die stderr-Ausgabe beim Start wird an das vom Befehl gemeldete Boot-Protokoll angehängt, einschließlich Fehlern, die auftreten, bevor RPC verfügbar ist.

Die Nodes-API stellt `getNodeDaemonStatus`, `getNodeDaemonHealth` und `getNodeDaemonMetrics` für jeden registrierten Node bereit. Lokale Anfragen nutzen dieselben Live-Daemon-Reader wie die CLI; Remote-Anfragen laufen über das authentifizierte Mesh. `reachable: false` enthält den Fehlergrund und keine Antwort. Dies ist kein Gesundheitsurteil (Health Verdict), und bei einem Remote-Fehler erfolgt niemals ein Fallback auf die Daten des lokalen Nodes.

### Herunterfahren während des Startvorgangs {#shutdown-during-startup}

Der Daemon registriert seine Bereinigungsroutinen, bevor Titan seine Signal-Handler installiert. Wenn `SIGTERM` oder `SIGINT` während des Startvorgangs eintrifft, werden keine neuen Startphasen und aktivierten Stacks mehr begonnen. Die erste Shutdown-Aufgabe von Titan wartet auf den aktuellen Startvorgang sowie auf laufende Spawn- oder Neustartvorgänge des Health-Monitors, bevor die Bereinigung deren Ressourcen schließt. Die bestehende Titan-Shutdown-Frist gilt weiterhin: Ein Vorgang, der nicht abgeschlossen werden kann, wird als Shutdown-Fehler gemeldet und nicht als erfolgreiche Bereinigung.

Ein unterbrochener Startvorgang kündigt weder `daemon.started` noch die Bereitschaft eines Ersatz-Backends an. Die Startdiagnose bleibt ein Fehler, wenn während eines ausstehenden Shutdowns tatsächlich ein Vorgang fehlgeschlagen ist. Die Anwendungen eines residenten Owners laufen weiter, wenn nur sein Backend beendet wird; ein explizites `omnitron down` fordert weiterhin das Herunterfahren der Anwendungen an. Die Überwachung der Event-Loop und der Reload-Signal-Handler werden zusammen mit dem Backend freigegeben.

## PID-Manager – `pid-manager.ts` {#pid-manager--pid-managerts}

Verwaltet die Daemon-Sperrdatei `~/.omnitron/daemon.pid`. Verantwortlichkeiten:

- **Acquire** beim Start: Schreibt `process.pid` über ein exklusives Open in die Datei. Wenn die Datei bereits existiert und die enthaltene PID noch aktiv ist, wird der Vorgang abgebrochen.
- **Signaturprüfung.** Die Datei enthält eine Prozessstart-Signatur (PID + Startzeit-Fingerabdruck). Eine veraltete PID mit demselben numerischen Wert wie ein neu zugewiesener (recycelter) Prozess wird erkannt und als tot behandelt.
- **Liveness-Prüfung.** Eine periodische Prüfung stellt sicher, dass der Inhaber der Sperre noch aktiv ist; die Sperre wird zurückgefordert, wenn der Inhaber abgestürzt ist, ohne sie freizugeben.
- **Release** bei `SIGTERM` / `SIGINT` / regulärem Beenden.

Wenn `omnitron up` „daemon already running“ meldet, ist dies die Prüfung, die ausgelöst hat.

## State-Store – `state-store.ts` {#state-store--state-storets}

Persistiert die Ausführungsabsicht des Daemons in einer **SQLite-gestützten** Schlüssel-Wert-Zeile (`DaemonStateStore`, `state_kv`-Schlüssel `orchestrator:persisted-state`), die am selben Speicherort wie die übrigen Zustandsflächen des Daemons liegt (PID-Sperre, Projekt-Registry, Node-Registry, Backup-Index). Transaktionen im SQLite-WAL-Modus beseitigen das Risiko unvollständiger Schreibvorgänge (Torn Writes), vor dem zuvor das `fsync` + atomares Umbenennen von JSON-Dateien schützte. Schreibvorgänge werden über eine interne Promise-Kette serialisiert, sodass direkt aufeinanderfolgende `save()`-Aufrufe sich niemals überschneiden; Aufrufer nutzen eine synchrone API, und der eigentliche Schreibvorgang wird im Hintergrund abgewartet.

Jeder persistierte App-Eintrag speichert `name`, `pid`, `status`, `mode` (`classic` | `bootstrap`), `startedAt`, `restarts` und `port`:

| Modus       | Wann                                                            | Aufbau                                                    |
| ----------- | --------------------------------------------------------------- | --------------------------------------------------------- |
| `classic`   | App wurde über den Classic-Launcher gestartet (einzelner Fork)  | Eine PID + ein Status pro App                             |
| `bootstrap` | App wurde über den PM-Supervisor gestartet (pro Prozess)        | PID + Status pro Prozess, übergeordnete App aggregiert    |

**Legacy-Migration.** Beim ersten Start des SQLite-gestützten Codes wird eine gegebenenfalls vorhandene alte `~/.omnitron/state.json` einmalig eingelesen, in die SQLite-Zeile migriert und anschließend gelöscht (unlink). Danach erscheint die JSON-Datei nicht mehr.

Der Zustand wird bei jedem Statusübergang (Start, Stopp, Absturz, Neustart) persistiert. Ein Absturz des Daemons selbst hinterlässt die Zeile in einem konsistenten Zustand – beim nächsten Start stellt der Daemon den Zustand wieder her und startet alle zuvor laufenden Anwendungen neu.

### Dateiberechtigungen und SQLite-Sperren {#file-permissions-and-sqlite-locks}

Zustandsdaten, Wiederherstellungszertifikate und das Log-Journal verwenden auf POSIX-Systemen Verzeichnisse (`0700`) und Dateien (`0600`), die nur für den Eigentümer zugänglich sind. Berechtigungsprüfungen an einer geöffneten SQLite-Datenbank untersuchen Metadaten, ohne einen weiteren Deskriptor zu öffnen oder zu schließen. Das Schließen eines beliebigen Deskriptors für dieselbe Inode kann die SQLite-Sperren des Prozesses aufheben, selbst wenn der Deskriptor nur zum Verschärfen von Berechtigungen geöffnet wurde ([Hinweise zu SQLite-Sperren](https://www.sqlite.org/howtocorrupt.html#_posix_advisory_locks_canceled_by_a_separate_thread_doing_close_)).

Müssen bestehende Berechtigungen repariert werden, führt Omnitron den No-Follow-Vorgang mit Eigentümerprüfung in einem separaten, kurzlebigen Node-Prozess aus und verifiziert das Ergebnis. Bereits private Datenbanken benötigen keinen Unterprozess. Symbolische Links und zusätzliche Hardlinks werden abgelehnt. Ein gleichwertiger Schutz unter Windows hängt von den ACLs des Betriebssystems ab; POSIX-Modi begründen keine Windows-Zugriffskontrolle.

Verwenden Sie für aktive Datenbanken die Online-Backup-API von SQLite. Kopieren, ersetzen oder entfernen Sie niemals die WAL-/SHM-Dateien einer aktiven Datenbank. Ein lediglich im Arbeitsspeicher gehaltener Wiederherstellungsstatus reicht als Nachweis für eine Aktivierung nicht aus: Schema-Übergänge erfordern ein aktuelles, dauerhaft lesbares Zertifikat, das das laufende Backend und den Owner identifiziert. `pnpm --filter @omnitron-dev/omnitron test:private-storage` prüft den prozessübergreifenden Ausschluss von Schreibern, wiederholte Leser, die Sichtbarkeit festgeschriebener Daten sowie Dateiberechtigungen gegen die kompilierte Runtime; der CI-Build führt diesen Test vor der Annahme von Änderungen aus.

## Daemon-Scheduler – `daemon-scheduler.ts` {#daemon-scheduler--daemon-schedulerts}

Eine kleine Gruppe periodischer Jobs, die bei `titan-scheduler` registriert und an den Lebenszyklus des Daemons gebunden sind. `registerDaemonJobs()` verdrahtet:

| Job                  | Intervall                                        | Hinweise                                            |
| -------------------- | ------------------------------------------------ | --------------------------------------------------- |
| `metrics-collection` | `monitoring.metrics.interval` (Standard 5 s)     | Fragt App-Zustand ab, erfasst über `titan-metrics`  |
| `log-rotation`       | 60 s                                             | `LogManager.checkRotation`                          |
| `session-cleanup`    | 5 Min.                                           | Nur Master (erfordert Auth-Service / PG)            |
| `alert-evaluation`   | `monitoring.healthCheck.interval` (Standard 15 s) | Nur Master (erfordert PG)                          |
| `fleet-heartbeat`    | `monitoring.healthCheck.interval` (Standard 15 s) | Nur Master (erfordert PG)                          |

Die reinen Master-Jobs werden in einem eigenständigen Single-Node-Setup übersprungen, bei dem die Auth-, Alert- und Fleet-Services nicht verdrahtet sind.

## Daemon-Konfiguration {#daemon-configuration}

Die eigene Konfiguration des Daemons (nicht die Projekt- bzw. Ökosystemkonfiguration) befindet sich im Objekt `DEFAULT_DAEMON_CONFIG` – die meisten Betreiber fassen sie nie an. Werte:

| Feld                                 | Standard                                        |
| ------------------------------------ | ----------------------------------------------- |
| `socketPath`                         | `~/.omnitron/daemon.sock`                       |
| `port` (TCP)                         | `9700`                                          |
| `host` (TCP)                         | `127.0.0.1`                                     |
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
| `healthMonitor.intervalMs`           | `60 000` (1/Min.)                               |
| `healthMonitor.concurrency`          | `20`                                            |
| `healthMonitor.offlineTimeoutMs`     | `90 000`                                        |
| `healthMonitor.startupTimeoutMs`     | `120 000`                                       |
| `healthMonitor.pingEnabled`          | `true` (`pingTimeout` `5 000`, `sshTimeout` `10 000`, `omnitronCheckTimeout` `15 000`) |
| `healthMonitor.retentionDays`        | `90` (Uptime-Verlauf)                           |
| `healthMonitor.uptimeIntervalMs`     | `86 400 000` (24 Std. pro Balkensegment)        |

Überschreibungen erfolgen über CLI-Flags bei `omnitron up` oder über die Daemon-Konfigurationsdatei (fortgeschritten – nicht Teil der Projekt-Ökosystemkonfiguration).

### Anfragebegrenzungen der Console {#console-request-limits}

Der Daemon teilt sich einen einzigen Netron-Limiter für HTTP und WebSocket. Konfigurieren Sie `requestRateLimit` in den Daemon-Einstellungen. Die Standardwerte liegen bei 3.000 Anfragen pro Client und 6.000 insgesamt pro 60-Sekunden-Zeitfenster. Ein Wechsel des Transports oder das Öffnen eines weiteren Tabs verbraucht dasselbe Kontingent. Die veraltete Einstellung `httpRateLimit` deckt beide Listener ab. Sind beide Einstellungen vorhanden, hat `requestRateLimit` Vorrang.

Das Console-Gateway überschreibt `X-Forwarded-For` und `X-Real-IP` bei HTTP und WebSocket. Mit dem Standardwert `trustProxy: false` teilen sich Clients hinter demselben Proxy das Kontingent seiner Socket-Adresse. Setzen Sie `trustProxy: true` nur dann, wenn der Zugriff auf die vorgelagerten Listener auf diesen vertrauenswürdigen Proxy beschränkt ist. Der lokale administrative Unix-Socket besitzt eine eigene Betriebssystem-Zugriffsgrenze. [Netron-Anfragebudgets](../titan/netron/transports.md#share-a-request-budget-across-http-and-websocket)

## RPC-Schnittstelle — `OmnitronDaemon`-Service {#rpc-surface--omnitrondaemon-service}

Der Daemon registriert `@Service({ name: 'OmnitronDaemon' })` auf dem Netron-Bus. Verifiziert anhand von [`src/daemon/daemon.rpc-service.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.41/apps/omnitron/src/daemon/daemon.rpc-service.ts).

Der Daemon prüft bei jeder Anfrage die folgenden Rollen.

| Rolle | Mitglieder | Methoden |
| ------------ | ------------------------------------ | ----------------------------------------------------------------------- |
| Control-Plane-Lesezugriff | `viewer`, `operator`, `admin`, authentifizierte `service_role` | `list`, `getApp`, `status`, `getMetrics`, `getHealth`, `getLogs`, `inspect`, `inspectInstalledArtifacts`, `getDependencyGraph`, `getWatchStatus`, `inspectSourceWatch` |
| Control-Plane-Betrieb | `operator`, `admin`, authentifizierte `service_role` | `getEnv` (geschwärzte Werte), `attestApplicationOwner` |
| `operator` | `operator`, `admin` | `startApp`, `startAll`, `stopApp`, `stopAll`, `restartApp`, `restartAfterChange`, `restartAll`, `reloadApp`, `scale`, `enableWatch`, `disableWatch`, `suspendSourceWatch`, `resumeSourceWatch` |
| `admin` | nur `admin` | `shutdown`, `reloadConfig`, `setMetricsEnabled`, `exec`, `revealEnv` |
| anonym | jede Instanz mit Socket-Zugriff | `ping` (allowAnonymous) |

### Methoden nach Einsatzzweck {#methods-by-intent}

#### App-Lebenszyklus (`operator`) {#app-lifecycle-operator}

| Methode | Rückgabewert |
| --------------------------------------------------------------- | -------------------------------- |
| `startApp({ name })` | `ProcessInfoDto` |
| `startAll()` | `ProcessInfoDto[]` |
| `stopApp({ name, force?, timeout? })` | `{ success: boolean }` |
| `stopAll({ force? })` | `{ count: number }` |
| `restartApp({ name })` | `ProcessInfoDto` |
| `restartAfterChange({ name, generation, definitionRevision })` | `SourceRefreshReceipt` |
| `restartAll()` | `ProcessInfoDto[]` |
| `reloadApp({ name })` | `ProcessInfoDto` |
| `scale({ name, process, instances })` | `ProcessInfoDto` |

`scale` erfordert einen explizit deklarierten Pool-Prozess sowie eine positive sichere Ganzzahl (Safe Integer). Die Methode gibt das vorhandene `ProcessInfoDto` zurück; lesen Sie `processes` aus, um die beobachteten `instances` und die unveränderten `declaredInstances` des ausgewählten Pools zu erhalten. Die Größenänderung gilt bis zum Neustart und lässt die automatische Skalierung aktiviert. Der Owner setzt die konfigurierten Grenzen des Pools durch und muss `processPoolResize@1` ankündigen; ein älterer Owner lehnt die Anfrage vor einer Änderung ab. Diese optionale Fähigkeit verhindert kein Backend-Update, solange der Owner unverändert bleibt.

`restartAfterChange` ist der automatische Source-Refresh-Vorgang, der vom SDK-Watch-Modus verwendet wird. Übergeben Sie den kanonischen Anwendungsnamen, die Generation und die Deklarationsrevision, die Sie über `getWatchStatus()` erhalten haben. Der Execution-Owner muss `sourceRefresh@1` ankündigen; er lehnt veraltete Bindings, deaktiviertes Watching und gepinnte Release-Anwendungen vor dem Neustart ab. Die Antwort ist das exakte `SourceRefreshReceipt` des Owners: `{ process, source }`. `process` bestätigt eine neue Online-Generation; `source` enthält dieselbe Generation samt `name`, `directory` und `definitionRevision`. Ein späteres Auslesen des Bestands darf diese Bestätigung nicht ersetzen. Ein erfolgreicher Build allein beweist nicht, dass eine Anwendung ihn auch geladen hat. Health-Probes der Anwendung bleiben vom Refresh-Beleg getrennt.

#### Inspektion (`viewer`) {#inspection-viewer}

| Methode | Rückgabewert |
| --------------------------------------------------------------- | -------------------------------- |
| `list()` | `ProcessInfoDto[]` |
| `getApp({ name })` | `ProcessInfoDto` |
| `status()` | `DaemonStatusDto` |
| `getMetrics({ name? })` | `AggregatedMetricsDto` |
| `getHealth({ name? })` | `AggregatedHealthDto` |
| `getLogs({ name?, lines? })` | `LogEntryDto[]` |
| `inspect({ name })` | `AppDiagnosticsDto` |
| `inspectInstalledArtifacts({ names })` | Nachweis installierter Artefakte pro Anwendung |
| `getDependencyGraph({ name })` | Graph-Objekt |
| `inspectSourceWatch({ name })` | Aktuelle Source-Beobachtung der Anwendung und letzter Owner-Beleg |
| `getWatchStatus()` | `{ enabled, watching, apps: WatchedApplication[] }` |

#### Owner- und Umgebungsinspektion {#owner-and-environment-inspection}

`attestApplicationOwner({ owner: { id, pid, startedAt }, epoch })` gibt den sauberen Build-Stempel des beobachteten Owners zurück. Der Node prüft sein aktives Controller-Lease. Bei einem Legacy-Owner verifiziert er den überwachten Prozess und die versiegelte Runtime, bevor er das Lease erneut prüft. Normales Status-Polling führt keinen Festplattenscan durch. Siehe [Zulassung von Anwendungs-Releases](./releases.md#build-and-inspect).

`getEnv({ name })` gibt geschwärzte Umgebungswerte zurück. `revealEnv({ name })` erfordert Administratorrechte und gibt die Klartextwerte erst frei, nachdem die Audit-Datenbank den Schreibvorgang bestätigt hat. Ein Node ohne Audit-Speicher kann weiterhin geschwärzte Werte zurückgeben.

#### Watch-Steuerung (`operator`) {#watch-control-operator}

| Methode | Rückgabewert |
| --------------------------------------------------------------- | -------------------------------- |
| `enableWatch({ apps? })` | `{ watching: WatchedApplication[] }` |
| `suspendSourceWatch` | Hält die Beobachtung für eine Anwendung an und gibt den zugehörigen Beleg zurück |
| `resumeSourceWatch` | Stellt die durch diesen Beleg identifizierte Registrierung wieder her |
| `disableWatch()` | `{ success: boolean }` |

#### Administration (`admin`) {#admin-admin}

| Methode | Rückgabewert |
| --------------------------------------------------------------- | -------------------------------- |
| `shutdown({ force? })` | `{ success: boolean }` |
| `reloadConfig()` | `{ success: boolean }` |
| `setMetricsEnabled({ name?, enabled })` | `{ success: boolean }` |

#### Heartbeat (anonym) {#heartbeat-anonymous}

| Methode | Rückgabewert |
| --------------------------------------------------------------- | -------------------------------- |
| `ping()` | `{ uptime, version, pid }` |

#### RPC-Interna (`admin`) {#rpc-plumbing-admin}

| Methode | Rückgabewert |
| --------------------------------------------------------------- | -------------------------------- |
| `exec({ name, service, method, args })` | `unknown` (was immer die aufgerufene Methode zurückgibt) |

`exec` ist der Pfad, über den `omnitron exec api users findById u_42` geleitet wird. Der Aufruf ist **auf Administratoren beschränkt** — das Aufrufen beliebiger Methoden auf einer verwalteten App ist eine privilegierte Operation.

## Authentifizierungsablauf {#auth-flow}

Die Authentifizierung ist bewusst nach Transportwegen getrennt:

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

Die Umgehung der Authentifizierung beim Unix-Socket ist **beabsichtigt**: Der Dateimodus `0o600` bedeutet, dass nur die UID des Daemons ihn öffnen kann. Wenn das Betriebssystem Ihnen das Schreiben auf den Socket erlaubt, vertraut der Daemon der Anfrage. TCP und HTTP erfordern immer ein JWT.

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

Lokale Clients und Fleet-TCP-Clients teilen sich die Verwaltung der Verbindungslebensdauer. Gleichzeitige Aufrufe nutzen gemeinsam einen Verbindungsversuch; gehaltene Service-Handles stellen die Verbindung nach einem Backend-Austausch wieder her. Verbindungsaufbau, Erreichbarkeit und Abbau haben jeweils eigene Grenzwerte. Geht eine laufende Antwort verloren, wird der Aufruf abgelehnt, ohne ihn erneut abzuspielen. Lesen Sie [langlebige RPC-Clients](./backend-handoff.md#long-lived-rpc-clients), bevor Sie eine Anwendung aktualisieren, die einen Client über Backend-Austausche hinweg beibehält.

## Automatischer Neustart und Backoff {#auto-restart-and-backoff}

Anwendungen erben die `supervision`-Einstellungen des Ökosystems. Sie können diese für einzelne Apps mit `apps[].restartPolicy` überschreiben. Standardmäßig können innerhalb eines rollierenden 60-Sekunden-Fensters bis zu fünf automatische Neustarts beginnen. Der erste Wiederholungsversuch wartet 1 s. Spätere Versuche im selben Fenster verwenden einen exponentiellen Backoff von bis zu 30 s. Setzen Sie `maxRestarts: 0` oder `enabled: false` in der Restart-Policy der App, um automatische Wiederholungsversuche zu deaktivieren.

Wenn ein klassisches Skript seine Wiederholungsversuche aufbraucht und erneut fehlschlägt, markiert der Owner es als `crashed`, sendet `app:escalated` und wartet zehn Minuten, bevor er es mit einem neuen Budget erneut versucht. Bei von Titan überwachten Child-Prozessen beendet ein erschöpftes Budget die automatische Wiederherstellung dieses Child-Prozesses. Ein kritischer Ausfall eines Child-Prozesses eskaliert an dessen Supervisor.

Verwenden Sie `omnitron stop <app>` während des Backoffs oder der Abkühlphase, um den ausstehenden Start abzubrechen. Die App bleibt gestoppt, bis ein neuer Start angefordert wird. Sobald Sie bereit sind, führen Sie `omnitron start <app>` aus. Bei einem gestoppten Stack verwenden Sie `omnitron stack start <project> <stack>`, um dessen Anwendungen gemeinsam wiederherzustellen.

## Fehlerszenarien {#failure-scenarios}

| Szenario | Verhalten des Daemons |
| ----------------------------------------- | ----------------------------------------------------------------- |
| Klassische App beendet sich während eines angeforderten Stopps | Markiert die App als gestoppt |
| Klassische App beendet sich unerwartet | Protokolliert das Beenden und wendet die konfigurierte Restart-Policy an |
| Child-Prozess hängt (kein Heartbeat) | Health-Probe schlägt fehl; Neustart nach Ablauf der Grace Period |
| Daemon selbst stürzt ab | systemd / launchd startet ihn neu; persistierter SQLite-Status wird wiederhergestellt |
| PID in Lock-Datei lebt, aber Daemon hängt | `omnitron kill` entfernt das Lock zwangsweise |
| Zwei `omnitron up` laufen gleichzeitig | Der zweite Aufruf verliert das PID-Lock und beendet sich mit einem Fehler |
| Speicherfehler beim Persistieren des Status | Protokolliert auf Fehler-Ebene; In-Memory-Status läuft weiter; nächster Flush versucht es erneut |
| Datenträger voll | Status-Persistenz und Logs schlagen lautstark fehl |
| Cluster-Split (cluster.enabled) | Beide Seiten können einen Leader wählen; manuelles `step-down` löst den Konflikt |

## Betriebshandbuch {#operating-runbook}

| Ziel                                         | Befehl                                                                                  |
| -------------------------------------------- | --------------------------------------------------------------------------------------- |
| Läuft der Daemon?                            | `omnitron ping`                                                                         |
| Was läuft gerade?                            | `omnitron status` / `omnitron --json status`                                            |
| Herunterfahren erzwingen                     | `omnitron down` (geordnet) oder `omnitron kill` (erzwungen)                             |
| Geänderte Daemon-Startrichtlinie anwenden    | Bereiten Sie einen [Backend-Austausch](./backend-handoff.md) vor und prüfen Sie ihn, oder planen Sie einen Neustart |
| Lock-Inhaber anzeigen                        | `cat ~/.omnitron/daemon.pid`                                                            |
| Austausch-/Wiederherstellungszustand prüfen  | `omnitron backend status`                                                               |

Löschen Sie `daemon-state.db` nicht, um einen Prozess zurückzusetzen: Die Datei
enthält Projekt- und Node-Registrierungen, den verschlüsselten Secrets-Tresor
(`state_kv`), die Ausführungsabsicht (Execution Intent) sowie den Backup-Index
(eine ältere `secrets.enc`-Datei wird beim ersten Laden in `daemon-state.db`
importiert und entfernt). Stellen Sie diese Speicher nur aus einem verifizierten
Backup mit einem geprüften Plan für Datenverlust und Rollback wieder her.
Verwenden Sie für Prozessänderungen die regulären Lebenszyklusbefehle für
Anwendungen und Stacks.

## Anti-Patterns {#anti-patterns}

- **Manuelles Bearbeiten der Daemon-Statusdatenbank.** Der persistierte Zustand
  liegt in einer SQLite-DB (`~/.omnitron/data/daemon-state.db`), nicht in einer
  manuell bearbeitbaren JSON-Datei. Das Schema kann sich weiterentwickeln; wenn
  Sie direkt darin eingreifen, riskieren Sie einen fehlerhaften nächsten
  Neustart. Verwenden Sie für Zustandsänderungen vorzugsweise die CLI.
- **Ausführen von zwei Daemons gegen dasselbe `~/.omnitron/`-Verzeichnis.** Sie
  konkurrieren um das Lock. Mehrere Daemons benötigen unterschiedliche
  Home-Verzeichnisse.
- **Freigeben des TCP-Ports ohne JWT-Secret.** Jeder, der den Port erreicht,
  kann mindestens Leseabfragen durchführen und mit Standardrollen Betriebs- oder
  Admin-Aktionen ausführen. Konfigurieren Sie die Authentifizierung, bevor Sie
  Port `9700` öffnen.
- **Behandeln von `kill` als Routinebefehl.** Ein erzwungenes Beenden
  überspringt das geordnete Herunterfahren – ausstehende Logs können verloren
  gehen und Kindprozesse können an `init` umgehängt werden. Verwenden Sie
  zuerst `down`.
- **Entfernen der Lock-Datei während der Daemon läuft.** Dies führt zu einem
  inkonsistenten Zustand, in dem anschließend zwei Daemons gleichzeitig starten
  können.

## Aktualisieren einer Source-Runtime {#updating-a-source-runtime}

Im gekoppelten Modus überwacht der Daemon die Anwendungsprozesse direkt. Sein
Austausch erfordert ein kontrolliertes Wartungsfenster. Ein residenter Owner
kann laufende Anwendungen über ein Backend-Update hinweg beibehalten. Prüfen Sie
den gemeldeten Ausführungsmodus, bevor Sie das
[Übergabeverfahren](./backend-handoff.md) wählen.

1. Notieren Sie den aktiven Build, die aktivierten Stacks, die
   Anwendungszustände und die Prozess-IDs entfernter Nodes. Sichern Sie die
   Daemon-Konfiguration, die Kontodatenbank, die Projekt-Registry, die
   Runtime-Abhängigkeiten und die für ein Rollback benötigten Builds. Bewahren
   Sie persistente Datenvolumes und bestehende Experiment-Registrierungen auf.
2. Erstellen und validieren Sie die Zielrevision separat. Verwenden Sie exakt
   die `packageManager`-Version des Repositorys und testen Sie native
   Abhängigkeiten mit genau der Node-Programmdatei, die vom installierten Dienst
   verwendet wird. Halten Sie den Paketmanager in einem dauerhaften Pfad bereit,
   auf den dieser Dienst zugreifen kann.
3. Entladen Sie den Betriebssystem-Supervisor, bevor Sie einen überwachten
   Checkout ersetzen. Warten Sie, bis alle eigenen Anwendungsprozesse beendet
   sind. Führen Sie bei sauberen Arbeitskopien ein Fast-Forward-Update durch und
   installieren Sie aus den verifizierten Lockfiles; bewahren Sie andere
   Branches und lokale Konfigurationen auf.
4. Installieren Sie für jede Source-Anwendung den Adapter und Titan aus dem
   eingefrorenen Lockfile. Sie müssen auf ein einziges physisches Titan-Paket
   auflösen. Der Daemon kann sein eigenes SDK verwenden. Prüfen Sie beim Upgrade
   einer älteren Installation die Fähigkeiten des aktiven Owners. Veröffentlichte
   Deployments verwenden ihre gepinnten Framework-Artefakte.
5. Erstellen Sie den Daemon und die Console aus derselben Revision und stellen
   Sie dann die Betriebssystem-Überwachung wieder her. Gleichen Sie jeden
   aktivierten Stack und seine Kindprozesse mit der gesicherten Baseline ab.
   Ein antwortender Daemon bedeutet nicht, dass seine Anwendungen den
   Startvorgang bereits abgeschlossen haben.
6. Laden Sie die Console neu und prüfen Sie
   [Zugriffskontrollen](./access.md),
   [SSH-Host-Identität und -Sitzungen](./terminal.md), Anwendungszustand sowie
   Audit-Einträge. Bestätigen Sie bei einem lokalen Upgrade, dass die Prozesse
   auf entfernten Nodes unverändert geblieben sind.

Lassen Sie unveränderliche Experiment-Manifeste intakt, wenn ihre
aufgezeichneten Paketbäume nicht verfügbar sind. Stellen Sie die ursprüngliche
Umgebung wieder her oder erstellen Sie ein separat registriertes Experiment;
eine Änderung alter Hashes würde die Reproduzierbarkeit ungültig machen.

### Ausführungsübergabe: Architekturgrenze {#execution-handoff-architecture-boundary}

Im gekoppelten Modus besitzt der Control-Daemon die Titan-PM-Supervisors,
Fork-IPC-Kanäle, Worker-Threads und das Anwendungs-Routing. Fork-Worker werden
bei Verbindungsabbruch zum Elternprozess beendet; der Parent-Death-Watchdog und
der Cold-Start-Janitor setzen diese Eigentümerschaft durch. Ein einfaches
Deaktivieren von `stopAll` oder die Wiederverwendung von PIDs würde entweder
In-Process-Worker verlieren oder unverwaltete Prozesse erzeugen.

Im residenten Modus verwendet ein separat überwachter Execution Owner Titan PM,
um Anwendungsprozesse, Threads, Neustartrichtlinien, Log-Erfassung, Metriken
und die Child-Registry über Backend-Austausche hinweg zu verwalten. Omnitron
behält die Projektorchestrierung und RBAC und kommuniziert über
authentifiziertes, lokales Netron RPC. Ein privater Socket und eine persistente
Host-Identität müssen verifiziert werden, bevor sich ein Controller verbinden
kann; die bloße Existenz einer PID ist kein Identitätsnachweis.

Die Eigentumsübertragung erfordert eine monoton steigende Fencing-Epoche und
genau einen aktiven Writer. Bereiten Sie den neuen Controller vor, gleichen Sie
seine gewünschte Konfiguration mit der tatsächlichen Registry des Hosts ab und
übertragen Sie dann das Writer-Lease atomisch. Befehle tragen die Epoche und
die Operationsidentität; der Host lehnt alte Writer ab und dedupliziert
Wiederholungsversuche. Bei einem Controller-Ausfall bleibt laufende Arbeit
weiterhin überwacht, während neue Mutationen gestoppt werden, bis
Autorisierung und Eigentümerschaft verifiziert werden können. Die Telemetrie
verfügt über einen begrenzten, beobachtbaren Puffer und setzt mit Bestätigungen
fort, statt Daten stillschweigend zu verlieren.

Verwenden Sie das [Backend-Übergabeverfahren](./backend-handoff.md), um
Fähigkeiten zu prüfen, den Kandidaten vorzubereiten, Controller umzuschalten
und das Rollback zu verifizieren. Die Migration bestehender gekoppelter Worker
erfordert einen kontrollierten Neustart; nur Worker, die bereits dem Execution
Host gehören, können spätere Updates des Control-Daemons überdauern.
Unveränderliche Anwendungs-Runtimes und Experiment-Registrierungen müssen von
Controller-Upgrades getrennt bleiben.

## Siehe auch {#see-also}

- [Architektur](./architecture.md) — wo sich der Daemon in das Gesamtbild
  einfügt
- [Orchestrator](./orchestrator.md) — wohin der Daemon Anwendungen übergibt
- [Services-Referenz](./services-reference.md) — alle 35 Daemon-RPC-Services
  (36 einschließlich importiertem `Health`, plus hostlokalem
  `OmnitronPreservedDataOwner`)
- [CLI](./cli.md) — jeder Befehl, der mit diesem Daemon kommuniziert
