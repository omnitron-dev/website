---
sidebar_position: 10
id: "de/omnitron/observability"
slug: "/de/docs/omnitron/observability"
title: "Beobachtbarkeit"
description: "Wie Logs, Metriken, Traces und Health-Signale durch Omnitron fließen."
locale: "de"
canonicalId: "omnitron/observability"
canonicalSha256: "1ee6f375fafaf858"
---

# Beobachtbarkeit {#observability}

Überwachte Anwendungen können Logs, Metriken, Traces und Health-Signale über Titan und Omnitron ausgeben. Welche Signale verfügbar sind, hängt von den Anwendungsmodulen, der Instrumentierung und dem konfigurierten Storage ab. Ein laufender Daemon bedeutet noch keine vollständige Instrumentierung. Die Grundkonfiguration erfordert kein separates Prometheus-, Loki- oder Tempo-Deployment.

Diese Seite beschreibt diese Pipelines Ende-zu-Ende, damit Sie wissen, an welcher
Stellschraube Sie drehen und welchen Storage Sie prüfen müssen, wenn etwas
schiefgeht.

Verifiziert gegen `apps/omnitron/src/{observability,monitoring,services}/`.

## Die vier Pipelines {#the-four-pipelines}

| Signal | Verantwortlich | Storage | Bereitstellung |
| ------ | ----- | ------- | -------- |
| **Logs** | Titan-PM-Erfassung + `LogManager` + `LogCollectorService` | Private SQLite-Zustellungsjournale; Dateien pro App; PostgreSQL/SQLite `logs` | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Metriken** | `MetricsBridge`, Titan-Storage und `OmnitronSync` | PostgreSQL auf Controllern, SQLite-Verlauf und Outbox auf Workern | CLI und Console fragen `OmnitronMetrics` ab |
| **Traces** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), schreibgepuffert | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Health** | `OmnitronHealth` (App-/Infra-Probes) + `OmnitronNodes` Health-Monitor (Flotte) | Rollierendes Zeitfenster im State-Store / Node-Verlauf | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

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

Titan PM richtet die Ausgabeerfassung noch vor Erreichen der Bereitschaft ein – auch für Worker, die durch einen Pool ersetzt werden. Ein UTF-8-Reader verarbeitet jede Pipe vom Prozessstart bis zum EOF. Bei einer fehlgeschlagenen Initialisierung muss kein `WorkerHandle` vorhanden sein, bevor Ausgaben den Speicher erreichen. Stdout und stderr verschiedener Prozessinstanzen werden getrennt zusammengesetzt. Derselbe kanonische Datensatz speist Dateien, die Datenbank und die Replikation.

Die lokalen Auslieferungsdateien sind `data/application-logs.sqlite` und `data/backend-logs.sqlite` im konfigurierten Omnitron-Speicherverzeichnis. Sie verwenden SQLite WAL mit `synchronous=FULL` und privaten Berechtigungen. Ausstehende Nachrichten und abgeschlossene Datensätze überstehen einen Prozesswechsel. Auf unbestätigte Logs wird keine Verdrängung nach dem Älteste-zuerst-Prinzip (oldest-first eviction) angewendet. Die Wiederherstellung prüft den Host-Boot und die Prozessstart-Identität des Schreibers, nicht nur dessen PID. Sie überprüft unvollständige Datensätze periodisch erneut, sodass ein vorheriges Backend, das nach dem Handoff abstürzt, diese nicht bis zu einem weiteren Neustart liegen lässt. Wenn die Lebensdauer des ursprünglichen Schreibers nicht verifiziert werden kann, bleiben diese Bytes mit einer expliziten Diagnosemeldung im Status „ausstehend“; sie werden nicht abgeschlossen, solange ein Schreiber sie möglicherweise noch zusammensetzt. Unter macOS verwenden alle Prozess-Reader die Boot-Session-UUID sowie einen explizit in UTC erfassten Erstellungszeitstempel. Legacy-Zeitstempel behielten ihre Zeitzone nicht bei: Eine geänderte Darstellung oder eine gemischte Legacy-/UTC-Identität beweist nicht, dass der Schreiber beendet wurde. Seine unvollständigen Bytes bleiben ausstehend, bis ein natives Prozessende oder ein verifizierter Wechsel des Host-Boots beobachtet wird. Kann die Erfassung ihr Journal nicht schreiben, wird die Pipe pausiert und derselbe Frame erneut versucht. Überwachen Sie die Speicherverfügbarkeit: Rückstau (Backpressure) kann schließlich eine Anwendung blockieren, die weiterhin in eine volle Pipe schreibt.

Eine Datenbankantwort wird erst bestätigt, nachdem die umschließende Transaktion festgeschrieben (committed) wurde. Die PostgreSQL-Bestätigung erfordert `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` sowie eine protokollierte (logged) Tabelle `logs`. Persistentes SQLite erfordert WAL mit `FULL`/`EXTRA` oder ein Disk-Rollback-Journal mit `EXTRA`. Die lokalen Zeilen eines Slaves und die Replikations-Outbox teilen sich eine einzige Transaktion. Wiederholungsversuche behalten die ursprünglichen IDs bei; widersprüchliche Inhalte unter einer vorhandenen ID werden beibehalten und gemeldet, niemals überschrieben.

Datenbank- und Outbox-Fehler nutzen den begrenzten Diagnose-Formatter von Titan, einschließlich der zugrunde liegenden Verbindungsfehler eines `AggregateError` mit leerer Nachricht. Gängige Formen von Zugangsdaten werden unkenntlich gemacht (redacted). Eine fehlgeschlagene Bestätigung lehnt die aktuelle Leerung (Drain) ab und behält dieselben Datensätze für einen späteren Wiederholungsversuch bei; während der Owner-Bestätigung oder des Herunterfahrens gerät sie nicht in eine sofortige Schleife. Der CLI-Ingestionsstatus und die Console verwenden denselben Messwert und zeigen Ingestions-, Lokal-Journal- und Owner-Journal-Fehler getrennt an. Ein leerer Fehler, der von einem älteren Backend gemeldet wird, gilt weiterhin als Fehler, verbunden mit dem expliziten Hinweis, dass seine Details nicht verfügbar sind.

Die Dateiprojektion besitzt eine eigene Bestätigung. Vor dem Anhängen zeichnet das Journal die Dateiidentität und den ursprünglichen Offset auf. Nach einem Absturz werden übereinstimmende vollständige Bytes einmalig akzeptiert; ein nachweislich unvollständiges Anhängen wird ab diesem Offset erneut abgespielt. Nicht zugehörige oder ersetzte Bytes lösen eine Diagnosemeldung aus und bleiben unverändert erhalten. Rotation und Komprimierung werden mit dem Anhängen serialisiert. Die Dateiaufbewahrung kann bestätigte historische Archive gemäß `maxSize`/`maxFiles` entfernen; sie verdrängt jedoch keine ausstehenden Auslieferungsdatensätze.

### Zeitstempel und mehrzeilige Nachrichten {#time-and-multiline-messages}

- Eine strukturierte Nachricht behält ihren mitgelieferten Zeitstempel. PostgreSQL speichert Mikrosekunden; der ursprüngliche Zeitstempel bleibt zudem in den Erfassungs-Metadaten erhalten. Die Sortierung erfindet niemals Sekundenbruchteile hinzu. Erfassungssequenz und stabile IDs sind von der Ereigniszeit getrennt.
- Unstrukturierte Nachrichten tragen den Zeitpunkt, zu dem der Elternprozess erstmals aus der Pipe gelesen hat. Dies ist die Erfassungszeit, kein Beweis dafür, wann der Kindprozess den Text erzeugt hat. Das Datensatzdetail kennzeichnet `reported`, `captured`, `inferred` oder veraltete `observed`-Zeit.
- JSON-Zeilen definieren explizite Grenzen. Eingerückte Fortsetzungen und zusammenhängendes unstrukturiertes stderr werden pro Prozess/Stream bis zur nächsten strukturierten Grenze oder bis zu 100 ms Leerlaufzeit zusammengesetzt. Beliebige Klartextausgaben besitzen kein universelles Protokoll für Nachrichtengrenzen; verwenden Sie zeilengetrenntes strukturiertes JSON für exakte, anwendungsdefinierte Grenzen.
- Ein ausstehender mehrzeiliger Datensatz wird im Journal gespeichert, bevor er als akzeptiert gilt. Ein unterbrochener Owner hinterlässt diese Bytes wiederherstellbar. Physische Zeilen über 256 KiB verwenden verknüpfte Fragmente; übergroße mehrzeilige Datensätze behalten eine Fortsetzungsreferenz. Fragmentgrenzen sind explizite Metadaten, kein verworfener Text.
- Formatierte Header, die nur eine Uhrzeit enthalten, erfordern eine Datumsableitung. Historische Ausgaben ohne Datum bleiben unsicher; diese Implementierung erfindet keine Zeitstempel rückwirkend für alte Dateien.

### Dateien und Startfehler {#files-and-startup-failures}

Eigenständige Apps schreiben in `logs/{app}/app.log`; Projekt-Apps schreiben in `projects/{project}/{stack}/logs/{app}/app.log`. Error- und Fatal-Datensätze gehen zusätzlich in `error.log`. JSON-Dateien enthalten `_omnitron`-Erfassungsmetadaten. Der Daemon schreibt in `logs/omnitron.log`. Die Standardwerte bleiben `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true`; Überschreibungen pro App nutzen `observability.logging`.

Native Entry-Guards decken Importe und die Initialisierung ab, bevor Titan verfügbar ist. Sie melden synchron einen strukturierten Fehler mit UTC-Zeit, ID, Komponente und Stack an stderr und bewahren eine private Quelldatei unter `$OMNITRON_HOME/data/startup-failures` auf. Das nächste funktionierende Backend importiert diese Dateien über sein dauerhaftes Journal mit einem atomaren Import-Checkpoint. Ein wiederholter Start dupliziert die Zeile nicht. Bewahren Sie diese Quelldateien als Beleg auf; ein Speicherfehler kann weiterhin dazu führen, dass stderr als letztes verfügbares Ziel übrig bleibt.

Das In-Memory-Tail ist eine begrenzte Komfortansicht. Datenbankverlauf, dauerhaft ausstehende Auslieferungen und rotierte Dateien unterliegen unterschiedlichen Aufbewahrungsfristen und Verfügbarkeiten; ein volles Live-Fenster ist kein Beleg dafür, dass keine weiteren Datensätze existieren.

Die Dateiprojektion während `LogManager.dispose()` verfügt standardmäßig über ein Zeitbudget von fünf Sekunden,
das über `LogManagerConfig.shutdownProjectionTimeoutMs` konfigurierbar ist. Ein bereits in Verarbeitung befindlicher
Datensatz wird beendet, bevor das Journal schließt; der nächste Datensatz wird zurückgestellt, wenn das
Budget abläuft. Dies begrenzt die Abarbeitung des Rückstaus, nicht einen blockierten I/O-Aufruf des Betriebssystems.
Zurückgestellte Datensätze und Anhängeabsichten (Append Intents) bleiben in SQLite gespeichert und werden nach dem
nächsten Start mit denselben IDs und Offsets erneut abgespielt. Gleichzeitige Aufrufer der Freigabe warten auf denselben
Abschluss. Dies verhindert, dass ein großer Rückstau abgeleiteter Dateien die Shutdown-Quittung des Owners auf
unbestimmte Zeit blockiert; ungeschriebene Datensätze werden dabei weder verworfen noch bestätigt. Ein explizites
`flush()` außerhalb der Freigabe wartet weiterhin auf die Dateiprojektion.

### Owner- und Supervisor-Journale {#owner-and-supervisor-journals}

Der residente Execution Owner besitzt die Worker-Pools auch dann, wenn das Backend ausgetauscht wird.
Sein strukturiertes stdout enthält Gründe für den Austausch von Workern (`max_lifetime`,
`request_count`, `memory_limit`, `memory_warning`) sowie Prozessbeendigungen. Werden nur stderr-Ausgaben
aufbewahrt, gehen diese Ereignisse verloren – einschließlich der Fehler, die vom JSON-Logger ausgegeben werden.

Generierte launchd-Jobs behalten sowohl stdout als auch stderr bei. Im residenten Modus schreibt
der Owner in `$OMNITRON_HOME/execution/owner-service.log` und der Backend-Guardian
in `$OMNITRON_HOME/execution/supervisor.log` (bzw. unter dem konfigurierten Execution-Verzeichnis,
falls überschrieben). Bei der programmatischen Unit-Erzeugung kann ein separates `stdoutLog`
festgelegt werden; andernfalls teilen sich beide Streams `stderrLog`. Verworfene,
relative sowie Pfade mit Steuerzeichen werden abgewiesen. Generierte systemd-Units
leiten beide Streams explizit an das Journal weiter:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Diese nativen Supervisor-Journale sind vom Anwendungs-Log-Archiv und dessen
Aufbewahrungsrichtlinie getrennt. Wenden Sie die Host-Journal-Aufbewahrung oder Dateirotation darauf an.
Das Bearbeiten einer installierten Unit verbindet die Dateideskriptoren eines laufenden Prozesses nicht neu.
Prüfen Sie die alte und neue Definition, bewahren Sie die ursprüngliche Runtime- und private
Konfiguration auf und planen Sie einen kontrollierten Owner-Neustart ein; dieser startet die Anwendungen
des Owners neu. Ein reiner Backend-Handoff lässt das Owner-Logging unverändert. Datensätze, die
bereits von einer älteren Unit verworfen wurden, können nicht rekonstruiert werden.

### `OmnitronLogs`-RPC {#omnitronlogs-rpc}

| Methode | Wirkung |
| ------- | ------- |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Einträge filtern und zurückgeben (Hinweis: Der Volltextfilter heißt `search`, nicht `grep`; Paginierung über `limit`/`offset`) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Die letzten `tail` Einträge (Standard: 100) in chronologischer Reihenfolge zurückgeben — per Polling für nahezu echtzeitnahes Tailing |
| `getLogStats()` | Exakte gespeicherte Anzahlen und Archivbereich; eine analytische Abfrage, kein Health-Check per Polling |
| `getIngestionStats()` | Erfassungsfähigkeit, dauerhaft ausstehende Datensätze/Bytes, Owner-Fehler, letzter bestätigter DB-Commit und letzter Schreibfehler; kostengünstig per Polling abfragbar |

`streamLogs` ist ein Polling-freundlicher Aufruf für „aktuelle Einträge“ und kein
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

Console **Logs** und `omnitron logs --status` verwenden denselben Messwert von `OmnitronLogs.getIngestionStats()`. Der Status beschreibt das verbundene Backend; die Auswahl eines Remote-Nodes in der Log-Tabelle macht aus einem lokalen Ingestionszähler keinen Beleg für den Remote-Zustand. Prüfen Sie für den Remote-Auslieferungspfad die Node-Replikationsdiagnose.

`lastCommitAt` bezeichnet einen erfolgreichen Datenbank-Commit, nicht den neuesten Ereigniszeitstempel. `journal.pending` umfasst Datensätze, die auf ihre Auslieferung warten, und `journal.assembling` kennzeichnet Nachrichten, die noch zusammengesetzt werden. `ownerPending` ist der beobachtete Rückstau des Owners. `lastError`, `ownerError` und Journal-Fehler erklären Fehlschläge; eine Null in einem nicht verfügbaren oder älteren Backend ersetzt niemals einen Nachweis. Zähler beschreiben die Lebensdauer dieses Collectors, nicht den Beweis, dass niemals historische Daten verloren gingen.

`capture: legacy-owner` bedeutet explizit, dass dem laufenden Owner das dauerhafte Protokoll fehlt. Ein reines Backend-Update kann dessen alte Kürzung, den flüchtigen Ereignisrückstau oder fehlende Pipe-Zeitstempel nicht beheben. Die Aktualisierung des Owners erfordert einen genehmigten Neustart der Anwendungen. Verwenden Sie ein Legacy-Backend nicht als stilles Rollback mit einem neuen Owner: Stellen Sie ein passendes Owner-/Backend-Paar wieder her und bewahren Sie dabei alle Journale auf.

Sichern Sie vor dem Ersetzen eines Legacy-Owners das exakte Owner-/Backend-Release-Paar,
die Supervisions-Konfiguration, das Anwendungsinventar, die Neustartkonfiguration sowie Online-Backups
von SQLite. Bereiten Sie den Kandidaten und das Rollback mit derselben Abhängigkeits-Closure vor.
Lesen Sie vor dem Stoppen der Anwendungen deren Bootstrap-Deklarationen in isolierten Prozessen aus –
unter Verwendung des Kandidaten, der tatsächlichen Node-Binärdatei und Preload-Argumente des Hosts sowie
des Arbeitsverzeichnisses des Daemons. Eine reine Paket-Importprüfung testet das Laden von
Kindprozessen nicht. Framework-Preloads müssen selbst dann aus der installierten Runtime aufgelöst
werden, wenn der Daemon sein Arbeitsverzeichnis wechselt; bewahren Sie das von Anwendungsdefinitionen
gesehene Verzeichnis.
Fahren Sie die Anwendungen geordnet herunter (Drain), stoppen Sie beide Supervisoren, ersetzen Sie Owner und Backend
gemeinsam als geprüftes Paar und stellen Sie anschließend das gespeicherte Inventar und den Watch-Zustand wieder her. Ein Owner-Neustart
kann bestehende Pipes und Worker-Threads nicht übertragen; er erfordert ein kontrolliertes
Wartungsfenster für die Anwendungen, selbst wenn gewöhnliche Backend-Handoffs nahtlos erfolgen.

Akzeptieren Sie den Übergang erst, nachdem CLI und Console eine dauerhafte Erfassung melden, die Datenbank
über einen bestätigten Commit verfügt, keine Owner-/Journal-Fehler vorliegen und ausstehende Datensätze
bestätigt wurden. Prüfen Sie den Anwendungszustand (Health), den RPC-/Replikationsfortschritt sowie unveränderliche
Experiment-Identitäten als separate Kontrollen. Ein laufender Prozess allein reicht nicht aus.
Ein Rollback stellt das gespeicherte Release-Paar und die Supervisions-Konfiguration wieder her und behält dabei
alle aktuellen Daten und Auslieferungsjournale bei; stellen Sie keinen alten Datenbank-Snapshot über
neuere Schreibvorgänge hinweg wieder her. Historische Datensätze ohne ursprünglichen Erfassungsnachweis behalten diese
Einschränkung auch nach dem Upgrade; ihre ursprünglichen Zeitstempel lassen sich durch Neuetikettierung
nicht rekonstruieren.


Die kompakten Log-Zeilen zeigen die Ereigniszeit an; die erweiterten Metadaten umfassen die Erfassungs-ID, den Prozess, den Stream, die Sequenz, den vollständigen Zeitstempel und die Zeitbasis. Das CLI-JSON enthält dieselben Metadaten. `LogEntryDto.timestamp` bleibt aus Kompatibilitätsgründen in Epoch-Millisekunden; nutzen Sie die Metadaten, um die ursprüngliche Genauigkeit der Sekundenbruchteile zu prüfen.

## Metriken {#metrics}

### Ablauf {#flow}

Der Daemon erfasst Prozessbeobachtungen über Titan. Worker-Messwerte gelangen in einer einzigen SQLite-Transaktion in die lokale Historie und in die Replikations-Outbox. Der Controller ruft ausstehende Einträge ab und schreibt die resultierende Historie in PostgreSQL. CLI und Console lesen dieselbe Speicherdiagnose. Siehe den [Metrik-Datenfluss](./architecture.md#data-flow--metrics-aggregation).

### Metrik-Persistenz und Bestätigung {#metric-persistence-and-confirmation}

Die Metrik-Historie des Daemons nutzt die SQL-Adapter von Titan: PostgreSQL auf Mastern und SQLite auf aktualisierten Slave-Daemons. Historienabfragen der Console, CLI-Diagnosen und der `metrics-storage`-Zustandsindikator beziehen sich auf genau denselben Speicher. Es wird keine zweite Write-only-Metriktabelle gepflegt.

- Ein lokaler Erfassungsaufruf stellt einen Messwert in die Warteschlange. `flush()` bestätigt, dass der ausgewählte Speicher die eingereihten Schreibvorgänge abgeschlossen hat; `recordDurable()` gibt einen persistenten Commit-Beleg zurück oder lehnt ab.
- Ein Slave überträgt jede Metrik und ihren Replikations-Outbox-Eintrag atomar per Commit. Seine Warteschlange ausstehender Einträge übersteht den Austausch des Daemons sowie die Wiederherstellung der Datenbankverbindung.
- Ein Master überträgt die empfangene Metrik und das `sync_ingested`-Ergebnis atomar per Commit. Bei einer ausbleibenden Antwort bleibt derselbe Quelleintrag ausstehend; eine erneute Übermittlung liefert das bestehende Ergebnis zurück, ohne die Metrik doppelt zu schreiben.
- Ursprüngliche Zeitstempel der Messwerte und Quellknoten-Labels bleiben beim Transport erhalten. Die Live-Prometheus-Registry wird nach dem Commit aktualisiert und ist nicht die Historiendatenbank.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

Der erste Befehl enthält `storage.status` sowie dieselbe Zusammenfassung und Detailansicht, die auf der Seite „Metrics“ der Console angezeigt wird. Sowohl CLI als auch Console interpretieren `MetricsStorageStatus` über `metricsStorageReading(status, now?)` aus `@omnitron-dev/omnitron/metrics-storage-reading` und geben `{ severity, summary, detail }` zurück. Dabei wird zwischen persistentem, flüchtigem und unbekanntem Speicher, eingereihten Messwerten/Bytes, abgeschlossenen Schreibvorgängen, Fehlern, Aufbewahrungsfehlern (einschließlich zurückgestellter PostgreSQL-Vacuum-/WAL-/Zeitbudget-Durchläufe) und bekannten Verlusten unterschieden. Erfassungs- und Schreibzähler beschreiben die aktuelle MetricsService-Instanz einschließlich bestätigter Wiederholungsversuche. Importierte Historie und eingehende Replikations-Commits verfügen über eigene Nachweise; Zähler für Replikationsbelege behalten ihre Tracking-Epoche auf dem Datenträger bei. Ein erfolgreicher RPC-Aufruf oder eine leere Warteschlange ersetzt keine Datenbankbestätigung.

Die Migration `015_persistent_metrics` erstellt die Tabelle `metrics_samples` und Indizes von Titan über den bestehenden Kysera-gestützten Migrationslebenszyklus von Omnitron. Bereiten Sie für ein residentes Backend den geprüften additiven Schema-Übergang vor der Übergabe vor bzw. wenden Sie ihn an; bewahren Sie die exakte Rollback-Runtime und den zugehörigen Beleg auf. Führen Sie keine Down-Migration aus, um ein Rollback des Backends durchzuführen. Slave-Updates nutzen den lokalen SQLite-Schema-Initialisierer. Anwendungen benötigen keine direkte Kysera-Abhängigkeit.

Alte nicht verifizierte Belege werden als historische Nachweise aufbewahrt. Ein Upgrade kann sie nicht nachträglich zertifizieren. `omnitron --json node reconcile <node>` vergleicht aufbewahrte Metrik-Payloads mit der Datenbank; `--restore` stellt fehlende Messwerte explizit wieder her und zeichnet neue Commit-Nachweise auf. Ursprüngliche Angaben bleiben unverändert. Console und CLI zeigen spätere Verifizierungen bzw. Wiederherstellungen separat an; siehe [Abgleichsgrenzen und Wiederherstellung](./cluster.md#reconcile-historical-metric-receipts). Ein Master-Update verbessert die Bestätigung für neue Zustellungen sofort; der abfragende Quell-Producer wechselt erst nach der Aktualisierung seines Backends zur atomaren Outbox.

Normale Erfassungspuffer sind vor dem Commit begrenzt und flüchtig. Der Standardwert beträgt 50.000 Messwerte / 16 MiB; ein Überlauf wird gemeldet und niemals als persistiert bestätigt. Die Diagrammhistorie verwendet `monitoring.metrics.historyMaxAge` (Standardwert `7d`), das an die Aufbewahrungsrichtlinie von Titan übergeben wird. Beispielsweise behält `historyMaxAge: '24h'` einen Tag bei. Das veraltete numerische Feld `monitoring.metrics.retention` steuert die SQL-Historie nicht. Das Bereinigen der Diagrammhistorie und das Bereinigen zugestellter Replikationseinträge sind getrennte Vorgänge. Siehe den [Titan-Metrikvertrag](../titan/modules/metrics.mdx) für dauerhafte Aufrufe, Datenbankeinstellungen, Abfragebudgets und optionale Speicheradapter.

### Producer-Seite — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` ist die daemon-interne Bridge, die:

- den von Daemon-Diensten gemeinsam genutzten `MetricsService` bereitstellt.
- daemon-interne Metriken (RPC-Aufrufzähler, App-Supervision-Ereignisse, Ergebnisse des Infra-Reconcilers) im selben Takt wie app-seitige Metriken in den Speicher überträgt.
- `omnitron_*`-Reihen auf Daemon-Ebene neben den Reihen pro App erzeugt.

### Anwendungsmetriken und Worker-Replikation {#application-metrics-and-worker-replication}

Importieren Sie `TitanMetricsModule` für anwendungsspezifische Instrumente. Eine In-Memory-Anwendungs-Registry speichert Messwerte in diesem Prozess. Konfigurieren Sie einen persistenten Speicheradapter, wenn die Anwendung eine eigene aufbewahrte Historie benötigt. Der [Titan-Metrikleitfaden](../titan/modules/metrics.mdx) behandelt das Aufzeichnen, Abfragen und Leeren von Messwerten.

Der Daemon erfasst Messwerte der von ihm überwachten Prozesse. Ein Worker schreibt Messwerte und Replikationseinträge in einer einzigen SQLite-Transaktion. Der Controller ruft Einträge über das authentifizierte Mesh ab, überträgt Zustellungsnachweise per Commit und bestätigt sie gegenüber der Quelle. Verwenden Sie `omnitron --json metrics` und die Knotendiagnose, um die Persistenz und den Replikationsrückstand zu prüfen. Ältere Quellen weisen möglicherweise eine andere Nachweisabdeckung auf.

### Leseseite — `OmnitronMetrics` (aus `titan-metrics`) {#read-side--omnitronmetrics-from-titan-metrics}

Der Daemon registriert seine rollengeschützte `OmnitronMetricsRpcService`-Fassade über dem Metrikdienst von Titan. Die Webapp und die CLI verwenden dieselben Verträge.

Die vollständige API — `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus` sowie eingeschränkte Wartungsvorgänge — finden Sie in der [titan-metrics-Dokumentation](../titan/modules/metrics.mdx).

### Prometheus-Scrape-Endpunkt — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` betreibt einen kleinen eigenständigen HTTP-Server *neben* der RPC-Schnittstelle, sodass ein vorhandener Prometheus-Server den Daemon direkt scrapen kann:

- `GET /metrics` → Prometheus-Exposition im Format text/plain (`metrics.getPrometheusText()`, nach Aktualisierung der Gauges pro App).
- `GET /healthz` (und `/health`) → `ok` für Liveness-Probes.
- Alles andere → 404; Nicht-GET → 405.

Der Port ist standardmäßig `httpPort + 3` (≈ `9803`); er bindet **standardmäßig an `127.0.0.1`**, damit die aggregierten Zähler nicht netzwerkweit offengelegt werden. Um per Fernzugriff zu scrapen, binden Sie an `0.0.0.0` **und** setzen Sie ein Bearer-Token (`authToken`) — `/metrics` erfordert dann `Authorization: Bearer <token>` (Vergleich in konstanter Zeit); `/healthz` bleibt öffentlich. Eine Bindung an eine Nicht-Loopback-Adresse ohne Token protokolliert eine deutliche Warnung.

Die Grundannahme „kein separater Prometheus für das Deployment erforderlich“ gilt also weiterhin — wenn Sie jedoch *tatsächlich* Prometheus betreiben, ist dies der Endpunkt, auf den Sie ihn verweisen sollten, anstatt auf den RPC-Lesepfad.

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

Dies ist der kanonische „Was wird gerade von allen genutzt“-Snapshot, der von den Übersichtskacheln des Dashboards verwendet wird.

### CLI {#cli-1}

```bash
omnitron metrics                    # all apps
omnitron metrics api                # one app
omnitron --json metrics             # NDJSON
```

Verwenden Sie für Zeitreihenabfragen (`OmnitronMetrics.querySeries`) die Webapp — `OmnitronMetrics` ist ein vom Daemon gehosteter Dienst und daher nicht über `omnitron exec` erreichbar (was sich an Dienste innerhalb einer verwalteten App richtet).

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
| `getTrace({traceId})` | Ein Trace (alle zugehörigen Spans) |
| `queryTraces(filter)` | Nach Service / Operation / Dauer / Tags / Zeit filtern |
| `getServiceMap()` | Abgeleiteter Aufrufgraph `service_a → service_b` |

Die Speicherung ist **Postgres-gestützt**, kein In-Memory-Ringpuffer: `TraceCollectorService` puffert Schreibvorgänge für Spans (und leert sie in `OmnitronDatabase`, sobald der Puffer 500 Spans erreicht oder alle 5 s), und `getTrace` / `queryTraces` / `getServiceMap` führen SQL-Abfragen gegen diese Tabelle aus.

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

Es gibt keinen dedizierten Befehl `omnitron traces`. `OmnitronTraces` ist ein vom Daemon gehosteter RPC-Dienst, und `omnitron exec` erreicht nur Dienste *innerhalb einer verwalteten App* (das Routing erfolgt nach App-Namen) — daher wird die Trace-API von der Seite `/traces` der Webapp statt über die CLI genutzt.

## Betriebsfehler {#operational-failures}

Der [Diagnose-Leitfaden](./diagnostics.md) beschreibt die Fehlererfassung, den Wiederherstellungsstatus in CLI und Console sowie die optionale Zustellung über Titan-Benachrichtigungen. Der Runtime-Indikator meldet ungelöste Daemon-Fehler unabhängig vom Zustand der App-Prozesse und der Infrastruktur.

### Grammatik und Validierung von Alert-Regeln — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

Die Daemon-Auswertung, die Regelformulare der Console und `omnitron doctor` nutzen gemeinsam ein abhängigkeitsfreies Modul, `@omnitron-dev/omnitron/alerts`, sodass Regeln, die der Evaluator nicht parsen kann, vor der Erstellung abgelehnt werden, anstatt stillschweigend grün zu bleiben.

Die fünf akzeptierten Ausdrucksformen (`ALERT_EXPRESSION_FORMS`, zusammengefasst in `ALERT_EXPRESSION_HELP`) sind:

| Ausdrucksform | Regeltyp (`alertRuleTypeOf`) | Bedeutung |
| --- | --- | --- |
| `app.<name\|*>.status != <status>` (oder `==`) | `'health'` | Statusprüfung des Anwendungsprozesses |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | CPU- oder Arbeitsspeicher-Schwellenwert (`>`, `<`, `>=`, `<=`) |
| `infra.<name\|*>.health != <status>` (oder `==`) | `'health'` | Zustandsprüfung des Infrastruktur-Containers |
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

Übergeben Sie `partial = true` an `readAlertRuleFields(input, true)`, wenn Sie ein Patch-Update (`OmnitronAlerts.updateRule`) validieren, damit ausgelassene Felder weiterhin fehlen.

### Ergebnisse von Audit-Einträgen — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` und die Audit-Ansicht der Console nutzen gemeinsam `@omnitron-dev/omnitron/audit-outcome`, um ohne Node-Abhängigkeiten zu klassifizieren, wie eine protokollierte Aktion geendet hat:

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` liest `details.outcome` (`'ok' | 'partial' | 'failed'`) oder fällt auf `'failed'` zurück, wenn `action` auf `.failed` endet (und gibt `null` zurück, wenn keines von beiden erfasst ist). `outcomeReason` extrahiert `details.notUp` für `'partial'`-Zeilen und `details.error` / `details.message` für `'failed'`-Zeilen zusammen mit dem Quellschlüssel, sodass Aufrufer ihn in den übrigen Detailfeldern nicht wiederholen.

### Alert-Zustellung von einem Knoten aus überprüfen {#alert-drill}

Kann der Controller einen kritischen Vorfall von einem Remote-Worker anzeigen? Ein Administrator kann einen als **TEST** markierten Vorfall über das eingebundene Mesh senden. Dadurch wird ein reales Ereignis in die Alerts-Historie geschrieben. Wählen Sie einen registrierten Remote-Knoten aus und verwenden Sie dessen vollständige ID.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Beobachtung | Was sie belegt |
| --- | --- |
| Ein ausgestelltes Ticket und eine Ereignis-ID | Der Worker hat den Test in die Warteschlange eingereiht. Die Zustellung steht noch aus. |
| Bestätigte Nachweise | Der Controller hat die aufbewahrten Belege für dieses Ereignis verifiziert. |
| Ein passender aufgelöster Historieneintrag | Der Test erscheint in den aktuellen Alerts des Controllers für diesen Knoten, mit den ursprünglichen Auslöse- und Auflösungszeiten. |

Die CLI prüft alle drei Stufen. Bei einer Zeitüberschreitung sollten Sie das zurückgegebene Ticket und sämtliche Nachweise aufbewahren. Prüfen Sie dieses Ticket mit `OmnitronNodes.inspectAlertDrill`, bevor Sie einen weiteren Testlauf auslösen. Ein neuer Befehl erzeugt einen weiteren Vorfall. Das Ergebnis deckt die Alerts-Historie des Controllers ab. Prüfen Sie externe Benachrichtigungskanäle separat.

Fügen Sie `--reconnect` nur in einem Wartungsfenster mit untätigen Daemons hinzu. Diese Option stellt die Management-Verbindung des ausgewählten Knotens vor der Zustellung wieder her.

## Systemzustand (Health) {#health}

Zwei Ebenen: **App-/Infrastruktur-Health** (On-Demand-Probes über
`OmnitronHealth`) und **Node-Health** (maschinenübergreifende
Verfügbarkeit). Darüber liegen **titan-health-Indikatoren**, die den
Live-Zustand für die eigene `/health`-Zusammenfassung des Daemons verdichten.

### `OmnitronHealth` — aktives Probing {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`,
bereitgestellt als `OmnitronHealth`) kombiniert den Anwendungszustand des
Orchestrators mit aktiven HTTP-/TCP-Probes. CLI, Console und Agent-Tools lesen
diesen gemeinsamen Service:

- **Anwendungs-Health** — fachliche Prüfungen, die vom überwachten Worker
  zurückgegeben werden. Eine fehlgeschlagene Prüfung oder ein fehlgeschlagener
  RPC bleibt sichtbar, selbst wenn der Prozess online ist.
- **Deklarierte Readiness** — konfigurierte Readiness-Messungen ersetzen einen
  angenommenen HTTP-Endpunkt, sofern sie von der Anwendung bereitgestellt werden.
- **HTTP** — GET `/health` auf dem veröffentlichten Port der Anwendung; erwartet
  wird HTTP 200.
- **TCP** — Verbindung zu den veröffentlichten Ports deklarierter
  Infrastruktur-Services.
- **Prozess-Liveness** — wird separat gemeldet; sie überschreibt keine
  fehlgeschlagenen Prüfungen.

Health-Hooks sollten `{ status, checks: [{ name, status, message }] }`
zurückgeben. Benutzerdefinierte `details`-Felder sind nicht Teil dieses
Vertrags: Geben Sie den handlungsrelevanten Grund im `message`-Feld einer Prüfung
an. Ein Hook, der lediglich ein `degraded`- oder `unhealthy`-Urteil zurückgibt,
führt dennoch dazu, dass der Gesamtbericht fehlschlägt.
`omnitron --json health-check [app]` liefert dieselben Prüfungen mit einem
Exit-Code ungleich null für einen als `unhealthy` oder `degraded` gemeldeten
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
titan-health-Indikator (Name `'apps'`) — **kein** Netzwerk-Prober.
Er liest `orchestrator.list()` und bewertet nach dem *Prozessstatus*:
`healthy`, wenn alle verwalteten Apps online sind, `degraded`,
wenn einige abgestürzt/fehlerhaft sind, `unhealthy`, wenn eine `critical`-App
ausgefallen ist. Er speist die aggregierte `/health`-Zusammenfassung des
Daemons, nicht den oben beschriebenen HTTP-/TCP-Probe-Pfad pro App.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` ist das
Infrastruktur-Gegenstück (Name `'docker'`). Er liest
`InfrastructureService.getState()` und aggregiert den gemeldeten `status` /
`health` jedes verwalteten Containers — er führt selbst keine
Docker-Healthchecks aus und fällt auch nicht auf einen TCP-Probe zurück; er
meldet den zwischengespeicherten Zustand des Infrastruktur-Service.

### `OmnitronHealth` RPC {#omnitronhealth-rpc}

| Methode | Wirkung |
| ------ | ------ |
| `checkApp({appName, port?})` | Eine App auf Abruf prüfen |
| `checkApps()` | Jede App prüfen |
| `checkInfrastructure()` | Jeden Infrastruktur-Container prüfen |
| `checkAll()` | Vollständiger Plattform-Health-Bericht |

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
| `uptimeIntervalMs` | `86_400_000` (24h pro Uptime-Balkensegment) |

Die Historie pro Node wird 90 Tage lang gespeichert und in der Webapp als
grün/gelb/rote **Uptime-Balken** dargestellt.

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
  - `daemon-state.db` — Lokale Registries, Execution-Intent und Zustand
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
        - `{app}/` — Projekt-Anwendungslogs und rotierte Archive
- `execution/` — Journale des residenten Owners und Guardians
- `secrets.enc` — Verschlüsselte File-Provider-Secrets
:::

Controller-Logs, -Metriken und -Traces werden in seiner konfigurierten
Datenbank persistiert. Worker-Historie und ausstehende Replikation nutzen
lokalen SQLite-Speicher. Diese Abfragespeicher sind von den privaten
Zustellungsjournalen getrennt; siehe die Pipeline-Beschreibungen oben für deren
Commit- und Bestätigungssemantik.

## Aufbewahrung (Retention) {#retention}

| Signal | Standard-Aufbewahrung |
| ------ | ----------------- |
| Log-Dateien | `logging.maxFiles` × `logging.maxSize` pro Stream |
| Log-Datenbank | `logging.databaseRetentionDays` (Standard 14 Tage; nicht-positiver Wert deaktiviert Bereinigung) |
| Unbestätigte Logs | Werden im lokalen Journal aufbewahrt, bis beide Ziele bestätigen; werden niemals durch Datei-/Datenbank-Retention verdrängt |
| Omnitron-Metrikhistorie | `monitoring.metrics.historyMaxAge` (Standard `7d`, stündlicher Durchlauf) |
| Eigenständige Titan-Metrikhistorie | `retention.maxAge` (Standard `7d`) |
| Traces (Schreibpuffer) | wird bei 500 Spans oder alle 5 s nach Postgres geschrieben (Flush) |
| Traces (persistent) | Postgres (`OmnitronDatabase`) — Bereinigung/Aufbewahrung auf DB-Ebene |
| Health-Historie | `healthMonitor.retentionDays` (Standard 90 Tage) |
| Alert-Events | über die regelbezogene Aufbewahrung von `OmnitronAlerts` |

Passen Sie die Aufbewahrung an Ihr Speicherbudget an; die Standardwerte sind
für kleine bis mittlere Flotten sinnvoll.

## Telemetrie aus Ihren Apps anbinden {#wiring-telemetry-from-your-apps}

stdout und stderr einer überwachten Anwendung erreichen bereits die Log-Erfassung des Owners. Um anwendungsspezifische Metriken hinzuzufügen, registrieren Sie das Metrik-Modul und wählen Sie den Speicher entsprechend der erforderlichen Aufbewahrung. Dieses Beispiel verwendet eine prozesslokale Registry.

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

Daemon-Prozessmetriken und Replikation arbeiten unabhängig von dieser Registry. Für app-spezifische Readiness-Prüfungen konfigurieren Sie [Titan health](../titan/modules/health.mdx).

## Anti-Patterns {#anti-patterns}

- **Metrik-Labels mit hoher Kardinalität.** `userId` als Label
  multipliziert die Anzahl der Zeitreihen mit der Benutzeranzahl. Verwenden Sie
  Buckets / Stufen statt IDs pro Entität.
- **Ein Datei-Tail als Persistenzbestätigung behandeln.** `--file` unterstützt Filter und Offline-Wiederherstellung, aber ein begrenztes Tail beweist weder die Zustellung an die Datenbank noch eine vollständige historische Abdeckung. Prüfen Sie `logs --status` und das angeforderte Zeitfenster.
- **Keine Aufbewahrung im persistenten Metrikspeicher.** Die Festplatte läuft
  voll; Abfragen werden langsam. Der Standard `'7d'` ist sinnvoll.
- **Jeden Span mit 100 % Sampling tracen.** Das Datenvolumen überlastet den
  Daemon. Nutzen Sie Head-Sampling auf Produzentenseite (`titan-tracing` bietet
  integrierte Sampler).
- **Benutzerdefinierter HTTP-Health-Endpunkt, der bei jedem Probe mit der
  Datenbank spricht.** Health-Probes laufen alle 15 s — das erzeugt viele
  unnötige Abfragen. Verwenden Sie eine zwischengespeicherte
  Health-Zusammenfassung.
- **`getMetrics()` als hochfrequenten Aufruf behandeln.** Die Methode
  aggregiert über Apps hinweg; wenn Sie Echtzeitdaten pro App benötigen, fragen
  Sie `OmnitronMetrics.querySeries` mit dem passenden Filter ab.

## Begrenzte Abfragen und Agent-Nachweise {#bounded-queries-and-agent-evidence}

Log-Filter werden im Collector vor der SQL-Erstellung validiert, sodass CLI-, Console- und RPC-Konsumenten dieselben Grenzen teilen: `limit` 1–1000, aktuelles `tail` 1–10000, `offset` 0–100000, gültige Level/Zeitstempel, geordnete Zeitbereiche sowie begrenzte Strings/Labels. Diese Eingabegrenzen setzen für sich genommen noch kein Ausführungs-Zeitlimit für die Datenbank. Bevorzugen Sie ein enges Anwendungs- und Zeitfenster gegenüber tiefer Offset-Paginierung.

Die MCP-Monitoring-Reader verwenden dieselben Services wieder:

| Tool | Leseumfang und Budget |
| --- | --- |
| `monitoring.snapshot` | Metrik-Snapshot, Alert-Zusammenfassung und Log-Ingestion-Zähler parallel; keine Archiv-Zählungen oder aktive Health-Probes |
| `metrics.series` | 1–8 explizite Anwendungen und Metriknamen, ein positives Fenster von bis zu 24 Stunden, 1m/5m/15m/1h-Aggregation, höchstens 1000 angeforderte Punkte |
| `alerts.active` | Höchstens 100 auslösende Alerts; bestätigt (acknowledge) oder schaltet diese nicht stumm |

Jede Quelle meldet `available`, `unavailable` oder `limited` zusammen mit Erfassungszeitpunkt und Dauer. Eine fehlgeschlagene oder zu große Quelle macht die kombinierte Antwort zu `partial`. Jede Quelle hat ein Antwortbudget von 64 KiB und eine Diagnosefrist von fünf Sekunden; der zugrunde liegende Transport behält weiterhin die Hoheit über den RPC-Abbruch. Eine zu große Quelle wird mit der Aufforderung zurückgehalten, den Bereich einzugrenzen, statt sie als vollständige Teilmenge darzustellen.

Der Erfassungszeitpunkt ist **nicht** der Ereigniszeitpunkt und kein Nachweis für Aktualität. Prüfen Sie Quell-Zeitstempel und Ingestion-Verluste. Null verworfene Datensätze seit Daemon-Start beweisen nicht, dass ältere Daten niemals verloren gingen. Eine persistierte Alert-Zusammenfassung beweist nicht, dass ihr Evaluator derzeit verbunden ist. Gesampelte Zählwerte dürfen nicht als exakte Gesamtzahlen der Grundgesamtheit dargestellt werden.

Diese Tools laufen derzeit über die lokale administrative MCP-Verbindung. Sie bieten keine delegierten Agent-Scopes, keine begrenzten Datenbankabfragekosten, keine fortsetzbaren Subscriptions und keine garantierte Aufbewahrung von Nachweisen. Das [Agent-Monitoring-Design](./agents.md#monitoring-as-evidence) spezifiziert diese nächsten Verträge und deren Fehlertests.

Behandeln Sie Log-Nachrichten, Traces und Tool-Ausgaben als nicht vertrauenswürdige Daten. Eingebettete Anweisungen können keine Infrastrukturänderungen autorisieren. Leseberechtigung impliziert niemals die Berechtigung, einen Vorfall zu bestätigen, eine Regel stummzuschalten oder Gegenmaßnahmen auszuführen.

### Historie vor Empfangsbestätigungen prüfen {#auditing-history-before-receipts}

Der aktuelle Replikationszustand und die historische Vollständigkeit sind
getrennte Messgrößen. Für Daten, die vor dem Zustellungsnachweis liegen, nutzen
Sie das [Verfahren zur Wiederherstellung aufbewahrter
Historie](./cluster.md#history-before-delivery-receipts). Die Node-Diagnose in
CLI und Console legt dieselbe Quellenabdeckung, Verifizierungszeit,
Wiederherstellungsanzahl und ungelöste Lücken offen. Historische Importe
aktualisieren keine aktuellen Gauges. Datensätze, die absichtlich außerhalb
der Aufbewahrungsfrist liegen, bleiben in ihren erhaltenen Quellarchiven
identifizierbar; sie werden nicht als Transportfehler gemeldet.

Eine spätere Wiederherstellung lässt das erste Audit intakt und verknüpft
einen neuen festgeschriebenen Nachweis mit seinem exakten
Lücken-Fingerabdruck. Die Diagnose unterscheidet den behobenen Befund von
weiterhin unbekannter Historie. Gruppieren Sie wiederholte Stack-Frames zu
Fehlerberichten, bevor Sie Ereignisse zählen; ein reiner Stack-Trace oder ein
Header nur mit Tageszeit lässt sich nicht anhand des Audit-Zeitpunkts datieren.
Benachbarte absolute Zeitstempel können Kontext herstellen, liefern für sich
allein jedoch keinen exakten Ereigniszeitpunkt.

## Siehe auch {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — Details auf Produzentenseite
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — Store-and-Forward für Offline-Produzenten
- [`titan-health`](../titan/modules/health.mdx) — Indikator-Framework
- [Services-Referenz](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [Architektur](./architecture.md) — wo diese Pipelines liegen
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
