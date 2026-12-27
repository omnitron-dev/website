---
sidebar_position: 4
id: "de/foundations/titan-vs-omnitron"
slug: "/de/docs/foundations/titan-vs-omnitron"
title: "Titan im Vergleich zu Omnitron"
description: "Titan läuft eigenständig. Omnitron ist eine optionale, übergeordnete Plattform, die darauf aufbaut."
locale: "de"
canonicalId: "foundations/titan-vs-omnitron"
canonicalSha256: "1447a22a3378a317"
---

# Titan im Vergleich zu Omnitron {#titan-vs-omnitron}

Dies sind **zwei klar getrennte Schichten**. Die meisten Projekte nutzen **Titan allein** – es ist ein vollständiges Backend-Framework. **Omnitron ist optional (Opt-in)** – eine übergeordnete Plattform, die viele Titan-Apps gemeinsam überwacht, bereitstellt und betreibt.

Diese Seite zieht die Grenze präzise, damit Sie wissen, was Sie installieren müssen und worauf Sie verzichten können.

## Auf einen Blick {#at-a-glance}

```mermaid
flowchart TB
  subgraph Titan["Titan — backend framework (always)"]
    direction LR
    App["Application.create(module)"]
    DI[Nexus DI container]
    Net[Netron RPC<br/>HTTP / WS / TCP / Unix]
    Lif[Lifecycle hooks]
    Mods[Modules: auth, cache, db, ...]
  end

  subgraph Omnitron["Omnitron — supervisor + control plane (opt-in)"]
    direction LR
    Daemon[Long-running daemon]
    CLI[75+ CLI commands]
    Console[Web console]
    Infra[Declarative infra provisioning]
    Cluster[Cluster + fleet]
    MCP[MCP server for AI agents]
  end

  Titan -. you can use this alone .-> Run1[node dist/index.js]
  Titan --> Omnitron
  Omnitron --> Run2[omnitron up — supervises N Titan apps]

  classDef titan fill:#e8f5e9,stroke:#43a047,color:#1b5e20
  classDef omni fill:#f3e5f5,stroke:#8e24aa,color:#4a148c
  class Titan titan
  class Omnitron omni
```

**Titan = die Runtime.** Ein Backend entwickeln, RPC bereitstellen, ausführen.

**Omnitron = der Operator.** Viele Backends überwachen, Operator-UI / CLI / Agent-Schnittstelle bereitstellen.

## Titan allein (ohne Omnitron) {#titan-alone-no-omnitron}

`@omnitron-dev/titan` ist **ein eigenständiges Backend-Framework**. Sie können einen vollständigen Produktionsdienst allein mit Titan + den benötigten Modulen erstellen. Kein Daemon, keine zusätzliche Runtime, kein Operator-Overhead – einfach ein Node-Prozess.

```typescript
// my-app/src/main.ts — that's the whole entrypoint
import { Application, Module, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { TitanDatabaseModule } from '@omnitron-dev/titan-database';
import { TitanAuthModule }     from '@omnitron-dev/titan-auth';

@Service('users@1.0.0')
class UsersService {
  @Public()
  async findById(id: string) { /* ... */ }
}

@Module({
  imports: [
    TitanDatabaseModule.forRoot({
      connection: { dialect: 'postgres', connection: env.DATABASE_URL },
    }),
    TitanAuthModule.forRoot({ jwtSecret: env.JWT_SECRET }),
  ],
  providers: [UsersService],
})
class AppModule {}

const app = await Application.create(AppModule, {
  netron: { http: { port: 3000 } },
});

await app.start();
process.on('SIGTERM', () => app.stop());
```

Ausführen mit:

```bash
node dist/main.js
```

Sie erhalten **alles**:

| Feature | Woher es kommt |
| ------- | -------------- |
| Decorator-DI | Titan-Kern |
| **Serverseitiges Netron-RPC** mit allen 4 Transporten (HTTP/WS/TCP/Unix) | Titan-Kern (Subpath-Exporte: `titan/netron`, `titan/netron/transport/{http,websocket,tcp,unix}`) |
| Serverseitige Auth-Middleware (JWT, RLS-Kontext, Rate-Limit) | Titan-Kern (`titan/netron/auth`, `titan/netron/transport/http/middleware`) |
| Serverseitiges Multi-Backend-Routing | Titan-Kern (`titan/netron/multi-backend`) |
| Modulsystem | Titan-Kern |
| Lifecycle-Hooks (`onInit` / `onStart` / `onStop` / `onDestroy`) | Titan-Kern |
| Graceful Shutdown | Titan-Kern |
| Validierung | Titan-Kern + zod |
| Typisierte Fehler über die Leitung | Titan-Kern |
| Strukturiertes Logging | `LoggerModule` (integriert) |
| Schema-validierte Konfiguration | `ConfigModule` (integriert) |
| JWT-Auth + JWKS | `titan-auth` |
| Datenbank + RLS + Migrationen | `titan-database` |
| Mehrstufiger Cache | `titan-cache` |
| Cron / Intervalle / Timeouts | `titan-scheduler` |
| Health-Probes für k8s | `titan-health` |
| Verteilte Locks | `titan-lock` |
| Rate-Limiting | `titan-ratelimit` |
| Worker-Pools / Prozessverwaltung | `titan-pm` |
| Metrik-Registry, Verlauf und optionaler Text-Export | `titan-metrics` |
| Benachrichtigungskanäle und Erweiterungsverträge | `titan-notifications` |
| Service-Discovery | `titan-discovery` |
| In-Process-Event-Bus | `titan-events` |
| Tab-übergreifende Browser-Auth | `netron-browser` + `AuthenticationClient` |
| React-Hooks für RPC | `netron-react` |
| UI-Design-System | `prism` |

**Dies ist ein vollständiger Stack.** Betreiben Sie ihn unter jedem beliebigen Prozess-Supervisor: PM2, systemd, Docker, Kubernetes, Fly, Railway, Render – Titan ist einfach ein Node-Prozess.

## Was Omnitron hinzufügt {#what-omnitron-adds}

`@omnitron-dev/omnitron` ist **eine optionale, übergeordnete Plattform**, die **intern Titan nutzt** (sie ist selbst eine Titan-App) und **andere Titan-Apps überwacht**.

Fügt **zusätzlich zu** dem, was Titan Ihnen bereits bietet, Folgendes hinzu:

| Fähigkeit | Was sie leistet |
| --------- | --------------- |
| **Überwachung (Supervision)** | Im Resident-Modus verwaltet der Owner die Anwendungen und der Guardian überwacht das Backend. [Rollengrenzen](../omnitron/architecture.md#component-map) |
| **Multi-App-Lifecycle** | `omnitron up` startet eine Flotte von Titan-Apps mit deklarativer Reihenfolge (`dependsOn`) |
| **75+ CLI-Unterbefehle** | `omnitron start/stop/restart/reload/logs/metrics/inspect/exec/scale/...` für jede App |
| **Web-Konsole (Omnitron Console)** | React + Vite + Prism UI: Dashboards, Logs, Metriken, Traces, Flottenansicht, MCP – unter `http://localhost:9800` |
| **20+ Management-RPC-Services** | `OmnitronDaemon`, `OmnitronAuth`, `OmnitronDeploy`, `OmnitronFleet`, `OmnitronSecrets`, `OmnitronBackups`, `OmnitronPipelines`, `OmnitronKubernetes`, `OmnitronLogs`, `OmnitronTraces`, `OmnitronHealth`, `OmnitronAlerts`, `OmnitronNodes`, ... |
| **Deklarative Infrastruktur** | `omnitronConfig` pro App deklariert Postgres/Redis/S3/Custom-Daemons; der Reconciler provisioniert über Docker (Dev) oder Bare-Metal-Hooks (Prod) |
| **Projekt- + Stack-Modell** | Viele Projekte × viele Umgebungen (Dev/Staging/Prod) nebeneinander überwacht |
| **Cluster-Modus** | Multi-Node mit vereinfachter Raft-Leader-Wahl + Zustandsreplikation |
| **Flotte (Fleet)** | Inventar entfernter Daemons + knotenübergreifende Operationen |
| **Hot Reload in der Entwicklung** | File-Watcher baut Apps beim Speichern neu und startet sie neu |
| **App-spezifische Log-Aggregation** | Rotation, Aufbewahrung, strukturierte Abfrage – `omnitron logs api -f -g error -l warn` |
| **Persistenter Zustand** | Ein ausgewähltes Release und administrative Stopps überdauern einen Daemon-Neustart. [Stack-Verwaltung](../omnitron/cli.md#stack-management) |
| **Verschlüsselter Secret-Store** | `omnitron secret set/get/list/delete` mit At-Rest-Verschlüsselung |
| **Backup-Service** | `omnitron backup create/restore` für verwaltete Datenbanken |
| **Deployment-Workflows** | [Ein Release in der Vorschau anzeigen und verifizieren](../deployment/index.md#preview-the-change) für einen registrierten Stack |
| **CI/CD-Pipelines** | Erstklassige Pipeline-Definition + -Ausführung |
| **Kubernetes-Integration** | `omnitron k8s pods/deploy scale` über dieselbe CLI |
| **Node-Inventar + Health-Monitor** | SSH-basierte Health-Checks, 90-Tage-Uptime-Balken |
| **MCP-Server für KI-Agenten** | `omnitron kb mcp` stellt Agenten ~40 typisierte Tools bereit |
| **Wissensdatenbank (Knowledge Base)** | Hybride Volltext- + semantische Suche über die Codebasis |
| **API-Gateway** | Optionales OpenResty-Gateway mit Lua-Wartungsmodus |
| **Tor Hidden Services** | Optionale `.onion`-Bereitstellung für Operator-Oberflächen |

Es ist nicht „Titan mit Extras“ – es ist eine eigenständige Plattform, die zufällig Titan als ihre Runtime-Basis *verwendet*.

## Wann Sie Omnitron brauchen {#when-you-need-omnitron}

Greifen Sie zu Omnitron, wenn **einer** dieser Punkte zutrifft:

- **≥ 2 Titan-Apps**, die gemeinsam gestartet, gestoppt und inspiziert werden sollen.
- **Multi-Environment** – Dev-/Staging-/Prod-Stacks auf demselben Host ohne Container-Orchestrierung.
- **Multi-Node-Flotte** – Apps über mehrere Maschinen hinweg von einer einzigen Operator-Oberfläche aus koordinieren.
- **Web-Konsole** – Sie möchten eine UI für den Betrieb, nicht nur eine CLI.
- **Deklarative Infrastruktur** – `omnitronConfig: { database: true, redis: true, s3: true }`, und Sie müssen sich nicht mehr um die Provisionierung kümmern.
- **KI-Agenten-Integration** – `omnitron kb mcp`, damit Agenten die Plattform steuern können.
- **RBAC auf Operator-Ebene** – drei Rollen (Viewer / Operator / Admin) zusätzlich zur Benutzer-Authentifizierung Ihrer App.

## Wann nicht {#when-you-dont}

Omnitron ist **überdimensioniert** für:

- **Einzelne Titan-App** auf einem einzigen Server – `node dist/main.js` reicht völlig aus.
- **Bereits containerisiert** – wenn Docker Compose / Kubernetes / Fly Ihr Supervisor ist, überschneidet sich die Überwachung durch Omnitron. Führen Sie die Titan-Apps direkt in Containern aus.
- **Edge / Serverless** – Cloudflare Workers, Deno Deploy, AWS Lambda. Der Omnitron-Daemon setzt Node + Unix-Sockets voraus und passt nicht zu diesen Runtimes.
- **Einzelzweck-Microservice** – ein Team, ein Service, ein Deployment. Der Framework-Overhead zahlt sich nicht aus.
- **Kleinere Projekte (≤ 2 Apps, ein Team)** – Titan + Ihr bevorzugter Prozessmanager ist einfacher.

## Migrationspfade {#migration-paths}

### Allein mit Titan starten {#start-with-titan-alone}

```bash
pnpm add @omnitron-dev/titan
# ... add modules as needed
node dist/main.js
```

### Omnitron später hinzufügen {#add-omnitron-later}

Dieselbe Titan-App **läuft unverändert** unter Omnitron. Fügen Sie einfach die Ökosystem-Konfiguration hinzu:

```typescript
// omnitron.config.ts (new file at repo root)
import { defineEcosystem } from '@omnitron-dev/omnitron';

export default defineEcosystem({
  apps: [
    { name: 'api', bootstrap: './apps/api/dist/bootstrap.js' },
  ],
});
```

Wandeln Sie `main.ts` in `bootstrap.ts` um:

```typescript
// apps/api/src/bootstrap.ts — was main.ts
import { defineSystem } from '@omnitron-dev/omnitron';

export default defineSystem({
  name:    'api',
  version: '1.0.0',
  processes: [
    {
      name:   'http',
      module: './app.module.js',
      transports: { http: { port: 3000 } },
    },
  ],
});
```

Ausführen:

```bash
omnitron up                      # starts daemon + api
```

Der Quellcode der Titan-App – `@Service`, `@Module`, `@Public`, Geschäftslogik, Module – **ändert sich nicht**. Dieselben Netron-Endpunkte funktionieren weiter; Clients arbeiten ohne Anpassung weiter.

### Omnitron später entfernen {#drop-omnitron-later}

Genauso einfach umgekehrt: Ersetzen Sie `omnitron up` durch `node dist/main.js` (mit dem ursprünglichen Bootstrapping im Stil von `main.ts`) oder durch Ihren Container-Orchestrator. Titan läuft weiter.

## Kostenvergleich {#cost-comparison}

| Aspekt | Titan allein | Titan + Omnitron |
| ------ | ------------ | ---------------- |
| Bundle-Größe zur Laufzeit | ~5–15 MB resident pro App | + Daemon ~50 MB |
| Startzeit | Sekunden (abhängig von Modulen) | + Daemon ~1–2 s |
| Lernkurve für den Betrieb | Titan-Dokumentation lesen | Titan- + Omnitron-CLI lesen |
| Betriebsoberfläche | Prozessmanager + DB/Redis-Hosting | Daemon + Ops-UI |
| Dev-Hot-Reload | `tsx watch` / `nodemon` | In `omnitron up` integriert |
| Log-Aggregation | stdout → Log-Shipper | Integrierter Ring-Buffer + Rotation |
| Multi-App-Überwachung | Ihr Container-Orchestrator | Integriert |
| Konfigurationsverwaltung | `omnitron.config.ts` nicht erforderlich | `omnitron.config.ts` deklariert das Ökosystem |

## Was die Dokumentation für beides abdeckt {#what-the-docs-cover-for-each}

| Abschnitt | Schicht |
| --------- | ------- |
| [Titan-Übersicht](../titan/overview.md) | Titan-Kern |
| [Titan-Module](../titan/modules) | Die offiziellen Modulpakete – alle ohne Omnitron nutzbar |
| [Frontend / Netron](../frontend/netron) | Browserseitig; funktioniert unabhängig davon, ob das Backend eigenständig mit Titan läuft oder von Omnitron überwacht wird |
| [Omnitron-Übersicht](../omnitron/overview.md) | Omnitron-spezifisch |
| [Omnitron-CLI](../omnitron/cli.md) | Die 75+ Befehle – nur relevant, wenn Sie Omnitron verwenden |
| [Deployment-Leitfäden](../deployment) | Beide Schichten – Installationspfade für eigenständiges Titan und für die Überwachung durch Omnitron |
| [Tutorial](../tutorial) | Baut mit Titan auf; der letzte Schritt fügt Docker hinzu (kein Omnitron) |

## Reale Zahlen {#real-numbers}

Ein kleines Projekt (eine Titan-App, eine Postgres-Instanz, zwei HTTP-Routen):

| Setup | RAM | Startzeit | Konfigurationszeilen |
| ----- | --- | --------- | -------------------- |
| Titan allein, `node dist/main.js` | ~80 MB | 1,5 s | ~15 Zeilen (`main.ts`) |
| Titan + Omnitron-Daemon | ~130 MB (80 + 50 Daemon) | 2,5 s | + 20 Zeilen (`omnitron.config.ts` + `bootstrap.ts`) |

Bei 1 App: Das Verhältnis ist ungünstig. Bei 5 Apps: derselbe Daemon, ~150 MB insgesamt gegenüber 5 × 80 = 400 MB, wenn die Überwachung jeder App dupliziert würde.

## Zusammenfassung (TL;DR) {#tldr}

**Titan ist das Framework. Sie brauchen es wahrscheinlich.**

**Omnitron ist die Plattform. Sie brauchen sie wahrscheinlich nicht – bis Sie sie doch brauchen.**

| Sie haben… | Verwenden Sie |
| ---------- | ------------- |
| Eine Titan-App | Titan allein + Ihr Prozessmanager |
| 2–5 Titan-Apps in einem Repo | Titan + (PM2 oder Docker Compose oder Omnitron) |
| Multi-Environment / Multi-Node | Omnitron |
| Bedarf an Ops-UI + CLI + MCP für Agenten | Omnitron |
| Edge / Serverless | Titan allein (Omnitron passt nicht) |
| Größtmögliche Skalierung | Titan + Kubernetes (Omnitron optional innerhalb von k8s) |

## Siehe auch {#see-also}

- [Architektur](./architecture.md) – wie Titan aufgebaut ist
- [Prinzipien](./principles.md) – die Regeln hinter beiden Schichten
- [Vergleich](../comparison.md) – wie sich der gesamte Stack im Vergleich zu Alternativen schlägt
- [Omnitron-Übersicht](../omnitron/overview.md) – falls Sie sich für Omnitron entschieden haben
- [Deployment](../deployment) – wie Sie auf beide Arten ausliefern
