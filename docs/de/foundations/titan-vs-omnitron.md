---
sidebar_position: 4
id: "de/foundations/titan-vs-omnitron"
slug: "/de/docs/foundations/titan-vs-omnitron"
title: "Titan im Vergleich zu Omnitron"
description: "Titan läuft eigenständig. Omnitron ist eine optionale übergeordnete Plattform, die darauf aufbaut."
locale: "de"
canonicalId: "foundations/titan-vs-omnitron"
canonicalSha256: "0fb580061f46e289"
---

# Titan im Vergleich zu Omnitron {#titan-vs-omnitron}

Dies sind **zwei klar getrennte Schichten**. Die meisten Projekte verwenden **Titan allein** – es ist ein vollständiges Backend-Framework. **Omnitron ist optional** – eine übergeordnete Plattform, die viele Titan-Apps gemeinsam überwacht, deployt und betreibt.

Diese Seite zieht eine klare Trennlinie, damit Sie genau wissen, was Sie installieren müssen und worauf Sie verzichten können.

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

**Omnitron = der Operator.** Viele Backends überwachen und die Operator-UI / CLI / Agent-Oberfläche bereitstellen.

## Titan allein (ohne Omnitron) {#titan-alone-no-omnitron}

`@omnitron-dev/titan` ist **ein eigenständiges Backend-Framework**. Sie können einen vollständigen Produktivdienst allein mit Titan und den benötigten Modulen erstellen. Kein Daemon, keine zusätzliche Runtime, kein Operator-Overhead – einfach ein Node-Prozess.

```typescript
// my-app/src/main.ts — that's the whole entrypoint
import { Application, Module, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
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

const app = await Application.create(AppModule);
app.netron!.registerTransport('http', () => new HttpTransport());
app.netron!.registerTransportServer('http', {
  name: 'api',
  options: { host: '0.0.0.0', port: 3000 },
});

await app.start();
// Application.create() installs graceful SIGTERM/SIGINT shutdown handlers automatically
// (pass `processHandlers: false` only when a host manages signals itself).
```

Ausführen mit:

```bash
node dist/main.js
```

Sie erhalten **alles**:

| Funktion | Herkunft |
| -------- | -------- |
| Decorator-basierte DI | Titan-Kern |
| **Serverseitiges Netron-RPC** mit allen 4 Transporten (HTTP/WS/TCP/Unix) | Titan-Kern (Subpfad-Exporte: `titan/netron`, `titan/netron/transport/{http,websocket,tcp,unix}`) |
| Serverseitige Auth-Middleware (JWT, RLS-Kontext, Rate-Limiting) | Titan-Kern (`titan/netron/auth`, `titan/netron/transport/http/middleware`) |
| Serverseitiges Multi-Backend-Routing | Titan-Kern (`titan/netron/multi-backend`) |
| Modulsystem | Titan-Kern |
| Lifecycle-Hooks (`onInit` / `onStart` / `onStop` / `onDestroy`) | Titan-Kern |
| Graceful Shutdown | Titan-Kern |
| Validierung | Titan-Kern + zod |
| Typisierte Fehler über das Netzwerk | Titan-Kern |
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
| Service Discovery | `titan-discovery` |
| In-Process-Event-Bus | `titan-events` |
| Verwalteter Redis-Client | `titan-redis` |
| Lokaler & S3-Objektspeicher | `titan-storage` |
| SMTP-Mailer & SQL-Outbox | `titan-mailer` |
| Dokumentdienste & MCP-Adapter | `titan-lumen` |
| WAL-gestütztes Telemetrie-Relay | `titan-telemetry-relay` |
| Tab-übergreifende Browser-Authentifizierung | `netron-browser` + `AuthenticationClient` |
| React-Hooks für RPC | `netron-react` |
| UI-Designsystem | `prism` |

**Das ist ein vollständiger Stack.** Betreiben Sie ihn unter jedem beliebigen Prozess-Supervisor: PM2, systemd, Docker, Kubernetes, Fly, Railway, Render – Titan ist einfach ein Node-Prozess.

## Was Omnitron hinzufügt {#what-omnitron-adds}

`@omnitron-dev/omnitron` ist **eine optionale übergeordnete Plattform**, die **intern Titan nutzt** (sie ist selbst eine Titan-App) und **andere Titan-Apps überwacht**.

Fügt **zusätzlich** zu dem, was Titan bereits bietet, Folgendes hinzu:

| Fähigkeit | Funktion |
| --------- | -------- |
| **Überwachung** | Im Resident-Modus verwaltet der Owner die Anwendungen und der Guardian überwacht das Backend. [Rollengrenzen](../omnitron/architecture.md#component-map) |
| **Multi-App-Lifecycle** | `omnitron up` startet eine Flotte von Titan-Apps mit deklarativer Startreihenfolge (`dependsOn`) |
| **75+ CLI-Unterbefehle** | `omnitron start/stop/restart/reload/logs/metrics/inspect/exec/scale/...` für jede App |
| **Webkonsole (Omnitron Console)** | React + Vite + Prism-UI: Dashboards, Logs, Metriken, Traces, Flottenansicht, MCP – unter `http://localhost:9800` |
| **20+ Management-RPC-Dienste** | `OmnitronDaemon`, `OmnitronAuth`, `OmnitronDeploy`, `OmnitronFleet`, `OmnitronSecrets`, `OmnitronBackups`, `OmnitronPipelines`, `OmnitronKubernetes`, `OmnitronLogs`, `OmnitronTraces`, `OmnitronHealth`, `OmnitronAlerts`, `OmnitronNodes`, ... |
| **Deklarative Infrastruktur** | `omnitronConfig` pro App deklariert Postgres/Redis/S3/Custom-Daemons; der Reconciler provisioniert über Docker (Dev) oder Bare-Metal-Hooks (Prod) |
| **Projekt- + Stack-Modell** | Viele Projekte × viele Umgebungen (Dev/Staging/Prod) parallel überwacht |
| **Cluster-Modus** | Multi-Node mit PostgreSQL-Lease-basierter Leader-Election (`leaseTtlMs` 15 s, `heartbeatInterval` 2 s) + Statusreplikation |
| **Flotte** | Inventar entfernter Daemons + knotenübergreifende Operationen |
| **Hot Reload in der Entwicklung** | File Watcher baut Apps beim Speichern neu und startet sie neu |
| **Log-Aggregation pro App** | Rotation, Aufbewahrung, strukturierte Abfragen – `omnitron logs api -f -g error -l warn` |
| **Persistenter Zustand** | Ein ausgewähltes Release und administrative Stopps überdauern einen Daemon-Neustart. [Stack-Verwaltung](../omnitron/cli.md#stack-management) |
| **Verschlüsselter Secret-Store** | `omnitron secret set/get/list/delete` mit Verschlüsselung im Ruhezustand (At-Rest) |
| **Backup-Dienst** | `omnitron backup create/restore` für verwaltete Datenbanken |
| **Deployment-Workflows** | [Release für einen registrierten Stack vorab prüfen und verifizieren](../deployment/index.md#preview-the-change) |
| **CI/CD-Pipelines** | Erstklassige Pipeline-Definition und -Ausführung |
| **Kubernetes-Integration** | `omnitron k8s pods/deploy scale` über dieselbe CLI |
| **Node-Inventar + Health-Monitor** | SSH-basierte Health-Checks, 90-Tage-Uptime-Balken |
| **MCP-Server für KI-Agenten** | `omnitron kb mcp` stellt Agenten 60 typisierte Tools bereit (49 Daemon-Tools + 11 KB-Tools) |
| **Wissensdatenbank (Knowledge Base)** | Hybride Volltext- und semantische Suche über die Codebasis |
| **API-Gateway** | Optionales OpenResty-Gateway mit Lua-Wartungsmodus |
| **Tor Hidden Services** | Optionale `.onion`-Exposition für Operator-Oberflächen |

Es ist nicht einfach „Titan mit Extras“ – es ist eine eigenständige Plattform, die Titan als zugrunde liegende Runtime *verwendet*.

## Wann Sie Omnitron brauchen {#when-you-need-omnitron}

Greifen Sie zu Omnitron, wenn **eines** der folgenden Kriterien zutrifft:

- **≥ 2 Titan-Apps**, die gemeinsam gestartet, gestoppt und inspiziert werden sollen.
- **Multi-Umgebung** – Dev- / Staging- / Prod-Stacks auf demselben Host ohne Container-Orchestrierung.
- **Multi-Node-Flotte** – Apps über mehrere Maschinen hinweg von einer einzigen Operator-Oberfläche aus koordinieren.
- **Webkonsole** – Sie möchten eine UI für den Betrieb und nicht nur eine CLI.
- **Deklarative Infrastruktur** – `omnitronConfig: { database: true, redis: true, s3: true }` konfigurieren und sich nicht weiter um die Provisionierung kümmern müssen.
- **KI-Agenten-Integration** – `omnitron kb mcp`, damit Agenten die Plattform steuern können.
- **RBAC auf Operator-Ebene** – drei Rollen (Viewer / Operator / Admin) zusätzlich zur Benutzerauthentifizierung Ihrer App.

## Wann Sie es nicht brauchen {#when-you-dont}

Omnitron ist **überdimensioniert** für:

- **Eine einzelne Titan-App**, die auf einem einzelnen Server läuft – `node dist/main.js` genügt völlig.
- **Bereits containerisiert** – wenn Docker Compose / Kubernetes / Fly Ihr Supervisor ist, überschneidet sich die Überwachung von Omnitron damit. Betreiben Sie die Titan-Apps direkt in Containern.
- **Edge / Serverless** – Cloudflare Workers, Deno Deploy, AWS Lambda. Der Omnitron-Daemon setzt Node + Unix-Sockets voraus und passt nicht zu diesen Runtimes.
- **Einzweck-Microservice** – ein Team, ein Service, ein Deployment. Der Framework-Overhead zahlt sich nicht aus.
- **Kleinere Projekte (≤ 2 Apps, einzelnes Team)** – Titan + Ihr bevorzugter Prozessmanager ist einfacher.

## Migrationspfade {#migration-paths}

### Mit Titan allein starten {#start-with-titan-alone}

```bash
pnpm add @omnitron-dev/titan
# ... add modules as needed
node dist/main.js
```

### Omnitron später hinzufügen {#add-omnitron-later}

Dieselbe Titan-App **läuft unverändert** unter Omnitron. Fügen Sie einfach die Ecosystem-Konfiguration hinzu:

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

Umgekehrt genauso einfach: Ersetzen Sie `omnitron up` durch `node dist/main.js` (mit dem ursprünglichen Boot-Einstiegspunkt im `main.ts`-Stil) oder durch Ihren Container-Orchestrator. Titan läuft einfach weiter.

## Kostenvergleich {#cost-comparison}

| Aspekt | Titan allein | Titan + Omnitron |
| ------ | ------------ | ---------------- |
| Bundle-Größe zur Laufzeit | ~5–15 MB resident pro App | + Daemon ~50 MB |
| Startzeit | Sekunden (abhängig von den Modulen) | + Daemon ~1–2 s |
| Lernkurve für den Betrieb | Titan-Dokumentation lesen | Titan- + Omnitron-CLI lesen |
| Betriebsoberfläche | Prozessmanager + DB/Redis-Hosting | Daemon + Ops-UI |
| Dev-Hot-Reload | `tsx watch` / `nodemon` | In `omnitron up` integriert |
| Log-Aggregation | stdout → Log-Shipper | Integrierter Ringpuffer + Rotation |
| Multi-App-Überwachung | Ihr Container-Orchestrator | Integriert |
| Konfigurationsverwaltung | `omnitron.config.ts` nicht erforderlich | `omnitron.config.ts` deklariert das Ecosystem |

## Was die Dokumentation für jede Schicht abdeckt {#what-the-docs-cover-for-each}

| Bereich | Schicht |
| ------- | ------- |
| [Titan-Übersicht](../titan/overview.md) | Titan-Kern |
| [Titan-Module](../titan/modules) | Die offiziellen Modulpakete – alle ohne Omnitron nutzbar |
| [Frontend / Netron](../frontend/netron) | Browserseitig; funktioniert unabhängig davon, ob das Backend eigenständig mit Titan oder durch Omnitron überwacht läuft |
| [Omnitron-Übersicht](../omnitron/overview.md) | Omnitron-spezifisch |
| [Omnitron-CLI](../omnitron/cli.md) | Die 75+ Befehle – nur relevant, wenn Sie Omnitron einsetzen |
| [Deployment-Anleitungen](../deployment) | Beide Schichten – Installationspfade für eigenständiges Titan und Omnitron-überwachte Setups |
| [Tutorial](../tutorial) | Baut auf Titan auf; der letzte Schritt deployt mit Docker Compose und nutzt `@omnitron-dev/omnitron/migration` für eigenständige Migrationen (ohne Omnitron-Daemon) |

## Reale Zahlen {#real-numbers}

Richtwerte als Ausgangsbasis für ein kleines Projekt (eine Titan-App, ein einzelnes Postgres, zwei HTTP-Routen – messen Sie Ihre eigene Workload und Hardware vor der Dimensionierung):

| Setup | Richtwert RAM | Richtwert Startzeit | Konfigurationszeilen |
| ----- | ------------- | ------------------- | -------------------- |
| Titan allein, `node dist/main.js` | ~80 MB | ~1,5 s | ~15 Zeilen (`main.ts`) |
| Titan + Omnitron-Daemon | ~130 MB (App + Daemon) | ~2,5 s | + 20 Zeilen (`omnitron.config.ts` + `bootstrap.ts`) |

Bei einer einzelnen App ist der Overhead des Daemons spürbar; bei mehreren Apps auf einem Host überwacht ein einziger Daemon alle Apps gemeinsam, statt die Überwachung pro Service zu duplizieren.

## Kurzfassung {#tldr}

**Titan ist das Framework. Sie brauchen es wahrscheinlich.**

**Omnitron ist die Plattform. Sie brauchen sie wahrscheinlich nicht – bis Sie sie doch brauchen.**

| Sie haben… | Verwenden Sie |
| ---------- | ------------- |
| Eine Titan-App | Titan allein + Ihren Prozessmanager |
| 2–5 Titan-Apps in einem Repo | Titan + (PM2 oder Docker Compose oder Omnitron) |
| Multi-Umgebung / Multi-Node | Omnitron |
| Bedarf an Ops-UI + CLI + MCP für Agenten | Omnitron |
| Edge / Serverless | Titan allein (Omnitron passt nicht) |
| Größtmögliche Skalierung | Titan + Kubernetes (Omnitron optional innerhalb von k8s) |

## Siehe auch {#see-also}

- [Architektur](./architecture.md) – wie Titan aufgebaut ist
- [Prinzipien](./principles.md) – die Regeln hinter beiden Schichten
- [Vergleich](../comparison.md) – wie sich der gesamte Stack im Vergleich zu Alternativen schlägt
- [Omnitron-Übersicht](../omnitron/overview.md) – falls Sie sich für Omnitron entschieden haben
- [Deployment](../deployment) – wie Sie auf beiden Wegen ausliefern
