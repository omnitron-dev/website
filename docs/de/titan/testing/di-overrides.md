---
sidebar_position: 2
id: "de/titan/testing/di-overrides"
slug: "/de/docs/titan/testing/di-overrides"
title: "DI-Überschreibungen"
description: "Provider für Tests ersetzen – Fakes, Stubs und In-Memory-Implementierungen."
locale: "de"
canonicalId: "titan/testing/di-overrides"
canonicalSha256: "55f8d9f003ac8e05"
---

# DI-Überschreibungen {#di-overrides}

Die zentrale Rolle des Containers macht das Testen einfach: Ersetzen Sie
einen beliebigen Provider durch ein Test-Double, und jeder Consumer löst
dieses Double ohne Codeänderungen auf. Diese Seite dient als Referenz dafür,
*wie* Sie einen Provider in einem Titan-Test austauschen – auf
Container-Ebene, auf Ebene von `Application.create` sowie mit den
Hilfsfunktionen aus `@omnitron-dev/testing/titan`.

## Wie das Überschreiben funktioniert {#how-overriding-works}

Ein Nexus-Container indiziert Registrierungen nach Token, und **die letzte
Registrierung für ein Token gewinnt**. Überschreiben bedeutet daher einfach,
ein Token nach der ursprünglichen Registrierung erneut mit einer anderen
Provider-Definition zu registrieren.

Eine Provider-Definition hat die standardmäßige Nexus-Struktur (entweder
`useClass`, `useValue`, `useFactory`, `useToken` oder ein bloßer Konstruktor –
siehe `Provider` in `packages/titan/src/nexus/types.ts`):

```typescript
import { Container } from '@omnitron-dev/titan/nexus';

const container = new Container();

container.register(DATABASE, { useClass: FakeDatabase });
container.register(USERS_SERVICE, { useClass: UsersService });
// UsersService resolves with FakeDatabase as its `database` dep.
```

Um eine erneute Registrierung über eine bestehende hinweg zu erzwingen,
übergeben Sie `{ override: true }`:

```typescript
container.register(DATABASE, { useClass: RealDatabase });
container.register(DATABASE, { useClass: FakeDatabase }, { override: true });
// resolve(DATABASE) → FakeDatabase
```

`Application` stellt dieselbe Schnittstelle als
`app.register(token, provider, { override: true })` bereit.

## Überschreiben über `Application.create` {#overriding-through-applicationcreate}

Wenn Sie eine vollständige Anwendung für einen Integrationstest starten,
übergeben Sie die Option `providers` – ein Array aus
`[token, providerDefinition]`-**Tupeln**:

```typescript
import { Application } from '@omnitron-dev/titan';

const app = await Application.create({
  modules:   [AppModule],
  providers: [
    [Database, { useClass: FakeDatabase }],
    [REDIS,    { useValue: fakeRedis     }],
  ],
  disableGracefulShutdown: true,
});
```

Die Struktur von `providers` wird durch `CreateOptions` in
`IModuleOptions.imports` in `packages/titan/src/application/application.ts`
definiert:

```typescript
providers?: Array<[InjectionToken<unknown>, Provider<unknown>]>;
```

`create()` registriert diese im Container, **nachdem** die Module verdrahtet
wurden (`Application.create`–288 – Module in den Zeilen 269–274,
`providers` unmittelbar danach), sodass die Definition jedes Tupels gegenüber
dem gewinnt, was das Modul für dasselbe Token deklariert hat. Es gibt keine
Option `overrides` – `providers` ist der Überschreibungsmechanismus.

Die Provider-Definition jedes Tupels verwendet die standardmäßige
Nexus-Struktur:

```typescript
providers: [
  [Database, { useClass: FakeDatabase }],          // construct a fake
  [Clock,    { useValue: { now: () => 0 } }],       // pin a value
  [Cache,    { useFactory: () => new MapCache() }], // build per resolution
]
```

Nachdem alle Module und Provider registriert wurden, ruft `create()` die
Methode `container.eagerlyInitialize()` (`Application.create`) auf, sodass
Singleton-Provider – einschließlich Ihrer Fakes – konstruiert werden, bevor
`create()` aufgelöst wird.

## Fake vs. Mock vs. Stub {#fake-vs-mock-vs-stub}

Drei Ansätze, alle zulässig:

- **Fake** – eine funktionierende Implementierung auf Basis eines
  einfacheren Speichers (In-Memory-Datenbank, In-Memory-Cache). Am besten
  geeignet für Integrationstests der Verdrahtung.
- **Mock** – ein programmierbares Double, das Aufrufe aufzeichnet und
  konfigurierte Antworten zurückgibt (`vi.fn()`). Am besten geeignet für
  Unit-Tests der Geschäftslogik.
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

Verdrahten Sie ihn über `providers` und setzen Sie ihn anschließend in
`beforeEach` zurück:

```typescript
const app = await Application.create({
  modules:   [AppModule],
  providers: [[Database, { useClass: FakeDatabase }]],
  disableGracefulShutdown: true,
});
await app.start();

beforeEach(() => {
  (app.resolve(Database) as FakeDatabase).reset();
});
```

Derselbe Fake funktioniert auf jeder Testebene – Unit, Integration und E2E.

## Die `@omnitron-dev/testing/titan`-Hilfsfunktionen {#the-omnitron-devtestingtitan-helpers}

Das Testing-Paket stellt Container-seitige Testhilfen unter dem Subpfad
**`@omnitron-dev/testing/titan`** bereit (dem Eintrag `"./titan"` in der
`exports`-Map des Pakets). Sie werden **nicht** über das Paket-Root
exportiert – importieren Sie daher immer über den Subpfad:

```typescript
import {
  createTestModule,
  MockProvider,
  createMockProvider,
} from '@omnitron-dev/testing/titan';
```

Diese kapseln einen `TestContainer` (eine Unterklasse von `Container`) und
keine gestartete `Application`. Verwenden Sie sie, wenn Sie feingranulares
Mocking, Spying und Aufzeichnung von Interaktionen benötigen, ohne den
vollständigen Lebenszyklus hochzufahren.

### `createTestModule` / `TestModule` {#createtestmodule--testmodule}

`createTestModule(options)` gibt ein `TestModule` zurück
(`createTestModule` in `packages/testing/src/titan/test-module.ts`). Seine
Optionen (`TestModuleOptions`, in derselben Datei Zeilen 11–21):

```typescript
interface TestModuleOptions {
  modules?:   IModule[];
  providers?: Array<[InjectionToken<any>, ProviderDefinition<any>]>;
  mocks?:     Array<{ token: InjectionToken<any>; mock: any; spy?: boolean }>;
  config?:    Partial<IApplicationConfig>;
  autoMock?:  boolean;
}
```

`mocks` ist hierbei der Überschreibungskanal – jeder Eintrag registriert
`{ useValue: mock }` für sein Token (mit optionaler Spy-Kapselung).
`TestModule` bietet außerdem eine fließende API:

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
| ------ | ------ |
| `mock(token, mock, spy?)` | Registriert `mock` als Wert des Tokens; kapselt dessen Methoden optional in Spies. |
| `stub(token, partial)` | Registriert eine partielle Implementierung. |
| `override(token)` | Gibt `{ useValue, useClass, useFactory }` zurück – wählen Sie eine Variante. |
| `spy(token, method)` | Setzt einen Spy auf eine Methode der bereits registrierten Instanz. |
| `get(token)` | Löst aus dem Test-Container auf. |
| `resetMocks()` / `clearMocks()` / `restore()` | Steuerung des Mock-Lebenszyklus. |
| `cleanup()` | Stoppt die Anwendung (falls `createApplication()` aufgerufen wurde) und stellt den Container wieder her. |

> `TestModule.createApplication()` konstruiert eine `Application` und hängt
> den Test-Container an, ruft aber **`start()` nicht auf** – dies dient
> Tests der Container-Auflösung, nicht Lebenszyklustests. Um den echten
> Lebenszyklus (`onStart`, Modulreihenfolge, Hooks) zu testen, starten Sie
> mit `Application.create({ ..., providers: [...] })` und rufen Sie
> `app.start()` selbst auf (siehe [Integration](./integration.md)).

### `MockProvider` und `createMockProvider` {#mockprovider-and-createmockprovider}

Zwei verschiedene Hilfsfunktionen
(`packages/testing/src/titan/nexus/mock-provider.ts`):

**`MockProvider`** (Zeilen 112–126) – kapselt ein einfaches Objekt, sodass
jede Funktion zu einem `vi.fn()` wird. Übergeben Sie die Instanz direkt an
einen `useValue`-Provider:

```typescript
import { MockProvider } from '@omnitron-dev/testing/titan';

const mailer = new MockProvider({
  send:  async () => ({ id: 'msg_1' }),
  flush: () => {},
});

const app = await Application.create({
  modules:   [AppModule],
  providers: [[MAILER, { useValue: mailer }]],
  disableGracefulShutdown: true,
});

// `mailer.send` is a vi.fn — assert on it directly:
expect(mailer.send).toHaveBeenCalledWith(expect.objectContaining({ to: 'ada@x.com' }));
```

**`createMockProvider(config)`** (Zeilen 95–97) – erstellt ein
`MockProviderDI` aus einem Konfigurationsobjekt (`MockProviderConfig`,
Zeilen 9–15: `{ token, value?, factory?, spy?, autoMock? }`). Rufen Sie
`.getProvider()` auf, um die Nexus-Provider-Definition zu erhalten:

```typescript
import { createMockProvider } from '@omnitron-dev/testing/titan';

const dbMock = createMockProvider({
  token: DATABASE,
  value: new FakeDatabase(),
});

const app = await Application.create({
  modules:   [AppModule],
  providers: [[DATABASE, dbMock.getProvider()]],  // → { useValue: ... }
  disableGracefulShutdown: true,
});
```

Mit `autoMock: true` (und ohne `value`/`factory`) ist der Provider ein
Proxy, der für jede abgerufene Eigenschaft verzögert ein `vi.fn()`
zurückgibt – praktisch für eine Abhängigkeit, die Sie erfüllen müssen, aber
nie aufrufen.

## Überschreibungen auf Modulebene {#module-level-overrides}

Manchmal möchten Sie ein ganzes *Modul* überschreiben, nicht nur einen
einzelnen Provider. Definieren Sie eine Testvariante und importieren Sie
diese anstelle des Originals:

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
  disableGracefulShutdown: true,
});
```

Nützlich, um Infrastruktur (Datenbank, Redis, Dateispeicher) über viele
Tests hinweg gegen testfreundliche Implementierungen auszutauschen. Beachten
Sie, dass hier die Modul-Decorator-Struktur `{ provide, useClass }` verwendet
wird, die sich von der Tupel-Struktur `create({ providers: [[token, def]] })`
unterscheidet.

## Spionieren ohne Ersetzen {#spying-without-replacing}

Manchmal möchten Sie Aufrufe beobachten, ohne das Verhalten zu ändern:

```typescript
import { vi } from 'vitest';

const real = app.resolve(LoggerService);
const spy  = vi.spyOn(real, 'info');

// run code that should log
expect(spy).toHaveBeenCalledWith('ready', expect.objectContaining({ port: 3000 }));
```

Der Spy kapselt die Implementierung; er ersetzt sie nicht. Die
Hilfsfunktion `TestModule.spy(token, method)` bewirkt dasselbe für den
Test-Container.

## Das „Zwei echt, ein Fake“-Muster {#the-two-real-one-fake-pattern}

Ein gängiges Integrations-Setup – echter Logger, echte Konfiguration,
Fake-Datenbank, echte Services:

```typescript
const app = await Application.create({
  modules:   [LoggerModule, ConfigModule.forRoot({ /* ... */ }), UsersModule],
  providers: [[Database, { useClass: FakeDatabase }]],
  disableGracefulShutdown: true,
});
```

Erkennt Verdrahtungsfehler, ohne die Kosten einer echten Datenbank zu
verursachen.

## Anti-Pattern {#anti-patterns}

- **Zu viel überschreiben.** Ein Test, bei dem jeder Provider gemockt ist,
  testet den Test, nicht den Code. Überschreiben Sie nur das, was Sie
  kontrollieren müssen.
- **Veränderliche gemeinsame Fakes über Tests hinweg.** Zwei Tests, die
  sich eine `FakeDatabase` teilen, sehen die Daten des jeweils anderen.
  Verwenden Sie pro Test einen frischen Fake oder `reset()` in `beforeEach`.
- **Das Framework testen.** „Löst der Container Provider auf?“ ist Aufgabe
  des Frameworks. Testen Sie Ihren Code; vertrauen Sie dem Framework.
