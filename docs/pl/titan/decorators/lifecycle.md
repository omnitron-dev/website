---
sidebar_position: 2
id: "pl/titan/decorators/lifecycle"
slug: "/pl/docs/titan/decorators/lifecycle"
title: "Dekoratory cyklu życia"
description: "PostConstruct, PreDestroy — oraz kiedy preferować interfejsy."
locale: "pl"
canonicalId: "titan/decorators/lifecycle"
canonicalSha256: "4af71983f1b328a7"
---

# Dekoratory cyklu życia {#lifecycle-decorators}

Logikę cyklu życia można zadeklarować na dwa sposoby: implementując interfejsy
`OnInit` / `OnDestroy` (eksportowane z `@omnitron-dev/titan` oraz
`@omnitron-dev/titan/application`) i `OnStart` / `OnStop` (eksportowane z
`@omnitron-dev/titan/application`, a nie z głównego punktu wejścia) albo
dekorując metody za pomocą `@PostConstruct` / `@PreDestroy`.

Framework traktuje oba podejścia identycznie. Wybierz zgodnie z intencją.

## `@PostConstruct()` {#postconstruct}

Uruchamia się po utworzeniu instancji przez kontener, w fazie `onInit`
uporządkowanej według zależności. Odpowiednik implementacji
`OnInit.onInit()`.

```typescript
import { Service, PostConstruct } from '@omnitron-dev/titan';

@Service('users@1.0.0')
class UsersService {
  @PostConstruct()
  async warm() {
    await this.cache.warm();
  }
}
```

Wiele metod `@PostConstruct` w jednej klasie uruchamia się w kolejności
ich deklaracji.

## `@PreDestroy()` {#predestroy}

Uruchamia się podczas zamykania aplikacji, w fazie `onDestroy`. Odpowiednik
implementacji `OnDestroy.onDestroy()`.

```typescript
import { Service, PreDestroy } from '@omnitron-dev/titan';

@Service('users@1.0.0')
class UsersService {
  @PreDestroy()
  async drain() {
    await this.queue.drain();
  }
}
```

Wiele metod `@PreDestroy` w jednej klasie uruchamia się w kolejności ich deklaracji.
(Odwrócona jest kolejność zwalniania zasobów *pomiędzy instancjami/modułami* —
obiekty zależne są niszczone przed swoimi zależnościami — a nie kolejność wielu
metod `@PreDestroy` w obrębie jednej klasy.)

## Kiedy preferować formę interfejsu {#when-to-prefer-the-interface-form}

Forma interfejsu (`implements OnInit`) jest zalecana w przypadku:

- **Logiki cyklu życia o pojedynczym przeznaczeniu** — jedna metoda na fazę,
  z sygnaturą wymuszaną przez system typów.
- **Publicznego API** — klasa deklaruje udział w cyklu życia w swojej
  sygnaturze typu, co jest od razu czytelne dla odbiorców kodu.
- **Wsparcia narzędziowego** — środowiska IDE i framework mogą wykryć
  interfejs oraz zaoferować lepsze autouzupełnianie i szybkie poprawki.

```typescript
import { Module, Service, type OnInit, type OnDestroy } from '@omnitron-dev/titan';
import type { IApplication } from '@omnitron-dev/titan/application';
import type { IModule } from '@omnitron-dev/titan/nexus';

// Providers run OnInit / OnDestroy (or @PostConstruct / @PreDestroy):
@Service('users@1.0.0')
class UsersService implements OnInit, OnDestroy {
  async onInit()    { await this.cache.warm(); }
  async onDestroy() { await this.queue.drain(); }
}

// Modules (and app.onStart / app.onStop) run onStart / onStop:
@Module({ providers: [UsersService] })
class UsersModule implements IModule {
  readonly name = 'UsersModule';
  async onStart(_app: IApplication) { /* open listeners or background loops */ }
  async onStop(_app: IApplication)  { /* stop accepting work */ }
}
```

> **Dostawcy nie uruchamiają `onStart` / `onStop`:** Nexus DI wywołuje wyłącznie
> `onInit()` / `initialize()` / `@PostConstruct` oraz `dispose()` / `onDestroy()`
> / `@PreDestroy` na dostawcach `@Service` i `@Injectable`. Umieść `onStart` /
> `onStop` w klasach `@Module` (`IModule`) lub zarejestruj je za pomocą
> `app.onStart()` / `app.onStop()`.

## Kiedy preferować dekoratory {#when-to-prefer-decorators}

Forma dekoratorów przydaje się, gdy:

- **Masz wiele metod cyklu życia tego samego rodzaju** — chcesz, aby w fazie
  `onInit` wykonały się dwie rzeczy, rozdzielone dla zachowania czytelności:

  ```typescript
  @PostConstruct()
  async warmCache() { await this.cache.warm(); }

  @PostConstruct()
  async loadDictionary() { await this.dict.load(); }
  ```

- **Stosujesz wzorce mixinów** — klasa bazowa potrzebuje zachowania związanego
  z cyklem życia bez zmuszania podklas do implementacji interfejsu.

## Mapowanie na fazy cyklu życia {#mapping-to-lifecycle-phases}

| Dekorator         | Odpowiadający interfejs | Właściciel | Faza |
| ----------------- | ----------------------- | ---------- | ---- |
| `@PostConstruct`  | `OnInit.onInit()`    | Dostawcy (`@Injectable` / `@Service`) | `onInit` |
| —                 | `IModule.onStart(app)` / `app.onStart()` | Klasy `@Module` i `Application` | `onStart` |
| —                 | `IModule.onStop(app)` / `app.onStop()`   | Klasy `@Module` i `Application` | `onStop` |
| `@PreDestroy`     | `OnDestroy.onDestroy()` / `dispose()`    | Dostawcy (`@Injectable` / `@Service`) | `onDestroy` |

Nie ma odpowiedników dekoratorowych dla `onStart` / `onStop`, ponieważ te hooki
należą do klas `@Module` (`IModule`) oraz `Application` (`app.onStart` /
`app.onStop`), a nie do poszczególnych dostawców DI. Zaimplementuj `IModule` w klasie
modułu lub zarejestruj hooki `app.onStart()` / `app.onStop()`.

## Antywzorce {#anti-patterns}

- **Mieszanie dekoratorów i interfejsów w tej samej klasie.** W fazie
  inicjalizacji oba mechanizmy *nie* sumują się: jeśli klasa ma dowolną
  metodę `@PostConstruct`, kontener uruchomi te metody i **pominie**
  `onInit()`. Nie zakładaj, że wywołają się oba — wybierz jeden styl na klasę.
- **Dekoratory cyklu życia na metodach prywatnych.** Działają — ale
  intencja jest niejasna. Logika cyklu życia jest częścią publicznego
  kontraktu klasy, nawet jeśli sama metoda jest prywatna.
- **Logika cyklu życia w zwykłych metodach.** Wywołanie `await
  this.warmCache()` z konstruktora lub z odroczonego `setImmediate`
  omija gwarancje kolejności zapewniane przez framework. Użyj
  odpowiedniego hooka.
