---
sidebar_position: 3
id: "it/titan/testing/integration"
slug: "/it/docs/titan/testing/integration"
title: "Test di integrazione"
description: "Avvia un'Application reale con infrastruttura simulata."
locale: "it"
canonicalId: "titan/testing/integration"
canonicalSha256: "313574dcbdff8939"
---

# Test di integrazione {#integration-tests}

Un test di integrazione avvia un'istanza reale di `Application` di Titan con
infrastruttura simulata in modo selettivo. Rileva bug di cablaggio, ciclo di vita
e composizione dei moduli che gli unit test puri non possono individuare.

Sostituisci i provider dell'infrastruttura prima di `app.start()` usando
`new Application(...)` + `app.registerModule(AppModule)` +
`app.container.register(token, def, { override: true })` (usa `app.container`
quando passi costruttori di classi, poiché `Application.register` / `resolve`
richiedono un `Token<T>`; oppure sostituisci il modulo infrastrutturale in un `TestAppModule`).
Nota che `Application.create({ providers })` registra provider root aggiuntivi
**senza** `{ override: true }` e lancia `DuplicateRegistrationError`
se un modulo ha già registrato quel token. Consulta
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

## Cosa ottieni da una Application reale {#what-you-get-from-a-real-application}

- **Il ciclo di vita** viene eseguito: `onInit` / `onDestroy` dei provider e
  `onStart` / `onStop` di `@Module`. Rileva bug del tipo "ho dimenticato di fare `await` su `connect()`".
- **Il cablaggio** è reale. Il container risolve i provider dai tuoi
  moduli, non dalla configurazione del test. Rileva export mancanti o con
  tipizzazione errata.
- **I decoratori** vengono applicati: gli interceptor di wrapping (`@Retry`, `@Timeout`, `@Memoize`)
  e i metadati DI sono attivi (nota che i controlli `@Auth` e `@Contract` a livello RPC
  vengono eseguiti sulle chiamate wire di Netron, mentre `@RateLimit`/`@Cache` di
  `@omnitron-dev/titan/decorators` sono solo metadati).
- **Gli eventi** vengono emessi. I subscriber ricevono `module:registered`, `module:started`,
  `module:stopped` e gli eventi del ciclo di vita. Rileva gli handler che vanno in crash alla
  sottoscrizione.

Cosa salti:

- Il trasporto. Le chiamate passano direttamente attraverso il container, non
  sulla rete.
- I backend reali (database, Redis, API di terze parti). Sostituiscili
  con implementazioni fittizie tramite `app.register(..., { override: true })` o un modulo di test.

## Ciclo di vita delle fixture {#fixture-lifetime}

Tre pattern:

### Per suite — il più veloce {#per-suite--fastest}

```typescript
beforeAll(...);          // boot once
afterAll(...);           // shut down once
beforeEach(...);         // reset state per test
```

Indicato quando la maggior parte dei test condivide la stessa configurazione. Rischio:
perdita di isolamento dello stato tra i test se dimentichi un reset in `beforeEach`.

### Per test — il più sicuro {#per-test--safest}

```typescript
beforeEach(async () => {
  app = await Application.create(...);
  await app.start();
});

afterEach(async () => {
  await app.stop();
});
```

Più lento (avvio per ogni test), ma nessuna contaminazione dello stato. Usalo quando i test
richiedono configurazioni distinte.

### Ibrido {#hybrid}

```typescript
beforeAll(...);          // boot the heavy stuff (modules) once
beforeEach(...);         // reset light stuff (database, cache) per test
```

Il giusto equilibrio per la maggior parte delle suite.

## Helper {#helpers}

Una configurazione di test ricorrente merita un helper che registri `AppModule` e applichi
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
  app.container.register(Database, { useClass: FakeDatabase }, { override: true });
  for (const [token, provider] of overrides) {
    app.container.register(token, provider, { override: true });
  }
  await app.start();
  return app;
}
```

Riduce il boilerplate in ogni file di test:

```typescript
const app = await bootTestApp([[REDIS, { useValue: fakeRedis }]]);
```

Per mocking, spying e registrazione delle interazioni a livello di container
senza avviare l'intero ciclo di vita, utilizza gli helper di
`@omnitron-dev/testing/titan` (`createTestModule`,
`MockProvider`, `createMockProvider`) documentati in
[Override della DI](./di-overrides.md).

## Test degli hook del ciclo di vita {#testing-lifecycle-hooks}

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

## Test dei fallimenti di avvio asincroni {#testing-async-startup-failures}

Poiché `Application.create()` esegue `container.eagerlyInitialize()`, un'eccezione
lanciata da `onInit()` di un provider eager fa rigettare `Application.create()` stesso.
Un'eccezione lanciata da `onStart()` di un `@Module` fa rigettare `app.start()` e lascia `app.state === 'failed'`:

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

- **Condividere una sola app tra tutte le suite.** L'isolamento dei test viene compromesso.
  Ogni suite deve avere la propria istanza; oppure usane una sola e reimpostala rigorosamente.
- **Dimenticare `processHandlers: false`.** Senza `processHandlers: false`,
  ogni app di test associa i gestori di `SIGTERM`/`SIGINT`/`SIGHUP` e degli errori fatali su
  `process`, quindi più app di test finiscono per interferire tra loro. (Combinalo con
  `disableGracefulShutdown: true` quando vuoi anche saltare i task di arresto
  predefiniti.)
- **Usare backend reali.** I test diventano lenti e instabili. Usa implementazioni fittizie;
  riserva i test sui backend reali a una suite separata ed eseguita meno frequentemente.
- **Testare il cablaggio di un singolo metodo.** Quello è compito di uno unit test.
  I test di integrazione dovrebbero coprire le interazioni a livello di modulo.

→ Torna a [Panoramica dei test](./overview.md).
