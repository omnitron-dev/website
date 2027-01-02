---
sidebar_position: 3
id: "it/testing/integration"
slug: "/it/docs/testing/integration"
title: "Pattern di integrazione"
description: "Application reale, confini simulati — le ricette che scalano."
locale: "it"
canonicalId: "testing/integration"
canonicalSha256: "fc0b6e3c334f3097"
---

# Pattern di integrazione {#integration-patterns}

Il livello di integrazione è quello in cui si nasconde circa il 70% dei bug. I moduli vengono
collegati insieme con la DI reale, ma i servizi esterni (DB, mailer,
provider di pagamenti, S3) vengono sostituiti con dei fake. Questo è il livello con il
più alto rapporto segnale-rumore.

## Il pattern di base {#the-base-pattern}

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

Componenti:

- **`Application` con `registerModule` + `app.register(..., { override: true })`**
  collega classi decorate con `@Module` e factory `DynamicModule` (`forRoot`,
  `forTest`) con DI completa e hook del ciclo di vita. Usa `createTestModule` da
  `@omnitron-dev/testing/titan` solo per oggetti Nexus `IModule` semplici (ad
  esempio `createModule({ name, providers, imports })`) e per override di provider
  limitati al container — `createTestModule` chiama direttamente `Container.loadModule`
  e non legge i metadati del decoratore `@Module` né i descrittori `DynamicModule`
  privi di una proprietà `.name` (vedi
  [l'avvertenza su `createTestModule`](./testing-package.md#createtestmoduleoptions--testmodule)).
- **`app.register(token, definition, { override: true })`** sostituisce i
  servizi sui confini esterni prima di `app.start()`. (Passare `providers` a
  `Application.create({ modules, providers })` registra provider root
  aggiuntivi senza `{ override: true }` e lancia `DuplicateRegistrationError`
  se un modulo ha già registrato quel token.)
- **`app.resolve(...)`** estrae qualsiasi provider, inclusi i fake, in modo che un test possa
  verificare cosa è stato chiamato.
- **`app.stop()`** rilascia il container ed esegue in modo pulito gli hook di teardown.

L'isolamento delle transazioni non fa parte di questa API — predisponilo nei tuoi
`beforeEach`/`afterEach` intorno alla connessione risolta dal modulo, oppure
assegna a ogni worker il proprio database (vedi sotto).

## Pattern per i fake {#fake-patterns}

### Mailer fake {#fake-mailer}

```typescript
class FakeMailer implements IMailer {
  public sent: SentMessage[] = [];

  async send(msg: SentMessage) {
    this.sent.push(msg);
  }
}
```

Registra semplicemente le chiamate. Esegui le asserzioni su `sent` dopo l'azione.

### Clock fake {#fake-clock}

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

Usa i timer fake per **tutto ciò che dipende dal tempo** — backoff,
TTL, cron, debounce. I clock reali rendono i test lenti e instabili.

### HTTP esterno con stub {#stubbed-external-http}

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

[`msw`](https://mswjs.io/) intercetta le richieste a livello di rete
senza modificare il codice dell'applicazione.

## Isolamento e pulizia del database {#transaction-rollback-in-detail}

Usa `DatabaseTestingModule.forTest(...)` e `DatabaseTestingService` da
`@omnitron-dev/testing/titan` quando una suite necessita di pulizia ripetibile dello schema,
seeding o schemi isolati per suite:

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

Chiama `await dbTesting.beforeEach()` e `await dbTesting.afterEach()` negli
hook di test per pulire e, opzionalmente, eseguire nuovamente il seed delle tabelle tra un test e l'altro, e chiama
`await dbTesting.afterAll()` in fase di teardown. Per l'isolamento transazionale senza
troncare l'intero database, racchiudi il corpo del test con
`dbTesting.runInTransaction(async (trx) => ...)` oppure
`dbTesting.runWithSavepoints(async (trx) => ...)` (nota che `createSavepoint`
e `rollbackToSavepoint` lanciano sempre un'eccezione nella `v0.4.51` perché `currentTransaction`
non è impostato). `assertDatabaseHas`, `assertDatabaseMissing`
e `assertDatabaseCount` restituiscono `Promise<boolean>` e non lanciano mai eccezioni da
sole — racchiudile sempre in `expect(await dbTesting.assertDatabaseHas(...)).toBe(true)`.

**Avvertenza**: l'isolamento a livello di transazione copre solo le query eseguite su quella stessa
connessione; i test che attraversano più connessioni non vedranno le scritture non ancora committate
tra transazioni diverse. Sposta questi test nell'E2E oppure esegui `await` su
`DatabaseTestingModule.createIsolatedModule()`, che restituisce
`Promise<{ module, service?, cleanup }>`.

## Test del ciclo di vita {#lifecycle-test}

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

Verifica l'ordine del ciclo di vita, l'attivazione degli hook e il rilascio delle risorse in fase di pulizia.

## Integrazione con il database {#database-integration}

### SQLite in-memory {#in-memory-sqlite}

Usa `createTestDatabase` o `withTestDatabase` da `@omnitron-dev/testing/titan`
con `forceSqlite: true` quando desideri un SQLite in-memory veloce e privo di dipendenze:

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

Usalo quando:
- I test effettuano molte letture e non esercitano funzionalità specifiche di
  Postgres.
- La velocità > il realismo.

Senza `forceSqlite: true`, `createTestDatabase({ dialect: 'postgres' })`
avvia automaticamente un container Docker quando Docker è disponibile e ripiega
su SQLite in-memory in caso contrario (passa `requireDocker: true` per fallire invece di
ripiegare).

### Postgres reale {#real-postgres}

Usa un Postgres reale quando contano RLS, trigger, advisory lock o query
jsonb, oppure quando lo schema è specifico di Postgres. Lo stack di test
condiviso è raggiungibile tramite gli helper delle variabili d'ambiente:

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

### Database di test gestito con Docker {#docker-managed-test-db}

Quando una suite ha bisogno della propria istanza anziché dello stack condiviso:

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

`port: 'auto'` chiede al sistema operativo una porta libera ed è ciò che consente a più
suite di essere eseguite in parallelo — una porta fissa le farebbe collidere, e l'errore
riporterebbe una porta che il test non ha mai scelto.

## Test di integrazione Netron {#netron-integration-tests}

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

Questo è il test di integrazione dal valore più alto — formato wire reale,
serializzazione reale, autenticazione reale, middleware reale. Intercetta una
vasta classe di bug che i test con RPC mockate non rilevano.

## Asserzioni event-driven {#event-driven-assertions}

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

`waitForEvents` si risolve con un payload per nome evento, nell'ordine
richiesto. Imposta l'attesa **prima** di attivare l'azione — privo di race condition.
`createEventSpy(bus, 'user.created')` è l'alternativa quando vuoi
ispezionare tutto ciò che è stato emesso invece di attendere solo il primo evento.

## Rotte personalizzate {#custom-routes}

Le rotte personalizzate affiancate alle RPC necessitano dei propri test:

```typescript
it('serves images via /render/image/*', async () => {
  await app.start();
  const port = app.netron!.transportServers.get('http')!.port!;

  const r = await fetch(`http://localhost:${port}/render/image/bucket-1/photo.jpg?width=200`);
  expect(r.status).toBe(200);
  expect(r.headers.get('content-type')).toBe('image/webp');
});
```

Chiama la rotta con una semplice `fetch`; esegui asserzioni su stato, header,
corpo della risposta.

## Budget di velocità {#speed-budget}

Affinché una suite di integrazione rimanga veloce:

| Livello | Budget per test |
| ---- | --------------- |
| Modulo nudo | <50 ms |
| Con DB in-memory | <100 ms |
| Con rollback Postgres | <200 ms |
| Con roundtrip HTTP reale | <500 ms |
| Con avvio Docker | escluso dalla suite comune |

Se sfori questi tempi, probabilmente stai testando troppo in un solo
test — suddividi il test oppure spostalo negli E2E.

## Considerazioni per la CI {#ci-considerations}

- **Parallelismo**: Vitest esegue il fork per file. I test all'interno di uno stesso file
  condividono un processo; i test tra file diversi no. Mantieni al minimo lo
  stato a livello di file.
- **Connessioni al DB**: limita la dimensione del pool nella configurazione di test; molti
  worker in parallelo + un pool ampio = esaurimento delle connessioni.
- **Riutilizzo dei container**: in CI, preferisci riutilizzare i container Docker
  tra un'esecuzione e l'altra (contrassegnali con un nome noto + non fermarli automaticamente).
- **Aggiornamenti degli snapshot**: proteggili dietro un esplicito `pnpm test --update`
  — non aggiornare mai automaticamente in CI.

## Best practice {#best-practices}

- **Un test, un comportamento.** Un test fallito dovrebbe puntare a una
  singola modifica.
- **DI reale nei test di integrazione**, non stub. Gli stub della DI mascherano
  i bug di collegamento.
- **Ciclo di vita reale di `Application`**, non hook mockati.
- **Esegui gli override sui confini**: mailer, provider di pagamenti, API di
  terze parti. Non sovrascrivere i servizi interni.
- **Usa un clock fake**, non usare mai `sleep`.

## Anti-pattern {#anti-patterns}

- **Eseguire asserzioni sull'output dei log.** I log cambiano; esegui asserzioni sullo stato
  osservabile.
- **Eseguire asserzioni sullo stato privato.** Usa le API pubbliche per l'introspezione.
- **Accoppiare l'ordine dei test.** Ogni test deve funzionare in modo indipendente.
- **Condividere l'app tra i test** senza un ripristino adeguato. Le perdite di stato
  tra i test sono subdole.
- **Test di snapshot per output non deterministici.** Timestamp,
  ID, hash — escludili o sanitizzali.

## Vedi anche {#see-also}

- [Panoramica sul testing](./index.md)
- [Pacchetto di testing](./testing-package.md) — `createTestModule` e API per il testing del database
- [Testing dei componenti React](./react.md)
- [Testing cross-runtime](./cross-runtime.md)
- [Titan / Testing / Override della DI](../titan/testing/di-overrides.md)
