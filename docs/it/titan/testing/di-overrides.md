---
sidebar_position: 2
id: "it/titan/testing/di-overrides"
slug: "/it/docs/titan/testing/di-overrides"
title: "Override della DI"
description: "Sostituire i provider per i test — fake, stub e implementazioni in memoria."
locale: "it"
canonicalId: "titan/testing/di-overrides"
canonicalSha256: "0ed812e86453ad11"
---

# Override della DI {#di-overrides}

Il ruolo centrale del container rende il testing semplice: sostituisci qualsiasi
provider con un test double e ogni consumer risolverà il double
senza modifiche al codice. Questa pagina è il riferimento su *come* sostituire un
provider in un test Titan — a livello di container, a livello di
`Application.create` e con gli helper di `@omnitron-dev/testing/titan`.

## Come funziona l'override {#how-overriding-works}

Un container Nexus indicizza le registrazioni per token e **rifiuta le registrazioni
duplicate per impostazione predefinita** (`DuplicateRegistrationError`), a meno che non venga passato
`{ override: true }`. Eseguire un override richiede quindi di registrare con
`{ override: true }` prima che il singleton dipendente venga risolto, oppure di sostituire
il modulo che registra il token.

Una definizione di provider segue la struttura standard di Nexus (una tra `useClass`,
`useValue`, `useFactory`, `useToken`, oppure un costruttore semplice — vedi
`Provider` in `packages/titan/src/nexus/types.ts`):

```typescript
import { Container } from '@omnitron-dev/titan/nexus';

const container = new Container();

container.register(DATABASE, { useClass: FakeDatabase });
container.register(USERS_SERVICE, { useClass: UsersService });
// UsersService resolves with FakeDatabase as its `database` dep.
```

Per sostituire una registrazione esistente su un container o su un'`Application`, passa
`{ override: true }`:

```typescript
container.register(DATABASE, { useClass: RealDatabase });
container.register(DATABASE, { useClass: FakeDatabase }, { override: true });
// resolve(DATABASE) → FakeDatabase
```

`Application` espone la stessa interfaccia tramite `app.register(token,
provider, { override: true })`.

## Override su `Application` vs `Application.create({ providers })` {#overriding-through-applicationcreate}

:::caution{title="`Application.create({ providers })` aggiunge provider — NON sovrascrive i token dei moduli"}
`Application.create({ modules: [AppModule], providers: [...] })` registra ciascuna
tupla `[token, providerDefinition]` **senza `{ override: true }`**
(`packages/titan/src/application/application.ts`). Se `AppModule` (o qualsiasi
modulo importato) ha già registrato `Database`, passare
`providers: [[Database, { useClass: FakeDatabase }]]` solleva
`DuplicateRegistrationError`.
:::

Per eseguire l'override di un provider già registrato da un modulo in un test di integrazione,
utilizza uno di questi tre pattern:

1. **`app.register(..., { override: true })` prima dell'avvio** su `new Application(...)`:

```typescript
import { Application } from '@omnitron-dev/titan';

const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(Database, { useClass: FakeDatabase }, { override: true });
app.register(REDIS,    { useValue: fakeRedis },     { override: true });
await app.start();
```

2. **Sostituzione a livello di modulo per i test** (`FakeDatabaseModule` importato da `TestAppModule`
   al posto di `DatabaseModule`, passato a `Application.create(TestAppModule, ...)`
   — vedi [Override a livello di modulo](#module-level-overrides) più avanti).
3. **`createTestModule(...)`** da `@omnitron-dev/testing/titan` (per test a livello di
   container con `.override(token).useClass(...)` / `.mock(...)` — vedi sotto).

Usa `Application.create({ modules: [UsersModule], providers: [[token, def]] })`
quando fornisci dipendenze di livello root **non registrate** (token che `UsersModule`
si aspetta ma che non registra autonomamente):

```typescript
// CreateOptions.providers shape:
// providers?: Array<[InjectionToken<unknown>, Provider<unknown>]>;
const app = await Application.create({
  modules: [UsersModule], // expects Database, Clock, Cache — does not register them
  providers: [
    [Database, { useClass: FakeDatabase }],          // construct a fake
    [Clock,    { useValue: { now: () => 0 } }],       // pin a value
    [Cache,    { useFactory: () => new MapCache() }], // build per resolution
  ],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

Dopo aver registrato tutti i moduli e i provider, `Application.create()` invoca
`container.eagerlyInitialize()`, quindi i provider singleton — inclusi i tuoi fake
— vengono costruiti prima che `create()` venga risolto.

## Fake vs mock vs stub {#fake-vs-mock-vs-stub}

Tre approcci, tutti validi:

- **Fake** — un'implementazione funzionante basata su uno store più semplice
  (database in memoria, cache in memoria). Ideale per i test di integrazione
  del wiring.
- **Mock** — un double programmabile che registra le chiamate e restituisce
  risposte configurate (`vi.fn()`). Ideale per i test unitari della logica di
  business.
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

Collegalo con `{ override: true }` prima di `start()`, poi ripristinalo in `beforeEach`:

```typescript
const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(Database, { useClass: FakeDatabase }, { override: true });
await app.start();

beforeEach(() => {
  (app.resolve(Database) as FakeDatabase).reset();
});
```

Lo stesso fake funziona a ogni livello di test — unitario, di integrazione, e2e.

## Gli helper di `@omnitron-dev/testing/titan` {#the-omnitron-devtestingtitan-helpers}

Il pacchetto di testing fornisce helper per i test a livello di container sotto il
subpath **`@omnitron-dev/testing/titan`** (la voce `"./titan"` nella mappa
`exports` del pacchetto). **Non** sono esportati dalla
root del pacchetto — importa sempre dal subpath:

```typescript
import {
  createTestModule,
  MockProvider,
  createMockProvider,
} from '@omnitron-dev/testing/titan';
```

Questi helper incapsulano un `TestContainer` (una sottoclasse di `Container`), non un'`Application`
avviata. Usali quando desideri mocking granulare, spying
e registrazione delle interazioni senza avviare l'intero ciclo di vita.

### `createTestModule` / `TestModule` {#createtestmodule--testmodule}

`createTestModule(options)` restituisce un `TestModule`
(`createTestModule` in `packages/testing/src/titan/test-module.ts`). Le sue opzioni
(`TestModuleOptions`, stesso file alle righe 11–21):

```typescript
interface TestModuleOptions {
  modules?:   IModule[];
  providers?: Array<[InjectionToken<any>, ProviderDefinition<any>]>;
  mocks?:     Array<{ token: InjectionToken<any>; mock: any; spy?: boolean }>;
  config?:    Partial<IApplicationConfig>;
  autoMock?:  boolean;
}
```

`mocks` rappresenta qui il canale per gli override — ogni voce registra
`{ useValue: mock }` per il proprio token (con wrapping opzionale con spy).
`TestModule` espone inoltre un'API fluente:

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
| ------ | ------ |
| `mock(token, mock, spy?)` | Registra `mock` come valore del token; opzionalmente incapsula i suoi metodi in spy. |
| `stub(token, partial)` | Registra un'implementazione parziale. |
| `override(token)` | Restituisce `{ useValue, useClass, useFactory }` — scegline uno. |
| `spy(token, method)` | Applica uno spy a un metodo dell'istanza già registrata. |
| `get(token)` | Risolve dal container di test. |
| `resetMocks()` / `clearMocks()` / `restore()` | Controllo del ciclo di vita dei mock. |
| `cleanup()` | Arresta l'app (se è stato chiamato `createApplication()`) e ripristina il container. |

> `TestModule.createApplication()` costruisce un'`Application` e
> collega il container di test, ma **non chiama `start()`** — è
> pensata per i test di risoluzione del container, non per i test sul ciclo di vita. Per esercitare
> il ciclo di vita reale (`onStart`, ordinamento dei moduli, hook), avvia con
> `new Application({ processHandlers: false, disableGracefulShutdown: true })`
> + `app.registerModule(...)` + `app.register(..., { override: true })` (oppure un
> modulo di test in `Application.create`) e chiama `app.start()` manualmente (vedi
> [Integrazione](./integration.md)).

### `MockProvider` e `createMockProvider` {#mockprovider-and-createmockprovider}

Due helper distinti (`packages/testing/src/titan/nexus/mock-provider.ts`):

**`MockProvider`** (righe 112–126) — incapsula un oggetto semplice in modo che ogni
funzione diventi un `vi.fn()`. Passa l'istanza direttamente a un
provider `useValue`:

```typescript
import { MockProvider } from '@omnitron-dev/testing/titan';

const mailer = new MockProvider({
  send:  async () => ({ id: 'msg_1' }),
  flush: () => {},
});

const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(MAILER, { useValue: mailer }, { override: true });
await app.start();

// `mailer.send` is a vi.fn — assert on it directly:
expect(mailer.send).toHaveBeenCalledWith(expect.objectContaining({ to: 'ada@x.com' }));
```

**`createMockProvider(config)`** (righe 95–97) — costruisce un
`MockProviderDI` a partire da un oggetto di configurazione
(`MockProviderConfig`, righe 9–15: `{ token, value?, factory?,
spy?, autoMock? }`). Chiama `.getProvider()` per ottenere la definizione del provider
Nexus:

```typescript
import { createMockProvider } from '@omnitron-dev/testing/titan';

const dbMock = createMockProvider({
  token: DATABASE,
  value: new FakeDatabase(),
});

const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(DATABASE, dbMock.getProvider(), { override: true }); // → { useValue: ... }
await app.start();
```

Con `autoMock: true` (e senza `value`/`factory`), il provider è un
proxy che restituisce in modo lazy un `vi.fn()` per ogni proprietà a cui si accede —
utile per una dipendenza che devi soddisfare ma che non viene mai invocata.

## Override a livello di modulo {#module-level-overrides}

A volte è necessario sostituire un intero *modulo*, non un singolo
provider. Definisci una variante di test e importala al posto di quella reale:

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
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

Utile per sostituire l'infrastruttura (database, redis, file storage) con
implementazioni adatte ai test in molti test. Nota che questo approccio utilizza la
forma `{ provide, useClass }` del decoratore di modulo, distinta dalla
forma a tuple di `create({ providers: [[token, def]] })`.

## Spying senza sostituzione {#spying-without-replacing}

A volte vuoi osservare le chiamate senza modificare il comportamento:

```typescript
import { vi } from 'vitest';
import { LOGGER_TOKEN } from '@omnitron-dev/titan/module/logger';

// Resolve LOGGER_TOKEN (`ILogger`) — LoggerModule does not register the
// LoggerService class token, and LoggerService itself has no `.info()` method.
const real = app.resolve(LOGGER_TOKEN);
const spy  = vi.spyOn(real, 'info');

// run code that should log
expect(spy).toHaveBeenCalledWith(expect.objectContaining({ port: 3000 }), 'ready');
```

Lo spy incapsula l'implementazione; non la sostituisce. L'helper
`TestModule.spy(token, method)` fa lo stesso sul container di test.

## Il pattern "due reali, un fake" {#the-two-real-one-fake-pattern}

Una configurazione di integrazione comune — logger reale, configurazione reale, database fake,
servizi reali (quando `UsersModule` non registra `Database` autonomamente,
`providers` lo fornisce direttamente):

```typescript
const app = await Application.create({
  modules:                 [LoggerModule, ConfigModule.forRoot({ /* ... */ }), UsersModule],
  providers:               [[Database, { useClass: FakeDatabase }]],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

Individua i bug di wiring senza pagare il costo di un database reale.

## Anti-pattern {#anti-patterns}

- **Fare troppi override.** Un test in cui ogni provider è mockato sta
  testando il test, non il codice. Sostituisci solo ciò che hai bisogno di
  controllare.
- **Fake condivisi mutabili tra i test.** Due test che condividono lo stesso
  `FakeDatabase` vedono i dati l'uno dell'altro. Usa un fake nuovo per ogni test oppure
  `reset()` in `beforeEach`.
- **Testare il framework.** "Il container risolve i provider?"
  è responsabilità del framework. Testa il tuo codice; fidati del framework.
