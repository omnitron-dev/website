---
sidebar_position: 2
id: "de/omnitron/architecture"
slug: "/de/docs/omnitron/architecture"
title: "Architektur"
description: "Illustrierter Leitfaden zu einem Omnitron-Node, seinem Owner und Guardian, der privaten Flottenverwaltung, den Datenflüssen und den Update-Grenzen."
locale: "de"
canonicalId: "omnitron/architecture"
canonicalSha256: "ec1dffaf3c549fa7"
---

# In einem Node. Über Ihre gesamte Flotte. {#inside-a-node-across-your-fleet}

Ein **Node** ist eine Maschine, auf der eine Omnitron-Instanz läuft. Ein **Stack** ist eine ausgewählte Gruppe von Anwendungen und Infrastruktur für ein Projekt. Ihre Workstation kann ihre eigenen Stacks und entfernte Nodes verwalten; ein dedizierter Management-Server kann dasselbe tun, ohne von einem aufgeklappten Laptop abhängig zu sein.

Die Control Plane gehört zu Ihrer Installation. Es ist keine von Omnitron betriebene Cloud zwischen Ihnen und diesen Maschinen erforderlich. Unter [Datenschutz und Eigentum](../foundations/privacy.md) erfahren Sie, wohin Betriebsdaten fließen, und die [Full-Stack-Übersicht](../foundations/architecture.md) zeigt, wie sich Titan, Netron, Prism und Lumen um den Supervisor einfügen.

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

Der Zustandszylinder fasst mehrere Speicher zusammen; es handelt sich dabei nicht um eine einzige gemeinsame Transaktion. Jede Komponente besitzt ihre eigenen dauerhaften Datensätze. Docker, PostgreSQL und Anwendungsdaten haben jeweils eigene Lebenszyklen.

| Komponente | Aufgabe in einfachen Worten | Bedeutet nicht |
| --- | --- | --- |
| **Backend** | Empfängt Befehle, prüft Berechtigungen, verwaltet Projekte, Releases und Diagnosen | Der Prozess, der zwingend Elternprozess jeder Anwendung sein muss |
| **Owner** | Hält Anwendungsprozesse, Worker, Pools und Entwicklungs-Watches | Ein Administratorkonto oder ein Projekteigentümer |
| **Guardian** | Hält die ausgewählte Backend-Generation überwacht und koordiniert deren Austausch | Eine zweite Maschine oder ein Hochverfügbarkeits-Cluster |
| **OS-Dienstmanager** | Überwacht Owner und Guardian unabhängig voneinander auf dem Host | Schutz vor dem Ausfall des Hosts oder seines Datenträgers |
| **Console** | Zeigt Beobachtungen des Backends an und sendet autorisierte Anfragen | Eine eigenständige Quelle für den Anwendungszustand |

Der standardmäßige **Coupled-Modus** belässt die Ausführung im Backend-Prozess. Er bietet nicht den anwendungserhaltenden Backend-Austausch des Resident-Modus. Die erstmalige Aktivierung des Resident-Modus erfordert einen Anwendungsneustart. Die verwaltete Resident-Überwachung zielt derzeit auf macOS und Linux ab. Lesen Sie den [Übergabevertrag](./backend-handoff.md), bevor Sie einen Update-Pfad wählen.

## Ausfallgrenzen erkunden {#failure-boundaries}

<RuntimeArchitecture hydrate="visible" locale="de" />

Dies sind erklärende Szenarien, keine Live-Verbindung zu Ihren Maschinen. Eine unterbrochene Steuerungsverbindung bedeutet **unbekannt**, nicht gestoppt. Der Austausch des Owners ist ein separater Vorgang gegenüber dem reinen Austausch des Backends und erfordert ein Wartungsfenster für die Anwendungen.

## Die Ausführungskarte in der Console lesen {#console-execution-card}

Für eine Karte wie `Owner PID 12871 · epoch 134 · active`:

| Feld | Bedeutung | Verwendung |
| --- | --- | --- |
| **Owner PID** | Die Prozess-ID des Owners auf dieser Maschine | Diesen Prozess diagnostizieren; eine PID allein ist keine dauerhafte Identität |
| **Epoch** | Eine Generation der lokalen Autorisierungserteilung zwischen Owner und Controller | Alte Autorität von der aktuell akzeptierten Erteilung unterscheiden; es ist weder eine Paketversion noch ein Neustartzähler der Anwendung |
| **Active** | Die Phase dieser Ausführungssteuerungs-Autorisierung | Sie beweist nicht, dass jede Anwendung gesund ist |
| **Independent OS supervision** | Owner und Guardian verfügen über eine getrennte Host-Dienstüberwachung | Ein Backend-Neustart muss den Anwendungsprozessbaum nicht abbrechen |
| **Guardian PID** | Der lokale Prozess, der Backend-Generationen überwacht | Backend-Überwachung getrennt von der Anwendungsüberwachung diagnostizieren |
| **Last owner observation** | Wann das Backend zuletzt eine Beobachtung vom Owner erhalten hat | Aktualität bewerten; eine veraltete Beobachtung ist kein Beweis dafür, dass Prozesse gestoppt wurden |

Anwendungs- und Stack-Namen werden von den jeweiligen Projekten festgelegt. Sie sind keine zusätzlichen Rollen in diesem Diagramm. Anwendungszustand, Release-Bestätigung und Controller-Konnektivität sind getrennte Beobachtungen.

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

Dies sind Platzierungsoptionen, keine Anweisung, zwei konkurrierende Controller zu betreiben. Wählen Sie eine Controller-Topologie und eine Autorisierungsrichtlinie. Ein Controller in einer DMZ benötigt explizite Firewall-Routen zu seinen registrierten Nodes; das bloße Platzieren eines Hosts in einer DMZ schafft für sich genommen noch keine Sicherheitsgrenze.

**Fleet** stellt Inventar und Remote-Operationen bereit. Die **Cluster-Koordination** stellt optional ein durch PostgreSQL gestütztes Autoritäts-Lease bereit. Keines von beiden verschiebt automatisch eine Datenbank, migriert laufende Prozesse auf einen anderen Host oder macht alle Operationen bei einer Netzwerkpartition sicher. Jede Operation erfordert Autorisierungsprüfungen auf Empfängerseite und ein beobachtetes Ergebnis. Der [Cluster-Leitfaden](./cluster.md) beschreibt die implementierten Verträge.

Das Schließen eines Browsers oder der Verlust einer Workstation-Verbindung stoppt für sich genommen keine residenten Anwendungen auf einem entfernten Node. Live-Verwaltung und Beobachtungen erfordern, dass die Verbindung wiederhergestellt wird. Anwendungen bleiben zudem von ihren eigenen Daten- und Netzwerkabhängigkeiten abhängig.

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

Der Orchestrator löst den ausgewählten Anwendungsgraphen auf und startet dessen Prozesse. Der Entwicklungsmodus kann Quellcode bauen und Änderungen überwachen; ein ausgewähltes Release führt sein aufbewahrtes Artefakt aus. Ein erfolgreicher Fork, ein bestandener Health-Probe und ein bestätigtes Release sind unterschiedliche Aussagen. Nutzen Sie die daraus resultierenden Beobachtungen, anstatt einen abgesetzten Befehl bereits als Erfolg zu werten.

## Verbindungen zum Node {#the-three-planes}

Netron liefert die RPC-Verträge. Transporte und die Identität des Aufrufers bestimmen, wie ein Client sie erreicht; ein Anwendungs-RPC-Dienst und die Management-API haben getrennte Autoritätsgrenzen.

### Lokaler Management-Socket {#1-management-plane--unixomnitrondaemonsock}

Der lokale Management-Pfad ist normalerweise `~/.omnitron/daemon.sock`. Seine Dateisystemberechtigungen beschränken den Zugriff auf das Instanzkonto. Der Zugriff auf den lokalen Socket ist privilegiert; teilen Sie ihn nicht mit einem nicht vertrauenswürdigen Prozess, nur weil dieser Prozess lokal läuft.

### Entferntes RPC {#2-public-tcp-plane--tcp00009700}

Der konfigurierte TCP-Listener bedient authentifizierte Remote-Clients. Die Standardeinstellung für den Host ist `127.0.0.1`; ein nutzbares Remote-Deployment erfordert eine bewusst gewählte Listener- und Netzwerkrichtlinie. RPC-Authentifizierung ist keine Transportverschlüsselung: Konfigurieren Sie das für das Deployment geeignete sichere Netzwerk oder den passenden sicheren Transport.

### Browser-RPC {#3-http--ws-plane--http00009800}

Im standardmäßigen gehosteten Console-Setup liefert nginx das Web-Bundle aus und leitet Netron-HTTP- und WebSocket-Anfragen per Proxy an das Backend weiter. Bei `httpPort: 9800` läuft die öffentliche Console auf `9800` und die Backend-Bridge-Ports sind `9801` sowie `9802`. Nutzen Sie den [Konfigurationsleitfaden](./configuration.md) für den gewählten Host und die Ports; diese Zahlen schreiben keine Freigabe ins öffentliche Internet vor.

### Authentifizierung und Rollen {#auth-model--three-roles}

Die Daemon-Rollen `viewer`, `operator` und `admin` steuern die Verwaltungsmethoden. Authentifizierungsendpunkte haben ihre eigene Richtlinie. Dieselben Backend-Prüfungen gelten unabhängig davon, ob die Anfrage aus der CLI, der Console oder einem Agenten-Adapter stammt. Siehe [Authentifizierung und RBAC](./auth-rbac.md).

## Starten, ersetzen und wiederherstellen {#daemon-lifecycle}

Ein Resident-Start richtet den Owner, den Guardian und das ausgewählte Backend ein, gleicht den dauerhaften Projekt-Sollzustand ab und beobachtet die Anwendungen. Eine kompatible Backend-Übergabe prüft den Kandidaten, zeichnet einen Checkpoint auf, überträgt die Kontrolle und verifiziert die Wiederherstellung, während der Owner aktiv bleibt.

Ein **Owner-Update** stoppt den Anwendungs-Ausführungshost und erstellt ihn neu. Sein Plan muss die neu zu startenden Stacks, die gestoppt zu lassenden Stacks, die beizubehaltende Infrastruktur sowie die für eine Wiederherstellung benötigten vorherigen Artefakte benennen. Ein Backend-Rollback kann keine Datenbankmigration einer Anwendung rückgängig machen. Ein vollständiger Host-Ausfall erfordert die Wiederherstellung des Hosts und seiner dauerhaften Daten, nicht nur das erneute Verbinden der Console.

### Prozessidentität {#pid-manager}

PID-Dateien und private Runtime-Datensätze identifizieren lokale Prozesse. Operationen binden sich außerdem an die Owner-Identität, die Autoritätsgeneration und Runtime-Nachweise. Eine wiederverwendete PID darf nicht als Beweis dafür gewertet werden, dass der vorherige Prozess weiterläuft.

### Dauerhafter Zustand {#state-store--statejson}

Der Steuerungszustand ist SQLite-gestützt. Die Datei `data/daemon-state.db` des Backends speichert Verzeichnisse und den Sollzustand; die residente Ausführung besitzt ihre eigene `execution/state.db`. Der Runtime-Selektor verfügt über eine separate `runtime/state.db`. Die Log-Auslieferung verwendet separate Journale. Die alte Einstellung `state.json` ist ein Importpfad für ältere Zustände, nicht das aktuelle maßgebliche Speichermodell.

Der persistierte Sollzustand gibt an, was laufen soll. Prozessbeobachtungen geben an, was tatsächlich gesehen wurde. Eine gespeicherte Beobachtung kann nicht beweisen, dass ein Prozess jetzt noch aktiv ist. Löschen Sie niemals den Steuerungszustand, um ein unbekanntes Ergebnis aufzulösen.

### Geplante Aufgaben {#daemon-scheduler}

Geplante Diagnosen, Backups und Abgleiche verursachen eigene Ausführungs- und Ressourcenkosten. Die Update-Zulassung prüft ausstehende Operationen, bevor ihr Controller außer Dienst gestellt wird. Langlaufende Aufgaben benötigen eine begrenzte Ausführung und ein protokolliertes Ergebnis; ein periodischer Timer allein ist keine dauerhafte Zeitplanung.

## Infrastruktur behält einen eigenen Lebenszyklus {#infrastructure-subsystem}

Das Backend löst deklarierte Ressourcen auf und ruft deren Infrastruktur-Provider auf. Docker verwaltet Container und Volumes; eine Datenbank verwaltet ihre eigenen dauerhaften Datensätze. Der Anwendungs-Owner verwaltet die Anwendungsausführung.

Ein geprüfter Anwendungsneustart kann bestehende Container und Daten beibehalten. Eine Änderung an einer Infrastrukturdeklaration kann ein separates Container-Update erfordern. Prüfen Sie die native Ressourcenidentität, die Volume-Aufbewahrung und die Backup-Wiederherstellung im Plan, statt anzunehmen, dass alle Neustarts dieselbe Wirkung haben. Siehe [Infrastruktur](./infrastructure.md) und [Release-Bereitschaft](./release-readiness.md).

## Operator-Dienste und Console {#built-in-rpc-services}

Projekt-, Release-, Backup-, Datei-, Terminal- und Monitoring-Dienste stellen eingegrenzte Backend-Operationen bereit. Die [Dienste-Referenz](./services-reference.md) listet ihre Methodenverträge auf; die Verfügbarkeit hängt von der Daemon-Rolle und der Konfiguration ab.

### Hosting der Console {#webapp-host}

Console ist ein Prism/React-Client. Sein Frontend kann unabhängig von einem Anwendungs-Release ausgetauscht werden, aber der Vertrag zwischen Frontend und Backend muss kompatibel bleiben. Seine Tabellen und Zustandskarten zeigen Backend-Beobachtungen an, einschließlich der Information, ob diese Beobachtungen aktuell sind.

## Betriebsdaten verfolgen {#data-flow--log-shipping}

```mermaid
flowchart LR
  App["Application output"] --> Journal[("Local delivery journal")]
  Journal --> Files["Rotated log files"]
  Journal --> Backend["Backend collector"]
  Backend --> Store[("Configured log storage")]
  Store -.->|Optional fleet replication| Controller[("Your controller database")]
```

Auslieferungs-Consumer bestätigen ihren eigenen Fortschritt. Datensätze müssen erhalten bleiben, bis die erforderlichen Consumer die Auslieferung bestätigen. Ein getrennter Collector kann daher einen Rückstau verursachen und Speicherplatz belegen. Dies sind Betriebsdaten unter Ihrer Speicherrichtlinie, kein verpflichtender Anbieter-Analysefeed.

### Metriken {#data-flow--metrics-aggregation}

Prozessbeobachtungen fließen in die lokale Historie und eine Replikations-Outbox ein. Der Controller ruft ausstehende Datensätze ab und persistiert die daraus entstehende Historie. Ein Diagramm sollte fehlende Messwerte von einer gesunden Null unterscheiden. Der [Observability-Leitfaden](./observability.md) behandelt Erfassung, Aufbewahrung und Speicherdiagnose.

### Cluster-Autorität {#data-flow--leader-election-cluster-mode}

Wenn aktiviert, serialisiert PostgreSQL den Erwerb und die Verlängerung des Controller-Leases. Seine Epoche gehört zur Cluster-Autorität und unterscheidet sich von der in der Console angezeigten lokalen Owner-Epoche. Unterstützte Empfänger validieren die Autorität, bevor sie geschützte Effekte ausführen. Dies ist weder ein unabhängiges Konsens-Quorum noch eine allgemeine Garantie für ein automatisches Failover. Siehe [Autorität und Effect-Fencing](./cluster.md#authority-and-effect-fencing).

### Steuerungsspeicher und Anwendungsspeicher {#database-and-diagnostics-boundaries}

Eine Control-Plane-Datenbank speichert Operationen und Beobachtungen. Eine Anwendungsdatenbank speichert die Datensätze dieser Anwendung. Wählen Sie bei der Diagnose einer Datenbank das Projekt und den Stack aus; eine grüne Controller-Datenbank belegt nicht, dass eine Projektdatenbank erreichbar, gesund oder gesichert ist.

## Alles zusammenfügen {#putting-it-together}

Beginnen Sie mit der [Konfiguration](./configuration.md) und dem [Projekt-/Stack-Modell](./projects.md) und wählen Sie anschließend einen [Release-Workflow](./releases.md). Verwenden Sie den [Backend-Austausch](./backend-handoff.md) für Controller-Updates und das zugehörige separate Verfahren zum Owner-Übergang, wenn der Ausführungshost wechseln muss. Das [Design einer resilienten Control Plane](./resilient-control-plane.md) kennzeichnet Vorschläge und Fähigkeitslücken explizit; es ist keine Liste von Garantien, die bereits jede Installation bietet.
