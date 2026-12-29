---
sidebar_position: 2
id: "uk/testing/testing-package"
slug: "/uk/docs/testing/testing-package"
title: "Пакет @omnitron-dev/testing"
description: "Утиліти для тестування в різних середовищах виконання — асинхронні допоміжні функції, адаптери середовищ виконання, типи моків."
locale: "uk"
canonicalId: "testing/testing-package"
canonicalSha256: "56cfaefa4a026bd2"
---

# @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

Допоміжні утиліти для тестування в різних середовищах виконання. Один і той самий код тестів працює у
**Vitest** (Node), **`bun:test`** (`bun test` у Bun) та **Deno test**.
Пакет надає типізовані примітиви для моків, асинхронні допоміжні функції, визначення середовища виконання та
специфічні інструменти тестування для Titan.

Перевірено відповідно до `packages/testing/src/`.

## Що всередині {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — Допоміжні функції для Promise, таймерів і подій у тестах
- `docker/` — Утиліти для запуску Postgres / Redis у тестах
- `helpers/` — Загальні допоміжні функції для тестування
- `performance/` — Інструменти для бенчмарків і вимірювання затримок
- `runtime/` — Адаптери середовищ виконання (Node/Vitest, Bun, Deno)
- `titan/` — Утиліти тестування для Titan (Application, перевизначення DI)
- `env.ts` — Допоміжні функції для тестового оточення
- `errors.ts` — Допоміжні функції для перевірки помилок
- `globals.d.ts` — Глобальні типи Vitest / Jest (без імпорту)
:::

## Визначення середовища виконання {#runtime-detection}

```typescript
import { RUNTIME, loadRuntimeAdapter } from '@omnitron-dev/testing';

RUNTIME;                        // 'node' | 'bun' | 'deno'

const adapter = await loadRuntimeAdapter();
adapter.test('my test', () => { /* ... */ });
adapter.expect(actual).toBe(expected);
```

Один і той самий шлях виконання тестів працює без змін у Node (через Vitest), Bun (через
`bun:test`) та Deno (через `Deno.test`) для `describe`, `it`, `test`,
`expect`, чотирьох хуків і базового мокування `vi` (`fn`, `spyOn`,
`isMockFunction` та методів таймерів) — це гарантується тестом поверхні адаптера
пакета в усіх трьох середовищах виконання. (Розширені API, доступні лише у Vitest, як-от
мокування модулів, залишаються специфічними для Node/Vitest.)

**Застереження щодо фіктивних таймерів:** `fakeTimers` працює у Node/Vitest та Deno
(`FakeTime`), але у **Bun** `fakeTimers` делегує виклики до `timerUtils` і діє як
тихий no-op у `v0.4.43` (перевіряйте за допомогою `supportsFakeTimers()` /
`skipIfNoFakeTimers()`). Кореневі експорти середовища виконання також включають `isNode`, `isBun`,
`isDeno`, `isVitest`, `normalizeGlobalChecks`, `expectAsync`, `sleep`,
`timerUtils`, `setupFakeTimers`, `teardownFakeTimers`, `advanceTimersByTime`,
`clearAllTimers`, а також прямі підшляхи адаптерів `./runtime/vitest`,
`./runtime/node`, `./runtime/bun` і `./runtime/deno`.

## Типізована мок-функція {#typed-mock-function}

```typescript
import type { MockFunction } from '@omnitron-dev/testing';

const fetchMock: MockFunction<typeof fetch> = vi.fn();

fetchMock.mockResolvedValue(new Response('hello'));
await someCode(fetchMock);

expect(fetchMock).toHaveBeenCalledWith('/api/foo');
expect(fetchMock.mock.calls).toHaveLength(1);
expect(fetchMock.mock.lastCall()).toEqual(['/api/foo']);
```

`MockFunction<T>` зберігає тип `T`, тому `mock.calls[0]` має
виведений кортеж параметрів, а не `any[]`.

## Асинхронні допоміжні функції — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

Також повторно експортується з кореня пакета.

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

Періодично перевіряє предикат, доки він не стане істинним, або викидає помилку після спливу часу:

```typescript
import { waitFor } from '@omnitron-dev/testing';

await waitFor(() => queue.size === 0, {
  timeout: 5_000,
  interval: 50,
  message: 'queue did not drain',
});
```

Значення за замовчуванням: тайм-аут 5 с, інтервал 50 мс, повідомлення `'Condition not met'`.
`waitForCondition(fn, timeout, interval)` виконує ту саму перевірку з
позиційними аргументами.

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

Очікує на кілька подій на емітері одночасно та повертає їхні
дані в запитаному порядку:

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` та `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy` записує всі дані для однієї події та повертає
`{ events, clear }`. `EventCollector` робить те саме для кількох подій
і додає методи перевірки (assertions):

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

Реєструє слухачів і видаляє їх усіх за один виклик — типова
причина витоків у тестовому наборі полягає в тому, що хтось забув відписати слухача:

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

`RetryOptions` має вигляд `{ retries?, delay?, backoff?, onRetry? }`. `retries`
за замовчуванням дорівнює 3, тому виклик із нерозпізнаним ключем усе одно виконається тричі
і виглядатиме так, ніби спрацював — на цій сторінці раніше було задокументовано
`{ attempts: 3 }`, який узагалі не зчитується.

`onRetry(error, attempt)` спрацьовує між спробами — саме цей хук варто використовувати, коли
нестабільний (flaky) тест має повідомити, ЧОМУ він робив повторну спробу, а не лише те, що він пройшов.

### `createDeferred()` / `defer()` — проміс, який вирішується ззовні {#createdeferred--defer--a-promise-resolved-from-outside}

Дві форми тієї самої ідеї, і різниця полягає в тому, що ви отримуєте у відповідь:

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()` повертає простий об'єкт `Deferred<T>` — `{ promise, resolve, reject }`, без
класу. `createDeferred()` повертає `DeferredPromise<T>`, який додає одну річ:
гетер `isSettled`.

Це вся різниця, і її варто зазначити прямо, оскільки
очевидне припущення є хибним. Повторний виклик `resolve` ігнорується в ОБОХ випадках — це
звичайна семантика Promise, а не особливість класу. Клас натомість додає
можливість ПЕРЕВІРИТИ, чи завершився проміс, не очікуючи на нього (`await`),
що потрібно тесту, коли необхідно переконатися, що щось ІЩЕ НЕ відбулося.

Використовуйте `defer()`, якщо вам не потрібна відповідь на це запитання.

Обидва варіанти є правильним рішенням, коли тест має дочекатися сигналу від колбеку,
і хибним рішенням, коли умову можна просто періодично опитувати —
для цього існує `waitFor`, який не залишає проміс підвислим, якщо подія
ніколи не надійде.

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

Збирає спрацьовування однієї події, доки `condition(events)` не поверне `true`, а потім
повертає їх. Описаний вище `waitForEvents` чекає по одному разу на КОЖНУ із зазначених подій;
ця функція чекає стільки спрацьовувань ОДНІЄЇ події, скільки вимагає умова.

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

Детерміновано просуває час уперед замість очікування (`install()`,
`restore()`, `tick(ms)`, `getCurrentTime()`, `getPendingCount()`, `clearAll()`,
`reset()`; зверніть увагу, що `setInterval` емулюється через рекурсивний `setTimeout`).

## Помилки — `errors.ts` {#errors--errorsts}

Пакет експортує власні класи помилок:

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

`TimeoutError` викидається функціями очікування, тайм-ауту та роботи з подіями;
`NotFoundError` викидається методом `PerfTimer.measure`; а `RetryError` — це
експортований клас помилки для використання споживачами (`retry()` повторно викидає останню сиру помилку,
викинуту з `fn`, замість обгортання її у `RetryError`).

Для перевірки того, що виклик відхиляється (rejects), використовуйте `assertRejects` з
`@omnitron-dev/testing/helpers`:

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), NotFoundError);
```

Завжди передавайте очікуваний рядок, RegExp або конструктор помилки другим
аргументом (пропуск `expectedError` має баг у `v0.4.43`, через який помилка перевірки
успішно вирішеного промісу перехоплюється і поглинається).

## Загальні допоміжні функції — `@omnitron-dev/testing/helpers` {#generic-helpers--omnitron-devtestinghelpers}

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

Для вичерпного тестування скінченних автоматів `verifyFiniteTraces(model, subject, bounds)`
досліджує обмежені траси дій відносно `FiniteTraceModel` (`readTraceBounds()`
зчитує межі з оточення), а `recordTraceReceipt(report)` записує квитанцію траси, яку можна перевірити.

## Інструменти для Titan — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

Будує контейнер із вашими модулями, провайдерами та моками й може
створити з нього `Application`:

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

`TestModule` також надає методи `mock()`, `stub()`,
`override(token).useValue / useClass / useFactory`, `spy()`, `get()`,
`resetMocks()`, `clearMocks()` та `restore()`.

:::warning{title="`TestModule.createApplication()` у `v0.4.43`"}
`createApplication()` **не** запускає застосунок, і у `v0.4.43` він
намагається переприсвоїти властивість `container` класу `Application`, яка має лише гетер (викидаючи
`TypeError: Cannot set property container of #<Application> which has only a getter`
у строгому режимі ESM). Використовуйте `createTestModule` лише для тестів рівня контейнера через
`mod.getContainer()`, а для тестів, яким потрібен повний життєвий цикл `Application`, використовуйте
`Application.create({ modules, providers, disableGracefulShutdown: true })`.
:::

`testModule()` — це те саме, але з текучим білдером (`withModule`,
`withProvider`, `withMock`, `withConfig`, `withAutoMock`):

```typescript
const mod = testModule()
  .withModule(new AppModule())
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

Тонша обгортка для випадків, коли вам потрібен сам `Application` (також надає
`TestApplication.create(rootModule, options?)`, `has()`, `getApplication()`,
`getContainer()`, `addCleanup()`, `spyOn()` та `mock()`):

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

Зверніть увагу на два застереження у `v0.4.43` щодо `TestApplication`: `bootstrap()` передає
`gracefulShutdown: false` (що `Application` ігнорує на користь
`disableGracefulShutdown` / `processHandlers`), а `override()` звертається до
неіснуючої мапи `container.bindings` (`TypeError`); натомість передавайте перевизначення через
`Application.create({ modules, providers })`.

### Фікстури {#fixtures}

`TestSchemas`, `TestConfigs`, `TestRedisConfigs`, `TestModules`,
`TestData` та `TestTiming` — це готові фікстури для типових
структур; див. `packages/testing/src/titan/test-fixtures.ts`.

### Тестування баз даних, моки та тестові стенди {#database-testing-mocks-and-harnesses}

`@omnitron-dev/testing/titan` також експортує високорівневі допоміжні засоби для баз даних,
моки базових сервісів, набори для менеджера процесів та інспекцію DI-контейнера:

| Напрям | Експорти |
| --- | --- |
| **Тестування баз даних** | `DatabaseTestingModule` (`forTest`, `createIsolatedModule`), `DatabaseTestingService`, `DATABASE_TESTING_SERVICE`, `createTestDatabase`, `withTestDatabase`, `createTestDatabaseConfigs`, `cleanupTestDatabaseConfigs`, `getRecommendedTestDatabase`, `isDockerAvailable` |
| **Моки сервісів** | `createMockLogger`, `createMockConfigService`, `createMockRedisManager`, `createMockRedisClient`, `createMockSchedulerService`, `createMockEventBus` |
| **Фікстури Redis** | `createRedisTestFixture`, `cleanupRedisTestFixture`, `waitForRedis`, `createMockRedis`, `resolveTestRedisEndpoint`, `RedisPerformanceTester` |
| **Менеджер процесів** | `TestProcessManager`, `createTestProcessManager`, `MockProcessSpawner`, `AdvancedMockProcessSpawner`, `SimpleMockProcessSpawner`, `MockWorker`, `MockNetronClient`, `MockWorkerHandle` |
| **DI-стенди та твердження** | `TestContainer`, `createTestContainer`, `createIsolatedTestContainer`, `TestHarness`, `createTestHarness`, `MockProvider`, `SpyProvider`, `StubProvider`, `assertThrows`, `expectResolution`, `expectRejection`, `expectDependency`, `expectLifecycle` |
| **Утиліти Nexus DI та контейнерів** | `createNexusTestContainer`, `createNexusTestModule`, `NexusTestModule`, `NexusTestModuleBuilder`, `MockProviderDI`, `createMockProvider`, `createAutoMockProvider`, `CallCountExpectation`, `CallArgumentsExpectation`, `NeverCalledExpectation`, `SnapshotContainer`, `IsolatedContainer`, `createTestProvider`, `createTestFactoryProvider`, `createTestClassProvider`, `createTestToken`, `verifyContainerState`, `cleanupTest`, `createTestSuite`, `registerModuleProviders`, `registerProvider`, `createSimpleTestContainer`, `resolveFromModule`, `hasProvider`, `getModuleTokens`, `MockContainer` |

:::note{title="Колізія імен із `@omnitron-dev/testing/async`"}
`@omnitron-dev/testing/titan` повторно експортує власні функції Nexus — `waitFor(condition, timeout?, interval?)`
(позиційні аргументи, викидає звичайну `Error`) та `createDeferred()` (простий об'єкт
`{ promise, resolve, reject }` без `isSettled`), які відрізняються від
`waitFor` на основі `WaitOptions` та `createDeferred`, що повертає `DeferredPromise`,
які експортуються з `@omnitron-dev/testing` і `@omnitron-dev/testing/async`.
:::

Див. [Патерни інтеграції](./integration.md#database-integration), щоб переглянути конкретні
приклади `DatabaseTestingModule.forTest` та `withTestDatabase`.

## Допоміжні засоби Docker — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

Використовуйте допоміжні засоби для баз даних і Redis, коли інтеграційному тесту потрібен справжній сервіс. Кожна фабрика повертає об'єкт `DockerContainer` із призначеними йому портами та методом `cleanup()`.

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

За параметра `port: 'auto'` зчитуйте призначений loopback-порт через `container.ports.get(6379)`. Перевірки готовності PostgreSQL і MySQL використовують TCP, тому тимчасовий сокет ініціалізації не може позначити базу даних як готову. Власна конфігурація `waitFor`, яка вказує одночасно `port` і `healthcheck`, очікує виконання обох умов.

Обирайте унікальні імена для паралельних тестів. Конфлікт імен завершується помилкою ще до того, як допоміжний засіб зможе торкнутися наявного контейнера. Очищення звертається до ідентифікатора Docker, який створив менеджер. Ви можете підключати тести до наявної мережі за її іменем — така мережа залишається за своїм власником.

У репозиторії Omnitron команда `pnpm test:ci` запускає окремий проєкт Compose, виконує набір тестів робочої області та видаляє тестові ресурси цього проєкту. Невдалий запуск, збій набору тестів або помилка очищення повертає ненульовий код виходу. Під час запуску двох наборів тестів на одному хості призначте різні тестові порти, як описано в кореневому файлі Compose.

`RedisTestManager` також будує багатовузлові топології — `createRedisCluster()`, `createRedisSentinel()` та допоміжні засоби з керованим життєвим циклом `withRedis`, `withRedisCluster`, `withRedisSentinel` — тоді як `DatabaseTestManager` додатково надає `createMySQLContainer`, `createMariaDBContainer`, `withPostgres` і `withMySQL`, а `DockerTestManager` (`withContainer` тощо) є спільним низькорівневим драйвером, на якому вони базуються.

Для команд контейнера передавайте масив, щоб зберегти буквальні аргументи, включно з порожніми рядками: `command: ['redis-server', '--save', '']`. Рядок навмисно виконується через `sh -c`; ніколи не інтерполюйте недовірені значення в таку форму. Запуск контейнерів Docker відбувається асинхронно, тож один вузол не може блокувати перевірки готовності іншого. Якщо створення кластера завершується невдало, допоміжний засіб очікує завершення всіх спроб створення, очищає всі повернуті вузли та видаляє власну мережу. Помилки запуску й очищення залишаються видимими разом.

## Допоміжні засоби продуктивності — `@omnitron-dev/testing/performance` {#performance-helpers--omnitron-devtestingperformance}

```typescript
import { PerfTimer, MemoryLeakDetector } from '@omnitron-dev/testing/performance';

const timer = new PerfTimer();
timer.mark('start');
await parse(LARGE_INPUT);
timer.mark('end');

expect(timer.measure('parse', 'start', 'end')).toBeLessThan(50);
// Repeated runs: timer.getAverage('parse'), timer.getPercentile('parse', 95)
```

Перцентиль за результатами повторних запусків є тут найкориснішою метрикою: поодиноке вимірювання реального часу виконання у порівнянні з фіксованою межею в мілісекундах вимірює продуктивність машини не меншою мірою, ніж код. `MemoryLeakDetector` (`measure()`, `hasLeak(threshold?)`, `getTrend()`, `reset()`) відстежує зростання купи між ітераціями (для точних показників запускайте Node із прапорцем `--expose-gc`).

## Допоміжні засоби середовища — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

Спільні кінцеві точки для тестового стека. Порти навмисно відрізняються від стандартних, щоб запуск тестів не міг звернутися до власного Redis або Postgres розробника:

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

Кожне значення можна перевизначити за допомогою відповідної змінної середовища (`TEST_REDIS_HOST`, `TEST_REDIS_PORT`, `TEST_POSTGRES_HOST`, `TEST_POSTGRES_PORT`, `TEST_POSTGRES_USER`, `TEST_POSTGRES_PASSWORD`, `TEST_POSTGRES_DB` — кожна з них також експортується як константа з `@omnitron-dev/testing/env`).

Використовуйте спільний `TEST_POSTGRES_URL` у тестах баз даних замість дублювання фіксованого порту. Явно заданий `TEST_POSTGRES_URL` має пріоритет; наявна змінна CI `TEST_DATABASE_URL` також продовжує прийматися спільним резолвером. Функція `testPostgresUrl(name)` змінює лише назву бази даних і зберігає вибраний сервер, облікові дані та параметри запиту. Інтеграційні перевірки PostgreSQL в Omnitron завершують CI з помилкою, якщо цей тестовий сервіс недоступний. Локальні запуски позначають відповідні набори тестів як пропущені та пояснюють, як запустити тестову інфраструктуру.

Тести робочої області використовують суворий режим середовища Turbo. Оголошені параметри `TEST_*`, `OMNITRON_TEST_*`, `OMNITRON_HOME` та `USE_MOCK_REDIS` передаються тестовим процесам і впливають на їхні ключі кешу. Параметри підключення Docker і тимчасові каталоги передаються явно. Отже, користувацький тестовий порт обирає ту саму кінцеву точку як у прямому тесті пакета, так і в повній команді робочої області.

## Базова конфігурація Vitest {#vitest-configuration-baseline}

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

> **Примітка щодо `loadRuntimeAdapter()`:** Адаптер середовища виконання Node зчитує `global.describe`, `global.test`, `global.it`, `global.expect` і `global.vi`. Набори тестів, які викликають `loadRuntimeAdapter()`, повинні ввімкнути `globals: true` у своїй конфігурації Vitest (або використовувати явні імпорти з Vitest у наборах тестів лише для Node).

Коли тести вмикають глобальні змінні, оголосіть `"types": ["node", "vitest/globals"]` у їхній конфігурації TypeScript. Розв'язання пакетів підтримує як підняту (hoisted), так і ізольовану структуру залежностей; явне включення `node_modules/vitest/globals.d.ts` передбачає лише одну структуру. Omnitron надає ці параметри спільно через `tsconfig.vitest.json`. Тримайте тестовий `tsBuildInfoFile` окремо від кешу збірки, щоб інкрементальні перевірки не могли повторно використовувати діагностику з іншого набору файлів.

## Міжсередовищні тести — Node + Bun + Deno {#cross-runtime-tests--node--bun--deno}

```typescript
// test/cross.test.ts (same file)
import { loadRuntimeAdapter } from '@omnitron-dev/testing';

const t = await loadRuntimeAdapter();

t.test('runs everywhere', () => {
  t.expect(1 + 1).toBe(2);
});
```

Запускайте за допомогою:

```bash
vitest run test/cross.test.ts            # Node
bun test test/cross.test.ts              # Bun
deno test test/cross.test.ts             # Deno
```

Один вихідний код, три середовища виконання, однакові перевірки.

## Найкращі практики {#best-practices}

- **Використовуйте `createTestModule` (або `TestApplication`)** для будь-якого тесту, що зачіпає кілька модулів — він підключає справжній DI та коректно завершує роботу через `cleanup()`.
- **Перевизначайте залежності на межах**, а не посередині. Перевизначайте сервіс надсилання листів (зовнішню межу), а не внутрішній сервіс.
- **Обирайте правильний допоміжний засіб для бази даних:** `createTestDatabase({ forceSqlite: true })` або `withTestDatabase` для швидких тестів SQLite; `DatabaseTestingModule.forTest` із `TEST_POSTGRES_URL` або `DatabaseTestManager.createPostgresContainer`, коли поведінка залежить від справжньої семантики Postgres (RLS, рекомендаційні блокування, jsonb).
- **`waitForEvents` / `createEventSpy`** для перевірки подій; уникайте `setTimeout`.
- **Використовуйте `assertRejects` (`@omnitron-dev/testing/helpers`) або `assertThrows` (`@omnitron-dev/testing/titan`)** замість `try/catch + expect.fail` — це читабельніше та фіксує більше інформації.

## Антипатерни {#anti-patterns}

- **Очікування через таймер для завершення промісів.** Використовуйте `flushPromises`, `waitFor` або `waitForCondition`.
- **Спільний екземпляр `Application` між тестами** без належного скидання. Змінений стан DI призводить до витоків між тестами.
- **Справжня мережа в модульних тестах.** Використовуйте моки; залишайте справжню мережу для інтеграційних та E2E-тестів.
- **Тести, що залежать від порядку виконання.** Vitest виконує тести паралельно; залежний від порядку тест у майбутньому стане нестабільним.

## Дивіться також {#see-also}

- [Огляд тестування](./index.md) — піраміда тестування та що і коли використовувати
- [Патерни інтеграції](./integration.md) — `createTestModule` і рецепти для баз даних
- [Міжсередовищне тестування](./cross-runtime.md) — Node + Bun + Deno
- [Тестування React-компонентів](./react.md) — патерни `TestNetronProvider`
- [common — допоміжні засоби для промісів](../utilities/common.md#promise-helpers) — базові блоки, на яких побудовано `testing`
