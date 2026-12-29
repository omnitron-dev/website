---
sidebar_position: 3
id: "de/testing/integration"
slug: "/de/docs/testing/integration"
title: "Integrationsmuster"
description: "Echte Application, gefakte Grenzen – die Rezepte, die skalieren."
locale: "de"
canonicalId: "testing/integration"
canonicalSha256: "9e09319977dc1322"
---

# Integrationsmuster {#integration-patterns}

In der Integrationsebene verstecken sich ca. 70 % aller Bugs. Module werden
mit echter DI verdrahtet, während externe Dienste (DB, Mailer,
Zahlungsanbieter, S3) durch Fakes ersetzt werden. Dies ist die Ebene mit dem
höchsten Signal-Rausch-Verhältnis.

## Das Grundmuster {#the-base-pattern}

```typescript
import { describe, beforeEach, afterEach, it, expect } from 'vitest';
import { createTestModule, type TestModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

describe('user invite flow', () => {
  let mod: TestModule;

  beforeEach(() => {
    // `TestModuleOptions.modules` expects `IModule` instances (for example
    // `new AppModule()` or an object implementing `IModule`), not bare `@Module`
    // class constructors.
    mod = createTestModule({
      modules: [new AppModule()],
      providers: [
        [MAILER_TOKEN, { useClass: FakeMailer }],
        [PAYMENT_PROVIDER, { useClass: FakeProvider }],
      ],
    });
  });

  afterEach(async () => {
    await mod.cleanup();
  });

  it('happy path', async () => {
    const container = mod.getContainer();
    const users = container.resolve(UsersService);
    const mailer = container.resolve(MAILER_TOKEN) as FakeMailer;

    await users.invite({ email: 'a@b.c' });

    expect(mailer.sent).toMatchObject([{ to: 'a@b.c', template: 'invite' }]);
  });
});
```

Bestandteile:

- **`createTestModule`** setzt einen DI-Container aus Ihren Modulen,
  Provider-Überschreibungen und Mocks für Tests auf Container-Ebene über `mod.getContainer()` zusammen.
  Wenn ein Test den vollständigen `Application`-Lifecycle (`start()` / `stop()`,
  Modul-Hooks, Netron-Listener) benötigt, erstellen Sie ihn direkt mit
  `Application.create({ modules, providers, disableGracefulShutdown: true })`
  (siehe [Hinweis zu `TestModule.createApplication()`](./testing-package.md#createtestmoduleoptions--testmodule)).
- **`providers`** nimmt `[token, definition]`-Paare entgegen und ersetzt
  Dienste an externen Systemgrenzen durch Fakes. `mocks` nimmt
  `{ token, mock, spy? }`-Einträge entgegen, wenn Sie ein Mock-Objekt statt
  einer Klasse verwenden möchten.
- **`getContainer().resolve(...)`** holt beliebige Abhängigkeiten aus dem Container,
  einschließlich der Fakes, sodass ein Test prüfen kann, was aufgerufen wurde.
- **`cleanup()`** gibt den Container sowie alles, was darin gestartet wurde, frei.

Transaktionsisolation ist nicht Teil dieser API – richten Sie diese selbst in
`beforeEach`/`afterEach` rund um die Verbindung ein, die Ihr Modul auflöst, oder
geben Sie jedem Worker eine eigene Datenbank (siehe unten).

## Fake-Muster {#fake-patterns}

### Fake-Mailer {#fake-mailer}

```typescript
class FakeMailer implements IMailer {
  public sent: SentMessage[] = [];

  async send(msg: SentMessage) {
    this.sent.push(msg);
  }
}
```

Zeichnet einfach Aufrufe auf. Prüfen Sie nach der Aktion mit Assertions auf `sent`.

### Fake-Clock {#fake-clock}

```typescript
import { vi } from 'vitest';

beforeEach(() => vi.useFakeTimers());
afterEach(()  => vi.useRealTimers());

it('respects backoff', async () => {
  const promise = withRetry(() => failOnce());
  await vi.advanceTimersByTimeAsync(500);
  await vi.advanceTimersByTimeAsync(1_000);
  expect(await promise).toBe('success');
});
```

Verwenden Sie Fake-Timer für **alles Zeitabhängige** – Backoff,
TTL, Cron, Debounce. Echte Uhren machen Tests langsam und unzuverlässig.

### Gestubte externe HTTP-Aufrufe {#stubbed-external-http}

```typescript
import { setupServer } from 'msw/node';
import { http, HttpResponse } from 'msw';

const server = setupServer(
  http.get('https://api.partner.example/v1/users/:id', () =>
    HttpResponse.json({ id: 'remote-1', email: 'partner@x.com' })),
);

beforeAll(() => server.listen());
afterEach(() => server.resetHandlers());
afterAll(()  => server.close());
```

[`msw`](https://mswjs.io/) fängt Anfragen auf der Netzwerkebene ab,
ohne den Anwendungscode zu verändern.

## Datenbankisolation und -bereinigung {#transaction-rollback-in-detail}

Verwenden Sie `DatabaseTestingModule.forTest(...)` und `DatabaseTestingService` aus
`@omnitron-dev/testing/titan`, wenn eine Testsuite eine wiederholbare Schema-Bereinigung,
Seeding oder pro Suite isolierte Schemas benötigt:

```typescript
import {
  createTestModule,
  DatabaseTestingModule,
  DATABASE_TESTING_SERVICE,
  type DatabaseTestingService,
} from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

const mod = createTestModule({
  modules: [
    DatabaseTestingModule.forTest({
      connection: { dialect: 'postgres', connection: process.env.TEST_POSTGRES_URL! },
      autoClean: true,
      preserveTables: ['migrations'],
    }),
    new AppModule(),
  ],
});

// DATABASE_TESTING_SERVICE is registered with an async factory — resolve with resolveAsync()
// (synchronous `resolve()` throws AsyncResolutionError).
const dbTesting = await mod.getContainer().resolveAsync(DATABASE_TESTING_SERVICE) as DatabaseTestingService;
await dbTesting.initialize();
```

Rufen Sie `await dbTesting.beforeEach()` und `await dbTesting.afterEach()` in Ihren
Test-Hooks auf, um Tabellen zwischen den Tests zu bereinigen und optional neu zu seeden, und rufen Sie
`await dbTesting.afterAll()` im Teardown auf. Wenn ein Test eigene PostgreSQL-Abfragen
in einer Transaktion kapselt, setzen `dbTesting.createSavepoint('sp1')` und
`dbTesting.rollbackToSavepoint('sp1')` verschachtelte Änderungen zurück, ohne
die gesamte Datenbank zu leeren. `assertDatabaseHas`, `assertDatabaseMissing`
und `assertDatabaseCount` geben `Promise<boolean>` zurück und werfen von sich aus nie Fehler –
kapseln Sie sie daher immer in `expect(await dbTesting.assertDatabaseHas(...)).toBe(true)`.

**Hinweis**: Eine transaktionsbasierte Isolation deckt nur Abfragen auf derselben
Verbindung ab; Tests, die sich über mehrere Verbindungen erstrecken, sehen keine nicht committeten
Schreibvorgänge über Transaktionsgrenzen hinweg. Verschieben Sie solche Tests nach E2E oder warten Sie auf
`DatabaseTestingModule.createIsolatedModule()`, das
`Promise<{ module, service?, cleanup }>` zurückgibt.

## Lifecycle-Test {#lifecycle-test}

```typescript
import { Application } from '@omnitron-dev/titan';
import { Module } from '@omnitron-dev/titan/decorators';
import type { IModule } from '@omnitron-dev/titan/nexus';

it('runs lifecycle hooks in module order', async () => {
  const calls: string[] = [];

  @Module({ providers: [] })
  class AModule implements IModule {
    readonly name = 'A';
    async onStart() { calls.push('A'); }
  }

  @Module({ imports: [AModule], providers: [] })
  class BModule implements IModule {
    readonly name = 'B';
    async onStart() { calls.push('B'); }
  }

  const app = await Application.create({
    modules:                 [AModule, BModule],
    disableGracefulShutdown: true,
    processHandlers:         false,
  });
  await app.start();

  try {
    expect(calls).toEqual(['A', 'B']);
  } finally {
    await app.stop();
  }
});
```

Überprüft die Lifecycle-Reihenfolge, die Ausführung der Hooks und die Freigabe beim Cleanup.

## Datenbankintegration {#database-integration}

### In-Memory-SQLite {#in-memory-sqlite}

Verwenden Sie `createTestDatabase` oder `withTestDatabase` aus `@omnitron-dev/testing/titan`
mit `forceSqlite: true`, wenn Sie schnelles, abhängigkeitsfreies In-Memory-SQLite benötigen:

```typescript
import { withTestDatabase, DatabaseTestingModule, createTestModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

await withTestDatabase({ dialect: 'sqlite', forceSqlite: true }, async (ctx) => {
  const mod = createTestModule({
    modules: [
      DatabaseTestingModule.forTest({ connection: ctx.connection, autoClean: true }),
      new AppModule(),
    ],
  });
  try {
    // Run assertions against ctx.connection
  } finally {
    await mod.cleanup();
  }
});
```

Verwenden Sie dies, wenn:
- Tests leselastig sind und keine Postgres-spezifischen Features genutzt
  werden.
- Geschwindigkeit wichtiger als Realitätsnähe ist.

Ohne `forceSqlite: true` startet `createTestDatabase({ dialect: 'postgres' })`
automatisch einen Docker-Container, sofern Docker verfügbar ist, und fällt andernfalls
auf In-Memory-SQLite zurück (übergeben Sie `requireDocker: true`, um statt eines
Fallbacks einen Fehler auszulösen).

### Echtes Postgres {#real-postgres}

Verwenden Sie ein echtes Postgres, wenn RLS, Trigger, Advisory Locks oder jsonb-Abfragen
eine Rolle spielen oder das Schema Postgres-spezifisch ist. Der gemeinsam genutzte
Test-Stack ist über die Env-Helfer erreichbar:

```typescript
import { TEST_POSTGRES_URL } from '@omnitron-dev/testing/env';

mod = createTestModule({
  modules: [new AppModule()],
  providers: [[DATABASE_URL_TOKEN, { useValue: TEST_POSTGRES_URL }]],
});
```

### Docker-verwaltete Test-DB {#docker-managed-test-db}

Wenn eine Suite eine eigene Instanz statt des gemeinsam genutzten Stacks benötigt:

```typescript
import { DatabaseTestManager, type DockerContainer } from '@omnitron-dev/testing/docker';

let postgres: DockerContainer;

beforeAll(async () => {
  postgres = await DatabaseTestManager.createPostgresContainer({ port: 'auto' });
}, 60_000);

afterAll(async () => {
  await postgres.cleanup();
});

beforeEach(() => {
  const port = postgres.ports.get(5432);
  // Default createPostgresContainer credentials are testuser / testpass / testdb
  mod = createTestModule({
    modules: [new AppModule()],
    providers: [[DATABASE_URL_TOKEN, { useValue: `postgresql://testuser:testpass@localhost:${port}/testdb` }]],
  });
});
```

`port: 'auto'` fragt beim Betriebssystem nach einem freien Port und ermöglicht es erst, dass mehrere
Suiten parallel laufen – ein fester Port führt zu Kollisionen, und die
Fehlermeldung nennt dann einen Port, den der Test nie selbst gewählt hat.

## Netron-Integrationstests {#netron-integration-tests}

```typescript
import { Application } from '@omnitron-dev/titan';
import { NetronClient } from '@omnitron-dev/netron-browser';

describe('end-to-end users service', () => {
  let app: Application;
  let client: NetronClient;

  beforeEach(async () => {
    app = await Application.create({
      modules:                 [AppModule],
      disableGracefulShutdown: true,
      processHandlers:         false,
    });
    await app.start();

    // Register the transport server with `port: 0` and read back the port
    // the OS assigned — the server reports the port it bound, not the one
    // it was asked for.
    const port = app.netron.transportServers.get('http')!.port!;
    client = new NetronClient({ url: `http://localhost:${port}` });
    await client.connect();
  });

  afterEach(async () => {
    await client.disconnect();
    await app.stop();
  });

  it('returns a user over the wire', async () => {
    const users = client.service<UsersService>('users');
    const u     = await users.findById('u_42');
    expect(u.email).toBe('a@b.c');
  });
});
```

Dies ist der wertvollste Integrationstest – echtes Wire-Format,
echte Serialisierung, echte Authentifizierung, echte Middleware. Er deckt eine
große Klasse von Bugs auf, die gemockte RPC-Tests übersehen.

## Ereignisgesteuerte Assertions {#event-driven-assertions}

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

it('fires user.created after invite', async () => {
  const container = mod.getContainer();
  const bus = container.resolve(EVENT_BUS_TOKEN);
  const users = container.resolve(UsersService);

  const eventPromise = waitForEvents(bus, ['user.created'], 2_000);
  await users.invite({ email: 'a@b.c' });

  const [user] = await eventPromise;
  expect(user.email).toBe('a@b.c');
});
```

`waitForEvents` wird mit einer Payload pro Event-Namen in der angeforderten
Reihenfolge aufgelöst. Richten Sie das Warten **vor** dem Auslösen der Aktion ein – so vermeiden Sie Race Conditions.
`createEventSpy(bus, 'user.created')` ist die Alternative, wenn Sie
alles inspizieren möchten, was emittiert wurde, statt nur auf das erste Event zu warten.

## Benutzerdefinierte Routen {#custom-routes}

Benutzerdefinierte Routen neben RPC benötigen eigene Tests:

```typescript
it('serves images via /render/image/*', async () => {
  await app.start();
  const port = app.netron.transportServers.get('http')!.port!;

  const r = await fetch(`http://localhost:${port}/render/image/bucket-1/photo.jpg?width=200`);
  expect(r.status).toBe(200);
  expect(r.headers.get('content-type')).toBe('image/webp');
});
```

Rufen Sie die Route mit einem einfachen `fetch` auf; prüfen Sie Status, Header und Body.

## Geschwindigkeitsbudget {#speed-budget}

Damit eine Integrationssuite schnell bleibt:

| Stufe | Budget pro Test |
| ----- | --------------- |
| Reines Modul | <50 ms |
| Mit In-Memory-DB | <100 ms |
| Mit Postgres-Rollback | <200 ms |
| Mit echtem HTTP-Roundtrip | <500 ms |
| Mit Docker-Bootstrap | aus der Standard-Suite ausgeschlossen |

Wenn Sie diese Werte deutlich überschreiten, testen Sie wahrscheinlich zu viel auf
einmal – teilen Sie den Test auf oder verschieben Sie ihn nach E2E.

## CI-Überlegungen {#ci-considerations}

- **Parallelität**: Vitest forkt pro Datei. Tests innerhalb einer Datei
  teilen sich einen Prozess; Tests über Dateigrenzen hinweg nicht. Halten Sie den Zustand
  auf Dateiebene minimal.
- **DB-Verbindungen**: Begrenzen Sie die Pool-Größe in der Testkonfiguration; viele
  parallele Worker + großer Pool = Erschöpfung der Verbindungen.
- **Container-Wiederverwendung**: Bevorzugen Sie in der CI die Wiederverwendung von Docker-Containern
  über mehrere Läufe hinweg (mit bekanntem Namen markieren + nicht automatisch stoppen).
- **Snapshot-Aktualisierungen**: Nur explizit über `pnpm test --update` zulassen –
  in der CI niemals automatisch aktualisieren.

## Best Practices {#best-practices}

- **Ein Test, ein Verhalten.** Ein fehlschlagender Test sollte auf eine
  einzelne Änderung hinweisen.
- **Echte DI in Integrationstests**, keine Stubs. DI-Stubs verdecken
  Verdrahtungsfehler.
- **Echter Application-Lifecycle**, keine gemockten Hooks.
- **An Systemgrenzen überschreiben**: Mailer, Zahlungsanbieter,
  Drittanbieter-APIs. Überschreiben Sie keine internen Dienste.
- **Uhr faken**, niemals schlafen.

## Anti-Patterns {#anti-patterns}

- **Assertions auf Log-Ausgaben.** Logs ändern sich; prüfen Sie auf beobachtbaren
  Zustand.
- **Assertions auf privaten Zustand.** Nutzen Sie öffentliche APIs zur Introspektion.
- **Kopplung der Testreihenfolge.** Jeder Test muss eigenständig funktionieren.
- **Teilen einer App über Tests hinweg** ohne sauberen Reset. Zustandslecks
  zwischen Tests sind tückisch.
- **Snapshot-Tests für nicht-deterministische Ausgaben.** Zeitstempel,
  IDs, Hashes – ausschließen oder bereinigen.

## Siehe auch {#see-also}

- [Testing-Übersicht](./index.md)
- [Testing-Paket](./testing-package.md) – `createTestModule` und die Datenbank-Testing-API
- [React-Komponententests](./react.md)
- [Runtime-übergreifendes Testing](./cross-runtime.md)
- [Titan / Testing / DI-Überschreibungen](../titan/testing/di-overrides.md)
