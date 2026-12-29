---
sidebar_position: 2
id: "de/titan/application/lifecycle"
slug: "/de/docs/titan/application/lifecycle"
title: "Lebenszyklus"
description: "OnInit, OnStart, OnStop, OnDestroy — wann welcher Hook ausgelöst wird, in welcher Reihenfolge und was in jeden gehört."
locale: "de"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "a667f3c504f9638b"
---

# Lebenszyklus {#lifecycle}

Provider und Module nehmen über klar definierte Hook-Verträge am
Anwendungslebenszyklus teil:

- **Provider (`@Injectable()` / `@Service()`)** — Nexus DI ruft bei der
  Initialisierung `onInit()` / `initialize()` / `@PostConstruct` und beim
  Abbau `onDestroy()` / `dispose()` / `@PreDestroy` auf (definiert ein Provider
  sowohl `dispose()` als auch `onDestroy()`, **wird ausschließlich `dispose()`
  ausgeführt**). Nexus DI ruft auf Providern **weder** `onStart()` **noch**
  `onStop()` auf.
- **Module (`@Module` / `IModule`) und `Application`** — Titan ruft
  `onRegister(app)`, `onStart(app)` und `onStop(app)` auf registrierten
  `@Module`-Klassen sowie über `app.onStart()` und `app.onStop()`
  registrierte Callbacks auf.

## Die vier Hooks {#the-four-hooks}

| Schnittstelle / Hook | Methode | Eigentümer | Wird ausgelöst, wenn |
| -------------------- | ------- | ---------- | -------------------- |
| `OnInit` | `onInit()` / `initialize()` | Provider (`@Injectable` / `@Service`) | Nachdem der Container den Provider aufgelöst hat; vor dem `onStart` der Module |
| `IModule` (`OnStart`) | `onStart(app)` | `@Module`-Klassen & `app.onStart()` | Nach dem Eager-`onInit` der Provider; sobald die App in den laufenden Zustand eintritt (`onRegister(app)` läuft früher während der Registrierung) |
| `IModule` (`OnStop`) | `onStop(app)` | `@Module`-Klassen & `app.onStop()` | Wenn `app.stop()` ausgeführt wird; in **umgekehrter** Modulabhängigkeitsreihenfolge |
| `OnDestroy` | `onDestroy()` / `dispose()` | Provider (`@Injectable` / `@Service`) | Abschließende Entsorgungsphase des DI-Containers; nach `onStop` |

Das folgende Diagramm zeigt die Hook-Phasen auf der öffentlichen
`ApplicationState`-Achse (`created → starting → started → stopping →
stopped` sowie `failed`). `onInit` läuft innerhalb des `starting`-Übergangs
(größtenteils während der Eager-Initialisierung — siehe [Bootstrap](./bootstrap.md)):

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

Implementieren Sie nur die Hooks, die Sie tatsächlich benötigen. Ein Provider
ganz ohne Hooks ist völlig in Ordnung — er wird konstruiert und verwendet,
ohne dass Lebenszyklus-Code für ihn ausgeführt wird.

## Wann welcher Hook zu verwenden ist {#when-to-use-which}

- **`onInit` (Provider)** — Aufgaben, die einen Zustand herstellen, von dem die
  *Konsumenten Ihres Konstruktors* abhängen: Cache-Warmup, Schema-Validierung,
  Decoder-Vorkompilierung. Läuft, bevor ein von Ihnen abhängiger Provider
  *sein* `onInit` abschließen kann.
- **`onStart` (`@Module` / `app.onStart`)** — Aufgaben, die externe Ressourcen
  öffnen oder Hintergrundaktivitäten starten, sobald die DI-Verdrahtung
  abgeschlossen ist: Datenbank-Connection-Pool, Redis-Client, Registrierung
  geplanter Jobs, File-Watcher.
- **`onStop` (`@Module` / `app.onStop`)** — schließen Sie alles, was in `onStart`
  geöffnet wurde. Lassen Sie laufende Vorgänge geordnet auslaufen. Brechen
  Sie Timer ab.
- **`onDestroy` / `dispose` (Provider)** — abschließende Ressourcenbereinigung
  während der Container-Entsorgung. Puffer leeren, Handles schließen.
  **Starten Sie hier keine neuen Aufgaben.**

## Hook-Signaturen {#hook-signatures}

Provider implementieren `onInit()` / `onDestroy()` (oder `@PostConstruct` /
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

Alle Hook-Methoden dürfen `async` sein; das Framework wartet jeweils mit `await`
auf sie. Provider-Hooks nehmen keine Parameter entgegen; die Modul-Hooks
`onRegister` / `onStart` / `onStop` erhalten die `IApplication`-Instanz.

## Mit Dekoratoren markierte Hooks {#decorator-marked-hooks}

Die Dekorator-Entsprechungen zu `OnInit` und `OnDestroy` sind
`@PostConstruct` und `@PreDestroy`:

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

`@PostConstruct` entspricht `OnInit.onInit()`; `@PreDestroy` entspricht
`OnDestroy.onDestroy()` (denken Sie daran: definiert ein Provider `dispose()`,
ruft Nexus DI `dispose()` statt `onDestroy()` auf). Für die Start- und Stopp-Phasen
von Modulen implementieren Sie `onStart(app)` / `onStop(app)` auf Ihrer `@Module`-Klasse
(oder registrieren Sie `app.onStart()` / `app.onStop()`) — dafür gibt es keine
Dekorator-Entsprechungen, und `onStart` / `onStop` auf `@Injectable()`- oder
`@Service()`-Providern werden von Nexus DI nicht aufgerufen.

## Garantien zur Abhängigkeitsreihenfolge {#dependency-order-guarantees}

Gegeben sei:

```
A   (no deps)
B   depends on A
C   depends on B
D   depends on A
```

Die Lebenszyklus-Reihenfolge lautet:

| Phase       | Reihenfolge                                                      |
| ----------- | ---------------------------------------------------------------- |
| `onInit`    | `A`, dann `B` und `D` parallel, dann `C`                         |
| `onStart`   | Wie `onInit`                                                     |
| `onStop`    | `C`, dann `B` und `D` parallel, dann `A`                         |
| `onDestroy` | Umgekehrte Reihenfolge; phasenweise Koordination — siehe [Shutdown](./shutdown.md) |

**Garantie.** Ihr `onInit` wird erst aufgerufen, wenn jeder Provider, von dem
Ihr Konstruktor abhängt, sein `onInit` abgeschlossen hat. Ihr `onStop` wird
aufgerufen, bevor bei irgendeinem Provider, von dem Ihr Konstruktor abhängt,
`onStop` aufgerufen wird.

## Fehlersemantik {#failure-semantics}

- **Fehler in `onInit` oder `onStart`** — der Startvorgang wird abgebrochen.
  Module, die `onStart` bereits abgeschlossen haben, werden in umgekehrter
  Reihenfolge über ihr `onStop` zurückgerollt, der Container wird entsorgt, die
  Anwendung wechselt in den Zustand `Failed` und `start()` lehnt mit dem
  ursprünglichen Fehler ab (Modulfehler werden mit dem Modulnamen und der
  fehlgeschlagenen Phase umschlossen).
- **Fehler in `onStop`** — der Shutdown wird fortgesetzt. Der Fehler wird
  zusammen mit dem Namen des fehlgeschlagenen Providers protokolliert; das
  `onStop` des nächsten Providers wird ausgeführt. Ein fehlgeschlagenes `onStop`
  darf keine Ressourcen anderer Provider blockieren oder zurücklassen.
- **Fehler in `onDestroy`** — wie bei `onStop`. Der phasenweise Shutdown
  unterliegt ohnehin einem harten Timeout; siehe [Shutdown](./shutdown.md).

## Lebenszyklus-Hooks auf Anwendungsebene {#application-level-lifecycle-hooks}

Die Schnittstelle `IApplication` stellt außerdem einfache Registrierungsmethoden
für Ad-hoc-Hooks bereit (die an keinen Provider gebunden sind):

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

Diese eignen sich für die Einrichtung auf App-Ebene, die keinem einzelnen
Modul zuzuordnen ist (z. B. das Einbinden eines Drittanbieter-SDKs).

## Anti-Patterns {#anti-patterns}

- **Sleep-Schleifen in Lebenszyklus-Hooks.** Wenn Sie sich dabei ertappen,
  `while (!this.ready) await sleep(100)` zu schreiben, kehren Sie die Abhängigkeit
  um. Machen Sie das, was die Bereitschaft herstellt, zu einer Abhängigkeit dieses
  Providers; das Framework übernimmt dann die korrekte Sequenzierung für Sie.
- **Provider-übergreifender Zustand in `onInit`.** Das Lesen des Zustands eines
  anderen Providers während `onInit` führt zu undefiniertem Verhalten — der andere
  Provider hat sein eigenes `onInit` möglicherweise noch nicht abgeschlossen.
  Nutzen Sie im Bedarfsfall `onStart` für provider-übergreifenden Zustand.
- **Exceptions für wiederholbare Fehlerzustände.** Ein geworfener Fehler bricht
  den Startvorgang ab. Ist eine Datenbank beim Booten kurzzeitig nicht erreichbar,
  sollte `onStart` einen erneuten Versuch mit Backoff unternehmen (verwenden Sie
  dafür den Helper `computeBackoff` aus `@omnitron-dev/titan/utils`), statt den
  Prozess abstürzen zu lassen.
- **Eigenständige Shutdown-Koordination.** Wenn Sie Worker außerhalb von
  `Application` ausführen, verwenden Sie `LifecycleController` aus
  `@omnitron-dev/titan/lifecycle` direkt — siehe
  [Graceful Shutdown](./shutdown.md#standalone-lifecycle-controller).
- **`onStop` vergessen.** Alles, was Sie in `onStart` geöffnet haben, muss in
  `onStop` wieder geschlossen werden. Das Framework kann Dateideskriptoren,
  Sockets oder Timer-Handles nicht für Sie freigeben.
