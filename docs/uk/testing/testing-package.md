---
sidebar_position: 2
id: "uk/testing/testing-package"
slug: "/uk/docs/testing/testing-package"
title: "Пакет @omnitron-dev/testing"
description: "Утиліти тестування для різних середовищ виконання — асинхронні помічники, адаптери середовищ виконання, типи моків."
locale: "uk"
canonicalId: "testing/testing-package"
canonicalSha256: "bec71e7a633bdbea"
---

# @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

Допоміжні утиліти тестування для різних середовищ виконання. Один і той самий код тестів запускається на
**Vitest** (Node), **`bun:test`** (`bun test` у Bun) та **Deno test**.
Пакет надає типізовані примітиви моків, асинхронні помічники, визначення середовища виконання та
специфічні для Titan інструменти тестування.

Перевірено за `packages/testing/src/`.

## Що всередині {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — помічники для Promise, таймерів та подій у тестах
- `docker/` — помічники для запуску Postgres / Redis у тестах
- `helpers/` — загальні помічники для тестування
- `performance/` — бенчмарки та утиліти вимірювання затримок
- `runtime/` — адаптери середовищ виконання (Node/Vitest, Bun, Deno)
- `titan/` — специфічні для Titan утиліти тестування (Application, перевизначення DI)
- `env.ts` — помічники тестового середовища
- `errors.ts` — помічники для зіставлення помилок
- `globals.d.ts` — глобальні типи Vitest / Jest (без імпорту)
:::

## Визначення середовища виконання {#runtime-detection}

```typescript
import { RUNTIME, loadRuntimeAdapter } from '@omnitron-dev/testing';

RUNTIME;                        // 'node' | 'bun' | 'deno'

const adapter = await loadRuntimeAdapter();
adapter.test('my test', () => { /* ... */ });
adapter.expect(actual).toBe(expected);
```

Один і той самий тестовий код без змін виконується в Node (через Vitest), Bun (через
`bun:test`) і Deno (через `Deno.test`) для `describe`, `it`, `test`,
`expect`, чотирьох хуків та базового мокінгу `vi` (`fn`, `spyOn`,
`isMockFunction` і методів таймерів) — це гарантується тестом поверхні адаптера пакета
в усіх трьох середовищах виконання. (Розширені API, доступні лише у Vitest, як-от
мокінг модулів, залишаються специфічними для Node/Vitest.)

**Застереження щодо фіктивних таймерів:** `fakeTimers` працює в Node/Vitest та Deno
(`FakeTime`), але в **Bun** `fakeTimers` делегує виклики до `timerUtils` і діє як
тиха заглушка (no-op) у `v0.4.46` (перевіряйте за допомогою `supportsFakeTimers()` /
`skipIfNoFakeTimers()`). Кореневі експорти середовища виконання також включають `isNode`, `isBun`,
`isDeno`, `isVitest`, `normalizeGlobalChecks`, `expectAsync`, `sleep`,
`timerUtils`, `setupFakeTimers`, `teardownFakeTimers`, `advanceTimersByTime`,
`clearAllTimers`, а також прямі підшляхи адаптерів `./runtime/vitest`,
`./runtime/node`, `./runtime/bun` і `./runtime/deno`.

## Типізована функція моку {#typed-mock-function}

```typescript
import type { MockFunction } from '@omnitron-dev/testing';

const fetchMock: MockFunction<typeof fetch> = vi.fn();

fetchMock.mockResolvedValue(new Response('hello'));
await someCode(fetchMock);

expect(fetchMock).toHaveBeenCalledWith('/api/foo');
expect(fetchMock.mock.calls).toHaveLength(1);
expect(fetchMock.mock.lastCall()).toEqual(['/api/foo']);
```

`MockFunction<T>` зберігає тип `T`, тому `mock.calls[0]` є
виведеним кортежем параметрів, а не `any[]`.

## Асинхронні помічники — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

Також повторно експортується з кореня пакета.

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

Опитує умову, доки предикат не поверне істинне значення, або викидає помилку після завершення часу очікування:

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

Очікує одразу кілька подій на емітері, повертаючи їхні
корисні навантаження (payload) у запитаному порядку (і очищаючи всі таймери та решту
слухачів через `EventListenerTracker` у блоці `finally` при тайм-ауті або помилці
реєстрації):

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` та `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy` записує кожне корисне навантаження для однієї події та повертає
`{ events, clear }`. `EventCollector` робить те саме для кількох подій
і додає перевірки (assertions):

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

Реєструє слухачів і видаляє їх усіх одним викликом — типовою
причиною витоків у наборі тестів є слухач, якого ніхто не від'єднав:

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
за замовчуванням дорівнює 3, тож виклик, який передає нерозпізнаний ключ, все одно виконується тричі
і виглядає так, ніби він спрацював — на цій сторінці раніше було задокументовано
`{ attempts: 3 }`, що взагалі не зчитується.

`onRetry(error, attempt)` спрацьовує між спробами — саме цей хук варто використовувати, коли
нестабільний тест має повідомити, ЧОМУ він повторив спробу, а не лише те, що вона пройшла успішно.

### `createDeferred()` / `defer()` — проміс, що вирішується ззовні {#createdeferred--defer--a-promise-resolved-from-outside}

Дві форми однієї ідеї, і різниця полягає в тому, що ви отримуєте у відповідь:

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()` повертає простий `Deferred<T>` — `{ promise, resolve, reject }`, без
класу. `createDeferred()` повертає `DeferredPromise<T>`, який додає одну річ:
гетер `isSettled`.

У цьому полягає вся різниця, і її варто сформулювати прямо, адже
очевидне припущення помилкове. Повторний виклик `resolve` ігнорується ОБОМА — це
звичайна семантика Promise, а не те, що додає клас. Що справді додає клас, то це
можливість ЗАПИТАТИ, чи завершився проміс, не очікуючи на нього, що
потрібно тесту, коли необхідно переконатися, що чогось ІЩЕ НЕ сталося.

Використовуйте `defer()`, якщо вам не потрібна відповідь на це запитання.

Обидва варіанти є правильним рішенням, коли тест має дочекатися сигналу від
колбеку, і неправильним рішенням, коли умову можна просто опитувати —
для цього існує `waitFor`, який не залишає проміс «висіти», якщо подія
так і не надійде.

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

Збирає випуски однієї події, доки `condition(events)` не поверне істинне значення, а потім
повертає їх. Наведений вище `waitForEvents` очікує по одній події КОЖНОГО з названих типів;
цей метод очікує стільки подій ОДНОГО типу, скільки вимагає умова.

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

`TimeoutError` викидається помічниками очікування, тайм-ауту та подій;
`NotFoundError` викидається методом `PerfTimer.measure`; а `RetryError` — це
експортований клас помилки для використання споживачами (`retry()` повторно викидає вихідну останню помилку,
викинуту функцією `fn`, замість того щоб обгортати її в `RetryError`).

Щоб перевірити, що виклик відхиляється (rejects), використовуйте `assertRejects` з
`@omnitron-dev/testing/helpers`:

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), NotFoundError);
```

Завжди передавайте очікуваний рядок, RegExp або конструктор помилки другим
аргументом (пропуск `expectedError` має баг у `v0.4.46`, через який помилка перевірки
успішно вирішеного промісу перехоплюється та приглушується).

## Загальні помічники — `@omnitron-dev/testing/helpers` {#generic-helpers--omnitron-devtestinghelpers}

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
зчитує межі середовища), а `recordTraceReceipt(report)` записує верифіковану
квитанцію траси.

## Інструменти для Titan — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

Створює контейнер із вашими модулями, провайдерами та моками й може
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

`TestModule` також надає `mock()`, `stub()`,
`override(token).useValue / useClass / useFactory`, `spy()`, `get()`,
`resetMocks()`, `clearMocks()` та `restore()`.

:::warning{title="`TestModule.createApplication()` у `v0.4.46`"}
`createApplication()` **не** запускає застосунок, і у `v0.4.46` цей метод
намагається перепризначити властивість `container` об'єкта `Application`, яка має лише гетер (викидаючи
`TypeError: Cannot set property container of #<Application> which has only a getter`
у строгому режимі ESM). Використовуйте `createTestModule` лише для тестів на рівні контейнера через
`mod.getContainer()`, а якщо тесту потрібен повний життєвий цикл `Application`, використовуйте
`Application.create({ modules, providers, disableGracefulShutdown: true })`.
:::

`testModule()` — це те саме, але з плинним (fluent) білдером (`withModule`,
`withProvider`, `withMock`, `withConfig`, `withAutoMock`):

```typescript
const mod = testModule()
  .withModule(new AppModule())
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

Тонша обгортка для випадків, коли вам потрібен сам Application (також надає
`TestApplication.create(rootModule, options?)`, `has()`, `getApplication()`,
`getContainer()`, `addCleanup()`, `spyOn()` та `mock()`):

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

Зверніть увагу на два застереження у `v0.4.46` щодо `TestApplication`: `bootstrap()` передає
`gracefulShutdown: false` (що `Application` ігнорує на користь
`disableGracefulShutdown` / `processHandlers`), а `override()` звертається до
неіснуючої мапи `container.bindings` (`TypeError`); натомість передавайте перевизначення через
`Application.create({ modules, providers })`.

### Фікстури {#fixtures}

`TestSchemas`, `TestConfigs`, `TestRedisConfigs`, `TestModules`,
`TestData` та `TestTiming` — це готові фікстури для типових
структур; див. `packages/testing/src/titan/test-fixtures.ts`.

### Тестування бази даних, моки та тестові середовища {#database-testing-mocks-and-harnesses}

`@omnitron-dev/testing/titan` також експортує високорівневі помічники для баз даних,
моків базових сервісів, наборів тестів для менеджера процесів та інспекції DI-контейнера:

| Область | Експорти |
| --- | --- |
| **Тестування бази даних** | `DatabaseTestingModule` (`forTest`, `createIsolatedModule`), `DatabaseTestingService`, `DATABASE_TESTING_SERVICE`, `createTestDatabase`, `withTestDatabase`, `createTestDatabaseConfigs`, `cleanupTestDatabaseConfigs`, `getRecommendedTestDatabase`, `isDockerAvailable` |
| **Моки сервісів** | `createMockLogger`, `createMockConfigService`, `createMockRedisManager`, `createMockRedisClient`, `createMockSchedulerService`, `createMockEventBus` |
| **Фікстури Redis** | `createRedisTestFixture`, `cleanupRedisTestFixture`, `waitForRedis`, `createMockRedis`, `resolveTestRedisEndpoint`, `RedisPerformanceTester` |
| **Менеджер процесів** | `TestProcessManager`, `createTestProcessManager`, `MockProcessSpawner`, `AdvancedMockProcessSpawner`, `SimpleMockProcessSpawner`, `MockWorker`, `MockNetronClient`, `MockWorkerHandle` |
| **Тестові стенди й перевірки DI** | `TestContainer`, `createTestContainer`, `createIsolatedTestContainer`, `TestHarness`, `createTestHarness`, `MockProvider`, `SpyProvider`, `StubProvider`, `assertThrows`, `expectResolution`, `expectRejection`, `expectDependency`, `expectLifecycle` |
| **Утиліти DI та контейнера Nexus** | `createNexusTestContainer`, `createNexusTestModule`, `NexusTestModule`, `NexusTestModuleBuilder`, `MockProviderDI`, `createMockProvider`, `createAutoMockProvider`, `CallCountExpectation`, `CallArgumentsExpectation`, `NeverCalledExpectation`, `SnapshotContainer`, `IsolatedContainer`, `createTestProvider`, `createTestFactoryProvider`, `createTestClassProvider`, `createTestToken`, `verifyContainerState`, `cleanupTest`, `createTestSuite`, `registerModuleProviders`, `registerProvider`, `createSimpleTestContainer`, `resolveFromModule`, `hasProvider`, `getModuleTokens`, `MockContainer` |

:::note{title="Конфлікт імен із `@omnitron-dev/testing/async`"}
`@omnitron-dev/testing/titan` повторно експортує власні `waitFor(condition, timeout?, interval?)` з Nexus
(позиційні аргументи, викидає звичайний `Error`) та `createDeferred()` (простий
`{ promise, resolve, reject }` без `isSettled`), які відрізняються від
`waitFor` на основі `WaitOptions` і `createDeferred`, що повертає `DeferredPromise`,
експортованих з `@omnitron-dev/testing` та `@omnitron-dev/testing/async`.
:::

Див. [Патерни інтеграції](./integration.md#database-integration) для конкретних
прикладів використання `DatabaseTestingModule.forTest` та `withTestDatabase`.

## Допоміжні утиліти Docker — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

Використовуйте допоміжні утиліти для баз даних і Redis, коли інтеграційному тесту потрібен реальний сервіс. Кожна фабрика повертає `DockerContainer` із призначеними портами та методом `cleanup()`.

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

За використання `port: 'auto'` зчитуйте призначений порт локальної петлі з `container.ports.get(6379)`. Перевірки готовності PostgreSQL та MySQL використовують TCP, тож тимчасовий сокет ініціалізації не може позначити базу даних як готову. Власна функція `waitFor`, що вказує одночасно `port` і `healthcheck`, очікує виконання обох умов.

Обирайте унікальні імена для паралельних тестів. Колізія імен призводить до помилки ще до того, як утиліта зможе зачепити наявний контейнер. Очищення звертається до Docker ID, який створив менеджер. Ви можете приєднувати тести до наявної мережі за її іменем. Мережа залишається за своїм власником.

У репозиторії Omnitron команда `pnpm test:ci` запускає окремий проєкт Compose, виконує набір тестів робочого простору й видаляє тестові ресурси цього проєкту. Невдалий запуск, виконання тестів або завершення роботи повертає ненульовий код виходу. Під час запуску двох наборів тестів на одному хості призначте різні тестові порти, як описано в кореневому файлі Compose.

`RedisTestManager` також будує багатовузлові топології —
`createRedisCluster()`, `createRedisSentinel()` та утиліти з керованим
життєвим циклом `withRedis`, `withRedisCluster`, `withRedisSentinel` — тоді як
`DatabaseTestManager` додатково надає `createMySQLContainer`,
`createMariaDBContainer`, `withPostgres` і `withMySQL`, а
`DockerTestManager` (`withContainer` тощо) є спільним для них низькорівневим драйвером.

Для команд контейнера передавайте масив, щоб зберегти буквальні аргументи, включно
з порожніми рядками: `command: ['redis-server', '--save', '']`. Рядок навмисно
виконується через `sh -c`; ніколи не інтерполюйте недовірені значення в таку форму.
Запуски Docker відбуваються асинхронно, щоб один вузол не міг заблокувати перевірки
готовності іншого. Якщо створення кластера зазнає невдачі, утиліта очікує завершення
кожної спроби створення, очищає всі повернуті вузли й видаляє власну мережу.
Помилки запуску та очищення залишаються видимими разом.

## Допоміжні утиліти продуктивності — `@omnitron-dev/testing/performance` {#performance-helpers--omnitron-devtestingperformance}

```typescript
import { PerfTimer, MemoryLeakDetector } from '@omnitron-dev/testing/performance';

const timer = new PerfTimer();
timer.mark('start');
await parse(LARGE_INPUT);
timer.mark('end');

expect(timer.measure('parse', 'start', 'end')).toBeLessThan(50);
// Repeated runs: timer.getAverage('parse'), timer.getPercentile('parse', 95)
```

У цьому випадку доцільно використовувати процентиль за результатами повторних запусків:
одиничний вимір астрономічного часу, порівняний із фіксованим порогом у мілісекундах,
оцінює машину не менше, ніж сам код. `MemoryLeakDetector` (`measure()`,
`hasLeak(threshold?)`, `getTrend()`, `reset()`) відстежує зростання купи між
ітераціями (для точних показників запускайте Node із `--expose-gc`).

## Допоміжні утиліти змінних середовища — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

Спільні кінцеві точки для тестового стека. Порти навмисно відрізняються від
стандартних, щоб запуск тестів не міг звернутися до локального Redis або
Postgres розробника:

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

Кожне значення можна перевизначити через відповідну змінну середовища
(`TEST_REDIS_HOST`, `TEST_REDIS_PORT`, `TEST_POSTGRES_HOST`,
`TEST_POSTGRES_PORT`, `TEST_POSTGRES_USER`, `TEST_POSTGRES_PASSWORD`,
`TEST_POSTGRES_DB` — кожна з них також експортується як константа з
`@omnitron-dev/testing/env`).

Використовуйте спільну `TEST_POSTGRES_URL` у тестах баз даних замість дублювання
фіксованого порту. Явно задана `TEST_POSTGRES_URL` має пріоритет; наявна
CI-змінна `TEST_DATABASE_URL` також підтримується спільним резолвером.
`testPostgresUrl(name)` змінює лише назву бази даних, зберігаючи вибраний
сервер, облікові дані та параметри запиту. Інтеграційні перевірки PostgreSQL в Omnitron
завершують CI із помилкою, якщо цей тестовий сервіс недоступний. Локальні запуски позначають
відповідні набори тестів як пропущені та пояснюють, як запустити тестову інфраструктуру.

Тести робочого простору використовують суворий режим змінних середовища Turbo. Оголошені
параметри `TEST_*`, `OMNITRON_TEST_*`, `OMNITRON_HOME` та `USE_MOCK_REDIS` передаються
тестовим процесам і впливають на їхні ключі кешу. Параметри підключення до Docker і тимчасові
каталоги передаються явно. Отже, нестандартний тестовий порт вибирає ту саму кінцеву точку
як під час прямого тестування пакета, так і під час виконання повної команди робочого простору.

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

> **Примітка для `loadRuntimeAdapter()`:** Адаптер середовища виконання Node зчитує
> `global.describe`, `global.test`, `global.it`, `global.expect` та
> `global.vi`. Набори тестів, які викликають `loadRuntimeAdapter()`, мають увімкнути
> `globals: true` у своїй конфігурації Vitest (або використовувати явні імпорти Vitest у
> наборах лише для Node).

Коли в тестах увімкнено глобальні змінні, оголосіть `"types": ["node", "vitest/globals"]` у
їхній конфігурації TypeScript. Розв'язання пакетів підтримує як підняту (hoisted), так і
ізольовану структуру залежностей; явне підключення `node_modules/vitest/globals.d.ts`
передбачає лише один тип структури. Omnitron надає ці параметри спільно через
`tsconfig.vitest.json`. Тримайте тестовий `tsBuildInfoFile` окремо від кешу збірки,
щоб інкрементальні перевірки не могли повторно використовувати діагностику з іншого набору файлів.

## Крос-рантайм тести — Node + Bun + Deno {#cross-runtime-tests--node--bun--deno}

```typescript
// test/cross.test.ts (same file)
import { loadRuntimeAdapter } from '@omnitron-dev/testing';

const t = await loadRuntimeAdapter();

t.test('runs everywhere', () => {
  t.expect(1 + 1).toBe(2);
});
```

Запустіть за допомогою:

```bash
vitest run test/cross.test.ts            # Node
bun test test/cross.test.ts              # Bun
deno test test/cross.test.ts             # Deno
```

Один вихідний код, три середовища виконання, однакові твердження.

## Найкращі практики {#best-practices}

- **Використовуйте `createTestModule` (або `TestApplication`)** для будь-якого тесту, що
  зачіпає кілька модулів — він підключає реальний DI та коректно завершує роботу через `cleanup()`.
- **Перевизначайте на межах**, а не посередині. Перевизначайте
  поштовий сервіс (зовнішню межу), не перевизначайте внутрішній
  сервіс.
- **Обирайте правильну утиліту для баз даних:** `createTestDatabase({ forceSqlite: true })`
  або `withTestDatabase` для швидких тестів SQLite; `DatabaseTestingModule.forTest`
  із `TEST_POSTGRES_URL` або `DatabaseTestManager.createPostgresContainer`,
  коли поведінка залежить від реальної семантики Postgres (RLS, advisory locks, jsonb).
- **`waitForEvents` / `createEventSpy`** для перевірки подій; уникайте `setTimeout`.
- **Використовуйте `assertRejects` (`@omnitron-dev/testing/helpers`) або `assertThrows`
  (`@omnitron-dev/testing/titan`)** замість `try/catch + expect.fail` —
  це читабельніше та фіксує більше інформації.

## Антипатерни {#anti-patterns}

- **Очікування завершення промісів через паузи.** Використовуйте `flushPromises`, `waitFor` або
  `waitForCondition`.
- **Спільний екземпляр `Application` між тестами** без належного скидання.
  Змінений стан DI призводить до витоків між тестами.
- **Реальна мережа в модульних тестах.** Використовуйте моки; реальну мережу залишайте для
  інтеграційних / E2E-тестів.
- **Тести, що залежать від порядку виконання.** Vitest виконує тести паралельно; тест,
  залежний від порядку, у майбутньому стане нестабільним.

## Дивіться також {#see-also}

- [Огляд тестування](./index.md) — піраміда тестування та коли що використовувати
- [Інтеграційні патерни](./integration.md) — `createTestModule` та рецепти для баз даних
- [Крос-рантайм тестування](./cross-runtime.md) — Node + Bun + Deno
- [Тестування React-компонентів](./react.md) — патерни `TestNetronProvider`
- [common — допоміжні утиліти для промісів](../utilities/common.md#promise-helpers) — базові блоки, на яких побудований `testing`
