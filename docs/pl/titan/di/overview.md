---
sidebar_position: 1
id: "pl/titan/di/overview"
slug: "/pl/docs/titan/di/overview"
title: "Wstrzykiwanie zależności"
description: "Nexus — kontener IoC będący właścicielem każdego obiektu zarządzanego przez Titan."
locale: "pl"
canonicalId: "titan/di/overview"
canonicalSha256: "6b9b3f56e80d89dc"
---

# Wstrzykiwanie zależności {#dependency-injection}

Kontener DI stanowi pojedyncze źródło prawdy dla każdego obiektu w aplikacji
Titan. Nosi nazwę **Nexus** i jest dostarczany w podścieżce
`@omnitron-dev/titan/nexus`.

```typescript
import { Container, createContainer } from '@omnitron-dev/titan/nexus';
```

Ta strona stanowi punkt wyjścia. Szczegóły działania opisano na stronach poświęconych poszczególnym mechanizmom.

## Za co odpowiada kontener DI {#what-a-di-container-does}

Trzy zadania:

1. **Rejestracja** — informujesz kontener: „ten token mapuje na
   tego dostawcę”.
2. **Rozwiązywanie zależności** — prosisz kontener o token; kontener tworzy
   (lub zwraca zapisaną w pamięci podręcznej instancję) to, co wskazuje dostawca.
3. **Czas życia** — kontener decyduje, kiedy utworzona instancja
   jest ponownie używana, ograniczona do zakresu lub zwalniana.

W aplikacji Titan niemal nigdy nie wywołujesz `container.resolve` samodzielnie.
Deklarujesz klasę z zależnościami w konstruktorze; kontener
przechodzi po sygnaturze konstruktora, rozwiązuje każdą zależność i
je wstrzykuje.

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

## Co Nexus oferuje ponad podstawowy kontener DI {#what-nexus-brings-beyond-a-basic-di-container}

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

> Eksperymentalne moduły Service Mesh, Distributed Tracing oraz debuggera
> DevTools zostały usunięte (`NEXUS_FEATURES.SERVICE_MESH`,
> `DISTRIBUTED_TRACING` i `DEVTOOLS` mają wartość `false`). Eksport
> grafu zależności oraz obserwatory cyklu życia pozostały jako stabilne
> narzędzia diagnostyczne — zobacz [DevTools](./devtools.md).

- **Multi-tokeny** — pojedynczy token może przechowywać wielu dostawców
  (`createMultiToken<T[]>('Validators')`).
- **Wstrzykiwanie kontekstowe** — `ContextManager` + strategie
  (`RoleBasedStrategy`, `EnvironmentStrategy`, `FeatureFlagStrategy`,
  `TenantStrategy`) rozwiązują różnych dostawców w zależności od żądania /
  tenanta / flagi funkcji.
- **Middleware DI** — `RetryMiddleware`, `CachingMiddleware`,
  `LoggingMiddleware`, `RateLimitMiddleware`,
  `CircuitBreakerMiddleware`, `ValidationMiddleware`,
  `TransactionMiddleware` opakowują sam proces rozwiązywania zależności.
- **Wieloplatformowość** — Node, Bun, Deno, przeglądarka. Wykrywanie środowiska uruchomieniowego
  za pomocą `Runtime`, `detectRuntime()`, `isBun()`, `isNode()`, `isDeno()`,
  `isBrowser()`.
- **Haki cyklu życia** — `LifecycleManager`, `LifecycleEvent`,
  `LifecycleObserver` oraz wbudowane obserwatory (`AuditObserver`,
  `MemoryObserver`, `PerformanceObserver`).

Nie musisz uczyć się nowego modelu mentalnego — Nexus to „DI, jakie
już znasz” — natomiast bardziej szczegółowe strony omawiają mechanizmy wykraczające poza
podstawy.

## Kompletny przykład {#a-complete-example}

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

W aplikacji Titan nie piszesz wywołań `container.register` —
`@Module`, `@Service` i `@Injectable` pod spodem przekładają się na te same
rejestracje.

## Co gwarantuje kontener {#what-the-container-guarantees}

| Gwarancja                                     | Wyjaśnienie                                                    |
| --------------------------------------------- | -------------------------------------------------------------- |
| **Rozwiązywanie topologiczne**                | Zależności są tworzone przed obiektami od nich zależnymi       |
| **Wykrywanie cykli**                          | Rzuca `CircularDependencyError` w momencie rozwiązywania       |
| **Poprawność zakresów**                       | `Singleton` za każdym razem zwraca tę samą instancję            |
| **Zwalnianie zasobów**                        | `container.dispose()` uruchamia procedurę zamykania cyklu życia |
| **Bezpieczeństwo typów**                      | Tokeny są typowane; `resolve(LOGGER)` zwraca `ILogger`         |
| **Asynchroniczne rozwiązywanie**              | `resolveAsync<T>(token)` dla dostawców asynchronicznych        |

## Udostępniane typy błędów {#error-types-exposed}

Hierarchia błędów Nexus (`NexusError` → wyspecjalizowane podklasy):

| Klasa błędu                       | Kiedy występuje                                   |
| --------------------------------- | ------------------------------------------------- |
| `RegistrationError`               | Nieprawidłowa rejestracja dostawcy                |
| `ResolutionError`                 | Ogólny błąd rozwiązywania zależności              |
| `DependencyNotFoundError`         | Nie zarejestrowano dostawcy dla tokenu            |
| `CircularDependencyError`         | Wykryto cykl w konstruktorach                     |
| `ScopeMismatchError`              | Węższy zakres przechwycony w szerszym zakresie    |
| `NotInjectableError`              | Klasa nie ma dekoratora `@Injectable`             |
| `DuplicateRegistrationError`      | Dwóch dostawców dla tego samego pojedynczego tokenu |
| `InvalidProviderError`            | Nieprawidłowo sformułowana definicja dostawcy     |
| `InitializationError`             | Konstruktor dostawcy rzucił wyjątek               |
| `AsyncResolutionError`            | Synchroniczne `resolve()` dla dostawcy asynchronicznego |
| `ContainerDisposedError`          | Rozwiązywanie po wywołaniu dispose                |
| `DisposalError`                   | Błąd podczas zwalniania zasobów                   |
| `NexusAggregateError`             | Wiele błędów zebranych razem (np. równoległe zwalnianie) |
| `ModuleError`                     | Błąd konfiguracji na poziomie modułu              |

## Szczegółowe strony dokumentacji {#read-the-deep-pages}

| Temat                                         | Kiedy przeczytać                                          |
| --------------------------------------------- | --------------------------------------------------------- |
| [Dostawcy](./providers.md)                    | Typy dostawców i kiedy używać każdego z nich              |
| [Zakresy](./scopes.md)                        | Transient / Singleton / Scoped / Request                  |
| [Tokeny](./tokens.md)                         | Tokeny klasowe, symbolowe, multi-, lazy, async, opcjonalne |
| [Wstrzykiwanie wielokrotne](./multi-injection.md) | Wzorce wtyczek, łańcuchy middleware                   |
| [Wstrzykiwanie kontekstowe](./contextual-injection.md) | Per żądanie / per tenant / per środowisko         |
| [Middleware](./middleware.md)                 | Opakowywanie samego procesu rozwiązywania zależności      |
| [Zależności cykliczne](./circular-dependencies.md) | Diagnozowanie i usuwanie cykli                       |
| [DevTools](./devtools.md)                     | Inspekcja kontenera w czasie wykonywania                  |
