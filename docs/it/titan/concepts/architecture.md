---
sidebar_position: 2
id: "it/titan/concepts/architecture"
slug: "/it/docs/titan/concepts/architecture"
title: "Architettura"
description: "Sottosistemi, confini e chi gestisce cosa a runtime."
locale: "it"
canonicalId: "titan/concepts/architecture"
canonicalSha256: "69e1df91671c893a"
---

# Architettura {#architecture}

Titan è un orchestratore costruito attorno a nove sottosistemi mirati. Ciascun sottosistema ha una responsabilità precisa, un unico punto di ingresso e un contratto tipizzato verso gli altri. Comprendere questi confini rende il framework molto più semplice su cui ragionare.

## I nove sottosistemi {#the-nine-subsystems}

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

Ogni blocco nel diagramma corrisponde a un tipo reale dotato di un'interfaccia pubblica documentata. Nessuno di essi conosce gli altri se non attraverso i contratti dichiarati in `src/types/`.

## Responsabilità dei sottosistemi {#subsystem-responsibilities}

### Bootstrap (`Application.create`, `.start`, `.stop`) {#bootstrap-applicationcreate-start-stop}

Il livello di bootstrap costituisce l'unico punto di ingresso. Svolge tre compiti e null'altro:

1. Costruisce il **Container** (vedi la sezione DI di seguito).
2. Risolve e istanzia il **Module Registry** (vedi la sezione Moduli di seguito).
3. Passa il controllo alla macchina a stati del **Lifecycle**.

Al termine del bootstrap, l'oggetto `Application` funge da façade: mantiene i riferimenti agli altri sottosistemi ed espone le loro funzionalità attraverso una superficie pubblica ridotta (`use`, `resolve`, `on`, `emit`, `config`).

→ Riferimento: [Bootstrap dell'applicazione](../application/bootstrap.md)

### Macchina a stati del Lifecycle {#lifecycle-state-machine}

Guida le transizioni tra gli stati (`created → starting → started → stopping → stopped`) ed esegue gli hook in **ordine di dipendenza** a ogni transizione. Gestisce timeout, regole di parallelismo e la garanzia di hard-exit.

Stati. La proprietà pubblica `app.state` riporta l'enum **`ApplicationState`** — sei valori che rappresentano l'asse macroscopico lungo cui transita il kernel:

| `ApplicationState` | Significato                                                               |
| ------------------ | ------------------------------------------------------------------------- |
| `created`          | Container costruito, nessun hook ancora eseguito                          |
| `starting`         | Sequenza di avvio in corso (hook `onStart` + avvio dei moduli)            |
| `started`          | Avvio completato; le superfici dei servizi sono attive                    |
| `stopping`         | Sequenza di arresto in corso (ordine inverso delle dipendenze)            |
| `stopped`          | Arresto completato                                                        |
| `failed`           | Una fase ha sollevato un'eccezione; l'applicazione è in stato compromesso |

Un enum distinto e più granulare, **`LifecycleState`** (`created`, `initializing`, `initialized`, `starting`, `running`, `stopping`, `stopped`, `shuttingDown`, `error`), viene esposto tramite `getProcessMetrics().state` a fini diagnostici. Non confondere i due: `app.state` è di tipo `ApplicationState`.

→ Riferimento: [Lifecycle](../application/lifecycle.md), [Shutdown](../application/shutdown.md)

### Event Bus {#event-bus}

Trasmette gli eventi del framework (`module:registered`, `config:changed`, `lifecycle:phase`, `shutdown:complete`, ecc.) ai subscriber registrati tramite `app.on(event, handler)`. I nomi degli eventi provengono dall'enum `ApplicationEvent`; consulta [Eventi dell'applicazione](../application/events.md) per l'elenco completo e il payload trasportato da ciascun evento.

→ Riferimento: [Eventi dell'applicazione](../application/events.md)

### Module Registry {#module-registry}

Conosce ogni modulo caricato nell'applicazione. Calcola il grafo delle dipendenze tra i moduli, rileva le importazioni circolari e guida l'inizializzazione ordinata.

Un modulo è un descrittore statico o dinamico:

```typescript
@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

→ Riferimento: [Moduli](../modules-system/defining-modules.md), [Moduli dinamici](../modules-system/dynamic-modules.md)

### Config Store {#config-store}

Una sorgente di configurazione tipizzata, stratificata e ricaricabile a caldo. Più sorgenti vengono unite con semantica deep-merge; per ogni chiave prevale l'ultima sorgente. I validatori vengono applicati per singola sorgente o a livello globale.

→ Riferimento: [Configurazione](../configuration/overview.md)

### Health Aggregator {#health-aggregator}

Aggrega i probe di stato dagli indicatori registrati (database, redis, spazio su disco, personalizzati). Espone un unico `IHealthStatus` (`healthy | degraded | unhealthy`) oltre al dettaglio per singolo indicatore. Utilizzato da `/healthz`, dai load balancer e dall'orchestratore Omnitron.

→ Riferimento: [Health](../application/health.md)

### Shutdown Coordinator {#shutdown-coordinator}

Arresto controllato suddiviso in fasi. I task dichiarano una priorità, un timeout e un flag `critical`; la priorità viene raggruppata in una delle tre fasi (`pre-stop → stop-runtime → dispose`). Se la scadenza di una fase o di un task viene superata, `LifecycleController` interrompe immediatamente lo shutdown sollevando `LifecycleTimeoutError` anziché procedere alle fasi successive, mentre il watchdog globale impone un hard exit.

→ Riferimento: [Shutdown](../application/shutdown.md)

### Process Host {#process-host}

Associa i segnali del sistema operativo (`SIGTERM`, `SIGINT`, `SIGHUP`), configura gli handler per eccezioni non catturate e rejection non gestite, ed espone le metriche di runtime (`uptime`, `memoryUsage`, `cpuUsage`, `pid`). Disattiva il binding dei segnali OS e degli errori fatali con `processHandlers: false` se incorpori Titan in un processo più ampio o in un test harness (`disableGracefulShutdown: true` è un'opzione separata e si limita a saltare la registrazione dei task di shutdown predefiniti).

### Service Exposer {#service-exposer}

Il ponte tra il container DI e Netron. Quando viene risolto un provider marcato con `@Service`, il Service Exposer lo registra presso il `LocalPeer` Netron in esecuzione in modo che i suoi metodi `@Public` diventino invocabili sulla rete.

→ Riferimento: [Servizi Netron](../netron/services.md)

## I due livelli RPC {#the-two-rpc-layers}

Netron dispone di due livelli di middleware facili da confondere:

- **DI middleware** — avvolge la **risoluzione del container**. Viene eseguito al momento della costruzione. È utilizzato per aspetti trasversali del grafo degli oggetti (logging dell'istanziazione, retry in caso di errore di costruzione, caching delle istanze risolte).
- **RPC middleware** — avvolge le **chiamate Netron**. Viene eseguito a ogni chiamata. È utilizzato per aspetti trasversali di rete (autenticazione, rate limiting, tracing, adattamenti della serializzazione).

Sono indipendenti tra loro. Un'applicazione tipica non ne utilizza nessuno, ne usa uno solo oppure entrambi a seconda delle proprie esigenze.

→ Riferimento: [DI Middleware](../di/middleware.md), [RPC Middleware](../netron/middleware.md)

## Cosa risiede dove {#what-lives-where}

| Aspetto                             | Subpath                                   |
| ----------------------------------- | ----------------------------------------- |
| Applicazione e hook del ciclo di vita (`OnInit`, `OnStart`, `OnStop`, `OnDestroy`) | `@omnitron-dev/titan/application` |
| Shutdown a fasi e gating del lavoro preparato (`LifecycleController`, `LifecycleTimeoutError`, `bucketOf`, `PreparedWork`) | `@omnitron-dev/titan/lifecycle` |
| Interfacce core condivise (`ILifecycle`, `IApplication`, `IApplicationOptions`) | `@omnitron-dev/titan/types` |
| Container DI (Nexus)                | `@omnitron-dev/titan/nexus`               |
| Decoratori                          | `@omnitron-dev/titan/decorators`          |
| Validazione                         | `@omnitron-dev/titan/validation`          |
| Errori                              | `@omnitron-dev/titan/errors`              |
| Netron RPC                          | `@omnitron-dev/titan/netron`              |
| Trasporti (subpath sotto netron)    | `…/netron/transport/{http,websocket,tcp,unix}` |
| Autenticazione (subpath sotto netron) | `…/netron/auth`                         |
| Multi-backend                       | `…/netron/multi-backend`                  |
| Modulo Config                       | `@omnitron-dev/titan/module/config`       |
| Modulo Logger                       | `@omnitron-dev/titan/module/logger`       |
| Modulo RLS e guard                  | `@omnitron-dev/titan/module/rls`          |
| Diagnostica                         | `@omnitron-dev/titan/diagnostics`         |
| Tracing                             | `@omnitron-dev/titan/tracing`             |
| Resilienza e utility di runtime     | `@omnitron-dev/titan/utils`               |

Questi subpath sono stabili. La root (senza subpath) riesporta una superficie volutamente ridotta — i decoratori DI, `Application`, `startApp`/`createApp`, i token — e **non** il resto. `@Public`, `@Validate`, `@Timeout`, `@RateLimit` e `@Cache` sono tra i diciotto decoratori disponibili esclusivamente da `@omnitron-dev/titan/decorators`; `OnStart`/`OnStop` provengono da `@omnitron-dev/titan/application`. Attingi prima al subpath: è lì che risiede effettivamente il simbolo, e mantiene il bundle più snello.

## Confini tra i sottosistemi {#boundaries-between-subsystems}

I confini non sono semplici diagrammi architetturali: sono regole concrete fatte rispettare dal framework:

- **Il kernel Application non possiede mai lo stato di business.** Possiede i metadati relativi a moduli, provider e lifecycle. Lo stato di business risiede nei tuoi servizi, gestiti dal container.
- **Il container non sa nulla di Netron.** I servizi marcati con `@Service` vengono anche registrati presso Netron, ma il container li tratta come normali provider.
- **Netron non sa nulla della tua logica di business.** Smista le chiamate ai metodi. I metodi sono scritti in puro TypeScript e non sono consapevoli di essere invocati in rete.
- **I moduli non si chiamano mai direttamente tra loro.** I moduli importano ed esportano *provider*. Sono i provider a essere iniettati. Un'istanza di modulo è un descrittore passivo, non un oggetto indirizzabile.

Questi confini sono il motivo per cui Titan si presta a essere testato in modo pulito: puoi sostituire qualsiasi sottosistema in isolamento. Puoi effettuare il mock del container, avviare l'applicazione senza Netron oppure collegare un trasporto fittizio per test end-to-end senza socket.
