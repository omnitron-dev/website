---
id: "de/omnitron/resilient-control-plane"
slug: "/de/docs/omnitron/resilient-control-plane"
title: "Resiliente Control Plane"
description: "Zielarchitektur für Umgebungen, verifizierte Promotion, Platzierung, Wiederherstellung, Skalierung und delegierte Infrastruktur-Operationen."
locale: "de"
canonicalId: "omnitron/resilient-control-plane"
canonicalSha256: "f960e8899d1b565c"
---

# Resiliente Control Plane {#resilient-control-plane}

Omnitron soll betriebliche Intention in einen verifizierten Infrastrukturzustand überführen. Entwickler, Betreiber, Security Engineers oder Agents wählen das gewünschte Ergebnis und die zulässigen Rahmenbedingungen. Die Plattform verantwortet Planung, Admission, Ausführung, Wiederherstellung und Nachweise. Einen bequemen Button um einen nicht protokollierten Shell-Befehl zu legen, erfüllt diesen Vertrag nicht.

:::info{title="Design-Status — 31. Oktober 2026"}
Dies sind die Zielarchitektur und der Abnahmevertrag für die Implementierung. Der [Topologie-Arbeitsbereich](./topology.md) implementiert Beobachtung, portable Zielentwürfe, Validierung und dauerhafte Abnahme. Bestehende Release-Verifizierung, residente Prozess-Ownership, Xec-Ausführung und Monitoring bilden wiederverwendbare Grundlagen.

Flottenweite automatische Platzierung, zugelassene Topologie-Migrationen, delegierte Agent-Ausführung und zustandsbehaftetes Failover sind in diesem Arbeitsbereich nicht implementiert. Die folgenden Modelle und Richtlinien spezifizieren deren Entwicklung; es handelt sich nicht um neue Konfigurationsoptionen, die bereits in `omnitron.config.ts` aktiviert werden können.
:::

## Ein Lebenszyklus, klare Zuständigkeiten {#one-lifecycle-explicit-responsibility}

```mermaid
flowchart LR
  Sources["Code, Console, CLI, agents"] --> Intent["Versioned target intent"]
  Intent --> Plan["Validate and plan"]
  Evidence["Inventory, health, capacity, receipts"] --> Plan
  Policy["Identity, policy, budgets"] --> Admission["Admit exact plan"]
  Plan --> Admission
  Admission --> Journal["Durable operation and reservations"]
  Journal --> Execute["Fenced node and service adapters"]
  Execute --> Verify["Readiness and effect verification"]
  Verify --> Evidence
  Evidence --> Reconcile["Explain drift or propose repair"]
  Reconcile --> Plan
```

Die Reconciliation-Schleife ist ereignisgesteuert und wird durch eine begrenzte periodische Bestandsreparatur ergänzt. Ein verpasstes Ereignis darf die Konvergenz verzögern, aber Drift nicht dauerhaft verbergen. Ereignisse wecken den Controller; der maßgebliche Zustand und das Operations-Journal entscheiden, was er tun darf.

Jede Mutation folgt demselben Lebenszyklus. Domänen-Adapter bestimmen, was Ausführung und Verifizierung bedeuten. Ein Prozess-Neustart, eine PostgreSQL-Promotion und eine Routenänderung teilen sich Autorisierung, Journaling und Observability; sie teilen sich keinen fiktiven universellen Rollback.

| Schicht | Zuständigkeit | Darf nicht duplizieren |
| --- | --- | --- |
| Kysera | Datenbanktransaktionen, Query-Funktionen und Migrationsmechanismus | Infrastruktur-Platzierung oder Node-Lebenszyklus |
| Titan-Datenbank | Anwendungsintegration, Datenbank-Lebenszyklus, Migrationsfassade und Provider-Fähigkeiten | Eine zweite Migrations-Engine |
| Titan Core / Netron | Verträge, Principal-Propagation, Transport, Lebenszyklus, Diagnose und wiederverwendbare Abhängigkeitsplanung | Projekt-/Umgebungsrichtlinien |
| Titan PM | Lokale Prozesse, Pools, Supervision, Readiness und In-Process-Workflows | Flotten-Scheduling oder Daten-Failover |
| Optionale dauerhafte Workflow-Schicht | Persistierte Operationsübergänge, Effekt-Abgleich, Abbruch- und Kompensationsverträge | Providerspezifisches SSH-, SQL- oder Container-Management |
| Xec | Lokale/entfernte Ausführung, SSH, Streaming, Skripte und Abbruch | Deployment-Admission oder Berechtigungsrichtlinien |
| Omnitron | Umgebungsintention, Ressourcen, Platzierung, Release-Admission, Reparaturrichtlinien, Adapter und Operator-Read-Models | Einen weiteren Prozess-Supervisor, SSH-Stack oder eine generische Rollen-Engine |
| Prism / Console / CLI | Barrierefreie Interaktion, Review, Fortschritt und Nachweise | Eigenständige Scheduling- oder Autorisierungsentscheidungen |
| Anwendung | Workload-/Ressourcendeklarationen, Readiness, domänenspezifische Wiederherstellung und Kompatibilitätsverträge | Eigene Deployment- oder Retry-Frameworks |

Halten Sie optionale Fähigkeiten unabhängig importierbar. Der lokale Basis-Daemon darf keinen Konsens-Dienst, kein Agent-SDK, kein Cloud-Konto und keine Container-Runtime voraussetzen. Nicht unterstützte Fähigkeiten sind ermittelbar und führen zu einer präzisen Plan-Ablehnung.

## Bestandsaufnahme der vorhandenen Grundlagen {#audit-of-the-existing-foundations}

Diese Erkenntnisse bestimmen die Implementierungsreihenfolge anstelle einer parallelen Ersatzplattform.

| Bestehende Implementierung | Wiederverwendung | Vor autonomer Ausführung zu schließende Grenze |
| --- | --- | --- |
| Release-Manifeste, Gates, `verifiedOn`, Attestierungen und Artefakt-Prüfsummen | Verifizierte unveränderliche Artefakte promoten | Die vollständige Platzierungs-/Runtime-Kombination attestieren; die aktuelle On-Node-Attestierung verweigert bewusst eine Multi-Node-Abdeckung, die sie nicht gemessen hat |
| Residenter Owner und Backend-Handoff | Anwendungsprozesse beim Austausch des Backends am Leben halten | Lokales Owner-Fencing ist kein Nachweis dafür, dass ein verlorener Remote-Server das Schreiben eingestellt hat |
| Stack-Deployment und Node-Ausführungs-Leases | Bestehende Host-Deployment-Effekte serialisieren | Die Legacy-Identität `project/deployed/app` und die Node-Konfiguration pro Projekt können beliebige Stacks/Allokationen auf einem Host nicht isolieren |
| Titan-PM-Pools | Lokale Nebenläufigkeit, Backoff und Health | Host-Pools entscheiden nicht über Flottenkapazität oder Platzierung in Ausfalldomänen |
| Titan-PM-Workflows | Phasen, Abhängigkeitsreihenfolge und Kompensation | Der Ausführungszustand liegt im Arbeitsspeicher; es ist kein dauerhaftes Recovery-Journal |
| Pipeline-Ausführung | Geprüfte Revisionen, begrenzte Ausgabe, Abbruch und Meldung unterbrochener Läufe | Unterbrochene externe Effekte sind nicht automatisch wiederholbar (replayable) |
| SQLite-State-Store und Telemetrie-Outboxen | Lokale Dauerhaftigkeit und unabhängig bestätigte Zustellung | Eine Telemetrie-Quittung ist weder ein Control-Plane-Quorum noch ein Nachweis für die Datenbankwiederherstellung eines Workloads |
| Cluster-Lease und Konfigurationssynchronisierung | PostgreSQL-Epochen, Administrator-Leadership-Übergabe sowie empfängerverifizierte Stopps verwalteter Stacks und Wiederherstellung beibehaltener Anwendungen | Jeder zusätzliche Effekt erfordert die Admission durch seinen Ressourcen-Owner. Die Verteilung von Konfiguration und Befehlshistorie unterliegt eigenen Anforderungen. |
| Bestehende Rollen und `@omnitron-dev/access` | Gemeinsame Rollenhierarchie und Berechtigungsabgleich | Ressourcenbezogene Delegation, Live-Budgets und Grants pro Schritt müssen durchgesetzt werden; Rollennamen allein leisten dies nicht |

Relevante Quellcode-Grenzen sind `project/topology-control.ts`, `project/topology-state.ts`,
`project/stack-placement.ts`, `release/manifest.ts`, `services/node-deploy-lease.ts`,
`project/node-app-config.ts`, `cluster/leader-election.ts`, `cluster/cluster.rpc-service.ts`
und `packages/titan-pm/src/process-workflow.ts`.

Signierte, durch Leases abgesicherte (lease-fenced) und vom Node bestätigte `stack.stop`- und `stack.resume-installed`-Verträge sind für registrierte Nodes implementiert (das Trennen eines Peers oder das Löschen des lokalen Status gilt niemals als Stoppen entfernter Prozesse). Ungebundene Legacy-Allokationen und weitere Control-Plane-Mutationen (neue Deployments, Provisioning und zustandsbehaftetes Failover) erfordern weiterhin eigene Admission-Gates. Alle akzeptierten Zieländerungen bleiben von der ausführbaren Konfiguration isoliert, bis ein Ausführungspfad diese Grenzen einhält.

## Ressourcenmodell {#resource-model}

Verwenden Sie ein einziges kanonisches Umgebungsmodell. Bestehende Stacks werden zu dessen Kompatibilitätsschicht; pflegen Sie keinen unabhängigen Umgebungs-Scheduler neben dem Stack-Manager.

| Ressource | Stabile Identität und Bedeutung |
| --- | --- |
| Projekt | Eigentumsgrenze; Anzeigenamen können sich ändern, ohne die Identität zu verändern |
| Umgebung | `dev`, `test`, `stage`, `prod` oder ein anderer Name; Release-Richtlinie, Quotas, Bindings und Verfügbarkeitsziele |
| Workload | Logische Anwendung / logischer Dienst, Artefaktreferenz, Runtime-Adapter, Ressourcen, Readiness und Zustandsvertrag |
| Replica / Allokation | Eine bestimmte Workload-Revision, platziert auf einer Node-Inkarnation mit Ressourcenreservierungen |
| Node | Registrierte Maschinenidentität, aktuelle Inkarnation, verifizierte Fähigkeiten und gemessene Kapazität; seine Adresse ist austauschbar |
| Node-Pool | Geeignete Ressourcen, Ausfalldomänen, Reserverichtlinie, Vertrauensgrenzen und Beschaffungsbudget |
| Service-Binding | Eine logische Consumer-/Provider-Beziehung, die bei der Ausführung zu tatsächlichen Endpunkten und Secret-Referenzen aufgelöst wird |
| Datenressource | Speicheridentität, Replikations-/Backup-Zuständigkeit, Wiederherstellungsnachweise, RPO und RTO |
| Route | Traffic- oder Veröffentlichungsbeziehung, Aktualisierungsstrategie und Readiness-Bedingungen |
| Operation | Dauerhafter Versuch, einen geprüften Plan umzusetzen, mit Schritten, Quittungen und Wiederherstellungszustand |

Node-ID, Node-Inkarnation, Workload-ID, Replica-Slot und Prozess-PID sind voneinander getrennt. Die Wiederverwendung einer IP-Adresse darf nicht die Ausführungsbefugnis oder Schreibidentität eines ausgefallenen Servers erben. Ein Ersatz-Node registriert sich als neue Inkarnation und wird vor der Admission verifiziert.

Gewünschter (Desired), zugelassener (Admitted) und beobachteter (Observed) Zustand sind getrennte Revisionen:

- **Desired** beschreibt das Ziel, das ein autorisierter Akteur akzeptiert hat.
- **Admitted** identifiziert den exakten Plan, das Artefakt-Set, die Richtlinienrevision und die Ressourcenreservierungen, die Effekte erzeugen dürfen.
- **Observed** enthält Nachweise von einem Owner bzw. einer Runtime, deren Beobachtungszeitpunkt und Aktualität. Fehlende Nachweise bedeuten `unknown`, nicht null, gesund oder gestoppt.

Jede Ressource hat eine explizite Feld-Zuständigkeit (Field Ownership). Git-verwaltete Intentionen können nicht stillschweigend von Console oder einem Agent umgeschrieben werden. Console kann eine Änderung daran vorschlagen oder Felder bedienen, die der Runtime-Richtlinie zugewiesen sind. Die Admission löst Konflikte auf, anstatt sich darauf zu verlassen, welcher Controller zuletzt geschrieben hat.

## Vom Laptop in die Produktion {#from-a-laptop-to-production}

Die Entwicklung nutzt lokalen Quellcode und schnelles Feedback. Test, Stage und Prod verwenden unveränderliche Releases gemäß den Umgebungsrichtlinien. Die Promotion in die Produktion referenziert dieselbe verifizierte Artefaktidentität, anstatt aus dem aktuellen Arbeitsverzeichnis des Entwicklers neu zu bauen. Nutzen Sie die bestehenden Verträge für [Release-Manifest und Verifizierung](./releases.md) weiter.

Ein Artefakt-Set muss Quellcode-Revisionen, Dependency-Lock, Plattform/Architektur, Runtime-Kompatibilität, Anwendungsartefakte, Migrations-Set und Konfigurationsschema eindeutig identifizieren. Secrets bleiben versionierte Referenzen. Eine Secret-Rotation oder Richtlinienänderung kann einen ausstehenden Plan ungültig machen, ohne Werte in seinem Digest oder in der UI offenzulegen.

Statische Frontends erfordern eine bewusste Entscheidung: Runtime-Konfiguration mit einem unveränderlichen Bundle oder separat gebaute und attestierte Varianten innerhalb eines Release-Manifests. Ein Test-Bundle mit fest eincompilierten Endpunkten kann nicht als byte-identisch mit einem anderen Produktions-Bundle deklariert werden. Multi-Architektur-Builds führen in demselben Release entsprechend eigene Prüfsummen.

Die Promotion durchläuft umgebungsspezifische Gates: Artefaktverifizierung, Kapazität, Datenkompatibilität, Kandidaten-Readiness, Smoke-Tests und Traffic-Checks. Das Ergebnis eines einzelnen Nodes kann nicht jede Replica attestieren. Persistieren Sie die exakten Messwerte und Aktualitätsbedingungen, die für die Admission der nächsten Umgebung herangezogen wurden.

Führen Sie Schema-Migrationen einmalig unter dem bestehenden Koordinationsvertrag von Titan-Datenbank und Kysera aus, nicht einmal pro Replica. Bevorzugen Sie Expand/Contract-Änderungen, die eine Überschneidung alter und neuer Anwendungsrevisionen ermöglichen. Ein Release-Rollback muss die Schema- und Datenkompatibilität ausdrücklich bewerten; das Ändern eines Anwendungs-Symlinks kann eine irreversible Migration nicht rückgängig machen.

## Platzierung und Reservekapazität {#placement-and-reserve-capacity}

Trennen Sie Machbarkeit und Ranking voneinander. Eine gering ausgelastete, aber inkompatible Maschine ist kein Kandidat. Diese Unterscheidung findet sich auch im [Scheduling-Modell von Nomad](https://developer.hashicorp.com/nomad/docs/concepts/scheduling/how-scheduling-works): Logische Arbeit und Node-Allokationen sind getrennt, Einschränkungen für Kandidaten gehen dem Scoring voraus, und gleichzeitige Pläne erfordern Konfliktprüfungen bei der Zulassung (Admission).

Zu den Machbarkeitsprüfungen gehören:

- Umgebungs-/Pool-Berechtigungen, Node-Identität und -Inkarnation, Wartungs-/Quarantänezustand.
- Betriebssystem, Architektur, Runtime-Version sowie erforderliche Ausführungs-, Speicher- und Netzwerkfähigkeiten.
- CPU, Arbeitsspeicher, Festplatte, I/O und weitere deklarierte Ressourcen, einschließlich ausstehender Reservierungen.
- Erreichbarkeit erforderlicher Dienste, Datenlokalität und Einschränkungen bei der Speicheranbindung.
- Verteilung auf Ausfalldomänen (Failure Domains), Anti-Affinität, erforderliche Co-Location, Ports und Verfügbarkeitsbudget.
- Ausreichend aktuelle Kapazitäts- und Health-Nachweise; fehlende Messwerte bedeuten nicht Leerlauf.

Erstellen Sie ein Ranking ausschließlich für machbare Kandidaten anhand einer versionierten, deterministischen Policy. Berücksichtigen Sie dabei effektiven Headroom, Auslastungsdruck, Lokalität, Verteilung auf Ausfalldomänen, erwartete Startkosten und Betriebskosten. Legen Sie jede Score-Komponente sowie jede abgelehnte Einschränkung im Plan offen. Ein stabiles Tie-Breaking verhindert unerklärliche Verschiebungen zwischen gleichwertigen Nodes.

Die Ressourcenabrechnung muss zwischen verwalteten Reservierungen und nicht verwalteter Last unterscheiden. Ziehen Sie für denselben Workload nicht sowohl die Reservierung als auch die tatsächliche Nutzung doppelt ab. Reservieren Sie Headroom für das Betriebssystem und berücksichtigen Sie vorübergehende Überschneidungen während eines Rollouts. Aktualisieren Sie die gemessene nicht verwaltete Last und lehnen Sie veraltete Pläne ab, bevor Reservierungen im autoritativen Store festgeschrieben werden.

Ein CPU-Prozentsatz allein reicht nicht aus: 90 % bei unterschiedlichen Kernanzahlen entsprechen nicht derselben Kapazität, und ein speicherbegrenzter Dienst kann nicht platziert werden, nur weil die CPU im Leerlauf ist. Unterscheiden Sie zwischen harter Durchsetzung und hinweisender Abrechnung. Ein Node ohne die erforderliche Isolations- oder Ressourcendurchsetzungsfähigkeit kann keinen Workload aufnehmen, dessen Policy diese Garantie verlangt.

Warme Reserve-Nodes sind bereits vor einem Vorfall registriert, authentifiziert, gesund, kompatibel und im Inventar erfasst. Kalte oder nicht erreichbare Maschinen stellen keine sofort nutzbare Kapazität dar. Die Pool-Policy unterscheidet zwischen Notfallreserve und regulärer Skalierungskapazität und protokolliert, wenn eine Wiederherstellung auf die Reserve zugreift.

Wenn sich kein bevorzugter Node qualifiziert, kann eine begrenzte Notfall-Policy eine vorübergehende Platzierung auf einem anderen geeigneten Node mit definiertem Ablaufzeitpunkt, Ressourcenobergrenze und Behebungsaufgabe zulassen. Sicherheits-, Daten- und Mindestverfügbarkeitsvorgaben müssen dabei weiterhin erfüllt sein. Verdrängen Sie niemals stillschweigend einen anderen kritischen Dienst und überschreiten Sie niemals dessen Kontingent, nur um den Plan erfolgreich erscheinen zu lassen.

## Wiederherstellung ohne konkurrierende Eigentümer {#recovery-without-competing-owners}

Der Verlust von RPC bedeutet den Verlust der Beobachtbarkeit. Bei einer Netzwerkpartition bedient die ursprüngliche Anwendung möglicherweise weiterhin Benutzer oder schreibt in ihre Datenbank. Einen Ersatz für einen Single Writer allein auf Basis dieses Hinweises zu starten, ist unsicher. Kubernetes dokumentiert dasselbe Identitätsrisiko beim [erzwungenen Löschen einer nicht erreichbaren zustandsbehafteten Instanz](https://kubernetes.io/docs/tasks/run-application/force-delete-stateful-set-pod/).

Die Wiederherstellungssequenz ist explizit:

1. Erkennen Sie ein verfehltes SLO oder eine veraltete Beobachtung; klassifizieren Sie Prozessausfall, Host-Ausfall, Abhängigkeitsausfall, Control-Plane-Ausfall oder unbekannte Konnektivität.
2. Wenden Sie Debounce, Backoff und ein gemeinsames Fehlerbudget an. Stellen Sie eine abstürzende Revision oder eine ausgefallene Abhängigkeit unter Quarantäne, anstatt jede abhängige Anwendung wiederholt zu verschieben.
3. Beschaffen Sie die durch den Zustandsvertrag des Workloads geforderte Autorität. Führen Sie bei Bedarf ein Fencing des vorherigen Writers durch; ein abgelaufenes Controller-Lease allein beweist noch nicht, dass dessen Prozess oder externe Schreibvorgänge gestoppt wurden.
4. Wählen Sie eine machbare Ersatz-Allokation aus und reservieren Sie diese atomar.
5. Materialisieren Sie verifizierte Artefakte und Konfigurationen. Stellen Sie Daten ausschließlich über den zuständigen Adapter und dessen deklarierte Wiederherstellungsnachweise wieder her bzw. binden Sie sie darüber ein.
6. Starten Sie die Instanz und verifizieren Sie Readiness, Identität, Abhängigkeiten und Datenkonsistenz.
7. Veröffentlichen Sie Routen und Endpunkte, leiten Sie alten Traffic geordnet ab (Drain), sofern erreichbar, und bestätigen Sie die Änderung.
8. Zeichnen Sie das beobachtete Ergebnis auf, geben Sie veraltete Reservierungen frei und melden Sie alle einbehaltenen Ressourcen oder ungelösten Effekte. Die Bereinigung ist eine eigene zugelassene Aktion.

Ein alter Node, der aus einer Partition zurückkehrt, wird zur Abstimmung (Reconciliation) unter Quarantäne gestellt. Er kann seine alte Allokation oder Schreibautorität nicht allein deshalb zurückfordern, weil er dieselbe Adresse besitzt. Vermeiden Sie automatische Failback-Oszillationen; der Umzug von einer Notfallplatzierung an den endgültigen Zielort erfordert einen weiteren Plan sowie eine Prüfung des Verfügbarkeitsbudgets.

### Zustandsverträge {#state-contracts}

| Workload-Klasse | Erforderlicher Wiederherstellungsnachweis |
| --- | --- |
| Zustandsloser Request-Handler | Verifiziertes Artefakt, bereite Replica, Routing-Mitgliedschaft und duplikatsicheres Request-Verhalten |
| Queue-/periodischer Worker | Lease-/Claim-Eigentümerschaft, Bestätigungssemantik (Acknowledgment) sowie Idempotenz oder Deduplizierung für Effekte |
| Single Writer | Von der Daten-/Ressourcenautorität akzeptierter Fencing-Nachweis, bevor ein weiterer Writer startet |
| Replizierte Datenbank | Vom Adapter bestätigter Term/Leader, Replikationsposition, Quorum-Policy und Fencing des alten Primärsystems |
| Aus Backup wiederhergestellter Dienst | Verifiziertes Backup/Prüfsumme, Abschluss der Wiederherstellung, Replay-Position und explizit akzeptierte Obergrenze für Datenverlust |
| Node-lokaler Zustand ohne Wiederherstellungsquelle | Platzierung blockiert mit präziser Angabe der fehlenden Daten |

RPO und RTO sind deklarierte Zielvorgaben, keine Versprechen, die sich aus dem Health-Zustand eines Containers ableiten lassen. Messen Sie die erreichbare Wiederherstellung anhand dieser Ziele. PostgreSQL, Redis, Object Storage und andere zustandsbehaftete Dienste behalten ihre eigenen Wiederherstellungsprotokolle. Ersetzen Sie diese Protokolle nicht durch eine generische Volume-Kopie und verwechseln Sie die Replikation von Monitoring-Daten nicht mit der Replikation von Anwendungsdaten.

## Skalierung auf der richtigen Ebene {#scaling-at-the-correct-level}

Titan PM steuert die lokale Pool-Nebenläufigkeit. Omnitron steuert Flotten-Allokationen und die gesamte Workload-Kapazität. Jede Entscheidungsvariable hat genau einen Eigentümer. Die Flotten-Policy legt ein Worker-Budget pro Allokation fest, sodass unabhängige lokale und globale Controller ihre Skalierungsentscheidungen nicht gegenseitig multiplizieren können.

Nutzen Sie sowohl Workload-Signale als auch Ressourcendruck: Latenz-Perzentile, Queue-Alter und -Tiefe, Durchsatz, Event-Loop-Sättigung, Startkosten und Fehlerbudget. Policies begrenzen minimale und maximale Replicas, Änderungsrate, Stabilisierungsfenster, Cooldown und gesamte Ressourcenkosten. Eine wachsende Queue aufgrund einer nicht verfügbaren Datenbank darf nicht unbegrenzt viele Worker auslösen.

Unbekannte oder veraltete Metriken blockieren ein Herunterskalieren. Warm-up und Readiness bestimmen, ob eine neue Replica für Messungen infrage kommt. Mehrere Signale erfordern explizite Kombinationsregeln. Kubernetes HPA bietet eine nützliche [Referenz für einen konservativen Umgang mit fehlenden Metriken und die Stabilisierung](https://kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/); Omnitron muss jedoch seine eigenen Entscheidungseingaben und Grenzwerte offenlegen, statt blind eine Prozentformel zu übernehmen.

Trennen Sie Workload-Skalierung von der Beschaffung neuer Nodes. Nutzen Sie zuerst geeignete registrierte Kapazität und greifen Sie erst danach auf genehmigte Reserven zurück. Eine anbieterspezifische Bereitstellung von Maschinen ist optional und erfordert eine eigene Kosten-, Zugangsdaten- und Ausfalldomänen-Policy. Bare-Metal-, virtuelle und containerbasierte Workloads bleiben auch ohne verpflichtende Cloud-Integration abbildbar.

## Dauerhafte Operationen und Verfügbarkeit der Control Plane {#durable-operations-and-control-plane-availability}

Ein Operationsjournal erfasst die unveränderliche Absicht (Intent) sowie jeden Zustandsübergang. Der minimale Datensatz umfasst Operations- und Schritt-IDs, Akteur bzw. Delegation, Ziel-IDs und -Inkarnationen, gewünschte Generation, Artefakt- und Argument-Digests, Policy-Revision, Ressourcenreservierungen, Autoritätsepoche, Deadline, Versuchszähler, erwartete Effekte und den Wiederherstellungsvertrag.

Persistieren Sie Zulassung, Reservierungen, Operationszustand und Dispatch-Outbox-Eintrag atomar. Eine verloren gegangene Antwort wird anhand der Operations-ID abgeglichen. Ein erneuter Transportversuch kann eine Anfrage wiederholen; die dauerhafte Empfangsbestätigung (Receipt) des Nodes macht dies von einem neuen Effekt unterscheidbar. Versprechen Sie keine Exactly-once-Ausführung nach außen: Adapter müssen entweder eine stabile Effekt-ID deduplizieren oder vor einem weiteren Versuch das bereits vorhandene Ergebnis ermitteln.

Sinnvolle Operationszustände sind `planned`, `admitted`, `executing`, `verifying`, `succeeded`, `failed`, `cancelling`, `cancelled`, `compensating`, `compensated`, `unknown` und `needs-intervention`. Das Überschreiten einer Deadline kann zu `unknown` führen. Ein Abbruch ist zunächst eine Anforderung, bis der Executor bestätigt, was tatsächlich gestoppt wurde. Eine Kompensation ist eine eigene Operation mit eigenen Receipts und Fehlern; sie darf nicht gleichzeitig mit einem ungelösten Effekt ausgeführt werden.

Verwenden Sie die bestehenden Titan-Workflow-Mechanismen weiter und lagern Sie sie in eine optionale Einrichtung für dauerhafte Ausführung (Durable Execution) aus, sobald deren Speicher- und Reconciliation-Verträge implementiert sind. Halten Sie die bestehende In-Process-PM-Fassade kompatibel. Führen Sie weder einen weiteren DAG-Runner in Omnitron noch einen weiteren Scheduler in Console ein, und behaupten Sie keinen persistenten Workflow, wenn im Hintergrund lediglich eine In-Memory-Map arbeitet.

Der Authority Store unterstützt zwei explizite Modi:

| Modus | Garantie und Einschränkung |
| --- | --- |
| Lokaler / einzelner Controller | SQLite-Transaktionen und dauerhafte Receipts auf einer Autorität; bestehende Workloads überstehen einen Controller-Neustart, der Ausfall der Autoritätsmaschine erfordert jedoch eine Wiederherstellung (Restore) |
| HA-Controller | Eine einzige autoritative transaktionale Historie, Compare-and-Swap-Zulassung, monotone Fencing-Epochen und zertifizierte Failover-Semantik; keine Mutationen ohne Autorität |

Der HA-Provider kann ein unabhängig betriebenes PostgreSQL-Deployment über die Titan-Datenbank/Kysera nutzen, sofern dessen Replikations- und Failover-Konfiguration diesen Vertrag erfüllt. Ein optionaler etablierter, konsensbasierter Provider ist eine weitere Implementierung, keine neue Pflichtabhängigkeit. Entwickeln Sie keinen zweiten vereinfachten Konsensalgorithmus rund um die aktuelle Election-Klasse. Fähigkeiten des Stores müssen verifiziert und dürfen nicht aus dem Produktnamen abgeleitet werden. Die [dokumentierten Garantien von etcd](https://etcd.io/docs/v3.6/learning/api_guarantees/) veranschaulichen, warum autoritative Lesevorgänge, festgeschriebene Schreibvorgänge und asynchrone Watches unterschiedliche Garantien sind.

Ausführungsepochen werden vom Effekt-Eigentümer geprüft und persistiert. Ein gültiges JWT oder die Annahme eines Controllers, Leader zu sein, reicht nicht aus. Ein Zustands-Rollback auf einem Node, ein Restore des Authority Stores sowie eine erneute Registrierung eines Nodes erfordern einen expliziten Inkarnations-/Epochenabgleich. Der Control Store und sein Bootstrap-Pfad dürfen nicht allein von einer Anwendung abhängen, die der nicht verfügbare Controller erst starten muss.

## Sicherheit und Agent-Parität {#security-and-agent-parity}

Erweitern Sie das bestehende Rollen- und Berechtigungssystem; fügen Sie keine reine Agent-Allowlist hinzu. Der Ressourcenbereich umfasst Organisation/Projekt, Umgebung, Workload, Node-Pool, Datenressource und Operation. Bei den Berechtigungen wird unterschieden zwischen Lesen, Entwerfen, Zulassen, Ausführen, Abbrechen, Hochstufen (Promoting), geordnetem Entleeren (Draining), Ändern von Policies und Zerstören einbehaltener Ressourcen.

Die effektive Autorität eines Agents ist die Schnittmenge aus den aktuellen Rechten seines Eigentümers, der Delegation, dem laufspezifischen Geltungsbereich, der Ablaufzeit, den Budgets und der Policy. Eine Freigabe erfüllt eine erforderliche Genehmigungsbedingung; sie gewährt keine fehlende Berechtigung. Prüfen Sie die Autorität erneut bei der Zulassung sowie bei jedem privilegierten Effekt. Ein Widerruf verhindert zukünftige Effekte und aktiviert die deklarierte Eindämmungs-Policy für bereits laufende Arbeiten. Siehe [delegierte Operationen](./agents.md).

Der Node registriert sich mit einer Maschinenidentität und einer verifizierten Vertrauensbeziehung. Binden Sie die Transportidentität an die Absender-Node-ID; authentifizieren Sie Election- und Steuerungsnachrichten; begrenzen Sie kurzlebige Ausführungszugangsdaten auf Audience, Ressourcen, Operation und Epoche. Ersetzen Sie die Abhängigkeit von anonymen Mitgliedschafts-Claims und breit wiederverwendbaren Node-Signaturgeheimnissen vor der HA-Automatisierung.

Pläne legen Effekte und Ressourcenidentitäten ohne geheime Werte offen. Secrets werden bei der Ausführung vom privilegierten Broker aufgelöst und in Logs, Receipts und Exporten geschwärzt. Eine beliebige SSH- oder Skriptoperation besitzt die Betriebssystem-Autorität ihres Zielkontos; sie kann keine eng gefasste Berechtigung wie „einen Dienst reparieren“ allein dadurch erben, dass sie in einen API-Aufruf verpackt wird.

Der Audit-Eintrag zur Absicht geht den Effekten voraus, und das Ergebnis folgt auf die Verifizierung. Eine durchsuchbare Audit-Kopie darf vorübergehend nicht verfügbar sein, solange das dauerhafte Autoritätsjournal die Operation aufzeichnet; ein Ausfall des autoritativen Journals blockiert neue Effekte. Exportieren Sie das Sicherheits-Audit gemäß Aufbewahrungs-Policy in eine unabhängige Senke. Eine lokale Append-only-Tabelle ist gegenüber einem Host-Administrator nicht manipulationssicher.

## Produktinteraktion {#product-interaction}

Der Umgebungs-Workspace der Console sollte den Scope, die gewünschte Generation und den aktuellen
Zustand sichtbar halten, ohne große Überschriften zu duplizieren. Bieten Sie Ansichten für logische Workloads, physische
Platzierung, Datenabhängigkeiten und Routen über dasselbe Ressourcenmodell an. Linienstile
und Inspektor-Nachweise unterscheiden zwischen deklarierten, beobachteten und unbekannten Beziehungen.

Die Auswahl einer Umgebung zeigt deren verifiziertes Release, Verfügbarkeit, Kapazitäts-/Reservedruck
sowie aktive Operationen an. Das Bearbeiten eines Workloads öffnet einen kompakten Inspektor für
Replikate, Ressourcenanforderungen, Runtime, Bindings und Richtlinien. Das Ziehen einer Platzierung
erstellt einen Entwurfsvorschlag; nur ein geprüfter, zugelassener Plan kann diesen ausführen.

Die Prüfung zeigt ausgewählte und abgelehnte Nodes, Ressourcen-Deltas, betroffenen Traffic,
Auswirkungen auf die Verfügbarkeit, Anforderungen an die Datenwiederherstellung sowie Kompensationsgrenzen. Die Ausführung
zeigt den realen Schrittfortschritt, Zeitstempel und Quittungen an. Unbekannte Vorgänge bleiben mit
der nächsten sicheren Diagnoseaktion sichtbar. Für eine Operation, deren Dauer nicht geschätzt werden kann, gibt es keine vorgetäuschte Prozentangabe.

Verwenden Sie das Fokusmanagement von Prism/MUI, responsive Inspektoren und Tastaturbefehle. Dieselben
semantischen Operations-IDs und strukturierten Fehler steuern CLI-JSON und Agenten-Werkzeuge. Gespeicherte
Ansichten, Tastenkombinationen und das Topologie-Layout sind Benutzereinstellungen; sie verändern keine
Infrastruktur. Bevorzugen Sie inkrementelle Event-Updates und zusammengeführte Inventar-Lesevorgänge gegenüber
einem separaten Polling der gesamten Flotte aus jedem Panel heraus.

## Verteilter Ingress und Service-Veröffentlichung {#distributed-ingress-and-service-publication}

Das Modell unterstützt Gateways, Origin-Services, Schutz-Worker und Publikations-Controller
als gewöhnliche typisierte Workloads und Beziehungen. Trennen Sie eine Traffic-Edge
von einer Steuerungs-/Publikations-Edge: Ein Onionbalance-Publisher ist kein HTTP-Proxy im
Request-Pfad. Sein [Design](https://tpo.pages.torproject.net/onion-services/onionbalance/design/)
bestimmt diese Adaptergrenze. Tor-Introduction-Point-Abwehrmechanismen und eine HTTP-Proof-of-Work-Challenge
sind unterschiedliche Mechanismen mit unterschiedlichen Metriken und Richtlinien.

Routen-Adapter deklarieren sichere Update-/Rollback-, Propagierungs- und Readiness-Prüfungen. Reservekapazität
und unabhängige Ausfalldomänen gelten auch für Schutz-Worker. Die Schutzlast
darf nicht die letzten Ressourcen der Control Plane verbrauchen oder stillschweigend die Origin-Isolation
umgehen. Jeder optionale Adapter meldet die Fähigkeiten, die er tatsächlich implementiert.

## Auslieferungs-Gates {#delivery-gates}

| Stufe | Erforderliches Ergebnis vor der Aktivierung |
| --- | --- |
| Beobachtung und Ziel-Workspace | Node-qualifizierte Nachweise; unbekannte Zustände; geschlossene Schemas; Schutz vor konkurrierenden Bearbeitungen; keine implizite Runtime-Mutation |
| Dauerhafte Ausführung | Gemeinsamer Workflow-Kernel, persistierte Schritte/Outbox/Quittungen, explizite Unsicherheit, Node-authentifizierte Effekt-Eigentümerschaft, zuweisungssichere Namen und bereichsbezogener Remote-Lebenszyklus |
| Zustandslose Platzierung und Reparatur | Reservierungen, aktuelle Kapazitätsdaten, Ausfalldomänen, Readiness/Routing, abgesicherte (fenced) Ausführung, begrenzte Reservenutzung und Neustart-Wiederherstellung |
| Zustandsbehaftete Wiederherstellung | Service-spezifische Adapter; getestete Backups/Replikation; RPO/RTO-Nachweise; Fencing alter Schreiber; Ablehnung bei unzureichenden Nachweisen |
| HA-Autorität | Zertifizierte Store-Semantik, Multi-Controller-Contention-Tests, dauerhafte Epochen, Partitionsbehandlung sowie unabhängiges Bootstrap/Restore |
| Adaptive Skalierung und Beschaffung | Stabilisierte Multi-Signal-Richtlinie, lokale/globale Budgetkoordination, Kostenlimits, Scale-down-Sicherheit und erklärbare Entscheidungen |

Verwenden Sie standardmäßig Beobachtung und geprüfte Pläne. Aktivieren Sie begrenzte automatische Aktionen pro
Umgebung erst, nachdem der zugehörige Adapter und die Richtlinie ihr Gate bestanden haben. Eine
nicht unterstützte Operation bleibt eine explizite Fähigkeitsablehnung, kein unvollständiges
„erfolgreiches“ Deployment.

Die Verifikationsmatrix muss verlorene Requests/Responses, doppelte Zustellung,
Abstürze vor/nach dem Commit, Node-Austausch unter derselben Adresse, Partitionen und veraltete
Leader, Clock-Skew, volle Festplatten, abgelaufene/widerrufene Grants, veraltete Metriken, Portkonflikte,
konkurrierende Reservierungen, fehlerhafte Artefakte, fehlschlagende Migrationen, verspätete Handler, fehlgeschlagene
Kompensation sowie die Rückkehr eines alten Schreibers umfassen. Prüfen Sie dieselben Szenarien über CLI und
Console und weisen Sie nach, dass unbeteiligte Anwendungen während Control-Plane-Upgrades weiterlaufen.

Eine erste Implementierung ist freigabefähig, wenn ihr zugesicherter Funktionsumfang verifiziert ist,
ihre nicht unterstützten Fälle explizit benannt sind und Wiederherstellungsprozeduren die gespeicherten
Nachweise reproduzieren. Industrielle Qualität zeigt sich in der Belastbarkeit und Klarheit dieser Garantien, nicht in der
Anzahl der gleichzeitig bereitgestellten Steuerelemente oder Adapter.

## Multi-Projekt-Deployment-Audit und -Design {#multi-project-deployment-audit-and-design}

Die Control Plane verwendet eine Projektregistrierung für die Eigentümerschaft, einen Stack für die vorgesehene Umgebung, einen Manifest-Digest für das Artefakt sowie eine Node-Identität und eine Eigentümer-Epoche für die Ausführung. Menschliche Operatoren und Agenten nutzen dieselben authentifizierten Netron-Methoden. Ein Zielsystem kann mehrere Projekte hosten. Gemeinsam genutzte Infrastruktur benötigt einen expliziten Eigentümer sowie definierte Konsumenten.

| Grenze | Implementiertes Verhalten | Betriebliche Auswirkung |
| --- | --- | --- |
| Source und Build | Ein eingereichter Build fixiert Projekt- und SDK-Revisionen. Der Controller plant unterschiedliche Projekte in begrenzten Slots ein. Jeder Job besitzt eigene Logs, Abbruchsteuerung und ein eigenes Build-Verzeichnis. | Ein anderes Team kann einen Build einreichen, während bereits ein Build läuft. Eine doppelte Einreichung für dasselbe Projekt identifiziert den bestehenden Job. |
| Builder-Kapazität | Jobs warten in FIFO-Reihenfolge auf einem Controller mit ausgelasteten Slots. Der Job-Datensatz übersteht einen Controller-Austausch. | CLI und Console zeigen die Ergebnisse „queued“, „running“, „stopped“, „failed“, „interrupted“ und „completed“ an. Eine fehlende Abschlussquittung erfordert eine Prüfung. |
| Artefakt-Transport | Ein Controller-Build kann seine geprüften Artefakte in einen konfigurierten S3-kompatiblen Store veröffentlichen und den Index-Digest aufzeichnen. Ein Pull verifiziert Dateien gegen den Index und lässt das Manifest zu, bevor das Release im empfangenden Katalog freigegeben wird. | Ein Builder und ein Deployment-Controller müssen Zugriff auf denselben Store haben. Ein Loopback-MinIO-Endpunkt auf jedem Host kann auf unterschiedliche Buckets verweisen. |
| Ziel-Zulassung | Die Release-Prüfung und der Stack-Start teilen sich Source-, Gate-, Runtime- und Platzierungsprüfungen. Eine eingefrorene Anwendung liefert ihr eigenes SDK mit. | Test und Produktion können unterschiedliche Platzierungen haben. Diagnostizieren Sie fehlende Release-Bytes, abweichende Source-Eingaben und eine inkompatible Runtime, bevor Sie Prozesse ändern. |
| Mutations-Eigentümerschaft | Der Controller bezieht verlängerbare Deployment-Leases für betroffene Nodes. Ein mehrdeutiger Remote-Befehl behält seinen Ausführungs-Fence über einen Verbindungsverlust hinweg. | Unterschiedliche Nodes lassen unabhängige Schreiber zu. Native Mutationen auf einem gemeinsam genutzten Host werden derzeit serialisiert. Ein unveränderliches Deployment kann auf einen identifizierten Halter warten, während alle anderen Ziel-Leases freigegeben werden. Ein Timeout erfordert eine Beobachtung der vorherigen Operation. |
| Daten und Rollback | Migrations-Checksummen, Deployment-Historie, Runtime-Startnachweise und Anwendungs-Readiness sind getrennte Beobachtungen. | Wenden Sie ein früheres verifiziertes Artefakt erst erneut an, nachdem Sie dessen Datenkompatibilität geprüft haben. Eine additive Migration kann ein Rollback überdauern. Ein Legacy-Prozess ohne Attestierung wird als nicht gemeldet angezeigt. |
| Supervision | Ein residenter Eigentümer hält Anwendungsprozesse über eine kompatible Backend-Übergabe hinweg am Leben. Der Austausch des Eigentümers verfügt über eigene Lebenszyklus- und Fähigkeitsprüfungen. | Ein Anwendungsteam kann auf einem kompatiblen Node deployen, während ein anderes Team ein Plattform-Update qualifiziert. Der Austausch eines gemeinsam genutzten Eigentümers erfordert ein eigenes geprüftes Wartungsfenster. |

### Isolation auf einem gemeinsam genutzten Host {#isolation-on-a-shared-host}

Der empfangende Node verwaltet die Infrastrukturdeklaration, den beobachteten Zustand und die Service-Zugangsdaten für jedes Projekt und jeden Stack. Aktuelle Controller fordern nur die Datenbank-, Cache- und Storage-Zugangsdaten an, die für das Deployment deklariert wurden. Eine Anfrage nach Zugangsdaten ohne Scope wird auf einem Node abgelehnt, der mehrere Allokationen hostet. Container-Namen, überlappende veröffentlichte Ports und eine gemeinsam genutzte Mount-Quelle mit Schreibrechten für einen Benutzer stehen in Konflikt mit einer anderen registrierten Allokation. Gemeinsam genutzte schreibgeschützte Mounts bleiben nutzbar. Eine verifizierte Infrastrukturinstanz mit einzelnem Scope, die bei der Übergabe geerbt wurde, kann weiterhin ihren ursprünglichen Stack bedienen.

Ein Build-Slot isoliert Planung, Abbruchsteuerung und das Build-Verzeichnis. Registrierter Projektcode wird dennoch mit dem Betriebssystemkonto des Builders ausgeführt. Verwenden Sie getrennte Builder und Testressourcen für Projekte, die einander nicht vertrauen. Controller-Operator-Rollen erstrecken sich derzeit über registrierte Projekte hinweg. Node-Provisionierung und beschreibbare Infrastruktur verwenden weiterhin einen Lease auf Host-Ebene. Die beibehaltene Anwendungswiederherstellung in einem registrierten Cluster verfügt über separate signierte Operationen. Ihr Deployment-Adapter erfordert Empfänger-Fencing, bevor er ein neues Remote-Release zulassen kann.

### Anforderungen an unabhängige Operationen auf einem gemeinsam genutzten Host {#requirements-for-independent-operations-on-a-shared-host}

Der aktuelle exklusive native Schreib-Lease schützt auch Host-globale Operationen wie das Provisionieren eines Ausführungs-Service oder das Ändern des Ingress. Um ihn sicher zu verkürzen, muss der Empfänger das Write-Set jeder Mutation nachweisen. Anwendungs-Slots und Zugangsdaten gehören zu einem Projekt und einem Stack. Ein veröffentlichter Port gehört zu einer gebundenen Adresse und einem Protokoll. Eine Datenbankmigration gehört zu einer physischen Datenbank und einem Migrations-Namespace. Ein gemeinsam genutzter System-Service oder ein Volume hat genau einen deklarierten Eigentümer. Mehrere Controller müssen diese Ressourcen in einer deterministischen Reihenfolge anfordern und die Eigentümerschaft beim Empfänger erneut validieren, bevor eine Mutation angewendet wird.

Eine Deployment-Operation sollte ihren authentifizierten auslösenden Principal, das Projekt und den Stack, das unveränderliche Manifest und die vorherige Auswahl, die beobachtete Eigentümer-Epoche, den Ressourcensatz sowie die Quittungen pro Phase beibehalten. Die Wiederherstellung beobachtet zunächst jeden abgeschlossenen Effekt. Ein Worker kann einen Lesevorgang oder einen inhaltsadressierten Upload wiederholen. Das Wiederholen einer unsicheren Migration, eines Prozessstopps oder einer Traffic-Umschaltung erfordert einen Abgleich mit dem besitzenden Service. Clients können sich sicher erneut mit derselben Operations-ID verbinden.

Der aktuelle Build läuft auf dem Controller oder in einem explizit konfigurierten nativen CI-Builder. Das automatische Weiterleiten eines Builds an einen registrierten Linux-Worker erfordert eine deklarierte Build-Umgebung, eine Vertrauensrichtlinie, Ressourcenlimits und eine portierbare Source-Revision. Entwicklungsmaschinen sind unter Umständen die einzige Quelle eines privaten Commits. Ein Worker muss die gelieferte Git-Revision und die Registry-Sperrdatei verifizieren, bevor er Projektcode in seiner Build-Umgebung ausführt. Produktive Anwendungs-Zugangsdaten müssen außerhalb dieser Umgebung bleiben.

### Akzeptanzszenarien {#acceptance-scenarios}

* Reichen Sie zwei Projekte ein, brechen Sie einen dritten Job in der Warteschlange ab und beobachten Sie unabhängige Fortschritts- und Exit-Zustände in CLI und Console.
* Ersetzen Sie den Controller, nachdem ein finales Manifest geschrieben wurde und bevor ein Job-Ergebnis zugestellt wird. Stellen Sie das Ergebnis aus dem Manifest wieder her. Fehlt das Manifest, melden Sie die Unterbrechung.
* Versuchen Sie einen zweiten Schreibvorgang auf ein belegtes Ziel. Melden Sie den Halter und den Scope, ohne eine weitere Mutation auszulösen. Ein Deployment auf ein disjunktes Ziel kann fortfahren.
* Unterbrechen Sie die RPC-Verbindung nach einer zustandsändernden Anfrage und vor deren Antwort. Behalten Sie den Fence bei, verbinden Sie sich erneut und prüfen Sie den aufgezeichneten Effekt, bevor Sie fortfahren.
* Führen Sie Vorwärts- und Rückwärtsübergänge auf der tatsächlichen Node-Executable und ABI aus. Verifizieren Sie das zugelassene Artefakt, die Anwendungs-Readiness, das Datenbankmigrations-Ledger und den wiederhergestellten Traffic unabhängig voneinander.
