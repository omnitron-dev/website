---
sidebar_position: 1
id: "de/titan/application/bootstrap"
slug: "/de/docs/titan/application/bootstrap"
title: "Bootstrap-Prozess"
description: "Wie Application.create + start tatsächlich ablaufen."
locale: "de"
canonicalId: "titan/application/bootstrap"
canonicalSha256: "889eca110e40f07d"
---

# Bootstrap-Prozess {#bootstrap}

Der Bootstrap-Prozess bildet die Brücke zwischen „Ich habe eine Klasse“ und „Ich habe einen laufenden Service“. Drei Schritte, in genau dieser Reihenfolge.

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

> **`createApp` ist nicht `Application.create`.** Sowohl das Paket-Root als auch
> `@omnitron-dev/titan/application` exportieren denselben schlanken synchronen
> `createApp`-Wrapper um den Konstruktor (`new Application(options)`). Dieser
> registriert **weder** ein Hauptmodul noch Core-Module und führt auch keine
> Auto-Discovery durch — all dies geschieht innerhalb der asynchronen Factory
> `Application.create` (oder verzögert während `start()`).
> Verwenden Sie `Application.create({ modules: [...] })`, wenn Sie die vollständige
> Verdrahtung von Anfang an wünschen.

Was innerhalb von `create` geschieht:

1. **Application-Instanz** — `new Application(options)` erstellt die
   Instanz samt Container, Lifecycle-Zustandsmaschine, Modul-Registry
   und Shutdown-Koordinator.
2. **Registrierung des Hauptmoduls** — falls Sie als erstes Argument
   eine Modulklasse übergeben haben, wird diese registriert.
3. **Core-Module** — sofern nicht `disableCoreModules: true` gesetzt ist,
   werden `ConfigModule` und `LoggerModule` registriert.
4. **Auto-Discovery** — ist `autoDiscovery: true` oder `scanPaths`
   gesetzt, werden Module aus dem Dateisystem ermittelt (standardmäßig deaktiviert).
5. **Zusätzliche Module** — alles in `options.modules` wird als Nächstes
   registriert; alles in `options.imports` wird per Token importiert.
6. **Provider auf Root-Ebene** — ist `options.providers` gesetzt, umschließt
   ein synthetisches Root-Modul diese Provider und registriert jeden einzelnen
   im Container.
7. **Eager-Singleton-Initialisierung** — `container.eagerlyInitialize()` wird
   ausgeführt, sodass modulübergreifende Abhängigkeiten auflösbar sind,
   sobald Lifecycle-Hooks ausgelöst werden.

Nach der Rückkehr von `create` ist der Container vollständig verdrahtet,
jedoch wurde **noch kein Lifecycle-Hook ausgelöst**. Der Zustand ist `Created`.

## Schritt 2 — `app.start()` {#step-2--appstart}

```typescript
await app.start();
```

Was der Reihe nach geschieht:

1. **Zustandsübergang** — `Created → Starting`. Die Lifecycle-Zustandsmaschine
   übernimmt.
2. **`onInit`-Phase (Provider)** — jeder Provider, der `OnInit` implementiert
   (oder eine `@PostConstruct`-Methode besitzt), läuft in **Abhängigkeitsreihenfolge**.
3. **`onStart`-Phase (Module & App-Hooks)** — jede registrierte `@Module`-Klasse,
   die `onStart(app)` implementiert, läuft in Modul-Abhängigkeitsreihenfolge, gefolgt
   von `app.onStart()`-Callbacks. (Nexus DI ruft `onStart()` **nicht** auf einzelnen
   `@Injectable()`- / `@Service()`-Providern auf — siehe
   [Lebenszyklus](./lifecycle.md).)
4. **Zustandsübergang** — `Starting → Started`.

Nachdem `start` abgeschlossen ist, haben die Provider `onInit` und die Module
`onStart` ausgeführt. Die Anwendung ist **live**.

> **Implementierungshinweis.** Die oben genannten Phasen bilden den *Vertrag*, den das
> Framework garantiert, und keine buchstäbliche 1:1-Abbildung der Aufrufreihenfolge in
> `_doStart`. In der Praxis löst der Nexus-Container die meisten Provider-Hooks für
> `onInit` / `@PostConstruct` bereits während der Eager-Singleton-Initialisierung in
> `Application.create` aus (sowie in einem abschließenden `container.initialize()`-Durchlauf
> am Ende von `start`), während `onStart`-Hooks von Modulen während `start` ausgeführt werden.
> Worauf Sie sich verlassen können: Das `onInit` eines Providers wird vor seinem eigenen
> `onStart` abgeschlossen, und beide respektieren die Abhängigkeitsreihenfolge. Verlassen
> Sie sich nicht auf die exakte zeitliche Verzahnung der Phasen voneinander unabhängiger Provider.

Ein Fehler in einer beliebigen Phase bricht den Start ab, macht Module, die bereits
`onStart` erreicht haben, (in umgekehrter Reihenfolge) über ihr `onStop` rückgängig,
gibt den Container frei, wechselt in den Zustand `Failed` und weist das Promise mit
dem ursprünglichen Fehler zurück.

## Schritt 3 — Laufender Betrieb {#step-3--running}

Zwischen `start` und `stop` tut die Anwendung selbst fast nichts.
Der Kernel wartet und lauscht auf:

- Einen `stop()`-Aufruf.
- Ein gebundenes Betriebssystem-Signal (`SIGTERM`, `SIGINT`, `SIGHUP`).
- Eine unbehandelte Exception oder eine Unhandled Rejection (konfigurierbar).

Sobald eines davon eintritt, wechselt der Kernel in den Zustand `Stopping`
und führt den Shutdown-Koordinator aus (siehe [Herunterfahren](./shutdown.md)).

## Nützliche Varianten {#useful-variants}

### `createAndStartApp` — wenn Sie beide Aufrufe zusammen benötigen {#createandstartapp--when-you-want-both-calls-together}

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

Die Funktion ruft `createApp(...)` auf, registriert alle Module aus der
Liste über `app.use()` und wartet anschließend auf `app.start()`. Verwenden Sie
dies, wenn Sie den Zwischenzustand `Created` nicht benötigen.

### `titan()` — der einfachste Einstiegspunkt {#titan--the-simplest-entry-point}

Die Simple-API in `@omnitron-dev/titan/application` (der Default-Export von
`@omnitron-dev/titan/application`; das Paket-Root `@omnitron-dev/titan` besitzt
keinen Default-Export) umschließt alles:

```typescript
import titan from '@omnitron-dev/titan/application';

// Either a module…
const app = await titan(AppModule);

// …or a bare config, which builds the module for you:
const appFromConfig = await titan({ port: 3000, redis: 'localhost:6379' });
```

Durchdachte Standardwerte: formatiertes Logging in der Entwicklung, JSON in der
Produktion, Graceful Shutdown aktiviert, Scan-Pfade gesetzt. Ideal für Prototypen
und kleine Apps; verwenden Sie für Produktions-Stacks explizit `Application.create`,
damit die Konfiguration klar sichtbar bleibt.

## Bootstrap-Diagnose {#bootstrap-diagnostics}

Setzen Sie `debug: true` oder `logging: { level: 'debug' }`, um jede Phase
im strukturierten Log zu sehen. Achten Sie auf die Felder `phase` und `provider`,
um die Reihenfolge des Lebenszyklus nachzuvollziehen.

## Anti-Patterns {#anti-patterns}

- **`start` zweimal aufrufen.** Nach dem ersten erfolgreichen Start ist ein
  weiterer Aufruf ein No-Op, doch sich auf Idempotenz zu verlassen, verdeckt Fehler.
- **Aus Konstruktoren loggen.** Konstruktoren laufen während der Container-Auflösung,
  bevor `LoggerModule` vollständig gestartet ist. Verwenden Sie stattdessen
  `onInit` oder `onStart`.
- **Verbindungen in Konstruktoren öffnen.** Konstruktoren sollten leichtgewichtig
  sein. Öffnen Sie teure Ressourcen in `onStart`.
- **Fehler von `start` abfangen und fortfahren.** Ein fehlgeschlagener `start`-Aufruf
  belässt die App im Zustand `Failed`. Werfen Sie den Fehler erneut und überlassen Sie
  dem Supervisor den Neustart des Prozesses.
