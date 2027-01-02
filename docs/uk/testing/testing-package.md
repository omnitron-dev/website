---
sidebar_position: 2
id: "uk/testing/testing-package"
slug: "/uk/docs/testing/testing-package"
title: "Пакет @omnitron-dev/testing"
description: "Утиліти для тестування в різних середовищах виконання — асинхронні допоміжні функції, адаптери середовищ виконання, типи моків."
locale: "uk"
canonicalId: "testing/testing-package"
canonicalSha256: "708c72172b855fda"
---

# @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

Допоміжні утиліти для тестування в різних середовищах виконання. Той самий
вихідний код тестів працює на **Vitest** (Node), **`bun:test`** (`bun test` у
Bun) та **Deno test**. Надає типізовані примітиви моків, асинхронні утиліти,
визначення середовища виконання та специфічні тестові інструменти для Titan.

Перевірено на відповідність `packages/testing/src/`.

## Що всередині {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — Допоміжні утиліти для Promise, таймерів і подій у тестах
- `docker/` — Утиліти для запуску Postgres / Redis у тестах
- `helpers/` — Загальні допоміжні утиліти для тестування
- `performance/` — Бенчмарки та утиліти вимірювання затримок
- `runtime/` — Адаптери середовищ виконання (Node/Vitest, Bun, Deno)
- `titan/` — Тестові утиліти для Titan (Application, перевизначення DI)
- `env.ts` — Утиліти тестового середовища
- `errors.ts` — Утиліти для зіставлення помилок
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

Той самий шлях виконання тестового коду без змін працює в Node (через Vitest),
Bun (через `bun:test`) та Deno (через `Deno.test`) для `describe`, `it`,
`test`, `expect`, чотирьох хуків і базового мокування `vi` (`fn`, `spyOn`,
`isMockFunction` та методів роботи з таймерами) — це гарантується тестом
поверхні адаптера пакета в усіх трьох середовищах виконання. (Розширені API,
специфічні лише для Vitest, такі як мокування модулів, залишаються
прив'язаними до Node/Vitest.)

**Застереження щодо фіктивних таймерів:** `fakeTimers` працює в Node/Vitest та
Deno (`FakeTime`), але в **Bun** `fakeTimers` делегує виклики до `timerUtils` і
у версії `v0.4.47` діє як тиха порожня операція (перевіряйте через
`supportsFakeTimers()` / `skipIfNoFakeTimers()`). Кореневі експорти середовища
виконання також включають `isNode`, `isBun`, `isDeno`, `isVitest`,
`normalizeGlobalChecks`, `expectAsync`, `sleep`, `timerUtils`,
`setupFakeTimers`, `teardownFakeTimers`, `advanceTimersByTime`,
`clearAllTimers`, а також прямі підшляхи адаптерів `./runtime/vitest`,
`./runtime/node`, `./runtime/bun` і `./runtime/deno`.

## Типізована mock-функція {#typed-mock-function}

```typescript
import { vi } from 'vitest';

const fetchMock = vi.fn<typeof fetch>();

fetchMock.mockResolvedValue(new Response('hello'));
await someCode(fetchMock);

expect(fetchMock).toHaveBeenCalledWith('/api/foo');
expect(fetchMock.mock.calls).toHaveLength(1);
expect(fetchMock.mock.calls.at(-1)).toEqual(['/api/foo']);
```

Надавайте перевагу `mock.calls.at(-1)` для переносимої перевірки останнього
виклику в Node, Bun і Deno. Зверніть увагу, що експортований інтерфейс
`MockFunction<T>` типізує `mock.lastCall` як функцію
(`() => Parameters<T> | undefined`, що відповідає адаптеру Deno), тоді як
`vi.fn()` у Vitest надає `mock.lastCall` як властивість-масив
(`Parameters<T> | undefined`), тому пряме присвоєння `vi.fn()` до
`MockFunction<T>` або виклик `mock.lastCall()` у Vitest завершується помилкою.

## Асинхронні допоміжні утиліти — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

Також реекспортується з кореня пакета.

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

Опитує предикат, доки він не поверне істинне значення, або викидає виняток
після завершення часу очікування:

```typescript
import { waitFor } from '@omnitron-dev/testing';

await waitFor(() => queue.size === 0, {
  timeout: 5_000,
  interval: 50,
  message: 'queue did not drain',
});
```

Значення за замовчуванням: таймаут 5 с, інтервал 50 мс, повідомлення
`'Condition not met'`. `waitForCondition(fn, timeout, interval)` виконує ту
саму перевірку з позиційними аргументами.

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

Очікує одразу кілька подій на емітері, повертаючи їхні корисні навантаження у
запитаному порядку (та очищаючи всі таймери й решту слухачів через
`EventListenerTracker` у блоці `finally` у разі таймауту або помилки
реєстрації):

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` та `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy` записує кожне корисне навантаження для однієї події та
повертає `{ events, clear }`. `EventCollector` робить те саме для кількох
подій і додає перевірки:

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

Реєструє слухачів і видаляє їх усіх одним викликом — типовою причиною витоків у
наборі тестів є слухач, якого ніхто не від'єднав:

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
за замовчуванням дорівнює 3, тож виклик із нерозпізнаним ключем усе одно
виконається тричі й виглядатиме так, ніби він спрацював — раніше на цій сторінці
було задокументовано `{ attempts: 3 }`, який узагалі не зчитується.

`onRetry(error, attempt)` спрацьовує між спробами — саме цей хук варто
використовувати, коли нестабільному тесту потрібно повідомити, ЧОМУ відбувся
повтор, а не лише те, що він пройшов.

### `createDeferred()` / `defer()` — проміс, що розв'язується ззовні {#createdeferred--defer--a-promise-resolved-from-outside}

Дві форми однієї й тієї самої ідеї, а різниця полягає в тому, що саме ви
отримуєте у відповідь:

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()` повертає простий об'єкт `Deferred<T>` — `{ promise, resolve, reject }`,
без класу. `createDeferred()` повертає `DeferredPromise<T>`, який додає одну
річ: гетер `isSettled`.

У цьому полягає вся різниця, і варто сказати про це прямо, адже очевидне
припущення хибне. Повторний виклик `resolve` ігнорується ОБОМА — це звичайна
семантика Promise, а не те, що додає клас. Клас додає можливість ЗАПИТАТИ, чи
завершився проміс, не очікуючи його, що потрібно тесту, коли треба переконатися,
що щось ЩЕ НЕ відбулося.

Використовуйте `defer()`, якщо вам не потрібна відповідь на це запитання.

Будь-який із цих варіантів є правильним вибором, коли тест має дочекатися
сигналу від колбеку, і неправильним — коли умову можна просто опитувати: для
цього існує `waitFor`, який не залишає проміс «висіти», якщо подія так і не
надійде.

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

Збирає випромінювання однієї події, доки `condition(events)` не поверне `true`,
після чого розв'язується з ними. Наведений вище `waitForEvents` очікує по одній
події кожного із зазначених типів; цей же збирає стільки екземплярів ОДНІЄЇ
події, скільки вимагає умова.

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

Детерміновано просуває час уперед замість очікування через сон (`install()`,
`restore()`, `tick(ms)`, `getCurrentTime()`, `getPendingCount()`, `clearAll()`,
`reset()`; зауважте, що `setInterval` емулюється через рекурсивний
`setTimeout`).

## Помилки — `errors.ts` {#errors--errorsts}

Пакет експортує власні класи помилок:

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

`TimeoutError` викидається утилітами очікування, таймауту та подій;
`NotFoundError` викидається методом `PerfTimer.measure`; а `RetryError` є
експортованим класом помилки для використання споживачами (`retry()` повторно
викидає вихідну останню помилку, яку викинула `fn`, а не обгортає її в
`RetryError`).

Для перевірки того, що виклик відхиляється, використовуйте `assertRejects` з
`@omnitron-dev/testing/helpers`:

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), NotFoundError);
```

Завжди передавайте очікуваний рядок, `RegExp` або конструктор помилки другим
аргументом (якщо пропустити `expectedError`, у версії `v0.4.47` проявляється
помилка, через яку помилка перевірки для успішно розв'язаного промісу
перехоплюється та поглинається).

## Загальні допоміжні утиліти — `@omnitron-dev/testing/helpers` {#generic-helpers--omnitron-devtestinghelpers}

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

Для вичерпних тестів скінченних автоматів
`verifyFiniteTraces(model, subject, bounds)` досліджує обмежені траси дій
відносно `FiniteTraceModel` (`readTraceBounds()` зчитує межі середовища), а
`recordTraceReceipt(report)` записує квитанцію траси, яку можна перевірити.

## Інтеграційний шар для Titan — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

Створює `TestContainer` зі звичайними об'єктами `IModule` з Nexus, провайдерами та
моками для швидких модульних тестів на рівні контейнера:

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

`TestModule` також надає `mock()`, `stub()`,
`override(token).useValue / useClass / useFactory`, `spy()`, `get()`,
`resetMocks()`, `clearMocks()` та `restore()`.

:::warning{title="`createTestModule` та `TestModule.createApplication()` у `v0.4.47`"}
- `createTestModule({ modules })` викликає `Container.loadModule` безпосередньо, який
  читає лише власні поля `module.name` / `module.providers` / `module.imports`
  і ігнорує метадані декоратора `@Module(...)`. Передавання `new AppModule()` для
  класу з декоратором `@Module` реєструє нуль провайдерів, а передавання дескрипторів
  `DynamicModule` без `.name` (як-от `DatabaseTestingModule.forTest(...)` або
  `TitanDatabaseModule.forRoot(...)`) призводить до помилки TypeScript і викидає
  `Circular module dependency detected: undefined -> undefined` під час виконання.
  Завантажуйте класи `@Module` та `DynamicModule` через
  `Application.create({ modules: [...], processHandlers: false, disableGracefulShutdown: true })`
  (або `new Application(...)` + `app.registerModule(...)` + `app.register(..., { override: true })`).
- `TestModule.createApplication()` **не** запускає застосунок, а у версії
  `v0.4.47` намагається переприсвоїти властивість `container` класу `Application`, що має
  лише геттер (`TypeError` у строгому режимі ESM). Використовуйте `createTestModule`
  лише для тестів на рівні контейнера через `mod.getContainer()`.
:::

`testModule()` робить те саме за допомогою текучого конструктора (`withModule`,
`withProvider`, `withMock`, `withConfig`, `withAutoMock`):

```typescript
const mod = testModule()
  .withModule(UsersNexusModule)
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

Тонша обгортка, коли вам потрібен сам `Application` (також надає
`TestApplication.create(rootModule, options?)`, `has()`, `getApplication()`,
`getContainer()`, `addCleanup()`, `spyOn()` та `mock()`):

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

Зверніть увагу на два застереження щодо `TestApplication` у `v0.4.47`: `bootstrap()` передає
`gracefulShutdown: false` (який `Application` ігнорує на користь
`disableGracefulShutdown` / `processHandlers`), а `override()` звертається до
неіснуючої мапи `container.bindings` (`TypeError`); щоб коректно перевизначати
провайдери модулів, використовуйте `new Application({ processHandlers: false, disableGracefulShutdown: true })`
разом з `app.registerModule(...)` та `app.register(token, def, { override: true })`
перед `app.start()`.

### Фікстури {#fixtures}

`TestSchemas`, `TestConfigs`, `TestRedisConfigs`, `TestModules`,
`TestData` та `TestTiming` — це готові фікстури для типових
структур даних; дивіться `packages/testing/src/titan/test-fixtures.ts`.

### Тестування баз даних, моки та тестові обв'язки {#database-testing-mocks-and-harnesses}

`@omnitron-dev/testing/titan` також експортує високорівневі допоміжні засоби для баз даних,
моки основних сервісів, набори для менеджера процесів та інструменти інспекції DI-контейнера:

| Область | Експорти |
| --- | --- |
| **Тестування баз даних** | `DatabaseTestingModule` (`forTest`, `createIsolatedModule`), `DatabaseTestingService`, `DATABASE_TESTING_SERVICE`, `createTestDatabase`, `withTestDatabase`, `createTestDatabaseConfigs`, `cleanupTestDatabaseConfigs`, `getRecommendedTestDatabase`, `isDockerAvailable` |
| **Моки сервісів** | `createMockLogger`, `createMockConfigService`, `createMockRedisManager`, `createMockRedisClient`, `createMockSchedulerService`, `createMockEventBus` |
| **Фікстури Redis** | `createRedisTestFixture`, `cleanupRedisTestFixture`, `waitForRedis`, `createMockRedis`, `resolveTestRedisEndpoint`, `RedisPerformanceTester` |
| **Менеджер процесів** | `TestProcessManager`, `createTestProcessManager`, `MockProcessSpawner`, `AdvancedMockProcessSpawner`, `SimpleMockProcessSpawner`, `MockWorker`, `MockNetronClient`, `MockWorkerHandle` |
| **Тестові обв'язки DI та твердження** | `TestContainer`, `createTestContainer`, `createIsolatedTestContainer`, `TestHarness`, `createTestHarness`, `MockProvider`, `SpyProvider`, `StubProvider`, `assertThrows`, `expectResolution`, `expectRejection`, `expectDependency`, `expectLifecycle` |
| **Утиліти Nexus DI та контейнера** | `createNexusTestContainer`, `createNexusTestModule`, `NexusTestModule`, `NexusTestModuleBuilder`, `MockProviderDI`, `createMockProvider`, `createAutoMockProvider`, `CallCountExpectation`, `CallArgumentsExpectation`, `NeverCalledExpectation`, `SnapshotContainer`, `IsolatedContainer`, `createTestProvider`, `createTestFactoryProvider`, `createTestClassProvider`, `createTestToken`, `verifyContainerState`, `cleanupTest`, `createTestSuite`, `registerModuleProviders`, `registerProvider`, `createSimpleTestContainer`, `resolveFromModule`, `hasProvider`, `getModuleTokens`, `MockContainer` |

:::note{title="Колізія імен із `@omnitron-dev/testing/async`"}
`@omnitron-dev/testing/titan` повторно експортує власні функції Nexus `waitFor(condition, timeout?, interval?)`
(позиційні аргументи, викидає звичайну `Error`) та `createDeferred()` (звичайний
`{ promise, resolve, reject }` без `isSettled`), які відрізняються від
`waitFor` на основі `WaitOptions` та `createDeferred`, що повертає `DeferredPromise`,
які експортуються з `@omnitron-dev/testing` та `@omnitron-dev/testing/async`.
:::

Конкретні приклади використання `DatabaseTestingModule.forTest` та `withTestDatabase` дивіться в розділі [Патерни інтеграції](./integration.md#database-integration).

## Допоміжні засоби Docker — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

Використовуйте допоміжні засоби для баз даних і Redis, коли інтеграційному тесту потрібен реальний сервіс. Кожна фабрика повертає `DockerContainer` із призначеними портами та методом `cleanup()`.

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

З параметром `port: 'auto'` зчитуйте призначений loopback-порт через `container.ports.get(6379)`. Перевірки готовності PostgreSQL та MySQL використовують TCP, щоб тимчасовий сокет ініціалізації не міг позначити базу даних як готову. Власний `waitFor`, який вказує одночасно `port` і `healthcheck`, очікує виконання обох умов.

Обирайте унікальні імена для паралельних тестів. Колізія імен завершується помилкою до того, як допоміжний засіб зможе торкнутися наявного контейнера. Очищення звертається за Docker ID, який створив менеджер. Ви можете приєднати тести до наявної мережі за іменем. Мережа залишається за своїм власником.

У репозиторії Omnitron команда `pnpm test:ci` запускає виділений проєкт Compose, виконує набір тестів робочого простору та видаляє тестові ресурси цього проєкту. Невдалий запуск, проходження тестів або завершення роботи повертає ненульовий код виходу. Під час запуску двох наборів на одному хості призначте різні тестові порти, як описано в кореневому файлі Compose.

`RedisTestManager` також будує багатовузлові топології —
`createRedisCluster()`, `createRedisSentinel()` та допоміжні засоби з керованим життєвим циклом
`withRedis`, `withRedisCluster`, `withRedisSentinel` — тоді як
`DatabaseTestManager` додатково надає `createMySQLContainer`,
`createMariaDBContainer`, `withPostgres` і `withMySQL`, а
`DockerTestManager` (`withContainer` тощо) є нижньорівневим драйвером, який вони спільно використовують.

Для команд контейнера передавайте масив, щоб зберегти буквальні аргументи, включно з
порожніми рядками: `command: ['redis-server', '--save', '']`. Рядок навмисно
виконується через `sh -c`; ніколи не інтерполюйте недовірені значення в такій формі. Запуски Docker
виконуються асинхронно, тож жоден вузол не може блокувати перевірки готовності іншого вузла. Якщо
створення кластера зазнає невдачі, допоміжний засіб очікує на всі спроби створення,
очищає всі повернуті вузли та видаляє власну мережу. Помилки запуску та очищення
залишаються видимими разом.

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

Перцентиль за повторними запусками — саме та форма, яка тут корисна: одиничне
вимірювання настінного часу у порівнянні з фіксованою межею в мілісекундах
вимірює машину не менше, ніж сам код. `MemoryLeakDetector` (`measure()`,
`hasLeak(threshold?)`, `getTrend()`, `reset()`) відстежує зростання купи між
ітераціями (запускайте Node із прапорцем `--expose-gc` для точних показників).

## Допоміжні засоби для змінних середовища — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

Спільні кінцеві точки для тестового стеку. Порти навмисно відрізняються від
типових, щоб тестовий запуск не міг звернутися до власного Redis або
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

Використовуйте спільну змінну `TEST_POSTGRES_URL` у тестах баз даних замість повторення
фіксованого порту. Явно задана `TEST_POSTGRES_URL` має пріоритет; наявна
змінна CI `TEST_DATABASE_URL` продовжує прийматися спільним резолвером.
`testPostgresUrl(name)` змінює лише назву бази даних і зберігає вибраний
сервер, облікові дані та параметри запиту. Інтеграційні перевірки PostgreSQL в Omnitron
завершують CI з помилкою, коли цей тестовий сервіс недоступний. Локальні запуски позначають
відповідні набори як пропущені та пояснюють, як запустити тестову інфраструктуру.

Тести робочого простору використовують суворий режим середовища Turbo. Оголошені параметри `TEST_*`,
`OMNITRON_TEST_*`, `OMNITRON_HOME` та `USE_MOCK_REDIS` доходять до тестових
процесів і впливають на їхні ключі кешу. Параметри підключення до Docker і тимчасові
каталоги передаються явно. Тому власний тестовий порт вибирає ту саму
кінцеву точку як у прямому тесті пакета, так і в повній команді робочого простору.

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

> **Примітка щодо `loadRuntimeAdapter()`:** Адаптер середовища виконання Node читає
> `global.describe`, `global.test`, `global.it`, `global.expect` та
> `global.vi`. Набори тестів, які викликають `loadRuntimeAdapter()`, мають увімкнути
> `globals: true` у своїй конфігурації Vitest (або використовувати явні імпорти Vitest у
> наборах лише для Node).

Коли тести вмикають globals, оголосіть `"types": ["node", "vitest/globals"]` у
їхній конфігурації TypeScript. Розв'язання пакетів підтримує як підняті (hoisted), так і
ізольовані схеми залежностей; явне включення `node_modules/vitest/globals.d.ts`
передбачає лише одну схему. Omnitron поширює ці параметри через
`tsconfig.vitest.json`. Тримайте тестовий `tsBuildInfoFile` окремо від кешу
збірки, щоб інкрементальні перевірки не могли повторно використовувати діагностику з іншого набору файлів.

## Крос-рантаймові тести — Node + Bun + Deno {#cross-runtime-tests--node--bun--deno}

```typescript
// test/cross.test.ts (same file)
import { loadRuntimeAdapter } from '@omnitron-dev/testing';

const t = await loadRuntimeAdapter();

t.test('runs everywhere', () => {
  t.expect(1 + 1).toBe(2);
});
```

Запускайте так:

```bash
vitest run test/cross.test.ts            # Node
bun test test/cross.test.ts              # Bun
deno test test/cross.test.ts             # Deno
```

Один і той самий початковий код, три середовища виконання, ідентичні твердження.

## Найкращі практики {#best-practices}

- **Використовуйте `createTestModule` (або `TestApplication`)** для будь-якого тесту, що зачіпає
  кілька модулів — це налаштовує справжній DI та коректно очищує ресурси через `cleanup()`.
- **Перевизначайте на межах**, а не всередині. Перевизначайте
  поштовий клієнт (зовнішня межа), не перевизначайте внутрішній
  сервіс.
- **Обирайте правильний допоміжний засіб для бази даних:** `createTestDatabase({ forceSqlite: true })`
  або `withTestDatabase` для швидких тестів SQLite; `DatabaseTestingModule.forTest`
  проти `TEST_POSTGRES_URL` або `DatabaseTestManager.createPostgresContainer`,
  коли поведінка залежить від реальної семантики Postgres (RLS, рекомендаційні блокування, jsonb).
- **`waitForEvents` / `createEventSpy`** для перевірки подій; уникайте `setTimeout`.
- **Використовуйте `assertRejects` (`@omnitron-dev/testing/helpers`) або `assertThrows`
  (`@omnitron-dev/testing/titan`)** замість `try/catch + expect.fail` —
  це читабельніше та фіксує більше інформації.

## Антипатерни {#anti-patterns}

- **Очікування завершення промісів через паузи.** Використовуйте `flushPromises`, `waitFor` або
  `waitForCondition`.
- **Спільний `Application` між тестами** без належного скидання.
  Змінений стан DI протікає між тестами.
- **Реальна мережа в модульних тестах.** Використовуйте моки; реальну мережу залиште для
  інтеграційних та E2E-тестів.
- **Тести, що залежать від порядку виконання.** Vitest виконує тести паралельно;
  тест, залежний від порядку, у майбутньому стане нестабільним.

## Дивіться також {#see-also}

- [Огляд тестування](./index.md) — піраміда тестування та коли що використовувати
- [Патерни інтеграції](./integration.md) — `createTestModule` та рецепти для баз даних
- [Крос-рантаймове тестування](./cross-runtime.md) — Node + Bun + Deno
- [Тестування компонентів React](./react.md) — патерни `TestNetronProvider`
- [common — допоміжні засоби для промісів](../utilities/common.md#promise-helpers) — базові блоки, на яких будується `testing`
