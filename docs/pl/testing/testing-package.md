---
sidebar_position: 2
id: "pl/testing/testing-package"
slug: "/pl/docs/testing/testing-package"
title: "Pakiet @omnitron-dev/testing"
description: "Wielośrodowiskowe narzędzia testowe — asynchroniczne funkcje pomocnicze, adaptery środowisk uruchomieniowych, typy mocków."
locale: "pl"
canonicalId: "testing/testing-package"
canonicalSha256: "a2eb9e139f8e3ffd"
---

# @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

Wielośrodowiskowe narzędzia pomocnicze do testów. Ten sam kod testów działa w
**Vitest** (Node), **`bun:test`** (`bun test` w Bun) oraz **Deno test**.
Pakiet dostarcza typowane prymitywy mockujące, asynchroniczne funkcje pomocnicze,
wykrywanie środowiska uruchomieniowego oraz integrację testową specyficzną dla Titan.

Zweryfikowano względem `packages/testing/src/`.

## Zawartość {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — Funkcje pomocnicze dla Promise, timerów i zdarzeń w testach
- `docker/` — Narzędzia pomocnicze do uruchamiania Postgres / Redis w testach
- `helpers/` — Ogólne funkcje pomocnicze do testów
- `performance/` — Narzędzia do benchmarków i pomiaru opóźnień
- `runtime/` — Adaptery środowisk uruchomieniowych (Node/Vitest, Bun, Deno)
- `titan/` — Narzędzia testowe specyficzne dla Titan (Application, nadpisania DI)
- `env.ts` — Narzędzia pomocnicze środowiska testowego
- `errors.ts` — Narzędzia pomocnicze do dopasowywania błędów
- `globals.d.ts` — Zmienne globalne Vitest / Jest (bez importu)
:::

## Wykrywanie środowiska uruchomieniowego {#runtime-detection}

```typescript
import { RUNTIME, loadRuntimeAdapter } from '@omnitron-dev/testing';

RUNTIME;                        // 'node' | 'bun' | 'deno'

const adapter = await loadRuntimeAdapter();
adapter.test('my test', () => { /* ... */ });
adapter.expect(actual).toBe(expected);
```

Ta sama ścieżka kodu testowego działa bez zmian w Node (przez Vitest), Bun (przez
`bun:test`) i Deno (przez `Deno.test`) dla `describe`, `it`, `test`,
`expect`, czterech hooków oraz podstawowego mockowania `vi` (`fn`, `spyOn`,
`isMockFunction` i metod timerów) — co jest wymuszane przez test powierzchni
adaptera pakietu we wszystkich trzech środowiskach uruchomieniowych. (Zaawansowane
interfejsy API dostępne wyłącznie w Vitest, takie jak mockowanie modułów,
pozostają specyficzne dla Node/Vitest.)

**Uwaga dotycząca fałszywych timerów:** `adapter.fakeTimers` / `adapter.vi` działa
w Node/Vitest oraz Deno (`FakeTime`), ale w **Bun** deleguje do `timerUtils`
i w wersji `v0.4.48` działa jako cichy no-op. Należy też zauważyć, że
`supportsFakeTimers()` / `skipIfNoFakeTimers()` oraz główne funkcje pomocnicze
`timerUtils`, `setupFakeTimers`, `teardownFakeTimers`, `advanceTimersByTime` i
`clearAllTimers` wykrywają i działają wyłącznie w Node/Vitest (zwracając
`false`/`true`/no-op zarówno w Bun, jak i Deno). Główne eksporty środowiska
uruchomieniowego obejmują również `isNode`, `isBun`, `isDeno`, `isVitest`,
`normalizeGlobalChecks`, `expectAsync`, `sleep` oraz bezpośrednie podścieżki
adapterów `./runtime/vitest`, `./runtime/node`, `./runtime/bun` i `./runtime/deno`.

## Typowana funkcja mockująca {#typed-mock-function}

```typescript
import { vi } from 'vitest';

const fetchMock = vi.fn<typeof fetch>();

fetchMock.mockResolvedValue(new Response('hello'));
await someCode(fetchMock);

expect(fetchMock).toHaveBeenCalledWith('/api/foo');
expect(fetchMock.mock.calls).toHaveLength(1);
expect(fetchMock.mock.calls.at(-1)).toEqual(['/api/foo']);
```

Aby zapewnić przenośne asercje ostatniego wywołania między Node, Bun i Deno,
zaleca się używanie `mock.calls.at(-1)`. Warto zwrócić uwagę, że eksportowany
interfejs `MockFunction<T>` typuje `mock.lastCall` jako funkcję
(`() => Parameters<T> | undefined`, zgodnie z adapterem Deno), podczas gdy
`vi.fn()` z Vitest udostępnia `mock.lastCall` jako właściwość tablicową
(`Parameters<T> | undefined`), więc bezpośrednie przypisanie `vi.fn()` do
`MockFunction<T>` lub wywołanie `mock.lastCall()` kończy się błędem w Vitest.

## Asynchroniczne funkcje pomocnicze — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

Reeksportowane również z głównego punktu wejścia pakietu.

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

Odpytuj, aż predykat będzie prawdziwy, lub rzuć wyjątek po przekroczeniu limitu czasu:

```typescript
import { waitFor } from '@omnitron-dev/testing';

await waitFor(() => queue.size === 0, {
  timeout: 5_000,
  interval: 50,
  message: 'queue did not drain',
});
```

Wartości domyślne: limit czasu 5 s, interwał 50 ms, komunikat `'Condition not met'`.
`waitForCondition(fn, timeout, interval)` wykonuje to samo sprawdzenie z
argumentami pozycyjnymi.

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

Oczekuj jednocześnie na kilka zdarzeń na emiterze, rozwiązując Promise ich
ładunkami w żądanej kolejności (oraz czyszcząc wszystkie timery i pozostałe
nasłuchiwacze przez `EventListenerTracker` w bloku `finally` w przypadku
przekroczenia limitu czasu lub błędu rejestracji):

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` i `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy` rejestruje każdy ładunek dla jednego zdarzenia i zwraca
`{ events, clear }`. `EventCollector` robi to samo dla kilku zdarzeń i dodaje
asercje:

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

Rejestruje nasłuchiwacze i usuwa je wszystkie jednym wywołaniem — najczęstszą
przyczyną wycieków w zestawie testów jest nasłuchiwacz, którego nikt nie odpiął:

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

`RetryOptions` ma postać `{ retries?, delay?, backoff?, onRetry? }`. `retries`
przyjmuje domyślnie wartość 3, więc wywołanie przekazujące nierozpoznany klucz
nadal wykona się trzy razy i sprawi wrażenie, że zadziałało — ta strona
wcześniej dokumentowała `{ attempts: 3 }`, które w ogóle nie jest odczytywane.

`onRetry(error, attempt)` wywołuje się między próbami — jest to hook, którego
należy użyć, gdy niestabilny test musi poinformować, DLACZEGO ponowił próbę, a
nie tylko, że przeszedł.

### `createDeferred()` / `defer()` — Promise rozwiązywany z zewnątrz {#createdeferred--defer--a-promise-resolved-from-outside}

Dwie formy tej samej koncepcji, a różnica polega na tym, co otrzymujesz z powrotem:

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()` zwraca czysty obiekt `Deferred<T>` — `{ promise, resolve, reject }`, bez
klasy. `createDeferred()` zwraca `DeferredPromise<T>`, który dodaje jedną rzecz:
getter `isSettled`.

To cała różnica i warto to jasno podkreślić, ponieważ oczywiste przypuszczenie
jest błędne. Drugie wywołanie `resolve` jest ignorowane przez OBA rozwiązania —
to zwykła semantyka Promise, a nie coś, co dodaje klasa. Tym, co dodaje klasa,
jest możliwość SPRAWDZENIA, czy Promise został rozstrzygnięty bez oczekiwania
na niego, czego test potrzebuje, gdy musi zapewnić, że coś JESZCZE się nie
wydarzyło.

Używaj `defer()`, chyba że potrzebujesz odpowiedzi na to pytanie.

Oba rozwiązania są właściwe, gdy test musi poczekać na coś sygnalizowanego
przez callback, i niewłaściwe, gdy warunek można po prostu odpytywać — do tego
służy `waitFor`, które nie pozostawia wiszącego Promise, jeśli zdarzenie nigdy
nie nadejdzie.

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

Zbiera emisje jednego zdarzenia, dopóki `condition(events)` nie zwróci wartości
prawdziwej, a następnie rozwiązuje Promise z zebranymi zdarzeniami. Opisane wyżej
`waitForEvents` czeka na po jednym z KAŻDEGO wskazanego zdarzenia; ta funkcja
czeka na tyle wystąpień JEDNEGO zdarzenia, ile wymaga warunek.

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

Przesuwaj czas do przodu w sposób deterministyczny zamiast używania uśpienia
(`install()`, `restore()`, `tick(ms)`, `getCurrentTime()`, `getPendingCount()`,
`clearAll()`, `reset()`; pamiętaj, że `setInterval` jest emulowany przez
rekurencyjne wywołanie `setTimeout`).

## Błędy — `errors.ts` {#errors--errorsts}

Pakiet eksportuje własne klasy błędów:

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

`TimeoutError` jest rzucany przez funkcje pomocnicze oczekiwania, limitu czasu i
zdarzeń; `NotFoundError` jest rzucany przez `PerfTimer.measure`; natomiast
`RetryError` to eksportowana klasa błędu do użytku przez konsumentów (`retry()`
ponownie rzuca surowy ostatni błąd rzucony przez `fn`, zamiast opakowywać go w
`RetryError`).

Aby zapewnić w asercji, że wywołanie kończy się odrzuceniem Promise, użyj
`assertRejects` z `@omnitron-dev/testing/helpers`:

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), Error);
```

Zawsze przekazuj jako drugi argument oczekiwany ciąg znaków, `RegExp` lub
standardowy `ErrorConstructor` (`typeof Error`, np. `Error`, `TypeError`)
(pominięcie `expectedError` wiąże się z błędem w wersji `v0.4.48`, w którym
błąd asercji rozwiązanego Promise jest przechwytywany i połykany; w przypadku
własnych podklas `Error` z niestandardowymi parametrami konstruktora, takich jak
`NotFoundError`, użyj `await expect(...).rejects.toBeInstanceOf(NotFoundError)`).

## Ogólne funkcje pomocnicze — `@omnitron-dev/testing/helpers` {#generic-helpers--omnitron-devtestinghelpers}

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

Na potrzeby wyczerpujących testów maszyn stanów funkcja
`verifyFiniteTraces(model, subject, bounds)` eksploruje ograniczone ślady akcji
względem `FiniteTraceModel` (`readTraceBounds()` odczytuje ograniczenia ze
środowiska), a `recordTraceReceipt(report)` zapisuje weryfikowalne
potwierdzenie śladu.

## Integracja ze specyfiką Titan — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

Buduje `TestContainer` ze zwykłych obiektów Nexus `IModule`, dostawców i
mocków do szybkich testów jednostkowych na poziomie kontenera:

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

`TestModule` udostępnia również metody `mock()`, `stub()`,
`override(token).useValue / useClass / useFactory`, `spy()`, `get()`,
`resetMocks()`, `clearMocks()` oraz `restore()`.

:::warning{title="`createTestModule` oraz `TestModule.createApplication()` w `v0.4.48`"}
- `createTestModule({ modules })` wywołuje bezpośrednio `Container.loadModule`, który
  odczytuje wyłącznie własne pola `module.name` / `module.providers` / `module.imports`
  i ignoruje metadane dekoratora `@Module(...)`. Przekazanie `new AppModule()` dla
  klasy udekorowanej `@Module` nie rejestruje żadnych dostawców, a przekazanie
  deskryptorów `DynamicModule` bez pola `.name` (takich jak
  `DatabaseTestingModule.forTest(...)` czy `TitanDatabaseModule.forRoot(...)`)
  kończy się błędem TypeScriptu i rzuca w czasie wykonania wyjątek `Circular module dependency detected: undefined -> undefined`.
  Klasy `@Module` i moduły `DynamicModule` należy ładować za pomocą
  `Application.create({ modules: [...], processHandlers: false, disableGracefulShutdown: true })`
  (lub `new Application(...)` + `app.registerModule(...)` + `app.register(..., { override: true })`).
- `TestModule.createApplication()` **nie** uruchamia aplikacji, a w
  `v0.4.48` próbuje ponownie przypisać właściwość `container` klasy `Application`,
  która ma wyłącznie getter (`TypeError` w trybie ścisłym ESM). Z `createTestModule`
  należy korzystać wyłącznie w testach na poziomie kontenera za pośrednictwem `mod.getContainer()`.
:::

`testModule()` oferuje tę samą funkcjonalność z interfejsem typu fluent builder (`withModule`,
`withProvider`, `withMock`, `withConfig`, `withAutoMock`):

```typescript
const mod = testModule()
  .withModule(UsersNexusModule)
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

Lżejszy wrapper, gdy potrzebna jest sama instancja Application (udostępnia również
`TestApplication.create(rootModule, options?)`, `has()`, `getApplication()`,
`getContainer()`, `addCleanup()`, `spyOn()` oraz `mock()`):

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

Należy zwrócić uwagę na dwa zastrzeżenia dotyczące `TestApplication` w `v0.4.48`: `bootstrap()` przekazuje
`gracefulShutdown: false` (co `Application` ignoruje na rzecz
`disableGracefulShutdown` / `processHandlers`), a `override()` odwołuje się do
nieistniejącej mapy `container.bindings` (`TypeError`); aby czysto nadpisywać
dostawców modułu, użyj `new Application({ processHandlers: false, disableGracefulShutdown: true })`
wraz z `app.registerModule(...)` i `app.register(token, def, { override: true })`
przed wywołaniem `app.start()`.

### Fikstury {#fixtures}

`TestSchemas`, `TestConfigs`, `TestRedisConfigs`, `TestModules`,
`TestData` i `TestTiming` to gotowe fikstury dla typowych
struktur danych — zobacz `packages/testing/src/titan/test-fixtures.ts`.

### Testowanie baz danych, mocki i narzędzia testowe {#database-testing-mocks-and-harnesses}

`@omnitron-dev/testing/titan` eksportuje również pomocniki wyższego poziomu dla baz danych,
mocków podstawowych usług, zestawów testowych menedżera procesów oraz inspekcji kontenera DI:

| Obszar | Eksporty |
| --- | --- |
| **Testowanie baz danych** | `DatabaseTestingModule` (`forTest`, `createIsolatedModule`), `DatabaseTestingService`, `DATABASE_TESTING_SERVICE`, `createTestDatabase`, `withTestDatabase`, `createTestDatabaseConfigs`, `cleanupTestDatabaseConfigs`, `getRecommendedTestDatabase`, `isDockerAvailable` |
| **Mocki usług** | `createMockLogger`, `createMockConfigService`, `createMockRedisManager`, `createMockRedisClient`, `createMockSchedulerService`, `createMockEventBus` |
| **Fikstury Redis** | `createRedisTestFixture`, `cleanupRedisTestFixture`, `waitForRedis`, `createMockRedis`, `resolveTestRedisEndpoint`, `RedisPerformanceTester` |
| **Menedżer procesów** | `TestProcessManager`, `createTestProcessManager`, `MockProcessSpawner`, `AdvancedMockProcessSpawner`, `SimpleMockProcessSpawner`, `MockWorker`, `MockNetronClient`, `MockWorkerHandle` |
| **Narzędzia i asercje DI** | `TestContainer`, `createTestContainer`, `createIsolatedTestContainer`, `TestHarness`, `createTestHarness`, `MockProvider`, `SpyProvider`, `StubProvider`, `assertThrows`, `expectResolution`, `expectRejection`, `expectDependency`, `expectLifecycle` |
| **Narzędzia Nexus DI i kontenera** | `createNexusTestContainer`, `createNexusTestModule`, `NexusTestModule`, `NexusTestModuleBuilder`, `MockProviderDI`, `createMockProvider`, `createAutoMockProvider`, `CallCountExpectation`, `CallArgumentsExpectation`, `NeverCalledExpectation`, `SnapshotContainer`, `IsolatedContainer`, `createTestProvider`, `createTestFactoryProvider`, `createTestClassProvider`, `createTestToken`, `verifyContainerState`, `cleanupTest`, `createTestSuite`, `registerModuleProviders`, `registerProvider`, `createSimpleTestContainer`, `resolveFromModule`, `hasProvider`, `getModuleTokens`, `MockContainer` |

:::note{title="Kolizja nazw z `@omnitron-dev/testing/async`"}
`@omnitron-dev/testing/titan` re-eksportuje własne funkcje Nexus `waitFor(condition, timeout?, interval?)`
(argumenty pozycyjne, rzuca zwykły `Error`) oraz `createDeferred()` (zwykły obiekt
`{ promise, resolve, reject }` bez `isSettled`), które różnią się od funkcji
`waitFor` opartej na `WaitOptions` oraz `createDeferred` zwracającej `DeferredPromise`,
eksportowanych z `@omnitron-dev/testing` i `@omnitron-dev/testing/async`.
:::

Zobacz [Wzorce integracji](./integration.md#database-integration), aby poznać konkretne
przykłady użycia `DatabaseTestingModule.forTest` i `withTestDatabase`.

## Pomocniki Docker — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

Korzystaj z pomocników baz danych i Redis, gdy test integracyjny wymaga rzeczywistej usługi. Każda fabryka zwraca obiekt `DockerContainer` z przypisanymi portami oraz metodą `cleanup()`.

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

Przy `port: 'auto'` odczytaj przydzielony port loopback z `container.ports.get(6379)`. Sondy gotowości dla PostgreSQL i MySQL używają protokołu TCP, dzięki czemu tymczasowe gniazdo inicjalizacyjne nie może oznaczyć bazy danych jako gotowej. Niestandardowa konfiguracja `waitFor` określająca zarówno `port`, jak i `healthcheck`, oczekuje na spełnienie obu warunków.

Dla testów równoległych wybieraj unikalne nazwy. Kolizja nazw kończy się niepowodzeniem, zanim pomocnik będzie mógł naruszyć istniejący kontener. Czyszczenie odwołuje się do identyfikatora Docker utworzonego przez menedżera. Testy można podłączyć do istniejącej sieci po nazwie — sieć pozostaje pod zarządzaniem swojego właściciela.

W repozytorium Omnitron polecenie `pnpm test:ci` uruchamia dedykowany projekt Compose, wykonuje zestaw testów przestrzeni roboczej i usuwa zasoby testowe tego projektu. Nieudane uruchomienie, test lub czyszczenie zwraca niezerowy kod wyjścia. Podczas uruchamiania dwóch zestawów na tym samym hoście przydziel różne porty testowe zgodnie z opisem w głównym pliku Compose.

`RedisTestManager` buduje również topologie wielowęzłowe —
`createRedisCluster()`, `createRedisSentinel()` oraz pomocniki z zarządzanym cyklem życia
`withRedis`, `withRedisCluster`, `withRedisSentinel` — natomiast
`DatabaseTestManager` dostarcza dodatkowo `createMySQLContainer`,
`createMariaDBContainer`, `withPostgres` i `withMySQL`, a
`DockerTestManager` (`withContainer` itp.) jest współdzielonym przez nie sterownikiem niższego poziomu.

W przypadku poleceń kontenera przekazuj tablicę, aby zachować dosłowne argumenty, w tym
puste ciągi znaków: `command: ['redis-server', '--save', '']`. Przekazanie ciągu znaków celowo
uruchamia polecenie przez `sh -c`; nigdy nie interpoluj w tej formie niezaufanych wartości. Kontenery Docker
uruchamiają się asynchronicznie, więc jeden węzeł nie może blokować kontroli gotowości innego węzła.
Jeśli utworzenie klastra się nie powiedzie, pomocnik czeka na zakończenie każdej próby utworzenia,
czyści wszystkie zwrócone węzły i usuwa własną sieć. Błędy uruchamiania i czyszczenia
pozostają widoczne razem.

## Pomocniki wydajnościowe — `@omnitron-dev/testing/performance` {#performance-helpers--omnitron-devtestingperformance}

```typescript
import { PerfTimer, MemoryLeakDetector } from '@omnitron-dev/testing/performance';

const timer = new PerfTimer();
timer.mark('start');
await parse(LARGE_INPUT);
timer.mark('end');

expect(timer.measure('parse', 'start', 'end')).toBeLessThan(50);
// Repeated runs: timer.getAverage('parse'), timer.getPercentile('parse', 95)
```

Przydatną miarą jest tutaj percentyl z powtórzonych przebiegów: pojedynczy
pomiar czasu rzeczywistego porównany ze sztywnym progiem w milisekundach
mierzy w takim samym stopniu maszynę, jak sam kod. `MemoryLeakDetector` (`measure()`,
`hasLeak(threshold?)`, `getTrend()`, `reset()`) śledzi wzrost sterty pomiędzy
iteracjami (uruchom Node z flagą `--expose-gc`, aby uzyskać dokładne odczyty).

## Pomocniki środowiskowe — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

Współdzielone punkty końcowe dla stosu testowego. Porty celowo różnią się od
domyślnych, aby uruchomienie testów nie mogło połączyć się z lokalnym Redisem lub
Postgresem programisty:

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
`TEST_POSTGRES_DB` — każda jest również eksportowana jako stała z
`@omnitron-dev/testing/env`).

W testach baz danych korzystaj ze współdzielonej zmiennej `TEST_POSTGRES_URL` zamiast powtarzać
stały port. Jawnie ustawiona `TEST_POSTGRES_URL` ma pierwszeństwo; dotychczasowa
zmienna CI `TEST_DATABASE_URL` nadal jest akceptowana przez współdzielony resolver.
`testPostgresUrl(name)` zmienia wyłącznie nazwę bazy danych i zachowuje wybrany
serwer, poświadczenia oraz parametry zapytania. Sondy integracyjne PostgreSQL w Omnitron
zgłaszają błąd w CI, gdy ta usługa testowa jest niedostępna. Lokalne uruchomienia oznaczają
dotknięte zestawy jako pominięte i wyjaśniają, jak uruchomić infrastrukturę testową.

Testy przestrzeni roboczej używają trybu ścisłego środowiska w Turbo. Zadeklarowane ustawienia `TEST_*`,
`OMNITRON_TEST_*`, `OMNITRON_HOME` i `USE_MOCK_REDIS` trafiają do procesów
testowych i wpływają na ich klucze pamięci podręcznej. Ustawienia połączenia Docker oraz katalogi
tymczasowe są przekazywane jawnie. Niestandardowy port testowy wybiera zatem
ten sam punkt końcowy zarówno w bezpośrednim teście pakietu, jak i w pełnym poleceniu przestrzeni roboczej.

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
> `globals: true` w swojej konfiguracji Vitest (lub używać jawnych importów z Vitest
> w zestawach uruchamianych wyłącznie w Node).

Gdy testy włączają zmienne globalne, zadeklaruj `"types": ["node", "vitest/globals"]` w
ich konfiguracji TypeScript. Rozwiązywanie pakietów wspiera zarówno płaski (hoisted), jak i
odizolowany układ zależności; jawne dołączenie `node_modules/vitest/globals.d.ts`
zakłada tylko jeden układ. Omnitron współdzieli te opcje poprzez
`tsconfig.vitest.json`. Utrzymuj plik `tsBuildInfoFile` dla testów oddzielnie od pamięci podręcznej
kompilacji, aby przyrostowe sprawdzanie typów nie mogło ponownie użyć diagnostyki z innego zestawu plików.

## Testy międzyśrodowiskowe — Node + Bun + Deno {#cross-runtime-tests--node--bun--deno}

```typescript
// test/cross.test.ts (same file)
import { loadRuntimeAdapter } from '@omnitron-dev/testing';

const t = await loadRuntimeAdapter();

t.test('runs everywhere', () => {
  t.expect(1 + 1).toBe(2);
});
```

Uruchamianie:

```bash
vitest run test/cross.test.ts            # Node
bun test test/cross.test.ts              # Bun
deno test test/cross.test.ts             # Deno
```

Ten sam kod źródłowy, trzy środowiska uruchomieniowe, identyczne asercje.

## Dobre praktyki {#best-practices}

- **Używaj `createTestModule` (lub `TestApplication`)** w każdym teście dotykającym
  wielu modułów — spina prawdziwe DI i czysto sprząta za pomocą `cleanup()`.
- **Nadpisuj na granicach systemu**, nie w środku. Nadpisz
  mailer (granica zewnętrzna), a nie wewnętrzną
  usługę.
- **Dobieraj odpowiedni pomocnik bazy danych:** `createTestDatabase({ forceSqlite: true })`
  lub `withTestDatabase` dla szybkich testów SQLite; `DatabaseTestingModule.forTest`
  z `TEST_POSTGRES_URL` lub `DatabaseTestManager.createPostgresContainer`,
  gdy zachowanie zależy od rzeczywistej semantyki Postgresa (RLS, blokady doradcze, `jsonb`).
- **`waitForEvents` / `createEventSpy`** do asercji zdarzeń; unikaj `setTimeout`.
- **Używaj `assertRejects` (`@omnitron-dev/testing/helpers`) lub `assertThrows`
  (`@omnitron-dev/testing/titan`)** zamiast `try/catch + expect.fail` —
  jest to bardziej czytelne i przechwytuje więcej informacji.

## Antywzorce {#anti-patterns}

- **Usypianie wątku w oczekiwaniu na rozwiązanie promise'ów.** Używaj `flushPromises`, `waitFor` lub
  `waitForCondition`.
- **Współdzielona instancja `Application` pomiędzy testami** bez odpowiedniego resetu.
  Zmutowany stan DI wycieka między testami.
- **Prawdziwa sieć w testach jednostkowych.** Używaj mocków; rzeczywistą komunikację zostaw dla
  testów integracyjnych / E2E.
- **Testy zależne od kolejności wykonania.** Vitest zrównolegla wykonywanie; test
  zależny od kolejności to przyszły niestabilny test.

## Zobacz też {#see-also}

- [Przegląd testowania](./index.md) — piramida testów + kiedy czego używać
- [Wzorce integracji](./integration.md) — przepisy dla `createTestModule` i baz danych
- [Testowanie międzyśrodowiskowe](./cross-runtime.md) — Node + Bun + Deno
- [Testowanie komponentów React](./react.md) — wzorce dla `TestNetronProvider`
- [common — pomocniki promise](../utilities/common.md#promise-helpers) — elementy bazowe, na których opiera się `testing`
