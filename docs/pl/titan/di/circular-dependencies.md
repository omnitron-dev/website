---
sidebar_position: 8
id: "pl/titan/di/circular-dependencies"
slug: "/pl/docs/titan/di/circular-dependencies"
title: "Zależności cykliczne"
description: "Wykrywaj, diagnozuj i przerywaj cykle w grafie DI."
locale: "pl"
canonicalId: "titan/di/circular-dependencies"
canonicalSha256: "4b3ec005aa876c7d"
---

# Zależności cykliczne {#circular-dependencies}

Zależność cykliczna to cykl w grafie konstruktorów: konstruktor A wymaga B, a konstruktor B wymaga A. Kontener nie jest w stanie utworzyć żadnego z nich bez wcześniejszego utworzenia drugiego. Nexus wykrywa taką sytuację i rzuca wyjątek `CircularDependencyError`.

```typescript
import { CircularDependencyError, forwardRef } from '@omnitron-dev/titan/nexus';
```

## Co zobaczysz {#what-you-see}

```
CircularDependencyError: Circular dependency detected: UsersService
  The dependency chain forms a cycle:
  UsersService -> SessionService -> AuthService -> UsersService
```

Komunikat (zbudowany przez formater praktycznych komunikatów błędów w Nexusie) wymienia w kolejności każdy węzeł w cyklu oraz podaje sposoby naprawy — wydzielenie wspólnego serwisu, użycie leniwego wstrzykiwania, przejście na wstrzykiwanie przez właściwość lub użycie `forwardRef()`.

## Dlaczego cykle są problemem {#why-cycles-are-bad}

Poza samym faktem, że „kontener nie może wykonać swojej pracy”:

- **Kolejność tworzenia instancji jest nieokreślona.** Gdyby zarówno A, jak i B można było utworzyć w jakiejś kolejności, kolejność ta przenikałaby do semantyki działania programu w czasie wykonywania. Testy przechodziłyby przy jednej kolejności, a przy innej kończyły się błędem.
- **Refaktoryzacja staje się krucha.** Przeniesienie metody z A do B nagle domyka cykl. Budowanie projektu przestaje działać i nikt nie wie dlaczego.
- **Sygnał ostrzegawczy w architekturze.** Dwa wzajemnie zależne od siebie moduły zazwyczaj współdzielą pojęcie, o którym oba muszą wiedzieć. Wydzielenie go jest niemal zawsze właściwym krokiem.

## Trzy sposoby na przerwanie cyklu {#three-ways-to-break-a-cycle}

### 1. Wydziel wspólne pojęcie {#1-extract-the-shared-concept}

Większość cykli ukrywa trzecie pojęcie, które powinno stanowić osobny moduł.

```typescript
// Before — cycle:
//   UsersService → AuthService
//   AuthService  → UsersService

// After — extract:
class UsersDirectory { /* read-only user lookup */ }

class UsersService { constructor(private dir: UsersDirectory, private auth: AuthService) {} }
class AuthService  { constructor(private dir: UsersDirectory) {} }
// Now AuthService no longer depends on UsersService.
```

To najczystsze rozwiązanie. Tym trzecim pojęciem jest zazwyczaj „katalog” (directory), „rejestr” (registry), „kontekst” (context) lub „rdzeń” (core) danej domeny.

### 2. Odwróć zależność {#2-invert-the-dependency}

Jeśli A i B rzeczywiście potrzebują się nawzajem w czasie wykonywania, zmień strukturę tak, aby zależność w konstruktorze biegła tylko w jednym kierunku:

```typescript
// Before:
class A { constructor(private b: B) {} foo() { this.b.bar(); } }
class B { constructor(private a: A) {} bar() { this.a.foo(); } }

// After: B publishes a callback, A injects nothing from B.
interface BarHandler { bar(): void; }

class A {
  private barHandler?: BarHandler;
  registerBarHandler(h: BarHandler) { this.barHandler = h; }
  foo() { this.barHandler?.bar(); }
}

class B {
  constructor(private a: A) { a.registerBarHandler(this); }
  bar() { /* … */ }
}
```

### 3. Leniwe rozwiązywanie zależności za pomocą `@Lazy` lub `resolveLazy` {#3-lazy-resolution-with-forwardref}

Użyj **dekoratora właściwości** `@Lazy(() => Token)` z pakietu `@omnitron-dev/titan/decorators` (lub `container.resolveLazy(token)`), aby odroczyć rozwiązanie dostawcy (providera) do momentu pierwszego odczytu właściwości:

```typescript
import { Lazy } from '@omnitron-dev/titan/decorators';

class UsersService {
  @Lazy(() => AuthService)
  private auth!: AuthService;
}
```

> **Funkcja `forwardRef()` służy wyłącznie do sekcji `imports` modułu.** W Nexusie `forwardRef(() => OtherModule)` zwraca samą funkcję strzałkową i jest rozwijana wyłącznie przez moduł ładujący wewnątrz `@Module({ imports: [...] })`. Przekazanie `forwardRef(() => AuthService)` do `@Inject(...)` rejestruje funkcję strzałkową jako dosłowny token DI i powoduje błąd `DependencyNotFoundError` w czasie wykonywania. Zamiast tego w przypadku cykli między dostawcami użyj dekoratora `@Lazy(() => AuthService)` na właściwości albo `container.resolveLazy(token)` (w połączeniu z `createLazyToken`).

Stosuj leniwe rozwiązywanie zależności oszczędnie — ukrywa ono powiązania i sprawia, że graf zależności jest trudniejszy do prześledzenia niż w przypadku wydzielenia wspólnego serwisu.

## Cykle między modułami a cykle między dostawcami {#cycles-between-modules-vs-cycles-between-providers}

| Błąd                         | Gdzie                          | Wykrywanie                             |
| ---------------------------- | ------------------------------ | -------------------------------------- |
| Cykl importów modułów        | `@Module({ imports: [...] })`  | Wykrywanie modułów (czas uruchamiania) |
| Cykl konstruktorów dostawców | Sygnatury konstruktorów        | Analiza grafu kontenera                |

Oba błędy są rzucane podczas uruchamiania. Oba wskazują dokładny cykl. Oba mają te same trzy sposoby naprawy.

## Unikanie cykli na etapie projektowania {#avoiding-cycles-in-design}

### Podziel moduły na warstwy {#layer-your-modules}

Uporządkuj moduły w warstwy: podstawową (core — bez zależności domenowych), domenową (domain — zależną od core) oraz warstwę funkcji (feature — zależną od domain). Cykl oznacza naruszenie podziału na warstwy.

| Warstwa | Przykładowe moduły | Kierunek zależności |
| --- | --- | --- |
| Funkcje (Feature) | `BillingModule`, `UsersModule`, `OrdersModule` | Warstwa domenowa i podstawowa |
| Domena (Domain) | `AuthModule` | Warstwa podstawowa |
| Podstawowa (Core) | `LoggerModule`, `ConfigModule`, `DatabaseModule` | Współdzielona infrastruktura |

Niższe warstwy mogą być importowane przez warstwy wyższe, ale nigdy odwrotnie.

### Typy domenowe w osobnym module {#domain-types-in-their-own-module}

Jeśli zarówno `UsersModule`, jak i `OrdersModule` potrzebują typu `User`, umieść ten typ w module `UsersTypesModule` (lub we wspólnym pliku `domain/users.types`, który eksportuje typy bez żadnych dostawców). Oba moduły importują wtedy typy bez tworzenia zależności od implementacji.

## Diagnozowanie cyklu w dużym grafie {#diagnosing-a-cycle-in-a-large-graph}

Gdy ścieżka cyklu jest długa, użyj narzędzia [DevTools](./devtools.md), aby wyrenderować pełny graf kontenera i wizualnie zlokalizować cykl.
