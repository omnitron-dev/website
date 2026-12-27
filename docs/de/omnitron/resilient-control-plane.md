---
id: "de/omnitron/resilient-control-plane"
slug: "/de/docs/omnitron/resilient-control-plane"
title: "Resiliente Control Plane"
description: "Zielarchitektur für Umgebungen, verifizierte Promotion, Placement, Recovery, Skalierung und delegierte Infrastruktur-Operationen."
locale: "de"
canonicalId: "omnitron/resilient-control-plane"
canonicalSha256: "2c27fb0ba0b39d4e"
---

# Resiliente Control Plane {#resilient-control-plane}

Omnitron soll operative Absichten in einen verifizierten Infrastrukturzustand überführen. Entwickler, Operatoren, Security Engineers oder Agenten wählen das gewünschte Ergebnis und seine zulässigen Rahmenbedingungen. Die Plattform übernimmt Planung, Admission, Ausführung, Recovery und Nachweisführung. Einen bequemen Button um einen nicht protokollierten Shell-Befehl herum bereitzustellen, erfüllt diesen Vertrag nicht.

:::info{title="Designstatus – 31. Oktober 2026"}
Dies ist die Zielarchitektur sowie der Abnahmevertrag für die Implementierung. Der
[Topologie-Workspace](./topology.md) implementiert Beobachtung, portable Zielentwürfe,
Validierung und dauerhafte Abnahme. Bestehende Release-Verifizierung, residente
Prozess-Ownership, Xec-Ausführung und Monitoring sind wiederverwendbare Grundlagen.

Flottenweites automatisches Placement, zugelassene Topologie-Migrationen, delegierte
Agenten-Ausführung und zustandsbehaftetes Failover sind durch diesen Workspace nicht
implementiert. Die folgenden Modelle und Richtlinien spezifizieren deren Entwicklung; es
handelt sich dabei nicht um neue Konfigurationsoptionen, die bereits in `omnitron.config.ts`
aktiviert werden können.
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

Die Reconciliation-Schleife arbeitet ereignisgesteuert mit einer begrenzten periodischen Bestandsreparatur.
Ein verpasstes Ereignis darf die Konvergenz verzögern, aber Drift nicht dauerhaft verbergen. Ereignisse wecken den
Controller auf; der maßgebliche Zustand und das Operations-Journal entscheiden, was er tun darf.

Jede Mutation folgt demselben Lebenszyklus. Domänen-Adapter legen fest, was Ausführung
und Verifizierung bedeuten. Ein Prozessneustart, eine PostgreSQL-Promotion und eine Routenänderung teilen sich
Autorisierung, Journaling und Observability; sie teilen sich keinen fiktiven universellen Rollback.

| Schicht | Zuständig für | Darf nicht duplizieren |
| --- | --- | --- |
| Kysera | Datenbanktransaktionen, Query-Funktionen und Migrationsmechanismus | Infrastruktur-Placement oder Node-Lebenszyklus |
| Titan database | Anwendungsintegration, Datenbank-Lebenszyklus, Migrations-Fassade und Provider-Fähigkeiten | Eine zweite Migrations-Engine |
| Titan core / Netron | Verträge, Principal-Propagation, Transport, Lebenszyklus, Diagnose und wiederverwendbare Abhängigkeitsplanung | Projekt-/Umgebungsrichtlinien |
| Titan PM | Lokale Prozesse, Pools, Supervision, Readiness und In-Process-Workflows | Flotten-Scheduling oder Daten-Failover |
| Optionale dauerhafte Workflow-Komponente | Persistierte Operationsübergänge, Effekt-Reconciliation, Abbruch- und Kompensationsverträge | Anbieterspezifisches SSH-, SQL- oder Container-Management |
| Xec | Lokale/Remote-Ausführung, SSH, Streaming, Skripte und Abbruch | Deployment-Admission oder Berechtigungsrichtlinien |
| Omnitron | Umgebungsabsicht, Ressourcen, Placement, Release-Admission, Reparaturrichtlinien, Adapter und Operator-Read-Models | Einen weiteren Prozess-Supervisor, SSH-Stack oder eine generische Rollen-Engine |
| Prism / Console / CLI | Barrierefreie Interaktion, Review, Fortschritt und Nachweise | Eigenständige Scheduling- oder Autorisierungsentscheidungen |
| Anwendung | Workload-/Ressourcendeklarationen, Readiness, Domänen-Recovery und Kompatibilitätsverträge | Private Deployment- oder Retry-Frameworks |

Halten Sie optionale Fähigkeiten unabhängig importierbar. Der einfache lokale Daemon sollte
keinen Konsensdienst, kein Agent-SDK, kein Cloud-Konto und keine Container-Runtime voraussetzen.
Nicht unterstützte Fähigkeiten sind erkennbar und führen zu einer präzisen Planablehnung.

## Audit der bestehenden Grundlagen {#audit-of-the-existing-foundations}

Diese Erkenntnisse bestimmen die Reihenfolge der Implementierung statt des Aufbaus einer parallelen Ersatzplattform.

| Bestehende Implementierung | Wiederverwendung | Grenze, die vor autonomer Ausführung geschlossen werden muss |
| --- | --- | --- |
| Release-Manifeste, Gates, `verifiedOn`, Attestierungen und Artefakt-Prüfsummen | Verifizierte unveränderliche Artefakte promoten | Die vollständige Placement-/Runtime-Kombination attestieren; aktuelle On-Node-Attestierung lehnt Multi-Node-Abdeckung, die sie nicht gemessen hat, bewusst ab |
| Residenter Owner und Backend-Handoff | Anwendungsprozesse während des Backend-Austauschs aktiv halten | Lokales Owner-Fencing ist kein Nachweis dafür, dass ein verlorener Remote-Server das Schreiben eingestellt hat |
| Stack-Deployment und Node-Ausführungs-Leases | Bestehende Host-Deployment-Effekte serialisieren | Legacy-`project/deployed/app`-Identität und projektbezogene Node-Konfiguration können beliebige Stacks/Allokationen auf einem Host nicht isolieren |
| Titan PM Pools | Lokale Nebenläufigkeit, Backoff und Health | Host-Pools entscheiden weder über Flottenkapazität noch über Failure-Domain-Placement |
| Titan PM Workflows | Phasen, Abhängigkeitsreihenfolge und Kompensation | Der Ausführungszustand liegt im Arbeitsspeicher; es handelt sich nicht um ein dauerhaftes Recovery-Journal |
| Pipeline-Ausführung | Geprüfte Revisionen, begrenzte Ausgabe, Abbruch und Berichte über unterbrochene Läufe | Unterbrochene externe Effekte sind nicht automatisch erneut abspielbar |
| SQLite-State-Store und Telemetrie-Outboxen | Lokale Dauerhaftigkeit und unabhängig bestätigte Zustellung | Eine Telemetrie-Quittung ist weder ein Control-Plane-Quorum noch ein Nachweis für die Datenbank-Recovery eines Workloads |
| Cluster-Lease und Konfigurationssynchronisation | PostgreSQL-Epochen, Administrator-Leadership-Transfer sowie empfängerverifizierte Managed-Stack-Stopps und Wiederherstellung beibehaltener Anwendungen | Jeder zusätzliche Effekt erfordert die Zulassung durch seinen Ressourcen-Owner. Die Verteilung von Konfiguration und Befehlshistorie unterliegt separaten Anforderungen. |
| Bestehende Rollen und `@omnitron-dev/access` | Gemeinsame Rollenhierarchie und Berechtigungsabgleich | Ressourcenbezogene Delegation, Live-Budgets und schrittweise Berechtigungen müssen durchgesetzt werden; Rollennamen allein leisten dies nicht |

Relevante Quellgrenzen sind `project/topology-control.ts`, `project/topology-state.ts`,
`project/stack-placement.ts`, `release/manifest.ts`, `services/node-deploy-lease.ts`,
`project/node-app-config.ts`, `cluster/leader-election.ts`, `cluster/cluster.rpc-service.ts`
und `packages/titan-pm/src/process-workflow.ts`.

Der aktuelle Remote-Stop-Pfad benötigt außerdem einen vom Node bestätigten Lebenszyklus-Vertrag: Das Trennen
des Master-Peers oder das Löschen seines lokalen Status darf nicht als Stoppen von Remote-Prozessen gelten.
Keine automatische Migration darf von dieser Abkürzung abhängen. Alle akzeptierten Zieländerungen bleiben
von der ausführbaren Konfiguration isoliert, bis ein Ausführungspfad diese Grenzen einhält.

## Ressourcenmodell {#resource-model}

Verwenden Sie ein einziges kanonisches Umgebungsmodell. Bestehende Stacks werden zu dessen Kompatibilitätsoberfläche;
pflegen Sie keinen unverbundenen Umgebungs-Scheduler neben dem Stack-Manager.

| Ressource | Stabile Identität und Bedeutung |
| --- | --- |
| Projekt | Zuständigkeitsgrenze; Anzeigenamen können sich ändern, ohne die Identität zu verändern |
| Umgebung | `dev`, `test`, `stage`, `prod` oder ein anderer Name; Release-Richtlinie, Kontingente, Bindings und Verfügbarkeitsziele |
| Workload | Logische Anwendung / logischer Dienst, Artefakt-Referenz, Runtime-Adapter, Ressourcen, Readiness und Zustandsvertrag |
| Replikat / Allokation | Eine bestimmte Workload-Revision, platziert auf einer Node-Inkarnation mit Ressourcenreservierungen |
| Node | Registrierte Maschinenidentität, aktuelle Inkarnation, verifizierte Fähigkeiten und gemessene Kapazität; die Adresse ist austauschbar |
| Node-Pool | Zulässige Ressourcen, Fehlerdomänen, Reserve-Richtlinie, Vertrauensgrenzen und Beschaffungsbudget |
| Service-Binding | Eine logische Consumer-/Provider-Beziehung, die bei der Ausführung zu tatsächlichen Endpunkten und Secret-Referenzen aufgelöst wird |
| Datenressource | Speicheridentität, Replikations-/Backup-Zuständigkeit, Recovery-Nachweise, RPO und RTO |
| Route | Traffic- oder Publikationsbeziehung, Update-Strategie und Readiness-Bedingungen |
| Operation | Dauerhafter Versuch, einen geprüften Plan umzusetzen, mit Schritten, Quittungen und Recovery-Zustand |

Node-ID, Node-Inkarnation, Workload-ID, Replikat-Slot und Prozess-PID sind voneinander getrennt.
Die Wiederverwendung einer IP-Adresse darf nicht die Ausführungsbefugnis oder Schreiber-Identität eines ausgefallenen Servers
erben. Ein Ersatz-Node wird als neue Inkarnation registriert und vor der Zulassung verifiziert.

Gewünschter (Desired), zugelassener (Admitted) und beobachteter (Observed) Zustand sind getrennte Revisionen:

- **Desired** beschreibt das Ziel, das ein autorisierter Akteur akzeptiert hat.
- **Admitted** identifiziert den exakten Plan, das Artefakt-Set, die Richtlinienrevision und die Ressourcenreservierungen,
  die Effekte erzeugen dürfen.
- **Observed** enthält Nachweise eines Owners/einer Runtime, den Beobachtungszeitpunkt und
  die Aktualität. Fehlende Nachweise sind `unknown`, nicht null, gesund oder gestoppt.

Jede Ressource hat eine explizite Feldzuständigkeit. Git-verwaltete Absichten können nicht stillschweigend
von der Console oder einem Agenten überschrieben werden. Die Console kann eine Änderung daran vorschlagen oder Felder bedienen,
die der Runtime-Richtlinie zugewiesen sind. Die Admission löst Konflikte auf, anstatt sich darauf zu verlassen,
welcher Controller zuletzt geschrieben hat.

## Vom Laptop in die Produktion {#from-a-laptop-to-production}

Die Entwicklung nutzt lokalen Quellcode und schnelles Feedback. Test/Stage/Prod beziehen unveränderliche
Releases gemäß den Umgebungsrichtlinien. Die Promotion in die Produktion verweist auf dieselbe verifizierte
Artefakt-Identität, statt aus dem aktuellen Arbeitsverzeichnis des Entwicklers neu zu bauen.
Nutzen Sie die bestehenden Verträge für [Release-Manifest und Verifizierung](./releases.md).

Ein Artefakt-Set muss Quellrevisionen, Abhängigkeits-Lock, Plattform/Architektur,
Runtime-Kompatibilität, Anwendungsartefakte, Migrations-Set und Konfigurationsschema identifizieren.
Secrets bleiben versionierte Referenzen. Eine Secret-Rotation oder Richtlinienänderung kann
einen ausstehenden Plan ungültig machen, ohne Werte in dessen Digest oder in der UI offenzulegen.

Statische Frontends erfordern eine explizite Entscheidung: Runtime-Konfiguration mit einem unveränderlichen
Bundle oder separat gebaute und attestierte Varianten innerhalb eines Release-Manifests. Ein Test-Bundle
mit fest einkodierten Endpunkten kann nicht als byte-identisch mit einem anderen Produktions-Bundle
beansprucht werden. Multi-Architektur-Builds behalten im selben Release entsprechend unterschiedliche Prüfsummen.

Die Promotion durchläuft umgebungsspezifische Gates: Artefakt-Verifizierung, Kapazität,
Datenkompatibilität, Kandidaten-Readiness, Smoke-Tests und Traffic-Prüfungen. Ein Ergebnis von
einem Node kann nicht jedes Replikat attestieren. Persistieren Sie genau die Messungen und Aktualitätsbedingungen,
die für die Zulassung der nächsten Umgebung herangezogen wurden.

Führen Sie Schema-Migrationen einmalig unter dem bestehenden Titan-database-/Kysera-Koordinationsvertrag
aus, nicht einmal pro Replikat. Bevorzugen Sie Expand-/Contract-Änderungen, die eine Überschneidung alter und neuer
Anwendungsrevisionen ermöglichen. Ein Release-Rollback muss Schema- und Datenkompatibilität explizit bewerten;
das Ändern eines Anwendungs-Symlinks kann eine unumkehrbare Migration nicht rückgängig machen.

## Platzierung und Reservekapazität {#placement-and-reserve-capacity}

Trennen Sie Machbarkeit von Ranking. Eine gering ausgelastete, aber inkompatible Maschine ist
kein Kandidat. Diese Unterscheidung findet sich auch im [Scheduling-Modell von Nomad](https://developer.hashicorp.com/nomad/docs/concepts/scheduling/how-scheduling-works):
Logische Arbeit und Node-Allokationen sind getrennt, Kandidaten-Constraints gehen dem Scoring voraus,
und gleichzeitige Pläne erfordern Admission-Konfliktprüfungen.

Machbarkeitsprüfungen umfassen:

- Umgebungs-/Pool-Berechtigungen, Node-Identität und -Inkarnation, Wartungs-/Quarantäne-Status.
- Betriebssystem, Architektur, Runtime-Version und erforderliche Ausführungs-, Speicher- und Netzwerkfähigkeiten.
- CPU, Arbeitsspeicher, Festplatte, I/O und andere deklarierte Ressourcen, einschließlich ausstehender Reservierungen.
- Erreichbarkeit erforderlicher Dienste, Datenlokalität und Storage-Attachment-Constraints.
- Verteilung auf Failure-Domains, Anti-Affinität, erforderliche Co-Lokation, Ports und Availability-Budget.
- Ausreichend aktuelle Kapazitäts- und Health-Nachweise; fehlende Messwerte bedeuten nicht Leerlauf.

Erstellen Sie ein Ranking ausschließlich für machbare Kandidaten anhand einer versionierten, deterministischen Policy. Berücksichtigen Sie
effektiven Headroom, Auslastungsdruck, Lokalität, Verteilung auf Failure-Domains, erwartete Startkosten
und Betriebskosten. Legen Sie jede Score-Komponente und jedes abgelehnte Constraint im Plan offen.
Ein stabiles Tie-Breaking verhindert unerklärliche Verschiebungen zwischen gleichwertigen Nodes.

Das Resource Accounting muss zwischen verwalteten Reservierungen und nicht verwalteter Last unterscheiden. Ziehen Sie
nicht sowohl die Reservierung als auch die Nutzung für denselben Workload doppelt ab. Reservieren Sie Headroom für das Betriebssystem
und berücksichtigen Sie temporäre Überschneidungen während des Rollouts. Aktualisieren Sie die gemessene nicht verwaltete
Last und lehnen Sie veraltete Pläne ab, bevor Sie Reservierungen im autoritativen Store festschreiben.

Ein CPU-Prozentsatz allein reicht nicht aus: 90 % bei unterschiedlicher Kernanzahl bedeuten nicht dieselbe
Kapazität, und ein speicherbegrenzter Dienst kann nicht nur deshalb platziert werden, weil die CPU im Leerlauf ist. Unterscheiden Sie
hartes Enforcement von unverbindlichem Accounting. Ein Node ohne die erforderliche Isolations- oder Ressourcen-Enforcement-Fähigkeit
kann keinen Workload hosten, dessen Policy diese Garantie verlangt.

Warme Reserve-Nodes sind bereits vor einem Vorfall registriert, authentifiziert, gesund, kompatibel und im
Inventar enthalten. Kalte oder unerreichbare Maschinen stellen keine unmittelbar nutzbare
Kapazität dar. Die Pool-Policy unterscheidet Notfallreserven von regulärer Skalierungskapazität
und protokolliert, wenn eine Wiederherstellung auf die Reserve zurückgreift.

Wenn sich kein bevorzugter Node qualifiziert, kann eine begrenzte Notfall-Policy eine temporäre Platzierung
auf einem anderen geeigneten Node mit definiertem Ablaufdatum, Ressourcenobergrenze und Behebungsaufgabe erlauben.
Sie muss dennoch alle Sicherheits-, Daten- und Mindestverfügbarkeits-Constraints erfüllen. Verdrängen Sie niemals stillschweigend
einen anderen kritischen Dienst und überschreiten Sie niemals dessen Kontingent, um den Plan erfolgreich erscheinen zu lassen.

## Wiederherstellung ohne konkurrierende Owner {#recovery-without-competing-owners}

Ein RPC-Verlust bedeutet den Verlust der Beobachtbarkeit. Eine Netzwerkpartition kann dazu führen, dass die ursprüngliche
Anwendung weiterhin Benutzer bedient oder in ihre Datenbank schreibt. Einen Ersatz für einen Single
Writer allein auf dieser Grundlage zu starten, ist unsicher. Kubernetes dokumentiert dasselbe Identitätsrisiko
beim [erzwungenen Löschen einer unerreichbaren Stateful-Instanz](https://kubernetes.io/docs/tasks/run-application/force-delete-stateful-set-pod/).

Die Wiederherstellungssequenz ist explizit:

1. Erkennen Sie ein verfehltes SLO oder eine veraltete Beobachtung; klassifizieren Sie Prozessausfall, Host-Ausfall,
   Abhängigkeitsausfall, Control-Plane-Ausfall oder unbekannte Konnektivität.
2. Wenden Sie Debounce, Backoff und ein gemeinsames Failure-Budget an. Stellen Sie eine abstürzende Revision
   oder ausgefallene Abhängigkeit unter Quarantäne, anstatt jede abhängige Anwendung wiederholt zu verschieben.
3. Beschaffen Sie die durch den State-Contract des Workloads erforderliche Autorität. Führen Sie bei Bedarf ein Fencing des vorherigen
   Writers durch; ein abgelaufener Controller-Lease allein beweist nicht, dass sein
   Prozess oder externe Schreibvorgänge gestoppt wurden.
4. Wählen Sie eine machbare Ersatzallokation aus und reservieren Sie diese atomar.
5. Materialisieren Sie verifizierte Artefakte und Konfigurationen. Stellen Sie Daten ausschließlich über
   den zuständigen Adapter und dessen deklarierte Wiederherstellungsnachweise wieder her bzw. binden Sie sie darüber ein.
6. Starten und verifizieren Sie Readiness, Identität, Abhängigkeiten und Datenkonsistenz.
7. Veröffentlichen Sie Routen/Endpunkte, leiten Sie alten Traffic ab (Drain), sofern erreichbar, und bestätigen Sie die Änderung.
8. Protokollieren Sie das beobachtete Ergebnis, geben Sie veraltete Reservierungen frei und melden Sie alle zurückbehaltenen
   Ressourcen oder ungelösten Effekte. Die Bereinigung ist eine eigene zugelassene Aktion.

Ein alter Node, der aus einer Partition zurückkehrt, wird für die Reconciliation unter Quarantäne gestellt. Er kann
seine alte Allokation oder Schreibautorität nicht einfach deshalb zurückfordern, weil er dieselbe Adresse hat.
Vermeiden Sie automatische Failback-Oszillationen; der Umzug von einer Notfallplatzierung an den endgültigen
Zielort erfordert einen weiteren Plan und eine Prüfung des Availability-Budgets.

### State-Contracts {#state-contracts}

| Workload-Klasse | Erforderlicher Wiederherstellungsnachweis |
| --- | --- |
| Zustandsloser Request-Handler | Verifiziertes Artefakt, bereite Replica, Routing-Mitgliedschaft und duplikatsicheres Request-Verhalten |
| Queue-/Periodischer Worker | Lease-/Claim-Eigentümerschaft, Acknowledgment-Semantik und Idempotenz oder Deduplizierung für Effekte |
| Single Writer | Von der Daten-/Ressourcenautorität akzeptierter Fencing-Nachweis, bevor ein weiterer Writer startet |
| Replizierte Datenbank | Adapter-bestätigter Term/Leader, Replikationsposition, Quorum-Policy und Fencing des alten Primary |
| Aus Backup wiederhergestellter Dienst | Verifiziertes Backup/Prüfsumme, Abschluss der Wiederherstellung, Replay-Position und explizit akzeptierte Datenverlustgrenze |
| Node-lokaler Zustand ohne Wiederherstellungsquelle | Platzierung mit präziser Begründung der fehlenden Daten blockiert |

RPO und RTO sind deklarierte Zielvorgaben, keine Versprechen, die aus dem Health-Status eines Containers abgeleitet werden.
Messen Sie die erreichbare Wiederherstellung an diesen Vorgaben. PostgreSQL, Redis, Object Storage und andere
Stateful-Dienste behalten ihre eigenen Wiederherstellungsprotokolle. Ersetzen Sie diese Protokolle nicht
durch eine generische Volume-Kopie und verwechseln Sie Monitoring-Replikation nicht mit der Replikation von Anwendungsdaten.

## Skalierung auf der richtigen Ebene {#scaling-at-the-correct-level}

Titan PM steuert die lokale Pool-Parallelität. Omnitron steuert Flotten-Allokationen und
die aggregierte Workload-Kapazität. Jede Entscheidungsvariable hat genau einen Owner. Die Flotten-Policy
legt ein Worker-Budget pro Allokation fest, sodass unabhängige lokale und globale Controller
ihre Skalierungsentscheidungen nicht gegenseitig multiplizieren können.

Nutzen Sie sowohl Workload-Signale als auch Ressourcendruck: Latenz-Perzentile, Queue-Alter/-Tiefe,
Durchsatz, Event-Loop-Sättigung, Startkosten und Error-Budget. Policies begrenzen minimale
und maximale Replicas, Änderungsrate, Stabilisierungsfenster, Cooldown und die gesamten Ressourcenkosten.
Eine wachsende Queue, die durch eine nicht verfügbare Datenbank verursacht wird, darf nicht unbegrenzt viele Worker auslösen.

Unbekannte oder veraltete Metriken blockieren ein Scale-down. Warm-up und Readiness bestimmen, ob eine neue
Replica für Messungen herangezogen werden darf. Mehrere Signale erfordern explizite Kombinationsregeln.
Kubernetes HPA bietet eine nützliche [Referenz für Konservatismus bei fehlenden Metriken und Stabilisierung](https://kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/);
Omnitron muss seine eigenen Entscheidungsgrundlagen und Limits offenlegen, anstatt eine Prozentformel blind zu kopieren.

Trennen Sie die Workload-Skalierung von der Beschaffung neuer Nodes. Nutzen Sie zuerst geeignete registrierte Kapazität;
greifen Sie erst danach auf genehmigte Reserven zurück. Eine anbieterspezifische Maschinenbereitstellung ist optional und
erfordert eine eigene Kosten-, Credential- und Failure-Domain-Policy. Bare-Metal-, virtuelle und
containerbasierte Workloads bleiben ohne verpflichtende Cloud-Integration abbildbar.

## Dauerhafte Operationen und Verfügbarkeit der Control Plane {#durable-operations-and-control-plane-availability}

Ein Operationsjournal erfasst die unveränderliche Absicht (Intent) und jeden Zustandsübergang. Der minimale
Datensatz umfasst Operations-/Schritt-IDs, Akteur/Delegation, Ziel-IDs und -Inkarnationen, gewünschte
Generation, Artefakt- und Argument-Digests, Policy-Revision, Ressourcenreservierungen,
Autoritätsepoche, Deadline, Versuch, erwartete Effekte und den Recovery-Contract.

Persistieren Sie Admission, Reservierungen, Operationszustand und Dispatch-Outbox-Eintrag atomar.
Eine verlorene Antwort wird anhand der Operations-ID abgeglichen. Ein erneuter Transportversuch kann einen
Request wiederholen; die dauerhafte Quittung (Receipt) des Nodes macht dies von einem neuen Effekt unterscheidbar.
Versprechen Sie keine Exactly-once-Ausführung nach außen: Adapter müssen entweder eine stabile
Effekt-ID deduplizieren oder deren bestehendes Ergebnis ermitteln, bevor ein weiterer Versuch unternommen wird.

Sinnvolle Operationszustände sind `planned`, `admitted`, `executing`, `verifying`, `succeeded`,
`failed`, `cancelling`, `cancelled`, `compensating`, `compensated`, `unknown` und
`needs-intervention`. Eine abgelaufene Deadline kann zu `unknown` führen. Ein Abbruch ist lediglich eine Anfrage, bis
der Executor bestätigt, was gestoppt wurde. Eine Kompensation ist eine separate Operation mit eigenen
Quittungen und Fehlern; sie darf nicht gleichzeitig mit einem ungelösten Effekt ausgeführt werden.

Verwenden und extrahieren Sie die bestehenden Titan-Workflow-Mechanismen in eine optionale dauerhafte
Ausführungsinstanz, sobald deren Speicher- und Reconciliation-Contracts implementiert sind. Halten Sie
die bestehende In-Process-PM-Fassade kompatibel. Führen Sie keinen weiteren DAG-Runner in
Omnitron, keinen weiteren Scheduler in der Console und kein Versprechen eines persistenten Workflows ein, das lediglich auf einer In-Memory-Map basiert.

Der Authority Store unterstützt zwei explizite Modi:

| Modus | Garantie und Einschränkung |
| --- | --- |
| Lokal / einzelner Controller | SQLite-Transaktionen und dauerhafte Quittungen auf einer Autorität; bestehende Workloads überleben einen Controller-Neustart, aber der Verlust der Autoritätsmaschine erfordert ein Restore |
| HA-Controller | Eine autoritative transaktionale Historie, Compare-and-Swap-Admission, monotone Fencing-Epochen und zertifizierte Failover-Semantik; keine Mutationen ohne Autorität |

Der HA-Provider kann ein unabhängig betriebenes PostgreSQL-Deployment über
Titan-Datenbank/Kysera nutzen, sofern dessen Replikations-/Failover-Konfiguration diesen Contract erfüllt.
Ein optionaler, etablierter konsensbasierter Provider ist eine weitere Implementierung, keine
neue verpflichtende Abhängigkeit. Entwickeln Sie keinen zweiten vereinfachten Konsensalgorithmus rund um
die aktuelle Election-Klasse. Store-Fähigkeiten müssen verifiziert und dürfen nicht aus dem
Produktnamen abgeleitet werden. Die [dokumentierten Garantien von etcd](https://etcd.io/docs/v3.6/learning/api_guarantees/)
veranschaulichen, warum autoritative Reads, committete Writes und asynchrone Watches unterschiedliche Garantien sind.

Ausführungsepochen werden vom Effekt-Owner geprüft und persistiert. Ein gültiges JWT oder die
Annahme eines Controllers, der Leader zu sein, reicht nicht aus. Ein State-Rollback auf einem Node,
ein Restore des Authority Store und ein erneutes Node-Enrollment erfordern eine explizite Inkarnations-/Epochen-Reconciliation.
Der Control Store und sein Bootstrap-Pfad dürfen nicht allein von einer
Anwendung abhängen, die der nicht verfügbare Controller zuerst starten müsste.

## Sicherheit und Agentenparität {#security-and-agent-parity}

Erweitern Sie das bestehende Rollen-/Berechtigungssystem; fügen Sie keine reine Agenten-Allowlist hinzu. Der Ressourcen-Scope
umfasst Organisation/Projekt, Umgebung, Workload, Node-Pool, Datenressource und
Operation. Die Capabilities unterscheiden zwischen Lesen, Entwerfen, Zulassen (Admitting), Ausführen, Abbrechen,
Hochstufen (Promoting), Ableiten (Draining), Ändern von Policies und Zerstören zurückbehaltener Ressourcen.

Die effektive Autorität eines Agenten ist die Schnittmenge aus den aktuellen Rechten seines Owners,
der Delegation, dem laufspezifischen Scope, dem Ablaufdatum, den Budgets und der Policy. Eine Freigabe (Approval) erfüllt eine erforderliche
Freigabebedingung; sie gewährt keine fehlende Berechtigung. Prüfen Sie die Autorität bei der Admission
und bei jedem privilegierten Effekt erneut. Ein Widerruf verhindert zukünftige Effekte und löst die deklarierte
Eindämmungs-Policy (Containment Policy) für bereits laufende Arbeiten aus. Siehe [delegierte Operationen](./agents.md).

Der Node registriert sich mit einer Maschinenidentität und einer verifizierten Vertrauensbeziehung. Binden Sie die Transportidentität
an die Absender-Node-ID; authentifizieren Sie Election-/Control-Nachrichten; beschränken Sie kurzlebige
Ausführungs-Credentials auf Audience, Ressourcen, Operation und Epoche. Ersetzen Sie die Abhängigkeit von
anonymen Mitgliedschafts-Claims und breit wiederverwendbaren Node-Signing-Secrets vor der HA-Automatisierung.

Pläne legen Effekte und Ressourcenidentitäten ohne geheime Werte offen. Secrets werden
bei der Ausführung vom privilegierten Broker aufgelöst und aus Logs, Quittungen und Exporten geschwärzt. Eine
beliebige SSH-/Skript-Operation trägt die Betriebssystem-Autorität ihres Zielkontos; sie kann
eine eng gefasste Berechtigung wie „einen Dienst reparieren“ nicht allein dadurch erben, dass sie in einen API-Aufruf verpackt wird.

Die Audit-Absicht geht den Effekten voraus und das Ergebnis folgt auf die Verifizierung. Eine durchsuchbare Audit-Kopie
darf vorübergehend nicht verfügbar sein, solange das dauerhafte Autoritätsjournal die Operation aufzeichnet;
ein Ausfall des autoritativen Journals blockiert neue Effekte. Exportieren Sie Sicherheits-Audits gemäß Retention-Policy an eine
unabhängige Senke (Sink). Eine lokale Append-only-Tabelle ist gegenüber einem Host-Administrator nicht manipulationssicher.

## Produktinteraktion {#product-interaction}

Der Umgebungsarbeitsbereich der Console sollte Scope, gewünschte Generation und aktuellen Zustand sichtbar halten, ohne große Überschriften zu duplizieren. Bieten Sie Ansichten für logische Workloads, physische Platzierung, Datenabhängigkeiten und Routen über dasselbe Ressourcenmodell an. Linienstile und Inspector-Nachweise unterscheiden zwischen deklarierten, beobachteten und unbekannten Beziehungen.

Die Auswahl einer Umgebung zeigt deren verifiziertes Release, die Verfügbarkeit, den Kapazitäts- und Reservedruck sowie aktive Operationen an. Das Bearbeiten eines Workloads öffnet einen kompakten Inspector für Replikate, Ressourcenanforderungen, Runtime, Bindings und Richtlinien. Das Ziehen einer Platzierung erstellt einen Entwurfsvorschlag; nur ein geprüfter, zugelassener Plan kann ihn ausführen.

Die Prüfung zeigt ausgewählte und abgelehnte Nodes, Ressourcendeltas, betroffenen Datenverkehr, Auswirkungen auf die Verfügbarkeit, Anforderungen an die Datenwiederherstellung und Kompensationsgrenzen. Die Ausführung zeigt den tatsächlichen Schrittfortschritt, Zeitstempel und Quittungen an. Unbekannte Vorgänge bleiben zusammen mit der nächsten sicheren Diagnoseaktion sichtbar. Für eine Operation, deren Dauer sich nicht abschätzen lässt, gibt es keine vorgetäuschte Prozentangabe.

Nutzen Sie das Fokus-Management von Prism/MUI, reaktionsfähige Inspectoren und Tastaturbefehle. Dieselben semantischen Operations-IDs und strukturierten Fehler steuern auch das CLI-JSON und Agenten-Tools. Gespeicherte Ansichten, Tastaturkürzel und das Topologie-Layout sind Benutzereinstellungen; sie verändern keine Infrastruktur. Bevorzugen Sie inkrementelle Ereignis-Updates und zusammengeführte Bestandsabfragen gegenüber dem separaten Polling der gesamten Flotte aus jedem einzelnen Panel.

## Verteilter Ingress und Dienstveröffentlichung {#distributed-ingress-and-service-publication}

Das Modell unterstützt Gateways, Origin-Dienste, Schutz-Worker und Veröffentlichungs-Controller als reguläre typisierte Workloads und Beziehungen. Trennen Sie einen Traffic-Edge von einem Steuerungs-/Veröffentlichungs-Edge: Ein Onionbalance-Publisher ist kein HTTP-Proxy im Anfragepfad. Sein [Design](https://tpo.pages.torproject.net/onion-services/onionbalance/design/) bestimmt diese Adaptergrenze. Tor-Introduction-Point-Abwehrmaßnahmen und eine HTTP-Proof-of-Work-Challenge sind unterschiedliche Mechanismen mit unterschiedlichen Metriken und Richtlinien.

Routen-Adapter deklarieren sichere Update-/Rollback-, Propagierungs- und Bereitschaftsprüfungen. Reservekapazität und unabhängige Fehlerdomänen gelten auch für Schutz-Worker. Die Schutzlast darf nicht die letzten Ressourcen der Control Plane verbrauchen oder stillschweigend die Origin-Isolation umgehen. Jeder optionale Adapter meldet die Fähigkeiten, die er tatsächlich implementiert.

## Auslieferungs-Gates {#delivery-gates}

| Phase | Erforderliches Ergebnis vor der Aktivierung |
| --- | --- |
| Beobachtung und Ziel-Arbeitsbereich | Node-qualifizierte Nachweise; unbekannte Zustände; geschlossene Schemas; Schutz vor gleichzeitiger Bearbeitung; keine implizite Runtime-Mutation |
| Dauerhafte Ausführung | Gemeinsamer Workflow-Kernel, persistierte Schritte/Outbox/Quittungen, explizite Unsicherheit, Node-authentifizierte Effekt-Eigentümerschaft, zuweisungssichere Namen und bereichsbezogener Remote-Lebenszyklus |
| Zustandslose Platzierung und Reparatur | Reservierungen, aktuelle Kapazität, Fehlerdomänen, Bereitschaft/Routing, abgeschirmte Ausführung (Fencing), begrenzte Reservenutzung und Neustart-Wiederherstellung |
| Zustandsbehaftete Wiederherstellung | Dienstspezifische Adapter; getestete Backups/Replikation; RPO/RTO-Nachweise; Fencing alter Writer; Ablehnung bei unzureichenden Nachweisen |
| HA-Autorität | Zertifizierte Store-Semantik, Multi-Controller-Konkurrenztests, dauerhafte Epochen, Partitionsbehandlung und unabhängiges Bootstrapping/Restore |
| Adaptive Skalierung und Beschaffung | Stabilisierte Multi-Signal-Richtlinie, lokale/globale Budgetkoordination, Kostenlimits, Scale-down-Sicherheit und erklärbare Entscheidungen |

Standardmäßig gelten reine Beobachtung und geprüfte Pläne. Aktivieren Sie begrenzte automatische Aktionen pro Umgebung erst, nachdem der entsprechende Adapter und die zugehörige Richtlinie ihr Gate bestanden haben. Eine nicht unterstützte Operation bleibt eine explizite Fähigkeitsablehnung und wird nicht als unvollständiges „erfolgreiches“ Deployment verbucht.

Die Verifizierungsmatrix muss verlorene Anfragen/Antworten, doppelte Zustellungen, Abstürze vor/nach dem Commit, den Austausch eines Nodes unter derselben Adresse, Partitionen und veraltete Leader, Zeitabweichungen (Clock Skew), volle Datenträger, abgelaufene/widerrufene Berechtigungen, veraltete Metriken, Portkonflikte, gleichzeitige Reservierungen, fehlerhafte Artefakte, fehlschlagende Migrationen, verspätete Handler, fehlgeschlagene Kompensationen und die Rückkehr eines alten Writers abdecken. Üben Sie dieselben Szenarien über CLI und Console durch und weisen Sie nach, dass unbeteiligte Anwendungen während Control-Plane-Upgrades weiterlaufen.

Eine erste Implementierung ist freigabefähig, wenn ihr zugesicherter Funktionsumfang verifiziert ist, nicht unterstützte Fälle explizit ausgewiesen sind und Wiederherstellungsverfahren die gespeicherten Nachweise reproduzieren. Industrielle Qualität zeigt sich in der Belastbarkeit und Klarheit dieser Garantien, nicht in der Anzahl gleichzeitig bereitgestellter Steuerelemente oder Adapter.

## Projektübergreifendes Deployment-Audit und -Design {#multi-project-deployment-audit-and-design}

Die Control Plane verwendet eine Projektregistrierung für die Eigentümerschaft, einen Stack für die vorgesehene Umgebung, einen Manifest-Digest für das Artefakt sowie eine Node-Identität und Owner-Epoche für die Ausführung. Menschliche Operatoren und Agenten nutzen dieselben authentifizierten Netron-Methoden. Ein Zielsystem kann mehrere Projekte beherbergen. Gemeinsam genutzte Infrastruktur benötigt einen expliziten Eigentümer und explizite Konsumenten.

| Abgrenzung | Implementiertes Verhalten | Betriebliche Auswirkung |
| --- | --- | --- |
| Quellcode und Build | Ein eingereichter Build fixiert Projekt- und SDK-Revisionen. Der Controller plant unterschiedliche Projekte in begrenzten Slots ein. Jeder Job besitzt eigene Logs, eine eigene Abbruchsteuerung und ein eigenes Build-Verzeichnis. | Ein anderes Team kann während eines laufenden Builds einreichen. Eine doppelte Einreichung für dasselbe Projekt verweist auf den bereits bestehenden Job. |
| Builder-Kapazität | Jobs warten bei voll belegten Slots auf einem Controller in FIFO-Reihenfolge. Der Job-Datensatz überdauert einen Austausch des Controllers. | CLI und Console zeigen die Zustände eingereiht, laufend, gestoppt, fehlgeschlagen, unterbrochen und abgeschlossen an. Eine fehlende Abschlussquittung erfordert eine Prüfung. |
| Artefakt-Transport | Ein Controller-Build kann seine geprüften Artefakte in einen konfigurierten S3-kompatiblen Store veröffentlichen und den Index-Digest erfassen. Ein Pull verifiziert Dateien gegen den Index und lässt das Manifest zu, bevor das Release im empfangenden Katalog bereitgestellt wird. | Ein Builder und ein Deployment-Controller müssen Zugriff auf denselben Store haben. Ein Loopback-MinIO-Endpunkt auf jedem Host kann auf unterschiedliche Buckets verweisen. |
| Zielzulassung | Die Release-Prüfung und der Stack-Start teilen sich Quell-, Gate-, Runtime- und Platzierungsprüfungen. Eine eingefrorene Anwendung liefert ihr eigenes SDK mit. | Test- und Produktionsumgebung können unterschiedliche Platzierungen aufweisen. Diagnostizieren Sie fehlende Release-Bytes, abweichende Quelleingaben und eine inkompatible Runtime, bevor Sie Prozesse ändern. |
| Mutations-Eigentümerschaft | Der Controller erwirbt verlängerbare Deployment-Leases für betroffene Nodes. Ein mehrdeutiger Remote-Befehl behält seinen Ausführungs-Fence über einen Verbindungsverlust hinweg bei. | Unterschiedliche Nodes lassen unabhängige Writer zu. Native Mutationen auf einem gemeinsam genutzten Host werden derzeit serialisiert. Ein unveränderliches Deployment kann auf einen identifizierten Lease-Inhaber warten und dabei alle anderen Ziel-Leases freigeben. Eine Zeitüberschreitung erfordert eine Beobachtung der vorherigen Operation. |
| Daten und Rollback | Migrations-Prüfsummen, Deployment-Historie, Nachweise zum Runtime-Start und Anwendungsbereitschaft sind getrennte Beobachtungen. | Wenden Sie ein früheres verifiziertes Artefakt erst nach Prüfung seiner Datenkompatibilität erneut an. Eine additive Migration kann einen Rollback überdauern. Ein Legacy-Prozess ohne Attestierung wird als nicht gemeldet angezeigt. |
| Überwachung | Ein residenter Owner hält Anwendungsprozesse während einer kompatiblen Backend-Übergabe am Leben. Der Austausch des Owners hat einen eigenen Lebenszyklus und eigene Fähigkeitsprüfungen. | Ein Anwendungsteam kann auf einem kompatiblen Node deployen, während ein anderes Team ein Plattform-Update qualifiziert. Der Austausch eines gemeinsam genutzten Owners erfordert ein eigenes geprüftes Wartungsfenster. |

### Isolation auf einem gemeinsam genutzten Host {#isolation-on-a-shared-host}

Der empfangende Node verwaltet die Infrastrukturdeklaration, den beobachteten Zustand und die Dienst-Zugangsdaten für jedes Projekt und jeden Stack getrennt. Aktuelle Controller fordern nur die für das Deployment deklarierten Datenbank-, Cache- und Storage-Zugangsdaten an. Eine Zugangsdatenanfrage ohne Scope wird auf einem Node, der mehrere Zuweisungen beherbergt, abgelehnt. Containernamen, sich überschneidende veröffentlichte Ports und eine gemeinsam genutzte Mount-Quelle mit Schreibrechten für einen Benutzer stehen in Konflikt mit einer anderen registrierten Zuweisung. Gemeinsam genutzte schreibgeschützte Mounts bleiben nutzbar. Eine verifizierte Infrastrukturinstanz mit einzelnem Scope, die bei der Übergabe übernommen wurde, kann weiterhin ihren ursprünglichen Stack bedienen.

Ein Build-Slot isoliert Planung, Abbruch und das Build-Verzeichnis. Registrierter Projektcode wird weiterhin unter dem Betriebssystemkonto des Builders ausgeführt. Verwenden Sie getrennte Builder und Testressourcen für Projekte, die einander nicht vertrauen. Controller-Operator-Rollen erstrecken sich derzeit über registrierte Projekte hinweg. Node-Provisioning und beschreibbare Infrastruktur verwenden weiterhin ein Lease auf Host-Ebene. Die beibehaltene Anwendungswiederherstellung in einem registrierten Cluster verfügt über separate signierte Operationen. Ihr Deployment-Adapter erfordert Empfänger-Fencing, bevor ein neues Remote-Release zugelassen werden kann.

### Anforderungen an unabhängige Operationen auf einem gemeinsam genutzten Host {#requirements-for-independent-operations-on-a-shared-host}

Das aktuelle exklusive native Schreib-Lease schützt auch hostglobale Operationen wie das Provisioning eines Ausführungsdienstes oder das Ändern des Ingress. Um es sicher zu verkürzen, muss der Empfänger das Write-Set jeder Mutation nachweisen. Anwendungs-Slots und Zugangsdaten gehören zu einem Projekt und Stack. Ein veröffentlichter Port gehört zu einer gebundenen Adresse und einem Protokoll. Eine Datenbankmigration gehört zu einer physischen Datenbank und einem Migrations-Namespace. Ein gemeinsam genutzter Systemdienst oder ein Volume hat einen deklarierten Eigentümer. Mehrere Controller müssen diese Ressourcen in einer deterministischen Reihenfolge anfordern und die Eigentümerschaft beim Empfänger erneut validieren, bevor eine Mutation angewendet wird.

Eine Deployment-Operation sollte ihren authentifizierten auslösenden Principal, Projekt und Stack, das unveränderliche Manifest und die vorherige Auswahl, die beobachtete Owner-Epoche, die Ressourcenmenge sowie phasenbezogene Quittungen beibehalten. Die Wiederherstellung beobachtet zunächst jeden abgeschlossenen Effekt. Ein Worker kann einen Lesevorgang oder einen inhaltsadressierten Upload erneut versuchen. Das Wiederholen einer unsicheren Migration, eines Prozessstopps oder einer Traffic-Umschaltung erfordert den Abgleich mit dem besitzenden Dienst. Clients können sich sicher erneut mit derselben Operations-ID verbinden.

Der aktuelle Build läuft auf dem Controller oder in einem explizit konfigurierten nativen CI-Builder. Das automatische Weiterleiten eines Builds an einen registrierten Linux-Worker erfordert eine deklarierte Build-Umgebung, eine Vertrauensrichtlinie, Ressourcenlimits und eine portierbare Quell-Revision. Entwicklungsmaschinen sind unter Umständen die einzige Quelle eines privaten Commits. Ein Worker muss die gelieferte Git-Revision und den Registry-Lock verifizieren, bevor er Projektcode in seiner Build-Umgebung ausführt. Produktive Anwendungs-Zugangsdaten müssen außerhalb dieser Umgebung bleiben.

### Akzeptanzszenarien {#acceptance-scenarios}

* Reichen Sie zwei Projekte ein, brechen Sie einen dritten eingereihten Job ab und beobachten Sie den unabhängigen Fortschritt sowie die Endzustände in CLI und Console.
* Tauschen Sie den Controller aus, nachdem ein finales Manifest geschrieben wurde und bevor ein Jobergebnis zugestellt wird. Stellen Sie das Ergebnis aus dem Manifest wieder her. Wenn das Manifest fehlt, melden Sie eine Unterbrechung.
* Versuchen Sie einen zweiten Schreibvorgang auf ein belegtes Ziel. Melden Sie den Inhaber und Scope, ohne eine weitere Mutation auszulösen. Ein Deployment auf ein disjunktes Ziel kann fortgesetzt werden.
* Unterbrechen Sie die RPC-Verbindung nach einer zustandsändernden Anfrage und vor deren Antwort. Behalten Sie den Fence bei, verbinden Sie sich erneut und prüfen Sie den aufgezeichneten Effekt, bevor Sie fortfahren.
* Führen Sie Vorwärts- und Rückwärtsübergänge auf der tatsächlichen Node-Programmdatei und ABI durch. Verifizieren Sie das zugelassene Artefakt, die Anwendungsbereitschaft, das Datenbank-Migrationsledger und den wiederhergestellten Datenverkehr unabhängig voneinander.
