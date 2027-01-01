---
sidebar_position: 1
id: "de/titan/application/bootstrap"
slug: "/de/docs/titan/application/bootstrap"
title: "Anwendungs-Bootstrap"
description: "Wie Application.create + start tatsächlich ablaufen."
locale: "de"
canonicalId: "titan/application/bootstrap"
canonicalSha256: "03a8dc7481c1acf4"
---

# Anwendungs-Bootstrap {#bootstrap}

Der Bootstrap ist die Brücke zwischen „Ich habe eine Klasse“ und „Ich habe einen
laufenden Service“. Drei Schritte, genau in dieser Reihenfolge.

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

## Schritt 1 – `Application.create(...)` {#step-1--applicationcreate}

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
> `createApp`-Wrapper über den Konstruktor (`new Application(options)`). Er registriert
> **weder** ein Hauptmodul noch Core-Module und führt auch keine Auto-Discovery aus –
> all das geschieht in der asynchronen Factory `Application.create` (oder verzögert während `start()`).
> Verwenden Sie `Application.create({ modules: [...] })`, wenn Sie die vollständige
> Verdrahtung im Voraus wünschen.

Was innerhalb von `create` passiert:

1. **Application-Instanz** — `new Application(options)` erstellt die
   Instanz samt Container, Lifecycle-Zustandsmaschine, Modul-Registry
   und Shutdown-Koordinator.
2. **Registrierung des Hauptmoduls** — wenn Sie eine Modulklasse als
   erstes Argument übergeben haben, wird diese registriert.
3. **Core-Services** — sofern nicht `disableCoreModules: true` gesetzt ist,
   werden `ConfigModule`, `LoggerModule` **und** eine Singleton-`Netron`-Instanz
   (`NETRON_TOKEN`, konfiguriert über `config.netron`) registriert.
4. **Auto-Discovery** — wenn `autoDiscovery: true` oder `scanPaths`
   gesetzt ist, werden Module aus dem Dateisystem ermittelt (standardmäßig deaktiviert).
5. **Zusätzliche Module** — alles in `options.modules` wird
   als Nächstes registriert; alles in `options.imports` wird per
   Token importiert.
6. **Provider auf Root-Ebene** — wenn `options.providers` gesetzt ist, wird jedes
   `[token, providerDef]`-Tupel direkt im Container registriert
   (ohne `{ override: true }`, sodass eine Kollision mit einem bestehenden Modul-Token
   einen `DuplicateRegistrationError` auslöst).
7. **Eager-Singleton-Initialisierung** — `container.eagerlyInitialize()` läuft durch
   und löst Eager-Singletons auf (wobei deren `@PostConstruct`- / `onInit()`-Hooks
   direkt hier ausgeführt werden – wirft das `onInit()` eines Eager-Providers einen Fehler,
   schlägt `Application.create()` selbst fehl, bevor `app.start()` erreicht wird).

Nach der Rückkehr von `create` ist der Container verdrahtet und Eager-Provider sind
initialisiert, während die `onStart`-Hooks der Module noch nicht ausgelöst wurden. Der Zustand ist
`Created`.

## Schritt 2 – `app.start()` {#step-2--appstart}

```typescript
await app.start();
```

Was der Reihe nach passiert:

1. **Zustandsübergang** — `Created → Starting`. Die Lifecycle-Zustandsmaschine
   übernimmt.
2. **`onInit`-Phase (Provider)** — jeder Provider, der `OnInit` implementiert
   (oder eine `@PostConstruct`-Methode besitzt), läuft in **Abhängigkeitsreihenfolge**.
3. **`onStart`-Phase (Module & App-Hooks)** — jede registrierte `@Module`-Klasse,
   die `onStart(app)` implementiert, läuft in Modul-Abhängigkeitsreihenfolge, gefolgt
   von `app.onStart()`-Callbacks. (Nexus DI ruft `onStart()` **nicht** auf
   einzelnen `@Injectable()`- / `@Service()`-Providern auf – siehe
   [Lebenszyklus](./lifecycle.md).)
4. **Zustandsübergang** — `Starting → Started`.

Nachdem `start` abgeschlossen ist, haben Provider `onInit` und Module
`onStart` ausgeführt. Die Anwendung ist **live**.

> **Implementierungshinweis.** Die oben genannten Phasen sind der *Vertrag*, den das
> Framework garantiert, keine wörtliche 1:1-Abbildung der Aufrufreihenfolge innerhalb von
> `_doStart`. In der Praxis löst der Nexus-Container die meisten `onInit`- / `@PostConstruct`-Hooks
> von Providern bereits während der Eager-Singleton-Initialisierung in `Application.create` aus
> (sowie in einem abschließenden `container.initialize()`-Durchlauf am Ende von `start`), während
> `onStart`-Hooks von Modulen während `start` laufen. Worauf Sie sich verlassen können: Das `onInit`
> eines Providers wird vor seinem eigenen `onStart` abgeschlossen, und beide respektieren die
> Abhängigkeitsreihenfolge. Verlassen Sie sich nicht auf die absolute zeitliche Verzahnung der Phasen
> voneinander unabhängiger Provider.

Ein Fehler in einer beliebigen Phase bricht den Start ab, macht Module, die
`onStart` bereits erreicht haben, (in umgekehrter Reihenfolge) über ihr `onStop` rückgängig,
gibt den Container frei, wechselt in den Zustand `Failed` und weist das Promise mit dem ursprünglichen
Fehler ab.

## Schritt 3 – Laufender Betrieb {#step-3--running}

Zwischen `start` und `stop` tut die Anwendung selbst fast nichts.
Der Kernel wartet und lauscht auf:

- Einen `stop()`-Aufruf.
- Ein gebundenes Betriebssystemsignal (`SIGTERM`, `SIGINT`, `SIGHUP`).
- Eine nicht abgefangene Exception oder eine unbehandelte Promise-Rejection (konfigurierbar).

Sobald eines dieser Ereignisse eintritt, wechselt der Kernel zu `Stopping` und
führt den Shutdown-Koordinator aus (siehe [Herunterfahren](./shutdown.md)).

## Nützliche Varianten {#useful-variants}

### `createAndStartApp` – wenn Sie beide Aufrufe kombinieren möchten {#createandstartapp--when-you-want-both-calls-together}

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
Liste über `app.use()` und wartet dann mit `await` auf `app.start()`. Verwenden Sie diese Variante,
wenn Sie den Zwischenzustand `Created` nicht benötigen.

### `titan()` – der einfachste Einstiegspunkt {#titan--the-simplest-entry-point}

Die Simple API in `@omnitron-dev/titan/application` (der Default-Export von
`@omnitron-dev/titan/application`; das Paket-Root `@omnitron-dev/titan` hat
keinen Default-Export) kapselt alles:

```typescript
import titan from '@omnitron-dev/titan/application';

// Either a module…
const app = await titan(AppModule);

// …or a bare config, which builds the module for you:
const appFromConfig = await titan({ port: 3000, redis: 'localhost:6379' });
```

Intelligente Standardwerte: formatiertes Logging in der Entwicklung, JSON in der Produktion, Graceful
Shutdown aktiviert, Scan-Pfade gesetzt. Ideal für Prototypen und kleine Anwendungen;
verwenden Sie für Produktions-Stacks explizit `Application.create`, damit die
Konfiguration sichtbar bleibt.

## Bootstrap-Diagnose {#bootstrap-diagnostics}

Setzen Sie `debug: true` oder `logging: { level: 'debug' }`, um jede Phase
im strukturierten Log zu sehen. Achten Sie auf die Felder `phase` und `provider`, um
die Lifecycle-Reihenfolge nachzuvollziehen.

## Anti-Patterns {#anti-patterns}

- **`start` zweimal aufrufen.** Sobald `app.state === 'started'` gilt, wirft ein zweiter
  `app.start()`-Aufruf einen `Conflict`-Fehler (`409` —
  `'Application is already started or starting'`); nur gleichzeitige Aufrufe, während
  sich die App noch im Zustand `Starting` befindet, werden auf dem laufenden Start-Promise zusammengeführt.
- **Logging aus Konstruktoren.** Konstruktoren laufen während der
  Container-Auflösung, noch bevor `LoggerModule` vollständig gestartet ist. Verwenden Sie
  stattdessen `onInit` oder `onStart`.
- **Verbindungen in Konstruktoren öffnen.** Konstruktoren sollten
  leichtgewichtig sein. Öffnen Sie teure Ressourcen in `onStart`.
- **Fehler beim `start` abfangen und fortfahren.** Ein fehlgeschlagener `start`
  belässt die App im Zustand `Failed`. Werfen Sie den Fehler erneut und lassen Sie den Supervisor
  den Prozess neu starten.
