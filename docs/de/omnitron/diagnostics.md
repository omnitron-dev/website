---
id: "de/omnitron/diagnostics"
slug: "/de/docs/omnitron/diagnostics"
title: "Betriebsdiagnose"
description: "Interpretieren Sie Diagnosebefunde, verfolgen Sie deren Nachweise und überprüfen Sie die Wiederherstellung in der CLI oder der Console."
locale: "de"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "2a04a832d9f9ddf6"
---

# Betriebsdiagnose {#operational-diagnostics}

Eine Diagnose muss angeben, was fehlgeschlagen ist, was beobachtet wurde und wodurch
der Dienst wiederhergestellt werden kann. Omnitron verwendet denselben Befundvertrag
in Befehlen, im Runtime-Status und in Benachrichtigungsadaptern. Eine Erfassung
bedeutet noch keine Wiederherstellung, und die Annahme durch einen Broker bedeutet
nicht, dass eine Person die Nachricht erhalten hat.

`doctor` überprüft das vollständige interne Datenbankschema, einschließlich Titans
Tabelle `metrics_samples`. Der normale Test-Typecheck stellt sicher, dass die Liste
der erforderlichen Tabellen sowohl geerbte Modultabellen als auch die eigenen
Tabellen von Omnitron abdeckt. Eine fehlende Metriktabelle ist ein Datenbankbefund
und kein intaktes leeres Diagramm.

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

`doctor --volumes-only` untersucht eingehängte Host-Volumes bei Bedarf (gruppiert
nach Socket-Fingerabdruck, Gerät und Dateisystem-ID und kennzeichnet
`capacityVaries`, `infra.minio-capacity`, `infra.storage-reserve`,
`infra.volume-capacity` und `infra.health-probe`), während
`--compare-volumes <file>` einen gespeicherten Volume-Snapshot vergleicht
(`infra.volume-comparison`).

Die Node-Diagnose der Console zeigt dieselben Integritätsindikatoren wie die CLI
an. Der Indikator `runtime-diagnostics` behält ungelöste Runtime-Fehler bei.
Erweitern Sie **Evidence and recovery**, um Ursachen, Häufigkeit des Auftretens und
nächste Schritte anzuzeigen; der Protokoll-Link behält den ausgewählten Node bei.
Beim Wechseln des Nodes werden die Messwerte des vorherigen Nodes sofort gelöscht.
Der Dialog zeigt einen Ladezustand an, bis der ausgewählte Node antwortet, und eine
ältere Anfrage kann eine neuere Prüfung nicht überschreiben.

| Fehlergrenze | Nachweis und Reaktion |
| --- | --- |
| Anwendungsprozess | Titan klassifiziert Betriebsfehler und steuert das Herunterfahren; Omnitron überwacht den Prozessstatus und erfasst Protokolle |
| Daemon-Prozess | Unbehandelte Rejections, nicht abgefangene Ausnahmen und Startfehler erzeugen strukturierte, geschwärzte Diagnosedaten |
| Geplante Aufgaben | Sitzungsbereinigung, Metriken, Alert-Auswertung, Flotten-Heartbeat, Log-Rotation und Replikation behalten den Fehlerstatus bis zu einem erfolgreichen Durchlauf bei |
| Startabhängigkeiten | Fehlgeschlagene Migrationen, fehlende Scheduler-Registrierung, Telemetrie, Traces und Leader-Election bleiben im Integritätsstatus sichtbar |
| Datenbank | Abgelehnte Abfragen, verschachtelte Ursachen, Treibercodes, Transaktions-/Rollback-Fehler und Migrationsintegrität bleiben unterscheidbar |
| Event-Observer | Asynchrone reguläre und Wildcard-Fehler erreichen den Aufrufer; Fehler von Benachrichtigungs-Lifecycle-Observern beeinträchtigen den Integritätsstatus, ohne bereits zugestellte Nachrichten erneut zu senden |
| Alert-Zustellung | Die bestehende Alert-Outbox behält ausstehende Übergänge bei und protokolliert Zustellfehler, einschließlich fehlender Consumer |
| Benachrichtigungstransport | Der Diagnoseadapter unterscheidet zwischen eingereiht, dupliziert, nicht verfügbarem Consumer und fehlgeschlagener Veröffentlichung |

Der Runtime-Status ist eine begrenzte Projektion dieses Daemon-Prozesses und kein
zweiter persistenter Event-Store. Er speichert höchstens 100 aktive Diagnosecodes
und zählt Wiederholungen. Das Daemon-Protokoll bildet die persistente Aufzeichnung.
Verdrängte Einträge werden als verlorene Projektionsabdeckung gemeldet; ein Neustart
löscht den prozesslokalen Zustand, nicht jedoch das Protokoll. Unbehandelte Fehler
werden nicht automatisch als behoben eingestuft. Periodische Jobs löschen ihren
eigenen Befund erst nach der nächsten erfolgreichen Ausführung.

Die Notfall-stderr-Grenze verwendet native synchrone Schreibvorgänge. Ein voller
Datenträger, eine geschlossene Pipe oder ein nicht beschreibbarer Deskriptor kann
keinen unbehandelten Stream-Fehler auslösen und den Eigentümer beenden, während
dieser einen anderen Fehler meldet. Fehlgeschlagene Schreibvorgänge behalten ihre
Anzahl, den letzten Fehler und den Zeitstempel im `runtime-diagnostics`-Status bei,
selbst nachdem der ursprüngliche Befund behoben wurde. Diese Aufzeichnungen
verbleiben im begrenzten Arbeitsspeicher; nicht verfügbarer Speicher bedeutet, dass
sie nicht dauerhaft gesichert werden. Der nächste erfolgreiche Ausgabeversuch löscht
den aktuellen Ausgabefehler, während der Fehlerzähler erhalten bleibt. Der Zustand
der Titan-Logger-Sink und das dauerhafte Log-Journal melden ihre eigenen asynchronen
Fehler und Commit-Bestätigungen; die Annahme eines Log-Aufrufs beweist noch keine
Persistenz.

Der Prozessmonitor beobachtet Ausnahmen, ohne Titans Shutdown-Richtlinie zu
ersetzen. Eine schwerwiegende Ausnahme wird durch Protokollierung nicht sicher. Ein
Status „Healthy“ beweist auch nicht die Korrektheit der Anwendung: Registrieren Sie
fachliche Health-Checks und überwachen Sie deren Abdeckung. Ältere Daemons ohne den
Runtime-Indikator erscheinen in `doctor` als ungeprüfte Abdeckung.

## Ein laufender Host mit ausgefallenem Datenträger {#host-storage-health}

*Verfügbar ab Omnitron 0.4.15.*

Ein Server kann nach dem Ausfall einer Seite eines Zwei-Datenträger-Spiegels weiterhin Anfragen beantworten. Der verbleibende Datenträger bedient Lese- und Schreibzugriffe, doch ein weiterer Ausfall kann das Array offline nehmen. Ein Diagramm zum freien Speicherplatz oder ein erfolgreicher Anwendungs-Health-Check kann Ihnen nicht sagen, wie viele Kopien der Daten noch vorhanden sind.

Jeder Linux-Daemon liest im Überwachungsintervall sein eigenes Kernel-Speicherinventar aus. Die integrierte Regel **Linux storage degraded** öffnet beim ersten bestätigten Fehler einen kritischen Alert. Bei einem RAID1-Spiegel können diese drei Beobachtungen im selben Vorfall auftreten.

| Kernel-Beobachtung | Interpretation für den Betreiber |
| --- | --- |
| `md0` meldet `degraded=1` und eines von zwei Mitgliedern synchron | Der Spiegel hat seine Redundanz verloren. |
| `nvme1` meldet `state=dead` | Linux kann diesen Controller nicht mehr verwenden. |
| `nvme1n1` meldet `sectors=0` | Der Namespace stellt derzeit keine nutzbare Kapazität bereit. |

Öffnen Sie **Alerts**, um den meldenden Node zu identifizieren. Mit System-Lesezugriff führt Sie **Inspect storage** direkt zum Tab **Storage** dieses Hosts. Verwenden Sie `omnitron --json system --node <node-id>`, um dieselben Daten über das authentifizierte Mesh abzurufen. Ein Kernel-Fehler identifiziert die betroffenen Geräte. Ein Hardware-Techniker kann diese Beobachtungen nutzen, um ein ausgefallenes Laufwerk von Problemen mit dem Steckplatz, dem Controller oder der Stromversorgung zu unterscheiden.

Wiederholte Messungen aktualisieren denselben Vorfall. Ein getrennter Node, ein nicht lesbares Gerät oder ein noch im Wiederaufbau befindlicher Spiegel kann keine Wiederherstellung bestätigen. Sobald der Daemon die Wiederherstellung der betroffenen Geräte oder der zugehörigen Spiegel beobachtet, zeichnet er einen Übergang zu „Behoben“ auf. Der ursächliche Daemon liefert kritische Übergänge über seine konfigurierte Alert-Sink aus. Der Controller zeigt den Vorfall an, sobald sich der Node synchronisiert. Aktualisieren Sie zuerst den Controller und anschließend die überwachten Nodes. Ältere Daemons können freien Speicherplatz melden, ohne den Hardwarezustand zu berichten.

## Prozess, Integrität und Startvoraussetzungen {#process-health-and-start-prerequisites}

`stack list`, `stack status` und die Console zeigen den Prozesslebenszyklus getrennt
von der Anwendungsintegrität an. **Running** bedeutet, dass die erwarteten Prozesse
online beobachtet wurden; es beweist nicht, dass ihre fachlichen Prüfungen
bestanden wurden. **Healthy**, **Health warning**, **Unhealthy** und
**Health unknown** beschreiben diese Prüfungen. Eine absichtlich gestoppte Anwendung
hat den Integritätsstatus **Not running** statt eines erfundenen Probe-Fehlers.

Die Stack-Detailansicht bewahrt die Anwendung, den physischen Node sowie
fehlgeschlagene oder mit Warnung versehene Prüfungen auf. Ein intaktes Replikat kann
ein unbeobachtetes Replikat auf einem anderen Node nicht verbergen. Fehlende Messwerte
und fehlgeschlagene Lesevorgänge von Eigentümer oder Node bleiben unbekannt.
Gleichzeitige lokale Stack-Leser teilen sich eine Eigentümerbeobachtung, und ein
während dieses Lesevorgangs ersetzter Prozess kann nicht den Integritätsstatus des
vorherigen Prozesses übernehmen. CLI und Console verwenden denselben Messwert über
`stackHealthReading` und `healthLabel` aus `@omnitron-dev/omnitron/stack-reading`.

```typescript
import { stackHealthReading, healthLabel } from '@omnitron-dev/omnitron/stack-reading';

type StackHealthInput = Parameters<typeof stackHealthReading>[0];

export function formatStackHealth(observation?: StackHealthInput) {
  const reading = stackHealthReading(observation);
  return `${healthLabel(reading.status)}: ${reading.detail}`;
}
```

**Start prerequisites** (`stack diagnose`) ist eine separate, schreibgeschützte
Vorabprüfung: Sie erläutert, was ein Start erfordern oder ändern würde. Sie
startet keine Anwendungen und kann nicht den Integritätsstatus eines zukünftigen
Starts feststellen.

## Eigentümerschaft der Stack-Infrastruktur {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` und die Stack-Diagnose der Console prüfen
die Bereitstellungsbefugnis, bevor abgeleitete Dienste überprüft werden. Bei der
Infrastruktur-Eigentümerschaft `controller` und `external` erläutert
**Infrastructure ownership**, wer für Bereitstellung und Migrationen verantwortlich
ist, und **Application connections** bleibt **unknown**, bis
Endpunkt-Erreichbarkeit, Zugangsdaten und Schema tatsächlich geprüft wurden. Der Node
erstellt keine Ersatzdatenbanken oder -Container, um diesen Messwert grün zu färben.
Widersprüchliche Infrastrukturdeklarationen oder eine fehlende Controller-Quellbindung
blockieren die Diagnose mit einem Konfigurationsgrund. Siehe
[Eigentümerschaft der Infrastruktur](./infrastructure.md#infrastructure-ownership).

## RPC-Verbindung und Replikation {#rpc-connection-and-replication}

Führen Sie `omnitron node check <id>` aus oder öffnen Sie **Nodes → Diagnostics**. Beide verwenden denselben Verbindungsstatus. Eine laufende Anwendung, ein per SSH erreichbarer Rechner und eine funktionierende authentifizierte RPC-Sitzung sind getrennte Beobachtungen.

Stack- und Release-Ansichten melden **Inventar erfasst** oder **Inventar nicht verfügbar**. Letzteres bedeutet, dass der Controller die Anwendungszuständigkeit nicht lesen konnte; es beweist nicht, dass der Host oder der Transport offline ist. Die Topologie behält diesen Node als **unbekannt** bei, und `stack status` meldet sein Inventar als **unbeobachtet**. Nutzen Sie die Node-Diagnose, um einen Verbindungsfehler von einem nicht verfügbaren Prozessinhaber zu unterscheiden; die Replikation kann aktiv bleiben, während das Anwendungsinventar nicht verfügbar ist.

| Beobachtung | Bedeutung und nächster Schritt |
| --- | --- |
| Direkt / über SSH verbunden | Aktueller RPC-Heartbeat und verifizierte Service-Credentials; prüfen Sie die Replikation separat |
| Verbindungsaufbau / Authentifizierung | Der Verbindungsaufbau läuft |
| Getrennt / erneuter Versuch | Lesen Sie den Transportfehler, den Bereinigungsfehler, den Zeitpunkt des nächsten Versuchs und die Versuchsnummer |
| Veralteter Heartbeat | Die aktuelle Erreichbarkeit ist unbekannt; ein alter erfolgreicher Ping ist kein aktueller Health-Status |
| Holt auf | Die Zustellung ist aktiv, aber der älteste ausstehende Eintrag ist mindestens 60 Sekunden alt |
| Zustellung aktiv, Alter nicht verfügbar | Ein älterer Node meldet Bestätigungen, kann aber das Queue-Alter nicht nachweisen; führen Sie ein Upgrade durch, um die Verzögerung zu überprüfen |
| Replikation im Rückstand | Einträge warten und seit 60 Sekunden ist keine Bestätigung eingetroffen |
| Replikation fehlgeschlagen | Prüfen Sie den gemeldeten Lese-, Ingestions- oder Bestätigungsfehler; Einträge in der Queue bleiben ausstehend |
| Replikation unbekannt | Es liegt weder eine aktuelle authentifizierte Verbindung noch ein aktueller Replikationsstatus vor |

Der Master ruft Daten normalerweise alle 15 Sekunden ab. **Synchron** bedeutet eine leere Queue. **Hält Schritt** erfordert sowohl eine aktuelle Bestätigung als auch einen ältesten ausstehenden Eintrag unter 60 Sekunden. Eine aktuelle Bestätigung allein reicht als Nachweis nicht aus: Ein großer, älterer Rückstau kann weiterhin beim Aufholen sein. Ältere Nodes ohne Nachweis zum Queue-Alter zeigen **Zustellung aktiv, Queue-Alter nicht verfügbar** statt eines grünen Sync-Status. Die Diagnosedetails umfassen `oldestPendingAgeMs`, das Node-lokale `lastSyncAgeMs` (um Taktabweichungen zu vermeiden) sowie `deliveryRatePerSecond` über ein rollierendes 60-Sekunden-Fenster einschließlich Leerlaufzeit. Nur neu bestätigte Zeilen zählen; doppelte Bestätigungen aktualisieren den Fortschritt nicht. Datenbank-Lesefehler werden als nicht verfügbar gemeldet, niemals als leere Queue. Das Legacy-Feld `connected` des Slaves repräsentiert dessen optionalen Push-Kanal und ist kein Beleg für eine Master-gesteuerte Replikation. Eine fehlgeschlagene Statusanfrage wird mit Begründung als **nicht verfügbar** angezeigt.

Das optionale Telemetrie-Relay verfügt über eine eigene explizite Beobachtung, die von CLI und Console über `relayReading(data)` aus `@omnitron-dev/omnitron/relay-reading` identisch interpretiert wird. Ein Controller, der einen lokalen Datenbank-Aggregator nutzt, meldet **lokale Datenbank**, ohne dass ein Remote-Transport erforderlich ist. Ein gestopptes Relay, ein fehlendes Ziel, ein Transportfehler oder verworfene Einträge bleiben sichtbar. Worker melden **nicht zutreffend**, da ihre Logs und Metriken die dauerhafte Replikations-Outbox nutzen; prüfen Sie dazu die oben genannten Bestätigungsnachweise. Dies ist eine explizite Node-Antwort und niemals eine Schlussfolgerung aus einem fehlenden Service-Fehler. Ältere Nodes ohne diesen Vertrag, fehlgeschlagene Authentifizierungen und fehlgeschlagene Lesevorgänge bleiben mit einer Begründung **nicht verfügbar**, ohne dass Zero-Loss-Zähler erfunden werden.

```typescript
import { relayReading } from '@omnitron-dev/omnitron/relay-reading';

type NodeRelayStats = Parameters<typeof relayReading>[0];

export function summarizeRelay(stats: NodeRelayStats) {
  const view = relayReading(stats);
  return `[${view.state}] ${view.label} — ${view.detail}`;
}
```

Netron-Disconnect-Ereignisse und Heartbeat-Fehler lösen einen Reconnect mit einem Backoff von 5 Sekunden bis 2 Minuten aus. Die Bereinigung von Peer und SSH-Tunnel läuft unabhängig und hat ein kombiniertes Zeitlimit von fünf Sekunden, sodass ein hängender Close-Vorgang weitere Wiederholungsversuche nicht blockieren kann. Eine Ersatzverbindung authentifiziert sich erneut. `authenticated` wird erst dann true, wenn dieser Peer das Service-Credential akzeptiert, und wird beim Trennen der Verbindung zurückgesetzt. Antworten des alten Peers können diesen Zustand nicht überschreiben oder neue Aufgaben bestätigen. RPC-Operationen werden nicht implizit wiederholt; nur explizit wiederholbare, idempotente Operationen nutzen Retries.

`OmnitronNodes.getMeshStatus()` enthält `lastHeartbeat`, `lastError`, `reconnectAt`, `reconnectAttempt`, `cleanupError`, `syncStatus`, `syncStatusAt`, `lastSyncStatusError`, `lastPullError` und `lastPullAt`. Diese Zeitstempel beschreiben Beobachtungen, keine Garantien zwischen den Abfragen. Die Console aktualisiert einen geöffneten Diagnosedialog alle fünf Sekunden und pausiert Anfragen, solange er ausgeblendet oder ausgelastet ist.

## Klassische Services und abgeschlossene Arbeit {#classic-services-and-completed-work}

Anwendungen, die über `script` gestartet werden, deklarieren `readiness` in ihrem Ecosystem-Eintrag. Ohne diese Angabe bleiben sie `degraded` mit `readiness_not_configured`: `online` allein begründet keine Readiness. Native Bootstrap-Anwendungen verwenden `hooks.onHealthCheck`; optionale HTTP-Probes können dieses Ergebnis ergänzen.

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

Eine HTTP-Probe erfordert den erwarteten Status (standardmäßig 200), lehnt Weiterleitungen ab und gleicht optional exakte Top-Level-JSON-Felder ab. Dies prüft einen deklarierten Vertrag, nicht alle Geschäftsoperationen. Verwenden Sie `/` ohne `expect` für ein Frontend; verwenden Sie Domänenfelder für einen Service. Antworten sind auf 64 KiB begrenzt; Diagnosen enthalten niemals Response-Bodies oder URL-Query-Strings. Zugangsdaten in URLs werden abgelehnt.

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

Fehler sollten `unhealthy` zusammen mit benannten fehlgeschlagenen Checks und einem Hinweis zur Wiederherstellung veröffentlichen. Ein anfänglicher `degraded`-Bericht kann erklären, dass der erste Zyklus noch aussteht. Warten Sie jeden Schreibvorgang ab; der Helper ersetzt atomar eine Datei mit Modus 0600. Außerhalb des Supervisors ist dies ein No-op, wenn kein Berichtspfad konfiguriert ist. Es gibt keinen automatischen Healthy-Heartbeat. Legen Sie das Aktualitätslimit so fest, dass es die tatsächliche Arbeit zuzüglich des normalen Leerlaufintervalls abdeckt; ein fehlender, veralteter, fehlerhafter oder in der Zukunft liegender Bericht lässt die Readiness fehlschlagen.

Omnitron übergibt jedem klassischen Start `OMNITRON_HEALTH_FILE` (aufgelöst relativ zum `cwd` der Anwendung) und eine neue `OMNITRON_RUN_ID`. Wrapper müssen diese Variablen vererben. Ein Bericht aus einem früheren Start wird abgelehnt. Andere Sprachen können denselben UTF-8-JSON-Vertrag atomar veröffentlichen:

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` ist die Unix-Zeit in Millisekunden zum Zeitpunkt des Abschlusses; verwenden Sie die tatsächliche Zeit, nicht dieses Beispiel. Berichte akzeptieren 1–32 benannte Checks und höchstens 64 KiB. Symlinks und Spezialdateien werden abgelehnt. Ein Gesamtfehler kann nicht durch bestandene Checks verborgen werden. Bootstrap-Worker verwenden Titans Health-Hook anstelle von Heartbeat-Dateien.

Messungen werden bedarfsgesteuert durch Health-Reader ausgelöst. Gleichzeitige Lesevorgänge teilen sich eine Probe; Ergebnisse werden für `intervalMs` (standardmäßig 5 Sekunden) zwischengespeichert. Eine geänderte Konfiguration oder ein Neustart macht diesen Cache ungültig. Zustandsübergänge erzeugen `application.readiness.changed`-Daemon-Log-Ereignisse. CLI `health`, deklarierte `health-check`-Probes und die Console verwenden dieselben Messungen. Starten Sie den Worker nach dem Hinzufügen einer Heartbeat-Deklaration neu, damit er die Channel-Variablen erhält.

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

Führen Sie dieses Feld in die bestehende Daemon-Konfiguration ein; ersetzen Sie keine anderen Einstellungen. Ein kontrollierter Daemon-Neustart aktiviert es. Wildcards und die Injektion von Heartbeats werden abgelehnt. Dies ist ein Fallback, wenn die Anwendung keine Readiness-Deklaration besitzt; eine anwendungseigene Deklaration hat Vorrang. Native Domain-Health bleibt stets erhalten. Ein neues Anwendungs-Release sollte seinen eigenen Vertrag deklarieren, sodass dieser Operator-Fallback im Zuge des regulären Rollouts entfernt werden kann.

## Container-Status und Stack-Intent {#container-state-and-stack-intent}

Der Docker-Indikator liest Docker und die lokale Stack-Registry aus. Container eines aktivierten oder laufenden lokalen Stacks sind erforderlich: Fehlende oder gestoppte Container lassen den Health-Status fehlschlagen. Unhealthy- oder Starting-Healthchecks bleiben sichtbar. Ein sauber gestoppter Container eines bekannten deaktivierten lokalen Stacks wird als absichtlich inaktiv gemeldet; sein alter fehlgeschlagener Healthcheck wird nicht als aktueller Fehler gewertet. Dabei werden niemals Container gestartet, gelöscht oder neu erstellt. Ein gestoppter Container, der im **aktuellen Reconciler-Inventar** seines aktiven Stacks fehlt, wird als stillgelegt gemeldet. Ein übereinstimmender Stack-Name allein kann eine Stilllegung nicht belegen. Ein stillgelegter Container, der noch läuft, bleibt eine Warnung, und fehlende erforderliche Container schlagen weiterhin fehl.

Eine unbekannte Zuständigkeit ist eine Warnung, kein Beweis dafür, dass ein Container unnötig ist. Nicht geladene Konfigurationen, nicht registrierte Stacks und fehlgeschlagene Lesevorgänge des Soll-Zustands bleiben explizit sichtbar. Prüfen Sie die Projektkonfiguration, den Stack-Start und die Container-Logs, bevor Sie den Intent ändern. Ist Docker nicht verfügbar, schlägt der Indikator auch dann fehl, wenn ein zwischengespeicherter Reconciler-Zustand Readiness gemeldet hat. Alle gleichzeitig auftretenden Fehlerursachen bleiben erhalten.

## Domänen-Readiness {#domain-readiness}

Prozessstatus und Readiness beantworten unterschiedliche Fragen. `online` bedeutet, dass der überwachte Prozess läuft. Ein Worker mit funktionierendem Event-Loop kann dennoch außerstande sein, Daten zu committen oder seine Geschäftsoperation abzuschließen.

Implementieren Sie `hooks.onHealthCheck(app)` im Bootstrap und geben Sie den öffentlichen Vertrag `AppHealthAnswer` zurück:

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

Benennen Sie die fehlgeschlagene Abhängigkeit oder den betroffenen Stream. Geben Sie den stabilen Fehlercode, den beobachteten Zustand, die Auswirkung auf den Service sowie die nächste sinnvolle Prüfung an. Geben Sie diese Informationen in `checks[].message` zurück; ein privates `details`-Objekt wird nicht als Diagnose-Check weitergeleitet. Der Daemon stellt Anwendungs- und Prozessnamen voran und übermittelt dieselben Meldungen an `omnitron health <app>` sowie an die Anwendungs-Health-Ansicht der Console.

- Prüfen Sie erfolgreiche Arbeit und Aktualität, nicht nur die Konnektivität. Redis kann auf `PING` antworten und gleichzeitig Schreibvorgänge mit OOM ablehnen; ein Collector kann Ereignisse empfangen, ohne eines davon zu committen.
- Berücksichtigen Sie jeden erforderlichen Stream. Fehlende Ergebnisse, veraltete Zyklen und nicht lesbare Antworten dürfen durch eine leere Liste oder einen Standardstatus nicht als gesund gelten.
- Behalten Sie das Fehlerurteil eines Workers bei, wenn Sie ein älteres Health-Format adaptieren. Stufen Sie es nicht hoch, nur weil der Adapter die Ursache nicht identifizieren kann.
- Protokollieren Sie Fehler- und Wiederherstellungsübergänge mit dem strukturierten Logger von Titan. Fügen Sie Ressourcenidentität und Nachweise hinzu, unterdrücken Sie unveränderte gesunde Abfragen und vermeiden Sie Secrets sowie rohe Request-Payloads.
- Stellen Sie den Health-Status erst wieder her, nachdem die erforderliche Arbeit erfolgreich war. Das erneute Verbinden einer Quelle kann ein Datenfenster für mehrere Minuten unvollständig lassen; behalten Sie diese Erklärung bei, bis das Fenster nutzbar ist. Löschen Sie keine Fehlernachweise und erfinden Sie keine fehlenden Daten.

Um bereits abgeschlossene Domänen-Checks ohne erneutes Ausführen der Probes zu einer einzigen `AppHealthAnswer` zusammenzufassen (unter Beibehaltung tolerierter nicht-kritischer Fehler), verwenden Sie `aggregateAppHealth(checks, { running, nonCritical })`, das aus `@omnitron-dev/omnitron/health` exportiert wird.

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

Platzieren Sie Diagnose-Adapter für registrierte Experimente außerhalb unveränderlicher Worker-Artefakte. Überprüfen Sie die gepinnten Artefakte vor und nach der Aktivierung und starten Sie nur den betroffenen Worker neu. Eine betriebliche Wiederherstellung darf nicht stillschweigend eine neue Implementierung unter einer bestehenden Experiment-Identität anlegen.

## Wartung mit demselben Health-Vertrag überwachen {#supervise-maintenance-with-the-same-health-contract}

Deklarieren Sie die Infrastrukturwartung als Ökosystem-Anwendung, wenn sie einen unabhängigen Lebenszyklus benötigt. Verwenden Sie Titan Scheduler für Intervalle, Überlappungsverhinderung und das Herunterfahren. Geben Sie benannte Prüfungen über `onHealthCheck` zurück, damit die CLI und die Console dieselbe Richtlinie, den letzten abgeschlossenen Versuch, die Abhängigkeitskapazität und die Wiederherstellungsaktion melden. Ein Scheduler-Tick allein ist noch kein Beweis dafür, dass die Operation erfolgreich war.

Für eine dauerhafte Stream-Pipeline erfordert eine sichere Bereinigungsrichtlinie sowohl eine Altersgrenze als auch die Bestätigung durch jede Consumer-Gruppe. Prüfen Sie Gruppenpositionen und ausstehende Einträge atomar zusammen mit der Löschung; eine durch eine frühere Beobachtung berechnete Grenze kann bereits veraltet sein. Verweigern Sie die Bereinigung, wenn der erforderliche Journal-Consumer fehlt. Begrenzen Sie die Arbeit pro Zyklus und wiederholen Sie den Vorgang, indem Sie die Grenze nach einer verlorenen Antwort neu berechnen. Setzen Sie eine wiederverwendbare Wartungskomponente standardmäßig in den Beobachtungsmodus; machen Sie das aktive Löschen zu einer expliziten Deployment-Richtlinie.

Die Kapazitätswiederherstellung muss auch dann möglich bleiben, wenn normale Schreibvorgänge abgelehnt werden. Beispielsweise kann ein an `XADD` angehängtes Inline-Stream-Trimming keinen Speicher freigeben, wenn Redis den gesamten Schreibvorgang mit OOM ablehnt. Testen Sie die unabhängige Bereinigung genau unter diesem Fehlerfall sowie mit ausstehenden Einträgen, ungelesenem Rückstau, mehreren Consumern und der Erstellung von Consumern zwischen Beobachtung und Ausführung. Ein Kapazitätsindikator muss das Schreibbudget auslesen und den Fehlerzustand beibehalten, bis wieder nützliche Arbeit ausgeführt wird.

Protokollieren Sie Zustandsübergänge und begrenzte Arbeitszusammenfassungen, nicht jeden erfolgreichen Poll. Zeigen Sie den reinen Beobachtungsmodus und eine blockierte Bereinigung als eingeschränkte Bereitschaft (degraded readiness) zusammen mit dem Grund für die Beibehaltung der Daten an. Halten Sie die Wartung von unveränderlichen Anwendungsartefakten getrennt, wenn eine Änderung der Betriebsrichtlinie die registrierte Implementierung eines Experiments nicht verändern darf. Dokumentieren Sie auch die eigenen Aufbewahrungsgrenzen des Producers; eine Wartungsprüfung kann keine stärkeren Garantien versprechen als die gesamte Pipeline.

## Ein transportunabhängiger Vertrag {#one-transport-independent-contract}

Importieren Sie aus `@omnitron-dev/omnitron/diagnostics` oder in einer eigenständigen Titan-Anwendung aus `@omnitron-dev/titan/diagnostics`.

- `DiagnosticFinding`: stabile `id`, Schweregrad, Titel, Belegdaten und optionale Abhilfemaßnahme.
- `DiagnosticEvent`: ein Befund zuzüglich `eventId`, Zeitstempel, Quelle, Ausgelöst-/Behoben-Zustand sowie optionalen Korrelations-/Ressourcenkennungen.
- `DiagnosticSink.deliver(event)`: gibt eine Empfangsbestätigung für Einreihung/Duplikat zurück oder lehnt ab.
- `describeError`: begrenzte, zyklussichere Formatierung verschachtelter Fehlerursachen, einschließlich `AggregateError` und Datenbanktreibercodes. `describeError(error, 0, sensitiveValues)` schwärzt zudem übergebene Zugangsdatenwerte, bevor Meldungen oder verschachtelte Ursachen gekürzt werden; verwenden Sie dies, wenn ein Subprozessfehler Zugangsdaten als Positionsargumente enthalten kann.
- `sanitizeDiagnostic`: validiert den Vertrag, wendet eine Feld-Allowlist an, schwärzt gängige Formen von Zugangsdaten und begrenzt Text- sowie Belegdaten vor der Zustellung.

Senden Sie ausschließlich operative Fakten. Die Schwärzung von Zugangsdaten ist eine Schutzmaßnahme und keine Erlaubnis, Request-Bodies, personenbezogene Daten, SQL-Literale oder beliebige Metadaten einzuschließen. Rohe Stacktraces, Header und Payload-Objekte werden vom Adapter nicht weitergeleitet.

## Optionaler Titan-Benachrichtigungsadapter {#optional-titan-notification-adapter}

Messenger-spezifische Integrationen sind bewusst getrennt. Die universelle Brücke nutzt einen konfigurierten `titan-notifications`-Transport, dessen Warteschlange, Wiederholungsrichtlinie und DLQ. Sie erstellt keine konkurrierende Zustellungs-Engine und sendet nichts, bevor sie explizit verdrahtet und aufgerufen wird.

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

Registrieren Sie einen Consumer vor der Veröffentlichung. Nachrichten verwenden den Typ `operational.diagnostic` und die Metadaten `schemaVersion: 1`. Der Standardkanal ist `diagnostics.operational`; kritische Ereignisse bzw. Fehlerereignisse fordern dringende bzw. hohe Priorität an. Die Deduplizierung verwendet die Ereignisidentität und den Zustandsübergang mit einem 24-Stunden-Transportfenster. Verwenden Sie bei Wiederholungsversuchen dieselbe Identität wieder. Eine Zustellung außerhalb dieses Fensters kann Duplikate erzeugen, und Empfänger müssen idempotent bleiben. Eine Einreihungsbestätigung bestätigt lediglich den Broker. Consumer-Bestätigung, Wiederholungen und DLQ-Behandlung bestimmen die weitere Zustellung; es wird keine End-to-End-Exactly-Once-Garantie beansprucht.

`DiagnosticDeliveryError` bedeutet, dass kein Consumer vorhanden ist oder eine Veröffentlichung unbestätigt blieb. Ein fehlgeschlagener Stream lehnt das gesamte Fan-out ab, selbst wenn andere Streams es akzeptiert haben. Wiederholen Sie den Versuch mit derselben Ereignisidentität: Bestätigte Streams deduplizieren den Wiederholungsversuch, während fehlgeschlagene Streams ihn annehmen können. Redis-Fehler und ungültige Bestätigungen zählen niemals als Duplikate. Transportursachen werden mit Schwärzung von Zugangsdaten beibehalten, einschließlich eines Fehlerbeobachters, der parallel zur Veröffentlichung fehlschlägt. Dadurch kann ein bestehender dauerhafter Producer seinen ausstehenden Datensatz behalten, bis alle passenden Streams das Ereignis bestätigen.

Explizite Deduplizierungsschlüssel behalten Interpunktionszeichen durch Prozentkodierung bei. Bei einem Upgrade starten Schlüssel, die zuvor durch Ersetzung mit Unterstrichen geändert wurden, ein neues Broker-Deduplizierungsfenster. Die Idempotenz des Consumers muss Wiederholungsversuche abdecken, die diese Deployment-Grenze überschreiten.

## Vorhandene Omnitron-Alert-Outbox anbinden {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` konvertiert die Payload von `monitoring.alertSink` in den gemeinsamen Vertrag. Rufen Sie die Funktion aus der exponierten Methode auf, die als Ihr Alert-Sink konfiguriert ist. Sie bewahrt stabile Identitäten über Wiederholungsversuche hinweg und erzeugt getrennte Ereignisidentitäten für ausgelöste und behobene Alerts.

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

Die Alert-Outbox stellt derzeit kritische Alert-Übergänge an konfigurierte Sinks zu. Dieser Adapter leitet nicht automatisch alle Protokollzeilen oder Runtime-Befunde weiter. Sein Zeitstempel protokolliert den Eingang am Adapter; die ursprüngliche Alert-Identität bleibt für die Korrelation verfügbar. Messenger-Routing, Zugangsdaten, Empfängerrichtlinie und Eskalation liegen in der Verantwortung des Consumers und müssen separat ergänzt werden.

## Checkliste für Fehlerinjektion {#failure-injection-checklist}

Testen Sie verweigerten Zugriff, eine nicht erreichbare Datenbank, einen Rollback-Fehler, einen fehlenden Alert-Consumer, einen abgelehnten Event-Handler sowie die Wiederherstellung nach jedem vorübergehenden Fehler. Prüfen Sie die ursprüngliche Ursache, den Health-Zustand und den Exit-Code und verifizieren Sie anschließend, dass Wiederholungsversuche bereits festgeschriebene Effekte nicht wiederholen. [Migrationsgarantien](migrations.md) beschreiben die Transaktions- und Prüfsummengrenzen, die von allen Framework-Schichten verwendet werden.


## Speichererschöpfung und Ausführungs-Ownership {#storage-exhaustion-and-execution-ownership}

Ein fehlgeschlagener Hintergrund-Schreibvorgang für den Zustand wird sofort erkannt und vom residenten Owner festgehalten. Er wird nicht zu einer unbehandelten Promise Rejection. Owner-Snapshots melden ausstehende Schreibvorgänge, die Anzahl fehlgeschlagener Schreibvorgänge und den aktuellen Persistenzfehler; `execution.state-persistence` stellt denselben Befund im Health-Status von CLI und Console bereit. Ein späterer erfolgreicher **vollständiger** Snapshot oder ein Löschen kann die aktuelle Zustandsdauerhaftigkeit wiederherstellen. Bis dahin lehnt der State-Flush des Owners ab, und ein sauberes Herunterfahren kann nicht zertifiziert werden.

Der Health-Indikator `log-sinks` meldet Fehler von Backend-Zielen und Byte-Lücken. `execution.log-sinks` meldet die entsprechenden Belegdaten des residenten Owners. Gesunde Journale empfangen weiterhin Einträge, wenn ein anderes Ziel voll ist. Erfolgreiche spätere Schreibvorgänge löschen frühere unbestätigte oder verworfene Bytes nicht, und benutzerdefinierter Transportfehlertext wird aus der Health-Antwort ausgeschlossen. Prüfen Sie Sink-Kapazität und aufbewahrte Journale, bevor Sie eine Aussage über historische Vollständigkeit treffen.

Ein Backend-Exit-Code von null allein beweist noch kein beabsichtigtes Herunterfahren der Plattform. Wenn der Owner nicht mehr vorhanden ist, benötigt der Supervisor eine `clean:true`-Quittung, die zu seiner beobachteten Owner-PID und dem aktuellen Host-Boot passt, bevor er sich als gestoppt beendet. Eine unsaubere, fehlende oder veraltete Quittung hält den Guardian mit einem Abgleichgrund blockiert; er startet niemals einen weiteren Owner über noch laufende Anwendungsprozesse hinweg. Wenn die eigene Zustandsdatei des Supervisors nicht geschrieben werden kann, behält sein privater Status diesen Persistenzfehler im Speicher.

Auf verwalteten Mastern mit virtuellen `storageRoots` schützt `ControllerMetricsStorage` die Host-Reserven, indem es PostgreSQL-Metrikschreibvorgänge unterhalb der `1/16`-Reserve-Wasserstandsmarke zurückstellt (während Aufbewahrungsbereinigungen aktiv bleiben) und wiederholte periodische Gauges drosselt (`sampledOut` vs. `droppedSamples`; siehe [Schutz der Reserve auf virtuellen Hosts](./observability.md#virtual-host-reserve-protection)). Vertrauenswürdige Batch-Scheduler, die auf [`openStorageJournal`](./infrastructure.md#trusted-storage-jobs) basieren, lösen `StorageJournalFullError` (`reason: 'limit' | 'storage'`) aus, wenn das Journal-Kontingent oder das Slot-Limit erreicht ist, und gleichen unterbrochene Übermittlungen über `reconcile(id)` ab, ohne neue Reservierungen auszustellen.
