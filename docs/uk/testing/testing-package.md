---
sidebar_position: 2
id: "uk/testing/testing-package"
slug: "/uk/docs/testing/testing-package"
title: "Пакет @omnitron-dev/testing"
description: "Утиліти тестування для різних середовищ виконання — асинхронні допоміжні функції, адаптери середовищ виконання, типи моків."
locale: "uk"
canonicalId: "testing/testing-package"
canonicalSha256: "d212061cef2802e7"
---

# @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

Допоміжні утиліти для тестування в різних середовищах виконання. Один і той самий код тестів запускається у **Vitest** (Node + Bun) та **Deno test**. Пакет надає типізовані примітиви для моків, асинхронні допоміжні функції, визначення середовища виконання та інтеграційні утиліти для Titan.

Перевірено відповідно до `packages/testing/src/`.

## Що всередині {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — допоміжні функції для Promise, таймерів і подій у тестах
- `docker/` — утиліти для запуску Postgres / Redis у тестах
- `helpers/` — загальні допоміжні функції для тестування
- `performance/` — бенчмарки та утиліти вимірювання затримок
- `runtime/` — адаптери середовищ виконання (vitest / jest / bun / deno)
- `titan/` — утиліти тестування для Titan (`Application`, перевизначення DI)
- `env.ts` — утиліти тестового середовища
- `errors.ts` — утиліти для перевірки помилок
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

Той самий код тестів без змін виконується в Node + Bun (через Vitest) і Deno (через нативний `Deno.test`) для `describe`, `it`, `test`, `expect`, чотирьох хуків життєвого циклу та `fakeTimers` — тест поверхні API у пакеті падає, якщо три адаптери розходяться.

**Винятком є мокінг**: у Node та Bun використовується `vi`, а в Deno — `mockFn`. Якщо ваш тест використовує моки, ця частина не буде переносною в такому вигляді.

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

`MockFunction<T>` зберігає тип `T`, тому `mock.calls[0]` має виведений кортеж параметрів, а не `any[]`.

## Асинхронні допоміжні функції — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

Також реекспортується з кореня пакета.

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

Періодично перевіряє предикат, доки він не поверне `true`, або викидає помилку після завершення часу очікування:

```typescript
import { waitFor } from '@omnitron-dev/testing';

await waitFor(() => queue.size === 0, {
  timeout: 5_000,
  interval: 50,
  message: 'queue did not drain',
});
```

Типові значення: таймаут 5 с, інтервал 50 мс, повідомлення `'Condition not met'`. `waitForCondition(fn, timeout, interval)` виконує ту саму перевірку, але з позиційними аргументами.

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

Очікує одразу кілька подій на емітері та повертає їхні дані (payload) у тому порядку, у якому вони були запитані:

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` і `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy` записує всі дані для однієї події та повертає `{ events, clear }`. `EventCollector` робить те саме для кількох подій і додає методи для тверджень (assertions):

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

Реєструє слухачів і видаляє їх усіх одним викликом — типовою причиною витоків у наборі тестів є слухач, якого ніхто не відписав:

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

`RetryOptions` має вигляд `{ retries?, delay?, backoff?, onRetry? }`. Типове значення `retries` — 3, тому виклик із нерозпізнаним ключем усе одно виконається тричі та виглядатиме так, ніби спрацював — раніше на цій сторінці було задокументовано `{ attempts: 3 }`, який узагалі не зчитується.

`onRetry(error, attempt)` спрацьовує між спробами — це саме той хук, який варто використовувати, коли нестабільному тесту потрібно повідомити, ЧОМУ відбувся повтор, а не лише те, що він зрештою пройшов.

### `createDeferred()` / `defer()` — проміс, що розв'язується ззовні {#createdeferred--defer--a-promise-resolved-from-outside}

Дві форми однієї ідеї, і різниця полягає в тому, що ви отримуєте у відповідь:

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()` повертає звичайний `Deferred<T>` — `{ promise, resolve, reject }`, без класу. `createDeferred()` повертає `DeferredPromise<T>`, який додає одну річ: геттер `isSettled`.

Це вся різниця, і її варто сформулювати прямо, адже очевидне припущення тут хибне. Повторний виклик `resolve` ігнорується ОБОМА — це стандартна семантика Promise, а не те, що додає клас. Клас додає можливість ЗАПИТАТИ, чи проміс уже завершився (settled), не очікуючи на нього через `await` — це потрібно тесту, коли треба перевірити, що щось ІЩЕ не відбулося.

Використовуйте `defer()`, якщо вам не потрібна відповідь на це запитання.

Обидва варіанти є правильним вибором, коли тест має дочекатися сигналу від колбеку, і неправильним вибором, коли умову можна просто періодично перевіряти — для цього існує `waitFor`, який не залишає проміс «висіти», якщо подія так і не надійде.

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

Збирає генерації однієї події, доки `condition(events)` не поверне `true`, а потім повертає зібрані дані. Наведений вище `waitForEvents` чекає по одній події КОЖНОГО з названих типів; ця функція чекає стільки спрацювань ОДНІЄЇ події, скільки вимагає умова.

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

Просувайте час уперед детерміновано замість використання пауз (`sleep`).

## Помилки — `errors.ts` {#errors--errorsts}

Пакет експортує власні типи помилок, які викидають наведені вище допоміжні функції:

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

Щоб перевірити, що виклик відхиляється з помилкою, використовуйте `assertRejects` із `@omnitron-dev/testing/helpers`:

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), NotFoundError);
```

Функція приймає рядок, регулярний вираз (`RegExp`) або конструктор помилки.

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

const dir = await createTempDir();
afterEach(() => cleanupTempDir(dir));

const restore = suppressConsole();   // silence console.* for one test
restore();

await withFixture(myFixture, async (instance) => { /* … */ });
```

Для вичерпного тестування скінченних автоматів `verifyFiniteTraces(model, subject, bounds)` досліджує обмежені траси дій відносно `FiniteTraceModel` (`readTraceBounds()` зчитує обмеження зі змінних середовища), а `recordTraceReceipt(report)` записує верифіковану квитанцію трасування.

## Інструменти для Titan — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

Створює контейнер із вашими модулями, провайдерами та моками й може створити з нього `Application`:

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

`resetMocks()`, `clearMocks()` і `restore()` керують станом моків між тестами; `createApplication()` повертає запущений `Application`, коли тесту потрібен повний життєвий цикл.

`testModule()` — це те саме, але з fluent-білдером:

```typescript
const mod = testModule()
  .withModule(AppModule)
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

Легша обгортка на випадок, коли вам потрібен сам `Application`:

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

### Фікстури {#fixtures}

`TestSchemas`, `TestConfigs`, `TestRedisConfigs`, `TestModules`, `TestData` і `TestTiming` — це готові фікстури для типових структур; див. `packages/testing/src/titan/test-fixtures.ts`.

### Тестування баз даних, моки та тестові обгортки {#database-testing-mocks-and-harnesses}

`@omnitron-dev/testing/titan` також експортує високорівневі допоміжні засоби для баз даних, моки основних сервісів, набори для тестування менеджера процесів та інспекції DI-контейнера:

| Напрям | Експорти |
| --- | --- |
| **Тестування баз даних** | `DatabaseTestingModule` (`forTest`, `createIsolatedModule`), `DatabaseTestingService`, `DATABASE_TESTING_SERVICE`, `createTestDatabase`, `withTestDatabase`, `createTestDatabaseConfigs`, `cleanupTestDatabaseConfigs`, `getRecommendedTestDatabase`, `isDockerAvailable` |
| **Моки сервісів** | `createMockLogger`, `createMockConfigService`, `createMockRedisManager`, `createMockRedisClient`, `createMockSchedulerService`, `createMockEventBus` |
| **Фікстури Redis** | `createRedisTestFixture`, `cleanupRedisTestFixture`, `waitForRedis`, `createMockRedis`, `resolveTestRedisEndpoint`, `RedisPerformanceTester` |
| **Менеджер процесів** | `TestProcessManager`, `createTestProcessManager`, `MockProcessSpawner`, `AdvancedMockProcessSpawner`, `SimpleMockProcessSpawner`, `MockWorker`, `MockNetronClient`, `MockWorkerHandle` |
| **DI-обгортки та твердження** | `TestContainer`, `createTestContainer`, `createIsolatedTestContainer`, `TestHarness`, `createTestHarness`, `MockProvider`, `SpyProvider`, `StubProvider`, `assertThrows`, `expectResolution`, `expectRejection`, `expectDependency`, `expectLifecycle` |

Див. [Патерни інтеграції](./integration.md#database-integration) для конкретних прикладів використання `DatabaseTestingModule.forTest` і `withTestDatabase`.

## Допоміжні функції для Docker — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

Використовуйте допоміжні функції для баз даних і Redis, коли інтеграційному тесту потрібен реальний сервіс. Кожна фабрика повертає `DockerContainer` із призначеними портами та методом `cleanup()`.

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

З `port: 'auto'` зчитуйте призначений loopback-порт через `container.ports.get(6379)`. Перевірки готовності PostgreSQL і MySQL використовують TCP, щоб тимчасовий сокет ініціалізації не міг позначити базу даних як готову. Користувацька опція `waitFor`, яка задає водночас і `port`, і `healthcheck`, очікує виконання обох умов.

Обирайте унікальні імена для паралельних тестів. Конфлікт імен завершується помилкою ще до того, як допоміжна функція зможе торкнутися наявного контейнера. Очищення звертається за Docker ID, який створив менеджер. Ви можете підключати тести до наявної мережі за її іменем — мережа залишається за її власником.

У репозиторії Omnitron команда `pnpm test:ci` запускає окремий проєкт Compose, виконує набір тестів робочого простору й видаляє тестові ресурси цього проєкту. Помилка запуску, виконання тестів або очищення повертає ненульовий код виходу. Під час запуску двох наборів тестів на одному хості призначайте різні тестові порти, як описано в кореневому файлі Compose.

`RedisTestManager` також створює багатовузлові топології — `createRedisCluster()` і `createRedisSentinel()` — а `DockerTestManager` є нижньорівневим драйвером, який використовують два інших менеджери.

Для команд контейнера передавайте масив, щоб зберегти буквальні аргументи, включно з порожніми рядками: `command: ['redis-server', '--save', '']`. Рядок навмисно запускається через `sh -c`; ніколи не інтерполюйте недовірені значення в таку форму. Запуск Docker-контейнерів виконується асинхронно, щоб один вузол не блокував перевірки готовності іншого вузла. Якщо створення кластера завершується помилкою, допоміжна функція чекає на завершення всіх розпочатих операцій створення, очищує всі повернуті вузли та видаляє власну мережу. Помилки запуску та очищення залишаються видимими разом.

## Допоміжні функції для продуктивності — `@omnitron-dev/testing/performance` {#performance-helpers--omnitron-devtestingperformance}

```typescript
import { PerfTimer, MemoryLeakDetector } from '@omnitron-dev/testing/performance';

const timer = new PerfTimer();
timer.mark('start');
await parse(LARGE_INPUT);
timer.mark('end');

expect(timer.measure('parse', 'start', 'end')).toBeLessThan(50);
// Repeated runs: timer.getAverage('parse'), timer.getPercentile('parse', 95)
```

Перцентиль за результатами повторних запусків є тут найкориснішою метрикою: одне вимірювання настінного часу (wall-clock), порівняне з фіксованим порогом у мілісекундах, тестує машину не меншою мірою, ніж сам код.

## Допоміжні функції для змінних середовища — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

Спільні кінцеві точки (endpoints) для тестового стека. Порти навмисно відрізняються від типових, щоб запуск тестів не міг звернутися до власного Redis або Postgres розробника:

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

Кожне значення можна перевизначити через відповідну змінну середовища (`TEST_REDIS_HOST`, `TEST_REDIS_PORT`, `TEST_POSTGRES_*`).

Використовуйте спільну `TEST_POSTGRES_URL` у тестах баз даних замість дублювання фіксованого порту. Явно задана `TEST_POSTGRES_URL` має пріоритет; наявна CI-змінна `TEST_DATABASE_URL` і надалі приймається спільним резолвером. `testPostgresUrl(name)` змінює лише ім'я бази даних і зберігає вибраний сервер, облікові дані та параметри запиту. Перевірки інтеграції PostgreSQL в Omnitron завершують CI з помилкою, коли цей тестовий сервіс недоступний. Локальні запуски позначають відповідні набори тестів як пропущені й пояснюють, як запустити тестову інфраструктуру.

Тести робочого простору використовують суворий режим змінних середовища Turbo. Оголошені параметри `TEST_*`, `OMNITRON_TEST_*`, `OMNITRON_HOME` та `USE_MOCK_REDIS` передаються тестовим процесам і впливають на їхні ключі кешу. Параметри підключення до Docker і тимчасові каталоги передаються явно. Тому користувацький тестовий порт обирає ту саму кінцеву точку як під час прямого тестування пакета, так і в повній команді робочого простору.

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
    globals:       false,             // explicit imports
  },
});
```

Коли тести вмикають глобальні змінні, оголосіть `"types": ["node", "vitest/globals"]` у їхній конфігурації TypeScript. Розв'язання пакетів підтримує як підняту (hoisted), так і ізольовану структуру залежностей; явне включення `node_modules/vitest/globals.d.ts` припускає лише одну з них. Omnitron поширює ці параметри через `tsconfig.vitest.json`. Тримайте тестовий `tsBuildInfoFile` окремо від кешу збірки, щоб інкрементальні перевірки не могли повторно використовувати діагностику з іншого набору файлів.

## Тести для різних середовищ виконання — Node + Bun + Deno {#cross-runtime-tests--node--bun--deno}

```typescript
// test/cross.test.ts (same file)
import { loadRuntimeAdapter } from '@omnitron-dev/testing';

const t = await loadRuntimeAdapter();

t.test('runs everywhere', () => {
  t.expect(1 + 1).toBe(2);
});
```

Запускайте командою:

```bash
vitest run test/cross.test.ts            # Node
bun test test/cross.test.ts              # Bun
deno test test/cross.test.ts             # Deno
```

Той самий вихідний код, три середовища виконання, ідентичні перевірки.

## Найкращі практики {#best-practices}

- **Використовуйте `createTestModule` (або `TestApplication`)** для будь-якого тесту, який зачіпає кілька модулів — це підключає реальний DI та коректно завершує роботу через `cleanup()`.
- **Перевизначайте залежності на межах**, а не посередині. Перевизначайте поштовий сервіс (зовнішня межа), а не внутрішній сервіс.
- **Обирайте правильний помічник для бази даних:** `createTestDatabase({ forceSqlite: true })` або `withTestDatabase` для швидких тестів на SQLite; `DatabaseTestingModule.forTest` із `TEST_POSTGRES_URL` або `DatabaseTestManager.createPostgresContainer`, коли поведінка залежить від реальної семантики Postgres (RLS, рекомендаційні блокування, jsonb).
- **`waitForEvents` / `createEventSpy`** для перевірок подій; уникайте `setTimeout`.
- **Використовуйте `assertRejects` (`@omnitron-dev/testing/helpers`) або `assertThrows` (`@omnitron-dev/testing/titan`)** замість `try/catch + expect.fail` — це читабельніше та фіксує більше інформації.

## Антипатерни {#anti-patterns}

- **Очікування через таймер для завершення промісів.** Використовуйте `flushPromises`, `waitFor` або `waitForCondition`.
- **Спільний екземпляр `Application` між тестами** без належного скидання. Змінений стан DI витікає між тестами.
- **Реальна мережа в модульних тестах.** Використовуйте моки; реальну мережу залиште для інтеграційних і E2E-тестів.
- **Тести, що залежать від порядку виконання.** Vitest виконує тести паралельно; тест, залежний від порядку, у майбутньому стане нестабільним.

## Див. також {#see-also}

- [Огляд тестування](./index.md) — піраміда тестування та коли що використовувати
- [Патерни інтеграції](./integration.md) — `createTestModule` та рецепти роботи з базами даних
- [Крос-рантаймне тестування](./cross-runtime.md) — Node + Bun + Deno
- [Тестування React-компонентів](./react.md) — патерни `TestNetronProvider`
- [common — помічники для промісів](../utilities/common.md#promise-helpers) — базові елементи, на яких будується `testing`
