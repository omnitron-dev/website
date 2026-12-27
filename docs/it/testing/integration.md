---
sidebar_position: 3
id: "it/testing/integration"
slug: "/it/docs/testing/integration"
title: "Pattern di integrazione"
description: "Application reale, confini simulati — le ricette che scalano."
locale: "it"
canonicalId: "testing/integration"
canonicalSha256: "e927caed7e9f97dc"
---

# Pattern di integrazione {#integration-patterns}

Il livello di integrazione è dove si nasconde circa il 70% dei bug. I moduli si collegano tra loro con una DI reale, ma i servizi esterni (DB, mailer, provider di pagamento, S3) vengono simulati. Questo è il livello con il rapporto segnale-rumore più alto.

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

Elementi:

- **`createTestModule`** assembla un container a partire dai tuoi moduli, dagli override dei provider e dai mock. Chiama `createApplication()` su di esso quando un test necessita dell'intero ciclo di vita di `Application` anziché del solo container.
- **`providers`** accetta coppie `[token, definition]` e sostituisce i servizi ai confini esterni con dei fake. `mocks` accetta voci `{ token, mock, spy? }` quando preferisci un oggetto mock invece di una classe.
- **`getContainer().resolve(...)`** estrae qualsiasi elemento, inclusi i fake, così un test può ispezionare ciò che è stato chiamato.
- **`cleanup()`** rilascia il container e tutto ciò che ha avviato.

L'isolamento transazionale non fa parte di questa API — predisponilo nei tuoi `beforeEach`/`afterEach` attorno alla connessione risolta dal tuo modulo, oppure assegna a ciascun worker il proprio database (vedi sotto).

## Pattern per i fake {#fake-patterns}

### Fake mailer {#fake-mailer}

```typescript
class FakeMailer implements IMailer {
  public sent: SentMessage[] = [];

  async send(msg: SentMessage) {
    this.sent.push(msg);
  }
}
```

Registra semplicemente le chiamate. Esegui le asserzioni su `sent` dopo l'azione.

### Fake clock {#fake-clock}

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

Usa i timer simulati per **tutto ciò che dipende dal tempo** — backoff, TTL, cron, debounce. I clock reali rendono i test lenti e instabili.

### HTTP esterno stubbato {#stubbed-external-http}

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

[`msw`](https://mswjs.io/) intercetta a livello di rete senza modificare il codice dell'applicazione.

## Rollback delle transazioni nel dettaglio {#transaction-rollback-in-detail}

```typescript
app = await createTestApp({
  database: 'rollback',                  // implies wrapping
  modules:  [AppModule],
});
```

Dietro le quinte:

```typescript
// Pseudo:
beforeEach: await db.exec('BEGIN');
afterEach:  await db.exec('ROLLBACK');
```

- Ogni test parte da uno stato pulito del DB.
- Nessun `TRUNCATE` tra i test — ordini di grandezza più veloce.
- L'isolamento dei test è reale (la transazione vede solo i dati di seed, poi le proprie scritture).

**Avvertenza**: i test che attraversano più connessioni non vedranno le scritture reciproche (transazioni diverse). Sposta quelli nei test E2E.

## Test del ciclo di vita {#lifecycle-test}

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

Verifica l'ordine del ciclo di vita, l'attivazione degli hook e la propagazione degli errori.

## Integrazione con il database {#database-integration}

### SQLite in memoria {#in-memory-sqlite}

```typescript
app = await createTestApp({
  database: 'memory',                    // sqlite :memory:
  modules:  [AppModule],
});
```

Usalo quando:
- I test sono prevalentemente in lettura e non esercitano funzionalità specifiche di Postgres.
- Velocità > realismo.

### Postgres reale {#real-postgres}

Usa un Postgres reale quando contano RLS, trigger, advisory lock o query jsonb, oppure quando lo schema è specifico di Postgres. Lo stack di test condiviso è raggiungibile tramite gli helper delle variabili d'ambiente:

```typescript
import { TEST_POSTGRES_URL } from '@omnitron-dev/testing/env';

mod = createTestModule({
  modules: [AppModule],
  providers: [[DATABASE_URL_TOKEN, { useValue: TEST_POSTGRES_URL }]],
});
```

### DB di test gestito con Docker {#docker-managed-test-db}

Quando una suite ha bisogno di una propria istanza invece dello stack condiviso:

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

`port: 'auto'` chiede al sistema operativo una porta libera ed è ciò che consente a più suite di essere eseguite in parallelo — una porta fissa le farebbe collidere, e l'errore riporterebbe una porta che il test non ha mai scelto.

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

Questo è il test di integrazione di maggior valore — formato wire reale, serializzazione reale, autenticazione reale, middleware reale. Intercetta un'intera classe di bug che sfuggono ai test RPC con mock.

## Asserzioni event-driven {#event-driven-assertions}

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

`waitForEvents` si risolve con un payload per ogni nome di evento, nell'ordine richiesto. Imposta l'attesa **prima** di attivare l'azione — senza race condition. `createEventSpy(bus, 'user.created')` è l'alternativa quando vuoi ispezionare tutto ciò che è stato emesso anziché attendere il primo evento.

## Route personalizzate {#custom-routes}

Le route personalizzate affiancate a RPC necessitano di test dedicati:

```typescript
it('serves images via /render/image/*', async () => {
  await app.start();
  const port = app.netron.getPort('http');

  const r = await fetch(`http://localhost:${port}/render/image/bucket-1/photo.jpg?width=200`);
  expect(r.status).toBe(200);
  expect(r.headers.get('content-type')).toBe('image/webp');
});
```

Chiama la route con una semplice `fetch`; esegui le asserzioni su status, header e body.

## Budget di velocità {#speed-budget}

Affinché una suite di integrazione resti veloce:

| Livello | Budget per test |
| ---- | --------------- |
| Modulo nudo | <50 ms |
| Con DB in memoria | <100 ms |
| Con rollback Postgres | <200 ms |
| Con roundtrip HTTP reale | <500 ms |
| Con bootstrap Docker | escluso dalla suite comune |

Se superi questi limiti, probabilmente stai testando troppo in un solo test — dividilo oppure spostalo negli E2E.

## Considerazioni per la CI {#ci-considerations}

- **Parallelismo**: Vitest esegue il fork per singolo file. I test all'interno dello stesso file condividono un processo; i test in file diversi no. Mantieni minimo lo stato a livello di file.
- **Connessioni al DB**: limita la dimensione del pool nella configurazione di test; molti worker in parallelo + pool grande = esaurimento delle connessioni.
- **Riutilizzo dei container**: in CI, preferisci riutilizzare i container Docker tra le esecuzioni (contrassegnali con un nome noto + non arrestarli automaticamente).
- **Aggiornamenti degli snapshot**: proteggili dietro un esplicito `pnpm test --update` — non aggiornarli mai automaticamente in CI.

## Best practice {#best-practices}

- **Un test, un comportamento.** Un test che fallisce dovrebbe puntare a una singola modifica.
- **DI reale nei test di integrazione**, non stub. Gli stub della DI mascherano i bug di collegamento.
- **Ciclo di vita `Application` reale**, non hook simulati.
- **Fai override ai confini**: mailer, provider di pagamento, API di terze parti. Non sostituire i servizi interni.
- **Simula il clock**, non usare mai sleep.

## Anti-pattern {#anti-patterns}

- **Asserzioni sull'output dei log.** I log cambiano; fai asserzioni sullo stato osservabile.
- **Asserzioni sullo stato privato.** Usa le API pubbliche per l'introspezione.
- **Accoppiamento dell'ordine dei test.** Ogni test deve funzionare in modo indipendente.
- **Condivisione dell'app tra test** senza un reset adeguato. Le perdite di stato tra i test sono insidiose.
- **Test snapshot per output non deterministici.** Timestamp, ID, hash — escludili o sanitizzali.

## Vedi anche {#see-also}

- [Panoramica sui test](./index.md)
- [Pacchetto di testing](./testing-package.md) — API `createTestApp`
- [Testing dei componenti React](./react.md)
- [Testing cross-runtime](./cross-runtime.md)
- [Titan / Testing / Override della DI](../titan/testing/di-overrides.md)
