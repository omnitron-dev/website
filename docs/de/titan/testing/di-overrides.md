---
sidebar_position: 2
id: "de/titan/testing/di-overrides"
slug: "/de/docs/titan/testing/di-overrides"
title: "DI-Überschreibungen"
description: "Provider für Tests ersetzen – Fakes, Stubs und In-Memory-Implementierungen."
locale: "de"
canonicalId: "titan/testing/di-overrides"
canonicalSha256: "0ed812e86453ad11"
---

# DI-Überschreibungen {#di-overrides}

Die zentrale Rolle des Containers macht das Testen einfach: Ersetzen Sie einen beliebigen Provider durch ein Test-Double, und jeder Consumer löst dieses Double ohne Codeänderungen auf. Diese Seite dient als Referenz dafür, *wie* Sie einen Provider in einem Titan-Test austauschen – auf Container-Ebene, auf Ebene von `Application.create` sowie mit den Hilfsfunktionen aus `@omnitron-dev/testing/titan`.

## Wie das Überschreiben funktioniert {#how-overriding-works}

Ein Nexus-Container indiziert Registrierungen nach Token und **lehnt doppelte Registrierungen standardmäßig ab** (`DuplicateRegistrationError`), sofern Sie nicht `{ override: true }` übergeben. Zum Überschreiben müssen Sie den Provider daher entweder mit `{ override: true }` registrieren, bevor das abhängige Singleton aufgelöst wird, oder das Modul austauschen, das das Token registriert.

Eine Provider-Definition hat die standardmäßige Nexus-Struktur (entweder `useClass`, `useValue`, `useFactory`, `useToken` oder ein direkter Konstruktor – siehe `Provider` in `packages/titan/src/nexus/types.ts`):

```typescript
import { Container } from '@omnitron-dev/titan/nexus';

const container = new Container();

container.register(DATABASE, { useClass: FakeDatabase });
container.register(USERS_SERVICE, { useClass: UsersService });
// UsersService resolves with FakeDatabase as its `database` dep.
```

Um eine bestehende Registrierung auf einem Container oder einer `Application` zu ersetzen, übergeben Sie `{ override: true }`:

```typescript
container.register(DATABASE, { useClass: RealDatabase });
container.register(DATABASE, { useClass: FakeDatabase }, { override: true });
// resolve(DATABASE) → FakeDatabase
```

`Application` stellt dieselbe Schnittstelle über `app.register(token, provider, { override: true })` bereit.

## Überschreiben auf `Application` vs. `Application.create({ providers })` {#overriding-through-applicationcreate}

:::caution{title="`Application.create({ providers })` fügt Provider hinzu – es überschreibt KEINE Modul-Tokens"}
`Application.create({ modules: [AppModule], providers: [...] })` registriert jedes `[token, providerDefinition]`-Tupel **ohne `{ override: true }`** (`packages/titan/src/application/application.ts`). Wenn `AppModule` (oder ein beliebiges importiertes Modul) `Database` bereits registriert hat, löst die Übergabe von `providers: [[Database, { useClass: FakeDatabase }]]` einen `DuplicateRegistrationError` aus.
:::

Um einen Provider, den ein Modul bereits registriert, in einem Integrationstest zu überschreiben, verwenden Sie eines dieser drei Muster:

1. **`app.register(..., { override: true })` vor dem Start** auf `new Application(...)`:

```typescript
import { Application } from '@omnitron-dev/titan';

const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(Database, { useClass: FakeDatabase }, { override: true });
app.register(REDIS,    { useValue: fakeRedis },     { override: true });
await app.start();
```

2. **Testaustausch auf Modulebene** (`FakeDatabaseModule` wird von `TestAppModule` anstelle von `DatabaseModule` importiert und an `Application.create(TestAppModule, ...)` übergeben – siehe [Überschreibungen auf Modulebene](#module-level-overrides) weiter unten).
3. **`createTestModule(...)`** aus `@omnitron-dev/testing/titan` (für Tests auf Container-Ebene mit `.override(token).useClass(...)` / `.mock(...)` – siehe unten).

Verwenden Sie `Application.create({ modules: [UsersModule], providers: [[token, def]] })`, wenn Sie **nicht registrierte** Abhängigkeiten auf Root-Ebene bereitstellen möchten (Tokens, die `UsersModule` erwartet, aber nicht selbst registriert):

```typescript
// CreateOptions.providers shape:
// providers?: Array<[InjectionToken<unknown>, Provider<unknown>]>;
const app = await Application.create({
  modules: [UsersModule], // expects Database, Clock, Cache — does not register them
  providers: [
    [Database, { useClass: FakeDatabase }],          // construct a fake
    [Clock,    { useValue: { now: () => 0 } }],       // pin a value
    [Cache,    { useFactory: () => new MapCache() }], // build per resolution
  ],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

Nachdem alle Module und Provider registriert wurden, ruft `Application.create()` die Methode `container.eagerlyInitialize()` auf, sodass Singleton-Provider – einschließlich Ihrer Fakes – konstruiert werden, bevor `create()` aufgelöst wird.

## Fake vs. Mock vs. Stub {#fake-vs-mock-vs-stub}

Drei Ansätze, alle zulässig:

- **Fake** – eine funktionierende Implementierung auf Basis eines einfacheren Speichers (In-Memory-Datenbank, In-Memory-Cache). Am besten geeignet für Integrationstests der Verdrahtung.
- **Mock** – ein programmierbares Double, das Aufrufe aufzeichnet und konfigurierte Antworten zurückgibt (`vi.fn()`). Am besten geeignet für Unit-Tests der Geschäftslogik.
- **Stub** – eine fest codierte Antwort ohne Programmierung.

## Ein kanonischer Fake {#a-canonical-fake}

```typescript
import type { Database, User, NewUser } from './types.js';

export class FakeDatabase implements Database {
  private readonly users = new Map<string, User>();

  async findUser(id: string): Promise<User | null> {
    return this.users.get(id) ?? null;
  }

  async createUser(input: NewUser): Promise<User> {
    const user = { id: crypto.randomUUID(), ...input };
    this.users.set(user.id, user);
    return user;
  }

  async deleteUser(id: string): Promise<void> {
    this.users.delete(id);
  }

  /** Test affordance: wipe between tests. */
  reset(): void {
    this.users.clear();
  }
}
```

Binden Sie ihn vor `start()` mit `{ override: true }` ein und setzen Sie ihn anschließend in `beforeEach` zurück:

```typescript
const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(Database, { useClass: FakeDatabase }, { override: true });
await app.start();

beforeEach(() => {
  (app.resolve(Database) as FakeDatabase).reset();
});
```

Derselbe Fake funktioniert auf jeder Testebene – Unit, Integration und E2E.

## Die `@omnitron-dev/testing/titan`-Hilfsfunktionen {#the-omnitron-devtestingtitan-helpers}

Das Testing-Paket stellt Testhilfsfunktionen auf Container-Ebene unter dem Subpfad **`@omnitron-dev/testing/titan`** bereit (dem Eintrag `"./titan"` in der `exports`-Map des Pakets). Sie werden **nicht** über das Paket-Root exportiert – importieren Sie daher immer über den Subpfad:

```typescript
import {
  createTestModule,
  MockProvider,
  createMockProvider,
} from '@omnitron-dev/testing/titan';
```

Diese kapseln einen `TestContainer` (eine Unterklasse von `Container`) und keine gestartete `Application`. Verwenden Sie sie, wenn Sie feingranulares Mocking, Spying und Aufzeichnung von Interaktionen benötigen, ohne den gesamten Lebenszyklus hochzufahren.

### `createTestModule` / `TestModule` {#createtestmodule--testmodule}

`createTestModule(options)` gibt ein `TestModule` zurück (`createTestModule` in `packages/testing/src/titan/test-module.ts`). Seine Optionen (`TestModuleOptions`, dieselbe Datei, Zeilen 11–21):

```typescript
interface TestModuleOptions {
  modules?:   IModule[];
  providers?: Array<[InjectionToken<any>, ProviderDefinition<any>]>;
  mocks?:     Array<{ token: InjectionToken<any>; mock: any; spy?: boolean }>;
  config?:    Partial<IApplicationConfig>;
  autoMock?:  boolean;
}
```

`mocks` ist hier der Kanal zum Überschreiben – jeder Eintrag registriert `{ useValue: mock }` für sein Token (optional mit Spy-Wrapping). `TestModule` stellt außerdem eine Fluent-API bereit:

```typescript
import { createTestModule } from '@omnitron-dev/testing/titan';

const harness = createTestModule({
  providers: [[USERS_SERVICE, { useClass: UsersService }]],
  mocks:     [{ token: DATABASE, mock: new FakeDatabase() }],
});

// Fluent overrides (each returns `this`):
harness
  .override(CLOCK).useValue({ now: () => 0 })
  .mock(MAILER, { send: vi.fn() }, /* spy */ true)
  .stub(FEATURE_FLAGS, { isEnabled: true });

const users = harness.get(USERS_SERVICE);  // resolves from the test container
```

Methodenreferenz (`TestModuleBuilder.mock`–159):

| Methode | Wirkung |
| ------- | ------- |
| `mock(token, mock, spy?)` | Registriert `mock` als Wert des Tokens; umschließt dessen Methoden optional mit Spies. |
| `stub(token, partial)` | Registriert eine partielle Implementierung. |
| `override(token)` | Gibt `{ useValue, useClass, useFactory }` zurück – wählen Sie eine Option aus. |
| `spy(token, method)` | Überwacht (Spy) eine Methode der bereits registrierten Instanz. |
| `get(token)` | Löst aus dem Test-Container auf. |
| `resetMocks()` / `clearMocks()` / `restore()` | Steuerung des Mock-Lebenszyklus. |
| `cleanup()` | Stoppt die App (falls `createApplication()` aufgerufen wurde) und stellt den Container wieder her. |

> `TestModule.createApplication()` erstellt eine `Application` und hängt den Test-Container an, **ruft aber `start()` nicht auf** – dies dient Container-Auflösungstests, nicht Lebenszyklustests. Um den realen Lebenszyklus (`onStart`, Modulreihenfolge, Hooks) zu testen, starten Sie mit `new Application({ processHandlers: false, disableGracefulShutdown: true })` + `app.registerModule(...)` + `app.register(..., { override: true })` (oder einem Testmodul in `Application.create`) und rufen Sie `app.start()` selbst auf (siehe [Integration](./integration.md)).

### `MockProvider` und `createMockProvider` {#mockprovider-and-createmockprovider}

Zwei unterschiedliche Hilfsfunktionen (`packages/testing/src/titan/nexus/mock-provider.ts`):

**`MockProvider`** (Zeilen 112–126) – umschließt ein einfaches Objekt, sodass jede Funktion zu einem `vi.fn()` wird. Übergeben Sie die Instanz direkt an einen `useValue`-Provider:

```typescript
import { MockProvider } from '@omnitron-dev/testing/titan';

const mailer = new MockProvider({
  send:  async () => ({ id: 'msg_1' }),
  flush: () => {},
});

const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(MAILER, { useValue: mailer }, { override: true });
await app.start();

// `mailer.send` is a vi.fn — assert on it directly:
expect(mailer.send).toHaveBeenCalledWith(expect.objectContaining({ to: 'ada@x.com' }));
```

**`createMockProvider(config)`** (Zeilen 95–97) – erstellt einen `MockProviderDI` aus einem Konfigurationsobjekt (`MockProviderConfig`, Zeilen 9–15: `{ token, value?, factory?, spy?, autoMock? }`). Rufen Sie `.getProvider()` auf, um die Nexus-Provider-Definition zu erhalten:

```typescript
import { createMockProvider } from '@omnitron-dev/testing/titan';

const dbMock = createMockProvider({
  token: DATABASE,
  value: new FakeDatabase(),
});

const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(DATABASE, dbMock.getProvider(), { override: true }); // → { useValue: ... }
await app.start();
```

Mit `autoMock: true` (und ohne `value`/`factory`) ist der Provider ein Proxy, der beim Zugriff auf jede Eigenschaft verzögert ein `vi.fn()` zurückgibt – praktisch für eine Abhängigkeit, die Sie zwar bedienen müssen, aber niemals aufrufen.

## Überschreibungen auf Modulebene {#module-level-overrides}

Manchmal möchten Sie ein ganzes *Modul* überschreiben, nicht nur einen einzelnen Provider. Definieren Sie eine Testvariante und importieren Sie diese anstelle des echten Moduls:

```typescript
@Module({
  providers: [{ provide: Database, useClass: FakeDatabase }],
  exports:   [Database],
})
class FakeDatabaseModule {}

@Module({
  imports: [
    FakeDatabaseModule,   // instead of DatabaseModule
    UsersModule,
    OrdersModule,
  ],
})
class TestAppModule {}

const app = await Application.create(TestAppModule, {
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

Nützlich, um Infrastruktur (Datenbank, Redis, Dateispeicher) über viele Tests hinweg durch testfreundliche Implementierungen zu ersetzen. Beachten Sie, dass hierbei die `{ provide, useClass }`-Form des Modul-Decorators verwendet wird, die sich von der Tupel-Form `create({ providers: [[token, def]] })` unterscheidet.

## Spying ohne Ersetzen {#spying-without-replacing}

Manchmal möchten Sie Aufrufe beobachten, ohne das Verhalten zu verändern:

```typescript
import { vi } from 'vitest';
import { LOGGER_TOKEN } from '@omnitron-dev/titan/module/logger';

// Resolve LOGGER_TOKEN (`ILogger`) — LoggerModule does not register the
// LoggerService class token, and LoggerService itself has no `.info()` method.
const real = app.resolve(LOGGER_TOKEN);
const spy  = vi.spyOn(real, 'info');

// run code that should log
expect(spy).toHaveBeenCalledWith(expect.objectContaining({ port: 3000 }), 'ready');
```

Der Spy umschließt die Implementierung, er ersetzt sie nicht. Die Hilfsfunktion `TestModule.spy(token, method)` tut dasselbe auf dem Test-Container.

## Das Muster „Zwei echte, ein Fake“ {#the-two-real-one-fake-pattern}

Ein gängiges Integrations-Setup – echter Logger, echte Konfiguration, Fake-Datenbank, echte Services (wenn `UsersModule` die `Database` nicht selbst registriert, stellt `providers` sie direkt bereit):

```typescript
const app = await Application.create({
  modules:                 [LoggerModule, ConfigModule.forRoot({ /* ... */ }), UsersModule],
  providers:               [[Database, { useClass: FakeDatabase }]],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

Erkennt Verdrahtungsfehler, ohne den Aufwand einer echten Datenbank in Kauf zu nehmen.

## Anti-Patterns {#anti-patterns}

- **Zu viel überschreiben.** Ein Test, in dem jeder Provider gemockt ist, testet den Test und nicht den Code. Überschreiben Sie nur das, was Sie kontrollieren müssen.
- **Veränderbare, testübergreifend geteilte Fakes.** Zwei Tests, die sich eine `FakeDatabase` teilen, sehen die Daten des jeweils anderen. Verwenden Sie pro Test einen frischen Fake oder `reset()` in `beforeEach`.
- **Das Framework testen.** „Löst der Container Provider auf?“ ist Aufgabe des Frameworks. Testen Sie Ihren Code; vertrauen Sie dem Framework.
