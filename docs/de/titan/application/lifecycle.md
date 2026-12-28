---
sidebar_position: 2
id: "de/titan/application/lifecycle"
slug: "/de/docs/titan/application/lifecycle"
title: "Lebenszyklus"
description: "OnInit, OnStart, OnStop, OnDestroy — wann welcher Hook ausgelöst wird, in welcher Reihenfolge und was jeweils hineingehört."
locale: "de"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "c0e808edbfef529f"
---

# Lebenszyklus {#lifecycle}

Jeder Provider im Container kann am Lebenszyklus der Anwendung
teilnehmen. Vier Hook-Interfaces, die in Abhängigkeitsreihenfolge
ausgelöst werden, mit typisierten Verträgen.

## Die vier Hooks {#the-four-hooks}

| Interface     | Methode           | Wird ausgelöst, wenn                                                                        |
| ------------- | ----------------- | ------------------------------------------------------------------------------------------- |
| `OnInit`      | `onInit()`        | Nachdem der Container den Provider aufgelöst hat; vor `onStart`                             |
| `OnStart`     | `onStart()`       | Nachdem alle `onInit` abgeschlossen sind; sobald die App in den laufenden Zustand wechselt  |
| `OnStop`      | `onStop()`        | Wenn `app.stop()` ausgeführt wird; **umgekehrte** Abhängigkeitsreihenfolge                  |
| `OnDestroy`   | `onDestroy()`     | Abschließende Bereinigungsphase; nach `onStop`                                              |

Das folgende Diagramm zeigt die Hook-Phasen auf der öffentlichen
`ApplicationState`-Achse (`created → starting → started → stopping →
stopped` sowie `failed`). `onInit` läuft innerhalb des
`starting`-Übergangs (größtenteils während der Eager-Initialisierung —
siehe [Bootstrap](./bootstrap.md)):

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

Implementieren Sie nur die Hooks, die Sie benötigen. Ein Provider ohne
Hooks ist völlig in Ordnung — er wird konstruiert und verwendet; es
wird kein Lebenszyklus-Code für ihn ausgeführt.

## Wann welcher Hook verwendet wird {#when-to-use-which}

- **`onInit`** — Arbeit, die einen Zustand erzeugt, von dem die
  *Konsumenten Ihres Konstruktors* abhängen. Cache-Warming,
  Schema-Validierung, Vorab-Kompilierung von Decodern. Läuft, bevor
  ein Service, der von Ihnen abhängt, *sein* `onInit` abschließen kann.
- **`onStart`** — Arbeit, die externe Ressourcen öffnet oder
  Hintergrundaktivitäten startet. Datenbank-Verbindungspool,
  Redis-Client, Registrierung geplanter Jobs, File-Watcher.
- **`onStop`** — schließen, was `onStart` geöffnet hat. Laufende
  Vorgänge geordnet abschließen. Timer abbrechen.
- **`onDestroy`** — abschließende Bereinigung. Puffer leeren. Letzten
  Zustand auf die Festplatte schreiben. **Starten Sie hier keine neuen
  Aufgaben.**

## Hook-Signaturen {#hook-signatures}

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

Alle vier Methoden dürfen `async` sein. Das Framework wartet jeweils
auf ihren Abschluss. Die Signaturen lauten `() => void | Promise<void>`.

## Mit Decorators markierte Hooks {#decorator-marked-hooks}

Die Decorator-Äquivalente zu `OnInit` und `OnDestroy` sind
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
entspricht `OnDestroy.onDestroy()`. Für `OnStart` und `OnStop`
implementieren Sie die Interface-Form — es gibt keine
Decorator-Äquivalente, was beabsichtigt ist (die Start/Stop-Grenze ist
semantisch eigenständig und das Interface erzwingt die bewusste
Entscheidung).

## Garantien zur Abhängigkeitsreihenfolge {#dependency-order-guarantees}

Gegeben sei:

```
A   (no deps)
B   depends on A
C   depends on B
D   depends on A
```

Die Lebenszyklus-Reihenfolge lautet:

| Phase       | Reihenfolge                                                                        |
| ----------- | ---------------------------------------------------------------------------------- |
| `onInit`    | `A`, dann `B` und `D` parallel, dann `C`                                           |
| `onStart`   | Identisch mit `onInit`                                                             |
| `onStop`    | `C`, dann `B` und `D` parallel, dann `A`                                           |
| `onDestroy` | Umgekehrte Reihenfolge; phasenweise Koordination — siehe [Shutdown](./shutdown.md) |

**Garantie.** Ihr `onInit` wird erst aufgerufen, wenn jeder Provider,
von dem Ihr Konstruktor abhängt, sein `onInit` abgeschlossen hat. Ihr
`onStop` wird aufgerufen, bevor bei irgendeinem Provider, von dem Ihr
Konstruktor abhängt, `onStop` aufgerufen wird.

## Fehlersemantik {#failure-semantics}

- **Fehler in `onInit` oder `onStart`** — der Startvorgang wird
  abgebrochen. Module, die `onStart` bereits abgeschlossen haben,
  werden über ihr `onStop` in umgekehrter Reihenfolge zurückgerollt,
  der Container wird freigegeben, die App wechselt in den Zustand
  `Failed`, und `start()` wird mit dem ursprünglichen Fehler abgelehnt
  (Modulfehler werden mit dem Modulnamen und der fehlgeschlagenen Phase
  umhüllt).
- **Fehler in `onStop`** — das Herunterfahren wird fortgesetzt. Der
  Fehler wird mit dem Namen des fehlgeschlagenen Providers
  protokolliert; das `onStop` des nächsten Providers wird ausgeführt. Ein
  fehlgeschlagenes `onStop` darf keine Ressourcen blockieren, die von
  anderen Providern gehalten werden.
- **Fehler in `onDestroy`** — identisch mit `onStop`. Das phasenweise
  Herunterfahren hat ohnehin ein hartes Zeitlimit; siehe
  [Shutdown](./shutdown.md).

## Lebenszyklus-Hooks auf Anwendungsebene {#application-level-lifecycle-hooks}

Das `IApplication`-Interface stellt außerdem einfache
Registrierungsmethoden für Ad-hoc-Hooks bereit (nicht an einen Provider
gebunden):

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

Diese sind nützlich für anwendungsweites Setup, das zu keinem einzelnen
Modul gehört (z. B. das Einbinden eines Drittanbieter-SDKs).

## Anti-Patterns {#anti-patterns}

- **Sleep-Schleifen in Lebenszyklus-Hooks.** Wenn Sie dabei sind,
  `while (!this.ready) await sleep(100)` zu schreiben, kehren Sie die
  Abhängigkeit um. Machen Sie das, was die Bereitschaft herstellt, zu
  einer Abhängigkeit dieses Providers; das Framework übernimmt die
  Reihenfolge für Sie.
- **Provider-übergreifender Zustand in `onInit`.** Das Lesen des
  Zustands eines anderen Providers während `onInit` führt zu
  undefiniertem Verhalten — der andere Provider hat sein eigenes
  `onInit` möglicherweise noch nicht abgeschlossen. Nutzen Sie
  `onStart` für Provider-übergreifenden Zustand, wenn es nötig ist.
- **Werfen von Fehlern bei wiederholbaren Bedingungen.** Ein
  geworfener Fehler bricht den Startvorgang ab. Wenn eine Datenbank beim
  Booten kurzzeitig nicht erreichbar ist, sollte `onStart` mit Backoff
  erneut versuchen (nutzen Sie den `computeBackoff`-Helfer in
  `@omnitron-dev/titan/utils`), statt den Prozess abstürzen zu lassen.
- **Eigenständige Shutdown-Koordination.** Wenn Sie Worker außerhalb
  von `Application` ausführen, verwenden Sie `LifecycleController` aus
  `@omnitron-dev/titan/lifecycle` direkt — siehe
  [Geordnetes Herunterfahren](./shutdown.md#standalone-lifecycle-controller).
- **Vergessen von `onStop`.** Alles, was Sie in `onStart` geöffnet
  haben, muss in `onStop` wieder geschlossen werden. Das Framework kann
  Dateideskriptoren, Sockets oder Timer-Handles nicht für Sie
  freigeben.
