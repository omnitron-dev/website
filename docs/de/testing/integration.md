---
sidebar_position: 3
id: "de/testing/integration"
slug: "/de/docs/testing/integration"
title: "Integrationsmuster"
description: "Echte Application, simulierte Grenzen — die Rezepte, die skalieren."
locale: "de"
canonicalId: "testing/integration"
canonicalSha256: "e927caed7e9f97dc"
---

# Integrationsmuster {#integration-patterns}

In der Integrationsebene verbergen sich rund 70 % der Bugs. Module werden über echte DI miteinander verdrahtet, während externe Dienste (DB, Mailer, Zahlungsanbieter, S3) durch Fakes ersetzt werden. Diese Ebene bietet das höchste Signal-Rausch-Verhältnis.

## Das Grundmuster {#the-base-pattern}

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

- **`createTestModule`** stellt einen Container aus Ihren Modulen, Provider-Overrides und Mocks zusammen. Rufen Sie darauf `createApplication()` auf, wenn ein Test den vollständigen `Application`-Lifecycle statt nur den Container benötigt.
- **`providers`** akzeptiert `[token, definition]`-Paare und ersetzt Dienste an den Systemgrenzen durch Fakes. `mocks` nimmt `{ token, mock, spy? }`\-Einträge entgegen, wenn Sie ein Mock-Objekt anstelle einer Klasse wünschen.
- **`getContainer().resolve(...)`** holt beliebige Instanzen aus dem Container, einschließlich der Fakes, sodass ein Test prüfen kann, was aufgerufen wurde.
- **`cleanup()`** gibt den Container und alles, was er gestartet hat, wieder frei.

Transaktionsisolation ist nicht Teil dieser API — richten Sie sie in Ihrem eigenen `beforeEach`/`afterEach` rund um die Verbindung ein, die Ihr Modul auflöst, oder geben Sie jedem Worker eine eigene Datenbank (siehe unten).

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

Zeichnet lediglich Aufrufe auf. Prüfen Sie `sent` nach der Aktion mit Assertions.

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

Verwenden Sie Fake-Timer für **alles Zeitabhängige** — Backoff, TTL, Cron, Debounce. Echte Uhren machen Tests langsam und unzuverlässig (flaky).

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

[`msw`](https://mswjs.io/) fängt Aufrufe auf der Netzwerkebene ab, ohne den Anwendungscode zu verändern.

## Transaction-Rollback im Detail {#transaction-rollback-in-detail}

```typescript
app = await createTestApp({
  database: 'rollback',                  // implies wrapping
  modules:  [AppModule],
});
```

Hinter den Kulissen:

```typescript
// Pseudo:
beforeEach: await db.exec('BEGIN');
afterEach:  await db.exec('ROLLBACK');
```

- Jeder Test startet mit einem sauberen DB-Zustand.
- Kein `TRUNCATE` zwischen den Tests — um Größenordnungen schneller.
- Die Testisolation ist echt (die Transaktion sieht nur die Seed-Daten und danach ihre eigenen Schreibvorgänge).

**Einschränkung**: Tests, die mehrere Verbindungen umspannen, sehen die Schreibvorgänge der jeweils anderen Verbindung nicht (unterschiedliche Transaktionen). Lagern Sie solche Tests in E2E aus.

## Lifecycle-Test {#lifecycle-test}

```typescript
it('runs onStart hooks in dependency order', async () => {
  const calls: string[] = [];

  class AModule implements OnStart {
    async onStart() { calls.push('A'); }
  }
  class BModule implements OnStart {
    async onStart() { calls.push('B'); }
  }

  const app = await createTestApp({
    modules: [
      { provide: 'A', useClass: AModule },
      { provide: 'B', useClass: BModule, dependencies: ['A'] },
    ],
  });
  await app.start();

  expect(calls).toEqual(['A', 'B']);
  await app.dispose();
});
```

Überprüft die Lifecycle-Reihenfolge, das Auslösen von Hooks und die Fehlerweiterleitung.

## Datenbankintegration {#database-integration}

### In-Memory-SQLite {#in-memory-sqlite}

```typescript
app = await createTestApp({
  database: 'memory',                    // sqlite :memory:
  modules:  [AppModule],
});
```

Verwenden Sie dies, wenn:
- Tests leselastig sind und keine Postgres-spezifischen Features genutzt werden.
- Geschwindigkeit > Realitätsnähe.

### Echtes Postgres {#real-postgres}

Verwenden Sie ein echtes Postgres, wenn RLS, Trigger, Advisory Locks oder jsonb-Abfragen eine Rolle spielen oder wenn das Schema Postgres-spezifisch ist. Der gemeinsame Test-Stack ist über die Env-Helper erreichbar:

```typescript
import { TEST_POSTGRES_URL } from '@omnitron-dev/testing/env';

mod = createTestModule({
  modules: [AppModule],
  providers: [[DATABASE_URL_TOKEN, { useValue: TEST_POSTGRES_URL }]],
});
```

### Docker-verwaltete Test-DB {#docker-managed-test-db}

Wenn eine Suite eine eigene Instanz anstelle des gemeinsamen Stacks benötigt:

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

`port: 'auto'` fordert vom Betriebssystem einen freien Port an und ermöglicht erst die parallele Ausführung mehrerer Suites — ein fester Port führt zu Kollisionen, und die Fehlermeldung nennt dann einen Port, den der Test nie gewählt hat.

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

Dies ist der wertvollste Integrationstest — echtes Wire-Format, echte Serialisierung, echte Authentifizierung, echte Middleware. Er fängt eine große Klasse von Bugs ab, die Tests mit gemocktem RPC übersehen.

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

`waitForEvents` wird mit einer Payload pro Event-Namen in der angeforderten Reihenfolge aufgelöst. Richten Sie das Warten **vor** dem Auslösen der Aktion ein — frei von Race Conditions. `createEventSpy(bus, 'user.created')` ist die Alternative, wenn Sie alles prüfen möchten, was emittiert wurde, statt auf das erste Event zu warten.

## Benutzerdefinierte Routen {#custom-routes}

Benutzerdefinierte Routen neben RPC benötigen eigene Tests:

```typescript
it('serves images via /render/image/*', async () => {
  await app.start();
  const port = app.netron.getPort('http');

  const r = await fetch(`http://localhost:${port}/render/image/bucket-1/photo.jpg?width=200`);
  expect(r.status).toBe(200);
  expect(r.headers.get('content-type')).toBe('image/webp');
});
```

Rufen Sie die Route mit einem einfachen `fetch` auf; prüfen Sie Status, Header und Body per Assertion.

## Geschwindigkeitsbudget {#speed-budget}

Damit eine Integrationssuite schnell bleibt:

| Stufe | Budget pro Test |
| ----- | --------------- |
| Reines Modul | <50 ms |
| Mit In-Memory-DB | <100 ms |
| Mit Postgres-Rollback | <200 ms |
| Mit echtem HTTP-Roundtrip | <500 ms |
| Mit Docker-Bootstrap | aus der regulären Suite ausgeschlossen |

Wenn Sie diese Werte deutlich überschreiten, testen Sie wahrscheinlich zu viel auf einmal — teilen Sie den Test auf oder verschieben Sie ihn in den E2E-Bereich.

## Hinweise für CI {#ci-considerations}

- **Parallelität**: Vitest forkt pro Datei. Tests innerhalb einer Datei teilen sich einen Prozess; Tests über verschiedene Dateien hinweg nicht. Halten Sie den Zustand auf Dateiebene minimal.
- **DB-Verbindungen**: Begrenzen Sie die Poolgröße in der Testkonfiguration; viele parallele Worker + großer Pool = Erschöpfung der Verbindungen.
- **Container-Wiederverwendung**: Bevorzugen Sie in der CI die Wiederverwendung von Docker-Containern über Läufe hinweg (mit bekanntem Namen markieren + nicht automatisch stoppen).
- **Snapshot-Aktualisierungen**: Nur explizit über `pnpm test --update` freigeben — niemals automatisch in der CI aktualisieren.

## Best Practices {#best-practices}

- **Ein Test, ein Verhalten.** Ein fehlschlagender Test sollte auf eine einzige Änderung hinweisen.
- **Echte DI in Integrationstests**, keine Stubs. Stubs für DI verdecken Verdrahtungsfehler.
- **Echter Application-Lifecycle**, keine gemockten Hooks.
- **An den Systemgrenzen überschreiben**: Mailer, Zahlungsanbieter, Drittanbieter-APIs. Überschreiben Sie keine internen Dienste.
- **Fake-Clock verwenden**, niemals Sleep.

## Anti-Patterns {#anti-patterns}

- **Assertions auf Log-Ausgaben.** Logs ändern sich; prüfen Sie beobachtbare Zustände.
- **Assertions auf privaten Zustand.** Verwenden Sie öffentliche APIs zur Introspektion.
- **Kopplung der Testreihenfolge.** Jeder Test muss eigenständig funktionieren.
- **Teilen der App über Tests hinweg** ohne ordentlichen Reset. Zustandslecks zwischen Tests sind tückisch.
- **Snapshot-Tests für nicht-deterministische Ausgaben.** Zeitstempel, IDs, Hashes — ausschließen oder bereinigen.

## Siehe auch {#see-also}

- [Testing-Übersicht](./index.md)
- [Testing-Paket](./testing-package.md) — `createTestApp`-API
- [Testen von React-Komponenten](./react.md)
- [Runtime-übergreifendes Testen](./cross-runtime.md)
- [Titan / Testing / DI-Overrides](../titan/testing/di-overrides.md)
