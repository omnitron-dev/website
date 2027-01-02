---
sidebar_position: 10
id: "de/omnitron/observability"
slug: "/de/docs/omnitron/observability"
title: "Beobachtbarkeit"
description: "Wie Logs, Metriken, Traces und Health-Signale durch Omnitron fließen."
locale: "de"
canonicalId: "omnitron/observability"
canonicalSha256: "e94d594f06535bdf"
---

# Beobachtbarkeit {#observability}

Überwachte Anwendungen können Logs, Metriken, Traces und Health-Signale über Titan und Omnitron ausgeben. Welche Signale verfügbar sind, hängt von den Anwendungsmodulen, der Instrumentierung und dem konfigurierten Storage ab. Ein laufender Daemon bedeutet nicht automatisch eine vollständige Instrumentierung. Die Basisausstattung erfordert kein separates Deployment von Prometheus, Loki oder Tempo.

Diese Seite beschreibt diese Pipelines Ende-zu-Ende, damit Sie genau wissen,
an welcher Stellschraube Sie drehen und welchen Storage Sie prüfen müssen,
wenn etwas fehlschlägt.

Verifiziert gegen `apps/omnitron/src/{observability,monitoring,services}/`.

## Die vier Pipelines {#the-four-pipelines}

| Signal | Verantwortlicher | Storage | Bereitstellung |
| ------ | ---------------- | ------- | -------------- |
| **Logs** | Titan-PM-Erfassung + `LogManager` + `LogCollectorService` | Private SQLite-Zustelljournale; Dateien pro App; PostgreSQL/SQLite `logs` | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Metriken** | `MetricsBridge`, Titan-Storage und `OmnitronSync` | PostgreSQL auf Controllern, SQLite-Verlauf und Outbox auf Workern | CLI und Console fragen `OmnitronMetrics` ab |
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

Titan PM richtet die Ausgabeerfassung bereits vor der Einsatzbereitschaft ein – auch für Worker, die durch einen Pool ersetzt werden. Ein UTF-8-Reader verarbeitet jede Pipe vom Prozessstart bis zum EOF. Bei einer fehlgeschlagenen Initialisierung muss kein `WorkerHandle` existieren, bevor Ausgaben den Storage erreichen. Stdout und stderr verschiedener Prozessinstanzen werden getrennt zusammengesetzt. Derselbe kanonische Datensatz speist Dateien, die Datenbank und die Replikation.

Die lokalen Zustelldateien sind `data/application-logs.sqlite` und `data/backend-logs.sqlite` unterhalb des konfigurierten Omnitron-Storage-Verzeichnisses. Sie nutzen SQLite WAL mit `synchronous=FULL` und privaten Dateiberechtigungen. Ausstehende Nachrichten und finalisierte Datensätze überstehen einen Prozesswechsel. Auf unbestätigte Logs wird keine Verdrängung nach dem Prinzip „Älteste zuerst“ angewendet. Die Wiederherstellung prüft die Host-Boot- und Prozessstart-Identität des Writers, nicht nur dessen PID. Sie überprüft unvollständige Datensätze periodisch erneut, sodass ein vorheriges Backend, das nach der Übergabe abstürzt, diese nicht bis zu einem weiteren Neustart liegen lässt. Lässt sich die Lebensdauer des ursprünglichen Writers nicht verifizieren, bleiben diese Bytes mit einer expliziten Diagnosemeldung ausstehend; sie werden nicht finalisiert, solange ein Writer sie möglicherweise noch zusammensetzt. Unter macOS verwenden alle Prozess-Reader die Boot-Session-UUID sowie einen explizit in UTC erfassten Geburtszeitstempel. Legacy-Zeitstempel haben ihre Zeitzone nicht beibehalten: Eine geänderte Darstellung oder eine gemischte Legacy-/UTC-Identität beweist nicht, dass der Writer beendet wurde. Seine unvollständigen Bytes bleiben ausstehend, bis ein natives Prozessende oder ein verifizierter Wechsel des Host-Boots festgestellt wird. Kann die Erfassung ihr Journal nicht schreiben, wird die Pipe pausiert und derselbe Frame erneut versucht. Überwachen Sie die Speicherverfügbarkeit: Backpressure kann letztlich eine Anwendung blockieren, die weiter in eine volle Pipe schreibt.

Eine Datenbankantwort wird erst bestätigt, nachdem die umschließende Transaktion committed wurde. Eine PostgreSQL-Bestätigung erfordert `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` sowie eine geloggte `logs`-Tabelle. Persistentes SQLite erfordert WAL mit `FULL`/`EXTRA` oder ein Disk-Rollback-Journal mit `EXTRA`. Die lokalen Zeilen eines Slaves und die Replikations-Outbox teilen sich eine Transaktion. Wiederholungsversuche behalten die ursprünglichen IDs bei; widersprüchliche Inhalte unter einer vorhandenen ID werden beibehalten und gemeldet, niemals überschrieben.

Datenbank- und Outbox-Fehler nutzen den begrenzten Diagnose-Formatter von Titan, einschließlich der zugrunde liegenden Verbindungsfehler eines `AggregateError` mit leerer Nachricht. Gängige Formen von Zugangsdaten werden geschwärzt. Eine fehlgeschlagene Bestätigung lehnt den aktuellen Drain ab und behält dieselben Datensätze für einen späteren Wiederholungsversuch bei; sie gerät während der Eigentümerbestätigung oder beim Herunterfahren nicht sofort in eine Schleife. Der CLI-Ingestionsstatus und die Console verwenden dieselbe Auswertung und zeigen Ingestions-, Lokaljournal- und Eigentümerjournal-Fehler getrennt an. Ein von einem älteren Backend gemeldeter leerer Fehler gilt weiterhin als Fehler, verbunden mit dem expliziten Hinweis, dass seine Details nicht verfügbar sind.

Die Dateiprojektion besitzt eine eigene Bestätigung. Vor dem Anhängen zeichnet das Journal die Dateiidentität und den ursprünglichen Offset auf. Nach einem Absturz werden übereinstimmende vollständige Bytes einmalig akzeptiert; ein nachweislich unvollständiger Schreibvorgang wird ab diesem Offset erneut abgespielt. Fremde oder ersetzte Bytes lösen eine Diagnosemeldung aus und bleiben unangetastet. Rotation und Komprimierung werden mit Anhängevorgängen serialisiert. Die Dateiaufbewahrung kann bestätigte historische Archive gemäß `maxSize`/`maxFiles` entfernen; ausstehende Zustelldatensätze verdrängt sie nicht.

### Zeitstempel und mehrzeilige Nachrichten {#time-and-multiline-messages}

- Eine strukturierte Nachricht behält ihren mitgelieferten Zeitstempel. PostgreSQL speichert Mikrosekunden; der ursprüngliche Zeitstempel bleibt zudem in den Erfassungsmetadaten erhalten. Die Sortierung erfindet niemals Sekundenbruchteile. Erfassungssequenz und stabile IDs sind von der Ereigniszeit getrennt.
- Unstrukturierte Nachrichten tragen den Zeitpunkt des ersten Lesevorgangs des Elternprozesses aus der Pipe. Das ist die Erfassungszeit, kein Nachweis dafür, wann der Kindprozess den Text erzeugt hat. Das Datensatzdetail kennzeichnet die Zeit als `reported`, `captured`, `inferred` oder als Legacy-Wert `observed`.
- JSON-Zeilen definieren explizite Grenzen. Eingerückte Fortsetzungen und zusammenhängendes unstrukturiertes stderr werden pro Prozess/Stream bis zur nächsten strukturierten Grenze oder 100 ms Leerlaufzeit zusammengesetzt. Beliebige Klartextausgaben besitzen kein universelles Protokoll für Nachrichtengrenzen; verwenden Sie zeilengetrenntes strukturiertes JSON für exakte, anwendungsdefinierte Grenzen.
- Ein ausstehender mehrzeiliger Datensatz wird journalisiert, bevor er als akzeptiert gilt. Ein unterbrochener Eigentümer hinterlässt diese Bytes wiederherstellbar. Physische Zeilen über 256 KiB verwenden verknüpfte Fragmente; übergroße mehrzeilige Datensätze behalten eine Fortsetzungsreferenz. Fragmentgrenzen sind explizite Metadaten, kein verworfener Text.
- Formatierte Header nur mit Tageszeit erfordern eine Datumsableitung. Historische undatierte Ausgaben bleiben ungewiss; diese Implementierung erfindet nicht nachträglich Zeitstempel für alte Dateien.

### Dateien und Startfehler {#files-and-startup-failures}

Eigenständige Apps schreiben `logs/{app}/app.log`; Projekt-Apps schreiben `projects/{project}/{stack}/logs/{app}/app.log`. Error- und Fatal-Datensätze gehen zusätzlich in `error.log`. JSON-Dateien enthalten `_omnitron`-Erfassungsmetadaten. Der Daemon schreibt `logs/omnitron.log`. Die Standardwerte bleiben `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true`; Überschreibungen pro App nutzen `observability.logging`.

Native Entry Guards decken Importe und die Initialisierung ab, bevor Titan verfügbar ist. Sie melden synchron einen strukturierten Fehler mit UTC-Zeit, ID, Komponente und Stack an stderr und bewahren eine private Quelldatei unter `$OMNITRON_HOME/data/startup-failures` auf. Das nächste funktionierende Backend importiert diese Dateien über sein dauerhaftes Journal mit einem atomaren Import-Checkpoint. Ein wiederholter Start dupliziert die Zeile nicht. Bewahren Sie diese Quelldateien als Beleg auf; ein Speicherfehler kann stderr weiterhin als einziges verfügbares Ziel übrig lassen.

Das In-Memory-Tail ist eine begrenzte Komfortansicht. Datenbankverlauf, dauerhaft ausstehende Zustellung und rotierte Dateien haben unterschiedliche Aufbewahrungsfristen und Verfügbarkeiten; ein volles Live-Fenster ist kein Beleg dafür, dass keine weiteren Datensätze existieren.

Die Dateiprojektion während `LogManager.dispose()` verfügt standardmäßig über ein Budget von fünf Sekunden,
konfigurierbar über `LogManagerConfig.shutdownProjectionTimeoutMs`. Ein bereits laufender
Datensatz wird abgeschlossen, bevor das Journal schließt; der nächste Datensatz wird zurückgestellt, sobald das
Budget abläuft. Dies begrenzt das Abarbeiten des Rückstaus, nicht einen blockierten I/O-Aufruf
des Betriebssystems. Zurückgestellte Datensätze und Anhängeabsichten verbleiben in SQLite und werden nach dem
nächsten Start mit denselben IDs und Offsets erneut abgespielt. Gleichzeitige Aufrufer der Freigabe warten auf denselben
Abschluss. Dies verhindert, dass ein großer Rückstau abgeleiteter Dateien die Shutdown-Quittung des
Eigentümers auf unbestimmte Zeit blockiert; es verwirft oder bestätigt keine ungeschriebenen
Datensätze. Ein explizites `flush()` außerhalb der Freigabe wartet weiterhin auf die Dateiprojektion.

### Owner- und Supervisor-Journale {#owner-and-supervisor-journals}

Der residente Execution-Owner verwaltet Worker-Pools auch dann weiter, wenn das Backend ausgetauscht wird.
Sein strukturiertes stdout enthält die Gründe für den Worker-Austausch (`max_lifetime`,
`request_count`, `memory_limit`, `memory_warning`) sowie Prozessbeendigungen. Wenn nur
stderr aufbewahrt wird, gehen diese Ereignisse einschließlich der vom JSON-Logger ausgegebenen Fehler verloren.

Generierte launchd-Jobs behalten sowohl stdout als auch stderr bei. Im residenten Modus
schreibt der Owner nach `$OMNITRON_HOME/execution/owner-service.log` und der Backend-Guardian
nach `$OMNITRON_HOME/execution/supervisor.log` (beziehungsweise unter das konfigurierte
Execution-Verzeichnis, sofern überschrieben). Bei der programmatischen Unit-Generierung kann ein
separates `stdoutLog` festgelegt werden; andernfalls teilen sich beide Streams `stderrLog`. Verworfene,
relative sowie Steuerzeichen enthaltende Pfade werden abgelehnt. Generierte systemd-Units
leiten beide Streams explizit in das Journal:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Diese nativen Supervisor-Journale sind vom Anwendungs-Log-Archiv
und dessen Aufbewahrungsrichtlinie getrennt. Wenden Sie die Journal-Aufbewahrung des Hosts oder Dateirotation darauf an.
Das Bearbeiten einer installierten Unit verbindet die Dateideskriptoren eines laufenden Prozesses nicht neu.
Prüfen Sie die alte und die neue Definition, bewahren Sie die ursprüngliche Runtime- und private
Konfiguration und planen Sie einen kontrollierten Owner-Neustart ein; dieser startet die Anwendungen
des Owners neu. Eine reine Backend-Übergabe lässt das Logging des Owners unverändert. Bereits
von einer älteren Unit verworfene Datensätze lassen sich nicht rekonstruieren.

### `OmnitronLogs` RPC {#omnitronlogs-rpc}

| Methode | Wirkung |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Einträge filtern und zurückgeben (Hinweis: Der Volltextfilter heißt `search`, nicht `grep`; Paginierung über `limit`/`offset`) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Die letzten `tail`-Einträge (Standard: 100) in chronologischer Reihenfolge zurückgeben — für nahezu echtzeitnahes Tailing per Polling abrufen |
| `getLogStats()` | Exakte gespeicherte Anzahlen und Archivbereich; eine analytische Abfrage, kein Health-Check per Polling |
| `getIngestionStats()` | Erfassungsfähigkeit, dauerhaft ausstehende Datensätze/Bytes, Owner-Fehler, letzter bestätigter DB-Commit und letzter Schreibfehler; ressourcenschonend per Polling abrufbar |

`streamLogs` ist ein Polling-freundlicher Aufruf für „aktuelle Einträge“ und kein
Push-Abonnement. `since` schließt die angegebene Zeitstempelgrenze ein; deduplizieren Sie anhand der Zeilen-ID. Die Antwort ist durch `tail` begrenzt – verwenden Sie daher `queryLogs`, um vollständige historische Zeitfenster oder Lastspitzen zu prüfen, die größer als der Live-Tail sind.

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

Console **Logs** und `omnitron logs --status` greifen auf denselben Abruf von `OmnitronLogs.getIngestionStats()` zurück. Zur Überprüfung von Remote-Starts paginiert der ausschließlich für `service_role` verfügbare RPC `OmnitronLogs.readLocalLaunchLogs(...)` empfängerlokale Zeilen der `logs`-Datenbank (`nodeId IS NULL`), eingegrenzt auf bestätigte Anwendungs-Handles und ein Start-Zeitfenster (er liest keine lokalen stdout/stderr-Rohdateien). Der Status beschreibt das verbundene Backend; das Auswählen eines Remote-Nodes in der Log-Tabelle macht aus einem lokalen Ingestion-Zähler keinen Nachweis für den Remote-Pfad. Prüfen Sie für den Remote-Zustellpfad die Node-Replikationsdiagnose.

`lastCommitAt` bezeichnet einen erfolgreichen Datenbank-Commit, nicht den neuesten Ereigniszeitstempel. `journal.pending` umfasst Datensätze, die auf ihre Zustellung warten, und `journal.assembling` kennzeichnet Nachrichten, die noch zusammengesetzt werden. `ownerPending` ist der beobachtete Rückstau beim Owner. `lastError`, `ownerError` und Journal-Fehler erklären Fehlschläge; eine Null in einem nicht verfügbaren oder älteren Backend ersetzt niemals einen Nachweis. Die Zähler beschreiben die Laufzeit dieses Collectors, belegen aber nicht, dass historische Daten niemals verloren gegangen sind.

`capture: legacy-owner` bedeutet ausdrücklich, dass dem laufenden Owner das dauerhafte Protokoll fehlt. Ein reines Backend-Update kann weder die alte Abschneidung noch den flüchtigen Ereignis-Backlog oder fehlende Pipe-Zeitstempel beheben. Die Aktualisierung des Owners erfordert einen genehmigten Anwendungsneustart. Verwenden Sie kein Legacy-Backend zusammen mit einem neuen Owner als stilles Rollback: Stellen Sie ein zueinander passendes Owner-/Backend-Paar wieder her und bewahren Sie dabei alle Journale.

Sichern Sie vor dem Austausch eines Legacy-Owners das exakte Owner-/Backend-Release-Paar,
die Supervision-Konfiguration, das Anwendungsinventar, die Neustartkonfiguration sowie Online-Backups
der SQLite-Datenbank. Bereiten Sie den Kandidaten und das Rollback mit derselben Dependency-Closure vor.
Lesen Sie vor dem Stoppen der Anwendungen deren Bootstrap-Deklarationen in isolierten Prozessen
mit dem Kandidaten, der tatsächlichen Node-Programmdatei und den Preload-Argumenten des Hosts sowie
dem Arbeitsverzeichnis des Daemons ein. Eine reine Paket-Importprüfung testet nicht das
Laden von Kindprozessen. Framework-Preloads müssen auch dann aus der installierten Runtime
aufgelöst werden, wenn der Daemon sein Arbeitsverzeichnis wechselt; bewahren Sie das Verzeichnis auf,
das für die Anwendungsdefinitionen sichtbar ist.
Fahren Sie die Anwendungen geordnet herunter, stoppen Sie beide Supervisoren, ersetzen Sie Owner und Backend
als ein gemeinsam geprüftes Paar und stellen Sie anschließend das gesicherte Inventar sowie den Watch-Zustand wieder her. Ein Owner-Neustart
kann bestehende Pipes und Worker-Threads nicht übernehmen; er erfordert ein kontrolliertes
Wartungsfenster für die Anwendungen, selbst wenn reguläre Backend-Übergaben nahtlos verlaufen.

Nehmen Sie den Übergang erst dann ab, wenn CLI und Console eine dauerhafte Erfassung melden, die Datenbank
einen bestätigten Commit aufweist, keine Owner-/Journal-Fehler vorliegen und ausstehende Datensätze
bestätigt wurden. Überprüfen Sie den Anwendungszustand, den RPC-/Replikationsfortschritt sowie unveränderliche
Experiment-Identitäten in separaten Prüfungen. Ein laufender Prozess allein reicht nicht aus.
Ein Rollback stellt das gesicherte Release-Paar und die Supervision-Konfiguration wieder her und behält dabei
alle aktuellen Daten und Zustellungsjournale bei; überschreiben Sie neuere Schreibvorgänge nicht durch das Wiederherstellen eines alten Datenbank-Snapshots. Historische Datensätze ohne ursprünglichen Erfassungsnachweis behalten diese
Einschränkung auch nach dem Upgrade; ihre ursprünglichen Zeitstempel lassen sich durch nachträgliches
Umetikettieren nicht rekonstruieren.


Die kompakten Log-Zeilen zeigen die Ereigniszeit; die erweiterten Metadaten enthalten Erfassungs-ID, Prozess, Stream, Sequenz, den vollständigen Zeitstempel und die Zeitbasis. Das CLI-JSON enthält dieselben Metadaten. `LogEntryDto.timestamp` bleibt aus Kompatibilitätsgründen in Epoch-Millisekunden erhalten; nutzen Sie die Metadaten, um die ursprüngliche Präzision mit Nachkommastellen einzusehen.

## Metriken {#metrics}

### Datenfluss {#flow}

Der Daemon erfasst Prozessbeobachtungen über Titan. Worker-Samples gelangen in einer einzigen SQLite-Transaktion in die lokale Historie und die Replikations-Outbox. Der Controller ruft ausstehende Einträge ab und schreibt die resultierende Historie in PostgreSQL. CLI und Console lesen dieselbe Speicherdiagnose. Siehe den [Metrik-Datenfluss](./architecture.md#data-flow--metrics-aggregation).

### Metrik-Persistenz und Bestätigung {#metric-persistence-and-confirmation}

Die Metrikhistorie des Daemons verwendet die SQL-Adapter von Titan: PostgreSQL auf Mastern und
SQLite auf aktualisierten Slave-Daemons. Verlaufsabfragen in der Console, CLI-Diagnosen und der
Health-Indikator `metrics-storage` beziehen sich auf denselben Speicher. Es wird keine zweite
Write-only-Metriktabelle gepflegt.

- Ein lokaler Erfassungsaufruf stellt einen Messwert in die Warteschlange. `flush()` bestätigt, dass der
  ausgewählte Speicher die eingereihten Schreibvorgänge abgeschlossen hat; `recordDurable()` gibt eine
  persistente Commit-Quittung zurück oder lehnt ab.
- Ein Slave committet jede Metrik und ihren Replikations-Outbox-Eintrag atomisch. Seine
  ausstehende Warteschlange überdauert einen Daemon-Austausch und eine erneute Datenbankverbindung.
- Ein Master committet die empfangene Metrik und das `sync_ingested`-Ergebnis atomisch.
  Eine fehlende Antwort lässt denselben Quelleintrag ausstehend; eine erneute Übertragung (Replay) gibt das
  bestehende Ergebnis zurück, ohne die Metrik doppelt zu schreiben.
- Ursprüngliche Sample-Zeitstempel und Quellknoten-Labels bleiben beim Transport erhalten. Jeder
  Polling-Zyklus führt genau einen Prozess-Sampler aus (was doppelte parallele Sampler verhindert),
  und die Live-Prometheus-Registry stellt genau die durch die Replikation committeten Samples bereit
  statt unbestätigter zwischengespeicherter Werte; sie ist nicht die Verlaufsdatenbank.
  Wenn die PostgreSQL-Retention durch langsame Schreibvorgänge verzögert wird, prüft die überfällige Bereinigung
  vor einem erneuten Versuch ruhige Intervalle bei lokalem Writer und Backlog zwischen Replikat-Commits.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

Der erste Befehl enthält `storage.status` sowie dieselbe Zusammenfassung und Detailansicht, die auf
der Seite „Metrics“ in der Console angezeigt werden. Sowohl die CLI als auch die Console werten `MetricsStorageStatus`
über `metricsStorageReading(status, now?)` aus
`@omnitron-dev/omnitron/metrics-storage-reading` aus und geben `{ severity, summary, detail }` zurück.
Dabei wird zwischen persistentem, flüchtigem und unbekanntem
Speicher, eingereihten Samples/Bytes, abgeschlossenen Schreibvorgängen, Fehlern, Retentionsfehlern (einschließlich
verzögerter PostgreSQL-Vacuum-/WAL-/Zeitbudget-Durchläufe), beabsichtigtem Archiv-Sampling
(`sampledOut` hängt `"<N> periodic readings kept live only by archive policy"` an `detail` an, ohne eine Warnung in `issues` auszulösen) und
bekannten Verlusten (`droppedSamples`) unterschieden. Erfassungs- und Schreibzähler beschreiben die aktuelle MetricsService-Instanz einschließlich
bestätigter Wiederholungsversuche. Importierte Historien und eingehende Replikations-Commits verfügen über eigene
Nachweise; Zähler für Replikationsquittungen
behalten ihre Tracking-Epoche auf dem Datenträger bei. Ein erfolgreicher RPC-Aufruf oder
eine leere Warteschlange ersetzt keine Datenbankbestätigung.

#### Reserveschutz für virtuelle Hosts und adaptive Archivierungskadenz {#virtual-host-reserve-protection}

Auf einem verwalteten Master-Daemon mit konfigurierten virtuellen `storageRoots` (siehe
[Storage-Roots und Batch-Reservierungen](./infrastructure.md#storage-roots-and-batch-reservations))
verdrahtet der DI-Container `ControllerMetricsStorage` anstelle von einfachem
`PostgresMetricsStorage`:

- **Host-Reserveschutz vor dem Schreiben**: Bevor eine PostgreSQL-Transaktion für Metrikschreibvorgänge oder
  Quittungen geöffnet wird, prüft der Controller sowohl die `vm`- als auch die `backing`-Storage-Roots
  erneut (erfordert einen unveränderten Policy-Digest und aktuelle Messwerte `< 30_000 ms`),
  zieht offene Batch-Speicherreservierungen (`reservedHostBytes`) ab und
  verlangt auf beiden Volumes verbleibenden Spielraum oberhalb von **`1/16` der Reserve des jeweiligen Volumes**.
  Fällt eines der Volumes unter diese Marke oder fehlt ein Messwert bzw. ist abgelaufen,
  wird der Schreibvorgang zurückgestellt, ohne eine PostgreSQL-Transaktion zu öffnen;
  automatische Schwellenwert-Flushes weichen auf das geplante `flushInterval` zurück, während
  Retentionsbereinigungen (`cleanup`) weiterlaufen. Ein Pufferüberlauf erhöht
  `droppedSamples`.
- **Adaptive Archivierungskadenz mit Hysterese**: Startet konservativ im
  Druckmodus (`60_000 ms` Archivierungskadenz für wiederholte Daemon-, App-, Status- und
  Prometheus-Scrape-Gauges), wechselt zur vollen Frequenz (`0 ms` für
  Daemon-/App-/Status-Gauges, `5_000 ms` für Prometheus-Scrape-Gauges), sobald der
  minimale Spielraum über `vm` und `backing` **`3×` Reserve** erreicht, und
  kehrt unterhalb von **`2×` Reserve** in den Druckmodus zurück.
- **Immer archivierte Signale und Live-Aktualität**: Statusänderungen (`app_status`,
  `app_restarts`, `app_instances`, Request-/Fehlerzähler), Uptime-Resets,
  Samples mit Caller-IDs, `recordTyped` und `recordDurable` umgehen das
  Sampling immer. Ausgelassene periodische Beobachtungen erhöhen `sampledOut` (niemals
  `droppedSamples`), aktualisieren jedoch weiterhin den In-Memory-Live-Cache (begrenzt auf
  `10_000` Einträge, geleert bei `evictApp`), sodass `getLatest()` und `getSnapshot()`
  selbst bei vollem Schreibpuffer aktuell bleiben.

Die Migration `015_persistent_metrics` erstellt die Tabelle `metrics_samples` und die zugehörigen
Indizes von Titan über den bestehenden Kysera-gestützten Migrationslebenszyklus von Omnitron. Bei einem
residenten Backend sollten Sie den geprüften additiven Schemaübergang vor der Übergabe vorbereiten bzw. anwenden
und die exakte Rollback-Runtime sowie Quittung aufbewahren. Führen Sie für ein Rollback des Backends
keine Down-Migration aus. Slave-Updates verwenden den lokalen SQLite-Schema-Initialisierer.
Anwendungen benötigen keine direkte Kysera-Abhängigkeit.

Alte unbestätigte Quittungen werden als historische Nachweise aufbewahrt. Ein Upgrade kann sie nicht
nachträglich zertifizieren. `omnitron --json node reconcile <node>` vergleicht aufbewahrte Metrik-Payloads
mit der Datenbank; `--restore` stellt fehlende Samples explizit wieder her und
zeichnet neue Commit-Nachweise auf. Ursprüngliche Nachweise bleiben unverändert. Console und CLI zeigen
spätere Verifizierungen bzw. Wiederherstellungen separat an; siehe [Abgleichsgrenzen und Wiederherstellung](./cluster.md#reconcile-historical-metric-receipts).
Ein Master-Update verbessert die Bestätigung für neue Zustellungen sofort; der Quell-Polling-Producer
wechselt erst nach der Aktualisierung seines Backends auf die atomare Outbox.

Normale Erfassungspuffer sind vor dem Commit begrenzt und flüchtig. Der Standardwert
beträgt 50.000 Samples / 16 MiB; ein Überlauf wird gemeldet und niemals als persistiert bestätigt.
Die Diagrammhistorie verwendet `monitoring.metrics.historyMaxAge` (Standard `7d`), was an
die Retentionsrichtlinie von Titan übergeben wird. Beispielsweise behält `historyMaxAge: '24h'` einen Tag bei. Das
veraltete numerische Feld `monitoring.metrics.retention` steuert die SQL-Historie nicht.
Das Bereinigen der Diagrammhistorie und das Bereinigen zugestellter
Replikationseinträge sind getrennte Vorgänge. Informationen zu dauerhaften Aufrufen, Datenbankeinstellungen,
Abfragebudgets und optionalen Speicheradaptern finden Sie im [Titan-Metriken-Vertrag](../titan/modules/metrics.mdx).

### Producer-Seite — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` ist die
Daemon-interne Bridge, die:

- den von Daemon-Services gemeinsam genutzten `MetricsService` bereitstellt.
- Daemon-interne Metriken (RPC-Aufrufzahlen, App-Supervision-Ereignisse,
  Ergebnisse des Infra-Reconcilers) in derselben
  Kadenz wie App-seitige Metriken in den Speicher schreibt.
- Daemon-weite `omnitron_*`-Zeitreihen neben App-spezifischen
  Zeitreihen erzeugt und dabei Prometheus-Scrape-Gauges pro App in einem einzigen mit Zeitstempel versehenen
  `recordBatch()`-Aufruf innerhalb von `refreshAppGauges()` veröffentlicht, sodass Live-Gauges aktuell bleiben,
  während Archivschreibvorgänge durch die Speicherrichtlinie begrenzt werden.

### Anwendungsmetriken und Worker-Replikation {#application-metrics-and-worker-replication}

Importieren Sie `TitanMetricsModule` für anwendungsspezifische Instrumente. Eine In-Memory-Anwendungs-Registry hält Samples in diesem Prozess vor. Konfigurieren Sie einen persistenten Speicheradapter, wenn die Anwendung eine eigene aufbewahrte Historie benötigt. Der [Titan-Metrik-Leitfaden](../titan/modules/metrics.mdx) behandelt das Aufzeichnen, Abfragen und Flushen von Samples.

Der Daemon erfasst Samples der von ihm überwachten Prozesse. Ein Worker schreibt Samples und Replikationseinträge in einer einzigen SQLite-Transaktion. Der Controller ruft Einträge über das authentifizierte Mesh ab, committet den Zustellnachweis und quittiert die Quelle. Verwenden Sie `omnitron --json metrics` und die Knotendiagnose, um die Persistenz und den Replikations-Backlog zu prüfen. Ältere Quellen können eine abweichende Nachweisabdeckung aufweisen.

### Leseseite — `OmnitronMetrics` (aus `titan-metrics`) {#read-side--omnitronmetrics-from-titan-metrics}

Der Daemon registriert seine rollengeschützte `OmnitronMetricsRpcService`-Fassade
über dem Metrik-Service von Titan. Die Webapp und die CLI nutzen dieselben Verträge.

In der [titan-metrics-Dokumentation](../titan/modules/metrics.mdx) finden Sie die
vollständige API — `getSnapshot`, `querySeries`, `getPrometheusText`,
`getStorageStatus` und eingeschränkte Wartungsoperationen.

### Prometheus-Scrape-Endpunkt — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` betreibt einen kleinen
eigenständigen HTTP-Server *parallel* zur RPC-Schnittstelle, sodass ein
bestehender Prometheus-Server den Daemon direkt scrapen kann:

- `GET /metrics` → Prometheus-Exposition als text/plain
  (`metrics.getPrometheusText()`, nach Aktualisierung der App-spezifischen Gauges in einem einzigen
  Batch). Unter `ControllerMetricsStorage` halten gleichzeitige `/metrics`-Scrapes die
  Live-Exposition aktuell, während die Archivpersistierung von `omnitron_app_*`-Gauges
  auf höchstens einmal alle `5 s` bei ausreichendem Spielraum bzw. `60 s` unter Festplattendruck
  begrenzt wird (Statusübergänge, Neustartänderungen und Uptime-Resets werden
  sofort aufgezeichnet). Diese Exporter-Zeitreihen sind außerdem von
  `acceptsSnapshotMetric` ausgeschlossen, sodass ein Scrape von `/metrics` keine
  Prozess-Liveness in `getLatest()` / `getSnapshot()` vortäuschen oder auffrischen kann.
- `GET /healthz` (und `/health`) → `ok` für Liveness-Probes.
- Alles andere → 404; Nicht-GET → 405.

Der Omnitron-Daemon bindet `MetricsServer` an **`127.0.0.1`** auf `httpPort + 3`
(≈ `9803`), ohne `host`- oder `authToken`-Felder in der `config.json` des Daemons freizugeben
— um einen Daemon aus der Ferne zu scrapen, richten Sie einen Reverse-Proxy oder einen SSH-Tunnel zu
`127.0.0.1:<httpPort + 3>` ein. Wenn Sie `MetricsServer` programmatisch
instanziieren (`MetricsServerOptions`), können Sie `host` (z. B. `0.0.0.0`) zusammen mit einem
Bearer-Token (`authToken`, Vergleich in konstanter Zeit unter `/metrics`, während
`/healthz` öffentlich bleibt; Nicht-Loopback ohne Token protokolliert eine deutliche Warnung) setzen.

Die Grundannahme „kein separater Prometheus-Deployment erforderlich“ gilt also weiterhin —
wenn Sie jedoch *tatsächlich* Prometheus betreiben, ist dies der Endpunkt, auf den Sie
verweisen sollten, anstelle des RPC-Lesepfads.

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

Dies ist der kanonische „Was verbraucht wer“-Snapshot — er wird von
den Übersichtskacheln des Dashboards verwendet.

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # local PostgreSQL lock/wait, databaseBytes, relation and metrics_samples index sizes
```

`--local-postgres-waits` misst Relationsgrößen (`metrics_samples`, `logs`,
`sync_ingested`) sowie einzelne Indexgrößen und Scan-Zahlen von `metrics_samples`, bevor
`databaseBytes` für die gesamte Datenbank berechnet wird, sodass ein Timeout auf Datenbankebene niemals
Messwerte pro Tabelle oder pro Index verwirft.

Verwenden Sie für Zeitreihenabfragen (`OmnitronMetrics.querySeries`) die
Webapp — `OmnitronMetrics` ist ein vom Daemon gehosteter Service und daher
nicht über `omnitron exec` erreichbar (das sich an Services richtet, die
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

| Methode | Wirkung |
| ------- | ------- |
| `ingestSpan(span)` | Einen Span senden |
| `ingestBatch({spans})` | Mehrere Spans senden |
| `getTrace({traceId})` | Ein Trace (alle zugehörigen Spans) |
| `queryTraces(filter)` | Nach Service / Operation / Dauer / Tags / Zeit filtern |
| `getServiceMap()` | Abgeleiteter Aufrufgraph `service_a → service_b` |

Die Speicherung ist **Postgres-gestützt**, kein In-Memory-Ringpuffer:
`TraceCollectorService` puffert Schreibvorgänge für Spans (und schreibt in
`OmnitronDatabase`, sobald der Puffer 500 Spans erreicht oder alle
5 s), und `getTrace` / `queryTraces` / `getServiceMap` führen SQL-Abfragen
gegen diese Tabelle aus.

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

Kein eigener Befehl `omnitron traces`. `OmnitronTraces` ist ein
vom Daemon gehosteter RPC-Service, und `omnitron exec` erreicht nur
Services *innerhalb einer verwalteten App* (das Routing erfolgt nach App-Namen) — daher wird die
Trace-API von der Seite `/traces` der Webapp statt über die CLI genutzt.

## Betriebsstörungen {#operational-failures}

Der [Diagnoseleitfaden](./diagnostics.md) beschreibt die Fehlererfassung, den
Wiederherstellungsstatus in CLI und Console sowie die optionale Zustellung über
Titan-Benachrichtigungen. Der Runtime-Indikator meldet ungelöste Daemon-Fehler
unabhängig vom Zustand der App-Prozesse und der Infrastruktur.

### Grammatik und Validierung von Alert-Regeln — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

Die Daemon-Auswertung, die Regelformulare der Console und `omnitron doctor`
teilen sich ein abhängigkeitsfreies Modul, `@omnitron-dev/omnitron/alerts`,
sodass Regeln, die der Evaluator nicht parsen kann, bereits vor dem Erstellen
abgelehnt werden, anstatt stillschweigend grün zu bleiben.

Die fünf akzeptierten Ausdrucksformen (`ALERT_EXPRESSION_FORMS`, zusammengefasst
in `ALERT_EXPRESSION_HELP`) sind:

| Ausdrucksform | Regeltyp (`alertRuleTypeOf`) | Bedeutung |
| --- | --- | --- |
| `app.<name\|*>.status != <status>` (oder `==`) | `'health'` | Statusprüfung des Anwendungsprozesses |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | CPU- oder Speicherschwellenwert (`>`, `<`, `>=`, `<=`) |
| `infra.<name\|*>.health != <status>` (oder `==`) | `'health'` | Health-Prüfung des Infrastruktur-Containers |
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

Übergeben Sie `partial = true` an `readAlertRuleFields(input, true)`, wenn Sie
ein Patch-Update (`OmnitronAlerts.updateRule`) validieren, damit ausgelassene
Felder weiterhin fehlen. `@omnitron-dev/omnitron/alerts` exportiert außerdem
`ALERT_QUERY_LIMIT`, das gemeinsame Limit für Alert-Listenabfragen in Daemon
und Console. Regelaktualisierungen und -löschungen akzeptieren ein optionales
`expectedRevision` (`AlertRuleTarget`), um gleichzeitige Bearbeitungen
abzufangen, während `getActiveAlerts({ inboxFor })` und
`markNotificationsRead({ inboxFor, ids })` private Lesebestätigungen
synchronisieren.

### Ergebnisse von Audit-Zeilen — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` und die Audit-Ansicht in der Console nutzen gemeinsam
`@omnitron-dev/omnitron/audit-outcome`, um ohne Node-Abhängigkeiten zu
klassifizieren, wie eine auditierte Aktion geendet hat:

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` liest `details.outcome` (`'ok' | 'partial' | 'failed'`) oder fällt
auf `'failed'` zurück, wenn `action` auf `.failed` endet (und gibt `null`
zurück, wenn keines von beiden erfasst ist). `outcomeReason` extrahiert
`details.notUp` für `'partial'`-Zeilen und `details.error` / `details.message`
für `'failed'`-Zeilen zusammen mit dem Quellschlüssel, sodass Aufrufer ihn in
den übrigen Detailfeldern nicht wiederholen.

### Alert-Zustellung von einem Node überprüfen {#alert-drill}

Kann der Controller einen kritischen Vorfall von einem Remote-Worker anzeigen?
Ein Administrator kann einen als **TEST** markierten Vorfall über das
registrierte Mesh senden. Dadurch wird ein reales Ereignis in den
Alerts-Verlauf geschrieben. Wählen Sie einen registrierten Remote-Node und
verwenden Sie dessen vollständige ID.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Beobachtung | Was sie belegt |
| --- | --- |
| Ein ausgestelltes Ticket und eine Event-ID | Der Worker hat den Test in die Warteschlange gestellt. Die Zustellung steht noch aus. |
| Bestätigter Nachweis | Der Controller hat die aufbewahrten Empfangsbestätigungen für dieses Ereignis verifiziert. |
| Ein passender behobener Verlaufseintrag | Der Test erscheint in den aktuellen Alerts des Controllers für diesen Node, mit den ursprünglichen Auslöse- und Behebungszeiten. |

Die CLI überprüft alle drei Phasen. Tritt ein Timeout auf, bewahren Sie das
zurückgegebene Ticket und sämtliche Nachweise auf. Prüfen Sie dieses Ticket mit
`OmnitronNodes.inspectAlertDrill`, bevor Sie einen weiteren Drill auslösen.
Ein neuer Befehl erzeugt einen weiteren Vorfall. Das Ergebnis deckt den
Alerts-Verlauf des Controllers ab. Prüfen Sie externe Benachrichtigungskanäle
separat.

Fügen Sie `--reconnect` nur in einem Wartungsfenster bei inaktiven Daemons
hinzu. Diese Option stellt vor der Zustellung die Management-Verbindung des
ausgewählten Nodes neu her.

## Health {#health}

Zwei Ebenen: **App-/Infra-Health** (On-Demand-Probes über `OmnitronHealth`)
und **Node-Health** (maschinenübergreifende Verfügbarkeit). Darüber liegen
**titan-health-Indikatoren**, die den Live-Zustand für die eigene
`/health`-Zusammenfassung des Daemons verdichten.

### `OmnitronHealth` — Aktives Probing {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`,
bereitgestellt als `OmnitronHealth`) kombiniert den Anwendungszustand des
Orchestrators mit aktiven HTTP-/TCP-Probes. CLI, Console und Agent-Tools lesen
diesen gemeinsamen Dienst:

- **Application Health** — fachliche Prüfungen, die vom überwachten Worker
  zurückgegeben werden. Eine fehlgeschlagene Prüfung oder ein fehlgeschlagener
  RPC bleibt sichtbar, selbst wenn der Prozess online ist.
- **Deklarierte Readiness** — konfigurierte Readiness-Messungen ersetzen einen
  angenommenen HTTP-Endpunkt, wenn sie von der Anwendung bereitgestellt werden.
- **HTTP** — GET `/health` auf dem veröffentlichten Port der Anwendung;
  erwartet HTTP 200.
- **TCP** — Verbindung zu den veröffentlichten Ports der deklarierten
  Infrastrukturdienste herstellen.
- **Prozess-Liveness** — wird separat gemeldet; sie überschreibt keine
  fehlgeschlagenen Prüfungen.

Health-Hooks sollten `{ status, checks: [{ name, status, message }] }`
zurückgeben. Benutzerdefinierte `details`-Felder sind nicht Teil dieses
Vertrags: Tragen Sie den umsetzbaren Grund in die `message` einer Prüfung ein.
Ein Hook, der lediglich das Urteil „degraded“ oder „unhealthy“ zurückgibt, führt
dennoch zum Fehlschlagen des Gesamtberichts.
`omnitron --json health-check [app]` gibt dieselben Prüfungen mit einem
Exit-Code ungleich null zurück, wenn ein Bericht „unhealthy“ oder „degraded“ ist.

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
Infrastruktur-Health-Kontext des Projektmanagers fragt seine Methode `check()`
Docker aktiv über
`listManagedContainers({ orThrow: true, consoleEvidence: true })` ab, schlägt
mit `unhealthy` fehl, wenn Docker nicht antwortet, und bewertet verwaltete
Container anhand des lokalen Stack-Intents (erforderlich, absichtlich inaktiv,
stillgelegt oder unaufgelöst — siehe
[Container-Status und Stack-Intent](./diagnostics.md#container-state-and-stack-intent)).
Auf einem unberührten initialen Linux-System-Slave (`runtime/initial-slave.json`
und passender `runtime/initial-supervision.json` ohne konfigurierte Apps,
Stacks, Projekte, Infrastruktur oder Gateways, ohne `DOCKER_*`-Variablen, ohne
Rootless-Socket und ohne Docker-Installation auf dem Host) meldet `check()` den
Status `unhealthy`
(`'Waiting for the resident owner to confirm the workload inventory'`), bis der
Resident Owner ein leeres Workload-Inventar bestätigt, und meldet anschließend
`healthy` mit `{ source: 'not-required', total: 0, running: 0, services: [] }`.
Sobald jemals Docker oder irgendein Workload erkannt wurde, rastet
`dockerRequired` dauerhaft ein, sodass ein späterer Docker-Ausfall immer als
`unhealthy` gemeldet wird.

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
| `intervalMs` | `60_000` (1/min) |
| `concurrency` | `20` |
| `offlineTimeoutMs` | `90_000` |
| `startupTimeoutMs` | `120_000` |
| `pingEnabled` | `true` (ICMP) |
| `pingTimeout` | `5_000` |
| `sshTimeout` | `10_000` |
| `omnitronCheckTimeout` | `15_000` |
| `retentionDays` | `90` |
| `uptimeIntervalMs` | `86_400_000` (24 Std. pro Segment der Uptime-Leiste) |

Der Verlauf pro Node wird 90 Tage lang gespeichert und in der Webapp als
grüne/gelbe/rote **Uptime-Leisten** dargestellt.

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
  - `daemon-state.db` — Lokale Registrierungen, verschlüsselter Secrets-Vault (`state_kv`), Ausführungs-Intent und -Status
  - `application-logs.sqlite` — Dauerhaftes Anwendungsausgabe-Journal
  - `backend-logs.sqlite` — Dauerhaftes Backend-Ausgabe-Journal
- `logs/`
  - `omnitron.log` — Backend-Protokoll
  - `omnitron.error.log` — Backend-Fehler
  - `api/` — Beispiel für eine eigenständige Anwendung
    - `app.log` — Kombinierte Anwendungsausgabe
    - `error.log` — Fehlerausgabe
    - `app.log.1.gz` — Beispiel für ein aufbewahrtes Archiv
- `projects/`
  - `{project}/`
    - `{stack}/`
      - `logs/`
        - `{app}/` — Projektanwendungsprotokolle und rotierte Archive
- `execution/` — Journale von Resident Owner und Guardian
- `secrets.enc` — Veraltete Einmal-Importdatei (wird beim ersten Laden in `daemon-state.db` migriert und entfernt)
:::

Controller-Logs, -Metriken und -Traces werden in seiner konfigurierten
Datenbank persistiert. Der Worker-Verlauf und ausstehende Replikationen nutzen
lokalen SQLite-Speicher. Diese Abfragespeicher sind von den privaten
Zustellungsjournalen getrennt; siehe die Pipeline-Beschreibungen weiter oben
für deren Commit- und Bestätigungssemantik.

## Aufbewahrung {#retention}

| Signal | Standard-Aufbewahrung |
| ------ | ----------------- |
| Log-Dateien | `logging.maxFiles` × `logging.maxSize` pro Stream |
| Log-Datenbank | `logging.databaseRetentionDays` (Standard: 14 Tage; nicht-positive Werte deaktivieren die Bereinigung) |
| Unbestätigte Logs | Werden im lokalen Journal aufbewahrt, bis beide Ziele bestätigen; werden niemals durch Datei-/Datenbank-Retention entfernt |
| Omnitron-Metrikverlauf | `monitoring.metrics.historyMaxAge` (Standard: `7d`, stündlicher Bereinigungsdurchlauf) |
| Eigenständiger Titan-Metrikverlauf | `retention.maxAge` (Standard: `7d`) |
| Traces (Schreibpuffer) | Wird bei 500 Spans oder alle 5 s nach Postgres geleert |
| Traces (persistent) | Postgres (`OmnitronDatabase`) — Bereinigung/Aufbewahrung auf DB-Ebene |
| Health-Verlauf | `healthMonitor.retentionDays` (Standard: 90 Tage) |
| Alert-Ereignisse | aus der regelbezogenen Aufbewahrung von `OmnitronAlerts` |

Passen Sie die Aufbewahrung an Ihr Speicherbudget an; die Standardwerte sind
für kleine bis mittlere Flotten sinnvoll gewählt.

### Telemetrieverlauf zurücksetzen {#resetting-telemetry-history}

Wenn Controller-Telemetrietabellen stark anwachsen oder aufgebläht sind, prüft
`omnitron doctor` die älteste aufbewahrte Zeile sowohl in `public.logs` als
auch in `public.metrics_samples` und weist Administratoren auf ein geprüftes
Zurücksetzen hin. Administratoren können `metrics`, `logs` oder `both` separat
über [`omnitron telemetry reset`](./cli.md#telemetry-reset), die Aktion
**Verlauf zurücksetzen** auf den Console-Seiten [Metriken](./console.md#metrics)
und [Logs](./console.md#logs) oder über den RPC-Dienst `OmnitronTelemetry`
(`previewReset`, `resetHistory`, `resetReceipt`) bereinigen.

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
Fremdschlüssel) gebunden. Die Bestätigung läuft innerhalb einer Transaktion
(`lock_timeout = '1s'`, `statement_timeout = '15s'`), die die aktive
Admin-Sitzung erneut prüft, `TRUNCATE TABLE ... CONTINUE IDENTITY RESTRICT`
ausführt und das Audit-Ereignis `telemetry.reset` mit `beforeBytes` und
`afterBytes` protokolliert.

Audit-Datensätze, Sync-Bestätigungen, lokale Log-Dateien, Backups und
Remote-Datenbanken bleiben unberührt. Da die Live-Erfassung weiterläuft, können
in der Warteschlange befindliche oder neu eintreffende Samples und Logs
unmittelbar nach der Bestätigung erscheinen. Geht eine Bestätigungsantwort
verloren, fragen Sie `resetReceipt` (`--receipt <uuid>` oder
**Audit-Datensatz prüfen** in der Console) mit demselben Scope ab, anstatt ein
zweites Zurücksetzen auszulösen.

## Telemetrie aus Ihren Apps anbinden {#wiring-telemetry-from-your-apps}

Stdout und Stderr einer überwachten Anwendung erreichen bereits die Log-Erfassung des Owners. Um anwendungsspezifische Metriken hinzuzufügen, registrieren Sie das Metrics-Modul und wählen den Speicher entsprechend der erforderlichen Aufbewahrungsdauer. Dieses Beispiel verwendet eine prozesslokale Registry.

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

Daemon-Prozessmetriken und Replikation arbeiten unabhängig von dieser Registry. Für anwendungsspezifische Readiness-Checks konfigurieren Sie [Titan Health](../titan/modules/health.mdx).

## Anti-Patterns {#anti-patterns}

- **Metrik-Labels mit hoher Kardinalität.** `userId` als Label
  multipliziert die Anzahl der Zeitreihen mit der Anzahl der Benutzer.
  Verwenden Sie Buckets oder Tiers statt IDs pro Entität.
- **Einen Datei-Tail als Persistenzbeleg behandeln.** `--file` unterstützt Filter und Offline-Wiederherstellung, ein begrenzter Tail beweist jedoch weder die Zustellung in die Datenbank noch eine vollständige historische Abdeckung. Prüfen Sie `logs --status` sowie das angeforderte Verlaufsfenster.
- **Keine Aufbewahrungsfrist im persistenten Metriken-Store.** Der
  Datenträger läuft voll; Abfragen werden langsam. Der Standardwert `'7d'` ist sinnvoll.
- **Jeden Span mit 100 % Sampling tracen.** Das Datenvolumen überlastet
  den Daemon. Verwenden Sie Head-Sampling beim Producer (titan-tracing
  verfügt über integrierte Sampler).
- **Eigener HTTP-Health-Endpunkt, der bei jedem Probe mit der Datenbank
  kommuniziert.** Health-Probes laufen alle 15 s – das sind sehr viele
  unnötige Abfragen. Verwenden Sie eine zwischengespeicherte Health-Zusammenfassung.
- **`getMetrics()` als hochfrequenten Aufruf verwenden.** Die Methode
  aggregiert über mehrere Apps hinweg; wenn Sie Echtzeitdaten pro App
  benötigen, fragen Sie `OmnitronMetrics.querySeries` mit dem passenden Filter ab.

## Begrenzte Abfragen und Agenten-Nachweise {#bounded-queries-and-agent-evidence}

Log-Filter werden vor der SQL-Erstellung im Collector validiert, sodass CLI-, Console- und RPC-Konsumenten dieselben Grenzwerte teilen: `limit` 1–1000, aktuelles `tail` 1–10000, `offset` 0–100000, gültige Level/Zeitstempel, geordnete Zeitbereiche sowie begrenzte Strings/Labels. Diese Eingabegrenzen legen für sich genommen noch kein Ausführungszeitlimit in der Datenbank fest. Bevorzugen Sie eine enge Eingrenzung auf Anwendung und Zeitfenster gegenüber tiefer Offset-Paginierung.

Die MCP-Monitoring-Reader verwenden dieselben Services:

| Tool | Auslesung und Budget |
| --- | --- |
| `monitoring.snapshot` | Metrik-Snapshot, Alert-Zusammenfassung und Log-Ingestion-Zähler parallel; keine Archivzählungen oder aktiven Health-Probes |
| `metrics.series` | 1–8 explizite Anwendungen und Metriknamen, ein positives Zeitfenster bis zu 24 Stunden, 1m/5m/15m/1h-Aggregation, maximal 1000 angeforderte Datenpunkte |
| `alerts.active` | Maximal 100 auslösende Alerts; bestätigt oder unterdrückt diese nicht |

Jede Quelle meldet `available`, `unavailable` oder `limited`, zusammen mit Erfassungszeitpunkt und Dauer. Eine fehlgeschlagene oder zu große Quelle macht die kombinierte Antwort zu `partial`. Jede Quelle hat ein Antwortbudget von 64 KiB und eine Diagnosefrist von fünf Sekunden; der zugrunde liegende Transport behält weiterhin die Hoheit über den RPC-Abbruch. Eine zu große Quelle wird mit der Aufforderung zurückgehalten, den Umfang einzugrenzen, anstatt sie als vollständige Teilmenge auszugeben.

Der Erfassungszeitpunkt ist **nicht** der Ereigniszeitpunkt und kein Beleg für Aktualität. Prüfen Sie Quellzeitstempel und Ingestion-Verluste. Null verworfene Datensätze seit dem Daemon-Start beweisen nicht, dass ältere Daten niemals verloren gegangen sind. Eine persistierte Alert-Zusammenfassung beweist nicht, dass ihr Evaluator derzeit verbunden ist. Gesampelte Zählwerte dürfen nicht als exakte Gesamtwerte dargestellt werden.

Diese Tools laufen derzeit über die lokale administrative MCP-Verbindung. Sie bieten keine delegierten Agenten-Scopes, keine begrenzten Datenbankabfragekosten, keine fortsetzbaren Subscriptions und keine garantierte Aufbewahrung von Nachweisen. Das [Design für Agenten-Monitoring](./agents.md#monitoring-as-evidence) spezifiziert diese nächsten Verträge und ihre Fehlertests.

Behandeln Sie Log-Nachrichten, Traces und Tool-Ausgaben als nicht vertrauenswürdige Daten. Eingebettete Anweisungen können keine Infrastrukturänderungen autorisieren. Eine Leseberechtigung impliziert niemals die Berechtigung, einen Vorfall zu bestätigen, eine Regel stummzuschalten oder Gegenmaßnahmen auszuführen.

### Verlauf vor Empfangsbestätigungen auditieren {#auditing-history-before-receipts}

Der aktuelle Replikationsstatus und die historische Vollständigkeit sind getrennte Messgrößen.
Für Daten, die vor dem Vorliegen von Zustellungsnachweisen entstanden sind, verwenden Sie das
[Verfahren zur Wiederherstellung aufbewahrter Verlaufsdaten](./cluster.md#history-before-delivery-receipts).
Die Node-Diagnose in CLI und Console legt dieselbe Quellenabdeckung, Verifizierungszeit,
Wiederherstellungszähler und ungelöste Lücken offen. Historische Importe aktualisieren keine
aktuellen Gauges. Datensätze, die absichtlich außerhalb der Aufbewahrungsfrist liegen, bleiben
in ihren erhaltenen Quellarchiven identifizierbar; sie werden nicht als Transportfehler gemeldet.

Eine spätere Wiederherstellung lässt das erste Audit intakt und verknüpft einen neuen
festgeschriebenen Nachweis mit seinem exakten Lücken-Fingerprint. Die Diagnose unterscheidet
den behobenen Befund von noch unbekanntem Verlauf. Gruppieren Sie wiederholte Stack-Frames zu
Fehlerberichten, bevor Sie Ereignisse zählen; ein einfacher Stack-Trace oder ein Header nur
mit Tageszeit lässt sich nicht anhand des Audit-Zeitpunkts datieren. Benachbarte absolute
Zeitstempel können einen Kontext herstellen, liefern für sich allein jedoch keinen exakten
Ereigniszeitpunkt.

## Siehe auch {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — Details auf Producer-Seite
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — Store-and-Forward für Offline-Producer
- [`titan-health`](../titan/modules/health.mdx) — Indikator-Framework
- [Service-Referenz](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [Architektur](./architecture.md) — wo diese Pipelines verortet sind
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
