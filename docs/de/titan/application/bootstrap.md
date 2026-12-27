---
sidebar_position: 1
id: "de/titan/application/bootstrap"
slug: "/de/docs/titan/application/bootstrap"
title: "Bootstrap-Prozess"
description: "Wie Application.create und start tatsächlich ablaufen."
locale: "de"
canonicalId: "titan/application/bootstrap"
canonicalSha256: "0fa8ebb009e6c831"
---

# Bootstrap-Prozess {#bootstrap}

Der Bootstrap-Prozess bildet die Brücke zwischen „Ich habe eine Klasse“ und „Ich habe einen laufenden Service“. Er umfasst drei Schritte in genau dieser Reihenfolge.

```mermaid
sequenceDiagram
  participant Code as Your code
  participant App as Application
  participant Cont as Container
  participant Mods as Modules
  participant Prov as Providers
  participant Net as Netron / Transports

  Code->>App: Application.create({ modules: [AppModule] })
  App->>Cont: new Container()
  App->>Mods: register core + AppModule + transitive imports
  Mods->>Cont: register providers
  Cont->>Cont: analyse graph, detect cycles
  App->>Prov: eagerly init singletons
  App-->>Code: Application (state: Created)

  Code->>App: app.start()
  App->>Prov: onInit (dep order)
  App->>Prov: onStart (dep order)
  App->>Net: bind transports (if configured)
  App-->>Code: state: Started
```

## Schritt 1 — `Application.create(...)` {#step-1--applicationcreate}

Zwei Überladungen:

```typescript
// Form 1: module-first.
Application.create(AppModule, options?)

// Form 2: options-only — matches the canonical README example.
Application.create({ modules: [AppModule], ...otherOptions })
```

Zugehörige Hilfsfunktionen:

```typescript
import { createApp, createAndStartApp } from '@omnitron-dev/titan';

createApp           // sync new Application(options) — constructor only;
                    // core/extra modules register lazily on start()
createAndStartApp   // create + start in one call (see Step 2)
```

> **`createApp` ist nicht `Application.create`.** Das vom Paket-Root
> exportierte `createApp` ist ein schlanker synchroner Wrapper um den
> Konstruktor (`new Application(options)`). Es registriert **weder**
> ein Hauptmodul noch Kernmodule und führt auch kein Auto-Discovery aus
> — diese Schritte erfolgen innerhalb der asynchronen
> `Application.create`-Factory (oder verzögert während `start()`).
> Verwenden Sie `Application.create({ modules: [...] })`, wenn Sie die
> vollständige Verdrahtung von Anfang an wünschen. (Es gibt ein
> separates `createApp` in der Simple API von
> `@omnitron-dev/titan/application`, das tatsächlich an
> `Application.create` gebunden *ist* — der Export auf Root-Ebene ist
> jedoch die synchrone Variante.)

Was innerhalb von `create` passiert:

1. **Application-Instanz** — `new Application(options)` erstellt die
   Instanz samt Container, Lifecycle-Zustandsautomat, Modul-Registry
   und Shutdown-Koordinator.
2. **Registrierung des Hauptmoduls** — Wenn Sie als erstes Argument
   eine Modulklasse übergeben haben, wird diese registriert.
3. **Kernmodule** — Sofern nicht `disableCoreModules: true` gesetzt
   ist, werden `ConfigModule` und `LoggerModule` registriert.
4. **Auto-Discovery** — Wenn `autoDiscovery: true` oder `scanPaths`
   gesetzt ist, werden Module aus dem Dateisystem erkannt
   (standardmäßig deaktiviert).
5. **Zusätzliche Module** — Alle Einträge in `options.modules` werden
   als Nächstes registriert; alle Einträge in `options.imports` werden
   über Token importiert.
6. **Provider auf Root-Ebene** — Wenn `options.providers` gesetzt ist,
   umschließt ein synthetisches Root-Modul diese und registriert jeden
   einzelnen im Container.
7. **Eager-Singleton-Initialisierung** — `container.eagerlyInitialize()`
   wird ausgeführt, sodass modulübergreifende Abhängigkeiten aufgelöst
   werden können, sobald Lifecycle-Hooks ausgelöst werden.

Nachdem `create` zurückkehrt, ist der Container vollständig verdrahtet,
aber es wurde **noch kein Lifecycle-Hook ausgelöst**. Der Zustand lautet
`Created`.

## Schritt 2 — `app.start()` {#step-2--appstart}

```typescript
await app.start();
```

Was der Reihe nach passiert:

1. **Zustandsübergang** — `Created → Starting`. Der
   Lifecycle-Zustandsautomat übernimmt die Steuerung.
2. **`onInit`-Phase** — Jeder Provider, der `OnInit` implementiert
   (oder über eine `@PostConstruct`-Methode verfügt), wird in
   **Abhängigkeitsreihenfolge** ausgeführt.
3. **`onStart`-Phase** — Jeder Provider, der `OnStart` implementiert,
   wird in Abhängigkeitsreihenfolge ausgeführt. An dieser Stelle öffnen
   die meisten Module externe Verbindungen.
4. **Zustandsübergang** — `Starting → Started`.

Nachdem das Promise von `start` erfüllt wurde, wurden bei jedem
Provider `onInit` und `onStart` aufgerufen. Die Anwendung ist **live**.

> **Implementierungshinweis.** Die oben genannten Phasen stellen den
> *Vertrag* dar, den das Framework garantiert, keine buchstäbliche
> 1:1-Abbildung der Aufrufreihenfolge innerhalb von `_doStart`. In der
> Praxis löst der Nexus-Container die meisten `onInit`- /
> `@PostConstruct`-Hooks der Provider bereits während der
> Eager-Singleton-Initialisierung innerhalb von `Application.create`
> aus (mit einem abschließenden `container.initialize()`-Durchlauf am
> Ende von `start`), während die `onStart`-Hooks der Module während
> `start` laufen. Worauf Sie sich verlassen können: `onInit` eines
> Providers wird vor seinem eigenen `onStart` abgeschlossen, und beide
> beachten die Abhängigkeitsreihenfolge. Verlassen Sie sich jedoch nicht
> auf die absolute zeitliche Verzahnung der Phasen zwischen
> unabhängigen Providern.

Ein Fehler in einer beliebigen Phase bricht den Start ab, setzt Module,
die bereits `onStart` erreicht haben, (in umgekehrter Reihenfolge) über
ihr `onStop` zurück, gibt den Container frei (`dispose`), wechselt in
den Zustand `Failed` und lehnt das Promise mit dem ursprünglichen Fehler
ab.

## Schritt 3 — Laufzeitbetrieb {#step-3--running}

Zwischen `start` und `stop` tut die Anwendung selbst so gut wie nichts.
Der Kernel wartet und lauscht auf:

- Einen `stop()`-Aufruf.
- Ein gebundenes Betriebssystem-Signal (`SIGTERM`, `SIGINT`, `SIGHUP`).
- Eine nicht abgefangene Exception oder eine unbehandelte Promise-Rejection (konfigurierbar).

Sobald eines dieser Ereignisse eintritt, wechselt der Kernel in den
Zustand `Stopping` und führt den Shutdown-Koordinator aus (siehe
[Herunterfahren](./shutdown.md)).

## Nützliche Varianten {#useful-variants}

### `createAndStartApp` — wenn Sie beide Aufrufe zusammen ausführen möchten {#createandstartapp--when-you-want-both-calls-together}

```typescript
import { createAndStartApp } from '@omnitron-dev/titan';

const app = await createAndStartApp({
  name:    'my-app',
  version: '1.0.0',
  modules: [AppModule],
});
```

Signatur (aus dem tatsächlichen Quellcode):

```typescript
createAndStartApp(options?: {
  name?:    string;
  version?: string;
  config?:  any;
  modules?: IModule[];
}): Promise<IApplication>;
```

Die Funktion ruft `createApp(...)` auf, registriert alle Module in der
Liste über `app.use()` und erwartet dann (`await`) `app.start()`.
Verwenden Sie diese Variante, wenn Sie den Zwischenzustand `Created`
nicht benötigen.

### `titan()` — der einfachste Einstiegspunkt {#titan--the-simplest-entry-point}

Die Simple API in `@omnitron-dev/titan/application` (als Default-Export
des Pakets re-exportiert) kapselt alles:

```typescript
import titan from '@omnitron-dev/titan/application';

// Either a module…
const app = await titan(AppModule);

// …or a bare config, which builds the module for you:
const appFromConfig = await titan({ port: 3000, redis: 'localhost:6379' });
```

Sinnvolle Standardwerte: formatiertes Logging in der Entwicklung, JSON
in der Produktion, Graceful Shutdown aktiviert, Scan-Pfade gesetzt.
Verwenden Sie dies für Prototypen und kleine Anwendungen; nutzen Sie für
Produktions-Stacks explizit `Application.create`, damit die
Konfiguration transparent bleibt.

## Bootstrap-Diagnose {#bootstrap-diagnostics}

Setzen Sie `debug: true` oder `logging: { level: 'debug' }`, um jede
Phase im strukturierten Log zu sehen. Achten Sie auf die Felder `phase`
und `provider`, um die Lifecycle-Reihenfolge nachzuvollziehen.

## Anti-Patterns {#anti-patterns}

- **`start` zweimal aufrufen.** Nach dem ersten erfolgreichen Start ist
  dies ein No-Op, aber sich auf Idempotenz zu verlassen, verdeckt
  Fehler.
- **Logging in Konstruktoren.** Konstruktoren laufen während der
  Container-Auflösung, noch bevor `LoggerModule` vollständig gestartet
  ist. Verwenden Sie stattdessen `onInit` oder `onStart`.
- **Verbindungen in Konstruktoren öffnen.** Konstruktoren sollten
  leichtgewichtig sein. Öffnen Sie teure Ressourcen in `onStart`.
- **Fehler von `start` abfangen und fortfahren.** Ein fehlgeschlagenes
  `start` belässt die Anwendung im Zustand `Failed`. Werfen Sie den
  Fehler erneut (`re-throw`) und lassen Sie den Supervisor den Prozess
  neu starten.
