---
sidebar_position: 3
id: "it/titan/testing/integration"
slug: "/it/docs/titan/testing/integration"
title: "Test di integrazione"
description: "Avvia una vera Application con un'infrastruttura simulata."
locale: "it"
canonicalId: "titan/testing/integration"
canonicalSha256: "8214c6829901c034"
---

# Test di integrazione {#integration-tests}

Un test di integrazione avvia una vera `Application` di Titan con un'infrastruttura simulata in modo selettivo. Permette di individuare bug di wiring, ciclo di vita e composizione dei moduli che i soli unit test non possono rilevare.

I fake vengono iniettati tramite l'opzione `providers` — un array di tuple `[token, providerDefinition]` che `Application.create` registra dopo i tuoi moduli, prevalendo così sui provider dei moduli stessi. Vedi [Override della DI](./di-overrides.md) per il meccanismo completo.

## Il pattern {#the-pattern}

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

## Cosa ottieni da una vera Application {#what-you-get-from-a-real-application}

- **Il ciclo di vita** viene eseguito. `onInit` e `onStart` per ogni provider. Individua bug del tipo "ho dimenticato di fare await su `connect()`".
- **Il wiring** è reale. Il container risolve i provider dai tuoi moduli, non dalla configurazione del test. Individua export mancanti o tipizzati male.
- **I decoratori** vengono applicati. `@Cache`, `@RateLimit`, `@Auth`, `@Validate` vengono tutti eseguiti. Individua bug legati all'ordine dei decoratori.
- **Gli eventi** vengono emessi. I subscriber ricevono `module:initialized` e gli eventi del ciclo di vita. Individua gli handler che vanno in crash al momento della sottoscrizione.

Cosa invece salti:

- Il trasporto. Le chiamate passano direttamente attraverso il container, non sulla rete.
- I backend reali (database, redis, API di terze parti). Simulali tramite l'array di tuple `providers`.

## Durata delle fixture {#fixture-lifetime}

Tre pattern:

### Per suite — il più veloce {#per-suite--fastest}

```typescript
beforeAll(...);          // boot once
afterAll(...);           // shut down once
beforeEach(...);         // reset state per test
```

Ideale quando la maggior parte dei test condivide la stessa configurazione. Rischio: propagazione di stato tra i test se dimentichi un reset in `beforeEach`.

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

Più lento (avvio per singolo test), ma nessuna contaminazione di stato. Usalo quando i test richiedono configurazioni distinte.

### Ibrido {#hybrid}

```typescript
beforeAll(...);          // boot the heavy stuff (modules) once
beforeEach(...);         // reset light stuff (database, cache) per test
```

Il giusto equilibrio per la maggior parte delle suite.

## Helper {#helpers}

Una configurazione di test comune merita un helper. L'opzione `providers` è tipizzata come `Array<[InjectionToken<unknown>, Provider<unknown>]>` (`CreateOptions`, `IModuleOptions.imports` in `packages/titan/src/application/application.ts`), quindi una funzione di avvio per suite non deve far altro che includere eventuali tuple aggiuntive tramite spread:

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

Riduce il boilerplate in ogni file di test:

```typescript
const app = await bootTestApp([[REDIS, { useValue: fakeRedis }]]);
```

Per mocking, spying e registrazione delle interazioni a livello di container senza avviare l'intero ciclo di vita, utilizza gli helper di `@omnitron-dev/testing/titan` (`createTestModule`, `MockProvider`, `createMockProvider`) documentati in [Override della DI](./di-overrides.md).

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

  const app = await Application.create(TestModule, { disableGracefulShutdown: true });
  await app.start();

  expect(order).toEqual(['A', 'B']);

  await app.stop();
});
```

## Testare i fallimenti di avvio asincroni {#testing-async-startup-failures}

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

## Anti-pattern {#anti-patterns}

- **Condividere una sola app tra tutte le suite.** L'isolamento dei test si rompe. Ogni suite deve avere la propria; oppure usane una sola ed esegui il reset rigorosamente.
- **Dimenticare `disableGracefulShutdown`.** Senza di essa, ogni app di test installa handler SIGTERM; più app di test si pestano i piedi a vicenda.
- **Usare backend reali.** I test diventano lenti e instabili. Usa i fake; riserva i test su backend reali a una suite separata e meno frequente.
- **Testare il wiring di un singolo metodo.** Quello è compito di uno unit test. I test di integrazione dovrebbero coprire le interazioni a livello di modulo.

→ Torna alla [Panoramica sui test](./overview.md).
