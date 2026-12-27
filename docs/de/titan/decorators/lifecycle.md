---
sidebar_position: 2
id: "de/titan/decorators/lifecycle"
slug: "/de/docs/titan/decorators/lifecycle"
title: "Lifecycle-Decorators"
description: "PostConstruct, PreDestroy – und wann Sie Interfaces bevorzugen sollten."
locale: "de"
canonicalId: "titan/decorators/lifecycle"
canonicalSha256: "0e22b7c69adee179"
---

# Lifecycle-Decorators {#lifecycle-decorators}

Lifecycle-Aufgaben lassen sich auf zwei Arten deklarieren: indem Sie die Interfaces `OnInit` / `OnStart` / `OnStop` / `OnDestroy` implementieren oder indem Sie Methoden mit `@PostConstruct` / `@PreDestroy` dekorieren.

Das Framework behandelt beide Varianten identisch. Wählen Sie je nach Absicht.

## `@PostConstruct()` {#postconstruct}

Wird ausgeführt, nachdem der Container die Instanz konstruiert hat – in der nach Abhängigkeiten geordneten `onInit`-Phase. Entspricht der Implementierung von `OnInit.onInit()`.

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

Mehrere `@PostConstruct`-Methoden in einer Klasse werden in der Reihenfolge ihrer Deklaration ausgeführt.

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

Mehrere `@PreDestroy`-Methoden in einer Klasse werden in der Reihenfolge ihrer Deklaration ausgeführt. (Es ist die Abbaureihenfolge *über Instanzen/Module hinweg*, die umgekehrt wird – abhängige Komponenten werden vor ihren Abhängigkeiten abgebaut – und nicht mehrere `@PreDestroy`-Methoden innerhalb einer einzelnen Klasse.)

## Wann die Interface-Form zu bevorzugen ist {#when-to-prefer-the-interface-form}

Die Interface-Form (`implements OnInit`) empfiehlt sich für:

- **Zweckgebundene Lifecycle-Aufgaben** – eine Methode pro Phase mit einer Signatur, die das Typsystem erzwingt.
- **Öffentliche API** – die Klasse deklariert ihre Lifecycle-Beteiligung in ihrer Typsignatur und macht dies für Lesende explizit sichtbar.
- **Tooling-Unterstützung** – IDEs und das Framework können das Interface erkennen und bessere Autovervollständigung sowie Quick-Fixes anbieten.

```typescript
import { Service, type OnInit, type OnDestroy } from '@omnitron-dev/titan';

@Service('users@1.0.0')
class UsersService implements OnInit, OnDestroy {
  async onInit()    { await this.cache.warm(); }
  async onDestroy() { await this.queue.drain(); }
}
```

## Wann Sie Decorators bevorzugen sollten {#when-to-prefer-decorators}

Die Decorator-Form ist nützlich bei:

- **Mehreren Lifecycle-Methoden derselben Art** – wenn in `onInit` zwei Dinge geschehen sollen, die zur besseren Lesbarkeit getrennt sind:

  ```typescript
  @PostConstruct()
  async warmCache() { await this.cache.warm(); }

  @PostConstruct()
  async loadDictionary() { await this.dict.load(); }
  ```

- **Mixin-Patterns** – eine Basisklasse möchte Lifecycle-Verhalten bereitstellen, ohne Unterklassen zur Implementierung eines Interfaces zu zwingen.

## Zuordnung zu Lifecycle-Phasen {#mapping-to-lifecycle-phases}

| Decorator         | Entsprechendes Interface | Phase       |
| ----------------- | ------------------------ | ----------- |
| `@PostConstruct`  | `OnInit.onInit()`        | `onInit`    |
| —                 | `OnStart.onStart()`      | `onStart`   |
| —                 | `OnStop.onStop()`        | `onStop`    |
| `@PreDestroy`     | `OnDestroy.onDestroy()`  | `onDestroy` |

Für `onStart` / `onStop` gibt es kein Decorator-Äquivalent, da die Unterscheidung zwischen `onInit`/`onStart` und `onStop`/`onDestroy` semantisch wichtig ist – das Framework möchte, dass Sie nach Phase wählen, und das Interface erzwingt diese Entscheidung.

Implementieren Sie für `onStart`- / `onStop`-Aufgaben das jeweilige Interface.

## Anti-Patterns {#anti-patterns}

- **Decorators und Interfaces in derselben Klasse mischen.** Für die Init-Phase sind die beiden *nicht* additiv: Besitzt eine Klasse eine beliebige `@PostConstruct`-Methode, führt der Container diese aus und **überspringt** `onInit()`. Verlassen Sie sich nicht darauf, dass beides ausgeführt wird – wählen Sie einen Stil pro Klasse.
- **Lifecycle-Decorators auf privaten Methoden.** Sie funktionieren zwar – aber die Absicht ist unklar. Lifecycle-Aufgaben sind Teil des öffentlichen Vertrags der Klasse, selbst wenn die Methode privat ist.
- **Lifecycle-Aufgaben in regulären Methoden.** Der Aufruf von `await this.warmCache()` aus einem Konstruktor oder aus einem verzögerten `setImmediate` umgeht die Reihenfolgegarantien des Frameworks. Nutzen Sie den vorgesehenen Hook.
