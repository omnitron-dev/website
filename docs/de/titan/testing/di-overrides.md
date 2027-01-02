---
sidebar_position: 2
id: "de/titan/testing/di-overrides"
slug: "/de/docs/titan/testing/di-overrides"
title: "DI-Überschreibungen"
description: "Provider für Tests ersetzen — Fakes, Stubs und In-Memory-Implementierungen."
locale: "de"
canonicalId: "titan/testing/di-overrides"
canonicalSha256: "f91425284d55d6e2"
---

# DI-Überschreibungen {#di-overrides}

Die zentrale Rolle des Containers macht das Testen einfach: Ersetzen Sie
einen beliebigen Provider durch ein Test-Double, und jeder Consumer löst das
Double ohne Code-Änderungen auf. Diese Seite dient als Referenz dafür, *wie*
Sie einen Provider in einem Titan-Test austauschen — auf Container-Ebene, auf
der Ebene von `Application.create` sowie mit den Helfern aus
`@omnitron-dev/testing/titan`.

## Wie das Überschreiben funktioniert {#how-overriding-works}

Ein Nexus-Container indiziert Registrierungen nach Token und **lehnt doppelte
Registrierungen standardmäßig ab** (`DuplicateRegistrationError`), sofern Sie
nicht `{ override: true }` übergeben. Das Überschreiben erfordert daher
entweder eine Registrierung mit `{ override: true }`, bevor der abhängige
Singleton aufgelöst wird, oder das Austauschen des Moduls, das das Token
registriert.

Eine Provider-Definition hat die standardmäßige Nexus-Form (eine von `useClass`,
`useValue`, `useFactory`, `useToken` oder ein bloßer Konstruktor — siehe
`Provider` in `packages/titan/src/nexus/types.ts`):

```typescript
import { Container } from '@omnitron-dev/titan/nexus';

const container = new Container();

container.register(DATABASE, { useClass: FakeDatabase });
container.register(USERS_SERVICE, { useClass: UsersService });
// UsersService resolves with FakeDatabase as its `database` dep.
```

Um eine bestehende Registrierung auf einem Container oder einer `Application` zu
ersetzen, übergeben Sie `{ override: true }`:

```typescript
container.register(DATABASE, { useClass: RealDatabase });
container.register(DATABASE, { useClass: FakeDatabase }, { override: true });
// resolve(DATABASE) → FakeDatabase
```

`Application` stellt dieselbe Schnittstelle als `app.register(token,
provider, { override: true })` bereit.

## Überschreiben auf `Application` vs. `Application.create({ providers })` {#overriding-through-applicationcreate}

:::caution{title="`Application.create({ providers })` fügt Provider hinzu — es überschreibt KEINE Modul-Tokens"}
`Application.create({ modules: [AppModule], providers: [...] })` registriert
jedes `[token, providerDefinition]`-Tupel **ohne `{ override: true }`**
(`packages/titan/src/application/application.ts`). Wenn `AppModule` (oder ein
beliebiges importiertes Modul) `Database` bereits registriert hat, wirft die
Übergabe von `providers: [[Database, { useClass: FakeDatabase }]]` einen
`DuplicateRegistrationError`.
:::

Um in einem Integrationstest einen Provider zu überschreiben, den ein Modul
bereits registriert, verwenden Sie eines dieser drei Muster:

1. **`app.container.register(..., { override: true })` vor dem Start** auf `new Application(...)` (verwenden Sie `app.container`, wenn Sie Klassen-Tokens direkt registrieren, da `Application.register` / `Application.resolve` ein `Token<T>` erfordern):

```typescript
import { Application } from '@omnitron-dev/titan';

const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.container.register(Database, { useClass: FakeDatabase }, { override: true });
app.container.register(REDIS,    { useValue: fakeRedis },     { override: true });
await app.start();
```

2. **Test-Austausch auf Modulebene** (`FakeDatabaseModule` wird von
   `TestAppModule` anstelle von `DatabaseModule` importiert und an
   `Application.create(TestAppModule, ...)` übergeben — siehe
   [Überschreibungen auf Modulebene](#module-level-overrides) weiter unten).
3. **`createTestModule(...)`** aus `@omnitron-dev/testing/titan` (für Tests auf
   Container-Ebene mit `.override(token).useClass(...)` / `.mock(...)` — siehe
   weiter unten).

Verwenden Sie `Application.create({ modules: [UsersModule], providers: [[token, def]] })`,
wenn Sie **nicht registrierte** Abhängigkeiten auf Root-Ebene bereitstellen
(Tokens, die `UsersModule` erwartet, aber nicht selbst registriert):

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

Nachdem alle Module und Provider registriert wurden, ruft
`Application.create()` `container.eagerlyInitialize()` auf, sodass
Singleton-Provider — einschließlich Ihrer Fakes — konstruiert werden, bevor
`create()` aufgelöst wird.

## Fake vs. Mock vs. Stub {#fake-vs-mock-vs-stub}

Drei Stile, alle gültig:

- **Fake** — eine funktionierende Implementierung auf Basis eines einfacheren
  Speichers (In-Memory-Datenbank, In-Memory-Cache). Am besten geeignet für
  Integrationstests der Verdrahtung.
- **Mock** — ein programmierbares Double, das Aufrufe aufzeichnet und
  konfigurierte Antworten zurückgibt (`vi.fn()`). Am besten geeignet für
  Unit-Tests der Geschäftslogik.
- **Stub** — eine fest kodierte Antwort ohne Programmierung.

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

Verdrahten Sie ihn vor `start()` mit `{ override: true }` und setzen Sie ihn in
`beforeEach` zurück:

```typescript
const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.container.register(Database, { useClass: FakeDatabase }, { override: true });
await app.start();

beforeEach(() => {
  (app.container.resolve(Database) as FakeDatabase).reset();
});
```

Derselbe Fake funktioniert auf jeder Testebene — Unit, Integration und E2E.

## Die Helfer in `@omnitron-dev/testing/titan` {#the-omnitron-devtestingtitan-helpers}

Das Testing-Paket liefert Test-Helfer auf Container-Ebene unter dem Subpfad
**`@omnitron-dev/testing/titan`** (dem Eintrag `"./titan"` in der `exports`-Map
des Pakets). Sie werden **nicht** über das Paket-Root exportiert — importieren
Sie sie immer über den Subpfad:

```typescript
import {
  createTestModule,
  MockProvider,
  createMockProvider,
} from '@omnitron-dev/testing/titan';
```

Diese umschließen einen `TestContainer` (eine Unterklasse von `Container`),
keine gestartete `Application`. Verwenden Sie sie, wenn Sie feingranulares
Mocking, Spying und Interaktionsaufzeichnung benötigen, ohne den gesamten
Lebenszyklus hochzufahren.

### `createTestModule` / `TestModule` {#createtestmodule--testmodule}

`createTestModule(options)` gibt ein `TestModule` zurück
(`createTestModule` in `packages/testing/src/titan/test-module.ts`). Seine
Optionen (`TestModuleOptions`, dieselbe Datei, Zeilen 11–21):

```typescript
interface TestModuleOptions {
  modules?:   IModule[];
  providers?: Array<[InjectionToken<any>, ProviderDefinition<any>]>;
  mocks?:     Array<{ token: InjectionToken<any>; mock: any; spy?: boolean }>;
  config?:    Partial<IApplicationConfig>;
  autoMock?:  boolean;
}
```

Nur `.override(token).useValue/useClass/useFactory` übergibt intern
`{ override: true }`. `options.mocks`, `.mock()` und `.stub()` registrieren
**ohne** `{ override: true }` — verwenden Sie sie für nicht registrierte Tokens
(die Übergabe eines bereits registrierten Tokens wirft einen
`DuplicateRegistrationError`; verwenden Sie `.override()`, um eine bestehende
Registrierung zu ersetzen). Beachten Sie außerdem, dass `.stub()`
Nicht-Funktions-Properties mit `vi.fn(() => value)` umschließt:

```typescript
import { createTestModule } from '@omnitron-dev/testing/titan';

const harness = createTestModule({
  providers: [[USERS_SERVICE, { useClass: UsersService }]],
  mocks:     [{ token: DATABASE, mock: new FakeDatabase() }],
});

// Fluent overrides & mocks (each returns `this`):
harness
  .override(CLOCK).useValue({ now: () => 0 })
  .mock(MAILER, { send: vi.fn() }, /* spy */ true)
  .stub(FEATURE_FLAGS, { isEnabled: () => true });

const users = harness.get(USERS_SERVICE);  // resolves from the test container
```

Methodenreferenz (`TestModule`):

| Methode | Wirkung |
| ------ | ------ |
| `mock(token, mock, spy?)` | Registriert `mock` als Wert eines nicht registrierten Tokens (ohne `{ override: true }`); umschließt seine Methoden optional mit Spies. |
| `stub(token, partial)` | Registriert eine Teilimplementierung auf einem nicht registrierten Token (umschließt Nicht-Funktions-Properties mit `vi.fn(() => value)`). |
| `override(token)` | Gibt `{ useValue, useClass, useFactory }` mit `{ override: true }` zurück — ersetzt bestehende Registrierungen. |
| `spy(token, method)` | Erstellt einen Spy auf einer Methode der bereits registrierten Instanz. |
| `get(token)` | Löst das Token aus dem Test-Container auf. |
| `resetMocks()` / `clearMocks()` / `restore()` | Steuerung des Mock-Lebenszyklus. |
| `cleanup()` | Bereinigt den Test-Container und stellt ihn wieder her. |

> **Warnung (`v0.4.48`):** `TestModule.createApplication()` wirft einen
> `TypeError`, weil es der nur mit einem Getter versehenen Property
> `Application.container` einen Wert zuweist. Verwenden Sie `harness.get(token)`
> für Tests auf Container-Ebene oder konstruieren Sie
> `new Application({ processHandlers: false, disableGracefulShutdown: true })`
> + `app.registerModule(...)` + `app.container.register(..., { override: true })`
> + `await app.start()` (oder ein Test-Modul in `Application.create`) für
> vollständige Lebenszyklus-Tests (siehe [Integration](./integration.md)).

### `MockProvider` und `createMockProvider` {#mockprovider-and-createmockprovider}

Zwei unterschiedliche Helfer (`packages/testing/src/titan/nexus/mock-provider.ts`):

**`MockProvider`** (Zeilen 112–126) — umschließt ein einfaches Objekt, sodass
jede Funktion zu einem `vi.fn()` wird. Übergeben Sie die Instanz direkt an
einen `useValue`-Provider:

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

**`createMockProvider(config)`** (Zeilen 95–97) — erstellt eine
`MockProviderDI` aus einem Konfigurationsobjekt
(`MockProviderConfig`, Zeilen 9–15: `{ token, value?, factory?,
spy?, autoMock? }`). Rufen Sie `.getProvider()` auf, um die Nexus-Provider-Definition
zu erhalten:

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

Mit `autoMock: true` (und ohne `value`/`factory`) ist der Provider ein Proxy,
der für jede abgerufene Property verzögert ein `vi.fn()` zurückgibt — praktisch
für eine Abhängigkeit, die Sie zwar erfüllen müssen, aber niemals aufrufen.

## Überschreibungen auf Modulebene {#module-level-overrides}

Manchmal möchten Sie ein ganzes *Modul* überschreiben, nicht nur einen
einzelnen Provider. Definieren Sie eine Testvariante und importieren Sie diese
anstelle des echten Moduls:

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

Nützlich, um Infrastruktur (Datenbank, Redis, Dateispeicher) über viele Tests
hinweg gegen testfreundliche Implementierungen auszutauschen. Beachten Sie, dass
dies die `{ provide, useClass }`-Form des Modul-Decorators verwendet, die sich
von der Tupel-Form `create({ providers: [[token, def]] })` unterscheidet.

## Spying ohne Ersetzung {#spying-without-replacing}

Manchmal möchten Sie Aufrufe beobachten, ohne das Verhalten zu ändern:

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

Der Spy umschließt die Implementierung; er ersetzt sie nicht. Der Helfer
`TestModule.spy(token, method)` bewirkt dasselbe auf dem Test-Container.

## Das „Zwei echt, ein Fake“-Muster {#the-two-real-one-fake-pattern}

Ein gängiges Integrations-Setup — echter Logger, echte Konfiguration,
Fake-Datenbank, echte Services (wenn `UsersModule` `Database` nicht selbst
registriert, stellt `providers` es direkt bereit):

```typescript
const app = await Application.create({
  modules:                 [LoggerModule, ConfigModule.forRoot({ /* ... */ }), UsersModule],
  providers:               [[Database, { useClass: FakeDatabase }]],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

Erkennt Verdrahtungsfehler, ohne den Aufwand einer echten Datenbank zu verursachen.

## Anti-Patterns {#anti-patterns}

- **Zu viel überschreiben.** Ein Test, in dem jeder Provider gemockt ist, testet
  den Test und nicht den Code. Überschreiben Sie nur das, was Sie
  kontrollieren müssen.
- **Veränderliche gemeinsam genutzte Fakes über Tests hinweg.** Zwei Tests, die
  sich eine `FakeDatabase` teilen, sehen die Daten des jeweils anderen.
  Verwenden Sie pro Test einen frischen Fake oder `reset()` in `beforeEach`.
- **Das Framework testen.** „Löst der Container Provider auf?“ ist Aufgabe des
  Frameworks. Testen Sie Ihren Code; vertrauen Sie dem Framework.
