---
sidebar_position: 2
id: "pl/testing/testing-package"
slug: "/pl/docs/testing/testing-package"
title: "Pakiet @omnitron-dev/testing"
description: "Wielośrodowiskowe narzędzia testowe — helpery asynchroniczne, adaptery środowisk uruchomieniowych, typy mocków."
locale: "pl"
canonicalId: "testing/testing-package"
canonicalSha256: "bc20335163ff29cf"
---

# @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

Wielośrodowiskowe helpery do testowania. Ten sam kod testów działa w
**Vitest** (Node + Bun) oraz **Deno test**. Pakiet dostarcza typowane
prymitywy mocków, helpery asynchroniczne, wykrywanie środowiska uruchomieniowego
oraz narzędzia integracyjne dla Titan.

Zweryfikowano względem `packages/testing/src/`.

## Zawartość pakietu {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — helpery dla Promise, timerów i zdarzeń w testach
- `docker/` — helpery do uruchamiania Postgresa / Redisa w testach
- `helpers/` — ogólne helpery testowe
- `performance/` — narzędzia do benchmarków i pomiaru opóźnień
- `runtime/` — adaptery środowisk uruchomieniowych (vitest / jest / bun / deno)
- `titan/` — narzędzia testowe specyficzne dla Titan (Application, nadpisywanie DI)
- `env.ts` — helpery środowiska testowego
- `errors.ts` — helpery do dopasowywania błędów
- `globals.d.ts` — zmienne globalne Vitest / Jest (bez importu)
:::

## Wykrywanie środowiska uruchomieniowego {#runtime-detection}

```typescript
import { RUNTIME, loadRuntimeAdapter } from '@omnitron-dev/testing';

RUNTIME;                        // 'node' | 'bun' | 'deno'

const adapter = await loadRuntimeAdapter();
adapter.test('my test', () => { /* ... */ });
adapter.expect(actual).toBe(expected);
```

Ta sama ścieżka kodu testowego działa bez zmian w Node + Bun (przez Vitest) oraz
w Deno (przez natywne `Deno.test`) dla `describe`, `it`, `test`,
`expect`, czterech hooków oraz `fakeTimers` — test powierzchniowy w pakiecie
zakończy się błędem, jeśli te trzy adaptery zaczną się od siebie rozjeżdżać.

**Wyjątkiem jest mockowanie**: w Node i Bun służy do tego `vi`, a w Deno
`mockFn`. Jeśli test używa mocków, ta jego część nie jest przenośna w obecnej postaci.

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

Odpytuje warunek, aż predykat zwróci prawdę, albo rzuca wyjątek po upływie limitu czasu:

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

Oczekuje jednocześnie na kilka zdarzeń na emiterze i rozwiązuje się z ich
ładunkami (payloads) w żądanej kolejności:

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` i `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy` rejestruje każdy ładunek jednego zdarzenia i zwraca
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
przyczyną wycieków w zestawie testów jest listener, którego nikt nie odpiął:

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

`RetryOptions` ma postać `{ retries?, delay?, backoff?, onRetry? }`. `retries`
ma wartość domyślną 3, więc wywołanie przekazujące nierozpoznany klucz nadal wykona się trzy
razy i będzie wyglądać, jakby zadziałało — ta strona wcześniej dokumentowała
`{ attempts: 3 }`, co w ogóle nie jest odczytywane.

`onRetry(error, attempt)` uruchamia się między próbami — to właściwy hook, gdy
niestabilny test musi poinformować, DLACZEGO ponowił próbę, a nie tylko, że przeszedł.

### `createDeferred()` / `defer()` — obietnica rozwiązywana z zewnątrz {#createdeferred--defer--a-promise-resolved-from-outside}

Dwie formy tej samej koncepcji, a różnicą jest to, co otrzymujesz z powrotem:

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()` zwraca zwykły obiekt `Deferred<T>` — `{ promise, resolve, reject }`, bez
klasy. `createDeferred()` zwraca `DeferredPromise<T>`, która dodaje jedną rzecz:
getter `isSettled`.

To cała różnica i warto ją jasno wskazać, ponieważ oczywiste przypuszczenie
jest błędne. Drugie wywołanie `resolve` jest ignorowane w OBU przypadkach — to
standardowa semantyka `Promise`, a nie coś, co dodaje klasa. Klasa dodaje jedynie
możliwość SPRAWDZENIA, czy obietnica została rozstrzygnięta, bez jej oczekiwania (`await`),
czego test potrzebuje, gdy musi potwierdzić, że coś JESZCZE się nie wydarzyło.

Używaj `defer()`, chyba że potrzebujesz odpowiedzi na to pytanie.

Oba rozwiązania są właściwe, gdy test musi poczekać na coś sygnalizowanego przez
callback, i niewłaściwe, gdy warunek można po prostu odpytać —
do tego służy `waitFor`, które nie pozostawia wiszącej obietnicy, jeśli zdarzenie
nigdy nie nadejdzie.

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

Zbiera emisje jednego zdarzenia, aż `condition(events)` zwróci prawdę, a następnie
rozwiązuje się z nimi. Opisane wyżej `waitForEvents` czeka na po jednym wystąpieniu KAŻDEGO z nazwanych zdarzeń;
ta funkcja czeka na tyle wystąpień JEDNEGO zdarzenia, ile wymaga warunek.

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

Przesuwa czas do przodu w sposób deterministyczny zamiast używania uśpienia (sleep).

## Błędy — `errors.ts` {#errors--errorsts}

Pakiet eksportuje własne typy błędów, rzucane przez powyższe helpery:

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

Aby zweryfikować, że wywołanie kończy się odrzuceniem (reject), użyj `assertRejects` z
`@omnitron-dev/testing/helpers`:

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), NotFoundError);
```

Funkcja akceptuje łańcuch znaków, wyrażenie `RegExp` lub konstruktor błędu.

## Ogólne helpery — `@omnitron-dev/testing/helpers` {#generic-helpers--omnitron-devtestinghelpers}

```typescript
import { createTempDir, cleanupTempDir, suppressConsole, withFixture } from '@omnitron-dev/testing/helpers';

const dir = await createTempDir();
afterEach(() => cleanupTempDir(dir));

const restore = suppressConsole();   // silence console.* for one test
restore();

await withFixture(myFixture, async (instance) => { /* … */ });
```

## Narzędzia integracyjne dla Titan — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

Buduje kontener z Twoimi modułami, providerami i mockami oraz potrafi
utworzyć z niego `Application`:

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

`resetMocks()`, `clearMocks()` i `restore()` zarządzają stanem mocków między
testami; `createApplication()` zwraca uruchomioną instancję `Application`, gdy
test wymaga pełnego cyklu życia.

`testModule()` to dokładnie to samo rozwiązanie z płynnym builderem (fluent builder):

```typescript
const mod = testModule()
  .withModule(AppModule)
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

Lżejszy wrapper, gdy potrzebujesz samej instancji `Application`:

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

### Zestawy danych testowych (Fixtures) {#fixtures}

`TestSchemas`, `TestConfigs`, `TestRedisConfigs`, `TestModules`,
`TestData` i `TestTiming` to gotowe zestawy danych testowych dla typowych
struktur — zobacz `packages/testing/src/titan/test-fixtures.ts`.

## Helpery Docker — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

Używaj helperów bazy danych i Redisa, gdy test integracyjny wymaga prawdziwej usługi. Każda fabryka zwraca `DockerContainer` z przypisanymi portami oraz metodą `cleanup()`.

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

Przy `port: 'auto'` odczytaj przypisany port loopback z `container.ports.get(6379)`. Sondy gotowości dla PostgreSQL i MySQL używają protokołu TCP, dzięki czemu tymczasowe gniazdo inicjalizacyjne nie może oznaczyć bazy danych jako gotowej. Niestandardowe `waitFor`, które określa zarówno `port`, jak i `healthcheck`, czeka na spełnienie obu warunków.

Wybieraj unikalne nazwy dla testów równoległych. Kolizja nazw kończy się błędem, zanim helper zdąży dotknąć istniejącego kontenera. Czyszczenie (`cleanup`) odwołuje się do identyfikatora Docker ID utworzonego przez menedżera. Możesz podłączyć testy do istniejącej sieci po jej nazwie. Sieć pozostaje przy swoim właścicielu.

W repozytorium Omnitron polecenie `pnpm test:ci` uruchamia dedykowany projekt Compose, wykonuje zestaw testów obszaru roboczego (workspace) i usuwa zasoby testowe tego projektu. Nieudane uruchomienie, wykonanie testów lub czyszczenie zwraca niezerowy kod wyjścia. Uruchamiając dwa zestawy testów na tym samym hoście, przypisz różne porty testowe zgodnie z opisem w głównym pliku Compose.

`RedisTestManager` buduje również topologie wielowęzłowe —
`createRedisCluster()` i `createRedisSentinel()` — a
`DockerTestManager` jest niskopoziomowym sterownikiem, z którego korzystają pozostałe dwa.

W przypadku poleceń kontenera przekaż tablicę, aby zachować dosłowne argumenty, w tym
puste ciągi znaków: `command: ['redis-server', '--save', '']`. Łańcuch znaków celowo
uruchamia się przez `sh -c`; nigdy nie interpoluj niezaufanych wartości w tej formie. Uruchamianie
kontenerów Docker odbywa się asynchronicznie, więc jeden węzeł nie może zablokować sprawdzania
gotowości innego węzła. Jeśli tworzenie klastra zawiedzie, helper czeka na każdą rozpoczętą próbę utworzenia,
czyści wszystkie zwrócone węzły i usuwa własną sieć. Błędy uruchamiania i czyszczenia
pozostają widoczne razem.

## Helpery wydajnościowe — `@omnitron-dev/testing/performance` {#performance-helpers--omnitron-devtestingperformance}

```typescript
import { PerfTimer, MemoryLeakDetector } from '@omnitron-dev/testing/performance';

const timer = new PerfTimer();
timer.mark('start');
await parse(LARGE_INPUT);
timer.mark('end');

expect(timer.measure('parse', 'start', 'end')).toBeLessThan(50);
// Repeated runs: timer.getAverage('parse'), timer.getPercentile('parse', 95)
```

Percentyl z powtarzanych przebiegów jest tu właściwą miarą: pojedynczy
pomiar czasu zegarowego (wall-clock) porównany ze sztywnym limitem w milisekundach
mierzy wydajność maszyny w równym stopniu, co samego kodu.

## Helpery zmiennych środowiskowych — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

Współdzielone punkty końcowe (endpoints) dla stosu testowego. Porty celowo różnią się od
domyślnych, aby uruchomienie testów nie mogło połączyć się z własnym Redisem ani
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
(`TEST_REDIS_HOST`, `TEST_REDIS_PORT`, `TEST_POSTGRES_*`).

W testach bazodanowych używaj współdzielonej zmiennej `TEST_POSTGRES_URL` zamiast powtarzania
stałego portu. Jawna wartość `TEST_POSTGRES_URL` ma pierwszeństwo; istniejąca
zmienna CI `TEST_DATABASE_URL` jest nadal akceptowana przez współdzielony mechanizm rozwiązywania.
`testPostgresUrl(name)` zmienia wyłącznie nazwę bazy danych i zachowuje wybrany
serwer, dane uwierzytelniające oraz opcje zapytania. Sondy integracyjne PostgreSQL w Omnitron
kończą CI błędem, gdy ta usługa testowa jest niedostępna. Lokalne uruchomienia oznaczają dotknięte
zestawy testów jako pominięte i wyjaśniają, jak uruchomić infrastrukturę testową.

Testy obszaru roboczego używają ścisłego trybu środowiskowego Turbo. Zadeklarowane ustawienia `TEST_*`,
`OMNITRON_TEST_*`, `OMNITRON_HOME` i `USE_MOCK_REDIS` docierają do procesów
testowych i wpływają na ich klucze pamięci podręcznej (cache keys). Ustawienia połączenia z Dockerem i katalogi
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
    globals:       false,             // explicit imports
  },
});
```

Gdy testy włączają zmienne globalne, zadeklaruj `"types": ["node", "vitest/globals"]` w
ich konfiguracji TypeScript. Rozwiązywanie pakietów obsługuje zarówno układ zależności hoisted, jak i
isolated; jawne dołączenie `node_modules/vitest/globals.d.ts`
zakłada jeden konkretny układ. Omnitron współdzieli te opcje poprzez
`tsconfig.vitest.json`. Utrzymuj testowy plik `tsBuildInfoFile` oddzielony od pamięci podręcznej
kompilacji, aby sprawdzanie przyrostowe nie mogło ponownie wykorzystać diagnostyki z innego zestawu plików.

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

- **Używaj `createTestApp`** w każdym teście, który dotyka wielu
  modułów — poprawnie obsługuje cykl życia.
- **Nadpisuj na granicach systemu**, a nie w środku. Nadpisuj
  mailer (granica zewnętrzna), nie nadpisuj wewnętrznej
  usługi.
- **`database: 'memory'`** do testów modułowych zbliżonych do jednostkowych;
  `'rollback'`, gdy zachowanie zależy od prawdziwej semantyki Postgresa
  (RLS, blokady doradcze / advisory locks, zapytania jsonb).
- **`waitForEvent`** do asercji asynchronicznych; unikaj `setTimeout`.
- **Używaj `expectThrowsAsync`** zamiast `try/catch + expect.fail` —
  jest bardziej czytelne i przechwytuje więcej informacji.

## Antywzorce {#anti-patterns}

- **Usypianie wątku w oczekiwaniu na rozwiązanie obietnic.** Używaj `flushPromises` lub
  `eventually`.
- **Współdzielona instancja `Application` między testami** bez prawidłowego resetu.
  Zmodyfikowany stan DI wycieka między testami.
- **Prawdziwa sieć w testach jednostkowych.** Używaj mocków; prawdziwą sieć zachowaj dla
  testów integracyjnych / E2E.
- **Testy zależne od kolejności.** Vitest uruchamia testy równolegle; test
  zależny od kolejności to przyszły niestabilny test (flake).

## Zobacz także {#see-also}

- [Przegląd testowania](./index.md) — piramida testów i kiedy czego używać
- [Wzorce integracji](./integration.md) — przepisy użycia `Application.create`
- [Testowanie wielośrodowiskowe](./cross-runtime.md) — Node + Bun + Deno
- [Testowanie komponentów React](./react.md) — wzorce `TestNetronProvider`
- [common — helpery obietnic](../utilities/common.md#promise-helpers) — elementy bazowe, na których buduje `testing`
