---
sidebar_position: 2
id: "pl/titan/decorators/lifecycle"
slug: "/pl/docs/titan/decorators/lifecycle"
title: "Dekoratory cyklu życia"
description: "PostConstruct, PreDestroy — oraz kiedy lepiej użyć interfejsów."
locale: "pl"
canonicalId: "titan/decorators/lifecycle"
canonicalSha256: "2d3d86a0072e66b8"
---

# Dekoratory cyklu życia {#lifecycle-decorators}

Logikę cyklu życia można zadeklarować na dwa sposoby: implementując
interfejsy `OnInit` / `OnDestroy` (eksportowane z `@omnitron-dev/titan` oraz
`@omnitron-dev/titan/application`) i `OnStart` / `OnStop` (eksportowane z
`@omnitron-dev/titan/application`, nie z głównego punktu wejścia) albo
dekorując metody za pomocą `@PostConstruct` / `@PreDestroy`.

Framework traktuje oba podejścia identycznie. Wybierz zgodnie z intencją.

## `@PostConstruct()` {#postconstruct}

Uruchamia się po utworzeniu instancji przez kontener, w uporządkowanej
według zależności fazie `onInit`. Odpowiednik implementacji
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

Wiele metod `@PostConstruct` w jednej klasie wykonuje się w kolejności
deklaracji.

## `@PreDestroy()` {#predestroy}

Uruchamia się podczas zamykania, w fazie `onDestroy`. Odpowiednik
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

Wiele metod `@PreDestroy` w jednej klasie wykonuje się w kolejności
deklaracji. (Odwrócona jest kolejność zwalniania zasobów *między instancjami/modułami* —
komponenty zależne są zamykane przed swoimi zależnościami — a nie
kolejność wielu metod `@PreDestroy` w ramach jednej klasy.)

## Kiedy wybrać formę interfejsu {#when-to-prefer-the-interface-form}

Forma interfejsu (`implements OnInit`) jest zalecana w następujących przypadkach:

- **Jednoznaczna logika cyklu życia** — jedna metoda na fazę, z
  sygnaturą wymuszaną przez system typów.
- **Publiczne API** — klasa deklaruje udział w cyklu życia w
  swojej sygnaturze typu, co czyni go jawnym dla czytających kod.
- **Wsparcie narzędzi** — środowiska IDE i framework potrafią wykryć
  interfejs oraz zapewnić lepsze autouzupełnianie i szybkie poprawki.

```typescript
import { Service, type OnInit, type OnDestroy } from '@omnitron-dev/titan';
import type { OnStart, OnStop } from '@omnitron-dev/titan/application';

@Service('users@1.0.0')
class UsersService implements OnInit, OnStart, OnStop, OnDestroy {
  async onInit()    { await this.cache.warm(); }
  async onStart()   { /* open listeners or background loops */ }
  async onStop()    { /* stop accepting work */ }
  async onDestroy() { await this.queue.drain(); }
}
```

## Kiedy wybrać dekoratory {#when-to-prefer-decorators}

Forma z dekoratorami przydaje się, gdy:

- **Wiele metod cyklu życia tego samego rodzaju** — chcesz, aby w fazie
  `onInit` wykonały się dwie rzeczy, rozdzielone dla czytelności:

  ```typescript
  @PostConstruct()
  async warmCache() { await this.cache.warm(); }

  @PostConstruct()
  async loadDictionary() { await this.dict.load(); }
  ```

- **Wzorce mixin** — klasa bazowa chce posiadać zachowanie cyklu życia
  bez zmuszania podklas do implementowania interfejsu.

## Mapowanie na fazy cyklu życia {#mapping-to-lifecycle-phases}

| Dekorator         | Odpowiadający interfejs | Faza        |
| ----------------- | ----------------------- | ----------- |
| `@PostConstruct`  | `OnInit.onInit()`       | `onInit`    |
| —                 | `OnStart.onStart()`     | `onStart`   |
| —                 | `OnStop.onStop()`       | `onStop`    |
| `@PreDestroy`     | `OnDestroy.onDestroy()` | `onDestroy` |

Dla `onStart` / `onStop` nie ma odpowiedników w postaci dekoratorów,
ponieważ rozróżnienie między `onInit`/`onStart` oraz `onStop`/`onDestroy`
jest istotne semantycznie — framework wymaga świadomego wyboru fazy,
a interfejs ten wybór wymusza.

W przypadku zadań w fazach `onStart` / `onStop` zaimplementuj interfejs.

## Antywzorce {#anti-patterns}

- **Mieszanie dekoratorów i interfejsów w tej samej klasie.** Dla fazy
  inicjalizacji oba mechanizmy *nie* sumują się: jeśli klasa ma jakąkolwiek
  metodę `@PostConstruct`, kontener uruchamia je i **pomija**
  `onInit()`. Nie polegaj na wywołaniu obu — wybierz jeden styl na klasę.
- **Dekoratory cyklu życia na metodach prywatnych.** Działają — ale
  intencja jest niejasna. Logika cyklu życia jest częścią publicznego
  kontraktu klasy, nawet jeśli sama metoda jest prywatna.
- **Logika cyklu życia w zwykłych metodach.** Wywołanie `await
  this.warmCache()` z konstruktora lub z odroczonego `setImmediate`
  omija gwarancje kolejności zapewniane przez framework. Użyj
  właściwego hooka.
