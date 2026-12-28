---
sidebar_position: 1
id: "de/titan/di/overview"
slug: "/de/docs/titan/di/overview"
title: "Abhängigkeitsinjektion"
description: "Nexus – der IoC-Container, der jedes von Titan verwaltete Objekt besitzt."
locale: "de"
canonicalId: "titan/di/overview"
canonicalSha256: "d4c36f631f53f358"
---

# Abhängigkeitsinjektion {#dependency-injection}

Der DI-Container ist die Single Source of Truth für jedes Objekt in einer
Titan-Anwendung. Er heißt **Nexus** und wird über den Unterpfad
`@omnitron-dev/titan/nexus` ausgeliefert.

```typescript
import { Container, createContainer } from '@omnitron-dev/titan/nexus';
```

Diese Seite dient als Einstiegspunkt. Details zur Funktionsweise finden Sie in den jeweiligen Referenzseiten.

## Aufgaben eines DI-Containers {#what-a-di-container-does}

Drei Aufgaben:

1. **Registrierung** — Sie teilen dem Container mit: „Dieses Token verweist auf
   diesen Provider.“
2. **Auflösung** — Sie fordern ein Token beim Container an; dieser erstellt
   (oder liefert die zwischengespeicherte Instanz für) das, was der Provider vorgibt.
3. **Lebensdauer** — der Container entscheidet, wann eine erstellte Instanz
   wiederverwendet, einem Scope zugeordnet oder freigegeben wird.

In einer Titan-App rufen Sie `container.resolve` fast nie selbst auf.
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
> den DevTools-Debugger wurden entfernt (`NEXUS_FEATURES.SERVICE_MESH`,
> `DISTRIBUTED_TRACING` und `DEVTOOLS` sind allesamt `false`). Der
> Export des Abhängigkeitsgraphen sowie die Lifecycle-Observer bleiben
> als stabile Diagnosefunktionen erhalten — siehe [DevTools](./devtools.md).

- **Multi-Tokens** — ein einzelnes Token kann mehrere Provider aufnehmen
  (`createMultiToken<T>('Validators')`, aufgelöst über `resolveAll` oder `@InjectAll`).
- **Kontextuelle Injektion** — `ContextManager` + Strategien
  (`RoleBasedStrategy`, `EnvironmentStrategy`, `FeatureFlagStrategy`,
  `TenantStrategy`) lösen je nach Request / Mandant (Tenant) /
  Feature-Flag unterschiedliche Provider auf.
- **DI-Middleware** — `RetryMiddleware`, `CachingMiddleware`,
  `LoggingMiddleware`, `RateLimitMiddleware`,
  `CircuitBreakerMiddleware`, `ValidationMiddleware`,
  `TransactionMiddleware` umschließen die Auflösung selbst.
- **Plattformübergreifend** — Node, Bun, Deno, Browser. Runtime-Erkennung
  über `Runtime`, `detectRuntime()`, `isBun()`, `isNode()`, `isDeno()`,
  `isBrowser()`.
- **Lifecycle-Hooks** — `LifecycleManager`, `LifecycleEvent`,
  `LifecycleObserver` sowie integrierte Observer (`AuditObserver`,
  `MemoryObserver`, `PerformanceObserver`).

Sie müssen kein neues mentales Modell erlernen — Nexus ist „DI, wie Sie
es bereits kennen“ — aber die weiterführenden Seiten behandeln die Teile,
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

In einer Titan-App schreiben Sie keine `container.register`-Aufrufe —
`@Module`, `@Service` und `@Injectable` werden im Hintergrund in dieselben
Registrierungen übersetzt.

## Garantien des Containers {#what-the-container-guarantees}

| Garantie                                      | Erklärung                                                      |
| --------------------------------------------- | -------------------------------------------------------------- |
| **Topologische Auflösung**                    | Abhängigkeiten werden vor den abhängigen Objekten erstellt     |
| **Zykluserkennung**                           | Wirft zur Auflösungszeit einen `CircularDependencyError`       |
| **Scope-Korrektheit**                         | Ein `Singleton` gibt jedes Mal dieselbe Instanz zurück         |
| **Freigabe (Disposal)**                       | `container.dispose()` führt den Lifecycle-Teardown aus         |
| **Typsicherheit**                             | Tokens sind typisiert; `resolve(LOGGER)` gibt `ILogger` zurück |
| **Asynchrone Auflösung**                      | `resolveAsync<T>(token)` für asynchrone Provider               |

## Bereitgestellte Fehlertypen {#error-types-exposed}

Die Nexus-Fehlerhierarchie (`NexusError` → spezialisierte Unterklassen):

| Fehlerklasse                      | Wann                                                            |
| --------------------------------- | --------------------------------------------------------------- |
| `RegistrationError`               | Ungültige Provider-Registrierung                                |
| `ResolutionError`                 | Allgemeiner Fehler bei der Auflösung                            |
| `DependencyNotFoundError`         | Kein Provider für das Token registriert                         |
| `CircularDependencyError`         | Zyklus im Konstruktor erkannt                                   |
| `ScopeMismatchError`              | Engerer Scope in einem weiter gefassten Scope erfasst           |
| `NotInjectableError`              | Der Klasse fehlt der `@Injectable`-Dekorator                    |
| `DuplicateRegistrationError`      | Zwei Provider für dasselbe Single-Token                         |
| `InvalidProviderError`            | Fehlerhafte Provider-Definition                                 |
| `InitializationError`             | Konstruktion des Providers hat eine Ausnahme ausgelöst          |
| `AsyncResolutionError`            | Synchrones `resolve()` für einen asynchronen Provider           |
| `ContainerDisposedError`          | Auflösung nach der Freigabe (Dispose)                           |
| `DisposalError`                   | Fehler während des Teardowns                                    |
| `NexusAggregateError`             | Mehrere Fehler gebündelt (z. B. bei paralleler Freigabe)        |
| `ModuleError`                     | Konfigurationsfehler auf Modulebene                             |

## Weiterführende Seiten {#read-the-deep-pages}

| Thema                                         | Wann lesen                                                  |
| --------------------------------------------- | ----------------------------------------------------------- |
| [Provider](./providers.md)                    | Die Provider-Typen und wann welcher verwendet wird          |
| [Scopes](./scopes.md)                         | Transient / Singleton / Scoped / Request                    |
| [Tokens](./tokens.md)                         | Klassen-, Symbol-, Multi-, Lazy-, Async- und optionale Tokens |
| [Multi-Injektion](./multi-injection.md)       | Plugin-Muster, Middleware-Ketten                            |
| [Kontextuelle Injektion](./contextual-injection.md) | Pro Request / pro Mandant (Tenant) / pro Umgebung     |
| [Middleware](./middleware.md)                 | Die Auflösung selbst umschließen                            |
| [Zirkuläre Abhängigkeiten](./circular-dependencies.md) | Zyklen diagnostizieren und beheben                 |
| [DevTools](./devtools.md)                     | Den Container zur Laufzeit inspizieren                      |
