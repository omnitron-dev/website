---
sidebar_position: 2
id: "de/titan/application/lifecycle"
slug: "/de/docs/titan/application/lifecycle"
title: "Lebenszyklus"
description: "OnInit, OnStart, OnStop, OnDestroy — wann jeder Hook ausgelöst wird, in welcher Reihenfolge und welche Aufgaben jeweils hineingehören."
locale: "de"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "ef98fa978c99b539"
---

# Lebenszyklus {#lifecycle}

Provider und Module nehmen über klar definierte Hook-Verträge am Lebenszyklus der Anwendung teil:

- **Provider (`@Injectable()` / `@Service()`)** — Nexus DI ruft bei der Initialisierung `onInit()` / `initialize()` / `@PostConstruct` und beim Abbau `onDestroy()` / `dispose()` / `@PreDestroy` auf (wenn ein Provider sowohl `dispose()` als auch `onDestroy()` definiert, **wird nur `dispose()` ausgeführt**). Nexus DI ruft auf Providern **weder** `onStart()` noch `onStop()` auf.
- **Module (`@Module` / `IModule`) und `Application`** — Titan ruft `onRegister(app)`, `onStart(app)` und `onStop(app)` auf registrierten `@Module`-Klassen sowie über `app.onStart()` und `app.onStop()` registrierte Callbacks auf.

## Die vier Hooks {#the-four-hooks}

| Interface / Hook | Methode | Eigentümer | Wann ausgeführt |
| ---------------- | ------- | ---------- | --------------- |
| `OnInit` | `onInit()` / `initialize()` | Provider (`@Injectable` / `@Service`) | Nachdem der Container den Provider aufgelöst hat (Eager-Singletons laufen während `Application.create()`); vor `onStart` der Module |
| `IModule` (`OnStart`) | `onStart(app)` | `@Module`-Klassen & `app.onStart()` | Sequenziell in Modul-Abhängigkeitsreihenfolge während `app.start()` (`onRegister(app)` läuft während `app.start()` unmittelbar vor dem `onStart(app)` jedes Moduls) |
| `OnDestroy` | `onDestroy()` / `dispose()` | Provider (`@Injectable` / `@Service`) | Während `app.stop()` **vor** `onStop` / `onDestroy` der Module (damit Provider laufende Vorgänge abschließen können, während modul-eigene Pools noch geöffnet bleiben) |
| `IModule` (`OnStop`) | `onStop(app)` | `@Module`-Klassen & `app.onStop()` | Während `app.stop()` **nach** dem Abbau der Provider (`destroyInstances()`), sequenziell in **umgekehrter** Modul-Abhängigkeitsreihenfolge, gefolgt vom Stopp von Netron und der Bereinigung |

Das folgende Diagramm zeigt die Hook-Phasen auf der öffentlichen `ApplicationState`-Achse (`created → starting → started → stopping → stopped`, sowie `failed`). Das `onInit` von Eager-Providern läuft während `Application.create()` (wobei verbleibende Initialisierungen während `start()` nachgeholt werden), und während `stop()` führt Titan `app.onStop`-Hooks → Shutdown-Tasks → Provider-`onDestroy` / `dispose` → Modul-`onStop` / `onDestroy` → Netron-Stopp → Bereinigung aus:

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

Implementieren Sie nur die Hooks, die Sie benötigen. Ein Provider ohne Hooks ist völlig in Ordnung — er wird konstruiert und verwendet; es wird kein Lifecycle-Code für ihn ausgeführt.

## Wann welcher Hook verwendet wird {#when-to-use-which}

- **`onInit` (Provider)** — Aufgaben, die den Zustand erzeugen, von dem die *Konsumenten Ihres Konstruktors* abhängen: Cache-Warming, Schema-Validierung, Vorkompilierung von Decodern. Läuft, bevor ein von Ihnen abhängiger Provider *sein eigenes* `onInit` abschließen kann.
- **`onStart` (`@Module` / `app.onStart`)** — Aufgaben, die externe Ressourcen öffnen oder Hintergrundaktivitäten starten, sobald die DI-Verdrahtung abgeschlossen ist: Datenbank-Connection-Pool, Redis-Client, Registrierung geplanter Jobs, File-Watcher.
- **`onStop` (`@Module` / `app.onStop`)** — Schließen von allem, was in `onStart` geöffnet wurde. Laufende Vorgänge geordnet abschließen (Drain). Timer abbrechen.
- **`onDestroy` / `dispose` (Provider)** — Abschließende Ressourcenbereinigung während des Container-Abbaus. Puffer leeren (Flush), Handles schließen. **Starten Sie hier keine neuen Aufgaben.**

## Hook-Signaturen {#hook-signatures}

Provider implementieren `onInit()` / `onDestroy()` (oder `@PostConstruct` / `@PreDestroy`):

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

Alle Hook-Methoden dürfen `async` sein. Das Framework wartet jeweils auf deren Abschluss (`await`). Provider-Hooks erhalten keine Argumente; die Modul-Hooks `onRegister` / `onStart` / `onStop` erhalten die `IApplication`-Instanz.

## Mit Dekoratoren markierte Hooks {#decorator-marked-hooks}

Die Dekorator-Entsprechungen zu `OnInit` und `OnDestroy` sind `@PostConstruct` und `@PreDestroy`:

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

`@PostConstruct` entspricht `OnInit.onInit()`; `@PreDestroy` entspricht `OnDestroy.onDestroy()` (denken Sie daran: Wenn ein Provider `dispose()` definiert, ruft Nexus DI `dispose()` anstelle von `onDestroy()` auf). Für die Start-/Stopp-Phasen von Modulen implementieren Sie `onStart(app)` / `onStop(app)` auf Ihrer `@Module`-Klasse (oder registrieren `app.onStart()` / `app.onStop()`) — dafür gibt es keine Dekorator-Entsprechungen, und `onStart` / `onStop` auf `@Injectable()`- oder `@Service()`-Providern werden von Nexus DI nicht aufgerufen.

## Garantien zur Abhängigkeitsreihenfolge {#dependency-order-guarantees}

Gegeben sei:

```
A   (no deps)
B   depends on A
C   depends on B
D   depends on A
```

Die Lebenszyklus-Reihenfolge ist:

| Phase     | Reihenfolge                                                    |
| --------- | -------------------------------------------------------------- |
| `onInit` (Provider) | Topologische Abhängigkeitsreihenfolge (`A`, dann `B` und `D` nach `A`, dann `C` nach `B`) |
| `onStart` (Module)  | **Sequenzielle** topologische Modulreihenfolge (`A`, dann `B`, `D`, `C`) |
| `onDestroy` / `dispose` (Provider) | Läuft **vor** dem `onStop` der Module, damit abzubauende Provider weiterhin modul-eigene Pools nutzen können |
| `onStop` / `onDestroy` (Module) | **Sequenzielle** umgekehrte topologische Modulreihenfolge (`C`, `D`, `B`, dann `A`) |

**Garantie.** Das `onInit` Ihres Providers wird erst aufgerufen, wenn jeder Provider, von dem Ihr Konstruktor abhängt, sein `onInit` abgeschlossen hat. Beim Herunterfahren werden DI-Provider abgebaut, bevor Module `onStop` in umgekehrter Abhängigkeitsreihenfolge ausführen, und Modul-Hooks werden sequenziell ausgeführt (niemals im Wettlauf mit Geschwistermodulen).

## Fehlersemantik {#failure-semantics}

- **Fehler in `onInit` oder `onStart`** — ein Eager-Singleton-Provider, dessen `onInit` während `eagerlyInitialize()` von `Application.create()` eine Exception wirft, lässt `Application.create()` sofort fehlschlagen (während verbleibende Hooks, die von `container.initialize()` am Ende von `start()` nachgeholt werden, Fehler abfangen und protokollieren, ohne den Start abzubrechen). Ein Fehler in `onStart` eines Moduls oder der App bricht den Startvorgang ab: Module, die `onStart` bereits abgeschlossen haben, werden über ihr `onStop` in umgekehrter Reihenfolge zurückgerollt, der Container wird abgebaut, die App wechselt in den Zustand `Failed`, und `start()` schlägt mit dem ursprünglichen Fehler fehl (Modulfehler werden mit dem Modulnamen und der fehlgeschlagenen Phase umschlossen).
- **Fehler in `onStop`** — während eines geordneten Herunterfahrens (dem Standardverhalten) werden Fehler in `onStop` von Modulen protokolliert und das Herunterfahren wird fortgesetzt, sodass ein fehlerhaftes Modul keine von anderen Modulen gehaltenen Ressourcen verwaist zurücklässt. Der Aufruf von `app.stop({ graceful: false })` (ohne `force: true`) wirft Fehler aus `onStop` der Module erneut.
- **Fehler in `onDestroy`** — wie beim geordneten `onStop`. Das phasenweise Herunterfahren unterliegt unabhängig davon einem festen Timeout; siehe [Herunterfahren](./shutdown.md).

## Lifecycle-Hooks auf Anwendungsebene {#application-level-lifecycle-hooks}

Das `IApplication`-Interface bietet außerdem einfache Registrierungsmethoden für Ad-hoc-Hooks (nicht an einen Provider gebunden):

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

Diese sind nützlich für anwendungsweite Einrichtungsschritte, die zu keinem einzelnen Modul gehören (z. B. das Einbinden eines Drittanbieter-SDKs).

## Anti-Patterns {#anti-patterns}

- **Sleep-Schleifen in Lifecycle-Hooks.** Wenn Sie sich dabei ertappen, `while (!this.ready) await sleep(100)` zu schreiben, kehren Sie die Abhängigkeit um. Machen Sie das, was die Bereitschaft herstellt, zu einer Abhängigkeit dieses Providers; das Framework sequenziert es dann für Sie.
- **Provider-übergreifender Zustand in `onInit`.** Das Lesen des Zustands eines anderen Providers während `onInit` führt zu undefiniertem Verhalten — der andere Provider hat sein eigenes `onInit` möglicherweise noch nicht abgeschlossen. Verwenden Sie `onStart` für provider-übergreifenden Zustand, falls erforderlich.
- **Exceptions bei wiederholbaren Bedingungen werfen.** Ein geworfener Fehler bricht den Startvorgang ab. Wenn eine Datenbank beim Booten kurzzeitig nicht verfügbar ist, sollte `onStart` mit Backoff erneut versuchen (nutzen Sie den `computeBackoff`-Helper in `@omnitron-dev/titan/utils`), anstatt den Prozess abstürzen zu lassen.
- **Eigenständige Shutdown-Koordination.** Wenn Sie Worker außerhalb von `Application` ausführen, verwenden Sie `LifecycleController` direkt aus `@omnitron-dev/titan/lifecycle` — siehe [Geordnetes Herunterfahren](./shutdown.md#standalone-lifecycle-controller).
- **`onStop` vergessen.** Alles, was Sie in `onStart` geöffnet haben, muss in `onStop` wieder geschlossen werden. Das Framework kann Dateideskriptoren, Sockets oder Timer-Handles nicht für Sie freigeben.
