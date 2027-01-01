---
sidebar_position: 2
id: "ru/testing/testing-package"
slug: "/ru/docs/testing/testing-package"
title: "Пакет @omnitron-dev/testing"
description: "Кросс-рантаймовые утилиты для тестирования — асинхронные хелперы, адаптеры сред выполнения, типы моков."
locale: "ru"
canonicalId: "testing/testing-package"
canonicalSha256: "bec71e7a633bdbea"
---

# @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

Кросс-рантаймовые хелперы для тестирования. Один и тот же исходный код тестов
выполняется в **Vitest** (Node), **`bun:test`** (`bun test` в Bun) и **Deno test**.
Пакет предоставляет типизированные примитивы для моков, асинхронные хелперы,
определение среды выполнения и тестовые утилиты для Titan.

Проверено по `packages/testing/src/`.

## Что внутри {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — Хелперы для работы с промисами, таймерами и событиями в тестах
- `docker/` — Хелперы для запуска Postgres / Redis в тестах
- `helpers/` — Общие хелперы для тестов
- `performance/` — Утилиты для бенчмарков и измерения задержек
- `runtime/` — Адаптеры сред выполнения (Node/Vitest, Bun, Deno)
- `titan/` — Тестовые утилиты для Titan (Application, переопределения DI)
- `env.ts` — Хелперы тестового окружения
- `errors.ts` — Хелперы сопоставления ошибок
- `globals.d.ts` — Глобальные типы Vitest / Jest (без импорта)
:::

## Определение среды выполнения {#runtime-detection}

```typescript
import { RUNTIME, loadRuntimeAdapter } from '@omnitron-dev/testing';

RUNTIME;                        // 'node' | 'bun' | 'deno'

const adapter = await loadRuntimeAdapter();
adapter.test('my test', () => { /* ... */ });
adapter.expect(actual).toBe(expected);
```

Один и тот же код тестов без изменений работает в Node (через Vitest), Bun (через
`bun:test`) и Deno (через `Deno.test`) для `describe`, `it`, `test`,
`expect`, четырёх хуков жизненного цикла и базового мокирования `vi` (`fn`, `spyOn`,
`isMockFunction` и методы таймеров) — это гарантируется тестом поверхности
адаптера пакета во всех трёх средах выполнения. (Продвинутые API, специфичные
только для Vitest, такие как мокирование модулей, остаются специфичными для Node/Vitest.)

**Ограничение фиктивных таймеров:** `fakeTimers` работает в Node/Vitest и Deno
(`FakeTime`), но в **Bun** `fakeTimers` делегирует вызовы `timerUtils` и работает
как тихая заглушка (no-op) в `v0.4.46` (проверяйте через `supportsFakeTimers()` /
`skipIfNoFakeTimers()`). Корневые экспорты среды выполнения также включают `isNode`, `isBun`,
`isDeno`, `isVitest`, `normalizeGlobalChecks`, `expectAsync`, `sleep`,
`timerUtils`, `setupFakeTimers`, `teardownFakeTimers`, `advanceTimersByTime`,
`clearAllTimers` и прямые подпути адаптеров `./runtime/vitest`,
`./runtime/node`, `./runtime/bun` и `./runtime/deno`.

## Типизированная мок-функция {#typed-mock-function}

```typescript
import type { MockFunction } from '@omnitron-dev/testing';

const fetchMock: MockFunction<typeof fetch> = vi.fn();

fetchMock.mockResolvedValue(new Response('hello'));
await someCode(fetchMock);

expect(fetchMock).toHaveBeenCalledWith('/api/foo');
expect(fetchMock.mock.calls).toHaveLength(1);
expect(fetchMock.mock.lastCall()).toEqual(['/api/foo']);
```

`MockFunction<T>` сохраняет тип `T`, поэтому `mock.calls[0]` представляет
собой выведенный кортеж параметров, а не `any[]`.

## Асинхронные хелперы — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

Также реэкспортируются из корня пакета.

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

Ожидает в цикле опроса, пока предикат не вернёт `true`, или выбрасывает ошибку по истечении срока ожидания:

```typescript
import { waitFor } from '@omnitron-dev/testing';

await waitFor(() => queue.size === 0, {
  timeout: 5_000,
  interval: 50,
  message: 'queue did not drain',
});
```

Значения по умолчанию: таймаут 5 с, интервал 50 мс, сообщение `'Condition not met'`.
`waitForCondition(fn, timeout, interval)` выполняет ту же проверку с
позиционными аргументами.

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

Ожидает сразу несколько событий на эмиттере, разрешаясь их
полезными нагрузками в запрошенном порядке (и очищая все таймеры и оставшиеся
обработчики через `EventListenerTracker` в блоке `finally` при таймауте или
ошибке регистрации):

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` и `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy` записывает каждую полезную нагрузку для одного события и возвращает
`{ events, clear }`. `EventCollector` делает то же самое для нескольких событий
и добавляет методы проверки утверждений:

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

Регистрирует обработчики и удаляет их все за один вызов — обычная
причина утечек в наборе тестов заключается в том, что кто-то не отписал обработчик:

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

`RetryOptions` имеет вид `{ retries?, delay?, backoff?, onRetry? }`. Значение `retries`
по умолчанию равно 3, поэтому вызов с нераспознанным ключом всё равно выполнится три
раза и будет выглядеть так, будто сработал — ранее на этой странице был задокументирован
ключ `{ attempts: 3 }`, который вообще не считывается.

`onRetry(error, attempt)` вызывается между попытками — именно этот хук стоит использовать,
когда нестабильный тест должен сообщить, ПОЧЕМУ он повторил попытку, а не только то, что он в итоге прошёл.

### `createDeferred()` / `defer()` — промис, разрешаемый извне {#createdeferred--defer--a-promise-resolved-from-outside}

Две формы одной и той же идеи, и разница заключается в том, что вы получаете в ответ:

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()` возвращает чистый `Deferred<T>` — `{ promise, resolve, reject }`, без
класса. `createDeferred()` возвращает `DeferredPromise<T>`, который добавляет ровно одно свойство:
геттер `isSettled`.

В этом вся разница, и её стоит обозначить прямо, потому что очевидная догадка
ошибочна. Повторный вызов `resolve` игнорируется в ОБОИХ вариантах — это обычная
семантика Promise, а не особенность класса. Класс добавляет возможность
СПРОСИТЬ, перешёл ли промис в завершённое состояние, не дожидаясь его через `await`,
что нужно тесту, когда требуется проверить, что нечто ЕЩЁ не произошло.

Используйте `defer()`, если вам не нужен ответ на этот вопрос.

Оба варианта — правильный выбор, когда тест должен дождаться сигнала от колбэка,
и неправильный выбор, когда условие можно просто периодически опрашивать —
для этого существует `waitFor`, который не оставляет висячий промис, если событие
так и не наступит.

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

Собирает генерации одного события до тех пор, пока `condition(events)` не вернёт `true`,
затем разрешается массивом этих событий. Описанный выше `waitForEvents` ждёт по одному событию КАЖДОГО указанного типа;
эта функция ждёт столько событий ОДНОГО типа, сколько требует условие.

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

Детерминированно продвигайте время вперёд вместо ожидания (`install()`,
`restore()`, `tick(ms)`, `getCurrentTime()`, `getPendingCount()`, `clearAll()`,
`reset()`; учтите, что `setInterval` эмулируется через рекурсивный `setTimeout`).

## Ошибки — `errors.ts` {#errors--errorsts}

Пакет экспортирует собственные классы ошибок:

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

`TimeoutError` выбрасывается хелперами ожидания, таймаутов и событий;
`NotFoundError` выбрасывается методом `PerfTimer.measure`; а `RetryError` — это
экспортируемый класс ошибки для использования потребителями (`retry()` повторно выбрасывает исходную последнюю ошибку
из `fn`, а не оборачивает её в `RetryError`).

Чтобы проверить, что вызов завершается отклонением промиса, используйте `assertRejects` из
`@omnitron-dev/testing/helpers`:

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), NotFoundError);
```

Всегда передавайте ожидаемую строку, RegExp или конструктор ошибки вторым
аргументом (пропуск `expectedError` в `v0.4.46` подвержен ошибке, при которой ошибка
утверждения для разрешившегося промиса перехватывается и проглатывается).

## Общие хелперы — `@omnitron-dev/testing/helpers` {#generic-helpers--omnitron-devtestinghelpers}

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

Для исчерпывающего тестирования конечных автоматов функция `verifyFiniteTraces(model, subject, bounds)`
исследует ограниченные трассы действий относительно `FiniteTraceModel` (`readTraceBounds()`
считывает границы из окружения), а `recordTraceReceipt(report)` записывает верифицируемую
квитанцию трассы.

## Утилиты для Titan — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

Создаёт контейнер с вашими модулями, провайдерами и моками и может
создать из него `Application`:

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

`TestModule` также предоставляет `mock()`, `stub()`,
`override(token).useValue / useClass / useFactory`, `spy()`, `get()`,
`resetMocks()`, `clearMocks()` и `restore()`.

:::warning{title="`TestModule.createApplication()` в `v0.4.46`"}
`createApplication()` **не** запускает приложение, а в `v0.4.46` пытается
перезаписать свойство `container` класса `Application`, у которого есть только геттер (что в строгом режиме ESM выбрасывает
`TypeError: Cannot set property container of #<Application> which has only a getter`).
Оставьте `createTestModule` для тестов на уровне контейнера через
`mod.getContainer()` и используйте `Application.create({ modules, providers, disableGracefulShutdown: true })`,
если тесту нужен полный жизненный цикл `Application`.
:::

`testModule()` — то же самое, но с fluent-билдером (`withModule`,
`withProvider`, `withMock`, `withConfig`, `withAutoMock`):

```typescript
const mod = testModule()
  .withModule(new AppModule())
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

Более тонкая обёртка, когда вам нужен сам экземпляр `Application` (также предоставляет
`TestApplication.create(rootModule, options?)`, `has()`, `getApplication()`,
`getContainer()`, `addCleanup()`, `spyOn()` и `mock()`):

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

Обратите внимание на два ограничения `TestApplication` в `v0.4.46`: `bootstrap()` передаёт
`gracefulShutdown: false` (что `Application` игнорирует в пользу
`disableGracefulShutdown` / `processHandlers`), а `override()` обращается к
несуществующей карте `container.bindings` (`TypeError`); вместо этого передавайте переопределения через
`Application.create({ modules, providers })`.

### Фикстуры {#fixtures}

`TestSchemas`, `TestConfigs`, `TestRedisConfigs`, `TestModules`,
`TestData` и `TestTiming` — готовые фикстуры для типовых
структур данных; см. `packages/testing/src/titan/test-fixtures.ts`.

### Тестирование баз данных, моки и тестовые стенды {#database-testing-mocks-and-harnesses}

`@omnitron-dev/testing/titan` также экспортирует высокоуровневые хелперы для баз данных,
моков базовых сервисов, наборов тестов менеджера процессов и инспекции DI-контейнера:

| Область | Экспорты |
| --- | --- |
| **Тестирование баз данных** | `DatabaseTestingModule` (`forTest`, `createIsolatedModule`), `DatabaseTestingService`, `DATABASE_TESTING_SERVICE`, `createTestDatabase`, `withTestDatabase`, `createTestDatabaseConfigs`, `cleanupTestDatabaseConfigs`, `getRecommendedTestDatabase`, `isDockerAvailable` |
| **Моки сервисов** | `createMockLogger`, `createMockConfigService`, `createMockRedisManager`, `createMockRedisClient`, `createMockSchedulerService`, `createMockEventBus` |
| **Фикстуры Redis** | `createRedisTestFixture`, `cleanupRedisTestFixture`, `waitForRedis`, `createMockRedis`, `resolveTestRedisEndpoint`, `RedisPerformanceTester` |
| **Менеджер процессов** | `TestProcessManager`, `createTestProcessManager`, `MockProcessSpawner`, `AdvancedMockProcessSpawner`, `SimpleMockProcessSpawner`, `MockWorker`, `MockNetronClient`, `MockWorkerHandle` |
| **DI-стенды и утверждения** | `TestContainer`, `createTestContainer`, `createIsolatedTestContainer`, `TestHarness`, `createTestHarness`, `MockProvider`, `SpyProvider`, `StubProvider`, `assertThrows`, `expectResolution`, `expectRejection`, `expectDependency`, `expectLifecycle` |
| **Утилиты Nexus DI и контейнеров** | `createNexusTestContainer`, `createNexusTestModule`, `NexusTestModule`, `NexusTestModuleBuilder`, `MockProviderDI`, `createMockProvider`, `createAutoMockProvider`, `CallCountExpectation`, `CallArgumentsExpectation`, `NeverCalledExpectation`, `SnapshotContainer`, `IsolatedContainer`, `createTestProvider`, `createTestFactoryProvider`, `createTestClassProvider`, `createTestToken`, `verifyContainerState`, `cleanupTest`, `createTestSuite`, `registerModuleProviders`, `registerProvider`, `createSimpleTestContainer`, `resolveFromModule`, `hasProvider`, `getModuleTokens`, `MockContainer` |

:::note{title="Конфликт имён с `@omnitron-dev/testing/async`"}
`@omnitron-dev/testing/titan` реэкспортирует собственные функции Nexus — `waitFor(condition, timeout?, interval?)`
(позиционные аргументы, выбрасывает обычный `Error`) и `createDeferred()` (простой
`{ promise, resolve, reject }` без `isSettled`), которые отличаются от основанной на
`WaitOptions` функции `waitFor` и возвращающей `DeferredPromise` функции `createDeferred`,
экспортируемых из `@omnitron-dev/testing` и `@omnitron-dev/testing/async`.
:::

Конкретные примеры использования `DatabaseTestingModule.forTest` и `withTestDatabase` см.
в разделе [Паттерны интеграции](./integration.md#database-integration).

## Хелперы Docker — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

Используйте хелперы баз данных и Redis, когда интеграционному тесту требуется реальный сервис. Каждая фабрика возвращает `DockerContainer` с назначенными портами и методом `cleanup()`.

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

При `port: 'auto'` прочитайте назначенный порт loopback-интерфейса из `container.ports.get(6379)`. Проверки готовности PostgreSQL и MySQL используют TCP, чтобы временный сокет инициализации не мог пометить базу данных как готовую. Пользовательская настройка `waitFor`, в которой указаны и `port`, и `healthcheck`, ожидает выполнения обоих условий.

Выбирайте уникальные имена для параллельных тестов. При совпадении имён возникает ошибка ещё до того, как хелпер сможет затронуть существующий контейнер. Очистка обращается к Docker ID, созданному менеджером. Вы можете подключать тесты к существующей сети по имени — сама сеть остаётся у своего владельца.

В репозитории Omnitron команда `pnpm test:ci` запускает выделенный проект Compose, выполняет набор тестов рабочего пространства и удаляет тестовые ресурсы этого проекта. Ошибка при запуске, выполнении тестов или очистке возвращает ненулевой код завершения. При запуске двух наборов тестов на одном хосте назначьте разные тестовые порты, как описано в корневом файле Compose.

`RedisTestManager` также создаёт многоузловые топологии —
`createRedisCluster()`, `createRedisSentinel()` и хелперы с управляемым жизненным циклом
`withRedis`, `withRedisCluster`, `withRedisSentinel` — тогда как
`DatabaseTestManager` дополнительно предоставляет `createMySQLContainer`,
`createMariaDBContainer`, `withPostgres` и `withMySQL`, а
`DockerTestManager` (`withContainer` и др.) выступает их общим низкоуровневым драйвером.

Для команд контейнера передавайте массив, чтобы сохранить аргументы буквально, включая
пустые строки: `command: ['redis-server', '--save', '']`. Строка намеренно
выполняется через `sh -c`; никогда не подставляйте недоверенные значения в такую форму. Запуски Docker
выполняются асинхронно, чтобы один узел не мог блокировать проверки готовности другого.
Если создание кластера завершается сбоем, хелпер дожидается завершения всех начатых операций создания,
очищает все возвращённые узлы и удаляет собственную сеть. Ошибки запуска и очистки
остаются видимыми одновременно.

## Хелперы производительности — `@omnitron-dev/testing/performance` {#performance-helpers--omnitron-devtestingperformance}

```typescript
import { PerfTimer, MemoryLeakDetector } from '@omnitron-dev/testing/performance';

const timer = new PerfTimer();
timer.mark('start');
await parse(LARGE_INPUT);
timer.mark('end');

expect(timer.measure('parse', 'start', 'end')).toBeLessThan(50);
// Repeated runs: timer.getAverage('parse'), timer.getPercentile('parse', 95)
```

Полезный ориентир здесь — процентиль по результатам многократных прогонов: единичное
измерение реального времени, сравниваемое с фиксированным порогом в миллисекундах,
оценивает производительность машины в той же мере, что и код. `MemoryLeakDetector` (`measure()`,
`hasLeak(threshold?)`, `getTrend()`, `reset()`) отслеживает рост кучи между
итерациями (для точных показаний запускайте Node с флагом `--expose-gc`).

## Хелперы окружения — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

Общие конечные точки для тестового стека. Порты намеренно отличаются от
значений по умолчанию, чтобы запуск тестов не мог затронуть локальный Redis или
Postgres разработчика:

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

Каждое значение можно переопределить через соответствующую переменную окружения
(`TEST_REDIS_HOST`, `TEST_REDIS_PORT`, `TEST_POSTGRES_HOST`,
`TEST_POSTGRES_PORT`, `TEST_POSTGRES_USER`, `TEST_POSTGRES_PASSWORD`,
`TEST_POSTGRES_DB` — каждая также экспортируется как константа из
`@omnitron-dev/testing/env`).

Используйте общую переменную `TEST_POSTGRES_URL` в тестах баз данных вместо дублирования
фиксированного порта. Явно заданная `TEST_POSTGRES_URL` имеет приоритет; существующая
переменная CI `TEST_DATABASE_URL` по-прежнему принимается общим резолвером.
`testPostgresUrl(name)` изменяет только имя базы данных и сохраняет выбранный
сервер, учётные данные и параметры запроса. Интеграционные проверки PostgreSQL в Omnitron
завершают CI с ошибкой, если этот тестовый сервис недоступен. При локальных запусках затронутые
наборы тестов отмечаются как пропущенные с пояснением, как запустить тестовую инфраструктуру.

Тесты рабочего пространства используют строгий режим переменных окружения Turbo. Объявленные
настройки `TEST_*`, `OMNITRON_TEST_*`, `OMNITRON_HOME` и `USE_MOCK_REDIS` передаются тестовым
процессам и влияют на их ключи кэша. Настройки подключения Docker и временные
каталоги передаются явно. Поэтому пользовательский тестовый порт выбирает
одну и ту же конечную точку как при прямом запуске теста пакета, так и при выполнении команды для всего рабочего пространства.

## Базовая конфигурация Vitest {#vitest-configuration-baseline}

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

> **Примечание для `loadRuntimeAdapter()`:** Адаптер среды выполнения Node считывает
> `global.describe`, `global.test`, `global.it`, `global.expect` и
> `global.vi`. Наборы тестов, вызывающие `loadRuntimeAdapter()`, должны включать
> `globals: true` в конфигурации Vitest (либо использовать явные импорты из Vitest в
> наборах тестов только для Node).

Когда в тестах включены глобальные переменные, объявите `"types": ["node", "vitest/globals"]` в
их конфигурации TypeScript. Разрешение пакетов поддерживает как поднятую (hoisted), так и
изолированную структуру зависимостей; явное подключение `node_modules/vitest/globals.d.ts`
рассчитано только на одну из этих структур. В Omnitron эти параметры заданы централизованно через
`tsconfig.vitest.json`. Храните файл `tsBuildInfoFile` для тестов отдельно от кэша
сборки, чтобы инкрементальные проверки не могли повторно использовать диагностику от другого набора файлов.

## Кросс-рантайм тесты — Node + Bun + Deno {#cross-runtime-tests--node--bun--deno}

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

Один исходный код, три среды выполнения, идентичные проверки.

## Лучшие практики {#best-practices}

- **Используйте `createTestModule` (или `TestApplication`)** для любого теста, затрагивающего
  несколько модулей — он настраивает реальный DI и корректно освобождает ресурсы через `cleanup()`.
- **Подменяйте зависимости на границах**, а не в середине. Подменяйте
  почтовый клиент (внешнюю границу), а не внутренний
  сервис.
- **Выбирайте подходящий хелпер базы данных:** `createTestDatabase({ forceSqlite: true })`
  или `withTestDatabase` для быстрых тестов на SQLite; `DatabaseTestingModule.forTest`
  с `TEST_POSTGRES_URL` или `DatabaseTestManager.createPostgresContainer`,
  когда поведение зависит от реальной семантики Postgres (RLS, рекомендательные блокировки, jsonb).
- **`waitForEvents` / `createEventSpy`** для проверки событий; избегайте `setTimeout`.
- **Используйте `assertRejects` (`@omnitron-dev/testing/helpers`) или `assertThrows`
  (`@omnitron-dev/testing/titan`)** вместо `try/catch + expect.fail` —
  это читаемее и перехватывает больше информации.

## Антипаттерны {#anti-patterns}

- **Использование задержек (sleep) в ожидании разрешения промисов.** Используйте `flushPromises`, `waitFor` или
  `waitForCondition`.
- **Общий экземпляр `Application` между тестами** без надлежащего сброса.
  Изменённое состояние DI утекает между тестами.
- **Реальная сеть в модульных тестах.** Используйте моки; оставьте реальную сеть для
  интеграционных и E2E-тестов.
- **Тесты, зависящие от порядка выполнения.** Vitest запускает тесты параллельно;
  тест, зависящий от порядка, в будущем станет нестабильным.

## Смотрите также {#see-also}

- [Обзор тестирования](./index.md) — пирамида тестирования и когда что использовать
- [Паттерны интеграции](./integration.md) — `createTestModule` и рецепты работы с базами данных
- [Кросс-рантайм тестирование](./cross-runtime.md) — Node + Bun + Deno
- [Тестирование React-компонентов](./react.md) — паттерны `TestNetronProvider`
- [common — хелперы для промисов](../utilities/common.md#promise-helpers) — базовые блоки, на которых строится `testing`
