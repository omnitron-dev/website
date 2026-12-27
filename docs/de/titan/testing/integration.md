---
sidebar_position: 3
id: "de/titan/testing/integration"
slug: "/de/docs/titan/testing/integration"
title: "Integrationstests"
description: "Eine echte Application mit Fake-Infrastruktur starten."
locale: "de"
canonicalId: "titan/testing/integration"
canonicalSha256: "8214c6829901c034"
---

# Integrationstests {#integration-tests}

Ein Integrationstest startet eine echte Titan-`Application` mit selektiv
durch Fakes ersetzter Infrastruktur. Er deckt Verdrahtungs-, Lifecycle- und
Modulkompositionsfehler auf, die reine Unit-Tests nicht erkennen können.

Fakes werden über die Option `providers` injiziert – ein Array aus
`[token, providerDefinition]`-Tupeln, die `Application.create` nach Ihren
Modulen registriert, sodass sie gegenüber den eigenen Providern der Module Vorrang haben.
Den vollständigen Mechanismus finden Sie unter [DI-Überschreibungen](./di-overrides.md).

## Das Muster {#the-pattern}

```typescript
import { Application } from '@omnitron-dev/titan';

describe('UsersModule (integration)', () => {
  let app: Application;
  let users: UsersService;

  beforeAll(async () => {
    app = await Application.create({
      modules:   [AppModule],
      providers: [
        [Database, { useClass: FakeDatabase }],
        [REDIS,    { useValue: fakeRedis     }],
      ],
      disableGracefulShutdown: true,
    });
    await app.start();
    users = await app.resolve(UsersService);
  });

  afterAll(async () => {
    await app.stop();
  });

  beforeEach(async () => {
    await (await app.resolve(Database)).reset();   // FakeDatabase impl
  });

  it('creates a user and finds it', async () => {
    const created = await users.create({ email: 'ada@x.com' });
    const found   = await users.findById(created.id);
    expect(found).toEqual(created);
  });
});
```

## Was Ihnen eine echte Application bietet {#what-you-get-from-a-real-application}

- **Der Lifecycle** läuft. `onInit` und `onStart` für jeden Provider.
  Findet Fehler wie „Ich habe vergessen, `connect()` zu awaiten“.
- **Die Verdrahtung** ist echt. Der Container löst Provider aus Ihren
  Modulen auf, nicht aus Ihrem Test-Setup. Findet fehlende oder falsch typisierte
  Exporte.
- **Decorators** werden angewendet. `@Cache`, `@RateLimit`, `@Auth` und `@Validate`
  werden alle ausgeführt. Findet Fehler in der Reihenfolge von Decorators.
- **Events** werden ausgelöst. Subscriber erhalten `module:initialized` und
  Lifecycle-Events. Findet Handler, die bei der Subscription abstürzen.

Was Sie überspringen:

- Den Transport. Aufrufe gehen direkt durch den Container, nicht über das
  Netzwerk.
- Echte Backends (Datenbank, Redis, Drittanbieter-APIs). Ersetzen Sie diese durch Fakes
  über das `providers`-Tupel-Array.

## Lebensdauer von Fixtures {#fixture-lifetime}

Drei Muster:

### Pro Suite – am schnellsten {#per-suite--fastest}

```typescript
beforeAll(...);          // boot once
afterAll(...);           // shut down once
beforeEach(...);         // reset state per test
```

Gut geeignet, wenn die meisten Tests dasselbe Setup teilen. Risiko: Zustand
schwappt zwischen Tests über, wenn Sie ein Zurücksetzen in `beforeEach` vergessen.

### Pro Test – am sichersten {#per-test--safest}

```typescript
beforeEach(async () => {
  app = await Application.create(...);
  await app.start();
});

afterEach(async () => {
  await app.stop();
});
```

Langsamer (Boot pro Test), aber kein Überschwappen von Zustand. Verwenden Sie dies,
wenn Tests unterschiedliche Konfigurationen benötigen.

### Hybrid {#hybrid}

```typescript
beforeAll(...);          // boot the heavy stuff (modules) once
beforeEach(...);         // reset light stuff (database, cache) per test
```

Für die meisten Suites die richtige Balance.

## Hilfsfunktionen {#helpers}

Ein wiederkehrendes Test-Setup verdient eine Hilfsfunktion. Die Option `providers` ist als
`Array<[InjectionToken<unknown>, Provider<unknown>]>` typisiert
(`CreateOptions`, `IModuleOptions.imports` in `packages/titan/src/application/application.ts`),
sodass ein Booter pro Suite einfach alle zusätzlichen Tupel per Spread einfügen kann:

```typescript
// test/setup.ts
import { Application } from '@omnitron-dev/titan';
import type { InjectionToken, Provider } from '@omnitron-dev/titan/nexus';

export async function bootTestApp(
  extraProviders: Array<[InjectionToken<unknown>, Provider<unknown>]> = [],
) {
  const app = await Application.create({
    modules:   [AppModule],
    providers: [
      [Database, { useClass: FakeDatabase }],
      ...extraProviders,
    ],
    disableGracefulShutdown: true,
  });
  await app.start();
  return app;
}
```

Reduziert Boilerplate pro Testdatei:

```typescript
const app = await bootTestApp([[REDIS, { useValue: fakeRedis }]]);
```

Für Mocking, Spying und Interaktionsaufzeichnung auf Container-Ebene,
ohne den vollständigen Lifecycle zu starten, greifen Sie zu den
`@omnitron-dev/testing/titan`-Helfern (`createTestModule`,
`MockProvider`, `createMockProvider`), die in
[DI-Überschreibungen](./di-overrides.md) dokumentiert sind.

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

  const app = await Application.create(TestModule, { disableGracefulShutdown: true });
  await app.start();

  expect(order).toEqual(['A', 'B']);

  await app.stop();
});
```

## Asynchrone Startfehler testen {#testing-async-startup-failures}

```typescript
it('aborts start when onInit throws', async () => {
  @Injectable()
  class Broken implements OnInit {
    async onInit() { throw new Error('boom'); }
  }

  @Module({ providers: [Broken] })
  class TestModule {}

  const app = await Application.create(TestModule, { disableGracefulShutdown: true });
  await expect(app.start()).rejects.toThrow('boom');

  // Failed start rolls back started modules and disposes the
  // container; the app settles in ApplicationState.Failed ('failed').
  expect(app.state).toBe('failed');
});
```

## Anti-Patterns {#anti-patterns}

- **Eine einzige App für alle Suites teilen.** Die Testisolation geht verloren.
  Jede Suite bekommt ihre eigene; oder Sie verwenden eine und setzen sie strikt zurück.
- **`disableGracefulShutdown` vergessen.** Ohne diese Option installiert jede
  Test-App SIGTERM-Handler; mehrere Test-Apps kommen sich gegenseitig in die Quere.
- **Echte Backends verwenden.** Tests werden langsam und instabil. Verwenden Sie Fakes;
  heben Sie Tests mit echten Backends für eine separate, seltenere Suite auf.
- **Die Verdrahtung einer einzelnen Methode testen.** Das ist Aufgabe eines Unit-Tests.
  Integrationstests sollten Interaktionen auf Modulebene abdecken.

→ Zurück zur [Test-Übersicht](./overview.md).
