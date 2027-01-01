---
sidebar_position: 10
id: "de/omnitron/observability"
slug: "/de/docs/omnitron/observability"
title: "Beobachtbarkeit"
description: "Wie Logs, Metriken, Traces und Health-Signale durch Omnitron fließen."
locale: "de"
canonicalId: "omnitron/observability"
canonicalSha256: "a427b6977d7e6e9b"
---

# Beobachtbarkeit {#observability}

Überwachte Anwendungen können Logs, Metriken, Traces und Health-Signale über Titan und Omnitron ausgeben. Welche Signale verfügbar sind, hängt von den Anwendungsmodulen, der Instrumentierung und dem konfigurierten Storage ab. Ein laufender Daemon bedeutet nicht automatisch eine vollständige Instrumentierung. Die Basisausstattung erfordert kein separates Deployment von Prometheus, Loki oder Tempo.

Diese Seite beschreibt diese Pipelines Ende-zu-Ende, damit Sie wissen,
an welcher Stellschraube Sie drehen und welchen Storage Sie prüfen müssen,
wenn etwas schiefgeht.

Verifiziert anhand von `apps/omnitron/src/{observability,monitoring,services}/`.

## Die vier Pipelines {#the-four-pipelines}

| Signal | Zuständigkeit | Storage | Bereitstellung |
| ------ | ------------- | ------- | -------------- |
| **Logs** | Titan-PM-Erfassung + `LogManager` + `LogCollectorService` | Private SQLite-Zustellungsjournale; Dateien pro App; PostgreSQL/SQLite `logs` | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Metriken** | `MetricsBridge`, Titan-Storage und `OmnitronSync` | PostgreSQL auf Controllern, SQLite-Verlauf und Outbox auf Workern | CLI und Console fragen `OmnitronMetrics` ab |
| **Traces** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), schreibgepuffert | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Health** | `OmnitronHealth` (App-/Infra-Probes) + `OmnitronNodes`-Health-Monitor (Flotte) | Rolling Window im State-Store / Node-Verlauf | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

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

Titan PM richtet die Ausgabeerfassung noch vor der Readiness ein, einschließlich für Worker, die durch einen Pool ersetzt werden. Ein einzelner UTF-8-Reader bedient jede Pipe vom Spawn bis zum EOF. Bei einer fehlgeschlagenen Initialisierung muss noch kein `WorkerHandle` existieren, damit Ausgaben den Storage erreichen. Stdout und stderr verschiedener Prozessinstanzen werden getrennt zusammengesetzt. Derselbe kanonische Datensatz speist Dateien, die Datenbank und die Replikation.

Die lokalen Zustellungsdateien sind `data/application-logs.sqlite` und `data/backend-logs.sqlite` unterhalb des konfigurierten Omnitron-Storage-Verzeichnisses. Sie verwenden SQLite-WAL mit `synchronous=FULL` und privaten Dateiberechtigungen. Ausstehende Nachrichten und finalisierte Datensätze überstehen einen Prozesswechsel. Auf unbestätigte Logs wird keine Verdrängung nach dem Oldest-First-Prinzip angewendet. Die Wiederherstellung prüft den Host-Boot und die Prozessstart-Identität des Schreibers, nicht nur dessen PID. Sie überprüft unvollständige Datensätze periodisch erneut, sodass ein vorheriges Backend, das nach der Übergabe abstürzt, diese nicht bis zu einem weiteren Neustart liegen lässt. Lässt sich die Lebensdauer des ursprünglichen Schreibers nicht verifizieren, bleiben diese Bytes mit einer expliziten Diagnosemeldung ausstehend; sie werden nicht finalisiert, solange ein Schreiber sie möglicherweise noch zusammensetzt. Unter macOS verwenden alle Prozess-Reader die Boot-Session-UUID und einen explizit in UTC erfassten Erstellungszeitstempel (Birth Timestamp). Legacy-Zeitstempel enthielten keine Zeitzone: Eine geänderte Darstellung oder eine gemischte Legacy-/UTC-Identität beweist nicht, dass der Schreiber beendet wurde. Dessen unvollständige Bytes bleiben ausstehend, bis ein natives Prozessende oder ein verifizierter Wechsel des Host-Boots beobachtet wird. Kann die Erfassung ihr Journal nicht schreiben, wird die Pipe pausiert und derselbe Frame erneut versucht. Überwachen Sie die Storage-Verfügbarkeit: Backpressure kann letztlich eine Anwendung blockieren, die weiter in eine volle Pipe schreibt.

Eine Datenbankantwort wird erst bestätigt, nachdem die umschließende Transaktion committed wurde. Die PostgreSQL-Bestätigung erfordert `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` sowie eine protokollierte (logged) `logs`-Tabelle. Persistentes SQLite erfordert WAL mit `FULL`/`EXTRA` oder ein datenträgerbasiertes Rollback-Journal mit `EXTRA`. Die lokalen Zeilen eines Slaves und die Replikations-Outbox teilen sich eine Transaktion. Wiederholungsversuche behalten die ursprünglichen IDs bei; widersprüchlicher Inhalt unter einer bestehenden ID wird beibehalten und gemeldet, niemals überschrieben.

Datenbank- und Outbox-Fehler verwenden Titans begrenzten Diagnose-Formatter, einschließlich der zugrunde liegenden Verbindungsfehler eines `AggregateError` mit leerer Meldung. Gängige Formen von Zugangsdaten werden unkenntlich gemacht (redacted). Eine fehlgeschlagene Bestätigung weist den aktuellen Drain zurück und behält dieselben Datensätze für einen späteren Wiederholungsversuch bei; während der Owner-Bestätigung oder des Shutdowns entsteht dadurch keine unmittelbare Endlosschleife. Der Ingestion-Status der CLI und die Console nutzen denselben Datenstand und zeigen Ingestion-, Local-Journal- und Owner-Journal-Fehler getrennt an. Ein leerer Fehler, der von einem älteren Backend gemeldet wird, gilt weiterhin als Fehler, mit dem expliziten Hinweis, dass seine Details nicht verfügbar sind.

Die Dateiprojektion hat eine eigene Bestätigung. Vor dem Anhängen zeichnet das Journal die Dateiidentität und den ursprünglichen Offset auf. Nach einem Absturz werden übereinstimmende vollständige Bytes einmalig akzeptiert; ein nachweislich partielles Anhängen wird ab diesem Offset erneut abgespielt. Nicht zugehörige oder ersetzte Bytes lösen eine Diagnosemeldung aus und bleiben unverändert erhalten. Rotation und Komprimierung werden mit Schreibvorgängen (Appends) serialisiert. Die Dateiaufbewahrung kann bestätigte historische Archive gemäß `maxSize`/`maxFiles` entfernen; ausstehende Zustellungsdatensätze werden dadurch nicht verdrängt.

### Zeitstempel und mehrzeilige Nachrichten {#time-and-multiline-messages}

- Eine strukturierte Nachricht behält ihren mitgelieferten Zeitstempel. PostgreSQL speichert Mikrosekunden; der ursprüngliche Zeitstempel bleibt zudem in den Erfassungsmetadaten erhalten. Die Sortierung erfindet niemals Sekundenbruchteile hinzu. Erfassungssequenz und stabile IDs sind von der Ereigniszeit getrennt.
- Unstrukturierte Nachrichten tragen den Zeitpunkt des ersten Lesens aus der Pipe durch den Elternprozess. Das ist die Erfassungszeit, kein Nachweis darüber, wann der Kindprozess den Text erzeugt hat. Das Datensatzdetail kennzeichnet die Zeit als `reported`, `captured`, `inferred` oder als Legacy-`observed`.
- JSON-Zeilen definieren explizite Grenzen. Eingerückte Fortsetzungen und zusammenhängendes unstrukturiertes stderr werden pro Prozess/Stream bis zur nächsten strukturierten Grenze oder 100 ms Leerlaufzeit zusammengesetzt. Beliebige Klartext-Ausgaben besitzen kein universelles Nachrichtenbegrenzungsprotokoll; verwenden Sie zeilengetrenntes strukturiertes JSON für exakte anwendungsdefinierte Grenzen.
- Ein ausstehender mehrzeiliger Datensatz wird journalisiert, bevor er als akzeptiert gilt. Ein unterbrochener Owner hinterlässt diese Bytes wiederherstellbar. Physische Zeilen über 256 KiB verwenden verknüpfte Fragmente; übergroße mehrzeilige Datensätze behalten eine Fortsetzungsreferenz. Fragmentgrenzen sind explizite Metadaten, kein verworfener Text.
- Pretty-Header, die nur die Tageszeit enthalten, erfordern eine Datumsableitung. Historische undatierte Ausgaben bleiben unsicher; diese Implementierung erfindet nicht rückwirkend Zeitstempel für alte Dateien.

### Dateien und Startfehler {#files-and-startup-failures}

Standalone-Apps schreiben `logs/{app}/app.log`; Projekt-Apps schreiben `projects/{project}/{stack}/logs/{app}/app.log`. Error- und Fatal-Datensätze werden zusätzlich in `error.log` geschrieben. JSON-Dateien enthalten `_omnitron`-Erfassungsmetadaten. Der Daemon schreibt `logs/omnitron.log`. Die Standardwerte bleiben `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true`; Überschreibungen pro App nutzen `observability.logging`.

Native Entry-Guards decken Importe und die Initialisierung ab, bevor Titan verfügbar ist. Sie melden synchron einen strukturierten Fehler mit UTC-Zeit, ID, Komponente und Stack an stderr und bewahren eine private Quelldatei unter `$OMNITRON_HOME/data/startup-failures` auf. Das nächste funktionierende Backend importiert diese Dateien über sein dauerhaftes Journal mit einem atomaren Import-Checkpoint. Ein erneuter Start dupliziert die Zeile nicht. Bewahren Sie diese Quelldateien als Beweismittel auf; ein Storage-Fehler kann dennoch dazu führen, dass stderr das letzte verfügbare Ziel bleibt.

Das In-Memory-Tail ist eine begrenzte Komfortansicht. Datenbankverlauf, dauerhaft ausstehende Zustellung und rotierte Dateien haben unterschiedliche Aufbewahrungsfristen und Verfügbarkeiten; ein volles Live-Fenster ist kein Beleg dafür, dass keine weiteren Datensätze existieren.

Die Dateiprojektion während `LogManager.dispose()` verfügt über ein Standardbudget von fünf Sekunden,
das über `LogManagerConfig.shutdownProjectionTimeoutMs` konfigurierbar ist. Ein laufender
Datensatz wird abgeschlossen, bevor das Journal schließt; der nächste Datensatz wird zurückgestellt, wenn das
Budget abläuft. Dies begrenzt das Abarbeiten des Backlogs, nicht einen hängenden I/O-Aufruf
des Betriebssystems. Zurückgestellte Datensätze und Append-Intents verbleiben in SQLite und werden nach dem
nächsten Start mit denselben IDs und Offsets erneut abgespielt. Gleichzeitige Disposal-Aufrufer warten auf denselben
Abschluss. Dies verhindert, dass ein großes Backlog abgeleiteter Dateien die
Shutdown-Quittung des Owners unbegrenzt aufhält; ungeschriebene Datensätze werden dabei weder verworfen noch
bestätigt. Ein explizites `flush()` außerhalb des Disposals wartet weiterhin auf die Dateiprojektion.

### Owner- und Supervisor-Journale {#owner-and-supervisor-journals}

Der residente Execution Owner besitzt die Worker-Pools auch dann, wenn das Backend ersetzt wird.
Sein strukturiertes stdout enthält Gründe für den Austausch von Workern (`max_lifetime`,
`request_count`, `memory_limit`, `memory_warning`) sowie Prozessbeendigungen. Wenn nur
stderr aufbewahrt wird, gehen diese Ereignisse verloren, einschließlich der vom JSON-Logger ausgegebenen Fehler.

Generierte launchd-Jobs behalten sowohl stdout als auch stderr bei. Im residenten Modus
schreibt der Owner in `$OMNITRON_HOME/execution/owner-service.log` und der Backend-Guardian
in `$OMNITRON_HOME/execution/supervisor.log` (bzw. unter das konfigurierte
Execution-Verzeichnis, falls überschrieben). Bei programmatischem Unit-Rendering kann ein
separates `stdoutLog` gesetzt werden; andernfalls teilen sich beide Streams `stderrLog`. Verworfene,
relative sowie Steuerzeichen enthaltende Pfade werden abgelehnt. Generierte systemd-Units
leiten beide Streams explizit an das Journal weiter:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Diese nativen Supervisor-Journale sind vom Anwendungs-Log-Archiv und dessen
Aufbewahrungsrichtlinie getrennt. Wenden Sie Host-Journal-Aufbewahrung oder Dateirotation darauf an.
Das Bearbeiten einer installierten Unit verbindet die Dateideskriptoren eines laufenden Prozesses nicht neu.
Prüfen Sie die alte und die neue Definition, bewahren Sie die ursprüngliche Runtime- und private
Konfiguration und planen Sie einen kontrollierten Owner-Neustart; dadurch werden die Anwendungen des Owners
neu gestartet. Ein reiner Backend-Handoff lässt das Owner-Logging unverändert. Einträge,
die bereits von einer älteren Unit verworfen wurden, lassen sich nicht rekonstruieren.

### `OmnitronLogs`-RPC {#omnitronlogs-rpc}

| Methode | Wirkung |
| ------- | ------- |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Einträge filtern und zurückgeben (Hinweis: Der Volltextfilter ist `search`, nicht `grep`; Paginierung über `limit`/`offset`) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Die letzten `tail`-Einträge (Standard: 100) in chronologischer Reihenfolge zurückgeben — per Polling für nahezu Echtzeit-Tailing abrufen |
| `getLogStats()` | Exakte gespeicherte Anzahlen und Archivbereich; eine analytische Abfrage, kein Polling-Health-Check |
| `getIngestionStats()` | Erfassungsfähigkeit, dauerhaft ausstehende Datensätze/Bytes, Owner-Fehler, letzter bestätigter DB-Commit und letzter Schreibfehler; ressourcenschonend beim Polling |

`streamLogs` ist ein polling-freundlicher Aufruf für „aktuelle Einträge“ und kein
Push-Abonnement. `since` schließt seine Zeitstempelgrenze mit ein; deduplizieren Sie anhand der Zeilen-ID. Die Antwort ist durch `tail` begrenzt; verwenden Sie daher `queryLogs`, um vollständige historische Zeitfenster oder Lastspitzen zu untersuchen, die größer als das Live-Tail sind.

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

Console **Logs** und `omnitron logs --status` nutzen dieselbe Auswertung von `OmnitronLogs.getIngestionStats()`. Lokale Launch-stdout/stderr-Dateien lassen sich ebenfalls über `OmnitronLogs.readLocalLaunchLogs(...)` auslesen. Der Status beschreibt das verbundene Backend; die Auswahl eines Remote-Nodes in der Log-Tabelle macht aus einem lokalen Ingestion-Zähler keinen Nachweis für den Remote-Node. Prüfen Sie für den Remote-Zustellungspfad die Diagnosewerte der Node-Replikation.

`lastCommitAt` ist ein erfolgreicher Datenbank-Commit, nicht der neueste Ereignis-Zeitstempel. `journal.pending` umfasst Datensätze, die auf ihre Zustellung warten, und `journal.assembling` kennzeichnet Nachrichten, die noch zusammengesetzt werden. `ownerPending` ist der beobachtete Rückstau des Owners. `lastError`, `ownerError` und Journal-Fehler erklären Fehlschläge; eine Null in einem nicht verfügbaren oder älteren Backend ersetzt niemals einen Nachweis. Zähler beschreiben die Laufzeit dieses Collectors und sind kein Beweis dafür, dass historische Daten nie verloren gegangen sind.

`capture: legacy-owner` bedeutet ausdrücklich, dass dem laufenden Owner das dauerhafte Protokoll fehlt. Ein reines Backend-Update kann dessen alte Kürzungen, den flüchtigen Ereignis-Rückstau oder fehlende Pipe-Zeitstempel nicht beheben. Die Aktualisierung des Owners erfordert einen genehmigten Anwendungsneustart. Verwenden Sie ein Legacy-Backend nicht zusammen mit einem neuen Owner als stilles Rollback: Stellen Sie ein zueinander passendes Owner-/Backend-Paar wieder her und bewahren Sie dabei alle Journale auf.

Sichern Sie vor dem Austausch eines Legacy-Owners das exakte Owner-/Backend-Release-Paar,
die Supervision-Konfiguration, das Anwendungsinventar, die Neustart-Konfiguration sowie Online-SQLite-Backups.
Bereiten Sie den Kandidaten und das Rollback mit derselben Abhängigkeits-Closure vor.
Lesen Sie vor dem Stoppen der Anwendungen deren Bootstrap-Deklarationen in isolierten Prozessen
mit dem Kandidaten, der tatsächlichen Node-Programmdatei und den Preload-Argumenten des Hosts sowie
dem Arbeitsverzeichnis des Daemons ein. Eine reine Paket-Importprüfung testet das
Laden in Kindprozessen nicht. Framework-Preloads müssen auch dann aus der installierten Runtime
aufgelöst werden, wenn der Daemon sein Arbeitsverzeichnis wechselt; bewahren Sie das Verzeichnis auf,
das von Anwendungsdefinitionen gesehen wird.
Fahren Sie die Anwendungen geordnet herunter (Drain), stoppen Sie beide Supervisoren, ersetzen Sie Owner und Backend
als ein geprüftes Paar und stellen Sie anschließend das gespeicherte Inventar sowie den Watch-Status wieder her. Ein
Owner-Neustart kann bestehende Pipes und Worker-Threads nicht übertragen; er erfordert ein kontrolliertes
Wartungsfenster für Anwendungen, selbst wenn reguläre Backend-Handoffs nahtlos ablaufen.

Akzeptieren Sie den Übergang erst, nachdem CLI und Console eine dauerhafte Erfassung melden, die Datenbank
einen bestätigten Commit aufweist, keine Owner-/Journal-Fehler vorliegen und ausstehende Datensätze
quittiert wurden. Prüfen Sie Anwendungszustand, RPC-/Replikationsfortschritt und unveränderliche
Experiment-Identitäten als separate Kontrollen. Ein laufender Prozess allein reicht nicht aus.
Ein Rollback stellt das gespeicherte Release-Paar und die Supervision-Konfiguration wieder her und behält
alle aktuellen Daten und Zustelljournale bei; stellen Sie keinen alten Datenbank-Snapshot über
neuere Schreibvorgänge wieder her. Historische Datensätze ohne ursprünglichen Erfassungsnachweis behalten diese
Einschränkung auch nach dem Upgrade; ihre ursprünglichen Zeitstempel lassen sich nicht durch
Neuetikettierung rekonstruieren.


Die kompakten Log-Zeilen zeigen die Ereigniszeit; erweiterte Metadaten enthalten Erfassungs-ID, Prozess, Stream, Sequenz, vollständigen Zeitstempel und Zeitbasis. Das CLI-JSON enthält dieselben Metadaten. `LogEntryDto.timestamp` bleibt aus Kompatibilitätsgründen in Epoch-Millisekunden; nutzen Sie die Metadaten, um die ursprüngliche Nachkomma-Präzision zu prüfen.

## Metriken {#metrics}

### Ablauf {#flow}

Der Daemon erfasst Prozessbeobachtungen über Titan. Worker-Samples gelangen in einer einzigen SQLite-Transaktion in die lokale Historie und die Replikations-Outbox. Der Controller ruft ausstehende Einträge ab und schreibt die resultierende Historie nach PostgreSQL. CLI und Console lesen dieselbe Speicherdiagnose. Siehe den [Metrik-Datenfluss](./architecture.md#data-flow--metrics-aggregation).

### Persistenz und Bestätigung von Metriken {#metric-persistence-and-confirmation}

Die Metrik-Historie des Daemons nutzt die SQL-Adapter von Titan: PostgreSQL auf Mastern und SQLite auf aktualisierten Slave-Daemons. Historienabfragen der Console, CLI-Diagnosen und der `metrics-storage`-Gesundheitsindikator beziehen sich auf denselben Speicher. Es wird keine zweite, rein schreibende Metriktabelle gepflegt.

- Ein lokaler Erfassungsaufruf reiht eine Messung in die Warteschlange ein. `flush()` bestätigt, dass der ausgewählte Speicher die eingereihten Schreibvorgänge abgeschlossen hat; `recordDurable()` gibt eine persistente Commit-Quittung zurück oder lehnt ab.
- Ein Slave committet jede Metrik und ihren Replikations-Outbox-Eintrag atomar. Seine Warteschlange ausstehender Einträge überdauert den Austausch des Daemons sowie Datenbank-Wiederverbindungen.
- Ein Master committet die empfangene Metrik und das `sync_ingested`-Ergebnis atomar. Eine fehlende Antwort lässt denselben Quelleintrag ausstehend; eine erneute Übertragung (Replay) liefert das vorhandene Ergebnis zurück, ohne die Metrik doppelt zu schreiben.
- Ursprüngliche Sample-Zeitstempel und Source-Node-Labels bleiben beim Transport erhalten. Jeder Polling-Zyklus führt einen Prozess-Sampler aus (wodurch doppelte gleichzeitige Sampler verhindert werden), und die Live-Prometheus-Registry stellt genau die durch Replikation committeten Samples bereit statt unbestätigter zwischengespeicherter Werte; sie ist nicht die Historiendatenbank. Wenn die PostgreSQL-Retention durch langsame Schreibvorgänge verzögert wird, prüft die überfällige Bereinigung lokale Quiet-Intervalle von Writer/Backlog zwischen Replica-Commits, bevor sie einen erneuten Versuch startet.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

Der erste Befehl enthält `storage.status` sowie dieselbe Zusammenfassung und Detailansicht, die auf der Console-Seite „Metrics“ angezeigt werden. Sowohl CLI als auch Console interpretieren `MetricsStorageStatus` über `metricsStorageReading(status, now?)` aus `@omnitron-dev/omnitron/metrics-storage-reading`, was `{ severity, summary, detail }` zurückgibt. Es unterscheidet zwischen persistentem, flüchtigem und unbekanntem Speicher, eingereihten Samples/Bytes, abgeschlossenen Schreibvorgängen, Fehlern, Retention-Fehlern (einschließlich zurückgestellter PostgreSQL-Vacuum-/WAL-/Zeitbudget-Durchläufe) und bekannten Verlusten. Erfassungs-/Schreibzähler beschreiben die aktuelle `MetricsService`-Instanz, einschließlich bestätigter Wiederholungsversuche. Importierte Historie und eingehende Replikations-Commits verfügen über eigene Nachweise; Zähler für Replikationsquittungen behalten ihre Tracking-Epoche auf dem Datenträger bei. Ein erfolgreicher RPC-Aufruf oder eine leere Warteschlange ist kein Ersatz für eine Datenbankbestätigung.

Die Migration `015_persistent_metrics` erstellt Titans Tabelle `metrics_samples` und Indizes über Omnitrons bestehenden, durch Kysera unterstützten Migrationslebenszyklus. Für ein residentes Backend bereiten Sie den geprüften additiven Schemaübergang vor der Übergabe vor bzw. wenden ihn an; behalten Sie dessen exakte Rollback-Runtime und Quittung bei. Führen Sie keine Down-Migration aus, um das Backend zurückzusetzen. Slave-Updates verwenden den lokalen SQLite-Schema-Initialisierer. Anwendungen benötigen keine direkte Kysera-Abhängigkeit.

Alte, nicht verifizierte Quittungen bleiben als historischer Nachweis erhalten. Ein Upgrade kann sie nicht nachträglich zertifizieren. `omnitron --json node reconcile <node>` vergleicht gespeicherte Metrik-Payloads mit der Datenbank; `--restore` stellt fehlende Samples explizit wieder her und zeichnet neue Commit-Nachweise auf. Ursprüngliche Angaben bleiben unverändert. Console und CLI zeigen spätere Verifizierungen/Wiederherstellungen separat an; siehe [Abgleichgrenzen und Wiederherstellung](./cluster.md#reconcile-historical-metric-receipts). Ein Master-Update verbessert die Bestätigung für neue Auslieferungen sofort; der Polling-Produzent auf Quellseite wechselt erst nach Aktualisierung seines Backends zur atomaren Outbox.

Reguläre Erfassungspuffer sind vor dem Commit begrenzt und flüchtig. Der Standardwert liegt bei 50.000 Samples / 16 MiB; ein Überlauf wird gemeldet und niemals als persistiert bestätigt. Die Chart-Historie verwendet `monitoring.metrics.historyMaxAge` (Standard `7d`), das an Titans Retention-Richtlinie übergeben wird. Beispielsweise behält `historyMaxAge: '24h'` Daten für einen Tag. Das veraltete numerische Feld `monitoring.metrics.retention` steuert die SQL-Historie nicht. Das Bereinigen der Chart-Historie und das Bereinigen ausgelieferter Replikationseinträge sind getrennte Vorgänge. Siehe den [Titan-Metrikvertrag](../titan/modules/metrics.mdx) für dauerhafte Aufrufe, Datenbankeinstellungen, Abfragebudgets und optionale Speicheradapter.

### Produzentenseite — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` ist die daemon-interne Brücke, die:

- Den von Daemon-Diensten gemeinsam genutzten `MetricsService` bereitstellt.
- Daemon-interne Metriken (Anzahl der RPC-Aufrufe, App-Supervision-Ereignisse, Ergebnisse des Infra-Reconcilers) im selben Takt wie app-seitige Metriken in den Speicher schreibt.
- Neben Pro-App-Zeitreihen auch `omnitron_*`-Zeitreihen auf Daemon-Ebene erzeugt.

### Anwendungsmetriken und Worker-Replikation {#application-metrics-and-worker-replication}

Importieren Sie `TitanMetricsModule` für anwendungsspezifische Instrumente. Eine In-Memory-Anwendungs-Registry behält Samples in diesem Prozess. Konfigurieren Sie einen persistenten Speicheradapter, wenn die Anwendung eine eigene aufbewahrte Historie benötigt. Der [Titan-Metrik-Leitfaden](../titan/modules/metrics.mdx) behandelt das Erfassen, Abfragen und Leeren (Flushing) von Samples.

Der Daemon beprobt die von ihm überwachten Prozesse. Ein Worker schreibt Samples und Replikationseinträge in einer einzigen SQLite-Transaktion. Der Controller zieht die Einträge über das authentifizierte Mesh ab, committet den Auslieferungsnachweis und bestätigt der Quelle den Empfang. Verwenden Sie `omnitron --json metrics` und Node-Diagnosen, um die Persistenz und den Replikations-Backlog zu prüfen. Ältere Quellen können eine abweichende Nachweisabdeckung aufweisen.

### Leseseite — `OmnitronMetrics` (aus `titan-metrics`) {#read-side--omnitronmetrics-from-titan-metrics}

Der Daemon registriert seine rollengeschützte Fassade `OmnitronMetricsRpcService` über Titans Metrikdienst. Webapp und CLI verwenden dieselben Verträge.

Siehe die [titan-metrics-Dokumentation](../titan/modules/metrics.mdx) für die vollständige API — `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus` und eingeschränkte Wartungsoperationen.

### Prometheus-Scrape-Endpunkt — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` betreibt einen schlanken, eigenständigen HTTP-Server *neben* der RPC-Oberfläche, sodass ein vorhandener Prometheus-Server den Daemon direkt scrapen kann:

- `GET /metrics` → Prometheus-Exposition als `text/plain` (`metrics.getPrometheusText()`, nach Aktualisierung der Pro-App-Gauges).
- `GET /healthz` (und `/health`) → `ok` für Liveness-Probes.
- Alles andere → 404; andere Methoden als GET → 405.

Der Port ist standardmäßig `httpPort + 3` (≈ `9803`); er bindet **standardmäßig an `127.0.0.1`**, sodass die aggregierten Zähler nicht netzwerkweit exponiert werden. Für Remote-Scraping binden Sie an `0.0.0.0` **und** setzen ein Bearer-Token (`authToken`) — `/metrics` erfordert dann `Authorization: Bearer <token>` (in konstanter Zeit verglichen); `/healthz` bleibt öffentlich. Das Binden an eine Nicht-Loopback-Adresse ohne Token protokolliert eine deutliche Warnung.

Die Grundannahme „kein separater Prometheus für das Deployment nötig“ bleibt also bestehen — falls Sie jedoch Prometheus *betreiben*, ist dies der Endpunkt, auf den Sie ihn richten sollten, anstatt auf den RPC-Lesepfad.

### Aggregierte Metriken — `AggregatedMetricsDto` {#aggregated-metrics--aggregatedmetricsdto}

`OmnitronDaemon.getMetrics({name?})` gibt Folgendes zurück:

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

Dies ist der kanonische Snapshot für „Was nutzt jeder gerade“ — er wird von den Übersichtskacheln des Dashboards verwendet.

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # local PostgreSQL lock/wait, databaseBytes, relation and metrics_samples index sizes
```

`--local-postgres-waits` misst Relationsgrößen (`metrics_samples`, `logs`, `sync_ingested`) sowie einzelne Indexgrößen und Scan-Zahlen von `metrics_samples`, bevor das gesamte `databaseBytes` der Datenbank berechnet wird, sodass ein Timeout der Gesamtdatenbank niemals Messwerte einzelner Tabellen oder Indizes verwirft.

Für Zeitreihenabfragen (`OmnitronMetrics.querySeries`) verwenden Sie die Webapp — `OmnitronMetrics` ist ein vom Daemon gehosteter Dienst und daher nicht über `omnitron exec` erreichbar (welches Dienste innerhalb einer verwalteten App anspricht).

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
| `ingestSpan(span)` | Einen Span senden |
| `ingestBatch({spans})` | Mehrere Spans senden |
| `getTrace({traceId})` | Ein Trace (alle zugehörigen Spans) |
| `queryTraces(filter)` | Nach Dienst / Operation / Dauer / Tags / Zeit filtern |
| `getServiceMap()` | Abgeleiteter Aufrufgraph `service_a → service_b` |

Die Speicherung ist **Postgres-gestützt**, kein In-Memory-Ringpuffer: `TraceCollectorService` puffert Schreibvorgänge von Spans (und flusht in `OmnitronDatabase`, sobald der Puffer 500 Spans erreicht oder alle 5 s), und `getTrace` / `queryTraces` / `getServiceMap` führen SQL-Abfragen gegen diese Tabelle aus.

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

Kein eigener `omnitron traces`-Befehl. `OmnitronTraces` ist ein vom Daemon gehosteter RPC-Dienst, und `omnitron exec` erreicht nur Dienste *innerhalb einer verwalteten App* (es routet nach App-Namen) — daher wird die Trace-API von der `/traces`-Seite der Webapp statt über die CLI genutzt.

## Betriebsfehler {#operational-failures}

Der [Diagnose-Leitfaden](./diagnostics.md) beschreibt die Fehlererfassung, den
Wiederherstellungsstatus in CLI und Console sowie die optionale Zustellung über
Titan-Benachrichtigungen. Der Runtime-Indikator meldet ungelöste Daemon-Fehler
unabhängig vom Zustand der Anwendungsprozesse und der Infrastruktur.

### Grammatik und Validierung von Alert-Regeln — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

Die Daemon-Auswertung, die Regelformulare in der Console und `omnitron doctor`
nutzen gemeinsam ein abhängigkeitsfreies Modul, `@omnitron-dev/omnitron/alerts`,
sodass Regeln, die der Evaluator nicht parsen kann, bereits vor der Erstellung
abgelehnt werden, statt stillschweigend auf Grün zu bleiben.

Die fünf zulässigen Ausdrucksformen (`ALERT_EXPRESSION_FORMS`, zusammengefasst
in `ALERT_EXPRESSION_HELP`) sind:

| Ausdrucksform | Regeltyp (`alertRuleTypeOf`) | Bedeutung |
| --- | --- | --- |
| `app.<name\|*>.status != <status>` (oder `==`) | `'health'` | Statusprüfung des Anwendungsprozesses |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | CPU- oder Arbeitsspeicher-Schwellenwert (`>`, `<`, `>=`, `<=`) |
| `infra.<name\|*>.health != <status>` (oder `==`) | `'health'` | Health-Prüfung des Infrastruktur-Containers |
| `host.disk.free <op> <bytes>` | `'metric'` | Verfügbare Bytes im Host-Dateisystem (`>`, `<`, `>=`, `<=`) |
| `host.storage.health == degraded` | `'health'` | Linux-RAID- / NVMe-Storage-Beeinträchtigung |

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
`ALERT_QUERY_LIMIT`, die gemeinsame Obergrenze für Alert-Listenabfragen über
Daemon und Console hinweg. Regelaktualisierungen und -löschungen akzeptieren ein
optionales `expectedRevision` (`AlertRuleTarget`), um vor konkurrierenden
Änderungen zu schützen, während `getActiveAlerts({ inboxFor })` und
`markNotificationsRead({ inboxFor, ids })` private Lesebestätigungen
synchronisieren.

### Ergebnisse von Audit-Einträgen — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` und die Audit-Ansicht der Console verwenden gemeinsam
`@omnitron-dev/omnitron/audit-outcome`, um ohne Node-Abhängigkeiten zu
klassifizieren, wie eine protokollierte Aktion beendet wurde:

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` liest `details.outcome` (`'ok' | 'partial' | 'failed'`) oder fällt
auf `'failed'` zurück, wenn `action` auf `.failed` endet (und gibt `null`
zurück, wenn keines von beiden erfasst ist). `outcomeReason` extrahiert
`details.notUp` für `'partial'`-Einträge sowie `details.error` /
`details.message` für `'failed'`-Einträge zusammen mit dem Quellschlüssel,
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
| Bestätigter Nachweis | Der Controller hat die aufbewahrten Empfangsbestätigungen für dieses Ereignis verifiziert. |
| Ein passender, behobener Verlaufseintrag | Der Test erscheint in den aktuellen Alerts des Controllers für diesen Node mit den ursprünglichen Auslöse- und Behebungszeiten. |

Die CLI prüft alle drei Phasen. Tritt ein Timeout auf, bewahren Sie das
zurückgegebene Ticket und alle Nachweise auf. Prüfen Sie dieses Ticket mit
`OmnitronNodes.inspectAlertDrill`, bevor Sie einen weiteren Drill starten. Ein
neuer Befehl erzeugt einen weiteren Vorfall. Das Ergebnis deckt den
Alerts-Verlauf des Controllers ab. Prüfen Sie externe Benachrichtigungskanäle
separat.

Fügen Sie `--reconnect` nur in einem Wartungsfenster bei inaktiven Daemons
hinzu. Diese Option stellt vor der Zustellung die Management-Verbindung des
ausgewählten Nodes neu her.

## Health {#health}

Zwei Ebenen: **App-/Infra-Health** (On-Demand-Probes über `OmnitronHealth`)
und **Node-Health** (maschinenübergreifende Verfügbarkeit). Darüber liegen
**titan-health-Indikatoren**, die den Live-Zustand für die eigene
`/health`-Zusammenfassung des Daemons bündeln.

### `OmnitronHealth` — aktives Probing {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`,
bereitgestellt als `OmnitronHealth`) kombiniert den Anwendungszustand des
Orchestrators mit aktiven HTTP-/TCP-Probes. CLI, Console und Agent-Tools greifen
auf diesen gemeinsamen Dienst zu:

- **Application Health** — fachliche Prüfungen, die vom überwachten Worker
  zurückgegeben werden. Eine fehlgeschlagene Prüfung oder ein fehlgeschlagener
  RPC bleibt sichtbar, selbst wenn der Prozess online ist.
- **Deklarierte Readiness** — konfigurierte Readiness-Messungen ersetzen einen
  angenommenen HTTP-Endpunkt, sofern sie von der Anwendung bereitgestellt
  werden.
- **HTTP** — GET `/health` auf dem veröffentlichten Port der Anwendung; erwartet
  wird HTTP 200.
- **TCP** — Verbindungsaufbau zu den veröffentlichten Ports deklarierter
  Infrastrukturdienste.
- **Prozess-Liveness** — wird separat gemeldet; sie überschreibt keine
  fehlgeschlagenen Prüfungen.

Health-Hooks sollten `{ status, checks: [{ name, status, message }] }`
zurückgeben. Benutzerdefinierte `details`-Felder sind nicht Teil dieses
Contracts: Schreiben Sie die handlungsrelevante Ursache in das `message`-Feld
einer Prüfung. Ein Hook, der lediglich das Urteil `degraded` oder `unhealthy`
zurückgibt, lässt den Gesamtbericht dennoch fehlschlagen.
`omnitron --json health-check [app]` liefert dieselben Prüfungen mit einem
Exit-Code ungleich Null bei einem als `unhealthy` oder `degraded` bewerteten
Bericht.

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
verwalteten Apps online sind, `degraded`, wenn einige abgestürzt sind oder
Fehler aufweisen, und `unhealthy`, wenn eine als `critical` eingestufte App
ausgefallen ist. Er speist die aggregierte `/health`-Zusammenfassung des
Daemons, nicht den oben beschriebenen HTTP-/TCP-Probe-Pfad pro App.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` ist das
Infrastruktur-Gegenstück (Name `'docker'`). Verbunden mit dem
Infrastruktur-Health-Kontext des Projektmanagers fragt dessen `check()`-Methode
Docker aktiv über `listManagedContainers({ orThrow: true, consoleEvidence: true })`
ab, meldet `unhealthy`, wenn Docker nicht antwortet, und bewertet verwaltete
Container anhand des lokalen Stack-Intents (erforderlich, absichtlich inaktiv,
stillgelegt oder ungelöst — siehe [Container-Status und Stack-Intent](./diagnostics.md#container-state-and-stack-intent)).

### `OmnitronHealth`-RPC {#omnitronhealth-rpc}

| Methode | Wirkung |
| ------ | ------ |
| `checkApp({appName, port?})` | Eine App bei Bedarf prüfen |
| `checkApps()` | Jede App prüfen |
| `checkInfrastructure()` | Jeden Infrastruktur-Container prüfen |
| `checkAll()` | Vollständiger Plattform-Health-Bericht |

### `OmnitronNodes`-Health (maschinenübergreifend) {#omnitronnodes-health-cross-machine}

Für Fleet-Nodes (registriert in `OmnitronNodes`) läuft der
**health-monitor** separat:

| Parameter | Standardwert |
| --------- | ------- |
| `intervalMs` | `60_000` (1/min) |
| `concurrency` | `20` |
| `offlineTimeoutMs` | `90_000` |
| `startupTimeoutMs` | `120_000` |
| `pingEnabled` | `true` (ICMP) |
| `pingTimeout` | `5_000` |
| `sshTimeout` | `10_000` |
| `omnitronCheckTimeout` | `15_000` |
| `retentionDays` | `90` |
| `uptimeIntervalMs` | `86_400_000` (24 h pro Uptime-Balkensegment) |

Der Verlauf pro Node wird 90 Tage lang gespeichert und in der Web-App als
grüne/gelbe/rote **Uptime-Balken** dargestellt.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## Zusammenspiel — was der Daemon speichert {#putting-it-together--what-the-daemon-stores}

Das Standard-Speicherverzeichnis ist `~/.omnitron/`; über `OMNITRON_HOME` und
explizite Speichereinstellungen lässt es sich verlegen. Nachfolgend ist eine
Auswahl der Dateien dargestellt. Anwendungsnamen und Namen rotierter Archive
hängen vom registrierten Stack und den Aufbewahrungseinstellungen ab.

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — Lokale Registries, verschlüsselter Secrets-Vault (`state_kv`), Ausführungs-Intent und -Status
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
- `secrets.enc` — Veraltete Einmal-Importdatei (wird beim ersten Laden in `daemon-state.db` migriert und entfernt)
:::

Controller-Logs, -Metriken und -Traces werden dauerhaft in der konfigurierten
Datenbank gespeichert. Worker-Verlauf und ausstehende Replikationen nutzen den
lokalen SQLite-Speicher. Diese Abfragespeicher sind von den privaten
Zustellungsjournalen getrennt; Einzelheiten zur Commit- und
Bestätigungssemantik finden Sie in den Pipeline-Beschreibungen weiter oben.

## Aufbewahrung {#retention}

| Signal | Standardaufbewahrung |
| ------ | -------------------- |
| Logdateien | `logging.maxFiles` × `logging.maxSize` pro Stream |
| Log-Datenbank | `logging.databaseRetentionDays` (Standard: 14 Tage; nicht-positive Werte deaktivieren das Bereinigen) |
| Unbestätigte Logs | Verbleiben im lokalen Journal, bis beide Ziele bestätigen; werden niemals durch Datei-/Datenbank-Retention verdrängt |
| Omnitron-Metrikverlauf | `monitoring.metrics.historyMaxAge` (Standard: `7d`, stündliche Bereinigung) |
| Eigenständiger Titan-Metrikverlauf | `retention.maxAge` (Standard: `7d`) |
| Traces (Schreibpuffer) | wird bei 500 Spans oder alle 5 s in Postgres geschrieben |
| Traces (persistent) | Postgres (`OmnitronDatabase`) — Bereinigung/Aufbewahrung auf DB-Ebene |
| Health-Verlauf | `healthMonitor.retentionDays` (Standard: 90 Tage) |
| Alert-Ereignisse | aus der Aufbewahrung pro Regel von `OmnitronAlerts` |

Passen Sie die Aufbewahrung an Ihr Speicherbudget an; die Standardwerte sind
für kleine bis mittlere Flotten sinnvoll dimensioniert.

### Telemetrieverlauf zurücksetzen {#resetting-telemetry-history}

Wenn die Telemetrietabellen des Controllers groß oder aufgebläht werden, prüft
`omnitron doctor` jeweils die älteste aufbewahrte Zeile in `public.logs` und
`public.metrics_samples` und weist Administratoren auf einen geprüften Reset
hin. Administratoren können `metrics`, `logs` oder `both` separat über
[`omnitron telemetry reset`](./cli.md#telemetry-reset), die Aktion
**Verlauf zurücksetzen** auf den Console-Seiten [Metriken](./console.md#metrics)
und [Logs](./console.md#logs) oder den RPC-Dienst `OmnitronTelemetry`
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

Der Reset wird nur auf einem PostgreSQL-Controller mit aktiviertem Audit-Speicher
ausgeführt. Jede Vorschau ist einmalig verwendbar, läuft nach 2 Minuten
(120 Sekunden) ab und ist an `userId`, `sessionId`, `scope`, die Startzeit der
Datenbank sowie die Zieltabellenbezeichner des Aufrufers gebunden
(`ONLY public.metrics_samples` und `ONLY public.logs`, verifiziert als reguläre
Tabellen ohne Vererbung, Truncate-Trigger oder eingehende Fremdschlüssel). Die
Bestätigung läuft innerhalb einer einzigen Transaktion (`lock_timeout = '1s'`,
`statement_timeout = '15s'`), welche die aktive Admin-Sitzung erneut prüft,
`TRUNCATE TABLE ... CONTINUE IDENTITY RESTRICT` ausführt und das Audit-Ereignis
`telemetry.reset` mit `beforeBytes` und `afterBytes` protokolliert.

Audit-Einträge, Sync-Quittungen, lokale Logdateien, Backups und entfernte
Datenbanken bleiben unberührt. Da die Live-Erfassung weiterläuft, können sich
in der Warteschlange befindende oder neu eintreffende Samples und Logs
unmittelbar nach der Bestätigung wieder erscheinen. Geht eine
Bestätigungsantwort verloren, fragen Sie `resetReceipt` (`--receipt <uuid>`
oder **Audit-Eintrag prüfen** in der Console) mit demselben Scope ab, statt
einen zweiten Reset auszulösen.

## Telemetrie aus Ihren Apps anbinden {#wiring-telemetry-from-your-apps}

Stdout und Stderr einer überwachten Anwendung erreichen bereits die
Log-Erfassung des Owners. Um anwendungsspezifische Metriken hinzuzufügen,
registrieren Sie das Metrikmodul und wählen den Speicher entsprechend der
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

Daemon-Prozessmetriken und Replikation arbeiten unabhängig von dieser Registry.
Konfigurieren Sie für anwendungsspezifische Readiness-Prüfungen [Titan Health](../titan/modules/health.mdx).

## Anti-Patterns {#anti-patterns}

- **Metrik-Labels mit hoher Kardinalität.** `userId` als Label multipliziert die Anzahl der Zeitreihen mit der Anzahl der Benutzer. Verwenden Sie Buckets / Tiers und keine IDs pro Entität.
- **Einen Datei-Tail als Persistenzbeleg behandeln.** `--file` unterstützt Filter und Offline-Wiederherstellung, ein begrenztes Tail beweist jedoch weder die Zustellung an die Datenbank noch eine vollständige historische Abdeckung. Prüfen Sie `logs --status` und das angeforderte Verlaufsfenster.
- **Keine Aufbewahrungsfrist (Retention) im persistenten Metrik-Speicher.** Die Festplatte läuft voll; Abfragen werden langsam. Der Standardwert `'7d'` ist sinnvoll.
- **Jeden Span mit 100 % Sampling aufzeichnen.** Das Datenvolumen überlastet den Daemon. Verwenden Sie Head-Sampling beim Producer (titan-tracing bietet integrierte Sampler).
- **Eigener HTTP-Health-Endpunkt, der bei jeder Probe die Datenbank abfragt.** Health-Probes laufen alle 15 s — das ergibt eine Menge unnötiger Abfragen. Verwenden Sie eine zwischengespeicherte Health-Zusammenfassung.
- **`getMetrics()` als hochfrequenten Aufruf behandeln.** Die Methode aggregiert über Apps hinweg; wenn Sie Echtzeitdaten pro App benötigen, fragen Sie `OmnitronMetrics.querySeries` mit dem passenden Filter ab.

## Begrenzte Abfragen und Agent-Evidenz {#bounded-queries-and-agent-evidence}

Log-Filter werden im Collector vor der SQL-Erstellung validiert, sodass CLI-, Console- und RPC-Consumer dieselben Grenzen teilen: `limit` 1–1000, aktuelles `tail` 1–10000, `offset` 0–100000, gültige Level/Zeitstempel, geordnete Zeitbereiche sowie begrenzte Strings/Labels. Diese Eingabegrenzen legen für sich genommen noch kein Ausführungszeitlimit für die Datenbank fest. Bevorzugen Sie ein eng eingegrenztes Anwendungs- und Zeitfenster gegenüber tiefer Offset-Paginierung.

Die MCP-Monitoring-Reader verwenden dieselben Services erneut:

| Tool | Auslesung und Budget |
| --- | --- |
| `monitoring.snapshot` | Metrik-Snapshot, Alert-Zusammenfassung und Log-Ingestion-Zähler parallel; keine Archivzählungen oder aktive Health-Probes |
| `metrics.series` | 1–8 explizite Anwendungen und Metriknamen, ein positives Zeitfenster bis zu 24 Stunden, 1m/5m/15m/1h-Aggregation, maximal 1000 angeforderte Datenpunkte |
| `alerts.active` | Maximal 100 auslösende Alerts; bestätigt oder unterdrückt diese nicht |

Jede Quelle meldet `available`, `unavailable` oder `limited` zusammen mit Erfassungszeitpunkt und Dauer. Eine fehlgeschlagene oder zu große Quelle führt dazu, dass die kombinierte Antwort `partial` ist. Jede Quelle hat ein Antwortbudget von 64 KiB und ein Diagnose-Zeitlimit von fünf Sekunden; der zugrunde liegende Transport bleibt weiterhin für den RPC-Abbruch zuständig. Eine zu große Quelle wird mit der Aufforderung zurückgehalten, den Bereich einzugrenzen, anstatt sie als vollständige Teilmenge darzustellen.

Der Erfassungszeitpunkt ist **nicht** der Ereigniszeitpunkt und kein Beleg für Aktualität. Prüfen Sie Quellzeitstempel und Ingestion-Verluste. Null verworfene Datensätze seit dem Start des Daemons beweisen nicht, dass ältere Daten niemals verloren gegangen sind. Eine persistierte Alert-Zusammenfassung beweist nicht, dass ihr Evaluator aktuell verbunden ist. Gesampelte Zählwerte dürfen nicht als exakte Gesamtwerte dargestellt werden.

Diese Tools laufen derzeit über die lokale administrative MCP-Verbindung. Sie bieten keine delegierten Agent-Scopes, keine begrenzten Datenbank-Abfragekosten, keine fortsetzbaren Subscriptions und keine garantierte Aufbewahrung von Evidenz. Das [Agent-Monitoring-Design](./agents.md#monitoring-as-evidence) spezifiziert diese nächsten Verträge und deren Fehlertests.

Behandeln Sie Log-Meldungen, Traces und Tool-Ausgaben als nicht vertrauenswürdige Daten. Eingebettete Anweisungen können keine Infrastrukturänderungen autorisieren. Eine Leseberechtigung impliziert niemals die Berechtigung, einen Vorfall zu bestätigen, eine Regel stummzuschalten oder Gegenmaßnahmen auszuführen.

### Verlauf vor Zustellungsbelegen prüfen {#auditing-history-before-receipts}

Der aktuelle Replikationszustand und die historische Vollständigkeit sind getrennte Messgrößen. Für Daten vor dem Vorliegen von Zustellungsbelegen verwenden Sie das [Verfahren zur Wiederherstellung aufbewahrter Verlaufsdaten](./cluster.md#history-before-delivery-receipts). Die Node-Diagnose in CLI und Console zeigt dieselbe Quellenabdeckung, Verifizierungszeit, Wiederherstellungszählungen und ungelösten Lücken an. Historische Importe aktualisieren keine aktuellen Gauges. Datensätze, die absichtlich außerhalb der Aufbewahrungsfrist liegen, bleiben in ihren erhaltenen Quellarchiven identifizierbar; sie werden nicht als Transportfehler gemeldet.

Eine spätere Wiederherstellung lässt das erste Audit intakt und verknüpft einen neuen festgeschriebenen Nachweis mit dessen exaktem Lücken-Fingerabdruck. Die Diagnose unterscheidet zwischen dem behobenen Befund und noch unbekanntem Verlauf. Gruppieren Sie wiederholte Stack-Frames zu Fehlerberichten, bevor Sie Ereignisse zählen; ein einfacher Stack-Trace oder ein Header nur mit Tageszeit lässt sich nicht anhand des Audit-Zeitpunkts datieren. Benachbarte absolute Zeitstempel können Kontext herstellen, liefern für sich allein jedoch keinen exakten Ereigniszeitpunkt.

## Siehe auch {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — Details auf Producer-Seite
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — Store-and-Forward für Offline-Producer
- [`titan-health`](../titan/modules/health.mdx) — Indikator-Framework
- [Services-Referenz](./services-reference.md) — `OmnitronLogs`, `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`, `OmnitronNodes`
- [Architektur](./architecture.md) — Einordnung dieser Pipelines
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
