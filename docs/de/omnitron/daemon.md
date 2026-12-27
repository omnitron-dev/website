---
sidebar_position: 4
id: "de/omnitron/daemon"
slug: "/de/docs/omnitron/daemon"
title: "Daemon-Dienst"
description: "Der langlebige Supervisor – sein Lebenszyklus, Zustand und seine RPC-Schnittstelle."
locale: "de"
canonicalId: "omnitron/daemon"
canonicalSha256: "b30f0cebbd1a4b26"
---

# Daemon-Dienst {#daemon}

Das Backend bedient die CLI, die Console und das Mesh. Im standardmäßigen gekoppelten Modus
verwaltet es außerdem die Anwendungsprozesse. Die optionale residente Ausführung hält diese Prozesse
in einem separaten Owner, sodass das Backend ersetzt werden kann, ohne sie neu zu starten.
Siehe [Backend-Austausch](./backend-handoff.md) für Details zum initialen Wartungsfenster,
zu unterstützten Umgebungen, zur Artefaktvalidierung und zur Wiederherstellung.

Der folgende Lebenszyklus beschreibt den gekoppelten Modus. Im residenten Modus behält die
Stilllegung des Backends den Owner bei; ein explizites Herunterfahren stoppt die Anwendungen weiterhin.

Verifiziert gegen `src/daemon/`:

:::filetree{title="daemon/"}
- `daemon.ts` — Hauptklasse des Daemons
- `daemon.rpc-service.ts` — Netron-seitiger Dienst
- `daemon.module.ts` — Titan-Modulverdrahtung
- `daemon-client.ts` — Typisierter RPC-Client (verwendet von der CLI)
- `daemon-entry.ts` — Eigenständiger Einstiegspunkt
- `daemon-scheduler.ts` — Periodischer Aufgabenplaner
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

## Startvorgang und Knotendiagnose {#startup-and-node-diagnostics}

Ein Master bereitet seine Control-Plane-Datenbank vor, bevor Titan Provider
vorab (eager) initialisiert. Vordergrund-CLI, abgekoppelte CLI und native Überwachung teilen sich diesen Pfad.
Eine konfigurierte `OMNITRON_DATABASE_URL` verwendet die angegebene Datenbank, ohne einen
lokalen PostgreSQL-Container zu erstellen. `--no-infra` überspringt die Docker-Bereitstellung,
initialisiert das Master-Schema aber dennoch über den gemeinsamen Kysera-Migrations-Runner. Ein
Slave behält seinen SQLite-Lebenszyklus bei und verbindet sich nicht mit PostgreSQL.

Während einer Backend-Übergabe prüft diese Phase lediglich die Schema-Kompatibilität; sie
stellt nichts bereit und führt keine Migrationen durch. Datenbank- oder Migrationsfehler stoppen den Startvorgang,
bevor der residente Owner beansprucht oder Listener veröffentlicht werden, und bewahren die konkrete
Ursache in der Boot-Diagnose. Bereiten Sie Schemaänderungen vor, bevor Sie ein Backend ersetzen.

`omnitron up` startet einen abgekoppelten Daemon und gibt sowohl die Kindprozess-
als auch die IPC-Event-Loop-Referenzen frei. Die CLI beendet sich nach ihren Bereitschaftsprüfungen, während
der Daemon weiterläuft. Stderr beim Start wird an das vom Befehl gemeldete Boot-Protokoll angehängt,
einschließlich Fehlern, bevor RPC verfügbar ist.

Die Nodes API stellt `getNodeDaemonStatus`, `getNodeDaemonHealth` und
`getNodeDaemonMetrics` für jeden registrierten Knoten bereit. Lokale Anfragen nutzen dieselben
Live-Daemon-Reader wie die CLI; entfernte Anfragen verwenden das authentifizierte Mesh.
`reachable: false` enthält den Fehlergrund und keine Antwort. Es handelt sich dabei nicht um eine
Zustandsbewertung, und ein entfernter Fehler fällt niemals auf die Daten des lokalen Knotens zurück.

### Herunterfahren während des Startvorgangs {#shutdown-during-startup}

Der Daemon registriert die Bereinigung, bevor Titan seine Signal-Handler installiert. Wenn
`SIGTERM` oder `SIGINT` während des Startvorgangs eintritt, werden keine neuen Startphasen
und aktivierten Stacks mehr begonnen. Titans erste Shutdown-Aufgabe wartet auf den aktuellen
Startvorgang sowie auf jeden laufenden Health-Monitor-Start oder -Neustart, bevor
die Bereinigung deren Ressourcen schließt. Die bestehende Titan-Shutdown-Frist gilt weiterhin:
Ein Vorgang, der nicht abgeschlossen werden kann, wird als Shutdown-Fehler gemeldet,
nicht als erfolgreiche Bereinigung.

Ein unterbrochener Startvorgang kündigt weder `daemon.started` noch die Bereitschaft eines Ersatz-Backends an.
Die Startdiagnose bleibt ein Fehler, wenn während des ausstehenden Herunterfahrens tatsächlich ein
Vorgang fehlgeschlagen ist. Die Anwendungen eines residenten Owners laufen weiter, wenn nur sein Backend
beendet wird; ein explizites `omnitron down` fordert weiterhin das Herunterfahren der Anwendungen an.
Event-Loop-Überwachung und der Reload-Signal-Handler werden zusammen mit dem Backend freigegeben.

## PID-Manager — `pid-manager.ts` {#pid-manager--pid-managerts}

Verwaltet die Daemon-Sperrdatei `~/.omnitron/daemon.pid`. Zuständigkeiten:

- **Übernahme** beim Booten: Schreibt `process.pid` mit einem exklusiven Open-Aufruf
  in die Datei. Existiert die Datei bereits und lebt die darin enthaltene PID noch,
  wird abgebrochen.
- **Signaturprüfung.** Die Datei trägt eine Prozessstart-Signatur
  (Fingerabdruck aus PID + Startzeit). Eine veraltete PID mit demselben
  numerischen Wert wie ein wiederverwendeter neuer Prozess wird erkannt und
  als tot behandelt.
- **Liveness-Sweep.** Eine periodische Prüfung stellt sicher, dass der Sperreninhaber
  noch lebt; gibt die Sperre frei, falls der Inhaber abgestürzt ist, ohne sie
  freizugeben.
- **Freigabe** bei `SIGTERM` / `SIGINT` / normalem Beenden.

Wenn `omnitron up` „daemon already running“ meldet, ist dies die
Prüfung, die ausgelöst wurde.

## Zustandsspeicher — `state-store.ts` {#state-store--state-storets}

Persistiert die Daemon-Absicht in einer **SQLite-gestützten** Schlüssel-Wert-Zeile
(`DaemonStateStore`, `state_kv`-Schlüssel `orchestrator:persisted-state`),
die gemeinsam mit den übrigen Zustandsflächen des Daemons (PID-Sperre,
Projektregister, Knotenregister, Backup-Index) abgelegt ist. SQLite-Transaktionen im WAL-Modus
beseitigen das Risiko unvollständiger Schreibvorgänge, gegen das das frühere
JSON-Verfahren aus `fsync` + atomarer Umbenennung schützte. Schreibvorgänge werden
über eine interne Promise-Kette serialisiert, sodass unmittelbar aufeinanderfolgende
`save()`-Aufrufe sich niemals überlagern; Aufrufer verwenden eine synchrone API,
und der eigentliche Schreibvorgang wird im Hintergrund abgewartet.

Jeder persistierte App-Eintrag speichert `name`, `pid`, `status`,
`mode` (`classic` | `bootstrap`), `startedAt`, `restarts` und
`port`:

| Modus       | Wann                                                            | Aufbau                                                 |
| ----------- | --------------------------------------------------------------- | ------------------------------------------------------ |
| `classic`   | App wurde über den Classic-Launcher gestartet (einzelner Fork)  | Eine PID + Status pro App                              |
| `bootstrap` | App wurde über den PM-Supervisor gestartet (pro Prozess)        | PID + Status pro Prozess, übergeordnete App aggregiert |

**Legacy-Migration.** Beim ersten Start des SQLite-gestützten
Codes wird eine vorhandene alte `~/.omnitron/state.json` einmalig eingelesen,
in die SQLite-Zeile migriert und per Unlink entfernt. Danach erscheint die JSON-Datei
nie wieder.

Der Zustand wird bei jedem Statusübergang persistiert (Start, Stopp,
Absturz, Neustart). Ein Absturz des Daemons selbst hinterlässt die Zeile in einem
konsistenten Zustand – beim nächsten Bootvorgang rehydriert der Daemon den Zustand
und startet alles erneut, was zuvor lief.

### Dateiberechtigungen und SQLite-Sperren {#file-permissions-and-sqlite-locks}

Zustand, Wiederherstellungszertifikate und das Log-Journal verwenden auf POSIX-Systemen
Verzeichnisse (`0700`) und Dateien (`0600`), auf die ausschließlich der Eigentümer zugreifen darf.
Berechtigungsprüfungen an einer geöffneten SQLite-Datenbank inspizieren Metadaten, ohne einen
weiteren Deskriptor zu öffnen oder zu schließen. Das Schließen eines beliebigen Deskriptors für denselben Inode
kann die SQLite-Sperren des Prozesses aufheben – auch dann, wenn der Deskriptor nur geöffnet wurde,
um Berechtigungen einzuschränken
([SQLite-Hinweise zu Sperren](https://www.sqlite.org/howtocorrupt.html#_posix_advisory_locks_canceled_by_a_separate_thread_doing_close_)).

Müssen bestehende Berechtigungen repariert werden, führt Omnitron die No-Follow-,
eigentümergeprüfte Operation in einem separaten, kurzlebigen Node-Prozess aus und verifiziert das
Ergebnis. Bereits private Datenbanken benötigen keinen Subprozess. Symbolische Links und
zusätzliche Hardlinks werden abgelehnt. Ein gleichwertiger Schutz unter Windows hängt von
OS-ACLs ab; POSIX-Modi begründen keine Windows-Zugriffskontrolle.

Verwenden Sie die Online-Backup-API von SQLite für Live-Datenbanken. Kopieren, ersetzen oder
entfernen Sie niemals die WAL-/SHM-Dateien einer Live-Datenbank. Ein im Arbeitsspeicher gehaltener
Wiederherstellungsstatus ist kein ausreichender Nachweis für eine Aktivierung: Schemaübergänge erfordern
ein aktuelles, dauerhaft lesbares Zertifikat, das das laufende Backend und den Owner identifiziert.
`pnpm --filter @omnitron-dev/omnitron test:private-storage` prüft den prozessübergreifenden
Schreiberausschluss, wiederholte Leser, die Sichtbarkeit nach Commits sowie Dateiberechtigungen
gegen die kompilierte Runtime; der CI-Build führt diesen Test vor der Annahme von Änderungen aus.

## Daemon-Scheduler — `daemon-scheduler.ts` {#daemon-scheduler--daemon-schedulerts}

Eine kleine Gruppe periodischer Jobs, die bei `titan-scheduler` registriert
und an den Lebenszyklus des Daemons gebunden sind. `registerDaemonJobs()` verdrahtet:

| Job                  | Intervall                                          | Hinweise                                          |
| -------------------- | -------------------------------------------------- | ------------------------------------------------- |
| `metrics-collection` | `monitoring.metrics.interval` (Standard 5 s)       | Fragt App-Status ab, erfasst über `titan-metrics` |
| `log-rotation`       | 60 s                                               | `LogManager.checkRotation`                        |
| `session-cleanup`    | 5 min                                              | Nur Master (erfordert den Auth-Dienst / PG)       |
| `alert-evaluation`   | `monitoring.healthCheck.interval` (Standard 15 s)  | Nur Master (erfordert PG)                         |
| `fleet-heartbeat`    | `monitoring.healthCheck.interval` (Standard 15 s)  | Nur Master (erfordert PG)                         |

Die reinen Master-Jobs werden in einem eigenständigen Einzelknoten-Setup
übersprungen, wenn die Auth- / Alert- / Fleet-Dienste nicht verdrahtet sind.

## Daemon-Konfiguration {#daemon-configuration}

Die eigene Konfiguration des Daemons (nicht die Projekt- bzw. Ecosystem-Konfiguration) liegt im
`DEFAULT_DAEMON_CONFIG`-Objekt — die meisten Betreiber fassen sie nie an.
Werte:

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
| `cluster.leaseTtlMs`                 | `15 000 ms`                                     |
| `cluster.heartbeatInterval`          | `2 000 ms`                                      |
| `secrets.provider`                   | `file`                                          |
| `secrets.path`                       | `~/.omnitron/secrets.enc`                       |
| `healthMonitor.intervalMs`           | `60 000` (1/min)                                |
| `healthMonitor.concurrency`          | `20`                                            |
| `healthMonitor.offlineTimeoutMs`     | `90 000`                                        |
| `healthMonitor.retentionDays`        | `90` (Uptime-Verlauf)                           |
| `healthMonitor.uptimeIntervalMs`     | `86 400 000` (24 h pro Balkensegment)           |

Überschreibbar über CLI-Flags bei `omnitron up` oder über die
Daemon-Konfigurationsdatei (erweitert — nicht Teil der Projekt-Ecosystem-Konfiguration).

### Anfragelimits der Console {#console-request-limits}

Der Daemon teilt sich einen gemeinsamen Netron-Limiter über HTTP und WebSocket. Konfigurieren Sie `requestRateLimit` in den Daemon-Einstellungen. Die Standardwerte betragen 3.000 Anfragen pro Client und 6.000 insgesamt pro 60-Sekunden-Fenster. Ein Transportwechsel oder das Öffnen eines weiteren Tabs verbraucht dasselbe Kontingent. Die veraltete Einstellung `httpRateLimit` deckt beide Listener ab. Sind beide Einstellungen vorhanden, hat `requestRateLimit` Vorrang.

Das Console-Gateway überschreibt `X-Forwarded-For` und `X-Real-IP` bei HTTP und WebSocket. Mit dem Standardwert `trustProxy: false` teilen sich Clients hinter demselben Proxy dessen Socket-Adress-Kontingent. Setzen Sie `trustProxy: true` nur dann, wenn der Zugriff auf die Upstream-Listener auf diesen vertrauenswürdigen Proxy beschränkt ist. Der lokale administrative Unix-Socket verfügt über eine eigene OS-Zugriffsgrenze. [Netron-Anfragebudgets](../titan/netron/transports.md#share-a-request-budget-across-http-and-websocket)

## RPC-Schnittstelle — Dienst `OmnitronDaemon` {#rpc-surface--omnitrondaemon-service}

Der Daemon registriert `@Service({ name: 'OmnitronDaemon' })` am
Netron-Bus. Verifiziert anhand von
[`src/daemon/daemon.rpc-service.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.40/apps/omnitron/src/daemon/daemon.rpc-service.ts).

Der Daemon prüft bei jeder Anfrage diese Rollen:

| Rolle        | Mitglieder                           | Methoden                                                                |
| ------------ | ------------------------------------ | ----------------------------------------------------------------------- |
| Control-Plane-Lesezugriff | `viewer`, `operator`, `admin`, authentifizierte `service_role` | `list`, `getApp`, `status`, `getMetrics`, `getHealth`, `getLogs`, `inspect`, `inspectInstalledArtifacts`, `getDependencyGraph`, `getWatchStatus` |
| Control-Plane-Betrieb | `operator`, `admin`, authentifizierte `service_role` | `getEnv` (geschwärzte Werte), `attestApplicationOwner` |
| `operator`   | `operator`, `admin`                  | `startApp`, `startAll`, `stopApp`, `stopAll`, `restartApp`, `restartAfterChange`, `restartAll`, `reloadApp`, `scale`, `enableWatch`, `disableWatch` |
| `admin`      | nur `admin`                          | `shutdown`, `reloadConfig`, `setMetricsEnabled`, `exec`, `revealEnv` |
| anonym       | jeder mit Socket-Zugriff             | `ping` (allowAnonymous) |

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

`scale` erfordert einen explizit deklarierten Pool-Prozess und eine positive sichere Ganzzahl (Safe Integer).
Die Methode gibt das bestehende `ProcessInfoDto` zurück; lesen Sie `processes`, um die beobachteten
`instances` und die unveränderten `declaredInstances` des ausgewählten Pools abzurufen. Die Größenänderung gilt bis zum
Neustart und lässt die automatische Skalierung aktiviert. Der Owner setzt die konfigurierten
Grenzen des Pools durch und muss `processPoolResize@1` ankündigen; ein älterer Owner
lehnt die Anfrage vor einer Änderung ab. Diese optionale Fähigkeit verhindert kein Backend-Update,
solange der Owner unverändert bleibt.

`restartAfterChange` ist die automatische Source-Refresh-Operation, die vom SDK-Watch-Modus
verwendet wird. Übergeben Sie den kanonischen Anwendungsnamen, die Generation und die
Deklarationsrevision aus `getWatchStatus()`. Der Execution-Owner muss `sourceRefresh@1`
ankündigen; er lehnt veraltete Bindungen, einen deaktivierten Watch-Modus und Anwendungen mit gepinntem Release
vor dem Neustart ab. Die Antwort ist das exakte `SourceRefreshReceipt` des Owners:
`{ process, source }`. `process` bestätigt eine neue Online-Generation;
`source` enthält dieselbe Generation mit `name`, `directory` und
`definitionRevision`. Eine spätere Bestandsabfrage darf diese Quittung nicht
ersetzen. Ein erfolgreicher Build allein beweist noch nicht, dass eine Anwendung ihn
geladen hat. Health-Probes der Anwendung bleiben von der Refresh-Quittung getrennt.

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
| `inspectSourceWatch({ name })` | Aktuelle Quellcode-Beobachtung der Anwendung und letzte Owner-Quittung |
| `getWatchStatus()`                                              | `{ enabled, watching, apps: WatchedApplication[] }` |

#### Owner- und Umgebungsinspektion {#owner-and-environment-inspection}

`attestApplicationOwner({ owner: { id, pid, startedAt }, epoch })` gibt den
sauberen Build-Zeitstempel des beobachteten Owners zurück. Der Node prüft sein aktives
Controller-Lease. Bei einem Legacy-Owner verifiziert er den überwachten Prozess und die versiegelte Runtime,
bevor er das Lease erneut prüft. Das reguläre Status-Polling führt keinen Festplatten-Scan durch.
Siehe [Zulassung von Anwendungs-Releases](./releases.md#build-and-inspect).

`getEnv({ name })` gibt geschwärzte Umgebungsvariablen-Werte zurück. `revealEnv({ name })`
erfordert Administratorrechte und gibt die Klartextwerte erst frei, nachdem die Audit-Datenbank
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

#### RPC-Interna (`admin`) {#rpc-plumbing-admin}

| Methode                                                         | Rückgabewert                     |
| --------------------------------------------------------------- | -------------------------------- |
| `exec({ name, service, method, args })`                         | `unknown` (was auch immer die aufgerufene Methode zurückgibt) |

`exec` ist der Endpunkt, über den `omnitron exec api users findById u_42` geleitet
wird. Er ist **auf Administratoren beschränkt** — der Aufruf beliebiger Methoden auf einer
verwalteten App ist eine privilegierte Operation.

## Authentifizierungsablauf {#auth-flow}

Die Authentifizierung ist bewusst nach Transportwegen aufgeteilt:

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

Die Umgehung der Authentifizierung beim Unix-Socket ist **beabsichtigt**: Der Dateimodus `0o600`
bedeutet, dass nur die UID des Daemons ihn öffnen kann. Wenn das Betriebssystem Ihnen vertraut,
auf den Socket zu schreiben, vertraut der Daemon der Anfrage. TCP und HTTP
erfordern immer ein JWT.

## Daemon-Client — `daemon-client.ts` {#daemon-client--daemon-clientts}

Die Operator-API stellt den typisierten lokalen Client über
`@omnitron-dev/omnitron/operations` bereit. Er verbindet sich mit dem Unix-Socket
des Daemon-Owners und besitzt dieselben Berechtigungen wie die lokale CLI. Belassen Sie ihn auf dem Operator-Host
und verwenden Sie ihn nicht im Browser-Code.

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

Lokale Clients und Fleet-TCP-Clients teilen sich die Verwaltung der Verbindungslebensdauer. Gleichzeitige
Aufrufe nutzen denselben Verbindungsversuch; gehaltene Service-Handles verbinden sich nach einem
Backend-Austausch erneut. Verbindungsaufbau, Erreichbarkeit und Verbindungsabbau haben jeweils eigene
Zeitgrenzen. Geht eine laufende Antwort verloren, wird der Aufruf abgelehnt, ohne ihn erneut auszuführen. Lesen Sie
[langlebige RPC-Clients](./backend-handoff.md#long-lived-rpc-clients), bevor Sie
eine Anwendung aktualisieren, die einen Client über Backend-Austausche hinweg beibehält.

## Automatischer Neustart und Backoff {#auto-restart-and-backoff}

Anwendungen erben die `supervision`-Einstellungen des Ökosystems. Überschreiben Sie diese für
eine einzelne App über `apps[].restartPolicy`. Standardmäßig dürfen in einem rollierenden
60-Sekunden-Fenster bis zu fünf automatische Neustarts beginnen. Der erste Wiederholungsversuch wartet 1 s. Spätere
Versuche im selben Fenster nutzen einen exponentiellen Backoff von bis zu 30 s.
Setzen Sie `maxRestarts: 0` oder `enabled: false` in der Neustart-Richtlinie der App, um
automatische Wiederholungsversuche zu deaktivieren.

Wenn ein klassisches Skript seine Wiederholungsversuche aufbraucht und erneut fehlschlägt, markiert der Owner es als
`crashed`, emittiert `app:escalated` und wartet zehn Minuten, bevor er es mit einem
frischen Budget erneut versucht. Bei Titan-überwachten Kindprozessen beendet ein erschöpftes Budget
die automatische Wiederherstellung dieses Kindprozesses. Ein kritischer Ausfall eines Kindprozesses eskaliert
an dessen Supervisor.

Verwenden Sie `omnitron stop <app>` während des Backoffs oder der Abkühlphase, um den ausstehenden
Start abzubrechen. Die App bleibt gestoppt, bis ein neuer Start angefordert wird. Wenn Sie bereit sind, führen Sie
`omnitron start <app>` aus. Bei einem gestoppten Stack verwenden Sie
`omnitron stack start <project> <stack>`, um dessen Anwendungen gemeinsam wiederherzustellen.

## Fehlerszenarien {#failure-scenarios}

| Szenario                                  | Verhalten des Daemons                                             |
| ----------------------------------------- | ----------------------------------------------------------------- |
| Klassische App wird während eines angeforderten Stopps beendet | App als gestoppt markieren                                        |
| Klassische App wird unerwartet beendet    | Beendigung protokollieren und die konfigurierte Neustart-Richtlinie anwenden |
| Kindprozess hängt (kein Heartbeat)        | Health-Probe schlägt fehl; Neustart nach der Schonfrist           |
| Daemon selbst stürzt ab                   | systemd / launchd startet ihn neu; persistierter SQLite-Zustand wird wiederhergestellt |
| PID in der Lock-Datei lebt noch, aber Daemon hängt | `omnitron kill` entfernt die Sperre zwangsweise                   |
| Zwei `omnitron up`-Aufrufe konkurrieren   | Der zweite verliert die PID-Sperre und beendet sich mit einem Fehler |
| Speicherfehler beim Persistieren des Zustands | Protokollierung auf Error-Ebene; In-Memory-Zustand läuft weiter; nächster Flush versucht es erneut |
| Festplatte voll                           | Zustandspersistierung und Logs schlagen deutlich fehl             |
| Cluster-Split (cluster.enabled)           | Beide Seiten können einen Leader wählen; manuelles `step-down` löst das Problem |

## Betriebshandbuch {#operating-runbook}

| Ziel                                      | Befehl                                           |
| ----------------------------------------- | ------------------------------------------------ |
| Läuft der Daemon?                         | `omnitron ping`                                  |
| Was läuft gerade?                         | `omnitron status` / `omnitron --json status`    |
| Herunterfahren erzwingen                  | `omnitron down` (geordnet) oder `omnitron kill` (sofortig) |
| Geänderte Daemon-Startrichtlinie anwenden | Einen [Backend-Austausch](./backend-handoff.md) vorbereiten und prüfen oder einen Neustart planen |
| Lock-Inhaber anzeigen                     | `cat ~/.omnitron/daemon.pid`                     |
| Austausch-/Wiederherstellungsstatus prüfen | `omnitron backend status` |

Löschen Sie `daemon-state.db` nicht, um einen Prozess zurückzusetzen: Die Datei enthält
auch Projekt- und Node-Registrierungen, die Ausführungsabsicht sowie den Backup-Index.
Das Löschen von `secrets.enc` zerstört den Dateiprovider-Vault. Stellen Sie diese
Speicher nur aus einem verifizierten Backup anhand eines geprüften Datenverlust- und
Rollback-Plans wieder her. Verwenden Sie für Prozessänderungen die regulären
Lebenszyklusbefehle für Anwendungen und Stacks.

## Anti-Patterns {#anti-patterns}

- **Manuelles Bearbeiten der Daemon-Statusdatenbank.** Der persistierte Zustand liegt
  in einer SQLite-DB (`~/.omnitron/data/daemon-state.db`), nicht in einer manuell
  editierbaren JSON-Datei. Das Schema kann sich ändern; wenn Sie direkt darin eingreifen,
  riskieren Sie einen fehlerhaften nächsten Neustart. Nutzen Sie für Statusänderungen
  vorzugsweise die CLI.
- **Zwei Daemons gegen dasselbe `~/.omnitron/` ausführen.** Sie konkurrieren um das Lock.
  Mehrere Daemons benötigen unterschiedliche Home-Verzeichnisse.
- **Den TCP-Port ohne JWT-Secret freigeben.** Jeder, der den Port erreicht, kann
  zumindest Lesezugriffe durchführen und mit Standardrollen sogar Betrieb und
  Administration übernehmen. Konfigurieren Sie die Authentifizierung, bevor Sie Port
  `9700` öffnen.
- **`kill` als Routinebehandlung einsetzen.** Ein erzwungenes Beenden überspringt das
  geordnete Herunterfahren – ausstehende Logs können verloren gehen und Kindprozesse
  werden möglicherweise an init neu angehängt. Verwenden Sie zuerst `down`.
- **Die Lock-Datei entfernen, während der Daemon läuft.** Dies führt zu einem
  inkonsistenten Zustand, in dem anschließend zwei Daemons gestartet werden können.

## Quell-Runtime aktualisieren {#updating-a-source-runtime}

Im gekoppelten Modus überwacht der Daemon die Anwendungsprozesse direkt. Ein Austausch
erfordert ein kontrolliertes Wartungsfenster. Ein residenter Owner kann laufende
Anwendungen über ein Backend-Update hinweg beibehalten. Prüfen Sie den gemeldeten
Ausführungsmodus, bevor Sie das [Übergabeverfahren](./backend-handoff.md) wählen.

1. Notieren Sie den aktiven Build, die aktivierten Stacks, die Anwendungszustände sowie
   die Prozess-IDs der Remote-Nodes. Sichern Sie die Daemon-Konfiguration, die
   Kontodatenbank, die Projekt-Registry, die Runtime-Abhängigkeiten und die für einen
   Rollback benötigten Builds. Bewahren Sie persistente Datenvolumes und bestehende
   Experiment-Registrierungen.
2. Erstellen und validieren Sie die Zielrevision separat. Verwenden Sie exakt die im
   Repository festgelegte `packageManager`-Version und testen Sie native Abhängigkeiten
   mit der vom installierten Dienst verwendeten Node-Programmdatei. Halten Sie den
   Paketmanager in einem dauerhaften Pfad bereit, der diesem Dienst zur Verfügung steht.
3. Entladen Sie den OS-Supervisor, bevor Sie einen überwachten Checkout ersetzen. Warten
   Sie, bis die zugehörigen Anwendungsprozesse beendet sind. Aktualisieren Sie saubere
   Arbeitskopien per Fast-Forward und installieren Sie aus den verifizierten Lockfiles;
   bewahren Sie andere Branches und die lokale Konfiguration.
4. Installieren Sie den Adapter jeder Quellanwendung sowie Titan aus deren festgeschriebenem
   Lockfile. Sie müssen auf ein einziges physisches Titan-Paket auflösen. Der Daemon darf
   sein eigenes SDK verwenden. Prüfen Sie die Fähigkeiten des aktiven Owners, wenn Sie
   eine ältere Installation aktualisieren. Veröffentlichte Deployments verwenden ihre
   gepinnten Framework-Artefakte.
5. Erstellen Sie den Daemon und die Console aus derselben Revision und stellen Sie
   anschließend die OS-Überwachung wieder her. Gleichen Sie jeden aktivierten Stack und
   seine Kindprozesse mit der gespeicherten Baseline ab. Ein antwortender Daemon bedeutet
   noch nicht, dass seine Anwendungen den Startvorgang abgeschlossen haben.
6. Laden Sie die Console neu und überprüfen Sie die [Zugriffskontrollen](./access.md),
   die [SSH-Host-Identität und -Sitzungen](./terminal.md), die Anwendungsintegrität sowie
   die Audit-Einträge. Bestätigen Sie bei einem lokalen Upgrade, dass die Prozesse auf
   Remote-Nodes unverändert bleiben.

Belassen Sie unveränderliche Experiment-Manifeste intakt, wenn die darin hinterlegten
Paketbäume nicht verfügbar sind. Stellen Sie die ursprüngliche Umgebung wieder her oder
erstellen Sie ein separat registriertes Experiment; eine Änderung alter Hashes würde die
Reproduzierbarkeit ungültig machen.


### Ausführungsübergabe: Architekturgrenze {#execution-handoff-architecture-boundary}

Im gekoppelten Modus besitzt der Steuerungs-Daemon die Titan-PM-Supervisoren,
Fork-IPC-Kanäle, Worker-Threads und das Anwendungs-Routing. Fork-Worker werden bei
einem Verbindungsabbruch zum Elternprozess beendet; der Parent-Death-Watchdog und der
Cold-Start-Janitor setzen diese Eigentümerschaft durch. Ein bloßes Deaktivieren von
`stopAll` oder die Wiederverwendung von PIDs würde entweder In-Process-Worker verlieren
oder nicht verwaltete Prozesse erzeugen.

Im residenten Modus nutzt ein separat überwachter Execution-Owner Titan PM, um
Anwendungsprozesse, Threads, Neustartrichtlinien, Log-Erfassung, Metriken und die
Kindprozess-Registry über Backend-Austausche hinweg zu verwalten. Omnitron behält die
Projektorchestrierung und RBAC bei und kommuniziert über authentifiziertes, lokales
Netron RPC. Bevor sich ein Controller verbinden kann, müssen ein privater Socket und
eine persistente Host-Identität verifiziert werden; die bloße Existenz einer PID ist
kein Identitätsnachweis.

Die Übertragung der Eigentümerschaft erfordert eine monoton steigende Fencing-Epoche
und genau einen aktiven Writer. Bereiten Sie den neuen Controller vor, gleichen Sie
dessen Soll-Konfiguration mit der tatsächlichen Registry des Hosts ab und übertragen
Sie dann die Writer-Lease atomar. Befehle tragen sowohl die Epoche als auch eine
Operations-ID; der Host lehnt alte Writer ab und dedupliziert Wiederholungsversuche.
Bei einem Ausfall des Controllers bleiben laufende Aufgaben weiterhin überwacht,
während neue Mutationen gestoppt werden, bis Autorisierung und Eigentümerschaft wieder
verifiziert werden können. Die Telemetrie verfügt über einen begrenzten, überwachbaren
Puffer und setzt mit Bestätigungen fort, statt Daten stillschweigend zu verlieren.

Verwenden Sie das [Verfahren zum Backend-Austausch](./backend-handoff.md), um
Fähigkeiten zu prüfen, den Kandidaten vorzubereiten, Controller umzuschalten und das
Rollback zu verifizieren. Die Migration bestehender gekoppelter Worker erfordert einen
kontrollierten Neustart; nur Worker, die bereits dem Execution-Host gehören, überstehen
spätere Updates des Steuerungs-Daemons. Unveränderliche Anwendungs-Runtimes und
Experiment-Registrierungen müssen von Controller-Upgrades getrennt bleiben.

## Siehe auch {#see-also}

- [Architektur](./architecture.md) – wie sich der Daemon in das
  Gesamtbild einfügt
- [Orchestrator](./orchestrator.md) – wohin der Daemon Anwendungen übergibt
- [Service-Referenz](./services-reference.md) – alle 19 RPC-Services
- [CLI](./cli.md) – jeder Befehl, der mit diesem Daemon kommuniziert
