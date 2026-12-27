---
sidebar_position: 3
id: "de/testing/integration"
slug: "/de/docs/testing/integration"
title: "Integrationsmuster"
description: "Echte Application, gefakte Systemgrenzen – die Rezepte, die skalieren."
locale: "de"
canonicalId: "testing/integration"
canonicalSha256: "3f61bffeb4e0d74e"
---

# Integrationsmuster {#integration-patterns}

In der Integrationsschicht verbergen sich rund 70 % aller Bugs. Module werden
über echte DI miteinander verdrahtet, während externe Dienste (DB, Mailer,
Zahlungsanbieter, S3) durch Fakes ersetzt werden. Diese Ebene bietet das
höchste Signal-Rausch-Verhältnis.

## Das Basismuster {#the-base-pattern}

```typescript
import { describe, beforeEach, afterEach, it, expect } from 'vitest';
import { createTestModule, type TestModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

describe('user invite flow', () => {
  let mod: TestModule;

  beforeEach(() => {
    mod = createTestModule({
      modules: [AppModule],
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

- **`createTestModule`** stellt einen Container aus Ihren Modulen,
  Provider-Überschreibungen und Mocks zusammen. Rufen Sie `createApplication()`
  darauf auf, wenn ein Test den vollständigen `Application`-Lifecycle statt nur
  den Container benötigt.
- **`providers`** nimmt `[token, definition]`-Paare entgegen und ersetzt
  Dienste an externen Systemgrenzen durch Fakes. `mocks` akzeptiert
  `{ token, mock, spy? }`-Einträge, wenn Sie statt einer Klasse ein
  Mock-Objekt verwenden möchten.
- **`getContainer().resolve(...)`** holt jede beliebige Instanz aus dem
  Container – einschließlich der Fakes –, sodass ein Test prüfen kann, was
  aufgerufen wurde.
- **`cleanup()`** gibt den Container sowie alles, was von ihm gestartet wurde,
  wieder frei.

Transaktionsisolation ist nicht Teil dieser API – richten Sie diese in Ihren
eigenen `beforeEach`-/`afterEach`-Hooks rund um die von Ihrem Modul aufgelöste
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

Zeichnet lediglich Aufrufe auf. Prüfen Sie nach der Aktion mithilfe von
Assertions auf `sent`.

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

### Externes HTTP mit Stubs {#stubbed-external-http}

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

## Datenbankisolation und Bereinigung {#transaction-rollback-in-detail}

Verwenden Sie `DatabaseTestingModule.forTest(...)` und `DatabaseTestingService` aus
`@omnitron-dev/testing/titan`, wenn eine Test-Suite eine reproduzierbare
Schema-Bereinigung, Seeding oder pro Suite isolierte Schemas benötigt:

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
    AppModule,
  ],
});

const dbTesting = mod.getContainer().resolve(DATABASE_TESTING_SERVICE) as DatabaseTestingService;
await dbTesting.initialize();
```

Rufen Sie `await dbTesting.beforeEach()` und `await dbTesting.afterEach()` in
Ihren Test-Hooks auf, um Tabellen zwischen den Tests zu leeren und optional neu
zu befüllen, und rufen Sie `await dbTesting.afterAll()` im Teardown auf. Wenn
ein Test seine eigenen PostgreSQL-Abfragen in einer Transaktion kapselt,
setzen `dbTesting.createSavepoint('sp1')` und
`dbTesting.rollbackToSavepoint('sp1')` verschachtelte Änderungen zurück, ohne
die gesamte Datenbank zu leeren, während `assertDatabaseHas`,
`assertDatabaseMissing` und `assertDatabaseCount` gespeicherte Zeilen direkt
überprüfen.

**Einschränkung**: Transaktionsbasierte Isolation deckt nur Abfragen auf
derselben Verbindung ab; Tests, die mehrere Verbindungen umfassen, sehen keine
nicht committeten Schreibvorgänge über Transaktionsgrenzen hinweg. Verschieben
Sie solche Tests in E2E oder verwenden Sie `DatabaseTestingModule.createIsolatedModule()`.

## Lifecycle-Test {#lifecycle-test}

```typescript
import { createTestModule } from '@omnitron-dev/testing/titan';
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

  const mod = createTestModule({ modules: [new AModule(), new BModule()] });
  const app = await mod.createApplication();
  await app.start();

  expect(calls).toEqual(['A', 'B']);
  await mod.cleanup();
});
```

Prüft die Lifecycle-Reihenfolge, das Auslösen von Hooks und die Freigabe beim
Cleanup.

## Datenbankintegration {#database-integration}

### In-Memory-SQLite {#in-memory-sqlite}

Verwenden Sie `createTestDatabase` oder `withTestDatabase` aus
`@omnitron-dev/testing/titan` mit `forceSqlite: true`, wenn Sie schnelles,
abhängigkeitsfreies In-Memory-SQLite möchten:

```typescript
import { withTestDatabase, DatabaseTestingModule, createTestModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

await withTestDatabase({ dialect: 'sqlite', forceSqlite: true }, async (ctx) => {
  const mod = createTestModule({
    modules: [
      DatabaseTestingModule.forTest({ connection: ctx.connection, autoClean: true }),
      AppModule,
    ],
  });
  try {
    // Run assertions against ctx.connection
  } finally {
    await mod.cleanup();
  }
});
```

Wann sinnvoll:
- Tests sind leselastig und Postgres-spezifische Funktionen werden nicht
  beansprucht.
- Geschwindigkeit > Realitätsnähe.

Ohne `forceSqlite: true` startet `createTestDatabase({ dialect: 'postgres' })`
automatisch einen Docker-Container, sofern Docker verfügbar ist, und fällt
andernfalls auf In-Memory-SQLite zurück (übergeben Sie `requireDocker: true`,
damit statt des Fallbacks ein Fehler ausgelöst wird).

### Echtes Postgres {#real-postgres}

Verwenden Sie ein echtes Postgres, wenn RLS, Trigger, Advisory Locks oder
`jsonb`-Abfragen eine Rolle spielen oder wenn das Schema Postgres-spezifisch ist.
Der gemeinsam genutzte Test-Stack ist über die Env-Helfer erreichbar:

```typescript
import { TEST_POSTGRES_URL } from '@omnitron-dev/testing/env';

mod = createTestModule({
  modules: [AppModule],
  providers: [[DATABASE_URL_TOKEN, { useValue: TEST_POSTGRES_URL }]],
});
```

### Docker-verwaltete Test-DB {#docker-managed-test-db}

Wenn eine Suite statt des gemeinsam genutzten Stacks eine eigene Instanz
benötigt:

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
  mod = createTestModule({
    modules: [AppModule],
    providers: [[DATABASE_URL_TOKEN, { useValue: `postgres://test:test@localhost:${port}/test` }]],
  });
});
```

`port: 'auto'` fragt beim Betriebssystem nach einem freien Port und ermöglicht
dadurch, dass mehrere Suites parallel laufen – ein fester Port führt zu
Kollisionen, und die Fehlermeldung nennt dann einen Port, den der Test nie
selbst gewählt hat.

## Netron-Integrationstests {#netron-integration-tests}

```typescript
import { createTestModule } from '@omnitron-dev/testing/titan';
import { NetronClient } from '@omnitron-dev/netron-browser';
import type { Application } from '@omnitron-dev/titan';

describe('end-to-end users service', () => {
  let mod: TestModule;
  let app: Application;
  let client: NetronClient;

  beforeEach(async () => {
    mod = createTestModule({ modules: [AppModule] });
    app = await mod.createApplication();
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
    await mod.cleanup();
  });

  it('returns a user over the wire', async () => {
    const users = await client.service<UsersService>('users');
    const u     = await users.findById('u_42');
    expect(u.email).toBe('a@b.c');
  });
});
```

Dies ist der wertvollste Integrationstest – echtes Wire-Format,
echte Serialisierung, echte Authentifizierung, echte Middleware. Er deckt eine
große Klasse von Fehlern auf, die Tests mit gemocktem RPC übersehen.

## Event-gesteuerte Assertions {#event-driven-assertions}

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

`waitForEvents` wird mit genau einer Payload pro Event-Namen in der
angeforderten Reihenfolge aufgelöst. Richten Sie das Warten **vor** dem Auslösen
der Aktion ein – so vermeiden Sie Race Conditions.
`createEventSpy(bus, 'user.created')` ist die Alternative, wenn Sie alle
emittierten Events untersuchen möchten, statt nur auf das erste zu warten.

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

Rufen Sie die Route mit einem einfachen `fetch` auf; prüfen Sie Status, Header
und Body.

## Geschwindigkeitsbudget {#speed-budget}

Damit eine Integrations-Suite schnell bleibt:

| Stufe | Budget pro Test |
| ---- | --------------- |
| Reines Modul | <50 ms |
| Mit In-Memory-DB | <100 ms |
| Mit Postgres-Rollback | <200 ms |
| Mit echtem HTTP-Roundtrip | <500 ms |
| Mit Docker-Bootstrap | aus der Standard-Suite ausgeschlossen |

Wenn Sie diese Werte deutlich überschreiten, testen Sie wahrscheinlich zu viel
in einem einzelnen Test – teilen Sie den Test auf oder verschieben Sie ihn in
die E2E-Tests.

## Hinweise für CI {#ci-considerations}

- **Parallelität**: Vitest forkt pro Datei. Tests innerhalb einer Datei
  teilen sich einen Prozess; Tests über mehrere Dateien hinweg nicht. Halten
  Sie Zustand auf Dateiebene minimal.
- **DB-Verbindungen**: Begrenzen Sie die Pool-Größe in der Testkonfiguration;
  viele parallele Worker + ein großer Pool = Erschöpfung der Verbindungen.
- **Container-Wiederverwendung**: Bevorzugen Sie in CI die Wiederverwendung von
  Docker-Containern über mehrere Läufe hinweg (mit einem bekannten Namen
  markieren + automatisches Stoppen deaktivieren).
- **Snapshot-Updates**: Sichern Sie Updates durch ein explizites
  `pnpm test --update` ab – führen Sie in CI niemals automatische Updates aus.

## Best Practices {#best-practices}

- **Ein Test, ein Verhalten.** Ein fehlschlagender Test sollte auf genau eine
  Änderung hinweisen.
- **Echte DI in Integrationstests**, keine Stubs. Stubs für DI verdecken
  Verdrahtungsfehler.
- **Echter Application-Lifecycle**, keine gemockten Hooks.
- **An den Systemgrenzen überschreiben**: Mailer, Zahlungsanbieter,
  Drittanbieter-APIs. Überschreiben Sie keine internen Dienste.
- **Uhr faken**, niemals `sleep` verwenden.

## Anti-Patterns {#anti-patterns}

- **Assertions auf Log-Ausgaben.** Logs ändern sich; prüfen Sie beobachtbaren
  Zustand.
- **Assertions auf internen Zustand.** Nutzen Sie öffentliche APIs zur
  Introspektion.
- **Kopplung der Testreihenfolge.** Jeder Test muss eigenständig
  funktionieren.
- **Gemeinsame Nutzung einer App über Tests hinweg** ohne sauberen Reset.
  Zustandslecks zwischen Tests sind tückisch.
- **Snapshot-Tests für nicht-deterministische Ausgaben.** Zeitstempel, IDs,
  Hashes – schließen Sie diese aus oder bereinigen Sie sie.

## Siehe auch {#see-also}

- [Testing-Übersicht](./index.md)
- [Testing-Paket](./testing-package.md) – `createTestModule` und Datenbank-Testing-API
- [Testen von React-Komponenten](./react.md)
- [Cross-Runtime-Testing](./cross-runtime.md)
- [Titan / Testing / DI-Überschreibungen](../titan/testing/di-overrides.md)
