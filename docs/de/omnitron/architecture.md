---
sidebar_position: 2
id: "de/omnitron/architecture"
slug: "/de/docs/omnitron/architecture"
title: "Architektur"
description: "Illustrierter Leitfaden zu einem Omnitron-Node, seinem Owner und Guardian, privater Flottenverwaltung, Datenflüssen und Update-Grenzen."
locale: "de"
canonicalId: "omnitron/architecture"
canonicalSha256: "66d8a820409a23ab"
---

# In einem Node. Über Ihre gesamte Flotte. {#inside-a-node-across-your-fleet}

Ein **Node** ist ein Rechner, auf dem eine Omnitron-Instanz läuft. Ein **Stack** ist eine ausgewählte Zusammenstellung von Anwendungen und Infrastruktur für ein Projekt. Ihre Workstation kann ihre eigenen Stacks sowie entfernte Nodes verwalten; ein dedizierter Management-Server kann dasselbe leisten, ohne auf einen geöffneten Laptop angewiesen zu sein.

Die Control Plane gehört zu Ihrer Installation. Zwischen Ihnen und diesen Rechnern ist keine von Omnitron betriebene Cloud erforderlich. Siehe [Datenschutz und Eigentümerschaft](../foundations/privacy.md) für Details dazu, wohin Betriebsdaten fließen, und die [Full-Stack-Übersicht](../foundations/architecture.md) dafür, wie Titan, Netron, Prism und Lumen rund um den Supervisor zusammenspielen.

## Ein Node, drei klar getrennte Aufgaben {#component-map}

Im **Resident-Modus** nimmt das Backend Verwaltungsanfragen entgegen, der Owner überwacht die Anwendungen und der Guardian überwacht das Backend. Durch die Trennung dieser Aufgaben bleiben laufende Anwendungsprozesse bei einem kompatiblen Backend-Update erhalten.

```mermaid
flowchart TB
  Human["CLI / Console / agent"]
  subgraph Node["One machine under your control"]
    OS["OS service manager"]
    Guardian["Guardian"]
    Backend["Management backend"]
    Owner["Execution owner"]
    Apps["Services and workers"]
    State[("Control state and journals")]
    Infra[("Databases and storage")]
    OS -->|Independent service| Guardian
    OS -->|Independent service| Owner
    Guardian -->|Start and recover| Backend
    Backend -->|Fenced Netron RPC| Owner
    Owner -->|Start, observe and stop| Apps
    Backend --> State
    Owner --> State
    Backend -.->|Provision| Infra
    Apps -->|Application data| Infra
  end
  Human -->|Management API| Backend
```

Der Statuszylinder fasst mehrere Speicherorte zusammen; es handelt sich nicht um eine einzelne gemeinsame Transaktion. Jede Komponente besitzt ihre eigenen dauerhaften Datensätze. Docker, PostgreSQL und Anwendungsdaten haben jeweils eigene Lebenszyklen.

| Komponente | Aufgabe in einfachen Worten | Bedeutet nicht |
| --- | --- | --- |
| **Backend** | Empfängt Befehle, prüft Berechtigungen, verwaltet Projekte, Releases und Diagnosen | Der Prozess, der übergeordneter Prozess jeder Anwendung sein muss |
| **Owner** | Hält Anwendungsprozesse, Worker, Pools und Entwicklungs-Watches | Ein Administratorkonto oder ein Projektverantwortlicher |
| **Guardian** | Hält die ausgewählte Backend-Generation überwacht und koordiniert deren Austausch | Ein zweiter Rechner oder ein Hochverfügbarkeits-Cluster |
| **OS-Service-Manager** | Überwacht Owner und Guardian unabhängig voneinander auf dem Host | Schutz gegen den Verlust des Hosts oder seines Datenträgers |
| **Console** | Zeigt Backend-Beobachtungen an und sendet autorisierte Anfragen | Eine unabhängige Quelle für den Anwendungszustand |

Der standardmäßige **gekoppelte Modus** belässt die Ausführung im Backend-Prozess. Er bietet keinen anwendungserhaltenden Backend-Austausch wie der Resident-Modus. Die erstmalige Aktivierung des Resident-Modus erfordert einen Neustart der Anwendungen. Verwaltete Resident-Überwachung unterstützt derzeit macOS und Linux. Lesen Sie den [Übergabevertrag](./backend-handoff.md), bevor Sie einen Update-Pfad wählen.

## Ausfallgrenzen erkunden {#failure-boundaries}

<RuntimeArchitecture hydrate="visible" locale="de" />

Hierbei handelt es sich um erklärende Szenarien, nicht um eine Live-Verbindung zu Ihren Rechnern. Eine unterbrochene Steuerungsverbindung bedeutet **unbekannt**, nicht gestoppt. Der Austausch des Owners ist ein separater Vorgang gegenüber dem alleinigen Austausch des Backends und erfordert ein Wartungsfenster für die Anwendungen.

## Die Ausführungskarte in der Console lesen {#console-execution-card}

Für eine Karte wie `Owner PID 12871 · epoch 134 · active`:

| Feld | Bedeutung | Verwendung |
| --- | --- | --- |
| **Owner PID** | Die Prozess-ID des Owners auf diesem Rechner | Diesen Prozess diagnostizieren; eine PID allein ist keine dauerhafte Identität |
| **Epoch** | Eine Generation der lokalen Berechtigungsvergabe zwischen Owner und Controller | Alte Berechtigungen von der aktuell akzeptierten Vergabe unterscheiden; es ist weder eine Paketversion noch ein Zähler für Anwendungsneustarts |
| **Active** | Die Phase dieser Ausführungssteuerungs-Berechtigung | Belegt nicht, dass jede Anwendung fehlerfrei läuft |
| **Unabhängige OS-Überwachung** | Owner und Guardian verfügen über eine getrennte Host-Service-Überwachung | Ein Backend-Neustart muss den Anwendungsprozessbaum nicht abbrechen |
| **Guardian PID** | Der lokale Prozess, der Backend-Generationen überwacht | Backend-Überwachung getrennt von der Anwendungsüberwachung diagnostizieren |
| **Letzte Owner-Beobachtung** | Zeitpunkt, zu dem das Backend zuletzt eine Owner-Beobachtung erhalten hat | Aktualität beurteilen; eine veraltete Beobachtung ist kein Beweis dafür, dass Prozesse gestoppt wurden |

Anwendungs- und Stack-Namen werden von den jeweiligen Projekten gewählt. Sie stellen in diesem Diagramm keine zusätzlichen Rollen dar. Anwendungszustand, Release-Bestätigung und Controller-Konnektivität sind getrennte Beobachtungen.

## Von einer Workstation zu einer privaten Flotte {#cluster-subsystem}

```mermaid
flowchart TB
  Engineer["Engineer: browser, CLI or mobile browser"]
  subgraph Control["Choose where management runs"]
    Workstation["Workstation controller"]
    Server["Always-on controller in management network"]
  end
  subgraph Fleet["Your enrolled nodes"]
    A["Node A: backend, owner, applications"]
    B["Node B: backend, owner, applications"]
    C["Node C: backend, owner, applications"]
  end
  Engineer -->|Option A| Workstation
  Engineer -->|Option B| Server
  Workstation -->|Configured authenticated connections| A
  Server -->|Configured authenticated connections| B
  Server -->|Configured authenticated connections| C
  A -.->|Configured operational data path| Storage
  B -.->|Configured operational data path| Storage
  C -.->|Configured operational data path| Storage
  Storage[("Your controller database and release storage")]
```

Dies sind Platzierungsoptionen, keine Anweisung zum Erstellen zweier konkurrierender Controller. Wählen Sie eine Controller-Topologie und eine Berechtigungsrichtlinie. Ein Controller in einer DMZ benötigt explizite Firewall-Routen zu seinen eingebundenen Nodes; einen Host in eine DMZ zu stellen, schafft für sich genommen noch keine Sicherheitsgrenze.

**Fleet** stellt Inventar und Remote-Operationen bereit. Die **Cluster-Koordination** stellt optional ein PostgreSQL-gestütztes Authority-Lease bereit. Keines von beiden verschiebt automatisch eine Datenbank, migriert laufende Prozesse auf einen anderen Host oder macht alle Operationen bei einer Netzwerkpartition sicher. Jede Operation erfordert empfängerseitige Berechtigungsprüfungen und ein beobachtetes Ergebnis. Der [Cluster-Leitfaden](./cluster.md) beschreibt die implementierten Verträge.

Das Schließen eines Browsers oder der Verlust einer Workstation-Verbindung stoppt resident laufende Anwendungen auf einem entfernten Node nicht von selbst. Live-Verwaltung und Beobachtungen erfordern die Wiederherstellung der Verbindung. Anwendungen bleiben außerdem von ihren eigenen Daten- und Netzwerkabhängigkeiten abhängig.

## Eine Startanfrage verfolgen {#orchestrator-subsystem}

```mermaid
sequenceDiagram
  participant User as CLI / Console / agent
  participant Backend as Backend
  participant Owner as Resident owner
  participant App as Application
  User->>Backend: Start the selected project and stack
  Backend->>Backend: Check authority, configuration and release selection
  Backend->>Owner: Scoped launch request with current authority
  Owner->>Owner: Validate intent and launch generation
  Owner->>App: Start the selected runtime
  App-->>Owner: Process and declared readiness observations
  Owner-->>Backend: Observed execution result
  Backend-->>User: Result and release evidence
```

Der Orchestrator löst den ausgewählten Anwendungsgraphen auf und startet dessen Prozesse. Der Entwicklungsmodus kann Quellen bauen und Änderungen überwachen; ein ausgewähltes Release führt sein vorgehaltenes Artefakt aus. Ein erfolgreicher Fork, ein bestandener Health-Check und ein bestätigtes Release sind unterschiedliche Aussagen. Verwenden Sie die daraus resultierenden Beobachtungen, anstatt einen abgesendeten Befehl als Erfolg zu werten.

## Verbindungen zum Node {#the-three-planes}

Netron stellt die RPC-Verträge bereit. Transporte und Aufrufer-Identität bestimmen, wie ein Client sie erreicht; ein Anwendungs-RPC-Dienst und die Management-API haben getrennte Berechtigungsgrenzen.

### Lokaler Management-Socket {#1-management-plane--unixomnitrondaemonsock}

Der lokale Management-Pfad lautet normalerweise `~/.omnitron/daemon.sock`. Seine Dateisystemberechtigungen beschränken den Zugriff auf das Instanzkonto. Der Zugriff auf den lokalen Socket ist privilegiert; teilen Sie ihn nicht mit einem nicht vertrauenswürdigen Prozess, nur weil dieser lokal läuft.

### Remote-RPC {#2-public-tcp-plane--tcp00009700}

Der konfigurierte TCP-Listener bedient authentifizierte Remote-Clients. Wenn `host` weggelassen wird, verwendet `effectiveBindHost()` standardmäßig `127.0.0.1` für `master` (die Standardrolle) und `0.0.0.0` für `slave`; ein nutzbares Remote-Deployment erfordert einen bewusst konfigurierten Listener und eine entsprechende Netzwerkrichtlinie. RPC-Authentifizierung ist keine Transportverschlüsselung: Konfigurieren Sie das für das Deployment geeignete sichere Netzwerk oder den passenden sicheren Transport.

### Browser-RPC {#3-http--ws-plane--http00009800}

Im standardmäßigen gehosteten Console-Setup liefert nginx das Web-Bundle aus und leitet Netron-HTTP- und WebSocket-Anfragen per Proxy an das Backend weiter. Mit `httpPort: 9800` läuft die öffentliche Console auf `9800` und die Backend-Bridge-Ports sind `9801` und `9802`. Nutzen Sie den [Konfigurationsleitfaden](./configuration.md) für den gewählten Host und die gewählten Ports; diese Zahlen schreiben keine öffentliche Erreichbarkeit im Internet vor.

### Authentifizierung und Rollen {#auth-model--three-roles}

Die Rollen `viewer`, `operator` und `admin` des Daemons steuern die Management-Methoden. Authentifizierungsendpunkte haben ihre eigene Richtlinie. Dieselben Backend-Prüfungen greifen unabhängig davon, ob die Anfrage aus der CLI, der Console oder einem Agent-Adapter stammt. Siehe [Authentifizierung und RBAC](./auth-rbac.md).

## Starten, Austauschen und Wiederherstellen {#daemon-lifecycle}

Ein Resident-Start richtet den Owner, den Guardian und das ausgewählte Backend ein, gleicht die dauerhafte Projektabsicht ab und beobachtet die Anwendungen. Eine kompatible Backend-Übergabe prüft den Kandidaten, zeichnet einen Checkpoint auf, überträgt die Steuerung und verifiziert die Wiederherstellung, während der Owner aktiv bleibt.

Ein **Owner-Update** stoppt den Anwendungs-Ausführungshost und erstellt ihn neu. Sein Plan muss die neu zu startenden Stacks, die gestoppt zu belassenden Stacks, die beizubehaltende Infrastruktur sowie die für eine Wiederherstellung benötigten vorherigen Artefakte benennen. Ein Backend-Rollback kann eine Anwendungsdatenbank-Migration nicht rückgängig machen. Ein vollständiger Host-Ausfall erfordert die Wiederherstellung des Hosts und seiner dauerhaften Daten, nicht nur eine erneute Verbindung der Console.

### Prozessidentität {#pid-manager}

PID-Dateien und private Runtime-Datensätze identifizieren lokale Prozesse. Operationen binden zudem an Owner-Identität, Berechtigungsgeneration und Runtime-Nachweise. Eine wiederverwendete PID darf nicht als Beweis dafür gewertet werden, dass der vorherige Prozess überlebt hat.

### Dauerhafter Zustand {#state-store--statejson}

Der Steuerungszustand ist SQLite-gestützt. `data/daemon-state.db` des Backends speichert Registries und Absichten; die Resident-Ausführung hat ihre eigene `execution/state.db`. Der Runtime-Selektor hat eine separate `runtime/state.db`. Die Log-Zustellung verwendet separate Journale. Die alte Einstellung `state.json` ist ein Importpfad für Legacy-Zustände und nicht das aktuelle maßgebliche Speichermodell.

Die persistierte Absicht besagt, was laufen soll. Prozessbeobachtungen sagen, was tatsächlich gesehen wurde. Eine gespeicherte Beobachtung kann nicht beweisen, dass ein Prozess jetzt gerade lebt. Löschen Sie den Steuerungszustand nicht, um ein unbekanntes Ergebnis aufzulösen.

### Geplante Aufgaben {#daemon-scheduler}

Geplante Diagnosen, Backups und Abgleiche haben ihre eigenen Ausführungs- und Ressourcenkosten. Die Update-Zulassung prüft ausstehende Operationen, bevor deren Controller außer Betrieb genommen wird. Langlaufende Aufgaben benötigen eine begrenzte Ausführung und ein protokolliertes Ergebnis; ein periodischer Timer allein ist keine dauerhafte Zeitplanung.

## Infrastruktur behält einen eigenen Lebenszyklus {#infrastructure-subsystem}

Das Backend löst deklarierte Ressourcen auf und ruft deren Infrastruktur-Provider auf. Docker verwaltet Container und Volumes; eine Datenbank verwaltet ihre eigenen dauerhaften Datensätze. Der Anwendungs-Owner verwaltet die Anwendungsausführung.

Ein geprüfter Anwendungsneustart kann die vorhandenen Container und Daten beibehalten. Eine Änderung an einer Infrastrukturdeklaration kann ein separates Container-Update erfordern. Prüfen Sie native Ressourcenidentität, Volume-Aufbewahrung und Backup-Wiederherstellung im Plan, statt anzunehmen, dass alle Neustarts dieselbe Wirkung haben. Siehe [Infrastruktur](./infrastructure.md) und [Release-Bereitschaft](./release-readiness.md).

## Operator-Dienste und Console {#built-in-rpc-services}

Projekt-, Release-, Backup-, Datei-, Terminal- und Monitoring-Dienste stellen bereichsbezogene Backend-Operationen bereit. Die [Service-Referenz](./services-reference.md) führt deren Methodenverträge auf; die Verfügbarkeit hängt von der Daemon-Rolle und der Konfiguration ab.

### Console-Hosting {#webapp-host}

Die Console ist ein Prism/React-Client. Ihr Frontend kann unabhängig von einem Anwendungs-Release ausgetauscht werden, der Vertrag zwischen Frontend und Backend muss jedoch kompatibel bleiben. Ihre Tabellen und Zustandskarten zeigen Backend-Beobachtungen an, einschließlich der Information, ob diese Beobachtungen aktuell sind.

## Betriebsdaten verfolgen {#data-flow--log-shipping}

```mermaid
flowchart LR
  App["Application output"] --> Journal[("Local delivery journal")]
  Journal --> Files["Rotated log files"]
  Journal --> Backend["Backend collector"]
  Backend --> Store[("Configured log storage")]
  Store -.->|Optional fleet replication| Controller[("Your controller database")]
```

Empfänger der Zustellung bestätigen ihren eigenen Fortschritt. Datensätze müssen erhalten bleiben, bis die erforderlichen Empfänger die Zustellung bestätigen. Ein getrennter Collector kann daher einen Rückstau hinterlassen und Speicherplatz belegen. Hierbei handelt es sich um Betriebsdaten gemäß Ihrer Speicher-Richtlinie, nicht um einen erforderlichen Anbieter-Analysefeed.

### Metriken {#data-flow--metrics-aggregation}

Prozessbeobachtungen gelangen in die lokale Historie und in eine Replikations-Outbox. Der Controller zieht ausstehende Datensätze ab und persistiert die resultierende Historie. Ein Diagramm sollte fehlende Messpunkte von einer fehlerfreien Null unterscheiden. Der [Observability-Leitfaden](./observability.md) behandelt Erfassung, Aufbewahrung und Speicherdiagnose.

### Cluster-Autorität {#data-flow--leader-election-cluster-mode}

Wenn aktiviert, serialisiert PostgreSQL den Erwerb und die Verlängerung des Controller-Leases. Dessen Epoche gehört zur Cluster-Autorität und unterscheidet sich von der lokalen Owner-Epoche, die in der Console angezeigt wird. Unterstützte Empfänger validieren die Autorität, bevor sie geschützte Effekte ausführen. Dies ist weder ein unabhängiges Konsens-Quorum noch eine allgemeine Garantie für ein automatisches Failover. Siehe [Autorität und Effect-Fencing](./cluster.md#authority-and-effect-fencing).

### Steuerungsspeicher und Anwendungsspeicher {#database-and-diagnostics-boundaries}

Eine Control-Plane-Datenbank speichert Operationen und Beobachtungen. Eine Anwendungsdatenbank speichert die Datensätze dieser Anwendung. Wählen Sie bei der Diagnose einer Datenbank das Projekt und den Stack aus; eine grüne Controller-Datenbank belegt nicht, dass eine Projektdatenbank erreichbar, fehlerfrei oder gesichert ist.

## Die Bausteine zusammenführen {#putting-it-together}

Beginnen Sie mit der [Konfiguration](./configuration.md) und dem [Projekt-/Stack-Modell](./projects.md) und wählen Sie dann einen [Release-Workflow](./releases.md). Nutzen Sie den [Backend-Austausch](./backend-handoff.md) für Controller-Updates und dessen separates Verfahren zum Owner-Übergang, wenn der Ausführungshost wechseln muss. Das [Design einer resilienten Control Plane](./resilient-control-plane.md) kennzeichnet Vorschläge und Fähigkeitslücken ausdrücklich; es ist keine Liste von Garantien, die bereits von jeder Installation bereitgestellt werden.
