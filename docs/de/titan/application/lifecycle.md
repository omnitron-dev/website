---
sidebar_position: 2
id: "de/titan/application/lifecycle"
slug: "/de/docs/titan/application/lifecycle"
title: "Lebenszyklus"
description: "OnInit, OnStart, OnStop, OnDestroy – wann welcher Hook ausgelöst wird, in welcher Reihenfolge und welche Aufgaben jeweils hineingehören."
locale: "de"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "b5ea167e2bb3a0c1"
---

# Lebenszyklus {#lifecycle}

Jeder Provider im Container kann am Anwendungslebenszyklus teilnehmen. Vier Hook-Interfaces, die in Abhängigkeitsreihenfolge ausgelöst werden und über typisierte Verträge verfügen.

## Die vier Hooks {#the-four-hooks}

| Interface     | Methode           | Wird ausgelöst, wenn                                                                                  |
| ------------- | ----------------- | ----------------------------------------------------------------------------------------------------- |
| `OnInit`      | `onInit()`        | Nachdem der Container den Provider aufgelöst hat; vor `onStart`                                       |
| `OnStart`     | `onStart()`       | Nachdem alle `onInit`-Hooks abgeschlossen sind; sobald die Anwendung in den laufenden Zustand übergeht |
| `OnStop`      | `onStop()`        | Wenn `app.stop()` ausgeführt wird; in **umgekehrter** Abhängigkeitsreihenfolge                        |
| `OnDestroy`   | `onDestroy()`     | Abschließende Bereinigungsphase; nach `onStop`                                                        |

Das folgende Diagramm stellt die Hook-Phasen auf der öffentlichen
`ApplicationState`-Achse (`created → starting → started → stopping →
stopped` sowie `failed`) dar. `onInit` läuft innerhalb des `starting`-Übergangs
(überwiegend während der Eager-Initialisierung – siehe [Bootstrap](./bootstrap.md)):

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
ohne Hooks ist völlig in Ordnung – er wird instanziiert und verwendet;
für ihn wird kein Lebenszyklus-Code ausgeführt.

## Wann welcher Hook verwendet wird {#when-to-use-which}

- **`onInit`** – Aufgaben, die einen Zustand erzeugen, auf den
  *Konsumenten Ihres Konstruktors* angewiesen sind. Cache-Warming,
  Schema-Validierung, Vorkompilierung von Decodern. Läuft ab, bevor ein
  Dienst, der von Ihnen abhängt, *sein* `onInit` abschließen kann.
- **`onStart`** – Aufgaben, die externe Ressourcen öffnen oder
  Hintergrundaktivitäten starten. Datenbank-Connection-Pool, Redis-Client,
  Registrierung geplanter Jobs, File-Watcher.
- **`onStop`** – schließt, was `onStart` geöffnet hat. Laufende Vorgänge
  geordnet abschließen (Drain). Timer abbrechen.
- **`onDestroy`** – abschließende Bereinigung. Puffer leeren. Letzten
  Zustand auf die Festplatte schreiben. **Starten Sie hier keine neuen Aufgaben.**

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
mit `await` auf ihren Abschluss. Die Signaturen lauten `() => void | Promise<void>`.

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

`@PostConstruct` entspricht `OnInit.onInit()`; `@PreDestroy`
entspricht `OnDestroy.onDestroy()`. Für `OnStart` und `OnStop`
implementieren Sie die Interface-Form – es gibt keine Dekorator-Entsprechungen,
was beabsichtigt ist (die Start-/Stop-Grenze ist semantisch eigenständig
und das Interface erzwingt eine bewusste Entscheidung).

## Garantien zur Abhängigkeitsreihenfolge {#dependency-order-guarantees}

Gegeben sei:

```
A   (no deps)
B   depends on A
C   depends on B
D   depends on A
```

Die Lebenszyklus-Reihenfolge lautet:

| Phase       | Reihenfolge                                                                       |
| ----------- | --------------------------------------------------------------------------------- |
| `onInit`    | `A`, danach `B` und `D` parallel, danach `C`                                      |
| `onStart`   | Wie bei `onInit`                                                                  |
| `onStop`    | `C`, danach `B` und `D` parallel, danach `A`                                      |
| `onDestroy` | Umgekehrte Reihenfolge; phasenweise Koordination – siehe [Shutdown](./shutdown.md) |

**Garantie:** Ihr `onInit` wird erst aufgerufen, wenn jeder Provider,
von dem Ihr Konstruktor abhängt, sein `onInit` abgeschlossen hat. Ihr
`onStop` wird aufgerufen, bevor bei irgendeinem Provider, von dem Ihr
Konstruktor abhängt, `onStop` aufgerufen wird.

## Fehlersemantik {#failure-semantics}

- **Fehler in `onInit` oder `onStart`** – der Startvorgang wird abgebrochen.
  Module, die `onStart` bereits abgeschlossen haben, werden über ihr `onStop`
  in umgekehrter Reihenfolge zurückgerollt, der Container wird verworfen
  (disposed), die Anwendung wechselt in den Zustand `Failed` und `start()`
  wird mit dem ursprünglichen Fehler abgelehnt (Modulfehler werden mit dem
  Modulnamen und der fehlgeschlagenen Phase umschlossen).
- **Fehler in `onStop`** – das Herunterfahren wird fortgesetzt. Der Fehler
  wird mit dem Namen des fehlgeschlagenen Providers protokolliert; das
  `onStop` des nächsten Providers wird ausgeführt. Ein fehlgeschlagenes
  `onStop` darf keine Ressourcen anderer Provider blockiert zurücklassen.
- **Fehler in `onDestroy`** – wie bei `onStop`. Das phasenweise Herunterfahren
  unterliegt unabhängig davon einem harten Timeout; siehe
  [Shutdown](./shutdown.md).

## Lebenszyklus-Hooks auf Anwendungsebene {#application-level-lifecycle-hooks}

Das `IApplication`-Interface stellt außerdem einfache
Registrierungsmethoden für Ad-hoc-Hooks bereit (nicht an einen Provider gebunden):

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

Diese sind nützlich für anwendungsweite Einrichtungsschritte, die zu
keinem einzelnen Modul gehören (z. B. das Einbinden eines Drittanbieter-SDKs).

## Anti-Patterns {#anti-patterns}

- **Sleep-Schleifen in Lebenszyklus-Hooks.** Wenn Sie dabei sind,
  `while (!this.ready) await sleep(100)` zu schreiben, kehren Sie die
  Abhängigkeit um. Machen Sie das, was die Bereitschaft herstellt, zu
  einer Abhängigkeit dieses Providers; das Framework übernimmt die
  korrekte Abfolge für Sie.
- **Provider-übergreifender Zustand in `onInit`.** Das Lesen des Zustands
  eines anderen Providers während `onInit` führt zu undefiniertem Verhalten
  – der andere Provider hat sein eigenes `onInit` möglicherweise noch nicht
  abgeschlossen. Verwenden Sie `onStart` für Provider-übergreifenden Zustand,
  wenn es unumgänglich ist.
- **Exceptions bei wiederholbaren Bedingungen werfen.** Ein geworfener Fehler
  bricht den Startvorgang ab. Wenn eine Datenbank beim Start kurzzeitig
  nicht erreichbar ist, sollte `onStart` mit Backoff einen erneuten Versuch
  unternehmen (verwenden Sie den Helfer `computeBackoff` aus `utils/backoff`),
  statt den Prozess abstürzen zu lassen.
- **`onStop` vergessen.** Alles, was Sie in `onStart` geöffnet haben, muss
  in `onStop` geschlossen werden. Das Framework kann Dateideskriptoren,
  Sockets oder Timer-Handles nicht für Sie freigeben.
