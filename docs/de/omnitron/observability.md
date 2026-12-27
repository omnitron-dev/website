---
sidebar_position: 10
id: "de/omnitron/observability"
slug: "/de/docs/omnitron/observability"
title: "Beobachtbarkeit"
description: "Wie Logs, Metriken, Traces und Health-Signale durch Omnitron fließen."
locale: "de"
canonicalId: "omnitron/observability"
canonicalSha256: "ceb9b6c089655e9e"
---

# Beobachtbarkeit {#observability}

Überwachte Anwendungen können Logs, Metriken, Traces und Health-Signale über Titan und Omnitron ausgeben. Welche Signale verfügbar sind, hängt von den Anwendungsmodulen, der Instrumentierung und dem konfigurierten Speicher ab. Ein laufender Daemon impliziert keine vollständige Instrumentierung. Die Basisinstallation erfordert kein separates Prometheus-, Loki- oder Tempo-Deployment.

Diese Seite beschreibt diese Pipelines Ende-zu-Ende, damit Sie wissen,
an welcher Stellschraube Sie drehen und welchen Speicher Sie prüfen müssen,
wenn etwas schiefläuft.

Verifiziert anhand von `apps/omnitron/src/{observability,monitoring,services}/`.

## Die vier Pipelines {#the-four-pipelines}

| Signal | Zuständigkeit | Speicher | Bereitstellung |
| ------ | ------------- | -------- | -------------- |
| **Logs** | Titan-PM-Erfassung + `LogManager` + `LogCollectorService` | Private SQLite-Zustellungsjournale; anwendungsspezifische Dateien; PostgreSQL/SQLite `logs` | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Metriken** | `MetricsBridge`, Titan-Speicher und `OmnitronSync` | PostgreSQL auf Controllern, SQLite-Verlauf und Outbox auf Workern | CLI und Console fragen `OmnitronMetrics` ab |
| **Traces** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), schreibgepuffert | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Health** | `OmnitronHealth` (App-/Infra-Probes) + `OmnitronNodes`-Health-Monitor (Flotte) | Rollierendes Zeitfenster im State-Store / Node-Verlauf | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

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

Titan PM richtet die Ausgabeerfassung bereits vor der Bereitschaft (Readiness) ein, einschließlich für Worker, die durch einen Pool ersetzt werden. Ein UTF-8-Reader verarbeitet jede Pipe vom Start (Spawn) bis zum EOF. Bei einer fehlgeschlagenen Initialisierung muss kein `WorkerHandle` existieren, bevor Ausgaben den Speicher erreichen. Stdout und stderr verschiedener Prozessinstanzen werden getrennt zusammengesetzt. Derselbe kanonische Datensatz speist Dateien, die Datenbank und die Replikation.

Die lokalen Auslieferungsdateien sind `data/application-logs.sqlite` und `data/backend-logs.sqlite` unterhalb des konfigurierten Omnitron-Speicherverzeichnisses. Sie verwenden SQLite WAL mit `synchronous=FULL` und privaten Berechtigungen. Ausstehende Nachrichten und finalisierte Datensätze überstehen einen Prozesswechsel. Auf unbestätigte Logs wird keine Verdrängung nach dem Älteste-zuerst-Prinzip (Oldest-first Eviction) angewendet. Die Wiederherstellung prüft die Host-Boot- und Prozessstart-Identität des Schreibers, nicht nur dessen PID. Sie überprüft unvollständige Datensätze periodisch erneut, sodass ein vorheriges Backend, das nach der Übergabe (Handoff) abstürzt, diese nicht bis zu einem weiteren Neustart liegen lässt. Lässt sich die Lebensdauer des ursprünglichen Schreibers nicht verifizieren, bleiben diese Bytes mit einer expliziten Diagnosemeldung ausstehend; sie werden nicht finalisiert, solange ein Schreiber sie möglicherweise noch zusammensetzt. Unter macOS verwenden alle Prozess-Reader die Boot-Session-UUID und einen explizit in UTC erfassten Erstellungszeitstempel (Birth Timestamp). Legacy-Zeitstempel haben ihre Zeitzone nicht beibehalten: Eine geänderte Darstellung oder eine gemischte Legacy-/UTC-Identität beweist nicht, dass der Schreiber beendet wurde. Seine unvollständigen Bytes bleiben ausstehend, bis ein natives Prozessende oder ein verifizierter Wechsel des Host-Boots beobachtet wird. Kann die Erfassung ihr Journal nicht schreiben, wird die Pipe angehalten und derselbe Frame erneut versucht. Überwachen Sie die Speicherverfügbarkeit: Rückstau (Backpressure) kann letztlich eine Anwendung blockieren, die weiter in eine volle Pipe schreibt.

Eine Datenbankantwort wird erst bestätigt, nachdem die umschließende Transaktion festgeschrieben (committed) wurde. Die Bestätigung durch PostgreSQL erfordert `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` sowie eine protokollierte `logs`-Tabelle. Persistentes SQLite erfordert WAL mit `FULL`/`EXTRA` oder ein festplattenbasiertes Rollback-Journal mit `EXTRA`. Die lokalen Zeilen eines Slaves und die Replikations-Outbox teilen sich eine Transaktion. Wiederholungsversuche behalten die ursprünglichen IDs bei; widersprüchliche Inhalte unter einer vorhandenen ID werden beibehalten und gemeldet, niemals überschrieben.

Datenbank- und Outbox-Fehler nutzen den begrenzten Diagnose-Formatter von Titan, einschließlich der zugrunde liegenden Verbindungsfehler eines `AggregateError` mit leerer Nachricht. Gängige Formen von Zugangsdaten werden unkenntlich gemacht (redacted). Eine fehlgeschlagene Bestätigung weist den aktuellen Drain-Vorgang ab und behält dieselben Datensätze für einen späteren Wiederholungsversuch bei; während der Owner-Bestätigung oder des Herunterfahrens entsteht dadurch keine unmittelbare Endlosschleife. Der CLI-Ingestionsstatus und die Console verwenden dieselbe Auswertung und zeigen Fehler bei der Ingestion, im lokalen Journal und im Owner-Journal getrennt an. Ein leerer Fehler, der von einem älteren Backend gemeldet wird, gilt weiterhin als Fehler – mit dem expliziten Hinweis, dass dessen Details nicht verfügbar sind.

Die Dateiprojektion besitzt eine eigene Bestätigung. Vor dem Anhängen zeichnet das Journal die Dateiidentität und den ursprünglichen Offset auf. Nach einem Absturz werden übereinstimmende vollständige Bytes einmalig akzeptiert; ein nachweislich partieller Anhang wird ab diesem Offset erneut eingespielt (replayed). Nicht zugehörige oder ersetzte Bytes lösen eine Diagnosemeldung aus und bleiben unverändert erhalten. Rotation und Komprimierung werden mit den Anhängevorgängen serialisiert. Die Dateiaufbewahrung (File Retention) kann bestätigte historische Archive gemäß `maxSize`/`maxFiles` entfernen; sie verdrängt keine ausstehenden Auslieferungsdatensätze.

### Zeit und mehrzeilige Nachrichten {#time-and-multiline-messages}

- Eine strukturierte Nachricht behält ihren mitgelieferten Zeitstempel. PostgreSQL speichert Mikrosekunden; der ursprüngliche Zeitstempel bleibt zudem in den Erfassungsmetadaten erhalten. Die Sortierung erfindet niemals Sekundenbruchteile. Erfassungssequenz und stabile IDs sind von der Ereigniszeit getrennt.
- Unstrukturierte Nachrichten tragen den Zeitpunkt des ersten Lesens aus der Pipe durch den Elternprozess. Dies ist die Erfassungszeit, kein Nachweis dafür, wann der Kindprozess den Text erzeugt hat. Das Datensatzdetail kennzeichnet die Zeit als `reported`, `captured`, `inferred` oder veraltet als `observed`.
- JSON-Zeilen definieren explizite Grenzen. Eingerückte Fortsetzungen und zusammenhängender unstrukturierter stderr-Output werden pro Prozess/Stream bis zur nächsten strukturierten Grenze oder 100 ms Leerlaufzeit zusammengesetzt. Beliebige Klartextausgaben besitzen kein universelles Nachrichten-Begrenzungsprotokoll; verwenden Sie zeilenumbrüchig getrenntes strukturiertes JSON (Newline-delimited JSON) für exakte anwendungsdefinierte Grenzen.
- Ein ausstehender mehrzeiliger Datensatz wird im Journal gespeichert, bevor er als akzeptiert gilt. Ein unterbrochener Owner hinterlässt diese Bytes wiederherstellbar. Physische Zeilen über 256 KiB verwenden verknüpfte Fragmente; überdimensionierte mehrzeilige Datensätze behalten eine Fortsetzungsreferenz. Fragmentgrenzen sind explizite Metadaten, kein verworfener Text.
- Formatierte Header (Pretty Headers) mit reiner Tageszeitangabe erfordern eine Datumsableitung. Historische undatierte Ausgaben bleiben unsicher; diese Implementierung erfindet nicht nachträglich Zeitstempel für alte Dateien.

### Dateien und Startfehler {#files-and-startup-failures}

Eigenständige Apps (Standalone Apps) schreiben `logs/{app}/app.log`; Projekt-Apps schreiben `projects/{project}/{stack}/logs/{app}/app.log`. Error- und Fatal-Datensätze gehen zusätzlich in `error.log`. JSON-Dateien enthalten `_omnitron`-Erfassungsmetadaten. Der Daemon schreibt `logs/omnitron.log`. Die Standardwerte bleiben `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true`; app-spezifische Überschreibungen verwenden `observability.logging`.

Native Entry Guards decken Importe und die Initialisierung ab, bevor Titan verfügbar ist. Sie melden synchron einen strukturierten Fehler mit UTC-Zeit, ID, Komponente und Stack an stderr und bewahren eine private Quelldatei unter `$OMNITRON_HOME/data/startup-failures` auf. Das nächste funktionierende Backend importiert diese Dateien über sein dauerhaftes (durable) Journal mit einem atomaren Import-Checkpoint. Ein wiederholter Start dupliziert die Zeile nicht. Bewahren Sie diese Quelldateien als Beweismittel auf; bei einem Speicherfehler kann stderr weiterhin als letztes verfügbares Ziel verbleiben.

Das In-Memory-Tail ist eine begrenzte Komfortansicht. Datenbankhistorie, dauerhafte ausstehende Auslieferung und rotierte Dateien haben unterschiedliche Aufbewahrungsfristen und Verfügbarkeiten; ein volles Live-Fenster ist kein Beweis dafür, dass keine weiteren Datensätze existieren.

Die Dateiprojektion während `LogManager.dispose()` verfügt standardmäßig über ein Fünf-Sekunden-Budget, das über `LogManagerConfig.shutdownProjectionTimeoutMs` konfigurierbar ist. Ein bereits laufender Datensatz wird abgeschlossen, bevor das Journal schließt; der nächste Datensatz wird zurückgestellt, wenn das Budget abläuft. Dies begrenzt das Abarbeiten des Rückstaus, nicht einen hängenden I/O-Aufruf des Betriebssystems. Zurückgestellte Datensätze und Anhängeabsichten (Append Intents) verbleiben in SQLite und werden nach dem nächsten Start mit denselben IDs und Offsets erneut eingespielt. Gleichzeitige Disposal-Aufrufer warten auf denselben Abschluss. Dies verhindert, dass ein großer Rückstau abgeleiteter Dateien die Shutdown-Quittung des Owners auf unbestimmte Zeit blockiert; ungeschriebene Datensätze werden dadurch weder verworfen noch bestätigt. Ein explizites `flush()` außerhalb der Freigabe (Disposal) wartet weiterhin auf die Dateiprojektion.

### Owner- und Supervisor-Journale {#owner-and-supervisor-journals}

Der residente Execution Owner verwaltet Worker-Pools selbst dann, wenn das Backend ersetzt wird. Sein strukturiertes stdout enthält Gründe für den Worker-Austausch (`max_lifetime`, `request_count`, `memory_limit`, `memory_warning`) sowie Prozessbeendigungen. Wer nur stderr aufbewahrt, verliert diese Ereignisse, einschließlich der vom JSON-Logger ausgegebenen Fehler.

Generierte launchd-Jobs behalten sowohl stdout als auch stderr bei. Im Resident-Modus schreibt der Owner in `$OMNITRON_HOME/execution/owner-service.log` und der Backend-Guardian in `$OMNITRON_HOME/execution/supervisor.log` (unterhalb des konfigurierten Execution-Verzeichnisses, falls überschrieben). Bei programmatischer Unit-Erzeugung kann ein separates `stdoutLog` gesetzt werden; andernfalls teilen sich beide Streams `stderrLog`. Verworfene, relative sowie Steuerzeichen enthaltende Pfade werden abgelehnt. Generierte systemd-Units leiten beide Streams explizit in das Journal um:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Diese nativen Supervisor-Journale sind vom Anwendungs-Log-Archiv und dessen Aufbewahrungsrichtlinie getrennt. Wenden Sie darauf die Journal-Aufbewahrung des Hosts oder eine Dateirotation an. Das Bearbeiten einer installierten Unit verbindet die Dateideskriptoren eines laufenden Prozesses nicht neu. Prüfen Sie die alte und neue Definition, bewahren Sie die ursprüngliche Runtime- und private Konfiguration und planen Sie einen kontrollierten Owner-Neustart ein; dieser startet die Anwendungen des Owners neu. Eine reine Backend-Übergabe (Handoff) lässt das Owner-Logging unverändert. Datensätze, die bereits von einer älteren Unit verworfen wurden, lassen sich nicht rekonstruieren.

### `OmnitronLogs`-RPC {#omnitronlogs-rpc}

| Methode | Wirkung |
| ------- | ------- |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Einträge filtern und zurückgeben (Hinweis: Der Volltextfilter heißt `search`, nicht `grep`; Paginierung mit `limit`/`offset`) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Die letzten `tail` Einträge (Standard: 100) in chronologischer Reihenfolge zurückgeben — per Polling für nahezu echtzeitnahes Tailing |
| `getLogStats()` | Exakte gespeicherte Zählerstände und Archivbereich; eine analytische Abfrage, kein Health-Check per Polling |
| `getIngestionStats()` | Erfassungsfähigkeit, dauerhaft ausstehende Datensätze/Bytes, Owner-Fehler, letzter bestätigter DB-Commit und letzter Schreibfehler; ressourcenschonend per Polling abfragbar |

`streamLogs` ist ein Polling-freundlicher Aufruf für „aktuelle Einträge“ und kein Push-Abonnement. `since` schließt seine Zeitstempelgrenze ein; deduplizieren Sie anhand der Zeilen-ID. Die Antwort ist durch `tail` begrenzt; verwenden Sie daher `queryLogs`, um vollständige historische Zeitfenster oder Lastspitzen (Bursts) zu untersuchen, die größer als das Live-Tail sind.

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

### Diagnosen interpretieren {#interpreting-diagnostics}

Console **Logs** und `omnitron logs --status` verwenden dieselbe Auswertung von `OmnitronLogs.getIngestionStats()`. Der Status beschreibt das verbundene Backend; die Auswahl eines Remote-Nodes in der Log-Tabelle macht aus einem lokalen Ingestionszähler keinen Nachweis für den Remote-Node. Prüfen Sie für den Remote-Auslieferungspfad die Node-Replikationsdiagnose.

`lastCommitAt` bezeichnet einen erfolgreichen Datenbank-Commit, nicht den neuesten Ereigniszeitstempel. `journal.pending` umfasst Datensätze, die auf Auslieferung warten, und `journal.assembling` kennzeichnet Nachrichten, die noch zusammengesetzt werden. `ownerPending` ist der beobachtete Rückstau des Owners. `lastError`, `ownerError` und Journal-Fehler erklären Fehlerursachen; eine Null in einem nicht verfügbaren oder älteren Backend ersetzt niemals einen Nachweis. Zähler beschreiben die Lebensdauer dieses Collectors und sind kein Beweis dafür, dass niemals historische Daten verloren gingen.

`capture: legacy-owner` bedeutet explizit, dass dem laufenden Owner das dauerhafte Protokoll fehlt. Ein reines Backend-Update kann dessen alte Kürzung (Truncation), den flüchtigen Ereignisrückstau oder fehlende Pipe-Zeitstempel nicht beheben. Die Aktualisierung des Owners erfordert einen genehmigten Anwendungsneustart. Verwenden Sie kein Legacy-Backend zusammen mit einem neuen Owner als stilles Rollback: Stellen Sie ein zueinander passendes Owner-/Backend-Paar wieder her und bewahren Sie dabei alle Journale auf.

Sichern Sie vor dem Ersetzen eines Legacy-Owners das exakte Owner-/Backend-Release-Paar, die Supervision-Konfiguration, das Anwendungsinventar, die Neustart-Konfiguration sowie Online-SQLite-Backups. Bereiten Sie den Kandidaten und das Rollback mit demselben Abhängigkeitsabschluss (Dependency Closure) vor. Lesen Sie vor dem Stoppen der Anwendungen deren Bootstrap-Deklarationen in isolierten Prozessen aus – unter Verwendung des Kandidaten, der tatsächlichen Node-Ausführungsdatei und Preload-Argumente des Hosts sowie des Arbeitsverzeichnisses des Daemons. Eine reine Paket-Importprüfung testet das Laden von Kindprozessen nicht. Framework-Preloads müssen auch dann aus der installierten Runtime aufgelöst werden, wenn der Daemon sein Arbeitsverzeichnis wechselt; bewahren Sie das Verzeichnis, das von den Anwendungsdefinitionen gesehen wird.
Fahren Sie Anwendungen geordnet herunter (Drain), stoppen Sie beide Supervisoren, ersetzen Sie Owner und Backend als ein geprüftes Paar und stellen Sie anschließend das gespeicherte Inventar und den Watch-Status wieder her. Ein Owner-Neustart kann bestehende Pipes und Worker-Threads nicht übertragen; er erfordert ein kontrolliertes Anwendungs-Wartungsfenster, selbst wenn gewöhnliche Backend-Übergaben nahtlos verlaufen.

Akzeptieren Sie den Übergang erst, nachdem CLI und Console eine dauerhafte Erfassung melden, die Datenbank über einen bestätigten Commit verfügt, keine Owner-/Journal-Fehler vorliegen und ausstehende Datensätze bestätigt wurden. Überprüfen Sie den Anwendungszustand (Health), den RPC-/Replikationsfortschritt und unveränderliche Experiment-Identitäten als separate Prüfungen. Ein laufender Prozess allein reicht nicht aus. Ein Rollback stellt das gesicherte Release-Paar und die Supervision-Konfiguration wieder her und behält dabei alle aktuellen Daten und Auslieferungsjournale bei; spielen Sie keinen alten Datenbank-Snapshot über neuere Schreibvorgänge zurück. Historische Datensätze ohne ursprünglichen Erfassungsnachweis behalten diese Einschränkung auch nach dem Upgrade; ihre ursprünglichen Zeitstempel lassen sich nicht durch Neuetikettierung rekonstruieren.


Die kompakten Log-Zeilen zeigen die Ereigniszeit; die erweiterten Metadaten umfassen Erfassungs-ID, Prozess, Stream, Sequenz, vollständigen Zeitstempel und Zeitbasis. Das CLI-JSON enthält dieselben Metadaten. `LogEntryDto.timestamp` bleibt aus Kompatibilitätsgründen in Epoch-Millisekunden; nutzen Sie die Metadaten, um die ursprüngliche Genauigkeit der Sekundenbruchteile zu prüfen.

## Metriken {#metrics}

### Ablauf {#flow}

Der Daemon erfasst Prozessbeobachtungen über Titan. Worker-Samples gelangen in einer einzigen SQLite-Transaktion in die lokale Historie und in die Replikations-Outbox. Der Controller ruft ausstehende Einträge ab und schreibt die resultierende Historie nach PostgreSQL. CLI und Console lesen dieselbe Speicherdiagnose. Siehe den [Metrik-Datenfluss](./architecture.md#data-flow--metrics-aggregation).

### Metrik-Persistenz und -Bestätigung {#metric-persistence-and-confirmation}

Die Metrik-Historie des Daemons verwendet die SQL-Adapter von Titan: PostgreSQL auf Mastern und SQLite auf aktualisierten Slave-Daemons. Historienabfragen der Console, CLI-Diagnosen und der Health-Indikator `metrics-storage` beziehen sich auf denselben Speicher. Eine zweite Write-only-Metriktabelle wird nicht geführt.

- Ein lokaler Erfassungsaufruf stellt einen Messwert in die Warteschlange. `flush()` bestätigt, dass der ausgewählte Speicher die eingereihten Schreibvorgänge abgeschlossen hat; `recordDurable()` gibt eine persistente Commit-Quittung zurück oder lehnt ab.
- Ein Slave committet jede Metrik und ihren Eintrag in der Replikations-Outbox atomisch. Seine Warteschlange für ausstehende Einträge übersteht einen Daemon-Austausch und eine erneute Datenbankverbindung.
- Ein Master committet die empfangene Metrik und das Ergebnis `sync_ingested` atomisch. Bei ausbleibender Antwort bleibt derselbe Quelleintrag ausstehend; eine erneute Wiedergabe liefert das bestehende Ergebnis zurück, ohne die Metrik doppelt zu schreiben.
- Ursprüngliche Sample-Zeitstempel und Quell-Node-Labels bleiben beim Transport erhalten. Die Live-Prometheus-Registry wird nach dem Commit aktualisiert und ist nicht die Historiendatenbank.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

Der erste Befehl enthält `storage.status` sowie dieselbe Zusammenfassung und dieselben Details, die auf der Seite „Metrics“ (Metriken) der Console angezeigt werden. Sowohl CLI als auch Console interpretieren `MetricsStorageStatus` über `metricsStorageReading(status, now?)` aus `@omnitron-dev/omnitron/metrics-storage-reading` und geben `{ severity, summary, detail }` zurück. Es unterscheidet zwischen persistentem, flüchtigem und unbekanntem Speicher, eingereihten Samples/Bytes, abgeschlossenen Schreibvorgängen, Fehlern, Aufbewahrungsfehlern (einschließlich zurückgestellter PostgreSQL-Vacuum-/WAL-/Zeitbudget-Durchläufe) und bekannten Verlusten. Erfassungs-/Schreibzähler beschreiben die aktuelle MetricsService-Instanz, einschließlich bestätigter Wiederholungsversuche. Importierte Historie und eingehende Replikations-Commits verfügen über eigene Nachweise; Zähler für Replikationsquittungen behalten ihre Tracking-Epoche auf der Festplatte bei. Ein erfolgreicher RPC-Aufruf oder eine leere Warteschlange ersetzt keine Datenbankbestätigung.

Die Migration `015_persistent_metrics` erstellt die Tabelle `metrics_samples` von Titan sowie deren Indizes über den bestehenden Kysera-gestützten Migrationslebenszyklus von Omnitron. Bereiten Sie bei einem residenten Backend den geprüften additiven Schemaübergang vor der Übergabe vor bzw. wenden Sie ihn an; bewahren Sie die exakte Rollback-Runtime und -Quittung auf. Führen Sie für ein Rollback des Backends keine Down-Migration aus. Slave-Updates verwenden den lokalen SQLite-Schema-Initialisierer. Anwendungen benötigen keine direkte Kysera-Abhängigkeit.

Alte, nicht verifizierte Quittungen werden als historischer Nachweis aufbewahrt. Ein Upgrade kann sie nicht nachträglich zertifizieren. `omnitron --json node reconcile <node>` gleicht aufbewahrte Metrik-Payloads mit der Datenbank ab; `--restore` stellt fehlende Samples explizit wieder her und zeichnet neue Commit-Nachweise auf. Ursprüngliche Angaben bleiben unverändert. Console und CLI zeigen nachträgliche Verifizierungen/Wiederherstellungen separat an; siehe [Abgleichsgrenzen und Wiederherstellung](./cluster.md#reconcile-historical-metric-receipts). Ein Master-Update verbessert die Bestätigung für neue Auslieferungen sofort; der abfragende Quell-Producer wechselt erst nach der Aktualisierung seines Backends auf die atomische Outbox.

Normale Erfassungspuffer sind begrenzt und vor dem Commit flüchtig. Der Standardwert beträgt 50.000 Samples / 16 MiB; ein Überlauf wird gemeldet und niemals als persistiert bestätigt. Die Diagramm-Historie verwendet `monitoring.metrics.historyMaxAge` (Standard `7d`), das an die Aufbewahrungsrichtlinie von Titan übergeben wird. Beispielsweise behält `historyMaxAge: '24h'` einen Tag. Das veraltete numerische Feld `monitoring.metrics.retention` steuert nicht die SQL-Historie. Das Bereinigen der Diagramm-Historie und das Bereinigen ausgelieferter Replikationseinträge sind getrennte Vorgänge. Siehe den [Titan-Metrik-Vertrag](../titan/modules/metrics.mdx) für dauerhafte Aufrufe, Datenbankeinstellungen, Abfragebudgets und optionale Speicheradapter.

### Producer-Seite — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` ist die Bridge innerhalb des Daemons, die:

- Den von den Daemon-Diensten gemeinsam genutzten `MetricsService` hostet.
- Daemon-interne Metriken (RPC-Aufrufzahlen, App-Überwachungsereignisse, Ergebnisse des Infra-Reconcilers) im selben Takt wie app-seitige Metriken in den Speicher schreibt.
- Neben den Serien pro App auch `omnitron_*`-Serien auf Daemon-Ebene erzeugt.

### Anwendungsmetriken und Worker-Replikation {#application-metrics-and-worker-replication}

Importieren Sie `TitanMetricsModule` für anwendungsspezifische Instrumente. Eine In-Memory-Anwendungs-Registry behält Samples in diesem Prozess. Konfigurieren Sie einen persistenten Speicheradapter, wenn die Anwendung eine eigene aufbewahrte Historie benötigt. Das [Titan-Metrik-Handbuch](../titan/modules/metrics.mdx) behandelt das Erfassen, Abfragen und Leeren (Flushing) von Samples.

Der Daemon erfasst Samples der von ihm überwachten Prozesse. Ein Worker schreibt Samples und Replikationseinträge in einer einzigen SQLite-Transaktion. Der Controller ruft Einträge über das authentifizierte Mesh ab, committet Auslieferungsnachweise und bestätigt der Quelle den Empfang. Verwenden Sie `omnitron --json metrics` und die Node-Diagnose, um die Persistenz und den Replikationsrückstand zu prüfen. Ältere Quellen können eine abweichende Nachweisabdeckung aufweisen.

### Lese-Seite — `OmnitronMetrics` (aus `titan-metrics`) {#read-side--omnitronmetrics-from-titan-metrics}

Der Daemon registriert seine rollengeschützte `OmnitronMetricsRpcService`-Fassade über dem Metrikdienst von Titan. Die Webapp und die CLI verwenden dieselben Verträge.

Siehe die [titan-metrics-Dokumentation](../titan/modules/metrics.mdx) für die vollständige API — `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus` und eingeschränkte Wartungsoperationen.

### Prometheus-Scrape-Endpunkt — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` betreibt einen schlanken eigenständigen HTTP-Server *neben* der RPC-Schnittstelle, sodass ein vorhandener Prometheus-Server den Daemon direkt scrapen kann:

- `GET /metrics` → text/plain Prometheus-Exposition (`metrics.getPrometheusText()`, nach Aktualisierung der Gauges pro App).
- `GET /healthz` (und `/health`) → `ok` für Liveness-Probes.
- Alles andere → 404; Nicht-GET → 405.

Der Port ist standardmäßig `httpPort + 3` (≈ `9803`); er bindet **standardmäßig an `127.0.0.1`**, sodass die aggregierten Zähler nicht netzwerkweit offengelegt werden. Für Remote-Scraping binden Sie an `0.0.0.0` **und** setzen ein Bearer-Token (`authToken`) — `/metrics` erfordert dann `Authorization: Bearer <token>` (Vergleich in konstanter Zeit); `/healthz` bleibt öffentlich. Das Binden an eine Nicht-Loopback-Adresse ohne Token protokolliert eine deutliche Warnung.

Damit gilt weiterhin die Grundannahme „kein separates Prometheus erforderlich“ — wenn Sie jedoch *tatsächlich* Prometheus betreiben, richten Sie es auf diesen Endpunkt statt auf den RPC-Lesepfad.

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

Dies ist der kanonische Snapshot darüber, welche Ressourcen aktuell genutzt werden — er wird für die Übersichtskacheln des Dashboards verwendet.

### CLI {#cli-1}

```bash
omnitron metrics                    # all apps
omnitron metrics api                # one app
omnitron --json metrics             # NDJSON
```

Verwenden Sie für Zeitreihenabfragen (`OmnitronMetrics.querySeries`) die Webapp — `OmnitronMetrics` ist ein vom Daemon gehosteter Dienst und daher nicht über `omnitron exec` erreichbar (das Dienste anspricht, die innerhalb einer verwalteten App laufen).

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
| `getTrace({traceId})` | Einen Trace (alle zugehörigen Spans) abrufen |
| `queryTraces(filter)` | Nach Service / Operation / Dauer / Tags / Zeit filtern |
| `getServiceMap()` | Abgeleiteter Aufrufgraph `service_a → service_b` |

Die Speicherung ist **Postgres-gestützt**, kein In-Memory-Ringpuffer: `TraceCollectorService` puffert Spans beim Schreiben (und leert den Puffer in `OmnitronDatabase`, sobald er 500 Spans erreicht oder alle 5 s), und `getTrace` / `queryTraces` / `getServiceMap` führen SQL-Abfragen gegen diese Tabelle aus.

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

Es gibt keinen eigenen Befehl `omnitron traces`. `OmnitronTraces` ist ein vom Daemon gehosteter RPC-Dienst, und `omnitron exec` erreicht nur Dienste *innerhalb einer verwalteten App* (das Routing erfolgt nach App-Namen) — daher wird die Trace-API von der Seite `/traces` der Webapp genutzt und nicht über die CLI.

## Betriebsfehler {#operational-failures}

Das [Diagnose-Handbuch](./diagnostics.md) beschreibt die Fehlererfassung, den Wiederherstellungsstatus in CLI und Console sowie die optionale Zustellung über Titan-Benachrichtigungen. Der Runtime-Indikator meldet ungelöste Daemon-Fehler unabhängig vom Zustand der App-Prozesse und der Infrastruktur.

### Alarmregel-Grammatik und -Validierung — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

Die Daemon-Auswertung, die Regelformulare der Console und `omnitron doctor` teilen sich ein abhängigkeitsfreies Modul, `@omnitron-dev/omnitron/alerts`, sodass Regeln, die der Evaluator nicht parsen kann, bereits vor der Erstellung abgelehnt werden, statt stillschweigend grün zu bleiben.

Die fünf akzeptierten Ausdrucksformen (`ALERT_EXPRESSION_FORMS`, zusammengefasst in `ALERT_EXPRESSION_HELP`) sind:

| Ausdrucksform | Regeltyp (`alertRuleTypeOf`) | Bedeutung |
| --- | --- | --- |
| `app.<name\|*>.status != <status>` (oder `==`) | `'health'` | Statusprüfung des Anwendungsprozesses |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | CPU- oder Arbeitsspeicher-Schwellenwert (`>`, `<`, `>=`, `<=`) |
| `infra.<name\|*>.health != <status>` (oder `==`) | `'health'` | Integritätsprüfung des Infrastruktur-Containers |
| `host.disk.free <op> <bytes>` | `'metric'` | Verfügbare Bytes im Host-Dateisystem (`>`, `<`, `>=`, `<=`) |
| `host.storage.health == degraded` | `'health'` | Linux-RAID- / NVMe-Speicherbeeinträchtigung |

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

Übergeben Sie `partial = true` an `readAlertRuleFields(input, true)`, wenn Sie ein Patch-Update (`OmnitronAlerts.updateRule`) validieren, damit ausgelassene Felder weiterhin fehlen. `@omnitron-dev/omnitron/alerts` exportiert außerdem `ALERT_QUERY_LIMIT`, die gemeinsame Obergrenze für Alarmlisten-Abfragen über Daemon und Console hinweg. Regelaktualisierungen und -löschungen akzeptieren ein optionales `expectedRevision` (`AlertRuleTarget`), um gleichzeitige Bearbeitungen abzufangen, während `getActiveAlerts({ inboxFor })` und `markNotificationsRead({ inboxFor, ids })` private Lesebestätigungen synchronisieren.

### Ergebnisse von Audit-Zeilen — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` und die Audit-Ansicht der Console teilen sich `@omnitron-dev/omnitron/audit-outcome`, um ohne Node-Abhängigkeiten zu klassifizieren, wie eine protokollierte Aktion geendet hat:

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` liest `details.outcome` (`'ok' | 'partial' | 'failed'`) oder fällt auf `'failed'` zurück, wenn `action` auf `.failed` endet (und gibt `null` zurück, wenn keines von beiden erfasst ist). `outcomeReason` extrahiert `details.notUp` für `'partial'`-Zeilen sowie `details.error` / `details.message` für `'failed'`-Zeilen zusammen mit dem Quellschlüssel, sodass Aufrufer diesen nicht in den übrigen Detailfeldern wiederholen.

### Alarmzustellung von einem Node aus überprüfen {#alert-drill}

Kann der Controller einen kritischen Vorfall von einem entfernten Worker anzeigen? Ein Administrator kann einen als **TEST** markierten Vorfall über das registrierte Mesh senden. Dadurch wird ein echtes Ereignis in die Alarm-Historie geschrieben. Wählen Sie einen registrierten Remote-Node und verwenden Sie dessen vollständige ID.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Beobachtung | Was sie belegt |
| --- | --- |
| Ein ausgestelltes Ticket und eine Ereignis-ID | Der Worker hat den Test in die Warteschlange gestellt. Die Zustellung steht noch aus. |
| Bestätigte Nachweise | Der Controller hat die aufbewahrten Quittungen für dieses Ereignis verifiziert. |
| Ein passender aufgelöster Historieneintrag | Der Test erscheint in den aktuellen Alarmen des Controllers für diesen Node mit den ursprünglichen Auslöse- und Auflösungszeiten. |

Die CLI prüft alle drei Phasen. Tritt ein Timeout auf, bewahren Sie das zurückgegebene Ticket und alle Nachweise auf. Untersuchen Sie dieses Ticket mit `OmnitronNodes.inspectAlertDrill`, bevor Sie einen weiteren Testlauf starten. Ein neuer Befehl erzeugt einen weiteren Vorfall. Das Ergebnis deckt die Alarm-Historie des Controllers ab. Prüfen Sie externe Benachrichtigungskanäle separat.

Fügen Sie `--reconnect` nur in einem Wartungsfenster mit untätigen Daemons hinzu. Diese Option stellt die Management-Verbindung des ausgewählten Nodes vor der Zustellung neu her.

## Systemzustand (Health) {#health}

Zwei Ebenen: **App-/Infrastruktur-Health** (On-Demand-Probes über
`OmnitronHealth`) und **Node-Health** (maschinenübergreifende
Verfügbarkeit). Darüber liegen **titan-health-Indikatoren**, die den Live-Zustand
für die eigene `/health`-Zusammenfassung des Daemons verdichten.

### `OmnitronHealth` – aktives Probing {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`,
bereitgestellt als `OmnitronHealth`) kombiniert den Anwendungszustand des Orchestrators mit
aktiven HTTP-/TCP-Probes. CLI, Console und Agent-Tools greifen auf diesen gemeinsamen Service zu:

- **Anwendungszustand** – fachliche Prüfungen, die vom überwachten Worker zurückgegeben werden.
  Eine fehlgeschlagene Prüfung oder ein fehlgeschlagener RPC bleibt sichtbar, selbst wenn der Prozess online ist.
- **Deklarierte Readiness** – konfigurierte Readiness-Messungen ersetzen einen angenommenen
  HTTP-Endpunkt, sofern sie von der Anwendung bereitgestellt werden.
- **HTTP** – GET `/health` auf dem veröffentlichten Port der Anwendung; erwartet wird HTTP 200.
- **TCP** – Verbindungsaufbau zu den veröffentlichten Ports deklarierter Infrastruktur-Services.
- **Prozess-Liveness** – wird separat gemeldet und überschreibt keine fehlgeschlagenen Prüfungen.

Health-Hooks sollten `{ status, checks: [{ name, status, message }] }` zurückgeben.
Benutzerdefinierte `details`-Felder sind nicht Teil dieses Vertrags: Hinterlegen Sie den
handlungsrelevanten Grund im `message`-Feld einer Prüfung. Ein Hook, der lediglich ein
Ergebnis mit Status „degraded“ oder „unhealthy“ zurückgibt, führt dennoch zum Fehlschlagen des
aggregierten Berichts. `omnitron --json health-check [app]` liefert dieselben Prüfungen mit
einem Exit-Code ungleich null zurück, wenn der Bericht „unhealthy“ oder „degraded“ lautet.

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
titan-health-Indikator (Name `'apps'`) – **kein** Netzwerk-Prober.
Er liest `orchestrator.list()` aus und bewertet anhand des *Prozessstatus*:
`healthy`, wenn alle verwalteten Apps online sind, `degraded`,
wenn einige abgestürzt sind oder Fehler aufweisen, und `unhealthy`, wenn eine als `critical`
eingestufte App ausgefallen ist. Er speist die aggregierte `/health`-Zusammenfassung
des Daemons und nicht den oben beschriebenen HTTP-/TCP-Probe-Pfad pro App.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` ist das
Infrastruktur-Gegenstück (Name `'docker'`). Es liest
`InfrastructureService.getState()` aus und aggregiert den gemeldeten `status` bzw. die
`health` jedes verwalteten Containers – es führt selbst keine Docker-Healthchecks aus
und greift auch nicht auf eine TCP-Probe als Fallback zurück, sondern meldet den
zwischengespeicherten Zustand des Infrastruktur-Service.

### `OmnitronHealth`-RPC {#omnitronhealth-rpc}

| Methode | Wirkung |
| ------ | ------ |
| `checkApp({appName, port?})` | Eine App bei Bedarf prüfen (Probe) |
| `checkApps()` | Jede App prüfen |
| `checkInfrastructure()` | Jeden Infrastruktur-Container prüfen |
| `checkAll()` | Vollständiger Plattform-Health-Bericht |

### Zustand von `OmnitronNodes` (maschinenübergreifend) {#omnitronnodes-health-cross-machine}

Für Flotten-Nodes (registriert in `OmnitronNodes`) läuft der
**Health-Monitor** separat:

| Parameter | Standardwert |
| --------- | ------- |
| `intervalMs` | `60_000` (1/min) |
| `concurrency` | `20` |
| `offlineTimeoutMs` | `90_000` |
| `pingEnabled` | `true` (ICMP) |
| `pingTimeout` | `5_000` |
| `sshTimeout` | `10_000` |
| `omnitronCheckTimeout` | `15_000` |
| `retentionDays` | `90` |
| `uptimeIntervalMs` | `86_400_000` (24 Std. pro Uptime-Balkensegment) |

Der Verlauf pro Node wird 90 Tage lang gespeichert und in der Webapp
als grüne/gelbe/rote **Uptime-Balken** dargestellt.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## Zusammenspiel – was der Daemon speichert {#putting-it-together--what-the-daemon-stores}

Das Standard-Speicherverzeichnis ist `~/.omnitron/`; über `OMNITRON_HOME` und explizite
Speichereinstellungen lässt es sich verlagern. Nachfolgend ist eine Auswahl der Dateien dargestellt.
Anwendungsnamen und Namen rotierter Archive hängen vom registrierten Stack sowie den
Aufbewahrungseinstellungen ab.

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — Lokale Registries, Ausführungsabsicht und Zustand
  - `application-logs.sqlite` — Dauerhaftes Journal für Anwendungsausgaben
  - `backend-logs.sqlite` — Dauerhaftes Journal für Backend-Ausgaben
- `logs/`
  - `omnitron.log` — Backend-Log
  - `omnitron.error.log` — Backend-Fehler
  - `api/` — Beispiel einer eigenständigen Anwendung
    - `app.log` — Kombinierte Anwendungsausgabe
    - `error.log` — Fehlerausgabe
    - `app.log.1.gz` — Beispiel eines aufbewahrten Archivs
- `projects/`
  - `{project}/`
    - `{stack}/`
      - `logs/`
        - `{app}/` — Anwendungs-Logs und rotierte Archive des Projekts
- `execution/` — Journale des residenten Owners und Guardians
- `secrets.enc` — Verschlüsselte File-Provider-Secrets
:::

Controller-Logs, -Metriken und -Traces werden in der jeweils konfigurierten Datenbank persistiert.
Der Worker-Verlauf und ausstehende Replikationen nutzen lokalen SQLite-Speicher. Diese Abfragespeicher
sind von den privaten Zustellungsjournalen getrennt; die zugehörige Commit- und Bestätigungssemantik
finden Sie in den obigen Pipeline-Beschreibungen.

## Aufbewahrung (Retention) {#retention}

| Signal | Standard-Aufbewahrung |
| ------ | ----------------- |
| Logdateien | `logging.maxFiles` × `logging.maxSize` pro Stream |
| Log-Datenbank | `logging.databaseRetentionDays` (Standard 14 Tage; nicht-positive Werte deaktivieren das Bereinigen) |
| Nicht bestätigte Logs | Werden im lokalen Journal aufbewahrt, bis beide Ziele bestätigen; werden niemals durch die Datei-/Datenbank-Retention verdrängt |
| Omnitron-Metrikverlauf | `monitoring.metrics.historyMaxAge` (Standard `7d`, stündlicher Durchlauf) |
| Eigenständiger Titan-Metrikverlauf | `retention.maxAge` (Standard `7d`) |
| Traces (Schreibpuffer) | Alle 500 Spans oder alle 5 s in Postgres geschrieben (Flush) |
| Traces (persistent) | Postgres (`OmnitronDatabase`) — Bereinigung/Aufbewahrung auf DB-Ebene |
| Health-Verlauf | `healthMonitor.retentionDays` (Standard 90 Tage) |
| Alert-Ereignisse | Gemäß der regelbasierten Aufbewahrung von `OmnitronAlerts` |

Passen Sie die Aufbewahrung an Ihr Speicherbudget an; die Standardwerte sind
für kleine bis mittlere Flotten sinnvoll dimensioniert.

## Telemetrie aus Ihren Apps anbinden {#wiring-telemetry-from-your-apps}

Stdout und stderr einer überwachten Anwendung erreichen bereits die Log-Erfassung des Owners. Um anwendungsspezifische Metriken hinzuzufügen, registrieren Sie das Metrikmodul und wählen den Speicher anhand der erforderlichen Aufbewahrungsdauer. Dieses Beispiel verwendet eine prozesslokale Registry.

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

Prozessmetriken und Replikation des Daemons arbeiten unabhängig von dieser Registry. Für app-spezifische Readiness-Prüfungen konfigurieren Sie [Titan Health](../titan/modules/health.mdx).

## Anti-Patterns {#anti-patterns}

- **Metrik-Labels mit hoher Kardinalität.** `userId` als Label
  multipliziert die Anzahl der Zeitreihen mit der Anzahl der Benutzer. Verwenden Sie Buckets / Tiers,
  keine IDs einzelner Entitäten.
- **Ein File-Tail als Persistenzbestätigung behandeln.** `--file` unterstützt Filter und Offline-Wiederherstellung, aber ein begrenztes Tail beweist weder die Zustellung an die Datenbank noch eine vollständige historische Abdeckung. Prüfen Sie `logs --status` und das angeforderte Verlaufsfenster.
- **Keine Retention für den persistenten Metrikspeicher.** Der Datenträger läuft voll;
  Abfragen werden langsam. Der Standardwert `'7d'` ist sinnvoll.
- **Jeden Span mit 100 % Sampling tracen.** Das Datenvolumen überlastet den
  Daemon. Nutzen Sie Head-Sampling beim Producer (titan-tracing bringt
  integrierte Sampler mit).
- **Benutzerdefinierter HTTP-Health-Endpunkt, der bei jeder Probe mit der Datenbank spricht.**
  Health-Probes laufen alle 15 s – das ergibt eine Menge unnötiger Abfragen.
  Verwenden Sie eine zwischengespeicherte Health-Zusammenfassung.
- **`getMetrics()` als hochfrequenten Aufruf behandeln.** Die Methode
  aggregiert über Apps hinweg; wenn Sie Echtzeitdaten pro App benötigen,
  fragen Sie `OmnitronMetrics.querySeries` mit dem passenden Filter ab.

## Begrenzte Abfragen und Agent-Nachweise {#bounded-queries-and-agent-evidence}

Log-Filter werden vor dem Erstellen der SQL-Abfrage im Collector validiert, sodass CLI-, Console- und RPC-Konsumenten dieselben Grenzwerte teilen: `limit` 1–1000, aktuelles `tail` 1–10000, `offset` 0–100000, gültige Levels/Zeitstempel, geordnete Zeitbereiche sowie begrenzte Strings/Labels. Diese Eingabegrenzen legen für sich genommen noch kein Ausführungslimit (Deadline) für die Datenbank fest. Bevorzugen Sie eine enge Eingrenzung auf Anwendung und Zeitfenster statt tiefer Offset-Paginierung.

Die MCP-Monitoring-Reader verwenden dieselben Services wieder:

| Tool | Abfrageumfang und Budget |
| --- | --- |
| `monitoring.snapshot` | Metrik-Snapshot, Alert-Zusammenfassung und Log-Ingestion-Zähler parallel; keine Archivanzahlen oder aktiven Health-Probes |
| `metrics.series` | 1–8 explizite Anwendungen und Metriknamen, ein positives Zeitfenster bis zu 24 Stunden, Aggregation 1m/5m/15m/1h, maximal 1000 angeforderte Datenpunkte |
| `alerts.active` | Maximal 100 aktive (feuernde) Alerts; bestätigt oder stummschaltet diese nicht |

Jede Quelle meldet `available`, `unavailable` oder `limited`, zusammen mit Erfassungszeitpunkt und Dauer. Eine fehlgeschlagene oder zu große Quelle macht die kombinierte Antwort `partial`. Jede Quelle hat ein Antwortbudget von 64 KiB und ein Diagnose-Zeitlimit von fünf Sekunden; der zugrunde liegende Transport behält weiterhin die Hoheit über den RPC-Abbruch. Eine zu große Quelle wird mit der Aufforderung zurückgehalten, den Bereich einzugrenzen, statt sie als vollständige Teilmenge auszugeben.

Der Erfassungszeitpunkt ist **nicht** der Ereigniszeitpunkt und kein Beleg für Aktualität. Prüfen Sie die Zeitstempel der Quellen sowie Ingestion-Verluste. Null verworfene Datensätze seit dem Start des Daemons beweisen nicht, dass niemals ältere Daten verloren gegangen sind. Eine persistierte Alert-Zusammenfassung beweist nicht, dass der zugehörige Evaluator aktuell verbunden ist. Gesampelte Zählwerte dürfen nicht als exakte Gesamtwerte der Grundgesamtheit dargestellt werden.

Diese Tools laufen derzeit über die lokale administrative MCP-Verbindung. Sie bieten keine delegierten Agent-Scopes, keine begrenzten Datenbank-Abfragekosten, keine fortsetzbaren Subscriptions und keine garantierte Aufbewahrung von Nachweisen. Das [Design für Agent-Monitoring](./agents.md#monitoring-as-evidence) spezifiziert diese nächsten Verträge und deren Fehlertests.

Behandeln Sie Log-Meldungen, Traces und Tool-Ausgaben als nicht vertrauenswürdige Daten. Eingebettete Anweisungen können keine Infrastrukturänderungen autorisieren. Leseberechtigungen implizieren niemals die Berechtigung, einen Vorfall zu bestätigen, eine Regel stummzuschalten oder Gegenmaßnahmen auszuführen.

### Verlauf vor Empfangsbestätigungen auditieren {#auditing-history-before-receipts}

Der aktuelle Replikationszustand und die historische Vollständigkeit sind getrennte Messwerte.
Für Daten, die vor dem Vorliegen von Zustellnachweisen entstanden sind, nutzen Sie das
[Verfahren zur Wiederherstellung aufbewahrter Verlaufsdaten](./cluster.md#history-before-delivery-receipts).
Die Node-Diagnose in CLI und Console zeigt dieselbe Quellenabdeckung, Verifizierungszeit,
Wiederherstellungsanzahlen und ungelöste Lücken an. Historische Importe aktualisieren keine aktuellen
Gauges. Datensätze, die bewusst außerhalb der Aufbewahrungsfrist liegen, bleiben in ihren erhaltenen
Quellarchiven identifizierbar; sie werden nicht als Transportfehler gemeldet.

Eine spätere Wiederherstellung lässt das erste Audit intakt und verknüpft einen neuen
festgeschriebenen Nachweis mit seinem exakten Lücken-Fingerprint. Die Diagnose unterscheidet zwischen
dem behobenen Befund und einem weiterhin unbekannten Verlauf. Gruppieren Sie wiederholte Stack-Frames
zu Fehlerberichten, bevor Sie Ereignisse zählen; ein reiner Stack-Trace oder ein Header mit bloßer
Tageszeitangabe lässt sich nicht anhand der Audit-Zeit datieren. Benachbarte absolute Zeitstempel
können zwar Kontext herstellen, liefern für sich genommen jedoch keinen exakten Ereigniszeitpunkt.

## Siehe auch {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — Details auf Producer-Seite
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — Store-and-Forward für Offline-Producer
- [`titan-health`](../titan/modules/health.mdx) — Indikator-Framework
- [Services-Referenz](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [Architektur](./architecture.md) — wo diese Pipelines verortet sind
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
