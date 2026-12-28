---
sidebar_position: 1
id: "pl/titan/di/overview"
slug: "/pl/docs/titan/di/overview"
title: "Wstrzykiwanie zależności"
description: "Nexus — kontener IoC będący właścicielem każdego obiektu zarządzanego przez Titan."
locale: "pl"
canonicalId: "titan/di/overview"
canonicalSha256: "d4c36f631f53f358"
---

# Wstrzykiwanie zależności {#dependency-injection}

Kontener DI jest pojedynczym źródłem prawdy dla każdego obiektu w
aplikacji Titan. Nosi nazwę **Nexus** i jest dostarczany w podścieżce
`@omnitron-dev/titan/nexus`.

```typescript
import { Container, createContainer } from '@omnitron-dev/titan/nexus';
```

Ta strona stanowi punkt wyjścia. Szczegółowe mechanizmy opisano w dokumentacji poszczególnych zagadnień.

## Co robi kontener DI {#what-a-di-container-does}

Trzy zadania:

1. **Rejestracja** — mówisz kontenerowi: „ten token mapuje się na tego
   dostawcę”.
2. **Rozwiązywanie** — prosisz kontener o token; konstruuje on (lub
   zwraca zapisaną w pamięci podręcznej instancję) to, co wskazuje
   dostawca.
3. **Cykl życia** — kontener decyduje, kiedy skonstruowana instancja
   jest używana ponownie, ograniczana do zakresu (scoped) lub zwalniana (disposed).

W aplikacji Titan prawie nigdy nie wywołujesz `container.resolve`
bezpośrednio. Deklarujesz klasę z zależnościami w konstruktorze;
kontener analizuje sygnaturę konstruktora, rozwiązuje każdą zależność
i wstrzykuje je.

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

## Co Nexus wnosi ponad podstawowy kontener DI {#what-nexus-brings-beyond-a-basic-di-container}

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

> Eksperymentalne moduły Service Mesh, Distributed Tracing oraz debugera
> DevTools zostały usunięte (`NEXUS_FEATURES.SERVICE_MESH`,
> `DISTRIBUTED_TRACING` i `DEVTOOLS` mają wartość `false`). Eksport
> grafu zależności oraz obserwatorzy cyklu życia pozostają jako
> stabilne narzędzia diagnostyczne — zobacz [DevTools](./devtools.md).

- **Wielotokeny (Multi-tokens)** — pojedynczy token może przechowywać
  wielu dostawców (`createMultiToken<T>('Validators')`, rozwiązywanych
  przez `resolveAll` lub `@InjectAll`).
- **Wstrzykiwanie kontekstowe** — `ContextManager` + strategie
  (`RoleBasedStrategy`, `EnvironmentStrategy`, `FeatureFlagStrategy`,
  `TenantStrategy`) rozwiązują różnych dostawców w zależności od
  żądania / tenanta / flagi funkcji.
- **Middleware DI** — `RetryMiddleware`, `CachingMiddleware`,
  `LoggingMiddleware`, `RateLimitMiddleware`,
  `CircuitBreakerMiddleware`, `ValidationMiddleware`,
  `TransactionMiddleware` opakowują sam proces rozwiązywania.
- **Wieloplatformowość** — Node, Bun, Deno, przeglądarka. Wykrywanie
  środowiska uruchomieniowego przez `Runtime`, `detectRuntime()`,
  `isBun()`, `isNode()`, `isDeno()`, `isBrowser()`.
- **Hooki cyklu życia** — `LifecycleManager`, `LifecycleEvent`,
  `LifecycleObserver` oraz wbudowani obserwatorzy (`AuditObserver`,
  `MemoryObserver`, `PerformanceObserver`).

Nie musisz uczyć się nowego modelu mentalnego — Nexus to „DI takie,
jakie już znasz” — ale bardziej szczegółowe strony omawiają elementy
wykraczające poza podstawy.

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
dekoratory `@Module`, `@Service` i `@Injectable` przekładają się pod
spodem na te same rejestracje.

## Co gwarantuje kontener {#what-the-container-guarantees}

| Gwarancja                                     | Wyjaśnienie                                                    |
| --------------------------------------------- | -------------------------------------------------------------- |
| **Rozwiązywanie topologiczne**                | Zależności są konstruowane przed obiektami zależnymi           |
| **Wykrywanie cykli**                          | Rzuca `CircularDependencyError` w czasie rozwiązywania         |
| **Poprawność zakresów**                       | `Singleton` zwraca za każdym razem tę samą instancję           |
| **Zwalnianie zasobów (Disposal)**             | `container.dispose()` uruchamia zamykanie cyklu życia          |
| **Bezpieczeństwo typów**                      | Tokeny są typowane; `resolve(LOGGER)` zwraca `ILogger`         |
| **Rozwiązywanie asynchroniczne**              | `resolveAsync<T>(token)` dla dostawców asynchronicznych        |

## Udostępniane typy błędów {#error-types-exposed}

Hierarchia błędów Nexus (`NexusError` → wyspecjalizowane podklasy):

| Klasa błędu                       | Kiedy występuje                                   |
| --------------------------------- | ------------------------------------------------- |
| `RegistrationError`               | Nieprawidłowa rejestracja dostawcy                |
| `ResolutionError`                 | Ogólny błąd rozwiązywania                         |
| `DependencyNotFoundError`         | Dostawca dla tokenu nie jest zarejestrowany       |
| `CircularDependencyError`         | Wykryto cykl w konstruktorach                     |
| `ScopeMismatchError`              | Węższy zakres przechwycony w szerszym zakresie    |
| `NotInjectableError`              | Klasa bez dekoratora `@Injectable`                |
| `DuplicateRegistrationError`      | Dwóch dostawców dla tego samego pojedynczego tokenu |
| `InvalidProviderError`            | Nieprawidłowa definicja dostawcy                  |
| `InitializationError`             | Konstrukcja dostawcy rzuciła wyjątek              |
| `AsyncResolutionError`            | Synchroniczne `resolve()` na dostawcy asynchronicznym |
| `ContainerDisposedError`          | Próba rozwiązania po zwolnieniu kontenera         |
| `DisposalError`                   | Błąd podczas zwalniania zasobów                   |
| `NexusAggregateError`             | Wiele błędów zebranych razem (np. równoległe zwalnianie) |
| `ModuleError`                     | Błąd konfiguracji na poziomie modułu              |

## Przeczytaj strony szczegółowe {#read-the-deep-pages}

| Temat                                         | Kiedy przeczytać                                          |
| --------------------------------------------- | --------------------------------------------------------- |
| [Dostawcy](./providers.md)                    | Typy dostawców i kiedy każdego z nich używać              |
| [Zakresy](./scopes.md)                        | Transient / Singleton / Scoped / Request                  |
| [Tokeny](./tokens.md)                         | Tokeny klasowe, symbolowe, wielokrotne, leniwe, asynchroniczne i opcjonalne |
| [Wstrzykiwanie wielokrotne](./multi-injection.md) | Wzorce wtyczek, łańcuchy middleware                   |
| [Wstrzykiwanie kontekstowe](./contextual-injection.md) | Rozwiązywanie per żądanie / per tenant / per środowisko |
| [Middleware](./middleware.md)                 | Opakowywanie samego procesu rozwiązywania                |
| [Zależności cykliczne](./circular-dependencies.md) | Diagnozowanie i naprawianie cykli                    |
| [DevTools](./devtools.md)                     | Inspekcja kontenera w czasie wykonania                    |
