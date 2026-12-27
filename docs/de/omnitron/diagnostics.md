---
id: "de/omnitron/diagnostics"
slug: "/de/docs/omnitron/diagnostics"
title: "Betriebsdiagnose"
description: "Diagnosebefunde interpretieren, Nachweise nachverfolgen und die Wiederherstellung in der CLI oder Console überprüfen."
locale: "de"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "3325f5d51a32fb31"
---

# Betriebsdiagnose {#operational-diagnostics}

Eine Diagnose muss angeben, was fehlgeschlagen ist, was beobachtet wurde und was den Dienst wiederherstellen kann. Omnitron verwendet denselben Befundvertrag in Befehlen, beim Runtime-Status und in Benachrichtigungsadaptern. Eine Erfassung bedeutet noch keine Wiederherstellung, und die Annahme durch einen Broker bedeutet nicht, dass eine Person die Nachricht erhalten hat.

`doctor` prüft das vollständige interne Datenbankschema, einschließlich der Tabelle `metrics_samples` von Titan. Der reguläre Test-Typecheck stellt sicher, dass die Liste der erforderlichen Tabellen sowohl geerbte Modultabellen als auch die eigenen Tabellen von Omnitron abdeckt. Eine fehlende Metriktabelle ist ein Datenbankbefund und kein intaktes leeres Diagramm.

## Einen Fehler untersuchen {#investigate-a-failure}

```bash
omnitron --json health
omnitron --json doctor
omnitron logs omnitron -n 100
omnitron inspect project/stack/application
omnitron migrate status --daemon
```

Die Node-Diagnose der Console zeigt dieselben Integritätsindikatoren wie die CLI. Der Indikator `runtime-diagnostics` behält ungelöste Runtime-Fehler bei. Klappen Sie **Nachweise und Wiederherstellung** auf, um Ursachen, Häufigkeiten und nächste Schritte anzuzeigen; der Protokoll-Link behält den ausgewählten Node bei. Beim Wechseln des Nodes werden die Messwerte des vorherigen Nodes sofort geleert. Der Dialog zeigt einen Ladezustand an, bis der ausgewählte Node antwortet, und eine ältere Anfrage kann eine neuere Prüfung nicht überschreiben.

| Fehlergrenze | Nachweis und Reaktion |
| --- | --- |
| Anwendungsprozess | Titan klassifiziert Betriebsfehler und steuert das Herunterfahren; Omnitron überwacht den Prozessstatus und erfasst Protokolle |
| Daemon-Prozess | Unbehandelte Rejections, nicht abgefangene Exceptions und Startfehler erzeugen strukturierte, geschwärzte Diagnosen |
| Geplante Aufgaben | Sitzungsbereinigung, Metriken, Alert-Auswertung, Flotten-Heartbeat, Log-Rotation und Replikation behalten den Fehlerzustand bis zu einem erfolgreichen Durchlauf bei |
| Startabhängigkeiten | Fehlgeschlagene Migrationen, fehlende Scheduler-Registrierungen, Telemetrie, Traces und Leader-Election bleiben im Integritätsstatus sichtbar |
| Datenbank | Abgewiesene Abfragen, verschachtelte Ursachen, Treibercodes, Transaktions-/Rollback-Fehler und Migrationsintegrität bleiben unterscheidbar |
| Event-Observer | Asynchrone reguläre Fehler und Wildcard-Fehler erreichen den Aufrufer; Fehler von Benachrichtigungs-Lifecycle-Observern beeinträchtigen den Integritätsstatus, ohne bereits zugestellte Nachrichten erneut zu senden |
| Alert-Zustellung | Die vorhandene Alert-Outbox behält ausstehende Übergänge bei und protokolliert Zustellfehler, einschließlich fehlender Consumer |
| Benachrichtigungstransport | Der Diagnoseadapter unterscheidet zwischen eingereiht, doppelt, nicht verfügbarem Consumer und fehlgeschlagener Veröffentlichung |

Der Runtime-Status ist eine begrenzte Projektion dieses Daemon-Prozesses und kein zweiter persistenter Event-Store. Er speichert höchstens 100 aktive Diagnosecodes und zählt Wiederholungen. Das Daemon-Protokoll ist die persistente Aufzeichnung. Verdrängte Einträge werden als verlorene Projektionsabdeckung gemeldet; ein Neustart löscht den prozesslokalen Zustand, nicht jedoch das Protokoll. Unbehandelte Fehler werden nicht automatisch als behoben eingestuft. Periodische Jobs löschen ihren eigenen Befund erst nach ihrer nächsten erfolgreichen Ausführung.

Die Notfall-stderr-Grenze verwendet native synchrone Schreibvorgänge. Ein voller Datenträger, eine geschlossene Pipe oder ein nicht beschreibbarer Deskriptor kann keinen unbehandelten Stream-Fehler auslösen und den Owner beenden, während dieser einen anderen Fehler meldet. Fehlgeschlagene Schreibvorgänge behalten ihre Anzahl, den letzten Fehler und den Zeitstempel im Integritätsstatus `runtime-diagnostics` bei, selbst nachdem der ursprüngliche Befund behoben wurde. Diese Einträge verbleiben im begrenzten Arbeitsspeicher; bei nicht verfügbarem Speicher werden sie nicht dauerhaft aufgezeichnet. Der nächste erfolgreiche Ausgabeversuch löscht den aktuellen Ausgabefehler, während der Fehlerzähler erhalten bleibt. Der Integritätsstatus des Titan-Logger-Sinks und das dauerhafte Log-Journal melden ihre eigenen asynchronen Fehler und Commit-Bestätigungen; das Annehmen eines Log-Aufrufs beweist noch keine Persistenz.

Der Prozessmonitor beobachtet Exceptions, ohne die Shutdown-Richtlinie von Titan zu ersetzen. Eine fatale Exception wird durch Protokollierung nicht sicher. Ein intakter Status beweist zudem nicht die Korrektheit der Anwendung: Registrieren Sie fachliche Health-Checks und überwachen Sie deren Abdeckung. Ältere Daemons ohne den Runtime-Indikator erscheinen in `doctor` als ungeprüfte Abdeckung.

## Ein laufender Host mit einer ausgefallenen Festplatte {#host-storage-health}

*Verfügbar ab Omnitron 0.4.15.*

Ein Server kann weiterhin Anfragen beantworten, nachdem eine Seite eines Zwei-Platten-Spiegels ausgefallen ist. Der verbleibende Datenträger bedient Lese- und Schreibzugriffe, doch ein weiterer Ausfall kann das Array offline nehmen. Ein Diagramm zum freien Speicherplatz oder ein erfolgreicher Anwendungs-Health-Check verrät Ihnen nicht, wie viele Kopien der Daten noch vorhanden sind.

Jeder Linux-Daemon liest im Monitoring-Intervall sein eigenes Kernel-Speicherinventar aus. Die integrierte Regel **Linux-Speicher beeinträchtigt** öffnet beim ersten bestätigten Fehler einen kritischen Alert. Bei einem RAID1-Spiegel können diese drei Beobachtungen im selben Vorfall auftreten.

| Kernel-Beobachtung | Interpretation für den Betrieb |
| --- | --- |
| `md0` meldet `degraded=1` und eines von zwei Mitgliedern synchron | Der Spiegel hat seine Redundanz verloren. |
| `nvme1` meldet `state=dead` | Linux kann diesen Controller nicht mehr verwenden. |
| `nvme1n1` meldet `sectors=0` | Der Namespace stellt derzeit keine nutzbare Kapazität bereit. |

Öffnen Sie **Alerts**, um den meldenden Node zu identifizieren. Mit System-Lesezugriff führt **Speicher untersuchen** Sie direkt zum Tab **Speicher** dieses Hosts. Verwenden Sie `omnitron --json system --node <node-id>`, um dieselben Daten über das authentifizierte Mesh abzurufen. Ein Kernel-Fehler identifiziert die betroffenen Geräte. Ein Hardware-Techniker kann anhand dieser Beobachtungen ein ausgefallenes Laufwerk von Problemen mit dem Steckplatz, dem Controller oder der Stromversorgung unterscheiden.

Wiederholte Stichproben aktualisieren denselben Vorfall. Ein getrennter Node, ein nicht lesbares Gerät oder ein noch im Wiederaufbau befindlicher Spiegel kann keine Wiederherstellung bestätigen. Sobald der Daemon die Wiederherstellung der betroffenen Geräte oder der zugehörigen Spiegel beobachtet, zeichnet er einen Übergang auf „behoben“ auf. Der ursprüngliche Daemon stellt kritische Übergänge über seinen konfigurierten Alert-Sink zu. Der Controller zeigt den Vorfall an, sobald sich der Node synchronisiert. Aktualisieren Sie zuerst den Controller und anschließend die überwachten Nodes. Ältere Daemons können zwar den freien Speicherplatz melden, jedoch keinen Hardware-Integritätsstatus.

## Prozess, Integrität und Startvoraussetzungen {#process-health-and-start-prerequisites}

`stack list`, `stack status` und die Console zeigen den Prozesslebenszyklus getrennt vom Integritätsstatus der Anwendung an. **Läuft** bedeutet, dass die erwarteten Prozesse online beobachtet wurden; es beweist nicht, dass ihre fachlichen Prüfungen bestanden wurden. **Intakt**, **Integritätswarnung**, **Fehlerhaft** und **Integrität unbekannt** beschreiben diese Prüfungen. Eine absichtlich gestoppte Anwendung hat den Integritätsstatus **Nicht aktiv**, anstatt einen erfundenen Probe-Fehler anzuzeigen.

Die Stack-Detailansicht bewahrt die Zuordnung zu Anwendung, physischem Node sowie fehlgeschlagenen oder warnenden Prüfungen. Eine intakte Replik kann keine unbeobachtete Replik auf einem anderen Node verbergen. Fehlende Messwerte und fehlgeschlagene Owner-/Node-Lesevorgänge bleiben unbekannt. Gleichzeitige lokale Stack-Reader teilen sich eine Owner-Beobachtung, und ein während dieses Lesevorgangs ersetzter Prozess kann nicht den Integritätsstatus des vorherigen Prozesses übernehmen. CLI und Console verwenden denselben Messwert.

**Startvoraussetzungen** (`stack diagnose`) ist ein separater, schreibgeschützter Preflight-Check: Er erklärt, was ein Start erfordern oder ändern würde. Er startet keine Anwendungen und kann den Integritätsstatus eines zukünftigen Starts nicht feststellen.

## Stack-Infrastruktur-Zuständigkeit {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` und die Stack-Diagnose der Console prüfen die Bereitstellungszuständigkeit, bevor abgeleitete Dienste geprüft werden. Bei der Infrastruktur-Zuständigkeit `controller` und `external` erklärt **Infrastruktur-Zuständigkeit**, wer für Bereitstellung/Migrationen verantwortlich ist, und **Anwendungsverbindungen** bleibt **unbekannt**, bis Endpunkterreichbarkeit, Zugangsdaten und Schema tatsächlich geprüft wurden. Der Node legt keine Ersatzdatenbanken oder Container an, um diesen Messwert grün zu färben. Widersprüchliche Infrastrukturdeklarationen oder eine fehlende Controller-Quellbindung blockieren die Diagnose mit einem Konfigurationsgrund. Siehe [Infrastruktur-Zuständigkeit](./infrastructure.md#infrastructure-ownership).

## RPC-Verbindung und Replikation {#rpc-connection-and-replication}

Führen Sie `omnitron node check <id>` aus oder öffnen Sie **Nodes → Diagnose**. Beide verwenden denselben Verbindungsmesswert. Eine laufende Anwendung, ein per SSH erreichbarer Rechner und eine funktionierende authentifizierte RPC-Sitzung sind getrennte Beobachtungen.

Stack- und Release-Ansichten melden **Inventar erfasst** oder **Inventar nicht verfügbar**. Letzteres bedeutet, dass der Controller die Anwendungszuständigkeit nicht lesen konnte; es beweist nicht, dass der Host oder der Transport offline ist. Die Topologie führt diesen Node weiterhin als **unbekannt**, und `stack status` meldet sein Inventar als **unbeobachtet**. Verwenden Sie die Node-Diagnose, um einen Verbindungsfehler von einem nicht verfügbaren Prozess-Owner zu unterscheiden; die Replikation kann aktiv bleiben, während das Anwendungsinventar nicht verfügbar ist.

| Beobachtung | Bedeutung und nächster Schritt |
| --- | --- |
| Direkt / über SSH verbunden | Aktueller RPC-Heartbeat und verifizierte Dienstzugangsdaten; Replikation separat prüfen |
| Wird geöffnet / authentifiziert | Der Verbindungsaufbau läuft |
| Getrennt / erneuter Versuch | Transportfehler, Bereinigungsfehler, Zeitpunkt des nächsten Versuchs und Versuchsnummer prüfen |
| Veralteter Heartbeat | Aktuelle Erreichbarkeit ist unbekannt; ein alter erfolgreicher Ping ist kein aktueller Integritätsstatus |
| Holt auf | Die Zustellung ist aktiv, aber der älteste ausstehende Eintrag ist mindestens 60 Sekunden alt |
| Zustellung aktiv, Alter nicht verfügbar | Ein älterer Node meldet Bestätigungen, kann aber das Warteschlangenalter nicht nachweisen; aktualisieren Sie ihn, um den Rückstand zu überprüfen |
| Replikation im Rückstand | Einträge warten und seit 60 Sekunden ist keine Bestätigung eingetroffen |
| Replikation schlägt fehl | Gemeldeten Lese-, Aufnahme- oder Bestätigungsfehler prüfen; eingereihte Einträge bleiben ausstehend |
| Replikation unbekannt | Keine aktuelle authentifizierte Verbindung oder frischer Replikationsmesswert verfügbar |

Der Master ruft normalerweise alle 15 Sekunden ab. **Synchron** bedeutet eine leere Warteschlange. **Hält Schritt** erfordert sowohl eine aktuelle Bestätigung als auch einen ältesten ausstehenden Eintrag unter 60 Sekunden. Eine frische Bestätigung allein beweist dies nicht: Ein großer alter Rückstand kann noch aufgeholt werden. Ältere Nodes ohne Nachweis zum Warteschlangenalter zeigen **Zustellung aktiv, Warteschlangenalter nicht verfügbar** statt eines grünen Synchronisationsstatus. Das Diagnosedetail enthält `oldestPendingAgeMs`, das node-lokale `lastSyncAgeMs` (zur Vermeidung von Zeitabweichungen) sowie `deliveryRatePerSecond` über ein gleitendes 60-Sekunden-Fenster einschließlich Leerlaufzeit. Nur neu bestätigte Zeilen fließen ein; doppelte Bestätigungen aktualisieren den Fortschritt nicht. Datenbanklesefehler werden als nicht verfügbar weitergemeldet, niemals als leere Warteschlange. Das ältere Feld `connected` des Slaves repräsentiert seinen optionalen Push-Kanal und ist kein Beleg für die vom Master gesteuerte Replikation. Eine fehlgeschlagene Statusanfrage wird mit ihrem Grund als **nicht verfügbar** angezeigt.

Das optionale Telemetrie-Relay verfügt über eine eigene explizite Beobachtung. Ein Controller, der einen lokalen Datenbank-Aggregator verwendet, meldet **lokale Datenbank**, ohne einen Remote-Transport zu erfordern. Ein gestopptes Relay, ein fehlendes Ziel, ein Transportfehler oder verworfene Einträge bleiben sichtbar. Worker melden **nicht zutreffend**, da ihre Protokolle und Metriken die dauerhafte Replikations-Outbox nutzen; prüfen Sie deren Bestätigungsnachweise oben. Dies ist eine explizite Node-Antwort und niemals eine Ableitung aus einem Fehler wegen eines fehlenden Dienstes. Ältere Nodes ohne diesen Vertrag, fehlgeschlagene Authentifizierungen und fehlgeschlagene Lesevorgänge bleiben mit Begründung **nicht verfügbar**, ohne erfundene Null-Verlust-Zähler.

Netron-Trennungsereignisse und Heartbeat-Fehler lösen eine erneute Verbindung mit einem Backoff von 5 Sekunden bis 2 Minuten aus. Die Bereinigung von Peer und SSH-Tunnel läuft unabhängig und hat ein gemeinsames Zeitlimit von fünf Sekunden, sodass ein hängendes Schließen keine Wiederholungsversuche blockieren kann. Eine Ersatzverbindung authentifiziert sich erneut. `authenticated` wird erst nach der Annahme der Dienstzugangsdaten durch diesen Peer auf true gesetzt und beim Trennen zurückgesetzt. Antworten des alten Peers können dessen Zustand nicht überschreiben oder neue Aufgaben bestätigen. RPC-Operationen werden nicht implizit wiederholt; nur explizit wiederholbare, idempotente Operationen nutzen Wiederholungsversuche.

`OmnitronNodes.getMeshStatus()` enthält `lastHeartbeat`, `lastError`, `reconnectAt`, `reconnectAttempt`, `cleanupError`, `syncStatus`, `syncStatusAt`, `lastSyncStatusError`, `lastPullError` und `lastPullAt`. Diese Zeitstempel beschreiben Beobachtungen und keine Garantien zwischen den Abfragen. Die Console aktualisiert einen geöffneten Diagnosedialog alle fünf Sekunden und pausiert Anfragen, während er ausgeblendet oder ausgelastet ist.

## Klassische Dienste und abgeschlossene Arbeit {#classic-services-and-completed-work}

Anwendungen, die über `script` gestartet werden, deklarieren `readiness` in ihrem
Ecosystem-Eintrag. Ohne diese Angabe bleiben sie `degraded` mit
`readiness_not_configured`: `online` allein begründet noch keine
Einsatzbereitschaft (Readiness). Native Bootstrap-Anwendungen verwenden
`hooks.onHealthCheck`; optionale HTTP-Probes können dieses Urteil ergänzen.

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

Eine HTTP-Probe verlangt den erwarteten Statuscode (standardmäßig 200), lehnt
Weiterleitungen ab und gleicht optional exakte Top-Level-JSON-Felder ab. Dies
prüft einen deklarierten Vertrag, nicht sämtliche Geschäftsprozesse. Verwenden
Sie `/` ohne `expect` für ein Frontend; nutzen Sie fachliche Felder für einen
Dienst. Antworten sind auf 64 KiB begrenzt; Diagnosen enthalten niemals
Response-Bodies oder URL-Query-Strings. URL-Zugangsdaten werden abgelehnt.

Für einen klassischen Hintergrund-Worker deklarieren Sie eine `heartbeat`-Probe:

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

Melden Sie **nach tatsächlich abgeschlossener Arbeit**, nicht über einen davon
unabhängigen Timer:

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

Fehler sollten `unhealthy` mit benannten fehlgeschlagenen Prüfungen und einem
Hinweis zur Wiederherstellung veröffentlichen. Ein initialer `degraded`-Bericht
kann erklären, dass der erste Zyklus noch aussteht. Warten Sie jeden
Schreibvorgang ab; der Helper ersetzt atomar eine Datei mit Modus 0600. Außerhalb
des Supervisors, wenn kein Berichtspfad konfiguriert ist, ist dies ein No-op.
Es gibt keinen automatischen gesunden Heartbeat. Legen Sie das Aktualitätslimit
so fest, dass es die tatsächliche Arbeit zuzüglich ihres normalen
Leerlaufintervalls abdeckt; ein fehlender, veralteter, fehlerhaft formatierter
oder in der Zukunft liegender Bericht lässt die Readiness fehlschlagen.

Omnitron übergibt jedem klassischen Start `OMNITRON_HEALTH_FILE` (aufgelöst
gegenüber dem `cwd` der Anwendung) sowie eine neue `OMNITRON_RUN_ID`. Wrapper
müssen diese Variablen vererben. Ein Bericht aus einem früheren Start wird
abgelehnt. Andere Sprachen können denselben UTF-8-JSON-Vertrag atomar
veröffentlichen:

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` ist die Unix-Zeit in Millisekunden bei Abschluss; verwenden Sie die
tatsächliche Zeit, nicht dieses Beispiel. Berichte akzeptieren 1–32 benannte
Prüfungen und höchstens 64 KiB. Symlinks und Spezialdateien werden abgelehnt. Ein
Gesamtfehler lässt sich nicht durch bestandene Einzelprüfungen verbergen.
Bootstrap-Worker verwenden den Health-Hook von Titan anstelle von
Heartbeat-Dateien.

Messungen erfolgen bedarfsgesteuert durch Health-Reader. Gleichzeitige
Lesevorgänge teilen sich eine Probe; Ergebnisse werden für `intervalMs`
(standardmäßig 5 Sekunden) zwischengespeichert. Eine geänderte Konfiguration
oder ein neuer Start invalidiert diesen Cache. Zustandsübergänge erzeugen
`application.readiness.changed`-Daemon-Log-Ereignisse. Die CLI `health`,
deklarierte `health-check`-Probes und die Console nutzen dieselben Messungen.
Starten Sie den Worker nach dem Hinzufügen einer Heartbeat-Deklaration neu,
damit er die Kanalvariablen erhält.

### Unveränderliche Releases {#immutable-releases}

Ein Operator kann HTTP-Readiness hinzufügen, ohne ein installiertes Release zu
bearbeiten. In der `~/.omnitron/config.json` des Knotens ordnet
`applicationReadiness` exakten qualifizierten Anwendungsnamen denselben
Probe-Vertrag zu. Zum Beispiel:

```json
{
  "applicationReadiness": {
    "project/production/service": {
      "probes": [{ "name": "service HTTP", "type": "http", "url": "http://127.0.0.1:4720/health", "expect": { "status": "ok" } }]
    }
  }
}
```

Führen Sie dieses Feld mit der bestehenden Daemon-Konfiguration zusammen;
ersetzen Sie keine anderen Einstellungen. Ein kontrollierter Daemon-Neustart
aktiviert es. Wildcards und die Injektion von Heartbeats werden abgelehnt. Dies
ist ein Fallback, wenn die Anwendung keine Readiness-Deklaration besitzt; eine
anwendungseigene Deklaration hat Vorrang. Native fachliche Health-Prüfungen
bleiben stets erhalten. Ein neues Anwendungs-Release sollte seinen eigenen
Vertrag deklarieren, sodass dieser Operator-Fallback bei einem regulären
Rollout entfernt werden kann.

## Container-Status und Stack-Intention {#container-state-and-stack-intent}

Der Docker-Indikator liest Docker und die lokale Stack-Registry aus. Container
eines aktivierten oder laufenden lokalen Stacks sind erforderlich: fehlende oder
gestoppte Container lassen den Health-Check fehlschlagen. Unhealthy- oder
Starting-Healthchecks bleiben sichtbar. Ein sauber gestoppter Container eines
bekannten, deaktivierten lokalen Stacks wird als absichtlich inaktiv gemeldet;
sein alter fehlgeschlagener Healthcheck wird nicht als aktueller Fehler
behandelt. Dadurch werden niemals Container gestartet, gelöscht oder neu
erstellt. Ein gestoppter Container, der im **aktuellen Reconciler-Inventar**
seines aktiven Stacks fehlt, wird als ausgemustert (retired) gemeldet. Ein
übereinstimmender Stack-Name allein kann die Ausmusterung nicht belegen. Ein
weiterhin laufender ausgemusterter Container bleibt eine Warnung, und fehlende
erforderliche Container schlagen weiterhin fehl.

Eine unbekannte Eigentümerschaft ist eine Warnung, kein Beweis dafür, dass ein
Container unnötig ist. Nicht geladene Konfigurationen, nicht registrierte Stacks
und fehlgeschlagene Lesevorgänge des Soll-Zustands bleiben explizit sichtbar.
Prüfen Sie Projektkonfiguration, Stack-Start und Container-Logs, bevor Sie die
Intention ändern. Ist Docker nicht verfügbar, schlägt der Indikator selbst dann
fehl, wenn ein zwischengespeicherter Reconciler-Zustand Einsatzbereitschaft
behauptet hat. Alle gleichzeitigen Fehlerursachen bleiben erhalten.

## Fachliche Readiness {#domain-readiness}

Prozessstatus und Readiness beantworten unterschiedliche Fragen. `online`
bedeutet, dass der überwachte Prozess läuft. Ein Worker mit funktionierender
Event Loop kann dennoch außerstande sein, Daten zu persistieren oder seine
Geschäftsoperation abzuschließen.

Implementieren Sie `hooks.onHealthCheck(app)` im Bootstrap und geben Sie den
öffentlichen `AppHealthAnswer`-Vertrag zurück:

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

Benennen Sie die fehlgeschlagene Abhängigkeit oder den fehlgeschlagenen Stream.
Geben Sie den stabilen Fehlercode, den beobachteten Zustand, die Auswirkung auf
den Dienst und die nächste sinnvolle Prüfung an. Liefern Sie diese in
`checks[].message` zurück; ein privates `details`-Objekt wird nicht als
Diagnoseprüfung weitergeleitet. Der Daemon stellt Anwendungs- und Prozessnamen
voran und überträgt dieselben Meldungen an `omnitron health <app>` sowie die
Anwendungs-Health-Ansicht der Console.

- Prüfen Sie erfolgreiche Arbeit und Aktualität, nicht allein die Konnektivität.
  Redis kann auf `PING` antworten, während es Schreibvorgänge mit OOM ablehnt;
  ein Collector kann Ereignisse empfangen, ohne eines davon zu persistieren.
- Berücksichtigen Sie jeden erforderlichen Stream. Fehlende Ergebnisse,
  veraltete Zyklen und nicht lesbare Antworten dürfen durch eine leere Liste
  oder einen Standardstatus niemals als gesund gelten.
- Bewahren Sie das Fehlerurteil eines Workers, wenn Sie ein älteres
  Health-Format adaptieren. Stufen Sie es nicht hoch, nur weil der Adapter die
  Ursache nicht identifizieren kann.
- Protokollieren Sie Fehler- und Wiederherstellungsübergänge mit dem
  strukturierten Logger von Titan. Geben Sie Ressourcenidentität und Belege an,
  unterdrücken Sie unveränderte gesunde Abfragen und vermeiden Sie Secrets sowie
  rohe Request-Payloads.
- Stellen Sie den gesunden Zustand erst wieder her, nachdem die erforderliche
  Arbeit erfolgreich war. Das erneute Verbinden einer Quelle kann ein
  Datenfenster für mehrere Minuten unvollständig lassen; behalten Sie diese
  Erklärung bei, bis das Fenster nutzbar ist. Löschen Sie keine Fehlerbelege
  und erfinden Sie keine fehlenden Daten.

Platzieren Sie Diagnoseadapter für registrierte Experimente außerhalb
unveränderlicher Worker-Artefakte. Verifizieren Sie die angehefteten Artefakte
vor und nach der Aktivierung und starten Sie nur den betroffenen Worker neu.
Eine betriebliche Wiederherstellung darf nicht stillschweigend eine neue
Implementierung unter einer bestehenden Experiment-Identität erzeugen.

## Wartung mit demselben Health-Vertrag überwachen {#supervise-maintenance-with-the-same-health-contract}

Deklarieren Sie Infrastrukturwartung als Ecosystem-Anwendung, wenn sie einen
eigenständigen Lebenszyklus benötigt. Verwenden Sie den Titan Scheduler für
Intervalle, Überlappungsschutz und geordnetes Herunterfahren. Geben Sie
benannte Prüfungen über `onHealthCheck` zurück, sodass CLI und Console
dieselbe Richtlinie, den letzten abgeschlossenen Versuch, die Kapazität von
Abhängigkeiten und die Wiederherstellungsmaßnahme melden. Ein Scheduler-Tick
allein ist kein Beweis dafür, dass der Vorgang erfolgreich war.

Für eine dauerhafte Stream-Pipeline benötigt eine sichere Bereinigungsrichtlinie
sowohl eine Altersgrenze als auch die Bestätigung durch jede Consumer Group.
Prüfen Sie Gruppenpositionen und ausstehende Einträge atomar zusammen mit der
Löschung; eine durch eine frühere Beobachtung berechnete Grenze kann bereits
veraltet sein. Verweigern Sie die Bereinigung, wenn der erforderliche
Journal-Consumer fehlt. Begrenzen Sie die Arbeit pro Zyklus und wiederholen Sie
den Vorgang nach einer verlorenen Antwort durch Neuberechnung der Grenze.
Versetzen Sie eine wiederverwendbare Wartungskomponente standardmäßig in den
Beobachtungsmodus; machen Sie aktive Löschungen zu einer expliziten
Deployment-Richtlinie.

Eine Kapazitätswiederherstellung muss auch dann möglich bleiben, wenn reguläre
Schreibvorgänge abgelehnt werden. Beispielsweise kann ein an `XADD` gekoppeltes
Inline-Stream-Trimming keinen Speicher freigeben, wenn Redis den gesamten
Schreibvorgang mit OOM ablehnt. Testen Sie die unabhängige Bereinigung unter
diesem tatsächlichen Fehler sowie mit ausstehenden Einträgen, ungelesenem
Backlog, mehreren Consumern und der Erstellung von Consumern zwischen
Beobachtung und Ausführung. Ein Kapazitätsindikator muss das Schreibbudget
auslesen und den Fehler beibehalten, bis wieder nutzbare Arbeit stattfindet.

Protokollieren Sie Zustandsübergänge und begrenzte Arbeitszusammenfassungen,
nicht jeden erfolgreichen Poll. Zeigen Sie den reinen Beobachtungsmodus und
eine blockierte Bereinigung als Degraded-Readiness an, zusammen mit dem Grund,
warum Daten zurückgehalten wurden. Halten Sie Wartung von unveränderlichen
Anwendungsartefakten getrennt, wenn eine Änderung der Betriebsrichtlinie die
registrierte Implementierung eines Experiments nicht verändern darf.
Dokumentieren Sie auch die eigenen Aufbewahrungsgrenzen des Producers; eine
Wartungssicherung kann keine stärkeren Garantien versprechen als die gesamte
Pipeline.

## Ein transportunabhängiger Vertrag {#one-transport-independent-contract}

Importieren Sie aus `@omnitron-dev/omnitron/diagnostics` oder in einer
eigenständigen Titan-Anwendung aus `@omnitron-dev/titan/diagnostics`.

- `DiagnosticFinding`: stabile `id`, Schweregrad, Titel, Beleg und optionale
  Abhilfemaßnahme.
- `DiagnosticEvent`: ein Finding zuzüglich `eventId`, Zeitstempel, Quelle,
  Raised-/Resolved-Zustand sowie optionalen Korrelations- oder
  Ressourcenkennungen.
- `DiagnosticSink.deliver(event)`: gibt eine Quittung für eingereihte oder
  duplizierte Zustellung zurück oder lehnt ab (reject).
- `describeError`: begrenzte, zyklussichere Formatierung verschachtelter
  Fehlerursachen einschließlich `AggregateError` und Datenbanktreiber-Codes.
  `describeError(error, 0, sensitiveValues)` schwärzt zudem angegebene
  Zugangsdatenwerte, bevor Meldungen oder verschachtelte Ursachen gekürzt
  werden; verwenden Sie dies, wenn ein Subprozessfehler Zugangsdaten als
  Positionsargumente enthalten kann.
- `sanitizeDiagnostic`: validiert den Vertrag, prüft Felder gegen eine
  Allowlist, schwärzt gängige Formen von Zugangsdaten und begrenzt Text sowie
  Belege vor der Auslieferung.

Übermitteln Sie ausschließlich betriebliche Fakten. Das Schwärzen von
Zugangsdaten ist eine Schutzmaßnahme, keine Erlaubnis, Request-Bodies,
personenbezogene Daten, SQL-Literale oder beliebige Metadaten einzuschließen.
Rohe Stacktraces, Header und Payload-Objekte werden vom Adapter nicht
weitergeleitet.

## Optionaler Titan-Benachrichtigungsadapter {#optional-titan-notification-adapter}

Messenger-spezifische Integrationen sind bewusst getrennt gehalten. Die
universelle Bridge nutzt einen konfigurierten `titan-notifications`-Transport,
dessen Warteschlange, Wiederholungsrichtlinie und DLQ. Sie erzeugt keine
konkurrierende Auslieferungs-Engine und sendet nichts, bis sie explizit
verdrahtet und aufgerufen wird.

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

Registrieren Sie einen Consumer vor dem Veröffentlichen. Nachrichten verwenden
den Typ `operational.diagnostic` und die Metadaten `schemaVersion: 1`. Der
Standardkanal ist `diagnostics.operational`; kritische Ereignisse bzw.
Fehlerereignisse fordern dringende bzw. hohe Priorität (urgent/high) an. Die
Deduplizierung nutzt die Ereignisidentität und den Zustandsübergang mit einem
24-Stunden-Transportfenster. Verwenden Sie bei Wiederholungen dieselbe Identität
erneut. Eine Zustellung außerhalb dieses Fensters kann zu Duplikaten führen,
und Empfänger müssen idempotent bleiben. Eine Quittung über die Einreihung
bestätigt nur den Broker. Consumer-Bestätigung, Wiederholungen und
DLQ-Behandlung bestimmen die weitere Zustellung; eine Ende-zu-Ende-Garantie für
genau einmalige Zustellung (Exactly-Once) wird nicht beansprucht.

`DiagnosticDeliveryError` bedeutet, dass kein Consumer vorhanden ist oder eine
Veröffentlichung nicht bestätigt wurde. Ein fehlgeschlagener Stream lehnt das
gesamte Fan-out ab, selbst wenn andere Streams es akzeptiert haben. Wiederholen
Sie den Vorgang mit derselben Ereignisidentität: Bestätigte Streams
deduplizieren den Wiederholungsversuch, während fehlgeschlagene Streams ihn
akzeptieren können. Redis-Fehler und ungültige Bestätigungen zählen niemals als
Duplikate. Transportursachen bleiben mit geschwärzten Zugangsdaten erhalten,
einschließlich eines Error-Observers, der parallel zur Veröffentlichung
fehlschlägt. So kann ein bestehender dauerhafter Producer seinen ausstehenden
Datensatz behalten, bis alle passenden Streams das Ereignis bestätigen.

Explizite Deduplizierungsschlüssel erhalten Interpunktionszeichen durch
Prozentkodierung. Bei einem Upgrade starten Schlüssel, die zuvor durch
Unterstrich-Ersetzung verändert wurden, ein neues Broker-Deduplizierungsfenster.
Die Idempotenz der Consumer muss Wiederholungsversuche abdecken, die diese
Deployment-Grenze überschreiten.

## Bestehende Omnitron-Alert-Outbox anbinden {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` wandelt die Payload von
`monitoring.alertSink` in den gemeinsamen Vertrag um. Rufen Sie diese Funktion
aus der exponierten Methode auf, die als Ihr Alert-Sink konfiguriert ist. Sie
bewahrt stabile Identitäten über Wiederholungsversuche hinweg und erzeugt
getrennte Ereignisidentitäten für Auslösung und Behebung (firing/resolved).

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

Die Alert-Outbox liefert derzeit kritische Alert-Übergänge an konfigurierte
Sinks aus. Dieser Adapter leitet nicht automatisch alle Logzeilen oder
Runtime-Findings weiter. Sein Zeitstempel erfasst den Eingang am Adapter; die
ursprüngliche Alert-Identität bleibt zur Korrelation verfügbar.
Messenger-Routing, Zugangsdaten, Empfängerrichtlinien und Eskalation liegen in
der Verantwortung des Consumers und müssen separat ergänzt werden.

## Checkliste für Failure-Injection {#failure-injection-checklist}

Testen Sie verweigerten Zugriff, eine nicht erreichbare Datenbank, ein
fehlgeschlagenes Rollback, einen fehlenden Alert-Consumer, einen abgelehnten
Event-Handler sowie die Wiederherstellung nach jedem transienten Fehler. Prüfen
Sie die ursprüngliche Ursache, den Health-Status und den Exit-Code und
verifizieren Sie anschließend, dass Retries bereits festgeschriebene Effekte
nicht wiederholen. Die [Migrationsgarantien](migrations.md) beschreiben die von
allen Framework-Schichten verwendeten Transaktions- und Prüfsummengrenzen.


## Speichererschöpfung und Execution Ownership {#storage-exhaustion-and-execution-ownership}

Ein fehlgeschlagener Schreibvorgang für den Hintergrundstatus wird sofort
erkannt und vom residenten Owner festgehalten. Er wird nicht zu einer
unbehandelten Promise-Rejection. Owner-Snapshots melden ausstehende
Schreibvorgänge, die Anzahl fehlgeschlagener Schreibvorgänge sowie den aktuellen
Persistenzfehler; `execution.state-persistence` stellt denselben Befund im
Health-Status von CLI und Console bereit. Ein späterer erfolgreicher
**vollständiger** Snapshot oder ein Zurücksetzen kann die aktuelle
Status-Persistenz wiederherstellen. Bis dahin lehnt der State-Flush des Owners
ab und ein sauberer Shutdown kann nicht zertifiziert werden.

Der Health-Indikator `log-sinks` meldet Fehler an Backend-Zielen und Byte-Lücken.
`execution.log-sinks` meldet den entsprechenden Nachweis des residenten Owners.
Intakte Journale empfangen weiterhin Datensätze, wenn ein anderes Ziel voll ist.
Erfolgreiche spätere Schreibvorgänge löschen keine früheren unbestätigten oder
verworfenen Bytes, und benutzerdefinierte Transport-Fehlertexte werden aus der
Health-Antwort ausgeschlossen. Prüfen Sie die Sink-Kapazität und die
aufbewahrten Journale, bevor Sie eine Aussage über die historische
Vollständigkeit treffen.

Ein Backend-Exit-Code von null allein beweist noch keinen beabsichtigten
Plattform-Shutdown. Wenn der Owner nicht mehr läuft, benötigt der Supervisor
eine `clean:true`-Quittung, die zu der von ihm beobachteten Owner-PID und dem
aktuellen Host-Boot passt, bevor er sich als gestoppt beendet. Eine unsaubere,
fehlende oder veraltete Quittung hält den Guardian mit einem Abgleichsgrund
blockiert; er startet niemals einen weiteren Owner über noch laufende
Anwendungsprozesse hinweg. Kann die eigene Statusdatei des Supervisors nicht
geschrieben werden, behält sein privater Status diesen Persistenzfehler im
Arbeitsspeicher.
