---
sidebar_position: 3
id: "de/titan/testing/integration"
slug: "/de/docs/titan/testing/integration"
title: "Integrationstests"
description: "Eine echte Application mit simulierter Infrastruktur starten."
locale: "de"
canonicalId: "titan/testing/integration"
canonicalSha256: "564355d2937bd5e6"
---

# Integrationstests {#integration-tests}

Ein Integrationstest startet eine echte Titan `Application` mit selektiv
simulierter Infrastruktur. Dadurch werden Verdrahtungs-, Lifecycle- und
Modulkompositionsfehler aufgedeckt, die reine Unit-Tests nicht erfassen können.

Ersetzen Sie Infrastruktur-Provider vor `app.start()` mithilfe von
`new Application(...)` + `app.registerModule(AppModule)` +
`app.register(token, def, { override: true })` (oder tauschen Sie das
Infrastrukturmodul in einem `TestAppModule` aus). Beachten Sie, dass
`Application.create({ providers })` zusätzliche Root-Provider **ohne**
`{ override: true }` registriert und einen `DuplicateRegistrationError` auslöst,
wenn ein Modul dieses Token bereits registriert hat. Den vollständigen
Mechanismus finden Sie unter [DI-Overrides](./di-overrides.md).

## Das Muster {#the-pattern}

```typescript
import { Application } from '@omnitron-dev/titan';

describe('UsersModule (integration)', () => {
  let app: Application;
  let users: UsersService;

  beforeAll(async () => {
    app = new Application({
      processHandlers:         false,
      disableGracefulShutdown: true,
    });
    await app.registerModule(AppModule);
    app.register(Database, { useClass: FakeDatabase }, { override: true });
    app.register(REDIS,    { useValue: fakeRedis },     { override: true });
    await app.start();
    users = app.resolve(UsersService);
  });

  afterAll(async () => {
    await app.stop();
  });

  beforeEach(async () => {
    await (app.resolve(Database) as FakeDatabase).reset();   // FakeDatabase impl
  });

  it('creates a user and finds it', async () => {
    const created = await users.create({ email: 'ada@x.com' });
    const found   = await users.findById(created.id);
    expect(found).toEqual(created);
  });
});
```

## Was Ihnen eine echte Application bietet {#what-you-get-from-a-real-application}

- **Der Lifecycle** wird ausgeführt: `onInit` / `onDestroy` von Providern sowie
  `onStart` / `onStop` von `@Module`. Dadurch werden Fehler wie „Ich habe
  vergessen, auf `connect()` zu warten“ abgefangen.
- **Die Verdrahtung (Wiring)** ist real. Der Container löst Provider aus Ihren
  Modulen auf, nicht aus Ihrem Test-Setup. Fehlende oder falsch typisierte
  Exports werden erkannt.
- **Dekoratoren** greifen: umschließende Interceptoren (`@Retry`, `@Timeout`,
  `@Memoize`) und DI-Metadaten sind aktiv (beachten Sie, dass `@Auth`- und
  `@Contract`-Prüfungen auf RPC-Ebene bei Netron-Wire-Aufrufen ausgeführt werden
  und `@RateLimit`/`@Cache` aus `@omnitron-dev/titan/decorators` reine
  Metadaten sind).
- **Events** werden ausgelöst. Subscriber erhalten `module:registered`,
  `module:started`, `module:stopped` sowie Lifecycle-Events. Dadurch werden
  Handler erkannt, die beim Abonnieren abstürzen.

Was Sie überspringen:

- Den Transport. Aufrufe laufen direkt über den Container und nicht über das
  Netzwerk.
- Echte Backends (Datenbank, Redis, Drittanbieter-APIs). Ersetzen Sie diese über
  `app.register(..., { override: true })` oder ein Testmodul durch Fakes.

## Lebensdauer von Fixtures {#fixture-lifetime}

Drei Muster:

### Pro Suite — am schnellsten {#per-suite--fastest}

```typescript
beforeAll(...);          // boot once
afterAll(...);           // shut down once
beforeEach(...);         // reset state per test
```

Gut geeignet, wenn sich die meisten Tests dasselbe Setup teilen. Risiko:
Zustand kann zwischen Tests durchsickern, wenn Sie ein Zurücksetzen in
`beforeEach` vergessen.

### Pro Test — am sichersten {#per-test--safest}

```typescript
beforeEach(async () => {
  app = await Application.create(...);
  await app.start();
});

afterEach(async () => {
  await app.stop();
});
```

Langsamer (Start pro Test), aber kein Durchsickern von Zustand. Verwenden Sie
dieses Muster, wenn Tests unterschiedliche Konfigurationen benötigen.

### Hybrid {#hybrid}

```typescript
beforeAll(...);          // boot the heavy stuff (modules) once
beforeEach(...);         // reset light stuff (database, cache) per test
```

Für die meisten Suites die richtige Balance.

## Hilfsfunktionen {#helpers}

Ein wiederkehrendes Test-Setup verdient eine Hilfsfunktion, die `AppModule`
registriert und vor `start()` Overrides mit `{ override: true }` anwendet:

```typescript
// test/setup.ts
import { Application } from '@omnitron-dev/titan';
import type { InjectionToken, Provider } from '@omnitron-dev/titan/nexus';

export async function bootTestApp(
  overrides: Array<[InjectionToken<unknown>, Provider<unknown>]> = [],
) {
  const app = new Application({
    processHandlers:         false,
    disableGracefulShutdown: true,
  });
  await app.registerModule(AppModule);
  app.register(Database, { useClass: FakeDatabase }, { override: true });
  for (const [token, provider] of overrides) {
    app.container.register(token, provider, { override: true });
  }
  await app.start();
  return app;
}
```

Reduziert den Boilerplate-Code pro Testdatei:

```typescript
const app = await bootTestApp([[REDIS, { useValue: fakeRedis }]]);
```

Für Mocking, Spying und Interaktionsaufzeichnung auf Container-Ebene, ohne den
vollständigen Lifecycle zu starten, greifen Sie zu den Hilfsfunktionen aus
`@omnitron-dev/testing/titan` (`createTestModule`, `MockProvider`,
`createMockProvider`), die unter [DI-Overrides](./di-overrides.md)
dokumentiert sind.

## Lifecycle-Hooks testen {#testing-lifecycle-hooks}

```typescript
it('calls onInit in dependency order', async () => {
  const order: string[] = [];

  @Injectable()
  class A implements OnInit {
    async onInit() { order.push('A'); }
  }
  @Injectable()
  class B implements OnInit {
    constructor(private a: A) {}
    async onInit() { order.push('B'); }
  }

  @Module({ providers: [A, B] })
  class TestModule {}

  const app = await Application.create(TestModule, {
    processHandlers:         false,
    disableGracefulShutdown: true,
  });
  await app.start();

  expect(order).toEqual(['A', 'B']);

  await app.stop();
});
```

## Asynchrone Startfehler testen {#testing-async-startup-failures}

Da `Application.create()` intern `container.eagerlyInitialize()` ausführt,
führt eine Ausnahme in `onInit()` eines Eager-Providers dazu, dass
`Application.create()` selbst fehlschlägt. Eine Ausnahme in `onStart()` eines
`@Module` lässt `app.start()` fehlschlagen und hinterlässt
`app.state === 'failed'`:

```typescript
it('rejects Application.create when eager onInit throws', async () => {
  @Injectable()
  class Broken implements OnInit {
    async onInit() { throw new Error('boom'); }
  }

  @Module({ providers: [Broken] })
  class TestModule {}

  await expect(
    Application.create(TestModule, {
      processHandlers:         false,
      disableGracefulShutdown: true,
    }),
  ).rejects.toThrow('boom');
});

it('aborts start and sets failed state when module onStart throws', async () => {
  @Module({})
  class BrokenStartModule {
    async onStart() { throw new Error('start boom'); }
  }

  const app = await Application.create(BrokenStartModule, {
    processHandlers:         false,
    disableGracefulShutdown: true,
  });
  await expect(app.start()).rejects.toThrow('start boom');

  // Failed start rolls back started modules and disposes the
  // container; the app settles in ApplicationState.Failed ('failed').
  expect(app.state).toBe('failed');
});
```

## Anti-Patterns {#anti-patterns}

- **Eine App über alle Suites hinweg teilen.** Die Testisolation geht verloren.
  Jede Suite sollte ihre eigene Instanz erhalten – oder Sie verwenden eine
  einzige und setzen sie konsequent zurück.
- **`processHandlers: false` vergessen.** Ohne `processHandlers: false` bindet
  jede Test-App `SIGTERM`/`SIGINT`/`SIGHUP` sowie Fatal-Error-Handler an
  `process`, sodass sich mehrere Test-Apps gegenseitig in die Quere kommen.
  (Kombinieren Sie dies mit `disableGracefulShutdown: true`, wenn Sie auch die
  standardmäßigen Shutdown-Aufgaben überspringen möchten.)
- **Echte Backends verwenden.** Tests werden langsam und instabil (flaky).
  Verwenden Sie Fakes und behalten Sie Tests gegen echte Backends einer
  separaten, seltener ausgeführten Suite vor.
- **Die Verdrahtung einer einzelnen Methode testen.** Das ist Aufgabe eines
  Unit-Tests. Integrationstests sollten Interaktionen auf Modulebene abdecken.

→ Zurück zur [Test-Übersicht](./overview.md).
