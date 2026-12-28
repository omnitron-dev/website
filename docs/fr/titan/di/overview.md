---
sidebar_position: 1
id: "fr/titan/di/overview"
slug: "/fr/docs/titan/di/overview"
title: "Injection de dépendances"
description: "Nexus — le conteneur IoC qui détient chaque objet géré par Titan."
locale: "fr"
canonicalId: "titan/di/overview"
canonicalSha256: "d4c36f631f53f358"
---

# Injection de dépendances {#dependency-injection}

Le conteneur d'injection de dépendances (DI) est la source de vérité unique pour chaque objet d'une application Titan. Il se nomme **Nexus** et est fourni dans le sous-chemin `@omnitron-dev/titan/nexus`.

```typescript
import { Container, createContainer } from '@omnitron-dev/titan/nexus';
```

Cette page constitue le point d'entrée. Les mécanismes détaillés figurent dans les pages de référence dédiées.

## Ce que fait un conteneur DI {#what-a-di-container-does}

Trois responsabilités :

1. **Enregistrement** — vous indiquez au conteneur « ce jeton correspond à ce fournisseur ».
2. **Résolution** — vous demandez un jeton au conteneur ; il construit (ou renvoie l'instance mise en cache de) ce que spécifie le fournisseur.
3. **Durée de vie** — le conteneur décide quand une instance construite est réutilisée, limitée à une portée ou libérée.

Dans une application Titan, vous n'appelez presque jamais `container.resolve` vous-même. Vous déclarez une classe avec des dépendances dans son constructeur ; le conteneur parcourt la signature du constructeur, résout chaque dépendance et les injecte.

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

## Ce que Nexus apporte au-delà d'un conteneur DI basique {#what-nexus-brings-beyond-a-basic-di-container}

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

> Les modules expérimentaux Service Mesh, Distributed Tracing et le débogueur DevTools ont été supprimés (`NEXUS_FEATURES.SERVICE_MESH`, `DISTRIBUTED_TRACING` et `DEVTOOLS` valent tous `false`). L'export du graphe de dépendances et les observateurs de cycle de vie subsistent en tant qu'outils de diagnostic stables — voir [DevTools](./devtools.md).

- **Multi-jetons** — un seul jeton peut contenir plusieurs fournisseurs (`createMultiToken<T>('Validators')`, résolus via `resolveAll` ou `@InjectAll`).
- **Injection contextuelle** — `ContextManager` + stratégies (`RoleBasedStrategy`, `EnvironmentStrategy`, `FeatureFlagStrategy`, `TenantStrategy`) résolvent différents fournisseurs par requête, locataire (tenant) ou indicateur de fonctionnalité (feature flag).
- **Middlewares DI** — `RetryMiddleware`, `CachingMiddleware`, `LoggingMiddleware`, `RateLimitMiddleware`, `CircuitBreakerMiddleware`, `ValidationMiddleware`, `TransactionMiddleware` enveloppent la résolution elle-même.
- **Multiplateforme** — Node, Bun, Deno, navigateur. Détection de l'environnement d'exécution via `Runtime`, `detectRuntime()`, `isBun()`, `isNode()`, `isDeno()`, `isBrowser()`.
- **Hooks de cycle de vie** — `LifecycleManager`, `LifecycleEvent`, `LifecycleObserver`, ainsi que des observateurs intégrés (`AuditObserver`, `MemoryObserver`, `PerformanceObserver`).

Vous n'avez pas besoin d'assimiler un nouveau modèle mental — Nexus offre « l'injection de dépendances telle que vous la connaissez déjà » — mais les pages approfondies couvrent les fonctionnalités qui dépassent les bases.

## Un exemple complet {#a-complete-example}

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

Dans une application Titan, vous n'écrivez pas d'appels à `container.register` — `@Module`, `@Service` et `@Injectable` se traduisent en coulisses par les mêmes enregistrements.

## Ce que garantit le conteneur {#what-the-container-guarantees}

| Garantie                                      | Explication                                                            |
| --------------------------------------------- | ---------------------------------------------------------------------- |
| **Résolution topologique**                    | Les dépendances sont construites avant les éléments qui en dépendent   |
| **Détection de cycles**                       | Lève `CircularDependencyError` au moment de la résolution              |
| **Exactitude de la portée**                   | Un `Singleton` renvoie la même instance à chaque fois                  |
| **Libération des ressources**                 | `container.dispose()` exécute le nettoyage du cycle de vie             |
| **Sûreté du typage**                          | Les jetons sont typés ; `resolve(LOGGER)` renvoie `ILogger`            |
| **Résolution asynchrone**                     | `resolveAsync<T>(token)` pour les fournisseurs asynchrones             |

## Types d'erreurs exposés {#error-types-exposed}

La hiérarchie d'erreurs de Nexus (`NexusError` → sous-classes spécialisées) :

| Classe d'erreur                   | Quand                                                      |
| --------------------------------- | ---------------------------------------------------------- |
| `RegistrationError`               | Enregistrement de fournisseur invalide                     |
| `ResolutionError`                 | Échec générique de résolution                              |
| `DependencyNotFoundError`         | Fournisseur du jeton non enregistré                        |
| `CircularDependencyError`         | Cycle détecté dans le constructeur                         |
| `ScopeMismatchError`              | Portée plus restreinte capturée dans une portée plus large |
| `NotInjectableError`              | Classe dépourvue du décorateur `@Injectable`               |
| `DuplicateRegistrationError`      | Deux fournisseurs pour le même jeton unique                |
| `InvalidProviderError`            | Définition de fournisseur malformée                        |
| `InitializationError`             | La construction du fournisseur a levé une exception        |
| `AsyncResolutionError`            | Appel synchrone `resolve()` sur un fournisseur asynchrone  |
| `ContainerDisposedError`          | Résolution après libération du conteneur (`dispose`)       |
| `DisposalError`                   | Erreur lors du nettoyage des ressources                    |
| `NexusAggregateError`             | Erreurs multiples regroupées (par ex. libération parallèle)|
| `ModuleError`                     | Erreur de configuration au niveau du module                |

## Consulter les pages approfondies {#read-the-deep-pages}

| Sujet                                         | Quand la consulter                                        |
| --------------------------------------------- | --------------------------------------------------------- |
| [Fournisseurs](./providers.md)                | Les types de fournisseurs et quand utiliser chacun d'eux  |
| [Portées](./scopes.md)                        | Transient / Singleton / Scoped / Request                  |
| [Jetons](./tokens.md)                         | Jetons de classe, symbol, multi, lazy, async, optionnels  |
| [Multi-injection](./multi-injection.md)       | Patrons de plugins, chaînes de middlewares                |
| [Injection contextuelle](./contextual-injection.md) | Par requête / par locataire / par environnement     |
| [Middlewares](./middleware.md)                | Envelopper la résolution elle-même                        |
| [Dépendances circulaires](./circular-dependencies.md) | Diagnostiquer et corriger les cycles              |
| [DevTools](./devtools.md)                     | Inspecter le conteneur à l'exécution                      |
