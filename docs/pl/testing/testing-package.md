---
sidebar_position: 2
id: "pl/testing/testing-package"
slug: "/pl/docs/testing/testing-package"
title: "Pakiet @omnitron-dev/testing"
description: "Międzyśrodowiskowe narzędzia testowe — helpery asynchroniczne, adaptery środowisk uruchomieniowych i typy mocków."
locale: "pl"
canonicalId: "testing/testing-package"
canonicalSha256: "56cfaefa4a026bd2"
---

# @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

Międzyśrodowiskowe helpery testowe. Ten sam kod źródłowy testów uruchamia się w
**Vitest** (Node), **`bun:test`** (`bun test` w Bunie) oraz **Deno test**.
Pakiet dostarcza typowane prymitywy mocków, helpery asynchroniczne, wykrywanie
środowiska uruchomieniowego oraz warstwę integracyjną dla Titan.

Zweryfikowano względem `packages/testing/src/`.

## Zawartość pakietu {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — Helpery dla Promise, timerów i zdarzeń w testach
- `docker/` — Helpery do uruchamiania Postgres / Redis w testach
- `helpers/` — Ogólne helpery testowe
- `performance/` — Narzędzia do benchmarków i pomiaru opóźnień
- `runtime/` — Adaptery środowisk uruchomieniowych (Node/Vitest, Bun, Deno)
- `titan/` — Narzędzia testowe specyficzne dla Titan (Application, nadpisania DI)
- `env.ts` — Helpery środowiska testowego
- `errors.ts` — Helpery do dopasowywania błędów
- `globals.d.ts` — Globalia Vitest / Jest (bez importu)
:::

## Wykrywanie środowiska uruchomieniowego {#runtime-detection}

```typescript
import { RUNTIME, loadRuntimeAdapter } from '@omnitron-dev/testing';

RUNTIME;                        // 'node' | 'bun' | 'deno'

const adapter = await loadRuntimeAdapter();
adapter.test('my test', () => { /* ... */ });
adapter.expect(actual).toBe(expected);
```

Ta sama ścieżka kodu testowego działa bez zmian w Node (przez Vitest), Bunie
(przez `bun:test`) i Deno (przez `Deno.test`) w zakresie `describe`, `it`, `test`,
`expect`, czterech hooków oraz podstawowego mockowania `vi` (`fn`, `spyOn`,
`isMockFunction` i metod timerów) — co jest egzekwowane przez test powierzchni
adapterów pakietu we wszystkich trzech środowiskach uruchomieniowych.
(Zaawansowane interfejsy API dostępne wyłącznie w Vitest, takie jak mockowanie
modułów, pozostają specyficzne dla Node/Vitest.)

**Zastrzeżenie dotyczące fałszywych timerów:** `fakeTimers` działa w Node/Vitest
oraz Deno (`FakeTime`), ale w środowisku **Bun** `fakeTimers` deleguje do
`timerUtils` i w wersji `v0.4.43` zachowuje się jako cichy no-op (sprawdź
`supportsFakeTimers()` / `skipIfNoFakeTimers()`). Główne eksporty środowiska
uruchomieniowego obejmują również `isNode`, `isBun`, `isDeno`, `isVitest`,
`normalizeGlobalChecks`, `expectAsync`, `sleep`, `timerUtils`, `setupFakeTimers`,
`teardownFakeTimers`, `advanceTimersByTime`, `clearAllTimers`, a także
bezpośrednie podścieżki adapterów `./runtime/vitest`, `./runtime/node`,
`./runtime/bun` i `./runtime/deno`.

## Typowana funkcja mockująca {#typed-mock-function}

```typescript
import type { MockFunction } from '@omnitron-dev/testing';

const fetchMock: MockFunction<typeof fetch> = vi.fn();

fetchMock.mockResolvedValue(new Response('hello'));
await someCode(fetchMock);

expect(fetchMock).toHaveBeenCalledWith('/api/foo');
expect(fetchMock.mock.calls).toHaveLength(1);
expect(fetchMock.mock.lastCall()).toEqual(['/api/foo']);
```

`MockFunction<T>` zachowuje typ `T`, dzięki czemu `mock.calls[0]` jest
wywnioskowaną krotką parametrów, a nie `any[]`.

## Helpery asynchroniczne — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

Reeksportowane również z głównego punktu wejścia pakietu.

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

Odpytuje do momentu, aż predykat zwróci prawdę, albo rzuca wyjątek po upływie limitu czasu:

```typescript
import { waitFor } from '@omnitron-dev/testing';

await waitFor(() => queue.size === 0, {
  timeout: 5_000,
  interval: 50,
  message: 'queue did not drain',
});
```

Wartości domyślne: limit czasu 5 s, interwał 50 ms, komunikat `'Condition not met'`.
`waitForCondition(fn, timeout, interval)` wykonuje to samo sprawdzenie
z argumentami pozycyjnymi.

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

Oczekuje jednocześnie na kilka zdarzeń na emiterze, rozwiązując Promise
ich ładunkami w żądanej kolejności:

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` i `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy` rejestruje każdy ładunek dla jednego zdarzenia i zwraca
`{ events, clear }`. `EventCollector` robi to samo dla wielu zdarzeń
oraz dodaje asercje:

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

Rejestruje listenery i usuwa je wszystkie jednym wywołaniem — najczęstszą
przyczyną wycieków w zestawie testów jest listener, którego nikt nie odłączył:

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

`RetryOptions` ma postać `{ retries?, delay?, backoff?, onRetry? }`. Parametr `retries`
ma wartość domyślną 3, więc wywołanie przekazujące nierozpoznany klucz i tak wykona
się trzy razy i sprawi wrażenie działającego — ta strona dokumentowała wcześniej
`{ attempts: 3 }`, co w ogóle nie jest odczytywane.

`onRetry(error, attempt)` wywołuje się między próbami — to hook, którego warto użyć,
gdy niestabilny test musi zakomunikować, DLACZEGO ponowił próbę, zamiast informować jedynie, że przeszedł.

### `createDeferred()` / `defer()` — Promise rozwiązywany z zewnątrz {#createdeferred--defer--a-promise-resolved-from-outside}

Dwa warianty tej samej koncepcji, a różnica polega na tym, co otrzymujesz z powrotem:

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()` zwraca zwykły obiekt `Deferred<T>` — `{ promise, resolve, reject }`, bez
klasy. `createDeferred()` zwraca `DeferredPromise<T>`, który dodaje jedną rzecz:
getter `isSettled`.

To cała różnica i warto ją jasno podkreślić, ponieważ oczywiste przypuszczenie jest
błędne. Drugie wywołanie `resolve` jest ignorowane przez OBA rozwiązania — to
standardowa semantyka Promise, a nie coś dodanego przez klasę. To, co dodaje klasa,
to możliwość SPRAWDZENIA, czy Promise został już rozstrzygnięty, bez oczekiwania na
niego, czego test potrzebuje, gdy musi sprawdzić, że coś JESZCZE się nie wydarzyło.

Używaj `defer()`, chyba że potrzebujesz odpowiedzi na to pytanie.

Każde z nich jest właściwym wyborem, gdy test musi poczekać na coś sygnalizowanego
przez callback, a niewłaściwym wtedy, gdy warunek można po prostu odpytywać — do tego
służy `waitFor`, który nie zostawia zawieszonego Promise, jeśli zdarzenie nigdy nie nadejdzie.

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

Zbiera emisje jednego zdarzenia do momentu, aż `condition(events)` zwróci true,
a następnie rozwiązuje Promise zebranymi zdarzeniami. Opisany wyżej `waitForEvents`
czeka na po jednym z KAŻDEGO wymienionego zdarzenia; ta funkcja czeka na tyle
wystąpień JEDNEGO zdarzenia, ile wymaga warunek.

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

Przesuwaj czas do przodu w sposób deterministyczny zamiast używać uśpienia (`install()`,
`restore()`, `tick(ms)`, `getCurrentTime()`, `getPendingCount()`, `clearAll()`,
`reset()`; pamiętaj, że `setInterval` jest emulowane przez rekurencyjny `setTimeout`).

## Błędy — `errors.ts` {#errors--errorsts}

Pakiet eksportuje własne klasy błędów:

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

`TimeoutError` jest rzucany przez helpery oczekiwania, limitu czasu i zdarzeń;
`NotFoundError` jest rzucany przez `PerfTimer.measure`; natomiast `RetryError` to
eksportowana klasa błędu do użytku przez konsumentów (`retry()` rzuca ponownie surowy
ostatni błąd zgłoszony przez `fn`, zamiast opakowywać go w `RetryError`).

Aby sprawdzić za pomocą asercji, że wywołanie odrzuca Promise, użyj `assertRejects` z
`@omnitron-dev/testing/helpers`:

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), NotFoundError);
```

Zawsze przekazuj oczekiwany ciąg znaków, RegExp lub konstruktor błędu jako drugi
argument (pominięcie `expectedError` ma w wersji `v0.4.43` błąd, w wyniku którego
błąd asercji rozwiązanego Promise jest przechwytywany i połykany).

## Ogólne helpery — `@omnitron-dev/testing/helpers` {#generic-helpers--omnitron-devtestinghelpers}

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

Do wyczerpujących testów automatów stanowych funkcja `verifyFiniteTraces(model, subject, bounds)`
eksploruje ograniczone ślady akcji względem `FiniteTraceModel` (`readTraceBounds()`
odczytuje ograniczenia ze środowiska), a `recordTraceReceipt(report)` zapisuje
weryfikowalne potwierdzenie śladu.

## Narzędzia integracyjne dla Titan — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

Tworzy kontener z Twoimi modułami, providerami i mockami oraz może
utworzyć z niego instancję `Application`:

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

`TestModule` udostępnia również metody `mock()`, `stub()`,
`override(token).useValue / useClass / useFactory`, `spy()`, `get()`,
`resetMocks()`, `clearMocks()` oraz `restore()`.

:::warning{title="`TestModule.createApplication()` w `v0.4.43`"}
`createApplication()` **nie** uruchamia aplikacji, a w wersji `v0.4.43` próbuje
ponownie przypisać właściwość `container` klasy `Application`, która posiada
wyłącznie getter (rzucając
`TypeError: Cannot set property container of #<Application> which has only a getter`
w trybie ścisłym ESM). Zostaw `createTestModule` do testów na poziomie kontenera
przez `mod.getContainer()`, a gdy test wymaga pełnego cyklu życia `Application`,
użyj `Application.create({ modules, providers, disableGracefulShutdown: true })`.
:::

`testModule()` to to samo narzędzie z interfejsem typu fluent builder (`withModule`,
`withProvider`, `withMock`, `withConfig`, `withAutoMock`):

```typescript
const mod = testModule()
  .withModule(new AppModule())
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

Lżejszy wrapper na wypadek, gdy potrzebujesz samej instancji Application (udostępnia także
`TestApplication.create(rootModule, options?)`, `has()`, `getApplication()`,
`getContainer()`, `addCleanup()`, `spyOn()` oraz `mock()`):

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

Zwróć uwagę na dwa zastrzeżenia dotyczące `TestApplication` w wersji `v0.4.43`:
`bootstrap()` przekazuje `gracefulShutdown: false` (co `Application` ignoruje na rzecz
`disableGracefulShutdown` / `processHandlers`), a `override()` odwołuje się do
nieistniejącej mapy `container.bindings` (`TypeError`); zamiast tego przekazuj nadpisania
przez `Application.create({ modules, providers })`.

### Fikstury {#fixtures}

`TestSchemas`, `TestConfigs`, `TestRedisConfigs`, `TestModules`,
`TestData` i `TestTiming` to gotowe fikstury dla typowych
struktur — zobacz `packages/testing/src/titan/test-fixtures.ts`.

### Testowanie baz danych, mocki i środowiska testowe {#database-testing-mocks-and-harnesses}

`@omnitron-dev/testing/titan` eksportuje również helpery wyższego poziomu dla baz danych,
mocków podstawowych usług, zestawów dla menedżera procesów oraz inspekcji kontenera DI:

| Obszar | Eksporty |
| --- | --- |
| **Testowanie baz danych** | `DatabaseTestingModule` (`forTest`, `createIsolatedModule`), `DatabaseTestingService`, `DATABASE_TESTING_SERVICE`, `createTestDatabase`, `withTestDatabase`, `createTestDatabaseConfigs`, `cleanupTestDatabaseConfigs`, `getRecommendedTestDatabase`, `isDockerAvailable` |
| **Mocki usług** | `createMockLogger`, `createMockConfigService`, `createMockRedisManager`, `createMockRedisClient`, `createMockSchedulerService`, `createMockEventBus` |
| **Fikstury Redis** | `createRedisTestFixture`, `cleanupRedisTestFixture`, `waitForRedis`, `createMockRedis`, `resolveTestRedisEndpoint`, `RedisPerformanceTester` |
| **Menedżer procesów** | `TestProcessManager`, `createTestProcessManager`, `MockProcessSpawner`, `AdvancedMockProcessSpawner`, `SimpleMockProcessSpawner`, `MockWorker`, `MockNetronClient`, `MockWorkerHandle` |
| **Środowiska DI i asercje** | `TestContainer`, `createTestContainer`, `createIsolatedTestContainer`, `TestHarness`, `createTestHarness`, `MockProvider`, `SpyProvider`, `StubProvider`, `assertThrows`, `expectResolution`, `expectRejection`, `expectDependency`, `expectLifecycle` |
| **Nexus DI i narzędzia kontenera** | `createNexusTestContainer`, `createNexusTestModule`, `NexusTestModule`, `NexusTestModuleBuilder`, `MockProviderDI`, `createMockProvider`, `createAutoMockProvider`, `CallCountExpectation`, `CallArgumentsExpectation`, `NeverCalledExpectation`, `SnapshotContainer`, `IsolatedContainer`, `createTestProvider`, `createTestFactoryProvider`, `createTestClassProvider`, `createTestToken`, `verifyContainerState`, `cleanupTest`, `createTestSuite`, `registerModuleProviders`, `registerProvider`, `createSimpleTestContainer`, `resolveFromModule`, `hasProvider`, `getModuleTokens`, `MockContainer` |

:::note{title="Kolizja nazw z `@omnitron-dev/testing/async`"}
`@omnitron-dev/testing/titan` reeksportuje własne funkcje Nexus: `waitFor(condition, timeout?, interval?)`
(argumenty pozycyjne, rzuca zwykły `Error`) oraz `createDeferred()` (zwykłe
`{ promise, resolve, reject }` bez `isSettled`), które różnią się od opartej na
`WaitOptions` funkcji `waitFor` i zwracającej `DeferredPromise` funkcji `createDeferred`
eksportowanych z `@omnitron-dev/testing` i `@omnitron-dev/testing/async`.
:::

Zobacz [Wzorce integracji](./integration.md#database-integration), aby znaleźć konkretne
przykłady użycia `DatabaseTestingModule.forTest` i `withTestDatabase`.

## Helpery Docker — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

Użyj helperów bazy danych i Redis, gdy test integracyjny wymaga prawdziwej usługi. Każda fabryka zwraca `DockerContainer` z przypisanymi portami i metodą `cleanup()`.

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

Przy `port: 'auto'` odczytaj przypisany port loopback z `container.ports.get(6379)`. Sondy gotowości PostgreSQL i MySQL używają protokołu TCP, dzięki czemu tymczasowe gniazdo inicjalizacji nie może oznaczyć bazy danych jako gotowej. Niestandardowe `waitFor`, które określa zarówno `port`, jak i `healthcheck`, czeka na spełnienie obu warunków.

Wybieraj unikalne nazwy dla testów równoległych. Kolizja nazw kończy się błędem, zanim helper zdąży dotknąć istniejącego kontenera. Sprzątanie odwołuje się do identyfikatora Docker utworzonego przez menedżera. Możesz podłączyć testy do istniejącej sieci po jej nazwie. Sieć pozostaje przy swoim właścicielu.

W repozytorium Omnitron polecenie `pnpm test:ci` uruchamia dedykowany projekt Compose, wykonuje zestaw testów obszaru roboczego i usuwa zasoby testowe tego projektu. Nieudane uruchomienie, zestaw testów lub sprzątanie zwraca niezerowy kod wyjścia. Uruchamiając dwa zestawy testów na tym samym hoście, przypisz różne porty testowe zgodnie z opisem w głównym pliku Compose.

`RedisTestManager` buduje także topologie wielowęzłowe —
`createRedisCluster()`, `createRedisSentinel()` oraz helpery z zarządzanym cyklem życia
`withRedis`, `withRedisCluster`, `withRedisSentinel` — podczas gdy
`DatabaseTestManager` udostępnia dodatkowo `createMySQLContainer`,
`createMariaDBContainer`, `withPostgres` i `withMySQL`, a
`DockerTestManager` (`withContainer` itp.) jest współdzielonym przez nie sterownikiem niższego poziomu.

W przypadku poleceń kontenera przekaż tablicę, aby zachować dosłowne argumenty, w tym
puste ciągi znaków: `command: ['redis-server', '--save', '']`. Ciąg znaków celowo
uruchamia się przez `sh -c`; nigdy nie interpoluj niezaufanych wartości w tej formie. Kontenery Docker
uruchamiają się asynchronicznie, więc jeden węzeł nie może blokować sprawdzeń gotowości
innego węzła. Jeśli utworzenie klastra się nie powiedzie, helper czeka na każdą próbę utworzenia,
czyści wszystkie zwrócone węzły i usuwa własną sieć. Błędy uruchomienia i sprzątania
pozostają widoczne razem.

## Helpery wydajności — `@omnitron-dev/testing/performance` {#performance-helpers--omnitron-devtestingperformance}

```typescript
import { PerfTimer, MemoryLeakDetector } from '@omnitron-dev/testing/performance';

const timer = new PerfTimer();
timer.mark('start');
await parse(LARGE_INPUT);
timer.mark('end');

expect(timer.measure('parse', 'start', 'end')).toBeLessThan(50);
// Repeated runs: timer.getAverage('parse'), timer.getPercentile('parse', 95)
```

Percentyl z powtarzanych uruchomień ma tu właściwą postać: pojedynczy
pomiar czasu rzeczywistego porównany ze sztywnym limitem w milisekundach
mierzy maszynę w takim samym stopniu co kod. `MemoryLeakDetector` (`measure()`,
`hasLeak(threshold?)`, `getTrend()`, `reset()`) śledzi wzrost sterty w kolejnych
iteracjach (aby uzyskać dokładne odczyty, uruchom Node z flagą `--expose-gc`).

## Helpery środowiskowe — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

Współdzielone punkty końcowe dla stosu testowego. Porty celowo różnią się od
domyślnych, aby uruchomienie testów nie mogło połączyć się z własną instancją Redis ani
Postgres programisty:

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

Każdą wartość można nadpisać za pomocą odpowiedniej zmiennej środowiskowej
(`TEST_REDIS_HOST`, `TEST_REDIS_PORT`, `TEST_POSTGRES_HOST`,
`TEST_POSTGRES_PORT`, `TEST_POSTGRES_USER`, `TEST_POSTGRES_PASSWORD`,
`TEST_POSTGRES_DB` — każda z nich jest też eksportowana jako stała z
`@omnitron-dev/testing/env`).

W testach baz danych używaj współdzielonego `TEST_POSTGRES_URL` zamiast powtarzać
stały port. Jawnie ustawione `TEST_POSTGRES_URL` ma pierwszeństwo; istniejąca
zmienna CI `TEST_DATABASE_URL` nadal jest akceptowana przez współdzielony resolver.
`testPostgresUrl(name)` zmienia wyłącznie nazwę bazy danych i zachowuje wybrany
serwer, dane uwierzytelniające oraz opcje zapytania. Sondy integracyjne PostgreSQL w Omnitron
kończą CI błędem, gdy ta usługa testowa jest niedostępna. Uruchomienia lokalne raportują
powiązane zestawy testów jako pominięte i wyjaśniają, jak uruchomić infrastrukturę testową.

Testy obszaru roboczego używają ścisłego trybu środowiskowego Turbo. Zadeklarowane ustawienia `TEST_*`,
`OMNITRON_TEST_*`, `OMNITRON_HOME` oraz `USE_MOCK_REDIS` trafiają do procesów
testowych i wpływają na ich klucze pamięci podręcznej. Ustawienia połączenia Docker i katalogi
tymczasowe są przekazywane jawnie. Niestandardowy port testowy wybiera zatem ten
sam punkt końcowy zarówno w bezpośrednim teście pakietu, jak i w pełnym poleceniu dla obszaru roboczego.

## Bazowa konfiguracja Vitest {#vitest-configuration-baseline}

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

> **Uwaga dotycząca `loadRuntimeAdapter()`:** Adapter środowiska uruchomieniowego Node odczytuje
> `global.describe`, `global.test`, `global.it`, `global.expect` i
> `global.vi`. Zestawy testów wywołujące `loadRuntimeAdapter()` muszą włączyć
> `globals: true` w swojej konfiguracji Vitest (lub użyć jawnych importów Vitest w
> zestawach przeznaczonych wyłącznie dla Node).

Gdy testy włączają zmienne globalne, zadeklaruj `"types": ["node", "vitest/globals"]` w
ich konfiguracji TypeScript. Rozwiązywanie pakietów obsługuje zarówno układ zależności hoisted, jak i
odizolowany; jawne dołączenie `node_modules/vitest/globals.d.ts`
zakłada jeden układ. Omnitron współdzieli te opcje przez
`tsconfig.vitest.json`. Trzymaj testowy plik `tsBuildInfoFile` oddzielnie od pamięci podręcznej
budowania, aby sprawdzenia przyrostowe nie mogły ponownie wykorzystać diagnostyki z innego zestawu plików.

## Testy międzyśrodowiskowe — Node + Bun + Deno {#cross-runtime-tests--node--bun--deno}

```typescript
// test/cross.test.ts (same file)
import { loadRuntimeAdapter } from '@omnitron-dev/testing';

const t = await loadRuntimeAdapter();

t.test('runs everywhere', () => {
  t.expect(1 + 1).toBe(2);
});
```

Uruchom za pomocą:

```bash
vitest run test/cross.test.ts            # Node
bun test test/cross.test.ts              # Bun
deno test test/cross.test.ts             # Deno
```

Ten sam kod źródłowy, trzy środowiska uruchomieniowe, identyczne asercje.

## Dobre praktyki {#best-practices}

- **Używaj `createTestModule` (lub `TestApplication`)** w każdym teście dotykającym
  wielu modułów — spina rzeczywiste DI i czysto sprząta przez `cleanup()`.
- **Nadpisuj na granicach**, a nie w środku. Nadpisuj
  mailer (zewnętrzną granicę), a nie wewnętrzną
  usługę.
- **Wybierz odpowiedni helper bazy danych:** `createTestDatabase({ forceSqlite: true })`
  lub `withTestDatabase` do szybkich testów SQLite; `DatabaseTestingModule.forTest`
  względem `TEST_POSTGRES_URL` lub `DatabaseTestManager.createPostgresContainer`,
  gdy zachowanie zależy od rzeczywistej semantyki Postgres (RLS, blokad doradczych, jsonb).
- **`waitForEvents` / `createEventSpy`** do asercji zdarzeń; unikaj `setTimeout`.
- **Używaj `assertRejects` (`@omnitron-dev/testing/helpers`) lub `assertThrows`
  (`@omnitron-dev/testing/titan`)** zamiast `try/catch + expect.fail` —
  jest to czytelniejsze i przechwytuje więcej informacji.

## Antywzorce {#anti-patterns}

- **Czekanie uśpieniem na rozwiązanie obietnic.** Użyj `flushPromises`, `waitFor` lub
  `waitForCondition`.
- **Współdzielona instancja `Application` między testami** bez prawidłowego resetu.
  Zmutowany stan DI wycieka.
- **Prawdziwa sieć w testach jednostkowych.** Używaj mocków; prawdziwą sieć zostaw dla
  testów integracyjnych / E2E.
- **Testy zależne od kolejności.** Vitest uruchamia testy równolegle; test
  zależny od kolejności to przyszły test niestabilny.

## Zobacz też {#see-also}

- [Przegląd testowania](./index.md) — piramida + kiedy czego używać
- [Wzorce integracyjne](./integration.md) — `createTestModule` i receptury bazodanowe
- [Testowanie międzyśrodowiskowe](./cross-runtime.md) — Node + Bun + Deno
- [Testowanie komponentów React](./react.md) — wzorce `TestNetronProvider`
- [common — helpery obietnic](../utilities/common.md#promise-helpers) — elementy składowe, na których opiera się `testing`
