---
sidebar_position: 3
id: "it/testing/integration"
slug: "/it/docs/testing/integration"
title: "Pattern di integrazione"
description: "Applicazione reale, confini simulati — le ricette che scalano."
locale: "it"
canonicalId: "testing/integration"
canonicalSha256: "3f61bffeb4e0d74e"
---

# Pattern di integrazione {#integration-patterns}

Il livello di integrazione è dove si nasconde circa il 70% dei bug. I moduli vengono collegati tra loro con la DI reale, ma i servizi esterni (DB, mailer, provider di pagamento, S3) vengono simulati. È il livello con il più alto rapporto segnale-rumore.

## Il pattern di base {#the-base-pattern}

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

Componenti:

- **`createTestModule`** assembla un container a partire dai tuoi moduli, dagli override dei provider e dai mock. Chiama `createApplication()` su di esso quando un test necessita dell'intero ciclo di vita di `Application` anziché del solo container.
- **`providers`** accetta coppie `[token, definition]` e sostituisce i servizi ai confini esterni con dei fake. `mocks` accetta voci `{ token, mock, spy? }` quando vuoi un oggetto mock invece di una classe.
- **`getContainer().resolve(...)`** estrae qualsiasi dipendenza, inclusi i fake, così che un test possa ispezionare cosa è stato chiamato.
- **`cleanup()`** rilascia il container e tutto ciò che ha avviato.

L'isolamento tramite transazione non fa parte di questa API — gestiscilo nei tuoi hook `beforeEach`/`afterEach` attorno alla connessione risolta dal tuo modulo, oppure assegna a ciascun worker il proprio database (vedi sotto).

## Pattern per i fake {#fake-patterns}

### Mailer simulato {#fake-mailer}

```typescript
class FakeMailer implements IMailer {
  public sent: SentMessage[] = [];

  async send(msg: SentMessage) {
    this.sent.push(msg);
  }
}
```

Registra semplicemente le chiamate. Esegui le asserzioni su `sent` dopo l'azione.

### Clock simulato {#fake-clock}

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

Usa timer simulati per **qualsiasi cosa dipenda dal tempo** — backoff, TTL, cron, debounce. I clock reali rendono i test lenti e instabili.

### Chiamate HTTP esterne stubbate {#stubbed-external-http}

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

[`msw`](https://mswjs.io/) intercetta al livello di rete senza modificare il codice dell'applicazione.

## Isolamento e pulizia del database {#transaction-rollback-in-detail}

Usa `DatabaseTestingModule.forTest(...)` e `DatabaseTestingService` da `@omnitron-dev/testing/titan` quando una suite richiede pulizia ripetibile dello schema, seeding o schemi isolati per suite:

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

Chiama `await dbTesting.beforeEach()` e `await dbTesting.afterEach()` nei tuoi hook di test per pulire e facoltativamente ripopolare (re-seed) le tabelle tra un test e l'altro, e chiama `await dbTesting.afterAll()` in fase di teardown. Quando un test racchiude le proprie query PostgreSQL all'interno di una transazione, `dbTesting.createSavepoint('sp1')` e `dbTesting.rollbackToSavepoint('sp1')` eseguono il rollback delle modifiche annidate senza svuotare l'intero database, mentre `assertDatabaseHas`, `assertDatabaseMissing` e `assertDatabaseCount` verificano direttamente le righe salvate.

**Avvertenza**: l'isolamento con ambito di transazione copre solo le query eseguite sulla stessa connessione; i test che coinvolgono più connessioni non vedranno le scritture non ancora sottoposte a commit tra transazioni diverse. Sposta quei test in E2E oppure usa `DatabaseTestingModule.createIsolatedModule()`.

## Test del ciclo di vita {#lifecycle-test}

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

Verifica l'ordine del ciclo di vita, l'esecuzione degli hook e il rilascio delle risorse in fase di cleanup.

## Integrazione con il database {#database-integration}

### SQLite in-memory {#in-memory-sqlite}

Usa `createTestDatabase` o `withTestDatabase` da `@omnitron-dev/testing/titan` con `forceSqlite: true` quando desideri un database SQLite in-memory veloce e privo di dipendenze:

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

Usalo quando:
- I test effettuano soprattutto letture e non esercitano funzionalità specifiche di Postgres.
- La velocità è più importante del realismo.

Senza `forceSqlite: true`, `createTestDatabase({ dialect: 'postgres' })` avvia automaticamente un container Docker quando Docker è disponibile e, in caso contrario, ripiega su SQLite in-memory (passa `requireDocker: true` per far fallire il test anziché eseguire il fallback).

### Postgres reale {#real-postgres}

Usa un'istanza Postgres reale quando RLS, trigger, advisory lock o query jsonb sono rilevanti, oppure quando lo schema è specifico di Postgres. Lo stack di test condiviso è raggiungibile tramite gli helper delle variabili d'ambiente:

```typescript
import { TEST_POSTGRES_URL } from '@omnitron-dev/testing/env';

mod = createTestModule({
  modules: [AppModule],
  providers: [[DATABASE_URL_TOKEN, { useValue: TEST_POSTGRES_URL }]],
});
```

### DB di test gestito con Docker {#docker-managed-test-db}

Quando una suite necessita di una propria istanza anziché dello stack condiviso:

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

`port: 'auto'` richiede al sistema operativo una porta libera ed è ciò che consente a più suite di essere eseguite in parallelo — una porta fissa causerebbe collisioni e l'errore segnalerebbe una porta mai scelta dal test.

## Test di integrazione Netron {#netron-integration-tests}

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

Questo è il test di integrazione di maggior valore — formato di rete reale, serializzazione reale, autenticazione reale, middleware reali. Intercetta un'ampia classe di bug che i test con RPC mockate non rilevano.

## Asserzioni guidate dagli eventi {#event-driven-assertions}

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

`waitForEvents` si risolve con un payload per ciascun nome di evento, nell'ordine richiesto. Imposta l'attesa **prima** di scatenare l'azione — senza race condition. `createEventSpy(bus, 'user.created')` è l'alternativa quando vuoi ispezionare tutto ciò che è stato emesso invece di attendere il primo evento.

## Route personalizzate {#custom-routes}

Le route personalizzate affiancate alle RPC richiedono i propri test:

```typescript
it('serves images via /render/image/*', async () => {
  await app.start();
  const port = app.netron.transportServers.get('http')!.port!;

  const r = await fetch(`http://localhost:${port}/render/image/bucket-1/photo.jpg?width=200`);
  expect(r.status).toBe(200);
  expect(r.headers.get('content-type')).toBe('image/webp');
});
```

Interroga la route con una semplice `fetch`; esegui le asserzioni su stato, header e corpo della risposta.

## Budget di velocità {#speed-budget}

Affinché una suite di integrazione rimanga veloce:

| Livello | Budget per test |
| ------- | --------------- |
| Modulo nudo | <50 ms |
| Con DB in-memory | <100 ms |
| Con rollback Postgres | <200 ms |
| Con roundtrip HTTP reale | <500 ms |
| Con avvio Docker | escluso dalla suite comune |

Se superi queste soglie, probabilmente stai testando troppo in un solo test — suddividilo o spostalo nei test E2E.

## Considerazioni per la CI {#ci-considerations}

- **Parallelismo**: Vitest esegue il fork per singolo file. I test all'interno dello stesso file condividono un processo; i test in file diversi no. Mantieni minimo lo stato a livello di file.
- **Connessioni al DB**: limita la dimensione del pool nella configurazione di test; molti worker in parallelo + un pool grande = esaurimento delle connessioni.
- **Riutilizzo dei container**: in CI, preferisci riutilizzare i container Docker tra le esecuzioni (contrassegnali con un nome noto + non fermarli automaticamente).
- **Aggiornamenti degli snapshot**: proteggili dietro un comando esplicito `pnpm test --update` — non aggiornarli mai automaticamente in CI.

## Best practice {#best-practices}

- **Un test, un comportamento.** Un test che fallisce dovrebbe indicare una singola modifica.
- **DI reale nell'integrazione**, non stub. Gli stub della DI mascherano i bug di collegamento tra i componenti.
- **Ciclo di vita reale di `Application`**, non hook mockati.
- **Esegui gli override ai confini**: mailer, provider di pagamento, API di terze parti. Non sovrascrivere i servizi interni.
- **Simula il clock**, non usare mai sleep.

## Anti-pattern {#anti-patterns}

- **Asserzioni sull'output dei log.** I log cambiano; esegui asserzioni sullo stato osservabile.
- **Asserzioni sullo stato privato.** Usa le API pubbliche per l'introspezione.
- **Accoppiamento dell'ordine dei test.** Ogni test deve funzionare in modo indipendente.
- **Condivisione dell'app tra test** senza un reset adeguato. Le perdite di stato tra i test sono insidiose.
- **Test di snapshot per output non deterministici.** Timestamp, ID, hash — escludili o sanitizzali.

## Vedi anche {#see-also}

- [Panoramica sui test](./index.md)
- [Pacchetto di testing](./testing-package.md) — `createTestModule` e API per il test del database
- [Testing dei componenti React](./react.md)
- [Testing cross-runtime](./cross-runtime.md)
- [Titan / Testing / Override della DI](../titan/testing/di-overrides.md)
