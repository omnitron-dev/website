---
sidebar_position: 2
id: "pl/titan/application/lifecycle"
slug: "/pl/docs/titan/application/lifecycle"
title: "Cykl życia"
description: "OnInit, OnStart, OnStop, OnDestroy — kiedy wywoływany jest każdy z nich, w jakiej kolejności oraz co w nim umieścić."
locale: "pl"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "a667f3c504f9638b"
---

# Cykl życia {#lifecycle}

Dostawcy i moduły uczestniczą w cyklu życia aplikacji za pośrednictwem
odrębnych kontraktów haków:

- **Dostawcy (`@Injectable()` / `@Service()`)** — kontener Nexus DI wywołuje
  `onInit()` / `initialize()` / `@PostConstruct` podczas inicjalizacji oraz
  `onDestroy()` / `dispose()` / `@PreDestroy` podczas zamykania (jeśli dostawca
  definiuje zarówno `dispose()`, jak i `onDestroy()`, **uruchamiana jest wyłącznie metoda `dispose()`**).
  Nexus DI **nie** wywołuje metod `onStart()` ani `onStop()` na dostawcach.
- **Moduły (`@Module` / `IModule`) i `Application`** — Titan wywołuje
  `onRegister(app)`, `onStart(app)` oraz `onStop(app)` na zarejestrowanych klasach `@Module`,
  a także funkcje zwrotne zarejestrowane poprzez `app.onStart()` i `app.onStop()`.

## Cztery haki {#the-four-hooks}

| Interfejs / Hak | Metoda | Właściciel | Kiedy się uruchamia |
| ---------------- | ------ | ----- | ---------- |
| `OnInit` | `onInit()` / `initialize()` | Dostawcy (`@Injectable` / `@Service`) | Po rozwiązaniu zależności dostawcy przez kontener; przed `onStart` modułu |
| `IModule` (`OnStart`) | `onStart(app)` | Klasy `@Module` i `app.onStart()` | Po zachłannym wywołaniu `onInit` dostawców; gdy aplikacja przechodzi w stan działania (`onRegister(app)` uruchamia się wcześniej, podczas rejestracji) |
| `IModule` (`OnStop`) | `onStop(app)` | Klasy `@Module` i `app.onStop()` | Gdy uruchamia się `app.stop()`; **odwrotna** kolejność zależności modułów |
| `OnDestroy` | `onDestroy()` / `dispose()` | Dostawcy (`@Injectable` / `@Service`) | Końcowa faza zwalniania kontenera DI; po `onStop` |

Poniższy diagram przedstawia fazy haków na osi publicznego stanu
`ApplicationState` (`created → starting → started → stopping →
stopped`, oraz `failed`). `onInit` uruchamia się w trakcie przejścia `starting`
(głównie podczas zachłannej inicjalizacji — zobacz [Uruchamianie](./bootstrap.md)):

```mermaid
stateDiagram-v2
  [*] --> Created: Application.create()
  Created --> Starting: app.start()
  Starting --> Started: onInit then onStart (dep order)
  Started --> Stopping: app.stop() | signal
  Stopping --> Stopped: onStop (reverse) + onDestroy
  Stopped --> [*]
  Starting --> Failed: hook throws
  Started --> Failed: uncaught
  Failed --> [*]
```

```typescript
import type { OnInit, OnStart, OnStop, OnDestroy } from '@omnitron-dev/titan/application';
```

Implementuj tylko te haki, których potrzebujesz. Dostawca bez żadnych haków jest w porządku —
zostaje utworzony i użyty, bez wykonywania dodatkowego kodu cyklu życia.

## Kiedy którego używać {#when-to-use-which}

- **`onInit` (dostawca)** — zadania przygotowujące stan, od którego zależą
  *konsumenci Twojego konstruktora*. Rozgrzewanie pamięci podręcznej (cache), walidacja schematów,
  wstępna kompilacja dekoderów. Uruchamia się, zanim jakikolwiek dostawca zależący od Ciebie będzie mógł
  zakończyć *swoje* `onInit`.
- **`onStart` (`@Module` / `app.onStart`)** — zadania otwierające zewnętrzne
  zasoby lub uruchamiające aktywność w tle po zakończeniu łączenia zależności DI.
  Pula połączeń z bazą danych, klient Redis, rejestracja zadań cyklicznych,
  obserwator plików (file watcher).
- **`onStop` (`@Module` / `app.onStop`)** — zamykanie wszystkiego, co otworzyło `onStart`.
  Dokończenie bieżących operacji w toku. Anulowanie timerów.
- **`onDestroy` / `dispose` (dostawca)** — ostateczne czyszczenie zasobów podczas
  zwalniania kontenera. Opróżnianie buforów, zamykanie uchwytów. **Nie uruchamiaj tutaj nowych zadań.**

## Sygnatury haków {#hook-signatures}

Dostawcy implementują `onInit()` / `onDestroy()` (lub `@PostConstruct` /
`@PreDestroy`):

```typescript
import { Module, Service } from '@omnitron-dev/titan';
import type { IApplication, OnInit, OnDestroy } from '@omnitron-dev/titan/application';
import type { IModule } from '@omnitron-dev/titan/nexus';

@Service({ name: 'Users', version: '1.0.0' })
export class UsersService implements OnInit, OnDestroy {
  async onInit(): Promise<void> {
    await this.cache.warm();
  }

  async onDestroy(): Promise<void> {
    await this.metricsBuffer.flush();
  }
}

@Module({ providers: [UsersService] })
export class UsersModule implements IModule {
  readonly name = 'UsersModule';

  async onRegister(_app: IApplication): Promise<void> {
    // optional pre-start module registration hook
  }

  async onStart(_app: IApplication): Promise<void> {
    await this.db.connect();
  }

  async onStop(_app: IApplication): Promise<void> {
    await this.db.disconnect();
  }
}
```

Wszystkie metody haków mogą być `async`. Framework oczekuje na zakończenie każdej z nich. Haki dostawców nie przyjmują
argumentów; haki modułów `onRegister` / `onStart` / `onStop` otrzymują
instancję `IApplication`.

## Haki oznaczane dekoratorami {#decorator-marked-hooks}

Odpowiednikami `OnInit` i `OnDestroy` opartymi na dekoratorach są
`@PostConstruct` oraz `@PreDestroy`:

```typescript
import { Service, PostConstruct, PreDestroy } from '@omnitron-dev/titan';

@Service({ name: 'Users' })
export class UsersService {
  @PostConstruct()
  async warm() { /* runs once, after construction */ }

  @PreDestroy()
  async drain() { /* runs once, during destruction */ }
}
```

`@PostConstruct` jest odpowiednikiem `OnInit.onInit()`; `@PreDestroy`
jest odpowiednikiem `OnDestroy.onDestroy()` (pamiętaj: jeśli dostawca definiuje
`dispose()`, Nexus DI wywołuje `dispose()` zamiast `onDestroy()`). Dla faz startu i zatrzymania
modułu zaimplementuj `onStart(app)` / `onStop(app)` w swojej klasie `@Module`
(lub zarejestruj `app.onStart()` / `app.onStop()`) — nie istnieją tutaj odpowiedniki dekoratorowe,
a metody `onStart` / `onStop` na dostawcach `@Injectable()` lub `@Service()`
nie są wywoływane przez Nexus DI.

## Gwarancje kolejności zależności {#dependency-order-guarantees}

Mając następującą strukturę zależności:

```
A   (no deps)
B   depends on A
C   depends on B
D   depends on A
```

Kolejność w cyklu życia jest następująca:

| Faza     | Kolejność                                                          |
| --------- | -------------------------------------------------------------- |
| `onInit`  | `A`, następnie `B` i `D` równolegle, potem `C`                    |
| `onStart` | Taka sama jak `onInit`                                               |
| `onStop`  | `C`, następnie `B` i `D` równolegle, potem `A`                    |
| `onDestroy` | Odwrotna kolejność; koordynacja fazowa — zobacz [Zamykanie](./shutdown.md) |

**Gwarancja.** Twoje `onInit` nie zostanie wywołane, dopóki każdy dostawca,
od którego zależy Twój konstruktor, nie zakończy swojego `onInit`. Twoje `onStop` zostanie
wywołane przed wywołaniem `onStop` któregokolwiek z dostawców, od których zależy Twój konstruktor.

## Semantyka błędów {#failure-semantics}

- **Błąd w `onInit` lub `onStart`** — uruchamianie zostaje przerwane. Moduły,
  które już ukończyły `onStart`, są wycofywane poprzez wywołanie ich `onStop`
  w odwrotnej kolejności, kontener jest zwalniany, aplikacja przechodzi do stanu
  `Failed`, a `start()` zostaje odrzucone z pierwotnym błędem (błędy modułów
  są opakowane nazwą modułu oraz fazy, która zawiodła).
- **Błąd w `onStop`** — zamykanie jest kontynuowane. Błąd zostaje
  zalogowany wraz z nazwą wadliwego dostawcy; następnie uruchamia się
  `onStop` kolejnego dostawcy. Niepowodzenie `onStop` nie powinno pozostawiać niezamkniętych zasobów utrzymywanych
  przez innych dostawców.
- **Błąd w `onDestroy`** — tak samo jak w `onStop`. Fazowe
  zamykanie ma niezależnie od tego twardy limit czasu; zobacz
  [Zamykanie](./shutdown.md).

## Haki cyklu życia na poziomie aplikacji {#application-level-lifecycle-hooks}

Interfejs `IApplication` udostępnia również proste metody rejestracji
dla doraźnych haków (niepowiązanych z żadnym dostawcą):

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

Są one przydatne przy konfiguracji na poziomie całej aplikacji, która nie należy do żadnego
pojedynczego modułu (np. podpięcie zewnętrznego SDK).

## Antywzorce {#anti-patterns}

- **Pętle opóźniające (`sleep`) w hakach cyklu życia.** Jeśli łapiesz się na pisaniu
  `while (!this.ready) await sleep(100)`, odwracasz zależność.
  Spraw, aby element wytwarzający gotowość był zależnością
  tego dostawcy; framework sam ustali właściwą kolejność.
- **Współdzielenie stanu między dostawcami w `onInit`.** Odczytywanie stanu innego dostawcy
  podczas `onInit` jest zachowaniem niezdefiniowanym — inny dostawca
  mógł jeszcze nie zakończyć własnego `onInit`. Jeśli musisz korzystać ze stanu między dostawcami,
  użyj `onStart`.
- **Rzucanie wyjątków dla błędów nadających się do ponowienia.** Rzucony błąd przerywa
  uruchamianie. Jeśli baza danych jest chwilowo niedostępna przy rozruchu,
  `onStart` powinien ponawiać próbę z narastającym opóźnieniem (użyj funkcji pomocniczej `computeBackoff`
  z `@omnitron-dev/titan/utils`), a nie powodować awarię procesu.
- **Samodzielna koordynacja zamykania.** Gdy uruchamiasz workery poza `Application`,
  użyj bezpośrednio `LifecycleController` z `@omnitron-dev/titan/lifecycle` — zobacz
  [Kontrolowane zamykanie](./shutdown.md#standalone-lifecycle-controller).
- **Pomijanie `onStop`.** Wszystko, co zostało otwarte w `onStart`, musi zostać
  zamknięte w `onStop`. Framework nie jest w stanie sam zwolnić deskryptorów plików,
  gniazd ani uchwytów timerów.
