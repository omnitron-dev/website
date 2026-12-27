---
sidebar_position: 2
id: "de/titan/concepts/architecture"
slug: "/de/docs/titan/concepts/architecture"
title: "Architektur"
description: "Subsysteme, Grenzen und Zuständigkeiten zur Laufzeit."
locale: "de"
canonicalId: "titan/concepts/architecture"
canonicalSha256: "bace854d1d59d58c"
---

# Architektur {#architecture}

Titan ist ein Orchestrator über neun fokussierte Subsysteme. Jedes Subsystem hat genau eine Aufgabe, einen Einstiegspunkt und einen typisierten Vertrag mit den übrigen. Wenn Sie diese Grenzen verstehen, lässt sich das Framework deutlich leichter nachvollziehen.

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

Jeder Block im Diagramm ist ein konkreter Typ mit einer dokumentierten öffentlichen Schnittstelle. Keines der Subsysteme kennt die anderen direkt – die Kommunikation erfolgt ausschließlich über die in `src/types/` deklarierten Verträge.

## Zuständigkeiten der Subsysteme {#subsystem-responsibilities}

### Bootstrap (`Application.create`, `.start`, `.stop`) {#bootstrap-applicationcreate-start-stop}

Die Bootstrap-Schicht bildet den einzigen Einstiegspunkt. Sie übernimmt drei Aufgaben und nichts darüber hinaus:

1. Sie erstellt den **Container** (siehe DI unten).
2. Sie löst die **Modul-Registry** auf und instanziiert sie (siehe Module unten).
3. Sie übergibt die Kontrolle an die **Lifecycle**-Zustandsmaschine.

Nach Abschluss des Bootstraps fungiert das `Application`-Objekt als Fassade – es hält Referenzen auf die anderen Subsysteme und stellt deren Funktionen über eine kompakte öffentliche Schnittstelle (`use`, `resolve`, `on`, `emit`, `config`) bereit.

→ Referenz: [Anwendungs-Bootstrap](../application/bootstrap.md)

### Lifecycle-Zustandsmaschine {#lifecycle-state-machine}

Steuert die Übergänge zwischen den Zuständen (`created → starting → started → stopping → stopped`) und löst bei jedem Übergang Hooks in **Abhängigkeitsreihenfolge** aus. Verantwortlich für Timeouts, Parallelitätsregeln und die Hard-Exit-Garantie.

Zustände. Das öffentliche `app.state` liefert das Enum **`ApplicationState`** – sechs Werte, welche die grobe Achse abbilden, die der Kernel durchläuft:

| `ApplicationState` | Bedeutung                                                                 |
| ------------------ | ------------------------------------------------------------------------- |
| `created`          | Container erstellt, noch keine Hooks ausgelöst                            |
| `starting`         | Startsequenz läuft (`onStart`-Hooks + Modulstarts)                        |
| `started`          | Start abgeschlossen; Service-Schnittstellen sind aktiv                    |
| `stopping`         | Stoppsequenz läuft (umgekehrte Abhängigkeitsreihenfolge)                  |
| `stopped`          | Stopp abgeschlossen                                                       |
| `failed`           | Eine Phase hat einen Fehler geworfen; die Anwendung ist im Fehlerzustand  |

Ein separates, feingranulareres Enum **`LifecycleState`** (`created`,
`initializing`, `initialized`, `starting`, `running`, `stopping`,
`stopped`, `shuttingDown`, `error`) wird zu Diagnosezwecken über
`getProcessMetrics().state` bereitgestellt. Verwechseln Sie die beiden nicht:
`app.state` ist vom Typ `ApplicationState`.

→ Referenz: [Lifecycle](../application/lifecycle.md), [Shutdown](../application/shutdown.md)

### Event-Bus {#event-bus}

Sendet Framework-Events (`module:registered`, `config:changed`,
`lifecycle:phase`, `shutdown:complete` usw.) per Broadcast an Subscriber, die über
`app.on(event, handler)` registriert wurden. Die Event-Namen stammen aus dem Enum
`ApplicationEvent`; eine vollständige Liste samt den jeweiligen Payloads finden Sie unter
[Application-Events](../application/events.md).

→ Referenz: [Application-Events](../application/events.md)

### Modul-Registry {#module-registry}

Kennt jedes in die Anwendung geladene Modul. Berechnet den
Abhängigkeitsgraphen zwischen den Modulen, erkennt zirkuläre Importe
und steuert die geordnete Initialisierung.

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

### Config-Store {#config-store}

Eine typisierte, geschichtete und im laufenden Betrieb neu ladbare
Konfigurationsquelle. Mehrere Quellen werden mittels Deep-Merge-Semantik
zusammengeführt; pro Schlüssel gewinnt die letzte Quelle.
Validatoren lassen sich pro Quelle oder global anwenden.

→ Referenz: [Konfiguration](../configuration/overview.md)

### Health-Aggregator {#health-aggregator}

Aggregiert Health-Probes registrierter Indikatoren (Datenbank, Redis,
Speicherplatz, benutzerdefiniert). Stellt einen einzelnen `IHealthStatus` (`healthy |
degraded | unhealthy`) sowie Details pro Indikator bereit. Wird von `/healthz`,
Load-Balancern und dem Omnitron-Orchestrator genutzt.

→ Referenz: [Health](../application/health.md)

### Shutdown-Coordinator {#shutdown-coordinator}

Phasengesteuerter Graceful Shutdown. Tasks deklarieren eine Priorität, ein Timeout
und ein Critical-Flag; die Priorität wird einer von drei Phasen zugeordnet
(`pre-stop → stop-runtime → dispose`). Der Koordinator führt jede Phase
bis zum Abschluss (oder Timeout) aus und geht erst danach zur nächsten über.
Nach der letzten Phase erfolgt ein Hard Exit.

→ Referenz: [Shutdown](../application/shutdown.md)

### Process-Host {#process-host}

Bindet Betriebssystemsignale (`SIGTERM`, `SIGINT`, `SIGHUP`), richtet Handler
für Uncaught Exceptions und Unhandled Rejections ein und stellt Runtime-Metriken
(`uptime`, `memoryUsage`, `cpuUsage`, `pid`) bereit. Deaktivieren Sie dies mit
`disableGracefulShutdown: true`, wenn Sie Titan in einen größeren Prozess einbetten.

### Service-Exposer {#service-exposer}

Die Brücke zwischen dem DI-Container und Netron. Sobald ein mit `@Service` markierter
Provider aufgelöst wird, registriert der Service-Exposer ihn beim laufenden
Netron-`LocalPeer`, sodass seine `@Public`-Methoden über das Netzwerk aufrufbar werden.

→ Referenz: [Netron-Services](../netron/services.md)

## Die beiden RPC-Schichten {#the-two-rpc-layers}

Netron verfügt über zwei Middleware-Schichten, die leicht verwechselt werden können:

- **DI-Middleware** — umschließt die **Container-Auflösung**. Läuft zum
  Zeitpunkt der Konstruktion. Wird für übergreifende Belange des Objektgraphen
  verwendet (Protokollierung der Instanziierung, Wiederholungsversuche bei
  Konstruktionsfehlern, Caching aufgelöster Instanzen).
- **RPC-Middleware** — umschließt **Netron-Aufrufe**. Läuft pro Aufruf. Wird
  für übergreifende Belange auf Netzwerkebene verwendet (Authentifizierung,
  Rate-Limiting, Tracing, Anpassungen der Serialisierung).

Beide sind voneinander unabhängig. Eine typische Anwendung nutzt je nach
Bedarf keine, eine oder beide Schichten.

→ Referenz: [DI-Middleware](../di/middleware.md), [RPC-Middleware](../netron/middleware.md)

## Was wo liegt {#what-lives-where}

| Bereich                             | Subpath                                        |
| ----------------------------------- | ---------------------------------------------- |
| Anwendung + Lifecycle               | `@omnitron-dev/titan/application`              |
| Lifecycle-Schnittstellen            | `@omnitron-dev/titan/lifecycle`                |
| DI-Container (Nexus)                | `@omnitron-dev/titan/nexus`                    |
| Dekoratoren                         | `@omnitron-dev/titan/decorators`               |
| Validierung                         | `@omnitron-dev/titan/validation`               |
| Fehler                              | `@omnitron-dev/titan/errors`                   |
| Netron-RPC                          | `@omnitron-dev/titan/netron`                   |
| Transporte (Subpaths unter netron)  | `…/netron/transport/{http,websocket,tcp,unix}` |
| Auth (Subpath unter netron)         | `…/netron/auth`                                |
| Multi-Backend                       | `…/netron/multi-backend`                       |
| Config-Modul                        | `@omnitron-dev/titan/module/config`            |
| Logger-Modul                        | `@omnitron-dev/titan/module/logger`            |
| Tracing                             | `@omnitron-dev/titan/tracing`                  |
| Resilienz-Helfer                    | `@omnitron-dev/titan/utils`                    |

Diese Subpaths sind stabil. Das Wurzelmodul (ohne Subpath) re-exportiert
bewusst nur eine kleine Oberfläche – die DI-Dekoratoren, `Application`,
`startApp`/`createApp`, die Tokens – und **nicht** den Rest. `@Public`,
`@Validate`, `@Timeout`, `@RateLimit` und `@Cache` gehören zu den
achtzehn Dekoratoren, die ausschließlich über `@omnitron-dev/titan/decorators`
verfügbar sind; `OnStart`/`OnStop` stammen aus `@omnitron-dev/titan/application`.
Greifen Sie zuerst zum jeweiligen Subpath: Dort befindet sich das Symbol
tatsächlich, und Ihr Bundle bleibt schlanker.

## Grenzen zwischen den Subsystemen {#boundaries-between-subsystems}

Die Grenzen sind nicht bloß Architekturdiagramme – es handelt sich um
konkrete Regeln, die das Framework durchsetzt:

- **Der Application-Kernel besitzt niemals Geschäftsstatus.** Er verwaltet
  Metadaten über Module, Provider und den Lifecycle. Der Geschäftsstatus
  lebt in Ihren Services, die dem Container gehören.
- **Der Container weiß nichts von Netron.** Services, die zufällig mit
  `@Service` markiert sind, werden zusätzlich bei Netron registriert, aber der
  Container behandelt sie wie ganz normale Provider.
- **Netron weiß nichts von Ihrer Geschäftslogik.** Es leitet Aufrufe
  an Methoden weiter. Die Methoden sind in einfachem TypeScript geschrieben;
  sie wissen nicht, dass sie über das Netzwerk aufgerufen werden.
- **Module rufen einander niemals direkt auf.** Module importieren und
  exportieren *Provider*. Injiziert werden ausschließlich Provider. Eine
  Modulinstanz ist ein passiver Deskriptor, kein adressierbares Objekt.

Aufgrund dieser klaren Grenzen lässt sich Titan sauber testen: Sie können
jedes Subsystem isoliert ersetzen. Sie können den Container mocken. Sie können
ohne Netron starten. Für End-to-End-Tests ohne Sockets können Sie einen
Fake-Transport einbinden.
