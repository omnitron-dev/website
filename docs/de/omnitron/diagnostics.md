---
id: "de/omnitron/diagnostics"
slug: "/de/docs/omnitron/diagnostics"
title: "Betriebsdiagnose"
description: "Einen Diagnosebefund interpretieren, seine Nachweise nachverfolgen und die Wiederherstellung in der CLI oder Console überprüfen."
locale: "de"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "b73d3253f089d60e"
---

# Betriebsdiagnose {#operational-diagnostics}

Eine Diagnose muss angeben, was fehlgeschlagen ist, was beobachtet wurde und was
den Dienst wiederherstellen kann. Omnitron verwendet denselben Befund-Vertrag in
Befehlen, Runtime-Health und Benachrichtigungsadaptern. Die Erfassung bedeutet noch
keine Wiederherstellung, und die Annahme durch einen Broker bedeutet nicht, dass
eine Person eine Nachricht erhalten hat.

`doctor` prüft das vollständige interne Datenbankschema, einschließlich Titans
`metrics_samples`-Tabelle. Der reguläre Test-Typecheck stellt sicher, dass die
Liste der erforderlichen Tabellen sowohl geerbte Modultabellen als auch die
eigenen Tabellen von Omnitron abdeckt. Eine fehlende Metriktabelle ist ein
Datenbankbefund und kein gesundes leeres Diagramm.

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

`doctor --volumes-only` inspiziert eingehängte Host-Volumes bei Bedarf (gruppiert
nach Socket-Fingerabdruck, Gerät und Dateisystem-ID und kennzeichnet
`capacityVaries`, `infra.minio-capacity`, `infra.storage-reserve`,
`infra.volume-capacity` sowie `infra.health-probe`), `--compare-volumes <file>`
vergleicht einen gespeicherten Volume-Snapshot (`infra.volume-comparison`), und
`--storage-job <file>` (schließt sich gegenseitig mit `--compare-volumes` aus)
prüft eine lokale `StorageJobPolicy`-JSON-Datei gegen eine einzelne
`OmnitronInfra.observeStorage()`-Messung, ohne Speicherplatz zu reservieren
oder Schreibvorgänge zu verifizieren (`data.jobCoverage`, `writeVerified: false`,
Befund `infra.storage-job` bei unvollständiger Abdeckung; `data.complete`
spiegelt weiterhin nur die integrierten Prüfungen wider).

Die Node-Diagnose der Console zeigt dieselben Gesundheitsindikatoren wie die CLI.
Der Indikator `runtime-diagnostics` behält ungelöste Runtime-Fehler bei. Erweitern
Sie **Nachweise und Wiederherstellung**, um Ursachen, Häufigkeiten und nächste
Schritte anzuzeigen; der Protokoll-Link behält den ausgewählten Node bei. Beim
Wechseln des Nodes werden die Messwerte des vorherigen Nodes sofort gelöscht. Der
Dialog zeigt einen Ladezustand an, bis der ausgewählte Node antwortet, und eine
ältere Anfrage kann eine neuere Prüfung nicht überschreiben.

| Fehlergrenze | Nachweis und Reaktion |
| --- | --- |
| Anwendungsprozess | Titan klassifiziert Betriebsfehler und steuert das Herunterfahren; Omnitron überwacht den Prozesszustand und erfasst Protokolle |
| Daemon-Prozess | Unbehandelte Rejections, nicht abgefangene Exceptions und Startfehler erzeugen strukturierte, bereinigte Diagnosen |
| Geplante Aufgaben | Sitzungsbereinigung, Metriken, Alert-Auswertung, Fleet-Heartbeat, Log-Rotation und Replikation behalten den Fehlerzustand bis zu einem erfolgreichen Durchlauf bei |
| Startabhängigkeiten | Fehlgeschlagene Migrationen, fehlende Scheduler-Registrierung, Telemetrie, Traces und Leader Election bleiben im Gesundheitszustand sichtbar |
| Datenbank | Abfrageablehnungen, verschachtelte Ursachen, Treibercodes, Transaktions-/Rollback-Fehler und Migrationsintegrität bleiben unterscheidbar |
| Event-Observer | Asynchrone reguläre und Wildcard-Fehler erreichen den Aufrufer; Fehler in Observern des Benachrichtigungslebenszyklus verschlechtern den Gesundheitszustand, ohne zugestellte Nachrichten erneut zu senden |
| Alert-Zustellung | Die bestehende Alert-Outbox behält ausstehende Übergänge bei und protokolliert Zustellungsfehler, einschließlich fehlender Consumer |
| Benachrichtigungstransport | Der Diagnose-Adapter unterscheidet zwischen eingereiht, doppelt, nicht verfügbarem Consumer und fehlgeschlagener Veröffentlichung |

Runtime-Health ist eine begrenzte Projektion dieses Daemon-Prozesses und kein
zweiter persistenter Event-Store. Sie speichert höchstens 100 aktive
Diagnosecodes und zählt Wiederholungen. Das Daemon-Protokoll bildet die
persistente Aufzeichnung. Verdrängte Datensätze werden als verlorene
Projektionsabdeckung gemeldet; ein Neustart löscht den prozesslokalen Zustand,
nicht aber das Protokoll. Unbehandelte Fehler werden nicht automatisch als
wiederhergestellt erklärt. Periodische Jobs löschen ihren eigenen Befund erst nach
ihrer nächsten erfolgreichen Ausführung.

Die Notfall-stderr-Grenze nutzt native synchrone Schreibvorgänge. Ein voller
Datenträger, eine geschlossene Pipe oder ein nicht beschreibbarer Deskriptor
können keinen unbehandelten Stream-Fehler auslösen und den Eigentümer beenden,
während dieser einen anderen Fehler meldet. Fehlgeschlagene Schreibvorgänge
behalten ihre Anzahl, den letzten Fehler und den Zeitstempel im
`runtime-diagnostics`-Gesundheitszustand bei, selbst nachdem der ursprüngliche
Befund behoben wurde. Diese Datensätze verbleiben im begrenzten Arbeitsspeicher;
nicht verfügbarer Speicher bedeutet, dass sie nicht dauerhaft aufgezeichnet
werden. Der nächste erfolgreiche Ausgabeversuch löscht den aktuellen
Ausgabefehler, während der Fehlerzähler erhalten bleibt. Der Zustand der
Titan-Logger-Senke und das dauerhafte Log-Journal melden ihre eigenen asynchronen
Fehler und Commit-Bestätigungen; die Annahme eines Log-Aufrufs beweist noch keine
Persistenz.

Der Prozessmonitor beobachtet Exceptions, ohne Titans Shutdown-Richtlinie zu
ersetzen. Eine fatale Exception wird durch ihre Protokollierung nicht sicher. Ein
gesunder Status beweist zudem nicht die Korrektheit der Anwendung: Registrieren
Sie domänenspezifische Health-Checks und überwachen Sie deren Abdeckung. Ältere
Daemons ohne den Runtime-Indikator erscheinen in `doctor` als ungeprüfte
Abdeckung.

## Ein laufender Host mit einem ausgefallenen Datenträger {#host-storage-health}

*Verfügbar ab Omnitron 0.4.15.*

Ein Server kann weiterhin Anfragen beantworten, nachdem er eine Seite eines Spiegels aus zwei Datenträgern verloren hat. Der verbleibende Datenträger bedient Lese- und Schreibvorgänge, doch ein weiterer Ausfall kann das Array offline nehmen. Ein Diagramm zum freien Speicherplatz oder ein erfolgreicher Anwendungs-Health-Check kann Ihnen nicht sagen, wie viele Kopien der Daten noch vorhanden sind.

Jeder Linux-Daemon liest im Überwachungsintervall sein eigenes Kernel-Speicherinventar aus. Die integrierte Regel **Linux-Speicher beeinträchtigt** öffnet beim ersten bestätigten Fehler einen kritischen Alert. Bei einem RAID1-Spiegel können diese drei Beobachtungen im selben Vorfall auftreten.

| Kernel-Beobachtung | Interpretation für den Betrieb |
| --- | --- |
| `md0` meldet `degraded=1` und eines von zwei Mitgliedern als synchron | Der Spiegel hat seine Redundanz verloren. |
| `nvme1` meldet `state=dead` | Linux kann diesen Controller nicht mehr verwenden. |
| `nvme1n1` meldet `sectors=0` | Der Namespace stellt derzeit keine nutzbare Kapazität bereit. |

Öffnen Sie **Alerts**, um den meldenden Node zu identifizieren. Mit System-Lesezugriff gelangen Sie über **Speicher inspizieren** direkt zur Registerkarte **Speicher** dieses Hosts. Verwenden Sie `omnitron --json system --node <node-id>` für dieselben Daten über das authentifizierte Mesh. Ein Kernel-Fehler identifiziert die betroffenen Geräte. Technisches Personal kann anhand dieser Beobachtungen ein ausgefallenes Laufwerk von Problemen mit dem Steckplatz, dem Controller oder der Stromversorgung unterscheiden.

Wiederholte Stichproben aktualisieren denselben Vorfall. Ein getrennter Node, ein nicht lesbares Gerät oder ein sich noch im Wiederaufbau befindender Spiegel können keine Wiederherstellung bestätigen. Sobald der Daemon die Wiederherstellung der betroffenen Geräte oder der zugehörigen Spiegel beobachtet, zeichnet er einen Übergang auf „Behoben“ auf. Der ursprüngliche Daemon liefert kritische Übergänge über seine konfigurierte Alert-Senke aus. Der Controller zeigt den Vorfall an, sobald sich der Node synchronisiert. Aktualisieren Sie zuerst den Controller und danach die überwachten Nodes. Ältere Daemons können zwar den freien Speicherplatz melden, jedoch ohne den Hardware-Zustand zu berichten.

## Prozess-, Gesundheits- und Startvoraussetzungen {#process-health-and-start-prerequisites}

`stack list`, `stack status` und die Console zeigen den Prozesslebenszyklus
getrennt vom Anwendungs-Health-Status an. **Aktiv** bedeutet, dass die erwarteten
Prozesse online beobachtet wurden; es beweist nicht, dass ihre Domänenprüfungen
bestanden wurden. **Gesund**, **Gesundheitswarnung**, **Fehlerhaft** und
**Gesundheit unbekannt** beschreiben diese Prüfungen. Eine absichtlich gestoppte
Anwendung hat den Gesundheitszustand **Nicht aktiv**, anstatt einen erfundenen
Probe-Fehler auszuweisen.

Die Stack-Detailansicht bewahrt die Anwendung, den physischen Node sowie
fehlgeschlagene oder warnende Prüfungen. Eine gesunde Replik kann keine
unbeobachtete Replik auf einem anderen Node verbergen. Fehlende Messwerte und
fehlgeschlagene Lesezugriffe auf den Owner bzw. Node bleiben unbekannt.
Gleichzeitige lokale Stack-Reader teilen sich eine Owner-Beobachtung, und ein
während dieses Lesevorgangs ersetzter Prozess kann nicht den Gesundheitszustand
des vorherigen Prozesses erben. CLI und Console verwenden über `stackHealthReading`
und `healthLabel` aus `@omnitron-dev/omnitron/stack-reading` denselben Messwert.

```typescript
import { stackHealthReading, healthLabel } from '@omnitron-dev/omnitron/stack-reading';

type StackHealthInput = Parameters<typeof stackHealthReading>[0];

export function formatStackHealth(observation?: StackHealthInput) {
  const reading = stackHealthReading(observation);
  return `${healthLabel(reading.status)}: ${reading.detail}`;
}
```

**Startvoraussetzungen** (`stack diagnose`) ist eine separate, schreibgeschützte
Vorabprüfung: Sie erläutert, was ein Start erfordern oder ändern würde. Sie
startet keine Anwendungen und kann den Gesundheitszustand eines zukünftigen Starts
nicht feststellen.

## Infrastruktur-Zuständigkeit des Stacks {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` und die Stack-Diagnose der Console
prüfen die Bereitstellungsautorität, bevor abgeleitete Dienste überprüft werden.
Bei der Infrastruktur-Zuständigkeit `controller` und `external` erläutert
**Infrastruktur-Zuständigkeit**, wer für Bereitstellung und Migrationen
verantwortlich ist, und **Anwendungsverbindungen** bleibt **unbekannt**, bis
Erreichbarkeit des Endpunkts, Zugangsdaten und Schema tatsächlich geprüft wurden.
Der Node legt keine Ersatzdatenbanken oder -Container an, um diesen Messwert grün
zu färben. Widersprüchliche Infrastruktur-Deklarationen oder eine fehlende
Controller-Quellbindung blockieren die Diagnose mit einem Konfigurationsgrund.
Siehe [Infrastruktur-Zuständigkeit](./infrastructure.md#infrastructure-ownership).

## RPC-Verbindung und Replikation {#rpc-connection-and-replication}

Führen Sie `omnitron node check <id>` aus oder öffnen Sie **Nodes → Diagnostics**. Beide verwenden
denselben Verbindungsmesswert. Eine laufende Anwendung, ein per SSH erreichbarer Rechner und eine
funktionierende authentifizierte RPC-Sitzung sind separate Beobachtungen.

Stack- und Release-Ansichten melden **Inventar erfasst** oder **Inventar nicht verfügbar**.
Letzteres bedeutet, dass der Controller die Anwendungszuordnung nicht auslesen konnte; es beweist
nicht, dass der Host oder der Transport offline ist. Die Topologie führt diesen Node weiterhin als
**unbekannt**, und `stack status` meldet sein Inventar als **unbeobachtet**. Nutzen Sie die
Node-Diagnose, um einen Verbindungsfehler von einem nicht verfügbaren Prozess-Owner zu
unterscheiden; die Replikation kann aktiv bleiben, während das Anwendungsinventar nicht verfügbar ist.

| Beobachtung | Bedeutung und nächster Schritt |
| --- | --- |
| Direkt / über SSH verbunden | Aktueller RPC-Heartbeat und ein verifiziertes Service-Credential; prüfen Sie die Replikation separat |
| Verbindungsaufbau / Authentifizierung | Der Verbindungsaufbau läuft gerade |
| Getrennt / erneuter Versuch | Lesen Sie den Transportfehler, den Cleanup-Fehler, den Zeitpunkt des nächsten Versuchs und die Versuchsnummer aus |
| Veralteter Heartbeat | Die aktuelle Erreichbarkeit ist unbekannt; ein alter erfolgreicher Ping bedeutet keinen aktuellen Gesundheitszustand |
| Holt auf | Die Zustellung ist aktiv, aber der älteste ausstehende Eintrag ist mindestens 60 Sekunden alt |
| Zustellung aktiv, Alter nicht verfügbar | Ein älterer Node meldet Bestätigungen (Acknowledgements), kann aber das Warteschlangenalter nicht belegen; aktualisieren Sie ihn, um den Rückstand zu überprüfen |
| Replikation im Rückstand | Einträge warten und seit 60 Sekunden ist keine Bestätigung eingetroffen |
| Replikation fehlerhaft | Prüfen Sie den gemeldeten Lese-, Ingestions- oder Bestätigungsfehler; eingereihte Einträge bleiben ausstehend |
| Replikation unbekannt | Es liegt weder eine aktuelle authentifizierte Verbindung noch ein frischer Replikationsmesswert vor |

Der Master zieht normalerweise alle 15 Sekunden per Pull ab. **Synchron** bedeutet eine leere Warteschlange.
**Hält Schritt** erfordert sowohl eine aktuelle Bestätigung als auch einen ältesten ausstehenden Eintrag
unter 60 Sekunden. Eine frische Bestätigung allein beweist dies nicht: Ein großer alter
Rückstand kann noch beim Aufholen sein. Ältere Nodes ohne Nachweis zum Warteschlangenalter zeigen
**Zustellung aktiv, Warteschlangenalter nicht verfügbar** statt eines grünen Sync-Status.
Das Diagnosedetail umfasst `oldestPendingAgeMs`, das Node-lokale `lastSyncAgeMs`
(um Taktabweichungen zu vermeiden) sowie `deliveryRatePerSecond` über ein gleitendes 60-Sekunden-Fenster
einschließlich Leerlaufzeit. Nur neu bestätigte Zeilen fließen ein; doppelte
Bestätigungen aktualisieren den Fortschritt nicht. Datenbank-Lesefehler werden als
nicht verfügbar weitergegeben, niemals als leere Warteschlange. Das Legacy-Feld `connected` des Slaves
steht für seinen optionalen Push-Kanal und ist kein Nachweis für eine Master-gesteuerte
Replikation. Eine fehlgeschlagene Statusanfrage wird als **nicht verfügbar** samt Begründung angezeigt.

Das optionale Telemetrie-Relay besitzt eine eigene explizite Beobachtung, die von CLI und Console
über `relayReading(data)` aus `@omnitron-dev/omnitron/relay-reading` identisch interpretiert wird.
Ein Controller, der einen lokalen Datenbank-Aggregator nutzt, meldet **lokale Datenbank**, ohne dass ein
Remote-Transport erforderlich ist. Ein gestopptes Relay, ein fehlendes Ziel, ein Transportfehler oder verworfene
Einträge bleiben sichtbar. Worker melden **nicht zutreffend**, da ihre Logs und
Metriken die dauerhafte Replikations-Outbox verwenden; prüfen Sie deren Bestätigungsnachweis
oben. Dies ist eine explizite Antwort des Nodes und niemals eine Schlussfolgerung aus einem Fehler
wegen eines fehlenden Services. Ältere Nodes ohne diesen Vertrag, fehlgeschlagene Authentifizierungen und fehlgeschlagene Lesevorgänge
bleiben mit Angabe eines Grundes **nicht verfügbar**, ohne erfundene Zero-Loss-Zähler.

```typescript
import { relayReading } from '@omnitron-dev/omnitron/relay-reading';

type NodeRelayStats = Parameters<typeof relayReading>[0];

export function summarizeRelay(stats: NodeRelayStats) {
  const view = relayReading(stats);
  return `[${view.state}] ${view.label} — ${view.detail}`;
}
```

Netron-Verbindungsabbrüche und fehlgeschlagene Heartbeats lösen eine Wiederverbindung mit einem Backoff
von 5 Sekunden bis 2 Minuten aus. Die Bereinigung von Peer und SSH-Tunnel läuft unabhängig und
hat ein gemeinsames Zeitlimit von fünf Sekunden, sodass ein hängendes Schließen keine erneuten Versuche blockieren kann.
Eine Ersatzverbindung authentifiziert sich erneut. `authenticated` nimmt erst dann den Wert true an,
nachdem dieser Peer das Service-Credential akzeptiert hat, und wird bei einem Verbindungsabbruch zurückgesetzt. Antworten vom alten Peer können
seinen Zustand nicht überschreiben oder neue Arbeit bestätigen. RPC-Operationen werden nicht
implizit wiederholt; nur explizit wiederholbare, idempotente Operationen nutzen Retries.

`OmnitronNodes.getMeshStatus()` enthält `lastHeartbeat`, `lastError`,
`reconnectAt`, `reconnectAttempt`, `cleanupError`, `syncStatus`, `syncStatusAt`,
`lastSyncStatusError`, `lastPullError` und `lastPullAt`. Diese Zeitstempel beschreiben
Beobachtungen, keine Garantien zwischen Abfragen. Die Console aktualisiert einen geöffneten
Diagnosedialog alle fünf Sekunden und pausiert Anfragen, solange er verborgen oder beschäftigt ist.

## Klassische Services und abgeschlossene Arbeit {#classic-services-and-completed-work}

Anwendungen, die über `script` gestartet werden, deklarieren `readiness` in ihrem Ecosystem-Eintrag.
Ohne diese Angabe bleiben sie im Zustand `degraded` mit `readiness_not_configured`:
`online` allein begründet keine Readiness. Native Bootstrap-Anwendungen verwenden
`hooks.onHealthCheck`; optionale HTTP-Probes können diese Bewertung ergänzen.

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

Eine HTTP-Probe erfordert den erwarteten Status (standardmäßig 200), lehnt Weiterleitungen ab
und gleicht optional exakte Top-Level-JSON-Felder ab. Damit wird ein deklarierter Vertrag geprüft,
nicht sämtliche Geschäftsprozesse. Verwenden Sie `/` ohne `expect` für ein Frontend;
verwenden Sie Domänenfelder für einen Service. Antworten sind auf 64 KiB begrenzt; Diagnosen
enthalten niemals Response-Bodies oder URL-Query-Strings. URL-Zugangsdaten werden abgelehnt.

Deklarieren Sie für einen klassischen Hintergrund-Worker eine `heartbeat`-Probe:

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

Melden Sie den Status **nach real abgeschlossener Arbeit**, nicht über einen von dieser Arbeit unabhängigen Timer:

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

Fehler sollten `unhealthy` mit benannten fehlgeschlagenen Checks und einem Hinweis zur Wiederherstellung veröffentlichen.
Eine anfängliche `degraded`-Meldung kann erklären, dass der erste Zyklus noch aussteht.
Warten Sie jeden Schreibvorgang ab; der Helper ersetzt atomar eine Datei mit Modus 0600. Außerhalb des
Supervisors ist dies ein No-op, wenn kein Berichtspfad konfiguriert ist. Es gibt keinen automatischen
Healthy-Heartbeat. Legen Sie das Aktualitätslimit so fest, dass es die tatsächliche Arbeit zuzüglich ihres normalen
Leerlaufintervalls abdeckt; ein fehlender, veralteter, fehlerhafter oder in der Zukunft liegender Bericht lässt die Readiness fehlschlagen.

Omnitron übergibt `OMNITRON_HEALTH_FILE` (aufgelöst relativ zum `cwd` der Anwendung)
sowie eine frische `OMNITRON_RUN_ID` an jeden klassischen Start. Wrapper müssen diese
Variablen erben. Ein Bericht aus einem früheren Start wird abgelehnt. Andere Sprachen können
denselben UTF-8-JSON-Vertrag atomar veröffentlichen:

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` ist die Unix-Zeit in Millisekunden bei Abschluss; verwenden Sie die tatsächliche Zeit,
nicht dieses Beispiel. Berichte akzeptieren 1–32 benannte Checks und höchstens 64 KiB. Symlinks
und Spezialdateien werden abgelehnt. Ein Gesamtfehler lässt sich nicht durch erfolgreiche Checks
verbergen. Bootstrap-Worker verwenden den Health-Hook von Titan anstelle von Heartbeat-Dateien.

Messungen werden bedarfsgesteuert durch Health-Reader ausgelöst. Gleichzeitige Lesevorgänge teilen sich eine
Probe; Ergebnisse werden für `intervalMs` (standardmäßig 5 Sekunden) zwischengespeichert. Eine geänderte
Konfiguration oder ein Neustart macht diesen Cache ungültig. Zustandsübergänge erzeugen
`application.readiness.changed`-Daemon-Log-Events. CLI `health`, deklarierte
`health-check`-Probes und die Console nutzen dieselben Messwerte. Starten Sie nach dem Hinzufügen einer
Heartbeat-Deklaration den jeweiligen Worker neu, damit er die Kanalvariablen erhält.

### Unveränderliche Releases {#immutable-releases}

Ein Operator kann HTTP-Readiness hinzufügen, ohne ein installiertes Release zu bearbeiten. In der
`~/.omnitron/config.json` des Nodes ordnet `applicationReadiness` exakte qualifizierte App-Namen
demselben Probe-Vertrag zu. Zum Beispiel:

```json
{
  "applicationReadiness": {
    "project/production/service": {
      "probes": [{ "name": "service HTTP", "type": "http", "url": "http://127.0.0.1:4720/health", "expect": { "status": "ok" } }]
    }
  }
}
```

Fügen Sie dieses Feld in die bestehende Daemon-Konfiguration ein; ersetzen Sie keine anderen
Einstellungen. Ein kontrollierter Neustart des Daemons aktiviert es. Platzhalter und Heartbeat-Injektion
werden abgelehnt. Dies ist ein Fallback, wenn die Anwendung keine Readiness-Deklaration
besitzt; eine anwendungseigene Deklaration hat Vorrang. Native Domänen-Health
bleibt stets erhalten. Ein neues Anwendungs-Release sollte seinen eigenen Vertrag deklarieren,
sodass dieser Operator-Fallback während eines regulären Rollouts entfernt werden kann.

## Container-Status und Stack-Intent {#container-state-and-stack-intent}

Der Docker-Indikator liest Docker und das lokale Stack-Register aus. Container eines
aktivierten oder laufenden lokalen Stacks sind erforderlich: Fehlende oder gestoppte Container lassen
den Health-Check fehlschlagen. Healthchecks im Zustand Unhealthy oder Starting bleiben sichtbar. Ein sauber gestoppter
Container eines bekannten deaktivierten lokalen Stacks wird als absichtlich inaktiv gemeldet;
sein alter fehlgeschlagener Healthcheck wird nicht als aktueller Fehler gewertet. Dabei werden niemals
Container gestartet, gelöscht oder neu erstellt. Ein gestoppter Container, der im **aktuellen Reconciler-Inventar**
seines aktiven Stacks fehlt, wird als ausgemustert gemeldet. Ein übereinstimmender
Stack-Name allein beweist keine Ausmusterung. Ein noch laufender ausgemusterter Container
bleibt eine Warnung, und fehlende erforderliche Container schlagen weiterhin fehl.

Eine unbekannte Zuordnung ist eine Warnung und kein Beleg dafür, dass ein Container unnötig ist.
Nicht geladene Konfigurationen, nicht registrierte Stacks und fehlgeschlagene Lesevorgänge des Sollzustands bleiben
explizit sichtbar. Prüfen Sie Projektkonfiguration, Stack-Start und Container-Logs, bevor Sie
den Intent ändern. Ist Docker nicht verfügbar, schlägt der Indikator selbst dann fehl, wenn ein zwischengespeicherter
Reconciler-Status Readiness gemeldet hat. Alle gleichzeitig auftretenden Fehlerursachen bleiben erhalten.

## Domänen-Readiness {#domain-readiness}

Prozesszustand und Readiness beantworten unterschiedliche Fragen. `online` bedeutet, dass der
überwachte Prozess läuft. Ein Worker mit funktionierender Event-Loop kann dennoch
außerstande sein, Daten zu committen oder seinen Geschäftsprozess abzuschließen.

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

Benennen Sie die fehlgeschlagene Abhängigkeit oder den fehlgeschlagenen Stream. Geben Sie den stabilen Fehlercode, den beobachteten
Zustand, die Auswirkung auf den Service und den nächsten sinnvollen Prüfschritt an. Geben Sie diese Informationen in
`checks[].message` zurück; ein privates `details`-Objekt wird nicht als Diagnose-Check weitergeleitet.
Der Daemon stellt Anwendungs- und Prozessnamen voran und überträgt dieselben
Meldungen an `omnitron health <app>` sowie an die Anwendungs-Health-Ansicht der Console.

- Prüfen Sie erfolgreiche Arbeit und Aktualität, nicht allein die Konnektivität. Redis kann auf
  `PING` antworten und gleichzeitig Schreibvorgänge mit OOM ablehnen; ein Collector kann Events empfangen,
  ohne eines davon zu committen.
- Berücksichtigen Sie jeden erforderlichen Stream. Fehlende Ergebnisse, veraltete Zyklen und unlesbare
  Antworten dürfen nicht durch eine leere Liste oder einen Standardstatus als healthy gelten.
- Behalten Sie die Fehlerbewertung eines Workers bei, wenn Sie eine ältere Health-Struktur adaptieren. Stufen Sie ihn nicht
  hoch, nur weil der Adapter die Ursache nicht identifizieren kann.
- Protokollieren Sie Fehler- und Wiederherstellungsübergänge mit dem strukturierten Logger von Titan. Fügen Sie
  Ressourcenidentität und Nachweise hinzu, unterdrücken Sie unveränderte Healthy-Abfragen und vermeiden Sie
  Secrets sowie rohe Request-Payloads.
- Stellen Sie den Healthy-Status erst wieder her, nachdem die erforderliche Arbeit erfolgreich war. Das erneute Verbinden einer Quelle
  kann ein Datenfenster über mehrere Minuten unvollständig lassen; behalten Sie diese Erklärung bei,
  bis das Fenster nutzbar ist. Löschen Sie keine Fehlernachweise und erfinden Sie keine fehlenden Daten.

Um bereits abgeschlossene Domänen-Checks ohne erneute Probes zu einer einzigen `AppHealthAnswer` zusammenzufassen
(und dabei tolerierte nicht-kritische Fehler beizubehalten), verwenden Sie
`aggregateAppHealth(checks, { running, nonCritical })`, das aus
`@omnitron-dev/omnitron/health` exportiert wird.

Um erforderliche PostgreSQL-Tabellen, Spalten und Fremdschlüssel beim Start zu überprüfen,
ohne die Omnitron-Daemon-Runtime einzubinden, importieren Sie den eigenständigen Schema-Checker
aus `@omnitron-dev/omnitron/readiness` (re-exportiert aus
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

Platzieren Sie bei registrierten Experimenten Diagnose-Adapter außerhalb unveränderlicher Worker-Artefakte.
Überprüfen Sie die gepinnten Artefakte vor und nach der Aktivierung und starten Sie
nur den betroffenen Worker neu. Eine betriebliche Wiederherstellung darf nicht stillschweigend eine neue
Implementierung unter einer bestehenden Experiment-Identität erstellen.

## Wartung mit demselben Health-Vertrag überwachen {#supervise-maintenance-with-the-same-health-contract}

Deklarieren Sie die Infrastrukturwartung als Ökosystem-Anwendung, wenn sie einen
unabhängigen Lebenszyklus benötigt. Nutzen Sie den Titan Scheduler für Intervalle,
Überlappungsvermeidung und das Herunterfahren. Geben Sie benannte Prüfungen über
`onHealthCheck` zurück, sodass CLI und Console dieselbe Richtlinie, den letzten
abgeschlossenen Versuch, die Kapazität der Abhängigkeit und die
Wiederherstellungsaktion melden. Ein Scheduler-Tick allein ist noch kein Beweis
dafür, dass der Vorgang erfolgreich war.

Für eine dauerhafte Stream-Pipeline erfordert eine sichere Bereinigungsrichtlinie
sowohl eine Altersgrenze als auch die Bestätigung durch jede Consumer Group.
Prüfen Sie Gruppenpositionen und ausstehende Einträge atomar zusammen mit der
Löschung; eine aus einer früheren Beobachtung berechnete Grenze kann bereits
veraltet sein. Verweigern Sie die Bereinigung, wenn der erforderliche
Journal-Consumer fehlt. Begrenzen Sie den Arbeitsumfang pro Zyklus und wiederholen
Sie den Vorgang nach einer verlorenen Antwort durch Neuberechnung der Grenze.
Setzen Sie eine wiederverwendbare Wartungskomponente standardmäßig in den
Beobachtungsmodus und machen Sie die aktive Löschung zu einer expliziten
Deployment-Richtlinie.

Die Kapazitätswiederherstellung muss auch dann möglich bleiben, wenn normale
Schreibvorgänge abgelehnt werden. Beispielsweise kann an `XADD` angehängtes
Inline-Stream-Trimming keinen Speicher freigeben, wenn Redis den gesamten
Schreibvorgang mit OOM ablehnt. Testen Sie die unabhängige Bereinigung unter
diesem tatsächlichen Fehler sowie mit ausstehenden Einträgen, ungelesenem
Backlog, mehreren Consumern und der Erstellung neuer Consumer zwischen Beobachtung
und Ausführung. Ein Kapazitätsindikator muss das Schreibbudget auslesen und den
Fehlerstatus beibehalten, bis wieder nutzbare Arbeit stattfindet.

Protokollieren Sie Zustandsübergänge und begrenzte Arbeitszusammenfassungen, nicht
jeden erfolgreichen Poll. Zeigen Sie den reinen Beobachtungsmodus und eine
blockierte Bereinigung als beeinträchtigte Bereitschaft (degraded readiness)
zusammen mit dem Grund für die Aufbewahrung der Daten an. Halten Sie die Wartung
von unveränderlichen Anwendungsartefakten getrennt, wenn eine Änderung der
Betriebsrichtlinie die registrierte Implementierung eines Experiments nicht
verändern darf. Dokumentieren Sie auch die eigenen Aufbewahrungsgrenzen des
Producers; eine Wartungsabsicherung kann keine stärkeren Garantien zusichern als
die gesamte Pipeline.

## Ein transportunabhängiger Vertrag {#one-transport-independent-contract}

Importieren Sie aus `@omnitron-dev/omnitron/diagnostics` oder in einer
eigenständigen Titan-Anwendung aus `@omnitron-dev/titan/diagnostics`.

- `DiagnosticFinding`: stabile `id`, Schweregrad, Titel, Nachweis (Evidence)
  und optionale Abhilfemaßnahme.
- `DiagnosticEvent`: ein Finding sowie `eventId`, Zeitstempel, Quelle,
  Raised-/Resolved-Zustand und optionale Korrelations- oder
  Ressourcen-Identifier.
- `DiagnosticSink.deliver(event)`: gibt eine Empfangsbestätigung für die
  Warteschlange bzw. ein Duplikat zurück oder lehnt ab.
- `describeError`: begrenzte, zyklussichere Formatierung verschachtelter
  Fehlerursachen einschließlich `AggregateError` und Datenbanktreibercodes.
  `describeError(error, 0, sensitiveValues)` schwärzt außerdem übergebene
  Zugangsdatenwerte, bevor Meldungen oder verschachtelte Ursachen gekürzt werden;
  verwenden Sie dies, wenn ein Subprozessfehler Zugangsdaten als
  Positionsargumente enthalten kann.
- `sanitizeDiagnostic`: validiert den Vertrag, wendet eine Allowlist auf Felder
  an, schwärzt gängige Zugangsdatenformen und begrenzt Text sowie Nachweise vor
  der Zustellung.

Senden Sie ausschließlich betriebliche Fakten. Das Schwärzen von Zugangsdaten ist
eine Schutzmaßnahme und keine Erlaubnis, Request-Bodies, personenbezogene Daten,
SQL-Literale oder beliebige Metadaten einzubeziehen. Rohe Stack-Traces, Header und
Payload-Objekte werden vom Adapter nicht weitergeleitet.

## Optionaler Titan-Benachrichtigungsadapter {#optional-titan-notification-adapter}

Messenger-spezifische Integrationen sind bewusst getrennt gehalten. Die
universelle Bridge nutzt einen konfigurierten `titan-notifications`-Transport,
dessen Warteschlange, Retry-Richtlinie und DLQ. Sie erstellt keine konkurrierende
Zustell-Engine und sendet nichts, bis sie explizit verdrahtet und aufgerufen
wird.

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

Registrieren Sie vor dem Veröffentlichen einen Consumer. Nachrichten verwenden den
Typ `operational.diagnostic` und die Metadaten `schemaVersion: 1`. Der
Standardkanal ist `diagnostics.operational`; kritische Ereignisse bzw.
Fehlerereignisse fordern eine dringende/hohe Priorität an. Die Deduplizierung
nutzt die Ereignisidentität und den Zustandsübergang mit einem
24-Stunden-Transportfenster. Verwenden Sie bei Wiederholungsversuchen (Retries)
dieselbe Identität erneut. Eine Zustellung außerhalb dieses Fensters kann zu
Duplikaten führen, und Empfänger müssen idempotent bleiben. Eine
Warteschlangen-Quittung bestätigt nur den Broker. Consumer-Bestätigung, Retries
und DLQ-Handling bestimmen die weitere Zustellung; eine
Ende-zu-Ende-Exactly-Once-Garantie wird nicht beansprucht.

`DiagnosticDeliveryError` bedeutet, dass kein Consumer vorhanden ist oder eine
Veröffentlichung unbestätigt blieb. Ein fehlgeschlagener Stream lehnt das gesamte
Fan-out ab, selbst wenn andere Streams es akzeptiert haben. Wiederholen Sie den
Versuch mit derselben Ereignisidentität: Bestätigte Streams deduplizieren den
Retry, während fehlgeschlagene Streams ihn annehmen können. Redis-Fehler und
ungültige Bestätigungen zählen niemals als Duplikate. Transportursachen werden
mit geschwärzten Zugangsdaten beibehalten, einschließlich eines Fehler-Observers,
der parallel zur Veröffentlichung fehlschlägt. Dadurch kann ein bestehender
dauerhafter Producer seinen ausstehenden Datensatz behalten, bis alle passenden
Streams das Ereignis bestätigen.

Explizite Deduplizierungsschlüssel behalten Interpunktionszeichen durch
Prozentkodierung bei. Bei einem Upgrade starten Schlüssel, die zuvor durch
Unterstrich-Ersetzung verändert wurden, ein neues
Broker-Deduplizierungsfenster. Die Idempotenz der Consumer muss Retries
abdecken, die diese Deployment-Grenze überschreiten.

## Bestehende Omnitron-Alert-Outbox anbinden {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` konvertiert die Payload von
`monitoring.alertSink` in den gemeinsamen Vertrag. Rufen Sie die Funktion aus der
exponierten Methode auf, die als Ihr Alert Sink konfiguriert ist. Sie bewahrt
stabile Identitäten über Retries hinweg und erzeugt getrennte
Ereignisidentitäten für ausgelöste und behobene Zustände (firing/resolved).

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

Die Alert-Outbox stellt derzeit kritische Alert-Übergänge an konfigurierte Sinks
zu. Dieser Adapter leitet nicht automatisch alle Logzeilen oder Runtime-Findings
weiter. Sein Zeitstempel erfasst den Eingang am Adapter; die ursprüngliche
Alert-Identität bleibt für die Korrelation verfügbar. Messenger-Routing,
Zugangsdaten, Empfängerrichtlinien und Eskalation liegen in der Verantwortung des
Consumers und müssen separat ergänzt werden.

## Checkliste für Failure Injection {#failure-injection-checklist}

Testen Sie verweigerten Zugriff, eine nicht erreichbare Datenbank, einen
Rollback-Fehler, einen fehlenden Alert-Consumer, einen abgelehnten Event-Handler
sowie die Wiederherstellung nach jedem vorübergehenden Fehler. Prüfen Sie die
ursprüngliche Ursache, den Health-Zustand und den Exit-Code und verifizieren Sie
anschließend, dass Retries keine bereits festgeschriebenen Effekte wiederholen.
Die [Migrationsgarantien](migrations.md) beschreiben die Transaktions- und
Prüfsummengrenzen, die von allen Framework-Schichten verwendet werden.


## Speichererschöpfung und Execution Ownership {#storage-exhaustion-and-execution-ownership}

Ein fehlgeschlagener Hintergrund-Schreibvorgang des Zustands wird sofort erkannt
und vom residenten Owner beibehalten. Er wird nicht zu einer unbehandelten
Promise Rejection. Owner-Snapshots melden ausstehende Schreibvorgänge, die Anzahl
fehlgeschlagener Schreibvorgänge und den aktuellen Persistenzfehler;
`execution.state-persistence` stellt dasselbe Finding im Health-Status von CLI
und Console bereit. Ein späterer erfolgreicher **vollständiger** Snapshot oder ein
Clear kann die aktuelle Dauerhaftigkeit des Zustands wiederherstellen. Bis dahin
lehnt der State-Flush des Owners ab, und ein sauberes Herunterfahren kann nicht
zertifiziert werden.

Der Health-Indikator `log-sinks` meldet Fehler von Backend-Zielen und Byte-Lücken.
`execution.log-sinks` meldet die entsprechenden Nachweise des residenten Owners.
Gesunde Journale empfangen weiterhin Datensätze, wenn ein anderes Ziel voll ist.
Spätere erfolgreiche Schreibvorgänge löschen frühere unbestätigte oder verworfene
Bytes nicht, und benutzerdefinierter Transportfehlertext wird aus der
Health-Antwort ausgeschlossen. Prüfen Sie die Sink-Kapazität und die
aufbewahrten Journale, bevor Sie eine Aussage zur historischen Vollständigkeit
treffen.

Ein Backend-Exit-Code von null allein beweist noch kein beabsichtigtes
Herunterfahren der Plattform. Wenn der Owner beendet ist, verlangt der Supervisor
vor dem Beenden als gestoppt eine Quittung mit `clean:true`, die zu der
beobachteten Owner-PID und dem aktuellen Host-Boot passt. Eine unsaubere,
fehlende oder veraltete Quittung hält den Guardian mit einem Abgleichsgrund
(Reconciliation Reason) blockiert; er startet niemals einen weiteren Owner über
noch laufende Anwendungsprozesse hinweg. Kann die eigene Zustandsdatei des
Supervisors nicht geschrieben werden, behält sein privater Status diesen
Persistenzfehler im Arbeitsspeicher bei.

Auf verwalteten Mastern mit virtuellen `storageRoots` schützt
`ControllerMetricsStorage` die Host-Reserven, indem
PostgreSQL-Metrikschreibvorgänge unterhalb der `1/16`-Reserve-Wasserlinie
zurückgestellt werden (während Aufbewahrungsbereinigungen aktiv bleiben) und
wiederholte periodische Gauges gedrosselt werden (`sampledOut` vs.
`droppedSamples`; siehe
[Reserveschutz für virtuelle Hosts](./observability.md#virtual-host-reserve-protection)).
Vertrauenswürdige Batch-Scheduler auf Basis von
[`openStorageJournal`](./infrastructure.md#trusted-storage-jobs) lösen
`StorageJournalFullError` (`reason: 'limit' | 'storage'`) aus, wenn die
Journal-Quote oder das Slot-Limit erreicht ist, behalten bereite versionierte
Reservierungen über Kapazitätsablehnungen hinweg bis zum verifizierten Widerruf
über `declineReady` bei, stellen `recoverCommitted` sowie schreibgeschütztes
`readObligation` und `readClaim` (für nachgewiesene `storage-job/2`-Freigaben)
auf `TrustedJournal` bereit, gleichen unterbrochene Einreichungen über
`reconcile(id)` auf dem `bindStorageJob(...)`-Handle ab, ohne neue
Reservierungen auszustellen, und binden dedizierte vertrauenswürdige Worker über
`@omnitron-dev/omnitron/storage-bootstrap` an.
