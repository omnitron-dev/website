---
sidebar_position: 10
id: "de/omnitron/observability"
slug: "/de/docs/omnitron/observability"
title: "Beobachtbarkeit"
description: "Wie Logs, Metriken, Traces und Health-Signale durch Omnitron fließen."
locale: "de"
canonicalId: "omnitron/observability"
canonicalSha256: "6bce9a59e6581179"
---

# Beobachtbarkeit {#observability}

Überwachte Anwendungen können Logs, Metriken, Traces und Health-Signale über Titan und Omnitron ausgeben. Welche Signale verfügbar sind, hängt von den Anwendungsmodulen, der Instrumentierung und dem konfigurierten Speicher ab. Ein laufender Daemon bedeutet nicht automatisch eine vollständige Instrumentierung. Die Basisausstattung erfordert kein separates Deployment von Prometheus, Loki oder Tempo.

Diese Seite beschreibt diese Pipelines Ende-zu-Ende, damit Sie wissen,
an welcher Stellschraube Sie drehen und welchen Speicher Sie untersuchen müssen,
wenn etwas fehlschlägt.

Verifiziert gegen `apps/omnitron/src/{observability,monitoring,services}/`.

## Die vier Pipelines {#the-four-pipelines}

| Signal | Verantwortlich | Speicher | Bereitstellung |
| ------ | ----- | ------- | -------- |
| **Logs** | Titan-PM-Erfassung + `LogManager` + `LogCollectorService` | Private SQLite-Zustellungsjournale; dateibasierte Logs pro App; PostgreSQL/SQLite `logs` | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Metriken** | `MetricsBridge`, Titan-Speicher und `OmnitronSync` | PostgreSQL auf Controllern, SQLite-Verlauf und Outbox auf Workern | CLI und Console fragen `OmnitronMetrics` ab |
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

Titan PM richtet die Ausgabeerfassung bereits vor der Bereitschaft (Readiness) ein – einschließlich für Worker, die durch einen Pool ersetzt werden. Ein einzelner UTF-8-Reader verarbeitet jede Pipe vom Start (Spawn) bis zum EOF. Eine fehlgeschlagene Initialisierung erfordert kein vorhandenes `WorkerHandle`, bevor Ausgaben den Speicher erreichen. Stdout und stderr verschiedener Prozessinstanzen werden getrennt zusammengesetzt. Derselbe kanonische Datensatz speist Dateien, die Datenbank und die Replikation.

Die lokalen Zustellungsdateien sind `data/application-logs.sqlite` und `data/backend-logs.sqlite` unterhalb des konfigurierten Omnitron-Speicherverzeichnisses. Sie verwenden SQLite WAL mit `synchronous=FULL` und privaten Dateiberechtigungen. Ausstehende Nachrichten und finalisierte Datensätze überdauern einen Prozesswechsel. Auf nicht bestätigte Logs wird keine Verdrängung nach dem Älteste-zuerst-Prinzip (oldest-first eviction) angewendet. Die Wiederherstellung prüft die Host-Boot- und Prozessstart-Identität des Schreibers, nicht nur dessen PID. Sie überprüft regelmäßig unvollständige Datensätze, sodass ein vorheriges Backend, das nach der Übergabe abstürzt, diese nicht bis zu einem weiteren Neustart liegen lässt. Lässt sich die Lebensdauer des ursprünglichen Schreibers nicht verifizieren, bleiben diese Bytes mit einer expliziten Diagnose ausstehend; sie werden nicht finalisiert, solange ein Schreiber sie möglicherweise noch zusammensetzt. Unter macOS verwenden alle Prozess-Reader die Boot-Session-UUID sowie einen explizit in UTC erfassten Erstellungszeitstempel. Legacy-Zeitstempel haben ihre Zeitzone nicht beibehalten: Eine geänderte Darstellung oder eine gemischte Legacy-/UTC-Identität beweist nicht, dass der Schreiber beendet wurde. Dessen unvollständige Bytes bleiben ausstehend, bis ein natives Prozessende oder ein verifizierter Wechsel des Host-Boots beobachtet wird. Kann die Erfassung ihr Journal nicht schreiben, wird die Pipe pausiert und derselbe Frame erneut versucht. Überwachen Sie die Speicherverfügbarkeit: Gegendruck (Backpressure) kann letztlich eine Anwendung blockieren, die weiter in eine volle Pipe schreibt.

Eine Datenbankantwort wird erst bestätigt, nachdem die umschließende Transaktion festgeschrieben (committed) wurde. Die PostgreSQL-Bestätigung erfordert `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` sowie eine protokollierte (logged) `logs`-Tabelle. Persistentes SQLite erfordert WAL mit `FULL`/`EXTRA` oder ein festplattenbasiertes Rollback-Journal mit `EXTRA`. Lokale Zeilen eines Slaves und die Replikations-Outbox teilen sich eine Transaktion. Wiederholungsversuche behalten die ursprünglichen IDs bei; widersprüchliche Inhalte unter einer bestehenden ID werden beibehalten und gemeldet, niemals überschrieben.

Datenbank- und Outbox-Fehler verwenden den begrenzten Diagnose-Formatierer von Titan, einschließlich der zugrunde liegenden Verbindungsfehler eines `AggregateError` mit leerer Nachricht. Gängige Formen von Zugangsdaten werden unkenntlich gemacht. Eine fehlgeschlagene Bestätigung weist den aktuellen Drain zurück und behält dieselben Datensätze für einen späteren Wiederholungsversuch bei; während der Bestätigung durch den Eigentümer (Owner) oder des Herunterfahrens entsteht dadurch keine unmittelbare Endlosschleife. Der CLI-Ingestionsstatus und die Console verwenden dieselbe Auswertung und zeigen Ingestion-, Local-Journal- und Owner-Journal-Fehler getrennt an. Ein von einem älteren Backend gemeldeter leerer Fehler gilt weiterhin als Fehler, verbunden mit dem expliziten Hinweis, dass seine Details nicht verfügbar sind.

Die Dateiprojektion verfügt über eine eigene Bestätigung. Vor dem Anhängen zeichnet das Journal die Dateiidentität und den ursprünglichen Offset auf. Nach einem Absturz werden übereinstimmende vollständige Bytes einmalig akzeptiert; ein nachweislich partielles Anhängen wird ab diesem Offset erneut abgespielt (replayed). Nicht zugehörige oder ersetzte Bytes lösen eine Diagnose aus und bleiben unangetastet. Rotation und Komprimierung werden mit Anhängevorgängen serialisiert. Die Dateiaufbewahrung kann bestätigte historische Archive gemäß `maxSize`/`maxFiles` entfernen; sie verdrängt keine ausstehenden Zustellungsdatensätze.

### Zeit und mehrzeilige Nachrichten {#time-and-multiline-messages}

- Eine strukturierte Nachricht behält ihren mitgelieferten Zeitstempel. PostgreSQL speichert Mikrosekunden; der ursprüngliche Zeitstempel bleibt zudem in den Erfassungsmetadaten erhalten. Die Sortierung erzeugt niemals künstliche Sekundenbruchteile. Erfassungssequenz und stabile IDs sind von der Ereigniszeit getrennt.
- Unstrukturierte Nachrichten tragen den Zeitpunkt des ersten Lesevorgangs aus der Pipe durch den Elternprozess. Das ist die Erfassungszeit, kein Nachweis dafür, wann der Kindprozess den Text erzeugt hat. Das Datensatzdetail kennzeichnet die Zeit als `reported`, `captured`, `inferred` oder als Legacy-Wert `observed`.
- JSON-Zeilen definieren explizite Grenzen. Eingerückte Fortsetzungen und zusammenhängender unstrukturierter Stderr-Output werden pro Prozess/Stream bis zur nächsten strukturierten Grenze oder bis zu 100 ms Inaktivität zusammengesetzt. Beliebige Klartextausgaben besitzen kein universelles Protokoll für Nachrichtengrenzen; verwenden Sie durch Zeilenumbrüche getrenntes strukturiertes JSON für exakte, anwendungsdefinierte Grenzen.
- Ein ausstehender mehrzeiliger Datensatz wird im Journal gespeichert, bevor er als akzeptiert gilt. Ein unterbrochener Eigentümer hinterlässt diese Bytes wiederherstellbar. Physische Zeilen über 256 KiB verwenden verknüpfte Fragmente; übergroße mehrzeilige Datensätze behalten eine Fortsetzungsreferenz. Fragmentgrenzen sind explizite Metadaten, kein verworfener Text.
- Formatierte Header mit reiner Tageszeitangabe erfordern eine Datumsableitung. Historische Ausgaben ohne Datum bleiben unsicher; diese Implementierung erfindet nachträglich keine Zeitstempel für alte Dateien.

### Dateien und Startfehler {#files-and-startup-failures}

Eigenständige Apps schreiben `logs/{app}/app.log`; Projekt-Apps schreiben `projects/{project}/{stack}/logs/{app}/app.log`. Error- und Fatal-Datensätze gehen zusätzlich in `error.log`. JSON-Dateien enthalten `_omnitron`-Erfassungsmetadaten. Der Daemon schreibt `logs/omnitron.log`. Die Standardwerte bleiben `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true`; App-spezifische Überschreibungen nutzen `observability.logging`.

Native Entry Guards decken Importe und Initialisierung ab, bevor Titan verfügbar ist. Sie melden synchron einen strukturierten Fehler mit UTC-Zeit, ID, Komponente und Stack an stderr und bewahren eine private Quelldatei unter `$OMNITRON_HOME/data/startup-failures` auf. Das nächste funktionierende Backend importiert diese Dateien über sein dauerhaftes Journal mit einem atomaren Import-Checkpoint. Ein wiederholter Start dupliziert die Zeile nicht. Bewahren Sie diese Quelldateien als Beleg auf; ein Speicherfehler kann weiterhin dazu führen, dass stderr als letztes verfügbares Ziel übrig bleibt.

Das In-Memory-Tail ist eine begrenzte Komfortansicht. Datenbankverlauf, dauerhafte ausstehende Zustellung und rotierte Dateien haben unterschiedliche Aufbewahrungsfristen und Verfügbarkeiten; ein volles Live-Fenster ist kein Beleg dafür, dass keine weiteren Datensätze existieren.

Die Dateiprojektion während `LogManager.dispose()` hat ein Standardbudget von fünf Sekunden,
konfigurierbar über `LogManagerConfig.shutdownProjectionTimeoutMs`. Ein laufender
Datensatz wird abgeschlossen, bevor das Journal schließt; der nächste Datensatz wird zurückgestellt, wenn das
Budget abläuft. Dies begrenzt den Abbau von Rückständen, nicht jedoch einen hängenden I/O-Aufruf des
Betriebssystems. Zurückgestellte Datensätze und Anhängeabsichten (Append Intents) verbleiben in SQLite und werden nach dem
nächsten Start mit denselben IDs und Offsets erneut abgespielt. Gleichzeitige Aufrufer des Dispose-Vorgangs warten auf denselben
Abschluss. Dadurch wird verhindert, dass ein großer Rückstand abgeleiteter Dateien die
Shutdown-Quittung des Eigentümers unbegrenzt blockiert; ungeschriebene Datensätze werden dabei weder verworfen noch bestätigt.
Ein explizites `flush()` außerhalb des Dispose-Vorgangs wartet weiterhin auf die Dateiprojektion.

### Owner- und Supervisor-Journale {#owner-and-supervisor-journals}

Der residente Execution-Owner verwaltet Worker-Pools auch dann weiter, wenn das Backend ausgetauscht wird. Seine strukturierte stdout-Ausgabe enthält Gründe für Worker-Ersetzungen (`max_lifetime`, `request_count`, `memory_limit`, `memory_warning`) sowie Prozessbeendigungen. Wenn Sie nur stderr aufbewahren, gehen diese Ereignisse verloren, einschließlich der vom JSON-Logger ausgegebenen Fehler.

Generierte launchd-Jobs bewahren sowohl stdout als auch stderr auf. Im residenten Modus schreibt der Owner nach `$OMNITRON_HOME/execution/owner-service.log` und der Backend-Guardian nach `$OMNITRON_HOME/execution/supervisor.log` (unter dem konfigurierten Execution-Verzeichnis, sofern überschrieben). Bei der programmatischen Unit-Erzeugung kann ein separates `stdoutLog` festgelegt werden; andernfalls teilen sich beide Streams `stderrLog`. Verworfene Pfade, relative Pfade sowie Pfade mit Steuerzeichen werden abgelehnt. Generierte systemd-Units leiten beide Streams explizit an das Journal weiter:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Diese nativen Supervisor-Journale sind vom Anwendungs-Log-Archiv und dessen Aufbewahrungsrichtlinie getrennt. Wenden Sie darauf die Aufbewahrungsrichtlinien des Host-Journals oder eine Dateirotation an. Das Bearbeiten einer installierten Unit verbindet die Dateideskriptoren eines laufenden Prozesses nicht neu. Prüfen Sie die alte und die neue Definition, bewahren Sie die ursprüngliche Runtime- und private Konfiguration auf und planen Sie einen kontrollierten Owner-Neustart ein; dieser startet die Anwendungen des Owners neu. Eine reine Backend-Übergabe lässt das Logging des Owners unverändert. Bereits von einer älteren Unit verworfene Datensätze lassen sich nicht rekonstruieren.

### `OmnitronLogs` RPC {#omnitronlogs-rpc}

| Methode | Wirkung |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Einträge filtern und zurückgeben (Hinweis: Der Volltextfilter ist `search`, nicht `grep`; Paginierung über `limit`/`offset`) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Die letzten `tail` Einträge (Standard: 100) in chronologischer Reihenfolge zurückgeben — per Polling für nahezu echtzeitnahes Tailing abrufen |
| `getLogStats()` | Exakte gespeicherte Anzahlen und Archivbereich; eine analytische Abfrage, kein Health-Check für das Polling |
| `getIngestionStats()` | Erfassungsfähigkeit, dauerhaft ausstehende Datensätze/Bytes, Owner-Fehler, letzter bestätigter DB-Commit und letzter Schreibfehler; kostengünstig für Polling |

`streamLogs` ist ein polling-freundlicher Aufruf für „aktuelle Einträge“ und kein Push-Abonnement. `since` schließt seine Zeitstempelgrenze ein; deduplizieren Sie anhand der Zeilen-ID. Die Antwort ist durch `tail` begrenzt – verwenden Sie daher `queryLogs`, um vollständige historische Zeitfenster oder Lastspitzen zu untersuchen, die größer als der Live-Tail sind.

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

In der Console unter **Logs** und bei `omnitron logs --status` wird derselbe Ausgabewert von `OmnitronLogs.getIngestionStats()` verwendet. Lokale stdout-/stderr-Startdateien lassen sich außerdem über `OmnitronLogs.readLocalLaunchLogs(...)` auslesen. Der Status beschreibt das verbundene Backend; die Auswahl eines Remote-Nodes in der Log-Tabelle macht einen lokalen Ingestion-Zähler nicht zu einem Nachweis für den Remote-Node. Prüfen Sie für den Remote-Zustellungspfad die Node-Replikationsdiagnose.

`lastCommitAt` bezeichnet einen erfolgreichen Datenbank-Commit, nicht den Zeitstempel des neuesten Ereignisses. `journal.pending` umfasst Datensätze, die auf ihre Zustellung warten, und `journal.assembling` kennzeichnet Nachrichten, die noch zusammengesetzt werden. `ownerPending` ist der beobachtete Rückstau beim Owner. `lastError`, `ownerError` und Journal-Fehler erklären Fehlschläge; eine Null in einem nicht verfügbaren oder älteren Backend ersetzt niemals einen Nachweis. Die Zähler beschreiben die Lebensdauer dieses Collectors, sind jedoch kein Beweis dafür, dass historische Daten niemals verloren gegangen sind.

`capture: legacy-owner` bedeutet ausdrücklich, dass dem laufenden Owner das dauerhafte Protokoll fehlt. Ein reines Backend-Update kann dessen alte Trunkierung, den flüchtigen Ereignis-Backlog oder fehlende Pipe-Zeitstempel nicht beheben. Eine Aktualisierung des Owners erfordert einen genehmigten Neustart der Anwendungen. Verwenden Sie ein Legacy-Backend nicht zusammen mit einem neuen Owner als stilles Rollback: Stellen Sie ein zueinander passendes Owner-/Backend-Paar wieder her und bewahren Sie dabei alle Journale auf.

Sichern Sie vor dem Ersetzen eines Legacy-Owners das exakte Owner-/Backend-Release-Paar, die Supervisions-Konfiguration, das Anwendungsinventar, die Neustart-Konfiguration sowie Online-SQLite-Backups. Bereiten Sie den Kandidaten und das Rollback mit derselben Abhängigkeits-Closure vor. Lesen Sie vor dem Stoppen der Anwendungen deren Bootstrap-Deklarationen in isolierten Prozessen aus – unter Verwendung des Kandidaten, der tatsächlichen Node-Programmdatei und Preload-Argumente des Hosts sowie des Arbeitsverzeichnisses des Daemons. Eine reine Paket-Importprüfung testet das Laden von Kindprozessen nicht. Framework-Preloads müssen auch dann aus der installierten Runtime aufgelöst werden, wenn der Daemon sein Arbeitsverzeichnis wechselt; bewahren Sie das von Anwendungsdefinitionen gesehene Verzeichnis.
Fahren Sie die Anwendungen kontrolliert herunter (Graceful Drain), stoppen Sie beide Supervisoren, ersetzen Sie Owner und Backend gemeinsam als ein geprüftes Paar und stellen Sie anschließend das gespeicherte Inventar sowie den Watch-Status wieder her. Ein Owner-Neustart kann bestehende Pipes und Worker-Threads nicht übertragen; er erfordert selbst dann ein kontrolliertes Wartungsfenster für die Anwendungen, wenn gewöhnliche Backend-Übergaben nahtlos erfolgen.

Nehmen Sie den Übergang erst dann ab, wenn CLI und Console eine dauerhafte Erfassung melden, die Datenbank einen bestätigten Commit aufweist, keine Owner-/Journal-Fehler vorliegen und ausstehende Datensätze bestätigt wurden. Überprüfen Sie den Anwendungszustand, den RPC-/Replikationsfortschritt und unveränderliche Experiment-Identitäten in separaten Prüfungen. Ein laufender Prozess allein reicht nicht aus. Ein Rollback stellt das gespeicherte Release-Paar und die Supervisions-Konfiguration wieder her und behält dabei alle aktuellen Daten sowie Zustelljournale bei; stellen Sie keinen alten Datenbank-Snapshot über neuere Schreibvorgänge hinweg wieder her. Historische Datensätze ohne ursprünglichen Erfassungsnachweis behalten diese Einschränkung nach dem Upgrade bei; ihre ursprünglichen Zeitstempel lassen sich nicht durch nachträgliches Neuetikettieren rekonstruieren.

Die kompakten Log-Zeilen zeigen die Ereigniszeit an; die erweiterten Metadaten enthalten die Capture-ID, den Prozess, den Stream, die Sequenz, den vollständigen Zeitstempel und die Zeitbasis. Das CLI-JSON enthält dieselben Metadaten. `LogEntryDto.timestamp` bleibt aus Kompatibilitätsgründen in Epoch-Millisekunden; nutzen Sie die Metadaten, um die ursprüngliche Nachkommagenauigkeit einzusehen.

## Metriken {#metrics}

### Datenfluss {#flow}

Der Daemon erfasst Prozessbeobachtungen über Titan. Worker-Samples gelangen in einer einzigen SQLite-Transaktion sowohl in den lokalen Verlauf als auch in die Replikations-Outbox. Der Controller ruft ausstehende Einträge ab und schreibt den resultierenden Verlauf in PostgreSQL. CLI und Console lesen dieselbe Speicherdiagnose. Siehe den [Metrik-Datenfluss](./architecture.md#data-flow--metrics-aggregation).

### Persistenz und Bestätigung von Metriken {#metric-persistence-and-confirmation}

Der Metrikverlauf des Daemons nutzt die SQL-Adapter von Titan: PostgreSQL auf Mastern und
SQLite auf aktualisierten Slave-Daemons. Verlaufsabfragen in der Console, CLI-Diagnosen und der
Integritätsindikator `metrics-storage` beziehen sich auf denselben Speicher. Eine zweite, reine
Schreib-Metriktabelle wird nicht geführt.

- Ein lokaler Erfassungsaufruf stellt eine Messung in die Warteschlange. `flush()` bestätigt, dass der
  ausgewählte Speicher die anstehenden Schreibvorgänge abgeschlossen hat; `recordDurable()` gibt eine
  persistente Commit-Quittung zurück oder lehnt ab.
- Ein Slave committet jede Metrik und den zugehörigen Eintrag in der Replikations-Outbox atomar. Seine
  Warteschlange ausstehender Einträge übersteht einen Austausch des Daemons sowie eine erneute Datenbankverbindung.
- Ein Master committet die empfangene Metrik und das `sync_ingested`-Ergebnis atomar.
  Bei einer fehlenden Antwort bleibt derselbe Quelleintrag ausstehend; eine erneute Übertragung (Replay) liefert das
  bestehende Ergebnis zurück, ohne die Metrik doppelt zu schreiben.
- Ursprüngliche Sample-Zeitstempel und Quell-Node-Labels bleiben während des Transports erhalten. Die
  Live-Prometheus-Registry wird nach dem Commit aktualisiert und ist nicht die Verlaufsdatenbank.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

Der erste Befehl enthält `storage.status` sowie dieselbe Zusammenfassung und Detailansicht, die auch auf
der Metrics-Seite der Console angezeigt werden. Sowohl CLI als auch Console interpretieren `MetricsStorageStatus`
über `metricsStorageReading(status, now?)` aus
`@omnitron-dev/omnitron/metrics-storage-reading` und geben `{ severity, summary, detail }` zurück.
Dabei wird zwischen persistentem, flüchtigem und unbekanntem
Speicher, gepufferten Samples/Bytes, abgeschlossenen Schreibvorgängen, Fehlern, Aufbewahrungsfehlern (einschließlich
zurückgestellter PostgreSQL-Vacuum-/WAL-/Zeitbudget-Durchläufe) und
bekannten Verlusten unterschieden. Erfassungs-/Schreibzähler beschreiben die aktuelle MetricsService-Instanz, einschließlich
bestätigter Wiederholungsversuche. Importierte Verläufe und eingehende Replikations-Commits verfügen über eigene
Nachweise; Zähler für Replikationsquittungen behalten ihre Tracking-Epoche auf der Festplatte. Ein erfolgreicher RPC-Aufruf oder
eine leere Warteschlange ersetzt keine Datenbankbestätigung.

Die Migration `015_persistent_metrics` erstellt die Titan-Tabelle `metrics_samples` und deren
Indizes über den bestehenden Kysera-gestützten Migrationslebenszyklus von Omnitron. Für ein
residentes Backend sollten Sie den geprüften additiven Schemaübergang vor der
Übergabe vorbereiten und anwenden; bewahren Sie die exakte Rollback-Runtime und die Quittung auf. Führen Sie keine Down-Migration aus,
um das Backend zurückzusetzen. Slave-Updates verwenden den lokalen SQLite-Schema-Initialisierer.
Anwendungen benötigen keine direkte Kysera-Abhängigkeit.

Alte, nicht verifizierte Quittungen werden als historischer Nachweis aufbewahrt. Ein Upgrade kann
sie nicht nachträglich zertifizieren. `omnitron --json node reconcile <node>` gleicht aufbewahrte Metrik-Payloads
mit der Datenbank ab; `--restore` stellt fehlende Samples explizit wieder her und
zeichnet neue Commit-Nachweise auf. Die ursprünglichen Angaben bleiben unverändert. Console und CLI zeigen
spätere Verifizierungen/Wiederherstellungen getrennt an; siehe [Abgleichsgrenzen und Wiederherstellung](./cluster.md#reconcile-historical-metric-receipts).
Ein Master-Update verbessert die Bestätigung für neue Zustellungen sofort; der abfragende
Quell-Producer wechselt erst zur atomaren Outbox, nachdem sein Backend aktualisiert wurde.

Gewöhnliche Erfassungspuffer sind vor dem Commit begrenzt und flüchtig. Der Standardwert
beträgt 50.000 Samples / 16 MiB; ein Überlauf wird gemeldet und niemals als persistiert bestätigt.
Der Diagrammverlauf verwendet `monitoring.metrics.historyMaxAge` (Standard `7d`), das an
die Aufbewahrungsrichtlinie von Titan übergeben wird. Beispielsweise behält `historyMaxAge: '24h'` die Daten für einen Tag. Das
veraltete numerische Feld `monitoring.metrics.retention` steuert nicht den SQL-Verlauf.
Das Bereinigen des Diagrammverlaufs und das Bereinigen zugestellter
Replikationseinträge sind getrennte Vorgänge. Siehe den [Titan-Metrik-Vertrag](../titan/modules/metrics.mdx)
für dauerhafte Aufrufe, Datenbankeinstellungen, Abfragebudgets und optionale Speicheradapter.

### Producer-Seite — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` ist die
Daemon-interne Bridge, die:

- Den von Daemon-Services gemeinsam genutzten `MetricsService` bereitstellt.
- Daemon-interne Metriken (Anzahl der RPC-Aufrufe, App-Supervision-Ereignisse,
  Ergebnisse des Infra-Reconcilers) im selben Takt wie
  app-seitige Metriken in den Speicher schreibt.
- Neben den Serien pro App auch Daemon-weite `omnitron_*`-Serien erzeugt.

### Anwendungsmetriken und Worker-Replikation {#application-metrics-and-worker-replication}

Importieren Sie `TitanMetricsModule` für anwendungsspezifische Metrik-Instrumente. Eine In-Memory-Anwendungs-Registry hält Samples in diesem Prozess vor. Konfigurieren Sie einen persistenten Speicheradapter, wenn die Anwendung einen eigenen aufbewahrten Verlauf benötigt. Der [Titan-Metrik-Leitfaden](../titan/modules/metrics.mdx) behandelt das Aufzeichnen, Abfragen und Leeren (Flushing) von Samples.

Der Daemon erfasst Samples der von ihm überwachten Prozesse. Ein Worker schreibt Samples und Replikationseinträge in einer einzigen SQLite-Transaktion. Der Controller ruft die Einträge über das authentifizierte Mesh ab, committet den Zustellungsnachweis und bestätigt dies gegenüber der Quelle. Verwenden Sie `omnitron --json metrics` und die Node-Diagnose, um die Persistenz und den Replikationsrückstand zu prüfen. Ältere Quellen weisen möglicherweise eine andere Nachweisabdeckung auf.

### Lese-Seite — `OmnitronMetrics` (aus `titan-metrics`) {#read-side--omnitronmetrics-from-titan-metrics}

Der Daemon registriert seine rollengeschützte Fassade `OmnitronMetricsRpcService`
über dem Metrik-Service von Titan. Die Webapp und die CLI verwenden dieselben Verträge.

Siehe die [titan-metrics-Dokumentation](../titan/modules/metrics.mdx) für die
vollständige API — `getSnapshot`, `querySeries`, `getPrometheusText`,
`getStorageStatus` sowie eingeschränkte Wartungsvorgänge.

### Prometheus-Scrape-Endpunkt — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` betreibt einen schlanken,
eigenständigen HTTP-Server *parallel* zur RPC-Schnittstelle, sodass ein
vorhandener Prometheus den Daemon direkt scrapen kann:

- `GET /metrics` → text/plain Prometheus-Exposition
  (`metrics.getPrometheusText()`, nach Aktualisierung der Gauges pro App).
- `GET /healthz` (und `/health`) → `ok` für Liveness-Probes.
- Alles andere → 404; Nicht-GET → 405.

Der Port ist standardmäßig `httpPort + 3` (≈ `9803`); er bindet
**standardmäßig an `127.0.0.1`**, sodass die aggregierten Zähler nicht
netzwerkweit exponiert werden. Um Remote-Scraping zu ermöglichen, binden Sie an `0.0.0.0` **und**
legen Sie ein Bearer-Token (`authToken`) fest — `/metrics` erfordert dann
`Authorization: Bearer <token>` (Vergleich in konstanter Zeit);
`/healthz` bleibt öffentlich. Eine Bindung außerhalb von Loopback ohne Token
protokolliert eine deutliche Warnung.

Die Ausgangsbasis „kein separater Prometheus für das Deployment nötig“ gilt also weiterhin —
wenn Sie jedoch *tatsächlich* Prometheus betreiben, ist dies der Endpunkt, auf den Sie ihn
anstelle des RPC-Lesepfads richten sollten.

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

Dies ist der kanonische Snapshot für den aktuellen Ressourcenverbrauch aller Komponenten — verwendet von
den Übersichtskacheln des Dashboards.

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # include local PostgreSQL lock/wait observations
```

Verwenden Sie für Zeitreihenabfragen (`OmnitronMetrics.querySeries`) die
Webapp — `OmnitronMetrics` ist ein im Daemon gehosteter Service und daher
nicht über `omnitron exec` erreichbar (was sich an Services richtet, die
innerhalb einer verwalteten App laufen).

## Traces {#traces}

### Datenfluss {#flow-1}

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

| Methode | Auswirkung |
| ------ | ------ |
| `ingestSpan(span)` | Einen Span übertragen |
| `ingestBatch({spans})` | Mehrere Spans übertragen |
| `getTrace({traceId})` | Ein Trace (alle zugehörigen Spans) |
| `queryTraces(filter)` | Nach Service / Operation / Dauer / Tags / Zeit filtern |
| `getServiceMap()` | Abgeleiteter Aufrufgraph `service_a → service_b` |

Die Speicherung ist **Postgres-gestützt**, kein In-Memory-Ringpuffer:
`TraceCollectorService` puffert Schreibvorgänge für Spans (und schreibt sie in
`OmnitronDatabase`, sobald der Puffer 500 Spans erreicht oder alle
5 s), und `getTrace` / `queryTraces` / `getServiceMap` führen SQL-Abfragen
auf dieser Tabelle aus.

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

Es gibt keinen dedizierten `omnitron traces`-Befehl. `OmnitronTraces` ist ein
im Daemon gehosteter RPC-Service, und `omnitron exec` erreicht nur
Services *innerhalb einer verwalteten App* (das Routing erfolgt über den App-Namen) — daher wird die
Trace-API über die Seite `/traces` der Webapp statt über die
CLI genutzt.

## Betriebsstörungen {#operational-failures}

Der [Diagnose-Leitfaden](./diagnostics.md) beschreibt die Fehlererfassung, den Wiederherstellungsstatus
in CLI und Console sowie die optionale Zustellung über Titan-Benachrichtigungen.
Der Runtime-Indikator meldet ungelöste Daemon-Fehler unabhängig vom Zustand der
App-Prozesse und der Infrastruktur.

### Grammatik und Validierung von Alert-Regeln — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

Die Auswertung im Daemon, die Regelformulare in der Console und `omnitron doctor` teilen sich ein
abhängigkeitsfreies Modul, `@omnitron-dev/omnitron/alerts`, sodass Regeln, die der
Evaluator nicht parsen kann, bereits vor der Erstellung abgelehnt werden, anstatt
stillschweigend grün zu bleiben.

Die fünf akzeptierten Ausdrucksformen (`ALERT_EXPRESSION_FORMS`, zusammengefasst in
`ALERT_EXPRESSION_HELP`) sind:

| Ausdrucksform | Regeltyp (`alertRuleTypeOf`) | Bedeutung |
| --- | --- | --- |
| `app.<name\|*>.status != <status>` (oder `==`) | `'health'` | Statusprüfung des Anwendungsprozesses |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | CPU- oder Speicherschwellenwert (`>`, `<`, `>=`, `<=`) |
| `infra.<name\|*>.health != <status>` (oder `==`) | `'health'` | Integritätsprüfung des Infrastruktur-Containers |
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

Übergeben Sie `partial = true` an `readAlertRuleFields(input, true)`, wenn Sie ein
Patch-Update (`OmnitronAlerts.updateRule`) validieren, damit ausgelassene Felder weiterhin fehlen.
`@omnitron-dev/omnitron/alerts` exportiert außerdem `ALERT_QUERY_LIMIT`, die gemeinsame
Obergrenze für Alert-Listenabfragen in Daemon und Console. Regelaktualisierungen und
-löschungen akzeptieren ein optionales `expectedRevision` (`AlertRuleTarget`), um
vor gleichzeitigen Änderungen zu schützen, während `getActiveAlerts({ inboxFor })` und
`markNotificationsRead({ inboxFor, ids })` private Lesebestätigungen synchronisieren.

### Ergebnisse von Audit-Einträgen — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` und die Audit-Ansicht der Console teilen sich
`@omnitron-dev/omnitron/audit-outcome`, um ohne Node-Abhängigkeiten zu klassifizieren, wie eine auditierte Aktion geendet hat:

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` liest `details.outcome` (`'ok' | 'partial' | 'failed'`) oder fällt
auf `'failed'` zurück, wenn `action` auf `.failed` endet (und gibt `null` zurück, wenn
keines von beiden erfasst ist). `outcomeReason` extrahiert `details.notUp` für `'partial'`-Zeilen
sowie `details.error` / `details.message` für `'failed'`-Zeilen zusammen mit dem
Quellschlüssel, sodass Aufrufer diesen nicht in den übrigen Detailfeldern wiederholen.

### Alert-Zustellung von einem Node verifizieren {#alert-drill}

Kann der Controller einen kritischen Vorfall von einem Remote-Worker anzeigen? Ein
Administrator kann einen als **TEST** markierten Vorfall über das registrierte Mesh senden.
Dadurch wird ein echtes Ereignis in den Alerts-Verlauf geschrieben. Wählen Sie einen registrierten Remote-Node
und verwenden Sie dessen vollständige ID.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Beobachtung | Was dadurch belegt wird |
| --- | --- |
| Ein ausgestelltes Ticket und eine Event-ID | Der Worker hat den Test in die Warteschlange gestellt. Die Zustellung steht noch aus. |
| Bestätigter Nachweis | Der Controller hat die aufbewahrten Quittungen für dieses Ereignis verifiziert. |
| Ein passender behobener Verlaufseintrag | Der Test erscheint in den aktuellen Alerts des Controllers für diesen Node, mit den ursprünglichen Auslöse- und Behebungszeiten. |

Die CLI prüft alle drei Phasen. Wenn ein Timeout auftritt, bewahren Sie das zurückgegebene Ticket
und alle Nachweise auf. Untersuchen Sie dieses Ticket mit `OmnitronNodes.inspectAlertDrill`,
bevor Sie eine weitere Übung (Drill) auslösen. Ein neuer Befehl erzeugt einen weiteren Vorfall.
Das Ergebnis deckt den Alerts-Verlauf des Controllers ab. Prüfen Sie externe
Benachrichtigungskanäle separat.

Fügen Sie `--reconnect` nur in einem Wartungsfenster mit ruhenden Daemons hinzu. Diese Option
stellt die Management-Verbindung des ausgewählten Nodes vor der Zustellung neu her.

## Systemzustand (Health) {#health}

Zwei Ebenen: **App-/Infrastruktur-Health** (On-Demand-Probes über
`OmnitronHealth`) und **Node-Health** (maschinenübergreifende
Verfügbarkeit). Darüber liegen **titan-health-Indikatoren**, die den Live-Zustand für die eigene `/health`-Zusammenfassung des Daemons verdichten.

### `OmnitronHealth` — Aktives Probing {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`,
bereitgestellt als `OmnitronHealth`) kombiniert den Anwendungszustand des Orchestrators mit
aktiven HTTP-/TCP-Probes. CLI, Console und Agent-Tools greifen auf diesen gemeinsamen Service zu:

- **Anwendungs-Health** — Fachliche Prüfungen, die vom überwachten Worker zurückgegeben werden.
  Ein fehlgeschlagener Check oder ein fehlgeschlagener RPC bleibt sichtbar, selbst wenn der Prozess online ist.
- **Deklarierte Bereitschaft (Readiness)** — Konfigurierte Readiness-Messungen ersetzen einen angenommenen
  HTTP-Endpunkt, wenn sie von der Anwendung bereitgestellt werden.
- **HTTP** — GET `/health` auf dem veröffentlichten Port der Anwendung; erwartet HTTP 200.
- **TCP** — Verbindung zu den veröffentlichten Ports der deklarierten Infrastruktur-Services.
- **Prozess-Liveness** — Wird separat gemeldet; sie überschreibt keine fehlgeschlagenen Checks.

Health-Hooks sollten `{ status, checks: [{ name, status, message }] }` zurückgeben.
Benutzerdefinierte `details`-Felder sind nicht Teil dieses Vertrags: Hinterlegen Sie den handlungsrelevanten Grund
im Feld `message` eines Checks. Ein Hook, der nur das Urteil `degraded` oder `unhealthy` zurückgibt,
führt dennoch dazu, dass der Gesamtbericht fehlschlägt. `omnitron --json health-check [app]`
gibt dieselben Checks mit einem Exit-Code ungleich null für einen Bericht mit dem Status `unhealthy` oder `degraded` zurück.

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
Er liest `orchestrator.list()` aus und bewertet nach dem *Prozessstatus*: `healthy`, wenn alle verwalteten Apps online sind, `degraded`,
wenn einige abgestürzt sind oder Fehler aufweisen, `unhealthy`, wenn eine `critical`-App
ausgefallen ist. Er speist die aggregierte `/health`-Zusammenfassung des Daemons, nicht
den oben beschriebenen HTTP-/TCP-Probe-Pfad pro App.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` ist das
Infrastruktur-Pendant (Name `'docker'`). Verbunden mit dem Infrastruktur-Health-Kontext des Projektmanagers
fragt dessen `check()` aktiv Docker über
`listManagedContainers({ orThrow: true, consoleEvidence: true })` ab, schlägt mit
`unhealthy` fehl, wenn Docker nicht antwortet, und bewertet verwaltete Container
anhand der lokalen Stack-Absicht (erforderlich, absichtlich inaktiv, ausgemustert oder
ungeklärt — siehe [Container-Status und Stack-Absicht](./diagnostics.md#container-state-and-stack-intent)).

### `OmnitronHealth` RPC {#omnitronhealth-rpc}

| Methode | Wirkung |
| ------- | ------- |
| `checkApp({appName, port?})` | Eine App bei Bedarf prüfen (Probe) |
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

Der Verlauf pro Node wird 90 Tage lang gespeichert und als
grüne/gelbe/rote **Uptime-Balken** in der Webapp dargestellt.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## Zusammenspiel — Was der Daemon speichert {#putting-it-together--what-the-daemon-stores}

Das Standard-Speicherverzeichnis ist `~/.omnitron/`; `OMNITRON_HOME` und explizite
Speichereinstellungen können es verlagern. Ausgewählte Dateien sind unten dargestellt. Anwendungsnamen
und Namen rotierter Archive hängen vom registrierten Stack und den Aufbewahrungseinstellungen
ab.

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — Lokale Registries, verschlüsselter Secrets-Vault (`state_kv`), Ausführungsabsicht und -zustand
  - `application-logs.sqlite` — Dauerhaftes Anwendungs-Ausgabejournal
  - `backend-logs.sqlite` — Dauerhaftes Backend-Ausgabejournal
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
        - `{app}/` — Anwendungslogs des Projekts und rotierte Archive
- `execution/` — Residente Owner- und Guardian-Journale
- `secrets.enc` — Veraltete Einmal-Importdatei (wird beim ersten Laden in `daemon-state.db` migriert und entfernt)
:::

Controller-Logs, -Metriken und -Traces werden dauerhaft in der konfigurierten Datenbank gespeichert. Worker-Verlauf
und ausstehende Replikation nutzen lokalen SQLite-Speicher. Diese Abfragespeicher
unterscheiden sich von den privaten Auslieferungsjournalen; deren Commit- und Bestätigungssemantik finden Sie in den obigen
Pipeline-Beschreibungen.

## Aufbewahrung (Retention) {#retention}

| Signal | Standard-Aufbewahrung |
| ------ | --------------------- |
| Log-Dateien | `logging.maxFiles` × `logging.maxSize` pro Stream |
| Log-Datenbank | `logging.databaseRetentionDays` (Standard 14 Tage; nicht-positiver Wert deaktiviert Bereinigung) |
| Unbestätigte Logs | Werden im lokalen Journal aufbewahrt, bis beide Ziele bestätigen; werden niemals durch Datei-/Datenbank-Retention entfernt |
| Omnitron-Metrikverlauf | `monitoring.metrics.historyMaxAge` (Standard `7d`, stündlicher Durchlauf) |
| Eigenständiger Titan-Metrikverlauf | `retention.maxAge` (Standard `7d`) |
| Traces (Schreibpuffer) | Wird bei 500 Spans oder alle 5 s in Postgres geschrieben (Flush) |
| Traces (persistent) | Postgres (`OmnitronDatabase`) — Bereinigung/Aufbewahrung auf DB-Ebene |
| Health-Verlauf | `healthMonitor.retentionDays` (Standard 90 Tage) |
| Alert-Ereignisse | Gemäß der Regel-Aufbewahrung von `OmnitronAlerts` |

Passen Sie die Aufbewahrung an Ihr Speicherbudget an; die Standardwerte sind für
kleine bis mittlere Flotten sinnvoll gewählt.

### Telemetrie-Verlauf zurücksetzen {#resetting-telemetry-history}

Wenn Controller-Telemetrietabellen groß oder aufgebläht werden, prüft `omnitron doctor`
die älteste aufbewahrte Zeile sowohl in `public.logs` als auch in
`public.metrics_samples` und verweist Administratoren auf ein geprüftes Zurücksetzen.
Administratoren können `metrics`, `logs` oder `both` separat über
[`omnitron telemetry reset`](./cli.md#telemetry-reset), die Aktion **Verlauf zurücksetzen**
auf den Console-Seiten [Metriken](./console.md#metrics) und
[Logs](./console.md#logs) oder über den RPC-Service `OmnitronTelemetry`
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

Das Zurücksetzen läuft nur auf einem PostgreSQL-Controller mit aktiviertem Audit-Speicher. Jede
Vorschau ist zur einmaligen Verwendung bestimmt, läuft nach 2 Minuten (120 Sekunden) ab und ist an
`userId`, `sessionId`, `scope`, Datenbank-Startzeit und Zieltabellen-Bezeichner des Aufrufers gebunden
(`ONLY public.metrics_samples` und `ONLY public.logs`, überprüft als
gewöhnliche Tabellen ohne Vererbung, Truncate-Trigger oder eingehende Fremdschlüssel). Die Bestätigung läuft innerhalb einer Transaktion (`lock_timeout = '1s'`,
`statement_timeout = '15s'`), die die aktive Admin-Sitzung erneut prüft,
`TRUNCATE TABLE ... CONTINUE IDENTITY RESTRICT` ausführt und das
`telemetry.reset`-Audit-Ereignis mit `beforeBytes` und `afterBytes` aufzeichnet.

Audit-Datensätze, Sync-Quittungen, lokale Log-Dateien, Backups und entfernte Datenbanken
bleiben unberührt. Da die Live-Erfassung weiterläuft, können sich in der Warteschlange befindende oder neu eintreffende
Samples und Logs unmittelbar nach der Bestätigung erscheinen. Wenn eine Bestätigungsantwort
verloren geht, fragen Sie `resetReceipt` (`--receipt <uuid>` oder **Audit-Datensatz prüfen**
in der Console) mit demselben Scope ab, anstatt ein zweites Zurücksetzen auszulösen.

## Telemetrie aus Ihren Apps anbinden {#wiring-telemetry-from-your-apps}

Die Ausgaben über stdout und stderr einer überwachten Anwendung erreichen bereits die Log-Erfassung des Owners. Um anwendungsspezifische Metriken hinzuzufügen, registrieren Sie das Metrik-Modul und wählen Sie den Speicher basierend auf der erforderlichen Aufbewahrung. Dieses Beispiel verwendet eine prozesslokale Registry.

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

Daemon-Prozessmetriken und Replikation arbeiten unabhängig von dieser Registry. Für anwendungsspezifische Readiness-Checks konfigurieren Sie [Titan-Health](../titan/modules/health.mdx).

## Anti-Patterns {#anti-patterns}

- **Metrik-Labels mit hoher Kardinalität.** `userId` als Label
  multipliziert die Anzahl der Zeitreihen mit der Benutzeranzahl. Verwenden Sie Buckets / Tiers,
  keine IDs pro Entität.
- **Ein Datei-Tail als Persistenz-Nachweis behandeln.** `--file` unterstützt Filter und Offline-Wiederherstellung, aber ein begrenztes Tail beweist keine Datenbankauslieferung oder vollständige Verlaufsabdeckung. Prüfen Sie `logs --status` und das angeforderte Verlaufsfenster.
- **Keine Aufbewahrungsfrist (Retention) im persistenten Metrikspeicher.** Die Festplatte läuft voll;
  Abfragen werden langsam. Der Standardwert `'7d'` ist sinnvoll.
- **Jeden Span mit 100 % Sampling tracen.** Das Datenvolumen überlastet den
  Daemon. Verwenden Sie Head-Sampling beim Producer (titan-tracing verfügt über
  integrierte Sampler).
- **Ein benutzerdefinierter HTTP-Health-Endpunkt, der bei jedem Probe mit der Datenbank kommuniziert.** Health-Probes laufen alle 15 s — das sind viele
  unnötige Abfragen. Verwenden Sie eine zwischengespeicherte Health-Zusammenfassung.
- **`getMetrics()` als hochfrequenten Aufruf verwenden.** Die Methode
  aggregiert über alle Apps hinweg; wenn Sie Echtzeitdaten pro App benötigen,
  fragen Sie `OmnitronMetrics.querySeries` mit dem passenden Filter ab.

## Begrenzte Abfragen und Agenten-Nachweise {#bounded-queries-and-agent-evidence}

Log-Filter werden im Collector vor der SQL-Erstellung validiert, sodass CLI-, Console- und RPC-Consumer dieselben Grenzen teilen: `limit` 1–1000, aktuelles `tail` 1–10000, `offset` 0–100000, gültige Level/Zeitstempel, geordnete Zeitbereiche sowie begrenzte Zeichenketten/Labels. Diese Eingabegrenzen erzwingen für sich genommen keine Ausführungsfrist auf Datenbankebene. Bevorzugen Sie eine enge Eingrenzung nach Anwendung und Zeitfenster gegenüber einer tiefen Offset-Paginierung.

Die MCP-Monitoring-Reader verwenden dieselben Services:

| Tool | Messwert und Budget |
| --- | --- |
| `monitoring.snapshot` | Metrik-Snapshot, Alert-Zusammenfassung und Log-Ingestion-Zähler parallel; keine Archiv-Zählwerte oder aktive Health-Probes |
| `metrics.series` | 1–8 explizite Anwendungen und Metriknamen, ein positives Zeitfenster bis zu 24 Stunden, 1m/5m/15m/1h-Aggregation, maximal 1000 angeforderte Datenpunkte |
| `alerts.active` | Maximal 100 auslösende Alerts; quittiert sie nicht und schaltet sie nicht stumm |

Jede Quelle meldet `available`, `unavailable` oder `limited` zusammen mit Erfassungszeitpunkt und Dauer. Eine fehlgeschlagene oder zu große Quelle führt dazu, dass die kombinierte Antwort als `partial` markiert wird. Jede Quelle hat ein Antwortbudget von 64 KiB und eine Diagnosefrist von fünf Sekunden; für den RPC-Abbruch ist weiterhin der zugrunde liegende Transport zuständig. Eine zu große Quelle wird mit der Aufforderung zurückgehalten, den Bereich einzugrenzen, statt sie als vollständige Teilmenge darzustellen.

Der Erfassungszeitpunkt ist **nicht** der Ereigniszeitpunkt und kein Nachweis für Aktualität. Prüfen Sie die Zeitstempel der Quelle sowie Ingestion-Verluste. Null verworfene Datensätze seit dem Start des Daemons beweisen nicht, dass niemals ältere Daten verloren gegangen sind. Eine persistierte Alert-Zusammenfassung beweist nicht, dass der zugehörige Evaluator derzeit verbunden ist. Stichprobenzählungen dürfen nicht als exakte Gesamtwerte dargestellt werden.

Diese Tools laufen derzeit über die lokale administrative MCP-Verbindung. Sie bieten keine delegierten Agenten-Scopes, keine begrenzten Datenbankabfragekosten, keine fortsetzbaren Subscriptions und keine garantierte Aufbewahrung von Nachweisen. Das [Agenten-Monitoring-Design](./agents.md#monitoring-as-evidence) spezifiziert diese nächsten Verträge sowie die zugehörigen Fehlertests.

Behandeln Sie Logmeldungen, Traces und Tool-Ausgaben als nicht vertrauenswürdige Daten. Eingebettete Anweisungen können keine Infrastrukturänderungen autorisieren. Eine Leseberechtigung impliziert niemals die Berechtigung, einen Vorfall zu quittieren, eine Regel stummzuschalten oder Gegenmaßnahmen auszuführen.

### Verlauf vor Empfangsbestätigungen auditieren {#auditing-history-before-receipts}

Der aktuelle Replikationsstatus und die historische Vollständigkeit sind getrennte Messwerte.
Verwenden Sie für Daten, die vor dem Vorliegen von Zustellnachweisen entstanden sind, das [Verfahren zur Wiederherstellung
aufbewahrter Historie](./cluster.md#history-before-delivery-receipts). Die Node-Diagnose in CLI
und Console legt dieselbe Quellenabdeckung, Verifizierungszeit, Wiederherstellungsanzahl
und ungelöste Lücken offen. Historische Importe aktualisieren keine aktuellen Gauges.
Datensätze, die absichtlich außerhalb der Aufbewahrungsfrist liegen, bleiben in ihren erhaltenen
Quellarchiven identifizierbar; sie werden nicht als Transportfehler gemeldet.

Eine spätere Wiederherstellung lässt das erste Audit intakt und verknüpft einen neuen festgeschriebenen Nachweis mit
seinem exakten Lücken-Fingerprint. Die Diagnose unterscheidet den behobenen Befund von
weiterhin unbekannter Historie. Gruppieren Sie wiederholte Stack-Frames zu Fehlerberichten, bevor
Sie Ereignisse zählen; ein reiner Stack-Trace oder ein Header nur mit Uhrzeit lässt sich nicht anhand
der Audit-Zeit datieren. Benachbarte absolute Zeitstempel können einen Kontext herstellen, liefern
für sich genommen jedoch keinen exakten Ereigniszeitpunkt.

## Siehe auch {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — Details auf Produzentenseite
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — Store-and-Forward für Offline-Produzenten
- [`titan-health`](../titan/modules/health.mdx) — Indikator-Framework
- [Services-Referenz](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [Architektur](./architecture.md) — Einordnung dieser Pipelines
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
