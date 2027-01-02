---
sidebar_position: 10
id: "de/omnitron/observability"
slug: "/de/docs/omnitron/observability"
title: "Beobachtbarkeit"
description: "Wie Logs, Metriken, Traces und Health-Signale durch Omnitron fließen."
locale: "de"
canonicalId: "omnitron/observability"
canonicalSha256: "6dfb73d10cad112c"
---

# Beobachtbarkeit {#observability}

Überwachte Anwendungen können Logs, Metriken, Traces und Health-Signale über Titan und Omnitron ausgeben. Welche Signale verfügbar sind, hängt von den Anwendungsmodulen, der Instrumentierung und dem konfigurierten Storage ab. Ein laufender Daemon bedeutet nicht automatisch eine vollständige Instrumentierung. Die Basisausstattung erfordert kein separates Deployment von Prometheus, Loki oder Tempo.

Diese Seite beschreibt diese Pipelines Ende-zu-Ende, damit Sie wissen, an welcher
Stellschraube Sie drehen und welchen Storage Sie prüfen müssen, wenn etwas
schiefgeht.

Verifiziert gegen `apps/omnitron/src/{observability,monitoring,services}/`.

## Die vier Pipelines {#the-four-pipelines}

| Signal | Zuständigkeit | Storage | Zugriff |
| ------ | ------------- | ------- | ------- |
| **Logs** | Titan-PM-Erfassung + `LogManager` + `LogCollectorService` | Private SQLite-Zustellungsjournale; Dateien pro App; PostgreSQL/SQLite `logs` | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Metriken** | `MetricsBridge`, Titan-Storage und `OmnitronSync` | PostgreSQL auf Controllern, SQLite-Verlauf und Outbox auf Workern | CLI und Console fragen `OmnitronMetrics` ab |
| **Traces** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), schreibgepuffert | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Health** | `OmnitronHealth` (App-/Infra-Probes) + `OmnitronNodes`-Health-Monitor (Flotte) | Gleitendes Zeitfenster im State-Store / Node-Verlauf | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

## Logs {#logs}

### Erfassung, Persistenz und Replay {#capture-persistence-and-replay}

```mermaid
sequenceDiagram
  participant App as Fork or worker thread
  participant PM as Titan PM capture
  participant Journal as Private SQLite journal
  participant Backend as Omnitron backend
  participant DB as PostgreSQL or node SQLite
  participant Files as Application files
  App->>PM: stdout / stderr, including startup failures
  PM->>Journal: ID + source + capture time + message bytes
  Note over Journal: WAL + synchronous=FULL<br/>unfinished multiline records persist too
  Journal->>Files: Append with a durable file offset<br/>fsync
  Files-->>Journal: File projection confirmed
  Backend->>Journal: Read a bounded page
  Backend->>DB: Commit logs and node replication outbox together
  DB-->>Backend: Transaction committed
  Backend->>Journal: Confirm exact IDs and payload digests
  Note over Journal: Release only after both destinations confirm
```

Titan PM richtet die Ausgabeerfassung bereits vor der Einsatzbereitschaft (Readiness) ein, einschließlich für Worker, die durch einen Pool ersetzt werden. Ein einziger UTF-8-Reader verarbeitet jede Pipe vom Spawn bis zum EOF. Bei einer fehlgeschlagenen Initialisierung muss kein `WorkerHandle` existieren, bevor Ausgaben den Storage erreichen. Stdout und stderr verschiedener Prozessinstanzen werden getrennt zusammengesetzt. Derselbe kanonische Datensatz speist Dateien, die Datenbank und die Replikation.

Die lokalen Zustellungsdateien sind `data/application-logs.sqlite` und `data/backend-logs.sqlite` unterhalb des konfigurierten Omnitron-Storage-Verzeichnisses. Sie verwenden SQLite WAL mit `synchronous=FULL` und privaten Berechtigungen. Ausstehende Nachrichten und finalisierte Datensätze überdauern einen Prozesswechsel. Auf unbestätigte Logs wird keine Verdrängung nach dem Prinzip „älteste zuerst“ angewendet. Die Wiederherstellung prüft den Host-Boot und die Prozessstart-Identität des Schreibers, nicht nur dessen PID. Sie überprüft unvollständige Datensätze periodisch erneut, sodass ein vorheriges Backend, das nach der Übergabe abstürzt, diese nicht bis zu einem weiteren Neustart liegen lässt. Lässt sich die Lebensdauer des ursprünglichen Schreibers nicht verifizieren, bleiben diese Bytes mit einer expliziten Diagnosemeldung ausstehend; sie werden nicht finalisiert, solange ein Schreiber sie möglicherweise noch zusammensetzt. Unter macOS verwenden alle Prozess-Reader die Boot-Session-UUID sowie einen explizit in UTC erfassten Erstellungszeitstempel. Legacy-Zeitstempel haben ihre Zeitzone nicht gespeichert: Eine geänderte Darstellung oder eine gemischte Legacy-/UTC-Identität beweist nicht, dass der Schreiber beendet wurde. Seine unvollständigen Bytes bleiben ausstehend, bis ein natives Prozessende oder ein verifizierter Wechsel des Host-Boots festgestellt wird. Kann die Erfassung ihr Journal nicht schreiben, wird die Pipe pausiert und derselbe Frame erneut versucht. Überwachen Sie die Storage-Verfügbarkeit: Rückstau (Backpressure) kann letztlich eine Anwendung blockieren, die weiterhin in eine volle Pipe schreibt.

Eine Datenbankantwort wird erst bestätigt, nachdem die umschließende Transaktion festgeschrieben (committed) wurde. Eine PostgreSQL-Bestätigung erfordert `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` sowie eine protokollierte (logged) `logs`-Tabelle. Persistentes SQLite erfordert WAL mit `FULL`/`EXTRA` oder ein Disk-Rollback-Journal mit `EXTRA`. Die lokalen Zeilen eines Slaves und die Replikations-Outbox teilen sich eine gemeinsame Transaktion. Wiederholungsversuche behalten die ursprünglichen IDs bei; widersprüchliche Inhalte unter einer bestehenden ID werden beibehalten und gemeldet, niemals überschrieben.

Datenbank- und Outbox-Fehler nutzen Titans begrenzten Diagnose-Formatierer, einschließlich der zugrunde liegenden Verbindungsfehler eines `AggregateError` mit leerer Nachricht. Gängige Formen von Zugangsdaten werden unkenntlich gemacht. Eine fehlgeschlagene Bestätigung weist den aktuellen Drain zurück und behält dieselben Datensätze für einen späteren Wiederholungsversuch bei; während der Eigentümer-Bestätigung oder des Herunterfahrens entsteht dadurch keine unmittelbare Endlosschleife. Der CLI-Ingestionsstatus und die Console verwenden dieselbe Auslesung und zeigen Ingestions-, Lokal-Journal- und Eigentümer-Journal-Fehler getrennt an. Ein leerer Fehler, der von einem älteren Backend gemeldet wird, gilt weiterhin als Fehler – mit dem expliziten Hinweis, dass keine Details verfügbar sind.

Die Dateiprojektion hat eine eigene Bestätigung. Vor dem Anhängen zeichnet das Journal die Dateiidentität und den ursprünglichen Offset auf. Nach einem Absturz werden übereinstimmende vollständige Bytes einmalig akzeptiert; ein nachweislich unvollständiger Schreibvorgang (Partial Append) wird ab diesem Offset wiederholt (Replay). Unzusammenhängende oder ersetzte Bytes lösen eine Diagnosemeldung aus und bleiben unberührt. Rotation und Komprimierung werden mit den Anhängevorgängen serialisiert. Die Dateiaufbewahrung kann bestätigte historische Archive gemäß `maxSize`/`maxFiles` entfernen; sie verdrängt keine ausstehenden Zustellungsdatensätze.

### Zeitstempel und mehrzeilige Nachrichten {#time-and-multiline-messages}

- Eine strukturierte Nachricht behält ihren mitgelieferten Zeitstempel. PostgreSQL speichert Mikrosekunden; der ursprüngliche Zeitstempel bleibt zudem in den Erfassungsmetadaten erhalten. Die Sortierung erfindet niemals Sekundenbruchteile. Erfassungssequenz und stabile IDs sind von der Ereigniszeit getrennt.
- Unstrukturierte Nachrichten tragen den Zeitpunkt des ersten Lesens aus der Pipe durch den Elternprozess. Das ist die Erfassungszeit, kein Beleg dafür, wann der Kindprozess den Text erzeugt hat. Das Datensatzdetail kennzeichnet die Zeit als `reported`, `captured`, `inferred` oder als Legacy-Wert `observed`.
- JSON-Zeilen definieren explizite Grenzen. Eingerückte Fortsetzungen und zusammenhängendes unstrukturiertes stderr werden pro Prozess/Stream bis zur nächsten strukturierten Grenze oder 100 ms Leerlaufzeit zusammengesetzt. Beliebige Klartextausgaben besitzen kein universelles Nachrichtengrenzen-Protokoll; verwenden Sie durch Zeilenumbrüche getrenntes, strukturiertes JSON für exakte, anwendungsdefinierte Grenzen.
- Ein ausstehender mehrzeiliger Datensatz wird im Journal gespeichert, bevor er als akzeptiert gilt. Ein unterbrochener Eigentümer hinterlässt diese Bytes wiederherstellbar. Physische Zeilen über 256 KiB verwenden verknüpfte Fragmente; übergroße mehrzeilige Datensätze behalten eine Fortsetzungsreferenz. Fragmentgrenzen sind explizite Metadaten, kein verworfener Text.
- Formatierte Header nur mit Tageszeit erfordern eine Datumsableitung. Historische Ausgaben ohne Datum bleiben ungewiss; diese Implementierung erfindet für alte Dateien nicht rückwirkend Zeitstempel.

### Dateien und Startfehler {#files-and-startup-failures}

Eigenständige Apps schreiben nach `logs/{app}/app.log`; Projekt-Apps schreiben nach `projects/{project}/{stack}/logs/{app}/app.log`. Error- und Fatal-Datensätze gehen zusätzlich in `error.log`. JSON-Dateien enthalten `_omnitron`-Erfassungsmetadaten. Der Daemon schreibt in `logs/omnitron.log`. Die Standardwerte bleiben `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true`; Überschreibungen pro App nutzen `observability.logging`.

Native Entry-Guards decken Importe und die Initialisierung ab, bevor Titan verfügbar ist. Sie melden synchron einen strukturierten Fehler mit UTC-Zeit, ID, Komponente und Stack an stderr und sichern eine private Quelldatei unter `$OMNITRON_HOME/data/startup-failures`. Das nächste funktionsfähige Backend importiert diese Dateien über sein dauerhaftes Journal mit einem atomaren Import-Checkpoint. Ein wiederholter Start dupliziert die Zeile nicht. Bewahren Sie diese Quelldateien als Beleg auf; bei einem Storage-Ausfall kann stderr weiterhin das letzte verfügbare Ziel sein.

Der In-Memory-Tail ist eine begrenzte Komfortansicht. Datenbankverlauf, dauerhaft gespeicherte ausstehende Zustellungen und rotierte Dateien haben unterschiedliche Aufbewahrungsfristen und Verfügbarkeiten; ein volles Live-Fenster ist kein Beweis dafür, dass keine weiteren Datensätze existieren.

Die Dateiprojektion während `LogManager.dispose()` hat standardmäßig ein Budget von fünf Sekunden,
konfigurierbar über `LogManagerConfig.shutdownProjectionTimeoutMs`. Ein laufender
Datensatz wird abgeschlossen, bevor das Journal schließt; der nächste Datensatz wird zurückgestellt, wenn das
Budget abläuft. Dies begrenzt das Abarbeiten des Rückstaus, nicht einen feststeckenden Betriebssystem-I/O-Aufruf.
Zurückgestellte Datensätze und Anhängeabsichten (Append Intents) bleiben in SQLite erhalten und werden nach dem
nächsten Start mit denselben IDs und Offsets erneut abgespielt. Gleichzeitige Disposal-Aufrufer warten auf
denselben Abschluss. Dies verhindert, dass ein großer Rückstau abgeleiteter Dateien die Shutdown-Quittierung
des Eigentümers auf unbestimmte Zeit blockiert; ungeschriebene Datensätze werden dadurch weder verworfen noch
bestätigt. Ein explizites `flush()` außerhalb des Disposals wartet weiterhin auf die Dateiprojektion.

### Owner- und Supervisor-Journale {#owner-and-supervisor-journals}

Der residente Execution-Owner verwaltet Worker-Pools selbst dann weiter, wenn das Backend ersetzt wird. Sein strukturiertes stdout enthält Gründe für den Austausch von Workern (`max_lifetime`, `request_count`, `memory_limit`, `memory_warning`) sowie Prozessbeendigungen. Wird nur stderr aufbewahrt, gehen diese Ereignisse verloren, einschließlich der vom JSON-Logger ausgegebenen Fehler.

Generierte launchd-Jobs behalten sowohl stdout als auch stderr bei. Im residenten Modus schreibt der Owner in `$OMNITRON_HOME/execution/owner-service.log` und der Backend-Guardian in `$OMNITRON_HOME/execution/supervisor.log` (bei Überschreibung unterhalb des konfigurierten Execution-Verzeichnisses). Beim programmatischen Rendern von Units kann ein separates `stdoutLog` festgelegt werden; andernfalls teilen sich beide Streams `stderrLog`. Verworfene Pfade, relative Pfade sowie Pfade mit Steuerzeichen werden abgelehnt. Generierte systemd-Units leiten beide Streams explizit an das Journal weiter:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Diese nativen Supervisor-Journale sind vom Anwendungs-Log-Archiv und dessen Aufbewahrungsrichtlinie getrennt. Wenden Sie die Aufbewahrungsregeln des Host-Journals oder eine Dateirotation auf sie an. Das Bearbeiten einer installierten Unit verbindet die Dateideskriptoren eines laufenden Prozesses nicht neu. Prüfen Sie die alte und die neue Definition, bewahren Sie die ursprüngliche Runtime- und private Konfiguration und planen Sie einen kontrollierten Neustart des Owners ein; dadurch werden die Anwendungen des Owners neu gestartet. Eine reine Backend-Übergabe lässt das Logging des Owners unverändert. Datensätze, die bereits von einer älteren Unit verworfen wurden, lassen sich nicht rekonstruieren.

### `OmnitronLogs`-RPC {#omnitronlogs-rpc}

| Methode | Wirkung |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Einträge filtern und zurückgeben (Hinweis: Der Volltextfilter heißt `search`, nicht `grep`; Paginierung über `limit`/`offset`) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Die letzten `tail` Einträge (Standard: 100) in chronologischer Reihenfolge zurückgeben — für nahezu echtzeitnahes Tailing per Polling |
| `getLogStats()` | Exakte gespeicherte Anzahlen und Archivbereich; eine analytische Abfrage, kein Health-Check für Polling |
| `getIngestionStats()` | Erfassungsfähigkeit, dauerhaft ausstehende Datensätze/Bytes, Owner-Fehler, letzter bestätigter DB-Commit und letzter Schreibfehler; kostengünstig per Polling abfragbar |

`streamLogs` ist ein polling-freundlicher Aufruf für „aktuelle Einträge“ und kein Push-Abonnement. `since` schließt seine Zeitstempelgrenze ein; deduplizieren Sie anhand der Zeilen-ID. Die Antwort ist durch `tail` begrenzt, verwenden Sie daher `queryLogs`, um vollständige historische Zeitfenster oder Lastspitzen zu untersuchen, die größer als das Live-Tail sind.

### CLI {#cli}

```bash
omnitron logs --status              # same persistence verdict as Console Logs
omnitron --json logs --status       # structured queue, capability and commit evidence
omnitron logs                       # daemon log
omnitron logs api                   # one app
omnitron logs api -f -l warn -g err # follow + level filter + regex
omnitron logs api --file            # read directly from files (bypass daemon)
omnitron --json logs api            # JSON envelope with source and entries
omnitron logs sample/production/mail --node worker-1 -n 100
```

### Diagnosewerte interpretieren {#interpreting-diagnostics}

Die Ansicht **Logs** in der Console und `omnitron logs --status` verwenden denselben Wert von `OmnitronLogs.getIngestionStats()`. Zur Verifizierung von Remote-Starts paginiert der ausschließlich für `service_role` verfügbare RPC `OmnitronLogs.readLocalLaunchLogs(...)` empfängerlokale Zeilen der `logs`-Datenbank (`nodeId IS NULL`), begrenzt auf bestätigte Anwendungs-Handles und ein Start-Zeitfenster (er liest keine rohen lokalen stdout/stderr-Dateien). Der Status beschreibt das verbundene Backend; die Auswahl eines Remote-Nodes in der Log-Tabelle macht einen lokalen Ingestion-Zähler nicht zu einem Nachweis für den Remote-Node. Prüfen Sie die Node-Replikationsdiagnose für den Remote-Zustellungspfad.

`lastCommitAt` bezeichnet einen erfolgreichen Datenbank-Commit, nicht den Zeitstempel des neuesten Ereignisses. `journal.pending` umfasst Datensätze, die auf ihre Zustellung warten, und `journal.assembling` kennzeichnet Nachrichten, die noch zusammengesetzt werden. `ownerPending` ist der beobachtete Rückstau beim Owner. `lastError`, `ownerError` und Journal-Fehler erklären Fehlschläge; eine Null in einem nicht verfügbaren oder älteren Backend ersetzt niemals einen Nachweis. Die Zähler beschreiben die Lebensdauer dieses Collectors und sind kein Beweis dafür, dass historische Daten nie verloren gegangen sind.

`capture: legacy-owner` bedeutet ausdrücklich, dass dem laufenden Owner das dauerhafte Protokoll fehlt. Ein reines Backend-Update kann dessen alte Kürzungen, den flüchtigen Ereignis-Rückstau oder fehlende Pipe-Zeitstempel nicht beheben. Die Aktualisierung des Owners erfordert einen genehmigten Anwendungsneustart. Verwenden Sie kein Legacy-Backend zusammen mit einem neuen Owner als stilles Rollback: Stellen Sie stets ein passendes Owner/Backend-Paar wieder her und bewahren Sie dabei alle Journale auf.

Sichern Sie vor dem Ersetzen eines Legacy-Owners das genaue Owner/Backend-Release-Paar, die Supervision-Konfiguration, das Anwendungsinventar, die Neustart-Konfiguration sowie Online-SQLite-Backups. Bereiten Sie den Kandidaten und das Rollback mit demselben Abhängigkeitsabschluss vor. Bevor Sie Anwendungen stoppen, lesen Sie deren Bootstrap-Deklarationen in isolierten Prozessen aus – unter Verwendung des Kandidaten, der tatsächlichen Node-Programmdatei und Preload-Argumente des Hosts sowie des Arbeitsverzeichnisses des Daemons. Eine reine Paket-Import-Prüfung testet das Laden in Kindprozessen nicht. Framework-Preloads müssen auch dann aus der installierten Runtime aufgelöst werden, wenn der Daemon sein Arbeitsverzeichnis wechselt; bewahren Sie das Verzeichnis auf, das den Anwendungsdefinitionen angezeigt wird.
Fahren Sie die Anwendungen kontrolliert herunter (Graceful Drain), stoppen Sie beide Supervisoren, ersetzen Sie Owner und Backend gemeinsam als geprüftes Paar und stellen Sie anschließend das gesicherte Inventar sowie den Watch-Zustand wieder her. Ein Neustart des Owners kann bestehende Pipes und Worker-Threads nicht übertragen; er erfordert ein kontrolliertes Wartungsfenster für die Anwendungen, selbst wenn reguläre Backend-Übergaben nahtlos verlaufen.

Akzeptieren Sie den Übergang erst, nachdem CLI und Console eine dauerhafte Erfassung melden, die Datenbank einen bestätigten Commit aufweist, keine Owner-/Journal-Fehler vorliegen und ausstehende Datensätze quittiert wurden. Prüfen Sie den Zustand der Anwendungen, den RPC-/Replikationsfortschritt sowie unveränderliche Experiment-Identitäten als separate Kontrollen. Ein laufender Prozess allein reicht nicht aus. Ein Rollback stellt das gesicherte Release-Paar und die Supervision-Konfiguration wieder her und behält dabei alle aktuellen Daten und Zustellungsjournale bei; stellen Sie keinen alten Datenbank-Snapshot über neuere Schreibvorgänge hinweg wieder her. Historische Datensätze ohne ursprünglichen Erfassungsnachweis behalten diese Einschränkung nach dem Upgrade bei; ihre ursprünglichen Zeitstempel lassen sich durch nachträgliches Umbenennen nicht rekonstruieren.

Die kompakten Log-Zeilen zeigen die Ereigniszeit; erweiterte Metadaten enthalten die Erfassungs-ID, den Prozess, den Stream, die Sequenz, den vollständigen Zeitstempel und die Zeitbasis. Das CLI-JSON enthält dieselben Metadaten. `LogEntryDto.timestamp` bleibt aus Kompatibilitätsgründen in Epoch-Millisekunden; nutzen Sie die Metadaten, um die ursprüngliche Nachkommagenauigkeit einzusehen.

## Metriken {#metrics}

### Ablauf {#flow}

Der Daemon erfasst Prozessbeobachtungen über Titan. Worker-Messwerte (Samples) gelangen in einer einzigen SQLite-Transaktion in die lokale Historie und in die Replikations-Outbox. Der Controller ruft ausstehende Einträge ab und schreibt die resultierende Historie in PostgreSQL. CLI und Console lesen dieselbe Speicherdiagnose aus. Siehe den [Metrik-Datenfluss](./architecture.md#data-flow--metrics-aggregation).

### Metrikpersistenz und -bestätigung {#metric-persistence-and-confirmation}

Die Metrikhistorie des Daemons nutzt die SQL-Adapter von Titan: PostgreSQL auf Mastern und SQLite auf aktualisierten Slave-Daemons. Historienabfragen der Console, CLI-Diagnosen und der Health-Indikator `metrics-storage` beziehen sich auf denselben Speicher. Eine zweite, reine Schreib-Metriktabelle wird nicht gepflegt.

- Ein lokaler Erfassungsaufruf stellt eine Messung in die Warteschlange. `flush()` bestätigt, dass der ausgewählte Speicher die eingereihten Schreibvorgänge abgeschlossen hat; `recordDurable()` gibt eine persistente Commit-Quittung zurück oder lehnt ab.
- Ein Slave committet jede Metrik und ihren Replikations-Outbox-Eintrag atomar. Seine ausstehende Warteschlange überdauert den Austausch des Daemons sowie Datenbank-Wiederverbindungen.
- Ein Master committet die empfangene Metrik und das `sync_ingested`-Ergebnis atomar. Eine ausbleibende Antwort belässt denselben Quelleintrag im Status ausstehend; ein Replay liefert das bestehende Ergebnis zurück, ohne die Metrik zweimal zu schreiben.
- Ursprüngliche Messzeitstempel und Source-Node-Labels bleiben über den Transport hinweg erhalten. Jeder Polling-Zyklus führt genau einen Prozess-Sampler aus (was doppelte gleichzeitige Sampler verhindert), und die Live-Prometheus-Registry stellt exakt die durch Replikation committeten Samples bereit statt unbestätigter zwischengespeicherter Werte; sie ist nicht die Historiendatenbank. Wenn die PostgreSQL-Retention durch langsame Schreibvorgänge verzögert wird, prüft eine überfällige Bereinigung lokale Writer-/Backlog-Ruheintervalle zwischen Replica-Commits, bevor ein erneuter Versuch erfolgt.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

Der erste Befehl enthält `storage.status` sowie dieselbe Zusammenfassung und Detailansicht, die auf der Seite Metrics in der Console angezeigt werden. Sowohl CLI als auch Console interpretieren `MetricsStorageStatus` über `metricsStorageReading(status, now?)` aus `@omnitron-dev/omnitron/metrics-storage-reading` und liefern `{ severity, summary, detail }`. Dabei wird zwischen persistentem, flüchtigem und unbekanntem Speicher, eingereihten Samples/Bytes, abgeschlossenen Schreibvorgängen, Fehlern, Retention-Fehlern (einschließlich zurückgestellter PostgreSQL-Vacuum-/WAL-/Zeitbudget-Durchläufe), beabsichtigtem Archiv-Sampling (`sampledOut` hängt `"<N> periodic readings kept live only by archive policy"` an `detail` an, ohne eine Warnung in `issues` auszulösen) und bekannten Verlusten (`droppedSamples`) unterschieden. Erfassungs- und Schreibzähler beschreiben die aktuelle `MetricsService`-Instanz, einschließlich bestätigter Wiederholungsversuche. Importierte Historien und eingehende Replikations-Commits verfügen über eigene Nachweise; Zähler für Replikationsquittungen behalten ihre Tracking-Epoche auf dem Datenträger bei. Ein erfolgreicher RPC-Aufruf oder eine leere Warteschlange ersetzt keine Datenbankbestätigung.

#### Schutz der Virtual-Host-Reserve und adaptive Archivierungskadenz {#virtual-host-reserve-protection}

Auf einem verwalteten Master-Daemon mit konfigurierten virtuellen `storageRoots` (siehe [Speicher-Roots und Batch-Reservierungen](./infrastructure.md#storage-roots-and-batch-reservations)) verdrahtet der DI-Container `ControllerMetricsStorage` anstelle des einfachen `PostgresMetricsStorage`:

- **Pre-Write-Host-Reserve-Guard**: Vor dem Öffnen einer PostgreSQL-Metrikschreib- oder Quittungstransaktion prüft der Controller sowohl den `vm`- als auch den `backing`-Storage-Root erneut (erfordert unveränderten Policy-Digest und aktuelle Beobachtungen `< 30_000 ms`), zieht nicht abgerechnete Batch-Speicherreservierungen (`reservedHostBytes`) ab und verlangt auf beiden Volumes einen verbleibenden Spielraum (Headroom) oberhalb von **`1/16` der jeweiligen Volume-Reserve**. Fällt eines der beiden Volumes unter diesen Schwellenwert oder fehlt dessen Messwert bzw. ist abgelaufen, wird der Schreibvorgang zurückgestellt, ohne eine PostgreSQL-Transaktion zu öffnen; automatische Schwellenwert-Flushes weichen auf das geplante `flushInterval` zurück, während Retention-Läufe (`cleanup`) weiterhin ausgeführt werden. Ein Pufferüberlauf erhöht `droppedSamples`.
- **Adaptive Archivierungskadenz mit Hysterese**: Startet konservativ im Pressure-Modus (`60_000 ms` Archivierungskadenz für wiederholte Daemon-, App-, Status- und Prometheus-Scrape-Gauges), wechselt zur vollen Frequenz (`0 ms` für Daemon-/App-/Status-Gauges, `5_000 ms` für Prometheus-Scrape-Gauges), sobald der minimale Headroom über `vm` und `backing` das **`3×` der Reserve** erreicht, und kehrt unterhalb von **`2×` der Reserve** in den Pressure-Modus zurück.
- **Immer archivierte Signale und Live-Aktualität**: Statusänderungen (`app_status`, `app_restarts`, `app_instances`, Request-/Fehlerzähler), Uptime-Resets, Samples mit Caller-IDs, `recordTyped` und `recordDurable` umgehen das Sampling immer. Ausgelassene periodische Beobachtungen erhöhen `sampledOut` (niemals `droppedSamples`), aktualisieren aber weiterhin den In-Memory-Live-Cache (begrenzt auf `10_000` Einträge, geleert bei `evictApp`), sodass `getLatest()` und `getSnapshot()` aktuell bleiben, selbst wenn der Schreibpuffer voll ist.

Die Migration `015_persistent_metrics` erstellt Titans Tabelle `metrics_samples` und Indizes über Omnitrons bestehenden Kysera-gestützten Migrations-Lifecycle. Bei einem residenten Backend bereiten Sie den geprüften additiven Schemaübergang vor der Übergabe vor und wenden ihn an; behalten Sie dessen exakte Rollback-Runtime und Quittung bei. Führen Sie für ein Rollback des Backends keine Down-Migration aus. Slave-Updates verwenden den lokalen SQLite-Schema-Initialisierer. Anwendungen benötigen keine direkte Kysera-Abhängigkeit.

Alte unbestätigte Quittungen werden als historischer Nachweis aufbewahrt. Ein Upgrade kann sie nicht nachträglich zertifizieren. `omnitron --json node reconcile <node>` vergleicht aufbewahrte Metrik-Payloads mit der Datenbank; `--restore` stellt fehlende Samples explizit wieder her und zeichnet neue Commit-Nachweise auf. Ursprüngliche Angaben bleiben unverändert. Console und CLI zeigen nachträgliche Verifizierungen/Wiederherstellungen getrennt an; siehe [Grenzen der Abstimmung und Wiederherstellung](./cluster.md#reconcile-historical-metric-receipts). Ein Master-Update verbessert die Bestätigung für neue Auslieferungen sofort; der Quell-Polling-Producer wechselt erst nach dem Update seines Backends auf die atomare Outbox.

Gewöhnliche Erfassungspuffer sind vor dem Commit begrenzt und flüchtig. Der Standard liegt bei 50.000 Samples / 16 MiB; ein Überlauf wird gemeldet und niemals als persistiert bestätigt. Die Diagrammhistorie nutzt `monitoring.metrics.historyMaxAge` (Standard `7d`), das an Titans Retention-Policy übergeben wird. Beispielsweise behält `historyMaxAge: '24h'` einen Tag bei. Das veraltete numerische Feld `monitoring.metrics.retention` steuert die SQL-Historie nicht. Das Bereinigen der Diagrammhistorie und das Bereinigen ausgelieferter Replikationseinträge sind getrennte Vorgänge. Siehe den [Titan-Metrik-Vertrag](../titan/modules/metrics.mdx) für dauerhafte Aufrufe, Datenbankeinstellungen, Abfragebudgets und optionale Speicheradapter.

### Producer-Seite — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` ist die Daemon-interne Bridge, die:

- Den von Daemon-Diensten gemeinsam genutzten `MetricsService` bereitstellt.
- Daemon-interne Metriken (RPC-Aufrufzahlen, App-Supervision-Ereignisse, Ergebnisse des Infra-Reconcilers) im selben Takt wie App-seitige Metriken in den Speicher überträgt.
- Daemon-weite `omnitron_*`-Zeitreihen neben App-spezifischen Zeitreihen erzeugt und App-spezifische Prometheus-Scrape-Gauges in einem einzigen, mit Zeitstempel versehenen `recordBatch()`-Aufruf innerhalb von `refreshAppGauges()` veröffentlicht, sodass Live-Gauges aktuell bleiben, während Archiv-Schreibvorgänge durch die Speicher-Policy begrenzt werden.

### Anwendungsmetriken und Worker-Replikation {#application-metrics-and-worker-replication}

Importieren Sie `TitanMetricsModule` für anwendungsspezifische Instrumente. Eine In-Memory-Anwendungs-Registry hält Samples in diesem Prozess vor. Konfigurieren Sie einen persistenten Speicheradapter, wenn die Anwendung ihre eigene aufbewahrte Historie benötigt. Der [Titan-Metrik-Leitfaden](../titan/modules/metrics.mdx) behandelt das Aufzeichnen, Abfragen und Leeren (Flushing) von Samples.

Der Daemon erfasst Messwerte der von ihm überwachten Prozesse. Ein Worker schreibt Samples und Replikationseinträge in einer einzigen SQLite-Transaktion. Der Controller zieht Einträge über das authentifizierte Mesh ab, committet Auslieferungsnachweise und bestätigt der Quelle. Verwenden Sie `omnitron --json metrics` und Node-Diagnosen, um Persistenz und den Replikations-Backlog zu prüfen. Ältere Quellen können eine andere Nachweisabdeckung aufweisen.

### Lese-Seite — `OmnitronMetrics` (aus `titan-metrics`) {#read-side--omnitronmetrics-from-titan-metrics}

Der Daemon registriert seine rollengeschützte `OmnitronMetricsRpcService`-Fassade über dem Metrikdienst von Titan. Die Webapp und die CLI nutzen dieselben Verträge.

Siehe die [titan-metrics-Dokumentation](../titan/modules/metrics.mdx) für die vollständige API — `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus` sowie eingeschränkte Wartungsoperationen.

### Prometheus-Scrape-Endpunkt — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` betreibt einen schlanken eigenständigen HTTP-Server *neben* der RPC-Schnittstelle, sodass ein bestehendes Prometheus den Daemon direkt scrapen kann:

- `GET /metrics` → Prometheus-Exposition im Format text/plain (`metrics.getPrometheusText()`, nachdem App-spezifische Gauges in einem einzigen Batch aktualisiert wurden). Unter `ControllerMetricsStorage` halten gleichzeitige `/metrics`-Scrapes die Live-Exposition aktuell, während die Archivpersistenz von `omnitron_app_*`-Gauges bei ausreichend Headroom auf höchstens einmal alle `5 s` oder bei Speicherplatzdruck auf `60 s` begrenzt wird (Statusübergänge, Neustart-Änderungen und Uptime-Resets werden sofort aufgezeichnet). Diese Exporter-Zeitreihen sind außerdem von `acceptsSnapshotMetric` ausgeschlossen, sodass das Scrapen von `/metrics` keine Prozess-Liveness in `getLatest()` / `getSnapshot()` vortäuschen oder auffrischen kann.
- `GET /healthz` (und `/health`) → `ok` für Liveness-Probes.
- Alles andere → 404; Nicht-GET → 405.

Der Omnitron-Daemon bindet `MetricsServer` an **`127.0.0.1`** auf `httpPort + 3` (≈ `9803`), ohne die Felder `host` oder `authToken` in der `config.json` des Daemons freizugeben — um einen Daemon aus der Ferne zu scrapen, richten Sie einen Reverse-Proxy oder einen SSH-Tunnel zu `127.0.0.1:<httpPort + 3>` ein. Wenn Sie `MetricsServer` programmatisch instanziieren (`MetricsServerOptions`), können Sie `host` (z. B. `0.0.0.0`) zusammen mit einem Bearer-Token (`authToken`, auf `/metrics` zeitkonstant verglichen, während `/healthz` öffentlich bleibt; eine Nicht-Loopback-Bindung ohne Token protokolliert eine deutliche Warnung) festlegen.

Die Ausgangsbasis „kein separates Prometheus bereitzustellen“ gilt also weiterhin — wenn Sie jedoch *tatsächlich* Prometheus betreiben, ist dies der Endpunkt, auf den Sie es verweisen sollten, anstatt auf den RPC-Lesepfad.

### Aggregierte Metriken — `AggregatedMetricsDto` {#aggregated-metrics--aggregatedmetricsdto}

`OmnitronDaemon.getMetrics({name?})` gibt zurück:

```typescript
interface AggregatedMetricsDto {
  timestamp: number;
  apps: Record<string, {
    cpu:           number;
    memory:        number;
    traffic:       'measured' | 'not-reported';
    requests?:     number;
    errors?:       number;
    clientErrors?: number;
    probes?:       number;
    held?:         number;
    latency?: {
      p50: number; p95: number; p99: number;
      mean: number; max: number; count: number; windowMs: number;
    } | null;
  }>;
  totals: {
    cpu:    number;
    memory: number;
  };
}
```

Dies ist der kanonische Snapshot darüber, „was jeder gerade verbraucht“ — er wird von den Übersichtskacheln des Dashboards verwendet.

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # local PostgreSQL lock/wait, databaseBytes, relation and metrics_samples index sizes
```

`--local-postgres-waits` misst Relationsgrößen (`metrics_samples`, `logs`, `sync_ingested`) sowie einzelne Indexgrößen und Scan-Zahlen von `metrics_samples`, bevor das gesamte `databaseBytes` der Datenbank berechnet wird, sodass ein Timeout für die gesamte Datenbank niemals pro-Tabelle- oder pro-Index-Messungen verwirft.

Verwenden Sie für Zeitreihenabfragen (`OmnitronMetrics.querySeries`) die Webapp — `OmnitronMetrics` ist ein vom Daemon gehosteter Dienst und daher nicht über `omnitron exec` erreichbar (welches Dienste anspricht, die innerhalb einer verwalteten App laufen).

## Traces {#traces}

### Ablauf {#flow-1}

```mermaid
sequenceDiagram
  participant App as App process
  participant Producer as Authorized trace producer
  participant TC as OmnitronTraces service
  participant Store as Postgres (OmnitronDatabase)
  participant UI as Webapp / CLI

  App->>Producer: Finished application span
  Producer->>TC: ingestSpan or ingestBatch
  TC->>TC: buffer span (flush at 500 or every 5s)
  TC->>Store: flush batch (INSERT)
  UI->>TC: getTrace({traceId}) | queryTraces(filter) | getServiceMap()
  TC->>Store: SQL query
  Store-->>UI: trace(s) / service map
```

### `OmnitronTraces`-RPC {#omnitrontraces-rpc}

| Methode | Wirkung |
| ------- | ------- |
| `ingestSpan(span)` | Einen Span übermitteln |
| `ingestBatch({spans})` | Mehrere Spans übermitteln |
| `getTrace({traceId})` | Einen Trace (alle zugehörigen Spans) abrufen |
| `queryTraces(filter)` | Nach Service / Operation / Dauer / Tags / Zeit filtern |
| `getServiceMap()` | Abgeleiteter Aufrufgraph `service_a → service_b` |

Die Speicherung ist **Postgres-gestützt**, kein In-Memory-Ringpuffer: `TraceCollectorService` puffert Schreibvorgänge von Spans (und flusht an `OmnitronDatabase`, sobald der Puffer 500 Spans erreicht oder alle 5 s), und `getTrace` / `queryTraces` / `getServiceMap` führen SQL-Abfragen gegen diese Tabelle aus.

### `TraceFilter` {#tracefilter}

```typescript
interface TraceFilter {
  service?:    string;
  operation?:  string;
  minDuration?: number;        // ms
  maxDuration?: number;
  from?:       string;         // ISO timestamp
  to?:         string;
  tags?:       Record<string, string>;
  limit?:      number;
}
```

### CLI {#cli-2}

Kein eigener `omnitron traces`-Befehl. `OmnitronTraces` ist ein vom Daemon gehosteter RPC-Dienst, und `omnitron exec` erreicht nur Dienste *innerhalb einer verwalteten App* (das Routing erfolgt nach App-Namen) — daher wird die Trace-API über die `/traces`-Seite der Webapp statt über die CLI genutzt.

## Betriebsfehler {#operational-failures}

Der [Diagnose-Leitfaden](./diagnostics.md) beschreibt die Fehlererfassung, den
Wiederherstellungsstatus in CLI und Console sowie die optionale Zustellung über
Titan-Benachrichtigungen. Der Runtime-Indikator meldet ungelöste Daemon-Fehler
unabhängig vom Zustand der App-Prozesse und der Infrastruktur.

### Alarmregel-Grammatik und -Validierung — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

Die Daemon-Auswertung, die Regelformulare in der Console und `omnitron doctor`
nutzen gemeinsam ein abhängigkeitsfreies Modul, `@omnitron-dev/omnitron/alerts`,
sodass Regeln, die der Evaluator nicht parsen kann, bereits vor der Erstellung
abgelehnt werden, anstatt stillschweigend grün zu bleiben.

Die fünf akzeptierten Ausdrucksformen (`ALERT_EXPRESSION_FORMS`, zusammengefasst
in `ALERT_EXPRESSION_HELP`) sind:

| Ausdrucksform | Regeltyp (`alertRuleTypeOf`) | Bedeutung |
| --- | --- | --- |
| `app.<name\|*>.status != <status>` (oder `==`) | `'health'` | Statusprüfung des Anwendungsprozesses |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | CPU- oder Arbeitsspeicher-Schwellenwert (`>`, `<`, `>=`, `<=`) |
| `infra.<name\|*>.health != <status>` (oder `==`) | `'health'` | Health-Prüfung des Infrastruktur-Containers |
| `host.disk.free <op> <bytes>` | `'metric'` | Verfügbare Bytes im Host-Dateisystem (`>`, `<`, `>=`, `<=`) |
| `host.storage.health == degraded` | `'health'` | Beeinträchtigung des Linux-RAID- / NVMe-Speichers |

```typescript
import {
  ALERT_RULE_LIMITS,
  ALERT_SEVERITIES,
  alertRuleTypeOf,
  isAlertExpressionParseable,
  readAlertRuleFields,
  severityRank,
} from '@omnitron-dev/omnitron/alerts';

isAlertExpressionParseable('app.api.cpu > 85'); // true
alertRuleTypeOf('app.api.cpu > 85');            // 'metric'
severityRank('warning');                        // 1 (info=0, warning=1, critical=2)

const { fields, problems } = readAlertRuleFields(
  {
    name: 'High API CPU',
    expression: 'app.api.cpu > 85',
    severity: 'warning',
    forDuration: 60,
    summary: 'API CPU exceeded 85%',
  },
  false,
);
// problems is [] when valid; limits are enforced from ALERT_RULE_LIMITS
// ({ name: 100, expression: 200, summary: 500, forDuration: 86_400 }).
// ALERT_SEVERITIES is ['info', 'warning', 'critical'].
```

Übergeben Sie `partial = true` an `readAlertRuleFields(input, true)`, wenn Sie
ein Patch-Update (`OmnitronAlerts.updateRule`) validieren, damit ausgelassene
Felder weiterhin fehlen. `@omnitron-dev/omnitron/alerts` exportiert außerdem
`ALERT_QUERY_LIMIT`, die gemeinsame Obergrenze für Alarmlisten-Abfragen über
Daemon und Console hinweg. Regelaktualisierungen und -löschungen akzeptieren ein
optionales `expectedRevision` (`AlertRuleTarget`), um vor gleichzeitigen
Bearbeitungen zu schützen, während `getActiveAlerts({ inboxFor })` und
`markNotificationsRead({ inboxFor, ids })` private Lesebestätigungen
synchronisieren.

### Ergebnisse von Audit-Zeilen — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` und die Audit-Ansicht der Console teilen sich
`@omnitron-dev/omnitron/audit-outcome`, um ohne Node-Abhängigkeiten zu
klassifizieren, wie eine auditierte Aktion geendet hat:

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` liest `details.outcome` (`'ok' | 'partial' | 'failed'`) oder fällt
auf `'failed'` zurück, wenn `action` auf `.failed` endet (und gibt `null` zurück,
wenn keines von beiden erfasst ist). `outcomeReason` extrahiert `details.notUp`
für `'partial'`-Zeilen sowie `details.error` / `details.message` für
`'failed'`-Zeilen zusammen mit dem Quellschlüssel, sodass Aufrufer diesen in den
verbleibenden Detailfeldern nicht wiederholen.

### Alarmzustellung von einem Node überprüfen {#alert-drill}

Kann der Controller einen kritischen Vorfall von einem Remote-Worker anzeigen?
Ein Administrator kann einen als **TEST** markierten Vorfall über das
eingebundene Mesh senden. Dies schreibt ein echtes Ereignis in den Verlauf der
Alarme. Wählen Sie einen registrierten Remote-Node und verwenden Sie dessen
vollständige ID.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Beobachtung | Was sie belegt |
| --- | --- |
| Ein ausgestelltes Ticket und eine Event-ID | Der Worker hat den Test in die Warteschlange gestellt. Die Zustellung steht noch aus. |
| Bestätigter Nachweis | Der Controller hat die aufbewahrten Empfangsbestätigungen für dieses Ereignis verifiziert. |
| Ein passender aufgelöster Verlaufseintrag | Der Test erscheint in den aktuellen Alerts des Controllers für diesen Node, mit den ursprünglichen Auslöse- und Auflösungszeiten. |

Die CLI prüft alle drei Phasen. Wenn es zu einer Zeitüberschreitung kommt,
bewahren Sie das zurückgegebene Ticket und sämtliche Nachweise auf. Untersuchen
Sie dieses Ticket mit `OmnitronNodes.inspectAlertDrill`, bevor Sie eine weitere
Übung auslösen. Ein neuer Befehl erzeugt einen weiteren Vorfall. Das Ergebnis
deckt den Alerts-Verlauf des Controllers ab. Überprüfen Sie externe
Benachrichtigungskanäle separat.

Fügen Sie `--reconnect` nur in einem Wartungsfenster mit untätigen Daemons
hinzu. Diese Option verbindet den Management-Link des ausgewählten Nodes vor
der Zustellung neu.

## Zustand (Health) {#health}

Zwei Ebenen: **App-/Infra-Health** (On-Demand-Probes über `OmnitronHealth`)
und **Node-Health** (maschinenübergreifende Verfügbarkeit). Darüber liegen
**titan-health-Indikatoren**, die den Live-Zustand für die eigene
`/health`-Zusammenfassung des Daemons verdichten.

### `OmnitronHealth` — aktives Probing {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`,
bereitgestellt als `OmnitronHealth`) kombiniert den Anwendungszustand des
Orchestrators mit aktiven HTTP-/TCP-Probes. CLI, Console und Agent-Tools lesen
diesen gemeinsamen Dienst:

- **Application health** — Domänenprüfungen, die vom überwachten Worker
  zurückgegeben werden. Eine fehlgeschlagene Prüfung oder ein fehlgeschlagener
  RPC bleibt sichtbar, auch wenn der Prozess online ist.
- **Declared readiness** — Konfigurierte Readiness-Messungen ersetzen einen
  angenommenen HTTP-Endpunkt, wenn sie von der Anwendung bereitgestellt werden.
- **HTTP** — GET `/health` auf dem veröffentlichten Port der Anwendung; erwartet
  HTTP 200.
- **TCP** — Verbindung zu den veröffentlichten Ports deklarierter
  Infrastrukturdienste herstellen.
- **Process liveness** — Wird separat gemeldet und überschreibt keine
  fehlgeschlagenen Prüfungen.

Health-Hooks sollten `{ status, checks: [{ name, status, message }] }`
zurückgeben. Benutzerdefinierte `details`-Felder sind nicht Teil dieses
Vertrags: Geben Sie den umsetzbaren Grund im Feld `message` einer Prüfung an.
Ein Hook, der lediglich das Urteil `degraded` oder `unhealthy` zurückgibt, führt
dennoch dazu, dass der Gesamtbericht fehlschlägt.
`omnitron --json health-check [app]` gibt dieselben Prüfungen mit einem
Exit-Code ungleich null für einen `unhealthy`- oder `degraded`-Bericht zurück.

```mermaid
sequenceDiagram
  participant Caller as CLI / webapp
  participant HC as OmnitronHealth (HealthCheckService)
  participant App as App process / container

  Caller->>HC: checkApp / checkApps / checkInfrastructure / checkAll
  HC->>App: HTTP GET health endpoint / TCP connect
  App-->>HC: 2xx / socket accepted
  HC-->>Caller: HealthReport { overall, checks[] }
```

### `AppHealthIndicator` {#apphealthindicator}

`apps/omnitron/src/monitoring/app-health.indicator.ts` ist ein
titan-health-Indikator (Name `'apps'`) — **kein** Netzwerk-Prober. Er liest
`orchestrator.list()` und bewertet nach *Prozessstatus*: `healthy`, wenn alle
verwalteten Apps online sind, `degraded`, wenn einige abgestürzt/fehlerhaft
sind, `unhealthy`, wenn eine `critical`-App ausgefallen ist. Er speist die
aggregierte `/health`-Zusammenfassung des Daemons, nicht den oben beschriebenen
HTTP-/TCP-Probe-Pfad pro App.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` ist das
Infrastruktur-Gegenstück (Name `'docker'`). Verbunden mit dem
Infrastruktur-Health-Kontext des Projektmanagers fragt dessen Methode `check()`
Docker aktiv über `listManagedContainers({ orThrow: true, consoleEvidence: true })`
ab, schlägt mit `unhealthy` fehl, wenn Docker nicht antwortet, und bewertet
verwaltete Container anhand des lokalen Stack-Intents (erforderlich, absichtlich
inaktiv, stillgelegt oder ungelöst — siehe
[Containerstatus und Stack-Intent](./diagnostics.md#container-state-and-stack-intent)).

### `OmnitronHealth`-RPC {#omnitronhealth-rpc}

| Methode | Wirkung |
| ------ | ------ |
| `checkApp({appName, port?})` | Eine App bei Bedarf prüfen |
| `checkApps()` | Jede App prüfen |
| `checkInfrastructure()` | Jeden Infra-Container prüfen |
| `checkAll()` | Vollständiger Plattform-Health-Bericht |

### `OmnitronNodes`-Health (maschinenübergreifend) {#omnitronnodes-health-cross-machine}

Für Flotten-Nodes (registriert in `OmnitronNodes`) läuft der
**health-monitor** separat:

| Parameter | Standard |
| --------- | ------- |
| `intervalMs` | `60_000` (1/Min.) |
| `concurrency` | `20` |
| `offlineTimeoutMs` | `90_000` |
| `startupTimeoutMs` | `120_000` |
| `pingEnabled` | `true` (ICMP) |
| `pingTimeout` | `5_000` |
| `sshTimeout` | `10_000` |
| `omnitronCheckTimeout` | `15_000` |
| `retentionDays` | `90` |
| `uptimeIntervalMs` | `86_400_000` (24 h pro Uptime-Balkensegment) |

Der Verlauf pro Node wird 90 Tage lang gespeichert und in der Webapp als
grüne/gelbe/rote **Uptime-Balken** dargestellt.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## Zusammengefasst — was der Daemon speichert {#putting-it-together--what-the-daemon-stores}

Das Standard-Speicherverzeichnis ist `~/.omnitron/`; `OMNITRON_HOME` und
explizite Speichereinstellungen können es verlagern. Ausgewählte Dateien sind
unten dargestellt. Anwendungsnamen und Namen rotierter Archive hängen vom
registrierten Stack und den Aufbewahrungseinstellungen ab.

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — Lokale Registries, verschlüsselter Secrets-Vault (`state_kv`), Ausführungs-Intent und -Status
  - `application-logs.sqlite` — Dauerhaftes Anwendungsausgabe-Journal
  - `backend-logs.sqlite` — Dauerhaftes Backend-Ausgabe-Journal
- `logs/`
  - `omnitron.log` — Backend-Log
  - `omnitron.error.log` — Backend-Fehler
  - `api/` — Beispiel für eine eigenständige Anwendung
    - `app.log` — Kombinierte Anwendungsausgabe
    - `error.log` — Fehlerausgabe
    - `app.log.1.gz` — Beispiel für ein aufbewahrtes Archiv
- `projects/`
  - `{project}/`
    - `{stack}/`
      - `logs/`
        - `{app}/` — Projekt-Anwendungslogs und rotierte Archive
- `execution/` — Journale des residenten Owners und Guardians
- `secrets.enc` — Veraltete Einmal-Importdatei (wird beim ersten Laden in `daemon-state.db` migriert und entfernt)
:::

Controller-Logs, -Metriken und -Traces werden persistent in der konfigurierten
Datenbank gespeichert. Worker-Verlauf und ausstehende Replikation verwenden
lokalen SQLite-Speicher. Diese Abfragespeicher sind von den privaten
Zustellungsjournalen getrennt; siehe die Pipeline-Beschreibungen oben für
deren Commit- und Bestätigungssemantik.

## Aufbewahrung (Retention) {#retention}

| Signal | Standard-Aufbewahrung |
| ------ | ----------------- |
| Logdateien | `logging.maxFiles` × `logging.maxSize` pro Stream |
| Log-Datenbank | `logging.databaseRetentionDays` (Standard 14 Tage; nicht-positive Werte deaktivieren die Bereinigung) |
| Unbestätigte Logs | Werden im lokalen Journal aufbewahrt, bis beide Ziele bestätigen; werden niemals durch Datei-/Datenbank-Aufbewahrung verdrängt |
| Omnitron-Metrikverlauf | `monitoring.metrics.historyMaxAge` (Standard `7d`, stündliche Bereinigung) |
| Eigenständiger Titan-Metrikverlauf | `retention.maxAge` (Standard `7d`) |
| Traces (Schreibpuffer) | Wird bei 500 Spans oder alle 5 s in Postgres geschrieben (geflusht) |
| Traces (persistent) | Postgres (`OmnitronDatabase`) — Bereinigung/Aufbewahrung auf DB-Ebene |
| Health-Verlauf | `healthMonitor.retentionDays` (Standard 90 Tage) |
| Alarm-Ereignisse | Gemäß der Aufbewahrung pro Regel aus `OmnitronAlerts` |

Passen Sie die Aufbewahrung an Ihr Speicherbudget an; die Standardwerte sind
für kleine bis mittlere Flotten sinnvoll dimensioniert.

### Telemetrieverlauf zurücksetzen {#resetting-telemetry-history}

Wenn Telemetrietabellen des Controllers groß oder aufgebläht werden, prüft
`omnitron doctor` die älteste aufbewahrte Zeile sowohl in `public.logs` als
auch in `public.metrics_samples` und weist Administratoren auf ein überprüftes
Zurücksetzen hin. Administratoren können `metrics`, `logs` oder `both` getrennt
über [`omnitron telemetry reset`](./cli.md#telemetry-reset), die Aktion
**Verlauf zurücksetzen** auf den Console-Seiten [Metriken](./console.md#metrics)
und [Logs](./console.md#logs) oder den `OmnitronTelemetry`-RPC-Dienst
(`previewReset`, `resetHistory`, `resetReceipt`) leeren.

```typescript
import {
  isTelemetryResetScope,
  isTelemetryResetPreview,
  telemetryResetKinds,
  type ITelemetryResetService,
  type TelemetryResetScope,
  type TelemetryResetPreview,
  type TelemetryResetResult,
} from '@omnitron-dev/omnitron/dto/services';

const scope: TelemetryResetScope = 'metrics';
if (isTelemetryResetScope(scope)) {
  const kinds = telemetryResetKinds(scope); // ['metrics']
  console.log(kinds);
}
```

Das Zurücksetzen läuft nur auf einem PostgreSQL-Controller mit aktiviertem
Audit-Speicher. Jede Vorschau ist einmalig verwendbar, läuft nach 2 Minuten
(120 Sekunden) ab und ist an `userId`, `sessionId`, `scope` des Aufrufers, die
Datenbank-Startzeit sowie die Zieltabellen-Bezeichner
(`ONLY public.metrics_samples` und `ONLY public.logs`, verifiziert als
gewöhnliche Tabellen ohne Vererbung, Truncate-Trigger oder eingehende
Fremdschlüssel) gebunden. Die Bestätigung läuft innerhalb einer einzigen
Transaktion (`lock_timeout = '1s'`, `statement_timeout = '15s'`), die die
aktive Admin-Sitzung erneut prüft, `TRUNCATE TABLE ... CONTINUE IDENTITY RESTRICT`
ausführt und das Audit-Ereignis `telemetry.reset` mit `beforeBytes` und
`afterBytes` aufzeichnet.

Audit-Datensätze, Sync-Quittungen, lokale Logdateien, Backups und entfernte
Datenbanken bleiben unberührt. Da die Live-Erfassung weiterläuft, können in der
Warteschlange befindliche oder neu eintreffende Samples und Logs unmittelbar
nach der Bestätigung erscheinen. Wenn eine Bestätigungsantwort verloren geht,
fragen Sie `resetReceipt` (`--receipt <uuid>` oder **Audit-Eintrag prüfen** in
der Console) mit demselben Scope ab, anstatt ein zweites Zurücksetzen
auszulösen.

## Telemetrie aus Ihren Apps anbinden {#wiring-telemetry-from-your-apps}

Stdout und Stderr einer überwachten Anwendung erreichen bereits die
Log-Erfassung des Owners. Um anwendungsspezifische Metriken hinzuzufügen,
registrieren Sie das Metrik-Modul und wählen den Speicher basierend auf der
erforderlichen Aufbewahrung. Dieses Beispiel verwendet eine prozesslokale
Registry.

```typescript
import { Module } from '@omnitron-dev/titan/decorators';
import { TitanMetricsModule } from '@omnitron-dev/titan-metrics';

@Module({
  imports: [
    TitanMetricsModule.forRoot({
      appName: 'api',
      collection: { enabled: true },
      storage: { type: 'memory' },
    }),
  ],
})
class AppModule {}
```

Daemon-Prozessmetriken und die Replikation arbeiten unabhängig von dieser
Registry. Konfigurieren Sie für app-spezifische Readiness-Prüfungen
[Titan Health](../titan/modules/health.mdx).

## Anti-Patterns {#anti-patterns}

- **Metrik-Labels mit hoher Kardinalität.** `userId` als Label
  multipliziert die Anzahl der Zeitreihen mit der Anzahl der Benutzer. Verwenden Sie Buckets / Tiers
  statt IDs pro Entität.
- **Ein Datei-Tail als Persistenzbestätigung behandeln.** `--file` unterstützt Filter und Offline-Wiederherstellung, aber ein begrenztes Tail beweist weder die Zustellung an die Datenbank noch eine vollständige historische Abdeckung. Prüfen Sie `logs --status` und das angeforderte Verlaufsfenster.
- **Keine Aufbewahrungsfrist (Retention) für den persistenten Metrik-Speicher.** Die Festplatte läuft voll;
  Abfragen werden langsam. Der Standardwert `'7d'` ist sinnvoll.
- **Jeden Span mit 100 % Sampling tracen.** Das Datenvolumen überlastet den
  Daemon. Verwenden Sie Head-Sampling auf Produzentenseite (titan-tracing bietet
  integrierte Sampler).
- **Benutzerdefinierter HTTP-Health-Endpunkt, der bei jedem Probe die Datenbank
  abfragt.** Health-Probes laufen alle 15 s – das verursacht viele
  unnötige Abfragen. Verwenden Sie eine zwischengespeicherte Health-Zusammenfassung.
- **`getMetrics()` als hochfrequenten Aufruf verwenden.** Die Methode
  aggregiert über alle Apps hinweg; wenn Sie Echtzeitdaten pro App benötigen,
  fragen Sie `OmnitronMetrics.querySeries` mit dem passenden Filter ab.

## Begrenzte Abfragen und Agent-Nachweise {#bounded-queries-and-agent-evidence}

Log-Filter werden im Collector vor der SQL-Erstellung validiert, sodass CLI-, Console- und RPC-Konsumenten dieselben Grenzen teilen: `limit` 1–1000, aktuelles `tail` 1–10000, `offset` 0–100000, gültige Level/Zeitstempel, geordnete Zeitbereiche sowie begrenzte Strings/Labels. Diese Eingabegrenzen legen für sich genommen noch kein Ausführungszeitlimit für die Datenbank fest. Bevorzugen Sie ein eng begrenztes Anwendungs- und Zeitfenster gegenüber tiefer Offset-Paginierung.

Die MCP-Monitoring-Reader verwenden dieselben Services:

| Tool | Abruf und Budget |
| --- | --- |
| `monitoring.snapshot` | Metrik-Snapshot, Alert-Zusammenfassung und Log-Ingestion-Zähler parallel; keine Archivzählungen oder aktiven Health-Probes |
| `metrics.series` | 1–8 explizite Anwendungen und Metriknamen, ein positives Zeitfenster bis zu 24 Stunden, Aggregation 1m/5m/15m/1h, höchstens 1000 angeforderte Punkte |
| `alerts.active` | Höchstens 100 auslösende Alerts; bestätigt oder schaltet diese nicht stumm |

Jede Quelle meldet `available`, `unavailable` oder `limited`, zusammen mit Erfassungszeitpunkt und Dauer. Eine fehlgeschlagene oder zu große Quelle macht die kombinierte Antwort `partial`. Jede Quelle hat ein Antwortbudget von 64 KiB und ein Diagnose-Zeitlimit von fünf Sekunden; der zugrunde liegende Transport bleibt weiterhin für den RPC-Abbruch zuständig. Eine zu große Quelle wird mit der Aufforderung zurückgehalten, den Umfang einzugrenzen, anstatt sie als vollständige Teilmenge darzustellen.

Der Erfassungszeitpunkt ist **nicht** der Ereigniszeitpunkt und kein Nachweis für Aktualität. Prüfen Sie die Quell-Zeitstempel und Ingestion-Verluste. Null verworfene Datensätze seit dem Start des Daemons beweisen nicht, dass ältere Daten niemals verloren gegangen sind. Eine persistierte Alert-Zusammenfassung beweist nicht, dass ihr Evaluator derzeit verbunden ist. Durch Sampling ermittelte Zählwerte dürfen nicht als exakte Gesamtwerte dargestellt werden.

Diese Tools laufen derzeit über die lokale administrative MCP-Verbindung. Sie bieten keine delegierten Agent-Scopes, keine begrenzten Datenbankabfragekosten, keine fortsetzbaren Subscriptions und keine garantierte Aufbewahrung von Nachweisen. Das [Agent-Monitoring-Design](./agents.md#monitoring-as-evidence) spezifiziert diese nächsten Verträge und ihre Fehlertests.

Behandeln Sie Log-Nachrichten, Traces und Tool-Ausgaben als nicht vertrauenswürdige Daten. Eingebettete Anweisungen können keine Infrastrukturänderungen autorisieren. Eine Leseberechtigung impliziert niemals die Berechtigung, einen Vorfall zu bestätigen, eine Regel stummzuschalten oder Gegenmaßnahmen auszuführen.

### Verlauf vor Empfangsbestätigungen prüfen {#auditing-history-before-receipts}

Der aktuelle Replikationszustand und die historische Vollständigkeit sind getrennte Messgrößen.
Für Daten, die vor dem Zustellungsnachweis liegen, verwenden Sie das [Verfahren zur
Wiederherstellung des aufbewahrten Verlaufs](./cluster.md#history-before-delivery-receipts). Die Node-Diagnose in CLI
und Console legt dieselbe Quellabdeckung, Verifizierungszeit, Wiederherstellungszahlen
und ungelösten Lücken offen. Historische Importe aktualisieren keine aktuellen Gauges.
Datensätze, die absichtlich außerhalb der Aufbewahrungsfrist liegen, bleiben in ihren erhaltenen
Quellarchiven identifizierbar; sie werden nicht als Transportfehler gemeldet.

Eine spätere Wiederherstellung lässt das erste Audit intakt und verknüpft einen neuen festgeschriebenen Nachweis mit
seinem exakten Lücken-Fingerprint. Die Diagnose unterscheidet den behobenen Befund von
noch unbekanntem Verlauf. Gruppieren Sie wiederholte Stack-Frames zu Fehlerberichten, bevor Sie
Ereignisse zählen; ein einfacher Stack-Trace oder ein Header nur mit Tageszeit lässt sich nicht
über den Audit-Zeitpunkt datieren. Benachbarte absolute Zeitstempel können Kontext herstellen,
liefern aber für sich allein keinen exakten Ereigniszeitpunkt.

## Siehe auch {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — Details zur Produzentenseite
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — Store-and-Forward für Offline-Produzenten
- [`titan-health`](../titan/modules/health.mdx) — Indikator-Framework
- [Services-Referenz](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [Architektur](./architecture.md) — wo diese Pipelines verortet sind
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
