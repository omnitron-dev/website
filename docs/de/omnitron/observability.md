---
sidebar_position: 10
id: "de/omnitron/observability"
slug: "/de/docs/omnitron/observability"
title: "Beobachtbarkeit"
description: "Wie Logs, Metriken, Traces und Health-Signale durch Omnitron fließen."
locale: "de"
canonicalId: "omnitron/observability"
canonicalSha256: "8f9a6feac3bbbfa7"
---

# Beobachtbarkeit {#observability}

Überwachte Anwendungen können Logs, Metriken, Traces und Health-Signale über Titan und Omnitron ausgeben. Welche Signale verfügbar sind, hängt von den Anwendungsmodulen, der Instrumentierung und dem konfigurierten Storage ab. Ein laufender Daemon bedeutet nicht automatisch eine vollständige Instrumentierung. Die Basisinstallation erfordert kein separates Deployment von Prometheus, Loki oder Tempo.

Diese Seite beschreibt diese Pipelines Ende-zu-Ende, damit Sie wissen, an welcher Stellschraube Sie drehen und welchen Storage Sie prüfen müssen, wenn etwas schiefläuft.

Verifiziert anhand von `apps/omnitron/src/{observability,monitoring,services}/`.

## Die vier Pipelines {#the-four-pipelines}

| Signal | Verantwortlich | Speicher | Bereitstellung |
| ------ | ----- | ------- | -------- |
| **Logs** | Titan PM Capture + `LogManager` + `LogCollectorService` | Private SQLite-Zustellungsjournale; Dateien pro App; PostgreSQL/SQLite `logs` | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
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

Titan PM richtet die Ausgabeerfassung noch vor der Einsatzbereitschaft ein – einschließlich für Worker, die durch einen Pool ersetzt werden. Ein einzelner UTF-8-Reader verarbeitet jede Pipe vom Prozessstart bis zum EOF. Bei einer fehlgeschlagenen Initialisierung muss kein `WorkerHandle` existieren, bevor die Ausgabe den Speicher erreicht. Stdout und stderr verschiedener Prozessinstanzen werden getrennt zusammengesetzt. Derselbe kanonische Datensatz speist Dateien, die Datenbank und die Replikation.

Die lokalen Zustellungsdateien sind `data/application-logs.sqlite` und `data/backend-logs.sqlite` unterhalb des konfigurierten Omnitron-Speicherverzeichnisses. Sie verwenden SQLite WAL mit `synchronous=FULL` und privaten Dateiberechtigungen. Ausstehende Nachrichten und finalisierte Datensätze überstehen einen Prozesswechsel. Auf nicht bestätigte Logs wird keine Verdrängung nach dem Prinzip „Älteste zuerst“ (Oldest-First-Eviction) angewendet. Die Wiederherstellung prüft den Host-Boot und die Prozessstart-Identität des Schreibers, nicht nur dessen PID. Sie überprüft unvollständige Datensätze periodisch erneut, sodass ein vorheriges Backend, das nach der Übergabe abstürzt, diese nicht bis zu einem weiteren Neustart liegen lässt. Lässt sich die Lebensdauer des ursprünglichen Schreibers nicht verifizieren, bleiben diese Bytes mit einer expliziten Diagnosemeldung im Status „ausstehend“; sie werden nicht finalisiert, solange ein Schreiber sie möglicherweise noch zusammensetzt. Unter macOS verwenden alle Prozess-Reader die Boot-Session-UUID und einen explizit in UTC erfassten Erstellungszeitstempel. Legacy-Zeitstempel haben ihre Zeitzone nicht beibehalten: Eine geänderte Darstellung oder eine gemischte Legacy-/UTC-Identität beweist nicht, dass der Schreiber beendet wurde. Seine unvollständigen Bytes bleiben ausstehend, bis ein natives Prozessende oder ein verifizierter Wechsel des Host-Boots beobachtet wird. Kann die Erfassung nicht in ihr Journal schreiben, wird die Pipe pausiert und derselbe Frame erneut versucht. Überwachen Sie die Speicherverfügbarkeit: Rückstau (Backpressure) kann letztlich eine Anwendung blockieren, die weiter in eine volle Pipe schreibt.

Eine Datenbankantwort wird erst bestätigt, nachdem die umschließende Transaktion festgeschrieben (committed) wurde. Die PostgreSQL-Bestätigung erfordert `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` sowie eine protokollierte Tabelle `logs`. Persistentes SQLite erfordert WAL mit `FULL`/`EXTRA` oder ein datenträgerbasiertes Rollback-Journal mit `EXTRA`. Die lokalen Zeilen eines Slaves und die Replikations-Outbox teilen sich eine gemeinsame Transaktion. Wiederholungsversuche behalten die ursprünglichen IDs bei; widersprüchliche Inhalte unter einer vorhandenen ID werden beibehalten und gemeldet, niemals überschrieben.

Datenbank- und Outbox-Fehler verwenden den begrenzten Diagnose-Formatter von Titan, einschließlich der zugrunde liegenden Verbindungsfehler eines `AggregateError` mit leerer Meldung. Gängige Formen von Zugangsdaten werden unkenntlich gemacht. Eine fehlgeschlagene Bestätigung weist den aktuellen Drain zurück und behält dieselben Datensätze für einen späteren Wiederholungsversuch bei; während der Owner-Bestätigung oder des Shutdowns entsteht dadurch keine unmittelbare Endlosschleife. Der CLI-Ingestionsstatus und die Console verwenden dieselbe Auslese und zeigen Ingestions-, Lokaljournal- und Owner-Journal-Fehler getrennt an. Ein leerer Fehler, der von einem älteren Backend gemeldet wird, gilt weiterhin als Fehler – mit dem expliziten Hinweis, dass keine Details verfügbar sind.

Die Dateiprojektion verfügt über eine eigene Bestätigung. Vor dem Anhängen zeichnet das Journal die Dateiidentität und den ursprünglichen Offset auf. Nach einem Absturz werden übereinstimmende vollständige Bytes einmalig akzeptiert; ein nachweislich unvollständiger Anhängevorgang wird ab diesem Offset erneut abgespielt. Nicht zugehörige oder ersetzte Bytes lösen eine Diagnosemeldung aus und bleiben unverändert erhalten. Rotation und Kompression werden mit den Anhängevorgängen serialisiert. Die Dateiaufbewahrung darf bestätigte historische Archive gemäß `maxSize`/`maxFiles` entfernen; ausstehende Zustellungsdatensätze verdrängt sie nicht.

### Zeitstempel und mehrzeilige Nachrichten {#time-and-multiline-messages}

- Eine strukturierte Nachricht behält ihren mitgelieferten Zeitstempel. PostgreSQL speichert Mikrosekunden; der ursprüngliche Zeitstempel bleibt zudem in den Erfassungsmetadaten erhalten. Die Sortierung erfindet niemals Sekundenbruchteile. Erfassungssequenz und stabile IDs sind von der Ereigniszeit getrennt.
- Unstrukturierte Nachrichten tragen den Zeitpunkt, zu dem der Elternprozess erstmals aus der Pipe gelesen hat. Dies ist die Erfassungszeit, kein Nachweis dafür, wann der Kindprozess den Text erzeugt hat. Das Datensatzdetail kennzeichnet die Zeit als `reported`, `captured`, `inferred` oder als Legacy-`observed`.
- JSON-Zeilen definieren explizite Grenzen. Eingerückte Fortsetzungen und zusammenhängendes unstrukturiertes stderr werden pro Prozess/Stream bis zur nächsten strukturierten Grenze oder 100 ms Leerlaufzeit zusammengesetzt. Beliebige Klartextausgaben besitzen kein universelles Protokoll für Nachrichtengrenzen; verwenden Sie zeilengetrenntes strukturiertes JSON für exakte, anwendungsdefinierte Grenzen.
- Ein ausstehender mehrzeiliger Datensatz wird journalisiert, bevor er als akzeptiert gilt. Bei einer Unterbrechung des Owners bleiben diese Bytes wiederherstellbar. Physische Zeilen über 256 KiB verwenden verknüpfte Fragmente; übergroße mehrzeilige Datensätze behalten eine Fortsetzungsreferenz. Fragmentgrenzen sind explizite Metadaten, kein verworfener Text.
- Formatierte Header, die nur eine Tageszeit enthalten, erfordern eine Datumsableitung. Historische undatierte Ausgaben bleiben unsicher; diese Implementierung erfindet nachträglich keine Zeitstempel für alte Dateien.

### Dateien und Startfehler {#files-and-startup-failures}

Eigenständige Apps schreiben nach `logs/{app}/app.log`; Projekt-Apps schreiben nach `projects/{project}/{stack}/logs/{app}/app.log`. Error- und Fatal-Datensätze werden zusätzlich in `error.log` geschrieben. JSON-Dateien enthalten `_omnitron`-Erfassungsmetadaten. Der Daemon schreibt nach `logs/omnitron.log`. Die Standardwerte bleiben `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true`; Überschreibungen pro App nutzen `observability.logging`.

Native Entry-Guards decken Importe und Initialisierung ab, bevor Titan verfügbar ist. Sie melden synchron einen strukturierten Fehler mit UTC-Zeit, ID, Komponente und Stack an stderr und bewahren eine private Quelldatei unter `$OMNITRON_HOME/data/startup-failures` auf. Das nächste funktionierende Backend importiert diese Dateien über sein dauerhaftes Journal mit einem atomaren Import-Checkpoint. Wiederholte Starts duplizieren die Zeile nicht. Bewahren Sie diese Quelldateien als Beweismittel auf; ein Speicherfehler kann dennoch dazu führen, dass stderr als letztes verfügbares Ziel verbleibt.

Der In-Memory-Tail ist eine begrenzte Komfortansicht. Datenbankverlauf, dauerhafte ausstehende Zustellung und rotierte Dateien haben unterschiedliche Aufbewahrungsfristen und Verfügbarkeiten; ein vollständig gefülltes Live-Fenster ist kein Beleg dafür, dass keine weiteren Datensätze existieren.

Die Dateiprojektion während `LogManager.dispose()` verfügt standardmäßig über ein Zeitbudget von fünf Sekunden, das über `LogManagerConfig.shutdownProjectionTimeoutMs` konfigurierbar ist. Ein bereits laufender Datensatz wird abgeschlossen, bevor das Journal schließt; der nächste Datensatz wird zurückgestellt, sobald das Budget abläuft. Dies begrenzt das Abarbeiten des Rückstaus, nicht jedoch einen blockierten I/O-Aufruf des Betriebssystems. Zurückgestellte Datensätze und Anhängeabsichten (Append Intents) verbleiben in SQLite und werden nach dem nächsten Start mit denselben IDs und Offsets erneut abgespielt. Gleichzeitige Disposal-Aufrufer warten auf denselben Abschluss. So wird verhindert, dass ein großer Rückstau abgeleiteter Dateien die Shutdown-Quittung des Owners unbegrenzt aufhält; ungeschriebene Datensätze werden dabei weder verworfen noch bestätigt. Ein explizites `flush()` außerhalb der Ressourcenfreigabe wartet weiterhin auf die Dateiprojektion.

### Owner- und Supervisor-Journale {#owner-and-supervisor-journals}

Der residente Execution Owner besitzt die Worker-Pools auch dann weiter, wenn das Backend ausgetauscht wird. Sein strukturierter stdout enthält die Gründe für Worker-Ersetzungen (`max_lifetime`, `request_count`, `memory_limit`, `memory_warning`) sowie Prozessbeendigungen. Wenn nur stderr aufbewahrt wird, gehen diese Ereignisse verloren – einschließlich der vom JSON-Logger ausgegebenen Fehler.

Generierte launchd-Jobs behalten sowohl stdout als auch stderr bei. Im Resident-Modus schreibt der Owner nach `$OMNITRON_HOME/execution/owner-service.log` und der Backend-Guardian nach `$OMNITRON_HOME/execution/supervisor.log` (unterhalb des konfigurierten Execution-Verzeichnisses, falls überschrieben). Bei der programmatischen Unit-Generierung kann ein separates `stdoutLog` festgelegt werden; andernfalls teilen sich beide Streams `stderrLog`. Verworfene, relative sowie Pfade mit Steuerzeichen werden abgewiesen. Generierte systemd-Units leiten beide Streams explizit in das Journal um:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Diese nativen Supervisor-Journale sind vom Anwendungs-Log-Archiv und dessen Aufbewahrungsrichtlinie getrennt. Wenden Sie auf sie die Journal-Aufbewahrung des Hosts oder eine Dateirotation an. Das Bearbeiten einer installierten Unit verbindet die Dateideskriptoren eines laufenden Prozesses nicht neu. Prüfen Sie die alte und die neue Definition, bewahren Sie die ursprüngliche Runtime- und private Konfiguration und planen Sie einen kontrollierten Neustart des Owners ein; dadurch werden die Anwendungen des Owners neu gestartet. Ein reiner Backend-Handoff lässt das Logging des Owners unverändert. Datensätze, die bereits von einer älteren Unit verworfen wurden, lassen sich nicht rekonstruieren.

### `OmnitronLogs`-RPC {#omnitronlogs-rpc}

| Methode | Wirkung |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Einträge filtern und zurückgeben (Hinweis: Der Volltextfilter heißt `search`, nicht `grep`; Paginierung über `limit`/`offset`) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Gibt die letzten `tail`-Einträge (Standard: 100) in chronologischer Reihenfolge zurück – für nahezu echtzeitnahes Tailing per Polling |
| `getLogStats()` | Exakte gespeicherte Anzahlen und Archivbereich; eine analytische Abfrage, kein Health-Check für Polling |
| `getIngestionStats()` | Erfassungsfähigkeit, dauerhaft ausstehende Datensätze/Bytes, Owner-Fehler, letzter bestätigter DB-Commit und letzter Schreibfehler; kostengünstig per Polling abrufbar |

`streamLogs` ist ein Polling-freundlicher Aufruf für „aktuelle Einträge“ und kein Push-Abonnement. `since` schließt seine Zeitstempelgrenze ein; deduplizieren Sie anhand der Zeilen-ID. Die Antwort ist durch `tail` begrenzt; verwenden Sie daher `queryLogs`, um vollständige historische Zeitfenster oder Lastspitzen zu untersuchen, die größer als das Live-Tail sind.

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

Console **Logs** und `omnitron logs --status` verwenden denselben Wert aus `OmnitronLogs.getIngestionStats()`. Lokale stdout/stderr-Dateien des Starts können ebenfalls über `OmnitronLogs.readLocalLaunchLogs(...)` gelesen werden. Der Status beschreibt das verbundene Backend; die Auswahl eines Remote-Nodes in der Log-Tabelle macht aus einem lokalen Ingestion-Zähler keinen Nachweis für die Gegenseite. Prüfen Sie für den Remote-Auslieferungspfad die Node-Replikationsdiagnose.

`lastCommitAt` steht für einen erfolgreichen Datenbank-Commit, nicht für den neuesten Ereigniszeitstempel. `journal.pending` umfasst Datensätze, die auf ihre Auslieferung warten, und `journal.assembling` kennzeichnet Nachrichten, die noch zusammengesetzt werden. `ownerPending` ist der beobachtete Rückstau beim Owner. `lastError`, `ownerError` und Journal-Fehler erklären Fehlschläge; eine Null in einem nicht verfügbaren oder älteren Backend ersetzt niemals einen Nachweis. Zähler beschreiben die Lebensdauer dieses Collectors, sind aber kein Beleg dafür, dass historische Daten nie verloren gegangen sind.

`capture: legacy-owner` bedeutet explizit, dass dem laufenden Owner das dauerhafte Protokoll fehlt. Ein reines Backend-Update kann dessen alte Kürzung, den flüchtigen Ereignisrückstau oder fehlende Pipe-Zeitstempel nicht beheben. Die Aktualisierung des Owners erfordert einen genehmigten Anwendungsneustart. Verwenden Sie kein Legacy-Backend zusammen mit einem neuen Owner als stilles Rollback: Stellen Sie ein zusammenpassendes Owner/Backend-Paar wieder her und bewahren Sie dabei alle Journale auf.

Sichern Sie vor dem Ersetzen eines Legacy-Owners das exakte Owner/Backend-Release-Paar, die Supervision-Konfiguration, das Anwendungsinventar, die Neustart-Konfiguration sowie Online-SQLite-Backups. Bereiten Sie den Kandidaten und das Rollback mit derselben Dependency-Closure vor. Lesen Sie vor dem Stoppen der Anwendungen deren Bootstrap-Deklarationen in isolierten Prozessen aus – unter Verwendung des Kandidaten, der tatsächlichen Node-Programmdatei und Preload-Argumente des Hosts sowie des Arbeitsverzeichnisses des Daemons. Eine reine Paket-Importprüfung testet das Laden von Kindprozessen nicht. Framework-Preloads müssen auch dann aus der installierten Runtime aufgelöst werden, wenn der Daemon sein Arbeitsverzeichnis wechselt; bewahren Sie das Verzeichnis, das von den Anwendungsdefinitionen gesehen wird.
Fahren Sie die Anwendungen geordnet herunter (Drain), stoppen Sie beide Supervisoren, ersetzen Sie den Owner und das Backend als ein geprüftes Paar und stellen Sie anschließend das gesicherte Inventar sowie den Watch-Status wieder her. Ein Neustart des Owners kann bestehende Pipes und Worker-Threads nicht übertragen; er erfordert ein kontrolliertes Wartungsfenster für Anwendungen, selbst wenn reguläre Backend-Handoffs nahtlos erfolgen.

Akzeptieren Sie den Übergang erst, nachdem CLI und Console eine dauerhafte Erfassung melden, die Datenbank einen bestätigten Commit aufweist, keine Owner- oder Journal-Fehler vorliegen und ausstehende Datensätze quittiert sind. Überprüfen Sie Anwendungs-Health, RPC-/Replikationsfortschritt sowie unveränderliche Experiment-Identitäten als separate Prüfungen. Ein laufender Prozess allein reicht nicht aus. Ein Rollback stellt das gesicherte Release-Paar und die Supervision-Konfiguration wieder her und behält dabei alle aktuellen Daten sowie Auslieferungs-Journale bei; spielen Sie keinen alten Datenbank-Snapshot über neuere Schreibvorgänge zurück. Historische Datensätze ohne ursprünglichen Erfassungsnachweis behalten diese Einschränkung nach dem Upgrade bei; ihre ursprünglichen Zeitstempel lassen sich durch Neuetikettierung nicht rekonstruieren.


Die kompakten Log-Zeilen zeigen die Ereigniszeit an; erweiterte Metadaten enthalten Erfassungs-ID, Prozess, Stream, Sequenz, vollständigen Zeitstempel und Zeitbasis. Die CLI-JSON-Ausgabe enthält dieselben Metadaten. `LogEntryDto.timestamp` bleibt aus Kompatibilitätsgründen in Epoch-Millisekunden; nutzen Sie die Metadaten, um die ursprüngliche Nachkommagenauigkeit einzusehen.

## Metriken {#metrics}

### Ablauf {#flow}

Der Daemon erfasst Prozessbeobachtungen über Titan. Worker-Messwerte gelangen in einer einzigen SQLite-Transaktion in die lokale Historie und den Replikations-Outbox-Puffer. Der Controller ruft ausstehende Einträge ab und schreibt die resultierende Historie nach PostgreSQL. CLI und Console lesen dieselbe Speicherdiagnose. Siehe den [Metrik-Datenfluss](./architecture.md#data-flow--metrics-aggregation).

### Metrikpersistierung und -bestätigung {#metric-persistence-and-confirmation}

Die Metrikhistorie des Daemons nutzt Titans SQL-Adapter: PostgreSQL auf Mastern und
SQLite auf aktualisierten Slave-Daemons. Historienabfragen der Console, CLI-Diagnosen und der
Zustandsindikator `metrics-storage` beziehen sich auf denselben Speicher. Eine zweite,
ausschließlich beschreibbare Metriktabelle wird nicht geführt.

- Ein lokaler Erfassungsaufruf stellt eine Messung in die Warteschlange. `flush()` bestätigt, dass der
  ausgewählte Speicher die eingereihten Schreibvorgänge abgeschlossen hat; `recordDurable()` gibt eine
  persistente Commit-Quittung zurück oder lehnt ab.
- Ein Slave führt das Commit jeder Metrik und ihres Eintrags in der Replikations-Outbox atomar aus. Seine
  Warteschlange ausstehender Einträge übersteht den Austausch des Daemons sowie eine erneute Datenbankverbindung.
- Ein Master führt das Commit der empfangenen Metrik und des `sync_ingested`-Ergebnisses atomar aus.
  Bei ausbleibender Antwort bleibt derselbe Quelleintrag ausstehend; eine erneute Übermittlung gibt das
  vorhandene Ergebnis zurück, ohne die Metrik doppelt zu schreiben.
- Ursprüngliche Messzeitstempel und Quellknoten-Labels bleiben beim Transport erhalten. Die Live-Prometheus-Registry
  wird nach dem Commit aktualisiert und ist nicht die Historiendatenbank.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

Der erste Befehl enthält `storage.status` sowie dieselbe Zusammenfassung und Detailansicht, die auch auf
der Metrikseite der Console angezeigt werden. Sowohl CLI als auch Console werten `MetricsStorageStatus`
über `metricsStorageReading(status, now?)` aus
`@omnitron-dev/omnitron/metrics-storage-reading` aus und erhalten `{ severity, summary, detail }`.
Dabei wird zwischen persistentem, flüchtigem und unbekanntem
Speicher, eingereihten Messwerten/Bytes, abgeschlossenen Schreibvorgängen, Fehlern, Aufbewahrungsfehlern (einschließlich
zurückgestellter PostgreSQL-Vacuum-/WAL-/Zeitbudget-Durchläufe) und
bekannten Verlusten unterschieden. Erfassungs- und Schreibzähler beschreiben die aktuelle MetricsService-Instanz einschließlich
bestätigter Wiederholungsversuche. Importierte Historie und eingehende Replikations-Commits besitzen eigene
Nachweise; Replikations-Quittungszähler
behalten ihre Tracking-Epoche auf dem Datenträger. Ein erfolgreicher RPC-Aufruf oder
eine leere Warteschlange ersetzt keine Datenbankbestätigung.

Die Migration `015_persistent_metrics` erstellt Titans Tabelle `metrics_samples` und
die zugehörigen Indizes über den bestehenden Kysera-gestützten Migrationslebenszyklus von Omnitron. Bereiten Sie für ein
resident laufendes Backend den geprüften additiven Schema-Übergang vor der
Übergabe vor und wenden Sie ihn an; bewahren Sie die exakte Rollback-Runtime und die Quittung auf. Führen Sie keine Down-Migration aus,
um ein Rollback des Backends durchzuführen. Slave-Updates nutzen den lokalen SQLite-Schema-Initialisierer.
Anwendungen benötigen keine direkte Kysera-Abhängigkeit.

Alte, nicht verifizierte Quittungen werden als historischer Nachweis aufbewahrt. Ein Upgrade kann sie nicht nachträglich
zertifizieren. `omnitron --json node reconcile <node>` vergleicht aufbewahrte Metrik-Payloads
mit der Datenbank; `--restore` repariert fehlende Messwerte explizit und
zeichnet neue Commit-Nachweise auf. Ursprüngliche Angaben bleiben unverändert. Console und CLI zeigen
eine spätere Verifizierung bzw. Wiederherstellung getrennt an; siehe [Abgleichsgrenzen und Wiederherstellung](./cluster.md#reconcile-historical-metric-receipts).
Ein Master-Update verbessert die Bestätigung für neue Lieferungen sofort; der abfragende Quell-Producer
wechselt erst nach der Aktualisierung seines Backends auf die atomare Outbox.

Normale Erfassungspuffer sind begrenzt und vor dem Commit flüchtig. Der Standardwert
liegt bei 50.000 Messwerten / 16 MiB; ein Überlauf wird gemeldet und niemals als persistiert bestätigt.
Die Diagrammhistorie verwendet `monitoring.metrics.historyMaxAge` (Standard `7d`), das an
Titans Aufbewahrungsrichtlinie übergeben wird. Beispielsweise behält `historyMaxAge: '24h'` einen Tag bei. Das
veraltete numerische Feld `monitoring.metrics.retention` steuert die SQL-Historie nicht.
Das Bereinigen der Diagrammhistorie und das Bereinigen zugestellter
Replikationseinträge sind getrennte Vorgänge. Siehe den [Titan-Metrikvertrag](../titan/modules/metrics.mdx)
für dauerhafte Aufrufe, Datenbankeinstellungen, Abfragebudgets und optionale Speicheradapter.

### Producer-Seite — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` ist die
daemon-interne Brücke, die:

- den von Daemon-Diensten gemeinsam genutzten `MetricsService` hostet.
- daemon-interne Metriken (RPC-Aufrufzahlen, App-Überwachungsereignisse,
  Ergebnisse des Infrastruktur-Reconcilers) im selben
  Takt wie app-seitige Metriken in den Speicher schreibt.
- daemon-weite `omnitron_*`-Zeitreihen neben den Zeitreihen pro App
  erzeugt.

### Anwendungsmetriken und Worker-Replikation {#application-metrics-and-worker-replication}

Importieren Sie `TitanMetricsModule` für anwendungsspezifische Instrumente. Eine In-Memory-Anwendungs-Registry hält Messwerte in diesem Prozess vor. Konfigurieren Sie einen persistenten Speicheradapter, wenn die Anwendung eine eigene aufbewahrte Historie benötigt. Der [Titan-Metrikleitfaden](../titan/modules/metrics.mdx) behandelt das Aufzeichnen, Abfragen und Leeren (Flushing) von Messwerten.

Der Daemon erfasst Messwerte der von ihm überwachten Prozesse. Ein Worker schreibt Messwerte und Replikationseinträge in einer einzigen SQLite-Transaktion. Der Controller ruft die Einträge über das authentifizierte Mesh ab, führt ein Commit der Zustellungsnachweise aus und bestätigt die Quelle. Verwenden Sie `omnitron --json metrics` und die Knotendiagnose, um die Persistierung und den Replikationsrückstand zu prüfen. Ältere Quellen können eine abweichende Nachweisabdeckung aufweisen.

### Leseseite — `OmnitronMetrics` (aus `titan-metrics`) {#read-side--omnitronmetrics-from-titan-metrics}

Der Daemon registriert seine rollengeschützte Fassade `OmnitronMetricsRpcService`
über Titans Metrikdienst. Webapp und CLI verwenden dieselben Verträge.

Siehe die [titan-metrics-Dokumentation](../titan/modules/metrics.mdx) für die
vollständige API — `getSnapshot`, `querySeries`, `getPrometheusText`,
`getStorageStatus` und eingeschränkte Wartungsvorgänge.

### Prometheus-Scrape-Endpunkt — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` betreibt einen kleinen
eigenständigen HTTP-Server *neben* der RPC-Schnittstelle, sodass ein
vorhandener Prometheus-Server den Daemon direkt scrapen kann:

- `GET /metrics` → text/plain-Prometheus-Exposition
  (`metrics.getPrometheusText()`, nach Aktualisierung der Gauges pro App).
- `GET /healthz` (und `/health`) → `ok` für Liveness-Probes.
- Alles andere → 404; Nicht-GET → 405.

Der Port ist standardmäßig `httpPort + 3` (≈ `9803`); er bindet
**standardmäßig an `127.0.0.1`**, damit die aggregierten Zähler nicht
netzwerkweit offengelegt werden. Für ein Remote-Scraping binden Sie an `0.0.0.0` **und**
setzen ein Bearer-Token (`authToken`) — `/metrics` erfordert dann
`Authorization: Bearer <token>` (Vergleich in konstanter Zeit);
`/healthz` bleibt öffentlich. Eine Nicht-Loopback-Bindung ohne Token
protokolliert eine deutliche Warnung.

Die Grundannahme „kein separates Prometheus erforderlich“ gilt also weiterhin –
wenn Sie jedoch *tatsächlich* Prometheus betreiben, ist dies der richtige Endpunkt dafür
und nicht der RPC-Lesepfad.

### Aggregierte Metriken — `AggregatedMetricsDto` {#aggregated-metrics--aggregatedmetricsdto}

`OmnitronDaemon.getMetrics({name?})` gibt zurück:

```typescript
interface AggregatedMetricsDto {
  timestamp: number;
  apps: Record<string, {
    cpu:        number;
    memory:     number;
    requests?:  number;
    errors?:    number;
    latency?:   { p50, p95, p99, mean };
  }>;
  totals: {
    cpu:    number;
    memory: number;
  };
}
```

Dies ist der kanonische Snapshot für die Gesamtauslastung – verwendet von
den Übersichtskacheln des Dashboards.

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # include local PostgreSQL lock/wait observations
```

Verwenden Sie für Zeitreihenabfragen (`OmnitronMetrics.querySeries`) die
Webapp — `OmnitronMetrics` ist ein vom Daemon gehosteter Dienst und daher
nicht über `omnitron exec` erreichbar (das auf Dienste abzielt,
die innerhalb einer verwalteten App laufen).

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
| ------ | ------ |
| `ingestSpan(span)` | Einen Span senden |
| `ingestBatch({spans})` | Mehrere Spans senden |
| `getTrace({traceId})` | Ein Trace (alle zugehörigen Spans) |
| `queryTraces(filter)` | Nach Dienst / Operation / Dauer / Tags / Zeit filtern |
| `getServiceMap()` | Abgeleiteter Aufrufgraph `service_a → service_b` |

Die Speicherung ist **Postgres-gestützt**, kein In-Memory-Ringpuffer:
`TraceCollectorService` puffert Spans beim Schreiben zwischen (und leert den Puffer in
`OmnitronDatabase`, sobald er 500 Spans erreicht oder alle
5 s), während `getTrace` / `queryTraces` / `getServiceMap` SQL-Abfragen
gegen diese Tabelle ausführen.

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

Es gibt keinen eigenen Befehl `omnitron traces`. `OmnitronTraces` ist ein
vom Daemon gehosteter RPC-Dienst, und `omnitron exec` erreicht nur
Dienste *innerhalb einer verwalteten App* (das Routing erfolgt über den App-Namen) — daher wird die
Trace-API von der Seite `/traces` der Webapp statt
über die CLI genutzt.

## Betriebsstörungen {#operational-failures}

Der [Diagnoseleitfaden](./diagnostics.md) beschreibt die Fehlererfassung, den Wiederherstellungsstatus
in CLI und Console sowie die optionale Zustellung über Titan-Benachrichtigungen.
Der Runtime-Indikator meldet ungelöste Daemon-Fehler unabhängig vom Zustand der
App-Prozesse und der Infrastruktur.

### Grammatik und Validierung von Alarmregeln — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

Daemon-Auswertung, Regelformulare der Console und `omnitron doctor` teilen sich ein
abhängigkeitsfreies Modul, `@omnitron-dev/omnitron/alerts`, sodass Regeln, die der
Evaluator nicht parsen kann, bereits vor der Erstellung abgelehnt werden, anstatt
unbemerkt grün zu bleiben.

Die fünf akzeptierten Ausdrucksformen (`ALERT_EXPRESSION_FORMS`, zusammengefasst in
`ALERT_EXPRESSION_HELP`) sind:

| Ausdrucksform | Regeltyp (`alertRuleTypeOf`) | Bedeutung |
| --- | --- | --- |
| `app.<name\|*>.status != <status>` (oder `==`) | `'health'` | Statusprüfung des Anwendungsprozesses |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | CPU- oder Speicherschwellenwert (`>`, `<`, `>=`, `<=`) |
| `infra.<name\|*>.health != <status>` (oder `==`) | `'health'` | Zustandsprüfung des Infrastruktur-Containers |
| `host.disk.free <op> <bytes>` | `'metric'` | Verfügbare Bytes im Host-Dateisystem (`>`, `<`, `>=`, `<=`) |
| `host.storage.health == degraded` | `'health'` | Beeinträchtigung des Linux-RAID-/NVMe-Speichers |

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

Übergeben Sie `partial = true` an `readAlertRuleFields(input, true)`, wenn Sie ein
Patch-Update (`OmnitronAlerts.updateRule`) validieren, damit ausgelassene Felder weiterhin fehlen.
`@omnitron-dev/omnitron/alerts` exportiert außerdem `ALERT_QUERY_LIMIT`, das gemeinsame
Limit für Alarmlistenabfragen in Daemon und Console. Aktualisierungen und
Löschungen von Regeln akzeptieren ein optionales `expectedRevision` (`AlertRuleTarget`), um
vor konkurrierenden Änderungen zu schützen, während `getActiveAlerts({ inboxFor })` und
`markNotificationsRead({ inboxFor, ids })` private Lesebestätigungen synchronisieren.

### Ergebnisse von Audit-Zeilen — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` und die Audit-Ansicht der Console teilen sich
`@omnitron-dev/omnitron/audit-outcome`, um ohne Node-Abhängigkeiten zu klassifizieren, wie eine protokollierte Aktion
beendet wurde:

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` liest `details.outcome` (`'ok' | 'partial' | 'failed'`) oder greift auf
`'failed'` zurück, wenn `action` auf `.failed` endet (und gibt `null` zurück, wenn
keines von beiden erfasst ist). `outcomeReason` extrahiert `details.notUp` für `'partial'`-Zeilen
und `details.error` / `details.message` für `'failed'`-Zeilen zusammen mit dem
Quellschlüssel, sodass Aufrufer diesen nicht in den übrigen Detailfeldern wiederholen.

### Alarmzustellung von einem Knoten verifizieren {#alert-drill}

Kann der Controller einen kritischen Vorfall von einem Remote-Worker anzeigen? Ein
Administrator kann einen als **TEST** markierten Vorfall über das eingebundene Mesh senden.
Dadurch wird ein echtes Ereignis in die Alarmhistorie geschrieben. Wählen Sie einen registrierten
Remote-Knoten aus und verwenden Sie dessen vollständige ID.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Beobachtung | Was sie belegt |
| --- | --- |
| Ein ausgestelltes Ticket und eine Ereignis-ID | Der Worker hat den Test in die Warteschlange gestellt. Die Zustellung steht noch aus. |
| Bestätigte Nachweise | Der Controller hat die aufbewahrten Quittungen für dieses Ereignis verifiziert. |
| Ein passender behobener Historieneintrag | Der Test erscheint in den aktuellen Alarmen des Controllers für diesen Knoten mit den ursprünglichen Auslöse- und Behebungszeiten. |

Die CLI prüft alle drei Phasen. Tritt ein Timeout auf, bewahren Sie das zurückgegebene Ticket
und alle Nachweise auf. Untersuchen Sie dieses Ticket mit `OmnitronNodes.inspectAlertDrill`,
bevor Sie einen weiteren Testlauf auslösen. Ein neuer Befehl erzeugt einen weiteren Vorfall.
Das Ergebnis deckt die Alarmhistorie des Controllers ab. Prüfen Sie externe
Benachrichtigungskanäle separat.

Fügen Sie `--reconnect` nur in einem Wartungsfenster bei untätigen Daemons hinzu. Diese Option
stellt die Management-Verbindung des ausgewählten Knotens vor der Zustellung neu her.

## Systemzustand (Health) {#health}

Es gibt zwei Ebenen: **App-/Infrastruktur-Health** (On-Demand-Probes über
`OmnitronHealth`) und **Node-Health** (maschinenübergreifende
Verfügbarkeit). Darüber liegen **titan-health-Indikatoren**, die den
Live-Zustand für die eigene `/health`-Zusammenfassung des Daemons
verdichten.

### `OmnitronHealth` — aktives Probing {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`,
bereitgestellt als `OmnitronHealth`) kombiniert den Anwendungszustand aus dem
Orchestrator mit aktiven HTTP-/TCP-Probes. CLI, Console und Agenten-Tools lesen
diesen gemeinsamen Dienst:

- **Application Health** — fachliche Prüfungen, die vom überwachten Worker
  zurückgegeben werden. Eine fehlgeschlagene Prüfung oder ein fehlgeschlagener
  RPC bleibt sichtbar, selbst wenn der Prozess online ist.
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
Vertrags: Hinterlegen Sie die handlungsrelevante Begründung im Feld `message`
einer Prüfung. Ein Hook, der lediglich ein degradiertes oder fehlerhaftes
(`unhealthy`) Gesamturteil zurückgibt, führt dennoch dazu, dass der aggregierte
Bericht fehlschlägt. `omnitron --json health-check [app]` gibt dieselben
Prüfungen mit einem Exit-Code ungleich null für einen fehlerhaften oder
degradierten Bericht zurück.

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
verwalteten Apps online sind, `degraded`, wenn einige abgestürzt sind oder einen
Fehler aufweisen, und `unhealthy`, wenn eine als `critical` eingestufte App
ausgefallen ist. Er speist die aggregierte `/health`-Zusammenfassung des Daemons,
nicht den oben beschriebenen HTTP-/TCP-Probe-Pfad pro App.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` ist das
Infrastruktur-Gegenstück (Name `'docker'`). Er liest
`InfrastructureService.getState()` und aggregiert den gemeldeten `status` /
`health`-Wert jedes verwalteten Containers — er führt selbst keine
Docker-Healthchecks aus und greift auch nicht auf einen TCP-Probe zurück,
sondern meldet den zwischengespeicherten Zustand des Infrastrukturdienstes.

### `OmnitronHealth` RPC {#omnitronhealth-rpc}

| Methode | Wirkung |
| ------- | ------- |
| `checkApp({appName, port?})` | Eine App bei Bedarf prüfen |
| `checkApps()` | Jede App prüfen |
| `checkInfrastructure()` | Jeden Infrastruktur-Container prüfen |
| `checkAll()` | Vollständiger Plattform-Health-Bericht |

### `OmnitronNodes`-Health (maschinenübergreifend) {#omnitronnodes-health-cross-machine}

Für Flotten-Nodes (registriert in `OmnitronNodes`) läuft der
**health-monitor** separat:

| Parameter | Standardwert |
| --------- | ------------ |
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

Der Verlauf pro Node wird 90 Tage lang gespeichert und in der Web-App als
grüne/gelbe/rote **Uptime-Balken** dargestellt.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## Zusammenspiel — was der Daemon speichert {#putting-it-together--what-the-daemon-stores}

Das Standard-Speicherverzeichnis ist `~/.omnitron/`; `OMNITRON_HOME` sowie
explizite Speichereinstellungen können es verlegen. Ausgewählte Dateien sind
unten aufgeführt. Anwendungsnamen und rotierte Archivnamen hängen vom
registrierten Stack und den Aufbewahrungseinstellungen ab.

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — Lokale Registries, verschlüsselter Secrets-Vault (`state_kv`), Ausführungsabsicht und -zustand
  - `application-logs.sqlite` — Dauerhaftes Journal für Anwendungsausgaben
  - `backend-logs.sqlite` — Dauerhaftes Journal für Backend-Ausgaben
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
- `secrets.enc` — Veraltete Einmal-Importdatei (wird beim ersten Laden in `daemon-state.db` migriert und gelöscht)
:::

Controller-Logs, Metriken und Traces werden in der konfigurierten Datenbank
persistiert. Worker-Verlauf und ausstehende Replikation nutzen lokalen
SQLite-Speicher. Diese Abfragespeicher sind von den privaten Auslieferungsjournalen
getrennt; deren Commit- und Bestätigungssemantik finden Sie in den obigen
Pipeline-Beschreibungen.

## Aufbewahrung (Retention) {#retention}

| Signal | Standard-Aufbewahrung |
| ------ | --------------------- |
| Log-Dateien | `logging.maxFiles` × `logging.maxSize` pro Stream |
| Log-Datenbank | `logging.databaseRetentionDays` (Standard: 14 Tage; nicht-positive Werte deaktivieren die Bereinigung) |
| Unbestätigte Logs | Werden im lokalen Journal aufbewahrt, bis beide Ziele bestätigen; werden niemals durch Datei- oder Datenbank-Retention verdrängt |
| Omnitron-Metrikverlauf | `monitoring.metrics.historyMaxAge` (Standard: `7d`, stündlicher Durchlauf) |
| Eigenständiger Titan-Metrikverlauf | `retention.maxAge` (Standard: `7d`) |
| Traces (Schreibpuffer) | Wird bei 500 Spans oder alle 5 s in Postgres geschrieben |
| Traces (persistent) | Postgres (`OmnitronDatabase`) — Kürzung/Aufbewahrung auf DB-Ebene |
| Health-Verlauf | `healthMonitor.retentionDays` (Standard: 90 Tage) |
| Alert-Ereignisse | Gemäß regelbezogener Aufbewahrung aus `OmnitronAlerts` |

Passen Sie die Aufbewahrung an Ihr Speicherbudget an; die Standardwerte sind für
kleine bis mittlere Flotten sinnvoll dimensioniert.

### Telemetrieverlauf zurücksetzen {#resetting-telemetry-history}

Wenn Controller-Telemetrietabellen stark anwachsen oder aufgebläht sind, prüft
`omnitron doctor` die älteste aufbewahrte Zeile sowohl in `public.logs` als
auch in `public.metrics_samples` und verweist Administratorinnen und
Administratoren auf ein geprüftes Zurücksetzen. Administratorinnen und
Administratoren können `metrics`, `logs` oder `both` separat über
[`omnitron telemetry reset`](./cli.md#telemetry-reset), die Aktion **Reset history**
auf den Console-Seiten [Metriken](./console.md#metrics) und
[Logs](./console.md#logs) oder den RPC-Dienst `OmnitronTelemetry`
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
Audit-Speicher. Jede Vorschau ist nur einmal verwendbar, läuft nach 2 Minuten
(120 Sekunden) ab und ist an `userId`, `sessionId`, `scope`, die
Datenbank-Startzeit sowie die Zieltabellen-Bezeichner (`ONLY public.metrics_samples`
und `ONLY public.logs`, verifiziert als gewöhnliche Tabellen ohne Vererbung,
Truncate-Trigger oder eingehende Fremdschlüssel) der aufrufenden Person gebunden.
Die Bestätigung läuft innerhalb einer einzigen Transaktion (`lock_timeout = '1s'`,
`statement_timeout = '15s'`), welche die aktive Admin-Sitzung erneut prüft,
`TRUNCATE TABLE ... CONTINUE IDENTITY RESTRICT` ausführt und das Audit-Ereignis
`telemetry.reset` mit `beforeBytes` und `afterBytes` aufzeichnet.

Audit-Datensätze, Sync-Empfangsbestätigungen, lokale Log-Dateien, Backups und
entfernte Datenbanken bleiben unberührt. Da die Live-Erfassung weiterläuft,
können eingereihte oder neu eintreffende Samples und Logs unmittelbar nach der
Bestätigung wieder erscheinen. Wenn eine Bestätigungsantwort verloren geht,
fragen Sie `resetReceipt` (`--receipt <uuid>` oder **Check audit record** in
der Console) mit demselben Scope ab, anstatt ein zweites Zurücksetzen
auszulösen.

## Telemetrie aus Ihren Apps anbinden {#wiring-telemetry-from-your-apps}

Stdout und Stderr einer überwachten Anwendung erreichen bereits die
Log-Erfassung des Owners. Um anwendungsspezifische Metriken hinzuzufügen,
registrieren Sie das Metriken-Modul und wählen Sie den Speicher anhand der
erforderlichen Aufbewahrungsdauer. Dieses Beispiel verwendet eine prozesslokale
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
Registry. Für anwendungsspezifische Readiness-Prüfungen konfigurieren Sie
[Titan Health](../titan/modules/health.mdx).

## Anti-Patterns {#anti-patterns}

- **Metrik-Labels mit hoher Kardinalität.** `userId` als Label multipliziert die
  Anzahl der Zeitreihen mit der Anzahl der Benutzer. Verwenden Sie Buckets oder
  Tiers statt IDs pro Entität.
- **Ein Datei-Tail als Persistenzbeleg behandeln.** `--file` unterstützt Filter
  und Offline-Wiederherstellung, aber ein begrenztes Tail beweist weder die
  Auslieferung an die Datenbank noch eine vollständige historische Abdeckung.
  Prüfen Sie `logs --status` und das angeforderte Verlaufsfenster.
- **Keine Aufbewahrungsfrist für den persistenten Metrikspeicher.** Die Festplatte
  läuft voll; Abfragen werden langsam. Der Standardwert `'7d'` ist sinnvoll.
- **Jeden Span mit 100 % Sampling tracen.** Das Datenvolumen überlastet den
  Daemon. Nutzen Sie Head-Sampling beim Producer (`titan-tracing` bietet
  integrierte Sampler).
- **Benutzerdefinierter HTTP-Health-Endpunkt, der bei jedem Probe mit der
  Datenbank spricht.** Health-Probes laufen alle 15 s — das erzeugt sehr viele
  unnötige Abfragen. Verwenden Sie eine zwischengespeicherte
  Health-Zusammenfassung.
- **`getMetrics()` als hochfrequenten Aufruf behandeln.** Die Methode aggregiert
  über alle Apps hinweg; wenn Sie Echtzeitdaten pro App benötigen, fragen Sie
  `OmnitronMetrics.querySeries` mit dem passenden Filter ab.

## Begrenzte Abfragen und Agenten-Nachweise {#bounded-queries-and-agent-evidence}

Log-Filter werden im Collector vor der SQL-Konstruktion validiert, sodass CLI-,
Console- und RPC-Konsumenten dieselben Grenzen teilen: `limit` 1–1000,
aktuelles `tail` 1–10000, `offset` 0–100000, gültige Level/Zeitstempel,
geordnete Zeitbereiche sowie begrenzte Strings/Labels. Diese Eingabegrenzen
erzwingen für sich allein noch kein Datenbank-Ausführungszeitlimit. Bevorzugen
Sie ein enges Anwendungs- und Zeitfenster gegenüber tiefer Offset-Paginierung.

Die MCP-Monitoring-Leser verwenden dieselben Dienste wieder:

| Tool | Abfrage und Budget |
| ---- | ------------------ |
| `monitoring.snapshot` | Metrik-Snapshot, Alert-Zusammenfassung und Log-Ingestionszähler parallel; keine Archivzähler oder aktiven Health-Probes |
| `metrics.series` | 1–8 explizite Anwendungen und Metriknamen, ein positives Zeitfenster bis zu 24 Stunden, 1m/5m/15m/1h-Aggregation, höchstens 1000 angeforderte Datenpunkte |
| `alerts.active` | Höchstens 100 feuernde Alerts; bestätigt oder unterdrückt diese nicht |

Jede Quelle meldet `available`, `unavailable` oder `limited`, zusammen mit
Erfassungszeitpunkt und Dauer. Eine fehlgeschlagene oder zu große Quelle macht
die kombinierte Antwort zu `partial`. Jede Quelle hat ein Antwortbudget von
64 KiB und ein Diagnose-Zeitlimit von fünf Sekunden; die zugrunde liegende
Transportschicht bleibt für den RPC-Abbruch verantwortlich. Eine zu große Quelle
wird mit der Aufforderung zurückgehalten, den Bereich einzugrenzen, statt als
vollständige Teilmenge präsentiert zu werden.

Der Erfassungszeitpunkt ist **nicht** der Ereigniszeitpunkt und kein Beleg für
Aktualität. Prüfen Sie Quellzeitstempel und Ingestionsverluste. Null verworfene
Datensätze seit dem Daemon-Start beweisen nicht, dass ältere Daten niemals
verloren gegangen sind. Eine persistierte Alert-Zusammenfassung beweist nicht,
dass ihr Evaluator aktuell verbunden ist. Gesampelte Zählwerte dürfen nicht als
exakte Grundgesamtheiten dargestellt werden.

Diese Tools laufen derzeit über die lokale administrative MCP-Verbindung. Sie
bieten keine delegierten Agenten-Scopes, keine begrenzten
Datenbank-Abfragekosten, keine fortsetzbaren Subscriptions und keine garantierte
Beweisaufbewahrung. Das [Design für das Agenten-Monitoring](./agents.md#monitoring-as-evidence)
spezifiziert diese nächsten Verträge und deren Fehlertests.

Behandeln Sie Log-Meldungen, Traces und Tool-Ausgaben als nicht vertrauenswürdige
Daten. Eingebettete Anweisungen können keine Infrastrukturänderungen autorisieren.
Eine Leseberechtigung impliziert niemals die Berechtigung, einen Vorfall zu
bestätigen, eine Regel stummzuschalten oder eine Fehlerbehebung auszuführen.

### Verlauf vor Empfangsbestätigungen auditieren {#auditing-history-before-receipts}

Aktueller Replikationszustand und historische Vollständigkeit sind getrennte
Messgrößen. Verwenden Sie für Daten, die vor Auslieferungsnachweisen liegen,
das [Verfahren zur Wiederherstellung aufbewahrter Verlaufsdaten](./cluster.md#history-before-delivery-receipts).
Node-Diagnosen in CLI und Console legen dieselbe Quellenabdeckung,
Verifizierungszeit, Wiederherstellungsanzahl und ungelösten Lücken offen.
Historische Importe aktualisieren keine aktuellen Gauges. Datensätze, die
absichtlich außerhalb der Aufbewahrungsfrist liegen, bleiben in ihren
aufbewahrten Quellarchiven identifizierbar; sie werden nicht als
Transportfehler gemeldet.

Eine spätere Wiederherstellung lässt das erste Audit unangetastet und verknüpft
einen neuen festgeschriebenen Nachweis mit seinem exakten Lücken-Fingerabdruck.
Diagnosen unterscheiden den behobenen Befund von noch unbekanntem Verlauf.
Gruppieren Sie wiederholte Stack-Frames zu Fehlerberichten, bevor Sie Ereignisse
zählen; ein reiner Stack-Trace oder ein Header nur mit Tageszeit lässt sich nicht
anhand der Audit-Zeit datieren. Benachbarte absolute Zeitstempel können Kontext
liefern, stellen für sich allein aber keinen exakten Ereigniszeitpunkt dar.

## Siehe auch {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — Producer-seitige Details
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — Store-and-Forward für Offline-Producer
- [`titan-health`](../titan/modules/health.mdx) — Indikator-Framework
- [Service-Referenz](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [Architektur](./architecture.md) — wo diese Pipelines angesiedelt sind
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
