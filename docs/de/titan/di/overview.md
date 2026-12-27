---
sidebar_position: 1
id: "de/titan/di/overview"
slug: "/de/docs/titan/di/overview"
title: "Dependency Injection (Abhängigkeitsinjektion)"
description: "Nexus — der IoC-Container, der jedes von Titan verwaltete Objekt besitzt."
locale: "de"
canonicalId: "titan/di/overview"
canonicalSha256: "6b9b3f56e80d89dc"
---

# Dependency Injection (Abhängigkeitsinjektion) {#dependency-injection}

Der DI-Container ist die Single Source of Truth für jedes Objekt in einer
Titan-Anwendung. Er heißt **Nexus** und wird im Subpfad
`@omnitron-dev/titan/nexus` ausgeliefert.

```typescript
import { Container, createContainer } from '@omnitron-dev/titan/nexus';
```

Diese Seite dient als Einstiegspunkt. Die Details finden Sie in den Referenzen der jeweiligen Unterseiten.

## Was ein DI-Container leistet {#what-a-di-container-does}

Drei Aufgaben:

1. **Registrierung** — Sie teilen dem Container mit: „Dieses Token verweist auf
   diesen Provider.“
2. **Auflösung (Resolution)** — Sie fragen den Container nach einem Token; er erstellt
   (oder gibt die zwischengespeicherte Instanz zurück von) das, was der Provider vorgibt.
3. **Lebensdauer (Lifetime)** — Der Container entscheidet, wann eine erstellte Instanz
   wiederverwendet, an einen Scope gebunden oder verworfen (disposed) wird.

In einer Titan-Anwendung rufen Sie `container.resolve` fast nie selbst auf.
Sie deklarieren eine Klasse mit Konstruktor-Abhängigkeiten; der Container
durchläuft die Konstruktorsignatur, löst jede Abhängigkeit auf und
injiziert sie.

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

## Was Nexus über einen einfachen DI-Container hinaus bietet {#what-nexus-brings-beyond-a-basic-di-container}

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

> Die experimentellen Module für Service Mesh, Distributed Tracing und
> DevTools-Debugger wurden entfernt (`NEXUS_FEATURES.SERVICE_MESH`,
> `DISTRIBUTED_TRACING` und `DEVTOOLS` sind alle `false`). Der
> Export des Abhängigkeitsgraphen und die Lifecycle-Observer bleiben als stabile
> Diagnosewerkzeuge erhalten — siehe [DevTools](./devtools.md).

- **Multi-Tokens** — Ein einzelnes Token kann mehrere Provider halten
  (`createMultiToken<T[]>('Validators')`).
- **Kontextuelle Injection** — `ContextManager` + Strategien
  (`RoleBasedStrategy`, `EnvironmentStrategy`, `FeatureFlagStrategy`,
  `TenantStrategy`) lösen je nach Request / Tenant / Feature-Flag
  unterschiedliche Provider auf.
- **DI-Middleware** — `RetryMiddleware`, `CachingMiddleware`,
  `LoggingMiddleware`, `RateLimitMiddleware`,
  `CircuitBreakerMiddleware`, `ValidationMiddleware` und
  `TransactionMiddleware` umschließen die Auflösung selbst.
- **Plattformübergreifend** — Node, Bun, Deno, Browser. Runtime-Erkennung
  über `Runtime`, `detectRuntime()`, `isBun()`, `isNode()`, `isDeno()`,
  `isBrowser()`.
- **Lifecycle-Hooks** — `LifecycleManager`, `LifecycleEvent`,
  `LifecycleObserver` sowie integrierte Observer (`AuditObserver`,
  `MemoryObserver`, `PerformanceObserver`).

Sie müssen kein neues mentales Modell erlernen — Nexus ist „DI, wie Sie
es bereits kennen“ —, aber die weiterführenden Seiten behandeln die Teile,
die über die Grundlagen hinausgehen.

## Ein vollständiges Beispiel {#a-complete-example}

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

In einer Titan-Anwendung schreiben Sie keine `container.register`-Aufrufe —
`@Module`, `@Service` und `@Injectable` werden im Hintergrund in dieselben
Registrierungen übersetzt.

## Was der Container garantiert {#what-the-container-guarantees}

| Garantie                                      | Erläuterung                                                    |
| --------------------------------------------- | -------------------------------------------------------------- |
| **Topologische Auflösung**                    | Abhängigkeiten werden vor den abhängigen Objekten erstellt     |
| **Zykluserkennung**                           | Wirft zur Auflösungszeit `CircularDependencyError`             |
| **Scope-Korrektheit**                         | Ein `Singleton` gibt jedes Mal dieselbe Instanz zurück         |
| **Disposal**                                  | `container.dispose()` führt den Lifecycle-Teardown aus         |
| **Typsicherheit**                             | Tokens sind typisiert; `resolve(LOGGER)` liefert `ILogger`     |
| **Asynchrone Auflösung**                      | `resolveAsync<T>(token)` für asynchrone Provider               |

## Bereitgestellte Fehlertypen {#error-types-exposed}

Die Nexus-Fehlerhierarchie (`NexusError` → spezialisierte Unterklassen):

| Fehlerklasse                      | Wann                                              |
| --------------------------------- | ------------------------------------------------- |
| `RegistrationError`               | Ungültige Provider-Registrierung                  |
| `ResolutionError`                 | Allgemeiner Auflösungsfehler                      |
| `DependencyNotFoundError`         | Provider für Token nicht registriert              |
| `CircularDependencyError`         | Konstruktorzyklus erkannt                         |
| `ScopeMismatchError`              | Engerer Scope in weiterem Scope erfasst           |
| `NotInjectableError`              | Klasse ohne `@Injectable`-Dekorator               |
| `DuplicateRegistrationError`      | Zwei Provider für dasselbe Einzel-Token           |
| `InvalidProviderError`            | Fehlerhafte Provider-Definition                   |
| `InitializationError`             | Fehler bei der Provider-Erstellung                |
| `AsyncResolutionError`            | Synchrones `resolve()` auf asynchronem Provider   |
| `ContainerDisposedError`          | Auflösung nach Dispose                            |
| `DisposalError`                   | Fehler während des Teardowns                      |
| `NexusAggregateError`             | Mehrere Fehler gebündelt (z. B. paralleles Disposal) |
| `ModuleError`                     | Konfigurationsfehler auf Modulebene               |

## Vertiefende Seiten lesen {#read-the-deep-pages}

| Thema                                         | Wann zu lesen                                             |
| --------------------------------------------- | --------------------------------------------------------- |
| [Provider](./providers.md)                    | Die Provider-Typen und wann welcher verwendet wird        |
| [Scopes](./scopes.md)                         | Transient / Singleton / Scoped / Request                  |
| [Tokens](./tokens.md)                         | Class-, Symbol-, Multi-, Lazy-, Async- und optionale Tokens |
| [Multi-Injection](./multi-injection.md)       | Plugin-Patterns, Middleware-Ketten                        |
| [Kontextuelle Injection](./contextual-injection.md) | Pro Request / pro Tenant / pro Environment          |
| [Middleware](./middleware.md)                 | Die Auflösung selbst umschließen                          |
| [Zirkuläre Abhängigkeiten](./circular-dependencies.md) | Zyklen diagnostizieren und beheben               |
| [DevTools](./devtools.md)                     | Den Container zur Runtime inspizieren                     |
