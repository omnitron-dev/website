---
sidebar_position: 2
id: "pl/titan/application/lifecycle"
slug: "/pl/docs/titan/application/lifecycle"
title: "Cykl życia"
description: "OnInit, OnStart, OnStop, OnDestroy — kiedy każde z nich jest wywoływane, w jakiej kolejności i co w nich umieszczać."
locale: "pl"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "b5ea167e2bb3a0c1"
---

# Cykl życia {#lifecycle}

Każdy provider w kontenerze może uczestniczyć w cyklu życia aplikacji. Do dyspozycji są cztery interfejsy hooków o typowanych kontraktach, wywoływane w kolejności zależności.

## Cztery hooki {#the-four-hooks}

| Interfejs     | Metoda            | Kiedy się uruchamia                                                      |
| ------------- | ----------------- | ------------------------------------------------------------------------ |
| `OnInit`      | `onInit()`        | Po rozwiązaniu providera przez kontener; przed `onStart`                 |
| `OnStart`     | `onStart()`       | Po zakończeniu wszystkich `onInit`; gdy aplikacja wchodzi w stan działania |
| `OnStop`      | `onStop()`        | Gdy uruchamia się `app.stop()`; w **odwrotnej** kolejności zależności    |
| `OnDestroy`   | `onDestroy()`     | Faza końcowego czyszczenia; po `onStop`                                  |

Poniższy diagram przedstawia fazy hooków na osi publicznych stanów `ApplicationState` (`created → starting → started → stopping → stopped`, plus `failed`). Hook `onInit` uruchamia się w trakcie przejścia `starting` (głównie podczas inicjalizacji eager — zobacz [Bootstrap](./bootstrap.md)):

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

Implementuj tylko te, których potrzebujesz. Provider bez żadnych hooków jest całkowicie poprawny — zostaje utworzony i użyty, a żaden kod cyklu życia nie jest dla niego uruchamiany.

## Kiedy którego używać {#when-to-use-which}

- **`onInit`** — zadania tworzące stan, od którego zależą *konsumenci twojego konstruktora*. Rozgrzewanie pamięci podręcznej (cache warming), walidacja schematów, prekompilacja dekoderów. Uruchamia się zanim jakikolwiek serwis zależny od ciebie będzie mógł zakończyć *swój* `onInit`.
- **`onStart`** — zadania otwierające zasoby zewnętrzne lub uruchamiające aktywność w tle. Pula połączeń z bazą danych, klient Redis, rejestracja zadań cyklicznych, obserwator plików.
- **`onStop`** — zamykanie tego, co otworzyło `onStart`. Dokończenie zadań w toku. Anulowanie timerów.
- **`onDestroy`** — końcowe czyszczenie. Opróżnienie buforów. Zapisanie ostatniego stanu na dysk. **Nie uruchamiaj tutaj nowych zadań.**

## Sygnatury hooków {#hook-signatures}

```typescript
import { Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import type { OnInit, OnStart, OnStop, OnDestroy } from '@omnitron-dev/titan/application';

@Service({ name: 'Users', version: '1.0.0' })
export class UsersService
  implements OnInit, OnStart, OnStop, OnDestroy
{
  async onInit(): Promise<void> {
    await this.cache.warm();
  }

  async onStart(): Promise<void> {
    await this.db.connect();
  }

  async onStop(): Promise<void> {
    await this.db.disconnect();
  }

  async onDestroy(): Promise<void> {
    await this.metricsBuffer.flush();
  }
}
```

Wszystkie cztery metody mogą być `async`. Framework oczekuje na zakończenie każdej z nich. Ich sygnatury to `() => void | Promise<void>`.

## Hooki oznaczane dekoratorami {#decorator-marked-hooks}

Dekoratorowymi odpowiednikami `OnInit` i `OnDestroy` są `@PostConstruct` oraz `@PreDestroy`:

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

`@PostConstruct` jest odpowiednikiem `OnInit.onInit()`; `@PreDestroy` jest odpowiednikiem `OnDestroy.onDestroy()`. Dla `OnStart` i `OnStop` implementuj formę interfejsu — nie istnieją ich dekoratorowe odpowiedniki, co jest celowym rozwiązaniem (granica start/stop jest semantycznie odrębna, a interfejs wymusza świadomy wybór).

## Gwarancje kolejności zależności {#dependency-order-guarantees}

Załóżmy następujący układ:

```
A   (no deps)
B   depends on A
C   depends on B
D   depends on A
```

Kolejność cyklu życia jest następująca:

| Faza        | Kolejność                                                                |
| ----------- | ------------------------------------------------------------------------ |
| `onInit`    | `A`, następnie `B` i `D` równolegle, a potem `C`                         |
| `onStart`   | Taka sama jak `onInit`                                                   |
| `onStop`    | `C`, następnie `B` i `D` równolegle, a potem `A`                         |
| `onDestroy` | Odwrotna kolejność; koordynacja fazowa — zobacz [Zamykanie](./shutdown.md) |

**Gwarancja.** Twój hook `onInit` nie zostanie wywołany, dopóki każdy provider, od którego zależy twój konstruktor, nie zakończy swojego `onInit`. Twój hook `onStop` zostanie wywołany przed wywołaniem `onStop` któregokolwiek z providerów, od których zależy twój konstruktor.

## Semantyka błędów {#failure-semantics}

- **Błąd w `onInit` lub `onStart`** — uruchamianie jest przerywane. Moduły, które zdążyły już zakończyć `onStart`, są wycofywane poprzez ich `onStop` w odwrotnej kolejności, kontener zostaje usunięty, aplikacja przechodzi w stan `Failed`, a `start()` odrzuca obietnicę z oryginalnym błędem (błędy modułów są opakowane nazwą modułu oraz fazą, w której wystąpił błąd).
- **Błąd w `onStop`** — zamykanie jest kontynuowane. Błąd jest logowany wraz z nazwą wadliwego providera; uruchamiany jest `onStop` kolejnego providera. Błąd w jednym `onStop` nie powinien pozostawiać niezwolnionych zasobów utrzymywanych przez inne providery.
- **Błąd w `onDestroy`** — tak samo jak w `onStop`. Fazowe zamykanie ma niezależnie od tego twardy limit czasu; zobacz [Zamykanie](./shutdown.md).

## Hooki cyklu życia na poziomie aplikacji {#application-level-lifecycle-hooks}

Interfejs `IApplication` udostępnia również proste metody rejestracji hooków ad-hoc (niepowiązanych z konkretnym providerem):

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

Są one przydatne przy konfiguracji na poziomie całej aplikacji, która nie należy do żadnego pojedynczego modułu (np. podpięcie zewnętrznego SDK).

## Antywzorce {#anti-patterns}

- **Pętle ze sleepem w hookach cyklu życia.** Jeśli łapiesz się na pisaniu `while (!this.ready) await sleep(100)`, odwracasz zależność. Spraw, aby komponent zapewniający gotowość był zależnością tego providera — framework sam zadba o odpowiednią kolejność.
- **Stan współdzielony między providerami w `onInit`.** Odczytywanie stanu innego providera w trakcie `onInit` jest zachowaniem niezdefiniowanym — tamten provider mógł jeszcze nie zakończyć własnego `onInit`. Jeśli musisz korzystać ze stanu innego providera, użyj `onStart`.
- **Rzucanie wyjątków dla błędów podlegających ponowieniu.** Rzucony błąd przerywa uruchamianie aplikacji. Jeśli baza danych jest chwilowo niedostępna przy starcie, `onStart` powinien ponawiać próby z narastającym opóźnieniem (użyj funkcji pomocniczej `computeBackoff` z `utils/backoff`), a nie doprowadzać do awarii procesu.
- **Zapominanie o `onStop`.** Wszystko, co zostało otwarte w `onStart`, musi zostać zamknięte w `onStop`. Framework nie zwolni za ciebie deskryptorów plików, socketów ani uchwytów timerów.
