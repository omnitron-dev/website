---
sidebar_position: 2
id: "pl/titan/application/lifecycle"
slug: "/pl/docs/titan/application/lifecycle"
title: "Cykl życia"
description: "OnInit, OnStart, OnStop, OnDestroy — kiedy każdy z nich się uruchamia, w jakiej kolejności i co w nim umieścić."
locale: "pl"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "c0e808edbfef529f"
---

# Cykl życia {#lifecycle}

Każdy provider w kontenerze ma możliwość uczestniczenia w cyklu życia aplikacji. Cztery interfejsy hooków, wywoływane w kolejności zależności, z typowanymi kontraktami.

## Cztery hooki {#the-four-hooks}

| Interfejs   | Metoda        | Kiedy się uruchamia                                                            |
| ----------- | ------------- | ------------------------------------------------------------------------------ |
| `OnInit`    | `onInit()`    | Po rozwiązaniu providera przez kontener; przed `onStart`                       |
| `OnStart`   | `onStart()`   | Po zakończeniu wszystkich `onInit`; gdy aplikacja przechodzi w stan działania  |
| `OnStop`    | `onStop()`    | Gdy uruchamia się `app.stop()`; w **odwrotnej** kolejności zależności          |
| `OnDestroy` | `onDestroy()` | Faza końcowego czyszczenia; po `onStop`                                        |

Poniższy diagram przedstawia fazy hooków na tle publicznej osi `ApplicationState` (`created → starting → started → stopping → stopped`, plus `failed`). `onInit` wykonuje się w ramach przejścia `starting` (głównie podczas wczesnej inicjalizacji — zobacz [Uruchamianie (Bootstrap)](./bootstrap.md)):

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

Zaimplementuj tylko te, których potrzebujesz. Provider bez żadnych hooków jest całkowicie w porządku — jest tworzony i używany; nie jest dla niego uruchamiany żaden kod cyklu życia.

## Kiedy używać którego {#when-to-use-which}

- **`onInit`** — praca wytwarzająca stan, od którego zależą *konsumenci twojego konstruktora*. Rozgrzewanie pamięci podręcznej (cache), walidacja schematów, prekompilacja dekoderów. Uruchamia się, zanim jakikolwiek serwis zależny od ciebie będzie mógł zakończyć *swoje* `onInit`.
- **`onStart`** — praca otwierająca zewnętrzne zasoby lub uruchamiająca aktywność w tle. Pula połączeń z bazą danych, klient Redis, rejestracja zadań cyklicznych, obserwator plików.
- **`onStop`** — zamknij to, co otworzyło `onStart`. Dokończ trwające operacje (drain). Anuluj timery.
- **`onDestroy`** — końcowe czyszczenie. Opróżnij bufory. Zapisz ostatni stan na dysk. **Nie rozpoczynaj tu nowej pracy.**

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

Wszystkie cztery metody mogą być `async`. Framework czeka na zakończenie każdej z nich (`await`). Ich sygnatury to `() => void | Promise<void>`.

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

`@PostConstruct` jest odpowiednikiem `OnInit.onInit()`; `@PreDestroy` jest odpowiednikiem `OnDestroy.onDestroy()`. Dla `OnStart` i `OnStop` należy zaimplementować postać interfejsową — nie mają one odpowiedników w formie dekoratorów, co jest zamierzone (granica start/stop jest semantycznie odrębna, a interfejs wymusza świadomy wybór).

## Gwarancje kolejności zależności {#dependency-order-guarantees}

Załóżmy następującą strukturę:

```
A   (no deps)
B   depends on A
C   depends on B
D   depends on A
```

Kolejność cyklu życia jest następująca:

| Faza        | Kolejność                                                                |
| ----------- | ------------------------------------------------------------------------ |
| `onInit`    | `A`, następnie `B` i `D` równolegle, następnie `C`                       |
| `onStart`   | Taka sama jak `onInit`                                                   |
| `onStop`    | `C`, następnie `B` i `D` równolegle, następnie `A`                       |
| `onDestroy` | Odwrotna kolejność; koordynacja fazowa — zobacz [Zamykanie](./shutdown.md) |

**Gwarancja.** Twoje `onInit` nie zostanie wywołane, dopóki każdy provider, od którego zależy twój konstruktor, nie zakończy swojego `onInit`. Twoje `onStop` zostanie wywołane, zanim zostanie wywołane `onStop` któregokolwiek providera, od którego zależy twój konstruktor.

## Semantyka błędów {#failure-semantics}

- **Błąd w `onInit` lub `onStart`** — uruchamianie zostaje przerwane. Moduły, które już ukończyły `onStart`, są wycofywane poprzez wywołanie ich `onStop` w odwrotnej kolejności, kontener jest zwalniany, aplikacja przechodzi do stanu `Failed`, a `start()` odrzuca obietnicę z pierwotnym błędem (błędy modułów są opakowane nazwą modułu oraz fazą, która zawiodła).
- **Błąd w `onStop`** — zamykanie jest kontynuowane. Błąd jest logowany wraz z nazwą providera, który zawiódł; następnie uruchamia się `onStop` kolejnego providera. Błąd w `onStop` nie powinien pozostawiać zablokowanych zasobów należących do innych providerów.
- **Błąd w `onDestroy`** — tak samo jak w `onStop`. Zamykanie fazowe ma niezależnie od tego twardy limit czasu (timeout); zobacz [Zamykanie](./shutdown.md).

## Hooki cyklu życia na poziomie aplikacji {#application-level-lifecycle-hooks}

Interfejs `IApplication` udostępnia również proste metody rejestracji dla hooków doraźnych (niepowiązanych z żadnym providerem):

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

Są one przydatne do konfiguracji na poziomie całej aplikacji, która nie należy do żadnego pojedynczego modułu (np. podpinanie zewnętrznego SDK).

## Antywzorce {#anti-patterns}

- **Pętle opóźnień (sleep loops) w hookach cyklu życia.** Jeśli łapiesz się na pisaniu `while (!this.ready) await sleep(100)`, odwracasz zależność. Spraw, aby to, co wytwarza gotowość, było zależnością tego providera — framework sam ustali odpowiednią kolejność.
- **Współdzielenie stanu między providerami w `onInit`.** Odczytywanie stanu innego providera w trakcie `onInit` jest zachowaniem niezdefiniowanym — ten drugi provider mógł jeszcze nie zakończyć własnego `onInit`. Jeśli musisz odczytać stan innego providera, użyj `onStart`.
- **Rzucanie wyjątków w przypadku błędów nadających się do ponowienia.** Rzucony błąd przerywa uruchamianie. Jeśli baza danych jest chwilowo niedostępna podczas rozruchu, `onStart` powinno ponawiać próbę z mechanizmem backoff (użyj funkcji pomocniczej `computeBackoff` z `@omnitron-dev/titan/utils`), zamiast powodować awarię procesu.
- **Samodzielna koordynacja zamykania.** Podczas uruchamiania workerów poza `Application` użyj bezpośrednio `LifecycleController` z `@omnitron-dev/titan/lifecycle` — zobacz [Łagodne zamykanie](./shutdown.md#standalone-lifecycle-controller).
- **Zapominanie o `onStop`.** Wszystko, co zostało otwarte w `onStart`, musi zostać zamknięte w `onStop`. Framework nie jest w stanie zwolnić za ciebie deskryptorów plików, gniazd (sockets) ani uchwytów timerów.
