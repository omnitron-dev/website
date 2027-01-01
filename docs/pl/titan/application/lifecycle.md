---
sidebar_position: 2
id: "pl/titan/application/lifecycle"
slug: "/pl/docs/titan/application/lifecycle"
title: "Cykl życia"
description: "OnInit, OnStart, OnStop, OnDestroy — kiedy każdy z nich się uruchamia, w jakiej kolejności i co w nim umieścić."
locale: "pl"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "fec13d8a70aa1a8c"
---

# Cykl życia {#lifecycle}

Dostawcy (providers) i moduły uczestniczą w cyklu życia aplikacji za pośrednictwem odrębnych kontraktów hooków:

- **Dostawcy (`@Injectable()` / `@Service()`)** — Nexus DI wywołuje
  `onInit()` / `initialize()` / `@PostConstruct` podczas inicjalizacji oraz
  `onDestroy()` / `dispose()` / `@PreDestroy` podczas zamykania (jeśli dostawca
  definiuje zarówno `dispose()`, jak i `onDestroy()`, **uruchamia się tylko `dispose()`**).
  Nexus DI **nie** wywołuje `onStart()` ani `onStop()` na dostawcach.
- **Moduły (`@Module` / `IModule`) i `Application`** — Titan wywołuje
  `onRegister(app)`, `onStart(app)` i `onStop(app)` na zarejestrowanych klasach
  `@Module`, a także wywołania zwrotne (callbacks) zarejestrowane przez `app.onStart()` i `app.onStop()`.

## Cztery hooki {#the-four-hooks}

| Interfejs / Hook | Metoda | Właściciel | Kiedy się uruchamia |
| ---------------- | ------ | ---------- | ------------------- |
| `OnInit` | `onInit()` / `initialize()` | Dostawcy (`@Injectable` / `@Service`) | Po rozwiązaniu dostawcy przez kontener (singletony ładowane zachłannie uruchamiają się podczas `Application.create()`); przed `onStart` modułu |
| `IModule` (`OnStart`) | `onStart(app)` | Klasy `@Module` i `app.onStart()` | Sekwencyjnie w kolejności zależności modułów podczas `app.start()` (`onRegister(app)` uruchamia się wcześniej podczas rejestracji) |
| `OnDestroy` | `onDestroy()` / `dispose()` | Dostawcy (`@Injectable` / `@Service`) | Podczas `app.stop()` **przed** `onStop` / `onDestroy` modułu (dzięki czemu dostawcy mogą dokończyć pracę, gdy pule należące do modułów pozostają otwarte) |
| `IModule` (`OnStop`) | `onStop(app)` | Klasy `@Module` i `app.onStop()` | Podczas `app.stop()` **po** zwolnieniu dostawców (`destroyInstances()`), sekwencyjnie w **odwrotnej** kolejności zależności modułów, po czym następuje zatrzymanie Netron i czyszczenie |

Poniższy diagram przedstawia fazy hooków względem publicznej osi
`ApplicationState` (`created → starting → started → stopping →
stopped`, oraz `failed`). Zachłanne `onInit` dostawców uruchamia się podczas
`Application.create()` (pozostałe inicjalizacje są wykonywane podczas `start()`),
a w trakcie `stop()` Titan uruchamia kolejno: hooki `app.onStop` → zadania zamykania →
`onDestroy` / `dispose` dostawców → `onStop` / `onDestroy` modułów → zatrzymanie Netron →
czyszczenie:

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

Zaimplementuj tylko te, których potrzebujesz. Dostawca bez żadnych hooków jest
w porządku — zostaje utworzony i użyty; żaden kod cyklu życia nie jest dla niego uruchamiany.

## Kiedy używać którego {#when-to-use-which}

- **`onInit` (dostawca)** — operacje wytwarzające stan, od którego zależą
  *konsumenci Twojego konstruktora*. Rozgrzewanie pamięci podręcznej (cache warming),
  walidacja schematów, prekompilacja dekoderów. Uruchamia się, zanim jakikolwiek
  dostawca zależący od Ciebie będzie mógł zakończyć *swoje* `onInit`.
- **`onStart` (`@Module` / `app.onStart`)** — operacje otwierające zasoby zewnętrzne
  lub uruchamiające aktywność w tle po zakończeniu łączenia zależności DI.
  Pula połączeń z bazą danych, klient Redis, rejestracja zadań cyklicznych,
  obserwator plików (file watcher).
- **`onStop` (`@Module` / `app.onStop`)** — zamykanie tego, co otworzyło `onStart`.
  Dokończenie bieżących zadań (drain). Anulowanie timerów.
- **`onDestroy` / `dispose` (dostawca)** — końcowe czyszczenie zasobów podczas
  zwalniania kontenera. Opróżnianie buforów, zamykanie uchwytów. **Nie rozpoczynaj tu nowych zadań.**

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

Wszystkie metody hooków mogą być `async`. Framework oczekuje na zakończenie każdej z nich.
Hooki dostawców nie przyjmują argumentów; hooki modułów `onRegister` / `onStart` / `onStop`
otrzymują instancję `IApplication`.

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

`@PostConstruct` jest odpowiednikiem `OnInit.onInit()`; `@PreDestroy`
jest odpowiednikiem `OnDestroy.onDestroy()` (pamiętaj: jeśli dostawca definiuje
`dispose()`, Nexus DI wywoła `dispose()` zamiast `onDestroy()`). Dla faz start/stop modułu
zaimplementuj `onStart(app)` / `onStop(app)` w swojej klasie `@Module`
(lub zarejestruj `app.onStart()` / `app.onStop()`) — nie ma dla nich odpowiedników w postaci
dekoratorów, a metody `onStart` / `onStop` na dostawcach `@Injectable()` lub `@Service()`
nie są wywoływane przez Nexus DI.

## Gwarancje kolejności zależności {#dependency-order-guarantees}

Przy założeniu:

```
A   (no deps)
B   depends on A
C   depends on B
D   depends on A
```

Kolejność cyklu życia jest następująca:

| Faza      | Kolejność                                                      |
| --------- | -------------------------------------------------------------- |
| `onInit` (dostawcy) | Kolejność topologiczna zależności (`A`, następnie `B` i `D` po `A`, potem `C` po `B`) |
| `onStart` (moduły)  | **Sekwencyjna** kolejność topologiczna modułów (`A`, następnie `B`, `D`, `C`) |
| `onDestroy` / `dispose` (dostawcy) | Uruchamia się **przed** `onStop` modułów, dzięki czemu kończący pracę dostawcy mogą nadal korzystać z pul należących do modułów |
| `onStop` / `onDestroy` (moduły) | **Sekwencyjna** odwrotna kolejność topologiczna modułów (`C`, `D`, `B`, następnie `A`) |

**Gwarancja.** Metoda `onInit` Twojego dostawcy nie zostanie wywołana, dopóki każdy
dostawca, od którego zależy Twój konstruktor, nie zakończy swojego `onInit`. Podczas
zamykania dostawcy DI są zwalniani, zanim moduły uruchomią `onStop` w odwrotnej kolejności
zależności, a hooki modułów wykonują się sekwencyjnie (nigdy nie ścigając się z równoległymi modułami).

## Semantyka błędów {#failure-semantics}

- **Błąd w `onInit` lub `onStart`** — uruchamianie zostaje przerwane. Moduły,
  które zdążyły ukończyć `onStart`, są wycofywane przez ich `onStop`
  w odwrotnej kolejności, kontener zostaje zwolniony, aplikacja przechodzi w stan
  `Failed`, a `start()` odrzuca obietnicę (rejects) z pierwotnym błędem (błędy modułów
  są opakowywane z podaniem nazwy modułu oraz fazy, która zawiodła).
- **Błąd w `onStop`** — zamykanie jest kontynuowane. Błąd jest
  logowany wraz z nazwą dostawcy, w którym wystąpił; uruchamiane jest `onStop`
  kolejnego dostawcy. Błąd w `onStop` nie powinien blokować zwalniania zasobów
  utrzymywanych przez innych dostawców.
- **Błąd w `onDestroy`** — tak samo jak w `onStop`. Niezależnie od tego,
  wieloetapowe zamykanie ma twardy limit czasu (timeout); zobacz
  [Zamykanie](./shutdown.md).

## Hooki cyklu życia na poziomie aplikacji {#application-level-lifecycle-hooks}

Interfejs `IApplication` udostępnia również proste metody rejestracji
dla hooków doraźnych (niepowiązanych z dostawcą):

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

Są one przydatne przy konfiguracji na poziomie całej aplikacji, która nie należy
do żadnego konkretnego modułu (np. powiązanie zewnętrznego SDK).

## Antywzorce {#anti-patterns}

- **Pętle ze `sleep` w hookach cyklu życia.** Jeśli łapiesz się na pisaniu
  `while (!this.ready) await sleep(100)`, odwracasz zależność.
  Spraw, aby komponent zgłaszający gotowość był zależnością
  tego dostawcy; framework sam ustali właściwą kolejność.
- **Stan między dostawcami w `onInit`.** Odczytywanie stanu innego dostawcy
  podczas `onInit` to zachowanie niezdefiniowane — tamten dostawca
  mógł jeszcze nie zakończyć własnego `onInit`. Jeśli musisz korzystać ze stanu
  innych dostawców, użyj `onStart`.
- **Rzucanie wyjątków dla błędów nadających się do ponowienia.** Rzucony błąd
  przerywa uruchamianie. Jeśli baza danych jest chwilowo niedostępna podczas startu,
  w `onStart` powinieneś ponawiać próbę z opóźnieniem typu backoff (użyj funkcji
  pomocniczej `computeBackoff` z `@omnitron-dev/titan/utils`), a nie przerywać działania procesu.
- **Samodzielna koordynacja zamykania.** Podczas uruchamiania workerów poza `Application`
  użyj bezpośrednio `LifecycleController` z `@omnitron-dev/titan/lifecycle` — zobacz
  [Łagodne zamykanie](./shutdown.md#standalone-lifecycle-controller).
- **Zapominanie o `onStop`.** Wszystko, co zostało otwarte w `onStart`, musi zostać
  zamknięte w `onStop`. Framework nie zwolni za Ciebie deskryptorów plików,
  gniazd ani uchwytów timerów.
