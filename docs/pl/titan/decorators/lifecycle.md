---
sidebar_position: 2
id: "pl/titan/decorators/lifecycle"
slug: "/pl/docs/titan/decorators/lifecycle"
title: "Dekoratory cyklu życia"
description: "PostConstruct, PreDestroy — i kiedy warto wybrać interfejsy."
locale: "pl"
canonicalId: "titan/decorators/lifecycle"
canonicalSha256: "0e22b7c69adee179"
---

# Dekoratory cyklu życia {#lifecycle-decorators}

Logikę cyklu życia można zadeklarować na dwa sposoby: implementując
interfejsy `OnInit` / `OnStart` / `OnStop` / `OnDestroy` albo
oznaczając metody dekoratorami `@PostConstruct` / `@PreDestroy`.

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
deklaracji.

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

Wiele metod `@PreDestroy` w jednej klasie uruchamia się w kolejności deklaracji.
(Odwrócona jest kolejność zwalniania *pomiędzy instancjami/modułami* —
komponenty zależne są niszczone przed swoimi zależnościami — a nie wiele
metod `@PreDestroy` w obrębie jednej klasy.)

## Kiedy warto wybrać formę interfejsu {#when-to-prefer-the-interface-form}

Forma interfejsu (`implements OnInit`) jest zalecana w przypadku:

- **Jednorazowej logiki cyklu życia** — jedna metoda na fazę,
  z sygnaturą wymuszaną przez system typów.
- **Publicznego API** — klasa jawnie deklaruje udział w cyklu życia
  w swojej sygnaturze typu, co czyni to czytelnym dla odbiorców.
- **Wsparcia narzędzi** — środowiska IDE oraz framework potrafią wykryć
  interfejs i zaoferować lepsze autouzupełnianie lub szybkie poprawki.

```typescript
import { Service, type OnInit, type OnDestroy } from '@omnitron-dev/titan';

@Service('users@1.0.0')
class UsersService implements OnInit, OnDestroy {
  async onInit()    { await this.cache.warm(); }
  async onDestroy() { await this.queue.drain(); }
}
```

## Kiedy warto wybrać dekoratory {#when-to-prefer-decorators}

Forma dekoratorów przydaje się, gdy:

- **Występuje wiele metod cyklu życia tego samego rodzaju** — chcesz,
  aby w fazie `onInit` wydarzyły się dwie osobne rzeczy, rozdzielone dla czytelności:

  ```typescript
  @PostConstruct()
  async warmCache() { await this.cache.warm(); }

  @PostConstruct()
  async loadDictionary() { await this.dict.load(); }
  ```

- **Stosujesz wzorce mixinów** — klasa bazowa chce posiadać zachowanie
  cyklu życia bez zmuszania podklas do implementowania interfejsu.

## Mapowanie na fazy cyklu życia {#mapping-to-lifecycle-phases}

| Dekorator         | Równoważny interfejs    | Faza        |
| ----------------- | ----------------------- | ----------- |
| `@PostConstruct`  | `OnInit.onInit()`       | `onInit`    |
| —                 | `OnStart.onStart()`     | `onStart`   |
| —                 | `OnStop.onStop()`       | `onStop`    |
| `@PreDestroy`     | `OnDestroy.onDestroy()` | `onDestroy` |

Dla faz `onStart` / `onStop` nie ma odpowiednika w postaci dekoratorów,
ponieważ rozróżnienie między `onInit`/`onStart` oraz `onStop`/`onDestroy`
ma istotne znaczenie semantyczne — framework oczekuje świadomego wyboru
fazy, a interfejs ten wybór wymusza.

W przypadku zadań dla `onStart` / `onStop` zaimplementuj interfejs.

## Antywzorce {#anti-patterns}

- **Mieszanie dekoratorów i interfejsów w tej samej klasie.** Dla fazy
  inicjalizacji oba mechanizmy *nie* sumują się: jeśli klasa posiada
  jakąkolwiek metodę `@PostConstruct`, kontener uruchamia te metody i **pomija**
  `onInit()`. Nie zakładaj, że oba zostaną wywołane — wybierz jeden styl na klasę.
- **Dekoratory cyklu życia na metodach prywatnych.** Działają — ale
  intencja jest niejasna. Logika cyklu życia stanowi część publicznego
  kontraktu klasy, nawet jeśli sama metoda jest prywatna.
- **Logika cyklu życia w zwykłych metodach.** Wywołanie `await
  this.warmCache()` z konstruktora lub z odroczonego `setImmediate`
  omija gwarancje kolejności zapewniane przez framework. Użyj właściwego
  hooka.
