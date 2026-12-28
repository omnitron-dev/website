---
sidebar_position: 1
id: "de/omnitron/overview"
slug: "/de/docs/omnitron/overview"
title: "Betriebsübersicht"
description: "Nutzen Sie den Supervisor, um Projekte auszuführen, Nodes zu verwalten, Aufgaben zu automatisieren und Anwendungen auf der von Ihnen kontrollierten Infrastruktur wiederherzustellen."
locale: "de"
canonicalId: "omnitron/overview"
canonicalSha256: "d710821fb1806973"
---

# Betrieb mit Omnitron {#operating-with-omnitron}

Der Supervisor von Omnitron verwaltet Projekte, Prozesse, Releases und Infrastruktur auf Maschinen, die Sie kontrollieren. Seine CLI, die Console und die Agent-Integrationen nutzen dieselbe Control Plane. Eine Titan-Anwendung kann auch direkt unter Node.js ausgeführt werden. [Zuständigkeiten von Runtime und Supervisor](../foundations/titan-vs-omnitron.md)

Im Resident-Modus haben Backend, Owner und Guardian getrennte Aufgaben. Die
[illustrierte Architektur](./architecture.md) verfolgt einen Befehl durch diese Komponenten,
erklärt die Execution-Felder der Console und zeigt, wie Nodes eine private Flotte bilden.
Der [Ownership-Leitfaden](../foundations/privacy.md) beschreibt die Datengrenzen.

Die [Registry erlaubt öffentlichen Lesezugriff](../getting-started/package-registry.md#access). Geben Sie bei einer globalen Installation die Registry explizit an.

```bash
npm install -g @omnitron-dev/omnitron --registry=https://registry.omnitron.dev/
omnitron --help
```

Wenn Sie bereits einen laufenden Controller haben, beginnen Sie mit [schreibgeschützten
Statusprüfungen](./cli.md#check-a-running-node). Überprüfen Sie bei einer Neuinstallation
die Konfiguration, bevor Sie `omnitron up` ausführen. Das Starten des Daemons kann
auch konfigurierte Stacks starten.

```bash
omnitron status
omnitron logs --grep error
omnitron webapp status
```

Wenn die [Web-Console](./console.md) läuft, öffnen Sie sie mit `omnitron webapp open`.
Um neue Log-Einträge live zu verfolgen, fügen Sie dem logs-Befehl `--follow` hinzu.

## Was Sie erhalten {#what-you-get}

| Ebene | Zuständigkeit |
| ----- | ------------- |
| **CLI** | Ein zentraler `omnitron`-Einstiegspunkt für Anwendungen, Stacks, Deployments, Infrastruktur, Diagnosen und Backend-Updates. |
| **Daemon** | Typisierte Netron-Control-Plane mit persistentem lokalem Zustand. Der Coupled-Modus besitzt Anwendungen direkt; im Resident-Modus verbleiben sie in einem unabhängigen Owner. |
| **Orchestrator** | Start-Pipeline pro Anwendung: TS-Kompilierung / Modulladen / Prozess-Fork / DI-Verdrahtung / Start des Lebenszyklus / Datei-Watcher in der Entwicklung |
| **Prozessbaum** | Ein OS-Prozess pro deklariertem `IProcessEntry`; ≥ 1 Instanzen pro Prozess; automatischer Neustart mit exponentiellem Backoff |
| **Services** | Rollenbasiert geschütztes Daemon-RPC für Authentifizierung, Deployment, Flotteninventar, Secrets, Infrastruktur und Diagnosen. Die Verfügbarkeit hängt von der Daemon-Rolle ab. |
| **Agent Studio** | Verbinden Sie Adapter mit einem Projektraum, weisen Sie Aufgaben zu und speichern Sie gemeinsame Notizen. [Mit einem Team arbeiten](./studio.md#team-room) |
| **Flows** | Vorschau von Events anzeigen, eine Graph-Revision prüfen und deren Zustellungen inspizieren. [Einen Speicherplatz-Monitor erstellen](./flows.md#disk-space) |
| **Webapp** | React + Vite Single-Page-Console — dieselbe RPC-Oberfläche; liegt unter `apps/omnitron/webapp/` |
| **Infrastruktur** | Stellt Postgres / Redis / S3-kompatible / benutzerdefinierte Container über Docker (Dev) oder Bare-Metal-Hooks (Prod) bereit |
| **MCP** | Integrierte Model-Context-Protocol-Oberfläche — ermöglicht es Agents (IDE-Assistenten, CI-Bots), den Zustand auszulesen und Operationen auszulösen |

## Wann Sie zu Omnitron greifen {#when-you-reach-for-omnitron}

- **Ein Projekt ausführen.** Registrieren Sie ein Repository, wählen Sie dessen Anwendungen aus und deklarieren Sie einen Stack für jede Umgebung. [Projekte und Stacks](./projects.md)
- **Einen Node oder eine Flotte verwalten.** Verfolgen Sie einen Lifecycle-Befehl durch Backend und Owner und inspizieren Sie anschließend den Host, auf dem er tatsächlich ausgeführt wurde. [Node-Architektur](./architecture.md)
- **Arbeit delegieren oder automatisieren.** Geben Sie einem Projektteam eine klar abgegrenzte Aufgabe in [Studio](./studio.md#team-room) oder verknüpfen Sie ein Host-Event mit einem explizit geprüften [Flow](./flows.md).
- **Einen Fehler untersuchen.** [Verfolgen Sie eine Health-Warnung in der Console](./console.md#read-a-warning) und vergleichen Sie die Anwendung mit ihren jüngsten Beobachtungen. [Betriebsdiagnose](./diagnostics.md)

## Das mentale Modell {#the-mental-model}

```mermaid
flowchart TB
  CLI["CLI"] -->|Unix socket| RPC
  Console["Console"] -->|Netron over HTTP / WebSocket| RPC
  Agent["Agent via MCP"] -->|MCP adapter and local RPC| RPC

  subgraph Instance["Omnitron instance (one per node)"]
    RPC["Backend: Netron RPC services"]
    State[("SQLite state and registries")]
    Guardian["Resident backend guardian"]
    Owner["Application owner"]
    RPC --> State
    Guardian -->|Supervise backend| RPC
    RPC -->|Lifecycle commands| Owner
  end

  Owner -->|Supervise| AppA["Application: API"]
  Owner -->|Supervise| AppB["Application: ingestion"]
  RPC -->|Provision declared resources| Infra
  subgraph Infra["Infrastructure (Docker / bare-metal)"]
    PG[("PostgreSQL")]
    Redis[("Redis")]
    S3[("S3-compatible storage")]
  end
  AppA -. Uses .-> PG
  AppA -. Uses .-> Redis
  AppB -. Uses .-> PG
  AppB -. Uses .-> S3
```

Das Diagramm zeigt den **Resident-Modus**: Der Owner behält die Anwendungen, während der
Guardian das Backend ersetzt. Im standardmäßigen Coupled-Modus besitzt das Backend auch
den Anwendungslebenszyklus. Der Wechsel vom Coupled- in den Resident-Modus erfordert einen
initialen Neustart der Anwendungen; spätere kompatible Backend-Übergaben können diese
Prozesse erhalten. Siehe [Backend-Ersetzung](./backend-handoff.md).

Gewöhnliche CLI-Aufrufe sind kurzlebige RPC-Clients. Follow- und Watch-Befehle
halten ihre Verbindung oder Polling-Schleife so lange aufrecht, wie der Operator sie benötigt.

## Dateisystemlayout {#filesystem-layout}

Standardmäßig speichert Omnitron seine Control-Plane-Dateien unter `~/.omnitron/`.
`OMNITRON_HOME` wählt ein anderes Instanzverzeichnis aus. Dies ist ein ausgewähltes Layout:

:::filetree{title="~/.omnitron/"}
- `daemon.sock` — Privater Management-Socket
- `daemon.pid` — Prozessidentität des Backends
- `data/`
  - `daemon-state.db` — Registries, verschlüsselter Secrets-Vault (`state_kv`), Ausführungsabsicht und persistierter Zustand
  - `application-logs.sqlite` — Zustellungsjournal für Anwendungslogs
  - `backend-logs.sqlite` — Zustellungsjournal für Backend-Logs
- `runtime/`
  - `releases/` — Verifizierte, installierte Backend-Runtimes
- `execution/` — Steuerdateien für Resident Owner und Guardian
- `secrets.enc` — Veraltete Datei für den einmaligen Secrets-Import (wird beim ersten Laden in `daemon-state.db` migriert und gelöscht)
- `logs/`
  - `omnitron.log` — Backend-Log
  - `omnitron.error.log` — Backend-Fehler
- `projects/` — Projekt- und Stack-Zustand einschließlich Anwendungslog-Archiven
- `backups/` — Datenbank-Dumps und erfasste Ressourcenarchive
:::

Der aktuelle State Store ist SQLite; `state.json` dient nur noch als Importquelle für
ältere Installationen. Backups verwenden `backups/` unter dem ausgewählten `OMNITRON_HOME`;
es gibt keine separate Einstellung für das Backup-Verzeichnis. Projekt-Builds, Container-Volumes
und native Service-Definitionen haben eigene Speicherorte. Der
[Observability-Leitfaden](./observability.md#putting-it-together--what-the-daemon-stores)
unterscheidet zwischen Abfragespeicher, Zustellungsjournalen und Log-Archiven.

## Standard-Endpunkte {#default-endpoints}

| Ebene | Endpunkt | Zweck |
| ----- | -------- | ----- |
| Management | `unix://~/.omnitron/daemon.sock` (Modus `0o600`, nur Owner) | CLI ↔ Daemon — `OmnitronDaemon`-Service + die übrigen integrierten Services |
| TCP | Standardmäßig `tcp://127.0.0.1:9700` | Authentifiziertes Daemon-RPC; konfigurieren Sie die Bind-Adresse für den Fernzugriff |
| Console | Standardmäßig `http://localhost:9800` | Browser-Oberfläche; Veröffentlichung und Backend-Endpunkte folgen dem konfigurierten Gateway |

Der Unix-Socket bildet die **Vertrauensgrenze** — Dateiberechtigungen ausschließlich für den Owner
machen lokale CLI-Aufrufe implizit authentifiziert. TCP und HTTP
erfordern JWT.

## Eine minimale `omnitron.config.ts` {#a-minimal-omnitronconfigts}

Die zentrale Konfigurationsdatei im Repository-Root:

```typescript
import { defineEcosystem } from '@omnitron-dev/omnitron';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineEcosystem({
  apps: [
    {
      name:        'api',
      bootstrap:   path.join(__dirname, 'apps/api/dist/bootstrap.js'),
      cwd:         path.join(__dirname, 'apps/api'),
      env:         { NODE_ENV: 'production' },
    },
    {
      name:        'worker',
      bootstrap:   path.join(__dirname, 'apps/worker/dist/bootstrap.js'),
      cwd:         path.join(__dirname, 'apps/worker'),
    },
  ],
  supervision: {
    strategy: 'one_for_one',
    maxRestarts: 5,
    window: 60_000,
    backoff: { type: 'exponential', initial: 1_000, max: 30_000, factor: 2 },
  },
});
```

Die `bootstrap.ts` jeder App exportiert ein `defineSystem(...)`, das
die **Prozesse** deklariert (ein OS-Prozess pro `IProcessEntry`).

## Wie eine Anwendung startet {#how-an-app-launches}

```mermaid
sequenceDiagram
  participant Op as Operator (CLI)
  participant D  as Daemon
  participant Orch as Orchestrator
  participant Boot as bootstrap.js
  participant Child as Child process

  Op->>D: start api
  D->>Orch: launch(app: 'api')
  Orch->>Orch: locate bootstrap.js
  Orch->>Boot: import('bootstrap.js')
  Boot-->>Orch: defineSystem({processes: [...]})
  loop per process
    Orch->>Child: fork(module-worker-process.js)
    Child->>Child: Application.create(module)
    Child->>Child: onInit → onStart
    Child-->>Orch: ready handshake
  end
  Orch-->>D: ProcessInfoDto
  D-->>Op: { status: 'running', pid: 1234, ... }
```

Jeder in `defineSystem(...)` deklarierte `IProcessEntry` wird zu
genau einem Fork (oder einem Pool, wenn `instances > 1`). Der Kindprozess
importiert **ausschließlich** die Datei dieses Moduls — kein vollständiges erneutes Laden des Bootstraps —,
sodass Abhängigkeiten prozessisoliert bleiben.

## Multi-Projekt / Multi-Stack {#multi-project--multi-stack}

Ein **Projekt** besitzt einen oder mehrere **Stacks**. Jeder Stack wählt die
Anwendungskonfiguration, Infrastruktur und Platzierung für eine Umgebung aus:

| Projekt | Stack | Anwendungen |
| --- | --- | --- |
| `monorepo-A` | `dev` | `api`, `worker` |
| `monorepo-A` | `staging` | `api`, `worker`, `batch` |
| `monorepo-A` | `prod` | `api`, `worker`, `batch`, `scheduler` |
| `monorepo-B` | `prod` | `gateway`, `events` |

Stack-bezogene Befehle (`omnitron stack status <project> <stack>`)
arbeiten auf diesem jeweiligen Stack. Umgebungen können sich einen Node teilen oder unterschiedliche
Nodes ansteuern; sie bleiben Konfigurationen desselben Projekts. Siehe
[Projekte und Stacks](./projects.md) für Platzierungs- und Lifecycle-Befehle.

## Integrierte Observability {#built-in-observability}

Der Supervisor erfasst den Prozesszustand und die Ausgabe. Weitere Signale hängen von der
Instrumentierung der Anwendung und den konfigurierten Collectors ab:

| Signal | Wo |
| ------ | -- |
| Anwendungsausgabe und strukturierte Logs | Dauerhafte Erfassung und rotierte Dateien pro Anwendung; siehe [Logs](./observability.md#logs) |
| Metriken pro Prozess | Vom Daemon aggregiert, über RPC + Prometheus-Textformat bereitgestellt |
| Health-Probes | Von der Anwendung bereitgestellte Prüfungen und deklarierte Readiness-Probes |
| Absturzverfolgung | Neustartanzahl, letzter Fehler, Backoff-Zustand |
| Verteilte Traces | Konfiguriertes Anwendungs-Tracing und Collectors |

Sowohl die CLI als auch die Webapp lesen diese Daten über den Daemon aus — es muss kein
separater Metrik-Agent bereitgestellt werden.

## Webapp (Omnitron Console) {#webapp-omnitron-console}

Die Console ist eine React- + Vite- + MUI-SPA, die unter
`apps/omnitron/webapp/` liegt und über die
`@omnitron-dev/netron-react`-Integration sowie den Browser-Client mit dem Daemon kommuniziert. Sie bietet Ihnen:

- Projekt- + Stack-Ansicht mit Statuskarten pro Anwendung
- Live-Log-Streams mit Filterung
- Metrikdiagramme (CPU / RSS / Event-Loop-Lag / RPC-Latenz)
- Health-Probes und Neustarthistorie
- Infrastrukturinventar (Docker-Container)
- Secrets-Editor (gegen den verschlüsselten Store des Daemons)
- Flottenansicht über entfernte Daemons hinweg

Das veröffentlichte Paket enthält die Console-Assets. `omnitron webapp start`
gleicht das ausliefernde Gateway ab; `omnitron webapp open` öffnet die konfigurierte
Adresse. `omnitron webapp build` ist für einen Source-Checkout gedacht. Für die Entwicklung starten Sie `pnpm dev` in `apps/omnitron/webapp/`
für einen Vite-Dev-Server mit HMR.

→ Vollständige Webapp-Referenz: [Console](./console.md).

## Kompatibilität {#compatibility}

| Komponente | Anforderung |
| ---------- | ----------- |
| Node.js | Verwenden Sie eine unterstützte Runtime aus der [Kompatibilitätsreferenz](../reference/compatibility.md); native Abhängigkeiten sind für Ziel-Node und -OS qualifiziert |
| OS | macOS, Linux. Windows funktioniert für CLI- + Nicht-Supervisor-Befehle; der Daemon setzt Unix-Sockets voraus |
| Docker | Erforderlich für `infra`-Befehle (Bereitstellung von Postgres / Redis / usw.) |
| Bun / Deno | Apps können einzeln auf Bun/Deno laufen, aber der Daemon erwartet Node |

## Nächste Schritte {#where-to-go-next}

- **Architektur-Deep-Dive:** [Architektur](./architecture.md) —
  jede Komponente, jede Ebene, jeder Datenfluss.
- **CLI-Referenz:** [CLI](./cli.md) — jeder Befehl, jedes Flag.
- **Daemon-Interna:** [Daemon](./daemon.md) — PID, State Store,
  Scheduler, Lebenszyklus.
- **Orchestrator:** [Orchestrator](./orchestrator.md) —
  Bootstrap, File-Watcher, Dependency-Resolver.
- **RPC-Services:** [Service-Referenz](./services-reference.md) —
  alle integrierten Services und ihre Methoden.
- **Console-UI:** [Console](./console.md).
