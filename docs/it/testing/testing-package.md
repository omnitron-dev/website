---
sidebar_position: 2
id: "it/testing/testing-package"
slug: "/it/docs/testing/testing-package"
title: "Pacchetto @omnitron-dev/testing"
description: "Utilità di test cross-runtime — helper asincroni, adapter di runtime e tipi per i mock."
locale: "it"
canonicalId: "testing/testing-package"
canonicalSha256: "bc20335163ff29cf"
---

# @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

Helper per il testing cross-runtime. Lo stesso codice di test viene eseguito su
**Vitest** (Node + Bun) e **Deno test**. Fornisce primitive tipizzate per i mock,
helper asincroni, rilevamento del runtime e codice di raccordo specifico per
Titan.

Verificato rispetto a `packages/testing/src/`.

## Cosa contiene {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — Helper per Promise, timer ed eventi nei test
- `docker/` — Helper per avviare Postgres / Redis nei test
- `helpers/` — Helper di test generici
- `performance/` — Benchmark e utilità per la latenza
- `runtime/` — Adapter di runtime (vitest / jest / bun / deno)
- `titan/` — Utilità di test specifiche per Titan (Application, override della DI)
- `env.ts` — Helper per l'ambiente di test
- `errors.ts` — Helper per il matching degli errori
- `globals.d.ts` — Globali di Vitest / Jest (nessun import richiesto)
:::

## Rilevamento del runtime {#runtime-detection}

```typescript
import { RUNTIME, loadRuntimeAdapter } from '@omnitron-dev/testing';

RUNTIME;                        // 'node' | 'bun' | 'deno'

const adapter = await loadRuntimeAdapter();
adapter.test('my test', () => { /* ... */ });
adapter.expect(actual).toBe(expected);
```

Lo stesso percorso di codice di test viene eseguito invariato su Node + Bun (tramite Vitest) e
su Deno (tramite il `Deno.test` nativo di Deno) per `describe`, `it`, `test`,
`expect`, i quattro hook e `fakeTimers` — un test di superficie nel
pacchetto fallisce se i tre adapter divergono.

**Il mocking fa eccezione**: è `vi` su Node e Bun, `mockFn` su
Deno. Se il test utilizza dei mock, quella parte non è portabile così com'è.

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

`MockFunction<T>` preserva il tipo di `T`, quindi `mock.calls[0]` è la
tupla di parametri inferita e non `any[]`.

## Helper asincroni — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

Riesportati anche dalla root del pacchetto.

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

Esegue il polling finché un predicato non è vero, oppure lancia un'eccezione allo scadere del tempo:

```typescript
import { waitFor } from '@omnitron-dev/testing';

await waitFor(() => queue.size === 0, {
  timeout: 5_000,
  interval: 50,
  message: 'queue did not drain',
});
```

Valori predefiniti: timeout di 5 s, intervallo di 50 ms, messaggio `'Condition not met'`.
`waitForCondition(fn, timeout, interval)` esegue la stessa verifica con
argomenti posizionali.

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

Attende contemporaneamente più eventi su un emitter, risolvendo con i rispettivi
payload nell'ordine richiesto:

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` e `EventCollector` {#createeventspytarget-event-and-eventcollector}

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

Registra i listener e li rimuove tutti con una sola chiamata — la causa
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

### `withTimeout(promise, ms)` / `retry(fn, options?)` / `delay(ms)` / `nextTick()` {#withtimeoutpromise-ms--retryfn-options--delayms--nexttick}

```typescript
const result = await withTimeout(longRunning(), 3_000);  // throws TimeoutError
const value = await retry(() => flakyCall(), { retries: 3, delay: 100, backoff: 2 });
```

`RetryOptions` è `{ retries?, delay?, backoff?, onRetry? }`. `retries`
ha valore predefinito 3, quindi una chiamata che passa una chiave non riconosciuta viene comunque eseguita tre
volte e sembra aver funzionato — questa pagina documentava in precedenza
`{ attempts: 3 }`, che non viene letto affatto.

`onRetry(error, attempt)` viene invocato tra un tentativo e l'altro ed è l'hook da usare quando
un test instabile deve segnalare PERCHÉ ha riprovato invece di limitarsi a indicare che è passato.

### `createDeferred()` / `defer()` — una promise risolta dall'esterno {#createdeferred--defer--a-promise-resolved-from-outside}

Due forme della stessa idea, e la differenza sta in ciò che si ottiene in risposta:

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()` restituisce un semplice `Deferred<T>` — `{ promise, resolve, reject }`, nessuna
classe. `createDeferred()` restituisce una `DeferredPromise<T>`, che aggiunge una sola cosa:
il getter `isSettled`.

Questa è l'intera differenza, e vale la pena chiarirlo esplicitamente perché
l'ipotesi più ovvia è sbagliata. Una seconda chiamata a `resolve` viene ignorata da ENTRAMBI — è la
normale semantica delle Promise, non qualcosa aggiunto dalla classe. Ciò che la classe aggiunge
è la possibilità di CHIEDERE se la promise si è stabilizzata senza attenderla,
operazione necessaria in un test quando deve asserire che qualcosa NON è ancora accaduto.

Usa `defer()` a meno che tu non abbia bisogno di rispondere a quella domanda.

Entrambi sono la risposta giusta quando un test deve attendere qualcosa segnalato da una
callback, e la risposta sbagliata quando una condizione può semplicemente essere verificata tramite polling —
`waitFor` esiste proprio per questo e non lascia una promise in sospeso se l'evento
non arriva mai.

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

Raccoglie le emissioni di un singolo evento finché `condition(events)` non restituisce true, quindi
risolve con esse. `waitForEvents` qui sopra attende una occorrenza per CIASCUNO degli eventi indicati;
questa funzione invece attende tante occorrenze di UN SOLO evento quante ne richiede la condizione.

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

Fa avanzare il tempo in modo deterministico invece di ricorrere a sleep.

## Errori — `errors.ts` {#errors--errorsts}

Il pacchetto esporta i propri tipi di errore, lanciati dagli helper precedenti:

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

Per asserire che una chiamata rifiuti, usa `assertRejects` da
`@omnitron-dev/testing/helpers`:

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), NotFoundError);
```

Accetta una stringa, una RegExp o un costruttore di errore.

## Helper generici — `@omnitron-dev/testing/helpers` {#generic-helpers--omnitron-devtestinghelpers}

```typescript
import { createTempDir, cleanupTempDir, suppressConsole, withFixture } from '@omnitron-dev/testing/helpers';

const dir = await createTempDir();
afterEach(() => cleanupTempDir(dir));

const restore = suppressConsole();   // silence console.* for one test
restore();

await withFixture(myFixture, async (instance) => { /* … */ });
```

## Raccordo specifico per Titan — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

Costruisce un container con i tuoi moduli, provider e mock, e può
creare una `Application` a partire da esso:

```typescript
import { createTestModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

describe('users service', () => {
  let mod: TestModule;

  beforeEach(() => {
    mod = createTestModule({
      modules: [AppModule],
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

`resetMocks()`, `clearMocks()` e `restore()` gestiscono lo stato dei mock tra
un test e l'altro; `createApplication()` restituisce una `Application` avviata quando il
test richiede il ciclo di vita completo.

`testModule()` è la stessa cosa con un builder fluido:

```typescript
const mod = testModule()
  .withModule(AppModule)
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

Un wrapper più snello quando vuoi direttamente l'Application:

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

### Fixture {#fixtures}

`TestSchemas`, `TestConfigs`, `TestRedisConfigs`, `TestModules`,
`TestData` e `TestTiming` sono fixture pronte all'uso per le strutture più
comuni — consulta `packages/testing/src/titan/test-fixtures.ts`.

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

Con `port: 'auto'`, leggi la porta di loopback assegnata da `container.ports.get(6379)`. I probe di readiness per PostgreSQL e MySQL usano TCP, in modo che un socket temporaneo di inizializzazione non possa contrassegnare il database come pronto. Un `waitFor` personalizzato che specifica sia `port` che `healthcheck` attende entrambe le condizioni.

Scegli nomi distinti per i test paralleli. Una collisione di nomi fallisce prima che l'helper possa toccare il container esistente. La pulizia fa riferimento all'ID Docker creato dal manager. Puoi collegare i test a una rete esistente specificandola per nome. La rete rimane di proprietà del suo creatore.

Nel repository Omnitron, `pnpm test:ci` avvia un progetto Compose dedicato, esegue la suite del workspace e rimuove le risorse di test di quel progetto. Un avvio, una suite o un teardown falliti restituiscono un codice di uscita diverso da zero. Quando si eseguono due suite sullo stesso host, assegna porte di test diverse come descritto nel file Compose principale.

`RedisTestManager` costruisce inoltre topologie multi-nodo —
`createRedisCluster()` e `createRedisSentinel()` — mentre
`DockerTestManager` è il driver di livello inferiore utilizzato dagli altri due.

Per i comandi dei container, passa un array per preservare gli argomenti letterali, incluse
le stringhe vuote: `command: ['redis-server', '--save', '']`. Una stringa viene volutamente
eseguita tramite `sh -c`; non interpolare mai valori non attendibili in quella forma. Gli avvii Docker
avvengono in modo asincrono, così che un nodo non possa bloccare i controlli di readiness
di un altro nodo. Se la creazione del cluster fallisce, l'helper attende ogni tentativo di creazione avviato,
pulisce tutti i nodi restituiti e rimuove la propria rete. Gli errori di avvio e di pulizia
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

Un percentile su esecuzioni ripetute è la metrica utile in questo contesto: una singola
misurazione del tempo reale confrontata con una soglia fissa in millisecondi
misura la macchina tanto quanto il codice.

## Helper per l'ambiente — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

Gli endpoint condivisi per lo stack di test. Le porte differiscono intenzionalmente da
quelle predefinite, in modo che un'esecuzione di test non possa raggiungere l'istanza Redis o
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

Ogni valore è sovrascrivibile tramite la variabile d'ambiente corrispondente
(`TEST_REDIS_HOST`, `TEST_REDIS_PORT`, `TEST_POSTGRES_*`).

Usa la variabile condivisa `TEST_POSTGRES_URL` nei test del database invece di ripetere una
porta fissa. Una `TEST_POSTGRES_URL` esplicita ha la precedenza; la variabile CI esistente
`TEST_DATABASE_URL` continua a essere accettata dal resolver condiviso.
`testPostgresUrl(name)` modifica soltanto il nome del database e preserva il server
selezionato, le credenziali e le opzioni della query. I probe di integrazione PostgreSQL di Omnitron
fanno fallire la CI quando quel servizio di test non è disponibile. Le esecuzioni locali segnalano le suite
interessate come saltate e spiegano come avviare l'infrastruttura di test.

I test del workspace usano la modalità ambiente rigorosa di Turbo. Le impostazioni `TEST_*`,
`OMNITRON_TEST_*`, `OMNITRON_HOME` e `USE_MOCK_REDIS` dichiarate raggiungono i processi
di test e ne influenzano le chiavi di cache. Le impostazioni di connessione Docker e le directory
temporanee vengono propagate esplicitamente. Una porta di test personalizzata seleziona quindi lo
stesso endpoint sia in un test diretto del pacchetto sia nel comando completo del workspace.

## Configurazione base di Vitest {#vitest-configuration-baseline}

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
    globals:       false,             // explicit imports
  },
});
```

Quando i test abilitano le variabili globali, dichiara `"types": ["node", "vitest/globals"]` nella
rispettiva configurazione TypeScript. La risoluzione dei pacchetti supporta sia layout delle dipendenze
hoisted che isolated; un'inclusione esplicita di `node_modules/vitest/globals.d.ts`
presuppone un solo layout. Omnitron condivide queste opzioni tramite
`tsconfig.vitest.json`. Mantieni il `tsBuildInfoFile` dei test separato dalla cache di
build, così che i controlli incrementali non possano riutilizzare la diagnostica proveniente da un insieme di file diverso.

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

Stesso codice sorgente, tre runtime, asserzioni identiche.

## Best practice {#best-practices}

- **Usa `createTestApp`** per qualsiasi test che coinvolga più
  moduli — gestisce correttamente il ciclo di vita.
- **Esegui gli override ai confini**, non al centro. Sovrascrivi il
  mailer (confine esterno), non un servizio interno.
- **`database: 'memory'`** per test unitari sui moduli;
  `'rollback'` quando il comportamento dipende dalla semantica reale di Postgres
  (RLS, advisory lock, query jsonb).
- **`waitForEvent`** per le asserzioni asincrone; evita `setTimeout`.
- **Usa `expectThrowsAsync`** invece di `try/catch + expect.fail` —
  è più leggibile e cattura più informazioni.

## Anti-pattern {#anti-patterns}

- **Attendere con uno sleep che le promise si risolvano.** Usa `flushPromises` o
  `eventually`.
- **`Application` condivisa tra test** senza un reset adeguato.
  Lo stato DI mutato genera leak.
- **Rete reale nei test unitari.** Usa i mock; riserva la rete reale ai
  test di integrazione / E2E.
- **Test dipendenti dall'ordine.** Vitest esegue in parallelo; un
  test dipendente dall'ordine è un futuro test instabile.

## Vedi anche {#see-also}

- [Panoramica sul testing](./index.md) — la piramide e quando usare cosa
- [Pattern di integrazione](./integration.md) — ricette per `Application.create`
- [Testing cross-runtime](./cross-runtime.md) — Node + Bun + Deno
- [Testing dei componenti React](./react.md) — pattern con `TestNetronProvider`
- [common — helper per le promise](../utilities/common.md#promise-helpers) — i mattoni su cui si basa `testing`
