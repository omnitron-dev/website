---
sidebar_position: 1
id: "de/omnitron/overview"
slug: "/de/docs/omnitron/overview"
title: "Betriebsübersicht"
description: "Verwenden Sie den Supervisor, um Projekte auszuführen, Nodes zu verwalten, Abläufe zu automatisieren und Anwendungen auf einer Infrastruktur wiederherzustellen, die Sie selbst kontrollieren."
locale: "de"
canonicalId: "omnitron/overview"
canonicalSha256: "17d6577235d123ec"
---

# Mit Omnitron arbeiten {#operating-with-omnitron}

Der Supervisor von Omnitron verwaltet Projekte, Prozesse, Releases und Infrastruktur auf Maschinen, die Sie selbst kontrollieren. Seine CLI, die Console und die Agent-Integrationen nutzen dieselbe Control Plane. Eine Titan-Anwendung kann auch direkt unter Node.js ausgeführt werden. [Zuständigkeiten von Runtime und Supervisor](../foundations/titan-vs-omnitron.md)

Im Resident-Modus haben Backend, Owner und Guardian getrennte Aufgaben. Die
[illustrierte Architektur](./architecture.md) verfolgt einen Befehl durch diese Komponenten,
erklärt die Ausführungsfelder der Console und zeigt, wie Nodes eine private Flotte bilden.
Der [Leitfaden zur Dateneigentümerschaft](../foundations/privacy.md) beschreibt die Datengrenzen.

Die [Registry erlaubt öffentlichen Lesezugriff](../getting-started/package-registry.md#access). Für eine globale Installation übergeben Sie die Registry explizit.

```bash
npm install -g @omnitron-dev/omnitron --registry=https://registry.omnitron.dev/
omnitron --help
```

Wenn bereits ein Controller läuft, beginnen Sie mit [schreibgeschützten Statusprüfungen](./cli.md#check-a-running-node). Überprüfen Sie bei einer Neuinstallation die Konfiguration, bevor Sie `omnitron up` ausführen. Das Starten des Daemons kann auch konfigurierte Stacks hochfahren.

```bash
omnitron status
omnitron logs --grep error
omnitron webapp status
```

Wenn die [Web-Console](./console.md) läuft, öffnen Sie sie mit `omnitron webapp open`. Um neue Log-Einträge live zu verfolgen, fügen Sie `--follow` zum Logs-Befehl hinzu.

## Was Sie erhalten {#what-you-get}

| Ebene | Zuständigkeit |
| ----- | -------------- |
| **CLI** | Ein einziger `omnitron`-Einstiegspunkt für Anwendungen, Stacks, Deployments, Infrastruktur, Diagnose und Backend-Updates. |
| **Daemon** | Typisierte Netron-Control-Plane mit persistentem lokalem Zustand. Der gekoppelte Modus verwaltet Anwendungen direkt; der Resident-Modus hält sie in einem unabhängigen Owner. |
| **Orchestrator** | Start-Pipeline pro App: TS-Kompilierung / Modul-Laden / Prozess-Fork / DI-Verdrahtung / Lebenszyklus starten / Dateien im Dev-Modus überwachen |
| **Prozessbaum** | Ein OS-Prozess pro deklariertem `IProcessEntry`; ≥ 1 Instanzen pro Prozess; automatischer Neustart mit exponentiellem Backoff |
| **Services** | Rollengeschützter Daemon-RPC für Authentifizierung, Deployment, Flotteninventar, Secrets, Infrastruktur und Diagnose. Die Verfügbarkeit hängt von der Daemon-Rolle ab. |
| **Agent Studio** | Adapter mit einem Projektraum verbinden, Aufgaben zuweisen und gemeinsame Notizen festhalten. [Im Team arbeiten](./studio.md#team-room) |
| **Flows** | Vorschau von Events anzeigen, eine Graph-Revision prüfen und deren Zustellungen untersuchen. [Speicherplatz-Monitor erstellen](./flows.md#disk-space) |
| **Webapp** | React + Vite Single-Page-Console — dieselbe RPC-Oberfläche; liegt unter `apps/omnitron/webapp/` |
| **Infrastruktur** | Stellt Postgres- / Redis- / S3-kompatible / benutzerdefinierte Container über Docker (Dev) oder Bare-Metal-Hooks (Prod) bereit |
| **MCP** | Integrierte Model-Context-Protocol-Oberfläche — lässt Agents (IDE-Assistenten, CI-Bots) Zustände auslesen und Operationen auslösen |

## Wann Sie zu Omnitron greifen {#when-you-reach-for-omnitron}

- **Ein Projekt betreiben.** Registrieren Sie ein Repository, wählen Sie dessen Anwendungen aus und deklarieren Sie für jede Umgebung einen Stack. [Projekte und Stacks](./projects.md)
- **Einen Node oder eine Flotte verwalten.** Verfolgen Sie einen Lebenszyklus-Befehl durch Backend und Owner und untersuchen Sie anschließend den Host, der ihn tatsächlich ausgeführt hat. [Node-Architektur](./architecture.md)
- **Arbeit delegieren oder automatisieren.** Übertragen Sie einem Projektteam in [Studio](./studio.md#team-room) eine klar abgegrenzte Aufgabe oder verknüpfen Sie ein Host-Event mit einem explizit geprüften [Flow](./flows.md).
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

Das Diagramm zeigt den **Resident-Modus**: Der Owner behält die Anwendungen bei, während der Guardian das Backend ersetzt. Im standardmäßigen gekoppelten Modus verwaltet das Backend auch den Lebenszyklus der Anwendungen. Der Wechsel vom gekoppelten in den Resident-Modus erfordert einen einmaligen Neustart der Anwendungen; spätere kompatible Backend-Übergaben können diese Prozesse erhalten. Siehe [Backend-Austausch](./backend-handoff.md).

Gewöhnliche CLI-Aufrufe sind kurzlebige RPC-Clients. Follow- und Watch-Befehle halten ihre Verbindung oder Polling-Schleife so lange aufrecht, wie Sie es als Operator benötigen.

## Dateisystem-Layout {#filesystem-layout}

Standardmäßig speichert Omnitron seine Control-Plane-Dateien unter `~/.omnitron/`.
`OMNITRON_HOME` wählt ein anderes Instanzverzeichnis aus. Dies ist ein ausgewählter Aufbau:

:::filetree{title="~/.omnitron/"}
- `daemon.sock` — Privater Management-Socket
- `daemon.pid` — Prozessidentität des Backends
- `data/`
  - `daemon-state.db` — Registries, verschlüsselter Secrets-Vault (`state_kv`), Ausführungsabsicht und persistierter Zustand
  - `application-logs.sqlite` — Zustelljournal der Anwendungs-Logs
  - `backend-logs.sqlite` — Zustelljournal der Backend-Logs
- `runtime/`
  - `releases/` — Verifizierte, installierte Backend-Runtimes
- `execution/` — Steuerdateien für Resident Owner und Guardian
- `secrets.enc` — Veraltete einmalige Secrets-Importdatei (wird beim ersten Laden in `daemon-state.db` migriert und entfernt)
- `logs/`
  - `omnitron.log` — Backend-Log
  - `omnitron.error.log` — Backend-Fehler
- `projects/` — Projekt- und Stack-Zustand, einschließlich Anwendungs-Log-Archiven
- `backups/` — Datenbank-Dumps und erfasste Ressourcen-Archive
:::

Der aktuelle State-Store basiert auf SQLite; `state.json` dient nur noch als Importquelle für ältere Installationen. Backups verwenden `backups/` unterhalb des gewählten `OMNITRON_HOME`; es gibt keine separate Einstellung für das Backup-Verzeichnis. Projekt-Builds, Container-Volumes und native Service-Definitionen haben jeweils eigene Speicherorte. Der
[Observability-Leitfaden](./observability.md#putting-it-together--what-the-daemon-stores)
unterscheidet zwischen Abfragespeicher, Zustelljournalen und Log-Archiven.

## Standard-Endpunkte {#default-endpoints}

| Ebene | Endpunkt | Zweck |
| ----- | -------- | ------- |
| Management | `unix://~/.omnitron/daemon.sock` (Modus `0o600`, nur Owner) | CLI ↔ Daemon — `OmnitronDaemon`-Service + die übrigen integrierten Services |
| TCP | Standardmäßig `tcp://127.0.0.1:9700` | Authentifizierter Daemon-RPC; konfigurieren Sie die Bind-Adresse für den Fernzugriff |
| Console | Standardmäßig `http://localhost:9800` | Browser-Oberfläche; Veröffentlichung und Backend-Endpunkte folgen dem konfigurierten Gateway |

Der Unix-Socket bildet die **Vertrauensgrenze** — Dateiberechtigungen nur für den Owner ermöglichen lokale CLI-Aufrufe mit impliziter Authentifizierung. TCP und HTTP erfordern ein JWT.

## Eine minimale `omnitron.config.ts` {#a-minimal-omnitronconfigts}

Die einzelne Konfigurationsdatei im Stammverzeichnis des Repositories:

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

Die `bootstrap.ts` jeder App exportiert ein `defineSystem(...)`, das die **Prozesse** deklariert (ein OS-Prozess pro `IProcessEntry`).

## Wie eine App gestartet wird {#how-an-app-launches}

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
  D-->>Op: { status: 'online', pid: 1234, ... }
```

Jeder in `defineSystem(...)` deklarierte `IProcessEntry` wird genau zu einem Fork (oder einem Pool bei `instances > 1`). Der Kindprozess importiert **ausschließlich** die Datei dieses Moduls — ohne vollständiges erneutes Laden von `bootstrap` —, sodass Abhängigkeiten prozessisoliert bleiben.

## Multi-Projekt / Multi-Stack {#multi-project--multi-stack}

Ein **Projekt** besitzt einen oder mehrere **Stacks**. Jeder Stack wählt Anwendungskonfiguration, Infrastruktur und Platzierung für eine Umgebung aus:

| Projekt | Stack | Anwendungen |
| --- | --- | --- |
| `monorepo-A` | `dev` | `api`, `worker` |
| `monorepo-A` | `staging` | `api`, `worker`, `batch` |
| `monorepo-A` | `prod` | `api`, `worker`, `batch`, `scheduler` |
| `monorepo-B` | `prod` | `gateway`, `events` |

Stack-fähige Befehle (`omnitron stack status <project> <stack>`) arbeiten auf diesem Stack. Umgebungen können sich einen Node teilen oder auf unterschiedliche Nodes abzielen; sie bleiben Konfigurationen desselben Projekts. Siehe
[Projekte und Stacks](./projects.md) für Platzierungs- und Lebenszyklus-Befehle.

## Integrierte Observability {#built-in-observability}

Der Supervisor erfasst Prozesszustand und Ausgaben. Zusätzliche Signale hängen von der Instrumentierung der Anwendung und den konfigurierten Kollektoren ab:

| Signal | Wo |
| ------ | -- |
| Anwendungsausgabe und strukturierte Logs | Dauerhafte Erfassung und rotierte Dateien pro Anwendung; siehe [Logs](./observability.md#logs) |
| Metriken pro Prozess | vom Daemon aggregiert, bereitgestellt über RPC + Prometheus-Textformat |
| Health Probes | Von der Anwendung bereitgestellte Checks und deklarierte Readiness Probes |
| Crash-Tracking | Neustartanzahl, letzter Fehler, Backoff-Zustand |
| Verteilte Traces | Konfiguriertes Anwendungs-Tracing und Kollektoren |

Sowohl die CLI als auch die Webapp lesen diese Daten über den Daemon — es muss kein separater Metrik-Agent bereitgestellt werden.

## Webapp (Omnitron Console) {#webapp-omnitron-console}

Die Console ist eine React + Vite + MUI SPA, die unter `apps/omnitron/webapp/` liegt und über die `@omnitron-dev/netron-react`-Integration sowie den Browser-Client mit dem Daemon kommuniziert. Sie bietet Ihnen:

- Projekt- und Stack-Ansicht mit Statuskarten pro App
- Live-Log-Streams mit Filterung
- Metrik-Diagramme (CPU / RSS / Event-Loop-Lag / RPC-Latenz)
- Health Probes und Neustart-Historie
- Infrastruktur-Inventar (Docker-Container)
- Secret-Editor (gegen den verschlüsselten Speicher des Daemons)
- Flottenansicht über entfernte Daemons hinweg

Das veröffentlichte Paket enthält die Assets der Console. `omnitron webapp start` gleicht das ausliefernde Gateway ab; `omnitron webapp open` öffnet die konfigurierte Adresse. `omnitron webapp build` ist für einen Quellcode-Checkout vorgesehen. Für die Entwicklung führen Sie `pnpm dev` in `apps/omnitron/webapp/` aus, um einen Vite-Dev-Server mit HMR zu starten.

→ Vollständige Webapp-Referenz: [Console](./console.md).

## Kompatibilität {#compatibility}

| Komponente | Anforderung |
| ---------- | ----------- |
| Node.js | Verwenden Sie eine unterstützte Runtime aus der [Kompatibilitätsreferenz](../reference/compatibility.md); native Abhängigkeiten sind für die Ziel-Node-Version und das Ziel-OS qualifiziert |
| OS | macOS, Linux. Windows funktioniert für die CLI + Nicht-Supervisor-Befehle; der Daemon setzt Unix-Sockets voraus |
| Docker | Erforderlich für `infra`-Befehle (Bereitstellung von Postgres / Redis / usw.) |
| Bun / Deno | Apps können einzeln unter Bun/Deno laufen, aber der Daemon erwartet Node |

## Wie es weitergeht {#where-to-go-next}

- **Architektur im Detail:** [Architektur](./architecture.md) — jede Komponente, jede Ebene, jeder Datenfluss.
- **CLI-Referenz:** [CLI](./cli.md) — jeder Befehl, jedes Flag.
- **Daemon-Interna:** [Daemon](./daemon.md) — PID, State-Store, Scheduler, Lebenszyklus.
- **Orchestrator:** [Orchestrator](./orchestrator.md) — Bootstrap, File-Watcher, Dependency-Resolver.
- **RPC-Services:** [Services-Referenz](./services-reference.md) — alle integrierten Services und ihre Methoden.
- **Console UI:** [Console](./console.md).
