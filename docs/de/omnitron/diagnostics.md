---
id: "de/omnitron/diagnostics"
slug: "/de/docs/omnitron/diagnostics"
title: "Betriebsdiagnose"
description: "Interpretieren Sie einen Diagnosebefund, verfolgen Sie seine Nachweise nach und überprüfen Sie die Wiederherstellung in der CLI oder Console."
locale: "de"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "c04f0109ec46f076"
---

# Betriebsdiagnose {#operational-diagnostics}

Eine Diagnose muss angeben, was fehlgeschlagen ist, was beobachtet wurde und was
den Dienst wiederherstellen kann. Omnitron verwendet denselben Befundvertrag in
Befehlen, im Runtime-Integritätsstatus und in Benachrichtigungsadaptern. Eine
Erfassung bedeutet noch keine Wiederherstellung, und die Annahme durch einen Broker
bedeutet nicht, dass eine Person eine Nachricht erhalten hat.

`doctor` prüft das vollständige interne Datenbankschema, einschließlich der
Tabelle `metrics_samples` von Titan. Der reguläre Test-Typecheck überprüft, ob die
Liste der erforderlichen Tabellen sowohl geerbte Modultabellen als auch die eigenen
Tabellen von Omnitron abdeckt. Eine fehlende Metriktabelle ist ein Datenbankbefund
und kein intaktes leeres Diagramm.

## Einen Fehler untersuchen {#investigate-a-failure}

```bash
omnitron --json health
omnitron --json doctor
omnitron logs omnitron -n 100
omnitron inspect project/stack/application
omnitron migrate status --daemon
```

Die Node-Diagnose der Console zeigt dieselben Integritätsindikatoren wie die CLI. Der
Indikator `runtime-diagnostics` behält ungelöste Runtime-Fehler bei. Klappen Sie
**Nachweise und Wiederherstellung** auf, um Ursachen, Auftrittshäufigkeiten und
nächste Schritte anzuzeigen; der Log-Link behält den ausgewählten Node bei. Ein
Wechsel des Nodes löscht die Messwerte des vorherigen Nodes sofort. Der Dialog zeigt
einen Ladezustand an, bis der ausgewählte Node antwortet, und eine ältere Anfrage kann
eine neuere Prüfung nicht überschreiben.

| Fehlergrenze | Nachweise und Reaktion |
| --- | --- |
| Anwendungsprozess | Titan klassifiziert Betriebsfehler und steuert das Herunterfahren; Omnitron überwacht den Prozessstatus und erfasst Logs |
| Daemon-Prozess | Unbehandelte Rejections, nicht abgefangene Ausnahmen und Startfehler erzeugen strukturierte, bereinigte Diagnosen |
| Geplante Aufgaben | Sitzungsbereinigung, Metriken, Alarmauswertung, Flotten-Heartbeat, Log-Rotation und Replikation behalten den Fehlerzustand bis zu einem erfolgreichen Durchlauf bei |
| Startabhängigkeiten | Fehlgeschlagene Migrationen, fehlende Scheduler-Registrierung, Telemetrie, Traces und Leader Election bleiben im Integritätsstatus sichtbar |
| Datenbank | Abfrageablehnungen, verschachtelte Ursachen, Treibercodes, Transaktions-/Rollback-Fehler und Migrationsintegrität bleiben unterscheidbar |
| Event-Observer | Asynchrone reguläre und Wildcard-Fehler erreichen den Aufrufer; Fehler bei Observers im Benachrichtigungslebenszyklus beeinträchtigen den Integritätsstatus, ohne bereits zugestellte Nachrichten erneut zu senden |
| Alarmzustellung | Die vorhandene Alarm-Outbox behält ausstehende Zustandsübergänge bei und protokolliert Zustellungsfehler, einschließlich fehlender Consumer |
| Benachrichtigungstransport | Der Diagnoseadapter unterscheidet zwischen eingereiht, dupliziert, nicht verfügbarem Consumer und fehlgeschlagener Veröffentlichung |

Der Runtime-Integritätsstatus ist eine begrenzte Projektion dieses Daemon-Prozesses
und kein zweiter persistenter Event-Store. Er speichert höchstens 100 aktive
Diagnosecodes und zählt Wiederholungen. Das Daemon-Log bildet die persistente
Aufzeichnung. Verdrängte Einträge werden als verlorene Projektionsabdeckung gemeldet;
ein Neustart löscht den prozesslokalen Zustand, nicht jedoch das Log.
Unbehandelte Fehler werden nicht automatisch als wiederhergestellt eingestuft.
Periodische Jobs löschen ihren eigenen Befund erst nach der nächsten erfolgreichen
Ausführung.

Die Notfall-stderr-Grenze verwendet native synchrone Schreibvorgänge. Ein voller
Datenträger, eine geschlossene Pipe oder ein nicht beschreibbarer Deskriptor können
keinen unbehandelten Stream-Fehler auslösen und den Eigentümer beenden, während
dieser einen anderen Fehler meldet. Fehlgeschlagene Schreibvorgänge behalten ihre
Anzahl, den letzten Fehler und den Zeitstempel im Integritätsstatus von
`runtime-diagnostics` bei, selbst nachdem der ursprüngliche Befund behoben wurde.
Diese Einträge verbleiben im begrenzten Arbeitsspeicher; bei nicht verfügbarem
Speicher werden sie nicht dauerhaft aufgezeichnet. Der nächste erfolgreiche
Ausgabeversuch löscht den aktuellen Ausgabefehler, während der Fehlerzähler erhalten
bleibt. Der Integritätsstatus der Titan-Logger-Sink und das dauerhafte Log-Journal
melden ihre eigenen asynchronen Fehler und Commit-Bestätigungen; die Annahme eines
Log-Aufrufs beweist noch keine Persistenz.

Der Prozessmonitor beobachtet Ausnahmen, ohne die Shutdown-Richtlinie von Titan
zu ersetzen. Eine schwerwiegende Ausnahme wird durch das Protokollieren nicht
ungefährlich. Ein intakter Status beweist zudem nicht die fachliche Korrektheit
der Anwendung: Registrieren Sie domänenspezifische Integritätsprüfungen und
überwachen Sie deren Abdeckung. Ältere Daemons ohne den Runtime-Indikator erscheinen
in `doctor` als ungeprüfte Abdeckung.

## Ein laufender Host mit ausgefallenem Datenträger {#host-storage-health}

*Verfügbar ab Omnitron 0.4.15.*

Ein Server kann Anfragen weiter beantworten, nachdem eine Seite einer Spiegelung aus zwei Datenträgern ausgefallen ist. Der verbleibende Datenträger bedient Lese- und Schreibvorgänge, aber ein weiterer Ausfall kann das Array offline nehmen. Ein Diagramm über den freien Speicherplatz oder eine erfolgreiche Anwendungs-Integritätsprüfung kann Ihnen nicht sagen, wie viele Kopien der Daten noch vorhanden sind.

Jeder Linux-Daemon liest im Überwachungsintervall sein eigenes Kernel-Speicherinventar aus. Die integrierte Regel **Linux-Speicher beeinträchtigt** öffnet beim ersten bestätigten Fehler einen kritischen Alarm. Bei einem RAID1-Spiegel können diese drei Beobachtungen im selben Vorfall auftreten.

| Kernel-Beobachtung | Interpretation für den Betrieb |
| --- | --- |
| `md0` meldet `degraded=1` und eines von zwei Mitgliedern synchron | Der Spiegel hat seine Redundanz verloren. |
| `nvme1` meldet `state=dead` | Linux kann diesen Controller nicht mehr verwenden. |
| `nvme1n1` meldet `sectors=0` | Der Namespace stellt derzeit keine nutzbare Kapazität bereit. |

Öffnen Sie **Alarme**, um den meldenden Node zu identifizieren. Mit System-Lesezugriff führt Sie **Speicher untersuchen** direkt zum Tab **Speicher** dieses Hosts. Verwenden Sie `omnitron --json system --node <node-id>`, um dieselben Daten über das authentifizierte Mesh abzurufen. Ein Kernel-Fehler identifiziert die betroffenen Geräte. Ein Hardwaretechniker kann diese Beobachtungen nutzen, um ein ausgefallenes Laufwerk von Problemen mit dem Steckplatz, dem Controller oder der Stromversorgung zu unterscheiden.

Wiederholte Messungen aktualisieren denselben Vorfall. Ein getrennter Node, ein nicht lesbares Gerät oder ein sich noch im Rebuild befindender Spiegel können keine Wiederherstellung bestätigen. Sobald der Daemon die Wiederherstellung der betroffenen Geräte oder der zugehörigen Spiegel beobachtet, zeichnet er einen Übergang auf „Behoben“ auf. Der ursprüngliche Daemon stellt kritische Übergänge über seine konfigurierte Alarm-Sink zu. Der Controller zeigt den Vorfall an, sobald der Node synchronisiert. Aktualisieren Sie zuerst den Controller und anschließend die überwachten Nodes. Ältere Daemons können zwar den freien Speicherplatz melden, jedoch ohne den Hardwarezustand zu berichten.

## Prozess, Integrität und Startvoraussetzungen {#process-health-and-start-prerequisites}

`stack list`, `stack status` und die Console zeigen den Prozesslebenszyklus getrennt
von der Anwendungsintegrität an. **Läuft** bedeutet, dass die erwarteten Prozesse
online beobachtet wurden; es beweist nicht, dass ihre fachlichen Prüfungen bestanden
wurden. **Intakt**, **Integritätswarnung**, **Fehlerhaft** und **Integrität unbekannt**
beschreiben diese Prüfungen. Eine absichtlich gestoppte Anwendung hat den
Integritätsstatus **Nicht aktiv**, anstatt eines erfundenen Probe-Fehlers.

Die Stack-Detailansicht bewahrt die Zuordnung zu Anwendung, physischem Node sowie
fehlgeschlagenen oder mit Warnung versehenen Prüfungen. Eine intakte Replik kann keine
unbeobachtete Replik auf einem anderen Node verbergen. Fehlende Messwerte und
fehlgeschlagene Lesevorgänge von Owner/Node bleiben unbekannt. Gleichzeitige lokale
Stack-Leser teilen sich eine Owner-Beobachtung, und ein während dieses Lesevorgangs
ersetzter Prozess kann nicht den Integritätsstatus des vorherigen Prozesses erben.
CLI und Console verwenden denselben Messwert über `stackHealthReading` und `healthLabel`
aus `@omnitron-dev/omnitron/stack-reading`.

```typescript
import { stackHealthReading, healthLabel } from '@omnitron-dev/omnitron/stack-reading';

type StackHealthInput = Parameters<typeof stackHealthReading>[0];

export function formatStackHealth(observation?: StackHealthInput) {
  const reading = stackHealthReading(observation);
  return `${healthLabel(reading.status)}: ${reading.detail}`;
}
```

**Startvoraussetzungen** (`stack diagnose`) ist ein separates, schreibgeschütztes
Preflight-Verfahren: Es erläutert, was ein Start erfordern oder ändern würde. Es
startet keine Anwendungen und kann nicht den Integritätsstatus eines zukünftigen
Starts feststellen.

## Eigentum an der Stack-Infrastruktur {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` und die Stack-Diagnose der Console
prüfen die Bereitstellungsautorität, bevor abgeleitete Dienste überprüft werden. Bei
der Infrastruktureigentümerschaft `controller` und `external` erläutert
**Infrastruktureigentum**, wer für Bereitstellung/Migrationen verantwortlich ist, und
**Anwendungsverbindungen** bleibt **unbekannt**, bis Endpunkterreichbarkeit,
Anmeldeinformationen und Schema tatsächlich geprüft wurden. Der Node erstellt keine
Ersatzdatenbanken oder -container, um diesen Messwert grün erscheinen zu lassen.
Widersprüchliche Infrastrukturdeklarationen oder eine fehlende Controller-Quellbindung
blockieren die Diagnose mit einem Konfigurationsgrund. Siehe
[Infrastruktureigentum](./infrastructure.md#infrastructure-ownership).

## RPC-Verbindung und Replikation {#rpc-connection-and-replication}

Führen Sie `omnitron node check <id>` aus oder öffnen Sie **Nodes → Diagnose**. Beide
verwenden denselben Verbindungsmesswert. Eine laufende Anwendung, ein per SSH
erreichbarer Rechner und eine funktionierende authentifizierte RPC-Sitzung sind
getrennte Beobachtungen.

Stack- und Release-Ansichten melden **Inventar erfasst** oder **Inventar nicht verfügbar**.
Letzteres bedeutet, dass der Controller die Anwendungseigentümerschaft nicht lesen konnte;
es beweist nicht, dass der Host oder der Transport offline ist. Die Topologie behält
diesen Node als **unbekannt** bei, und `stack status` meldet sein Inventar als
**unbeobachtet**. Nutzen Sie die Node-Diagnose, um einen Verbindungsfehler von einem
nicht verfügbaren Prozess-Owner zu unterscheiden; die Replikation kann aktiv bleiben,
während das Anwendungsinventar nicht verfügbar ist.

| Beobachtung | Bedeutung und nächster Schritt |
| --- | --- |
| Direkt / über SSH verbunden | Aktueller RPC-Heartbeat und verifizierte Dienst-Zugangsdaten; prüfen Sie die Replikation separat |
| Öffnet / authentifiziert | Der Verbindungsaufbau läuft |
| Getrennt / erneuter Versuch | Lesen Sie den Transportfehler, den Bereinigungsfehler, den Zeitpunkt des nächsten Versuchs und die Versuchsnummer aus |
| Veralteter Heartbeat | Die aktuelle Erreichbarkeit ist unbekannt; ein alter erfolgreicher Ping entspricht keinem aktuellen Integritätsstatus |
| Holt auf | Die Zustellung ist aktiv, aber der älteste ausstehende Eintrag ist mindestens 60 Sekunden alt |
| Zustellung aktiv, Alter nicht verfügbar | Ein älterer Node meldet Bestätigungen, kann aber das Warteschlangenalter nicht nachweisen; führen Sie ein Upgrade durch, um die Verzögerung zu überprüfen |
| Replikation im Rückstand | Einträge warten, und seit 60 Sekunden ist keine Bestätigung eingetroffen |
| Replikation fehlerhaft | Prüfen Sie den gemeldeten Lese-, Aufnahme- oder Bestätigungsfehler; eingereihte Einträge bleiben ausstehend |
| Replikation unbekannt | Es liegt weder eine aktuelle authentifizierte Verbindung noch ein aktueller Replikationsmesswert vor |

Der Master ruft normalerweise alle 15 Sekunden ab. **Synchronisiert** bedeutet eine
leere Warteschlange. **Hält Schritt** erfordert sowohl eine aktuelle Bestätigung als
auch einen ältesten ausstehenden Eintrag unter 60 Sekunden. Eine frische Bestätigung
allein reicht als Nachweis nicht aus: Ein großer älterer Rückstau kann weiterhin
aufholen. Ältere Nodes ohne Nachweis des Warteschlangenalters zeigen **Zustellung aktiv,
Warteschlangenalter nicht verfügbar** anstelle eines grünen Synchronisationsstatus an.
Die Diagnosedetails enthalten `oldestPendingAgeMs`, das node-lokale `lastSyncAgeMs`
(um Zeitversatz zu vermeiden) sowie `deliveryRatePerSecond` über ein gleitendes
60-Sekunden-Fenster einschließlich Leerlaufzeit. Nur neu bestätigte Zeilen tragen dazu
bei; doppelte Bestätigungen aktualisieren den Fortschritt nicht. Datenbank-Lesefehler
werden als nicht verfügbar weitergegeben, niemals als leere Warteschlange. Das
veraltete Feld `connected` des Slaves repräsentiert seinen optionalen Push-Kanal und
ist kein Nachweis für eine master-gesteuerte Replikation. Eine fehlgeschlagene
Statusanfrage wird als **nicht verfügbar** samt Begründung angezeigt.

Das optionale Telemetrie-Relay verfügt über eine eigene explizite Beobachtung, die
von CLI und Console über `relayReading(data)` aus `@omnitron-dev/omnitron/relay-reading`
identisch interpretiert wird. Ein Controller, der einen lokalen Datenbank-Aggregator
verwendet, meldet **lokale Datenbank**, ohne dass ein Remote-Transport erforderlich ist.
Ein gestopptes Relay, ein fehlendes Ziel, ein Transportfehler oder verworfene Einträge
bleiben sichtbar. Worker melden **nicht zutreffend**, da ihre Logs und Metriken die
dauerhafte Replikations-Outbox nutzen; prüfen Sie deren Bestätigungsnachweise oben.
Dies ist eine explizite Node-Antwort, niemals eine Schlussfolgerung aus einer
Fehlermeldung wegen eines fehlenden Dienstes. Ältere Nodes ohne diesen Vertrag, eine
fehlgeschlagene Authentifizierung und fehlgeschlagene Lesevorgänge bleiben mit
Begründung **nicht verfügbar**, ohne erfundene Null-Verlust-Zähler.

```typescript
import { relayReading } from '@omnitron-dev/omnitron/relay-reading';

type NodeRelayStats = Parameters<typeof relayReading>[0];

export function summarizeRelay(stats: NodeRelayStats) {
  const view = relayReading(stats);
  return `[${view.state}] ${view.label} — ${view.detail}`;
}
```

Netron-Verbindungsabbrüche und Heartbeat-Fehler lösen einen erneuten Verbindungsaufbau
mit einem Backoff von 5 Sekunden bis 2 Minuten aus. Die Bereinigung von Peer und
SSH-Tunnel läuft unabhängig und hat eine kombinierte Frist von fünf Sekunden, sodass
ein hängender Schließvorgang erneute Versuche nicht deaktivieren kann. Eine
Ersatzverbindung authentifiziert sich erneut. `authenticated` wird erst dann wahr,
nachdem dieser Peer die Dienst-Zugangsdaten akzeptiert hat, und wird beim Trennen
zurückgesetzt. Antworten des alten Peers können dessen Zustand nicht überschreiben oder
neue Aufgaben bestätigen. RPC-Operationen werden nicht implizit wiederholt; nur
explizit wiederholbare, idempotente Operationen entscheiden sich für einen erneuten Versuch.

`OmnitronNodes.getMeshStatus()` enthält `lastHeartbeat`, `lastError`,
`reconnectAt`, `reconnectAttempt`, `cleanupError`, `syncStatus`, `syncStatusAt`,
`lastSyncStatusError`, `lastPullError` und `lastPullAt`. Diese Zeitstempel beschreiben
Beobachtungen, keine Garantien zwischen Abfragen. Die Console aktualisiert einen
geöffneten Diagnosedialog alle fünf Sekunden und pausiert Anfragen, solange er
ausgeblendet oder ausgelastet ist.

## Klassische Services und abgeschlossene Arbeit {#classic-services-and-completed-work}

Anwendungen, die über `script` gestartet werden, deklarieren `readiness` in ihrem Ecosystem-Eintrag. Ohne diese Angabe bleiben sie mit `readiness_not_configured` im Status `degraded`: `online` allein begründet noch keine Readiness. Native Bootstrap-Anwendungen verwenden `hooks.onHealthCheck`; optionale HTTP-Probes können dieses Ergebnis ergänzen.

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

Eine HTTP-Probe erfordert den erwarteten Statuscode (standardmäßig 200), lehnt Weiterleitungen ab und prüft optional auf exakte JSON-Felder auf oberster Ebene. Dies überprüft einen deklarierten Vertrag, nicht alle Geschäftsoperationen. Verwenden Sie `/` ohne `expect` für ein Frontend; verwenden Sie Domänenfelder für einen Service. Antworten sind auf 64 KiB begrenzt; Diagnosen enthalten niemals Response-Bodies oder URL-Query-Strings. Zugangsdaten in URLs werden abgelehnt.

Deklarieren Sie für einen klassischen Background-Worker eine einzelne `heartbeat`-Probe:

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

Melden Sie den Status **nach tatsächlich abgeschlossener Arbeit**, nicht über einen Timer unabhängig von dieser Arbeit:

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

Fehler sollten `unhealthy` zusammen mit benannten fehlgeschlagenen Checks und einem Hinweis zur Wiederherstellung veröffentlichen. Ein anfänglicher `degraded`-Bericht kann erläutern, dass der erste Zyklus noch aussteht. Warten Sie jeden Schreibvorgang ab; der Helper ersetzt atomar eine Datei mit Modus 0600. Außerhalb des Supervisors ist dies ein No-op, wenn kein Berichtspfad konfiguriert ist. Es gibt keinen automatischen Healthy-Heartbeat. Legen Sie das Aktualitätslimit so fest, dass die tatsächliche Arbeit zuzüglich des normalen Leerlaufintervalls abgedeckt ist; ein fehlender, veralteter, fehlerhafter oder in der Zukunft liegender Bericht führt zum Fehlschlagen der Readiness.

Omnitron übergibt `OMNITRON_HEALTH_FILE` (aufgelöst relativ zum `cwd` der Anwendung) sowie eine frische `OMNITRON_RUN_ID` an jeden klassischen Start. Wrapper müssen diese Variablen vererben. Ein Bericht aus einem früheren Start wird abgelehnt. Andere Programmiersprachen können denselben UTF-8-JSON-Vertrag atomar veröffentlichen:

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` ist die Unix-Zeit in Millisekunden bei Abschluss; verwenden Sie die tatsächliche Zeit, nicht diesen Beispielwert. Berichte akzeptieren 1–32 benannte Checks und maximal 64 KiB. Symlinks und Spezialdateien werden abgelehnt. Ein Gesamtfehler lässt sich nicht durch erfolgreiche Einzelchecks verbergen. Bootstrap-Worker verwenden den Health-Hook von Titan anstelle von Heartbeat-Dateien.

Messungen werden bedarfsgesteuert durch Health-Reader ausgelöst. Gleichzeitige Lesevorgänge teilen sich eine Probe; Ergebnisse werden für `intervalMs` (standardmäßig 5 Sekunden) zwischengespeichert. Eine geänderte Konfiguration oder ein Neustart invalidiert diesen Cache. Zustandsübergänge erzeugen Daemon-Log-Events vom Typ `application.readiness.changed`. Der CLI-Befehl `health`, deklarierte `health-check`-Probes und die Console nutzen dieselben Messungen. Starten Sie nach dem Hinzufügen einer Heartbeat-Deklaration den zugehörigen Worker neu, damit er die Channel-Variablen erhält.

### Unveränderliche Releases {#immutable-releases}

Betreiber können HTTP-Readiness hinzufügen, ohne ein installiertes Release zu bearbeiten. In der Datei `~/.omnitron/config.json` des Nodes ordnet `applicationReadiness` exakte qualifizierte App-Namen demselben Probe-Vertrag zu. Zum Beispiel:

```json
{
  "applicationReadiness": {
    "project/production/service": {
      "probes": [{ "name": "service HTTP", "type": "http", "url": "http://127.0.0.1:4720/health", "expect": { "status": "ok" } }]
    }
  }
}
```

Fügen Sie dieses Feld in die bestehende Daemon-Konfiguration ein; ersetzen Sie keine anderen Einstellungen. Ein kontrollierter Daemon-Neustart aktiviert es. Platzhalter (Wildcards) und das Injizieren von Heartbeats werden abgelehnt. Dies dient als Fallback, wenn die Anwendung keine Readiness-Deklaration besitzt; eine anwendungseigene Deklaration hat Vorrang. Native Domänen-Health bleibt stets erhalten. Ein neues Anwendungs-Release sollte seinen eigenen Vertrag deklarieren, sodass dieser Betreiber-Fallback im Rahmen des regulären Rollouts entfernt werden kann.

## Container-Status und Stack-Intent {#container-state-and-stack-intent}

Der Docker-Indikator liest Docker und die lokale Stack-Registry aus. Container eines aktivierten oder laufenden lokalen Stacks sind erforderlich: Fehlende oder gestoppte Container führen zum Fehlschlagen der Health-Prüfung. Healthchecks im Status Unhealthy oder Starting bleiben sichtbar. Ein sauber gestoppter Container eines bekannten deaktivierten lokalen Stacks wird als absichtlich inaktiv gemeldet; sein alter fehlgeschlagener Healthcheck wird nicht als aktueller Fehler gewertet. Dabei werden niemals Container gestartet, gelöscht oder neu erstellt. Ein gestoppter Container, der im **aktuellen Reconciler-Inventar** seines aktiven Stacks nicht mehr enthalten ist, wird als ausgemustert (retired) gemeldet. Ein übereinstimmender Stack-Name allein kann die Ausmusterung nicht belegen. Ein ausgemusterter Container, der noch läuft, bleibt eine Warnung, und fehlende erforderliche Container schlagen weiterhin fehl.

Eine unbekannte Zugehörigkeit ist eine Warnung, kein Beleg dafür, dass ein Container überflüssig ist. Nicht geladene Konfigurationen, nicht registrierte Stacks und fehlgeschlagene Lesevorgänge des Soll-Zustands bleiben explizit sichtbar. Prüfen Sie die Projektkonfiguration, den Stack-Start und die Container-Logs, bevor Sie den Intent ändern. Ist Docker nicht verfügbar, schlägt der Indikator selbst dann fehl, wenn ein zwischengespeicherter Reconciler-Status Readiness gemeldet hatte. Alle gleichzeitig auftretenden Fehlerursachen bleiben erhalten.

## Domänen-Readiness {#domain-readiness}

Prozessstatus und Readiness beantworten unterschiedliche Fragen. `online` bedeutet, dass der überwachte Prozess läuft. Ein Worker mit funktionierender Event Loop kann dennoch unfähig sein, Daten zu persistieren oder seine Geschäftsoperation abzuschließen.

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

Benennen Sie die fehlgeschlagene Abhängigkeit oder den betroffenen Stream. Geben Sie den stabilen Fehlercode, den beobachteten Zustand, die Auswirkung auf den Service sowie die nächste sinnvolle Prüfung an. Liefern Sie diese Angaben in `checks[].message` zurück; ein privates `details`-Objekt wird nicht als Diagnose-Check weitergeleitet. Der Daemon stellt Anwendungs- und Prozessnamen voran und überträgt dieselben Meldungen an `omnitron health <app>` sowie an die Anwendungs-Health-Ansicht der Console.

- Prüfen Sie erfolgreiche Arbeit und Aktualität, nicht allein die Konnektivität. Redis kann auf `PING` antworten, während es Schreibvorgänge mit OOM ablehnt; ein Collector kann Events empfangen, ohne eines davon zu persistieren.
- Berücksichtigen Sie jeden erforderlichen Stream. Fehlende Ergebnisse, veraltete Zyklen und unlesbare Antworten dürfen nicht durch eine leere Liste oder einen Standardstatus als healthy gewertet werden.
- Bewahren Sie das Fehlerurteil eines Workers, wenn Sie ein älteres Health-Format adaptieren. Stufen Sie es nicht hoch, nur weil der Adapter die Ursache nicht identifizieren kann.
- Protokollieren Sie Fehler- und Wiederherstellungsübergänge mit dem strukturierten Logger von Titan. Geben Sie Ressourcenidentität und Belege an, unterdrücken Sie unveränderte Healthy-Abfragen und vermeiden Sie Secrets sowie rohe Request-Payloads.
- Stellen Sie den Healthy-Status erst wieder her, nachdem die erforderliche Arbeit erfolgreich war. Das erneute Verbinden einer Quelle kann ein Datenfenster mehrere Minuten lang unvollständig lassen; behalten Sie diese Erklärung bei, bis das Fenster nutzbar ist. Löschen Sie keine Fehlerbelege und erfinden Sie keine fehlenden Daten.

Um erforderliche PostgreSQL-Tabellen, -Spalten und -Fremdschlüssel beim Start zu prüfen, ohne die Omnitron-Daemon-Runtime einzubinden, importieren Sie den eigenständigen Schema-Checker aus `@omnitron-dev/omnitron/readiness` (re-exportiert aus `@omnitron-dev/titan-database/readiness`):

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

Platzieren Sie bei registrierten Experimenten Diagnose-Adapter außerhalb unveränderlicher Worker-Artefakte. Verifizieren Sie die gepinnten Artefakte vor und nach der Aktivierung und starten Sie nur den betroffenen Worker neu. Eine betriebliche Wiederherstellung darf nicht stillschweigend eine neue Implementierung unter einer bestehenden Experiment-Identität erzeugen.

## Wartung mit demselben Health-Vertrag überwachen {#supervise-maintenance-with-the-same-health-contract}

Deklarieren Sie Infrastrukturwartung als Ecosystem-Anwendung, wenn sie einen unabhängigen Lebenszyklus benötigt. Nutzen Sie den Titan Scheduler für Intervalle, Überlappungsschutz und geordnetes Herunterfahren. Geben Sie benannte Checks über `onHealthCheck` zurück, sodass CLI und Console dieselbe Richtlinie, den letzten abgeschlossenen Versuch, die Kapazität der Abhängigkeiten und die Wiederherstellungsmaßnahme melden. Ein Scheduler-Tick allein ist kein Nachweis dafür, dass die Operation erfolgreich war.

Bei einer dauerhaften Stream-Pipeline erfordert eine sichere Bereinigungsrichtlinie sowohl eine Altersgrenze als auch die Bestätigung durch jede Consumer-Group. Prüfen Sie Group-Positionen und ausstehende Einträge atomar zusammen mit der Löschung; eine aus einer vorherigen Beobachtung berechnete Grenze kann bereits veraltet sein. Verweigern Sie die Bereinigung, wenn der erforderliche Journal-Consumer fehlt. Begrenzen Sie den Arbeitsumfang pro Zyklus und berechnen Sie bei einem Wiederholungsversuch nach verlorener Antwort die Grenze neu. Setzen Sie eine wiederverwendbare Wartungskomponente standardmäßig auf den Beobachtungsmodus; machen Sie aktives Löschen zu einer expliziten Deployment-Richtlinie.

Eine Kapazitätswiederherstellung muss auch dann möglich bleiben, wenn reguläre Schreibvorgänge abgelehnt werden. Beispielsweise kann an `XADD` gekoppeltes Inline-Stream-Trimming keinen Speicher freigeben, wenn Redis den gesamten Schreibvorgang mit OOM ablehnt. Testen Sie die unabhängige Bereinigung genau unter diesem realen Fehler sowie bei ausstehenden Einträgen, ungelesenem Rückstau, mehreren Consumern und der Erstellung von Consumern zwischen Beobachtung und Ausführung. Ein Kapazitätsindikator muss das Schreibbudget auslesen und den Fehler so lange beibehalten, bis wieder nutzbare Arbeit stattfindet.

Protokollieren Sie Zustandsübergänge und begrenzte Arbeitszusammenfassungen, nicht jede erfolgreiche Abfrage. Stellen Sie den reinen Beobachtungsmodus und eine blockierte Bereinigung als Degraded-Readiness dar, einschließlich des Grundes für die Beibehaltung der Daten. Trennen Sie die Wartung von unveränderlichen Anwendungsartefakten, wenn eine Änderung der Betriebsrichtlinie die registrierte Implementierung eines Experiments nicht verändern darf. Dokumentieren Sie auch die eigenen Aufbewahrungsgrenzen des Producers; eine Wartungssicherung kann keine stärkeren Garantien zusichern als die gesamte Pipeline.

## Ein transportunabhängiger Vertrag {#one-transport-independent-contract}

Importieren Sie aus `@omnitron-dev/omnitron/diagnostics` oder in einer eigenständigen Titan-Anwendung aus `@omnitron-dev/titan/diagnostics`.

- `DiagnosticFinding`: stabile `id`, Schweregrad, Titel, Belege und optionaler Behebungshinweis.
- `DiagnosticEvent`: ein Finding zuzüglich `eventId`, Zeitstempel, Quelle, Ausgelöst-/Behoben-Status sowie optionaler Korrelations- und Ressourcenkennungen.
- `DiagnosticSink.deliver(event)`: gibt eine Empfangsbestätigung für Warteschlange/Duplikat zurück oder lehnt mit Fehler ab.
- `describeError`: begrenzte, zyklussichere Formatierung verschachtelter Fehlerursachen einschließlich `AggregateError` und Datenbanktreiber-Codes. `describeError(error, 0, sensitiveValues)` schwärzt zudem übergebene Zugangsdaten, bevor Meldungen oder verschachtelte Ursachen gekürzt werden; nutzen Sie dies, wenn ein Subprozessfehler Zugangsdaten als Positionsargumente enthalten kann.
- `sanitizeDiagnostic`: validiert den Vertrag, prüft Felder gegen eine Allowlist, schwärzt gängige Zugangsdatenformen und begrenzt Text sowie Belege vor der Zustellung.

Senden Sie ausschließlich betriebliche Fakten. Die Schwärzung von Zugangsdaten ist eine Schutzmaßnahme, keine Erlaubnis, Request-Bodies, personenbezogene Daten, SQL-Literale oder beliebige Metadaten einzuschließen. Rohe Stack-Traces, Header und Payload-Objekte werden vom Adapter nicht weitergeleitet.

## Optionaler Titan-Benachrichtigungsadapter {#optional-titan-notification-adapter}

Messenger-spezifische Integrationen sind bewusst getrennt. Die universelle Bridge nutzt einen konfigurierten `titan-notifications`-Transport, dessen Warteschlange, Wiederholungsrichtlinie und DLQ. Sie erzeugt keine konkurrierende Zustell-Engine und sendet nichts, bis sie explizit eingebunden und aufgerufen wird.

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

Registrieren Sie einen Consumer vor dem Veröffentlichen. Nachrichten verwenden den Typ `operational.diagnostic` und die Metadaten `schemaVersion: 1`. Der Standard-Channel ist `diagnostics.operational`; Events der Stufen Critical/Error fordern die Priorität Urgent/High an. Die Deduplizierung nutzt die Event-Identität und den Zustandsübergang mit einem 24-Stunden-Transportfenster. Verwenden Sie über Wiederholungsversuche hinweg dieselbe Identität wieder. Eine Zustellung außerhalb dieses Fensters kann zu Duplikaten führen, daher müssen Empfänger idempotent bleiben. Eine Warteschlangen-Quittung bestätigt lediglich den Empfang durch den Broker. Consumer-Bestätigung, Wiederholungsversuche und DLQ-Verarbeitung bestimmen die weitere Zustellung; eine Ende-zu-Ende-Exactly-once-Garantie wird nicht zugesichert.

`DiagnosticDeliveryError` bedeutet, dass kein Consumer vorhanden ist oder eine Veröffentlichung unbestätigt blieb. Ein fehlgeschlagener Stream lehnt den gesamten Fan-out ab, selbst wenn andere Streams ihn akzeptiert haben. Wiederholen Sie den Versuch mit derselben Event-Identität: Bestätigte Streams deduplizieren den Wiederholungsversuch, während fehlgeschlagene Streams ihn annehmen können. Redis-Fehler und ungültige Bestätigungen zählen niemals als Duplikate. Transportursachen bleiben mit geschwärzten Zugangsdaten erhalten, einschließlich eines Error-Observers, der zeitgleich mit der Veröffentlichung fehlschlägt. Dadurch kann ein bestehender dauerhafter Producer seinen ausstehenden Datensatz behalten, bis alle passenden Streams das Event bestätigen.

Explizite Deduplizierungsschlüssel bewahren Satzzeichen durch Percent-Encoding. Bei einem Upgrade starten Schlüssel, die zuvor durch Unterstrich-Ersetzung verändert wurden, ein neues Broker-Deduplizierungsfenster. Die Idempotenz des Consumers muss Wiederholungsversuche abdecken, die diese Deployment-Grenze überschreiten.

## Bestehende Omnitron-Alert-Outbox anbinden {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` konvertiert die Payload von `monitoring.alertSink` in den gemeinsamen Vertrag. Rufen Sie die Funktion aus der exponierten Methode auf, die als Ihre Alert-Sink konfiguriert ist. Sie bewahrt stabile Identitäten über Wiederholungsversuche hinweg und erzeugt getrennte Event-Identitäten für ausgelöste und behobene Zustände.

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

Die Alert-Outbox stellt derzeit kritische Alert-Übergänge an konfigurierte Sinks zu. Dieser Adapter leitet nicht automatisch alle Logzeilen oder Runtime-Findings weiter. Sein Zeitstempel erfasst den Eingang am Adapter; die ursprüngliche Alert-Identität bleibt für die Korrelation verfügbar. Messenger-Routing, Zugangsdaten, Empfängerrichtlinien und Eskalation liegen in der Verantwortung des Consumers und müssen separat ergänzt werden.

## Checkliste für Failure-Injection {#failure-injection-checklist}

Testen Sie verweigerten Zugriff, eine nicht erreichbare Datenbank, ein fehlgeschlagenes Rollback, einen fehlenden Alert-Consumer, einen abgelehnten Event-Handler sowie die Wiederherstellung nach jedem transienten Fehler. Prüfen Sie die ursprüngliche Ursache, den Health-Status und den Exit-Code und stellen Sie anschließend sicher, dass Wiederholungsversuche (Retries) bereits festgeschriebene Effekte nicht erneut ausführen. Die [Migrationsgarantien](migrations.md) beschreiben die Transaktions- und Prüfsummengrenzen, die von allen Framework-Schichten verwendet werden.


## Speichererschöpfung und Execution-Ownership {#storage-exhaustion-and-execution-ownership}

Ein fehlgeschlagener Zustands-Schreibvorgang im Hintergrund wird sofort erkannt und vom residenten Owner festgehalten. Er wird nicht zu einer unbehandelten Promise-Rejection. Owner-Snapshots melden ausstehende Schreibvorgänge, die Anzahl fehlgeschlagener Schreibvorgänge sowie den aktuellen Persistenzfehler; `execution.state-persistence` stellt denselben Befund im Health-Status der CLI und der Console bereit. Ein späterer erfolgreicher **vollständiger** Snapshot oder ein Bereinigungsvorgang (Clear) kann die Dauerhaftigkeit des aktuellen Zustands wiederherstellen. Bis dahin lehnt der State-Flush des Owners ab, und ein sauberer Shutdown kann nicht zertifiziert werden.

Der Health-Indikator `log-sinks` meldet Ausfälle von Backend-Zielen und Byte-Lücken. `execution.log-sinks` meldet den entsprechenden Nachweis des residenten Owners. Gesunde Journale empfangen weiterhin Datensätze, wenn ein anderes Ziel voll ist. Spätere erfolgreiche Schreibvorgänge löschen keine früheren unbestätigten oder verworfenen Bytes, und benutzerdefinierter Transportfehlertext ist von der Health-Antwort ausgeschlossen. Prüfen Sie die Sink-Kapazität und die aufbewahrten Journale, bevor Sie eine Aussage über die historische Vollständigkeit treffen.

Ein Backend-Exit-Code von null allein beweist noch keinen beabsichtigten Plattform-Shutdown. Wenn der Owner beendet ist, benötigt der Supervisor eine `clean:true`-Quittung, die zu der von ihm beobachteten Owner-PID und dem aktuellen Host-Boot passt, bevor er sich im Zustand „gestoppt“ beendet. Eine unsaubere, fehlende oder veraltete Quittung hält den Guardian mit einem Abgleichsgrund (Reconciliation) blockiert; er startet niemals einen weiteren Owner über noch laufende Anwendungsprozesse hinweg. Kann die eigene Zustandsdatei des Supervisors nicht geschrieben werden, behält sein privater Status diesen Persistenzfehler im Arbeitsspeicher.
