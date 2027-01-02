---
sidebar_position: 3
id: "de/testing/integration"
slug: "/de/docs/testing/integration"
title: "Integrationsmuster"
description: "Echte Application, simulierte Systemgrenzen — die Rezepte, die skalieren."
locale: "de"
canonicalId: "testing/integration"
canonicalSha256: "fc0b6e3c334f3097"
---

# Integrationsmuster {#integration-patterns}

In der Integrationsebene verstecken sich rund 70 % aller Bugs. Module werden mit echter DI miteinander verdrahtet, während externe Dienste (DB, Mailer, Zahlungsanbieter, S3) durch Fakes ersetzt werden. Dies ist die Ebene mit dem besten Signal-Rausch-Verhältnis.

## Das Grundmuster {#the-base-pattern}

```typescript
import { describe, beforeEach, afterEach, it, expect } from 'vitest';
import { Application } from '@omnitron-dev/titan';
import { AppModule } from '../src/app.module.js';

describe('user invite flow', () => {
  let app: Application;

  beforeEach(async () => {
    app = new Application({
      processHandlers: false,
      disableGracefulShutdown: true,
    });
    await app.registerModule(AppModule);
    app.register(MAILER_TOKEN, { useClass: FakeMailer }, { override: true });
    app.register(PAYMENT_PROVIDER, { useClass: FakeProvider }, { override: true });
    await app.start();
  });

  afterEach(async () => {
    await app.stop();
  });

  it('happy path', async () => {
    const users = app.resolve(UsersService);
    const mailer = app.resolve(MAILER_TOKEN) as FakeMailer;

    await users.invite({ email: 'a@b.c' });

    expect(mailer.sent).toMatchObject([{ to: 'a@b.c', template: 'invite' }]);
  });
});
```

Bestandteile:

- **`Application` mit `registerModule` + `app.register(..., { override: true })`**
  verdrahtet mit `@Module` dekorierte Klassen sowie `DynamicModule`-Factories
  (`forRoot`, `forTest`) mit vollständiger DI und Lifecycle-Hooks. Verwenden Sie
  `createTestModule` aus `@omnitron-dev/testing/titan` nur für einfache
  Nexus-`IModule`-Objekte (zum Beispiel `createModule({ name, providers, imports })`)
  und reine Container-Provider-Overrides — `createTestModule` ruft
  `Container.loadModule` direkt auf und liest weder `@Module`-Decorator-Metadaten
  noch `DynamicModule`-Deskriptoren ohne `.name`-Property (siehe
  [Hinweis zu `createTestModule`](./testing-package.md#createtestmoduleoptions--testmodule)).
- **`app.register(token, definition, { override: true })`** ersetzt Dienste an
  externen Systemgrenzen vor `app.start()`. (Die Übergabe von `providers` an
  `Application.create({ modules, providers })` registriert zusätzliche
  Root-Provider ohne `{ override: true }` und wirft einen
  `DuplicateRegistrationError`, wenn ein Modul dieses Token bereits registriert hat.)
- **`app.resolve(...)`** ruft beliebige Provider ab, einschließlich Fakes,
  sodass ein Test prüfen kann, was aufgerufen wurde.
- **`app.stop()`** gibt den Container frei und führt Teardown-Hooks sauber aus.

Transaktionsisolation ist nicht Teil dieser API — richten Sie diese in Ihren
eigenen `beforeEach`/`afterEach`-Hooks rund um die von Ihrem Modul aufgelöste
Verbindung ein, oder geben Sie jedem Worker eine eigene Datenbank (siehe unten).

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

Zeichnet lediglich Aufrufe auf. Prüfen Sie `sent` nach der Aktion mittels Assertion.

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

Verwenden Sie Fake-Timer für **alles Zeitabhängige** — Backoff,
TTL, Cron, Debounce. Echte Uhren machen Tests langsam und instabil.

### Stubs für externes HTTP {#stubbed-external-http}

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

## Datenbank-Isolation und Bereinigung {#transaction-rollback-in-detail}

Verwenden Sie `DatabaseTestingModule.forTest(...)` und `DatabaseTestingService`
aus `@omnitron-dev/testing/titan`, wenn eine Suite eine wiederholbare
Schema-Bereinigung, Seeding oder pro Suite isolierte Schemas benötigt:

```typescript
import { Application } from '@omnitron-dev/titan';
import {
  DatabaseTestingModule,
  DATABASE_TESTING_SERVICE,
  type DatabaseTestingService,
} from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

// Load DynamicModules (`forTest` / `forRoot`) and `@Module` classes through
// `Application.create(...)`, not `createTestModule(...)`.
const app = await Application.create({
  modules: [
    DatabaseTestingModule.forTest({
      connection: { dialect: 'postgres', connection: process.env.TEST_POSTGRES_URL! },
      autoClean: true,
      preserveTables: ['migrations'],
    }),
    AppModule,
  ],
  processHandlers: false,
  disableGracefulShutdown: true,
});

// DATABASE_TESTING_SERVICE is registered with an async factory — resolve with resolveAsync()
// (synchronous `resolve()` throws AsyncResolutionError).
const dbTesting = await app.container.resolveAsync(DATABASE_TESTING_SERVICE) as DatabaseTestingService;
await dbTesting.initialize();
```

Rufen Sie `await dbTesting.beforeEach()` und `await dbTesting.afterEach()` in
Ihren Test-Hooks auf, um Tabellen zwischen Tests zu bereinigen und optional neu
zu seeden, und rufen Sie `await dbTesting.afterAll()` im Teardown auf. Für eine
transaktionale Isolation ohne das Leeren der gesamten Datenbank umschließen Sie
Ihren Test-Body mit `dbTesting.runInTransaction(async (trx) => ...)` oder
`dbTesting.runWithSavepoints(async (trx) => ...)` (beachten Sie, dass
`createSavepoint` und `rollbackToSavepoint` in `v0.4.51` immer einen Fehler
werfen, da `currentTransaction` nicht gesetzt ist). `assertDatabaseHas`,
`assertDatabaseMissing` und `assertDatabaseCount` geben ein `Promise<boolean>`
zurück und werfen von sich aus niemals Fehler — umschließen Sie sie immer mit
`expect(await dbTesting.assertDatabaseHas(...)).toBe(true)`.

**Einschränkung**: Eine transaktionsbezogene Isolation deckt nur Abfragen auf
derselben Verbindung ab; Tests, die sich über mehrere Verbindungen erstrecken,
sehen keine nicht committeten Schreibvorgänge über Transaktionsgrenzen hinweg.
Verschieben Sie solche Tests in die E2E-Suite oder warten Sie auf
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

Prüft die Lifecycle-Reihenfolge, das Auslösen der Hooks sowie die Bereinigung beim Dispose.

## Datenbank-Integration {#database-integration}

### In-Memory-SQLite {#in-memory-sqlite}

Verwenden Sie `createTestDatabase` oder `withTestDatabase` aus
`@omnitron-dev/testing/titan` mit `forceSqlite: true`, wenn Sie ein schnelles,
abhängigkeitsfreies In-Memory-SQLite wünschen:

```typescript
import { Application } from '@omnitron-dev/titan';
import { withTestDatabase, DatabaseTestingModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

await withTestDatabase({ dialect: 'sqlite', forceSqlite: true }, async (ctx) => {
  const app = await Application.create({
    modules: [
      DatabaseTestingModule.forTest({ connection: ctx.connection, autoClean: true }),
      AppModule,
    ],
    processHandlers: false,
    disableGracefulShutdown: true,
  });
  await app.start();
  try {
    // Run assertions against ctx.connection
  } finally {
    await app.stop();
  }
});
```

Verwenden Sie dies, wenn:
- Tests leselastig sind und keine Postgres-spezifischen Features
  genutzt werden.
- Geschwindigkeit > Realismus.

Ohne `forceSqlite: true` startet `createTestDatabase({ dialect: 'postgres' })`
automatisch einen Docker-Container, sofern Docker verfügbar ist, und greift
andernfalls auf In-Memory-SQLite zurück (übergeben Sie `requireDocker: true`,
damit der Vorgang statt eines Fallbacks fehlschlägt).

### Echtes Postgres {#real-postgres}

Verwenden Sie ein echtes Postgres, wenn RLS, Trigger, Advisory Locks oder
jsonb-Abfragen relevant sind oder wenn das Schema Postgres-spezifisch ist. Der
gemeinsam genutzte Test-Stack ist über die Env-Helper erreichbar:

```typescript
import { Application } from '@omnitron-dev/titan';
import { TEST_POSTGRES_URL } from '@omnitron-dev/testing/env';

const app = new Application({
  processHandlers: false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(DATABASE_URL_TOKEN, { useValue: TEST_POSTGRES_URL }, { override: true });
await app.start();
```

### Docker-verwaltete Test-DB {#docker-managed-test-db}

Wenn eine Suite anstelle des gemeinsam genutzten Stacks eine eigene Instanz benötigt:

```typescript
import { Application } from '@omnitron-dev/titan';
import { DatabaseTestManager, type DockerContainer } from '@omnitron-dev/testing/docker';

let postgres: DockerContainer;
let app: Application;

beforeAll(async () => {
  postgres = await DatabaseTestManager.createPostgresContainer({ port: 'auto' });
}, 60_000);

afterAll(async () => {
  await postgres.cleanup();
});

beforeEach(async () => {
  const port = postgres.ports.get(5432);
  // Default createPostgresContainer credentials are testuser / testpass / testdb
  app = new Application({
    processHandlers: false,
    disableGracefulShutdown: true,
  });
  await app.registerModule(AppModule);
  app.register(
    DATABASE_URL_TOKEN,
    { useValue: `postgresql://testuser:testpass@localhost:${port}/testdb` },
    { override: true },
  );
  await app.start();
});
```

`port: 'auto'` fragt beim Betriebssystem nach einem freien Port und ermöglicht
es erst, mehrere Suites parallel auszuführen — ein fester Port führt zu
Kollisionen, und die Fehlermeldung nennt dann einen Port, den der Test nie
gewählt hat.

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
    const port = app.netron!.transportServers.get('http')!.port!;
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

Dies ist der wertvollste Integrationstest — echtes Wire-Format,
echte Serialisierung, echte Auth, echte Middleware. Er fängt eine
ganze Klasse von Fehlern ab, die Tests mit gemocktem RPC übersehen.

## Event-gesteuerte Assertions {#event-driven-assertions}

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

it('fires user.created after invite', async () => {
  const bus = app.resolve(EVENT_BUS_TOKEN);
  const users = app.resolve(UsersService);

  const eventPromise = waitForEvents(bus, ['user.created'], 2_000);
  await users.invite({ email: 'a@b.c' });

  const [user] = await eventPromise;
  expect(user.email).toBe('a@b.c');
});
```

`waitForEvents` wird mit einer Payload pro Event-Namen in der angeforderten
Reihenfolge aufgelöst. Richten Sie das Warten **vor** dem Auslösen der Aktion
ein — so vermeiden Sie Race Conditions. `createEventSpy(bus, 'user.created')`
ist die Alternative, wenn Sie alles prüfen möchten, was emittiert wurde, statt
nur auf das erste Event zu warten.

## Benutzerdefinierte Routen {#custom-routes}

Benutzerdefinierte Routen neben RPC benötigen eigene Tests:

```typescript
it('serves images via /render/image/*', async () => {
  await app.start();
  const port = app.netron!.transportServers.get('http')!.port!;

  const r = await fetch(`http://localhost:${port}/render/image/bucket-1/photo.jpg?width=200`);
  expect(r.status).toBe(200);
  expect(r.headers.get('content-type')).toBe('image/webp');
});
```

Rufen Sie die Route mit einem einfachen `fetch` auf; prüfen Sie Status,
Header und Body mittels Assertions.

## Geschwindigkeitsbudget {#speed-budget}

Damit eine Integrations-Suite schnell bleibt:

| Stufe | Budget pro Test |
| ----- | --------------- |
| Reines Modul | <50 ms |
| Mit In-Memory-DB | <100 ms |
| Mit Postgres-Rollback | <200 ms |
| Mit echtem HTTP-Roundtrip | <500 ms |
| Mit Docker-Bootstrap | aus der Standard-Suite ausgeschlossen |

Wenn Sie diese Werte deutlich überschreiten, testen Sie wahrscheinlich zu viel
auf einmal — teilen Sie den Test auf oder verschieben Sie ihn in die E2E-Suite.

## CI-Hinweise {#ci-considerations}

- **Parallelität**: Vitest forkt pro Datei. Tests innerhalb einer Datei
  teilen sich einen Prozess; Tests über verschiedene Dateien hinweg nicht.
  Halten Sie den Zustand auf Dateiebene minimal.
- **DB-Verbindungen**: Begrenzen Sie die Poolgröße in der Testkonfiguration;
  viele parallele Worker + ein großer Pool = Erschöpfung der Verbindungen.
- **Container-Wiederverwendung**: Bevorzugen Sie in der CI die Wiederverwendung
  von Docker-Containern über Läufe hinweg (mit einem bekannten Namen markieren
  + nicht automatisch stoppen).
- **Snapshot-Updates**: Sichern Sie diese hinter einem expliziten
  `pnpm test --update` ab — führen Sie in der CI niemals automatische Updates durch.

## Best Practices {#best-practices}

- **Ein Test, ein Verhalten.** Ein fehlschlagender Test sollte auf eine
  einzige Änderung hinweisen.
- **Echte DI in der Integration**, keine Stubs. DI-Stubs verdecken
  Verdrahtungsfehler.
- **Echter Application-Lifecycle**, keine gemockten Hooks.
- **An Systemgrenzen überschreiben**: Mailer, Zahlungsanbieter,
  Drittanbieter-APIs. Überschreiben Sie keine internen Dienste.
- **Fake-Clock verwenden**, niemals mit Sleep-Aufrufen pausieren.

## Anti-Patterns {#anti-patterns}

- **Assertions auf Log-Ausgaben.** Logs ändern sich; prüfen Sie stattdessen
  den beobachtbaren Zustand.
- **Assertions auf privaten Zustand.** Nutzen Sie öffentliche APIs zur
  Introspektion.
- **Kopplung der Testreihenfolge.** Jeder Test muss eigenständig funktionieren.
- **Teilen der App über Tests hinweg** ohne sauberen Reset. Zustandslecks
  zwischen Tests sind tückisch.
- **Snapshot-Tests für nicht-deterministische Ausgaben.** Zeitstempel,
  IDs, Hashes — ausschließen oder bereinigen.

## Siehe auch {#see-also}

- [Testing-Übersicht](./index.md)
- [Testing-Paket](./testing-package.md) — `createTestModule` und Datenbank-Testing-API
- [React-Komponententests](./react.md)
- [Laufzeitübergreifendes Testing](./cross-runtime.md)
- [Titan / Testing / DI-Overrides](../titan/testing/di-overrides.md)
