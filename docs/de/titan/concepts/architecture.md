---
sidebar_position: 2
id: "de/titan/concepts/architecture"
slug: "/de/docs/titan/concepts/architecture"
title: "Architektur"
description: "Subsysteme, Grenzen und Zuständigkeiten zur Laufzeit."
locale: "de"
canonicalId: "titan/concepts/architecture"
canonicalSha256: "69e1df91671c893a"
---

# Architektur {#architecture}

Titan ist ein Orchestrator über neun klar abgegrenzte Subsysteme. Jedes Subsystem hat genau eine Zuständigkeit, einen Einstiegspunkt und einen typisierten Vertrag mit den übrigen Subsystemen. Wenn Sie diese Grenzen verstehen, lässt sich das Framework deutlich leichter nachvollziehen.

## Die neun Subsysteme {#the-nine-subsystems}

```mermaid
flowchart TB
  Client[Client / CLI / Console]

  subgraph App["Application Kernel"]
    direction TB
    Bootstrap["Bootstrap<br/>(create + start)"]
    Lifecycle["Lifecycle State Machine"]
    EventBus["Event Bus"]
    ModuleRegistry["Module Registry"]
    ConfigStore["Config Store"]
    HealthAggregator["Health Aggregator"]
    ShutdownCoord["Shutdown Coordinator"]
    ProcessHost["Process Host<br/>(signals, exit)"]
    ServiceExposer["Service Exposer<br/>(Netron binding)"]
  end

  subgraph DI["Nexus DI Container"]
    Providers[Providers]
    Scopes[Scopes]
    Middleware[DI Middleware]
  end

  subgraph Netron["Netron RPC"]
    Services["@Service classes"]
    Transports[Transports]
    NetMiddleware[RPC Middleware]
  end

  Client --> Transports
  Bootstrap --> ModuleRegistry --> DI
  Lifecycle --> ModuleRegistry
  ServiceExposer --> Netron
  DI --> Services
  Transports --> NetMiddleware --> Services
```

Jeder Block im Diagramm ist ein realer Typ mit einer dokumentierten öffentlichen Schnittstelle. Keiner davon kennt die anderen direkt – die Kommunikation erfolgt ausschließlich über die in `src/types/` deklarierten Verträge.

## Zuständigkeiten der Subsysteme {#subsystem-responsibilities}

### Bootstrap (`Application.create`, `.start`, `.stop`) {#bootstrap-applicationcreate-start-stop}

Die Bootstrap-Schicht ist der zentrale Einstiegspunkt. Sie übernimmt genau drei Aufgaben und sonst nichts:

1. Erstellt den **Container** (siehe DI weiter unten).
2. Löst die **Module Registry** auf und instanziiert sie (siehe Module weiter unten).
3. Übergibt die Kontrolle an den **Lifecycle**-Zustandsautomaten.

Nach Abschluss des Bootstraps fungiert das `Application`-Objekt als Fassade – es hält Referenzen auf die übrigen Subsysteme und stellt deren Fähigkeiten über eine schlanke öffentliche Oberfläche bereit (`use`, `resolve`, `on`, `emit`, `config`).

→ Referenz: [Application Bootstrap](../application/bootstrap.md)

### Lifecycle-Zustandsautomat {#lifecycle-state-machine}

Steuert die Übergänge zwischen den Zuständen (`created → starting → started → stopping → stopped`) und löst bei jedem Übergang Hooks in **Abhängigkeitsreihenfolge** aus. Verwaltet Timeouts, Parallelitätsregeln und die Garantie für einen harten Ausstieg (Hard-Exit).

Zustände. Das öffentliche `app.state` meldet das Enum **`ApplicationState`** – sechs Werte, die grobe Achse, die der Kernel durchläuft:

| `ApplicationState` | Bedeutung                                                                              |
| ------------------ | -------------------------------------------------------------------------------------- |
| `created`          | Container erstellt, noch keine Hooks ausgelöst                                         |
| `starting`         | Startsequenz läuft (`onStart`-Hooks + Modulstarts)                                     |
| `started`          | Start abgeschlossen; Service-Oberflächen sind aktiv                                    |
| `stopping`         | Stoppsequenz läuft (umgekehrte Abhängigkeitsreihenfolge)                               |
| `stopped`          | Stopp abgeschlossen                                                                    |
| `failed`           | Eine Phase ist fehlgeschlagen; die Anwendung befindet sich in einem fehlerhaften (poisoned) Zustand |

Ein separates, feingranulareres Enum **`LifecycleState`** (`created`, `initializing`, `initialized`, `starting`, `running`, `stopping`, `stopped`, `shuttingDown`, `error`) wird zu Diagnosezwecken über `getProcessMetrics().state` bereitgestellt. Verwechseln Sie die beiden nicht: `app.state` ist vom Typ `ApplicationState`.

→ Referenz: [Lifecycle](../application/lifecycle.md), [Shutdown](../application/shutdown.md)

### Event Bus {#event-bus}

Verteilt Framework-Events (`module:registered`, `config:changed`, `lifecycle:phase`, `shutdown:complete` usw.) an Abonnenten, die über `app.on(event, handler)` registriert wurden. Die Event-Namen stammen aus dem Enum `ApplicationEvent`; eine vollständige Liste sowie die jeweilige Payload finden Sie unter [Application Events](../application/events.md).

→ Referenz: [Application Events](../application/events.md)

### Module Registry {#module-registry}

Kennt jedes in die Anwendung geladene Modul. Berechnet den Abhängigkeitsgraphen zwischen den Modulen, erkennt zirkuläre Importe und steuert die geordnete Initialisierung.

Ein Modul ist ein statischer oder dynamischer Deskriptor:

```typescript
@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

→ Referenz: [Module](../modules-system/defining-modules.md), [Dynamische Module](../modules-system/dynamic-modules.md)

### Config Store {#config-store}

Eine typisierte, geschichtete und im laufenden Betrieb nachladbare (Hot-Reload) Konfigurationsquelle. Mehrere Quellen werden per Deep-Merge-Semantik zusammengeführt; pro Schlüssel gewinnt die letzte Quelle. Validatoren werden pro Quelle oder global angewendet.

→ Referenz: [Konfiguration](../configuration/overview.md)

### Health Aggregator {#health-aggregator}

Aggregiert Health-Probes registrierter Indikatoren (Datenbank, Redis, Speicherplatz, benutzerdefiniert). Stellt einen einzelnen `IHealthStatus` (`healthy | degraded | unhealthy`) sowie Details pro Indikator bereit. Wird von `/healthz`, Load-Balancern und dem Omnitron-Orchestrator verwendet.

→ Referenz: [Health](../application/health.md)

### Shutdown Coordinator {#shutdown-coordinator}

Phasenweiser Graceful Shutdown. Tasks deklarieren eine Priorität, ein Timeout und ein Critical-Flag; die Priorität wird einer von drei Phasen zugeordnet (`pre-stop → stop-runtime → dispose`). Läuft eine Phasen- oder Task-Frist ab, bricht `LifecycleController` den Shutdown sofort mit `LifecycleTimeoutError` ab, statt mit den nachfolgenden Phasen fortzufahren, während der globale Watchdog einen harten Ausstieg (Hard-Exit) erzwingt.

→ Referenz: [Shutdown](../application/shutdown.md)

### Process Host {#process-host}

Bindet Betriebssystem-Signale (`SIGTERM`, `SIGINT`, `SIGHUP`), richtet Handler für nicht abgefangene Exceptions und unbehandelte Rejections ein und stellt Runtime-Metriken bereit (`uptime`, `memoryUsage`, `cpuUsage`, `pid`). Deaktivieren Sie die Bindung von OS-Signalen und fatalen Fehlern über `processHandlers: false`, wenn Sie Titan in einen größeren Prozess oder ein Test-Harness einbetten (`disableGracefulShutdown: true` ist davon unabhängig und überspringt lediglich das Registrieren der Standard-Shutdown-Tasks).

### Service Exposer {#service-exposer}

Die Brücke zwischen dem DI-Container und Netron. Wenn ein mit `@Service` markierter Provider aufgelöst wird, registriert ihn der Service Exposer beim laufenden Netron-`LocalPeer`, sodass seine `@Public`-Methoden über das Netzwerk aufrufbar werden.

→ Referenz: [Netron Services](../netron/services.md)

## Die beiden RPC-Schichten {#the-two-rpc-layers}

Netron verfügt über zwei Middleware-Schichten, die leicht verwechselt werden können:

- **DI-Middleware** — umschließt die **Container-Auflösung**. Wird zur Konstruktionszeit ausgeführt. Dient übergreifenden Belangen im Objektgraphen (Protokollierung der Instanziierung, Wiederholungsversuche bei Konstruktionsfehlern, Caching aufgelöster Instanzen).
- **RPC-Middleware** — umschließt **Netron-Aufrufe**. Wird pro Aufruf ausgeführt. Dient übergreifenden Transport-Belangen (Authentifizierung, Rate-Limiting, Tracing, Anpassungen der Serialisierung).

Beide Schichten sind unabhängig voneinander. Eine typische Anwendung nutzt je nach Bedarf keine, eine oder beide.

→ Referenz: [DI-Middleware](../di/middleware.md), [RPC-Middleware](../netron/middleware.md)

## Was sich wo befindet {#what-lives-where}

| Zuständigkeit | Subpath |
| ----------------------------------- | ----------------------------------------- |
| Application + Lifecycle-Hooks (`OnInit`, `OnStart`, `OnStop`, `OnDestroy`) | `@omnitron-dev/titan/application` |
| Phasenweiser Shutdown & Gating vorbereiteter Aufgaben (`LifecycleController`, `LifecycleTimeoutError`, `bucketOf`, `PreparedWork`) | `@omnitron-dev/titan/lifecycle` |
| Gemeinsame Kern-Interfaces (`ILifecycle`, `IApplication`, `IApplicationOptions`) | `@omnitron-dev/titan/types` |
| DI-Container (Nexus) | `@omnitron-dev/titan/nexus` |
| Dekoratoren | `@omnitron-dev/titan/decorators` |
| Validierung | `@omnitron-dev/titan/validation` |
| Fehler (Errors) | `@omnitron-dev/titan/errors` |
| Netron-RPC | `@omnitron-dev/titan/netron` |
| Transporte (Subpaths unter netron) | `…/netron/transport/{http,websocket,tcp,unix}` |
| Authentifizierung (Subpath unter netron) | `…/netron/auth` |
| Multi-Backend | `…/netron/multi-backend` |
| Config-Modul | `@omnitron-dev/titan/module/config` |
| Logger-Modul | `@omnitron-dev/titan/module/logger` |
| RLS-Modul & Guards | `@omnitron-dev/titan/module/rls` |
| Diagnostik | `@omnitron-dev/titan/diagnostics` |
| Tracing | `@omnitron-dev/titan/tracing` |
| Resilienz & Runtime-Hilfsprogramme | `@omnitron-dev/titan/utils` |

Diese Subpaths sind stabil. Das Root-Paket (ohne Subpath) re-exportiert bewusst nur eine kleine Oberfläche – die DI-Dekoratoren, `Application`, `startApp`/`createApp`, die Tokens – und **nicht** den Rest. `@Public`, `@Validate`, `@Timeout`, `@RateLimit` und `@Cache` gehören zu den achtzehn Dekoratoren, die ausschließlich über `@omnitron-dev/titan/decorators` verfügbar sind; `OnStart`/`OnStop` stammen aus `@omnitron-dev/titan/application`. Greifen Sie zuerst zum Subpath: Dort befindet sich das Symbol tatsächlich, und Ihr Bundle bleibt kleiner.

## Grenzen zwischen den Subsystemen {#boundaries-between-subsystems}

Die Grenzen sind nicht nur Architekturdiagramme – sie sind konkrete Regeln, die das Framework durchsetzt:

- **Der Application-Kernel besitzt niemals Geschäftsstatus (Business State).** Er verwaltet Metadaten über Module, Provider und den Lifecycle. Der Geschäftsstatus liegt in Ihren Services und gehört dem Container.
- **Der Container weiß nichts über Netron.** Services, die zufällig mit `@Service` markiert sind, werden zusätzlich bei Netron registriert, aber der Container behandelt sie wie gewöhnliche Provider.
- **Netron weiß nichts über Ihre Geschäftslogik.** Es leitet Aufrufe an Methoden weiter. Diese Methoden sind in einfachem TypeScript geschrieben und wissen nicht, dass sie über das Netzwerk aufgerufen werden.
- **Module rufen sich niemals direkt gegenseitig auf.** Module importieren und exportieren *Provider*. Provider sind das, was injiziert wird. Eine Modulinstanz ist ein passiver Deskriptor und kein adressierbares Objekt.

Genau wegen dieser Grenzen lässt sich Titan so sauber testen: Sie können jedes Subsystem isoliert austauschen. Sie können den Container mocken. Sie können ohne Netron starten. Und Sie können für End-to-End-Tests einen Fake-Transport ohne Sockets einbinden.
