---
sidebar_position: 10
id: "de/omnitron/observability"
slug: "/de/docs/omnitron/observability"
title: "Beobachtbarkeit"
description: "Wie Logs, Metriken, Traces und Health-Signale durch Omnitron fließen."
locale: "de"
canonicalId: "omnitron/observability"
canonicalSha256: "f2cdccdbfe8b4c4f"
---

# Beobachtbarkeit {#observability}

Überwachte Anwendungen können über Titan und Omnitron Logs, Metriken, Traces und Health-Signale ausgeben. Welche Signale verfügbar sind, hängt von den Anwendungsmodulen, der Instrumentierung und dem konfigurierten Storage ab. Ein laufender Daemon bedeutet nicht automatisch eine vollständige Instrumentierung. Die Basisausstattung erfordert kein separates Deployment von Prometheus, Loki oder Tempo.

Diese Seite beschreibt diese Pipelines Ende-zu-Ende, damit Sie wissen, an welcher Stellschraube Sie drehen und welchen Storage Sie prüfen müssen, wenn etwas schiefgeht.

Verifiziert gegen `apps/omnitron/src/{observability,monitoring,services}/`.

## Die vier Pipelines {#the-four-pipelines}

| Signal | Verantwortlich | Speicher | Zugriff |
| ------ | -------------- | -------- | ------- |
| **Logs** | Titan-PM-Erfassung + `LogManager` + `LogCollectorService` | Private SQLite-Zustellungsjournale; App-spezifische Dateien; PostgreSQL/SQLite `logs` | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Metrics** | `MetricsBridge`, Titan-Storage und `OmnitronSync` | PostgreSQL auf Controllern, SQLite-Verlauf und Outbox auf Workern | CLI und Console fragen `OmnitronMetrics` ab |
| **Traces** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), schreibgepuffert | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Health** | `OmnitronHealth` (App-/Infra-Probes) + `OmnitronNodes`-Health-Monitor (Flotte) | Rollierendes Zeitfenster im State-Store / Node-Verlauf | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

## Logs {#logs}

### Erfassung, Persistierung und Replay {#capture-persistence-and-replay}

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

Titan PM richtet die Ausgabeerfassung bereits vor der Bereitschaft (Readiness) ein, auch für Worker, die durch einen Pool ersetzt werden. Ein einzelner UTF-8-Reader verarbeitet jede Pipe vom Prozessstart (Spawn) bis zum EOF. Bei einer fehlgeschlagenen Initialisierung muss kein `WorkerHandle` existieren, bevor Ausgaben den Speicher erreichen. Stdout und Stderr verschiedener Prozessinstanzen werden getrennt zusammengesetzt. Derselbe kanonische Datensatz speist Dateien, die Datenbank und die Replikation.

Die lokalen Zustellungsdateien sind `data/application-logs.sqlite` und `data/backend-logs.sqlite` unterhalb des konfigurierten Omnitron-Speicherverzeichnisses. Sie verwenden SQLite WAL mit `synchronous=FULL` und privaten Dateiberechtigungen. Ausstehende Nachrichten und finalisierte Datensätze überdauern einen Prozesswechsel. Auf unbestätigte Logs wird keine Verdrängung nach dem Oldest-First-Prinzip angewendet. Die Wiederherstellung prüft die Host-Boot-Identität und die Prozessstart-Identität des Schreibers, nicht nur dessen PID. Sie überprüft unfertige Datensätze periodisch erneut, sodass ein vorheriges Backend, das nach der Übergabe abstürzt, diese nicht bis zu einem weiteren Neustart liegen lässt. Lässt sich die Lebensdauer des ursprünglichen Schreibers nicht verifizieren, bleiben diese Bytes mit einer expliziten Diagnosemeldung im Status „ausstehend“; sie werden nicht finalisiert, solange ein Schreiber sie möglicherweise noch zusammensetzt. Unter macOS verwenden alle Prozess-Reader die Boot-Session-UUID und einen explizit in UTC erfassten Erstellungszeitstempel (Birth Timestamp). Legacy-Zeitstempel haben ihre Zeitzone nicht beibehalten: Eine geänderte Darstellung oder eine gemischte Legacy-/UTC-Identität beweist nicht, dass der Schreiber beendet wurde. Dessen unfertige Bytes bleiben ausstehend, bis ein natives Prozessende oder ein verifizierter Wechsel des Host-Boots beobachtet wird. Kann die Erfassung ihr Journal nicht schreiben, wird die Pipe pausiert und derselbe Frame erneut versucht. Überwachen Sie die Speicherverfügbarkeit: Backpressure kann letztlich eine Anwendung blockieren, die weiterhin in eine volle Pipe schreibt.

Eine Datenbankantwort wird erst bestätigt, nachdem die umschließende Transaktion committet wurde. Eine PostgreSQL-Bestätigung erfordert `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` sowie eine geloggte `logs`-Tabelle. Persistentes SQLite erfordert WAL mit `FULL`/`EXTRA` oder ein Disk-Rollback-Journal mit `EXTRA`. Die lokalen Zeilen eines Slaves und die Replikations-Outbox teilen sich eine gemeinsame Transaktion. Wiederholungsversuche behalten die ursprünglichen IDs bei; widersprüchliche Inhalte unter einer vorhandenen ID werden beibehalten und gemeldet, niemals überschrieben.

Datenbank- und Outbox-Fehler nutzen den begrenzten Diagnose-Formatter von Titan, einschließlich der zugrunde liegenden Verbindungsfehler eines `AggregateError` mit leerer Nachricht. Gängige Formen von Zugangsdaten werden unkenntlich gemacht (Redacting). Eine fehlgeschlagene Bestätigung weist den aktuellen Drain zurück und behält dieselben Datensätze für einen späteren Wiederholungsversuch bei; sie gerät während der Eigentümer-Bestätigung oder des Herunterfahrens nicht sofort in eine Schleife. Der CLI-Ingestion-Status und die Console verwenden dieselbe Auswertung und zeigen Fehler bei der Ingestion, im lokalen Journal und im Eigentümer-Journal getrennt an. Ein leerer Fehler, der von einem älteren Backend gemeldet wird, gilt weiterhin als Fehler – mit dem expliziten Hinweis, dass seine Details nicht verfügbar sind.

Die Dateiprojektion verfügt über eine eigene Bestätigung. Vor dem Anhängen zeichnet das Journal die Dateiidentität und den ursprünglichen Offset auf. Nach einem Absturz werden übereinstimmende vollständige Bytes einmalig akzeptiert; ein nachweislich partielles Anhängen wird ab diesem Offset erneut abgespielt (Replay). Unzusammenhängende oder ersetzte Bytes lösen eine Diagnosemeldung aus und bleiben unberührt. Rotation und Kompression werden mit den Anhängevorgängen serialisiert. Die Dateiaufbewahrung (Retention) kann bestätigte historische Archive gemäß `maxSize`/`maxFiles` entfernen; sie verdrängt keine ausstehenden Zustellungsdatensätze.

### Zeitstempel und mehrzeilige Nachrichten {#time-and-multiline-messages}

- Eine strukturierte Nachricht behält ihren mitgelieferten Zeitstempel. PostgreSQL speichert Mikrosekunden; der ursprüngliche Zeitstempel bleibt zudem in den Erfassungs-Metadaten erhalten. Die Sortierung erfindet niemals Sekundenbruchteile hinzu. Erfassungssequenz und stabile IDs sind von der Ereigniszeit getrennt.
- Unstrukturierte Nachrichten tragen den Zeitpunkt des ersten Lesevorgangs des Elternprozesses aus der Pipe. Dabei handelt es sich um die Erfassungszeit, nicht um einen Nachweis dafür, wann der Kindprozess den Text erzeugt hat. Das Datensatzdetail kennzeichnet die Zeit als `reported`, `captured`, `inferred` oder als Legacy-Wert `observed`.
- JSON-Zeilen definieren explizite Grenzen. Eingerückte Fortsetzungen und zusammenhängender unstrukturierter Stderr-Output werden pro Prozess/Stream bis zur nächsten strukturierten Grenze oder 100 ms Leerlaufzeit zusammengesetzt. Beliebige Klartextausgaben besitzen kein universelles Protokoll für Nachrichtengrenzen; verwenden Sie zeilengetrenntes strukturiertes JSON für exakte, anwendungsdefinierte Grenzen.
- Ein ausstehender mehrzeiliger Datensatz wird ins Journal geschrieben, bevor er als akzeptiert gilt. Ein unterbrochener Eigentümer hinterlässt diese Bytes wiederherstellbar. Physische Zeilen über 256 KiB verwenden verknüpfte Fragmente; übergroße mehrzeilige Datensätze behalten eine Fortsetzungsreferenz bei. Fragmentgrenzen sind explizite Metadaten, kein verworfener Text.
- Formatierte Header, die nur eine Uhrzeit enthalten, erfordern eine Datumsableitung. Historische Ausgaben ohne Datum bleiben unsicher; diese Implementierung erfindet keine Zeitstempel rückwirkend für alte Dateien.

### Dateien und Startfehler {#files-and-startup-failures}

Eigenständige Apps schreiben nach `logs/{app}/app.log`; Projekt-Apps schreiben nach `projects/{project}/{stack}/logs/{app}/app.log`. Error- und Fatal-Datensätze werden zusätzlich in `error.log` geschrieben. JSON-Dateien enthalten `_omnitron`-Erfassungs-Metadaten. Der Daemon schreibt nach `logs/omnitron.log`. Die Standardwerte bleiben `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true`; App-spezifische Überschreibungen verwenden `observability.logging`.

Native Entry Guards decken Importe und Initialisierung ab, bevor Titan verfügbar ist. Sie melden synchron einen strukturierten Fehler mit UTC-Zeit, ID, Komponente und Stack an Stderr und sichern eine private Quelldatei unter `$OMNITRON_HOME/data/startup-failures`. Das nächste funktionsfähige Backend importiert diese Dateien über sein dauerhaftes Journal mit einem atomaren Import-Checkpoint. Ein wiederholter Start dupliziert die Zeile nicht. Bewahren Sie diese Quelldateien als Nachweis auf; ein Speicherfehler kann dennoch dazu führen, dass Stderr das letzte verfügbare Ziel bleibt.

Der In-Memory-Tail ist eine begrenzte Komfortansicht. Datenbankverlauf, dauerhafte ausstehende Zustellung und rotierte Dateien haben jeweils eigene Aufbewahrungsfristen und Verfügbarkeiten; ein volles Live-Fenster ist kein Beweis dafür, dass keine weiteren Datensätze existieren.

Die Dateiprojektion während `LogManager.dispose()` hat ein Standard-Zeitbudget von fünf Sekunden,
konfigurierbar über `LogManagerConfig.shutdownProjectionTimeoutMs`. Ein laufender
Datensatz wird noch abgeschlossen, bevor sich das Journal schließt; der nächste Datensatz wird
zurückgestellt, sobald das Budget abläuft. Dies begrenzt das Abarbeiten des Backlogs,
nicht jedoch einen blockierten I/O-Aufruf des Betriebssystems. Zurückgestellte Datensätze und
Anhängeabsichten (Append Intents) verbleiben in SQLite und werden nach dem nächsten Start mit
denselben IDs und Offsets erneut abgespielt. Gleichzeitige Aufrufer der Bereinigung warten
auf denselben Abschluss. Dies verhindert, dass ein großer Rückstand bei abgeleiteten Dateien
die Shutdown-Quittung des Eigentümers auf unbestimmte Zeit blockiert; ungeschriebene Datensätze
werden dadurch weder verworfen noch bestätigt. Ein explizites `flush()` außerhalb der Bereinigung wartet weiterhin auf die Dateiprojektion.

### Owner- und Supervisor-Journale {#owner-and-supervisor-journals}

Der residente Execution-Owner besitzt die Worker-Pools auch dann, wenn das Backend ausgetauscht wird. Sein strukturierter Stdout enthält die Gründe für den Worker-Austausch (`max_lifetime`, `request_count`, `memory_limit`, `memory_warning`) sowie Prozessbeendigungen. Wenn nur Stderr beibehalten wird, gehen diese Ereignisse verloren – einschließlich der vom JSON-Logger ausgegebenen Fehler.

Generierte launchd-Jobs behalten sowohl Stdout als auch Stderr bei. Im residenten Modus schreibt der Owner nach `$OMNITRON_HOME/execution/owner-service.log` und der Backend-Guardian nach `$OMNITRON_HOME/execution/supervisor.log` (unterhalb des konfigurierten Ausführungs-Verzeichnisses, sofern überschrieben). Das programmatische Rendering der Unit kann ein separates `stdoutLog` festlegen; andernfalls teilen sich beide Streams `stderrLog`. Verworfene Pfade, relative Pfade sowie Pfade mit Steuerzeichen werden abgelehnt. Generierte systemd-Units leiten beide Streams explizit in das Journal um:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Diese nativen Supervisor-Journale sind vom Anwendungs-Log-Archiv und dessen Aufbewahrungsrichtlinie getrennt. Wenden Sie auf sie die Journal-Aufbewahrung des Hosts oder eine Dateirotation an. Das Bearbeiten einer installierten Unit verbindet die Dateideskriptoren eines laufenden Prozesses nicht neu. Überprüfen Sie die alte und die neue Definition, bewahren Sie die ursprüngliche Runtime- und private Konfiguration und planen Sie einen kontrollierten Neustart des Owners ein; dieser startet die Anwendungen des Owners neu. Eine reine Backend-Übergabe lässt die Protokollierung des Owners unverändert. Bereits von einer älteren Unit verworfene Datensätze lassen sich nicht rekonstruieren.

### `OmnitronLogs`-RPC {#omnitronlogs-rpc}

| Methode | Wirkung |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Einträge filtern und zurückgeben (Hinweis: Der Volltextfilter ist `search`, nicht `grep`; Paginierung mit `limit`/`offset`) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Die letzten `tail`-Einträge (Standard: 100) in chronologischer Reihenfolge zurückgeben – für ein nahezu Echtzeit-Tailing per Polling abrufen |
| `getLogStats()` | Exakte gespeicherte Anzahlen und Archivbereich; eine analytische Abfrage, kein Polling-Health-Check |
| `getIngestionStats()` | Erfassungsfähigkeit, dauerhaft ausstehende Datensätze/Bytes, Owner-Fehler, letzter bestätigter DB-Commit und letzter Schreibfehler; kostengünstig per Polling abrufbar |

`streamLogs` ist ein Polling-freundlicher Aufruf für „aktuelle Einträge“ und kein Push-Abonnement. `since` schließt seine Zeitstempel-Grenze mit ein; deduplizieren Sie anhand der Zeilen-ID. Die Antwort ist durch `tail` begrenzt – verwenden Sie daher `queryLogs`, um vollständige historische Zeitfenster oder Lastspitzen zu untersuchen, die größer als das Live-Tail sind.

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

Console **Logs** und `omnitron logs --status` nutzen denselben Auslesewert von `OmnitronLogs.getIngestionStats()`. Lokale Launch-Stdout-/Stderr-Dateien können ebenfalls über `OmnitronLogs.readLocalLaunchLogs(...)` gelesen werden. Der Status beschreibt das verbundene Backend; die Auswahl eines Remote-Nodes in der Log-Tabelle macht aus einem lokalen Ingestion-Zähler keinen Nachweis für das Remote-System. Prüfen Sie für den Remote-Zustellungspfad die Node-Replikationsdiagnose.

`lastCommitAt` bezeichnet einen erfolgreichen Datenbank-Commit und nicht den Zeitstempel des neuesten Ereignisses. `journal.pending` umfasst Datensätze, die auf ihre Zustellung warten, und `journal.assembling` kennzeichnet Nachrichten, die noch zusammengesetzt werden. `ownerPending` ist der beobachtete Rückstau des Owners. `lastError`, `ownerError` und Journal-Fehler erklären Fehlschläge; eine Null in einem nicht verfügbaren oder älteren Backend ersetzt niemals einen Nachweis. Zähler beschreiben die Lebensdauer dieses Collectors und sind kein Beleg dafür, dass niemals historische Daten verloren gegangen sind.

`capture: legacy-owner` bedeutet ausdrücklich, dass dem laufenden Owner das dauerhafte Protokoll fehlt. Ein reines Backend-Update kann dessen frühere Abschneidung, den flüchtigen Ereignisrückstau oder fehlende Pipe-Zeitstempel nicht beheben. Die Aktualisierung des Owners erfordert einen genehmigten Anwendungsneustart. Verwenden Sie kein Legacy-Backend zusammen mit einem neuen Owner als stillschweigendes Rollback: Stellen Sie ein zusammenpassendes Owner-/Backend-Paar wieder her und bewahren Sie dabei alle Journale.

Sichern Sie vor dem Austausch eines Legacy-Owners das exakte Owner-/Backend-Release-Paar, die Supervisionskonfiguration, das Anwendungsinventar, die Neustartkonfiguration sowie Online-SQLite-Backups. Bereiten Sie den Kandidaten und das Rollback mit derselben Abhängigkeits-Closure vor. Lesen Sie vor dem Stoppen der Anwendungen deren Bootstrap-Deklarationen in isolierten Prozessen aus – unter Verwendung des Kandidaten, der tatsächlichen Node-Programmdatei und Preload-Argumente des Hosts sowie des Arbeitsverzeichnisses des Daemons. Eine reine Paket-Importprüfung testet das Laden von Kindprozessen nicht. Framework-Preloads müssen aus der installierten Runtime aufgelöst werden, selbst wenn der Daemon sein Arbeitsverzeichnis wechselt; bewahren Sie das Verzeichnis, das von Anwendungsdefinitionen gesehen wird.
Fahren Sie Anwendungen geordnet herunter (Drain), stoppen Sie beide Supervisoren, tauschen Sie Owner und Backend gemeinsam als ein überprüftes Paar aus und stellen Sie anschließend das gespeicherte Inventar sowie den Watch-Zustand wieder her. Ein Owner-Neustart kann bestehende Pipes und Worker-Threads nicht übertragen; er benötigt ein kontrolliertes Wartungsfenster für die Anwendungen, auch wenn gewöhnliche Backend-Übergaben nahtlos verlaufen.

Akzeptieren Sie den Übergang erst, nachdem CLI und Console eine dauerhafte Erfassung melden, die Datenbank einen bestätigten Commit aufweist, keine Owner-/Journal-Fehler vorliegen und ausstehende Datensätze bestätigt sind. Überprüfen Sie die Anwendungsintegrität, den RPC-/Replikationsfortschritt und unveränderliche Experiment-Identitäten in separaten Prüfungen. Ein laufender Prozess allein reicht nicht aus. Ein Rollback stellt das gespeicherte Release-Paar und die Supervisionskonfiguration wieder her und behält dabei alle aktuellen Daten sowie Zustellungsjournale bei; spielen Sie keinen alten Datenbank-Snapshot über neuere Schreibvorgänge zurück. Historische Datensätze ohne ursprünglichen Erfassungsnachweis behalten diese Einschränkung nach dem Upgrade bei; ihre ursprünglichen Zeitstempel lassen sich durch Neuetikettierung nicht rekonstruieren.


Die kompakten Log-Zeilen zeigen die Ereigniszeit an; erweiterte Metadaten enthalten Capture-ID, Prozess, Stream, Sequenz, vollständigen Zeitstempel und Zeitbasis. Das CLI-JSON enthält dieselben Metadaten. `LogEntryDto.timestamp` bleibt aus Kompatibilitätsgründen in Epoch-Millisekunden; nutzen Sie die Metadaten, um die ursprüngliche Nachkommagenauigkeit einzusehen.

## Metriken {#metrics}

### Ablauf {#flow}

Der Daemon erfasst Prozessbeobachtungen über Titan. Worker-Messwerte gelangen in einer einzigen SQLite-Transaktion in die lokale Historie und in die Replikations-Outbox. Der Controller ruft ausstehende Einträge ab und schreibt die resultierende Historie nach PostgreSQL. CLI und Console lesen dieselbe Speicherdiagnose. Siehe den [Metrik-Datenfluss](./architecture.md#data-flow--metrics-aggregation).

### Metrik-Persistenz und Bestätigung {#metric-persistence-and-confirmation}

Die Metrik-Historie des Daemons nutzt die SQL-Adapter von Titan: PostgreSQL auf Mastern und
SQLite auf aktualisierten Slave-Daemons. Historienabfragen der Console, CLI-Diagnosen und der
`metrics-storage`-Integritätsindikator beziehen sich auf genau diesen Speicher. Eine zweite,
reine Schreib-Metriktabelle wird nicht geführt.

- Ein lokaler Erfassungsaufruf stellt einen Messwert in die Warteschlange. `flush()` bestätigt,
  dass der ausgewählte Speicher die eingereihten Schreibvorgänge abgeschlossen hat; `recordDurable()`
  liefert einen persistenten Commit-Beleg zurück oder wird zurückgewiesen.
- Ein Slave committet jede Metrik und ihren Replikations-Outbox-Eintrag atomar. Seine
  ausstehende Warteschlange übersteht einen Daemon-Austausch sowie eine Wiederherstellung der
  Datenbankverbindung.
- Ein Master committet die empfangene Metrik und das `sync_ingested`-Ergebnis atomar.
  Eine fehlende Antwort belässt denselben Quelleintrag im Status ausstehend; eine erneute
  Übertragung liefert das bestehende Ergebnis zurück, ohne die Metrik doppelt zu schreiben.
- Ursprüngliche Zeitstempel der Messwerte und Quellknoten-Labels bleiben beim Transport erhalten.
  Jeder Abfragezyklus führt genau einen Prozess-Sampler aus (um doppelte gleichzeitige Sampler zu
  verhindern), und die Live-Prometheus-Registry stellt exakt die durch die Replikation committeten
  Messwerte bereit statt unbestätigter zwischengespeicherter Werte; sie ist nicht die
  Historiendatenbank. Wenn die PostgreSQL-Retention durch langsame Schreibvorgänge verzögert wird,
  prüft eine überfällige Bereinigung lokale ruhige Intervalle von Writer und Backlog zwischen
  Replikat-Commits, bevor sie einen erneuten Versuch startet.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

Der erste Befehl enthält `storage.status` sowie dieselbe Zusammenfassung und Detailansicht, die
auch auf der Console-Seite „Metrics“ angezeigt werden. Sowohl CLI als auch Console werten
`MetricsStorageStatus` über `metricsStorageReading(status, now?)` aus
`@omnitron-dev/omnitron/metrics-storage-reading` aus und erhalten `{ severity, summary, detail }`.
Dabei wird zwischen persistentem, flüchtigem und unbekanntem Speicher, eingereihten
Messwerten/Bytes, abgeschlossenen Schreibvorgängen, Fehlern, Retentionsfehlern (einschließlich
zurückgestellter PostgreSQL-Vacuum-/WAL-/Zeitbudget-Durchläufe), beabsichtigtem Archiv-Sampling
(`sampledOut` hängt `"<N> periodic readings kept live only by archive policy"` an `detail` an, ohne
eine Warnung in `issues` auszulösen) und bekannten Verlusten (`droppedSamples`) unterschieden.
Erfassungs-/Schreibzähler beschreiben die aktuelle MetricsService-Instanz einschließlich
bestätigter Wiederholungsversuche. Importierte Historien und eingehende Replikations-Commits haben
ihre eigenen Nachweise; Replikations-Quittungszähler behalten ihre Tracking-Epoche auf der Festplatte
bei. Ein erfolgreicher RPC-Aufruf oder eine leere Warteschlange ersetzt keine Datenbankbestätigung.

#### Schutz der Virtual-Host-Reserve und adaptive Archivkadenz {#virtual-host-reserve-protection}

Auf einem verwalteten Master-Daemon mit konfigurierten virtuellen `storageRoots` (siehe
[Storage-Roots und Batch-Reservierungen](./infrastructure.md#storage-roots-and-batch-reservations))
verdrahtet der DI-Container `ControllerMetricsStorage` anstelle des einfachen
`PostgresMetricsStorage`:

- **Pre-Write-Host-Reserve-Schutz**: Bevor eine PostgreSQL-Metrik-Schreib- oder
  Quittungstransaktion geöffnet wird, prüft der Controller sowohl den `vm`- als auch den
  `backing`-Storage-Root erneut (erfordert einen unveränderten Policy-Digest und aktuelle
  Beobachtungen `< 30_000 ms`), zieht nicht abgerechnete Batch-Speicherreservierungen
  (`reservedHostBytes`) ab und verlangt auf beiden Volumes einen verbleibenden Spielraum oberhalb
  von **`1/16` der Reserve des jeweiligen Volumes**. Fällt eines der beiden Volumes unter diesen
  Schwellenwert oder fehlt dessen Messwert bzw. ist abgelaufen, wird der Schreibvorgang ohne
  Öffnen einer PostgreSQL-Transaktion zurückgestellt; automatische Schwellenwert-Flushes fallen auf
  das geplante `flushInterval` zurück, während Retentionsläufe (`cleanup`) weiterlaufen. Ein
  Pufferüberlauf erhöht `droppedSamples`.
- **Adaptive Archivkadenz mit Hysterese**: Startet konservativ im Druckmodus (`60_000 ms`
  Archivkadenz für wiederholte Daemon-, App-, Status- und Prometheus-Scrape-Gauges), wechselt zur
  vollen Frequenz (`0 ms` für Daemon-/App-/Status-Gauges, `5_000 ms` für Prometheus-Scrape-Gauges),
  sobald der minimale Spielraum über `vm` und `backing` das **`3×` der Reserve** erreicht, und
  kehrt unterhalb des **`2×` der Reserve** in den Druckmodus zurück.
- **Immer archivierte Signale und Live-Aktualität**: Statusänderungen (`app_status`,
  `app_restarts`, `app_instances`, Request-/Fehlerzähler), Uptime-Resets, Messwerte mit Caller-IDs,
  `recordTyped` und `recordDurable` umgehen das Sampling stets. Ausgelassene periodische
  Beobachtungen erhöhen `sampledOut` (niemals `droppedSamples`), aktualisieren aber weiterhin den
  In-Memory-Live-Cache (begrenzt auf `10_000` Einträge, geleert bei `evictApp`), sodass
  `getLatest()` und `getSnapshot()` selbst bei vollem Schreibpuffer aktuell bleiben.

Migration `015_persistent_metrics` legt die Tabelle `metrics_samples` von Titan und deren Indizes
über den bestehenden Kysera-gestützten Migrations-Lifecycle von Omnitron an. Bereiten Sie für ein
residentes Backend den geprüften additiven Schemaübergang vor der Übergabe vor bzw. wenden Sie ihn
an; bewahren Sie die exakte Rollback-Runtime und den Beleg auf. Führen Sie keine Down-Migration aus,
um das Backend zurückzusetzen. Slave-Updates verwenden den lokalen SQLite-Schema-Initialisierer.
Anwendungen benötigen keine direkte Kysera-Abhängigkeit.

Alte unbestätigte Belege werden als historischer Nachweis aufbewahrt. Ein Upgrade kann sie nicht
nachträglich zertifizieren. `omnitron --json node reconcile <node>` vergleicht aufbewahrte
Metrik-Payloads mit der Datenbank; `--restore` stellt fehlende Messwerte explizit wieder her und
zeichnet neue Commit-Nachweise auf. Ursprüngliche Angaben bleiben unverändert. Console und CLI
zeigen spätere Verifizierungen/Wiederherstellungen separat an; siehe
[Abgleichgrenzen und Wiederherstellung](./cluster.md#reconcile-historical-metric-receipts).
Ein Master-Update verbessert die Bestätigung für neue Zustellungen sofort; der quellseitige
Abfrage-Producer wechselt erst zur atomaren Outbox, nachdem sein Backend aktualisiert wurde.

Gewöhnliche Erfassungspuffer sind vor dem Commit begrenzt und flüchtig. Der Standardwert liegt bei
50.000 Messwerten / 16 MiB; ein Überlauf wird gemeldet und niemals als persistiert bestätigt.
Die Chart-Historie nutzt `monitoring.metrics.historyMaxAge` (Standard `7d`), das an die
Retention-Policy von Titan übergeben wird. Beispielsweise behält `historyMaxAge: '24h'` einen Tag.
Das veraltete numerische Feld `monitoring.metrics.retention` steuert keine SQL-Historie. Das
Bereinigen der Chart-Historie und das Bereinigen zugestellter Replikationseinträge sind getrennte
Vorgänge. Siehe den [Titan-Metrikvertrag](../titan/modules/metrics.mdx) für dauerhafte Aufrufe,
Datenbankeinstellungen, Abfragebudgets und optionale Speicheradapter.

### Producer-Seite — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` ist die Bridge im Daemon, die:

- den von den Daemon-Services gemeinsam genutzten `MetricsService` bereitstellt;
- Daemon-interne Metriken (RPC-Aufrufzahlen, App-Supervisionsereignisse, Ergebnisse des
  Infra-Reconcilers) im selben Takt wie App-seitige Metriken in den Speicher schreibt;
- Daemon-weite `omnitron_*`-Zeitreihen neben den App-spezifischen Zeitreihen erzeugt und dabei
  App-bezogene Prometheus-Scrape-Gauges in einem einzigen mit Zeitstempel versehenen
  `recordBatch()`-Aufruf innerhalb von `refreshAppGauges()` veröffentlicht, sodass Live-Gauges
  aktuell bleiben, während Archiv-Schreibvorgänge durch die Speicherrichtlinie begrenzt werden.

### Anwendungsmetriken und Worker-Replikation {#application-metrics-and-worker-replication}

Importieren Sie `TitanMetricsModule` für anwendungsspezifische Instrumente. Eine In-Memory-Anwendungs-Registry
hält Messwerte in diesem Prozess vor. Konfigurieren Sie einen persistenten Speicheradapter, wenn die
Anwendung eine eigene aufbewahrte Historie benötigt. Der [Titan-Metrik-Leitfaden](../titan/modules/metrics.mdx)
behandelt das Aufzeichnen, Abfragen und Flushen von Messwerten.

Der Daemon tastet die von ihm überwachten Prozesse ab. Ein Worker schreibt Messwerte und
Replikationseinträge in einer einzigen SQLite-Transaktion. Der Controller ruft Einträge über das
authentifizierte Mesh ab, committet Zustellungsnachweise und bestätigt die Quelle. Verwenden Sie
`omnitron --json metrics` und Knotendiagnosen, um Persistenz und Replikations-Backlog zu prüfen.
Ältere Quellen verfügen möglicherweise über eine abweichende Nachweisabdeckung.

### Leseseite — `OmnitronMetrics` (aus `titan-metrics`) {#read-side--omnitronmetrics-from-titan-metrics}

Der Daemon registriert seine rollengeschützte `OmnitronMetricsRpcService`-Fassade über dem
Metrik-Service von Titan. Webapp und CLI verwenden dieselben Verträge.

Siehe die [titan-metrics-Dokumentation](../titan/modules/metrics.mdx) für die vollständige API —
`getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus` sowie eingeschränkte
Wartungsoperationen.

### Prometheus-Scrape-Endpunkt — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` betreibt einen schlanken eigenständigen
HTTP-Server *neben* der RPC-Oberfläche, sodass ein vorhandener Prometheus-Server den Daemon direkt
abrufen kann:

- `GET /metrics` → Prometheus-Exposition im Format `text/plain` (`metrics.getPrometheusText()`,
  nachdem die App-bezogenen Gauges in einem einzigen Batch aktualisiert wurden). Unter
  `ControllerMetricsStorage` halten gleichzeitige `/metrics`-Scrapes die Live-Exposition aktuell,
  während die Archivpersistenz von `omnitron_app_*`-Gauges auf höchstens einmal alle `5 s` bei
  ausreichendem Spielraum bzw. `60 s` unter Festplattendruck begrenzt wird (Statusübergänge,
  Neustartänderungen und Uptime-Resets werden sofort aufgezeichnet). Diese Exporter-Zeitreihen sind
  zudem von `acceptsSnapshotMetric` ausgeschlossen, sodass das Scrapen von `/metrics` in
  `getLatest()` / `getSnapshot()` keine Prozess-Liveness vortäuschen oder auffrischen kann.
- `GET /healthz` (und `/health`) → `ok` für Liveness-Probes.
- Alles andere → 404; Nicht-GET → 405.

Der Port ist standardmäßig `httpPort + 3` (≈ `9803`); er bindet **standardmäßig an `127.0.0.1`**,
sodass aggregierte Zähler nicht netzwerkweit offengelegt werden. Für Remote-Scraping binden Sie an
`0.0.0.0` **und** setzen ein Bearer-Token (`authToken`) — `/metrics` verlangt dann
`Authorization: Bearer <token>` (zeitkonstant verglichen); `/healthz` bleibt öffentlich. Das Binden
an eine Nicht-Loopback-Adresse ohne Token protokolliert eine deutliche Warnung.

Die Grundregel „kein separates Prometheus zum Deployen nötig“ gilt also weiterhin — wenn Sie jedoch
Prometheus *betreiben*, ist dies der Endpunkt, auf den Sie es verweisen sollten, statt auf den
RPC-Lesepfad.

### Aggregierte Metriken — `AggregatedMetricsDto` {#aggregated-metrics--aggregatedmetricsdto}

`OmnitronDaemon.getMetrics({name?})` liefert:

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

Dies ist der kanonische „Was verbraucht jeder“-Snapshot — verwendet von den Übersichtskacheln des
Dashboards.

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # local PostgreSQL lock/wait, databaseBytes, relation and metrics_samples index sizes
```

`--local-postgres-waits` misst Relationsgrößen (`metrics_samples`, `logs`, `sync_ingested`) sowie
einzelne `metrics_samples`-Indexgrößen und Scan-Zahlen, bevor das datenbankweite `databaseBytes`
berechnet wird, sodass ein Timeout auf Datenbankebene niemals Messungen pro Tabelle oder pro Index
verwirft.

Verwenden Sie für Zeitreihenabfragen (`OmnitronMetrics.querySeries`) die Webapp — `OmnitronMetrics`
ist ein vom Daemon gehosteter Service und daher nicht über `omnitron exec` erreichbar (das auf
Services abzielt, die innerhalb einer verwalteten App laufen).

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

### `OmnitronTraces` RPC {#omnitrontraces-rpc}

| Methode | Wirkung |
| ------ | ------ |
| `ingestSpan(span)` | Einen Span senden |
| `ingestBatch({spans})` | Mehrere senden |
| `getTrace({traceId})` | Ein Trace (alle zugehörigen Spans) |
| `queryTraces(filter)` | Filtern nach Service / Operation / Dauer / Tags / Zeit |
| `getServiceMap()` | Abgeleiteter `service_a → service_b`-Aufrufgraph |

Der Speicher ist **Postgres-gestützt**, kein In-Memory-Ringpuffer: `TraceCollectorService`
schreibpuffert Spans (und flusht an `OmnitronDatabase`, sobald der Puffer 500 Spans erreicht oder
alle 5 s), und `getTrace` / `queryTraces` / `getServiceMap` führen SQL-Abfragen gegen diese Tabelle
aus.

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

Kein dedizierter Befehl `omnitron traces`. `OmnitronTraces` ist ein vom Daemon gehosteter
RPC-Service, und `omnitron exec` erreicht nur Services *innerhalb einer verwalteten App* (das
Routing erfolgt nach App-Namen) — die Trace-API wird daher von der Seite `/traces` der Webapp
anstatt über die CLI genutzt.

## Betriebsfehler {#operational-failures}

Der [Diagnose-Leitfaden](./diagnostics.md) beschreibt die Fehlererfassung, den
Wiederherstellungsstatus in der CLI und der Console sowie die optionale
Zustellung über Titan-Benachrichtigungen. Der Runtime-Indikator meldet
ungelöste Daemon-Fehler unabhängig vom Zustand der App-Prozesse und der
Infrastruktur.

### Grammatik und Validierung von Alert-Regeln — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

Die Daemon-Auswertung, die Regelformulare der Console und `omnitron doctor`
nutzen gemeinsam ein abhängigkeitsfreies Modul, `@omnitron-dev/omnitron/alerts`,
sodass Regeln, die der Evaluator nicht parsen kann, bereits vor der Erstellung
abgelehnt werden, anstatt stillschweigend grün zu bleiben.

Die fünf akzeptierten Ausdrucksformen (`ALERT_EXPRESSION_FORMS`, zusammengefasst
in `ALERT_EXPRESSION_HELP`) sind:

| Ausdrucksform | Regeltyp (`alertRuleTypeOf`) | Bedeutung |
| --- | --- | --- |
| `app.<name\|*>.status != <status>` (oder `==`) | `'health'` | Statusprüfung des Anwendungsprozesses |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | CPU- oder Arbeitsspeicher-Schwellenwert (`>`, `<`, `>=`, `<=`) |
| `infra.<name\|*>.health != <status>` (oder `==`) | `'health'` | Health-Check des Infrastruktur-Containers |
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
Felder ungesetzt bleiben. `@omnitron-dev/omnitron/alerts` exportiert außerdem
`ALERT_QUERY_LIMIT`, die gemeinsame Obergrenze für Alert-Listenabfragen in
Daemon und Console. Regelaktualisierungen und -löschungen akzeptieren ein
optionales `expectedRevision` (`AlertRuleTarget`) zum Schutz vor gleichzeitigen
Änderungen, während `getActiveAlerts({ inboxFor })` und
`markNotificationsRead({ inboxFor, ids })` private Lesebestätigungen
synchronisieren.

### Ergebnisse von Audit-Zeilen — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` und die Audit-Ansicht der Console nutzen gemeinsam
`@omnitron-dev/omnitron/audit-outcome`, um ohne Node-Abhängigkeiten zu
klassifizieren, wie eine protokollierte Aktion geendet hat:

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` liest `details.outcome` (`'ok' | 'partial' | 'failed'`) aus oder
greift auf `'failed'` zurück, wenn `action` auf `.failed` endet (und gibt
`null` zurück, wenn keines von beiden erfasst ist). `outcomeReason` extrahiert
`details.notUp` für `'partial'`-Zeilen sowie `details.error` /
`details.message` für `'failed'`-Zeilen zusammen mit dem Quellschlüssel,
sodass Aufrufer diesen nicht in den übrigen Detailfeldern wiederholen.

### Alert-Zustellung von einem Node verifizieren {#alert-drill}

Kann der Controller einen kritischen Vorfall von einem Remote-Worker anzeigen?
Ein Administrator kann einen als **TEST** markierten Vorfall über das
eingebundene Mesh senden. Dadurch wird ein echtes Ereignis in den
Alerts-Verlauf geschrieben. Wählen Sie einen registrierten Remote-Node aus und
verwenden Sie dessen vollständige ID.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Beobachtung | Was sie belegt |
| --- | --- |
| Ein ausgestelltes Ticket und eine Event-ID | Der Worker hat den Test in die Warteschlange gestellt. Die Zustellung steht noch aus. |
| Bestätigter Nachweis | Der Controller hat die gespeicherten Quittungen für dieses Ereignis verifiziert. |
| Ein passender behobener Verlaufseintrag | Der Test erscheint in den aktuellen Alerts des Controllers für diesen Node, mit den ursprünglichen Auslöse- und Behebungszeiten. |

Die CLI prüft alle drei Phasen. Wenn ein Timeout auftritt, bewahren Sie das
zurückgegebene Ticket und sämtliche Nachweise auf. Untersuchen Sie dieses
Ticket mit `OmnitronNodes.inspectAlertDrill`, bevor Sie eine weitere Übung
auslösen. Ein neuer Befehl erzeugt einen weiteren Vorfall. Das Ergebnis deckt
den Alerts-Verlauf des Controllers ab. Prüfen Sie externe
Benachrichtigungskanäle separat.

Fügen Sie `--reconnect` nur in einem Wartungsfenster mit untätigen Daemons
hinzu. Diese Option stellt die Management-Verbindung des ausgewählten Nodes vor
der Zustellung neu her.

## Health-Status {#health}

Zwei Ebenen: **App-/Infra-Health** (On-Demand-Probes über `OmnitronHealth`)
und **Node-Health** (maschinenübergreifende Verfügbarkeit). Darüber liegen
**titan-health-Indikatoren**, die den Live-Zustand für die eigene
`/health`-Zusammenfassung des Daemons verdichten.

### `OmnitronHealth` — aktives Probing {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`,
bereitgestellt als `OmnitronHealth`) kombiniert den Anwendungszustand des
Orchestrators mit aktiven HTTP-/TCP-Probes. CLI, Console und Agent-Tools lesen
diesen gemeinsamen Dienst:

- **Anwendungszustand** — Domänenprüfungen, die vom überwachten Worker
  zurückgegeben werden. Eine fehlgeschlagene Prüfung oder ein fehlgeschlagener
  RPC bleibt sichtbar, auch wenn der Prozess online ist.
- **Deklarierte Readiness** — konfigurierte Readiness-Messungen ersetzen einen
  angenommenen HTTP-Endpunkt, wenn sie von der Anwendung bereitgestellt werden.
- **HTTP** — GET `/health` auf dem veröffentlichten Port der Anwendung; erwartet
  HTTP 200.
- **TCP** — Verbindung zu den veröffentlichten Ports der deklarierten
  Infrastrukturdienste herstellen.
- **Prozess-Liveness** — wird separat gemeldet; sie überschreibt keine
  fehlgeschlagenen Prüfungen.

Health-Hooks sollten `{ status, checks: [{ name, status, message }] }`
zurückgeben. Benutzerdefinierte `details`-Felder sind nicht Teil dieses
Contracts: Geben Sie den umsetzbaren Grund in der `message` einer Prüfung an.
Ein Hook, der lediglich ein `degraded`- oder `unhealthy`-Ergebnis zurückgibt,
lässt den aggregierten Bericht dennoch fehlschlagen.
`omnitron --json health-check [app]` gibt dieselben Prüfungen bei einem Bericht
mit Status `unhealthy` oder `degraded` mit einem Exit-Code ungleich null
zurück.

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
`orchestrator.list()` aus und bewertet nach *Prozessstatus*: `healthy`, wenn
alle verwalteten Apps online sind, `degraded`, wenn einige
abgestürzt/fehlerhaft sind, und `unhealthy`, wenn eine `critical`-App
ausgefallen ist. Er speist die aggregierte `/health`-Zusammenfassung des
Daemons, nicht den oben genannten HTTP-/TCP-Probe-Pfad pro App.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` ist das
Infrastruktur-Gegenstück (Name `'docker'`). Verbunden mit dem
Infrastruktur-Health-Kontext des Projektmanagers fragt dessen `check()` Docker
aktiv über `listManagedContainers({ orThrow: true, consoleEvidence: true })`
ab, schlägt mit `unhealthy` fehl, wenn Docker nicht antwortet, und bewertet
verwaltete Container anhand der lokalen Stack-Absicht (erforderlich,
absichtlich inaktiv, stillgelegt oder ungelöst — siehe
[Container-Status und Stack-Absicht](./diagnostics.md#container-state-and-stack-intent)).

### `OmnitronHealth`-RPC {#omnitronhealth-rpc}

| Methode | Wirkung |
| ------ | ------ |
| `checkApp({appName, port?})` | Eine App bei Bedarf prüfen |
| `checkApps()` | Jede App prüfen |
| `checkInfrastructure()` | Jeden Infrastruktur-Container prüfen |
| `checkAll()` | Vollständiger Plattform-Health-Bericht |

### `OmnitronNodes`-Health (maschinenübergreifend) {#omnitronnodes-health-cross-machine}

Für Flotten-Nodes (registriert in `OmnitronNodes`) läuft der
**health-monitor** separat:

| Parameter | Standardwert |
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
| `uptimeIntervalMs` | `86_400_000` (24 Std. pro Uptime-Balkensegment) |

Der Verlauf pro Node wird 90 Tage lang gespeichert und in der Webapp als
grüne/gelbe/rote **Uptime-Balken** dargestellt.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## Alles zusammen — was der Daemon speichert {#putting-it-together--what-the-daemon-stores}

Das Standard-Speicherverzeichnis ist `~/.omnitron/`; `OMNITRON_HOME` und
explizite Speichereinstellungen können es verlagern. Ausgewählte Dateien sind
unten aufgeführt. Anwendungsnamen und Namen rotierter Archive hängen vom
registrierten Stack und den Aufbewahrungseinstellungen ab.

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — Lokale Register, verschlüsselter Secrets-Vault (`state_kv`), Ausführungsabsicht und -status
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
- `execution/` — Journale für Resident Owner und Guardian
- `secrets.enc` — Legacy-Einmalimportdatei (wird beim ersten Laden in `daemon-state.db` migriert und entfernt)
:::

Controller-Logs, -Metriken und -Traces werden in seiner konfigurierten
Datenbank persistiert. Worker-Verlauf und ausstehende Replikation verwenden
lokalen SQLite-Speicher. Diese Abfragespeicher sind von den privaten
Zustellungsjournalen getrennt; siehe die obigen Pipeline-Beschreibungen für
deren Commit- und Bestätigungssemantik.

## Aufbewahrung (Retention) {#retention}

| Signal | Standard-Aufbewahrung |
| ------ | ----------------- |
| Logdateien | `logging.maxFiles` × `logging.maxSize` pro Stream |
| Log-Datenbank | `logging.databaseRetentionDays` (Standard 14 Tage; nicht-positive Werte deaktivieren die Bereinigung) |
| Nicht bestätigte Logs | Werden im lokalen Journal aufbewahrt, bis beide Ziele bestätigen; werden niemals durch Datei-/Datenbank-Retention entfernt |
| Omnitron-Metrikverlauf | `monitoring.metrics.historyMaxAge` (Standard `7d`, stündliche Bereinigung) |
| Eigenständiger Titan-Metrikverlauf | `retention.maxAge` (Standard `7d`) |
| Traces (Schreibpuffer) | wird bei 500 Spans oder alle 5 s nach Postgres geflusht |
| Traces (persistent) | Postgres (`OmnitronDatabase`) — auf DB-Ebene kürzen/aufbewahren |
| Health-Verlauf | `healthMonitor.retentionDays` (Standard 90 Tage) |
| Alert-Ereignisse | aus der Aufbewahrung pro Regel in `OmnitronAlerts` |

Passen Sie die Aufbewahrung an Ihr Speicherbudget an; die Standardwerte sind
für kleine bis mittlere Flotten sinnvoll dimensioniert.

### Telemetrieverlauf zurücksetzen {#resetting-telemetry-history}

Wenn Controller-Telemetrietabellen groß oder aufgebläht werden, prüft
`omnitron doctor` die älteste aufbewahrte Zeile sowohl in `public.logs` als
auch in `public.metrics_samples` und weist Administratoren auf einen geprüften
Reset hin. Administratoren können `metrics`, `logs` oder `both` separat über
[`omnitron telemetry reset`](./cli.md#telemetry-reset), die Aktion
**Verlauf zurücksetzen** auf den Console-Seiten [Metriken](./console.md#metrics)
und [Logs](./console.md#logs) oder über den `OmnitronTelemetry`-RPC-Dienst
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
(120 Sekunden) ab und ist an `userId`, `sessionId`, `scope`, die
Datenbank-Startzeit sowie die Zieltabellen-Bezeichner des Aufrufers gebunden
(`ONLY public.metrics_samples` und `ONLY public.logs`, verifiziert als
gewöhnliche Tabellen ohne Vererbung, Truncate-Trigger oder eingehende
Fremdschlüssel). Die Bestätigung läuft innerhalb einer einzigen Transaktion
(`lock_timeout = '1s'`, `statement_timeout = '15s'`), welche die aktive
Admin-Sitzung erneut prüft, `TRUNCATE TABLE ... CONTINUE IDENTITY RESTRICT`
ausführt und das Audit-Ereignis `telemetry.reset` mit `beforeBytes` und
`afterBytes` protokolliert.

Audit-Einträge, Sync-Quittungen, lokale Logdateien, Backups und
Remote-Datenbanken bleiben unberührt. Da die Live-Erfassung weiterläuft,
können in der Warteschlange befindliche oder neu eintreffende Samples und Logs
unmittelbar nach der Bestätigung erscheinen. Geht eine Bestätigungsantwort
verloren, fragen Sie `resetReceipt` (`--receipt <uuid>` oder
**Audit-Eintrag prüfen** in der Console) mit demselben Scope ab, statt ein
zweites Zurücksetzen auszulösen.

## Telemetrie aus Ihren Apps anbinden {#wiring-telemetry-from-your-apps}

Stdout und Stderr einer überwachten Anwendung erreichen bereits die
Log-Erfassung des Owners. Um anwendungsspezifische Metriken hinzuzufügen,
registrieren Sie das Metrikmodul und wählen Sie den Speicher anhand der
erforderlichen Aufbewahrungsdauer. Dieses Beispiel verwendet eine
prozesslokale Registry.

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
Registry. Für app-spezifische Readiness-Prüfungen konfigurieren Sie
[Titan Health](../titan/modules/health.mdx).

## Anti-Patterns {#anti-patterns}

- **Metrik-Labels mit hoher Kardinalität.** `userId` als Label multipliziert die Anzahl der Zeitreihen mit der Benutzeranzahl. Verwenden Sie Buckets / Stufen und keine IDs pro Entität.
- **Ein Datei-Tail als Persistenzbeleg behandeln.** `--file` unterstützt Filter und Offline-Wiederherstellung, aber ein begrenztes Tail beweist weder die Zustellung an die Datenbank noch eine vollständige historische Abdeckung. Prüfen Sie `logs --status` und das angeforderte Verlaufsfenster.
- **Keine Aufbewahrungsfrist (Retention) für den persistenten Metrik-Speicher.** Der Datenträger läuft voll; Abfragen werden langsam. Der Standardwert `'7d'` ist sinnvoll.
- **Jeden Span mit 100 % Sampling nachverfolgen.** Das Datenvolumen überlastet den Daemon. Nutzen Sie Head-Sampling beim Producer (`titan-tracing` verfügt über integrierte Sampler).
- **Eigener HTTP-Health-Endpunkt, der bei jedem Probe auf die Datenbank zugreift.** Health-Probes laufen alle 15 s – das ergibt eine Menge unnötiger Abfragen. Verwenden Sie eine zwischengespeicherte Health-Zusammenfassung.
- **`getMetrics()` wie einen hochfrequenten Aufruf behandeln.** Die Methode aggregiert anwendungsübergreifend; wenn Sie Echtzeitdaten pro Anwendung benötigen, fragen Sie `OmnitronMetrics.querySeries` mit dem passenden Filter ab.

## Begrenzte Abfragen und Agent-Nachweise {#bounded-queries-and-agent-evidence}

Log-Filter werden vor der SQL-Erstellung im Collector validiert, sodass CLI-, Console- und RPC-Konsumenten dieselben Grenzen teilen: `limit` 1–1000, aktuelles `tail` 1–10000, `offset` 0–100000, gültige Level/Zeitstempel, geordnete Zeitbereiche sowie begrenzte Strings/Labels. Diese Eingabegrenzen setzen für sich allein noch kein Ausführungszeitlimit in der Datenbank. Bevorzugen Sie eine enge Eingrenzung auf Anwendung und Zeitfenster gegenüber einer tiefen Offset-Paginierung.

Die MCP-Monitoring-Reader verwenden dieselben Services:

| Tool | Abruf und Budget |
| --- | --- |
| `monitoring.snapshot` | Metrik-Snapshot, Alert-Zusammenfassung und Log-Ingestion-Zähler parallel; keine Archiv-Zähler oder aktive Health-Probes |
| `metrics.series` | 1–8 explizite Anwendungen und Metriknamen, ein positives Zeitfenster bis zu 24 Stunden, Aggregation über 1m/5m/15m/1h, maximal 1000 angeforderte Datenpunkte |
| `alerts.active` | Maximal 100 aktive Alerts; bestätigt diese nicht und schaltet sie nicht stumm |

Jede Quelle meldet `available`, `unavailable` oder `limited` zusammen mit Erfassungszeitpunkt und Dauer. Eine fehlgeschlagene oder zu große Quelle macht die kombinierte Antwort `partial`. Jede Quelle hat ein Antwortbudget von 64 KiB und ein Diagnose-Zeitlimit von fünf Sekunden; der zugrunde liegende Transport ist weiterhin für den RPC-Abbruch zuständig. Eine zu große Quelle wird mit der Aufforderung zurückgehalten, den Umfang einzugrenzen, statt sie als vollständige Teilmenge darzustellen.

Der Erfassungszeitpunkt ist **nicht** der Ereigniszeitpunkt und kein Beleg für Aktualität. Prüfen Sie die Zeitstempel der Quelle sowie Ingestion-Verluste. Null verworfene Datensätze seit dem Start des Daemons beweisen nicht, dass ältere Daten niemals verloren gegangen sind. Eine persistierte Alert-Zusammenfassung beweist nicht, dass der zugehörige Evaluator derzeit verbunden ist. Gesampelte Zählwerte dürfen nicht als exakte Gesamtwerte der Grundgesamtheit dargestellt werden.

Diese Tools laufen derzeit über die lokale administrative MCP-Verbindung. Sie bieten keine delegierten Agent-Scopes, keine begrenzten Datenbankabfragekosten, keine fortsetzbaren Subscriptions und keine garantierte Aufbewahrung von Nachweisen. Das [Agent-Monitoring-Design](./agents.md#monitoring-as-evidence) spezifiziert diese nächsten Verträge und die zugehörigen Fehlertests.

Behandeln Sie Log-Meldungen, Traces und Tool-Ausgaben als nicht vertrauenswürdige Daten. Eingebettete Anweisungen können keine Infrastrukturänderungen autorisieren. Eine Leseberechtigung impliziert niemals die Berechtigung, einen Vorfall zu bestätigen, eine Regel stummzuschalten oder Gegenmaßnahmen auszuführen.

### Verlauf vor Zustellungsbelegen prüfen {#auditing-history-before-receipts}

Der aktuelle Replikationszustand und die historische Vollständigkeit sind getrennte Messgrößen.
Für Daten aus der Zeit vor den Zustellungsbelegen verwenden Sie das [Verfahren zur Wiederherstellung des aufbewahrten Verlaufs](./cluster.md#history-before-delivery-receipts). Die Node-Diagnose in CLI und Console stellt dieselbe Quellenabdeckung, Verifizierungszeit, Wiederherstellungszähler und ungelösten Lücken bereit. Historische Importe aktualisieren keine aktuellen Gauges. Datensätze, die absichtlich außerhalb der Aufbewahrungsfrist liegen, bleiben in ihren erhaltenen Quellarchiven identifizierbar; sie werden nicht als Transportfehler gemeldet.

Eine spätere Wiederherstellung lässt das erste Audit intakt und verknüpft einen neuen festgeschriebenen Nachweis mit dem exakten Fingerprint seiner Lücke. Die Diagnose unterscheidet zwischen dem behobenen Befund und noch unbekanntem Verlauf. Gruppieren Sie wiederholte Stack-Frames zu Fehlerberichten, bevor Sie Ereignisse zählen; ein reiner Stack-Trace oder ein Header mit bloßer Uhrzeit lässt sich nicht anhand des Audit-Zeitpunkts datieren. Benachbarte absolute Zeitstempel können einen Kontext herstellen, liefern für sich allein aber keinen exakten Ereigniszeitpunkt.

## Siehe auch {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — Details auf Producer-Seite
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — Store-and-Forward für Offline-Producer
- [`titan-health`](../titan/modules/health.mdx) — Indikator-Framework
- [Services-Referenz](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [Architektur](./architecture.md) — Wo diese Pipelines angesiedelt sind
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
