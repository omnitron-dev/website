---
sidebar_position: 2
id: "de/titan/application/lifecycle"
slug: "/de/docs/titan/application/lifecycle"
title: "Lebenszyklus"
description: "OnInit, OnStart, OnStop, OnDestroy – wann jeder Hook ausgelöst wird, in welcher Reihenfolge und was jeweils hineingehört."
locale: "de"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "fec13d8a70aa1a8c"
---

# Lebenszyklus {#lifecycle}

Provider und Module nehmen über klar definierte Hook-Verträge am Anwendungslebenszyklus teil:

- **Provider (`@Injectable()` / `@Service()`)** — Nexus DI ruft bei der Initialisierung
  `onInit()` / `initialize()` / `@PostConstruct` und beim Abbau
  `onDestroy()` / `dispose()` / `@PreDestroy` auf (wenn ein Provider
  sowohl `dispose()` als auch `onDestroy()` definiert, **wird nur `dispose()` ausgeführt**).
  Nexus DI ruft **weder** `onStart()` noch `onStop()` auf Providern auf.
- **Module (`@Module` / `IModule`) und `Application`** — Titan ruft
  `onRegister(app)`, `onStart(app)` und `onStop(app)` auf registrierten `@Module`-Klassen
  sowie Callbacks auf, die über `app.onStart()` und `app.onStop()` registriert wurden.

## Die vier Hooks {#the-four-hooks}

| Interface / Hook | Methode | Eigentümer | Auslösezeitpunkt |
| ---------------- | ------- | ---------- | ---------------- |
| `OnInit` | `onInit()` / `initialize()` | Provider (`@Injectable` / `@Service`) | Nachdem der Container den Provider aufgelöst hat (Eager-Singletons laufen während `Application.create()`); vor `onStart` der Module |
| `IModule` (`OnStart`) | `onStart(app)` | `@Module`-Klassen & `app.onStart()` | Sequenziell in der Abhängigkeitsreihenfolge der Module während `app.start()` (`onRegister(app)` läuft früher bei der Registrierung) |
| `OnDestroy` | `onDestroy()` / `dispose()` | Provider (`@Injectable` / `@Service`) | Während `app.stop()` **vor** `onStop` / `onDestroy` der Module (damit Provider auslaufen können, während moduleigene Pools noch geöffnet bleiben) |
| `IModule` (`OnStop`) | `onStop(app)` | `@Module`-Klassen & `app.onStop()` | Während `app.stop()` **nach** dem Abbau der Provider (`destroyInstances()`), sequenziell in **umgekehrter** Abhängigkeitsreihenfolge der Module, gefolgt vom Netron-Stopp und der Bereinigung |

Das folgende Diagramm zeigt die Hook-Phasen entlang der öffentlichen
`ApplicationState`-Achse (`created → starting → started → stopping →
stopped`, plus `failed`). Das `onInit` von Eager-Providern läuft während
`Application.create()` (alle übrigen Initialisierungen werden während `start()` nachgeholt), und
während `stop()` führt Titan `app.onStop`-Hooks → Shutdown-Tasks → Provider-`onDestroy` / `dispose` → Modul-`onStop` / `onDestroy` → Netron-Stopp →
Bereinigung aus:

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

Implementieren Sie nur diejenigen, die Sie tatsächlich benötigen. Ein Provider ohne Hooks ist völlig in Ordnung —
er wird konstruiert und verwendet; es wird kein Lebenszyklus-Code für ihn ausgeführt.

## Wann welcher Hook verwendet wird {#when-to-use-which}

- **`onInit` (Provider)** — Aufgaben, die einen Zustand erzeugen, auf den die *Konsumenten
  Ihres Konstruktors* angewiesen sind. Cache-Warming, Schema-Validierung,
  Vorkompilierung von Decodern. Läuft, bevor ein von Ihnen abhängiger Provider
  *sein* `onInit` abschließen kann.
- **`onStart` (`@Module` / `app.onStart`)** — Aufgaben, die externe Ressourcen öffnen
  oder Hintergrundaktivitäten starten, sobald die DI-Verdrahtung abgeschlossen ist.
  Datenbank-Verbindungspool, Redis-Client, Registrierung geplanter Jobs,
  Datei-Watcher.
- **`onStop` (`@Module` / `app.onStop`)** — Schließen Sie, was in `onStart` geöffnet wurde.
  Lassen Sie laufende Vorgänge geordnet auslaufen. Brechen Sie Timer ab.
- **`onDestroy` / `dispose` (Provider)** — abschließende Ressourcenbereinigung beim
  Abbau des Containers. Puffer leeren, Handles schließen. **Starten Sie hier keine neuen Aufgaben.**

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

Alle Hook-Methoden dürfen `async` sein. Das Framework wartet jede einzelne Methode per `await` ab. Provider-Hooks nehmen
keine Argumente entgegen; die Modul-Hooks `onRegister` / `onStart` / `onStop` erhalten die
`IApplication`-Instanz.

## Mit Decorators markierte Hooks {#decorator-marked-hooks}

Die Decorator-Entsprechungen zu `OnInit` und `OnDestroy` sind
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

`@PostConstruct` entspricht `OnInit.onInit()`; `@PreDestroy`
entspricht `OnDestroy.onDestroy()` (denken Sie daran: Wenn ein Provider
`dispose()` definiert, ruft Nexus DI `dispose()` anstelle von `onDestroy()` auf). Für die Start-/Stopp-Phasen von Modulen
implementieren Sie `onStart(app)` / `onStop(app)` auf Ihrer `@Module`-Klasse
(oder registrieren Sie `app.onStart()` / `app.onStop()`) — hierfür gibt es keine Decorator-Entsprechungen,
und `onStart` / `onStop` auf `@Injectable()`- oder `@Service()`-Providern
werden von Nexus DI nicht aufgerufen.

## Garantien zur Abhängigkeitsreihenfolge {#dependency-order-guarantees}

Gegeben sei:

```
A   (no deps)
B   depends on A
C   depends on B
D   depends on A
```

Die Lebenszyklus-Reihenfolge lautet:

| Phase     | Reihenfolge                                                    |
| --------- | -------------------------------------------------------------- |
| `onInit` (Provider) | Topologische Abhängigkeitsreihenfolge (`A`, dann `B` und `D` nach `A`, dann `C` nach `B`) |
| `onStart` (Module)  | **Sequenzielle** topologische Modulreihenfolge (`A`, dann `B`, `D`, `C`) |
| `onDestroy` / `dispose` (Provider) | Läuft **vor** `onStop` der Module, sodass auslaufende Provider noch moduleigene Pools nutzen können |
| `onStop` / `onDestroy` (Module) | **Sequenzielle** umgekehrte topologische Modulreihenfolge (`C`, `D`, `B`, dann `A`) |

**Garantie.** Das `onInit` Ihres Providers wird erst aufgerufen, wenn jeder Provider,
von dem Ihr Konstruktor abhängt, sein `onInit` abgeschlossen hat. Beim Herunterfahren werden
DI-Provider abgebaut, bevor Module `onStop` in umgekehrter Abhängigkeitsreihenfolge ausführen,
und Modul-Hooks laufen sequenziell ab (ohne Wettlaufbedingungen mit Geschwistermodulen).

## Fehlersemantik {#failure-semantics}

- **Fehler in `onInit` oder `onStart`** — Der Startvorgang wird abgebrochen. Module,
  die `onStart` bereits abgeschlossen haben, werden über ihr `onStop`
  in umgekehrter Reihenfolge zurückgerollt, der Container wird abgebaut, die App wechselt in den Zustand
  `Failed` und `start()` wird mit dem ursprünglichen Fehler abgelehnt (Modulfehler
  werden mit dem Modulnamen und der fehlgeschlagenen Phase umschlossen).
- **Fehler in `onStop`** — Das Herunterfahren wird fortgesetzt. Der Fehler wird
  mit dem Namen des fehlgeschlagenen Providers protokolliert; das `onStop` des nächsten Providers
  wird ausgeführt. Ein fehlgeschlagenes `onStop` darf keine Ressourcen blockieren,
  die von anderen Providern gehalten werden.
- **Fehler in `onDestroy`** — Wie bei `onStop`. Das phasenweise
  Herunterfahren unterliegt unabhängig davon einem harten Timeout; siehe
  [Herunterfahren](./shutdown.md).

## Lebenszyklus-Hooks auf Anwendungsebene {#application-level-lifecycle-hooks}

Das `IApplication`-Interface stellt außerdem einfache Registrierungsmethoden
für Ad-hoc-Hooks bereit (nicht an einen Provider gebunden):

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

Diese sind nützlich für anwendungsweite Einrichtungsschritte, die zu keinem
einzelnen Modul gehören (z. B. das Einbinden eines Drittanbieter-SDKs).

## Anti-Patterns {#anti-patterns}

- **Sleep-Schleifen in Lebenszyklus-Hooks.** Wenn Sie
  `while (!this.ready) await sleep(100)` schreiben, kehren Sie die
  Abhängigkeit um. Machen Sie das Element, das die Bereitschaft herstellt, zu einer Abhängigkeit
  dieses Providers; das Framework übernimmt die korrekte Reihenfolge für Sie.
- **Provider-übergreifender Zustand in `onInit`.** Das Auslesen des Zustands eines anderen Providers
  während `onInit` führt zu undefiniertem Verhalten — der andere Provider
  hat sein eigenes `onInit` möglicherweise noch nicht abgeschlossen. Verwenden Sie bei Bedarf `onStart` für
  provider-übergreifenden Zustand.
- **Ausnahmen bei wiederholbaren Bedingungen werfen.** Ein geworfener Fehler bricht
  den Startvorgang ab. Wenn eine Datenbank beim Start kurzzeitig nicht erreichbar ist, sollte
  `onStart` einen erneuten Versuch mit Backoff durchführen (verwenden Sie den Helper `computeBackoff`
  in `@omnitron-dev/titan/utils`), anstatt den Prozess abstürzen zu lassen.
- **Eigenständige Shutdown-Koordination.** Wenn Sie Worker außerhalb von `Application` betreiben,
  verwenden Sie `LifecycleController` aus `@omnitron-dev/titan/lifecycle` direkt — siehe
  [Geordnetes Herunterfahren](./shutdown.md#standalone-lifecycle-controller).
- **`onStop` vergessen.** Alles, was Sie in `onStart` geöffnet haben, muss
  in `onStop` geschlossen werden. Das Framework kann Dateideskriptoren,
  Sockets oder Timer-Handles nicht für Sie freigeben.
