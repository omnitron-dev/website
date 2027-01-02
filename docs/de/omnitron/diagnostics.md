---
id: "de/omnitron/diagnostics"
slug: "/de/docs/omnitron/diagnostics"
title: "Betriebsdiagnose"
description: "Diagnosebefunde interpretieren, Nachweise zurückverfolgen und die Wiederherstellung in der CLI oder Console überprüfen."
locale: "de"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "59724bdd14c9901b"
---

# Betriebsdiagnose {#operational-diagnostics}

Eine Diagnose muss angeben, was fehlgeschlagen ist, was beobachtet wurde und was den Dienst wiederherstellen kann. Omnitron verwendet in Befehlen, beim Runtime-Status und in Benachrichtigungsadaptern denselben Befundvertrag. Eine Erfassung bedeutet noch keine Wiederherstellung, und die Annahme durch einen Broker bedeutet nicht, dass eine Nachricht auch bei einer Person angekommen ist.

`doctor` prüft das vollständige interne Datenbankschema, einschließlich der Tabelle `metrics_samples` von Titan. Der reguläre Test-Typecheck stellt sicher, dass die Liste der erforderlichen Tabellen sowohl geerbte Modultabellen als auch die eigenen Tabellen von Omnitron abdeckt. Eine fehlende Metriktabelle ist ein Datenbankbefund und kein fehlerfreies, leeres Diagramm.

## Fehler untersuchen {#investigate-a-failure}

```bash
omnitron --json health
omnitron --json doctor
omnitron --json doctor --volumes-only
omnitron --json doctor --compare-volumes baseline-volumes.json
omnitron logs omnitron -n 100
omnitron inspect project/stack/application
omnitron migrate status --daemon
```

`doctor --volumes-only` untersucht eingehängte Host-Volumes bei Bedarf (gruppiert nach Socket-Fingerabdruck, Geräte- und Dateisystem-ID und kennzeichnet `capacityVaries`, `infra.minio-capacity`, `infra.storage-reserve`, `infra.volume-capacity` sowie `infra.health-probe`), während `--compare-volumes <file>` einen gespeicherten Volume-Snapshot vergleicht (`infra.volume-comparison`).

Die Node-Diagnose der Console zeigt dieselben Gesundheitsindikatoren wie die CLI. Der Indikator `runtime-diagnostics` behält ungelöste Runtime-Fehler bei. Erweitern Sie **Evidence and recovery**, um Ursachen, Häufigkeiten und nächste Schritte anzuzeigen; der Protokoll-Link behält den ausgewählten Node bei. Beim Wechseln des Nodes werden die Messwerte des vorherigen Nodes sofort geleert. Der Dialog zeigt einen Ladezustand an, bis der ausgewählte Node antwortet, und eine ältere Anfrage kann eine neuere Prüfung nicht überschreiben.

| Fehlergrenze | Nachweise und Reaktion |
| --- | --- |
| Anwendungsprozess | Titan klassifiziert Betriebsfehler und steuert das Herunterfahren; Omnitron überwacht den Prozessstatus und erfasst Protokolle |
| Daemon-Prozess | Unbehandelte Rejections, nicht abgefangene Exceptions und Startfehler erzeugen strukturierte, bereinigte Diagnosen |
| Geplante Aufgaben | Sitzungsbereinigung, Metriken, Alert-Auswertung, Flotten-Heartbeat, Protokollrotation und Replikation behalten den Fehlerzustand bis zu einem erfolgreichen Durchlauf bei |
| Startabhängigkeiten | Fehlgeschlagene Migrationen, fehlende Scheduler-Registrierung, Telemetrie, Traces und Leader-Wahl bleiben im Gesundheitsstatus sichtbar |
| Datenbank | Abgelehnte Abfragen, verschachtelte Ursachen, Treibercodes, Transaktions-/Rollback-Fehler und Migrationsintegrität bleiben unterscheidbar |
| Event-Observer | Asynchrone reguläre und Wildcard-Fehler erreichen den Aufrufer; Fehler von Notification-Lifecycle-Observern verschlechtern den Gesundheitsstatus, ohne zugestellte Nachrichten erneut zu senden |
| Alert-Zustellung | Die bestehende Alert-Outbox behält ausstehende Übergänge bei und protokolliert Zustellungsfehler, einschließlich fehlender Consumer |
| Benachrichtigungstransport | Der Diagnoseadapter unterscheidet zwischen Warteschlange (queued), Duplikat, nicht verfügbarem Consumer und fehlgeschlagener Veröffentlichung |

Der Runtime-Gesundheitsstatus ist eine begrenzte Projektion dieses Daemon-Prozesses und kein zweiter persistenter Event-Store. Er speichert höchstens 100 aktive Diagnosecodes und zählt Wiederholungen. Das Daemon-Protokoll ist die persistente Aufzeichnung. Verdrängte Einträge werden als verlorene Projektionsabdeckung gemeldet; ein Neustart leert den prozesslokalen Zustand, nicht jedoch das Protokoll. Unbehandelte Fehler werden nicht automatisch als behoben deklariert. Periodische Jobs löschen ihren eigenen Befund erst nach ihrer nächsten erfolgreichen Ausführung.

Die Notfall-stderr-Grenze verwendet native synchrone Schreibvorgänge. Ein voller Datenträger, eine geschlossene Pipe oder ein nicht beschreibbarer Deskriptor kann keinen unbehandelten Stream-Fehler auslösen und den Owner beenden, während er einen anderen Fehler meldet. Fehlgeschlagene Schreibvorgänge behalten ihre Anzahl, den letzten Fehler und den Zeitstempel im `runtime-diagnostics`-Status bei, selbst nachdem der ursprüngliche Befund behoben wurde. Diese Einträge verbleiben in begrenztem Speicher; nicht verfügbarer Speicher bedeutet, dass sie nicht dauerhaft aufgezeichnet werden. Der nächste erfolgreiche Ausgabeversuch löscht den aktuellen Ausgabefehler, während der Fehlerzähler erhalten bleibt. Der Zustand der Titan-Logger-Sink und das dauerhafte Log-Journal melden ihre eigenen asynchronen Fehler und Commit-Bestätigungen; das Annehmen eines Log-Aufrufs beweist noch keine Persistenz.

Der Prozessmonitor beobachtet Exceptions, ohne Titans Shutdown-Richtlinie zu ersetzen. Eine fatale Exception wird durch das Protokollieren nicht sicher. Ein fehlerfreier Status beweist zudem nicht die Korrektheit der Anwendung: Registrieren Sie domänenspezifische Gesundheitsprüfungen und überwachen Sie deren Abdeckung. Ältere Daemons ohne den Runtime-Indikator erscheinen in `doctor` als ungeprüfte Abdeckung.

## Ein laufender Host mit einer ausgefallenen Festplatte {#host-storage-health}

*Verfügbar ab Omnitron 0.4.15.*

Ein Server kann weiterhin Anfragen beantworten, nachdem eine Seite eines Zwei-Festplatten-Spiegels ausgefallen ist. Die verbleibende Festplatte bedient Lese- und Schreibvorgänge, aber ein weiterer Ausfall kann das Array offline nehmen. Ein Diagramm des freien Speicherplatzes oder eine erfolgreiche Anwendungs-Gesundheitsprüfung kann Ihnen nicht sagen, wie viele Kopien der Daten noch vorhanden sind.

Jeder Linux-Daemon liest im Überwachungsintervall sein eigenes Kernel-Speicherinventar aus. Die integrierte Regel **Linux storage degraded** öffnet beim ersten bestätigten Fehler einen kritischen Alert. Bei einem RAID1-Spiegel können diese drei Beobachtungen im selben Vorfall auftreten.

| Kernel-Beobachtung | Interpretation für den Betreiber |
| --- | --- |
| `md0` meldet `degraded=1` und eines von zwei Mitgliedern synchron | Der Spiegel hat seine Redundanz verloren. |
| `nvme1` meldet `state=dead` | Linux kann diesen Controller nicht mehr verwenden. |
| `nvme1n1` meldet `sectors=0` | Der Namespace stellt derzeit keine nutzbare Kapazität bereit. |

Öffnen Sie **Alerts**, um den meldenden Node zu identifizieren. Mit System-Lesezugriff führt Sie **Inspect storage** direkt zum Tab **Storage** dieses Hosts. Verwenden Sie `omnitron --json system --node <node-id>`, um dieselben Daten über das authentifizierte Mesh abzurufen. Ein Kernel-Fehler identifiziert die betroffenen Geräte. Ein Hardware-Techniker kann diese Beobachtungen nutzen, um ein ausgefallenes Laufwerk von Problemen mit dem Steckplatz, dem Controller oder der Stromversorgung zu unterscheiden.

Wiederholte Stichproben aktualisieren denselben Vorfall. Ein getrennter Node, ein nicht lesbares Gerät oder ein noch im Wiederaufbau befindlicher Spiegel kann keine Wiederherstellung bestätigen. Sobald der Daemon die Wiederherstellung der betroffenen Geräte oder ihrer zugehörigen Spiegel beobachtet, zeichnet er einen Übergang zu behoben auf. Der ursprüngliche Daemon liefert kritische Übergänge über seine konfigurierte Alert-Sink aus. Der Controller zeigt den Vorfall an, sobald sich der Node synchronisiert. Aktualisieren Sie zuerst den Controller und danach die überwachten Nodes. Ältere Daemons melden möglicherweise den freien Speicherplatz, ohne den Hardware-Gesundheitszustand zu melden.

## Prozess, Gesundheit und Startvoraussetzungen {#process-health-and-start-prerequisites}

`stack list`, `stack status` und die Console zeigen den Prozesslebenszyklus getrennt vom Anwendungs-Gesundheitsstatus an. **Running** bedeutet, dass die erwarteten Prozesse online beobachtet wurden; es beweist nicht, dass ihre domänenspezifischen Prüfungen bestanden wurden. **Healthy**, **Health warning**, **Unhealthy** und **Health unknown** beschreiben diese Prüfungen. Eine absichtlich gestoppte Anwendung hat den Status **Not running** statt eines erfundenen Probe-Fehlers.

Die Stack-Detailansicht bewahrt die Anwendung, den physischen Node sowie fehlgeschlagene oder warnende Prüfungen auf. Eine fehlerfreie Replik kann keine unbeobachtete Replik auf einem anderen Node verbergen. Fehlende Messwerte und fehlgeschlagene Owner-/Node-Lesevorgänge bleiben unbekannt. Gleichzeitige lokale Stack-Reader teilen sich eine Owner-Beobachtung, und ein während dieses Lesevorgangs ersetzter Prozess kann nicht den Gesundheitsstatus des vorherigen Prozesses erben. CLI und Console verwenden dieselbe Messung über `stackHealthReading` und `healthLabel` aus `@omnitron-dev/omnitron/stack-reading`.

```typescript
import { stackHealthReading, healthLabel } from '@omnitron-dev/omnitron/stack-reading';

type StackHealthInput = Parameters<typeof stackHealthReading>[0];

export function formatStackHealth(observation?: StackHealthInput) {
  const reading = stackHealthReading(observation);
  return `${healthLabel(reading.status)}: ${reading.detail}`;
}
```

**Start prerequisites** (`stack diagnose`) ist ein separater, schreibgeschützter Preflight-Check: Er erklärt, was ein Start erfordern oder ändern würde. Er startet keine Anwendungen und kann nicht den Gesundheitszustand eines zukünftigen Starts feststellen.

## Eigentümerschaft der Stack-Infrastruktur {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` und die Stack-Diagnose der Console prüfen die Bereitstellungsautorität, bevor abgeleitete Dienste überprüft werden. Bei der Infrastruktur-Eigentümerschaft `controller` und `external` erklärt **Infrastructure ownership**, wer für Bereitstellung und Migrationen verantwortlich ist, und **Application connections** bleibt **unknown**, bis Erreichbarkeit der Endpunkte, Zugangsdaten und Schema tatsächlich geprüft wurden. Der Node erstellt keine Ersatzdatenbanken oder -container, um diesen Messwert grün zu färben. Widersprüchliche Infrastrukturdeklarationen oder eine fehlende Controller-Quellbindung blockieren die Diagnose mit einem Konfigurationsgrund. Siehe [Eigentümerschaft der Infrastruktur](./infrastructure.md#infrastructure-ownership).

## RPC-Verbindung und Replikation {#rpc-connection-and-replication}

Führen Sie `omnitron node check <id>` aus oder öffnen Sie **Nodes → Diagnostics**. Beide
verwenden denselben Verbindungsstatus. Eine laufende Anwendung, ein per SSH erreichbarer Rechner
und eine funktionierende, authentifizierte RPC-Sitzung sind voneinander getrennte Beobachtungen.

Stack- und Release-Ansichten melden **Inventar erfasst** oder **Inventar nicht verfügbar**.
Letzteres bedeutet, dass der Controller die Anwendungszuordnung (Ownership) nicht lesen
konnte; es beweist nicht, dass der Host oder der Transport offline ist. Die Topologie
behält diesen Node als **unbekannt** bei, und `stack status` meldet sein Inventar als
**nicht beobachtet**. Nutzen Sie die Node-Diagnose, um einen Verbindungsfehler von einem
nicht verfügbaren Prozesseigentümer zu unterscheiden; die Replikation kann aktiv bleiben,
während das Anwendungsinventar nicht verfügbar ist.

| Beobachtung | Bedeutung und nächster Schritt |
| --- | --- |
| Direkt / über SSH verbunden | Aktueller RPC-Heartbeat und verifizierte Service-Credentials; Replikation separat prüfen |
| Verbindungsaufbau / Authentifizierung | Der Verbindungsaufbau läuft |
| Getrennt / erneuter Versuch | Transportfehler, Bereinigungsfehler, Zeitpunkt des nächsten Versuchs und Versuchsnummer prüfen |
| Veralteter Heartbeat | Die aktuelle Erreichbarkeit ist unbekannt; ein älterer erfolgreicher Ping belegt keinen aktuellen Zustand |
| Aufholen | Die Zustellung ist aktiv, aber der älteste ausstehende Eintrag ist mindestens 60 Sekunden alt |
| Zustellung aktiv, Alter nicht verfügbar | Ein älterer Node meldet Bestätigungen, kann aber das Queue-Alter nicht nachweisen; führen Sie ein Upgrade durch, um die Verzögerung zu prüfen |
| Replikation im Rückstand | Einträge warten und seit 60 Sekunden ist keine Bestätigung eingetroffen |
| Replikation fehlgeschlagen | Gemeldeten Lese-, Ingestions- oder Bestätigungsfehler prüfen; eingereihte Einträge bleiben ausstehend |
| Replikation unbekannt | Keine aktuelle authentifizierte Verbindung und kein aktueller Replikationsmesswert verfügbar |

Der Master zieht (pullt) normalerweise alle 15 Sekunden. **Synchron** bedeutet eine leere
Queue. **Hält Schritt** erfordert sowohl eine aktuelle Bestätigung als auch einen ältesten
ausstehenden Eintrag unter 60 Sekunden. Eine frische Bestätigung allein beweist dies nicht:
Ein großer, alter Backlog kann sich noch im Aufholprozess befinden. Ältere Nodes ohne Nachweis
zum Queue-Alter zeigen **Zustellung aktiv, Queue-Alter nicht verfügbar** statt eines grünen
Sync-Status. Die Diagnosedetails enthalten `oldestPendingAgeMs`, node-lokales `lastSyncAgeMs`
(um Uhrzeitabweichungen zu vermeiden) sowie `deliveryRatePerSecond` über ein gleitendes
60-Sekunden-Fenster einschließlich Leerlaufzeit. Es zählen nur neu bestätigte Zeilen; doppelte
Bestätigungen aktualisieren den Fortschritt nicht. Lesefehler der Datenbank werden als nicht
verfügbar gemeldet, niemals als leere Queue. Das veraltete `connected`-Feld des Slaves
repräsentiert dessen optionalen Push-Kanal und ist kein Nachweis für die Master-gesteuerte
Replikation. Eine fehlgeschlagene Statusanfrage wird mit ihrem Grund als **nicht verfügbar** angezeigt.

Das optionale Telemetrie-Relay verfügt über eine eigene explizite Beobachtung, die von
CLI und Console über `relayReading(data)` aus `@omnitron-dev/omnitron/relay-reading`
identisch interpretiert wird. Ein Controller mit einem lokalen Datenbank-Aggregator
meldet **lokale Datenbank**, ohne dass ein Remote-Transport erforderlich ist. Ein gestopptes
Relay, ein fehlendes Ziel, ein Transportfehler oder verworfene Einträge bleiben sichtbar.
Worker melden **nicht zutreffend**, da ihre Logs und Metriken die dauerhafte
Replikations-Outbox nutzen; prüfen Sie dafür die oben genannten Bestätigungsnachweise. Dies
ist eine explizite Antwort des Nodes und niemals eine Schlussfolgerung aus einem fehlenden
Service-Fehler. Ältere Nodes ohne diesen Vertrag, fehlgeschlagene Authentifizierungen und
fehlgeschlagene Lesevorgänge bleiben mit einer Begründung **nicht verfügbar**, ohne
erfundene Zähler ohne Verlustmeldung.

```typescript
import { relayReading } from '@omnitron-dev/omnitron/relay-reading';

type NodeRelayStats = Parameters<typeof relayReading>[0];

export function summarizeRelay(stats: NodeRelayStats) {
  const view = relayReading(stats);
  return `[${view.state}] ${view.label} — ${view.detail}`;
}
```

Netron-Verbindungsabbrüche und Heartbeat-Fehler lösen einen erneuten Verbindungsaufbau mit
einem Backoff von 5 Sekunden bis 2 Minuten aus. Die Bereinigung von Peer und SSH-Tunnel läuft
unabhängig und hat eine kombinierte Frist von fünf Sekunden, sodass ein hängender
Verbindungsabbau keine Wiederholungsversuche blockieren kann. Eine Ersatzverbindung
authentifiziert sich erneut. `authenticated` wird erst dann wahr, nachdem dieser Peer die
Service-Credentials akzeptiert hat, und wird bei Trennung zurückgesetzt. Antworten des alten
Peers können diesen Zustand nicht überschreiben oder neue Arbeit bestätigen. RPC-Operationen
werden nicht implizit erneut ausgeführt; nur explizit wiederholbare, idempotente Operationen
nutzen einen Retry.

`OmnitronNodes.getMeshStatus()` enthält `lastHeartbeat`, `lastError`,
`reconnectAt`, `reconnectAttempt`, `cleanupError`, `syncStatus`, `syncStatusAt`,
`lastSyncStatusError`, `lastPullError` und `lastPullAt`. Diese Zeitstempel beschreiben
Beobachtungen und keine Garantien zwischen den Abfragen. Console aktualisiert einen
geöffneten Diagnosedialog alle fünf Sekunden und pausiert Anfragen, solange er ausgeblendet
oder beschäftigt ist.

## Klassische Services und abgeschlossene Arbeit {#classic-services-and-completed-work}

Anwendungen, die über `script` gestartet werden, deklarieren `readiness` in ihrem
Ecosystem-Eintrag. Ohne diese Deklaration bleiben sie im Zustand `degraded` mit
`readiness_not_configured`: `online` allein begründet noch keine Readiness. Native
Bootstrap-Anwendungen verwenden `hooks.onHealthCheck`; optionale HTTP-Probes können diese
Bewertung ergänzen.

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

Eine HTTP-Probe erfordert den erwarteten Statuscode (standardmäßig 200), lehnt Weiterleitungen
ab und gleicht optional exakte Top-Level-JSON-Felder ab. Damit wird ein deklarierter Vertrag
geprüft, nicht sämtliche Geschäftsoperationen. Verwenden Sie `/` ohne `expect` für ein
Frontend und Domänenfelder für einen Service. Antworten sind auf 64 KiB begrenzt; Diagnosen
enthalten niemals Response-Bodies oder URL-Query-Strings. Credentials in URLs werden abgelehnt.

Deklarieren Sie für einen klassischen Hintergrund-Worker eine `heartbeat`-Probe:

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

Melden Sie **nach tatsächlich abgeschlossener Arbeit**, nicht über einen von dieser Arbeit unabhängigen Timer:

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

Fehler sollten `unhealthy` mit benannten fehlgeschlagenen Prüfungen und einem Hinweis zur
Wiederherstellung veröffentlichen. Ein initialer `degraded`-Bericht kann erklären, dass der
erste Zyklus noch aussteht. Warten Sie jeden Schreibvorgang ab; der Helper ersetzt eine Datei
im Modus 0600 atomar. Außerhalb des Supervisors ist dies ein No-op, wenn kein Berichtspfad
konfiguriert ist. Es gibt keinen automatischen gesunden Heartbeat. Legen Sie das
Aktualitätslimit so fest, dass es die tatsächliche Arbeit zuzüglich des normalen
Leerlaufintervalls abdeckt; ein fehlender, veralteter, fehlerhafter oder in der Zukunft
liegender Bericht lässt die Readiness fehlschlagen.

Omnitron übergibt jedem klassischen Start `OMNITRON_HEALTH_FILE` (aufgelöst relativ zum `cwd`
der Anwendung) sowie eine neue `OMNITRON_RUN_ID`. Wrapper müssen diese Variablen weitervererben.
Ein Bericht aus einem früheren Start wird abgelehnt. Andere Sprachen können denselben
UTF-8-JSON-Vertrag atomar veröffentlichen:

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` ist die Unix-Zeit in Millisekunden zum Zeitpunkt des Abschlusses; verwenden Sie
die tatsächliche Zeit, nicht dieses Beispiel. Berichte akzeptieren 1–32 benannte Prüfungen und
höchstens 64 KiB. Symlinks und Spezialdateien werden abgelehnt. Ein Gesamtfehler lässt sich
nicht durch erfolgreiche Einzelprüfungen verbergen. Bootstrap-Worker verwenden den Health-Hook
von Titan anstelle von Heartbeat-Dateien.

Messungen werden bedarfsgesteuert durch Health-Reader ausgelöst. Gleichzeitige Lesevorgänge
teilen sich eine Probe; Ergebnisse werden für `intervalMs` (standardmäßig 5 Sekunden)
zwischengespeichert. Eine geänderte Konfiguration oder ein Neustart macht diesen Cache
ungültig. Zustandsübergänge erzeugen `application.readiness.changed`-Daemon-Log-Ereignisse.
Der CLI-Befehl `health`, deklarierte `health-check`-Probes und Console verwenden dieselben
Messwerte. Starten Sie den Worker nach dem Hinzufügen einer Heartbeat-Deklaration neu,
damit er die Channel-Variablen erhält.

### Unveränderliche Releases {#immutable-releases}

Ein Operator kann HTTP-Readiness hinzufügen, ohne ein installiertes Release zu bearbeiten.
In der Datei `~/.omnitron/config.json` des Nodes ordnet `applicationReadiness` exakt
qualifizierte App-Namen demselben Probe-Vertrag zu. Zum Beispiel:

```json
{
  "applicationReadiness": {
    "project/production/service": {
      "probes": [{ "name": "service HTTP", "type": "http", "url": "http://127.0.0.1:4720/health", "expect": { "status": "ok" } }]
    }
  }
}
```

Führen Sie dieses Feld mit der bestehenden Daemon-Konfiguration zusammen; ersetzen Sie
keine anderen Einstellungen. Ein kontrollierter Daemon-Neustart aktiviert es. Wildcards
und Heartbeat-Injektion werden abgelehnt. Dies ist ein Fallback, wenn die Anwendung keine
Readiness-Deklaration besitzt; eine anwendungseigene Deklaration hat Vorrang. Native
Domain-Health bleibt stets erhalten. Ein neues Anwendungs-Release sollte einen eigenen
Vertrag deklarieren, sodass dieser Operator-Fallback beim regulären Rollout entfernt
werden kann.

## Container-Zustand und Stack-Intent {#container-state-and-stack-intent}

Der Docker-Indikator liest Docker und die lokale Stack-Registry aus. Container eines
aktivierten oder laufenden lokalen Stacks sind erforderlich: Fehlende oder gestoppte
Container lassen die Health-Prüfung fehlschlagen. Healthchecks im Zustand unhealthy/starting
bleiben sichtbar. Ein sauber gestoppter Container eines bekannten, deaktivierten lokalen
Stacks wird als absichtlich inaktiv gemeldet; sein alter fehlgeschlagener Healthcheck wird
nicht als aktueller Fehler gewertet. Dabei werden niemals Container gestartet, gelöscht
oder neu erstellt. Ein gestoppter Container, der im **aktuellen Reconciler-Inventar**
seines aktiven Stacks fehlt, wird als ausgemustert (retired) gemeldet. Ein übereinstimmender
Stack-Name allein beweist die Ausmusterung nicht. Ein ausgemusterter Container, der noch
läuft, bleibt eine Warnung, und fehlende erforderliche Container führen weiterhin zu einem
Fehler.

Eine unbekannte Zuordnung (Ownership) ist eine Warnung und kein Beweis dafür, dass ein
Container unnötig ist. Eine nicht geladene Konfiguration, nicht registrierte Stacks und
fehlgeschlagene Lesevorgänge des Sollzustands bleiben explizit sichtbar. Prüfen Sie die
Projektkonfiguration, den Stack-Start und die Container-Logs, bevor Sie den Intent ändern.
Eine Nichtverfügbarkeit von Docker lässt den Indikator fehlschlagen, selbst wenn ein
zwischengespeicherter Reconciler-Zustand Readiness gemeldet hat. Alle gleichzeitig
auftretenden Fehlerursachen bleiben erhalten.

## Domain-Readiness {#domain-readiness}

Prozesszustand und Readiness beantworten unterschiedliche Fragen. `online` bedeutet, dass
der überwachte Prozess läuft. Ein Worker mit funktionierender Event Loop kann dennoch
nicht in der Lage sein, Daten zu committen oder seine Geschäftsoperation abzuschließen.

Implementieren Sie `hooks.onHealthCheck(app)` im Bootstrap und geben Sie den öffentlichen
`AppHealthAnswer`-Vertrag zurück:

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

Benennen Sie die fehlgeschlagene Abhängigkeit oder den betroffenen Stream. Geben Sie den
stabilen Fehlercode, den beobachteten Zustand, die Auswirkung auf den Service und die
nächste sinnvolle Prüfung an. Liefern Sie diese Angaben in `checks[].message` zurück; ein
privates `details`-Objekt wird nicht als Diagnoseprüfung weitergeleitet. Der Daemon stellt
Anwendungs-/Prozessnamen voran und überträgt dieselben Meldungen an `omnitron health <app>`
sowie an die Application-Health-Ansicht der Console.

- Prüfen Sie erfolgreiche Arbeit und Aktualität, nicht nur die reine Konnektivität. Redis
  kann auf `PING` antworten und gleichzeitig Schreibvorgänge wegen OOM ablehnen; ein
  Collector kann Events empfangen, ohne eines davon zu committen.
- Berücksichtigen Sie jeden erforderlichen Stream. Fehlende Ergebnisse, veraltete Zyklen
  und nicht lesbare Antworten dürfen nicht durch eine leere Liste oder einen Standardstatus
  als gesund gelten.
- Behalten Sie das Fehlerurteil eines Workers bei, wenn Sie ein älteres Health-Format
  adaptieren. Stufen Sie es nicht hoch, nur weil der Adapter die Ursache nicht identifizieren kann.
- Protokollieren Sie Fehler- und Wiederherstellungsübergänge mit dem strukturierten Logger
  von Titan. Geben Sie Ressourcenidentität und Nachweise an, unterdrücken Sie unveränderte
  gesunde Abfragen und vermeiden Sie Secrets sowie rohe Request-Payloads.
- Stellen Sie den gesunden Zustand erst wieder her, nachdem die erforderliche Arbeit
  erfolgreich abgeschlossen wurde. Das erneute Verbinden einer Quelle kann ein Datenfenster
  für mehrere Minuten unvollständig lassen; behalten Sie diese Erklärung bei, bis das
  Fenster nutzbar ist. Löschen Sie keine Fehlernachweise und erfinden Sie keine fehlenden Daten.

Um bereits abgeschlossene Domain-Checks ohne Wiederholung der Probes zu einer einzigen
`AppHealthAnswer` zusammenzufassen (und dabei tolerierte nicht-kritische Fehler
beizubehalten), verwenden Sie `aggregateAppHealth(checks, { running, nonCritical })`,
das von `@omnitron-dev/omnitron/health` exportiert wird.

Um erforderliche PostgreSQL-Tabellen, -Spalten und -Fremdschlüssel beim Start zu prüfen,
ohne die Omnitron-Daemon-Runtime einzubinden, importieren Sie den eigenständigen
Schema-Checker aus `@omnitron-dev/omnitron/readiness` (re-exportiert aus
`@omnitron-dev/titan-database/readiness`):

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

Platzieren Sie Diagnose-Adapter für registrierte Experimente außerhalb unveränderlicher
Worker-Artefakte. Überprüfen Sie die gepinnten Artefakte vor und nach der Aktivierung und
starten Sie nur den betroffenen Worker neu. Eine betriebliche Wiederherstellung darf nicht
stillschweigend eine neue Implementierung unter einer bestehenden Experiment-Identität
erstellen.

## Wartung mit demselben Health-Vertrag überwachen {#supervise-maintenance-with-the-same-health-contract}

Deklarieren Sie die Infrastrukturwartung als Ökosystem-Anwendung, wenn sie einen unabhängigen Lebenszyklus benötigt. Verwenden Sie Titan Scheduler für Intervalle, Überschneidungsvermeidung und das Herunterfahren. Geben Sie benannte Prüfungen über `onHealthCheck` zurück, sodass die CLI und Console dieselbe Richtlinie, den letzten abgeschlossenen Versuch, die Abhängigkeitskapazität und die Wiederherstellungsmaßnahme melden. Ein Scheduler-Tick allein ist kein Beweis dafür, dass die zugehörige Operation erfolgreich war.

Für eine dauerhafte Stream-Pipeline erfordert eine sichere Bereinigungsrichtlinie sowohl eine Altersgrenze als auch die Bestätigung durch jede Consumer Group. Prüfen Sie Gruppenpositionen und ausstehende Einträge atomar zusammen mit der Löschung; eine durch eine frühere Beobachtung berechnete Grenze kann bereits veraltet sein. Verweigern Sie die Bereinigung, wenn der erforderliche Journal-Consumer fehlt. Begrenzen Sie den Arbeitsumfang pro Zyklus und wiederholen Sie den Vorgang bei einer verlorenen Antwort, indem Sie die Grenze neu berechnen. Betreiben Sie eine wiederverwendbare Wartungskomponente standardmäßig im Beobachtungsmodus; machen Sie das aktive Löschen zu einer expliziten Deployment-Richtlinie.

Die Kapazitätswiederherstellung muss auch dann möglich bleiben, wenn normale Schreibvorgänge abgelehnt werden. Beispielsweise kann ein direkt an `XADD` gekoppeltes Stream-Trimming keinen Speicher freigeben, wenn Redis den gesamten Schreibvorgang mit OOM ablehnt. Testen Sie die unabhängige Bereinigung unter genau diesem Fehlerfall sowie bei ausstehenden Einträgen, ungelesenem Backlog, mehreren Consumern und der Erstellung von Consumern zwischen Beobachtung und Ausführung. Ein Kapazitätsindikator muss das Schreibbudget auslesen und den Fehlerzustand beibehalten, bis wieder nutzbringende Arbeit stattfindet.

Protokollieren Sie Zustandsübergänge und begrenzte Arbeitszusammenfassungen, nicht jeden erfolgreichen Poll. Zeigen Sie den reinen Beobachtungsmodus und eine blockierte Bereinigung als eingeschränkte Bereitschaft (Degraded Readiness) an – einschließlich des Grundes, warum Daten aufbewahrt wurden. Halten Sie die Wartung von unveränderlichen Anwendungsartefakten getrennt, wenn eine Änderung der Betriebsrichtlinie die registrierte Implementierung eines Experiments nicht verändern darf. Dokumentieren Sie auch die eigenen Aufbewahrungsgrenzen des Producers; ein Wartungs-Guard kann keine stärkeren Garantien zusichern als die gesamte Pipeline.

## Ein transportunabhängiger Vertrag {#one-transport-independent-contract}

Importieren Sie aus `@omnitron-dev/omnitron/diagnostics` oder in einer eigenständigen Titan-Anwendung aus `@omnitron-dev/titan/diagnostics`.

- `DiagnosticFinding`: stabile `id`, Schweregrad, Titel, Belege und optionale Abhilfemaßnahme.
- `DiagnosticEvent`: ein Befund zuzüglich `eventId`, Zeitstempel, Quelle, Ausgelöst-/Behoben-Zustand sowie optionaler Korrelations- oder Ressourcenbezeichner.
- `DiagnosticSink.deliver(event)`: gibt eine Empfangsbestätigung für Einreihung/Duplikat zurück oder lehnt ab.
- `describeError`: begrenzte, zyklussichere Formatierung verschachtelter Ursachen, einschließlich `AggregateError` und Datenbanktreibercodes. `describeError(error, 0, sensitiveValues)` schwärzt zudem übergebene Zugangsdatenwerte, bevor Meldungen oder verschachtelte Ursachen gekürzt werden; verwenden Sie dies, wenn ein Subprozessfehler Zugangsdaten als Positionsargumente enthalten kann.
- `sanitizeDiagnostic`: validiert den Vertrag, filtert Felder über eine Allowlist, schwärzt gängige Zugangsdatenformen und begrenzt Text sowie Belege vor der Zustellung.

Senden Sie ausschließlich betriebliche Fakten. Die Schwärzung von Zugangsdaten ist eine Schutzmaßnahme, keine Erlaubnis, Request-Bodies, personenbezogene Daten, SQL-Literale oder beliebige Metadaten einzubinden. Rohe Stacktraces, Header und Payload-Objekte werden vom Adapter nicht weitergeleitet.

## Optionaler Titan-Benachrichtigungsadapter {#optional-titan-notification-adapter}

Messenger-spezifische Integrationen sind bewusst getrennt. Die universelle Bridge verwendet einen konfigurierten `titan-notifications`-Transport, dessen Queue, Retry-Richtlinie und DLQ. Sie erstellt keine konkurrierende Zustell-Engine und sendet nichts, bis sie explizit verdrahtet und aufgerufen wird.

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

Registrieren Sie vor dem Veröffentlichen einen Consumer. Nachrichten verwenden den Typ `operational.diagnostic` und die Metadaten `schemaVersion: 1`. Der Standardkanal ist `diagnostics.operational`; kritische Ereignisse bzw. Fehlerereignisse fordern dringende bzw. hohe Priorität an. Die Deduplizierung verwendet die Ereignisidentität und den Zustandsübergang mit einem 24-Stunden-Transportfenster. Verwenden Sie bei Wiederholungsversuchen dieselbe Identität erneut. Eine Zustellung außerhalb dieses Fensters kann zu Duplikaten führen, und Empfänger müssen idempotent bleiben. Eine Einreihungsbestätigung quittiert lediglich den Broker. Die Consumer-Bestätigung, Wiederholungsversuche und die DLQ-Behandlung bestimmen die weitere Zustellung; eine Ende-zu-Ende-Garantie für genau einmalige Zustellung (Exactly-Once) wird nicht beansprucht.

`DiagnosticDeliveryError` bedeutet, dass kein Consumer vorhanden ist oder eine Veröffentlichung unbestätigt blieb. Ein fehlgeschlagener Stream lehnt das gesamte Fan-out ab, selbst wenn andere Streams es akzeptiert haben. Wiederholen Sie den Versuch mit derselben Ereignisidentität: Bestätigte Streams deduplizieren den Wiederholungsversuch, während fehlgeschlagene Streams ihn annehmen können. Redis-Fehler und ungültige Bestätigungen zählen niemals als Duplikate. Transportursachen werden mit Schwärzung von Zugangsdaten beibehalten, einschließlich eines Fehler-Observers, der parallel zur Veröffentlichung fehlschlägt. Dadurch kann ein bestehender dauerhafter Producer seinen ausstehenden Datensatz behalten, bis alle passenden Streams das Ereignis bestätigen.

Explizite Deduplizierungsschlüssel behalten Satzzeichen durch Prozentkodierung bei. Bei einem Upgrade starten Schlüssel, die zuvor durch Unterstrich-Ersetzung verändert wurden, ein neues Broker-Deduplizierungsfenster. Die Idempotenz der Consumer muss Wiederholungsversuche abdecken, die diese Deployment-Grenze überschreiten.

## Bestehende Omnitron-Alert-Outbox anbinden {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` konvertiert die Payload von `monitoring.alertSink` in den gemeinsamen Vertrag. Rufen Sie die Funktion aus der exponierten Methode auf, die als Ihr Alert-Sink konfiguriert ist. Sie bewahrt stabile Identitäten über Wiederholungsversuche hinweg und erzeugt getrennte Ereignisidentitäten für ausgelöste und behobene Alerts.

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

Die Alert-Outbox stellt derzeit kritische Alert-Übergänge an konfigurierte Sinks zu. Dieser Adapter leitet nicht automatisch alle Protokollzeilen oder Runtime-Befunde weiter. Sein Zeitstempel erfasst den Eingang am Adapter; die ursprüngliche Alert-Identität bleibt zur Korrelation verfügbar. Messenger-Routing, Zugangsdaten, Empfängerrichtlinien und Eskalation liegen in der Verantwortung des Consumers und müssen separat ergänzt werden.

## Checkliste für Fehlerinjektion {#failure-injection-checklist}

Testen Sie verweigerten Zugriff, eine nicht erreichbare Datenbank, einen Rollback-Fehler, einen fehlenden Alert-Consumer, einen abgelehnten Event-Handler sowie die Wiederherstellung nach jedem vorübergehenden Fehler. Prüfen Sie die ursprüngliche Ursache, den Health-Zustand und den Exit-Code und verifizieren Sie anschließend, dass Wiederholungsversuche bereits festgeschriebene Effekte nicht wiederholen. [Migrationsgarantien](migrations.md) beschreiben die Transaktions- und Prüfsummengrenzen, die von allen Framework-Schichten verwendet werden.


## Speichererschöpfung und Execution Ownership {#storage-exhaustion-and-execution-ownership}

Ein fehlgeschlagener Hintergrund-Schreibvorgang für den Zustand wird sofort beobachtet und vom residenten Owner festgehalten. Er führt nicht zu einer unbehandelten Promise-Rejection. Owner-Snapshots melden ausstehende Schreibvorgänge, die Anzahl fehlgeschlagener Schreibvorgänge und den aktuellen Persistenzfehler; `execution.state-persistence` stellt denselben Befund im Health-Status von CLI und Console bereit. Ein späterer erfolgreicher **vollständiger** Snapshot oder ein Zurücksetzen (Clear) kann die Beständigkeit des aktuellen Zustands wiederherstellen. Bis dahin lehnt der Zustands-Flush des Owners ab, und ein sauberes Herunterfahren kann nicht bestätigt werden.

Der Health-Indikator `log-sinks` meldet Ausfälle von Backend-Zielen und Byte-Lücken. `execution.log-sinks` meldet die entsprechenden Belege des residenten Owners. Gesunde Journale empfangen weiterhin Datensätze, wenn ein anderes Ziel voll ist. Erfolgreiche spätere Schreibvorgänge löschen frühere unbestätigte oder verworfene Bytes nicht, und benutzerdefinierter Transportfehlertext wird aus der Health-Antwort ausgeschlossen. Prüfen Sie die Sink-Kapazität und die aufbewahrten Journale, bevor Sie eine Aussage über historische Vollständigkeit treffen.

Ein Backend-Exit-Code von null allein beweist kein beabsichtigtes Herunterfahren der Plattform. Wenn der Owner nicht mehr vorhanden ist, verlangt der Supervisor eine `clean:true`-Quittung, die zu seiner beobachteten Owner-PID und dem aktuellen Host-Boot passt, bevor er als gestoppt beendet wird. Eine unsaubere, fehlende oder veraltete Quittung hält den Guardian mit einem Abstimmungsgrund (Reconciliation) blockiert; er startet niemals einen weiteren Owner über noch laufenden Anwendungsprozessen. Kann die eigene Zustandsdatei des Supervisors nicht geschrieben werden, behält sein privater Status diesen Persistenzfehler im Arbeitsspeicher.

Auf verwalteten Mastern mit virtuellen `storageRoots` schützt `ControllerMetricsStorage` die Host-Reserven, indem es PostgreSQL-Metrik-Schreibvorgänge unterhalb der `1/16`-Reserve-Wasserlinie zurückstellt (während Aufbewahrungsbereinigungen aktiv bleiben) und wiederholte periodische Gauges drosselt (`sampledOut` vs. `droppedSamples`; siehe [Reserveschutz für virtuelle Hosts](./observability.md#virtual-host-reserve-protection)). Vertrauenswürdige Batch-Scheduler auf Basis von [`openStorageJournal`](./infrastructure.md#trusted-storage-jobs) lösen `StorageJournalFullError` (`reason: 'limit' | 'storage'`) aus, wenn das Journal-Kontingent oder das Slot-Limit erreicht ist, stellen `declineReady` und `recoverCommitted` auf `TrustedJournal` bereit und stimmen unterbrochene Einreichungen über `reconcile(id)` auf dem Handle von `bindStorageJob(...)` ab, ohne neue Reservierungen auszugeben.
