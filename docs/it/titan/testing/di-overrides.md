---
sidebar_position: 2
id: "it/titan/testing/di-overrides"
slug: "/it/docs/titan/testing/di-overrides"
title: "Override della DI"
description: "Sostituire i provider nei test — fake, stub e implementazioni in memoria."
locale: "it"
canonicalId: "titan/testing/di-overrides"
canonicalSha256: "55f8d9f003ac8e05"
---

# Override della DI {#di-overrides}

Il ruolo centrale del container rende il testing semplice: sostituisci
qualsiasi provider con un test double e ogni consumer risolverà il double
senza modifiche al codice. Questa pagina è il riferimento su *come*
sostituire un provider in un test Titan — a livello di container, a
livello di `Application.create` e con gli helper di
`@omnitron-dev/testing/titan`.

## Come funziona l'override {#how-overriding-works}

Un container Nexus indicizza le registrazioni tramite token e **l'ultima
registrazione per un token vince**. Eseguire un override consiste quindi
semplicemente nel registrare nuovamente un token con una definizione di
provider diversa dopo che quella originale è già stata configurata.

Una definizione di provider ha la forma standard Nexus (una tra
`useClass`, `useValue`, `useFactory`, `useToken` oppure un semplice
costruttore — vedi `Provider` in `Provider` in
`packages/titan/src/nexus/types.ts`):

```typescript
import { Container } from '@omnitron-dev/titan/nexus';

const container = new Container();

container.register(DATABASE, { useClass: FakeDatabase });
container.register(USERS_SERVICE, { useClass: UsersService });
// UsersService resolves with FakeDatabase as its `database` dep.
```

Per forzare una nuova registrazione su una esistente, passa
`{ override: true }`:

```typescript
container.register(DATABASE, { useClass: RealDatabase });
container.register(DATABASE, { useClass: FakeDatabase }, { override: true });
// resolve(DATABASE) → FakeDatabase
```

`Application` espone la stessa interfaccia tramite `app.register(token,
provider, { override: true })`.

## Override tramite `Application.create` {#overriding-through-applicationcreate}

Quando avvii un'intera applicazione per un test di integrazione, passa
l'opzione `providers` — un array di **tuple** `[token, providerDefinition]`:

```typescript
import { Application } from '@omnitron-dev/titan';

const app = await Application.create({
  modules:   [AppModule],
  providers: [
    [Database, { useClass: FakeDatabase }],
    [REDIS,    { useValue: fakeRedis     }],
  ],
  disableGracefulShutdown: true,
});
```

La forma di `providers` è definita da `CreateOptions` in
`IModuleOptions.imports` in `packages/titan/src/application/application.ts`:

```typescript
providers?: Array<[InjectionToken<unknown>, Provider<unknown>]>;
```

`create()` registra questi elementi nel container **dopo** che i moduli
sono stati collegati (`Application.create`–288 — i moduli alle righe
269–274, `providers` subito dopo), quindi la definizione di ciascuna
tupla prevale su quanto dichiarato dal modulo per lo stesso token. Non
esiste un'opzione `overrides`: `providers` è il meccanismo di override.

La definizione del provider di ogni tupla usa la forma standard Nexus:

```typescript
providers: [
  [Database, { useClass: FakeDatabase }],          // construct a fake
  [Clock,    { useValue: { now: () => 0 } }],       // pin a value
  [Cache,    { useFactory: () => new MapCache() }], // build per resolution
]
```

Dopo che tutti i moduli e i provider sono stati registrati, `create()`
chiama `container.eagerlyInitialize()` (`Application.create`), quindi i
provider singleton — inclusi i tuoi fake — vengono costruiti prima che
`create()` venga risolto.

## Fake vs mock vs stub {#fake-vs-mock-vs-stub}

Tre approcci, tutti validi:

- **Fake** — un'implementazione funzionante basata su uno store più
  semplice (database in memoria, cache in memoria). Ideale per i test di
  integrazione del wiring.
- **Mock** — un double programmabile che registra le chiamate e
  restituisce risposte configurate (`vi.fn()`). Ideale per i test
  unitari della logica di business.
- **Stub** — una risposta hard-coded, senza programmazione.

## Un fake canonico {#a-canonical-fake}

```typescript
import type { Database, User, NewUser } from './types.js';

export class FakeDatabase implements Database {
  private readonly users = new Map<string, User>();

  async findUser(id: string): Promise<User | null> {
    return this.users.get(id) ?? null;
  }

  async createUser(input: NewUser): Promise<User> {
    const user = { id: crypto.randomUUID(), ...input };
    this.users.set(user.id, user);
    return user;
  }

  async deleteUser(id: string): Promise<void> {
    this.users.delete(id);
  }

  /** Test affordance: wipe between tests. */
  reset(): void {
    this.users.clear();
  }
}
```

Collegalo tramite `providers`, quindi reimpostalo in `beforeEach`:

```typescript
const app = await Application.create({
  modules:   [AppModule],
  providers: [[Database, { useClass: FakeDatabase }]],
  disableGracefulShutdown: true,
});
await app.start();

beforeEach(() => {
  (app.resolve(Database) as FakeDatabase).reset();
});
```

Lo stesso fake funziona a ogni livello di test: unit, integration, e2e.

## Gli helper di `@omnitron-dev/testing/titan` {#the-omnitron-devtestingtitan-helpers}

Il pacchetto di testing fornisce helper per i test a livello di
container sotto il subpath **`@omnitron-dev/testing/titan`** (la voce
`"./titan"` nella mappa `exports` del pacchetto). **Non** sono esportati
dalla root del pacchetto — importa sempre dal subpath:

```typescript
import {
  createTestModule,
  MockProvider,
  createMockProvider,
} from '@omnitron-dev/testing/titan';
```

Questi incapsulano un `TestContainer` (una sottoclasse di `Container`),
non un'`Application` avviata. Usali quando desideri mocking granulare,
spying e registrazione delle interazioni senza avviare l'intero ciclo di
vita.

### `createTestModule` / `TestModule` {#createtestmodule--testmodule}

`createTestModule(options)` restituisce un `TestModule`
(`createTestModule` in `packages/testing/src/titan/test-module.ts`). Le
sue opzioni (`TestModuleOptions`, nello stesso file alle righe 11–21):

```typescript
interface TestModuleOptions {
  modules?:   IModule[];
  providers?: Array<[InjectionToken<any>, ProviderDefinition<any>]>;
  mocks?:     Array<{ token: InjectionToken<any>; mock: any; spy?: boolean }>;
  config?:    Partial<IApplicationConfig>;
  autoMock?:  boolean;
}
```

In questo caso `mocks` è il canale di override — ogni voce registra
`{ useValue: mock }` per il relativo token (con wrapping opzionale con
spy). `TestModule` espone anche un'API fluent:

```typescript
import { createTestModule } from '@omnitron-dev/testing/titan';

const harness = createTestModule({
  providers: [[USERS_SERVICE, { useClass: UsersService }]],
  mocks:     [{ token: DATABASE, mock: new FakeDatabase() }],
});

// Fluent overrides (each returns `this`):
harness
  .override(CLOCK).useValue({ now: () => 0 })
  .mock(MAILER, { send: vi.fn() }, /* spy */ true)
  .stub(FEATURE_FLAGS, { isEnabled: true });

const users = harness.get(USERS_SERVICE);  // resolves from the test container
```

Riferimento dei metodi (`TestModuleBuilder.mock`–159):

| Metodo | Effetto |
| ------ | ------- |
| `mock(token, mock, spy?)` | Registra `mock` come valore del token; opzionalmente avvolge i suoi metodi con degli spy. |
| `stub(token, partial)` | Registra un'implementazione parziale. |
| `override(token)` | Restituisce `{ useValue, useClass, useFactory }` — scegline uno. |
| `spy(token, method)` | Esegue lo spy di un metodo dell'istanza già registrata. |
| `get(token)` | Risolve dal container di test. |
| `resetMocks()` / `clearMocks()` / `restore()` | Controllo del ciclo di vita dei mock. |
| `cleanup()` | Arresta l'app (se è stato chiamato `createApplication()`) e ripristina il container. |

> `TestModule.createApplication()` costruisce un'`Application` e
> collega il container di test, ma **non chiama `start()`** — serve per
> i test di risoluzione del container, non per i test sul ciclo di vita.
> Per verificare il ciclo di vita reale (`onStart`, ordinamento dei
> moduli, hook), avvia con `Application.create({ ..., providers: [...] })`
> e chiama manualmente `app.start()` (vedi
> [Integrazione](./integration.md)).

### `MockProvider` e `createMockProvider` {#mockprovider-and-createmockprovider}

Due helper distinti (`packages/testing/src/titan/nexus/mock-provider.ts`):

**`MockProvider`** (righe 112–126) — avvolge un oggetto semplice in modo
che ogni funzione diventi un `vi.fn()`. Passa l'istanza direttamente a un
provider `useValue`:

```typescript
import { MockProvider } from '@omnitron-dev/testing/titan';

const mailer = new MockProvider({
  send:  async () => ({ id: 'msg_1' }),
  flush: () => {},
});

const app = await Application.create({
  modules:   [AppModule],
  providers: [[MAILER, { useValue: mailer }]],
  disableGracefulShutdown: true,
});

// `mailer.send` is a vi.fn — assert on it directly:
expect(mailer.send).toHaveBeenCalledWith(expect.objectContaining({ to: 'ada@x.com' }));
```

**`createMockProvider(config)`** (righe 95–97) — costruisce un
`MockProviderDI` a partire da un oggetto di configurazione
(`MockProviderConfig`, righe 9–15: `{ token, value?, factory?, spy?,
autoMock? }`). Chiama `.getProvider()` per ottenere la definizione del
provider Nexus:

```typescript
import { createMockProvider } from '@omnitron-dev/testing/titan';

const dbMock = createMockProvider({
  token: DATABASE,
  value: new FakeDatabase(),
});

const app = await Application.create({
  modules:   [AppModule],
  providers: [[DATABASE, dbMock.getProvider()]],  // → { useValue: ... }
  disableGracefulShutdown: true,
});
```

Con `autoMock: true` (e senza `value`/`factory`), il provider è un proxy
che restituisce in modo lazy un `vi.fn()` per ogni proprietà a cui si
accede — utile per una dipendenza che devi soddisfare ma che non chiami
mai.

## Override a livello di modulo {#module-level-overrides}

A volte vuoi eseguire l'override di un intero *modulo*, non di un
singolo provider. Definisci una variante di test e importala al posto di
quella reale:

```typescript
@Module({
  providers: [{ provide: Database, useClass: FakeDatabase }],
  exports:   [Database],
})
class FakeDatabaseModule {}

@Module({
  imports: [
    FakeDatabaseModule,   // instead of DatabaseModule
    UsersModule,
    OrdersModule,
  ],
})
class TestAppModule {}

const app = await Application.create(TestAppModule, {
  disableGracefulShutdown: true,
});
```

Utile per sostituire l'infrastruttura (database, redis, file storage)
con implementazioni adatte ai test in molti test. Nota che questo
utilizza la forma del decoratore di modulo `{ provide, useClass }`,
diversa dalla forma a tuple di `create({ providers: [[token, def]] })`.

## Spiare senza sostituire {#spying-without-replacing}

A volte vuoi osservare le chiamate senza modificare il comportamento:

```typescript
import { vi } from 'vitest';

const real = app.resolve(LoggerService);
const spy  = vi.spyOn(real, 'info');

// run code that should log
expect(spy).toHaveBeenCalledWith('ready', expect.objectContaining({ port: 3000 }));
```

Lo spy avvolge l'implementazione senza sostituirla. L'helper
`TestModule.spy(token, method)` fa lo stesso sul container di test.

## Il pattern "due reali, un fake" {#the-two-real-one-fake-pattern}

Una configurazione di integrazione comune — logger reale, config reale,
database fake, servizi reali:

```typescript
const app = await Application.create({
  modules:   [LoggerModule, ConfigModule.forRoot({ /* ... */ }), UsersModule],
  providers: [[Database, { useClass: FakeDatabase }]],
  disableGracefulShutdown: true,
});
```

Intercetta i bug di wiring senza pagare il costo di un database reale.

## Anti-pattern {#anti-patterns}

- **Eseguire troppi override.** Un test in cui ogni provider è mockato
  sta testando il test, non il codice. Esegui l'override solo di ciò che
  devi controllare.
- **Fake mutabili condivisi tra i test.** Due test che condividono un
  unico `FakeDatabase` vedono l'uno i dati dell'altro. Usa un fake nuovo
  per ogni test oppure chiama `reset()` in `beforeEach`.
- **Testare il framework.** "Il container risolve i provider?" è compito
  del framework. Testa il tuo codice; fidati del framework.
