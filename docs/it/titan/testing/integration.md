---
sidebar_position: 3
id: "it/titan/testing/integration"
slug: "/it/docs/titan/testing/integration"
title: "Test di integrazione"
description: "Avvia un'Application reale con infrastruttura simulata."
locale: "it"
canonicalId: "titan/testing/integration"
canonicalSha256: "564355d2937bd5e6"
---

# Test di integrazione {#integration-tests}

Un test di integrazione avvia una vera `Application` di Titan con
infrastruttura simulata in modo selettivo. Rileva bug di wiring, ciclo di
vita e composizione dei moduli che i soli test unitari non riescono a
individuare.

Sostituisci i provider di infrastruttura prima di `app.start()` usando
`new Application(...)` + `app.registerModule(AppModule)` +
`app.register(token, def, { override: true })` (oppure sostituisci il modulo
di infrastruttura in un `TestAppModule`). Nota che `Application.create({ providers })`
registra provider root aggiuntivi **senza** `{ override: true }` e lancia
`DuplicateRegistrationError` se un modulo ha già registrato quel token. Consulta
[Override della DI](./di-overrides.md) per il meccanismo completo.

## Il pattern {#the-pattern}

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

## Cosa ottieni da una vera Application {#what-you-get-from-a-real-application}

- **Il ciclo di vita** viene eseguito: `onInit` / `onDestroy` dei provider e
  `onStart` / `onStop` di `@Module`. Rileva i bug del tipo "ho dimenticato di
  fare `await` su `connect()`".
- **Il wiring** è reale. Il container risolve i provider dai tuoi moduli,
  non dal setup del test. Rileva export mancanti o con tipo errato.
- **I decoratori** vengono applicati: gli interceptor wrapper (`@Retry`, `@Timeout`, `@Memoize`)
  e i metadati di DI sono attivi (nota che i controlli `@Auth` e `@Contract` a livello RPC
  vengono eseguiti sulle chiamate wire di Netron, e `@RateLimit`/`@Cache` da
  `@omnitron-dev/titan/decorators` sono solo metadati).
- **Gli eventi** vengono emessi. I subscriber ricevono `module:registered`, `module:started`,
  `module:stopped` e gli eventi del ciclo di vita. Rileva gli handler che vanno in crash
  alla sottoscrizione.

Cosa salti:

- Il trasporto. Le chiamate passano direttamente attraverso il container, non
  sulla rete.
- I backend reali (database, Redis, API di terze parti). Sostituiscili
  con dei fake tramite `app.register(..., { override: true })` o un modulo di test.

## Durata delle fixture {#fixture-lifetime}

Tre pattern:

### Per suite — più veloce {#per-suite--fastest}

```typescript
beforeAll(...);          // boot once
afterAll(...);           // shut down once
beforeEach(...);         // reset state per test
```

Utile quando la maggior parte dei test condivide lo stesso setup. Rischio:
perdita di isolamento dello stato tra un test e l'altro se dimentichi un reset in `beforeEach`.

### Per test — più sicuro {#per-test--safest}

```typescript
beforeEach(async () => {
  app = await Application.create(...);
  await app.start();
});

afterEach(async () => {
  await app.stop();
});
```

Più lento (avvio per ogni test), ma nessuna condivisione indesiderata di stato.
Usalo quando i test richiedono configurazioni distinte.

### Ibrido {#hybrid}

```typescript
beforeAll(...);          // boot the heavy stuff (modules) once
beforeEach(...);         // reset light stuff (database, cache) per test
```

Il giusto equilibrio per la maggior parte delle suite.

## Helper {#helpers}

Un setup di test ricorrente merita un helper che registri `AppModule` e applichi
gli override con `{ override: true }` prima di `start()`:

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

Riduce il boilerplate per ciascun file di test:

```typescript
const app = await bootTestApp([[REDIS, { useValue: fakeRedis }]]);
```

Per il mocking, lo spying e la registrazione delle interazioni a livello di
container senza avviare l'intero ciclo di vita, ricorri agli helper di
`@omnitron-dev/testing/titan` (`createTestModule`,
`MockProvider`, `createMockProvider`) documentati in
[Override della DI](./di-overrides.md).

## Testare gli hook del ciclo di vita {#testing-lifecycle-hooks}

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

## Testare i fallimenti asincroni all'avvio {#testing-async-startup-failures}

Poiché `Application.create()` esegue `container.eagerlyInitialize()`, un provider
eager il cui `onInit()` lancia un'eccezione fa rigettare `Application.create()` stessa.
Un `@Module` il cui `onStart()` lancia un'eccezione fa rigettare `app.start()` e lascia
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

## Anti-pattern {#anti-patterns}

- **Condividere una sola app tra tutte le suite.** L'isolamento dei test si rompe.
  Ogni suite deve averne una propria; oppure usane una sola e reimpostala rigorosamente.
- **Dimenticare `processHandlers: false`.** Senza `processHandlers: false`,
  ogni app di test associa gestori per `SIGTERM`/`SIGINT`/`SIGHUP` ed errori fatali su
  `process`, quindi più app di test si pestano i piedi a vicenda. (Combinalo con
  `disableGracefulShutdown: true` quando vuoi anche saltare i task di arresto
  predefiniti.)
- **Usare backend reali.** I test diventano lenti e instabili. Usa dei fake;
  riserva i test con backend reali a una suite separata e meno frequente.
- **Testare il wiring di un singolo metodo.** Quello è il compito di un test unitario.
  I test di integrazione devono coprire le interazioni a livello di modulo.

→ Torna a [Panoramica sui test](./overview.md).
