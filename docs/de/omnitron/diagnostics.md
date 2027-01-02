---
id: "de/omnitron/diagnostics"
slug: "/de/docs/omnitron/diagnostics"
title: "Betriebsdiagnose"
description: "Diagnosebefunde interpretieren, Nachweise zurückverfolgen und die Wiederherstellung in der CLI oder Console überprüfen."
locale: "de"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "3512aef3388b9cb2"
---

# Betriebsdiagnose {#operational-diagnostics}

Eine Diagnose muss angeben, was fehlgeschlagen ist, was beobachtet wurde und was den Dienst wiederherstellen kann. Omnitron verwendet denselben Befundvertrag in Befehlen, im Runtime-Status und in Benachrichtigungsadaptern. Erfassung bedeutet keine Wiederherstellung, und die Annahme durch einen Broker bedeutet nicht, dass eine Person eine Nachricht erhalten hat.

`doctor` prüft das vollständige interne Datenbankschema einschließlich der Tabelle `metrics_samples` von Titan. Der normale Test-Typecheck stellt sicher, dass die Liste der erforderlichen Tabellen sowohl geerbte Modultabellen als auch die eigenen Tabellen von Omnitron abdeckt. Eine fehlende Metriktabelle ist ein Datenbankbefund, kein gesundes leeres Diagramm.

## Einen Fehler untersuchen {#investigate-a-failure}

```bash
omnitron --json health
omnitron --json doctor
omnitron --json doctor --volumes-only
omnitron --json doctor --compare-volumes baseline-volumes.json
omnitron --json doctor --storage-job policy.json
omnitron logs omnitron -n 100
omnitron inspect project/stack/application
omnitron migrate status --daemon
```

`doctor --volumes-only` prüft eingehängte Host-Volumes bei Bedarf (Gruppierung nach Socket-Fingerprint, Gerät und Dateisystem-ID; Kennzeichnung von `capacityVaries`, `infra.minio-capacity`, `infra.storage-reserve`, `infra.volume-capacity` und `infra.health-probe`), `--compare-volumes <file>` erstellt einen Diff gegen einen gespeicherten Volume-Snapshot (`infra.volume-comparison`) und `--storage-job <file>` (schließt sich gegenseitig mit `--compare-volumes` aus) prüft ein lokales `StorageJobPolicy`-JSON gegen einen `OmnitronInfra.observeStorage()`-Messwert, ohne Speicherplatz zu reservieren oder Schreibvorgänge zu verifizieren (`data.jobCoverage`, `writeVerified: false`, Befund `infra.storage-job` bei unvollständiger Abdeckung; `data.complete` spiegelt weiterhin nur die integrierten Prüfungen wider).

Die Node-Diagnose der Console zeigt dieselben Integritätsindikatoren wie die CLI. Der Indikator `runtime-diagnostics` behält ungelöste Runtime-Fehler bei. Erweitern Sie **Evidence and recovery** (Nachweise und Wiederherstellung), um Ursachen, Häufigkeiten und nächste Schritte anzuzeigen; der Log-Link behält den ausgewählten Node bei. Ein Wechsel des Nodes löscht sofort die Messwerte des vorherigen Nodes. Der Dialog zeigt einen Ladezustand an, bis der ausgewählte Node antwortet, und eine ältere Anfrage kann eine neuere Prüfung nicht überschreiben.

| Fehlergrenze | Nachweis und Reaktion |
| --- | --- |
| Anwendungsprozess | Titan klassifiziert Betriebsfehler und steuert das Herunterfahren; Omnitron überwacht den Prozessstatus und erfasst Logs |
| Daemon-Prozess | Unbehandelte Rejections, nicht abgefangene Exceptions und Startfehler erzeugen strukturierte, bereinigte Diagnosedaten |
| Geplante Aufgaben | Sitzungsbereinigung, Metriken, Alert-Auswertung, Fleet-Heartbeat, Log-Rotation und Replikation behalten den Fehlerzustand bis zu einem erfolgreichen Durchlauf bei |
| Startabhängigkeiten | Fehlgeschlagene Migrationen, fehlende Scheduler-Registrierung, Telemetrie, Traces und Leader-Election bleiben im Integritätsstatus sichtbar |
| Datenbank | Abgewiesene Queries, verschachtelte Ursachen, Treiber-Codes, Transaktions-/Rollback-Fehler und Migrationsintegrität bleiben unterscheidbar |
| Event-Observer | Asynchrone reguläre und Wildcard-Fehler erreichen den Aufrufer; Fehler bei Observern des Benachrichtigungs-Lifecycles beeinträchtigen den Integritätsstatus, ohne bereits zugestellte Nachrichten erneut zu senden |
| Alert-Zustellung | Die vorhandene Alert-Outbox behält ausstehende Übergänge bei und protokolliert Zustellungsfehler, einschließlich fehlender Consumer |
| Benachrichtigungstransport | Der Diagnoseadapter unterscheidet zwischen eingereiht (queued), Duplikat, nicht verfügbarem Consumer und fehlgeschlagener Veröffentlichung |

Der Runtime-Integritätsstatus ist eine begrenzte Projektion dieses Daemon-Prozesses und kein zweiter persistenter Event-Store. Er speichert höchstens 100 aktive Diagnosecodes und zählt Wiederholungen. Das Daemon-Log bildet die persistente Aufzeichnung. Verdrängte Einträge werden als Verlust der Projektionsabdeckung gemeldet; ein Neustart löscht den prozesslokalen Zustand, nicht jedoch das Log. Unbehandelte Fehler werden nicht automatisch als behoben markiert. Periodische Jobs löschen ihren eigenen Befund erst nach der nächsten erfolgreichen Ausführung.

Die Notfall-stderr-Grenze nutzt native synchrone Schreibvorgänge. Ein voller Datenträger, eine geschlossene Pipe oder ein nicht beschreibbarer Deskriptor kann keinen unbehandelten Stream-Fehler auslösen und den Owner beenden, während dieser gerade einen anderen Fehler meldet. Fehlgeschlagene Schreibvorgänge behalten ihre Anzahl, den letzten Fehler und den Zeitstempel im Integritätsstatus von `runtime-diagnostics` bei, selbst nachdem der ursprüngliche Befund behoben wurde. Diese Einträge verbleiben im begrenzten Arbeitsspeicher; nicht verfügbarer Speicher bedeutet, dass sie nicht dauerhaft aufgezeichnet werden. Der nächste erfolgreiche Ausgabeversuch löscht den aktuellen Ausgabefehler, während der Fehlerzähler erhalten bleibt. Der Zustand der Titan-Logger-Sink und das dauerhafte Log-Journal melden ihre eigenen asynchronen Fehler und Commit-Bestätigungen; das Akzeptieren eines Log-Aufrufs beweist keine Persistenz.

Der Prozessmonitor beobachtet Exceptions, ohne die Shutdown-Richtlinie von Titan zu ersetzen. Eine schwerwiegende Exception wird durch Protokollierung nicht ungefährlich. Ein fehlerfreier Status beweist zudem nicht die fachliche Korrektheit der Anwendung: Registrieren Sie domänenspezifische Integritätsprüfungen und überwachen Sie deren Abdeckung. Ältere Daemons ohne den Runtime-Indikator erscheinen in `doctor` als ungeprüfte Abdeckung.

## Ein laufender Host mit einem ausgefallenen Datenträger {#host-storage-health}

*Verfügbar ab Omnitron 0.4.15.*

Ein Server kann weiterhin Anfragen beantworten, nachdem eine Seite eines Zwei-Datenträger-Spiegels ausgefallen ist. Der verbleibende Datenträger bedient Lese- und Schreibvorgänge, doch ein weiterer Ausfall kann das Array offline nehmen. Weder ein Diagramm über freien Speicherplatz noch eine erfolgreiche Anwendungs-Integritätsprüfung zeigt Ihnen an, wie viele Kopien der Daten noch vorhanden sind.

Jeder Linux-Daemon liest im Überwachungsintervall sein eigenes Kernel-Speicherinventar aus. Die integrierte Regel **Linux storage degraded** öffnet beim ersten bestätigten Fehler einen kritischen Alert. Bei einem RAID1-Spiegel können diese drei Beobachtungen im selben Vorfall auftreten.

| Kernel-Beobachtung | Interpretation im Betrieb |
| --- | --- |
| `md0` meldet `degraded=1` und eines von zwei Mitgliedern synchron | Der Spiegel hat seine Redundanz verloren. |
| `nvme1` meldet `state=dead` | Linux kann diesen Controller nicht mehr verwenden. |
| `nvme1n1` meldet `sectors=0` | Der Namespace stellt derzeit keine nutzbare Kapazität bereit. |

Öffnen Sie **Alerts**, um den meldenden Node zu identifizieren. Mit Leserechten auf Systemebene gelangen Sie über **Speicher untersuchen** (Inspect storage) direkt zum Tab **Storage** dieses Hosts. Verwenden Sie `omnitron --json system --node <node-id>`, um dieselben Daten über das authentifizierte Mesh abzurufen. Ein Kernel-Fehler identifiziert die betroffenen Geräte. Ein Hardwaretechniker kann anhand dieser Beobachtungen ein ausgefallenes Laufwerk von Problemen mit dem Steckplatz, dem Controller oder der Stromversorgung unterscheiden.

Wiederholte Messungen aktualisieren denselben Vorfall. Ein getrennter Node, ein nicht lesbares Gerät oder ein noch im Wiederaufbau befindlicher Spiegel kann keine Wiederherstellung bestätigen. Sobald der Daemon die Wiederherstellung der betroffenen Geräte oder der zugehörigen Spiegel feststellt, zeichnet er einen Übergang in den behobenen Zustand auf. Der verursachende Daemon liefert kritische Übergänge über seine konfigurierte Alert-Sink aus. Der Controller zeigt den Vorfall an, sobald sich der Node synchronisiert. Aktualisieren Sie zuerst den Controller und anschließend die überwachten Nodes. Ältere Daemons können zwar freien Speicherplatz melden, aber keinen Hardware-Zustand.

## Prozess-, Integritäts- und Startvoraussetzungen {#process-health-and-start-prerequisites}

`stack list`, `stack status` und die Console zeigen den Prozess-Lebenszyklus getrennt von der Anwendungsintegrität an. **Running** (Läuft) bedeutet, dass die erwarteten Prozesse online beobachtet wurden; es beweist nicht, dass ihre domänenspezifischen Prüfungen bestanden wurden. **Healthy** (Fehlerfrei), **Health warning** (Integritätswarnung), **Unhealthy** (Fehlerhaft) und **Health unknown** (Status unbekannt) beschreiben diese Prüfungen. Eine absichtlich gestoppte Anwendung erhält den Zustand **Not running** (Gestoppt) statt eines erfundenen Probe-Fehlers.

Die Stack-Detailansicht bewahrt die Zuordnung zu Anwendung, physischem Node sowie fehlgeschlagenen oder warnenden Prüfungen. Eine fehlerfreie Replica kann keine unbeobachtete Replica auf einem anderen Node verbergen. Fehlende Messwerte und fehlgeschlagene Lesevorgänge von Owner/Node bleiben unbekannt. Gleichzeitige lokale Stack-Leser teilen sich eine Owner-Beobachtung, und ein während dieses Lesevorgangs ersetzter Prozess kann den Integritätsstatus des vorherigen Prozesses nicht übernehmen. CLI und Console verwenden denselben Messwert über `stackHealthReading` und `healthLabel` aus `@omnitron-dev/omnitron/stack-reading`.

```typescript
import { stackHealthReading, healthLabel } from '@omnitron-dev/omnitron/stack-reading';

type StackHealthInput = Parameters<typeof stackHealthReading>[0];

export function formatStackHealth(observation?: StackHealthInput) {
  const reading = stackHealthReading(observation);
  return `${healthLabel(reading.status)}: ${reading.detail}`;
}
```

**Startvoraussetzungen** (`stack diagnose`) ist eine separate, schreibgeschützte Vorabprüfung (Preflight): Sie erläutert, was für einen Start erforderlich wäre oder geändert würde. Sie startet keine Anwendungen und kann nicht den Integritätsstatus eines zukünftigen Starts feststellen.

## Infrastruktur-Zuständigkeit für Stacks {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` und die Stack-Diagnose der Console prüfen die Bereitstellungszuständigkeit, bevor abgeleitete Dienste untersucht werden. Bei der Infrastruktur-Zuständigkeit `controller` und `external` erläutert **Infrastructure ownership** (Infrastruktur-Zuständigkeit), wer für Bereitstellung und Migrationen verantwortlich ist, und **Application connections** (Anwendungsverbindungen) bleibt **unknown** (unbekannt), bis Erreichbarkeit der Endpunkte, Zugangsdaten und Schema tatsächlich geprüft wurden. Der Node erstellt keine Ersatzdatenbanken oder -Container, um diesen Wert grün zu färben. Widersprüchliche Infrastrukturdeklarationen oder ein fehlendes Controller-Quell-Binding blockieren die Diagnose mit einem Konfigurationsgrund. Siehe [Infrastruktur-Zuständigkeit](./infrastructure.md#infrastructure-ownership).

## RPC-Verbindung und Replikation {#rpc-connection-and-replication}

Führen Sie `omnitron node check <id>` aus oder öffnen Sie **Nodes → Diagnostics**. Beide verwenden denselben Verbindungsmesswert. Eine laufende Anwendung, ein per SSH erreichbarer Rechner und eine funktionierende authentifizierte RPC-Sitzung sind getrennte Beobachtungen.

Stack- und Release-Ansichten melden **Inventory observed** (Inventar beobachtet) oder **Inventory unavailable** (Inventar nicht verfügbar). Letzteres bedeutet, dass der Controller die Anwendungs-Ownership nicht auslesen konnte; es beweist nicht, dass der Host oder der Transport offline ist. Die Topologie behält diesen Node als **unknown** bei, und `stack status` meldet sein Inventar als **unobserved**. Nutzen Sie die Node-Diagnose, um einen Verbindungsfehler von einem nicht verfügbaren Prozess-Owner zu unterscheiden; die Replikation kann aktiv bleiben, während das Anwendungsinventar nicht verfügbar ist.

| Beobachtung | Bedeutung und nächster Schritt |
| --- | --- |
| Direkt / über SSH verbunden | Aktueller RPC-Heartbeat und ein verifiziertes Service-Credential; prüfen Sie die Replikation separat |
| Verbindungsaufbau / Authentifizierung | Der Verbindungsaufbau läuft gerade |
| Getrennt / erneuter Versuch | Lesen Sie den Transportfehler, den Bereinigungsfehler, die Zeit des nächsten Versuchs und die Versuchsnummer |
| Veralteter Heartbeat | Die aktuelle Erreichbarkeit ist unbekannt; ein alter erfolgreicher Ping ist kein aktueller Gesundheitszustand |
| Holt auf | Die Auslieferung ist aktiv, aber der älteste ausstehende Eintrag ist mindestens 60 Sekunden alt |
| Auslieferung aktiv, Alter nicht verfügbar | Ein älterer Node meldet Bestätigungen, kann aber das Warteschlangenalter nicht nachweisen; führen Sie ein Upgrade durch, um den Rückstand zu prüfen |
| Replikation im Rückstand | Einträge warten und seit 60 Sekunden ist keine Bestätigung eingetroffen |
| Replikation fehlgeschlagen | Prüfen Sie den gemeldeten Lese-, Ingestions- oder Bestätigungsfehler; eingereihte Einträge bleiben ausstehend |
| Replikation unbekannt | Es liegt weder eine aktuelle authentifizierte Verbindung noch ein frischer Replikationsmesswert vor |

Der Master führt den Pull normalerweise alle 15 Sekunden durch. **In sync** bedeutet eine leere Warteschlange. **Keeping up** erfordert sowohl eine aktuelle Bestätigung als auch einen ältesten ausstehenden Eintrag unter 60 Sekunden. Eine frische Bestätigung allein beweist dies nicht: Ein großer alter Rückstand kann noch dabei sein aufzuholen. Ältere Nodes ohne Nachweis des Warteschlangenalters zeigen **delivery active, queue age unavailable** statt eines grünen Synchronisationsstatus an. Das Diagnosedetail enthält `oldestPendingAgeMs`, das Node-lokale `lastSyncAgeMs` (zur Vermeidung von Uhrzeitabweichungen) sowie `deliveryRatePerSecond` über ein gleitendes 60-Sekunden-Fenster einschließlich Leerlaufzeit. Nur neu bestätigte Zeilen tragen dazu bei; doppelte Bestätigungen aktualisieren den Fortschritt nicht. Datenbank-Lesefehler werden als nicht verfügbar propagiert, niemals als leere Warteschlange. Das veraltete `connected`-Feld des Slaves repräsentiert dessen optionalen Push-Kanal und ist kein Nachweis für die Master-gesteuerte Replikation. Eine fehlgeschlagene Statusanfrage wird mit ihrem Grund als **unavailable** angezeigt.

Das optionale Telemetrie-Relay verfügt über eine eigene explizite Beobachtung, die von CLI und Console über `relayReading(data)` aus `@omnitron-dev/omnitron/relay-reading` identisch interpretiert wird. Ein Controller, der einen lokalen Datenbank-Aggregator verwendet, meldet **local database**, ohne einen Remote-Transport zu benötigen. Ein gestopptes Relay, ein fehlendes Ziel, ein Transportfehler oder verworfene Einträge bleiben sichtbar. Worker melden **not applicable**, da ihre Logs und Metriken die persistente Replikations-Outbox verwenden; prüfen Sie deren Bestätigungsnachweise oben. Dies ist eine explizite Node-Antwort und niemals eine Schlussfolgerung aus einem fehlenden Service-Fehler. Ältere Nodes ohne diesen Contract, fehlgeschlagene Authentifizierungen und fehlgeschlagene Lesevorgänge bleiben mit Begründung **unavailable**, ohne erfundene Zero-Loss-Zähler.

```typescript
import { relayReading } from '@omnitron-dev/omnitron/relay-reading';

type NodeRelayStats = Parameters<typeof relayReading>[0];

export function summarizeRelay(stats: NodeRelayStats) {
  const view = relayReading(stats);
  return `[${view.state}] ${view.label} — ${view.detail}`;
}
```

Netron-Disconnect-Ereignisse und Heartbeat-Fehler lösen eine Wiederverbindung mit einem Backoff von 5 Sekunden bis 2 Minuten aus. Die Bereinigung von Peer und SSH-Tunnel läuft unabhängig mit einem kombinierten Zeitlimit von fünf Sekunden, sodass ein hängendes Schließen die Wiederholungsversuche nicht blockieren kann. Eine Ersatzverbindung authentifiziert sich erneut. `authenticated` wird erst dann true, nachdem dieser Peer das Service-Credential akzeptiert hat, und wird bei Verbindungsabbruch zurückgesetzt. Antworten vom alten Peer können dessen Status nicht überschreiben oder neue Arbeit bestätigen. RPC-Operationen werden nicht implizit wiederholt; nur explizit wiederholbare, idempotente Operationen entscheiden sich für ein Retry.

`OmnitronNodes.getMeshStatus()` enthält `lastHeartbeat`, `lastError`, `reconnectAt`, `reconnectAttempt`, `cleanupError`, `syncStatus`, `syncStatusAt`, `lastSyncStatusError`, `lastPullError` und `lastPullAt`. Diese Zeitstempel beschreiben Beobachtungen, keine Garantien zwischen Abfragen. Die Console aktualisiert einen geöffneten Diagnosedialog alle fünf Sekunden und pausiert Anfragen, während er ausgeblendet oder beschäftigt ist.

## Klassische Services und abgeschlossene Arbeit {#classic-services-and-completed-work}

Anwendungen, die über `script` gestartet werden, deklarieren `readiness` in ihrem Ecosystem-Eintrag. Ohne diese Deklaration bleiben sie im Zustand `degraded` mit `readiness_not_configured`: `online` allein begründet keine Readiness. Native Bootstrap-Anwendungen verwenden `hooks.onHealthCheck`; optionale HTTP-Probes können dieses Urteil ergänzen.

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

Eine HTTP-Probe erfordert den erwarteten Status (standardmäßig 200), lehnt Weiterleitungen ab und gleicht optional exakte Top-Level-JSON-Felder ab. Dies prüft einen deklarierten Contract, nicht alle Geschäftsoperationen. Verwenden Sie `/` ohne `expect` für ein Frontend und Domain-Felder für einen Service. Antworten sind auf 64 KiB begrenzt; Diagnosen enthalten niemals Response-Bodies oder URL-Query-Strings. URL-Credentials werden abgelehnt.

Deklarieren Sie für einen klassischen Hintergrund-Worker eine `heartbeat`-Probe:

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

Melden Sie **nach tatsächlich abgeschlossener Arbeit**, nicht auf Basis eines davon unabhängigen Timers:

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

Fehler sollten `unhealthy` mit benannten fehlgeschlagenen Checks und einem Wiederherstellungshinweis veröffentlichen. Ein initialer `degraded`-Bericht kann erklären, dass der erste Zyklus noch aussteht. Warten Sie jeden Schreibvorgang ab; der Helper ersetzt atomar eine Datei mit Modus 0600. Außerhalb des Supervisors ist dies ein No-op, wenn kein Berichtspfad konfiguriert ist. Es gibt keinen automatischen gesunden Heartbeat. Legen Sie das Aktualitätslimit so fest, dass es die tatsächliche Arbeit zuzüglich ihres normalen Leerlaufintervalls abdeckt; ein fehlender, veralteter, fehlerhaft formatierter oder in der Zukunft liegender Bericht lässt die Readiness fehlschlagen.

Omnitron übergibt jedem klassischen Start `OMNITRON_HEALTH_FILE` (aufgelöst gegen das `cwd` der Anwendung) und eine neue `OMNITRON_RUN_ID`. Wrapper müssen diese Variablen erben. Ein Bericht aus einem früheren Start wird abgelehnt. Andere Sprachen können denselben UTF-8-JSON-Contract atomar veröffentlichen:

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` ist die Unix-Zeit in Millisekunden bei Abschluss; verwenden Sie die tatsächliche Zeit, nicht dieses Beispiel. Berichte akzeptieren 1–32 benannte Checks und höchstens 64 KiB. Symlinks und Spezialdateien werden abgelehnt. Ein Gesamtfehler kann nicht durch bestandene Checks verborgen werden. Bootstrap-Worker verwenden den Health-Hook von Titan anstelle von Heartbeat-Dateien.

Messungen werden bedarfsgesteuert durch Health-Reader ausgelöst. Gleichzeitige Lesevorgänge teilen sich eine Probe; Ergebnisse werden für `intervalMs` (standardmäßig 5 Sekunden) zwischengespeichert. Eine geänderte Konfiguration oder ein neuer Start macht diesen Cache ungültig. Statusübergänge erzeugen `application.readiness.changed`-Daemon-Log-Ereignisse. Die CLI `health`, deklarierte `health-check`-Probes und die Console verwenden dieselben Messungen. Starten Sie den Worker nach dem Hinzufügen einer Heartbeat-Deklaration neu, um die Kanalvariablen zu erhalten.

### Unveränderliche Releases {#immutable-releases}

Ein Operator kann HTTP-Readiness hinzufügen, ohne ein installiertes Release zu bearbeiten. In der `~/.omnitron/config.json` des Nodes ordnet `applicationReadiness` exakte qualifizierte App-Namen demselben Probe-Contract zu. Zum Beispiel:

```json
{
  "applicationReadiness": {
    "project/production/service": {
      "probes": [{ "name": "service HTTP", "type": "http", "url": "http://127.0.0.1:4720/health", "expect": { "status": "ok" } }]
    }
  }
}
```

Führen Sie dieses Feld in die bestehende Daemon-Konfiguration zusammen; ersetzen Sie keine anderen Einstellungen. Ein kontrollierter Daemon-Neustart aktiviert es. Wildcards und Heartbeat-Injektion werden abgelehnt. Dies ist ein Fallback, wenn die Anwendung keine Readiness-Deklaration besitzt; eine anwendungseigene Deklaration hat Vorrang. Native Domain-Health bleibt stets erhalten. Ein neues Anwendungs-Release sollte seinen eigenen Contract deklarieren, sodass dieser Operator-Fallback bei einem regulären Rollout entfernt werden kann.

## Container-Status und Stack-Intent {#container-state-and-stack-intent}

Der Docker-Indikator liest Docker und die lokale Stack-Registry aus. Container eines aktivierten oder laufenden lokalen Stacks sind erforderlich: Fehlende oder gestoppte Container lassen die Health-Prüfung fehlschlagen. Unhealthy-/Starting-Healthchecks bleiben sichtbar. Ein sauber gestoppter Container eines bekannten deaktivierten lokalen Stacks wird als absichtlich inaktiv gemeldet; sein alter fehlgeschlagener Healthcheck wird nicht als aktueller Fehler gewertet. Dies startet, löscht oder erstellt niemals Container neu. Ein gestoppter Container, der im **current reconciler inventory** seines aktiven Stacks fehlt, wird als ausgemustert (retired) gemeldet. Ein übereinstimmender Stack-Name allein kann die Ausmusterung nicht belegen. Ein ausgemusterter Container, der noch läuft, bleibt eine Warnung, und fehlende erforderliche Container schlagen weiterhin fehl.

Eine unbekannte Ownership ist eine Warnung, kein Beweis dafür, dass ein Container unnötig ist. Ungeladene Konfiguration, nicht registrierte Stacks und fehlgeschlagene Lesevorgänge des gewünschten Zustands bleiben explizit. Prüfen Sie Projektkonfiguration, Stack-Start und Container-Logs, bevor Sie den Intent ändern. Eine Nichtverfügbarkeit von Docker lässt den Indikator fehlschlagen, selbst wenn ein zwischengespeicherter Reconciler-Zustand Readiness gemeldet hat. Alle gleichzeitigen Fehlerursachen bleiben erhalten.

## Domain-Readiness {#domain-readiness}

Prozessstatus und Readiness beantworten unterschiedliche Fragen. `online` bedeutet, dass der überwachte Prozess läuft. Ein Worker mit funktionierendem Event-Loop kann dennoch nicht in der Lage sein, Daten festzuschreiben oder seine Geschäftsoperation abzuschließen.

Implementieren Sie `hooks.onHealthCheck(app)` im Bootstrap und geben Sie den öffentlichen `AppHealthAnswer`-Contract zurück:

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

Benennen Sie die fehlgeschlagene Abhängigkeit oder den fehlgeschlagenen Stream. Geben Sie den stabilen Fehlercode, den beobachteten Zustand, die Auswirkung auf den Service und die nächste sinnvolle Prüfung an. Geben Sie diese Informationen in `checks[].message` zurück; ein privates `details`-Objekt wird nicht als Diagnose-Check weitergeleitet. Der Daemon stellt Anwendungs- und Prozessnamen voran und leitet dieselben Meldungen an `omnitron health <app>` und die Anwendungs-Health-Ansicht der Console weiter.

- Prüfen Sie erfolgreiche Arbeit und Aktualität, nicht nur Konnektivität. Redis kann auf `PING` antworten, während es Schreibvorgänge wegen OOM ablehnt; ein Collector kann Ereignisse empfangen, ohne eines davon festzuschreiben.
- Berücksichtigen Sie jeden erforderlichen Stream. Fehlende Ergebnisse, veraltete Zyklen und unlesbare Antworten dürfen nicht durch eine leere Liste oder einen Standardstatus als gesund gelten.
- Bewahren Sie das Fehlerurteil eines Workers, wenn Sie eine ältere Health-Struktur adaptieren. Stufen Sie es nicht hoch, nur weil der Adapter die Ursache nicht identifizieren kann.
- Protokollieren Sie Fehler- und Wiederherstellungsübergänge mit Titans strukturiertem Logger. Geben Sie Ressourcenidentität und Nachweise an, unterdrücken Sie unveränderte gesunde Abfragen und vermeiden Sie Secrets sowie rohe Request-Payloads.
- Stellen Sie den gesunden Zustand erst wieder her, nachdem die erforderliche Arbeit erfolgreich war. Die Wiederverbindung einer Quelle kann ein Datenfenster für mehrere Minuten unvollständig lassen; behalten Sie diese Erklärung bei, bis das Fenster nutzbar ist. Löschen Sie keine Fehlernachweise und erfinden Sie keine fehlenden Daten.

Um bereits abgeschlossene Domain-Checks zu einem einzigen `AppHealthAnswer` zusammenzufassen, ohne Probes zu wiederholen (und dabei tolerierte unkritische Fehler beizubehalten), verwenden Sie `aggregateAppHealth(checks, { running, nonCritical })`, exportiert aus `@omnitron-dev/omnitron/health`.

Um beim Start erforderliche PostgreSQL-Tabellen, -Spalten und -Fremdschlüssel zu prüfen, ohne die Omnitron-Daemon-Runtime einzubinden, importieren Sie den eigenständigen Schema-Checker aus `@omnitron-dev/omnitron/readiness` (re-exportiert aus `@omnitron-dev/titan-database/readiness`):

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

Platzieren Sie Diagnose-Adapter für registrierte Experimente außerhalb unveränderlicher Worker-Artefakte. Prüfen Sie die angehefteten Artefakte vor und nach der Aktivierung und starten Sie nur den betroffenen Worker neu. Eine betriebliche Wiederherstellung darf nicht stillschweigend eine neue Implementierung unter einer bestehenden Experiment-Identität erstellen.

## Wartung mit demselben Health-Vertrag überwachen {#supervise-maintenance-with-the-same-health-contract}

Deklarieren Sie Infrastruktur-Wartung als Ecosystem-Anwendung, wenn sie einen unabhängigen Lebenszyklus benötigt. Nutzen Sie Titan Scheduler für Intervalle, Überlappungsvermeidung und das Herunterfahren. Geben Sie benannte Prüfungen über `onHealthCheck` zurück, damit die CLI und die Console dieselbe Richtlinie, den letzten abgeschlossenen Versuch, die Abhängigkeitskapazität und die Wiederherstellungsaktion melden. Ein Scheduler-Tick allein ist noch kein Beweis dafür, dass der Vorgang erfolgreich war.

Für eine dauerhafte Stream-Pipeline erfordert eine sichere Bereinigungsrichtlinie sowohl eine Altersgrenze als auch die Bestätigung durch jede Consumer-Gruppe. Prüfen Sie Gruppenpositionen und ausstehende Einträge atomar zusammen mit der Löschung; eine aus einer früheren Beobachtung berechnete Grenze kann bereits veraltet sein. Verweigern Sie die Bereinigung, wenn der erforderliche Journal-Consumer fehlt. Begrenzen Sie die Arbeit pro Zyklus und wiederholen Sie den Vorgang bei einer verlorenen Antwort durch Neuberechnung der Grenze. Stellen Sie eine wiederverwendbare Wartungskomponente standardmäßig auf den Beobachtungsmodus ein; machen Sie aktives Löschen zu einer expliziten Deployment-Richtlinie.

Die Kapazitätswiederherstellung muss auch dann möglich bleiben, wenn normale Schreibvorgänge abgelehnt werden. Beispielsweise kann ein an `XADD` angehängtes Inline-Stream-Trimming keinen Speicher freigeben, wenn Redis den gesamten Schreibvorgang mit OOM ablehnt. Testen Sie die unabhängige Bereinigung unter genau diesem Fehler sowie mit ausstehenden Einträgen, ungelesenem Backlog, mehreren Consumern und der Erstellung von Consumern zwischen Beobachtung und Ausführung. Ein Kapazitätsindikator muss das Schreibbudget auslesen und den Fehler beibehalten, bis wieder nützliche Arbeit ausgeführt wird.

Protokollieren Sie Zustandsübergänge und begrenzte Arbeitszusammenfassungen, nicht jeden erfolgreichen Poll. Zeigen Sie den reinen Beobachtungsmodus und eine blockierte Bereinigung als beeinträchtigte Bereitschaft (Degraded Readiness) an, einschließlich des Grundes, warum Daten aufbewahrt wurden. Halten Sie die Wartung getrennt von unveränderlichen Anwendungsartefakten, wenn die Änderung einer Betriebsrichtlinie die registrierte Implementierung eines Experiments nicht verändern darf. Dokumentieren Sie auch die eigenen Aufbewahrungsgrenzen des Producers; eine Wartungsabsicherung kann keine stärkeren Garantien versprechen als die gesamte Pipeline.

## Ein transportunabhängiger Vertrag {#one-transport-independent-contract}

Importieren Sie aus `@omnitron-dev/omnitron/diagnostics` oder in einer eigenständigen Titan-Anwendung aus `@omnitron-dev/titan/diagnostics`.

- `DiagnosticFinding`: stabile `id`, Schweregrad, Titel, Nachweise und optionale Abhilfemaßnahme.
- `DiagnosticEvent`: ein Finding plus `eventId`, Zeitstempel, Quelle, Ausgelöst-/Behoben-Zustand (Raised/Resolved) sowie optionale Korrelations- oder Ressourcenbezeichner.
- `DiagnosticSink.deliver(event)`: gibt eine Empfangsbestätigung für Warteschlange/Duplikat zurück oder lehnt ab.
- `describeError`: begrenzte, zyklussichere Formatierung verschachtelter Ursachen einschließlich `AggregateError` und Datenbanktreiber-Codes. `describeError(error, 0, sensitiveValues)` schwärzt zudem übergebene Anmeldeinformationen vor dem Kürzen von Meldungen oder verschachtelten Ursachen; verwenden Sie diese Funktion, wenn ein Subprozessfehler Anmeldeinformationen als Positionsargumente enthalten kann.
- `sanitizeDiagnostic`: validiert den Vertrag, prüft Felder gegen eine Allowlist, schwärzt gängige Formen von Anmeldeinformationen und begrenzt Text sowie Nachweise vor der Zustellung.

Senden Sie ausschließlich Betriebsfakten. Das Schwärzen von Anmeldeinformationen ist eine Schutzmaßnahme, keine Erlaubnis, Request-Bodies, personenbezogene Daten, SQL-Literale oder beliebige Metadaten einzuschließen. Rohe Stacktraces, Header und Payload-Objekte werden vom Adapter nicht weitergeleitet.

## Optionaler Titan-Benachrichtigungsadapter {#optional-titan-notification-adapter}

Messenger-spezifische Integrationen sind bewusst getrennt. Die universelle Bridge verwendet einen konfigurierten `titan-notifications`-Transport, dessen Warteschlange, Wiederholungsrichtlinie und DLQ. Sie erzeugt keine konkurrierende Zustell-Engine und sendet nichts, bis sie explizit eingebunden und aufgerufen wird.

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

Registrieren Sie vor dem Veröffentlichen einen Consumer. Nachrichten verwenden den Typ `operational.diagnostic` und die Metadaten `schemaVersion: 1`. Der Standardkanal ist `diagnostics.operational`; kritische Ereignisse bzw. Fehlerereignisse fordern dringende bzw. hohe Priorität an. Die Deduplizierung nutzt die Ereignisidentität und den Zustandsübergang mit einem 24-Stunden-Transportfenster. Verwenden Sie bei Wiederholungen dieselbe Identität erneut. Eine Zustellung außerhalb dieses Fensters kann zu Duplikaten führen, und Empfänger müssen idempotent bleiben. Eine Warteschlangen-Bestätigung quittiert lediglich den Broker. Die Consumer-Bestätigung, Wiederholungen und die DLQ-Behandlung bestimmen die weitere Zustellung; eine End-to-End-Exactly-Once-Garantie wird nicht beansprucht.

`DiagnosticDeliveryError` bedeutet, dass kein Consumer vorhanden ist oder die Veröffentlichung unbestätigt blieb. Ein fehlgeschlagener Stream lehnt das gesamte Fan-out ab, selbst wenn andere Streams es akzeptiert haben. Wiederholen Sie den Vorgang mit derselben Ereignisidentität: Bestätigte Streams deduplizieren die Wiederholung, während fehlgeschlagene Streams sie annehmen können. Redis-Fehler und ungültige Bestätigungen zählen niemals als Duplikate. Transportursachen bleiben mit geschwärzten Anmeldeinformationen erhalten, einschließlich eines Error-Observers, der parallel zur Veröffentlichung fehlschlägt. Dadurch kann ein bestehender dauerhafter Producer seinen ausstehenden Datensatz behalten, bis alle passenden Streams das Ereignis bestätigen.

Explizite Deduplizierungsschlüssel bewahren Satzzeichen durch Prozentkodierung. Bei einem Upgrade starten Schlüssel, die zuvor durch Unterstrich-Ersetzung geändert wurden, ein neues Broker-Deduplizierungsfenster. Die Consumer-Idempotenz muss Wiederholungen abdecken, die diese Deployment-Grenze überschreiten.

## Bestehende Omnitron-Alert-Outbox anbinden {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` konvertiert die Nutzlast von `monitoring.alertSink` in den gemeinsamen Vertrag. Rufen Sie diese Funktion aus der bereitgestellten Methode auf, die als Ihr Alert-Sink konfiguriert ist. Sie bewahrt stabile Identitäten über Wiederholungen hinweg und erzeugt getrennte Ereignisidentitäten für Auslösung und Behebung (Firing/Resolved).

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

Die Alert-Outbox stellt derzeit kritische Alert-Übergänge an konfigurierte Sinks zu. Dieser Adapter leitet nicht automatisch alle Protokollzeilen oder Runtime-Findings weiter. Sein Zeitstempel erfasst den Eingang am Adapter; die ursprüngliche Alert-Identität bleibt für die Korrelation verfügbar. Messenger-Routing, Anmeldeinformationen, Empfängerrichtlinien und Eskalation liegen in der Verantwortung des Consumers und müssen separat ergänzt werden.

## Checkliste für Failure-Injection {#failure-injection-checklist}

Testen Sie verweigerten Zugriff, eine nicht erreichbare Datenbank, einen Rollback-Fehler, einen fehlenden Alert-Consumer, einen abgelehnten Event-Handler sowie die Wiederherstellung nach jedem vorübergehenden Fehler. Prüfen Sie die ursprüngliche Ursache, den Health-Zustand und den Exit-Code und verifizieren Sie anschließend, dass Wiederholungen keine bereits festgeschriebenen Effekte wiederholen. Die [Migrationsgarantien](migrations.md) beschreiben die Transaktions- und Prüfsummengrenzen, die von allen Framework-Schichten verwendet werden.


## Speichererschöpfung und Execution-Ownership {#storage-exhaustion-and-execution-ownership}

Ein fehlgeschlagener Zustands-Schreibvorgang im Hintergrund wird sofort erkannt und vom residenten Owner beibehalten. Er wird nicht zu einer unbehandelten Promise-Rejection. Owner-Snapshots melden ausstehende Schreibvorgänge, die Anzahl fehlgeschlagener Schreibvorgänge und den aktuellen Persistenzfehler; `execution.state-persistence` stellt dasselbe Finding in der CLI- und Console-Health bereit. Ein späterer erfolgreicher **vollständiger** Snapshot oder eine Bereinigung (Clear) kann die aktuelle Zustandsdauerhaftigkeit wiederherstellen. Bis dahin lehnt der State-Flush des Owners ab, und ein sauberes Herunterfahren kann nicht zertifiziert werden.

Der Health-Indikator `log-sinks` meldet Fehler an Backend-Zielen sowie Byte-Lücken. `execution.log-sinks` meldet die entsprechenden Nachweise des residenten Owners. Gesunde Journale empfangen weiterhin Datensätze, wenn ein anderes Ziel voll ist. Erfolgreiche spätere Schreibvorgänge löschen keine früheren unbestätigten oder verworfenen Bytes, und benutzerdefinierter Transportfehlertext wird aus der Health-Antwort ausgeschlossen. Prüfen Sie die Sink-Kapazität und die aufbewahrten Journale, bevor Sie eine Aussage über historische Vollständigkeit treffen.

Ein Backend-Exit-Code von Null allein beweist kein beabsichtigtes Herunterfahren der Plattform. Wenn der Owner beendet ist, benötigt der Supervisor eine `clean:true`-Quittung, die zu der beobachteten Owner-PID und dem aktuellen Host-Boot passt, bevor er sich als gestoppt beendet. Eine unsaubere, fehlende oder veraltete Quittung hält den Guardian mit einem Abgleichsgrund (Reconciliation) blockiert; er startet niemals einen weiteren Owner über noch laufende Anwendungsprozesse hinweg. Wenn die eigene Zustandsdatei des Supervisors nicht geschrieben werden kann, behält sein privater Status diesen Persistenzfehler im Speicher.

Auf verwalteten Mastern mit virtuellen `storageRoots` schützt `ControllerMetricsStorage` die Host-Reserven, indem es PostgreSQL-Metrik-Schreibvorgänge unterhalb der `1/16`-Reserve-Wasserlinie zurückstellt (während Aufbewahrungsläufe aktiv bleiben) und wiederholte periodische Gauges drosselt (`sampledOut` vs. `droppedSamples`; siehe [Reserveschutz für virtuelle Hosts](./observability.md#virtual-host-reserve-protection)). Vertrauenswürdige Batch-Scheduler auf Basis von [`openStorageJournal`](./infrastructure.md#trusted-storage-jobs) lösen `StorageJournalFullError` (`reason: 'limit' | 'storage'`) aus, wenn das Journal-Kontingent oder das Slot-Limit erreicht ist, behalten bereite versionierte Reservierungen über Kapazitätsablehnungen hinweg bis zum verifizierten Widerruf über `declineReady` bei, stellen `recoverCommitted` (mit optionaler exklusiver Empfänger-Sitzungszuweisung über `guardStorageRecovery` / `readStorageRecovery` und `storageRecoveryDigest`), opt-in `retainCommit: true`-Commit-Quittungen (`readCommitted` und `acknowledgeStorageCommit` teilen sich 256 Controller-Slots) sowie schreibgeschütztes `readObligation` und `readClaim` (für nachgewiesene `storage-job/2`-Freigaben) auf `TrustedJournal` bereit, gleichen unterbrochene Einreichungen über `reconcile(id)` auf dem `bindStorageJob(...)`-Handle ab, ohne neue Reservierungen auszugeben, und binden dedizierte vertrauenswürdige Worker über `@omnitron-dev/omnitron/storage-bootstrap` an.
