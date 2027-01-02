---
sidebar_position: 2
id: "it/titan/testing/di-overrides"
slug: "/it/docs/titan/testing/di-overrides"
title: "Override della DI"
description: "Sostituire i provider nei test — fake, stub e implementazioni in-memory."
locale: "it"
canonicalId: "titan/testing/di-overrides"
canonicalSha256: "5f35420691cd7f9b"
---

# Override della DI {#di-overrides}

Il ruolo centrale del container rende i test semplici: sostituisci qualsiasi
provider con un test double e ogni consumer risolverà il double
senza modifiche al codice. Questa pagina è il riferimento per *come* sostituire un
provider in un test Titan — a livello di container, a livello di
`Application.create` e con gli helper di `@omnitron-dev/testing/titan`.

## Come funziona l'override {#how-overriding-works}

Un container Nexus indicizza le registrazioni per token e **rifiuta le
registrazioni duplicate per impostazione predefinita** (`DuplicateRegistrationError`), a meno che non si passi
`{ override: true }`. Eseguire un override richiede quindi di registrare con
`{ override: true }` prima che il singleton dipendente venga risolto, oppure di sostituire
il modulo che registra il token.

Una definizione di provider ha la forma standard di Nexus (una tra `useClass`,
`useValue`, `useFactory`, `useToken` oppure un costruttore semplice — vedi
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

1. **`app.container.register(..., { override: true })` prima dell'avvio** su `new Application(...)` (usa `app.container` quando registri direttamente token di classe, poiché `Application.register` / `Application.resolve` richiedono un `Token<T>`):

```typescript
import { Application } from '@omnitron-dev/titan';

const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.container.register(Database, { useClass: FakeDatabase }, { override: true });
app.container.register(REDIS,    { useValue: fakeRedis },     { override: true });
await app.start();
```

2. **Sostituzione del modulo di test** (`FakeDatabaseModule` importato da `TestAppModule`
   al posto di `DatabaseModule`, passato a `Application.create(TestAppModule, ...)`
   — vedi [Override a livello di modulo](#module-level-overrides) più avanti).
3. **`createTestModule(...)`** da `@omnitron-dev/testing/titan` (per test a livello
   di container con `.override(token).useClass(...)` / `.mock(...)` — vedi sotto).

Usa `Application.create({ modules: [UsersModule], providers: [[token, def]] })`
quando fornisci dipendenze **non registrate** a livello di root (token che `UsersModule`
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

Dopo che tutti i moduli e i provider sono stati registrati, `Application.create()` chiama
`container.eagerlyInitialize()`, pertanto i provider singleton — inclusi i tuoi fake
— vengono istanziati prima che `create()` venga risolto.

## Fake vs mock vs stub {#fake-vs-mock-vs-stub}

Tre stili, tutti validi:

- **Fake** — un'implementazione funzionante basata su uno store più semplice
  (database in-memory, cache in-memory). Ideale per i test di integrazione
  del wiring.
- **Mock** — un double programmabile che registra le chiamate e restituisce
  le risposte configurate (`vi.fn()`). Ideale per i test unitari della logica di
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
app.container.register(Database, { useClass: FakeDatabase }, { override: true });
await app.start();

beforeEach(() => {
  (app.container.resolve(Database) as FakeDatabase).reset();
});
```

Lo stesso fake funziona a ogni livello di test — unit, integration, e2e.

## Gli helper di `@omnitron-dev/testing/titan` {#the-omnitron-devtestingtitan-helpers}

Il pacchetto di testing fornisce helper di test a livello di container sotto il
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

Questi helper avvolgono un `TestContainer` (una sottoclasse di `Container`), non un'`Application`
avviata. Usali quando desideri mocking granulare, spying
e registrazione delle interazioni senza avviare l'intero ciclo di vita.

### `createTestModule` / `TestModule` {#createtestmodule--testmodule}

`createTestModule(options)` restituisce un `TestModule`
(`createTestModule` in `packages/testing/src/titan/test-module.ts`). Le sue opzioni
(`TestModuleOptions`, stesso file righe 11–21):

```typescript
interface TestModuleOptions {
  modules?:   IModule[];
  providers?: Array<[InjectionToken<any>, ProviderDefinition<any>]>;
  mocks?:     Array<{ token: InjectionToken<any>; mock: any; spy?: boolean }>;
  config?:    Partial<IApplicationConfig>;
  autoMock?:  boolean;
}
```

Solo `.override(token).useValue/useClass/useFactory` passa `{ override: true }`
internamente. `options.mocks`, `.mock()` e `.stub()` registrano **senza**
`{ override: true }` — usali per token non registrati (passare un
token già registrato solleva `DuplicateRegistrationError`; usa `.override()`
per sostituire una registrazione esistente). Nota inoltre che `.stub()` avvolge
le proprietà non funzione in `vi.fn(() => value)`:

```typescript
import { createTestModule } from '@omnitron-dev/testing/titan';

const harness = createTestModule({
  providers: [[USERS_SERVICE, { useClass: UsersService }]],
  mocks:     [{ token: DATABASE, mock: new FakeDatabase() }],
});

// Fluent overrides & mocks (each returns `this`):
harness
  .override(CLOCK).useValue({ now: () => 0 })
  .mock(MAILER, { send: vi.fn() }, /* spy */ true)
  .stub(FEATURE_FLAGS, { isEnabled: () => true });

const users = harness.get(USERS_SERVICE);  // resolves from the test container
```

Riferimento dei metodi (`TestModule`):

| Metodo | Effetto |
| ------ | ------- |
| `mock(token, mock, spy?)` | Registra `mock` come valore di un token non registrato (senza `{ override: true }`); facoltativamente avvolge i suoi metodi in spy. |
| `stub(token, partial)` | Registra un'implementazione parziale su un token non registrato (avvolge le proprietà non funzione in `vi.fn(() => value)`). |
| `override(token)` | Restituisce `{ useValue, useClass, useFactory }` con `{ override: true }` — sostituisce le registrazioni esistenti. |
| `spy(token, method)` | Esegue lo spy su un metodo dell'istanza già registrata. |
| `get(token)` | Risolve dal container di test. |
| `resetMocks()` / `clearMocks()` / `restore()` | Controllo del ciclo di vita dei mock. |
| `cleanup()` | Ripulisce e ripristina il container di test. |

> **Attenzione (`v0.4.51`):** `TestModule.createApplication()` solleva un `TypeError`
> perché assegna alla proprietà `Application.container` che è solo getter.
> Usa `harness.get(token)` per i test a livello di container, oppure costruisci
> `new Application({ processHandlers: false, disableGracefulShutdown: true })`
> + `app.registerModule(...)` + `app.container.register(..., { override: true })`
> + `await app.start()` (o un modulo di test in `Application.create`) per i test
> dell'intero ciclo di vita (vedi [Integrazione](./integration.md)).

### `MockProvider` e `createMockProvider` {#mockprovider-and-createmockprovider}

Due helper distinti (`packages/testing/src/titan/nexus/mock-provider.ts`):

**`MockProvider`** (righe 112–126) — avvolge un oggetto semplice in modo che ogni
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
proxy che restituisce in modo lazy un `vi.fn()` per ogni proprietà acceduta —
comodo per una dipendenza che devi soddisfare ma che non chiami mai.

## Override a livello di modulo {#module-level-overrides}

A volte vuoi eseguire l'override di un intero *modulo*, non di un singolo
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
implementazioni adatte ai test in molti test. Nota che questo usa la
forma `{ provide, useClass }` del decoratore di modulo, distinta dalla
forma a tupla di `create({ providers: [[token, def]] })`.

## Spy senza sostituzione {#spying-without-replacing}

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

Lo spy avvolge l'implementazione; non la sostituisce. L'helper
`TestModule.spy(token, method)` fa la stessa cosa sul container di
test.

## Il pattern "due reali, un fake" {#the-two-real-one-fake-pattern}

Una configurazione di integrazione comune — logger reale, config reale, database fake,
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

Intercetta i bug di wiring senza pagare il costo di un database reale.

## Anti-pattern {#anti-patterns}

- **Eseguire troppi override.** Un test in cui ogni provider è mockato sta
  testando il test, non il codice. Esegui l'override solo di ciò che devi
  controllare.
- **Fake mutabili condivisi tra test.** Due test che condividono un unico
  `FakeDatabase` vedono i dati l'uno dell'altro. Usa un fake nuovo per ogni test oppure
  `reset()` in `beforeEach`.
- **Testare il framework.** "Il container risolve i provider?"
  è compito del framework. Testa il tuo codice; fidati del framework.
