---
sidebar_position: 3
id: "de/titan/testing/integration"
slug: "/de/docs/titan/testing/integration"
title: "Integrationstests"
description: "Eine echte Application mit simulierter Infrastruktur starten."
locale: "de"
canonicalId: "titan/testing/integration"
canonicalSha256: "313574dcbdff8939"
---

# Integrationstests {#integration-tests}

Ein Integrationstest startet eine echte Titan-`Application` mit gezielt
simulierter Infrastruktur. Dadurch deckt er Fehler bei der Verdrahtung, im
Lifecycle und bei der Modulkomposition auf, die reine Unit-Tests nicht erfassen
können.

Ersetzen Sie Infrastruktur-Provider vor `app.start()` mithilfe von
`new Application(...)` + `app.registerModule(AppModule)` +
`app.container.register(token, def, { override: true })` (verwenden Sie
`app.container`, wenn Sie Klassenkonstruktoren übergeben, da
`Application.register` / `resolve` ein `Token<T>` erfordern; oder tauschen Sie
das Infrastrukturmodul in einem `TestAppModule` aus). Beachten Sie, dass
`Application.create({ providers })` zusätzliche Root-Provider **ohne**
`{ override: true }` registriert und einen `DuplicateRegistrationError` wirft,
wenn ein Modul dieses Token bereits registriert hat. Unter
[DI-Überschreibungen](./di-overrides.md) finden Sie den vollständigen
Mechanismus.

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
    app.container.register(Database, { useClass: FakeDatabase }, { override: true });
    app.container.register(REDIS,    { useValue: fakeRedis },     { override: true });
    await app.start();
    users = app.container.resolve(UsersService);
  });

  afterAll(async () => {
    await app.stop();
  });

  beforeEach(async () => {
    await (app.container.resolve(Database) as FakeDatabase).reset();   // FakeDatabase impl
  });

  it('creates a user and finds it', async () => {
    const created = await users.create({ email: 'ada@x.com' });
    const found   = await users.findById(created.id);
    expect(found).toEqual(created);
  });
});
```

## Was Sie mit einer echten Application erhalten {#what-you-get-from-a-real-application}

- Der **Lifecycle** wird ausgeführt: `onInit` / `onDestroy` von Providern sowie
  `@Module` `onStart` / `onStop`. Erkennt Fehler wie ein vergessenes `await` bei
  `connect()`.
- Die **Verdrahtung** ist real. Der Container löst Provider aus Ihren Modulen
  auf, nicht aus Ihrem Test-Setup. Erkennt fehlende oder falsch typisierte
  Exports.
- **Decorators** greifen: Umschließende Interceptoren (`@Retry`, `@Timeout`,
  `@Memoize`) und DI-Metadaten sind aktiv (beachten Sie, dass `@Auth`- und
  `@Contract`-Prüfungen der RPC-Schicht bei Netron-Wire-Aufrufen ausgeführt
  werden und `@RateLimit`/`@Cache` aus `@omnitron-dev/titan/decorators` reine
  Metadaten sind).
- **Events** werden ausgelöst. Subscriber erhalten `module:registered`,
  `module:started`, `module:stopped` sowie Lifecycle-Events. Erkennt Handler, die
  beim Abonnieren abstürzen.

Was Sie überspringen:

- Den Transport. Aufrufe laufen direkt über den Container und nicht über das
  Netzwerk.
- Echte Backends (Datenbank, Redis, Drittanbieter-APIs). Ersetzen Sie diese
  durch Fakes über `app.register(..., { override: true })` oder ein Testmodul.

## Lebensdauer von Fixtures {#fixture-lifetime}

Drei Muster:

### Pro Suite — am schnellsten {#per-suite--fastest}

```typescript
beforeAll(...);          // boot once
afterAll(...);           // shut down once
beforeEach(...);         // reset state per test
```

Gut geeignet, wenn sich die meisten Tests dasselbe Setup teilen. Risiko:
Zustand überträgt sich zwischen Tests, wenn Sie einen Reset in `beforeEach`
vergessen.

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

Langsamer (Start pro Test), aber keine Zustandslecks. Verwenden Sie dies, wenn
Tests unterschiedliche Konfigurationen benötigen.

### Hybrid {#hybrid}

```typescript
beforeAll(...);          // boot the heavy stuff (modules) once
beforeEach(...);         // reset light stuff (database, cache) per test
```

Die richtige Balance für die meisten Test-Suites.

## Hilfsfunktionen {#helpers}

Ein wiederkehrendes Test-Setup verdient eine Hilfsfunktion, die `AppModule`
registriert und vor `start()` Überschreibungen mit `{ override: true }`
anwendet:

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
  app.container.register(Database, { useClass: FakeDatabase }, { override: true });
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

Für Mocking, Spying und Interaktionsaufzeichnung auf Container-Ebene ohne
Starten des vollständigen Lifecycles greifen Sie auf die Hilfsfunktionen aus
`@omnitron-dev/testing/titan` (`createTestModule`, `MockProvider`,
`createMockProvider`) zurück, die unter [DI-Überschreibungen](./di-overrides.md)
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

Da `Application.create()` die Methode `container.eagerlyInitialize()` ausführt,
schlägt bei einer Exception in `onInit()` eines Eager-Providers bereits
`Application.create()` selbst fehl. Eine Exception in `onStart()` eines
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
  Jede Suite erhält ihre eigene Instanz; oder Sie verwenden eine einzige und
  setzen sie konsequent zurück.
- **`processHandlers: false` vergessen.** Ohne `processHandlers: false`
  registriert jede Test-App Handler für `SIGTERM`/`SIGINT`/`SIGHUP` sowie für
  schwerwiegende Fehler auf `process`, sodass sich mehrere Test-Apps gegenseitig
  überschreiben. (Kombinieren Sie dies mit `disableGracefulShutdown: true`,
  wenn Sie auch die standardmäßigen Shutdown-Tasks überspringen möchten.)
- **Echte Backends verwenden.** Tests werden langsam und instabil. Nutzen Sie
  Fakes und behalten Sie Tests gegen echte Backends einer separaten, seltener
  ausgeführten Suite vor.
- **Nur die Verdrahtung einer einzelnen Methode testen.** Das ist Aufgabe eines
  Unit-Tests. Integrationstests sollten Interaktionen auf Modulebene abdecken.

→ Zurück zur [Test-Übersicht](./overview.md).
