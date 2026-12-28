---
sidebar_position: 2
id: "de/titan/decorators/lifecycle"
slug: "/de/docs/titan/decorators/lifecycle"
title: "Lifecycle-Dekoratoren"
description: "PostConstruct, PreDestroy — und wann Interfaces vorzuziehen sind."
locale: "de"
canonicalId: "titan/decorators/lifecycle"
canonicalSha256: "2d3d86a0072e66b8"
---

# Lifecycle-Dekoratoren {#lifecycle-decorators}

Lifecycle-Aufgaben lassen sich auf zwei Arten deklarieren: Entweder durch Implementieren der Interfaces `OnInit` / `OnDestroy` (exportiert aus `@omnitron-dev/titan` und `@omnitron-dev/titan/application`) sowie `OnStart` / `OnStop` (exportiert aus `@omnitron-dev/titan/application`, nicht aus dem Root-Einstiegspunkt) oder durch Dekorieren von Methoden mit `@PostConstruct` / `@PreDestroy`.

Das Framework behandelt beide Varianten identisch. Entscheiden Sie nach Ihrer Absicht.

## `@PostConstruct()` {#postconstruct}

Wird ausgeführt, nachdem der Container die Instanz erstellt hat, in der nach Abhängigkeiten geordneten `onInit`-Phase. Entspricht der Implementierung von `OnInit.onInit()`.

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

Mehrere `@PostConstruct`-Methoden in einer Klasse werden in der Deklarationsreihenfolge ausgeführt.

## `@PreDestroy()` {#predestroy}

Wird beim Herunterfahren in der `onDestroy`-Phase ausgeführt. Entspricht der Implementierung von `OnDestroy.onDestroy()`.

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

Mehrere `@PreDestroy`-Methoden in einer Klasse werden in der Deklarationsreihenfolge ausgeführt. (Umgekehrt ist die Bereinigungsreihenfolge *über Instanzen/Module hinweg* — abhängige Komponenten werden vor ihren Abhängigkeiten abgebaut —, nicht die Reihenfolge mehrerer `@PreDestroy`-Methoden innerhalb einer einzelnen Klasse.)

## Wann die Interface-Form vorzuziehen ist {#when-to-prefer-the-interface-form}

Die Interface-Form (`implements OnInit`) empfiehlt sich für:

- **Klar abgegrenzte Lifecycle-Aufgaben** — eine Methode pro Phase mit einer vom Typsystem erzwungenen Signatur.
- **Öffentliche API** — die Klasse deklariert die Lifecycle-Beteiligung in ihrer Typsignatur und macht sie für Lesende explizit.
- **Tooling-Unterstützung** — IDEs und das Framework können das Interface erkennen und bessere Autovervollständigung sowie Quick-Fixes anbieten.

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

## Wann Dekoratoren vorzuziehen sind {#when-to-prefer-decorators}

Die Dekorator-Form ist nützlich, wenn:

- **Mehrere Lifecycle-Methoden derselben Art** — Sie möchten, dass bei `onInit` zwei Dinge passieren, die aus Gründen der Lesbarkeit getrennt sind:

  ```typescript
  @PostConstruct()
  async warmCache() { await this.cache.warm(); }

  @PostConstruct()
  async loadDictionary() { await this.dict.load(); }
  ```

- **Mixin-Muster** — eine Basisklasse möchte Lifecycle-Verhalten bereitstellen, ohne Unterklassen zur Implementierung eines Interfaces zu zwingen.

## Zuordnung zu Lifecycle-Phasen {#mapping-to-lifecycle-phases}

| Dekorator         | Entsprechendes Interface | Phase       |
| ----------------- | ------------------------ | ----------- |
| `@PostConstruct`  | `OnInit.onInit()`        | `onInit`    |
| —                 | `OnStart.onStart()`      | `onStart`   |
| —                 | `OnStop.onStop()`        | `onStop`    |
| `@PreDestroy`     | `OnDestroy.onDestroy()`  | `onDestroy` |

Für `onStart` / `onStop` gibt es kein Dekorator-Äquivalent, da die Unterscheidung zwischen `onInit`/`onStart` und `onStop`/`onDestroy` semantisch wichtig ist — das Framework erwartet, dass Sie sich gezielt für eine Phase entscheiden, und das Interface erzwingt diese Wahl.

Implementieren Sie für `onStart`- / `onStop`-Aufgaben das jeweilige Interface.

## Anti-Patterns {#anti-patterns}

- **Mischen von Dekoratoren und Interfaces in derselben Klasse.** In der Init-Phase wirken die beiden *nicht* additiv: Besitzt eine Klasse mindestens eine `@PostConstruct`-Methode, führt der Container diese aus und **überspringt** `onInit()`. Verlassen Sie sich nicht darauf, dass beide ausgeführt werden — wählen Sie einen Stil pro Klasse.
- **Lifecycle-Dekoratoren auf privaten Methoden.** Sie funktionieren zwar — aber die Absicht bleibt unklar. Lifecycle-Aufgaben sind Teil des öffentlichen Vertrags der Klasse, selbst wenn die Methode privat ist.
- **Lifecycle-Aufgaben in regulären Methoden.** Der Aufruf von `await this.warmCache()` aus einem Konstruktor oder einem verzögerten `setImmediate` umgeht die Reihenfolge-Garantien des Frameworks. Verwenden Sie den vorgesehenen Hook.
