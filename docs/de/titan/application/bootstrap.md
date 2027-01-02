---
sidebar_position: 1
id: "de/titan/application/bootstrap"
slug: "/de/docs/titan/application/bootstrap"
title: "Anwendungs-Bootstrap"
description: "Wie Application.create + start tatsächlich ablaufen."
locale: "de"
canonicalId: "titan/application/bootstrap"
canonicalSha256: "e0ab2ddf1214640a"
---

# Anwendungs-Bootstrap {#bootstrap}

Der Bootstrap-Prozess schlägt die Brücke zwischen „Ich habe eine Klasse“ und „Ich habe einen laufenden Dienst“. Drei Schritte, in genau dieser Reihenfolge.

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
> `@omnitron-dev/titan/application` exportieren denselben schlanken, synchronen
> `createApp`-Wrapper um den Konstruktor (`new Application(options)`). Er registriert
> **weder** ein Hauptmodul noch Kernmodule und führt auch kein Auto-Discovery aus —
> all dies geschieht in der asynchronen Factory `Application.create` (oder verzögert
> während `start()`). Verwenden Sie `Application.create({ modules: [...] })`, wenn
> die vollständige Verdrahtung von Anfang an erfolgen soll.

Was innerhalb von `create` geschieht:

1. **Application-Instanz** — `new Application(options)` erstellt die Instanz samt Container, Lebenszyklus-Zustandsautomat, Modul-Registry und Shutdown-Koordinator.
2. **Registrierung des Hauptmoduls** — Wenn Sie als erstes Argument eine Modulklasse übergeben haben, wird diese registriert.
3. **Kerndienste** — Sofern nicht `disableCoreModules: true` gesetzt ist, werden `ConfigModule`, `LoggerModule` **sowie** eine Singleton-Instanz von `Netron` (`NETRON_TOKEN`, konfiguriert über `config.netron`) registriert.
4. **Auto-Discovery** — Wenn `autoDiscovery: true` oder `scanPaths` gesetzt ist, werden Module aus dem Dateisystem ermittelt (standardmäßig deaktiviert).
5. **Zusätzliche Module** — Alles in `options.modules` wird als Nächstes registriert; alles in `options.imports` wird per Token importiert.
6. **Provider auf Root-Ebene** — Wenn `options.providers` gesetzt ist, wird jedes `[token, providerDef]`-Tupel direkt im Container registriert (ohne `{ override: true }`, sodass eine Kollision mit einem vorhandenen Modul-Token einen `DuplicateRegistrationError` auslöst).
7. **Eager-Singleton-Initialisierung** — `container.eagerlyInitialize()` wird ausgeführt und löst Eager-Singletons auf (wobei deren `@PostConstruct`- / `onInit()`-Hooks direkt hier ausgeführt werden — wirft das `onInit()` eines Eager-Providers einen Fehler, wird `Application.create()` selbst abgelehnt, noch bevor `app.start()` erreicht wird).

Nachdem `create` zurückkehrt, ist der Container verdrahtet und Eager-Provider sind initialisiert, während die `onStart`-Hooks der Module noch nicht ausgelöst wurden. Der Zustand ist `Created`.

## Schritt 2 — `app.start()` {#step-2--appstart}

```typescript
await app.start();
```

Was der Reihe nach geschieht:

1. **Zustandsübergang** — `Created → Starting`. Der Lebenszyklus-Zustandsautomat übernimmt.
2. **`onInit`-Phase (Provider)** — Eager-Singleton-Provider haben bereits während `eagerlyInitialize()` von `Application.create()` ein Fail-Fast-`onInit` / `@PostConstruct` in **Abhängigkeitsreihenfolge** ausgeführt; am Ende von `start()` erfasst `container.initialize()` alle noch verbleibenden uninitialisierten Hooks nebenläufig über `Promise.all` (wobei Hook-Fehler abgefangen und protokolliert werden, ohne den Start abzubrechen).
3. **`onStart`-Phase (Module & App-Hooks)** — Jede registrierte `@Module`-Klasse, die `onStart(app)` implementiert, läuft in Modul-Abhängigkeitsreihenfolge, gefolgt von `app.onStart()`-Callbacks. (Nexus DI ruft `onStart()` **nicht** für einzelne `@Injectable()`- / `@Service()`-Provider auf — siehe [Lebenszyklus](./lifecycle.md).)
4. **Zustandsübergang** — `Starting → Started`.

Nachdem `start` aufgelöst wurde, haben Provider `onInit` und Module `onStart` ausgeführt. Die Anwendung ist **live**.

> **Implementierungshinweis.** Fail-Fast- und in Abhängigkeitsreihenfolge ausgeführte
> Provider-`onInit`- / `@PostConstruct`-Hooks laufen während `eagerlyInitialize()`
> von `Application.create()`, während der abschließende `container.initialize()`-Durchlauf
> am Ende von `start()` alle übrigen uninitialisierten Hooks nebenläufig über
> `Promise.all` aufruft und Fehler protokolliert, ohne den Start abzubrechen.
> Modul-`onStart(app)`-Hooks laufen während `start()` sequenziell in
> Abhängigkeitsreihenfolge. Worauf Sie sich verlassen können: Eager-Singletons schließen
> `onInit` in Abhängigkeitsreihenfolge ab, bevor irgendein Modul-`onStart` ausgeführt
> wird. Verlassen Sie sich nicht auf die exakte zeitliche Verzahnung der Phasen
> unabhängiger Provider.

Ein Fehler in einer beliebigen Phase bricht den Start ab, setzt Module, die `onStart` bereits erreicht haben, (in umgekehrter Reihenfolge) über deren `onStop` zurück, gibt den Container frei, wechselt in den Zustand `Failed` und lehnt das Promise mit dem ursprünglichen Fehler ab.

## Schritt 3 — Laufzeit {#step-3--running}

Zwischen `start` und `stop` tut die Anwendung selbst nahezu nichts. Der Kernel wartet und lauscht auf:

- Einen `stop()`-Aufruf.
- Ein gebundenes Betriebssystem-Signal (`SIGTERM`, `SIGINT`, `SIGHUP`).
- Eine nicht abgefangene Exception oder eine unbehandelte Rejection (konfigurierbar).

Tritt eines dieser Ereignisse ein, wechselt der Kernel in den Zustand `Stopping` und startet den Shutdown-Koordinator (siehe [Herunterfahren](./shutdown.md)).

## Nützliche Varianten {#useful-variants}

### `createAndStartApp` — wenn Sie beide Aufrufe zusammen möchten {#createandstartapp--when-you-want-both-calls-together}

```typescript
import { createAndStartApp } from '@omnitron-dev/titan';

const app = await createAndStartApp({
  name:    'my-app',
  version: '1.0.0',
  modules: [new AppModule()], // IModule instances; for @Module classes/dynamic modules use Application.create({ modules: [AppModule] })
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

Die Funktion ruft `createApp(...)` auf, registriert jede `IModule`-Instanz in der Liste über `app.use()` und wartet anschließend mit `await` auf `app.start()`. Übergeben Sie hier instanziierte `IModule`-Objekte (keine Klassenkonstruktoren); verwenden Sie für mit `@Module` dekorierte Klassen oder dynamische Module (`forRoot()`) stattdessen `Application.create({ modules: [AppModule] })` gefolgt von `await app.start()`. Nutzen Sie `createAndStartApp`, wenn Sie über `IModule`-Instanzen verfügen und den Zwischenzustand `Created` nicht benötigen.

### `titan()` — der einfachste Einstiegspunkt {#titan--the-simplest-entry-point}

Die Simple-API in `@omnitron-dev/titan/application` (der Default-Export von `@omnitron-dev/titan/application`; das Paket-Root `@omnitron-dev/titan` besitzt keinen Default-Export) kapselt alles:

```typescript
import titan from '@omnitron-dev/titan/application';

// Either a module…
const app = await titan(AppModule);

// …or shortcut options (normalizes port/redis/db and starts with modules: [] and autoDiscovery: true):
const appFromConfig = await titan({ port: 3000, redis: 'localhost:6379' });
```

Sinnvolle Standardwerte: formatiertes Logging in der Entwicklung, JSON in der Produktion, Graceful Shutdown aktiviert, Scan-Pfade gesetzt. Ideal für Prototypen und kleine Anwendungen; verwenden Sie in Produktions-Stacks explizit `Application.create`, damit die Konfiguration sichtbar bleibt.

## Bootstrap-Diagnose {#bootstrap-diagnostics}

Setzen Sie `debug: true` oder `logging: { level: 'debug' }`, um jede Phase im strukturierten Log zu sehen. Achten Sie auf die Felder `phase` und `provider`, um die Reihenfolge des Lebenszyklus nachzuvollziehen.

## Anti-Patterns {#anti-patterns}

- **`start` zweimal aufrufen.** Sobald `app.state === 'started'` gilt, wirft ein zweiter `app.start()`-Aufruf `Conflict` (`409` — `'Application is already started or starting'`); nur gleichzeitige Aufrufe, während sich die App noch im Zustand `Starting` befindet, werden auf dem laufenden Start-Promise zusammengeführt.
- **Aus Konstruktoren heraus loggen.** Konstruktoren laufen während der Container-Auflösung, noch bevor `LoggerModule` vollständig gestartet ist. Verwenden Sie stattdessen `onInit` oder `onStart`.
- **Verbindungen in Konstruktoren öffnen.** Konstruktoren sollten leichtgewichtig sein. Öffnen Sie teure Ressourcen erst in `onStart`.
- **`start`-Fehler abfangen und fortfahren.** Ein fehlgeschlagener `start` belässt die App im Zustand `Failed`. Werfen Sie den Fehler erneut und überlassen Sie dem Supervisor den Neustart des Prozesses.
