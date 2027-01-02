---
sidebar_position: 2
id: "uk/testing/testing-package"
slug: "/uk/docs/testing/testing-package"
title: "Пакет @omnitron-dev/testing"
description: "Утиліти для тестування в різних середовищах виконання — асинхронні допоміжні функції, адаптери середовищ виконання, типи моків."
locale: "uk"
canonicalId: "testing/testing-package"
canonicalSha256: "fda1b588551c96f8"
---

# @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

Допоміжні утиліти для тестування в різних середовищах виконання. Один і той самий код тестів запускається на **Vitest** (Node), **`bun:test`** (`bun test` у Bun) та **Deno test**. Пакет надає типізовані примітиви моків, асинхронні допоміжні функції, визначення середовища виконання та специфічні зв'язки тестування для Titan.

Перевірено за кодом у `packages/testing/src/`.

## Що всередині {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — допоміжні функції для Promise, таймерів і подій у тестах
- `docker/` — допоміжні функції для запуску Postgres / Redis у тестах
- `helpers/` — загальні допоміжні функції для тестування
- `performance/` — бенчмарки та утиліти вимірювання затримок
- `runtime/` — адаптери середовищ виконання (Node/Vitest, Bun, Deno)
- `titan/` — специфічні утиліти тестування для Titan (Application, перевизначення DI)
- `env.ts` — допоміжні функції для тестового середовища
- `errors.ts` — допоміжні функції для зіставлення помилок
- `globals.d.ts` — глобальні оголошення Vitest / Jest (без імпорту)
:::

## Визначення середовища виконання {#runtime-detection}

```typescript
import { RUNTIME, loadRuntimeAdapter } from '@omnitron-dev/testing';

RUNTIME;                        // 'node' | 'bun' | 'deno'

const adapter = await loadRuntimeAdapter();
adapter.test('my test', () => { /* ... */ });
adapter.expect(actual).toBe(expected);
```

Той самий шлях виконання тесту працює без змін у Node (через Vitest), Bun (через `bun:test`) та Deno (через `Deno.test`) для `describe`, `it`, `test`, `expect`, чотирьох хуків і базового мокінгу `vi` (`fn`, `spyOn`, `isMockFunction` і методів роботи з таймерами) — це гарантується тестом поверхні адаптера пакета в усіх трьох середовищах виконання. (Розширені API, специфічні лише для Vitest, наприклад мокінг модулів, залишаються прив'язаними до Node/Vitest.)

**Застереження щодо фіктивних таймерів:** `adapter.fakeTimers` / `adapter.vi` працює в Node/Vitest і Deno (`FakeTime`), але в **Bun** делегує виконання до `timerUtils` і у `v0.4.51` діє як тиха заглушка (no-op). Також зверніть увагу, що `supportsFakeTimers()` / `skipIfNoFakeTimers()` та кореневі допоміжні функції `timerUtils`, `setupFakeTimers`, `teardownFakeTimers`, `advanceTimersByTime` і `clearAllTimers` визначають середовище й працюють лише в Node/Vitest (повертаючи `false`/`true`/no-op як у Bun, так і в Deno). Кореневі експорти середовища виконання також включають `isNode`, `isBun`, `isDeno`, `isVitest`, `normalizeGlobalChecks`, `expectAsync`, `sleep` та прямі підшляхи адаптерів `./runtime/vitest`, `./runtime/node`, `./runtime/bun` і `./runtime/deno`.

## Типізована функція-мок {#typed-mock-function}

```typescript
import { vi } from 'vitest';

const fetchMock = vi.fn<typeof fetch>();

fetchMock.mockResolvedValue(new Response('hello'));
await someCode(fetchMock);

expect(fetchMock).toHaveBeenCalledWith('/api/foo');
expect(fetchMock.mock.calls).toHaveLength(1);
expect(fetchMock.mock.calls.at(-1)).toEqual(['/api/foo']);
```

Для переносимих перевірок останнього виклику в Node, Bun і Deno надавайте перевагу `mock.calls.at(-1)`. Зверніть увагу, що експортований інтерфейс `MockFunction<T>` типізує `mock.lastCall` як функцію (`() => Parameters<T> | undefined`, що відповідає адаптеру Deno), тоді як `vi.fn()` у Vitest надає `mock.lastCall` як властивість-масив (`Parameters<T> | undefined`), тому пряме присвоєння `vi.fn()` типу `MockFunction<T>` або виклик `mock.lastCall()` у Vitest завершиться помилкою.

## Асинхронні допоміжні функції — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

Також повторно експортується з кореня пакета.

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

Опитує предикат, доки він не стане істинним, або викидає помилку після завершення часу очікування:

```typescript
import { waitFor } from '@omnitron-dev/testing';

await waitFor(() => queue.size === 0, {
  timeout: 5_000,
  interval: 50,
  message: 'queue did not drain',
});
```

Значення за замовчуванням: тайм-аут 5 с, інтервал 50 мс, повідомлення `'Condition not met'`. `waitForCondition(fn, timeout, interval)` виконує ту саму перевірку, але з позиційними аргументами.

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

Очікує на кілька подій на емітері одночасно, повертаючи їхні корисні навантаження у запитаному порядку (і очищаючи всі таймери та решту слухачів через `EventListenerTracker` у блоці `finally` в разі тайм-ауту або помилки реєстрації):

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` і `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy` записує кожне корисне навантаження для однієї події та повертає `{ events, clear }`. `EventCollector` робить те саме для кількох подій і додає методи перевірок:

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

Реєструє слухачів і видаляє їх усіх за один виклик — зазвичай причиною витоків у наборі тестів стає слухач, якого ніхто не від'єднав:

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

`RetryOptions` має вигляд `{ retries?, delay?, backoff?, onRetry? }`. `retries` за замовчуванням дорівнює 3, тому виклик, у який передано нерозпізнаний ключ, усе одно виконається тричі й виглядатиме так, ніби спрацював — раніше на цій сторінці було задокументовано `{ attempts: 3 }`, який узагалі не зчитується.

`onRetry(error, attempt)` викликається між спробами — саме цей хук варто використовувати, коли нестабільному тесту потрібно повідомити, ЧОМУ відбувся повторний запуск, а не лише те, що він зрештою пройшов.

### `createDeferred()` / `defer()` — проміс, що вирішується ззовні {#createdeferred--defer--a-promise-resolved-from-outside}

Два варіанти однієї ідеї, і різниця полягає в тому, що саме ви отримуєте назад:

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()` повертає простий `Deferred<T>` — `{ promise, resolve, reject }`, без класу. `createDeferred()` повертає `DeferredPromise<T>`, який додає лише одне: геттер `isSettled`.

У цьому й полягає вся різниця, і варто сказати про це прямо, адже очевидне припущення є хибним. Повторний виклик `resolve` ігнорується ОБОМА варіантами — це звичайна семантика Promise, а не те, що додає клас. Клас додає можливість ЗАПИТАТИ, чи перейшов проміс у завершений стан, не очікуючи на нього через `await`, що потрібно тесту, коли треба перевірити, що щось ЩЕ НЕ відбулося.

Використовуйте `defer()`, якщо вам не потрібна відповідь на це запитання.

Обидва варіанти є правильним вибором, коли тест має дочекатися сигналу від колбеку, і неправильним, коли умову можна просто опитувати — для цього існує `waitFor`, який не залишає проміс завислим, якщо подія так і не надійде.

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

Збирає спрацьовування однієї події, доки `condition(events)` не поверне `true`, а потім завершується з ними. Наведений вище `waitForEvents` очікує по одній події КОЖНОГО з названих типів; ця ж функція чекає на стільки подій ОДНОГО типу, скільки вимагає умова.

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

Просувайте час уперед детерміновано замість реального очікування (`install()`, `restore()`, `tick(ms)`, `getCurrentTime()`, `getPendingCount()`, `clearAll()`, `reset()`; зауважте, що `setInterval` емулюється через рекурсивний `setTimeout`).

## Помилки — `errors.ts` {#errors--errorsts}

Пакет експортує власні класи помилок:

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

`TimeoutError` викидається допоміжними функціями очікування, тайм-аутів і подій; `NotFoundError` викидається методом `PerfTimer.measure`; а `RetryError` є експортованим класом помилки для використання споживачами (`retry()` повторно викидає необроблену останню помилку, яку викинула функція `fn`, а не обгортає її в `RetryError`).

Щоб перевірити, що виклик відхиляється з помилкою, використовуйте `assertRejects` із `@omnitron-dev/testing/helpers`:

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), Error);
```

Завжди передавайте очікуваний рядок, RegExp або стандартний `ErrorConstructor` (`typeof Error`, наприклад `Error`, `TypeError`) як другий аргумент (пропуск `expectedError` у `v0.4.51` має помилку, через яку помилка перевірки для успішно виконаного промісу перехоплюється та поглинається; для власних підкласів `Error` із нестандартними параметрами конструктора, як-от `NotFoundError`, використовуйте `await expect(...).rejects.toBeInstanceOf(NotFoundError)`).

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

Для вичерпних тестів скінченних автоматів `verifyFiniteTraces(model, subject, bounds)` досліджує обмежені траси дій щодо `FiniteTraceModel` (`readTraceBounds()` зчитує обмеження середовища), а `recordTraceReceipt(report)` записує квитанцію траси, яку можна перевірити.

## Специфічний прошарок для Titan — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

Створює `TestContainer` зі звичайних об'єктів `IModule` з Nexus, провайдерів і моків для швидких модульних тестів на рівні контейнера:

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

`TestModule` також надає `mock()`, `stub()`, `override(token).useValue / useClass / useFactory`, `spy()`, `get()`, `resetMocks()`, `clearMocks()` та `restore()`.

:::warning{title="`createTestModule` і `TestModule.createApplication()` у `v0.4.51`"}
- `createTestModule({ modules })` викликає `Container.loadModule` напряму, що зчитує лише власні поля `module.name` / `module.providers` / `module.imports` та ігнорує метадані декоратора `@Module(...)`. Передавання `new AppModule()` для класу з декоратором `@Module` реєструє нуль провайдерів, а передавання дескрипторів `DynamicModule` без `.name` (як-от `DatabaseTestingModule.forTest(...)` або `TitanDatabaseModule.forRoot(...)`) призводить до помилки TypeScript і викидає `Circular module dependency detected: undefined -> undefined` під час виконання. Завантажуйте класи з `@Module` та `DynamicModule` через `Application.create({ modules: [...], processHandlers: false, disableGracefulShutdown: true })` (або `new Application(...)` + `app.registerModule(...)` + `app.register(..., { override: true })`).
- `TestModule.createApplication()` **не** запускає застосунок, а у версії `v0.4.51` намагається перепризначити властивість `container` класу `Application`, яка має лише геттер (`TypeError` у строгому режимі ESM). Використовуйте `createTestModule` лише для тестів на рівні контейнера через `mod.getContainer()`.
:::

`testModule()` робить те саме за допомогою текучого білдера (`withModule`, `withProvider`, `withMock`, `withConfig`, `withAutoMock`):

```typescript
const mod = testModule()
  .withModule(UsersNexusModule)
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

Тонша обгортка для випадків, коли вам потрібен сам `Application` (також надає `TestApplication.create(rootModule, options?)`, `has()`, `getApplication()`, `getContainer()`, `addCleanup()`, `spyOn()` і `mock()`):

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

Зверніть увагу на два застереження щодо `TestApplication` у `v0.4.51`: `bootstrap()` передає `gracefulShutdown: false` (який `Application` ігнорує на користь `disableGracefulShutdown` / `processHandlers`), а `override()` звертається до неіснуючої мапи `container.bindings` (`TypeError`); щоб коректно перевизначити провайдери модуля, використовуйте `new Application({ processHandlers: false, disableGracefulShutdown: true })` із `app.registerModule(...)` та `app.register(token, def, { override: true })` перед `app.start()`.

### Фікстури {#fixtures}

`TestSchemas`, `TestConfigs`, `TestRedisConfigs`, `TestModules`, `TestData` і `TestTiming` — це готові фікстури для типових структур, див. `packages/testing/src/titan/test-fixtures.ts`.

### Тестування баз даних, моки та тестові каркаси {#database-testing-mocks-and-harnesses}

`@omnitron-dev/testing/titan` також експортує високорівневі допоміжні засоби для баз даних, моки базових сервісів, набори для менеджера процесів та інспекцію DI-контейнера:

| Область | Експорти |
| --- | --- |
| **Тестування баз даних** | `DatabaseTestingModule` (`forTest`, `createIsolatedModule`), `DatabaseTestingService`, `DATABASE_TESTING_SERVICE`, `createTestDatabase`, `withTestDatabase`, `createTestDatabaseConfigs`, `cleanupTestDatabaseConfigs`, `getRecommendedTestDatabase`, `isDockerAvailable` |
| **Моки сервісів** | `createMockLogger`, `createMockConfigService`, `createMockRedisManager`, `createMockRedisClient`, `createMockSchedulerService`, `createMockEventBus` |
| **Фікстури Redis** | `createRedisTestFixture`, `cleanupRedisTestFixture`, `waitForRedis`, `createMockRedis`, `resolveTestRedisEndpoint`, `RedisPerformanceTester` |
| **Менеджер процесів** | `TestProcessManager`, `createTestProcessManager`, `MockProcessSpawner`, `AdvancedMockProcessSpawner`, `SimpleMockProcessSpawner`, `MockWorker`, `MockNetronClient`, `MockWorkerHandle` |
| **DI-каркаси й твердження** | `TestContainer`, `createTestContainer`, `createIsolatedTestContainer`, `TestHarness`, `createTestHarness`, `MockProvider`, `SpyProvider`, `StubProvider`, `assertThrows`, `expectResolution`, `expectRejection`, `expectDependency`, `expectLifecycle` |
| **Утиліти Nexus DI і контейнера** | `createNexusTestContainer`, `createNexusTestModule`, `NexusTestModule`, `NexusTestModuleBuilder`, `MockProviderDI`, `createMockProvider`, `createAutoMockProvider`, `CallCountExpectation`, `CallArgumentsExpectation`, `NeverCalledExpectation`, `SnapshotContainer`, `IsolatedContainer`, `createTestProvider`, `createTestFactoryProvider`, `createTestClassProvider`, `createTestToken`, `verifyContainerState`, `cleanupTest`, `createTestSuite`, `registerModuleProviders`, `registerProvider`, `createSimpleTestContainer`, `resolveFromModule`, `hasProvider`, `getModuleTokens`, `MockContainer` |

:::note{title="Конфлікт імен із `@omnitron-dev/testing/async`"}
`@omnitron-dev/testing/titan` повторно експортує власні `waitFor(condition, timeout?, interval?)` з Nexus (позиційні аргументи, викидає звичайний `Error`) та `createDeferred()` (простий `{ promise, resolve, reject }` без `isSettled`), які відрізняються від `waitFor` на основі `WaitOptions` і `createDeferred`, що повертає `DeferredPromise`, які експортуються з `@omnitron-dev/testing` та `@omnitron-dev/testing/async`.
:::

Конкретні приклади з `DatabaseTestingModule.forTest` та `withTestDatabase` див. у [Патерни інтеграції](./integration.md#database-integration).

## Допоміжні засоби Docker — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

Використовуйте допоміжні засоби для баз даних і Redis, коли інтеграційному тесту потрібен справжній сервіс. Кожна фабрика повертає `DockerContainer` із призначеними портами та методом `cleanup()`.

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

За `port: 'auto'` зчитуйте призначений loopback-порт із `container.ports.get(6379)`. Перевірки готовності PostgreSQL та MySQL використовують TCP, тому тимчасовий сокет ініціалізації не може позначити базу даних як готову. Користувацький `waitFor`, який визначає і `port`, і `healthcheck`, очікує виконання обох умов.

Обирайте унікальні імена для паралельних тестів. Конфлікт імен завершується помилкою до того, як допоміжний засіб зможе торкнутися наявного контейнера. Очищення звертається до Docker ID, створеного менеджером. Ви можете підключати тести до наявної мережі за її іменем. Мережа залишається у свого власника.

У репозиторії Omnitron `pnpm test:ci` запускає окремий проєкт Compose, виконує набір тестів робочого простору й видаляє тестові ресурси цього проєкту. Невдалий запуск, збій у наборі тестів або помилка очищення повертає ненульовий код виходу. Під час запуску двох наборів тестів на одному хості призначайте різні тестові порти, як описано в кореневому файлі Compose.

`RedisTestManager` також будує багатовузлові топології — `createRedisCluster()`, `createRedisSentinel()` та допоміжні функції з керованим життєвим циклом `withRedis`, `withRedisCluster`, `withRedisSentinel` — тоді як `DatabaseTestManager` додатково надає `createMySQLContainer`, `createMariaDBContainer`, `withPostgres` і `withMySQL`, а `DockerTestManager` (`withContainer` тощо) є нижньорівневим драйвером, який вони спільно використовують.

Для команд контейнера передавайте масив, щоб зберегти буквальні аргументи, зокрема порожні рядки: `command: ['redis-server', '--save', '']`. Рядок навмисно запускається через `sh -c`; ніколи не інтерполюйте в таку форму недовірені значення. Запуски Docker виконуються асинхронно, щоб один вузол не міг заблокувати перевірки готовності іншого вузла. Якщо створення кластера завершується помилкою, допоміжний засіб очікує завершення кожної спроби створення, очищає всі повернуті вузли й видаляє власну мережу. Помилки запуску та очищення залишаються видимими разом.

## Допоміжні засоби для продуктивності — `@omnitron-dev/testing/performance` {#performance-helpers--omnitron-devtestingperformance}

```typescript
import { PerfTimer, MemoryLeakDetector } from '@omnitron-dev/testing/performance';

const timer = new PerfTimer();
timer.mark('start');
await parse(LARGE_INPUT);
timer.mark('end');

expect(timer.measure('parse', 'start', 'end')).toBeLessThan(50);
// Repeated runs: timer.getAverage('parse'), timer.getPercentile('parse', 95)
```

Корисним орієнтиром тут є процентиль за багаторазовими запусками: одиничне вимірювання фізичного часу у порівнянні з фіксованою межею в мілісекундах вимірює продуктивність машини так само, як і самого коду. `MemoryLeakDetector` (`measure()`, `hasLeak(threshold?)`, `getTrend()`, `reset()`) відстежує зростання купи між ітераціями (для точних показників запускайте Node із `--expose-gc`).

## Допоміжні засоби для змінних середовища — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

Спільні кінцеві точки для тестового стека. Порти навмисно відрізняються від типових, щоб запуск тестів не міг звернутися до власних Redis або Postgres розробника:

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

Кожне значення можна перевизначити за допомогою відповідної змінної середовища (`TEST_REDIS_HOST`, `TEST_REDIS_PORT`, `TEST_POSTGRES_HOST`, `TEST_POSTGRES_PORT`, `TEST_POSTGRES_USER`, `TEST_POSTGRES_PASSWORD`, `TEST_POSTGRES_DB` — кожна також експортується як константа з `@omnitron-dev/testing/env`).

Використовуйте спільну `TEST_POSTGRES_URL` у тестах баз даних замість повторення фіксованого порту. Явно задана `TEST_POSTGRES_URL` має пріоритет; наявна CI-змінна `TEST_DATABASE_URL` і надалі приймається спільним резолвером. `testPostgresUrl(name)` змінює лише назву бази даних і зберігає вибраний сервер, облікові дані та параметри запиту. Інтеграційні перевірки PostgreSQL в Omnitron завершують CI з помилкою, коли цей тестовий сервіс недоступний. Локальні запуски позначають відповідні набори тестів як пропущені та пояснюють, як запустити тестову інфраструктуру.

Тести робочого простору використовують суворий режим середовища Turbo. Оголошені параметри `TEST_*`, `OMNITRON_TEST_*`, `OMNITRON_HOME` та `USE_MOCK_REDIS` потрапляють до тестових процесів і впливають на їхні ключі кешу. Параметри підключення до Docker і тимчасові каталоги передаються явно. Тому користувацький тестовий порт вибирає ту саму кінцеву точку і в прямому тесті пакета, і в повній команді робочого простору.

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

> **Примітка щодо `loadRuntimeAdapter()`:** адаптер середовища виконання Node зчитує `global.describe`, `global.test`, `global.it`, `global.expect` та `global.vi`. Набори тестів, які викликають `loadRuntimeAdapter()`, повинні увімкнути `globals: true` у своїй конфігурації Vitest (або використовувати явні імпорти Vitest у наборах тестів лише для Node).

Коли тести вмикають глобальні змінні, оголосіть `"types": ["node", "vitest/globals"]` у їхній конфігурації TypeScript. Розв'язання пакетів підтримує як підняту (hoisted), так і ізольовану структуру залежностей; явне включення `node_modules/vitest/globals.d.ts` передбачає лише одну структуру. Omnitron надає ці параметри спільно через `tsconfig.vitest.json`. Тримайте тестовий `tsBuildInfoFile` окремо від кешу збірки, щоб інкрементальні перевірки не могли повторно використати діагностику з іншого набору файлів.

## Тестування в різних середовищах виконання — Node + Bun + Deno {#cross-runtime-tests--node--bun--deno}

```typescript
// test/cross.test.ts (same file)
import { loadRuntimeAdapter } from '@omnitron-dev/testing';

const t = await loadRuntimeAdapter();

t.test('runs everywhere', () => {
  t.expect(1 + 1).toBe(2);
});
```

Запуск:

```bash
vitest run test/cross.test.ts            # Node
bun test test/cross.test.ts              # Bun
deno test test/cross.test.ts             # Deno
```

Той самий вихідний код, три середовища виконання, однакові твердження.

## Найкращі практики {#best-practices}

- **Використовуйте `createTestModule` (або `TestApplication`)** для будь-якого тесту, що зачіпає кілька модулів — він підключає справжній DI та коректно завершує роботу через `cleanup()`.
- **Перевизначайте на межах**, а не посередині. Перевизначайте поштовий сервіс (зовнішню межу), не перевизначайте внутрішній сервіс.
- **Обирайте правильний помічник для бази даних:** `createTestDatabase({ forceSqlite: true })` або `withTestDatabase` для швидких тестів SQLite; `DatabaseTestingModule.forTest` із `TEST_POSTGRES_URL` або `DatabaseTestManager.createPostgresContainer`, коли поведінка залежить від реальної семантики Postgres (RLS, консультативні блокування (advisory locks), jsonb).
- **`waitForEvents` / `createEventSpy`** для тверджень щодо подій; уникайте `setTimeout`.
- **Використовуйте `assertRejects` (`@omnitron-dev/testing/helpers`) або `assertThrows` (`@omnitron-dev/testing/titan`)** замість `try/catch + expect.fail` — це зрозуміліше та фіксує більше інформації.

## Антипатерни {#anti-patterns}

- **Очікування через sleep, доки проміси вирішаться.** Використовуйте `flushPromises`, `waitFor` або `waitForCondition`.
- **Спільний `Application` між тестами** без належного скидання. Змінений стан DI протікає між тестами.
- **Справжня мережа в модульних тестах.** Використовуйте моки; залиште справжню мережу для інтеграційних / E2E-тестів.
- **Тести, що залежать від порядку виконання.** Vitest виконує тести паралельно; тест, залежний від порядку, — це майбутній нестабільний тест.

## Див. також {#see-also}

- [Огляд тестування](./index.md) — піраміда тестування та коли що використовувати
- [Патерни інтеграції](./integration.md) — `createTestModule` і рецепти для баз даних
- [Тестування в різних середовищах виконання](./cross-runtime.md) — Node + Bun + Deno
- [Тестування React-компонентів](./react.md) — патерни `TestNetronProvider`
- [common — допоміжні засоби для промісів](../utilities/common.md#promise-helpers) — базові блоки, на яких будується `testing`
