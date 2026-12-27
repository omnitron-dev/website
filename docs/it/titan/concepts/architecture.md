---
sidebar_position: 2
id: "it/titan/concepts/architecture"
slug: "/it/docs/titan/concepts/architecture"
title: "Architettura"
description: "Sottosistemi, confini e chi possiede cosa a runtime."
locale: "it"
canonicalId: "titan/concepts/architecture"
canonicalSha256: "bace854d1d59d58c"
---

# Architettura {#architecture}

Titan è un orchestratore costruito su nove sottosistemi mirati. Ogni
sottosistema ha una sola responsabilità, un unico punto di ingresso e un
contratto tipizzato con gli altri. Comprendere questi confini rende il
framework decisamente più semplice su cui ragionare.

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

Ogni blocco nel diagramma è un tipo reale con un'interfaccia pubblica
documentata. Nessuno di essi conosce gli altri se non tramite i
contratti dichiarati in `src/types/`.

## Responsabilità dei sottosistemi {#subsystem-responsibilities}

### Bootstrap (`Application.create`, `.start`, `.stop`) {#bootstrap-applicationcreate-start-stop}

Il livello di bootstrap è l'unico punto di ingresso. Fa tre cose e
nient'altro:

1. Costruisce il **Container** (vedi DI più sotto).
2. Risolve e istanzia il **Registro dei moduli** (vedi Moduli più sotto).
3. Passa il controllo alla macchina a stati del **Ciclo di vita**.

Al termine del bootstrap, l'oggetto `Application` funge da façade:
mantiene i riferimenti agli altri sottosistemi ed espone le loro
funzionalità attraverso una superficie pubblica ridotta (`use`, `resolve`,
`on`, `emit`, `config`).

→ Riferimento: [Bootstrap dell'applicazione](../application/bootstrap.md)

### Macchina a stati del ciclo di vita {#lifecycle-state-machine}

Gestisce le transizioni tra gli stati (`created → starting → started →
stopping → stopped`) ed esegue gli hook in **ordine di dipendenza** a
ogni transizione. Gestisce i timeout, le regole di parallelismo e la
garanzia di terminazione forzata (hard-exit).

Stati. La proprietà pubblica `app.state` restituisce l'enum **`ApplicationState`** —
sei valori, l'asse principale attraverso cui transita il kernel:

| `ApplicationState` | Significato                                                               |
| ------------------ | ------------------------------------------------------------------------- |
| `created`          | Container costruito, nessun hook ancora eseguito                          |
| `starting`         | Sequenza di avvio in corso (hook `onStart` + avvio dei moduli)            |
| `started`          | Avvio completato; le interfacce di servizio sono attive                   |
| `stopping`         | Sequenza di arresto in corso (in ordine inverso di dipendenza)            |
| `stopped`          | Arresto completato                                                        |
| `failed`           | Una fase ha sollevato un'eccezione; l'applicazione è in stato compromesso |

Un enum separato e più granulare, **`LifecycleState`** (`created`,
`initializing`, `initialized`, `starting`, `running`, `stopping`,
`stopped`, `shuttingDown`, `error`), viene esposto tramite
`getProcessMetrics().state` per scopi diagnostici. Non confondere i due:
`app.state` è di tipo `ApplicationState`.

→ Riferimento: [Ciclo di vita](../application/lifecycle.md), [Arresto](../application/shutdown.md)

### Bus degli eventi {#event-bus}

Trasmette gli eventi del framework (`module:registered`, `config:changed`,
`lifecycle:phase`, `shutdown:complete`, ecc.) ai sottoscrittori registrati
tramite `app.on(event, handler)`. I nomi degli eventi provengono dall'enum
`ApplicationEvent`; consulta [Eventi dell'applicazione](../application/events.md)
per l'elenco completo e il payload trasportato da ciascuno.

→ Riferimento: [Eventi dell'applicazione](../application/events.md)

### Registro dei moduli {#module-registry}

Conosce ogni modulo caricato nell'applicazione. Calcola il grafo delle
dipendenze tra i moduli, rileva le importazioni circolari e guida
l'inizializzazione ordinata.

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

### Store di configurazione {#config-store}

Una sorgente di configurazione tipizzata, stratificata e ricaricabile a
caldo. Più sorgenti vengono unite con semantica di deep-merge; per
ciascuna chiave prevale l'ultima sorgente. I validatori vengono applicati
per singola sorgente o globalmente.

→ Riferimento: [Configurazione](../configuration/overview.md)

### Aggregatore dello stato di salute {#health-aggregator}

Aggrega i probe di stato provenienti dagli indicatori registrati (database,
redis, spazio su disco, personalizzati). Espone un singolo `IHealthStatus`
(`healthy | degraded | unhealthy`) oltre ai dettagli per singolo indicatore.
Utilizzato da `/healthz`, dai load balancer e dall'orchestratore Omnitron.

→ Riferimento: [Stato di salute](../application/health.md)

### Coordinatore dello shutdown {#shutdown-coordinator}

Arresto controllato (graceful shutdown) suddiviso in fasi. I task dichiarano
una priorità, un timeout e un flag di criticità; la priorità viene
raggruppata in una delle tre fasi (`pre-stop → stop-runtime → dispose`).
Il coordinatore esegue ogni fase fino al completamento (o al timeout),
quindi passa alla successiva. Terminazione forzata dopo l'ultima fase.

→ Riferimento: [Arresto](../application/shutdown.md)

### Host di processo {#process-host}

Associa i segnali del sistema operativo (`SIGTERM`, `SIGINT`, `SIGHUP`),
configura i gestori per le eccezioni non catturate e le promise rejection
non gestite, ed espone le metriche di runtime (`uptime`, `memoryUsage`,
`cpuUsage`, `pid`). Disattivalo con `disableGracefulShutdown: true` se
incorpori Titan in un processo più ampio.

### Espositore dei servizi {#service-exposer}

Il ponte tra il container DI e Netron. Quando viene risolto un provider
contrassegnato con `@Service`, l'espositore dei servizi lo registra presso
il `LocalPeer` di Netron in esecuzione in modo che i suoi metodi `@Public`
diventino invocabili via rete.

→ Riferimento: [Servizi Netron](../netron/services.md)

## I due livelli RPC {#the-two-rpc-layers}

Netron dispone di due livelli di middleware facili da confondere:

- **Middleware DI** — avvolge la **risoluzione del container**. Viene
  eseguito al momento della costruzione. Utilizzato per aspetti trasversali
  del grafo degli oggetti (logging dell'istanziazione, retry in caso di
  errore di costruzione, caching delle istanze risolte).
- **Middleware RPC** — avvolge le **chiamate Netron**. Viene eseguito
  a ogni chiamata. Utilizzato per aspetti trasversali di rete
  (autenticazione, rate limiting, tracing, modifiche alla serializzazione).

Sono indipendenti. Un'applicazione tipica non usa nessuno dei due, ne usa
uno oppure entrambi a seconda delle proprie esigenze.

→ Riferimento: [Middleware DI](../di/middleware.md), [Middleware RPC](../netron/middleware.md)

## Cosa si trova dove {#what-lives-where}

| Ambito                                | Subpath                                        |
| ------------------------------------- | ---------------------------------------------- |
| Applicazione + ciclo di vita          | `@omnitron-dev/titan/application`              |
| Interfacce del ciclo di vita          | `@omnitron-dev/titan/lifecycle`                |
| Container DI (Nexus)                  | `@omnitron-dev/titan/nexus`                    |
| Decoratori                            | `@omnitron-dev/titan/decorators`               |
| Validazione                           | `@omnitron-dev/titan/validation`               |
| Errori                                | `@omnitron-dev/titan/errors`                   |
| Netron RPC                            | `@omnitron-dev/titan/netron`                   |
| Trasporti (subpath sotto netron)      | `…/netron/transport/{http,websocket,tcp,unix}` |
| Autenticazione (subpath sotto netron) | `…/netron/auth`                                |
| Multi-backend                         | `…/netron/multi-backend`                       |
| Modulo Config                         | `@omnitron-dev/titan/module/config`            |
| Modulo Logger                         | `@omnitron-dev/titan/module/logger`            |
| Tracing                               | `@omnitron-dev/titan/tracing`                  |
| Helper di resilienza                  | `@omnitron-dev/titan/utils`                    |

Questi subpath sono stabili. La root (nessun subpath) riesporta una
superficie volutamente ridotta — i decoratori DI, `Application`,
`startApp`/`createApp`, i token — e **non** il resto. `@Public`,
`@Validate`, `@Timeout`, `@RateLimit` e `@Cache` sono tra i diciotto
decoratori disponibili esclusivamente da `@omnitron-dev/titan/decorators`;
`OnStart`/`OnStop` provengono da `@omnitron-dev/titan/application`. Usa
prima il subpath: è lì che vive effettivamente il simbolo, e mantiene
il bundle più leggero.

## Confini tra i sottosistemi {#boundaries-between-subsystems}

I confini non sono soltanto diagrammi architetturali — sono regole concrete
che il framework fa rispettare:

- **Il kernel di Application non possiede mai lo stato di business.**
  Possiede i metadati relativi a moduli, provider e ciclo di vita. Lo
  stato di business risiede nei tuoi servizi, gestiti dal container.
- **Il container non conosce Netron.** I servizi contrassegnati con
  `@Service` vengono registrati anche su Netron, ma il container li
  tratta come normali provider.
- **Netron non conosce la tua logica di business.** Smista le chiamate
  verso i metodi. I metodi sono scritti in puro TypeScript; non sono
  consapevoli di essere invocati via rete.
- **I moduli non si chiamano mai direttamente tra loro.** I moduli
  importano ed esportano *provider*. I provider sono ciò che viene
  iniettato. L'istanza di un modulo è un descrittore passivo, non un
  oggetto indirizzabile.

Questi confini sono il motivo per cui Titan si testa in modo pulito: puoi
sostituire qualsiasi sottosistema in isolamento. Puoi effettuare il mock
del container. Puoi avviare l'applicazione senza Netron. Puoi collegare
un trasporto fittizio per i test end-to-end senza socket.
