---
sidebar_position: 2
id: "it/testing/testing-package"
slug: "/it/docs/testing/testing-package"
title: "Pacchetto @omnitron-dev/testing"
description: "Utilità di test cross-runtime — helper asincroni, adattatori di runtime, tipi di mock."
locale: "it"
canonicalId: "testing/testing-package"
canonicalSha256: "708c72172b855fda"
---

# @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

Helper di test cross-runtime. Lo stesso sorgente di test viene eseguito su
**Vitest** (Node), **`bun:test`** (`bun test` su Bun) e **Deno test**.
Fornisce primitive di mock tipizzate, helper asincroni, rilevamento del runtime e
collante di test specifico per Titan.

Verificato su `packages/testing/src/`.

## Contenuto del pacchetto {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — Helper per Promise, timer ed eventi nei test
- `docker/` — Helper per avviare Postgres / Redis nei test
- `helpers/` — Helper generici per i test
- `performance/` — Benchmark e utilità di latenza
- `runtime/` — Adattatori di runtime (Node/Vitest, Bun, Deno)
- `titan/` — Utilità di test specifiche per Titan (Application, override DI)
- `env.ts` — Helper per l'ambiente di test
- `errors.ts` — Helper per il matching degli errori
- `globals.d.ts` — Globali Vitest / Jest (nessun import)
:::

## Rilevamento del runtime {#runtime-detection}

```typescript
import { RUNTIME, loadRuntimeAdapter } from '@omnitron-dev/testing';

RUNTIME;                        // 'node' | 'bun' | 'deno'

const adapter = await loadRuntimeAdapter();
adapter.test('my test', () => { /* ... */ });
adapter.expect(actual).toBe(expected);
```

Lo stesso percorso di codice dei test viene eseguito invariato su Node (tramite Vitest), Bun (tramite
`bun:test`) e Deno (tramite `Deno.test`) per `describe`, `it`, `test`,
`expect`, i quattro hook e il mocking di base di `vi` (`fn`, `spyOn`,
`isMockFunction` e i metodi dei timer) — garantito dal test della superficie dell'adattatore
del pacchetto su tutti e tre i runtime. (Le API avanzate specifiche di Vitest, come
il mocking dei moduli, restano specifiche di Node/Vitest.)

**Avvertenza sui fake timer:** `fakeTimers` funziona su Node/Vitest e Deno
(`FakeTime`), ma su **Bun** `fakeTimers` delega a `timerUtils` e agisce come
una no-op silenziosa nella `v0.4.47` (verifica `supportsFakeTimers()` /
`skipIfNoFakeTimers()`). Gli export principali del runtime includono anche `isNode`, `isBun`,
`isDeno`, `isVitest`, `normalizeGlobalChecks`, `expectAsync`, `sleep`,
`timerUtils`, `setupFakeTimers`, `teardownFakeTimers`, `advanceTimersByTime`,
`clearAllTimers` e i sottopercorsi diretti degli adattatori `./runtime/vitest`,
`./runtime/node`, `./runtime/bun` e `./runtime/deno`.

## Funzione mock tipizzata {#typed-mock-function}

```typescript
import { vi } from 'vitest';

const fetchMock = vi.fn<typeof fetch>();

fetchMock.mockResolvedValue(new Response('hello'));
await someCode(fetchMock);

expect(fetchMock).toHaveBeenCalledWith('/api/foo');
expect(fetchMock.mock.calls).toHaveLength(1);
expect(fetchMock.mock.calls.at(-1)).toEqual(['/api/foo']);
```

Preferisci `mock.calls.at(-1)` per asserzioni portabili sull'ultima chiamata tra Node, Bun
e Deno. Tieni presente che l'interfaccia esportata `MockFunction<T>` tipizza
`mock.lastCall` come una funzione (`() => Parameters<T> | undefined`, in linea con
l'adattatore Deno), mentre `vi.fn()` di Vitest espone `mock.lastCall` come una proprietà
array (`Parameters<T> | undefined`), quindi assegnare direttamente `vi.fn()` a
`MockFunction<T>` o invocare `mock.lastCall()` fallisce su Vitest.

## Helper asincroni — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

Riesportati anche dalla radice del pacchetto.

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

Esegue il polling finché un predicato non è vero, oppure lancia un'eccezione alla scadenza:

```typescript
import { waitFor } from '@omnitron-dev/testing';

await waitFor(() => queue.size === 0, {
  timeout: 5_000,
  interval: 50,
  message: 'queue did not drain',
});
```

Valori predefiniti: timeout di 5 s, intervallo di 50 ms, messaggio `'Condition not met'`.
`waitForCondition(fn, timeout, interval)` è lo stesso controllo con
argomenti posizionali.

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

Attende più eventi contemporaneamente su un emitter, risolvendo con i rispettivi
payload nell'ordine richiesto (e ripulendo tutti i timer e i listener
rimanenti tramite `EventListenerTracker` nel blocco `finally` in caso di timeout o errore di
registrazione):

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` ed `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy` registra ogni payload per un singolo evento e restituisce
`{ events, clear }`. `EventCollector` fa lo stesso per più eventi
e aggiunge delle asserzioni:

```typescript
import { EventCollector, createEventSpy } from '@omnitron-dev/testing';

const spy = createEventSpy(bus, 'user.created');
await service.invite({ email: 'a@b.c' });
expect(spy.events).toHaveLength(1);

const collector = new EventCollector(bus);
collector.collect('user.created').collect('user.deleted');
// …
collector.assertEmitted('user.created', 1);
collector.assertNotEmitted('user.deleted');
collector.stop();
```

### `EventListenerTracker` {#eventlistenertracker}

Registra i listener e li rimuove tutti in una sola chiamata — la causa
più comune di una suite di test con leak è un listener che nessuno ha scollegato:

```typescript
const tracker = new EventListenerTracker();
tracker.on(emitter, 'data', handler);
afterEach(() => tracker.cleanup());
```

### `flushPromises()` {#flushpromises}

```typescript
import { flushPromises } from '@omnitron-dev/testing';

doSomethingThatScheduledMicrotasks();
await flushPromises();             // microtask queue drained
expect(someState).toBe(/* … */);
```

### `withTimeout(promise, ms, errorMessage?)` / `retry(fn, options?)` / `delay(ms)` / `nextTick()` {#withtimeoutpromise-ms--retryfn-options--delayms--nexttick}

```typescript
const result = await withTimeout(longRunning(), 3_000, 'timed out waiting for job'); // throws TimeoutError
const value = await retry(() => flakyCall(), { retries: 3, delay: 100, backoff: 2 });
```

`RetryOptions` è `{ retries?, delay?, backoff?, onRetry? }`. `retries`
ha come valore predefinito 3, quindi una chiamata che passa una chiave non riconosciuta viene comunque eseguita tre
volte e sembra funzionare — questa pagina in precedenza documentava
`{ attempts: 3 }`, che non viene letto affatto.

`onRetry(error, attempt)` viene eseguito tra un tentativo e l'altro, ed è l'hook da usare quando
un test instabile deve indicare PERCHÉ ha riprovato invece di limitarsi a segnalare che è passato.

### `createDeferred()` / `defer()` — una promise risolta dall'esterno {#createdeferred--defer--a-promise-resolved-from-outside}

Due forme della stessa idea, e la differenza sta in ciò che ottieni indietro:

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()` restituisce un semplice `Deferred<T>` — `{ promise, resolve, reject }`, nessuna
classe. `createDeferred()` restituisce una `DeferredPromise<T>`, che aggiunge una sola cosa:
il getter `isSettled`.

Questa è tutta la differenza, e vale la pena dirlo chiaramente perché
l'ipotesi più ovvia è sbagliata. Una seconda chiamata a `resolve` viene ignorata da ENTRAMBI — si tratta della
normale semantica delle Promise, non di qualcosa aggiunto dalla classe. Ciò che la classe aggiunge
è la possibilità di CHIEDERE se la promise è stata completata senza attenderla con `await`,
operazione di cui un test ha bisogno quando deve asserire che qualcosa NON è ancora accaduto.

Usa `defer()` a meno che non ti serva risposta a quella domanda.

Entrambi sono la risposta giusta quando un test deve attendere qualcosa segnalato da una
callback, e la risposta sbagliata quando una condizione può semplicemente essere verificata tramite polling —
`waitFor` esiste proprio per questo e non lascia una promise in sospeso se l'evento
non arriva mai.

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

Raccoglie le emissioni di un singolo evento finché `condition(events)` non restituisce true, poi
risolve con esse. `waitForEvents` sopra attende una occorrenza di CIASCUN evento specificato;
questo attende tante occorrenze di UN SOLO evento quante ne richiede la condizione.

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

Fai avanzare il tempo in modo deterministico invece di usare sleep (`install()`,
`restore()`, `tick(ms)`, `getCurrentTime()`, `getPendingCount()`, `clearAll()`,
`reset()`; nota che `setInterval` viene emulato tramite `setTimeout` ricorsivo).

## Errori — `errors.ts` {#errors--errorsts}

Il pacchetto esporta le proprie classi di errore:

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

`TimeoutError` viene lanciato dagli helper di attesa, timeout ed eventi;
`NotFoundError` viene lanciato da `PerfTimer.measure`; mentre `RetryError` è una
classe di errore esportata per l'uso da parte dei consumer (`retry()` rilancia l'ultimo errore grezzo
lanciato da `fn` invece di incapsularlo in `RetryError`).

Per asserire che una chiamata vada in reject, usa `assertRejects` da
`@omnitron-dev/testing/helpers`:

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), NotFoundError);
```

Passa sempre una stringa attesa, una RegExp o un costruttore di errore come secondo
argomento (omettere `expectedError` presenta un bug nella `v0.4.47` in cui l'errore
di asserzione di una promise risolta viene catturato e ignorato silenziosamente).

## Helper generici — `@omnitron-dev/testing/helpers` {#generic-helpers--omnitron-devtestinghelpers}

```typescript
import {
  createTempDir,
  cleanupTempDir,
  suppressConsole,
  withFixture,
  verifyFiniteTraces,
  readTraceBounds,
  recordTraceReceipt,
} from '@omnitron-dev/testing/helpers';

const dir = createTempDir();             // synchronous (returns path)
afterEach(() => cleanupTempDir(dir));    // synchronous

const restore = suppressConsole();       // silence console.* for one test
restore();

await withFixture(myFixture, async (instance) => { /* … */ });
```

Per test esaustivi di macchine a stati, `verifyFiniteTraces(model, subject, bounds)`
esplora tracce di azioni limitate rispetto a un `FiniteTraceModel` (`readTraceBounds()`
legge i limiti dall'ambiente) e `recordTraceReceipt(report)` scrive una
ricevuta di traccia verificabile.

## Integrazione specifica per Titan — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

Costruisce un `TestContainer` con oggetti `IModule` plain di Nexus, provider e
mock per test unitari rapidi a livello di container:

```typescript
import { createModule } from '@omnitron-dev/titan/nexus';
import { createTestModule, type TestModule } from '@omnitron-dev/testing/titan';

const UsersNexusModule = createModule({
  name: 'UsersModule',
  providers: [UsersService],
});

describe('users service', () => {
  let mod: TestModule;

  beforeEach(() => {
    // `modules` expects plain Nexus `IModule` objects (with own `name` and
    // `providers` properties, such as `createModule(...)`), NOT `@Module`-decorated
    // class instances (`new AppModule()`) or `DynamicModule` objects without `.name`.
    mod = createTestModule({
      modules: [UsersNexusModule],
      providers: [[MAILER_TOKEN, { useClass: FakeMailer }]],
      mocks: [{ token: CLOCK_TOKEN, mock: fixedClock, spy: true }],
      config: { name: 'test-app' },
    });
  });

  afterEach(async () => {
    await mod.cleanup();
  });

  it('invites a user', async () => {
    const users = mod.getContainer().resolve(UsersService);
    await users.invite({ email: 'a@b.c' });
  });
});
```

`TestModule` espone inoltre `mock()`, `stub()`,
`override(token).useValue / useClass / useFactory`, `spy()`, `get()`,
`resetMocks()`, `clearMocks()` e `restore()`.

:::warning{title="`createTestModule` e `TestModule.createApplication()` nella `v0.4.47`"}
- `createTestModule({ modules })` invoca direttamente `Container.loadModule`, che
  legge soltanto i campi propri `module.name` / `module.providers` / `module.imports`
  e ignora i metadati del decoratore `@Module(...)`. Passare `new AppModule()` per
  una classe decorata con `@Module` registra zero provider, mentre passare
  descrittori `DynamicModule` privi di `.name` (come
  `DatabaseTestingModule.forTest(...)` o `TitanDatabaseModule.forRoot(...)`)
  fallisce il controllo TypeScript e genera `Circular module dependency detected: undefined -> undefined`
  a runtime. Carica le classi `@Module` e i `DynamicModule` tramite
  `Application.create({ modules: [...], processHandlers: false, disableGracefulShutdown: true })`
  (oppure `new Application(...)` + `app.registerModule(...)` + `app.register(..., { override: true })`).
- `TestModule.createApplication()` **non** avvia l'applicazione e, nella
  `v0.4.47`, tenta di riassegnare la proprietà `container` di `Application`, definita
  con solo getter (`TypeError` in strict mode ESM). Riserva `createTestModule` ai
  test a livello di container tramite `mod.getContainer()`.
:::

`testModule()` offre la stessa funzionalità tramite un builder fluente (`withModule`,
`withProvider`, `withMock`, `withConfig`, `withAutoMock`):

```typescript
const mod = testModule()
  .withModule(UsersNexusModule)
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

Un wrapper più sottile quando desideri l'Application stessa (espone anche
`TestApplication.create(rootModule, options?)`, `has()`, `getApplication()`,
`getContainer()`, `addCleanup()`, `spyOn()` e `mock()`):

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

Nota due limitazioni della `v0.4.47` su `TestApplication`: `bootstrap()` passa
`gracefulShutdown: false` (che `Application` ignora a favore di
`disableGracefulShutdown` / `processHandlers`), e `override()` accede a una
mappa inesistente `container.bindings` (`TypeError`); per sovrascrivere in modo
pulito i provider di un modulo, usa `new Application({ processHandlers: false, disableGracefulShutdown: true })`
con `app.registerModule(...)` e `app.register(token, def, { override: true })`
prima di `app.start()`.

### Fixture {#fixtures}

`TestSchemas`, `TestConfigs`, `TestRedisConfigs`, `TestModules`,
`TestData` e `TestTiming` sono fixture pronte all'uso per le strutture più
comuni — consulta `packages/testing/src/titan/test-fixtures.ts`.

### Test del database, mock e harness {#database-testing-mocks-and-harnesses}

`@omnitron-dev/testing/titan` esporta inoltre helper di più alto livello per
database, mock dei servizi core, suite di process manager e ispezione del container DI:

| Ambito | Export |
| --- | --- |
| **Test del database** | `DatabaseTestingModule` (`forTest`, `createIsolatedModule`), `DatabaseTestingService`, `DATABASE_TESTING_SERVICE`, `createTestDatabase`, `withTestDatabase`, `createTestDatabaseConfigs`, `cleanupTestDatabaseConfigs`, `getRecommendedTestDatabase`, `isDockerAvailable` |
| **Mock dei servizi** | `createMockLogger`, `createMockConfigService`, `createMockRedisManager`, `createMockRedisClient`, `createMockSchedulerService`, `createMockEventBus` |
| **Fixture Redis** | `createRedisTestFixture`, `cleanupRedisTestFixture`, `waitForRedis`, `createMockRedis`, `resolveTestRedisEndpoint`, `RedisPerformanceTester` |
| **Process manager** | `TestProcessManager`, `createTestProcessManager`, `MockProcessSpawner`, `AdvancedMockProcessSpawner`, `SimpleMockProcessSpawner`, `MockWorker`, `MockNetronClient`, `MockWorkerHandle` |
| **Harness e asserzioni DI** | `TestContainer`, `createTestContainer`, `createIsolatedTestContainer`, `TestHarness`, `createTestHarness`, `MockProvider`, `SpyProvider`, `StubProvider`, `assertThrows`, `expectResolution`, `expectRejection`, `expectDependency`, `expectLifecycle` |
| **Utility DI e container Nexus** | `createNexusTestContainer`, `createNexusTestModule`, `NexusTestModule`, `NexusTestModuleBuilder`, `MockProviderDI`, `createMockProvider`, `createAutoMockProvider`, `CallCountExpectation`, `CallArgumentsExpectation`, `NeverCalledExpectation`, `SnapshotContainer`, `IsolatedContainer`, `createTestProvider`, `createTestFactoryProvider`, `createTestClassProvider`, `createTestToken`, `verifyContainerState`, `cleanupTest`, `createTestSuite`, `registerModuleProviders`, `registerProvider`, `createSimpleTestContainer`, `resolveFromModule`, `hasProvider`, `getModuleTokens`, `MockContainer` |

:::note{title="Collisione di nomi con `@omnitron-dev/testing/async`"}
`@omnitron-dev/testing/titan` riesporta le funzioni proprie di Nexus `waitFor(condition, timeout?, interval?)`
(argomenti posizionali, lancia un semplice `Error`) e `createDeferred()` (semplice
`{ promise, resolve, reject }` senza `isSettled`), che differiscono da
`waitFor` basata su `WaitOptions` e da `createDeferred` che restituisce
`DeferredPromise`, esportate da `@omnitron-dev/testing` e `@omnitron-dev/testing/async`.
:::

Consulta [Pattern di integrazione](./integration.md#database-integration) per esempi
concreti di `DatabaseTestingModule.forTest` e `withTestDatabase`.

## Helper Docker — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

Usa gli helper per database e Redis quando un test di integrazione richiede un servizio reale. Ogni factory restituisce un `DockerContainer` con le porte assegnate e un metodo `cleanup()`.

```typescript
import { RedisTestManager, DatabaseTestManager, type DockerContainer } from '@omnitron-dev/testing/docker';

let redis: DockerContainer;
let postgres: DockerContainer;

beforeAll(async () => {
  redis = await RedisTestManager.createRedisContainer({ port: 'auto' });
  postgres = await DatabaseTestManager.createPostgresContainer({ port: 'auto' });
}, 60_000);

afterAll(async () => {
  await redis.cleanup();
  await postgres.cleanup();
});
```

Con `port: 'auto'`, leggi la porta di loopback assegnata da `container.ports.get(6379)`. Le sonde di readiness per PostgreSQL e MySQL usano TCP, in modo che un socket temporaneo di inizializzazione non possa segnalare il database come pronto. Un `waitFor` personalizzato che specifica sia `port` sia `healthcheck` attende entrambe le condizioni.

Scegli nomi distinti per i test paralleli. Una collisione di nomi fallisce prima che l'helper possa toccare il container esistente. La pulizia agisce sull'ID Docker creato dal manager. Puoi collegare i test a una rete esistente per nome; la rete rimane gestita dal suo proprietario.

Nel repository Omnitron, `pnpm test:ci` avvia un progetto Compose dedicato, esegue la suite del workspace e rimuove le risorse di test di quel progetto. Un avvio, una suite o un teardown falliti restituiscono uno stato di uscita diverso da zero. Quando esegui due suite sullo stesso host, assegna porte di test diverse come descritto nel file Compose alla radice.

`RedisTestManager` costruisce inoltre topologie multi-nodo —
`createRedisCluster()`, `createRedisSentinel()` e gli helper a ciclo di vita gestito
`withRedis`, `withRedisCluster`, `withRedisSentinel` — mentre
`DatabaseTestManager` fornisce in aggiunta `createMySQLContainer`,
`createMariaDBContainer`, `withPostgres` e `withMySQL`, e
`DockerTestManager` (`withContainer`, ecc.) è il driver di livello inferiore che condividono.

Per i comandi dei container, passa un array per preservare gli argomenti letterali,
incluse le stringhe vuote: `command: ['redis-server', '--save', '']`. Una stringa
viene eseguita intenzionalmente tramite `sh -c`; non interpolare mai valori non
attendibili in quella forma. Gli avvii Docker vengono eseguiti in modo asincrono
affinché un nodo non possa bloccare i controlli di readiness di un altro nodo. Se
la creazione del cluster fallisce, l'helper attende ogni creazione avviata, pulisce
tutti i nodi restituiti e rimuove la propria rete. Gli errori di avvio e di pulizia
restano visibili insieme.

## Helper per le prestazioni — `@omnitron-dev/testing/performance` {#performance-helpers--omnitron-devtestingperformance}

```typescript
import { PerfTimer, MemoryLeakDetector } from '@omnitron-dev/testing/performance';

const timer = new PerfTimer();
timer.mark('start');
await parse(LARGE_INPUT);
timer.mark('end');

expect(timer.measure('parse', 'start', 'end')).toBeLessThan(50);
// Repeated runs: timer.getAverage('parse'), timer.getPercentile('parse', 95)
```

Qui il formato utile è un percentile su esecuzioni ripetute: una singola
misurazione wall-clock confrontata con una soglia fissa in millisecondi
misura la macchina tanto quanto il codice. `MemoryLeakDetector` (`measure()`,
`hasLeak(threshold?)`, `getTrend()`, `reset()`) monitora la crescita dell'heap tra
le iterazioni (esegui Node con `--expose-gc` per letture accurate).

## Helper per le variabili d'ambiente — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

Gli endpoint condivisi per lo stack di test. Le porte differiscono
intenzionalmente da quelle predefinite affinché un'esecuzione dei test non possa
raggiungere l'istanza Redis o Postgres locale dello sviluppatore:

```typescript
import {
  TEST_REDIS_URL,      // redis://localhost:16379
  TEST_POSTGRES_URL,   // postgresql://test:test@localhost:15432/test
  testRedisUrl,
  testPostgresUrl,
} from '@omnitron-dev/testing/env';

const url = testRedisUrl(5);            // …:16379/5
const dbUrl = testPostgresUrl('other'); // …:15432/other
```

Ogni valore può essere sovrascritto tramite la variabile d'ambiente corrispondente
(`TEST_REDIS_HOST`, `TEST_REDIS_PORT`, `TEST_POSTGRES_HOST`,
`TEST_POSTGRES_PORT`, `TEST_POSTGRES_USER`, `TEST_POSTGRES_PASSWORD`,
`TEST_POSTGRES_DB` — ciascuna esportata anche come costante da
`@omnitron-dev/testing/env`).

Usa `TEST_POSTGRES_URL` condiviso nei test di database invece di ripetere una
porta fissa. Un `TEST_POSTGRES_URL` esplicito ha la precedenza; la variabile CI
esistente `TEST_DATABASE_URL` continua a essere accettata dal resolver condiviso.
`testPostgresUrl(name)` modifica solo il nome del database e preserva il server
selezionato, le credenziali e le opzioni di query. Le sonde di integrazione
PostgreSQL di Omnitron fanno fallire la CI quando quel servizio di test non è
disponibile. Le esecuzioni locali segnalano le suite interessate come saltate e
spiegano come avviare l'infrastruttura di test.

I test del workspace utilizzano la modalità ambiente strict di Turbo. Le
impostazioni dichiarate `TEST_*`, `OMNITRON_TEST_*`, `OMNITRON_HOME` e
`USE_MOCK_REDIS` raggiungono i processi di test e influenzano le rispettive chiavi
di cache. Le impostazioni di connessione Docker e le directory temporanee vengono
propagate esplicitamente. Una porta di test personalizzata seleziona quindi lo
stesso endpoint sia in un test diretto del pacchetto sia nel comando completo del
workspace.

## Configurazione di base per Vitest {#vitest-configuration-baseline}

```typescript
// vitest.config.ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment:   'node',
    setupFiles:    ['./test/setup.ts'],
    include:       ['src/**/*.test.ts', 'test/**/*.test.ts'],
    coverage:      { reporter: ['text', 'html', 'lcov'] },
    pool:          'forks',          // crash isolation
    maxWorkers:    2,               // bounded concurrency
    testTimeout:   10_000,
    hookTimeout:   30_000,
    globals:       false,             // explicit imports; set `true` in suites using `loadRuntimeAdapter()`
  },
});
```

> **Nota per `loadRuntimeAdapter()`:** L'adattatore di runtime Node legge
> `global.describe`, `global.test`, `global.it`, `global.expect` e
> `global.vi`. Le suite che chiamano `loadRuntimeAdapter()` devono abilitare
> `globals: true` nella propria configurazione di Vitest (oppure usare import
> espliciti di Vitest nelle suite solo Node).

Quando i test abilitano le variabili globali, dichiara `"types": ["node", "vitest/globals"]`
nella rispettiva configurazione TypeScript. La risoluzione dei pacchetti supporta sia
layout di dipendenze hoisted sia isolati; un'inclusione esplicita di
`node_modules/vitest/globals.d.ts` presuppone un unico layout. Omnitron condivide
queste opzioni tramite `tsconfig.vitest.json`. Mantieni il file `tsBuildInfoFile` dei
test separato dalla cache di build affinché i controlli incrementali non possano
riutilizzare diagnostiche provenienti da un insieme di file diverso.

## Test cross-runtime — Node + Bun + Deno {#cross-runtime-tests--node--bun--deno}

```typescript
// test/cross.test.ts (same file)
import { loadRuntimeAdapter } from '@omnitron-dev/testing';

const t = await loadRuntimeAdapter();

t.test('runs everywhere', () => {
  t.expect(1 + 1).toBe(2);
});
```

Esegui con:

```bash
vitest run test/cross.test.ts            # Node
bun test test/cross.test.ts              # Bun
deno test test/cross.test.ts             # Deno
```

Stesso sorgente, tre runtime, asserzioni identiche.

## Best practice {#best-practices}

- **Usa `createTestModule` (o `TestApplication`)** per qualsiasi test che coinvolga
  più moduli: collega la DI reale ed esegue un teardown pulito tramite `cleanup()`.
- **Sovrascrivi ai confini**, non nel mezzo. Sovrascrivi il
  mailer (confine esterno), non sovrascrivere un servizio
  interno.
- **Scegli l'helper di database giusto:** `createTestDatabase({ forceSqlite: true })`
  o `withTestDatabase` per test SQLite rapidi; `DatabaseTestingModule.forTest`
  su `TEST_POSTGRES_URL` o `DatabaseTestManager.createPostgresContainer`
  quando il comportamento dipende dalla semantica reale di Postgres (RLS, advisory lock, jsonb).
- **`waitForEvents` / `createEventSpy`** per le asserzioni sugli eventi; evita `setTimeout`.
- **Usa `assertRejects` (`@omnitron-dev/testing/helpers`) o `assertThrows`
  (`@omnitron-dev/testing/titan`)** al posto di `try/catch + expect.fail`:
  è più leggibile e cattura più informazioni.

## Anti-pattern {#anti-patterns}

- **Attendere con sleep la risoluzione delle Promise.** Usa `flushPromises`, `waitFor` o
  `waitForCondition`.
- **`Application` condivisa tra test** senza un reset adeguato.
  Lo stato DI mutato causa leak tra un test e l'altro.
- **Rete reale nei test unitari.** Usa i mock; riserva la rete reale ai test di
  integrazione / E2E.
- **Test che dipendono dall'ordine di esecuzione.** Vitest parallelizza; un
  test dipendente dall'ordine è un futuro test instabile (flaky).

## Vedi anche {#see-also}

- [Panoramica sui test](./index.md) — la piramide e quando usare cosa
- [Pattern di integrazione](./integration.md) — `createTestModule` e ricette per il database
- [Test cross-runtime](./cross-runtime.md) — Node + Bun + Deno
- [Test dei componenti React](./react.md) — pattern per `TestNetronProvider`
- [common — helper per le Promise](../utilities/common.md#promise-helpers) — i mattoni di base su cui si fonda `testing`
