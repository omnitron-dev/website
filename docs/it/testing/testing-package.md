---
sidebar_position: 2
id: "it/testing/testing-package"
slug: "/it/docs/testing/testing-package"
title: "Pacchetto @omnitron-dev/testing"
description: "Utilità di testing cross-runtime — helper asincroni, adapter di runtime e tipi mock."
locale: "it"
canonicalId: "testing/testing-package"
canonicalSha256: "679bcfcc3f9f0159"
---

# @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

Helper di testing cross-runtime. Lo stesso sorgente di test viene eseguito su
**Vitest** (Node), **`bun:test`** (`bun test` su Bun) e **Deno test**.
Fornisce primitive di mock tipizzate, helper asincroni, rilevamento del runtime
e integrazione specifica per i test con Titan.

Verificato rispetto a `packages/testing/src/`.

## Cosa contiene {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — Helper per Promise, timer ed eventi per i test
- `docker/` — Helper per avviare Postgres / Redis nei test
- `helpers/` — Helper di test generici
- `performance/` — Benchmark e utilità per la latenza
- `runtime/` — Adapter di runtime (Node/Vitest, Bun, Deno)
- `titan/` — Utilità di test specifiche per Titan (Application, override DI)
- `env.ts` — Helper per l'ambiente di test
- `errors.ts` — Helper per il matching degli errori
- `globals.d.ts` — Globali Vitest / Jest (nessun import richiesto)
:::

## Rilevamento del runtime {#runtime-detection}

```typescript
import { RUNTIME, loadRuntimeAdapter } from '@omnitron-dev/testing';

RUNTIME;                        // 'node' | 'bun' | 'deno'

const adapter = await loadRuntimeAdapter();
adapter.test('my test', () => { /* ... */ });
adapter.expect(actual).toBe(expected);
```

Lo stesso percorso di codice di test viene eseguito invariato su Node (tramite Vitest), Bun (tramite
`bun:test`) e Deno (tramite `Deno.test`) per `describe`, `it`, `test`,
`expect`, i quattro hook e le funzionalità principali di mocking `vi` (`fn`, `spyOn`,
`isMockFunction` e i metodi per i timer) — garantito dal test della superficie
degli adapter del pacchetto su tutti e tre i runtime. (Le API avanzate esclusive di Vitest,
come il mocking dei moduli, restano specifiche di Node/Vitest.)

**Avvertenza sui fake timer:** `fakeTimers` funziona su Node/Vitest e Deno
(`FakeTime`), ma su **Bun** `fakeTimers` delega a `timerUtils` e si comporta come
un no-op silenzioso nella `v0.4.45` (verificare con `supportsFakeTimers()` /
`skipIfNoFakeTimers()`). Gli export dalla root del runtime includono inoltre `isNode`, `isBun`,
`isDeno`, `isVitest`, `normalizeGlobalChecks`, `expectAsync`, `sleep`,
`timerUtils`, `setupFakeTimers`, `teardownFakeTimers`, `advanceTimersByTime`,
`clearAllTimers` e i sottopercorsi diretti degli adapter `./runtime/vitest`,
`./runtime/node`, `./runtime/bun` e `./runtime/deno`.

## Funzione mock tipizzata {#typed-mock-function}

```typescript
import type { MockFunction } from '@omnitron-dev/testing';

const fetchMock: MockFunction<typeof fetch> = vi.fn();

fetchMock.mockResolvedValue(new Response('hello'));
await someCode(fetchMock);

expect(fetchMock).toHaveBeenCalledWith('/api/foo');
expect(fetchMock.mock.calls).toHaveLength(1);
expect(fetchMock.mock.lastCall()).toEqual(['/api/foo']);
```

`MockFunction<T>` preserva il tipo di `T`, in modo che `mock.calls[0]` sia la
tupla dei parametri inferita e non `any[]`.

## Helper asincroni — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

Riesportati anche dalla root del pacchetto.

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

Esegue il polling finché un predicato non è vero, oppure solleva un'eccezione allo scadere del timeout:

```typescript
import { waitFor } from '@omnitron-dev/testing';

await waitFor(() => queue.size === 0, {
  timeout: 5_000,
  interval: 50,
  message: 'queue did not drain',
});
```

Valori predefiniti: timeout di 5 s, intervallo di 50 ms, messaggio `'Condition not met'`.
`waitForCondition(fn, timeout, interval)` esegue lo stesso controllo con
argomenti posizionali.

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

Attende contemporaneamente più eventi su un emitter, risolvendo con i relativi
payload nell'ordine richiesto (e ripulendo tutti i timer e i listener rimanenti
tramite `EventListenerTracker` nel blocco `finally` in caso di timeout o errore
di registrazione):

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` e `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy` registra ogni payload per un evento e restituisce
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

Registra i listener e li rimuove tutti in una sola chiamata — la causa più comune
di una suite di test con leak è un listener che nessuno ha scollegato:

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
vale 3 per impostazione predefinita, quindi una chiamata che passa una chiave non riconosciuta viene comunque eseguita tre
volte dando l'impressione di funzionare — questa pagina in precedenza documentava
`{ attempts: 3 }`, che non viene letto affatto.

`onRetry(error, attempt)` viene eseguito tra un tentativo e l'altro ed è l'hook da usare quando
un test instabile deve indicare PERCHÉ ha ritentato invece che limitarsi a segnalare di essere passato.

### `createDeferred()` / `defer()` — una promise risolta dall'esterno {#createdeferred--defer--a-promise-resolved-from-outside}

Due varianti della stessa idea, e la differenza sta in ciò che si ottiene indietro:

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()` restituisce un semplice `Deferred<T>` — `{ promise, resolve, reject }`, nessuna
classe. `createDeferred()` restituisce una `DeferredPromise<T>`, che aggiunge una sola cosa:
il getter `isSettled`.

Questa è l'unica differenza, e vale la pena dirlo chiaramente perché
l'ipotesi più intuitiva è sbagliata. Una seconda chiamata a `resolve` viene ignorata da ENTRAMBE — questa è la
normale semantica delle Promise, non qualcosa aggiunto dalla classe. Ciò che la classe aggiunge
è la possibilità di CHIEDERE se la promise si è stabilizzata senza attenderla con `await`,
di cui un test ha bisogno quando deve asserire che qualcosa NON è ancora avvenuto.

Usa `defer()` a meno che non ti serva rispondere a quella domanda.

Entrambe sono la scelta giusta quando un test deve attendere qualcosa segnalato da una
callback, e la scelta sbagliata quando è sufficiente eseguire il polling di una condizione —
`waitFor` esiste proprio per questo e non lascia una promise in sospeso se l'evento
non arriva mai.

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

Raccoglie le emissioni di un evento finché `condition(events)` non restituisce true, poi
risolve restituendole. `waitForEvents` vista sopra attende un'occorrenza di CIASCUN evento indicato;
questa attende tante occorrenze di UN solo evento quante ne richiede la condizione.

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

Fa avanzare il tempo in modo deterministico invece di usare sleep (`install()`,
`restore()`, `tick(ms)`, `getCurrentTime()`, `getPendingCount()`, `clearAll()`,
`reset()`; nota che `setInterval` viene emulato tramite `setTimeout` ricorsivi).

## Errori — `errors.ts` {#errors--errorsts}

Il pacchetto esporta le proprie classi di errore:

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

`TimeoutError` viene lanciato dagli helper di attesa, timeout ed eventi;
`NotFoundError` viene lanciato da `PerfTimer.measure`; e `RetryError` è una
classe di errore esportata per l'uso da parte dei consumer (`retry()` rilancia direttamente l'ultimo errore
lanciato da `fn` anziché incapsularlo in un `RetryError`).

Per asserire che una chiamata vada in reject, usa `assertRejects` da
`@omnitron-dev/testing/helpers`:

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), NotFoundError);
```

Passa sempre una stringa attesa, una RegExp o un costruttore di errore come secondo
argomento (omettere `expectedError` presenta un bug nella `v0.4.45` per cui l'errore di asserzione
di una promise risolta viene catturato e ignorato).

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

Per test esaustivi delle macchine a stati, `verifyFiniteTraces(model, subject, bounds)`
esplora tracce di azioni limitate rispetto a un `FiniteTraceModel` (`readTraceBounds()`
legge i limiti dall'ambiente) e `recordTraceReceipt(report)` scrive una ricevuta
di traccia verificabile.

## Integrazione specifica per Titan — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

Costruisce un container con i tuoi moduli, provider e mock, e può
creare una `Application` a partire da esso:

```typescript
import { createTestModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

describe('users service', () => {
  let mod: TestModule;

  beforeEach(() => {
    // `modules` expects `IModule` instances (e.g. `new AppModule()`), not bare
    // `@Module` class constructors.
    mod = createTestModule({
      modules: [new AppModule()],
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

`TestModule` espone anche `mock()`, `stub()`,
`override(token).useValue / useClass / useFactory`, `spy()`, `get()`,
`resetMocks()`, `clearMocks()` e `restore()`.

:::warning{title="`TestModule.createApplication()` nella `v0.4.45`"}
`createApplication()` **non** avvia l'applicazione e nella `v0.4.45`
tenta di riassegnare la proprietà `container` di `Application` che ha solo un getter (lanciando
`TypeError: Cannot set property container of #<Application> which has only a getter`
in strict mode ESM). Riserva `createTestModule` ai test a livello di container tramite
`mod.getContainer()` e usa `Application.create({ modules, providers, disableGracefulShutdown: true })`
quando un test necessita dell'intero ciclo di vita di `Application`.
:::

`testModule()` offre la stessa funzionalità con un builder fluente (`withModule`,
`withProvider`, `withMock`, `withConfig`, `withAutoMock`):

```typescript
const mod = testModule()
  .withModule(new AppModule())
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

Un wrapper più sottile per quando vuoi direttamente l'Application (espone anche
`TestApplication.create(rootModule, options?)`, `has()`, `getApplication()`,
`getContainer()`, `addCleanup()`, `spyOn()` e `mock()`):

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

Nota due avvertenze nella `v0.4.45` su `TestApplication`: `bootstrap()` passa
`gracefulShutdown: false` (che `Application` ignora a favore di
`disableGracefulShutdown` / `processHandlers`) e `override()` accede a una mappa
inesistente `container.bindings` (`TypeError`); passa invece gli override tramite
`Application.create({ modules, providers })`.

### Fixture {#fixtures}

`TestSchemas`, `TestConfigs`, `TestRedisConfigs`, `TestModules`,
`TestData` e `TestTiming` sono fixture pronte all'uso per le strutture più
comuni — vedi `packages/testing/src/titan/test-fixtures.ts`.

### Testing del database, mock e harness {#database-testing-mocks-and-harnesses}

`@omnitron-dev/testing/titan` esporta anche helper di livello superiore per database,
mock dei servizi core, suite per il process-manager e ispezione del container DI:

| Area | Export |
| --- | --- |
| **Testing del database** | `DatabaseTestingModule` (`forTest`, `createIsolatedModule`), `DatabaseTestingService`, `DATABASE_TESTING_SERVICE`, `createTestDatabase`, `withTestDatabase`, `createTestDatabaseConfigs`, `cleanupTestDatabaseConfigs`, `getRecommendedTestDatabase`, `isDockerAvailable` |
| **Mock dei servizi** | `createMockLogger`, `createMockConfigService`, `createMockRedisManager`, `createMockRedisClient`, `createMockSchedulerService`, `createMockEventBus` |
| **Fixture Redis** | `createRedisTestFixture`, `cleanupRedisTestFixture`, `waitForRedis`, `createMockRedis`, `resolveTestRedisEndpoint`, `RedisPerformanceTester` |
| **Process manager** | `TestProcessManager`, `createTestProcessManager`, `MockProcessSpawner`, `AdvancedMockProcessSpawner`, `SimpleMockProcessSpawner`, `MockWorker`, `MockNetronClient`, `MockWorkerHandle` |
| **Harness ed assertion DI** | `TestContainer`, `createTestContainer`, `createIsolatedTestContainer`, `TestHarness`, `createTestHarness`, `MockProvider`, `SpyProvider`, `StubProvider`, `assertThrows`, `expectResolution`, `expectRejection`, `expectDependency`, `expectLifecycle` |
| **Utilità DI Nexus e container** | `createNexusTestContainer`, `createNexusTestModule`, `NexusTestModule`, `NexusTestModuleBuilder`, `MockProviderDI`, `createMockProvider`, `createAutoMockProvider`, `CallCountExpectation`, `CallArgumentsExpectation`, `NeverCalledExpectation`, `SnapshotContainer`, `IsolatedContainer`, `createTestProvider`, `createTestFactoryProvider`, `createTestClassProvider`, `createTestToken`, `verifyContainerState`, `cleanupTest`, `createTestSuite`, `registerModuleProviders`, `registerProvider`, `createSimpleTestContainer`, `resolveFromModule`, `hasProvider`, `getModuleTokens`, `MockContainer` |

:::note{title="Collisione di nomi con `@omnitron-dev/testing/async`"}
`@omnitron-dev/testing/titan` riesporta le proprie versioni di Nexus di `waitFor(condition, timeout?, interval?)`
(argomenti posizionali, lancia un semplice `Error`) e `createDeferred()` (un semplice
`{ promise, resolve, reject }` senza `isSettled`), che differiscono da
`waitFor` basato su `WaitOptions` e da `createDeferred` che restituisce `DeferredPromise`
esportati da `@omnitron-dev/testing` e `@omnitron-dev/testing/async`.
:::

Vedi [Pattern di integrazione](./integration.md#database-integration) per esempi concreti di
`DatabaseTestingModule.forTest` e `withTestDatabase`.

## Helper Docker — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

Usa gli helper per il database e Redis quando un test di integrazione richiede un servizio reale. Ogni factory restituisce un `DockerContainer` con le porte assegnate e un metodo `cleanup()`.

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

Con `port: 'auto'`, leggi la porta di loopback assegnata da `container.ports.get(6379)`. I probe di readiness per PostgreSQL e MySQL usano TCP in modo che un socket temporaneo di inizializzazione non possa segnalare il database come pronto. Un `waitFor` personalizzato che specifica sia `port` che `healthcheck` attende entrambe le condizioni.

Scegli nomi distinti per i test paralleli. Una collisione di nomi fallisce prima che l'helper possa toccare il container esistente. La pulizia agisce sull'ID Docker creato dal manager. Puoi collegare i test a una rete esistente tramite il nome; la rete rimane gestita dal suo proprietario.

Nel repository Omnitron, `pnpm test:ci` avvia un progetto Compose dedicato, esegue la suite del workspace e rimuove le risorse di test di quel progetto. Un fallimento durante l'avvio, l'esecuzione della suite o il teardown restituisce un codice di uscita diverso da zero. Quando esegui due suite sullo stesso host, assegna porte di test diverse come descritto nel file Compose principale.

`RedisTestManager` costruisce anche topologie multi-nodo —
`createRedisCluster()`, `createRedisSentinel()` e gli helper con ciclo di vita gestito
`withRedis`, `withRedisCluster`, `withRedisSentinel` — mentre
`DatabaseTestManager` fornisce inoltre `createMySQLContainer`,
`createMariaDBContainer`, `withPostgres` e `withMySQL`, e
`DockerTestManager` (`withContainer`, ecc.) è il driver di livello inferiore che condividono.

Per i comandi del container, passa un array per preservare gli argomenti letterali, incluse
le stringhe vuote: `command: ['redis-server', '--save', '']`. Una stringa viene eseguita
intenzionalmente tramite `sh -c`; non interpolare mai valori non attendibili in quella forma. Gli avvii di Docker
vengono eseguiti in modo asincrono, così un nodo non può bloccare i controlli di readiness di un altro nodo.
Se la creazione del cluster fallisce, l'helper attende ogni tentativo di creazione,
ripulisce tutti i nodi restituiti e rimuove la propria rete. Gli errori di avvio e di pulizia
rimangono visibili insieme.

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

In questo contesto, un percentile su esecuzioni ripetute è la metrica più utile: una singola
misurazione del tempo di esecuzione confrontata con una soglia fissa in millisecondi
misura la macchina tanto quanto il codice. `MemoryLeakDetector` (`measure()`,
`hasLeak(threshold?)`, `getTrend()`, `reset()`) tiene traccia della crescita dell'heap tra le
iterazioni (esegui Node con `--expose-gc` per rilevazioni accurate).

## Helper per l'ambiente — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

Gli endpoint condivisi per lo stack di test. Le porte differiscono intenzionalmente da
quelle predefinite in modo che un'esecuzione di test non possa raggiungere l'istanza Redis o
Postgres locale dello sviluppatore:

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

Ogni valore può essere sovrascritto tramite la corrispondente variabile d'ambiente
(`TEST_REDIS_HOST`, `TEST_REDIS_PORT`, `TEST_POSTGRES_HOST`,
`TEST_POSTGRES_PORT`, `TEST_POSTGRES_USER`, `TEST_POSTGRES_PASSWORD`,
`TEST_POSTGRES_DB` — ciascuna esportata anche come costante da
`@omnitron-dev/testing/env`).

Nei test sul database usa la variabile condivisa `TEST_POSTGRES_URL` invece di ripetere una
porta fissa. Un valore esplicito di `TEST_POSTGRES_URL` ha la precedenza; la variabile CI esistente
`TEST_DATABASE_URL` continua a essere accettata dal resolver condiviso.
`testPostgresUrl(name)` modifica solo il nome del database e preserva il server selezionato,
le credenziali e le opzioni di query. I probe di integrazione PostgreSQL di Omnitron
fanno fallire la CI quando quel servizio di test non è disponibile. Le esecuzioni locali segnalano le suite interessate
come saltate e spiegano come avviare l'infrastruttura di test.

I test del workspace usano la modalità ambiente strict di Turbo. Le impostazioni dichiarate `TEST_*`,
`OMNITRON_TEST_*`, `OMNITRON_HOME` e `USE_MOCK_REDIS` raggiungono i processi
di test e ne influenzano le chiavi di cache. Le impostazioni di connessione Docker e le directory
temporanee vengono propagate esplicitamente. Una porta di test personalizzata seleziona quindi lo stesso
endpoint sia in un test diretto del pacchetto sia nel comando completo del workspace.

## Configurazione di base di Vitest {#vitest-configuration-baseline}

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
> `global.vi`. Le suite che invocano `loadRuntimeAdapter()` devono abilitare
> `globals: true` nella configurazione di Vitest (oppure usare importazioni esplicite di Vitest nelle
> suite esclusivamente Node).

Quando i test abilitano i global, dichiara `"types": ["node", "vitest/globals"]` nella
loro configurazione TypeScript. La risoluzione dei pacchetti supporta sia layout di dipendenze hoisted che
isolati; un'inclusione esplicita di `node_modules/vitest/globals.d.ts`
presuppone uno solo dei layout. Omnitron condivide queste opzioni tramite
`tsconfig.vitest.json`. Mantieni il `tsBuildInfoFile` dei test separato dalla cache di
build in modo che i controlli incrementali non possano riutilizzare diagnostiche provenienti da un insieme di file diverso.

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
  più moduli: collega la DI reale ed esegue una pulizia completa tramite `cleanup()`.
- **Applica gli override ai confini**, non nel mezzo. Sovrascrivi il
  mailer (confine esterno), non un servizio interno.
- **Scegli l'helper di database giusto:** `createTestDatabase({ forceSqlite: true })`
  o `withTestDatabase` per test SQLite rapidi; `DatabaseTestingModule.forTest`
  su `TEST_POSTGRES_URL` o `DatabaseTestManager.createPostgresContainer`
  quando il comportamento dipende dalla semantica reale di Postgres (RLS, advisory lock, jsonb).
- **`waitForEvents` / `createEventSpy`** per le asserzioni sugli eventi; evita `setTimeout`.
- **Usa `assertRejects` (`@omnitron-dev/testing/helpers`) o `assertThrows`
  (`@omnitron-dev/testing/titan`)** al posto di `try/catch + expect.fail`:
  è più leggibile e cattura maggiori informazioni.

## Anti-pattern {#anti-patterns}

- **Attendere con uno sleep la risoluzione delle promise.** Usa `flushPromises`, `waitFor` o
  `waitForCondition`.
- **`Application` condivisa tra i test** senza un reset adeguato.
  Lo stato mutato della DI causa interferenze.
- **Rete reale negli unit test.** Usa i mock; riserva la rete reale ai test di
  integrazione ed E2E.
- **Test che dipendono dall'ordine di esecuzione.** Vitest parallelizza; un
  test dipendente dall'ordine è un futuro test instabile (flake).

## Vedi anche {#see-also}

- [Panoramica sui test](./index.md) — la piramide dei test e quando usare ciascuno strumento
- [Pattern di integrazione](./integration.md) — `createTestModule` e ricette per i database
- [Test cross-runtime](./cross-runtime.md) — Node + Bun + Deno
- [Test dei componenti React](./react.md) — pattern con `TestNetronProvider`
- [common — helper per le promise](../utilities/common.md#promise-helpers) — i mattoni su cui si basa `testing`
