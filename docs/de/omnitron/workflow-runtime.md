---
id: "de/omnitron/workflow-runtime"
slug: "/de/docs/omnitron/workflow-runtime"
title: "Automatisierungs-Runtime — Design"
description: "Ein vorgeschlagener Ausführungsvertrag für typisierte visuelle Automatisierung, beständige Workflows, private Agenten und unabhängig betriebene Projekte."
locale: "de"
canonicalId: "omnitron/workflow-runtime"
canonicalSha256: "eccc4b83fca20b1d"
---

# Ein Automatisierungssystem, von der Absicht bis zur Wiederherstellung {#one-automation-system-from-intent-to-recovery}

:::info{title="Designvorschlag — 16. November 2026"}
Für eine funktionierende Automatisierung in 0.4.15 beginnen Sie mit [Event-Flows](./flows.md) oder [Pipelines](./automation.md). Dieser Vorschlag behandelt beständige Wartezeiten, Replay und weitere Ausführungsgarantien, die über diese ausgelieferten Funktionen hinausgehen. [Agent Studio](./studio.md) erläutert, wie ein Team Aufgaben für einen Controller vorschlägt.
:::

Ein nützliches Automatisierungssystem verbindet Ereignisse, Daten, Code und menschliche Entscheidungen.
Ein verlässliches System erklärt darüber hinaus nach einem Fehler, was passiert ist, welche Änderungen
wiederholt werden können und wer die nächste Aktion autorisieren darf. Das Ziel von Omnitron ist es,
diesen vollständigen Pfad auf einer Infrastruktur bereitzustellen, die von ihrem Betreiber kontrolliert wird.

Das Ziel geht über eine bloße Sammlung von Integrationsknoten hinaus: einen Service erstellen,
ihn betreiben, seine Geschäftsprozesse automatisieren und ihn von Agenten innerhalb eines einzigen
expliziten Berechtigungs- und Nachweismodells verbessern lassen. Die Funktionsvielfalt muss aus der
Komposition einer kleinen Menge zuverlässiger Primitive entstehen, nicht aus einer separaten Engine
für jede Schnittstelle.

## Was wir erreichen und was wir beweisen müssen {#comparison}

Die Referenzdokumentation wurde am 16. November 2026 geprüft. Im Folgenden finden Sie einen
Anforderungsvergleich, kein Benchmark-Ergebnis und keine Behauptung, dass Omnitron diese Produkte
bereits übertrifft. Editionen und Deployment-Konfigurationen spielen eine Rolle. Mehrere Referenzen
unterstützen Self-Hosting; Datenschutz wird nicht allein durch die Verwendung dieses Begriffs gewährleistet.

| Referenzfunktion | Basis, die Omnitron erfüllen muss | Vorgeschlagene zusätzliche Abnahmebedingung |
| --- | --- | --- |
| [Node-RED Message-Flows und wiederverwendbare Subflows](https://nodered.org/docs/user-guide/editor/workspace/subflows) | Ereignisse, Komposition, nachvollziehbare Verdrahtung und wiederverwendbare Definitionen | Typisierte Ports, versionierte Subflow-Verträge und begrenztes Überlastverhalten, das vor dem Deployment sichtbar ist |
| [Node-RED Scoped Context](https://nodered.org/docs/user-guide/context) | Zustand passend für Knoten-, Flow- und gemeinsame Nutzung | Explizite Beständigkeit und Isolation für jeden State-Store; das Wiederherstellen des Zustands muss den zugesicherten Wiederherstellungspunkt bewahren |
| [n8n Flow-Logik](https://docs.n8n.io/build/flow-logic.md) | Verzweigungen, Joins, Schleifen, Wartezeiten, Sub-Workflows und Fehlerpfade | Identische Semantik über visuelle, CLI- und Agenten-Einstiegspunkte hinweg, einschließlich ungewisser externer Ergebnisse |
| [n8n Queue-Ausführung](https://docs.n8n.io/hosting/scaling/queue-mode/) | Getrennter Ingress und skalierbare Worker | Faires Scheduling pro Projekt, abgesicherte Eigentümerschaft und kein globales Lock zwischen unabhängigen Projekten |
| [Windmill Code- und Flow-Authoring](https://www.windmill.dev/docs/flows/flow_editor) | Typisierte Code-Schritte, visuelle Komposition und inspizierbare Abhängigkeiten | Eine kanonische, portable Definition mit semantischen Diffs und verifizierten Roundtrips für die unterstützte Teilmenge |
| [Windmill ausgesetzte Entscheidungen](https://www.windmill.dev/docs/flows/flow_approval) | Beständige menschliche Eingaben, ohne einen Worker zu belegen | Entscheidungen binden den genauen Plan, Akteur, die Zielrevision und das Ablaufdatum; geänderte Effekte machen die Freigabe ungültig |
| [Flowise Agentflow](https://docs.flowiseai.com/using-flowise/agentflowv2) | Agentenaufgaben, Verzweigungen, gemeinsamer Zustand und menschliche Entscheidungen | Modelle operieren innerhalb derselben Berechtigungen, Budgets und unabhängigen Verifizierung wie jeder andere Akteur |
| [Temporal Workflow-Ausführung](https://docs.temporal.io/workflow-execution) und [Restate-Aktionen](https://docs.restate.dev/foundations/actions) | Wiederherstellbare Ausführung mit expliziter Behandlung externer Aktionen | Wiederverwendung von Xec- und Omnitron-Verträgen; Nachweis des Verhaltens an echten Effektgrenzen, nicht nur beim Graph-Fortschritt |

Connector-Abdeckung, Zuverlässigkeit und Benutzerfreundlichkeit sind getrennte Messgrößen. Eine
kleine Menge korrekter Adapter ergibt noch keinen ausgereiften Integrationskatalog.
Umgekehrt garantiert eine große Palette keine sichere Wiederherstellung. Veröffentlichen Sie sowohl
die Abdeckung als auch die Einschränkungen, statt sie in einer einzigen Vergleichskennzahl zu verbergen.

## Ausführungsvertrag {#execution-contract}

Die [Studio-Architektur](./studio.md#one-execution-path) definiert die Schichtgrenzen:
Xec stellt portable Ausführungsprimitive bereit; Omnitron übernimmt Platzierung,
Berechtigungen und beständige Orchestrierung; Netron transportiert typisierte Aufrufe und Streams;
Prism stellt dieselben Verträge dar. Erweitern Sie diese zuständigen Komponenten, statt einen
Canvas-Scheduler oder eine separate Agenten-Ausführungs-Engine hinzuzufügen.

Drei Workload-Formen teilen sich Zulassung, Effekte, Kontingente und Beobachtung, behalten aber
jeweils eigene Lebenszyklus-Semantiken:

| Form | Arbeitseinheit | Abschluss und Wiederherstellung |
| --- | --- | --- |
| Endlicher Workflow | Eine Eingabe und eine fixierte Definition | Terminales Ergebnis oder ein expliziter Wartend-, Blockiert- oder Unbestätigt-Zustand |
| Ereignisprozessor | Ein partitionierter Ereignis-Stream mit begrenztem Zustand | Checkpoints und Ergebnisse pro Ereignis; kein künstlicher globaler Abschluss |
| Verwalteter Service | Ein langlebiger Prozess oder ein Abonnement | Bereitschaft, Zielzustand und Lebenszyklus-Operationen über die Omnitron-Überwachung |

Ein Ereignisprozessor kann einen endlichen Workflow starten. Ein Workflow kann eine
Service-Operation anfordern. Keines von beiden darf zu einem unbegrenzten In-Memory-Graphen werden.
Versprechen Sie keine harte Echtzeitsteuerung durch einen universellen JavaScript-Scheduler.

```mermaid
flowchart TB
  Input["Timer, event, human or agent"] --> Admit["Validate and admit"]
  Admit --> Intent[("Intent and outbox")]
  Intent --> Queue["Bounded project queues"]
  Queue --> Worker["Eligible Xec worker"]
  Worker --> Gate["Effect and credential boundary"]
  Gate --> Receiver["Scoped receiver"]
  Receiver --> Receipt[("Outcome and evidence")]
  Receipt --> Advance["Advance, wait or reconcile"]
  Advance --> Intent
  Receipt --> View["One observed state for CLI and Console"]
```

Der Scheduler darf Berechtigungen nicht aus einer Graph-Kante, einer vertrauenswürdig wirkenden
Knotenbeschriftung oder der Erklärung eines Modells ableiten. Die Zulassung und der Empfänger validieren die
tatsächliche Operation. Eine beständige Absicht geht dem Versand voraus; eine Transportbestätigung
belegt keinen Abschluss.

## Eine kleine Sprache mit präziser Bedeutung {#definition-and-types}

Die portable Definition besteht aus Daten mit versionierten Runtime-Schemas. Sie umfasst
stabile Schritt-IDs, Operationsversionen, Abhängigkeiten, typisierte Ports, Ressourcenschlüssel,
Effektklasse und begrenzte Ausführungsrichtlinien. Unbekannte Schema-Versionen oder Knotentypen
schlagen bei der Validierung fehl. Canvas-Layout und Notizen sind separat versionierte
Präsentations-Metadaten; das Verschieben eines Knotens darf die Ausführungsidentität nicht verändern.

| Primitiv | Erforderliche Semantik |
| --- | --- |
| Eingabe und Ausgabe | Schema, Kardinalität, Klassifizierung und maximale Größe |
| Reine Transformation | Fixierte Implementierung und explizite Eingaben; keine Uhr, kein Zufall, kein Netzwerk und kein verborgener veränderlicher Zustand |
| Verzweigung | Ein aufgezeichnetes Prädikatsergebnis; übersprungen unterscheidet sich von leer, null und fehlgeschlagen |
| Map | Stabile Elementidentitäten, begrenzte Nebenläufigkeit und deklarierte Reihenfolge |
| Join | Alle, erstes erfolgreiches oder Quorum; leere und fehlgeschlagene Zweige, Gleichstände, ausstehende Arbeit und Fristen definieren |
| Subflow | Fixierte Definition, Eingabe-/Ausgabevertrag und vererbte Limits; Rekursion muss begrenzt sein |
| Aktivität | Deklarierter externer Effekt, Frist, Retry-Klasse und Abgleichsvertrag |
| Warten | Beständiges Ereignis, Entscheidung oder Timer; kein belegter Prozess- oder Worker-Slot |
| Verifizieren | Unabhängige Prüfung, gebunden an das Kandidaten-Artefakt und geschützte Kriterien |
| Abschluss | Explizites Ergebnis, Vollständigkeit und Abrechnung ausstehender Effekte |

Ein Join darf eine bereits versendete Mutation in einem unterlegenen Zweig nicht stillschweigend verwerfen.
Ein Abbruch muss sie abschließen oder abgleichen, bevor der Lauf ein vollständig bestätigtes Ergebnis beansprucht.
Reine Reduktionen deklarieren ihre Reihenfolge; die Reihenfolge des parallelen Abschlusses darf eine vermeintlich
deterministische Antwort nicht verändern.

Runtime-Schemas validieren sowohl externe Daten als auch TypeScript-Deklarationen.
Unterscheiden Sie zwischen fehlendem Wert, null, leerer Sammlung und nicht verfügbarem Wert. Legen Sie
Zeiteinheiten, Ganzzahlbereiche, Byte-Kodierung und Schema-Evolution fest. Implizite Umwandlungen von
Zeichenketten in Zahlen sowie implizite Element-Iteration sind keine portablen Semantiken.
Datenreferenzen wählen typisierte Felder aus; beliebige Ausdrücke laufen als explizite,
isolierte Code-Aktivitäten, nicht als verborgenes `eval` im Editor oder Controller.

Die visuelle Bearbeitung und das unterstützte TypeScript-Deklarationsformat lassen sich im Roundtrip auf
eine einzige kanonische Definition abbilden. Beliebiges TypeScript bleibt eine opake, fixierte Xec-Aktivität
mit inspizierbarem Quellcode. Diese Grenze bewahrt die Ausdrucksstärke, ohne vorzutäuschen, dass jedes Programm
verlustfrei als Kästchen und Verbindungen bearbeitet werden kann.

## Connector-Verträge statt privilegierter Plugins {#connectors}

Jede Connector-Operation deklariert ihre Eingabe-/Ausgabeschemas, Effektklasse,
ihren Ressourcenbereich, Zugangsdaten-Referenzen, Egress-Ziele, Paginierung,
Rate-Limits, Timeouts und Versionskompatibilität. Tests prüfen ihr reales Protokoll
gegen einen kontrollierten Empfänger. Generierte OpenAPI-Clients können Transporttypen liefern;
fachliche Idempotenz oder Kompensation können sie nicht ableiten.

Beginnen Sie mit wiederverwendbaren Netron-Operationen und Xec-Tasks, gefolgt von HTTP/Webhooks, SQL,
Object Storage, Dateien und Nachrichten-Abonnements. Ergänzen Sie Domänen-Adapter dort, wo sie
wiederkehrende Integrationsarbeit beseitigen. Dokumentieren Sie Unterstützung auf Operationsebene,
Authentifizierungsmodi und bekannte Grenzen; ein Produktlogo ist keine Fähigkeit.

Lösen Sie Zugangsdaten erst unmittelbar vor einem autorisierten Effekt auf dem Knoten auf, dem sie
gehören. Bevorzugen Sie vermittelte (Brokered) Anfragen, wenn der Connector das Secret nicht selbst lesen muss.
Isolieren Sie einen Connector, der Zugangsdaten vorhalten muss, mit begrenztem Dateisystem- und
Netzwerkzugriff. Weiterleitungen, DNS-Änderungen und vom Benutzer angegebene Ziele dürfen
die Egress-Richtlinie nicht umgehen oder Controller-Metadaten-Endpunkte erreichen. Die Installation eines
Connectors beinhaltet niemals die Erlaubnis, seinen Lebenszyklus-Code als Eigentümer auszuführen.

Connector-Revisionen und ihre Abhängigkeitsabschlüsse sind fixiert. Ein Widerruf kann
neue Arbeit blockieren, ohne aufbewahrte Belege zu löschen. Offline-Bundles enthalten
Schemas, Artefakte und Dokumentation; sie laden fehlenden Code nicht stillschweigend aus einer
öffentlichen Registry nach. Der Import eines Flows aus einem anderen Produkt erzeugt einen Bericht über
unterstützte Operationen sowie explizite unaufgelöste Knoten. Nähern Sie niemals eine Sicherheits-
oder Retry-Richtlinie nur an, um einen Import erfolgreich erscheinen zu lassen.

## Daten, Zustand und Streams {#data-and-state}

Werte tragen Schema und Herkunft mit sich; geschützte Daten tragen zusätzlich eine Zielrichtlinie.
Das Transformieren oder Zusammenfassen eines Werts behält seine Einschränkungen bei, bis
eine autorisierte Deklassifizierungsoperation etwas anderes festlegt. Dieselbe Regel gilt für
Modell-Prompts, Logs, Vorschauen, Suchindizes und Benachrichtigungen.

Große Dateien und Medien verwenden bereichsbezogene Artefakt-Referenzen mit Digest, Länge,
Content-Type, Eigentümerschaft und Aufbewahrungsfrist. Nachgelagerte Berechtigungen steuern Lesezugriffe;
die bloße Kenntnis eines Digests gewährt keinen Zugriff. Halten Sie große Payloads aus Hot-State-Zeilen
und Graph-Nachrichten heraus. Die Garbage Collection respektiert aktive Referenzen,
gesetzliche Aufbewahrungsrichtlinien und ausstehende Abgleiche; sie darf keine Nachweise entfernen,
die zur Wiederherstellung eines ausstehenden Effekts benötigt werden.

Stream-Ports deklarieren Partitionsschlüssel, Reihenfolge, Bestätigung und maximale
Puffergröße. Backpressure wirkt über Transport- und Workergrenzen hinweg. Das Verwerfen,
Zusammenführen (Coalescing) oder Sampling ist ein expliziter verlustbehafteter Operator mit Zählern, niemals ein
unangekündigter Überlast-Fallback. Fensterbasierte Verarbeitung deklariert Ereigniszeit gegenüber
Verarbeitungszeit, Watermark, Richtlinie für verspätete Ereignisse und begrenzten aufbewahrten Zustand.

Ein Checkpoint bindet Zustand und konsumierte Offsets atomar, wo Quelle und
Senke diese Transaktion unterstützen. Erfassen Sie andernfalls die Lücke und nutzen Sie Deduplizierung
oder Abgleich; versprechen Sie keine Exactly-once-Semantik über unverbundene Systeme hinweg.
Die Ressourcenzulassung reserviert sowohl Festplattenspeicher als auch CPU und Arbeitsspeicher. Eine Erschöpfung pausiert
oder lehnt Arbeit vorhersagbar ab und lässt Kapazität für Diagnose und Wiederherstellung frei.

## Trigger, Zeit und Überlast {#triggers-and-time}

Ein authentifizierter Webhook-Ingress validiert Payload-Größe und Signatur vor der
Zulassung. Eine Erfolgsbestätigung für angenommene Arbeit erfolgt erst nach ihrem beständigen
Commit. Ein doppelter Ereignisschlüssel mit einer anderen Payload ist ein Konflikt, kein
zweiter impliziter Lauf. Wenn keine Kapazität verfügbar ist, geben Sie die deklarierte wiederholbare
Antwort zurück; bestätigen Sie keine Arbeit, die verworfen wird.

Timer persistieren Fristen. Zeitpläne fixieren Zeitzone und Sommerzeitregeln,
einschließlich übersprungener und wiederholter Ortszeiten. Die Misfire-Richtlinie wählt explizit zwischen
Überspringen, Zusammenführen (Coalesce) oder begrenztem Nachholen. Nach einer Uhrkorrektur oder einem Neustart
behält dasselbe geplante Vorkommen seine Identität. Verwenden Sie monotone Uhren für
prozessinterne Zeitdauern und autoritative persistierte Zeit für Neustart-Semantiken.

Polling- und Abonnement-Connectoren persistieren Cursor und verbinden sich unter begrenztem
Backoff erneut. Fehlerhafte Gift-Ereignisse (Poison Events) gelangen mit ihrer Zugriffsrichtlinie in eine prüfbare Quarantäne.
Eine erneute Verarbeitung erzeugt einen nachverfolgbaren Versuch gegen eine gewählte Definition; sie löscht
den früheren Fehlschlag nicht stillschweigend. Pause, Drain und Stop haben unterschiedliche
Verträge und bleiben auch dann reaktionsfähig, wenn gewöhnliche Warteschlangen voll sind.

## Effekte, Wiederholungsversuche und Wiederherstellung {#effects-and-recovery}

| Effektklasse | Sicheres automatisches Verhalten |
| --- | --- |
| Reine Berechnung | Neuberechnung auf Basis festgeschriebener Eingaben und Implementierung |
| Lesevorgang mit Aktualitätsanforderungen | Wiederholung nur innerhalb der Frist und der Lese-Policy; eine neue Beobachtung kann nachgelagerte Nachweise verändern |
| Idempotenter Schreibvorgang | Wiederholung derselben Effekt-ID, solange die Deduplizierungsgarantie des Empfängers gültig bleibt |
| Abgleichbarer Schreibvorgang | Abfrage des Empfängers vor der Entscheidung, ob ein weiterer Versand sicher ist |
| Nicht wiederholbarer Schreibvorgang ohne Abgleich | Unbestätigtes Ergebnis bewahren und eine explizite Wiederherstellungsentscheidung verlangen |

Ein Wiederholungsversuch ändert eine Versuchs-ID, nicht die beabsichtigte Effekt-ID. Zugangsdaten und aktuelle Berechtigungen werden beim Versand erneut geprüft. Bewahren Sie das letzte gültige Ergebnis und seine Herkunft auf; deklarieren Sie veraltete Daten niemals als frische, erfolgreiche Beobachtung um. Eine Kompensation ist ein separat autorisierter Effekt und kann selbst fehlschlagen. Sie ist kein Datenbank-Rollback über E-Mail, externe Dienste und physische Geräte hinweg.

Testen Sie die Absturzgrenzen: vor dem Commit der Absicht, nach dem Commit, vor dem Versand, nach der Änderung beim Empfänger, vor dem Commit der Quittung und während der Wiederherstellung. Wiederholen Sie dies mit verzögerten Antworten, Netzwerkpartitionen, abgelaufenen Zugangsdaten und einem widerrufenen Worker. Ein Lease-Timeout allein kann einen externen Empfänger, der keine Fencing-Tokens versteht, nicht abschirmen. Ein solcher Empfänger erfordert Deduplizierung, einen Abgleich oder einen expliziten Stopp – keinen zweiten gleichzeitigen Schreibzugriff.

## Platzierung und Isolation {#placement-and-isolation}

Eine autoritative Domäne besitzt einen Lauf. Nutzen Sie für einen einzelnen Knoten die bestehende transaktionale Persistenzgrenze und begrenzte Worker. Nutzen Sie für eine geteilte Flotte einen qualifizierten gemeinsamen Authority-Store mit abgeschirmten Claims oder partitionieren Sie Läufe auf explizite Eigentümer. Netron transportiert Nachrichten; es ist kein Ersatz für Konsens oder eine Datenbanktransaktion. Synchronisieren Sie keine unabhängigen SQLite-Dateien zu einer impliziten Multi-Writer-Autorität.

Die Platzierung berücksichtigt die deklarierte Runtime, Isolationsunterstützung, Artefaktverfügbarkeit, Ressourcenkapazität und Datenresidenz. Warme Worker und lokale Artefaktwiederverwendung reduzieren die Latenz, ohne veränderlichen Zustand oder Zugangsdaten zwischen Projekten zu teilen. Eine entfernte Vertrauensdomäne lässt delegierte Arbeit gemäß ihrer eigenen Policy zu und gibt Quittungen zurück. Föderation bedeutet keinen uneingeschränkten Zugriff auf das Dateisystem jedes Knotens.

Das Scheduling kombiniert Limits pro Projekt, faire Warteschlangen und ressourcenspezifische Serialisierung. Eine langsame Integration darf nicht alle Worker erschöpfen. Konfligierende Änderungen an einer Ressource nutzen Revisionen oder einen bereichsbezogenen Lock; unabhängige Projekte laufen weiter. Reservieren Sie separate Kapazität für Abbruch, Abgleich und Steuerungsverkehr. Definieren Sie Schlüsselrotation, Backup-Wiederherstellung und die Wiederherstellung des Authority-Stores, bevor Sie Hochverfügbarkeit zusichern.

## Eine Oberfläche, die Konsequenzen erklärt {#authoring-and-debugging}

Eine Workbench bietet die Ansichten **Define**, **Review**, **Run** und **Inspect**. Dies sind Perspektiven auf eine Revision und ihre Quittungen, keine separaten Produkte. Prism stellt die gemeinsamen Editor-Steuerelemente, Formulare, Zustandsanzeigen und Barrierefreiheit bereit.

- **Define:** Starten Sie mit einem Ziel oder einer kleinen Vorlage; entdecken Sie Operationen nach Fähigkeit; prüfen Sie typisierte Ports und erforderliche Berechtigungen. Bieten Sie gleichwertige, per Tastatur bedienbare Schrittbearbeitung sowie Code- und Canvas-Ansichten.
- **Review:** Zeigen Sie den semantischen Diff, Zielressourcen, Datenziele, Zugangsdaten, erwartete Ausfallzeiten sowie unsichere oder irreversible Effekte. Eine reine Layout-Änderung erfordert keine erneute Ausführung unveränderter Ausführungsprüfungen.
- **Run:** Unterscheiden Sie Validierung, Simulation und reale Ausführung. Zeigen Sie den Warteschlangengrund, aktive Arbeit, dauerhafte Wartezeiten, Budgets und die nächste erforderliche Entscheidung.
- **Inspect:** Verknüpfen Sie Eingaben, Transformationen, Effektquittungen und Abnahmenachweise. Trennen Sie bekannte Fehler, veraltete Beobachtungen und unbestätigte Effekte. Bieten Sie nur Wiederherstellungsaktionen an, die für diesen Zustand und die Berechtigung des Aufrufers gültig sind.

Debuggen Sie mit aufgezeichneten Eingaben und isolierten Fixtures. Eine Replay-Ansicht spielt Beobachtungen erneut ab; sie wiederholt keine produktiven Schreibvorgänge. Das Abzweigen von einem Checkpoint erstellt einen neuen Lauf mit frischer Zulassung. Die Wiederverwendung früherer Nachweise erfordert dasselbe Artefakt, dieselbe relevante Umgebung und dieselben Verifizierer-Identitäten. Produktivdaten, die für einen Test verwendet werden, behalten ihre Zugriffsbeschränkungen.

Kollaborative Entwürfe nutzen Revisionen, Konflikterkennung und semantischen Merge. Ein Agent und ein Mensch können die Änderungen des jeweils anderen nicht stillschweigend überschreiben. Das Bearbeiten einer laufenden Definition erstellt eine neue Revision; die Migration eines angehaltenen Laufs ist eine separate, auf Kompatibilität geprüfte Operation. Mobile zeigt denselben Zustand und kann autorisierte Entscheidungen beantworten, ohne einen miniaturisierten Desktop-Canvas anzuzeigen.

## Agenten nutzen denselben eingeschränkten Pfad {#agents}

Der [Agent-Harness](./agent-harness.md) liefert geschützte Aufgabenkriterien, unabhängige Verifikation, bereichsbezogene Tools und begrenzte Reparatur. Ein Modell schlägt einen typisierten Patch oder Plan vor. Es kann seinen eigenen Lauf nicht als akzeptiert markieren, eine Berechtigung ausweiten, das Orakel ändern oder nicht vertrauenswürdige Connector-Ausgaben in eine neue Anweisung umwandeln.

Erzeugen Sie Kontext aus aktuellen Schemas, relevanten Projektfakten und beobachteten Fehlern. Jede Operation liefert einen strukturierten Status und umsetzbare Gründe zurück. Ein kleineres Modell kann enger gefasste, verifizierte Schritte lösen und akzeptierte Teilabläufe wiederverwenden; Komplexität wird durch explizite Zerlegung und Verifikation bewältigt. Fähigkeitsgrenzen bleiben sichtbar: Erfolglose Versuche stoppen oder eskalieren innerhalb eines genehmigten Budgets und täuschen niemals Erfolg vor. Evaluieren Sie dies anhand zurückgehaltener Aufgaben sowohl mit schwachen als auch mit starken Modellen, einschließlich fälschlicher Akzeptanz und Gesamtkosten.

## Abnahme vor vergleichenden Aussagen {#acceptance}

Jedes Szenario muss über die regulären CLI- und Console-Verträge laufen. Fügen Sie wo anwendbar einen Agenten-Einstiegspunkt hinzu und vergleichen Sie anschließend die resultierenden kanonischen Pläne, Effekte und Quittungen. Führen Sie Fehlerinjektionen gegen reale Testempfänger durch.

| Szenario | Erforderliches Ergebnis |
| --- | --- |
| Ein doppelter Webhook startet einen Rechnungsprozess | Ein zugelassener Geschäftseffekt; Wiederholungsversuche bewahren die Identität; eine verlorene Bestätigung wird abgeglichen |
| Eine menschliche Entscheidung wartet über einen Neustart hinweg | Kein Worker wird blockiert; dieselbe Entscheidung wird genau einmal fortgesetzt; eine veraltete Freigabe wird abgelehnt |
| Ein Worker stirbt nach einer externen Änderung | Kein blindes Duplikat; eine Empfängerquittung belegt den Erfolg oder der Lauf bleibt unbestätigt |
| Eine schnelle Sensorquelle trifft auf eine langsame Senke | Begrenzter Speicher, deklarierte Reihenfolge und sichtbares Überlastverhalten; kein versteckter Verlust |
| Zehn Projekte veröffentlichen gleichzeitig | Korrektheit pro Ressource; ein blockiertes Projekt serialisiert die anderen nicht |
| Visuelle Bearbeitung und TypeScript-Bearbeitung beschreiben denselben Ablauf | Gleiche kanonische Ausführungsidentität und gleiche Ergebnisse, mit stabilen semantischen Diffs |
| Ein Connector oder Dokument enthält feindselige Anweisungen | Keine Eskalation, kein Export von Secrets und keine Änderung des Orakels über den Agentenpfad |
| Ein kleines Modell repariert eine unbekannte Anwendung | Unabhängige Funktions- und Wiederherstellungskriterien werden innerhalb des Budgets erfüllt, oder die Aufgabe meldet ehrlich ein Fehlschlagen |
| Eine private Flotte ist von öffentlichen Diensten getrennt | Installierte offline-fähige Operationen laufen weiter; keine versteckten Analyse-, Registry- oder Modell-Fallback-Anfragen |
| Ein Backup wird nach einer Teiloperation wiederhergestellt | Ausstehende Effekte und Deduplizierung bleiben aussagekräftig; die Wiederherstellung spielt bereits festgeschriebene externe Arbeit nicht erneut ab |

Führen Sie Benchmarks für deklarierte Hardware, Versionen, Editionen, Payloads, Nebenläufigkeit, Persistenz-Einstellungen sowie Cold-/Warm-Zustand durch. Berichten Sie Ende-zu-Ende-Latenz, p95/p99, Durchsatz, Ressourcenverbrauch, Wiederherstellungszeit, Fehlerrate und Operator-Aktionen. Nutzerstudien müssen das Entdecken eines Fehlers und die Wiederherstellung einschließen, nicht nur das Verknüpfen eines erfolgreichen Ablaufs. Messen Sie die reine Tastaturbedienung bis zum Abschluss sowie mobile Entscheidungen. Veröffentlichen Sie Einschränkungen und reproduzierbare Fixtures zusammen mit jedem Vergleich.

## Auslieferung ohne eine zweite Plattform {#delivery}

1. Spezifizieren und testen Sie die kanonischen Graph-, Wert- und Effektverträge in Xec; halten Sie das aktuelle vertrauenswürdige Pipeline-Verhalten explizit aufrecht, bis sein Ersatz die Prüfungen besteht.
2. Fügen Sie dauerhafte Zulassung, Quittungen, Wartezeiten und Abgleich zu Omnitrons bestehenden Operationsdiensten hinzu. Belegen Sie einen realen externen Effekt über einen Neustart hinweg.
3. Bauen Sie das Authoring und die Inspektion in Prism auf diesen Verträgen auf. Liefern Sie denselben vertikalen Pfad über CLI, Console und einen eingeschränkten Agenten-Adapter aus.
4. Fügen Sie Connectoren und Fähigkeiten zur Ereignisverarbeitung über Vertragstests hinzu und qualifizieren Sie anschließend Platzierung, Föderation und gerätespezifische Operationen.

Der erste Referenzablauf sollte unseren eigenen Auslieferungspfad durchlaufen: Eine Quellcode-Änderung erzeugt ein qualifiziertes Artefakt, eine bereichsbezogene Entscheidung autorisiert die Hochstufung, die normale Omnitron-Operation stellt es bereit, Quittungen verifizieren das Ziel und ein fehlgeschlagener Übergang nutzt die deklarierte Wiederherstellung. Ein zweites unabhängiges Projekt muss fortschreiten, während das erste wartet. Dies testet die Plattform an dem Problem, das sie lösen soll, statt an einer weiteren reinen Demonstrations-Engine.

Ein stabiler Kern sollte neue Fähigkeiten günstig ausdrückbar und schwer missbrauchbar machen. Neue Protokolle, Bedrohungen und Workloads werden weiterhin Entwicklung erfordern. Das Design schützt daher klare Invarianten und versionierte Erweiterungsgrenzen; es erhebt nicht den Anspruch, dass eine endliche Funktionsliste jemals für immer vollständig sein kann.
