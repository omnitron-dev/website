---
sidebar_position: 8
id: "pl/titan/di/circular-dependencies"
slug: "/pl/docs/titan/di/circular-dependencies"
title: "Zależności cykliczne"
description: "Wykrywaj, diagnozuj i przerywaj cykle w grafie DI."
locale: "pl"
canonicalId: "titan/di/circular-dependencies"
canonicalSha256: "00a038a7791a49a1"
---

# Zależności cykliczne {#circular-dependencies}

Zależność cykliczna to cykl w grafie konstruktorów: konstruktor A
wymaga B, a konstruktor B wymaga A. Kontener nie jest w stanie
utworzyć żadnego z nich bez uprzedniego utworzenia drugiego. Nexus
wykrywa taką sytuację i rzuca wyjątek `CircularDependencyError`.

```typescript
import { CircularDependencyError, forwardRef } from '@omnitron-dev/titan/nexus';
```

## Co zobaczysz {#what-you-see}

```
CircularDependencyError: Circular dependency detected: UsersService
  The dependency chain forms a cycle:
  UsersService -> SessionService -> AuthService -> UsersService
```

Komunikat (zbudowany przez formater błędów Nexusa z sugestiami
naprawy) wymienia w kolejności każdy węzeł cyklu oraz wskazuje
możliwe rozwiązania — wydzielenie współdzielonej usługi, użycie
leniwego wstrzykiwania, przejście na wstrzykiwanie przez właściwość
lub `forwardRef()`.

## Dlaczego cykle są problemem {#why-cycles-are-bad}

Poza tym, że „kontener nie może wykonać swojej pracy”:

- **Kolejność tworzenia jest nieokreślona.** Jeśli zarówno A, jak i B
  dałoby się utworzyć w pewnej kolejności, ta kolejność przenika do
  semantyki działania w czasie wykonywania. Testy przechodzą przy
  jednej kolejności i zawodzą przy innej.
- **Refaktoryzacja staje się krucha.** Przenosisz metodę z A do B
  i cykl nagle się zamyka. Budowanie przestaje działać i nikt nie
  wie dlaczego.
- **Sygnał ostrzegawczy w architekturze.** Dwa moduły zależne od
  siebie nawzajem zazwyczaj korzystają ze wspólnej koncepcji, o
  której oba muszą wiedzieć. Wydzielenie jej jest niemal zawsze
  właściwym krokiem.

## Trzy sposoby na przerwanie cyklu {#three-ways-to-break-a-cycle}

### 1. Wydziel wspólną koncepcję {#1-extract-the-shared-concept}

Większość cykli skrywa trzecią koncepcję, która powinna być osobnym
modułem.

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

To najczystsze rozwiązanie. Trzecia koncepcja to zazwyczaj
„katalog”, „rejestr”, „kontekst” lub „rdzeń” danej domeny.

### 2. Odwróć zależność {#2-invert-the-dependency}

Jeśli A i B rzeczywiście potrzebują się nawzajem w czasie
wykonywania, zmień strukturę tak, aby zależność konstruktora
przebiegała w jedną stronę:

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

### 3. Leniwe rozwiązywanie z `forwardRef` {#3-lazy-resolution-with-forwardref}

`forwardRef` odracza rozwiązanie referencji do pierwszego użycia,
przerywając cykl w momencie konstruowania obiektów:

```typescript
import { forwardRef } from '@omnitron-dev/titan/nexus';
import { Inject } from '@omnitron-dev/titan';

class UsersService {
  constructor(
    @Inject(forwardRef(() => AuthService)) private auth: AuthService,
  ) {}
}
```

Kontener rozwiązuje `AuthService` dopiero przy pierwszym
*odwołaniu* do pola, a nie w trakcie konstruowania `UsersService`.
Stosuj to oszczędnie — ukrywa to powiązania, przez co przyszli
czytelnicy kodu będą mieli trudność z prześledzeniem grafu.

Leniwe tokeny (`createLazyToken`) służą temu samemu celowi przy
użyciu innego API.

## Cykle między modułami a cykle między dostawcami {#cycles-between-modules-vs-cycles-between-providers}

| Błąd                         | Gdzie                          | Wykrywanie                             |
| ---------------------------- | ------------------------------ | -------------------------------------- |
| Cykl importów modułów        | `@Module({ imports: [...] })`  | Wykrywanie modułów (czas uruchamiania) |
| Cykl konstruktorów dostawców | Sygnatury konstruktorów        | Analiza grafu kontenera                |

Oba błędy są rzucane podczas uruchamiania. Oba wskazują pełny cykl.
Oba mają te same trzy sposoby naprawy.

## Unikanie cykli na etapie projektowania {#avoiding-cycles-in-design}

### Podziel moduły na warstwy {#layer-your-modules}

Uporządkuj moduły w warstwy: rdzeniową (core — bez zależności
domenowych), domenową (domain — zależy od core) oraz funkcjonalną
(feature — zależy od domain). Cykl oznacza naruszenie podziału na
warstwy.

| Warstwa | Przykładowe moduły | Kierunek zależności |
| --- | --- | --- |
| Funkcjonalna (Feature) | `BillingModule`, `UsersModule`, `OrdersModule` | Domenowa i rdzeniowa |
| Domenowa (Domain) | `AuthModule` | Rdzeniowa |
| Rdzeniowa (Core) | `LoggerModule`, `ConfigModule`, `DatabaseModule` | Współdzielona infrastruktura |

Niższe warstwy mogą być importowane przez wyższe warstwy, nigdy
odwrotnie.

### Typy domenowe w osobnym module {#domain-types-in-their-own-module}

Jeśli zarówno `UsersModule`, jak i `OrdersModule` potrzebują typu
`User`, umieść ten typ w module `UsersTypesModule` (lub we wspólnym
pliku `domain/users.types`, który eksportuje typy bez żadnych
dostawców). Oba moduły importują typy, nie tworząc zależności od
implementacji.

## Diagnozowanie cyklu w dużym grafie {#diagnosing-a-cycle-in-a-large-graph}

Gdy ścieżka cyklu jest długa, użyj narzędzia [DevTools](./devtools.md),
aby wyrenderować pełny graf kontenera i wizualnie zlokalizować cykl.
