---
sidebar_position: 2
id: "de/titan/decorators/lifecycle"
slug: "/de/docs/titan/decorators/lifecycle"
title: "Lifecycle-Dekoratoren"
description: "PostConstruct, PreDestroy – und wann Interfaces vorzuziehen sind."
locale: "de"
canonicalId: "titan/decorators/lifecycle"
canonicalSha256: "4af71983f1b328a7"
---

# Lifecycle-Dekoratoren {#lifecycle-decorators}

Lifecycle-Aufgaben lassen sich auf zwei Arten deklarieren: durch das Implementieren der
Interfaces `OnInit` / `OnDestroy` (exportiert aus `@omnitron-dev/titan` und
`@omnitron-dev/titan/application`) sowie `OnStart` / `OnStop` (exportiert aus
`@omnitron-dev/titan/application`, nicht aus dem Root-Entry) oder
durch das Dekorieren von Methoden mit `@PostConstruct` / `@PreDestroy`.

Das Framework behandelt beide Varianten identisch. Wählen Sie je nach Absicht.

## `@PostConstruct()` {#postconstruct}

Wird ausgeführt, nachdem der Container die Instanz erstellt hat – in der nach Abhängigkeiten
geordneten `onInit`-Phase. Entspricht der Implementierung von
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

Mehrere `@PostConstruct`-Methoden in einer Klasse werden in der Reihenfolge ihrer
Deklaration ausgeführt.

## `@PreDestroy()` {#predestroy}

Wird beim Herunterfahren in der `onDestroy`-Phase ausgeführt. Entspricht der
Implementierung von `OnDestroy.onDestroy()`.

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

Mehrere `@PreDestroy`-Methoden in einer Klasse werden in der Reihenfolge ihrer
Deklaration ausgeführt. (Umgekehrt ist lediglich die Reihenfolge der Freigabe *über Instanzen und Module hinweg* –
abhängige Komponenten werden vor ihren Abhängigkeiten abgebaut –, nicht die Reihenfolge mehrerer
`@PreDestroy`-Methoden innerhalb derselben Klasse.)

## Wann die Interface-Form vorzuziehen ist {#when-to-prefer-the-interface-form}

Die Interface-Form (`implements OnInit`) empfiehlt sich für:

- **Eindeutige Lifecycle-Aufgaben** – eine Methode pro Phase, mit einer
  Signatur, die das Typsystem erzwingt.
- **Öffentliche API** – die Klasse deklariert ihre Lifecycle-Beteiligung in
  ihrer Typsignatur und macht sie für Lesende explizit sichtbar.
- **Tooling-Unterstützung** – IDEs und das Framework können das
  Interface erkennen und bessere Autovervollständigung sowie Quick-Fixes anbieten.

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

> **Provider führen kein `onStart` / `onStop` aus:** Nexus DI ruft auf
> `@Service`- und `@Injectable`-Providern nur `onInit()` / `initialize()` / `@PostConstruct`
> sowie `dispose()` / `onDestroy()` / `@PreDestroy` auf. Platzieren Sie `onStart` /
> `onStop` in `@Module`-Klassen (`IModule`) oder registrieren Sie sie über
> `app.onStart()` / `app.onStop()`.

## Wann Dekoratoren vorzuziehen sind {#when-to-prefer-decorators}

Die Dekorator-Form ist nützlich, wenn:

- **Mehrere Lifecycle-Methoden derselben Art** – Sie möchten, dass bei `onInit`
  zwei Dinge geschehen, die der Lesbarkeit halber getrennt sind:

  ```typescript
  @PostConstruct()
  async warmCache() { await this.cache.warm(); }

  @PostConstruct()
  async loadDictionary() { await this.dict.load(); }
  ```

- **Mixin-Patterns** – eine Basisklasse benötigt Lifecycle-Verhalten,
  ohne Unterklassen zur Implementierung eines Interfaces zu zwingen.

## Zuordnung zu Lifecycle-Phasen {#mapping-to-lifecycle-phases}

| Dekorator         | Entsprechendes Interface | Eigentümer | Phase |
| ----------------- | ------------------------ | ---------- | ----- |
| `@PostConstruct`  | `OnInit.onInit()`    | Provider (`@Injectable` / `@Service`) | `onInit` |
| —                 | `IModule.onStart(app)` / `app.onStart()` | `@Module`-Klassen & `Application` | `onStart` |
| —                 | `IModule.onStop(app)` / `app.onStop()`   | `@Module`-Klassen & `Application` | `onStop` |
| `@PreDestroy`     | `OnDestroy.onDestroy()` / `dispose()`    | Provider (`@Injectable` / `@Service`) | `onDestroy` |

Für `onStart` / `onStop` gibt es kein Dekorator-Äquivalent, da diese Hooks zu
`@Module`-Klassen (`IModule`) und `Application` (`app.onStart` /
`app.onStop`) gehören und nicht zu einzelnen DI-Providern. Implementieren Sie `IModule` in der
Modulklasse oder registrieren Sie `app.onStart()`- / `app.onStop()`-Hooks.

## Anti-Patterns {#anti-patterns}

- **Dekoratoren und Interfaces in derselben Klasse mischen.** Für die
  Init-Phase sind beide *nicht* additiv: Besitzt eine Klasse mindestens eine
  `@PostConstruct`-Methode, führt der Container diese aus und **überspringt**
  `onInit()`. Verlassen Sie sich nicht darauf, dass beide ausgelöst werden – wählen Sie pro Klasse einen Stil.
- **Lifecycle-Dekoratoren auf privaten Methoden.** Das funktioniert zwar – aber die
  Absicht bleibt unklar. Lifecycle-Aufgaben sind Teil des öffentlichen Vertrags der Klasse,
  selbst wenn die Methode privat ist.
- **Lifecycle-Aufgaben in regulären Methoden.** Der Aufruf von `await
  this.warmCache()` aus einem Konstruktor oder einem verzögerten
  `setImmediate` umgeht die Reihenfolgegarantien des Frameworks. Verwenden Sie
  den passenden Hook.
