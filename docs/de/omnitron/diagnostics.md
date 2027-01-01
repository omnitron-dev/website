---
id: "de/omnitron/diagnostics"
slug: "/de/docs/omnitron/diagnostics"
title: "Betriebsdiagnose"
description: "Interpretieren Sie einen Diagnosebefund, verfolgen Sie seine Nachweise nach und verifizieren Sie die Wiederherstellung in der CLI oder Console."
locale: "de"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "761f281fdd0d671c"
---

# Betriebsdiagnose {#operational-diagnostics}

Eine Diagnose muss angeben, was fehlgeschlagen ist, was beobachtet wurde und was den Dienst wiederherstellen kann. Omnitron verwendet denselben Befund-Vertrag in Befehlen, im Runtime-Status und in Benachrichtigungsadaptern. Eine Erfassung bedeutet nicht, dass eine Wiederherstellung stattgefunden hat, und die Annahme durch einen Broker bedeutet nicht, dass eine Person eine Nachricht erhalten hat.

`doctor` prüft das vollständige interne Datenbankschema einschließlich Titans Tabelle `metrics_samples`. Der normale Test-Typecheck verifiziert, dass die Liste der erforderlichen Tabellen sowohl geerbte Modultabellen als auch die eigenen Tabellen von Omnitron abdeckt. Eine fehlende Metriktabelle ist ein Datenbankbefund und kein intaktes leeres Diagramm.

## Einen Fehler untersuchen {#investigate-a-failure}

```bash
omnitron --json health
omnitron --json doctor
omnitron --json doctor --volumes-only
omnitron --json doctor --compare-volumes baseline-volumes.json
omnitron logs omnitron -n 100
omnitron inspect project/stack/application
omnitron migrate status --daemon
```

`doctor --volumes-only` untersucht bei Bedarf eingehängte Host-Volumes (gruppiert nach Socket-Fingerabdruck, Gerät und Dateisystem-ID und kennzeichnet `capacityVaries`, `infra.minio-capacity`, `infra.storage-reserve`, `infra.volume-capacity` sowie `infra.health-probe`), während `--compare-volumes <file>` einen gespeicherten Volume-Snapshot vergleicht (`infra.volume-comparison`).

Die Node-Diagnose der Console zeigt dieselben Zustandsindikatoren wie die CLI an. Der Indikator `runtime-diagnostics` hält ungelöste Runtime-Fehler fest. Erweitern Sie **Evidence and recovery**, um Ursachen, Häufigkeiten des Auftretens und nächste Schritte anzuzeigen; der Log-Link behält den ausgewählten Node bei. Beim Wechseln des Nodes werden die Messwerte des vorherigen Nodes sofort gelöscht. Der Dialog zeigt einen Ladezustand an, bis der ausgewählte Node antwortet, und eine ältere Anfrage kann eine neuere Prüfung nicht überschreiben.

| Fehlergrenze | Nachweis und Reaktion |
| --- | --- |
| Anwendungsprozess | Titan klassifiziert betriebliche Fehler und steuert das Herunterfahren; Omnitron überwacht den Prozesszustand und erfasst Logs |
| Daemon-Prozess | Unbehandelte Rejections, nicht abgefangene Exceptions und Startfehler erzeugen strukturierte, geschwärzte Diagnosen |
| Geplante Aufgaben | Session-Bereinigung, Metriken, Alert-Auswertung, Fleet-Heartbeat, Log-Rotation und Replikation behalten den Fehlerzustand bis zu einem erfolgreichen Durchlauf bei |
| Startabhängigkeiten | Fehlgeschlagene Migrationen, fehlende Scheduler-Registrierung, Telemetrie, Traces und Leader-Election bleiben im Zustand sichtbar |
| Datenbank | Abgelehnte Queries, verschachtelte Ursachen, Treibercodes, Transaktions-/Rollback-Fehler und Migrationsintegrität bleiben unterscheidbar |
| Event-Observer | Asynchrone reguläre und Wildcard-Fehler erreichen den Aufrufer; Fehler bei Observern für den Benachrichtigungs-Lebenszyklus verschlechtern den Zustand, ohne zugestellte Nachrichten erneut zu senden |
| Alert-Zustellung | Die bestehende Alert-Outbox behält ausstehende Übergänge bei und protokolliert Zustellungsfehler, einschließlich fehlender Consumer |
| Benachrichtigungstransport | Der Diagnoseadapter unterscheidet zwischen eingereiht, dupliziert, nicht verfügbarem Consumer und fehlgeschlagener Veröffentlichung |

Der Runtime-Zustand ist eine begrenzte Projektion dieses Daemon-Prozesses und kein zweiter persistenter Event-Store. Er speichert höchstens 100 aktive Diagnosecodes und zählt Wiederholungen. Das Daemon-Log ist die persistente Aufzeichnung. Verdrängte Einträge werden als verlorene Projektionsabdeckung gemeldet; ein Neustart löscht den prozesslokalen Zustand, nicht aber das Log. Unbehandelte Fehler werden nicht automatisch als behoben erklärt. Periodische Jobs löschen ihren eigenen Befund erst nach ihrer nächsten erfolgreichen Ausführung.

Die Notfall-stderr-Grenze verwendet native synchrone Schreibvorgänge. Ein voller Datenträger, eine geschlossene Pipe oder ein nicht beschreibbarer Deskriptor kann keinen unbehandelten Stream-Fehler auslösen und den Owner beenden, während dieser einen anderen Fehler meldet. Fehlgeschlagene Schreibvorgänge behalten ihre Anzahl, den letzten Fehler und den Zeitstempel im Zustand von `runtime-diagnostics` bei, selbst nachdem der ursprüngliche Befund behoben wurde. Diese Einträge verbleiben im begrenzten Arbeitsspeicher; nicht verfügbarer Speicher bedeutet, dass sie nicht dauerhaft aufgezeichnet werden. Der nächste erfolgreiche Ausgabeversuch löscht den aktuellen Ausgabefehler, während der Fehlerzähler erhalten bleibt. Der Zustand der Titan-Logger-Sink und das dauerhafte Log-Journal melden ihre eigenen asynchronen Fehler und Commit-Bestätigungen; die Annahme eines Log-Aufrufs beweist keine Persistenz.

Der Prozessmonitor beobachtet Exceptions, ohne Titans Richtlinie zum Herunterfahren zu ersetzen. Eine fatale Exception wird durch das Protokollieren nicht harmlos. Ein fehlerfreier Status beweist zudem keine Korrektheit der Anwendung: Registrieren Sie fachliche Health-Checks und überwachen Sie deren Abdeckung. Ältere Daemons ohne den Runtime-Indikator erscheinen in `doctor` als ungeprüfte Abdeckung.

## Ein laufender Host mit ausgefallenem Datenträger {#host-storage-health}

*Verfügbar ab Omnitron 0.4.15.*

Ein Server kann Anfragen weiter beantworten, nachdem eine Seite eines Zwei-Datenträger-Spiegels ausgefallen ist. Der verbleibende Datenträger bedient Lese- und Schreibvorgänge, aber ein weiterer Ausfall kann das Array offline nehmen. Ein Diagramm zum freien Speicherplatz oder ein erfolgreicher Health-Check der Anwendung kann Ihnen nicht sagen, wie viele Kopien der Daten noch vorhanden sind.

Jeder Linux-Daemon liest im Überwachungsintervall sein eigenes Kernel-Speicherinventar aus. Die integrierte Regel **Linux storage degraded** öffnet beim ersten bestätigten Fehler einen kritischen Alert. Bei einem RAID1-Spiegel können diese drei Beobachtungen im selben Vorfall auftreten.

| Kernel-Beobachtung | Interpretation für den Betreiber |
| --- | --- |
| `md0` meldet `degraded=1` und eines von zwei Mitgliedern synchron | Der Spiegel hat seine Redundanz verloren. |
| `nvme1` meldet `state=dead` | Linux kann diesen Controller nicht mehr verwenden. |
| `nvme1n1` meldet `sectors=0` | Der Namespace stellt derzeit keine nutzbare Kapazität bereit. |

Öffnen Sie **Alerts**, um den meldenden Node zu identifizieren. Mit System-Lesezugriff führt Sie **Inspect storage** direkt zum Tab **Storage** dieses Hosts. Verwenden Sie `omnitron --json system --node <node-id>`, um dieselben Daten über das authentifizierte Mesh abzurufen. Ein Kernel-Fehler identifiziert die betroffenen Geräte. Ein Hardware-Techniker kann anhand dieser Beobachtungen ein ausgefallenes Laufwerk von Problemen mit dem Steckplatz, dem Controller oder der Stromversorgung unterscheiden.

Wiederholte Stichproben aktualisieren denselben Vorfall. Ein getrennter Node, ein nicht lesbares Gerät oder ein sich noch im Wiederaufbau befindender Spiegel kann keine Wiederherstellung bestätigen. Sobald der Daemon die Wiederherstellung der betroffenen Geräte oder der zugehörigen Spiegel beobachtet, zeichnet er einen Übergang in den behobenen Zustand auf. Der auslösende Daemon stellt kritische Übergänge über seine konfigurierte Alert-Sink zu. Der Controller zeigt den Vorfall an, sobald sich der Node synchronisiert. Aktualisieren Sie zuerst den Controller und danach die überwachten Nodes. Ältere Daemons können freien Speicherplatz melden, ohne den Hardware-Zustand zu berichten.

## Prozess, Zustand und Startvoraussetzungen {#process-health-and-start-prerequisites}

`stack list`, `stack status` und die Console zeigen den Prozess-Lebenszyklus getrennt vom Anwendungszustand an. **Running** bedeutet, dass die erwarteten Prozesse online beobachtet wurden; es beweist nicht, dass ihre fachlichen Prüfungen bestanden wurden. **Healthy**, **Health warning**, **Unhealthy** und **Health unknown** beschreiben diese Prüfungen. Eine absichtlich gestoppte Anwendung hat den Zustand **Not running** statt eines erfundenen Probe-Fehlers.

Die Stack-Detailansicht bewahrt die Anwendung, den physischen Node sowie fehlgeschlagene oder mit Warnung versehene Prüfungen auf. Eine intakte Replik kann keine unbeobachtete Replik auf einem anderen Node verbergen. Fehlende Messwerte und fehlgeschlagene Owner-/Node-Lesevorgänge bleiben unbekannt. Gleichzeitige lokale Stack-Leser teilen sich eine Owner-Beobachtung, und ein während dieses Lesevorgangs ersetzter Prozess kann nicht den Zustand des vorherigen Prozesses erben. CLI und Console verwenden denselben Messwert über `stackHealthReading` und `healthLabel` aus `@omnitron-dev/omnitron/stack-reading`.

```typescript
import { stackHealthReading, healthLabel } from '@omnitron-dev/omnitron/stack-reading';

type StackHealthInput = Parameters<typeof stackHealthReading>[0];

export function formatStackHealth(observation?: StackHealthInput) {
  const reading = stackHealthReading(observation);
  return `${healthLabel(reading.status)}: ${reading.detail}`;
}
```

**Start prerequisites** (`stack diagnose`) ist ein separater, schreibgeschützter Preflight-Check: Er erläutert, was ein Start erfordern oder ändern würde. Er startet keine Anwendungen und kann den Zustand eines zukünftigen Starts nicht feststellen.

## Zuständigkeit für die Stack-Infrastruktur {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` und die Stack-Diagnose der Console prüfen die Berechtigung zur Provisionierung, bevor sie abgeleitete Dienste überprüfen. Bei `controller`- und `external`-Infrastrukturzuständigkeit erläutert **Infrastructure ownership**, wer für Provisionierung/Migrationen zuständig ist, und **Application connections** bleibt **unknown**, bis Endpunkt-Erreichbarkeit, Zugangsdaten und Schema tatsächlich geprüft wurden. Der Node erstellt keine Ersatzdatenbanken oder -Container, um diesen Messwert grün zu färben. Widersprüchliche Infrastrukturdeklarationen oder ein fehlendes Controller-Source-Binding blockieren die Diagnose mit einem Konfigurationsgrund. Siehe [Zuständigkeit für die Infrastruktur](./infrastructure.md#infrastructure-ownership).

## RPC-Verbindung und Replikation {#rpc-connection-and-replication}

Führen Sie `omnitron node check <id>` aus oder öffnen Sie **Nodes → Diagnostics**. Beide nutzen denselben Verbindungsmesswert. Eine laufende Anwendung, ein per SSH erreichbarer Rechner und eine funktionierende authentifizierte RPC-Sitzung sind getrennte Beobachtungen.

Stack- und Release-Ansichten melden **Inventory observed** oder **Inventory unavailable**. Letzteres bedeutet, dass der Controller die Anwendungs-Eigentümerschaft nicht auslesen konnte; es beweist nicht, dass der Host oder der Transport offline ist. Die Topologie führt diesen Node weiterhin als **unknown**, und `stack status` meldet dessen Inventar als **unobserved**. Nutzen Sie die Node-Diagnose, um einen Verbindungsfehler von einem nicht verfügbaren Prozesseigentümer zu unterscheiden; die Replikation kann aktiv bleiben, während das Anwendungsinventar nicht verfügbar ist.

| Beobachtung | Bedeutung und nächster Schritt |
| --- | --- |
| Direkt / über SSH verbunden | Aktueller RPC-Heartbeat und verifizierte Service-Anmeldeinformationen; Replikation separat prüfen |
| Verbindungsaufbau / Authentifizierung | Der Verbindungsaufbau läuft |
| Getrennt / erneuter Versuch | Lesen Sie den Transportfehler, den Bereinigungsfehler, den Zeitpunkt des nächsten Versuchs und die Versuchsnummer aus |
| Veralteter Heartbeat | Die aktuelle Erreichbarkeit ist unbekannt; ein älterer erfolgreicher Ping belegt keinen aktuellen Zustand |
| Holt auf | Die Zustellung ist aktiv, aber der älteste ausstehende Eintrag ist mindestens 60 Sekunden alt |
| Zustellung aktiv, Alter nicht verfügbar | Ein älterer Node meldet Bestätigungen, kann aber das Alter der Warteschlange nicht belegen; aktualisieren Sie ihn, um den Rückstand zu überprüfen |
| Replikation im Rückstand | Einträge warten und seit 60 Sekunden ist keine Bestätigung eingetroffen |
| Replikation fehlgeschlagen | Prüfen Sie den gemeldeten Lese-, Erfassungs- oder Bestätigungsfehler; eingereihte Einträge bleiben ausstehend |
| Replikation unbekannt | Es liegt keine aktuelle authentifizierte Verbindung und kein aktueller Replikationsmesswert vor |

Der Master ruft Daten normalerweise alle 15 Sekunden ab. **In sync** bedeutet eine leere Warteschlange. **Keeping up** erfordert sowohl eine aktuelle Bestätigung als auch einen ältesten ausstehenden Eintrag unter 60 Sekunden. Eine aktuelle Bestätigung allein reicht als Nachweis nicht aus: Ein großer, älterer Rückstau kann weiterhin im Aufholprozess sein. Ältere Nodes ohne Nachweis zum Warteschlangenalter zeigen **delivery active, queue age unavailable** anstelle eines grünen Sync-Status an. Die Diagnosedetails umfassen `oldestPendingAgeMs`, das Node-lokale `lastSyncAgeMs` (zur Vermeidung von Zeitabweichungen) sowie `deliveryRatePerSecond` über ein rollierendes 60-Sekunden-Fenster einschließlich Leerlaufzeit. Nur neu bestätigte Zeilen zählen mit; doppelte Bestätigungen aktualisieren den Fortschritt nicht. Fehler beim Lesen der Datenbank werden als nicht verfügbar propagiert, niemals als leere Warteschlange. Das Legacy-Feld `connected` des Slaves steht für dessen optionalen Push-Kanal und liefert keinen Nachweis über die Master-gesteuerte Replikation. Eine fehlgeschlagene Statusanfrage wird mit ihrem Grund als **unavailable** angezeigt.

Das optionale Telemetrie-Relay verfügt über eine eigene explizite Beobachtung, die von CLI und Console über `relayReading(data)` aus `@omnitron-dev/omnitron/relay-reading` identisch interpretiert wird. Ein Controller, der einen lokalen Datenbank-Aggregator verwendet, meldet **local database**, ohne dass ein Remote-Transport erforderlich ist. Ein gestopptes Relay, ein fehlendes Ziel, ein Transportfehler oder verworfene Einträge bleiben sichtbar. Worker melden **not applicable**, da ihre Logs und Metriken die dauerhafte Replikations-Outbox nutzen; prüfen Sie die entsprechenden Bestätigungsnachweise oben. Dabei handelt es sich um eine explizite Node-Antwort und niemals um eine Schlussfolgerung aus einem Fehler eines fehlenden Dienstes. Ältere Nodes ohne diesen Vertrag, fehlgeschlagene Authentifizierungen und fehlgeschlagene Lesevorgänge bleiben mit Angabe des Grundes **unavailable**, ohne erfundene Null-Verlust-Zähler.

```typescript
import { relayReading } from '@omnitron-dev/omnitron/relay-reading';

type NodeRelayStats = Parameters<typeof relayReading>[0];

export function summarizeRelay(stats: NodeRelayStats) {
  const view = relayReading(stats);
  return `[${view.state}] ${view.label} — ${view.detail}`;
}
```

Verbindungsabbrüche in Netron und Heartbeat-Fehler lösen einen erneuten Verbindungsaufbau mit Backoff von 5 Sekunden bis 2 Minuten aus. Die Bereinigung von Peer und SSH-Tunnel läuft unabhängig und hat eine kombinierte Frist von fünf Sekunden, sodass ein hängendes Schließen keine weiteren Versuche blockieren kann. Eine Ersatzverbindung authentifiziert sich erneut. `authenticated` wird erst wahr, wenn dieser Peer die Service-Anmeldeinformationen akzeptiert hat, und wird bei Verbindungsabbruch zurückgesetzt. Antworten des alten Peers können diesen Zustand nicht überschreiben oder neue Aufgaben bestätigen. RPC-Operationen werden nicht implizit wiederholt; nur explizit wiederholbare, idempotente Operationen nutzen Retries.

`OmnitronNodes.getMeshStatus()` enthält `lastHeartbeat`, `lastError`, `reconnectAt`, `reconnectAttempt`, `cleanupError`, `syncStatus`, `syncStatusAt`, `lastSyncStatusError`, `lastPullError` und `lastPullAt`. Diese Zeitstempel beschreiben Beobachtungen und keine Garantien zwischen den Abfragen. Die Console aktualisiert einen geöffneten Diagnosedialog alle fünf Sekunden und pausiert Anfragen, solange er ausgeblendet oder ausgelastet ist.

## Klassische Dienste und abgeschlossene Arbeit {#classic-services-and-completed-work}

Anwendungen, die über `script` gestartet werden, deklarieren `readiness` in ihrem Ecosystem-Eintrag. Ohne diese Angabe bleiben sie im Zustand `degraded` mit `readiness_not_configured`: `online` allein begründet keine Readiness. Native Bootstrap-Anwendungen verwenden `hooks.onHealthCheck`; optionale HTTP-Probes können diese Bewertung ergänzen.

```typescript
{
  name: 'service',
  script: './service.mjs',
  readiness: {
    intervalMs: 5_000,
    timeoutMs: 3_000,
    probes: [{
      name: 'service HTTP', type: 'http',
      url: 'http://127.0.0.1:4720/health',
      expect: { status: 'ok', revision: expectedRevision },
    }],
  },
}
```

Eine HTTP-Probe erfordert den erwarteten Status (standardmäßig 200), lehnt Weiterleitungen ab und gleicht optional exakte Top-Level-JSON-Felder ab. Damit wird ein deklarierter Vertrag geprüft, nicht sämtliche Geschäftsoperationen. Verwenden Sie `/` ohne `expect` für ein Frontend und Domain-Felder für einen Service. Antworten sind auf 64 KiB begrenzt; Diagnosen enthalten niemals Response-Bodies oder URL-Query-Strings. Anmeldeinformationen in URLs werden abgelehnt.

Deklarieren Sie für einen klassischen Hintergrund-Worker eine `heartbeat`-Probe:

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

Melden Sie **nach tatsächlich abgeschlossener Arbeit**, nicht über einen davon unabhängigen Timer:

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

Fehler sollten `unhealthy` mit benannten fehlgeschlagenen Prüfungen und einem Wiederherstellungshinweis veröffentlichen. Ein initialer `degraded`-Bericht kann erklären, dass der erste Zyklus noch aussteht. Warten Sie jeden Schreibvorgang ab; der Helper ersetzt atomar eine Datei mit Modus 0600. Außerhalb des Supervisors ist dies ein No-op, wenn kein Berichtspfad konfiguriert ist. Es gibt keinen automatischen Healthy-Heartbeat. Legen Sie das Aktualitätslimit so fest, dass es die tatsächliche Arbeit zuzüglich des normalen Leerlaufintervalls abdeckt; ein fehlender, veralteter, fehlerhafter oder in der Zukunft liegender Bericht lässt die Readiness fehlschlagen.

Omnitron übergibt jedem klassischen Start `OMNITRON_HEALTH_FILE` (aufgelöst relativ zum `cwd` der Anwendung) sowie eine neue `OMNITRON_RUN_ID`. Wrapper müssen diese Variablen übernehmen. Ein Bericht eines früheren Starts wird abgelehnt. Andere Sprachen können denselben UTF-8-JSON-Vertrag atomar veröffentlichen:

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` ist die Unix-Zeit in Millisekunden zum Zeitpunkt des Abschlusses; verwenden Sie die tatsächliche Zeit, nicht dieses Beispiel. Berichte akzeptieren 1–32 benannte Prüfungen und maximal 64 KiB. Symlinks und Spezialdateien werden abgelehnt. Ein Gesamtfehler kann nicht durch bestandene Einzelprüfungen verdeckt werden. Bootstrap-Worker verwenden Titans Health-Hook anstelle von Heartbeat-Dateien.

Messungen werden bedarfsgesteuert durch Health-Reader ausgelöst. Gleichzeitige Lesevorgänge teilen sich eine Probe; Ergebnisse werden für `intervalMs` (standardmäßig 5 Sekunden) zwischengespeichert. Eine geänderte Konfiguration oder ein Neustart macht diesen Cache ungültig. Zustandsübergänge erzeugen `application.readiness.changed`-Daemon-Log-Events. CLI `health`, deklarierte `health-check`-Probes und die Console nutzen dieselben Messwerte. Nach dem Hinzufügen einer Heartbeat-Deklaration müssen Sie den zugehörigen Worker neu starten, damit er die Channel-Variablen erhält.

### Unveränderliche Releases {#immutable-releases}

Ein Operator kann HTTP-Readiness hinzufügen, ohne ein installiertes Release zu bearbeiten. In der Datei `~/.omnitron/config.json` des Nodes ordnet `applicationReadiness` exakte qualifizierte App-Namen demselben Probe-Vertrag zu. Zum Beispiel:

```json
{
  "applicationReadiness": {
    "project/production/service": {
      "probes": [{ "name": "service HTTP", "type": "http", "url": "http://127.0.0.1:4720/health", "expect": { "status": "ok" } }]
    }
  }
}
```

Führen Sie dieses Feld in die bestehende Daemon-Konfiguration ein; ersetzen Sie keine anderen Einstellungen. Ein kontrollierter Daemon-Neustart aktiviert es. Platzhalter (Wildcards) und Heartbeat-Injektion werden abgelehnt. Dies dient als Fallback, wenn die Anwendung keine Readiness-Deklaration besitzt; eine anwendungseigene Deklaration hat Vorrang. Native Domain-Health bleibt stets erhalten. Ein neues Anwendungs-Release sollte seinen eigenen Vertrag deklarieren, sodass dieser Operator-Fallback beim regulären Rollout entfernt werden kann.

## Container-Zustand und Stack-Intent {#container-state-and-stack-intent}

Der Docker-Indikator liest Docker und die lokale Stack-Registry aus. Container eines aktivierten oder laufenden lokalen Stacks sind erforderlich: Fehlende oder gestoppte Container lassen den Health-Status fehlschlagen. Healthchecks im Zustand unhealthy/starting bleiben sichtbar. Ein sauber gestoppter Container eines bekannten deaktivierten lokalen Stacks wird als absichtlich inaktiv gemeldet; sein alter fehlgeschlagener Healthcheck wird nicht als aktueller Fehler gewertet. Hierbei werden niemals Container gestartet, gelöscht oder neu erstellt. Ein gestoppter Container, der im **aktuellen Reconciler-Inventar** seines aktiven Stacks fehlt, wird als ausgemustert (retired) gemeldet. Ein übereinstimmender Stack-Name allein beweist die Ausmusterung nicht. Ein ausgemusterter Container, der noch läuft, bleibt eine Warnung, und fehlende erforderliche Container schlagen weiterhin fehl.

Eine unbekannte Eigentümerschaft ist eine Warnung und kein Beweis dafür, dass ein Container überflüssig ist. Ungeladene Konfiguration, nicht registrierte Stacks und fehlgeschlagene Lesevorgänge des Soll-Zustands bleiben explizit sichtbar. Prüfen Sie die Projektkonfiguration, den Stack-Start und die Container-Logs, bevor Sie den Intent ändern. Ist Docker nicht verfügbar, schlägt der Indikator selbst dann fehl, wenn ein zwischengespeicherter Reconciler-Zustand Readiness gemeldet hat. Alle gleichzeitig auftretenden Fehlerursachen bleiben erhalten.

## Domain-Readiness {#domain-readiness}

Prozesszustand und Readiness beantworten unterschiedliche Fragen. `online` bedeutet, dass der überwachte Prozess läuft. Ein Worker mit funktionierendem Event-Loop kann dennoch außerstande sein, Daten zu festzuschreiben oder seine Geschäftsoperation abzuschließen.

Implementieren Sie `hooks.onHealthCheck(app)` im Bootstrap und geben Sie den öffentlichen `AppHealthAnswer`-Vertrag zurück:

```typescript
import type { AppHealthAnswer } from '@omnitron-dev/omnitron';

const report: AppHealthAnswer = {
  status: 'unhealthy',
  checks: [{
    name: 'ingestion',
    status: 'fail',
    message: 'source_stale: no committed observations in the required window. Check collector errors and queue write capacity.',
  }],
};
```

Benennen Sie die fehlgeschlagene Abhängigkeit oder den betroffenen Stream. Geben Sie den stabilen Fehlercode, den beobachteten Zustand, die Auswirkung auf den Dienst und die nächste sinnvolle Prüfung an. Geben Sie diese Informationen in `checks[].message` zurück; ein privates `details`-Objekt wird nicht als Diagnoseprüfung weitergeleitet. Der Daemon stellt Anwendungs- und Prozessnamen voran und überträgt dieselben Meldungen an `omnitron health <app>` sowie an die Application-Health-Ansicht der Console.

- Prüfen Sie erfolgreiche Arbeit und Aktualität, nicht allein die Konnektivität. Redis kann auf `PING` antworten und gleichzeitig Schreibvorgänge wegen OOM ablehnen; ein Collector kann Events empfangen, ohne eines davon festzuschreiben.
- Berücksichtigen Sie jeden erforderlichen Stream. Fehlende Ergebnisse, veraltete Zyklen und unlesbare Antworten dürfen nicht durch eine leere Liste oder einen Standardstatus als healthy gelten.
- Bewahren Sie die Fehlerbewertung eines Workers, wenn Sie ein älteres Health-Format anpassen. Stufen Sie sie nicht hoch, nur weil der Adapter die Ursache nicht identifizieren kann.
- Protokollieren Sie Fehler- und Wiederherstellungsübergänge mit dem strukturierten Logger von Titan. Nehmen Sie Ressourcenidentität und Nachweise auf, unterdrücken Sie unveränderte Healthy-Abfragen und vermeiden Sie Secrets sowie rohe Request-Payloads.
- Stellen Sie den Healthy-Status erst wieder her, nachdem die erforderliche Arbeit erfolgreich war. Das erneute Verbinden einer Quelle kann ein Datenfenster mehrere Minuten lang unvollständig lassen; behalten Sie diese Erklärung bei, bis das Fenster nutzbar ist. Löschen Sie keine Fehlernachweise und erfinden Sie keine fehlenden Daten.

Um bereits abgeschlossene Domain-Prüfungen zu einer einzigen `AppHealthAnswer` zusammenzufassen, ohne Probes zu wiederholen (und dabei tolerierte nicht-kritische Fehler beizubehalten), verwenden Sie `aggregateAppHealth(checks, { running, nonCritical })`, exportiert aus `@omnitron-dev/omnitron/health`.

Um erforderliche PostgreSQL-Tabellen, -Spalten und -Fremdschlüssel beim Start zu überprüfen, ohne die Omnitron-Daemon-Runtime einzubinden, importieren Sie den eigenständigen Schema-Checker aus `@omnitron-dev/omnitron/readiness` (re-exportiert aus `@omnitron-dev/titan-database/readiness`):

```typescript
import {
  requirePostgresSchema,
  requiredColumn,
  nullableColumn,
  SchemaReadinessError,
  type PostgresSchemaRequirement,
} from '@omnitron-dev/omnitron/readiness';

type Pool = Parameters<typeof requirePostgresSchema>[0];

const schema: PostgresSchemaRequirement = {
  name: 'orders-service',
  tables: {
    orders: {
      columns: {
        id: requiredColumn('uuid'),
        settled_at: nullableColumn('timestamptz'),
      },
    },
  },
};

export async function assertSchema(pool: Pool) {
  try {
    await requirePostgresSchema(pool, schema);
  } catch (err) {
    if (err instanceof SchemaReadinessError) throw err;
    throw err;
  }
}
```

Platzieren Sie bei registrierten Experimenten Diagnose-Adapter außerhalb unveränderlicher Worker-Artefakte. Überprüfen Sie die gepinnten Artefakte vor und nach der Aktivierung und starten Sie nur den betroffenen Worker neu. Eine betriebliche Wiederherstellung darf nicht stillschweigend eine neue Implementierung unter einer bestehenden Experiment-Identität anlegen.

## Wartung mit demselben Health-Vertrag überwachen {#supervise-maintenance-with-the-same-health-contract}

Deklarieren Sie die Infrastrukturwartung als Ökosystem-Anwendung, wenn sie einen unabhängigen Lebenszyklus benötigt. Nutzen Sie Titan Scheduler für Intervalle, Überlappungsvermeidung und das Herunterfahren. Geben Sie benannte Prüfungen über `onHealthCheck` zurück, sodass die CLI und Console dieselbe Richtlinie, den letzten abgeschlossenen Versuch, die Abhängigkeitskapazität und die Wiederherstellungsaktion melden. Ein Scheduler-Tick allein ist noch kein Beweis dafür, dass der zugehörige Vorgang erfolgreich war.

Für eine dauerhafte Stream-Pipeline benötigt eine sichere Bereinigungsrichtlinie sowohl eine Altersgrenze als auch die Bestätigung durch jede Consumer-Gruppe. Prüfen Sie Gruppenpositionen und ausstehende Einträge atomar zusammen mit der Löschung; eine bei einer früheren Beobachtung berechnete Grenze kann bereits veraltet sein. Verweigern Sie die Bereinigung, wenn der erforderliche Journal-Consumer fehlt. Begrenzen Sie den Arbeitsumfang pro Zyklus und wiederholen Sie den Vorgang nach einer verlorenen Antwort durch Neuberechnung der Grenze. Setzen Sie eine wiederverwendbare Wartungskomponente standardmäßig in den Beobachtungsmodus; machen Sie das aktive Löschen zu einer expliziten Deployment-Richtlinie.

Die Kapazitätswiederherstellung muss auch dann möglich bleiben, wenn normale Schreibvorgänge abgelehnt werden. Beispielsweise kann ein an `XADD` angehängtes Inline-Stream-Trimming keinen Speicher freigeben, wenn Redis den gesamten Schreibvorgang mit OOM ablehnt. Testen Sie die unabhängige Bereinigung unter genau diesem Fehlerfall sowie bei ausstehenden Einträgen, ungelesenem Backlog, mehreren Consumern und der Erstellung von Consumern zwischen Beobachtung und Ausführung. Ein Kapazitätsindikator muss das Schreibbudget auslesen und den Fehler beibehalten, bis wieder sinnvolle Arbeit ausgeführt wird.

Protokollieren Sie Zustandsübergänge und begrenzte Arbeitszusammenfassungen, nicht jeden erfolgreichen Poll. Zeigen Sie den reinen Beobachtungsmodus sowie eine blockierte Bereinigung als eingeschränkte Bereitschaft (Degraded Readiness) an, zusammen mit dem Grund für die Aufbewahrung der Daten. Trennen Sie die Wartung von unveränderlichen Anwendungsartefakten, wenn eine Änderung der Betriebsrichtlinie die registrierte Implementierung eines Experiments nicht verändern darf. Dokumentieren Sie auch die eigenen Aufbewahrungsgrenzen des Producers; eine Wartungsabsicherung kann keine stärkeren Garantien zusichern als die gesamte Pipeline.

## Ein transportunabhängiger Vertrag {#one-transport-independent-contract}

Importieren Sie aus `@omnitron-dev/omnitron/diagnostics` oder in einer eigenständigen Titan-Anwendung aus `@omnitron-dev/titan/diagnostics`.

- `DiagnosticFinding`: stabile `id`, Schweregrad, Titel, Nachweis und optionale Abhilfemaßnahme.
- `DiagnosticEvent`: ein Befund zuzüglich `eventId`, Zeitstempel, Quelle, Ausgelöst-/Behoben-Status sowie optionaler Korrelations-/Ressourcen-Identifikatoren.
- `DiagnosticSink.deliver(event)`: gibt eine Empfangsbestätigung für Warteschlange/Duplikat zurück oder lehnt ab.
- `describeError`: begrenzte, zyklussichere Formatierung verschachtelter Ursachen, einschließlich `AggregateError` und Datenbanktreiber-Codes. `describeError(error, 0, sensitiveValues)` schwärzt zudem übergebene Zugangsdatenwerte, bevor Meldungen oder verschachtelte Ursachen gekürzt werden; verwenden Sie diese Funktion, wenn ein Subprozess-Fehler Zugangsdaten als Positionsargumente enthalten kann.
- `sanitizeDiagnostic`: validiert den Vertrag, wendet eine Allowlist auf Felder an, schwärzt gängige Formen von Zugangsdaten und begrenzt Text sowie Nachweise vor der Zustellung.

Senden Sie ausschließlich betriebliche Fakten. Die Schwärzung von Zugangsdaten ist eine Schutzmaßnahme und keine Erlaubnis, Request-Bodies, personenbezogene Daten, SQL-Literale oder beliebige Metadaten einzubeziehen. Rohe Stacks, Header und Payload-Objekte werden vom Adapter nicht weitergeleitet.

## Optionaler Titan-Benachrichtigungsadapter {#optional-titan-notification-adapter}

Messenger-spezifische Integrationen sind bewusst getrennt. Die universelle Bridge nutzt einen konfigurierten `titan-notifications`-Transport, dessen Warteschlange, Wiederholungsrichtlinie und DLQ. Sie erstellt keine konkurrierende Zustellungs-Engine und sendet nichts, solange sie nicht explizit verdrahtet und aufgerufen wird.

```typescript
import { NotificationsModule } from '@omnitron-dev/titan-notifications';
import {
  DiagnosticNotificationsModule, DIAGNOSTIC_NOTIFICATION_SINK,
} from '@omnitron-dev/titan-notifications/diagnostics';

const diagnosticsModule = DiagnosticNotificationsModule.forRoot({
  notifications: NotificationsModule.forRoot({ redis: process.env.REDIS_URL! }),
  channel: 'diagnostics.operational',
});
// Import diagnosticsModule in your Titan module and inject
// DIAGNOSTIC_NOTIFICATION_SINK where diagnostics are published.
```

Registrieren Sie vor der Veröffentlichung einen Consumer. Nachrichten verwenden den Typ `operational.diagnostic` und die Metadaten `schemaVersion: 1`. Der Standardkanal ist `diagnostics.operational`; kritische Ereignisse bzw. Fehlerereignisse fordern dringende bzw. hohe Priorität an. Die Deduplizierung nutzt die Ereignisidentität und den Zustandsübergang mit einem 24-Stunden-Transportfenster. Verwenden Sie über Wiederholungsversuche hinweg dieselbe Identität. Eine Zustellung außerhalb dieses Fensters kann zu Duplikaten führen, und Empfänger müssen idempotent bleiben. Eine Warteschlangen-Empfangsbestätigung bestätigt nur den Broker. Consumer-Bestätigung, Wiederholungsversuche und DLQ-Verarbeitung bestimmen die weitere Zustellung; es wird keine End-to-End-Exactly-Once-Garantie beansprucht.

`DiagnosticDeliveryError` bedeutet, dass kein Consumer vorhanden ist oder eine Veröffentlichung unbestätigt blieb. Ein fehlgeschlagener Stream lehnt das gesamte Fan-out ab, selbst wenn andere Streams es akzeptiert haben. Wiederholen Sie den Versuch mit derselben Ereignisidentität: Bestätigte Streams deduplizieren den Wiederholungsversuch, während fehlgeschlagene Streams ihn annehmen können. Redis-Fehler und ungültige Bestätigungen zählen niemals als Duplikate. Transportursachen werden mit Schwärzung von Zugangsdaten beibehalten, einschließlich eines Fehlerbeobachters, der gleichzeitig mit der Veröffentlichung fehlschlägt. Dadurch kann ein bestehender dauerhafter Producer seinen ausstehenden Datensatz behalten, bis alle passenden Streams das Ereignis bestätigen.

Explizite Deduplizierungsschlüssel bewahren Satzzeichen durch Prozentkodierung. Bei einem Upgrade starten Schlüssel, die zuvor durch Unterstrich-Ersetzung verändert wurden, ein neues Broker-Deduplizierungsfenster. Die Idempotenz des Consumers muss Wiederholungsversuche abdecken, die diese Deployment-Grenze überschreiten.

## Bestehende Omnitron-Alert-Outbox anbinden {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` konvertiert die Payload von `monitoring.alertSink` in den gemeinsamen Vertrag. Rufen Sie diese Funktion aus der exponierten Methode auf, die als Ihre Alert-Sink konfiguriert ist. Sie bewahrt stabile Identitäten über Wiederholungsversuche hinweg und erzeugt getrennte Ereignisidentitäten für ausgelöste und behobene Zustände.

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

Die Alert-Outbox stellt derzeit kritische Alert-Übergänge an konfigurierte Sinks zu. Dieser Adapter leitet nicht automatisch alle Protokollzeilen oder Runtime-Befunde weiter. Sein Zeitstempel erfasst den Eingang am Adapter; die ursprüngliche Alert-Identität bleibt zur Korrelation verfügbar. Messenger-Routing, Zugangsdaten, Empfängerrichtlinien und Eskalation liegen in der Verantwortung des Consumers und müssen separat ergänzt werden.

## Checkliste für Failure-Injection {#failure-injection-checklist}

Testen Sie verweigerten Zugriff, eine nicht erreichbare Datenbank, ein fehlgeschlagenes Rollback, einen fehlenden Alert-Consumer, einen abgelehnten Event-Handler sowie die Wiederherstellung nach jedem vorübergehenden Fehler. Prüfen Sie die ursprüngliche Ursache, den Health-Status und den Exit-Code und stellen Sie anschließend sicher, dass Wiederholungsversuche bereits festgeschriebene Effekte nicht wiederholen. [Migrationsgarantien](migrations.md) beschreiben die Transaktions- und Prüfsummengrenzen, die von allen Framework-Schichten verwendet werden.

## Speichererschöpfung und Execution-Ownership {#storage-exhaustion-and-execution-ownership}

Ein fehlgeschlagener Hintergrund-Schreibvorgang für den Zustand wird sofort beobachtet und vom residenten Owner beibehalten. Er wird nicht zu einer unbehandelten Promise-Rejection. Owner-Snapshots melden ausstehende Schreibvorgänge, die Anzahl fehlgeschlagener Schreibvorgänge und den aktuellen Persistenzfehler; `execution.state-persistence` stellt denselben Befund im Health-Status von CLI und Console bereit. Ein späterer erfolgreicher **vollständiger** Snapshot oder eine Bereinigung (Clear) kann die aktuelle Zustandsdauerhaftigkeit wiederherstellen. Bis dahin lehnt der State-Flush des Owners ab, und ein sauberes Herunterfahren kann nicht bestätigt werden.

Der Health-Indikator `log-sinks` meldet Fehler an Backend-Zielen und Byte-Lücken. `execution.log-sinks` meldet den entsprechenden Nachweis des residenten Owners. Gesunde Journale empfangen weiterhin Datensätze, wenn ein anderes Ziel voll ist. Erfolgreiche spätere Schreibvorgänge löschen keine früheren unbestätigten oder verworfenen Bytes, und benutzerdefinierter Transport-Fehlertext wird aus der Health-Antwort ausgeschlossen. Prüfen Sie die Sink-Kapazität und die aufbewahrten Journale, bevor Sie eine Aussage über historische Vollständigkeit treffen.

Ein Backend-Exit-Code von Null allein beweist kein beabsichtigtes Herunterfahren der Plattform. Wenn der Owner nicht mehr vorhanden ist, benötigt der Supervisor eine `clean:true`-Quittung, die zu seiner beobachteten Owner-PID und dem aktuellen Host-Boot passt, bevor er sich als gestoppt beendet. Eine unsaubere, fehlende oder veraltete Quittung hält den Guardian mit einem Abgleichungsgrund blockiert; er startet niemals einen weiteren Owner über noch laufende Anwendungsprozesse hinweg. Wenn die eigene Zustandsdatei des Supervisors nicht geschrieben werden kann, behält sein privater Status diesen Persistenzfehler im Arbeitsspeicher bei.
