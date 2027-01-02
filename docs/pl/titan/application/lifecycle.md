---
sidebar_position: 2
id: "pl/titan/application/lifecycle"
slug: "/pl/docs/titan/application/lifecycle"
title: "Cykl życia"
description: "OnInit, OnStart, OnStop, OnDestroy — kiedy każdy z nich się uruchamia, w jakiej kolejności i co w nich umieszczać."
locale: "pl"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "ef98fa978c99b539"
---

# Cykl życia {#lifecycle}

Dostawcy (providers) i moduły uczestniczą w cyklu życia aplikacji za pośrednictwem
odrębnych kontraktów hooków:

- **Dostawcy (`@Injectable()` / `@Service()`)** — Nexus DI wywołuje
  `onInit()` / `initialize()` / `@PostConstruct` podczas inicjalizacji oraz
  `onDestroy()` / `dispose()` / `@PreDestroy` podczas zwalniania zasobów (jeśli dostawca
  definiuje zarówno `dispose()`, jak i `onDestroy()`, **uruchamiana jest wyłącznie metoda `dispose()`**).
  Nexus DI **nie** wywołuje `onStart()` ani `onStop()` na dostawcach.
- **Moduły (`@Module` / `IModule`) i `Application`** — Titan wywołuje
  `onRegister(app)`, `onStart(app)` oraz `onStop(app)` na zarejestrowanych klasach
  `@Module`, a także callbacki zarejestrowane za pomocą `app.onStart()` i `app.onStop()`.

## Cztery hooki {#the-four-hooks}

| Interfejs / Hook | Metoda | Właściciel | Kiedy się uruchamia |
| ---------------- | ------ | ---------- | ------------------- |
| `OnInit` | `onInit()` / `initialize()` | Dostawcy (`@Injectable` / `@Service`) | Po rozwiązaniu dostawcy przez kontener (singletony typu eager uruchamiają się podczas `Application.create()`); przed `onStart` modułu |
| `IModule` (`OnStart`) | `onStart(app)` | Klasy `@Module` i `app.onStart()` | Sekwencyjnie w kolejności zależności modułów podczas `app.start()` (`onRegister(app)` uruchamia się podczas `app.start()` bezpośrednio przed `onStart(app)` każdego modułu) |
| `OnDestroy` | `onDestroy()` / `dispose()` | Dostawcy (`@Injectable` / `@Service`) | Podczas `app.stop()` **przed** `onStop` / `onDestroy` modułu (dzięki czemu dostawcy mogą dokończyć bieżące operacje, gdy pule należące do modułów są jeszcze otwarte) |
| `IModule` (`OnStop`) | `onStop(app)` | Klasy `@Module` i `app.onStop()` | Podczas `app.stop()` **po** usunięciu dostawców (`destroyInstances()`), sekwencyjnie w **odwrotnej** kolejności zależności modułów, po czym następuje zatrzymanie Netron i czyszczenie zasobów |

Poniższy diagram przedstawia fazy hooków na osi publicznego
stanu `ApplicationState` (`created → starting → started → stopping →
stopped`, oraz `failed`). Inicjalizacja `onInit` dostawców eager uruchamia się podczas
`Application.create()` (a pozostałe inicjalizacje są wykonywane podczas `start()`), natomiast
podczas `stop()` Titan wykonuje kolejno: hooki `app.onStop` → zadania zamykania (shutdown tasks) →
`onDestroy` / `dispose` dostawców → `onStop` / `onDestroy` modułów → zatrzymanie Netron →
czyszczenie zasobów:

```mermaid
stateDiagram-v2
  [*] --> Created: Application.create() (eager onInit)
  Created --> Starting: app.start()
  Starting --> Started: module onStart (dep order) + app.onStart
  Started --> Stopping: app.stop() | signal
  Stopping --> Stopped: app.onStop → provider onDestroy → module onStop (reverse)
  Stopped --> [*]
  Starting --> Failed: hook throws
  Started --> Failed: uncaught
  Failed --> [*]
```

```typescript
import type { OnInit, OnStart, OnStop, OnDestroy } from '@omnitron-dev/titan/application';
```

Implementuj tylko te hooki, których potrzebujesz. Dostawca bez żadnych hooków jest zupełnie poprawny —
zostaje utworzony i użyty, bez wykonywania kodu cyklu życia.

## Kiedy używać którego {#when-to-use-which}

- **`onInit` (dostawca)** — operacje tworzące stan, od którego zależą *konsumenci
  Twojego konstruktora*. Rozgrzewanie cache'u, walidacja schematów, wstępna kompilacja
  dekoderów. Uruchamia się zanim jakikolwiek dostawca zależny od Ciebie będzie mógł
  zakończyć *swój* `onInit`.
- **`onStart` (`@Module` / `app.onStart`)** — operacje otwierające zewnętrzne
  zasoby lub uruchamiające zadania w tle po zakończeniu wiązania DI.
  Pula połączeń z bazą danych, klient Redis, rejestracja zadań cyklicznych,
  obserwator plików (file watcher).
- **`onStop` (`@Module` / `app.onStop`)** — zamykanie tego, co zostało otwarte w `onStart`.
  Dokończenie bieżących zadań (drain). Anulowanie timerów.
- **`onDestroy` / `dispose` (dostawca)** — końcowe czyszczenie zasobów podczas
  niszczenia kontenera. Opróżnianie buforów, zamykanie uchwytów. **Nie uruchamiaj tu nowych zadań.**

## Sygnatury hooków {#hook-signatures}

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

Wszystkie metody hooków mogą być `async`. Framework oczekuje (`await`) na każdą z nich. Hooki dostawców
nie przyjmują argumentów; hooki modułów `onRegister` / `onStart` / `onStop` otrzymują
instancję `IApplication`.

## Hooki oznaczane dekoratorami {#decorator-marked-hooks}

Dekoratorowymi odpowiednikami `OnInit` i `OnDestroy` są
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

`@PostConstruct` jest równoważny `OnInit.onInit()`; `@PreDestroy`
jest równoważny `OnDestroy.onDestroy()` (pamiętaj: jeśli dostawca definiuje
`dispose()`, Nexus DI wywoła `dispose()` zamiast `onDestroy()`). Dla faz
uruchamiania i zatrzymywania modułu zaimplementuj `onStart(app)` / `onStop(app)` w klasie
`@Module` (lub zarejestruj `app.onStart()` / `app.onStop()`) — nie mają one odpowiedników
w postaci dekoratorów, a `onStart` / `onStop` na dostawcach `@Injectable()` lub `@Service()`
nie są wywoływane przez Nexus DI.

## Gwarancje kolejności zależności {#dependency-order-guarantees}

Mając następującą strukturę:

```
A   (no deps)
B   depends on A
C   depends on B
D   depends on A
```

Kolejność cyklu życia jest następująca:

| Faza | Kolejność |
| ---- | --------- |
| `onInit` (dostawcy) | Kolejność topologiczna zależności (`A`, następnie `B` i `D` po `A`, potem `C` po `B`) |
| `onStart` (moduły) | **Sekwencyjna** kolejność topologiczna modułów (`A`, następnie `B`, `D`, `C`) |
| `onDestroy` / `dispose` (dostawcy) | Uruchamia się **przed** `onStop` modułów, dzięki czemu kończący pracę dostawcy mogą nadal korzystać z pul należących do modułów |
| `onStop` / `onDestroy` (moduły) | **Sekwencyjna** odwrotna kolejność topologiczna modułów (`C`, `D`, `B`, a na końcu `A`) |

**Gwarancja.** Metoda `onInit` Twojego dostawcy nie zostanie wywołana, dopóki każdy dostawca,
od którego zależy Twój konstruktor, nie zakończy swojego `onInit`. Podczas zamykania aplikacji
dostawcy DI są zwalniani zanim moduły wykonają `onStop` w odwrotnej kolejności zależności,
a hooki modułów wykonują się sekwencyjnie (nigdy równolegle z sąsiednimi modułami).

## Semantyka błędów {#failure-semantics}

- **Błąd w `onInit` lub `onStart`** — jeśli dostawca będący singletonem typu eager rzuci wyjątek w
  `onInit` podczas `eagerlyInitialize()` w `Application.create()`, odrzuca to wywołanie
  `Application.create()` natychmiast (natomiast pozostałe hooki uruchamiane przez
  `container.initialize()` na końcu `start()` przechwytują i logują błędy bez
  przerywania uruchamiania). Błąd w `onStart` modułu lub aplikacji przerywa uruchamianie: moduły,
  które już ukończyły `onStart`, są wycofywane przez wywołanie ich `onStop`
  w odwrotnej kolejności, kontener jest niszczony, aplikacja przechodzi do stanu
  `Failed`, a `start()` odrzuca obietnicę z pierwotnym błędem (błędy modułów
  są opakowywane nazwą modułu oraz fazą, która zawiodła).
- **Błąd w `onStop`** — podczas łagodnego zamykania (graceful shutdown, tryb domyślny) błędy
  `onStop` modułu są logowane, a zamykanie jest kontynuowane, aby awaria jednego modułu nie
  pozostawiła niezwolnionych zasobów innych modułów. Wywołanie `app.stop({ graceful: false })`
  (bez `force: true`) przekazuje dalej błędy `onStop` modułów.
- **Błąd w `onDestroy`** — tak samo jak przy łagodnym `onStop`. Niezależnie od tego, wieloetapowe
  zamykanie ma twardy limit czasu; zobacz
  [Zamykanie aplikacji](./shutdown.md).

## Hooki cyklu życia na poziomie aplikacji {#application-level-lifecycle-hooks}

Interfejs `IApplication` udostępnia również proste metody rejestracji
dla hooków ad-hoc (niepowiązanych z dostawcą):

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

Są one przydatne przy konfiguracji na poziomie całej aplikacji, która nie należy do żadnego
konkretnego modułu (np. podpinanie zewnętrznego SDK).

## Antywzorce {#anti-patterns}

- **Pętle z opóźnieniami (`sleep`) w hookach cyklu życia.** Jeśli łapiesz się na pisaniu
  `while (!this.ready) await sleep(100)`, odwracasz zależność. Spraw, aby komponent
  odpowiedzialny za gotowość był zależnością tego dostawcy; framework sam ustawi
  odpowiednią kolejność.
- **Odczyt stanu innych dostawców w `onInit`.** Odczytywanie stanu innego dostawcy
  podczas `onInit` jest zachowaniem niezdefiniowanym — inny dostawca może nie mieć jeszcze
  zakończonego własnego `onInit`. Jeśli to konieczne, użyj `onStart` do współdzielenia
  stanu między komponentami.
- **Rzucanie wyjątków dla błędów podlegających ponowieniu.** Rzucony błąd przerywa
  uruchamianie aplikacji. Jeśli baza danych jest chwilowo niedostępna podczas startu,
  `onStart` powinien ponawiać próbę z opóźnieniem (użyj funkcji pomocniczej `computeBackoff`
  z `@omnitron-dev/titan/utils`), a nie powodować awarię procesu.
- **Samodzielna koordynacja zamykania.** Podczas uruchamiania workerów poza `Application`,
  użyj bezpośrednio `LifecycleController` z `@omnitron-dev/titan/lifecycle` — zobacz
  [Łagodne zamykanie](./shutdown.md#standalone-lifecycle-controller).
- **Zapominanie o `onStop`.** Wszystko, co zostało otwarte w `onStart`, musi zostać
  zamknięte w `onStop`. Framework nie jest w stanie zwolnić za Ciebie deskryptorów plików,
  gniazd sieciowych ani uchwytów timerów.
