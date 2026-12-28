---
sidebar_position: 10
id: "de/omnitron/observability"
slug: "/de/docs/omnitron/observability"
title: "Beobachtbarkeit"
description: "Wie Logs, Metriken, Traces und Health-Signale durch Omnitron fließen."
locale: "de"
canonicalId: "omnitron/observability"
canonicalSha256: "607bba01059dd0bb"
---

# Beobachtbarkeit {#observability}

Überwachte Anwendungen können Logs, Metriken, Traces und Health-Signale über Titan und Omnitron ausgeben. Welche Signale verfügbar sind, hängt von den Anwendungsmodulen, der Instrumentierung und dem konfigurierten Storage ab. Ein laufender Daemon bedeutet nicht automatisch eine vollständige Instrumentierung. Die Basis-Konfiguration erfordert kein separates Deployment von Prometheus, Loki oder Tempo.

Diese Seite beschreibt diese Pipelines Ende-zu-Ende, damit Sie wissen,
an welcher Stellschraube Sie drehen und welchen Storage Sie prüfen müssen,
wenn etwas schiefläuft.

Verifiziert anhand von `apps/omnitron/src/{observability,monitoring,services}/`.

## Die vier Pipelines {#the-four-pipelines}

| Signal | Verantwortlich | Speicher | Schnittstelle |
| ------ | -------------- | -------- | ------------- |
| **Logs** | Titan-PM-Erfassung + `LogManager` + `LogCollectorService` | Private SQLite-Auslieferungsjournale; Dateien pro App; PostgreSQL/SQLite `logs` | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Metriken** | `MetricsBridge`, Titan-Storage und `OmnitronSync` | PostgreSQL auf Controllern, SQLite-Verlauf und Outbox auf Workern | CLI und Console fragen `OmnitronMetrics` ab |
| **Traces** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), schreibgepuffert | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Health** | `OmnitronHealth` (App-/Infra-Probes) + `OmnitronNodes`-Health-Monitor (Flotte) | rollierendes Zeitfenster im State-Store / Node-Verlauf | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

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

Titan PM richtet die Ausgabeerfassung bereits vor der Einsatzbereitschaft ein – einschließlich für Worker, die durch einen Pool ersetzt werden. Ein UTF-8-Reader verarbeitet jede Pipe vom Start bis zum EOF. Bei einer fehlgeschlagenen Initialisierung muss kein `WorkerHandle` existieren, bevor die Ausgabe den Storage erreicht. Stdout und stderr verschiedener Prozessinstanzen werden getrennt zusammengesetzt. Derselbe kanonische Datensatz speist Dateien, die Datenbank und die Replikation.

Die lokalen Auslieferungsdateien sind `data/application-logs.sqlite` und `data/backend-logs.sqlite` im konfigurierten Omnitron-Storage-Verzeichnis. Sie verwenden SQLite WAL mit `synchronous=FULL` und privaten Berechtigungen. Ausstehende Nachrichten und finalisierte Datensätze überstehen einen Prozesswechsel. Auf unbestätigte Logs wird keine Oldest-first-Verdrängung angewendet. Die Wiederherstellung prüft den Host-Boot und die Prozessstart-Identität des Writers, nicht nur dessen PID. Sie prüft unvollständige Datensätze periodisch erneut, sodass ein vorheriges Backend, das nach dem Handoff abstürzt, diese nicht bis zu einem weiteren Neustart liegen lässt. Wenn die Lebensdauer des ursprünglichen Writers nicht verifiziert werden kann, bleiben diese Bytes mit einer expliziten Diagnose ausstehend; sie werden nicht finalisiert, solange ein Writer sie möglicherweise noch zusammensetzt. Unter macOS verwenden alle Prozess-Reader die Boot-Session-UUID und einen explizit in UTC erfassten Erstellungszeitstempel. Legacy-Zeitstempel haben ihre Zeitzone nicht beibehalten: Eine geänderte Darstellung oder eine gemischte Legacy-/UTC-Identität beweist nicht, dass der Writer beendet wurde. Dessen unvollständige Bytes bleiben ausstehend, bis ein natives Prozessende oder ein verifizierter Wechsel des Host-Boots beobachtet wird. Wenn die Erfassung ihr Journal nicht schreiben kann, wird die Pipe pausiert und derselbe Frame erneut versucht. Überwachen Sie die Storage-Verfügbarkeit: Backpressure kann letztlich eine Anwendung blockieren, die weiter in eine volle Pipe schreibt.

Eine Datenbankantwort wird erst bestätigt, nachdem die umschließende Transaktion committed wurde. Die PostgreSQL-Bestätigung erfordert `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` und eine geloggte `logs`-Tabelle. Persistentes SQLite erfordert WAL mit `FULL`/`EXTRA` oder ein Disk-Rollback-Journal mit `EXTRA`. Die lokalen Zeilen eines Slaves und die Replikations-Outbox teilen sich eine gemeinsame Transaktion. Wiederholungsversuche behalten die ursprünglichen IDs bei; widersprüchlicher Inhalt unter einer bestehenden ID wird beibehalten und gemeldet, niemals überschrieben.

Datenbank- und Outbox-Fehler verwenden Titans begrenzten Diagnose-Formatter, einschließlich der zugrunde liegenden Verbindungsfehler eines `AggregateError` mit leerer Nachricht. Gängige Formen von Zugangsdaten werden unkenntlich gemacht. Eine fehlgeschlagene Bestätigung lehnt den aktuellen Drain ab und behält dieselben Datensätze für einen späteren Wiederholungsversuch bei; sie gerät während der Owner-Bestätigung oder beim Herunterfahren nicht sofort in eine Endlosschleife. Der CLI-Ingestionsstatus und die Console verwenden dieselbe Auswertung und zeigen Ingestions-, Lokaljournal- und Owner-Journal-Fehler getrennt an. Ein leerer Fehler, der von einem älteren Backend gemeldet wird, gilt weiterhin als Fehler, mit einem expliziten Hinweis, dass dessen Details nicht verfügbar sind.

Die Dateiprojektion hat ihre eigene Bestätigung. Vor dem Anhängen zeichnet das Journal die Dateiidentität und den ursprünglichen Offset auf. Nach einem Absturz werden übereinstimmende vollständige Bytes einmalig akzeptiert; ein nachweislich partielles Anhängen wird ab diesem Offset erneut abgespielt. Unzusammenhängende oder ersetzte Bytes lösen eine Diagnose aus und bleiben intakt. Rotation und Komprimierung werden mit dem Anhängen serialisiert. Die Dateiaufbewahrung kann bestätigte historische Archive gemäß `maxSize`/`maxFiles` entfernen; sie verdrängt keine ausstehenden Auslieferungsdatensätze.

### Zeitstempel und mehrzeilige Nachrichten {#time-and-multiline-messages}

- Eine strukturierte Nachricht behält ihren mitgelieferten Zeitstempel. PostgreSQL speichert Mikrosekunden; der ursprüngliche Zeitstempel bleibt zudem in den Erfassungsmetadaten erhalten. Die Sortierung erfindet niemals Sekundenbruchteile hinzu. Erfassungssequenz und stabile IDs sind von der Ereigniszeit getrennt.
- Unstrukturierte Nachrichten tragen den Zeitpunkt, zu dem der Parent erstmals aus der Pipe gelesen hat. Dies ist die Erfassungszeit, kein Nachweis dafür, wann der Kindprozess den Text erzeugt hat. Das Datensatzdetail kennzeichnet die Zeit als `reported`, `captured`, `inferred` oder als Legacy-Wert `observed`.
- JSON-Zeilen definieren explizite Grenzen. Eingerückte Fortsetzungen und zusammenhängendes unstrukturiertes stderr werden pro Prozess/Stream bis zur nächsten strukturierten Grenze oder 100 ms Leerlaufzeit zusammengesetzt. Beliebige Klartext-Ausgaben besitzen kein universelles Nachrichtenbegrenzungsprotokoll; verwenden Sie zeilengetrenntes strukturiertes JSON für exakte, anwendungsdefinierte Grenzen.
- Ein ausstehender mehrzeiliger Datensatz wird journalisiert, bevor er als akzeptiert gilt. Ein unterbrochener Owner hinterlässt diese Bytes wiederherstellbar. Physische Zeilen über 256 KiB verwenden verknüpfte Fragmente; übergroße mehrzeilige Datensätze behalten eine Fortsetzungsreferenz. Fragmentgrenzen sind explizite Metadaten, kein verworfener Text.
- Formatierte Header, die nur die Tageszeit enthalten, erfordern eine Datumsableitung. Historische undatierte Ausgaben bleiben unsicher; diese Implementierung erfindet nachträglich keine Zeitstempel für alte Dateien.

### Dateien und Startfehler {#files-and-startup-failures}

Standalone-Apps schreiben nach `logs/{app}/app.log`; Projekt-Apps schreiben nach `projects/{project}/{stack}/logs/{app}/app.log`. Error- und Fatal-Datensätze gehen zusätzlich nach `error.log`. JSON-Dateien enthalten `_omnitron`-Erfassungsmetadaten. Der Daemon schreibt `logs/omnitron.log`. Die Standardwerte bleiben `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true`; Überschreibungen pro App nutzen `observability.logging`.

Native Entry-Guards decken Importe und Initialisierung ab, bevor Titan verfügbar ist. Sie melden synchron einen strukturierten Fehler mit UTC-Zeit, ID, Komponente und Stack an stderr und bewahren eine private Quelldatei unter `$OMNITRON_HOME/data/startup-failures` auf. Das nächste funktionierende Backend importiert diese Dateien über sein dauerhaftes Journal mit einem atomaren Import-Checkpoint. Ein wiederholter Start dupliziert die Zeile nicht. Bewahren Sie diese Quelldateien als Beweismittel auf; bei einem Storage-Fehler bleibt stderr unter Umständen das letzte verfügbare Ziel.

Das In-Memory-Tail ist eine begrenzte Komfortansicht. Datenbankverlauf, dauerhaft ausstehende Auslieferung und rotierte Dateien haben unterschiedliche Aufbewahrungsfristen und Verfügbarkeiten; ein volles Live-Fenster ist kein Beweis dafür, dass keine weiteren Datensätze existieren.

Die Dateiprojektion während `LogManager.dispose()` verfügt standardmäßig über
ein Zeitbudget von fünf Sekunden, das über `LogManagerConfig.shutdownProjectionTimeoutMs`
konfigurierbar ist. Ein aktuell in Bearbeitung befindlicher Datensatz wird
abgeschlossen, bevor das Journal schließt; der nächste Datensatz wird
zurückgestellt, wenn das Budget abläuft. Dies begrenzt das Abarbeiten des
Backlogs, nicht einen hängenden Betriebssystem-I/O-Aufruf. Zurückgestellte
Datensätze und Append-Intents verbleiben in SQLite und werden nach dem
nächsten Start mit denselben IDs und Offsets erneut abgespielt. Gleichzeitige
Disposal-Aufrufer warten auf denselben Abschluss. Dies verhindert, dass ein
großer Backlog abgeleiteter Dateien die Shutdown-Bestätigung des Owners
unbegrenzt verzögert; ungeschriebene Datensätze werden dadurch weder verworfen
noch bestätigt. Ein explizites `flush()` außerhalb des Disposals wartet
weiterhin auf die Dateiprojektion.

### Owner- und Supervisor-Journale {#owner-and-supervisor-journals}

Der residente Execution-Owner verwaltet Worker-Pools selbst dann weiter, wenn das Backend ausgetauscht wird. Sein strukturiertes stdout enthält Gründe für den Worker-Austausch (`max_lifetime`, `request_count`, `memory_limit`, `memory_warning`) sowie Prozessbeendigungen. Wird nur stderr aufbewahrt, gehen diese Ereignisse verloren, einschließlich Fehlern, die vom JSON-Logger ausgegeben werden.

Generierte launchd-Jobs bewahren sowohl stdout als auch stderr auf. Im residenten Modus schreibt der Owner in `$OMNITRON_HOME/execution/owner-service.log` und der Backend-Guardian in `$OMNITRON_HOME/execution/supervisor.log` (unter dem konfigurierten Execution-Verzeichnis, falls dieses überschrieben wurde). Beim programmatischen Unit-Rendering kann ein separates `stdoutLog` festgelegt werden; andernfalls teilen sich beide Streams `stderrLog`. Verworfene Pfade, relative Pfade sowie Pfade mit Steuerzeichen werden abgelehnt. Generierte systemd-Units leiten beide Streams explizit an das Journal weiter:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Diese nativen Supervisor-Journale sind vom Anwendungs-Logarchiv und dessen Aufbewahrungsrichtlinie getrennt. Wenden Sie die Host-Journal-Aufbewahrung oder eine Dateirotation auf sie an. Das Bearbeiten einer installierten Unit verbindet die Dateideskriptoren eines laufenden Prozesses nicht neu. Prüfen Sie die alte und die neue Definition, bewahren Sie die ursprüngliche Runtime- und private Konfiguration und planen Sie einen kontrollierten Neustart des Owners ein; dadurch werden die Anwendungen des Owners neu gestartet. Ein reiner Backend-Handoff lässt das Owner-Logging unverändert. Einträge, die bereits von einer älteren Unit verworfen wurden, lassen sich nicht rekonstruieren.

### `OmnitronLogs`-RPC {#omnitronlogs-rpc}

| Methode | Wirkung |
| ------- | ------- |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Einträge filtern und zurückgeben (Hinweis: Der Volltextfilter heißt `search`, nicht `grep`; Seitensteuerung über `limit`/`offset`) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Die letzten `tail`-Einträge (Standard: 100) in chronologischer Reihenfolge zurückgeben – per Polling für nahezu Echtzeit-Tailing |
| `getLogStats()` | Exakte gespeicherte Anzahlen und Archivbereich; eine analytische Abfrage, kein Polling-Health-Check |
| `getIngestionStats()` | Erfassungsfähigkeit, dauerhaft ausstehende Datensätze/Bytes, Owner-Fehler, letzter bestätigter DB-Commit und letzter Schreibfehler; kostengünstig per Polling abrufbar |

`streamLogs` ist ein Polling-freundlicher Aufruf für „aktuelle Einträge“ statt eines Push-Abonnements. `since` schließt seine Zeitstempelgrenze mit ein; deduplizieren Sie anhand der Zeilen-ID. Die Antwort ist durch `tail` begrenzt – verwenden Sie daher `queryLogs`, um vollständige historische Zeitfenster oder Lastspitzen zu untersuchen, die größer als das Live-Tail sind.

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

Console **Logs** und `omnitron logs --status` verwenden denselben Wert aus `OmnitronLogs.getIngestionStats()`. Lokale Launch-stdout-/stderr-Dateien können ebenfalls über `OmnitronLogs.readLocalLaunchLogs(...)` gelesen werden. Der Status beschreibt das verbundene Backend; die Auswahl eines Remote-Knotens in der Log-Tabelle macht einen lokalen Ingestion-Zähler nicht zu einem Remote-Nachweis. Prüfen Sie die Node-Replikationsdiagnose für den Remote-Zustellungspfad.

`lastCommitAt` ist ein erfolgreicher Datenbank-Commit, nicht der Zeitstempel des neuesten Ereignisses. `journal.pending` enthält Datensätze, die auf ihre Zustellung warten, und `journal.assembling` kennzeichnet Nachrichten, die noch zusammengesetzt werden. `ownerPending` ist der beobachtete Owner-Backlog. `lastError`, `ownerError` und Journal-Fehler erklären Fehlschläge; eine Null in einem nicht verfügbaren oder älteren Backend wird niemals als Nachweis herangezogen. Zähler beschreiben die Lebensdauer dieses Collectors und sind kein Beleg dafür, dass historische Daten nie verloren gegangen sind.

`capture: legacy-owner` bedeutet ausdrücklich, dass dem laufenden Owner das dauerhafte Protokoll fehlt. Ein reines Backend-Update kann dessen alte Kürzungen, den flüchtigen Ereignis-Backlog oder fehlende Pipe-Zeitstempel nicht beheben. Eine Aktualisierung des Owners erfordert einen genehmigten Anwendungsneustart. Verwenden Sie kein Legacy-Backend mit einem neuen Owner als stilles Rollback: Stellen Sie ein zusammenpassendes Owner-/Backend-Paar wieder her und bewahren Sie alle Journale auf.

Sichern Sie vor dem Ersetzen eines Legacy-Owners das exakte Owner-/Backend-Release-Paar, die Supervisionskonfiguration, das Anwendungsinventar, die Neustartkonfiguration sowie Online-SQLite-Backups. Bereiten Sie den Kandidaten und das Rollback mit derselben Dependency-Closure vor. Lesen Sie vor dem Stoppen der Anwendungen deren Bootstrap-Deklarationen in isolierten Prozessen aus – mit dem Kandidaten, dem tatsächlichen Node-Executable und den Preload-Argumenten des Hosts sowie dem Arbeitsverzeichnis des Daemons. Eine reine Paket-Importprüfung testet das Laden von Kindprozessen nicht. Framework-Preloads müssen auch dann aus der installierten Runtime aufgelöst werden, wenn der Daemon sein Arbeitsverzeichnis wechselt; bewahren Sie das Verzeichnis, das von den Anwendungsdefinitionen gesehen wird.
Fahren Sie die Anwendungen kontrolliert herunter (Graceful Drain), stoppen Sie beide Supervisoren, ersetzen Sie Owner und Backend gemeinsam als geprüftes Paar und stellen Sie anschließend das gespeicherte Inventar und den Watch-Status wieder her. Ein Owner-Neustart kann bestehende Pipes und Worker-Threads nicht übertragen; er erfordert ein kontrolliertes Wartungsfenster für die Anwendungen, selbst wenn reguläre Backend-Handoffs nahtlos erfolgen.

Akzeptieren Sie den Übergang erst, nachdem CLI und Console eine dauerhafte Erfassung melden, die Datenbank einen bestätigten Commit aufweist, keine Owner-/Journal-Fehler vorliegen und ausstehende Datensätze bestätigt wurden. Prüfen Sie Anwendungszustand, RPC-/Replikationsfortschritt und unveränderliche Experiment-Identitäten in separaten Prüfungen. Ein laufender Prozess allein reicht nicht aus. Ein Rollback stellt das gespeicherte Release-Paar und die Supervisionskonfiguration wieder her, während alle aktuellen Daten und Zustellungsjournale erhalten bleiben; spielen Sie keinen alten Datenbank-Snapshot über neuere Schreibvorgänge zurück. Historische Datensätze ohne ursprünglichen Erfassungsnachweis behalten diese Einschränkung nach dem Upgrade bei; ihre ursprünglichen Zeitstempel lassen sich durch nachträgliches Umbenennen nicht rekonstruieren.

Die kompakten Log-Zeilen zeigen die Ereigniszeit an; die erweiterten Metadaten umfassen Capture-ID, Prozess, Stream, Sequenz, vollständigen Zeitstempel und Zeitbasis. Das CLI-JSON enthält dieselben Metadaten. `LogEntryDto.timestamp` bleibt aus Kompatibilitätsgründen in Epoch-Millisekunden; nutzen Sie die Metadaten, um die ursprüngliche Nachkommastellen-Genauigkeit einzusehen.

## Metriken {#metrics}

### Ablauf {#flow}

Der Daemon erfasst Prozessbeobachtungen über Titan. Worker-Messwerte gelangen in einer einzigen SQLite-Transaktion in die lokale Historie und die Replikations-Outbox. Der Controller ruft ausstehende Einträge ab und schreibt die resultierende Historie nach PostgreSQL. CLI und Console lesen dieselbe Speicherdiagnose. Siehe den [Metrik-Datenfluss](./architecture.md#data-flow--metrics-aggregation).

### Metrik-Persistenz und Bestätigung {#metric-persistence-and-confirmation}

Die Metrik-Historie des Daemons nutzt die SQL-Adapter von Titan: PostgreSQL auf Mastern und SQLite auf aktualisierten Slave-Daemons. Verlaufsabfragen in der Console, CLI-Diagnosen und der `metrics-storage`-Integritätsindikator beziehen sich auf denselben Speicher. Eine zweite, reine Schreib-Metriktabelle wird nicht geführt.

- Ein lokaler Erfassungsaufruf stellt einen Messwert in die Warteschlange. `flush()` bestätigt, dass der ausgewählte Speicher die eingereihten Schreibvorgänge abgeschlossen hat; `recordDurable()` gibt eine persistente Commit-Quittung zurück oder lehnt ab.
- Ein Slave führt den Commit jeder Metrik und ihres Replikations-Outbox-Eintrags atomar aus. Seine Warteschlange ausstehender Einträge übersteht einen Daemon-Austausch sowie eine erneute Datenbankverbindung.
- Ein Master führt den Commit der empfangenen Metrik und des `sync_ingested`-Ergebnisses atomar aus. Bleibt eine Antwort aus, verbleibt derselbe Quelleintrag als ausstehend; eine Wiederholung gibt das vorhandene Ergebnis zurück, ohne die Metrik doppelt zu schreiben.
- Ursprüngliche Messwert-Zeitstempel und Quellknoten-Labels bleiben beim Transport erhalten. Die Live-Prometheus-Registry wird nach dem Commit aktualisiert und ist nicht die Verlaufsdatenbank.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

Der erste Befehl enthält `storage.status` sowie dieselbe Zusammenfassung und Detailansicht, die auf der Metrikseite der Console angezeigt werden. Sowohl CLI als auch Console interpretieren `MetricsStorageStatus` über `metricsStorageReading(status, now?)` aus `@omnitron-dev/omnitron/metrics-storage-reading` und geben `{ severity, summary, detail }` zurück. Dabei wird zwischen persistentem, flüchtigem und unbekanntem Speicher, eingereihten Messwerten/Bytes, abgeschlossenen Schreibvorgängen, Fehlern, Aufbewahrungsfehlern (einschließlich zurückgestellter PostgreSQL-Vacuum-/WAL-/Zeitbudget-Durchläufe) und bekannten Verlusten unterschieden. Erfassungs- und Schreibzähler beschreiben die aktuelle MetricsService-Instanz einschließlich bestätigter Wiederholungsversuche. Importierte Historie und eingehende Replikations-Commits verfügen über eigene Nachweise; Zähler für Replikationsquittungen behalten ihre Tracking-Epoche auf der Festplatte. Ein erfolgreicher RPC-Aufruf oder eine leere Warteschlange ersetzt keine Datenbankbestätigung.

Die Migration `015_persistent_metrics` erstellt die Tabelle `metrics_samples` und Indizes von Titan über den bestehenden Kysera-gestützten Migrationslebenszyklus von Omnitron. Bereiten Sie bei einem residenten Backend den geprüften additiven Schemaübergang vor der Übergabe vor bzw. wenden Sie ihn an; bewahren Sie die exakte Rollback-Runtime und -Quittung auf. Führen Sie für ein Rollback des Backends keine Down-Migration aus. Slave-Updates verwenden den lokalen SQLite-Schema-Initialisierer. Anwendungen benötigen keine direkte Kysera-Abhängigkeit.

Alte, nicht verifizierte Quittungen werden als historischer Nachweis aufbewahrt. Ein Upgrade kann sie nicht zertifizieren. `omnitron --json node reconcile <node>` vergleicht aufbewahrte Metrik-Payloads mit der Datenbank; `--restore` stellt fehlende Messwerte explizit wieder her und protokolliert neue Commit-Nachweise. Ursprüngliche Angaben bleiben unverändert. Console und CLI zeigen spätere Verifizierungen/Wiederherstellungen separat an; siehe [Abgleichgrenzen und Wiederherstellung](./cluster.md#reconcile-historical-metric-receipts). Ein Master-Update verbessert die Bestätigung für neue Auslieferungen sofort; der abfragende Quell-Producer wechselt erst zur atomaren Outbox, nachdem sein Backend aktualisiert wurde.

Reguläre Erfassungspuffer sind vor dem Commit begrenzt und flüchtig. Der Standardwert beträgt 50.000 Messwerte / 16 MiB; ein Überlauf wird gemeldet und niemals als persistiert bestätigt. Die Diagrammhistorie verwendet `monitoring.metrics.historyMaxAge` (Standard `7d`), was an die Aufbewahrungsrichtlinie von Titan übergeben wird. Beispielsweise behält `historyMaxAge: '24h'` einen Tag bei. Das veraltete numerische Feld `monitoring.metrics.retention` steuert die SQL-Historie nicht. Das Bereinigen der Diagrammhistorie und das Bereinigen zugestellter Replikationseinträge sind getrennte Vorgänge. Siehe den [Titan-Metriken-Vertrag](../titan/modules/metrics.mdx) für dauerhafte Aufrufe, Datenbankeinstellungen, Abfragebudgets und optionale Speicheradapter.

### Producer-Seite — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` ist die Daemon-interne Bridge, die:

- den von Daemon-Services gemeinsam genutzten `MetricsService` bereitstellt.
- Daemon-interne Metriken (RPC-Aufrufzahlen, App-Überwachungsereignisse, Ergebnisse des Infra-Reconcilers) im selben Takt wie App-seitige Metriken in den Speicher schreibt.
- Metrikreihen auf Daemon-Ebene (`omnitron_*`) neben den Reihen pro App erzeugt.

### Anwendungsmetriken und Worker-Replikation {#application-metrics-and-worker-replication}

Importieren Sie `TitanMetricsModule` für anwendungsspezifische Instrumente. Eine In-Memory-Anwendungsregistry hält Messwerte in diesem Prozess vor. Konfigurieren Sie einen persistenten Speicheradapter, wenn die Anwendung eine eigene aufbewahrte Historie benötigt. Das [Titan-Metriken-Handbuch](../titan/modules/metrics.mdx) behandelt das Erfassen, Abfragen und Leeren (Flushing) von Messwerten.

Der Daemon misst die von ihm überwachten Prozesse. Ein Worker schreibt Messwerte und Replikationseinträge in einer einzigen SQLite-Transaktion. Der Controller ruft die Einträge über das authentifizierte Mesh ab, schreibt die Zustellnachweise fest und bestätigt dies gegenüber der Quelle. Verwenden Sie `omnitron --json metrics` sowie die Knotendiagnose, um die Persistenz und den Replikationsrückstand zu prüfen. Ältere Quellen können eine abweichende Nachweisabdeckung aufweisen.

### Leseseite — `OmnitronMetrics` (aus `titan-metrics`) {#read-side--omnitronmetrics-from-titan-metrics}

Der Daemon registriert seine rollengeschützte Fassade `OmnitronMetricsRpcService` über dem Metrikdienst von Titan. Die Webapp und die CLI verwenden dieselben Verträge.

Siehe die [titan-metrics-Dokumentation](../titan/modules/metrics.mdx) für die vollständige API — `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus` sowie eingeschränkte Wartungsoperationen.

### Prometheus-Scrape-Endpunkt — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` betreibt einen schlanken, eigenständigen HTTP-Server *neben* der RPC-Oberfläche, sodass ein vorhandener Prometheus den Daemon direkt scrapen kann:

- `GET /metrics` → text/plain Prometheus-Exposition (`metrics.getPrometheusText()`, nach Aktualisierung der Gauges pro App).
- `GET /healthz` (und `/health`) → `ok` für Liveness-Probes.
- Alles andere → 404; Nicht-GET → 405.

Der Port ist standardmäßig `httpPort + 3` (≈ `9803`); er bindet **standardmäßig an `127.0.0.1`**, damit die aggregierten Zähler nicht netzwerkweit offengelegt werden. Für Remote-Scraping binden Sie an `0.0.0.0` **und** setzen ein Bearer-Token (`authToken`) — `/metrics` erfordert dann `Authorization: Bearer <token>` (zeitkonstant verglichen); `/healthz` bleibt öffentlich. Das Binden an eine Nicht-Loopback-Adresse ohne Token protokolliert eine deutliche Warnung.

Die Grundannahme „kein separater Prometheus für das Deployment nötig“ bleibt also bestehen — aber wenn Sie *doch* Prometheus betreiben, sollten Sie ihn auf diesen Endpunkt statt auf den RPC-Lesepfad richten.

### Aggregierte Metriken — `AggregatedMetricsDto` {#aggregated-metrics--aggregatedmetricsdto}

`OmnitronDaemon.getMetrics({name?})` gibt Folgendes zurück:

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

Dies ist der kanonische Snapshot darüber, „was alle gerade verbrauchen“ — verwendet von den Übersichtskacheln des Dashboards.

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # include local PostgreSQL lock/wait observations
```

Verwenden Sie für Zeitreihenabfragen (`OmnitronMetrics.querySeries`) die Webapp — `OmnitronMetrics` ist ein vom Daemon gehosteter Service und daher nicht über `omnitron exec` erreichbar (welches Dienste anspricht, die innerhalb einer verwalteten App laufen).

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
| `ingestSpan(span)` | Einen Span übermitteln |
| `ingestBatch({spans})` | Mehrere Spans übermitteln |
| `getTrace({traceId})` | Einen Trace (alle zugehörigen Spans) abrufen |
| `queryTraces(filter)` | Nach Service / Operation / Dauer / Tags / Zeit filtern |
| `getServiceMap()` | Abgeleiteter Aufrufgraph `service_a → service_b` |

Die Speicherung ist **Postgres-gestützt**, kein In-Memory-Ringpuffer: `TraceCollectorService` puffert Spans beim Schreiben (und leert sie in `OmnitronDatabase`, sobald der Puffer 500 Spans erreicht oder alle 5 s), und `getTrace` / `queryTraces` / `getServiceMap` führen SQL-Abfragen gegen diese Tabelle aus.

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

Kein eigener `omnitron traces`-Befehl. `OmnitronTraces` ist ein vom Daemon gehosteter RPC-Service, und `omnitron exec` erreicht nur Services *innerhalb einer verwalteten App* (das Routing erfolgt nach App-Namen) — die Trace-API wird daher über die `/traces`-Seite der Webapp statt über die CLI genutzt.

## Betriebsstörungen {#operational-failures}

Das [Diagnose-Handbuch](./diagnostics.md) beschreibt die Fehlererfassung, den Wiederherstellungszustand in CLI und Console sowie die optionale Zustellung über Titan-Benachrichtigungen. Der Runtime-Indikator meldet ungelöste Daemon-Fehler unabhängig vom Zustand der App-Prozesse und der Infrastruktur.

### Grammatik und Validierung von Alert-Regeln — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

Die Daemon-Auswertung, Regelformulare in der Console und `omnitron doctor` teilen sich ein einziges abhängigkeitsfreies Modul, `@omnitron-dev/omnitron/alerts`, sodass Regeln, die der Evaluator nicht parsen kann, bereits vor dem Erstellen abgelehnt werden, statt stillschweigend grün zu bleiben.

Die fünf akzeptierten Ausdrucksformen (`ALERT_EXPRESSION_FORMS`, zusammengefasst in `ALERT_EXPRESSION_HELP`) sind:

| Ausdrucksform | Regeltyp (`alertRuleTypeOf`) | Bedeutung |
| --- | --- | --- |
| `app.<name\|*>.status != <status>` (oder `==`) | `'health'` | Statusprüfung des Anwendungsprozesses |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | CPU- oder Arbeitsspeicher-Schwellenwert (`>`, `<`, `>=`, `<=`) |
| `infra.<name\|*>.health != <status>` (oder `==`) | `'health'` | Integritätsprüfung des Infrastruktur-Containers |
| `host.disk.free <op> <bytes>` | `'metric'` | Verfügbare Bytes im Host-Dateisystem (`>`, `<`, `>=`, `<=`) |
| `host.storage.health == degraded` | `'health'` | Beeinträchtigung von Linux-RAID- / NVMe-Speicher |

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

Übergeben Sie `partial = true` an `readAlertRuleFields(input, true)`, wenn Sie ein Patch-Update (`OmnitronAlerts.updateRule`) validieren, damit ausgelassene Felder weiterhin fehlen. `@omnitron-dev/omnitron/alerts` exportiert außerdem `ALERT_QUERY_LIMIT`, das gemeinsame Limit für Alert-Listenabfragen über Daemon und Console hinweg. Regelaktualisierungen und -löschungen akzeptieren ein optionales `expectedRevision` (`AlertRuleTarget`) zum Schutz vor gleichzeitigen Bearbeitungen, während `getActiveAlerts({ inboxFor })` und `markNotificationsRead({ inboxFor, ids })` private Lesebestätigungen synchronisieren.

### Ergebnisse von Audit-Zeilen — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` und die Audit-Ansicht der Console nutzen gemeinsam `@omnitron-dev/omnitron/audit-outcome`, um ohne Node-Abhängigkeiten zu klassifizieren, wie eine auditierte Aktion geendet hat:

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` liest `details.outcome` (`'ok' | 'partial' | 'failed'`) aus oder fällt auf `'failed'` zurück, wenn `action` auf `.failed` endet (und gibt `null` zurück, wenn keines von beiden erfasst ist). `outcomeReason` extrahiert `details.notUp` für `'partial'`-Zeilen und `details.error` / `details.message` für `'failed'`-Zeilen zusammen mit dem Quellschlüssel, sodass Aufrufer ihn in den übrigen Detailfeldern nicht wiederholen.

### Alert-Zustellung von einem Knoten aus überprüfen {#alert-drill}

Kann der Controller einen kritischen Vorfall von einem Remote-Worker anzeigen? Ein Administrator kann einen als **TEST** markierten Vorfall über das eingebundene Mesh senden. Dadurch wird ein echtes Ereignis in die Alerts-Historie geschrieben. Wählen Sie einen registrierten Remote-Knoten und verwenden Sie dessen vollständige ID.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Beobachtung | Aussagekraft |
| --- | --- |
| Ein ausgestelltes Ticket und eine Ereignis-ID | Der Worker hat den Test in die Warteschlange gestellt. Die Zustellung steht noch aus. |
| Bestätigte Nachweise | Der Controller hat die aufbewahrten Quittungen für dieses Ereignis verifiziert. |
| Ein passender aufgelöster Historieneintrag | Der Test erscheint in den aktuellen Alerts des Controllers für diesen Knoten, mit den ursprünglichen Auslöse- und Auflösungszeiten. |

Die CLI prüft alle drei Phasen. Kommt es zu einem Timeout, bewahren Sie das zurückgegebene Ticket und alle Nachweise auf. Untersuchen Sie dieses Ticket mit `OmnitronNodes.inspectAlertDrill`, bevor Sie eine weitere Übung auslösen. Ein neuer Befehl erzeugt einen weiteren Vorfall. Das Ergebnis deckt die Alerts-Historie des Controllers ab. Prüfen Sie externe Benachrichtigungskanäle separat.

Fügen Sie `--reconnect` nur in einem Wartungsfenster mit inaktiven Daemons hinzu. Diese Option stellt die Management-Verbindung des ausgewählten Knotens vor der Zustellung wieder her.

## Health-Status {#health}

Zwei Ebenen: **App-/Infra-Health** (On-Demand-Probes über
`OmnitronHealth`) und **Node-Health** (maschinenübergreifende
Verfügbarkeit). Darüber liegen **titan-health-Indikatoren**,
die den Live-Zustand für die eigene `/health`-Zusammenfassung
des Daemons verdichten.

### `OmnitronHealth` — aktives Probing {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`,
bereitgestellt als `OmnitronHealth`) kombiniert den Anwendungszustand des
Orchestrators mit aktiven HTTP-/TCP-Probes. CLI, Console und Agent-Tools greifen
auf diesen gemeinsamen Dienst zu:

- **Anwendungszustand** — Fachliche Prüfungen, die vom überwachten Worker
  zurückgegeben werden. Eine fehlgeschlagene Prüfung oder ein fehlgeschlagener
  RPC bleibt auch dann sichtbar, wenn der Prozess online ist.
- **Deklarierte Readiness** — Konfigurierte Readiness-Messungen ersetzen einen
  angenommenen HTTP-Endpunkt, wenn sie von der Anwendung bereitgestellt werden.
- **HTTP** — GET `/health` auf dem veröffentlichten Port der Anwendung; erwartet
  HTTP 200.
- **TCP** — Verbindungsaufbau zu den veröffentlichten Ports der deklarierten
  Infrastrukturdienste.
- **Prozess-Liveness** — Wird separat gemeldet; sie überschreibt keine
  fehlgeschlagenen Prüfungen.

Health-Hooks sollten `{ status, checks: [{ name, status, message }] }`
zurückgeben. Benutzerdefinierte `details`-Felder sind nicht Teil dieses
Vertrags: Geben Sie den umsetzbaren Grund im Feld `message` einer Prüfung an.
Ein Hook, der lediglich das Urteil degraded oder unhealthy zurückgibt, führt
dennoch dazu, dass der aggregierte Bericht fehlschlägt.
`omnitron --json health-check [app]` gibt dieselben Prüfungen mit einem
Exit-Code ungleich null für einen Bericht mit dem Status unhealthy oder
degraded zurück.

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
titan-health-Indikator (Name `'apps'`) — **kein** Netzwerk-Prober.
Er liest `orchestrator.list()` und bewertet nach dem *Prozessstatus*:
`healthy`, wenn alle verwalteten Apps online sind, `degraded`, wenn
einige abgestürzt sind oder Fehler aufweisen, `unhealthy`, wenn eine
`critical`-App ausgefallen ist. Er speist die aggregierte
`/health`-Zusammenfassung des Daemons, nicht den oben beschriebenen
HTTP-/TCP-Probe-Pfad pro App.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` ist das
Infrastruktur-Gegenstück (Name `'docker'`). Es liest
`InfrastructureService.getState()` und aggregiert den jeweils
gemeldeten `status` / `health` jedes verwalteten Containers — es führt
selbst keine Docker-Healthchecks aus und fällt auch nicht auf einen
TCP-Probe zurück, sondern meldet den zwischengespeicherten Zustand des
Infrastrukturdienstes.

### `OmnitronHealth`-RPC {#omnitronhealth-rpc}

| Methode | Auswirkung |
| ------- | ---------- |
| `checkApp({appName, port?})` | Eine App bei Bedarf prüfen |
| `checkApps()` | Jede App prüfen |
| `checkInfrastructure()` | Jeden Infrastruktur-Container prüfen |
| `checkAll()` | Vollständiger Health-Bericht der Plattform |

### `OmnitronNodes`-Health (maschinenübergreifend) {#omnitronnodes-health-cross-machine}

Für Fleet-Nodes (registriert in `OmnitronNodes`) läuft der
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

Die Historie pro Node wird 90 Tage lang gespeichert und als
grüne/gelbe/rote **Uptime-Balken** in der Web-App dargestellt.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## Alles im Überblick — was der Daemon speichert {#putting-it-together--what-the-daemon-stores}

Das Standard-Speicherverzeichnis ist `~/.omnitron/`; `OMNITRON_HOME` und
explizite Speichereinstellungen können es verlagern. Ausgewählte Dateien sind
unten dargestellt. Anwendungsnamen und Namen rotierter Archive hängen vom
registrierten Stack und den Aufbewahrungseinstellungen ab.

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — Lokale Registries, verschlüsselter Secrets-Vault (`state_kv`), Ausführungsabsicht und -zustand
  - `application-logs.sqlite` — Dauerhaftes Ausgabelog-Journal der Anwendungen
  - `backend-logs.sqlite` — Dauerhaftes Ausgabelog-Journal des Backends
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
- `secrets.enc` — Veraltete einmalige Importdatei (wird beim ersten Laden in `daemon-state.db` migriert und entfernt)
:::

Controller-Logs, -Metriken und -Traces werden in der konfigurierten Datenbank
persistiert. Worker-Historie und ausstehende Replikation verwenden lokalen
SQLite-Speicher. Diese Abfragespeicher sind von den privaten Auslieferungsjournalen
getrennt; deren Commit- und Bestätigungssemantik finden Sie in den
Pipeline-Beschreibungen weiter oben.

## Aufbewahrung (Retention) {#retention}

| Signal | Standard-Aufbewahrung |
| ------ | --------------------- |
| Logdateien | `logging.maxFiles` × `logging.maxSize` pro Stream |
| Log-Datenbank | `logging.databaseRetentionDays` (Standard 14 Tage; nicht-positive Werte deaktivieren das Bereinigen) |
| Nicht bestätigte Logs | Werden im lokalen Journal aufbewahrt, bis beide Ziele bestätigen; werden niemals durch Datei-/Datenbank-Retention entfernt |
| Omnitron-Metrikhistorie | `monitoring.metrics.historyMaxAge` (Standard `7d`, stündlicher Bereinigungslauf) |
| Eigenständige Titan-Metrikhistorie | `retention.maxAge` (Standard `7d`) |
| Traces (Schreibpuffer) | Wird bei 500 Spans oder alle 5 s in Postgres geschrieben |
| Traces (persistent) | Postgres (`OmnitronDatabase`) — Kürzen/Aufbewahren auf DB-Ebene |
| Health-Historie | `healthMonitor.retentionDays` (Standard 90 Tage) |
| Alert-Ereignisse | Aus `OmnitronAlerts`, Aufbewahrung pro Regel |

Passen Sie die Aufbewahrung an Ihr Speicherbudget an; die Standardwerte
sind für kleine bis mittelgroße Fleets sinnvoll gewählt.

## Telemetrie aus Ihren Apps anbinden {#wiring-telemetry-from-your-apps}

Stdout und Stderr einer überwachten Anwendung erreichen bereits die Log-Erfassung des Owners. Um anwendungsspezifische Metriken hinzuzufügen, registrieren Sie das Metrikmodul und wählen Sie den Speicher anhand der erforderlichen Aufbewahrungsdauer. Dieses Beispiel verwendet eine prozesslokale Registry.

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

Prozessmetriken des Daemons und die Replikation arbeiten unabhängig von dieser Registry. Konfigurieren Sie für anwendungsspezifische Readiness-Checks [Titan-Health](../titan/modules/health.mdx).

## Anti-Patterns {#anti-patterns}

- **Metrik-Labels mit hoher Kardinalität.** `userId` als Label
  multipliziert die Anzahl der Zeitreihen mit der Benutzeranzahl.
  Verwenden Sie Buckets / Tiers statt IDs pro Entität.
- **Ein File-Tail als Persistenzbeleg behandeln.** `--file` unterstützt Filter und Offline-Wiederherstellung, aber ein begrenzter Tail beweist weder die Auslieferung an die Datenbank noch eine vollständige historische Abdeckung. Prüfen Sie `logs --status` und das angeforderte Verlaufsfenster.
- **Keine Aufbewahrungsfrist für den persistenten Metrikspeicher.** Die
  Festplatte läuft voll; Abfragen werden langsam. Der Standardwert `'7d'` ist sinnvoll.
- **Jeden Span mit 100 % Sampling tracen.** Das Volumen überlastet den
  Daemon. Verwenden Sie Head-Sampling beim Producer (titan-tracing
  verfügt über integrierte Sampler).
- **Benutzerdefinierter HTTP-Health-Endpunkt, der bei jedem Probe mit der
  Datenbank kommuniziert.** Health-Probes laufen alle 15 s — das
  verursacht viele unnötige Abfragen. Verwenden Sie eine zwischengespeicherte Health-Zusammenfassung.
- **`getMetrics()` als hochfrequenten Aufruf verwenden.** Die Methode
  aggregiert über Apps hinweg; wenn Sie Echtzeitdaten pro App benötigen,
  fragen Sie `OmnitronMetrics.querySeries` mit dem passenden Filter ab.

## Begrenzte Abfragen und Agent-Nachweise {#bounded-queries-and-agent-evidence}

Log-Filter werden im Collector vor der SQL-Konstruktion validiert, sodass CLI, Console und RPC-Consumer dieselben Grenzen teilen: `limit` 1–1000, aktuelles `tail` 1–10000, `offset` 0–100000, gültige Level/Zeitstempel, geordnete Zeitbereiche sowie begrenzte Strings/Labels. Diese Eingabegrenzen legen für sich genommen noch keine Ausführungs-Deadline auf Datenbankebene fest. Bevorzugen Sie eine enge Eingrenzung von Anwendung und Zeitfenster gegenüber einer tiefen Offset-Paginierung.

Die MCP-Monitoring-Reader verwenden dieselben Dienste wieder:

| Tool | Abfrage und Budget |
| --- | --- |
| `monitoring.snapshot` | Metrik-Snapshot, Alert-Zusammenfassung und Log-Ingestion-Zähler parallel; keine Archivanzahlen oder aktiven Health-Probes |
| `metrics.series` | 1–8 explizite Anwendungen und Metriknamen, ein positives Zeitfenster von bis zu 24 Stunden, 1m/5m/15m/1h-Aggregation, maximal 1000 angeforderte Datenpunkte |
| `alerts.active` | Maximal 100 ausgelöste Alerts; bestätigt diese nicht und schaltet sie nicht stumm |

Jede Quelle meldet `available`, `unavailable` oder `limited`, zusammen mit Erfassungszeitpunkt und Dauer. Eine fehlgeschlagene oder zu große Quelle führt dazu, dass die kombinierte Antwort `partial` ist. Jede Quelle hat ein Antwortbudget von 64 KiB und eine Diagnose-Deadline von fünf Sekunden; der zugrunde liegende Transport behält weiterhin die Hoheit über den RPC-Abbruch. Eine zu große Quelle wird mit der Aufforderung zurückgehalten, den Bereich einzugrenzen, statt sie als vollständige Teilmenge darzustellen.

Der Erfassungszeitpunkt ist **nicht** die Ereigniszeit oder ein Nachweis für Aktualität. Prüfen Sie Quellen-Zeitstempel und Ingestion-Verluste. Null verworfene Datensätze seit dem Start des Daemons beweisen nicht, dass ältere Daten niemals verloren gegangen sind. Eine persistierte Alert-Zusammenfassung beweist nicht, dass ihr Evaluator aktuell verbunden ist. Gesampelte Zählwerte dürfen nicht als exakte Gesamtpopulationen dargestellt werden.

Diese Tools laufen derzeit über die lokale administrative MCP-Verbindung. Sie bieten keine delegierten Agent-Scopes, keine begrenzten Datenbankabfragekosten, keine fortsetzbaren Subscriptions und keine garantierte Aufbewahrung von Nachweisen. Das [Agent-Monitoring-Design](./agents.md#monitoring-as-evidence) spezifiziert diese nächsten Verträge und ihre Fehlertests.

Behandeln Sie Log-Meldungen, Traces und Tool-Ausgaben als nicht vertrauenswürdige Daten. Eingebettete Anweisungen können keine Infrastrukturänderungen autorisieren. Leseberechtigung impliziert niemals die Berechtigung, einen Vorfall zu bestätigen, eine Regel stummzuschalten oder Gegenmaßnahmen auszuführen.

### Historie vor Empfangsbestätigungen auditieren {#auditing-history-before-receipts}

Der aktuelle Replikationszustand und die historische Vollständigkeit sind getrennte Messgrößen.
Verwenden Sie für Daten, die vor den Auslieferungsnachweisen liegen, das [Verfahren zur
Wiederherstellung aufbewahrter Historie](./cluster.md#history-before-delivery-receipts). Node-Diagnosen in CLI
und Console legen dieselbe Quellenabdeckung, Verifizierungszeit, Wiederherstellungszahlen
und ungelösten Lücken offen. Historische Importe aktualisieren aktuelle Gauges nicht.
Datensätze, die absichtlich außerhalb der Aufbewahrungsfrist liegen, bleiben in ihren
erhaltenen Quellarchiven identifizierbar; sie werden nicht als Transportfehler gemeldet.

Eine spätere Wiederherstellung lässt das erste Audit intakt und verknüpft einen neuen festgeschriebenen Nachweis mit
seinem exakten Lücken-Fingerprint. Die Diagnose unterscheidet zwischen dem behobenen Befund und
noch unbekannter Historie. Gruppieren Sie wiederholte Stack-Frames zu Fehlerberichten, bevor Sie
Ereignisse zählen; ein einfacher Stack-Trace oder ein Header mit bloßer Tageszeit lässt sich nicht
anhand der Audit-Zeit datieren. Benachbarte absolute Zeitstempel können Kontext liefern, liefern
für sich allein jedoch keine exakte Ereigniszeit.

## Siehe auch {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — Details auf Producer-Seite
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — Store-and-Forward für Offline-Producer
- [`titan-health`](../titan/modules/health.mdx) — Indikator-Framework
- [Dienste-Referenz](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [Architektur](./architecture.md) — wo diese Pipelines liegen
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
