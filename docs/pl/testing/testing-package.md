---
sidebar_position: 2
id: "pl/testing/testing-package"
slug: "/pl/docs/testing/testing-package"
title: "Pakiet @omnitron-dev/testing"
description: "Wielośrodowiskowe narzędzia testowe — asynchroniczne funkcje pomocnicze, adaptery środowisk uruchomieniowych, typy mocków."
locale: "pl"
canonicalId: "testing/testing-package"
canonicalSha256: "55742b6b4e59350c"
---

# Pakiet @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

Wielośrodowiskowe funkcje pomocnicze do testów. Ten sam kod testów działa w
**Vitest** (Node + Bun) oraz **Deno test**. Pakiet udostępnia typowane
prymitywy do mockowania, asynchroniczne funkcje pomocnicze, wykrywanie środowiska
uruchomieniowego oraz warstwę integracyjną do testów w Titan.

Zweryfikowano na podstawie `packages/testing/src/`.

## Co zawiera pakiet {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — Funkcje pomocnicze dla Promise, timerów i zdarzeń w testach
- `docker/` — Funkcje pomocnicze do uruchamiania Postgres / Redis w testach
- `helpers/` — Ogólne funkcje pomocnicze do testów
- `performance/` — Benchmarki i narzędzia do pomiaru opóźnień
- `runtime/` — Adaptery środowisk uruchomieniowych (Node/Vitest, Bun, Deno)
- `titan/` — Narzędzia testowe specyficzne dla Titan (`Application`, nadpisywanie DI)
- `env.ts` — Funkcje pomocnicze do konfiguracji środowiska testowego
- `errors.ts` — Funkcje pomocnicze do dopasowywania błędów
- `globals.d.ts` — Globalne typy Vitest / Jest (bez konieczności importu)
:::

## Wykrywanie środowiska uruchomieniowego {#runtime-detection}

```typescript
import { RUNTIME, loadRuntimeAdapter } from '@omnitron-dev/testing';

RUNTIME;                        // 'node' | 'bun' | 'deno'

const adapter = await loadRuntimeAdapter();
adapter.test('my test', () => { /* ... */ });
adapter.expect(actual).toBe(expected);
```

Ta sama ścieżka kodu testowego działa bez zmian w Node + Bun (poprzez Vitest)
oraz w Deno (poprzez natywne `Deno.test`) w zakresie `describe`, `it`, `test`,
`expect`, czterech hooków oraz `fakeTimers` — test powierzchniowy API w pakiecie
zakończy się błędem, jeśli te trzy adaptery zaczną się od siebie różnić.

**Wyjątkiem jest mockowanie**: w Node i Bun jest to `vi`, natomiast w Deno
`mockFn`. Jeśli test wykorzystuje mocki, ta część nie jest przenośna bez
modyfikacji.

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

## Asynchroniczne funkcje pomocnicze — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

Reeksportowane również z głównego punktu wejścia pakietu.

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

Odpytuje cyklicznie, aż predykat zwróci wartość true, albo rzuca wyjątek po
upływie limitu czasu:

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

Oczekuje jednocześnie na kilka zdarzeń z emitera, rozwiązując Promise z ich
ładunkami (payloadami) w żądanej kolejności:

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` oraz `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy` rejestruje każdy ładunek (payload) dla jednego zdarzenia i
zwraca `{ events, clear }`. `EventCollector` robi to samo dla wielu zdarzeń
oraz dodaje metody asercji:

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

Rejestruje nasłuchiwacze (listenery) i usuwa je wszystkie jednym wywołaniem —
najczęstszą przyczyną wycieków w zestawie testów jest nasłuchiwacz, którego nikt
nie odłączył:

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

`RetryOptions` ma postać `{ retries?, delay?, backoff?, onRetry? }`. Domyślna
wartość `retries` wynosi 3, więc wywołanie z nierozpoznanym kluczem i tak wykona
się trzy razy i będzie sprawiać wrażenie działającego — ta strona wcześniej
dokumentowała `{ attempts: 3 }`, które w ogóle nie jest odczytywane.

`onRetry(error, attempt)` wywołuje się między próbami — to właściwy hook do
użycia, gdy niestabilny test musi zakomunikować, DLACZEGO ponowił próbę, a nie
tylko że ostatecznie przeszedł.

### `createDeferred()` / `defer()` — Promise rozwiązywana z zewnątrz {#createdeferred--defer--a-promise-resolved-from-outside}

Dwa warianty tej samej koncepcji — różnią się tym, co otrzymujesz w odpowiedzi:

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()` zwraca prosty obiekt `Deferred<T>` — `{ promise, resolve, reject }`,
bez klasy. `createDeferred()` zwraca `DeferredPromise<T>`, który dodaje jedną
rzecz: getter `isSettled`.

To cała różnica i warto ją wyraźnie podkreślić, ponieważ pierwsze intuicyjne
skojarzenie bywa błędne. Drugie wywołanie `resolve` jest ignorowane przez OBA
rozwiązania — to standardowa semantyka Promise, a nie coś dodawanego przez
klasę. Klasa dodaje możliwość SPRAWDZENIA, czy Promise został już rozstrzygnięty
(settled), bez oczekiwania na niego, czego test potrzebuje, gdy musi upewnić
się, że coś JESZCZE się nie wydarzyło.

Użyj `defer()`, chyba że potrzebujesz odpowiedzi na to pytanie.

Oba rozwiązania sprawdzają się świetnie, gdy test musi poczekać na sygnał z
callbacka, ale są złym wyborem, gdy warunek można po prostu cyklicznie
odpytywać — do tego służy `waitFor`, które nie pozostawia wiszącej Promise, jeśli
zdarzenie nigdy nie nadejdzie.

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

Zbiera emisje pojedynczego zdarzenia do momentu, aż `condition(events)` zwróci
wartość true, a następnie rozwiązuje Promise zebranymi danymi. Opisana wyżej
funkcja `waitForEvents` czeka na po jednym wystąpieniu KAŻDEGO z nazwanych
zdarzeń; ta natomiast czeka na tyle wystąpień JEDNEGO zdarzenia, ile wymaga
warunek.

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

Pozwala deterministycznie przesuwać czas do przodu zamiast usypiać wykonanie.

## Błędy — `errors.ts` {#errors--errorsts}

Pakiet eksportuje własne typy błędów rzucane przez powyższe funkcje pomocnicze:

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

Aby sprawdzić, czy wywołanie odrzuca Promise, użyj `assertRejects` z
`@omnitron-dev/testing/helpers`:

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), NotFoundError);
```

Funkcja przyjmuje ciąg znaków, wyrażenie RegExp lub konstruktor błędu.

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

Do wyczerpujących testów automatów stanowych funkcja
`verifyFiniteTraces(model, subject, bounds)` eksploruje ograniczone ślady akcji
względem `FiniteTraceModel` (`readTraceBounds()` odczytuje limity ze zmiennych
środowiskowych), a `recordTraceReceipt(report)` zapisuje weryfikowalne
potwierdzenie wykonania śladu.

## Integracja testowa dla Titan — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

Buduje kontener z Twoimi modułami, dostawcami (providerami) oraz mockami i
potrafi utworzyć na jego podstawie instancję `Application`:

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

`resetMocks()`, `clearMocks()` oraz `restore()` zarządzają stanem mocków między
testami; `createApplication()` zwraca uruchomioną instancję `Application`, gdy
test wymaga pełnego cyklu życia aplikacji.

`testModule()` zapewnia to samo z wykorzystaniem płynnego interfejsu typu
builder:

```typescript
const mod = testModule()
  .withModule(new AppModule())
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

Lżejsza nakładka, gdy potrzebujesz samej instancji Application:

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

### Fikstury {#fixtures}

`TestSchemas`, `TestConfigs`, `TestRedisConfigs`, `TestModules`,
`TestData` oraz `TestTiming` to gotowe fikstury dla typowych struktur danych —
zobacz `packages/testing/src/titan/test-fixtures.ts`.

### Testowanie baz danych, mocki i narzędzia testowe (harnessy) {#database-testing-mocks-and-harnesses}

`@omnitron-dev/testing/titan` eksportuje również wysokopoziomowe funkcje
pomocnicze dla baz danych, mocki podstawowych usług, zestawy narzędzi dla
menedżera procesów oraz inspekcję kontenera DI:

| Obszar | Eksporty |
| --- | --- |
| **Testowanie baz danych** | `DatabaseTestingModule` (`forTest`, `createIsolatedModule`), `DatabaseTestingService`, `DATABASE_TESTING_SERVICE`, `createTestDatabase`, `withTestDatabase`, `createTestDatabaseConfigs`, `cleanupTestDatabaseConfigs`, `getRecommendedTestDatabase`, `isDockerAvailable` |
| **Mocki usług** | `createMockLogger`, `createMockConfigService`, `createMockRedisManager`, `createMockRedisClient`, `createMockSchedulerService`, `createMockEventBus` |
| **Fikstury Redis** | `createRedisTestFixture`, `cleanupRedisTestFixture`, `waitForRedis`, `createMockRedis`, `resolveTestRedisEndpoint`, `RedisPerformanceTester` |
| **Menedżer procesów** | `TestProcessManager`, `createTestProcessManager`, `MockProcessSpawner`, `AdvancedMockProcessSpawner`, `SimpleMockProcessSpawner`, `MockWorker`, `MockNetronClient`, `MockWorkerHandle` |
| **Harnessy i asercje DI** | `TestContainer`, `createTestContainer`, `createIsolatedTestContainer`, `TestHarness`, `createTestHarness`, `MockProvider`, `SpyProvider`, `StubProvider`, `assertThrows`, `expectResolution`, `expectRejection`, `expectDependency`, `expectLifecycle` |

Zobacz [Wzorce integracji](./integration.md#database-integration), aby poznać
konkretne przykłady użycia `DatabaseTestingModule.forTest` oraz `withTestDatabase`.

## Funkcje pomocnicze dla Dockera — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

Używaj funkcji pomocniczych dla baz danych i Redis, gdy test integracyjny wymaga rzeczywistej usługi. Każda fabryka zwraca `DockerContainer` z przypisanymi portami oraz metodą `cleanup()`.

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

Przy ustawieniu `port: 'auto'` odczytaj przypisany port interfejsu loopback za pomocą `container.ports.get(6379)`. Sondy gotowości dla PostgreSQL i MySQL korzystają z TCP, dzięki czemu tymczasowe gniazdo inicjalizacyjne nie oznaczy bazy danych jako gotowej. Własna konfiguracja `waitFor`, określająca zarówno `port`, jak i `healthcheck`, oczekuje na spełnienie obu warunków.

Dla testów uruchamianych równolegle wybieraj unikalne nazwy. Kolizja nazw powoduje błąd, zanim funkcja pomocnicza zdąży naruszyć istniejący kontener. Czyszczenie zasobów odwołuje się do identyfikatora Docker ID utworzonego przez menedżera. Możesz podłączyć testy do istniejącej sieci po jej nazwie. Sieć pozostaje pod kontrolą jej właściciela.

W repozytorium Omnitron polecenie `pnpm test:ci` uruchamia dedykowany projekt Compose, wykonuje zestaw testów przestrzeni roboczej i usuwa zasoby testowe tego projektu. Błąd podczas uruchamiania, wykonywania testów lub sprzątania zwraca niezerowy kod wyjścia. Jeśli uruchamiasz dwa zestawy testów na tym samym hoście, przypisz różne porty testowe zgodnie z opisem w głównym pliku Compose.

`RedisTestManager` buduje również topologie wielowęzłowe —
`createRedisCluster()` oraz `createRedisSentinel()` — natomiast
`DockerTestManager` jest niskopoziomowym sterownikiem wykorzystywanym przez oba
pozostałe menedżery.

W przypadku poleceń kontenera przekazuj tablicę, aby zachować dosłowne
argumenty, w tym puste ciągi znaków: `command: ['redis-server', '--save', '']`.
Przekazanie ciągu znaków celowo uruchamia polecenie przez `sh -c`; nigdy nie
interpoluj w tej formie niezaufanych wartości. Uruchamianie kontenerów Dockera
odbywa się asynchronicznie, więc jeden węzeł nie może blokować sprawdzania
gotowości innego węzła. Jeśli tworzenie klastra nie powiedzie się, funkcja
pomocnicza czeka na zakończenie wszystkich podjętych prób utworzenia, czyści
wszystkie zwrócone węzły i usuwa własną sieć. Błędy uruchamiania oraz błędy
czyszczenia pozostają widoczne jednocześnie.

## Funkcje pomocnicze do pomiaru wydajności — `@omnitron-dev/testing/performance` {#performance-helpers--omnitron-devtestingperformance}

```typescript
import { PerfTimer, MemoryLeakDetector } from '@omnitron-dev/testing/performance';

const timer = new PerfTimer();
timer.mark('start');
await parse(LARGE_INPUT);
timer.mark('end');

expect(timer.measure('parse', 'start', 'end')).toBeLessThan(50);
// Repeated runs: timer.getAverage('parse'), timer.getPercentile('parse', 95)
```

Przydatną miarą jest tutaj percentyl z wielokrotnych uruchomień: pojedynczy
pomiar czasu rzeczywistego (wall-clock) porównany ze sztywnym limitem w
milisekundach mierzy w równym stopniu wydajność maszyny, co samego kodu.

## Funkcje pomocnicze dla zmiennych środowiskowych — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

Współdzielone punkty końcowe (endpointy) dla stosu testowego. Porty celowo
różnią się od wartości domyślnych, aby uruchomienie testów nie połączyło się
z lokalnym serwerem Redis lub Postgres programisty:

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
(`TEST_REDIS_HOST`, `TEST_REDIS_PORT`, `TEST_POSTGRES_*`).

W testach bazodanowych używaj współdzielonej zmiennej `TEST_POSTGRES_URL` zamiast
powtarzania stałego numeru portu. Jawnie ustawiona zmienna `TEST_POSTGRES_URL`
ma pierwszeństwo; istniejąca zmienna CI `TEST_DATABASE_URL` nadal jest
akceptowana przez współdzielony mechanizm rozwiązywania adresów.
`testPostgresUrl(name)` zmienia wyłącznie nazwę bazy danych, zachowując wybrany
serwer, dane uwierzytelniające oraz parametry zapytania. Sondy integracyjne
PostgreSQL w Omnitron powodują błąd CI, gdy ta usługa testowa jest niedostępna.
Lokalne uruchomienia oznaczają powiązane zestawy testów jako pominięte i
wyjaśniają, jak uruchomić infrastrukturę testową.

Testy w przestrzeni roboczej korzystają ze ścisłego trybu zmiennych
środowiskowych Turbo. Zadeklarowane ustawienia `TEST_*`, `OMNITRON_TEST_*`,
`OMNITRON_HOME` oraz `USE_MOCK_REDIS` docierają do procesów testowych i wpływają
na ich klucze pamięci podręcznej (cache). Ustawienia połączenia z Dockerem oraz
katalogi tymczasowe są przekazywane jawnie. Niestandardowy port testowy wybiera
zatem ten sam punkt końcowy zarówno w bezpośrednim teście pakietu, jak i w
pełnym poleceniu dla całej przestrzeni roboczej.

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

> **Uwaga dotycząca `loadRuntimeAdapter()`:** Adapter środowiska uruchomieniowego
> Node odczytuje `global.describe`, `global.test`, `global.it`, `global.expect`
> oraz `global.vi`. Zestawy testów wywołujące `loadRuntimeAdapter()` muszą
> włączyć `globals: true` w konfiguracji Vitest (lub używać jawnych importów
> Vitest w zestawach przeznaczonych wyłącznie dla Node).

Gdy testy włączają zmienne globalne, zadeklaruj `"types": ["node", "vitest/globals"]`
w ich konfiguracji TypeScript. Mechanizm rozwiązywania pakietów obsługuje
zarówno układ zależności typu hoisted, jak i izolowany (isolated); jawne
dołączenie `node_modules/vitest/globals.d.ts` zakłada tylko jeden z nich.
Omnitron współdzieli te opcje poprzez `tsconfig.vitest.json`. Przechowuj plik
`tsBuildInfoFile` dla testów oddzielnie od pamięci podręcznej budowania, aby
przyrostowe sprawdzanie typów nie mogło ponownie wykorzystać diagnostyki z innego
zestawu plików.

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

- **Używaj `createTestModule` (lub `TestApplication`)** w każdym teście obejmującym
  wiele modułów — konfiguruje prawdziwe DI i czysto sprząta zasoby przez `cleanup()`.
- **Nadpisuj na granicach systemu**, a nie w środku. Nadpisz
  mailera (granicę zewnętrzną), nie nadpisuj wewnętrznego
  serwisu.
- **Dobierz odpowiedni helper bazodanowy:** `createTestDatabase({ forceSqlite: true })`
  lub `withTestDatabase` do szybkich testów SQLite; `DatabaseTestingModule.forTest`
  z `TEST_POSTGRES_URL` lub `DatabaseTestManager.createPostgresContainer`,
  gdy zachowanie zależy od prawdziwej semantyki Postgresa (RLS, blokady doradcze, jsonb).
- **`waitForEvents` / `createEventSpy`** do asercji na zdarzeniach; unikaj `setTimeout`.
- **Używaj `assertRejects` (`@omnitron-dev/testing/helpers`) lub `assertThrows`
  (`@omnitron-dev/testing/titan`)** zamiast `try/catch + expect.fail` —
  są czytelniejsze i przechwytują więcej informacji.

## Antywzorce {#anti-patterns}

- **Sztuczne usypianie w oczekiwaniu na rozwiązanie Promise.** Użyj `flushPromises`, `waitFor` lub
  `waitForCondition`.
- **Współdzielona instancja `Application` między testami** bez odpowiedniego resetu.
  Zmodyfikowany stan DI wycieka między testami.
- **Prawdziwa sieć w testach jednostkowych.** Używaj mocków; prawdziwe połączenia
  zostaw dla testów integracyjnych / E2E.
- **Testy zależne od kolejności wykonania.** Vitest uruchamia testy równolegle;
  test zależny od kolejności to przyszły niestabilny test (flake).

## Zobacz też {#see-also}

- [Przegląd testowania](./index.md) — piramida testów i kiedy czego używać
- [Wzorce testów integracyjnych](./integration.md) — `createTestModule` i przepisy bazodanowe
- [Testowanie wielośrodowiskowe](./cross-runtime.md) — Node + Bun + Deno
- [Testowanie komponentów React](./react.md) — wzorce z `TestNetronProvider`
- [common — helpery dla Promise](../utilities/common.md#promise-helpers) — podstawowe narzędzia, na których bazuje `testing`
