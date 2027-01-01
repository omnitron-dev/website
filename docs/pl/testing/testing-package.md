---
sidebar_position: 2
id: "pl/testing/testing-package"
slug: "/pl/docs/testing/testing-package"
title: "Pakiet @omnitron-dev/testing"
description: "Wielośrodowiskowe narzędzia testowe — helpery asynchroniczne, adaptery środowisk uruchomieniowych i typowane mocki."
locale: "pl"
canonicalId: "testing/testing-package"
canonicalSha256: "bec71e7a633bdbea"
---

# Pakiet @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

Wielośrodowiskowe helpery testowe. Ten sam kod testów działa w **Vitest** (Node), **`bun:test`** (`bun test` w Bun) oraz **Deno test**. Pakiet dostarcza typowane prymitywy mockujące, helpery asynchroniczne, wykrywanie środowiska uruchomieniowego oraz integrację testową specyficzną dla Titan.

Zweryfikowano względem `packages/testing/src/`.

## Co znajduje się w środku {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — helpery do obsługi Promise, timerów i zdarzeń w testach
- `docker/` — helpery do uruchamiania Postgresa / Redisa w testach
- `helpers/` — ogólne helpery testowe
- `performance/` — narzędzia do benchmarków i pomiaru opóźnień
- `runtime/` — adaptery środowisk uruchomieniowych (Node/Vitest, Bun, Deno)
- `titan/` — narzędzia testowe specyficzne dla Titan (Application, nadpisywanie DI)
- `env.ts` — helpery środowiska testowego
- `errors.ts` — helpery do dopasowywania błędów
- `globals.d.ts` — globalne deklaracje Vitest / Jest (bez konieczności importu)
:::

## Wykrywanie środowiska uruchomieniowego {#runtime-detection}

```typescript
import { RUNTIME, loadRuntimeAdapter } from '@omnitron-dev/testing';

RUNTIME;                        // 'node' | 'bun' | 'deno'

const adapter = await loadRuntimeAdapter();
adapter.test('my test', () => { /* ... */ });
adapter.expect(actual).toBe(expected);
```

Ta sama ścieżka kodu testowego działa bez zmian w Node (przez Vitest), Bun (przez `bun:test`) i Deno (przez `Deno.test`) dla `describe`, `it`, `test`, `expect`, czterech hooków oraz podstawowego mockowania `vi` (`fn`, `spyOn`, `isMockFunction` i metod timerów) — co jest wymuszane przez test powierzchni adaptera pakietu we wszystkich trzech środowiskach. (Zaawansowane API dostępne wyłącznie w Vitest, takie jak mockowanie modułów, pozostają specyficzne dla Node/Vitest.)

**Zastrzeżenie dotyczące fałszywych timerów:** `fakeTimers` działa w Node/Vitest i Deno (`FakeTime`), ale w **Bun** `fakeTimers` deleguje do `timerUtils` i w wersji `v0.4.46` działa jako cichy no-op (sprawdź `supportsFakeTimers()` / `skipIfNoFakeTimers()`). Główne eksporty środowiska uruchomieniowego obejmują także `isNode`, `isBun`, `isDeno`, `isVitest`, `normalizeGlobalChecks`, `expectAsync`, `sleep`, `timerUtils`, `setupFakeTimers`, `teardownFakeTimers`, `advanceTimersByTime`, `clearAllTimers` oraz bezpośrednie podścieżki adapterów `./runtime/vitest`, `./runtime/node`, `./runtime/bun` i `./runtime/deno`.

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

`MockFunction<T>` zachowuje typ `T`, dzięki czemu `mock.calls[0]` jest wywnioskowaną krotką parametrów, a nie `any[]`.

## Helpery asynchroniczne — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

Reeksportowane również z głównego punktu wejścia pakietu.

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

Odpytuje predykat aż zwróci prawdę lub rzuca wyjątek po upływie limitu czasu:

```typescript
import { waitFor } from '@omnitron-dev/testing';

await waitFor(() => queue.size === 0, {
  timeout: 5_000,
  interval: 50,
  message: 'queue did not drain',
});
```

Wartości domyślne: 5 s limitu czasu, 50 ms interwału, komunikat `'Condition not met'`. `waitForCondition(fn, timeout, interval)` wykonuje to samo sprawdzenie, ale przyjmuje argumenty pozycyjne.

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

Oczekuje jednocześnie na kilka zdarzeń na emiterze, rozwiązując się ich ładunkami w żądanej kolejności (i czyszcząc wszystkie timery oraz pozostałe nasłuchiwacze poprzez `EventListenerTracker` w bloku `finally` w razie przekroczenia czasu lub błędu rejestracji):

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` i `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy` rejestruje każdy ładunek jednego zdarzenia i zwraca `{ events, clear }`. `EventCollector` robi to samo dla wielu zdarzeń i dodaje asercje:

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

Rejestruje nasłuchiwacze i usuwa je wszystkie jednym wywołaniem — najczęstszą przyczyną wycieków w zestawie testów jest nieodpięty nasłuchiwacz:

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

`RetryOptions` ma postać `{ retries?, delay?, backoff?, onRetry? }`. `retries` ma domyślną wartość 3, więc wywołanie z nierozpoznanym kluczem i tak uruchomi się trzy razy i będzie sprawiać wrażenie działającego — ta strona wcześniej dokumentowała `{ attempts: 3 }`, co w ogóle nie jest odczytywane.

`onRetry(error, attempt)` wywołuje się między próbami — to właściwy hook do użycia, gdy niestabilny test musi zakomunikować, DLACZEGO ponowił próbę, zamiast informować jedynie, że przeszedł.

### `createDeferred()` / `defer()` — obietnica rozwiązywana z zewnątrz {#createdeferred--defer--a-promise-resolved-from-outside}

Dwie formy tego samego pomysłu, a różnica polega na tym, co otrzymujesz z powrotem:

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()` zwraca zwykły obiekt `Deferred<T>` — `{ promise, resolve, reject }`, bez klasy. `createDeferred()` zwraca `DeferredPromise<T>`, która dodaje jedną rzecz: getter `isSettled`.

To cała różnica i warto powiedzieć to wprost, bo oczywiste przypuszczenie jest błędne. Drugie wywołanie `resolve` jest ignorowane przez OBIE funkcje — to standardowa semantyka Promise, a nie coś, co dodaje klasa. Klasa dodaje możliwość SPYTANIA, czy obietnica została już rozstrzygnięta, bez oczekiwania na nią za pomocą `await`, czego test potrzebuje, gdy musi potwierdzić, że coś JESZCZE się nie wydarzyło.

Używaj `defer()`, chyba że potrzebujesz odpowiedzi na to pytanie.

Obie funkcje są właściwym wyborem, gdy test musi poczekać na coś sygnalizowanego przez callback, a błędnym wyborem, gdy warunek można po prostu odpytywać — do tego służy `waitFor`, który nie zostawia zawieszonej obietnicy, jeśli zdarzenie nigdy nie nadejdzie.

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

Zbiera emisje jednego zdarzenia, dopóki `condition(events)` nie zwróci prawdy, po czym rozwiązuje się nimi. Opisane wyżej `waitForEvents` czeka na po jednym z KAŻDEGO nazwanego zdarzenia; ta funkcja czeka na tyle emisji JEDNEGO zdarzenia, ile wymaga warunek.

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

Przesuwaj czas naprzód w sposób deterministyczny zamiast używania `sleep` (`install()`, `restore()`, `tick(ms)`, `getCurrentTime()`, `getPendingCount()`, `clearAll()`, `reset()`; zwróć uwagę, że `setInterval` jest emulowany przez rekurencyjne wywołanie `setTimeout`).

## Błędy — `errors.ts` {#errors--errorsts}

Pakiet eksportuje własne klasy błędów:

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

`TimeoutError` jest rzucany przez helpery oczekiwania, limitu czasu i zdarzeń; `NotFoundError` jest rzucany przez `PerfTimer.measure`; a `RetryError` to eksportowana klasa błędu do użytku konsumentów (`retry()` ponownie rzuca surowy ostatni błąd rzucony przez `fn`, zamiast opakowywać go w `RetryError`).

Do sprawdzania, czy wywołanie kończy się odrzuceniem, użyj `assertRejects` z `@omnitron-dev/testing/helpers`:

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), NotFoundError);
```

Zawsze przekazuj oczekiwany ciąg znaków, wyrażenie `RegExp` lub konstruktor błędu jako drugi argument (pominięcie `expectedError` w wersji `v0.4.46` wiąże się z błędem, w którym błąd asercji dla spełnionej obietnicy jest przechwytywany i połykany).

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

Do wyczerpujących testów automatów stanowych funkcja `verifyFiniteTraces(model, subject, bounds)` bada ograniczone ślady akcji względem `FiniteTraceModel` (`readTraceBounds()` odczytuje ograniczenia ze środowiska), a `recordTraceReceipt(report)` zapisuje weryfikowalne potwierdzenie wykonania śladu.

## Integracja specyficzna dla Titan — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

Buduje kontener z Twoimi modułami, providerami i mockami oraz potrafi utworzyć z niego instancję `Application`:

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

`TestModule` udostępnia także metody `mock()`, `stub()`, `override(token).useValue / useClass / useFactory`, `spy()`, `get()`, `resetMocks()`, `clearMocks()` i `restore()`.

:::warning{title="`TestModule.createApplication()` w `v0.4.46`"}
`createApplication()` **nie** uruchamia aplikacji, a w wersji `v0.4.46` próbuje przypisać wartość do właściwości `container` obiektu `Application`, która posiada tylko getter (rzucając `TypeError: Cannot set property container of #<Application> which has only a getter` w trybie ścisłym ESM). Zarezerwuj `createTestModule` do testów na poziomie kontenera przez `mod.getContainer()`, a gdy test wymaga pełnego cyklu życia `Application`, użyj `Application.create({ modules, providers, disableGracefulShutdown: true })`.
:::

`testModule()` zapewnia to samo z użyciem płynnego buildera (`withModule`, `withProvider`, `withMock`, `withConfig`, `withAutoMock`):

```typescript
const mod = testModule()
  .withModule(new AppModule())
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

Lżejszy wrapper, gdy potrzebujesz samej instancji `Application` (udostępnia również `TestApplication.create(rootModule, options?)`, `has()`, `getApplication()`, `getContainer()`, `addCleanup()`, `spyOn()` oraz `mock()`):

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

Zwróć uwagę na dwa zastrzeżenia w wersji `v0.4.46` dotyczące `TestApplication`: `bootstrap()` przekazuje `gracefulShutdown: false` (co `Application` ignoruje na rzecz `disableGracefulShutdown` / `processHandlers`), a `override()` odwołuje się do nieistniejącej mapy `container.bindings` (`TypeError`); zamiast tego przekazuj nadpisania przez `Application.create({ modules, providers })`.

### Fikstury {#fixtures}

`TestSchemas`, `TestConfigs`, `TestRedisConfigs`, `TestModules`, `TestData` i `TestTiming` to gotowe fikstury dla najczęstszych struktur — zobacz `packages/testing/src/titan/test-fixtures.ts`.

### Testowanie baz danych, mocki i środowiska testowe {#database-testing-mocks-and-harnesses}

`@omnitron-dev/testing/titan` eksportuje również wysokopoziomowe helpery dla baz danych, mocki głównych usług, zestawy dla menedżera procesów oraz inspekcję kontenera DI:

| Obszar | Eksporty |
| --- | --- |
| **Testowanie baz danych** | `DatabaseTestingModule` (`forTest`, `createIsolatedModule`), `DatabaseTestingService`, `DATABASE_TESTING_SERVICE`, `createTestDatabase`, `withTestDatabase`, `createTestDatabaseConfigs`, `cleanupTestDatabaseConfigs`, `getRecommendedTestDatabase`, `isDockerAvailable` |
| **Mocki usług** | `createMockLogger`, `createMockConfigService`, `createMockRedisManager`, `createMockRedisClient`, `createMockSchedulerService`, `createMockEventBus` |
| **Fikstury Redis** | `createRedisTestFixture`, `cleanupRedisTestFixture`, `waitForRedis`, `createMockRedis`, `resolveTestRedisEndpoint`, `RedisPerformanceTester` |
| **Menedżer procesów** | `TestProcessManager`, `createTestProcessManager`, `MockProcessSpawner`, `AdvancedMockProcessSpawner`, `SimpleMockProcessSpawner`, `MockWorker`, `MockNetronClient`, `MockWorkerHandle` |
| **Środowiska DI i asercje** | `TestContainer`, `createTestContainer`, `createIsolatedTestContainer`, `TestHarness`, `createTestHarness`, `MockProvider`, `SpyProvider`, `StubProvider`, `assertThrows`, `expectResolution`, `expectRejection`, `expectDependency`, `expectLifecycle` |
| **Nexus DI i narzędzia kontenera** | `createNexusTestContainer`, `createNexusTestModule`, `NexusTestModule`, `NexusTestModuleBuilder`, `MockProviderDI`, `createMockProvider`, `createAutoMockProvider`, `CallCountExpectation`, `CallArgumentsExpectation`, `NeverCalledExpectation`, `SnapshotContainer`, `IsolatedContainer`, `createTestProvider`, `createTestFactoryProvider`, `createTestClassProvider`, `createTestToken`, `verifyContainerState`, `cleanupTest`, `createTestSuite`, `registerModuleProviders`, `registerProvider`, `createSimpleTestContainer`, `resolveFromModule`, `hasProvider`, `getModuleTokens`, `MockContainer` |

:::note{title="Kolizja nazw z `@omnitron-dev/testing/async`"}
`@omnitron-dev/testing/titan` reeksportuje własne funkcje z Nexus: `waitFor(condition, timeout?, interval?)` (argumenty pozycyjne, rzuca zwykły `Error`) oraz `createDeferred()` (zwykłe `{ promise, resolve, reject }` bez `isSettled`), które różnią się od funkcji `waitFor` opartej na `WaitOptions` oraz `createDeferred` zwracającej `DeferredPromise`, eksportowanych z `@omnitron-dev/testing` i `@omnitron-dev/testing/async`.
:::

Zobacz [Wzorce integracji](./integration.md#database-integration), aby poznać konkretne przykłady użycia `DatabaseTestingModule.forTest` i `withTestDatabase`.

## Narzędzia pomocnicze Docker — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

Użyj narzędzi pomocniczych dla baz danych i Redisa, gdy test integracyjny wymaga rzeczywistej usługi. Każda fabryka zwraca obiekt `DockerContainer` z przypisanymi portami oraz metodą `cleanup()`.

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

Przy ustawieniu `port: 'auto'` odczytaj przypisany port interfejsu loopback za pomocą `container.ports.get(6379)`. Sondy gotowości dla PostgreSQL i MySQL korzystają z protokołu TCP, dzięki czemu tymczasowe gniazdo inicjalizacyjne nie oznaczy bazy danych jako gotowej. Niestandardowe ustawienie `waitFor`, które określa zarówno `port`, jak i `healthcheck`, oczekuje na spełnienie obu warunków.

Dla testów równoległych wybieraj unikalne nazwy. Kolizja nazw powoduje błąd, zanim narzędzie pomocnicze zdąży naruszyć istniejący kontener. Czyszczenie odwołuje się bezpośrednio do identyfikatora Docker utworzonego przez menedżera. Testy możesz podpiąć do istniejącej sieci po jej nazwie — sieć pozostaje pod kontrolą swojego właściciela.

W repozytorium Omnitron polecenie `pnpm test:ci` uruchamia dedykowany projekt Compose, wykonuje zestaw testów przestrzeni roboczej, a następnie usuwa zasoby testowe tego projektu. Niepowodzenie uruchomienia, zestawu testów lub sprzątania zwraca niezerowy kod wyjścia. Uruchamiając dwa zestawy testów na tym samym hoście, przypisz im różne porty testowe zgodnie z opisem w głównym pliku Compose.

`RedisTestManager` buduje również topologie wielowęzłowe —
`createRedisCluster()`, `createRedisSentinel()` oraz pomocnicze funkcje z zarządzanym cyklem życia
`withRedis`, `withRedisCluster`, `withRedisSentinel` — natomiast
`DatabaseTestManager` udostępnia dodatkowo `createMySQLContainer`,
`createMariaDBContainer`, `withPostgres` i `withMySQL`, a
`DockerTestManager` (`withContainer` itp.) jest współdzielonym przez nie sterownikiem niższego poziomu.

W przypadku poleceń kontenera przekazuj tablicę, aby zachować dosłowne argumenty, w tym
puste ciągi znaków: `command: ['redis-server', '--save', '']`. Przekazanie ciągu znaków celowo
uruchamia polecenie przez `sh -c`; nigdy nie interpoluj w tej formie niezaufanych wartości.
Uruchamianie kontenerów Docker odbywa się asynchronicznie, więc jeden węzeł nie może zablokować
kontroli gotowości innego węzła. Jeśli tworzenie klastra się nie powiedzie, narzędzie pomocnicze
czeka na zakończenie wszystkich rozpoczętych prób tworzenia, czyści wszystkie zwrócone węzły i usuwa
własną sieć. Błędy uruchomienia oraz błędy czyszczenia pozostają widoczne jednocześnie.

## Narzędzia pomocnicze wydajności — `@omnitron-dev/testing/performance` {#performance-helpers--omnitron-devtestingperformance}

```typescript
import { PerfTimer, MemoryLeakDetector } from '@omnitron-dev/testing/performance';

const timer = new PerfTimer();
timer.mark('start');
await parse(LARGE_INPUT);
timer.mark('end');

expect(timer.measure('parse', 'start', 'end')).toBeLessThan(50);
// Repeated runs: timer.getAverage('parse'), timer.getPercentile('parse', 95)
```

Właściwym podejściem jest tutaj percentyl z powtarzanych uruchomień: pojedynczy
pomiar czasu rzeczywistego porównany ze sztywnym limitem w milisekundach
mierzy wydajność maszyny w równym stopniu co samego kodu. `MemoryLeakDetector` (`measure()`,
`hasLeak(threshold?)`, `getTrend()`, `reset()`) śledzi przyrost sterty w kolejnych
iteracjach (aby uzyskać dokładne odczyty, uruchom Node z flagą `--expose-gc`).

## Narzędzia pomocnicze zmiennych środowiskowych — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

Współdzielone punkty końcowe dla stosu testowego. Porty celowo różnią się od
domyślnych, aby uruchomienie testów nie mogło połączyć się z lokalną instancją Redisa lub
Postgresa dewelopera:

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

Każdą wartość można nadpisać odpowiednią zmienną środowiskową
(`TEST_REDIS_HOST`, `TEST_REDIS_PORT`, `TEST_POSTGRES_HOST`,
`TEST_POSTGRES_PORT`, `TEST_POSTGRES_USER`, `TEST_POSTGRES_PASSWORD`,
`TEST_POSTGRES_DB` — każda z nich jest również eksportowana jako stała z
`@omnitron-dev/testing/env`).

W testach bazodanowych używaj współdzielonej zmiennej `TEST_POSTGRES_URL` zamiast powielać
sztywno przypisany port. Jawnie ustawiona zmienna `TEST_POSTGRES_URL` ma pierwszeństwo; istniejąca
zmienna CI `TEST_DATABASE_URL` pozostaje akceptowana przez współdzielony resolver.
`testPostgresUrl(name)` zmienia wyłącznie nazwę bazy danych, zachowując wybrany
serwer, dane uwierzytelniające oraz opcje zapytania. Sondy integracyjne PostgreSQL w Omnitronie
kończą potok CI błędem, gdy ta usługa testowa jest niedostępna. Lokalne uruchomienia oznaczają odpowiednie
zestawy testów jako pominięte i wyjaśniają, jak uruchomić infrastrukturę testową.

Testy przestrzeni roboczej korzystają z rygorystycznego trybu zmiennych środowiskowych Turbo. Zadeklarowane ustawienia `TEST_*`,
`OMNITRON_TEST_*`, `OMNITRON_HOME` i `USE_MOCK_REDIS` docierają do procesów
testowych i wpływają na ich klucze pamięci podręcznej. Ustawienia połączeń Docker oraz katalogi
tymczasowe są przekazywane jawnie. Niestandardowy port testowy wskazuje więc ten sam
punkt końcowy zarówno w bezpośrednim teście pakietu, jak i w pełnym poleceniu dla całej przestrzeni roboczej.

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
> `global.describe`, `global.test`, `global.it`, `global.expect` oraz
> `global.vi`. Zestawy testów wywołujące `loadRuntimeAdapter()` muszą włączyć
> opcję `globals: true` w swojej konfiguracji Vitest (lub używać jawnych importów Vitest w
> zestawach przeznaczonych wyłącznie dla Node).

Gdy testy włączają zmienne globalne, zadeklaruj `"types": ["node", "vitest/globals"]` w
ich konfiguracji TypeScript. Rozwiązywanie pakietów obsługuje zarówno układ zależności hoisted, jak i
izolowany; jawne dołączenie `node_modules/vitest/globals.d.ts`
zakłada tylko jeden z nich. Omnitron współdzieli te opcje poprzez
`tsconfig.vitest.json`. Utrzymuj plik testowy `tsBuildInfoFile` oddzielnie od pamięci podręcznej
budowania, aby przyrostowe sprawdzanie typów nie mogło ponownie wykorzystać diagnostyki z innego zestawu plików.

## Testy wielośrodowiskowe — Node + Bun + Deno {#cross-runtime-tests--node--bun--deno}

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
  wielu modułów — spina prawdziwe wstrzykiwanie zależności (DI) i czysto zamyka zasoby przez `cleanup()`.
- **Nadpisuj na granicach systemu**, a nie w jego wnętrzu. Nadpisz moduł
  wysyłki e-maili (granica zewnętrzna), nie nadpisuj wewnętrznego
  serwisu.
- **Dobierz odpowiednie narzędzie pomocnicze bazy danych:** `createTestDatabase({ forceSqlite: true })`
  lub `withTestDatabase` dla szybkich testów SQLite; `DatabaseTestingModule.forTest`
  z `TEST_POSTGRES_URL` lub `DatabaseTestManager.createPostgresContainer`,
  gdy zachowanie zależy od rzeczywistej semantyki Postgresa (RLS, blokady doradcze, jsonb).
- **`waitForEvents` / `createEventSpy`** do asercji zdarzeń; unikaj `setTimeout`.
- **Używaj `assertRejects` (`@omnitron-dev/testing/helpers`) lub `assertThrows`
  (`@omnitron-dev/testing/titan`)** zamiast `try/catch + expect.fail` —
  jest to czytelniejsze i przechwytuje więcej informacji.

## Antywzorce {#anti-patterns}

- **Usypianie wykonania w oczekiwaniu na rozwiązanie obietnic (promises).** Używaj `flushPromises`, `waitFor` lub
  `waitForCondition`.
- **Współdzielona instancja `Application` między testami** bez odpowiedniego resetu.
  Zmutowany stan DI wycieka między testami.
- **Prawdziwa sieć w testach jednostkowych.** Używaj mocków; rzeczywistą sieć zarezerwuj dla
  testów integracyjnych i E2E.
- **Testy zależne od kolejności wykonywania.** Vitest zrównolegla testy; test
  zależny od kolejności to przyszła niestabilność (flake).

## Zobacz także {#see-also}

- [Przegląd testowania](./index.md) — piramida testów oraz wskazówki, kiedy czego używać
- [Wzorce integracji](./integration.md) — przepisy na `createTestModule` i bazy danych
- [Testy wielośrodowiskowe](./cross-runtime.md) — Node + Bun + Deno
- [Testowanie komponentów React](./react.md) — wzorce `TestNetronProvider`
- [common — narzędzia pomocnicze dla obietnic](../utilities/common.md#promise-helpers) — elementy bazowe, na których opiera się `testing`
