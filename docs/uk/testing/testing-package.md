---
sidebar_position: 2
id: "uk/testing/testing-package"
slug: "/uk/docs/testing/testing-package"
title: "Пакет @omnitron-dev/testing"
description: "Крос-рантаймові утиліти для тестування — асинхронні хелпери, адаптери середовищ виконання та типи моків."
locale: "uk"
canonicalId: "testing/testing-package"
canonicalSha256: "55742b6b4e59350c"
---

# @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

Крос-рантаймові допоміжні утиліти для тестування. Один і той самий код тестів
виконується у **Vitest** (Node + Bun) та **Deno test**. Пакет надає типізовані
примітиви для моків, асинхронні хелпери, визначення середовища виконання та
специфічні для Titan інструменти інтеграції тестів.

Перевірено за кодом у `packages/testing/src/`.

## Що всередині {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — хелпери для промісів, таймерів і подій у тестах
- `docker/` — утиліти для запуску Postgres / Redis у тестах
- `helpers/` — загальні тестові утиліти
- `performance/` — утиліти для бенчмарків і вимірювання затримок
- `runtime/` — адаптери середовищ виконання (Node/Vitest, Bun, Deno)
- `titan/` — тестові утиліти для Titan (Application, перевизначення DI)
- `env.ts` — утиліти тестового середовища
- `errors.ts` — утиліти для зіставлення помилок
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

Один і той самий шлях виконання тесту працює без змін у Node + Bun (через Vitest) та
Deno (через вбудований `Deno.test`) для `describe`, `it`, `test`,
`expect`, чотирьох хуків і `fakeTimers` — тест публічного інтерфейсу в
пакеті завершується з помилкою, якщо три адаптери розходяться.

**Винятком є мокінг**: у Node та Bun це `vi`, а в Deno — `mockFn`.
Якщо ваш тест використовує моки, ця частина не є портативною без адаптації.

## Типізована mock-функція {#typed-mock-function}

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

## Асинхронні утиліти — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

Також повторно експортується з кореня пакета.

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

Періодично перевіряє предикат, доки він не стане істинним, або викидає помилку після завершення часу очікування:

```typescript
import { waitFor } from '@omnitron-dev/testing';

await waitFor(() => queue.size === 0, {
  timeout: 5_000,
  interval: 50,
  message: 'queue did not drain',
});
```

Значення за замовчуванням: тайм-аут 5 с, інтервал 50 мс, повідомлення `'Condition not met'`.
`waitForCondition(fn, timeout, interval)` — це та сама перевірка з
позиційними аргументами.

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

Очікує одразу кілька подій на емітері та повертає проміс із їхніми
корисними даними (payload) у запитаному порядку:

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` та `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy` записує кожен payload однієї події та повертає
`{ events, clear }`. `EventCollector` робить те саме для кількох подій
і додає методи тверджень (assertions):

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

Реєструє слухачів і видаляє їх усіх одним викликом — найчастішою
причиною витоків у наборі тестів є слухач, якого ніхто не відписав:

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

`RetryOptions` має вигляд `{ retries?, delay?, backoff?, onRetry? }`. `retries`
за замовчуванням дорівнює 3, тому виклик із нерозпізнаним ключем усе одно виконається три
рази й виглядатиме так, ніби спрацював — раніше на цій сторінці було задокументовано
`{ attempts: 3 }`, який узагалі не зчитується.

`onRetry(error, attempt)` спрацьовує між спробами — саме цей хук варто використовувати, коли
нестабільний (flaky) тест має повідомити, ЧОМУ відбувся повтор, а не лише те, що він зрештою пройшов.

### `createDeferred()` / `defer()` — проміс, що вирішується ззовні {#createdeferred--defer--a-promise-resolved-from-outside}

Дві форми однієї ідеї, і різниця полягає в тому, що ви отримуєте у відповідь:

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
очевидне припущення є хибним. Повторний виклик `resolve` ігнорується ОБОМА варіантами — це
звичайна семантика Promise, а не щось, що додає клас. Натомість клас додає
можливість ПЕРЕВІРИТИ, чи завершився проміс (settled), не очікуючи на нього через `await`,
що потрібно тесту, коли треба переконатися, що щось ЩЕ НЕ відбулося.

Використовуйте `defer()`, якщо вам не потрібна відповідь на це запитання.

Обидва варіанти є правильним рішенням, коли тест має дочекатися сигналу від
колбека, і хибним вибором, коли умову можна просто періодично перевіряти (polling) —
для цього існує `waitFor`, який не залишає проміс підвішеним, якщо подія
так і не надійде.

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

Збирає генерації однієї події, доки `condition(events)` не поверне `true`, а потім
повертає їх через проміс. Описана вище `waitForEvents` чекає по одному разу на КОЖНУ із зазначених подій;
ця функція чекає на таку кількість ОДНІЄЇ події, яку вимагає умова.

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

Детерміновано просувайте час уперед замість використання пауз очікування (`sleep`).

## Помилки — `errors.ts` {#errors--errorsts}

Пакет експортує власні типи помилок, які викидають описані вище утиліти:

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

Щоб перевірити, що виклик відхиляє проміс, використовуйте `assertRejects` із
`@omnitron-dev/testing/helpers`:

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), NotFoundError);
```

Функція приймає рядок, `RegExp` або конструктор помилки.

## Загальні утиліти — `@omnitron-dev/testing/helpers` {#generic-helpers--omnitron-devtestinghelpers}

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

Для вичерпного тестування скінченних автоматів `verifyFiniteTraces(model, subject, bounds)`
досліджує обмежені траси дій відносно `FiniteTraceModel` (`readTraceBounds()`
зчитує межі зі змінних середовища), а `recordTraceReceipt(report)` записує верифіковану
квитанцію трасування.

## Інструменти для Titan — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

Створює контейнер із вашими модулями, провайдерами та моками, а також може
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

`resetMocks()`, `clearMocks()` та `restore()` керують станом моків між
тестами; `createApplication()` повертає запущений `Application`, коли
тесту потрібен повний життєвий цикл.

`testModule()` робить те саме за допомогою fluent-конструктора:

```typescript
const mod = testModule()
  .withModule(new AppModule())
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

Тонша обгортка для випадків, коли вам потрібен сам `Application`:

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

### Фікстури {#fixtures}

`TestSchemas`, `TestConfigs`, `TestRedisConfigs`, `TestModules`,
`TestData` та `TestTiming` — готові фікстури для поширених
структур; див. `packages/testing/src/titan/test-fixtures.ts`.

### Тестування баз даних, моки та тестові обгортки {#database-testing-mocks-and-harnesses}

`@omnitron-dev/testing/titan` також експортує високорівневі утиліти для баз даних,
моків базових сервісів, наборів тестів менеджера процесів та інспекції DI-контейнера:

| Сфера | Експорти |
| --- | --- |
| **Тестування баз даних** | `DatabaseTestingModule` (`forTest`, `createIsolatedModule`), `DatabaseTestingService`, `DATABASE_TESTING_SERVICE`, `createTestDatabase`, `withTestDatabase`, `createTestDatabaseConfigs`, `cleanupTestDatabaseConfigs`, `getRecommendedTestDatabase`, `isDockerAvailable` |
| **Моки сервісів** | `createMockLogger`, `createMockConfigService`, `createMockRedisManager`, `createMockRedisClient`, `createMockSchedulerService`, `createMockEventBus` |
| **Фікстури Redis** | `createRedisTestFixture`, `cleanupRedisTestFixture`, `waitForRedis`, `createMockRedis`, `resolveTestRedisEndpoint`, `RedisPerformanceTester` |
| **Менеджер процесів** | `TestProcessManager`, `createTestProcessManager`, `MockProcessSpawner`, `AdvancedMockProcessSpawner`, `SimpleMockProcessSpawner`, `MockWorker`, `MockNetronClient`, `MockWorkerHandle` |
| **DI-обгортки та твердження** | `TestContainer`, `createTestContainer`, `createIsolatedTestContainer`, `TestHarness`, `createTestHarness`, `MockProvider`, `SpyProvider`, `StubProvider`, `assertThrows`, `expectResolution`, `expectRejection`, `expectDependency`, `expectLifecycle` |

Див. [Патерни інтеграції](./integration.md#database-integration), щоб переглянути конкретні
приклади використання `DatabaseTestingModule.forTest` і `withTestDatabase`.

## Допоміжні утиліти Docker — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

Використовуйте утиліти баз даних і Redis, коли інтеграційному тесту потрібен реальний сервіс. Кожна фабрика повертає `DockerContainer` із призначеними портами та методом `cleanup()`.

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

З параметром `port: 'auto'` зчитайте призначений локальний (loopback) порт із `container.ports.get(6379)`. Перевірки готовності PostgreSQL і MySQL використовують TCP, щоб тимчасовий сокет ініціалізації не міг позначити базу даних як готову. Користувацьке налаштування `waitFor`, яке вказує одночасно `port` і `healthcheck`, очікує виконання обох умов.

Обирайте унікальні імена для паралельних тестів. Колізія імен призводить до помилки ще до того, як утиліта зможе зачепити наявний контейнер. Очищення звертається до Docker ID, який створив менеджер. Ви можете приєднати тести до наявної мережі за її іменем. Мережа залишається під керуванням свого власника.

У репозиторії Omnitron команда `pnpm test:ci` запускає виділений проєкт Compose, виконує набір тестів робочого простору та видаляє тестові ресурси цього проєкту. Невдалий запуск, проходження тестів або завершення роботи повертають ненульовий код виходу. Під час запуску двох наборів тестів на одному хості призначайте різні тестові порти, як описано в кореневому файлі Compose.

`RedisTestManager` також будує багатовузлові топології —
`createRedisCluster()` і `createRedisSentinel()`, а
`DockerTestManager` є низькорівневим драйвером, який використовують два інші менеджери.

Для команд контейнера передавайте масив, щоб зберегти буквальні аргументи, включно з
порожніми рядками: `command: ['redis-server', '--save', '']`. Рядок навмисно
виконується через `sh -c`; ніколи не інтерполюйте недовірені значення в таку форму. Запуски Docker
виконуються асинхронно, тож один вузол не може заблокувати перевірки готовності іншого вузла. Якщо створення кластера зазнає невдачі, утиліта очікує завершення всіх розпочатих запусків,
очищає всі повернуті вузли та видаляє власну мережу. Помилки запуску та очищення
залишаються видимими разом.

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

Перцентиль за серією повторних запусків тут є справді корисною метрикою: поодиноке
вимірювання реального часу, порівняне з фіксованою межею в мілісекундах,
вимірює продуктивність самої машини не меншою мірою, ніж код.

## Утиліти змінних середовища — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

Спільні кінцеві точки для тестового стека. Порти навмисно відрізняються від
стандартних, щоб тестовий запуск не міг звернутися до локального Redis або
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

Кожне значення можна перевизначити відповідною змінною середовища
(`TEST_REDIS_HOST`, `TEST_REDIS_PORT`, `TEST_POSTGRES_*`).

Використовуйте спільну змінну `TEST_POSTGRES_URL` у тестах баз даних замість дублювання
фіксованого порту. Явно задана `TEST_POSTGRES_URL` має пріоритет; наявна
CI-змінна `TEST_DATABASE_URL` і далі приймається спільним резолвером.
`testPostgresUrl(name)` змінює лише назву бази даних і зберігає вибраний
сервер, облікові дані та параметри запиту. Інтеграційні перевірки PostgreSQL в Omnitron
завершують CI з помилкою, якщо цей тестовий сервіс недоступний. Локальні запуски позначають відповідні
набори тестів як пропущені та пояснюють, як запустити тестову інфраструктуру.

Тести робочого простору використовують суворий режим змінних середовища Turbo. Оголошені налаштування `TEST_*`,
`OMNITRON_TEST_*`, `OMNITRON_HOME` та `USE_MOCK_REDIS` передаються в тестові
процеси та впливають на їхні ключі кешу. Параметри підключення до Docker і тимчасові
каталоги передаються явно. Тому користувацький тестовий порт обирає ту
саму кінцеву точку як під час прямого тесту пакета, так і в повній команді робочого простору.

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

> **Примітка щодо `loadRuntimeAdapter()`:** Адаптер середовища виконання Node зчитує
> `global.describe`, `global.test`, `global.it`, `global.expect` та
> `global.vi`. Набори тестів, які викликають `loadRuntimeAdapter()`, повинні ввімкнути
> `globals: true` у своїй конфігурації Vitest (або використовувати явні імпорти з Vitest у
> наборах тестів лише для Node).

Коли тести вмикають глобальні змінні, оголосіть `"types": ["node", "vitest/globals"]` у
їхній конфігурації TypeScript. Розв'язання пакетів підтримує як підняту (hoisted), так і
ізольовану структуру залежностей; явне підключення `node_modules/vitest/globals.d.ts`
розраховане лише на одну структуру. Omnitron поширює ці параметри через
`tsconfig.vitest.json`. Тримайте файл `tsBuildInfoFile` для тестів окремо від кешу
збірки, щоб інкрементальні перевірки не могли повторно використовувати діагностику з іншого набору файлів.

## Кросрантаймові тести — Node + Bun + Deno {#cross-runtime-tests--node--bun--deno}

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

- **Використовуйте `createTestModule` (або `TestApplication`)** для будь-якого тесту, що зачіпає
  кілька модулів — він підключає реальний DI і чисто завершує роботу через `cleanup()`.
- **Перевизначайте на межах**, а не посередині. Перевизначайте
  поштовий сервіс (зовнішня межа), а не внутрішній
  сервіс.
- **Обирайте правильний хелпер бази даних:** `createTestDatabase({ forceSqlite: true })`
  або `withTestDatabase` для швидких тестів на SQLite; `DatabaseTestingModule.forTest`
  проти `TEST_POSTGRES_URL` або `DatabaseTestManager.createPostgresContainer`,
  коли поведінка залежить від реальної семантики Postgres (RLS, консультативні блокування, jsonb).
- **`waitForEvents` / `createEventSpy`** для перевірок подій; уникайте `setTimeout`.
- **Використовуйте `assertRejects` (`@omnitron-dev/testing/helpers`) або `assertThrows`
  (`@omnitron-dev/testing/titan`)** замість `try/catch + expect.fail` —
  це читабельніше та фіксує більше інформації.

## Антипатерни {#anti-patterns}

- **Очікування через sleep, поки проміси виконаються.** Використовуйте `flushPromises`, `waitFor` або
  `waitForCondition`.
- **Спільний `Application` між тестами** без належного скидання.
  Мутований стан DI витікає між тестами.
- **Реальна мережа в юніт-тестах.** Використовуйте моки; реальну мережу залишайте для
  інтеграційних / E2E-тестів.
- **Тести, що залежать від порядку виконання.** Vitest запускає тести паралельно;
  тест, залежний від порядку, — це майбутній нестабільний тест.

## Дивіться також {#see-also}

- [Огляд тестування](./index.md) — піраміда та коли що використовувати
- [Патерни інтеграції](./integration.md) — `createTestModule` та рецепти для баз даних
- [Кросрантаймове тестування](./cross-runtime.md) — Node + Bun + Deno
- [Тестування React-компонентів](./react.md) — патерни `TestNetronProvider`
- [common — хелпери для промісів](../utilities/common.md#promise-helpers) — будівельні блоки, на яких базується `testing`
