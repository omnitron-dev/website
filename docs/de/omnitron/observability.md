---
sidebar_position: 10
id: "de/omnitron/observability"
slug: "/de/docs/omnitron/observability"
title: "Beobachtbarkeit"
description: "Wie Logs, Metriken, Traces und Health-Signale durch Omnitron fließen."
locale: "de"
canonicalId: "omnitron/observability"
canonicalSha256: "aa95c78e64c88352"
---

# Beobachtbarkeit {#observability}

Überwachte Anwendungen können Logs, Metriken, Traces und Health-Signale über Titan und Omnitron ausgeben. Welche Signale verfügbar sind, hängt von den Anwendungsmodulen, der Instrumentierung und dem konfigurierten Speicher ab. Ein laufender Daemon bedeutet nicht automatisch eine vollständige Instrumentierung. Die Grundkonfiguration erfordert kein separates Prometheus-, Loki- oder Tempo-Deployment.

Diese Seite beschreibt diese Pipelines durchgängig (End-to-End), damit Sie
wissen, an welcher Stellschraube Sie drehen und welchen Speicher Sie prüfen
müssen, wenn etwas schiefläuft.

Verifiziert anhand von `apps/omnitron/src/{observability,monitoring,services}/`.

## Die vier Pipelines {#the-four-pipelines}

| Signal | Zuständigkeit | Speicher | Bereitstellung |
| ------ | ------------- | -------- | -------------- |
| **Logs** | Titan-PM-Erfassung + `LogManager` + `LogCollectorService` | Private SQLite-Auslieferungsjournale; anwendungsspezifische Dateien; PostgreSQL/SQLite `logs` | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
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

Titan PM richtet die Ausgabeerfassung bereits vor der Bereitschaft ein, einschließlich für Worker, die durch einen Pool ersetzt werden. Ein einzelner UTF-8-Reader verarbeitet jede Pipe vom Start bis zum EOF. Eine fehlgeschlagene Initialisierung erfordert nicht, dass ein `WorkerHandle` existiert, bevor Ausgaben den Speicher erreichen. Stdout und Stderr verschiedener Prozessinstanzen werden getrennt zusammengesetzt. Derselbe kanonische Datensatz speist Dateien, die Datenbank und die Replikation.

Die lokalen Zustelldateien sind `data/application-logs.sqlite` und `data/backend-logs.sqlite` unterhalb des konfigurierten Omnitron-Speicherverzeichnisses. Sie verwenden SQLite-WAL mit `synchronous=FULL` und privaten Berechtigungen. Ausstehende Nachrichten und finalisierte Datensätze überstehen einen Prozesswechsel. Auf nicht bestätigte Logs wird keine Verdrängung nach dem Älteste-zuerst-Prinzip angewendet. Die Wiederherstellung prüft die Host-Boot- und Prozessstart-Identität des Writers, nicht nur dessen PID. Sie überprüft unvollständige Datensätze periodisch erneut, sodass ein vorheriges Backend, das nach der Übergabe abstürzt, diese nicht bis zu einem weiteren Neustart liegen lässt. Lässt sich die Lebensdauer des ursprünglichen Writers nicht verifizieren, bleiben diese Bytes mit einer expliziten Diagnose ausstehend; sie werden nicht finalisiert, solange ein Writer sie möglicherweise noch zusammensetzt. Unter macOS verwenden alle Prozess-Reader die Boot-Session-UUID und einen explizit in UTC erfassten Erstellungszeitstempel. Legacy-Zeitstempel haben ihre Zeitzone nicht beibehalten: Eine geänderte Darstellung oder eine gemischte Legacy-/UTC-Identität beweist nicht, dass der Writer beendet wurde. Seine unvollständigen Bytes bleiben ausstehend, bis ein natives Prozessende oder ein verifizierter Wechsel des Host-Boots beobachtet wird. Wenn die Erfassung ihr Journal nicht schreiben kann, wird die Pipe pausiert und derselbe Frame erneut versucht. Überwachen Sie die Speicherverfügbarkeit: Backpressure kann schließlich eine Anwendung blockieren, die weiter in eine volle Pipe schreibt.

Eine Datenbankantwort wird erst bestätigt, nachdem die umschließende Transaktion festgeschrieben wurde (Commit). Die PostgreSQL-Bestätigung erfordert `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` sowie eine protokollierte `logs`-Tabelle. Persistentes SQLite erfordert WAL mit `FULL`/`EXTRA` oder ein festplattenbasiertes Rollback-Journal mit `EXTRA`. Die lokalen Zeilen eines Slaves und die Replikations-Outbox teilen sich eine gemeinsame Transaktion. Wiederholungsversuche behalten die ursprünglichen IDs bei; widersprüchliche Inhalte unter einer vorhandenen ID werden beibehalten und gemeldet, niemals überschrieben.

Datenbank- und Outbox-Fehler verwenden den begrenzten Diagnose-Formatter von Titan, einschließlich der zugrunde liegenden Verbindungsfehler eines `AggregateError` mit leerer Meldung. Gängige Formen von Zugangsdaten werden geschwärzt. Eine fehlgeschlagene Bestätigung weist den aktuellen Drain zurück und behält dieselben Datensätze für einen späteren Wiederholungsversuch bei; sie läuft während der Owner-Bestätigung oder des Herunterfahrens nicht sofort in einer Schleife. Der CLI-Ingestions-Status und die Console verwenden denselben Messwert und zeigen Ingestions-, Lokal-Journal- und Owner-Journal-Fehler getrennt an. Ein von einem älteren Backend gemeldeter leerer Fehler ist dennoch ein Fehler, versehen mit dem expliziten Hinweis, dass seine Details nicht verfügbar sind.

Die Dateiprojektion verfügt über eine eigene Bestätigung. Vor dem Anhängen zeichnet das Journal die Dateiidentität und den ursprünglichen Offset auf. Nach einem Absturz werden übereinstimmende vollständige Bytes einmalig akzeptiert; ein nachweislich teilweises Anhängen wird ab diesem Offset erneut abgespielt (Replay). Nicht zugehörige oder ersetzte Bytes lösen eine Diagnose aus und bleiben unverändert erhalten. Rotation und Komprimierung werden mit Anhängevorgängen serialisiert. Die Dateiaufbewahrung kann bestätigte historische Archive gemäß `maxSize`/`maxFiles` entfernen; sie verdrängt jedoch keine ausstehenden Zustelldatensätze.

### Zeit und mehrzeilige Nachrichten {#time-and-multiline-messages}

- Eine strukturierte Nachricht behält ihren mitgelieferten Zeitstempel. PostgreSQL speichert Mikrosekunden; der ursprüngliche Zeitstempel bleibt zudem in den Erfassungsmetadaten erhalten. Die Sortierung erfindet niemals Sekundenbruchteile. Erfassungssequenz und stabile IDs sind von der Ereigniszeit getrennt.
- Unstrukturierte Nachrichten tragen den Zeitpunkt des ersten Lesevorgangs des Elternprozesses aus der Pipe. Dies ist die Erfassungszeit, kein Nachweis dafür, wann der Kindprozess den Text erzeugt hat. Das Datensatzdetail kennzeichnet `reported`, `captured`, `inferred` oder veraltete `observed`-Zeit.
- JSON-Zeilen definieren explizite Grenzen. Eingerückte Fortsetzungen und zusammenhängendes unstrukturiertes Stderr werden pro Prozess/Stream bis zur nächsten strukturierten Grenze oder 100 ms Leerlaufzeit zusammengesetzt. Beliebige Klartextausgaben besitzen kein universelles Nachrichten-Begrenzungsprotokoll; verwenden Sie zeilenumbruchbegrenztes strukturiertes JSON für exakte, anwendungsdefinierte Grenzen.
- Ein ausstehender mehrzeiliger Datensatz wird im Journal protokolliert, bevor er als akzeptiert gilt. Ein unterbrochener Owner hinterlässt diese Bytes wiederherstellbar. Physische Zeilen über 256 KiB verwenden verknüpfte Fragmente; überdimensionierte mehrzeilige Datensätze behalten eine Fortsetzungsreferenz. Fragmentgrenzen sind explizite Metadaten, kein verworfener Text.
- Formatierte Header, die nur eine Tageszeit enthalten, erfordern eine Datumsableitung. Historische undatierte Ausgaben bleiben unsicher; diese Implementierung erfindet nicht rückwirkend Zeitstempel für alte Dateien.

### Dateien und Startfehler {#files-and-startup-failures}

Eigenständige Apps schreiben `logs/{app}/app.log`; Projekt-Apps schreiben `projects/{project}/{stack}/logs/{app}/app.log`. Error- und Fatal-Datensätze gehen außerdem in `error.log`. JSON-Dateien enthalten `_omnitron`-Erfassungsmetadaten. Der Daemon schreibt `logs/omnitron.log`. Die Standardwerte bleiben `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true`; Überschreibungen pro App nutzen `observability.logging`.

Native Entry-Guards decken Importe und Initialisierung ab, bevor Titan verfügbar ist. Sie melden synchron einen strukturierten Fehler mit UTC-Zeit, ID, Komponente und Stack an Stderr und bewahren eine private Quelldatei unter `$OMNITRON_HOME/data/startup-failures` auf. Das nächste funktionierende Backend importiert diese Dateien über sein dauerhaftes Journal mit einem atomaren Import-Checkpoint. Ein wiederholter Start dupliziert die Zeile nicht. Bewahren Sie diese Quelldateien als Nachweis auf; ein Speicherfehler kann weiterhin Stderr als letztes verfügbares Ziel hinterlassen.

Der In-Memory-Tail ist eine begrenzte Komfortansicht. Datenbankverlauf, dauerhaft ausstehende Zustellung und rotierte Dateien besitzen unterschiedliche Aufbewahrungsfristen und Verfügbarkeiten; ein volles Live-Fenster ist kein Beweis dafür, dass keine weiteren Datensätze existieren.

Die Dateiprojektion während `LogManager.dispose()` verfügt standardmäßig über ein Zeitbudget von fünf Sekunden,
konfigurierbar über `LogManagerConfig.shutdownProjectionTimeoutMs`. Ein laufender Datensatz
wird beendet, bevor das Journal schließt; der nächste Datensatz wird zurückgestellt, wenn das
Budget abläuft. Dies begrenzt das Abarbeiten des Backlogs, nicht jedoch einen feststeckenden
Betriebssystem-I/O-Aufruf. Zurückgestellte Datensätze und Anhängeabsichten verbleiben in SQLite und werden nach dem
nächsten Start mit denselben IDs und Offsets erneut abgespielt. Gleichzeitige Disposal-Aufrufer warten auf denselben
Abschluss. Dies verhindert, dass ein großer Backlog abgeleiteter Dateien die
Beendigungsquittung des Owners auf unbestimmte Zeit blockiert; es verwirft oder bestätigt keine ungeschriebenen
Datensätze. Ein explizites `flush()` außerhalb der Freigabe wartet weiterhin auf die Dateiprojektion.

### Owner- und Supervisor-Journale {#owner-and-supervisor-journals}

Der residente Execution Owner besitzt die Worker-Pools auch dann, wenn das Backend ersetzt wird.
Sein strukturiertes Stdout enthält die Gründe für den Worker-Austausch (`max_lifetime`,
`request_count`, `memory_limit`, `memory_warning`) sowie Prozessbeendigungen. Werden
nur Stderr-Ausgaben aufbewahrt, gehen diese Ereignisse verloren, einschließlich Fehlern, die vom JSON-Logger ausgegeben werden.

Generierte launchd-Jobs behalten sowohl Stdout als auch Stderr bei. Im residenten Modus schreibt der
Owner nach `$OMNITRON_HOME/execution/owner-service.log` und der Backend-Guardian
nach `$OMNITRON_HOME/execution/supervisor.log` (unterhalb des konfigurierten
Execution-Verzeichnisses, falls überschrieben). Die programmatische Unit-Erzeugung kann ein
separates `stdoutLog` festlegen; andernfalls teilen sich beide Streams `stderrLog`. Verworfene,
relative sowie Steuerzeichen enthaltende Pfade werden abgelehnt. Generierte systemd-Units
leiten beide Streams explizit in das Journal:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Diese nativen Supervisor-Journale sind vom Anwendungs-Log-Archiv und seiner
Aufbewahrungsrichtlinie getrennt. Wenden Sie die Host-Journal-Aufbewahrung oder Dateirotation auf sie an.
Das Bearbeiten einer installierten Unit verbindet die Dateideskriptoren eines laufenden Prozesses nicht neu.
Prüfen Sie die alte und die neue Definition, bewahren Sie die ursprüngliche Runtime- und private
Konfiguration und planen Sie einen kontrollierten Owner-Neustart ein; dieser startet die Anwendungen
des Owners neu. Eine reine Backend-Übergabe lässt das Owner-Logging unverändert. Datensätze,
die bereits von einer älteren Unit verworfen wurden, lassen sich nicht rekonstruieren.

### `OmnitronLogs`-RPC {#omnitronlogs-rpc}

| Methode | Wirkung |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Einträge filtern und zurückgeben (Hinweis: Der Volltextfilter ist `search`, nicht `grep`; Paginierung mit `limit`/`offset`) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Die letzten `tail`-Einträge (Standard 100) in chronologischer Reihenfolge zurückgeben – per Polling für nahezu Echtzeit-Tailing abrufen |
| `getLogStats()` | Exakte gespeicherte Anzahlen und Archivbereich; eine analytische Abfrage, kein Polling-Health-Check |
| `getIngestionStats()` | Erfassungsfähigkeit, dauerhaft ausstehende Datensätze/Bytes, Owner-Fehler, letzter bestätigter DB-Commit und letzter Schreibfehler; kostengünstig per Polling abrufbar |

`streamLogs` ist ein pollingfreundlicher Aufruf für „aktuelle Einträge“ und kein
Push-Abonnement. `since` schließt seine Zeitstempelgrenze ein; deduplizieren Sie anhand der Zeilen-ID. Die Antwort ist durch `tail` begrenzt, verwenden Sie daher `queryLogs`, um vollständige historische Zeitfenster oder Bursts zu untersuchen, die größer als der Live-Tail sind.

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

### Diagnose interpretieren {#interpreting-diagnostics}

Console **Logs** und `omnitron logs --status` verwenden denselben Messwert von `OmnitronLogs.getIngestionStats()`. Der Status beschreibt das verbundene Backend; die Auswahl eines Remote-Nodes in der Log-Tabelle macht einen lokalen Ingestions-Zähler nicht zu einem Remote-Nachweis. Prüfen Sie die Node-Replikationsdiagnose für den Remote-Zustellpfad.

`lastCommitAt` ist ein erfolgreicher Datenbank-Commit, nicht der neueste Ereigniszeitstempel. `journal.pending` umfasst Datensätze, die auf ihre Zustellung warten, und `journal.assembling` kennzeichnet Nachrichten, die noch zusammengefügt werden. `ownerPending` ist der beobachtete Owner-Backlog. `lastError`, `ownerError` und Journal-Fehler erklären Fehlerursachen; eine Null in einem nicht verfügbaren oder älteren Backend wird niemals als Nachweis herangezogen. Zähler beschreiben die Lebensdauer dieses Collectors, nicht den Beweis, dass historische Daten niemals verloren gingen.

`capture: legacy-owner` bedeutet explizit, dass dem laufenden Owner das dauerhafte Protokoll fehlt. Ein reines Backend-Update kann dessen alte Kürzungen, den flüchtigen Ereignis-Backlog oder fehlende Pipe-Zeitstempel nicht beheben. Die Aktualisierung des Owners erfordert einen genehmigten Anwendungsneustart. Verwenden Sie kein Legacy-Backend mit einem neuen Owner als stilles Rollback: Stellen Sie ein zusammenpassendes Owner/Backend-Paar wieder her und bewahren Sie dabei alle Journale auf.

Sichern Sie vor dem Ersetzen eines Legacy-Owners das exakte Owner/Backend-Release-Paar,
die Supervision-Konfiguration, das Anwendungsinventar, die Neustart-Konfiguration sowie Online-SQLite-Backups.
Bereiten Sie den Kandidaten und das Rollback mit demselben Abhängigkeitsabschluss (Dependency Closure) vor.
Lesen Sie vor dem Stoppen der Anwendungen deren Bootstrap-Deklarationen in isolierten Prozessen
mit dem Kandidaten, der tatsächlichen Node-Programmdatei und den Preload-Argumenten des Hosts sowie
dem Arbeitsverzeichnis des Daemons aus. Eine reine Paket-Import-Prüfung testet das Laden von
Kindprozessen nicht. Framework-Preloads müssen auch dann aus der installierten Runtime aufgelöst werden,
wenn der Daemon sein Arbeitsverzeichnis wechselt; bewahren Sie das Verzeichnis, das von
Anwendungsdefinitionen gesehen wird.
Fahren Sie die Anwendungen geordnet herunter (Drain), stoppen Sie beide Supervisoren, ersetzen Sie Owner und Backend
als ein geprüftes Paar und stellen Sie anschließend das gespeicherte Inventar und den Watch-Status wieder her. Ein Owner-Neustart
kann bestehende Pipes und Worker-Threads nicht übertragen; er benötigt ein kontrolliertes
Anwendungswartungsfenster, selbst wenn reguläre Backend-Übergaben nahtlos erfolgen.

Akzeptieren Sie den Übergang erst, nachdem CLI und Console eine dauerhafte Erfassung melden, die Datenbank
einen bestätigten Commit aufweist, keine Owner-/Journal-Fehler vorliegen und ausstehende Datensätze
bestätigt wurden. Überprüfen Sie Anwendungszustand, RPC-/Replikationsfortschritt und unveränderliche
Experiment-Identitäten als separate Prüfungen. Ein laufender Prozess allein reicht nicht aus.
Ein Rollback stellt das gespeicherte Release-Paar und die Supervision-Konfiguration wieder her und behält
alle aktuellen Daten und Zustelljournale bei; stellen Sie keinen alten Datenbank-Snapshot über
neuere Schreibvorgänge hinweg wieder her. Historische Datensätze ohne ursprünglichen Erfassungsnachweis behalten diese
Einschränkung auch nach dem Upgrade; ihre ursprünglichen Zeitstempel lassen sich durch Umbenennung nicht
rekonstruieren.

Die kompakten Log-Zeilen zeigen die Ereigniszeit; erweiterte Metadaten enthalten Erfassungs-ID, Prozess, Stream, Sequenz, vollständigen Zeitstempel und Zeitbasis. Das CLI-JSON enthält dieselben Metadaten. `LogEntryDto.timestamp` bleibt aus Kompatibilitätsgründen in Epoch-Millisekunden; nutzen Sie die Metadaten, um die ursprüngliche Genauigkeit der Sekundenbruchteile zu prüfen.

## Metriken {#metrics}

### Datenfluss {#flow}

Der Daemon erfasst Prozessbeobachtungen über Titan. Worker-Messwerte gelangen in einer einzigen SQLite-Transaktion sowohl in den lokalen Verlauf als auch in die Replikations-Outbox. Der Controller ruft ausstehende Einträge ab und schreibt den resultierenden Verlauf in PostgreSQL. CLI und Console lesen dieselbe Speicherdiagnose. Siehe den [Metrik-Datenfluss](./architecture.md#data-flow--metrics-aggregation).

### Metrikpersistenz und -bestätigung {#metric-persistence-and-confirmation}

Der Metrikverlauf des Daemons nutzt die SQL-Adapter von Titan: PostgreSQL auf Masters und SQLite auf aktualisierten Slave-Daemons. Verlaufsabfragen der Console, CLI-Diagnosen und der Health-Indikator `metrics-storage` beziehen sich auf genau diesen Speicher. Eine zweite, reine Schreib-Metriktabelle wird nicht geführt.

- Ein lokaler Erfassungsaufruf stellt einen Messwert in die Warteschlange. `flush()` bestätigt, dass der ausgewählte Speicher die eingereihten Schreibvorgänge abgeschlossen hat; `recordDurable()` gibt eine persistente Commit-Quittung zurück oder lehnt ab.
- Ein Slave führt für jede Metrik und ihren Replikations-Outbox-Eintrag ein atomares Commit durch. Seine Warteschlange ausstehender Einträge übersteht den Austausch des Daemons sowie eine erneute Datenbankverbindung.
- Ein Master führt für die empfangene Metrik und das `sync_ingested`-Ergebnis ein atomares Commit durch. Eine fehlende Antwort lässt denselben Quelleintrag ausstehend; eine Wiederholung gibt das vorhandene Ergebnis zurück, ohne die Metrik doppelt zu schreiben.
- Ursprüngliche Zeitstempel der Messwerte und Quellknoten-Labels bleiben beim Transport erhalten. Die Live-Prometheus-Registry wird nach dem Commit aktualisiert und ist nicht die Verlaufsdatenbank.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

Der erste Befehl enthält `storage.status` sowie dieselbe Zusammenfassung und Detailansicht, die auf der Seite „Metrics“ der Console angezeigt wird. Er unterscheidet zwischen persistentem, flüchtigem und unbekanntem Speicher, eingereihten Messwerten/Bytes, abgeschlossenen Schreibvorgängen, Fehlern, Aufbewahrungsfehlern und bekannten Verlusten. Erfassungs- und Schreibzähler beschreiben die aktuelle MetricsService-Instanz einschließlich bestätigter Wiederholungsversuche. Importierte Verläufe und eingehende Replikations-Commits verfügen über eigene Nachweise; Zähler für Replikationsquittungen behalten ihre Tracking-Epoche auf dem Datenträger bei. Ein erfolgreicher RPC-Aufruf oder eine leere Warteschlange ersetzt keine Datenbankbestätigung.

Die Migration `015_persistent_metrics` erstellt die Tabelle `metrics_samples` von Titan sowie deren Indizes über den bestehenden, auf Kysera basierenden Migrations-Lebenszyklus von Omnitron. Bereiten Sie bei einem residenten Backend den geprüften additiven Schemaübergang vor der Übergabe vor und wenden Sie ihn an; bewahren Sie die exakte Rollback-Runtime und -Quittung auf. Führen Sie keine Down-Migration aus, um ein Rollback des Backends durchzuführen. Slave-Updates verwenden den lokalen SQLite-Schema-Initialisierer. Anwendungen benötigen keine direkte Kysera-Abhängigkeit.

Alte, nicht verifizierte Quittungen werden als historische Nachweise aufbewahrt. Ein Upgrade kann sie nicht nachträglich zertifizieren. `omnitron --json node reconcile <node>` vergleicht aufbewahrte Metrik-Payloads mit der Datenbank; `--restore` stellt fehlende Messwerte explizit wieder her und zeichnet neue Commit-Nachweise auf. Ursprüngliche Angaben bleiben unverändert. Console und CLI zeigen spätere Verifizierungen bzw. Wiederherstellungen separat an; siehe [Grenzen des Abgleichs und Wiederherstellung](./cluster.md#reconcile-historical-metric-receipts). Ein Master-Update verbessert die Bestätigung für neue Zustellungen sofort; der abfragende Producer auf der Quellseite wechselt erst nach einem Update seines Backends zur atomaren Outbox.

Normale Erfassungspuffer sind vor dem Commit begrenzt und flüchtig. Der Standardwert beträgt 50.000 Messwerte / 16 MiB; ein Überlauf wird gemeldet und niemals als persistiert bestätigt. Der Diagrammverlauf verwendet `monitoring.metrics.historyMaxAge` (Standard `7d`), das an die Aufbewahrungsrichtlinie von Titan übergeben wird. Beispielsweise bewahrt `historyMaxAge: '24h'` einen Tag auf. Das veraltete numerische Feld `monitoring.metrics.retention` steuert nicht den SQL-Verlauf. Das Bereinigen des Diagrammverlaufs und das Bereinigen zugestellter Replikationseinträge sind getrennte Vorgänge. Informationen zu dauerhaften Aufrufen, Datenbankeinstellungen, Abfragebudgets und optionalen Speicheradaptern finden Sie im [Titan-Metrikvertrag](../titan/modules/metrics.mdx).

### Producer-Seite — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` ist die daemon-interne Bridge, die:

- Den von Daemon-Diensten gemeinsam genutzten `MetricsService` bereitstellt.
- Daemon-interne Metriken (RPC-Aufrufzähler, App-Überwachungsereignisse, Ergebnisse des Infra-Reconcilers) im selben Takt wie app-seitige Metriken in den Speicher überträgt.
- Neben den app-spezifischen Zeitreihen auch `omnitron_*`-Zeitreihen auf Daemon-Ebene erzeugt.

### Anwendungsmetriken und Worker-Replikation {#application-metrics-and-worker-replication}

Importieren Sie `TitanMetricsModule` für anwendungsspezifische Instrumente. Eine In-Memory-Anwendungsregistry hält Messwerte in diesem Prozess vor. Konfigurieren Sie einen persistenten Speicheradapter, wenn die Anwendung einen eigenen aufbewahrten Verlauf benötigt. Der [Titan-Metrikleitfaden](../titan/modules/metrics.mdx) behandelt das Aufzeichnen, Abfragen und Leeren (Flushing) von Messwerten.

Der Daemon erfasst Messwerte der von ihm überwachten Prozesse. Ein Worker schreibt Messwerte und Replikationseinträge in einer einzigen SQLite-Transaktion. Der Controller ruft Einträge über das authentifizierte Mesh ab, führt für den Zustellungsnachweis ein Commit durch und bestätigt dies gegenüber der Quelle. Verwenden Sie `omnitron --json metrics` sowie die Knotendiagnose, um die Persistenz und den Replikationsrückstand zu prüfen. Ältere Quellen können eine abweichende Nachweisabdeckung aufweisen.

### Leseseite — `OmnitronMetrics` (aus `titan-metrics`) {#read-side--omnitronmetrics-from-titan-metrics}

Der Daemon registriert seine rollengeschützte `OmnitronMetricsRpcService`-Fassade über dem Metrikdienst von Titan. Die Webapp und die CLI verwenden dieselben Verträge.

Die vollständige API — `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus` sowie eingeschränkte Wartungsoperationen — finden Sie in der [titan-metrics-Dokumentation](../titan/modules/metrics.mdx).

### Prometheus-Scrape-Endpunkt — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` betreibt *neben* der RPC-Oberfläche einen kompakten eigenständigen HTTP-Server, sodass ein vorhandener Prometheus den Daemon direkt abfragen (scrapen) kann:

- `GET /metrics` → Prometheus-Exposition als text/plain (`metrics.getPrometheusText()`, nach Aktualisierung der app-spezifischen Gauges).
- `GET /healthz` (und `/health`) → `ok` für Liveness-Probes.
- Alles andere → 404; andere Methoden als GET → 405.

Der Port ist standardmäßig `httpPort + 3` (≈ `9803`); er bindet **standardmäßig an `127.0.0.1`**, damit die aggregierten Zähler nicht netzwerkweit exponiert werden. Für Remote-Scraping binden Sie an `0.0.0.0` **und** setzen ein Bearer-Token (`authToken`) — `/metrics` erfordert dann `Authorization: Bearer <token>` (Vergleich in konstanter Zeit); `/healthz` bleibt öffentlich. Eine Bindung an eine Nicht-Loopback-Adresse ohne Token protokolliert eine deutliche Warnung.

Die Grundannahme „kein separates Prometheus-Deployment erforderlich“ gilt also weiterhin — wenn Sie *jedoch* Prometheus betreiben, ist dies der Endpunkt, auf den Sie es verweisen sollten, statt auf den RPC-Lesepfad.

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

Dies ist der kanonische Snapshot darüber, „was alle gerade nutzen“ — er wird von den Übersichtskacheln des Dashboards verwendet.

### CLI {#cli-1}

```bash
omnitron metrics                    # all apps
omnitron metrics api                # one app
omnitron --json metrics             # NDJSON
```

Verwenden Sie für Zeitreihenabfragen (`OmnitronMetrics.querySeries`) die Webapp — `OmnitronMetrics` ist ein vom Daemon gehosteter Dienst und daher nicht über `omnitron exec` erreichbar (das sich an Dienste innerhalb einer verwalteten App richtet).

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

| Methode | Wirkung |
| ------ | ------ |
| `ingestSpan(span)` | Einen Span senden |
| `ingestBatch({spans})` | Mehrere Spans senden |
| `getTrace({traceId})` | Ein Trace (alle zugehörigen Spans) |
| `queryTraces(filter)` | Nach Service / Operation / Dauer / Tags / Zeit filtern |
| `getServiceMap()` | Abgeleiteter Aufrufgraph `service_a → service_b` |

Der Speicher ist **Postgres-gestützt** und kein In-Memory-Ringpuffer: `TraceCollectorService` puffert Spans beim Schreiben (und leert den Puffer in `OmnitronDatabase`, sobald 500 Spans erreicht sind oder alle 5 s), und `getTrace` / `queryTraces` / `getServiceMap` führen SQL-Abfragen gegen diese Tabelle aus.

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

Es gibt keinen eigenen `omnitron traces`-Befehl. `OmnitronTraces` ist ein vom Daemon gehosteter RPC-Dienst, und `omnitron exec` erreicht nur Dienste *innerhalb einer verwalteten App* (das Routing erfolgt nach App-Namen) — daher wird die Trace-API von der `/traces`-Seite der Webapp statt über die CLI genutzt.

## Betriebsfehler {#operational-failures}

Der [Diagnoseleitfaden](./diagnostics.md) beschreibt die Fehlererfassung, den Wiederherstellungsstatus in CLI und Console sowie die optionale Zustellung über Titan-Benachrichtigungen. Der Runtime-Indikator meldet ungelöste Daemon-Fehler unabhängig vom Zustand der App-Prozesse und der Infrastruktur.

### Alarmzustellung von einem Knoten aus überprüfen {#alert-drill}

Kann der Controller einen kritischen Vorfall von einem Remote-Worker anzeigen? Ein Administrator kann einen als **TEST** markierten Vorfall über das registrierte Mesh senden. Dadurch wird ein echtes Ereignis in den Alerts-Verlauf geschrieben. Wählen Sie einen registrierten Remote-Knoten aus und verwenden Sie dessen vollständige ID.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Beobachtung | Was damit nachgewiesen wird |
| --- | --- |
| Ein ausgestelltes Ticket und eine Ereignis-ID | Der Worker hat den Test in die Warteschlange gestellt. Die Zustellung steht noch aus. |
| Bestätigte Nachweise | Der Controller hat die aufbewahrten Quittungen für dieses Ereignis verifiziert. |
| Ein passender aufgelöster Verlaufseintrag | Der Test erscheint in den aktuellen Alerts des Controllers für diesen Knoten, mit den ursprünglichen Auslöse- und Auflösungszeiten. |

Die CLI prüft alle drei Phasen. Wenn es zu einer Zeitüberschreitung kommt, bewahren Sie das zurückgegebene Ticket und alle Nachweise auf. Untersuchen Sie dieses Ticket mit `OmnitronNodes.inspectAlertDrill`, bevor Sie einen weiteren Testlauf auslösen. Ein neuer Befehl erzeugt einen weiteren Vorfall. Das Ergebnis deckt den Alerts-Verlauf des Controllers ab. Prüfen Sie externe Benachrichtigungskanäle separat.

Fügen Sie `--reconnect` nur in einem Wartungsfenster mit ruhenden Daemons hinzu. Diese Option stellt die Management-Verbindung des ausgewählten Knotens vor der Zustellung neu her.

## Systemzustand (Health) {#health}

Zwei Ebenen: **App-/Infrastruktur-Health** (On-Demand-Probes über
`OmnitronHealth`) und **Node-Health** (maschinenübergreifende
Verfügbarkeit). Darüber liegen **titan-health-Indikatoren**, die den
Live-Zustand für die eigene `/health`-Zusammenfassung des Daemons aggregieren.

### `OmnitronHealth` – Aktives Probing {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`,
bereitgestellt als `OmnitronHealth`) kombiniert den Anwendungszustand des
Orchestrators mit aktiven HTTP-/TCP-Probes. CLI, Console und Agenten-Tools
greifen auf diesen gemeinsamen Service zu:

- **Anwendungs-Health** – fachliche Prüfungen, die vom überwachten Worker
  zurückgegeben werden. Eine fehlgeschlagene Prüfung oder ein fehlgeschlagener
  RPC bleibt sichtbar, auch wenn der Prozess online ist.
- **Deklarierte Readiness** – konfigurierte Readiness-Messungen ersetzen einen
  angenommenen HTTP-Endpunkt, sobald sie von der Anwendung bereitgestellt
  werden.
- **HTTP** – GET `/health` am veröffentlichten Port der Anwendung; erwartet wird
  HTTP 200.
- **TCP** – Verbindungsaufbau zu den veröffentlichten Ports der deklarierten
  Infrastruktur-Services.
- **Prozess-Liveness** – wird separat gemeldet und überschreibt keine
  fehlgeschlagenen Prüfungen.

Health-Hooks sollten `{ status, checks: [{ name, status, message }] }`
zurückgeben. Benutzerdefinierte `details`-Felder sind nicht Teil dieses
Contracts: Schreiben Sie den handlungsrelevanten Grund in das Feld `message`
der jeweiligen Prüfung. Ein Hook, der lediglich ein Urteil als `degraded` oder
`unhealthy` zurückgibt, führt dennoch dazu, dass der Gesamtbericht fehlschlägt.
`omnitron --json health-check [app]` liefert dieselben Prüfungen zurück und
beendet sich bei einem `unhealthy`- oder `degraded`-Bericht mit einem
Exit-Code ungleich null.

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
titan-health-Indikator (Name `'apps'`) – **kein** Netzwerk-Prober. Er liest
`orchestrator.list()` aus und bewertet nach *Prozessstatus*: `healthy`, wenn
alle verwalteten Apps online sind, `degraded`, wenn einige abgestürzt sind oder
Fehler melden, und `unhealthy`, wenn eine als `critical` eingestufte App
ausgefallen ist. Er speist die aggregierte `/health`-Zusammenfassung des
Daemons, nicht den oben beschriebenen HTTP-/TCP-Probe-Pfad pro App.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` ist das
Infrastruktur-Gegenstück (Name `'docker'`). Er liest
`InfrastructureService.getState()` aus und aggregiert den gemeldeten `status`
bzw. `health` jedes verwalteten Containers – er führt selbst keine
Docker-Healthchecks aus und fällt auch nicht auf eine TCP-Probe zurück,
sondern meldet den zwischengespeicherten Zustand des Infrastruktur-Services.

### `OmnitronHealth` RPC {#omnitronhealth-rpc}

| Methode | Wirkung |
| ------ | ------ |
| `checkApp({appName, port?})` | Einzelne App bei Bedarf prüfen |
| `checkApps()` | Jede App prüfen |
| `checkInfrastructure()` | Jeden Infrastruktur-Container prüfen |
| `checkAll()` | Vollständiger Health-Bericht der Plattform |

### `OmnitronNodes`-Health (maschinenübergreifend) {#omnitronnodes-health-cross-machine}

Für Flotten-Nodes (registriert in `OmnitronNodes`) läuft der
**health-monitor** separat:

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

Der Verlauf pro Node wird 90 Tage lang gespeichert und in der Webanwendung als
grüne/gelbe/rote **Uptime-Balken** dargestellt.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## Alles im Überblick – Was der Daemon speichert {#putting-it-together--what-the-daemon-stores}

Das Standard-Speicherverzeichnis ist `~/.omnitron/`; über `OMNITRON_HOME` und
explizite Speichereinstellungen lässt es sich verlegen. Nachfolgend sind
ausgewählte Dateien aufgeführt. Anwendungsnamen und Namen rotierter Archive
hängen vom registrierten Stack sowie den Aufbewahrungseinstellungen ab.

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — Lokale Registries, Execution Intent und Zustand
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
        - `{app}/` — Anwendungs-Logs des Projekts und rotierte Archive
- `execution/` — Journale des residenten Owners und Guardians
- `secrets.enc` — Verschlüsselte File-Provider-Secrets
:::

Logs, Metriken und Traces des Controllers werden in der konfigurierten
Datenbank persistiert. Der Worker-Verlauf und ausstehende Replikationen nutzen
lokalen SQLite-Speicher. Diese Abfragespeicher sind von den privaten
Zustellungsjournalen getrennt; Einzelheiten zu deren Commit- und
Bestätigungssemantik finden Sie in den obigen Pipeline-Beschreibungen.

## Aufbewahrung (Retention) {#retention}

| Signal | Standard-Aufbewahrung |
| ------ | ----------------- |
| Logdateien | `logging.maxFiles` × `logging.maxSize` pro Stream |
| Log-Datenbank | `logging.databaseRetentionDays` (Standard: 14 Tage; nicht-positive Werte deaktivieren die Bereinigung) |
| Unbestätigte Logs | Werden im lokalen Journal aufbewahrt, bis beide Ziele bestätigen; niemals durch Datei-/Datenbank-Retention entfernt |
| Omnitron-Metrikverlauf | `monitoring.metrics.historyMaxAge` (Standard: `7d`, stündliche Bereinigung) |
| Eigenständiger Titan-Metrikverlauf | `retention.maxAge` (Standard: `7d`) |
| Traces (Schreibpuffer) | Wird bei 500 Spans oder alle 5 s nach Postgres geschrieben (Flush) |
| Traces (persistent) | Postgres (`OmnitronDatabase`) – Bereinigung/Aufbewahrung auf Datenbankebene |
| Health-Verlauf | `healthMonitor.retentionDays` (Standard: 90 Tage) |
| Alert-Ereignisse | Gemäß der Aufbewahrung pro Regel aus `OmnitronAlerts` |

Passen Sie die Aufbewahrungsfristen an Ihr Speicherbudget an; die Standardwerte
sind für kleine bis mittlere Flotten sinnvoll dimensioniert.

## Telemetrie aus Ihren Apps anbinden {#wiring-telemetry-from-your-apps}

Stdout und stderr einer überwachten Anwendung erreichen bereits die
Log-Erfassung des Owners. Um anwendungsspezifische Metriken hinzuzufügen,
registrieren Sie das Metrikmodul und wählen den Speicher entsprechend der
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

Daemon-Prozessmetriken und Replikation arbeiten unabhängig von dieser Registry.
Für app-spezifische Readiness-Prüfungen konfigurieren Sie
[Titan-Health](../titan/modules/health.mdx).

## Anti-Patterns {#anti-patterns}

- **Metrik-Labels mit hoher Kardinalität.** `userId` als Label multipliziert
  die Anzahl der Zeitreihen mit der Anzahl der Benutzer. Verwenden Sie
  Buckets / Tiers statt IDs pro Entität.
- **Einen Datei-Tail als Persistenzbestätigung behandeln.** `--file`
  unterstützt Filter und Offline-Wiederherstellung, aber ein begrenzter Tail
  beweist weder die Zustellung an die Datenbank noch eine vollständige
  historische Abdeckung. Prüfen Sie `logs --status` und das angeforderte
  Verlaufsfenster.
- **Keine Aufbewahrungsfrist für den persistenten Metrikspeicher.** Der
  Datenträger läuft voll und Abfragen werden langsam. Der Standardwert `'7d'`
  ist sinnvoll.
- **Jeden Span mit 100 % Sampling tracen.** Das Datenvolumen überlastet den
  Daemon. Verwenden Sie Head-Sampling direkt beim Producer (titan-tracing
  verfügt über integrierte Sampler).
- **Benutzerdefinierter HTTP-Health-Endpunkt, der bei jeder Probe mit der
  Datenbank spricht.** Health-Probes laufen alle 15 s – das ergibt sehr viele
  unnötige Abfragen. Verwenden Sie eine zwischengespeicherte
  Health-Zusammenfassung.
- **`getMetrics()` als hochfrequenten Aufruf behandeln.** Diese Methode
  aggregiert über alle Apps hinweg; wenn Sie Echtzeitdaten pro App benötigen,
  fragen Sie `OmnitronMetrics.querySeries` mit dem passenden Filter ab.

## Begrenzte Abfragen und Agenten-Nachweise {#bounded-queries-and-agent-evidence}

Log-Filter werden im Collector vor der SQL-Erstellung validiert, sodass CLI-,
Console- und RPC-Consumer dieselben Grenzen teilen: `limit` 1–1000, aktuelles
`tail` 1–10000, `offset` 0–100000, gültige Level/Zeitstempel, geordnete
Zeitbereiche sowie begrenzte Strings/Labels. Diese Eingabegrenzen setzen für
sich genommen noch kein Ausführungslimit in der Datenbank fest. Bevorzugen Sie
ein eng gefasstes Anwendungs- und Zeitfenster gegenüber tiefer
Offset-Paginierung.

Die MCP-Monitoring-Reader verwenden dieselben Services:

| Tool | Abruf und Budget |
| --- | --- |
| `monitoring.snapshot` | Metrik-Snapshot, Alert-Zusammenfassung und Log-Ingestion-Zähler parallel; keine Archivzählungen oder aktiven Health-Probes |
| `metrics.series` | 1–8 explizite Anwendungen und Metriknamen, ein positives Zeitfenster bis zu 24 Stunden, Aggregation über 1m/5m/15m/1h, maximal 1000 angeforderte Datenpunkte |
| `alerts.active` | Maximal 100 feuernde Alerts; bestätigt oder unterdrückt diese nicht |

Jede Quelle meldet `available`, `unavailable` oder `limited`, zusammen mit
Erfassungszeitpunkt und -dauer. Eine fehlgeschlagene oder zu große Quelle führt
dazu, dass die kombinierte Antwort als `partial` markiert wird. Jede Quelle
hat ein Antwortbudget von 64 KiB und ein Diagnose-Zeitlimit von fünf Sekunden;
der zugrunde liegende Transport bleibt weiterhin für den RPC-Abbruch zuständig.
Eine zu große Quelle wird mit der Aufforderung zurückgehalten, den Bereich
einzugrenzen, anstatt sie als vollständige Teilmenge darzustellen.

Der Erfassungszeitpunkt ist **nicht** der Ereigniszeitpunkt und kein Beleg für
Aktualität. Prüfen Sie die Zeitstempel der Quellen sowie Ingestion-Verluste.
Null verworfene Datensätze seit dem Start des Daemons beweisen nicht, dass
ältere Daten niemals verloren gegangen sind. Eine persistierte
Alert-Zusammenfassung beweist nicht, dass ihr Evaluator aktuell verbunden ist.
Gesampelte Zählwerte dürfen nicht als exakte Gesamtzahlen der Grundgesamtheit
dargestellt werden.

Diese Tools laufen derzeit über die lokale administrative MCP-Verbindung. Sie
bieten keine delegierten Agenten-Scopes, keine begrenzten
Datenbankabfragekosten, keine fortsetzbaren Subscriptions und keine garantierte
Aufbewahrung von Nachweisen. Das
[Agent-Monitoring-Design](./agents.md#monitoring-as-evidence) spezifiziert diese
nächsten Contracts und deren Fehlertests.

Behandeln Sie Log-Nachrichten, Traces und Tool-Ausgaben als nicht
vertrauenswürdige Daten. Eingebettete Anweisungen können keine
Infrastrukturänderungen autorisieren. Eine Leseberechtigung impliziert niemals
die Berechtigung, einen Vorfall zu bestätigen, eine Regel stummzuschalten oder
Gegenmaßnahmen auszuführen.

### Verlauf vor Empfangsbestätigungen auditieren {#auditing-history-before-receipts}

Der aktuelle Replikationszustand und die historische Vollständigkeit sind
getrennte Messwerte. Für Daten, die vor den Zustellungsnachweisen liegen,
verwenden Sie das [Verfahren zur Wiederherstellung aufbewahrter
Verlaufsdaten](./cluster.md#history-before-delivery-receipts). Die
Node-Diagnose in CLI und Console legt dieselbe Quellenabdeckung,
Verifizierungszeit, Wiederherstellungsanzahl und ungelöste Lücken offen.
Historische Importe aktualisieren keine aktuellen Gauges. Datensätze, die
absichtlich außerhalb der Aufbewahrungsfrist liegen, bleiben in ihren
erhaltenen Quellarchiven identifizierbar; sie werden nicht als Transportfehler
gemeldet.

Eine spätere Wiederherstellung lässt das erste Audit intakt und verknüpft einen
neuen festgeschriebenen Nachweis mit dem exakten Fingerprint der Lücke. Die
Diagnose unterscheidet zwischen dem behobenen Befund und weiterhin unbekanntem
Verlauf. Gruppieren Sie wiederholte Stack-Frames zu Fehlerberichten, bevor Sie
Ereignisse zählen; ein reiner Stack-Trace oder ein Header nur mit Tageszeit
lässt sich nicht anhand des Audit-Zeitpunkts datieren. Benachbarte absolute
Zeitstempel können einen Kontext herstellen, liefern für sich allein jedoch
keinen exakten Ereigniszeitpunkt.

## Siehe auch {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — Details auf Producer-Seite
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — Store-and-Forward für Offline-Producer
- [`titan-health`](../titan/modules/health.mdx) — Indikator-Framework
- [Services-Referenz](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [Architektur](./architecture.md) — Wo diese Pipelines angesiedelt sind
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
