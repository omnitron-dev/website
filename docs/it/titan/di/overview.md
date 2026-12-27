---
sidebar_position: 1
id: "it/titan/di/overview"
slug: "/it/docs/titan/di/overview"
title: "Iniezione delle dipendenze"
description: "Nexus — il container IoC che gestisce ogni oggetto controllato da Titan."
locale: "it"
canonicalId: "titan/di/overview"
canonicalSha256: "6b9b3f56e80d89dc"
---

# Iniezione delle dipendenze {#dependency-injection}

Il container DI è l'unica fonte di verità per ogni oggetto in
un'applicazione Titan. Si chiama **Nexus** ed è distribuito nel
subpath `@omnitron-dev/titan/nexus`.

```typescript
import { Container, createContainer } from '@omnitron-dev/titan/nexus';
```

Questa pagina funge da punto di ingresso. I dettagli operativi si trovano nei riferimenti delle singole pagine.

## Cosa fa un container DI {#what-a-di-container-does}

Svolge tre compiti:

1. **Registrazione** — comunichi al container "questo token corrisponde
   a questo provider".
2. **Risoluzione** — richiedi un token al container; quest'ultimo
   costruisce (o restituisce l'istanza in cache di) ciò che indica il provider.
3. **Ciclo di vita** — il container decide quando un'istanza costruita
   viene riutilizzata, associata a uno scope o rilasciata.

In un'applicazione Titan non chiamerai quasi mai `container.resolve`
direttamente. Dichiari una classe con dipendenze nel costruttore; il
container analizza la firma del costruttore, risolve ciascuna
dipendenza e le inietta.

```typescript
@Service({ name: 'users' })
export class UsersService {
  // The container resolves Database and LoggerService from the
  // module's import graph and injects them here.
  constructor(
    private readonly db:     Database,
    private readonly logger: LoggerService,
  ) {}
}
```

## Cosa offre Nexus oltre a un container DI di base {#what-nexus-brings-beyond-a-basic-di-container}

```mermaid
flowchart LR
  subgraph Core
    Reg[Registration]
    Res[Resolution]
    Sc[Scoping]
    Lc[Lifecycle]
  end
  subgraph Advanced
    Mt[Multi-tokens]
    Cx[Contextual injection]
    Mw[DI middleware pipeline]
    Ld[Lazy / Async / Conditional]
  end
  subgraph Diagnostics
    Dt[Dependency-graph export]
    Lc2[Lifecycle observers]
  end
  Core --> Advanced
  Advanced --> Diagnostics
```

> I moduli sperimentali Service Mesh, Distributed Tracing e il debugger
> DevTools sono stati rimossi (`NEXUS_FEATURES.SERVICE_MESH`,
> `DISTRIBUTED_TRACING` e `DEVTOOLS` sono tutti `false`). L'esportazione
> del grafo delle dipendenze e gli observer del ciclo di vita rimangono
> come strumenti diagnostici stabili — vedi [DevTools](./devtools.md).

- **Multi-token** — un singolo token può contenere più provider
  (`createMultiToken<T[]>('Validators')`).
- **Iniezione contestuale** — `ContextManager` + strategie
  (`RoleBasedStrategy`, `EnvironmentStrategy`, `FeatureFlagStrategy`,
  `TenantStrategy`) risolvono provider diversi per richiesta /
  tenant / feature flag.
- **Middleware DI** — `RetryMiddleware`, `CachingMiddleware`,
  `LoggingMiddleware`, `RateLimitMiddleware`,
  `CircuitBreakerMiddleware`, `ValidationMiddleware`,
  `TransactionMiddleware` avvolgono il processo di risoluzione stesso.
- **Multipiattaforma** — Node, Bun, Deno, browser. Rilevamento del runtime
  tramite `Runtime`, `detectRuntime()`, `isBun()`, `isNode()`, `isDeno()`,
  `isBrowser()`.
- **Hook del ciclo di vita** — `LifecycleManager`, `LifecycleEvent`,
  `LifecycleObserver`, oltre agli observer integrati (`AuditObserver`,
  `MemoryObserver`, `PerformanceObserver`).

Non devi imparare un nuovo modello mentale — Nexus è "la DI come già
la conosci" — ma le pagine di approfondimento coprono le funzionalità
che vanno oltre le basi.

## Un esempio completo {#a-complete-example}

```typescript
import {
  Container,
  createContainer,
  createToken,
  Scope,
} from '@omnitron-dev/titan/nexus';

interface ILogger {
  info(message: string): void;
}

const LOGGER = createToken<ILogger>('Logger');

class ConsoleLogger implements ILogger {
  info(message: string) { console.log(message); }
}

class UsersService {
  constructor(private readonly logger: ILogger) {}
  list() { this.logger.info('listing users'); return []; }
}

const container = createContainer();

container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
});

container.register(UsersService, {
  useClass: UsersService,
  inject:   [LOGGER],
  scope:    Scope.Singleton,
});

const users = container.resolve(UsersService);
users.list();
```

In un'applicazione Titan non scrivi chiamate a `container.register` —
`@Module`, `@Service` e `@Injectable` si traducono dietro le quinte
nelle stesse registrazioni.

## Cosa garantisce il container {#what-the-container-guarantees}

| Garanzia                                      | Spiegazione                                                    |
| --------------------------------------------- | -------------------------------------------------------------- |
| **Risoluzione topologica**                    | Le dipendenze vengono costruite prima dei componenti dipendenti |
| **Rilevamento dei cicli**                     | Lancia `CircularDependencyError` al momento della risoluzione  |
| **Correttezza dello scope**                   | Un `Singleton` restituisce sempre la stessa istanza            |
| **Rilascio**                                  | `container.dispose()` esegue il teardown del ciclo di vita     |
| **Type safety**                               | I token sono tipizzati; `resolve(LOGGER)` restituisce `ILogger` |
| **Risoluzione asincrona**                     | `resolveAsync<T>(token)` per provider asincroni                |

## Tipi di errore esposti {#error-types-exposed}

La gerarchia degli errori di Nexus (`NexusError` → sottoclassi specializzate):

| Classe di errore                  | Quando                                            |
| --------------------------------- | ------------------------------------------------- |
| `RegistrationError`               | Registrazione del provider non valida             |
| `ResolutionError`                 | Errore generico di risoluzione                    |
| `DependencyNotFoundError`         | Provider per il token non registrato              |
| `CircularDependencyError`         | Rilevato un ciclo nei costruttori                 |
| `ScopeMismatchError`              | Scope più ristretto catturato in uno scope più ampio |
| `NotInjectableError`              | Classe priva del decoratore `@Injectable`         |
| `DuplicateRegistrationError`      | Due provider per lo stesso token singolo          |
| `InvalidProviderError`            | Definizione del provider non valida               |
| `InitializationError`             | La costruzione del provider ha lanciato un'eccezione |
| `AsyncResolutionError`            | `resolve()` sincrono su un provider asincrono     |
| `ContainerDisposedError`          | Risoluzione dopo il rilascio                      |
| `DisposalError`                   | Errore durante il teardown                        |
| `NexusAggregateError`             | Errori multipli raggruppati (es. rilascio parallelo) |
| `ModuleError`                     | Errore di configurazione a livello di modulo      |

## Approfondimenti {#read-the-deep-pages}

| Argomento                                         | Quando leggerlo                                           |
| ------------------------------------------------- | --------------------------------------------------------- |
| [Provider](./providers.md)                        | I tipi di provider e quando usare ciascuno                |
| [Scope](./scopes.md)                              | Transient / Singleton / Scoped / Request                  |
| [Token](./tokens.md)                              | Token di classe, simbolo, multi, lazy, async, opzionali   |
| [Multi-iniezione](./multi-injection.md)           | Pattern per plugin, catene di middleware                  |
| [Iniezione contestuale](./contextual-injection.md) | Per richiesta / per tenant / per ambiente                |
| [Middleware](./middleware.md)                     | Avvolgere il processo di risoluzione stesso               |
| [Dipendenze circolari](./circular-dependencies.md) | Diagnosticare e risolvere i cicli                        |
| [DevTools](./devtools.md)                         | Ispezionare il container a runtime                        |
