---
sidebar_position: 2
id: "pl/testing/testing-package"
slug: "/pl/docs/testing/testing-package"
title: "Pakiet @omnitron-dev/testing"
description: "Narzędzia testowe działające w wielu środowiskach uruchomieniowych — asynchroniczne funkcje pomocnicze, adaptery środowisk i typy mocków."
locale: "pl"
canonicalId: "testing/testing-package"
canonicalSha256: "d212061cef2802e7"
---

# @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

Narzędzia pomocnicze do testów międzyśrodowiskowych. Ten sam kod źródłowy testów uruchamia się w środowiskach **Vitest** (Node + Bun) oraz **Deno test**. Pakiet dostarcza typowane prymitywy mocków, asynchroniczne funkcje pomocnicze, wykrywanie środowiska uruchomieniowego oraz integrację testową specyficzną dla Titan.

Zweryfikowano na podstawie `packages/testing/src/`.

## Zawartość pakietu {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — funkcje pomocnicze dla Promise, timerów i zdarzeń w testach
- `docker/` — funkcje pomocnicze do uruchamiania Postgres / Redis w testach
- `helpers/` — ogólne funkcje pomocnicze do testów
- `performance/` — narzędzia do benchmarków i pomiaru opóźnień
- `runtime/` — adaptery środowisk uruchomieniowych (vitest / jest / bun / deno)
- `titan/` — narzędzia testowe specyficzne dla Titan (Application, nadpisywanie DI)
- `env.ts` — funkcje pomocnicze do konfiguracji środowiska testowego
- `errors.ts` — funkcje pomocnicze do dopasowywania błędów
- `globals.d.ts` — obiekty globalne Vitest / Jest (bez konieczności importu)
:::

## Wykrywanie środowiska uruchomieniowego {#runtime-detection}

```typescript
import { RUNTIME, loadRuntimeAdapter } from '@omnitron-dev/testing';

RUNTIME;                        // 'node' | 'bun' | 'deno'

const adapter = await loadRuntimeAdapter();
adapter.test('my test', () => { /* ... */ });
adapter.expect(actual).toBe(expected);
```

Ta sama ścieżka kodu testowego działa bez zmian w Node + Bun (przez Vitest) oraz w Deno (przez natywne `Deno.test`) dla `describe`, `it`, `test`, `expect`, czterech hooków oraz `fakeTimers` — test powierzchni API w pakiecie kończy się niepowodzeniem, jeśli trzy adaptery przestaną być ze sobą spójne.

**Wyjątkiem jest mockowanie**: w Node i Bun służy do tego `vi`, a w Deno `mockFn`. Jeśli test wykorzystuje mocki, ta część nie jest przenośna w niezmienionej postaci.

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

## Asynchroniczne funkcje pomocnicze — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

Reeksportowane również z głównego punktu wejścia pakietu.

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

Odpytuje do momentu, aż predykat zwróci wartość true, lub rzuca wyjątek po upływie limitu czasu:

```typescript
import { waitFor } from '@omnitron-dev/testing';

await waitFor(() => queue.size === 0, {
  timeout: 5_000,
  interval: 50,
  message: 'queue did not drain',
});
```

Wartości domyślne: limit czasu 5 s, interwał 50 ms, komunikat `'Condition not met'`. `waitForCondition(fn, timeout, interval)` wykonuje to samo sprawdzenie z argumentami pozycyjnymi.

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

Oczekuje jednocześnie na kilka zdarzeń z emitera i rozwiązuje obietnicę ich ładunkami (payloads) w żądanej kolejności:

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

Rejestruje nasłuchiwacze (listeners) i usuwa je wszystkie jednym wywołaniem — najczęstszą przyczyną wycieków w zestawie testów jest nieodłączony nasłuchiwacz:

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

`RetryOptions` ma postać `{ retries?, delay?, backoff?, onRetry? }`. `retries` ma domyślnie wartość 3, więc wywołanie przekazujące nierozpoznany klucz nadal wykona się trzy razy i będzie wyglądało, jakby zadziałało — ta strona wcześniej dokumentowała `{ attempts: 3 }`, co w ogóle nie jest odczytywane.

`onRetry(error, attempt)` uruchamia się między próbami — to właściwy hook do użycia, gdy niestabilny (flaky) test musi poinformować, DLACZEGO ponowił próbę, a nie tylko o tym, że ostatecznie przeszedł.

### `createDeferred()` / `defer()` — obietnica rozwiązywana z zewnątrz {#createdeferred--defer--a-promise-resolved-from-outside}

Dwie formy realizacji tego samego pomysłu, a różnica polega na tym, co otrzymujesz z powrotem:

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()` zwraca czyste `Deferred<T>` — `{ promise, resolve, reject }`, bez klasy. `createDeferred()` zwraca `DeferredPromise<T>`, które dodaje jedną rzecz: getter `isSettled`.

To cała różnica i warto ją jasno podkreślić, ponieważ oczywiste przypuszczenie jest błędne. Drugie wywołanie `resolve` jest ignorowane przez OBA rozwiązania — to zwykła semantyka Promise, a nie coś dodawanego przez klasę. Klasa dodaje możliwość ZAPYTANIA, czy obietnica została już rozstrzygnięta (settled), bez oczekiwania na nią, czego test potrzebuje, gdy musi sprawdzić, że coś JESZCZE nie nastąpiło.

Użyj `defer()`, chyba że potrzebujesz odpowiedzi na to pytanie.

Każde z nich jest właściwym rozwiązaniem, gdy test musi poczekać na coś sygnalizowanego przez wywołanie zwrotne (callback), a niewłaściwym, gdy warunek można po prostu odpytać — do tego służy `waitFor`, które nie pozostawia wiszącej obietnicy, jeśli zdarzenie nigdy nie nadejdzie.

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

Zbiera emisje jednego zdarzenia, dopóki `condition(events)` nie zwróci true, po czym rozwiązuje obietnicę zebraną listą. Opisane wyżej `waitForEvents` czeka na po jednym z KAŻDEGO wskazanego zdarzenia; ta funkcja czeka na tyle wystąpień JEDNEGO zdarzenia, ile wymaga warunek.

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

Przesuwa czas do przodu w sposób deterministyczny zamiast usypiania.

## Błędy — `errors.ts` {#errors--errorsts}

Pakiet eksportuje własne typy błędów, rzucane przez powyższe funkcje pomocnicze:

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

Aby sprawdzić w asercji, że wywołanie zostaje odrzucone, użyj `assertRejects` z `@omnitron-dev/testing/helpers`:

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), NotFoundError);
```

Funkcja akceptuje ciąg znaków, wyrażenie RegExp lub konstruktor błędu.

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

const dir = await createTempDir();
afterEach(() => cleanupTempDir(dir));

const restore = suppressConsole();   // silence console.* for one test
restore();

await withFixture(myFixture, async (instance) => { /* … */ });
```

W przypadku wyczerpujących testów automatów stanowych `verifyFiniteTraces(model, subject, bounds)` bada ograniczone ślady akcji względem `FiniteTraceModel` (`readTraceBounds()` odczytuje ograniczenia środowiskowe), a `recordTraceReceipt(report)` zapisuje weryfikowalne potwierdzenie śladu (trace receipt).

## Integracja specyficzna dla Titan — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

Buduje kontener z Twoimi modułami, dostawcami (providers) i mockami oraz może utworzyć z niego instancję `Application`:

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

`resetMocks()`, `clearMocks()` i `restore()` zarządzają stanem mocków między testami; `createApplication()` zwraca uruchomioną instancję `Application`, gdy test wymaga pełnego cyklu życia.

`testModule()` robi to samo, oferując płynny interfejs budowniczego (fluent builder):

```typescript
const mod = testModule()
  .withModule(AppModule)
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

Lżejsza klasa opakowująca, gdy potrzebujesz bezpośrednio samej instancji Application:

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

### Dane testowe (Fixtures) {#fixtures}

`TestSchemas`, `TestConfigs`, `TestRedisConfigs`, `TestModules`, `TestData` oraz `TestTiming` to gotowe fikstury (fixtures) dla typowych struktur — zobacz `packages/testing/src/titan/test-fixtures.ts`.

### Testowanie baz danych, mocki i środowiska testowe (harnesses) {#database-testing-mocks-and-harnesses}

`@omnitron-dev/testing/titan` eksportuje również narzędzia pomocnicze wyższego poziomu do obsługi baz danych, mocków podstawowych usług, zestawów testowych menedżera procesów oraz inspekcji kontenera DI:

| Obszar | Eksporty |
| --- | --- |
| **Testowanie baz danych** | `DatabaseTestingModule` (`forTest`, `createIsolatedModule`), `DatabaseTestingService`, `DATABASE_TESTING_SERVICE`, `createTestDatabase`, `withTestDatabase`, `createTestDatabaseConfigs`, `cleanupTestDatabaseConfigs`, `getRecommendedTestDatabase`, `isDockerAvailable` |
| **Mocki usług** | `createMockLogger`, `createMockConfigService`, `createMockRedisManager`, `createMockRedisClient`, `createMockSchedulerService`, `createMockEventBus` |
| **Fikstury Redis** | `createRedisTestFixture`, `cleanupRedisTestFixture`, `waitForRedis`, `createMockRedis`, `resolveTestRedisEndpoint`, `RedisPerformanceTester` |
| **Menedżer procesów** | `TestProcessManager`, `createTestProcessManager`, `MockProcessSpawner`, `AdvancedMockProcessSpawner`, `SimpleMockProcessSpawner`, `MockWorker`, `MockNetronClient`, `MockWorkerHandle` |
| **Środowiska i asercje DI** | `TestContainer`, `createTestContainer`, `createIsolatedTestContainer`, `TestHarness`, `createTestHarness`, `MockProvider`, `SpyProvider`, `StubProvider`, `assertThrows`, `expectResolution`, `expectRejection`, `expectDependency`, `expectLifecycle` |

Zobacz [Wzorce integracji](./integration.md#database-integration), aby poznać konkretne przykłady użycia `DatabaseTestingModule.forTest` oraz `withTestDatabase`.

## Narzędzia pomocnicze Docker — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

Użyj narzędzi pomocniczych dla baz danych i Redis, gdy test integracyjny wymaga prawdziwej usługi. Każda fabryka zwraca `DockerContainer` z przypisanymi portami oraz metodą `cleanup()`.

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

Przy ustawieniu `port: 'auto'` odczytaj przypisany port loopback za pomocą `container.ports.get(6379)`. Sondy gotowości dla PostgreSQL i MySQL korzystają z protokołu TCP, aby tymczasowe gniazdo inicjalizacyjne nie mogło przedwcześnie oznaczyć bazy danych jako gotowej. Niestandardowe `waitFor`, które określa zarówno `port`, jak i `healthcheck`, czeka na spełnienie obu warunków.

Wybieraj unikalne nazwy dla testów uruchamianych równolegle. Kolizja nazw kończy się błędem, zanim narzędzie pomocnicze zdąży dotknąć istniejącego kontenera. Czyszczenie odnosi się do identyfikatora Docker utworzonego przez menedżer. Możesz podłączyć testy do istniejącej sieci po jej nazwie — sieć pozostaje pod kontrolą swojego właściciela.

W repozytorium Omnitron polecenie `pnpm test:ci` uruchamia dedykowany projekt Compose, wykonuje zestaw testów przestrzeni roboczej i usuwa zasoby testowe tego projektu. Niepowodzenie uruchomienia, testów lub sprzątania zwraca niezerowy kod wyjścia. Uruchamiając dwa zestawy testów na tym samym hoście, przypisz różne porty testowe zgodnie z opisem w głównym pliku Compose.

`RedisTestManager` buduje również topologie wielowęzłowe — `createRedisCluster()` i `createRedisSentinel()` — a `DockerTestManager` jest niskopoziomowym sterownikiem wykorzystywanym przez oba pozostałe menedżery.

W przypadku poleceń kontenera przekaż tablicę, aby zachować dosłowne argumenty, w tym puste ciągi znaków: `command: ['redis-server', '--save', '']`. Ciąg znaków jest celowo uruchamiany przez `sh -c`; nigdy nie interpoluj niezaufanych wartości w tej formie. Uruchamianie kontenerów Docker odbywa się asynchronicznie, więc jeden węzeł nie może blokować sprawdzania gotowości innego węzła. Jeśli utworzenie klastra nie powiedzie się, narzędzie pomocnicze czeka na zakończenie każdej rozpoczętej próby utworzenia, czyści wszystkie zwrócone węzły i usuwa własną sieć. Błędy uruchamiania i sprzątania pozostają widoczne jednocześnie.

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

W tym przypadku przydatnym wskaźnikiem jest percentyl z powtarzanych uruchomień: pojedynczy pomiar czasu zegarowego porównany ze sztywnym limitem w milisekundach mierzy w równym stopniu maszynę, co sam kod.

## Narzędzia środowiskowe — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

Współdzielone punkty końcowe (endpoints) stosu testowego. Porty celowo różnią się od domyślnych, aby uruchomienie testów nie mogło połączyć się z własnym Redis lub Postgres programisty:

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

Każdą wartość można nadpisać odpowiednią zmienną środowiskową (`TEST_REDIS_HOST`, `TEST_REDIS_PORT`, `TEST_POSTGRES_*`).

W testach baz danych używaj współdzielonej zmiennej `TEST_POSTGRES_URL` zamiast powtarzania stałego portu. Jawnie podana zmienna `TEST_POSTGRES_URL` ma pierwszeństwo; dotychczasowa zmienna CI `TEST_DATABASE_URL` nadal jest akceptowana przez współdzielony mechanizm rozwiązywania adresów. `testPostgresUrl(name)` zmienia jedynie nazwę bazy danych, zachowując wybrany serwer, poświadczenia oraz opcje zapytania. Testy integracyjne PostgreSQL w Omnitron powodują błąd w CI, gdy ta usługa testowa jest niedostępna. Uruchomienia lokalne oznaczają powiązane zestawy testów jako pominięte i wyjaśniają, jak uruchomić infrastrukturę testową.

Testy przestrzeni roboczej korzystają ze ścisłego trybu środowiska w Turbo. Zadeklarowane ustawienia `TEST_*`, `OMNITRON_TEST_*`, `OMNITRON_HOME` oraz `USE_MOCK_REDIS` docierają do procesów testowych i wpływają na ich klucze pamięci podręcznej (cache keys). Ustawienia połączenia Docker i katalogi tymczasowe są przekazywane jawnie. Dzięki temu niestandardowy port testowy wybiera ten sam punkt końcowy zarówno w bezpośrednim teście pakietu, jak i w pełnym poleceniu dla przestrzeni roboczej.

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
    globals:       false,             // explicit imports
  },
});
```

Gdy testy włączają zmienne globalne, zadeklaruj `"types": ["node", "vitest/globals"]` w ich konfiguracji TypeScript. Rozwiązywanie pakietów obsługuje zarówno płaskie (hoisted), jak i izolowane układy zależności; jawne dołączenie `node_modules/vitest/globals.d.ts` zakłada tylko jeden układ. Omnitron współdzieli te opcje poprzez `tsconfig.vitest.json`. Utrzymuj testowy plik `tsBuildInfoFile` oddzielony od pamięci podręcznej budowania, aby przyrostowe sprawdzanie typów nie mogło ponownie użyć diagnostyki z innego zestawu plików.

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

- **Używaj `createTestModule` (lub `TestApplication`)** w każdym teście, który obejmuje
  wiele modułów — konfiguruje prawdziwe DI i czysto zwalnia zasoby przez `cleanup()`.
- **Nadpisuj na granicach systemu**, a nie w środku. Nadpisz
  mailer (zewnętrzna granica), a nie wewnętrzny
  serwis.
- **Wybierz właściwy helper bazodanowy:** `createTestDatabase({ forceSqlite: true })`
  lub `withTestDatabase` do szybkich testów SQLite; `DatabaseTestingModule.forTest`
  z `TEST_POSTGRES_URL` lub `DatabaseTestManager.createPostgresContainer`,
  gdy zachowanie zależy od prawdziwej semantyki Postgresa (RLS, advisory locks, jsonb).
- **`waitForEvents` / `createEventSpy`** do asercji na zdarzeniach; unikaj `setTimeout`.
- **Używaj `assertRejects` (`@omnitron-dev/testing/helpers`) lub `assertThrows`
  (`@omnitron-dev/testing/titan`)** zamiast `try/catch + expect.fail` —
  są czytelniejsze i zbierają więcej informacji.

## Antywzorce {#anti-patterns}

- **Używanie sleep w oczekiwaniu na rozwiązanie Promise.** Użyj `flushPromises`, `waitFor` lub
  `waitForCondition`.
- **Współdzielona instancja `Application` między testami** bez odpowiedniego resetu.
  Zmodyfikowany stan DI wycieka między testami.
- **Prawdziwa sieć w testach jednostkowych.** Używaj mocków; prawdziwą sieć zostaw dla
  testów integracyjnych / E2E.
- **Testy zależne od kolejności.** Vitest uruchamia testy równolegle; test
  zależny od kolejności to przyszłe źródło niestabilności (flaky test).

## Zobacz także {#see-also}

- [Przegląd testowania](./index.md) — piramida testów i kiedy czego używać
- [Wzorce integracyjne](./integration.md) — `createTestModule` i przepisy dla baz danych
- [Testowanie międzyśrodowiskowe](./cross-runtime.md) — Node + Bun + Deno
- [Testowanie komponentów React](./react.md) — wzorce `TestNetronProvider`
- [common — pomocnicze funkcje dla Promise](../utilities/common.md#promise-helpers) — elementy składowe, na których opiera się `testing`
