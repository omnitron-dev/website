---
sidebar_position: 2
id: "pl/testing/testing-package"
slug: "/pl/docs/testing/testing-package"
title: "Pakiet @omnitron-dev/testing"
description: "Wielośrodowiskowe narzędzia testowe — asynchroniczne funkcje pomocnicze, adaptery środowisk uruchomieniowych, typy mocków."
locale: "pl"
canonicalId: "testing/testing-package"
canonicalSha256: "708c72172b855fda"
---

# @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

Wielośrodowiskowe funkcje pomocnicze do testowania. Ten sam kod testów działa w
**Vitest** (Node), **`bun:test`** (`bun test` w Bun) oraz **Deno test**.
Pakiet dostarcza typowane prymitywy do mockowania, asynchroniczne funkcje pomocnicze,
wykrywanie środowiska uruchomieniowego oraz integracje testowe specyficzne dla Titan.

Zweryfikowano względem `packages/testing/src/`.

## Zawartość pakietu {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — Funkcje pomocnicze do obsługi Promise, timerów i zdarzeń w testach
- `docker/` — Narzędzia do uruchamiania Postgres / Redis w testach
- `helpers/` — Ogólne funkcje pomocnicze do testów
- `performance/` — Narzędzia do benchmarków i pomiaru opóźnień
- `runtime/` — Adaptery środowisk uruchomieniowych (Node/Vitest, Bun, Deno)
- `titan/` — Narzędzia testowe specyficzne dla Titan (Application, nadpisywanie DI)
- `env.ts` — Funkcje pomocnicze dla środowiska testowego
- `errors.ts` — Narzędzia do dopasowywania błędów
- `globals.d.ts` — Globalne deklaracje Vitest / Jest (bez konieczności importu)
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
`bun:test`) oraz Deno (przez `Deno.test`) dla `describe`, `it`, `test`,
`expect`, czterech hooków cyklu życia oraz podstawowego mockowania `vi` (`fn`, `spyOn`,
`isMockFunction` oraz metod timerów) — co jest wymuszane przez test powierzchni adaptera
w pakiecie dla wszystkich trzech środowisk. (Zaawansowane API dostępne wyłącznie w Vitest,
takie jak mockowanie modułów, pozostają specyficzne dla Node/Vitest.)

**Zastrzeżenie dotyczące fałszywych timerów:** `fakeTimers` działa w Node/Vitest i Deno
(`FakeTime`), ale w **Bun** `fakeTimers` deleguje do `timerUtils` i w wersji `v0.4.47`
działa jako cichy no-op (sprawdź `supportsFakeTimers()` /
`skipIfNoFakeTimers()`). Eksporty z katalogu głównego obejmują także `isNode`, `isBun`,
`isDeno`, `isVitest`, `normalizeGlobalChecks`, `expectAsync`, `sleep`,
`timerUtils`, `setupFakeTimers`, `teardownFakeTimers`, `advanceTimersByTime`,
`clearAllTimers` oraz bezpośrednie podścieżki adapterów `./runtime/vitest`,
`./runtime/node`, `./runtime/bun` i `./runtime/deno`.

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

Do przenośnych asercji ostatniego wywołania między Node, Bun i Deno preferuj
`mock.calls.at(-1)`. Zauważ, że eksportowany interfejs `MockFunction<T>` typuje
`mock.lastCall` jako funkcję (`() => Parameters<T> | undefined`, zgodnie z adapterem
Deno), podczas gdy `vi.fn()` z Vitest udostępnia `mock.lastCall` jako właściwość
tablicową (`Parameters<T> | undefined`), więc bezpośrednie przypisanie `vi.fn()` do
`MockFunction<T>` lub wywołanie `mock.lastCall()` kończy się błędem w Vitest.

## Asynchroniczne funkcje pomocnicze — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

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
`waitForCondition(fn, timeout, interval)` wykonuje to samo sprawdzenie z użyciem
argumentów pozycyjnych.

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

Czeka jednocześnie na kilka zdarzeń na emiterze, rozwiązując się z ich ładunkami
w żądanej kolejności (oraz czyszcząc wszystkie timery i pozostałe nasłuchy
poprzez `EventListenerTracker` w bloku `finally` w przypadku przekroczenia limitu czasu lub błędu rejestracji):

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` oraz `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy` rejestruje każdy ładunek dla jednego zdarzenia i zwraca
`{ events, clear }`. `EventCollector` robi to samo dla wielu zdarzeń
i dodaje asercje:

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

Rejestruje nasłuchy i usuwa je wszystkie jednym wywołaniem — najczęstszą
przyczyną wycieków w zestawie testów jest nasłuch, którego nikt nie odłączył:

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
domyślnie wynosi 3, więc wywołanie przekazujące nierozpoznany klucz nadal wykona się trzy
razy i będzie wyglądać, jakby zadziałało — ta strona wcześniej dokumentowała
`{ attempts: 3 }`, co w ogóle nie jest odczytywane.

`onRetry(error, attempt)` uruchamia się między próbami — to właściwy hook do użycia, gdy
niestabilny test musi poinformować, DLACZEGO ponowił próbę, a nie tylko, że przeszedł.

### `createDeferred()` / `defer()` — obietnica rozwiązywana z zewnątrz {#createdeferred--defer--a-promise-resolved-from-outside}

Dwie postaci tej samej koncepcji, a różnica polega na tym, co otrzymujesz w odpowiedzi:

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()` zwraca czysty obiekt `Deferred<T>` — `{ promise, resolve, reject }`, bez
klasy. `createDeferred()` zwraca `DeferredPromise<T>`, która dodaje jedną rzecz:
getter `isSettled`.

To cała różnica i warto ją jasno zaznaczyć, ponieważ oczywiste przypuszczenie jest
błędne. Drugie wywołanie `resolve` jest ignorowane przez OBA rozwiązania — to zwykła
semantyka Promise, a nie coś dodanego przez klasę. Klasa dodaje możliwość
ZAPYTANIA, czy obietnica została rozstrzygnięta bez jej oczekiwania (`await`), czego
test potrzebuje, gdy musi sprawdzić, że coś JESZCZE się nie wydarzyło.

Używaj `defer()`, chyba że potrzebujesz odpowiedzi na to pytanie.

Oba rozwiązania są właściwe, gdy test musi poczekać na coś sygnalizowanego przez
wywołanie zwrotne, i niewłaściwe, gdy warunek można po prostu odpytywać — do tego
służy `waitFor`, który nie pozostawia zawieszonej obietnicy, jeśli zdarzenie nigdy nie nadejdzie.

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

Zbiera emisje jednego zdarzenia, dopóki `condition(events)` nie zwróci prawdy, a następnie
rozwiązuje się wraz z nimi. Opisane wyżej `waitForEvents` czeka na po jednym z KAŻDEGO nazwanego
zdarzenia; ta funkcja czeka na tyle wystąpień JEDNEGO zdarzenia, ile wymaga warunek.

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

Przesuwa czas do przodu w sposób deterministyczny zamiast używania uśpienia (`install()`,
`restore()`, `tick(ms)`, `getCurrentTime()`, `getPendingCount()`, `clearAll()`,
`reset()`; zauważ, że `setInterval` jest emulowane za pomocą rekurencyjnego `setTimeout`).

## Błędy — `errors.ts` {#errors--errorsts}

Pakiet eksportuje własne klasy błędów:

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

`TimeoutError` jest rzucany przez funkcje pomocnicze oczekiwania, limitu czasu i zdarzeń;
`NotFoundError` jest rzucany przez `PerfTimer.measure`; natomiast `RetryError` to
eksportowana klasa błędu do użytku przez odbiorców (`retry()` ponownie rzuca surowy
ostatni błąd rzucony przez `fn`, zamiast opakowywać go w `RetryError`).

Do asercji, że wywołanie kończy się odrzuceniem, użyj `assertRejects` z
`@omnitron-dev/testing/helpers`:

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), NotFoundError);
```

Zawsze przekazuj oczekiwany ciąg znaków, `RegExp` lub konstruktor błędu jako drugi
argument (pominięcie `expectedError` w wersji `v0.4.47` powoduje błąd, w którym
błąd asercji spełnionej obietnicy jest przechwytywany i połykany).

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

Do wyczerpujących testów automatów stanowych funkcja `verifyFiniteTraces(model, subject, bounds)`
eksploruje ograniczone ślady akcji względem `FiniteTraceModel` (`readTraceBounds()`
odczytuje ograniczenia środowiskowe), a `recordTraceReceipt(report)` zapisuje weryfikowalne
potwierdzenie śladu.

## Warstwa integracyjna dla Titan — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

Tworzy `TestContainer` ze zwykłych obiektów `IModule` z Nexus, providerów oraz
mocków na potrzeby szybkich testów jednostkowych na poziomie kontenera:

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

`TestModule` udostępnia także `mock()`, `stub()`,
`override(token).useValue / useClass / useFactory`, `spy()`, `get()`,
`resetMocks()`, `clearMocks()` oraz `restore()`.

:::warning{title="`createTestModule` oraz `TestModule.createApplication()` w `v0.4.47`"}
- `createTestModule({ modules })` wywołuje bezpośrednio `Container.loadModule`, który
  odczytuje wyłącznie własne pola `module.name` / `module.providers` / `module.imports`
  i ignoruje metadane dekoratora `@Module(...)`. Przekazanie `new AppModule()` dla
  klasy udekorowanej `@Module` rejestruje zero providerów, a przekazanie
  deskryptorów `DynamicModule` bez pola `.name` (takich jak
  `DatabaseTestingModule.forTest(...)` lub `TitanDatabaseModule.forRoot(...)`)
  nie przechodzi sprawdzenia TypeScript i w czasie wykonania rzuca wyjątek
  `Circular module dependency detected: undefined -> undefined`. Klasy `@Module`
  oraz moduły `DynamicModule` należy ładować za pomocą
  `Application.create({ modules: [...], processHandlers: false, disableGracefulShutdown: true })`
  (lub `new Application(...)` + `app.registerModule(...)` + `app.register(..., { override: true })`).
- `TestModule.createApplication()` **nie** uruchamia aplikacji, a w wersji
  `v0.4.47` próbuje ponownie przypisać właściwość `container` obiektu `Application`, która posiada tylko getter
  (`TypeError` w trybie strict ESM). `createTestModule` należy zarezerwować dla
  testów na poziomie kontenera z użyciem `mod.getContainer()`.
:::

`testModule()` działa tak samo, ale oferuje płynny interfejs budującego (`withModule`,
`withProvider`, `withMock`, `withConfig`, `withAutoMock`):

```typescript
const mod = testModule()
  .withModule(UsersNexusModule)
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

Lżejsza nakładka, gdy potrzebujesz samej instancji `Application` (udostępnia również
`TestApplication.create(rootModule, options?)`, `has()`, `getApplication()`,
`getContainer()`, `addCleanup()`, `spyOn()` i `mock()`):

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

Zwróć uwagę na dwa zastrzeżenia dotyczące `TestApplication` w wersji `v0.4.47`: `bootstrap()` przekazuje
`gracefulShutdown: false` (co `Application` ignoruje na rzecz
`disableGracefulShutdown` / `processHandlers`), a `override()` odwołuje się do
nieistniejącej mapy `container.bindings` (`TypeError`); aby czysto nadpisać
providery modułu, użyj `new Application({ processHandlers: false, disableGracefulShutdown: true })`
wraz z `app.registerModule(...)` i `app.register(token, def, { override: true })`
przed wywołaniem `app.start()`.

### Fikstury {#fixtures}

`TestSchemas`, `TestConfigs`, `TestRedisConfigs`, `TestModules`,
`TestData` oraz `TestTiming` to gotowe fikstury dla typowych
struktur — zobacz `packages/testing/src/titan/test-fixtures.ts`.

### Testowanie baz danych, mocki i narzędzia testowe {#database-testing-mocks-and-harnesses}

`@omnitron-dev/testing/titan` eksportuje również narzędzia wyższego poziomu dla baz danych,
mocków kluczowych usług, zestawów testowych menedżera procesów oraz inspekcji kontenera DI:

| Obszar | Eksporty |
| --- | --- |
| **Testowanie baz danych** | `DatabaseTestingModule` (`forTest`, `createIsolatedModule`), `DatabaseTestingService`, `DATABASE_TESTING_SERVICE`, `createTestDatabase`, `withTestDatabase`, `createTestDatabaseConfigs`, `cleanupTestDatabaseConfigs`, `getRecommendedTestDatabase`, `isDockerAvailable` |
| **Mocki usług** | `createMockLogger`, `createMockConfigService`, `createMockRedisManager`, `createMockRedisClient`, `createMockSchedulerService`, `createMockEventBus` |
| **Fikstury Redis** | `createRedisTestFixture`, `cleanupRedisTestFixture`, `waitForRedis`, `createMockRedis`, `resolveTestRedisEndpoint`, `RedisPerformanceTester` |
| **Menedżer procesów** | `TestProcessManager`, `createTestProcessManager`, `MockProcessSpawner`, `AdvancedMockProcessSpawner`, `SimpleMockProcessSpawner`, `MockWorker`, `MockNetronClient`, `MockWorkerHandle` |
| **Narzędzia DI i asercje** | `TestContainer`, `createTestContainer`, `createIsolatedTestContainer`, `TestHarness`, `createTestHarness`, `MockProvider`, `SpyProvider`, `StubProvider`, `assertThrows`, `expectResolution`, `expectRejection`, `expectDependency`, `expectLifecycle` |
| **Narzędzia Nexus DI i kontenera** | `createNexusTestContainer`, `createNexusTestModule`, `NexusTestModule`, `NexusTestModuleBuilder`, `MockProviderDI`, `createMockProvider`, `createAutoMockProvider`, `CallCountExpectation`, `CallArgumentsExpectation`, `NeverCalledExpectation`, `SnapshotContainer`, `IsolatedContainer`, `createTestProvider`, `createTestFactoryProvider`, `createTestClassProvider`, `createTestToken`, `verifyContainerState`, `cleanupTest`, `createTestSuite`, `registerModuleProviders`, `registerProvider`, `createSimpleTestContainer`, `resolveFromModule`, `hasProvider`, `getModuleTokens`, `MockContainer` |

:::note{title="Kolizja nazw z `@omnitron-dev/testing/async`"}
`@omnitron-dev/testing/titan` reeksportuje własne funkcje z Nexus: `waitFor(condition, timeout?, interval?)`
(argumenty pozycyjne, rzuca zwykły `Error`) oraz `createDeferred()` (zwykły obiekt
`{ promise, resolve, reject }` bez `isSettled`), które różnią się od
opartej na `WaitOptions` funkcji `waitFor` i zwracającej `DeferredPromise` funkcji `createDeferred`
eksportowanych z `@omnitron-dev/testing` oraz `@omnitron-dev/testing/async`.
:::

Konkretne przykłady użycia `DatabaseTestingModule.forTest` i `withTestDatabase` znajdziesz w sekcji
[Wzorce integracyjne](./integration.md#database-integration).

## Narzędzia Docker — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

Korzystaj z narzędzi pomocniczych dla baz danych i Redis, gdy test integracyjny wymaga rzeczywistej usługi. Każda fabryka zwraca `DockerContainer` z przypisanymi portami oraz metodą `cleanup()`.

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

Przy ustawieniu `port: 'auto'` odczytaj przypisany port loopback z `container.ports.get(6379)`. Sondy gotowości dla PostgreSQL i MySQL używają protokołu TCP, dzięki czemu tymczasowe gniazdo inicjalizacji nie oznaczy bazy danych jako gotowej. Niestandardowy `waitFor`, który określa zarówno `port`, jak i `healthcheck`, czeka na spełnienie obu warunków.

Wybieraj unikalne nazwy dla testów równoległych. Kolizja nazw kończy się błędem, zanim narzędzie pomocnicze dotknie istniejącego kontenera. Czyszczenie odwołuje się do identyfikatora Docker utworzonego przez menedżera. Możesz podłączyć testy do istniejącej sieci po jej nazwie. Sieć pozostaje pod kontrolą swojego właściciela.

W repozytorium Omnitron polecenie `pnpm test:ci` uruchamia dedykowany projekt Compose, wykonuje zestaw testów przestrzeni roboczej, a następnie usuwa zasoby testowe tego projektu. Niepowodzenie uruchomienia, testów lub sprzątania zwraca niezerowy kod wyjścia. Uruchamiając dwa zestawy testów na tym samym hoście, przypisz różne porty testowe zgodnie z opisem w głównym pliku Compose.

`RedisTestManager` buduje również topologie wielowęzłowe —
`createRedisCluster()`, `createRedisSentinel()` oraz funkcje pomocnicze zarządzające cyklem życia
`withRedis`, `withRedisCluster`, `withRedisSentinel` — natomiast
`DatabaseTestManager` dostarcza dodatkowo `createMySQLContainer`,
`createMariaDBContainer`, `withPostgres` i `withMySQL`, a
`DockerTestManager` (`withContainer` itp.) stanowi niskopoziomowy sterownik współdzielony przez oba menedżery.

W przypadku poleceń kontenera przekaż tablicę, aby zachować dosłowne argumenty, w tym
puste ciągi znaków: `command: ['redis-server', '--save', '']`. Ciąg znaków celowo
uruchamiany jest przez `sh -c`; nigdy nie interpoluj w tej formie niezaufanych wartości. Uruchamianie kontenerów Docker
odbywa się asynchronicznie, więc jeden węzeł nie blokuje sprawdzania gotowości
innego węzła. Jeśli utworzenie klastra zakończy się niepowodzeniem, narzędzie pomocnicze czeka na każdą rozpoczętą próbę utworzenia,
czyści wszystkie zwrócone węzły i usuwa własną sieć. Błędy uruchomienia i sprzątania
pozostają widoczne razem.

## Narzędzia wydajnościowe — `@omnitron-dev/testing/performance` {#performance-helpers--omnitron-devtestingperformance}

```typescript
import { PerfTimer, MemoryLeakDetector } from '@omnitron-dev/testing/performance';

const timer = new PerfTimer();
timer.mark('start');
await parse(LARGE_INPUT);
timer.mark('end');

expect(timer.measure('parse', 'start', 'end')).toBeLessThan(50);
// Repeated runs: timer.getAverage('parse'), timer.getPercentile('parse', 95)
```

Przydatnym wskaźnikiem jest tutaj percentyl z powtarzanych uruchomień: pojedynczy
pomiar czasu zegarowego porównany ze stałym limitem w milisekundach
mierzy w równym stopniu maszynę, co kod. `MemoryLeakDetector` (`measure()`,
`hasLeak(threshold?)`, `getTrend()`, `reset()`) śledzi przyrost sterty w kolejnych
iteracjach (aby uzyskać dokładne odczyty, uruchom Node z flagą `--expose-gc`).

## Narzędzia środowiskowe — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

Współdzielone punkty końcowe dla stosu testowego. Porty celowo różnią się od
domyślnych, aby uruchomienie testów nie mogło połączyć się z własnym Redisem lub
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

Każdą wartość można nadpisać za pomocą odpowiadającej jej zmiennej środowiskowej
(`TEST_REDIS_HOST`, `TEST_REDIS_PORT`, `TEST_POSTGRES_HOST`,
`TEST_POSTGRES_PORT`, `TEST_POSTGRES_USER`, `TEST_POSTGRES_PASSWORD`,
`TEST_POSTGRES_DB` — każda z nich jest również eksportowana jako stała z
`@omnitron-dev/testing/env`).

W testach bazodanowych używaj współdzielonego `TEST_POSTGRES_URL` zamiast powtarzania
stałego portu. Jawnie ustawione `TEST_POSTGRES_URL` ma pierwszeństwo; dotychczasowa
zmienna CI `TEST_DATABASE_URL` nadal jest akceptowana przez współdzielony resolver.
`testPostgresUrl(name)` zmienia wyłącznie nazwę bazy danych i zachowuje wybrany
serwer, dane uwierzytelniające oraz opcje zapytania. Sondy integracyjne PostgreSQL w Omnitron
kończą CI błędem, gdy ta usługa testowa jest niedostępna. Uruchomienia lokalne oznaczają dotknięte
zestawy jako pominięte i wyjaśniają, jak uruchomić infrastrukturę testową.

Testy w przestrzeni roboczej korzystają ze ścisłego trybu zmiennych środowiskowych w Turbo. Zadeklarowane ustawienia `TEST_*`,
`OMNITRON_TEST_*`, `OMNITRON_HOME` oraz `USE_MOCK_REDIS` docierają do procesów testowych
i wpływają na ich klucze cache. Ustawienia połączenia z Dockerem oraz katalogi tymczasowe
są przekazywane jawnie. Niestandardowy port testowy wybiera zatem ten sam
punkt końcowy zarówno w bezpośrednim teście pakietu, jak i w pełnym poleceniu dla przestrzeni roboczej.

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
> `globals: true` w swojej konfiguracji Vitest (lub użyć jawnych importów z Vitest w
> zestawach uruchamianych wyłącznie w Node).

Gdy testy włączają zmienne globalne, zadeklaruj `"types": ["node", "vitest/globals"]` w
ich konfiguracji TypeScript. Rozwiązywanie pakietów obsługuje zarówno płaski (hoisted), jak i
izolowany układ zależności; jawne dołączenie `node_modules/vitest/globals.d.ts`
zakłada jeden konkretny układ. Omnitron współdzieli te opcje poprzez
`tsconfig.vitest.json`. Plik `tsBuildInfoFile` dla testów trzymaj oddzielnie od cache
budowania, aby sprawdzanie przyrostowe nie mogło ponownie użyć diagnostyki z innego zestawu plików.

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

- **Używaj `createTestModule` (lub `TestApplication`)** w każdym teście, który dotyka
  wielu modułów — konfiguruje prawdziwe DI i czysto sprząta przez `cleanup()`.
- **Nadpisuj na granicach systemu**, a nie w środku. Nadpisuj
  usługę wysyłki e-mail (granica zewnętrzna), a nie wewnętrzny
  serwis.
- **Wybierz właściwe narzędzie bazodanowe:** `createTestDatabase({ forceSqlite: true })`
  lub `withTestDatabase` dla szybkich testów SQLite; `DatabaseTestingModule.forTest`
  z `TEST_POSTGRES_URL` albo `DatabaseTestManager.createPostgresContainer`,
  gdy zachowanie zależy od rzeczywistej semantyki Postgresa (RLS, blokady doradcze, jsonb).
- **`waitForEvents` / `createEventSpy`** do asercji zdarzeń; unikaj `setTimeout`.
- **Używaj `assertRejects` (`@omnitron-dev/testing/helpers`) lub `assertThrows`
  (`@omnitron-dev/testing/titan`)** zamiast `try/catch + expect.fail` —
  jest to czytelniejsze i przechwytuje więcej informacji.

## Antywzorce {#anti-patterns}

- **Usypianie testu w oczekiwaniu na rozwiązanie promisów.** Użyj `flushPromises`, `waitFor` lub
  `waitForCondition`.
- **Współdzielona instancja `Application` między testami** bez odpowiedniego resetu.
  Zmutowany stan DI wycieka między testami.
- **Prawdziwa sieć w testach jednostkowych.** Używaj mocków; prawdziwą sieć zostaw dla
  testów integracyjnych / E2E.
- **Testy zależne od kolejności.** Vitest uruchamia testy równolegle;
  test zależny od kolejności to przyszły niestabilny test.

## Zobacz także {#see-also}

- [Przegląd testowania](./index.md) — piramida testów i kiedy czego używać
- [Wzorce integracyjne](./integration.md) — `createTestModule` i gotowe schematy dla baz danych
- [Testowanie wielośrodowiskowe](./cross-runtime.md) — Node + Bun + Deno
- [Testowanie komponentów React](./react.md) — wzorce `TestNetronProvider`
- [common — narzędzia do promisów](../utilities/common.md#promise-helpers) — elementy składowe, na których opiera się `testing`
