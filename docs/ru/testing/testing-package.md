---
sidebar_position: 2
id: "ru/testing/testing-package"
slug: "/ru/docs/testing/testing-package"
title: "Пакет @omnitron-dev/testing"
description: "Кросс-рантаймовые утилиты для тестирования — асинхронные помощники, адаптеры сред выполнения, типы моков."
locale: "ru"
canonicalId: "testing/testing-package"
canonicalSha256: "708c72172b855fda"
---

# Пакет @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

Кросс-рантаймовые вспомогательные утилиты для тестирования. Один и тот же исходный код тестов выполняется в **Vitest** (Node), **`bun:test`** (`bun test` в Bun) и **Deno test**. Пакет предоставляет типизированные примитивы для моков, асинхронные помощники, определение среды выполнения и связующий код для тестирования приложений Titan.

Проверено по `packages/testing/src/`.

## Что внутри {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — помощники для промисов, таймеров и событий в тестах
- `docker/` — утилиты для запуска Postgres / Redis в тестах
- `helpers/` — общие вспомогательные функции для тестирования
- `performance/` — бенчмарки и утилиты для измерения задержек
- `runtime/` — адаптеры сред выполнения (Node/Vitest, Bun, Deno)
- `titan/` — утилиты тестирования для Titan (Application, переопределения DI)
- `env.ts` — утилиты для настройки тестового окружения
- `errors.ts` — помощники для сопоставления ошибок
- `globals.d.ts` — глобальные определения Vitest / Jest (без импорта)
:::

## Определение среды выполнения {#runtime-detection}

```typescript
import { RUNTIME, loadRuntimeAdapter } from '@omnitron-dev/testing';

RUNTIME;                        // 'node' | 'bun' | 'deno'

const adapter = await loadRuntimeAdapter();
adapter.test('my test', () => { /* ... */ });
adapter.expect(actual).toBe(expected);
```

Один и тот же код тестов работает без изменений в Node (через Vitest), Bun (через `bun:test`) и Deno (через `Deno.test`) для `describe`, `it`, `test`, `expect`, четырёх хуков и базового мокирования через `vi` (`fn`, `spyOn`, `isMockFunction` и методы таймеров) — это гарантируется тестом поверхности адаптеров пакета во всех трёх средах выполнения. (Расширенные API, доступные только в Vitest, такие как мокирование модулей, остаются специфичными для Node/Vitest.)

**Оговорка по фиктивным таймерам:** `fakeTimers` работает в Node/Vitest и Deno (`FakeTime`), однако в **Bun** `fakeTimers` делегирует вызовы `timerUtils` и в версии `v0.4.47` работает как тихая заглушка без эффекта (проверяйте с помощью `supportsFakeTimers()` / `skipIfNoFakeTimers()`). Корневые экспорты среды выполнения также включают `isNode`, `isBun`, `isDeno`, `isVitest`, `normalizeGlobalChecks`, `expectAsync`, `sleep`, `timerUtils`, `setupFakeTimers`, `teardownFakeTimers`, `advanceTimersByTime`, `clearAllTimers` и прямые подпути адаптеров `./runtime/vitest`, `./runtime/node`, `./runtime/bun` и `./runtime/deno`.

## Типизированная мок-функция {#typed-mock-function}

```typescript
import { vi } from 'vitest';

const fetchMock = vi.fn<typeof fetch>();

fetchMock.mockResolvedValue(new Response('hello'));
await someCode(fetchMock);

expect(fetchMock).toHaveBeenCalledWith('/api/foo');
expect(fetchMock.mock.calls).toHaveLength(1);
expect(fetchMock.mock.calls.at(-1)).toEqual(['/api/foo']);
```

Для переносимых проверок последнего вызова в Node, Bun и Deno используйте `mock.calls.at(-1)`. Обратите внимание, что экспортируемый интерфейс `MockFunction<T>` типизирует `mock.lastCall` как функцию (`() => Parameters<T> | undefined`, что соответствует адаптеру Deno), тогда как `vi.fn()` в Vitest предоставляет `mock.lastCall` как свойство-массив (`Parameters<T> | undefined`), поэтому прямое присваивание `vi.fn()` типу `MockFunction<T>` или вызов `mock.lastCall()` приведёт к ошибке в Vitest.

## Асинхронные помощники — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

Также реэкспортируются из корня пакета.

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

Опрашивает предикат, пока он не вернёт истинное значение, либо выбрасывает исключение по истечении времени:

```typescript
import { waitFor } from '@omnitron-dev/testing';

await waitFor(() => queue.size === 0, {
  timeout: 5_000,
  interval: 50,
  message: 'queue did not drain',
});
```

Значения по умолчанию: таймаут 5 с, интервал 50 мс, сообщение `'Condition not met'`. `waitForCondition(fn, timeout, interval)` выполняет ту же проверку с позиционными аргументами.

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

Ожидает сразу несколько событий на эмиттере, разрешаясь их полезными нагрузками в запрошенном порядке (и очищая все таймеры и оставшиеся обработчики через `EventListenerTracker` в блоке `finally` при таймауте или ошибке регистрации):

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` и `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy` записывает каждую полезную нагрузку для одного события и возвращает `{ events, clear }`. `EventCollector` делает то же самое для нескольких событий и добавляет методы проверок:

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

Регистрирует обработчики и удаляет их все одним вызовом — самая частая причина утечек в наборе тестов заключается в обработчике, который никто не отсоединил:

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

`RetryOptions` имеет вид `{ retries?, delay?, backoff?, onRetry? }`. Параметр `retries` по умолчанию равен 3, поэтому вызов с нераспознанным ключом всё равно выполнится трижды и создаст видимость успешной работы — ранее на этой странице был задокументирован ключ `{ attempts: 3 }`, который на самом деле вообще не читается.

Колбэк `onRetry(error, attempt)` вызывается между попытками — именно этот хук стоит использовать, когда нестабильному тесту нужно сообщить, ПОЧЕМУ произошёл повтор, а не только то, что он в итоге прошёл.

### `createDeferred()` / `defer()` — промис, разрешаемый извне {#createdeferred--defer--a-promise-resolved-from-outside}

Две формы одной и той же идеи, и разница заключается в том, что именно вы получаете обратно:

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()` возвращает простой объект `Deferred<T>` — `{ promise, resolve, reject }`, без класса. `createDeferred()` возвращает `DeferredPromise<T>`, который добавляет ровно одну вещь: геттер `isSettled`.

В этом и состоит вся разница, и её стоит обозначить прямо, потому что очевидное предположение неверно. Повторный вызов `resolve` игнорируется в ОБОИХ вариантах — это обычная семантика Promise, а не особенность класса. Класс добавляет лишь возможность ПРОВЕРИТЬ, завершился ли промис, не дожидаясь его через `await`, что нужно тесту, когда требуется убедиться, что некое событие ЕЩЁ НЕ произошло.

Используйте `defer()`, если вам не нужен ответ на этот вопрос.

Оба варианта — правильное решение, когда тест должен дождаться сигнала от колбэка, и неправильное, когда условие можно просто опрашивать: для этого существует `waitFor`, который к тому же не оставляет зависший промис, если событие так и не наступит.

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

Собирает генерации одного события до тех пор, пока `condition(events)` не вернёт true, после чего разрешается собранными значениями. Описанная выше функция `waitForEvents` ждёт по одному событию КАЖДОГО указанного имени, а эта собирает столько событий ОДНОГО типа, сколько требует условие.

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

Детерминированно продвигает время вперёд вместо реального ожидания (`install()`, `restore()`, `tick(ms)`, `getCurrentTime()`, `getPendingCount()`, `clearAll()`, `reset()`; обратите внимание, что `setInterval` эмулируется через рекурсивный `setTimeout`).

## Ошибки — `errors.ts` {#errors--errorsts}

Пакет экспортирует собственные классы ошибок:

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

`TimeoutError` выбрасывается помощниками ожидания, таймаута и событий; `NotFoundError` выбрасывается методом `PerfTimer.measure`; а `RetryError` — это экспортируемый класс ошибки для использования в потребительском коде (`retry()` повторно выбрасывает исходную последнюю ошибку из `fn`, а не оборачивает её в `RetryError`).

Чтобы проверить, что вызов отклоняется с ошибкой, используйте `assertRejects` из `@omnitron-dev/testing/helpers`:

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), NotFoundError);
```

Всегда передавайте ожидаемую строку, регулярное выражение (RegExp) или конструктор ошибки вторым аргументом (при отсутствии `expectedError` в версии `v0.4.47` проявляется ошибка, из-за которой ошибка утверждения для разрешившегося промиса перехватывается и подавляется).

## Общие помощники — `@omnitron-dev/testing/helpers` {#generic-helpers--omnitron-devtestinghelpers}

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

Для исчерпывающего тестирования конечных автоматов функция `verifyFiniteTraces(model, subject, bounds)` исследует ограниченные трассы действий относительно `FiniteTraceModel` (`readTraceBounds()` считывает границы из переменных окружения), а `recordTraceReceipt(report)` записывает проверяемую квитанцию трассы.

## Интеграция с Titan — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

Собирает `TestContainer` из простых объектов Nexus `IModule`, провайдеров и
моков для быстрых модульных тестов на уровне контейнера:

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

`TestModule` также предоставляет методы `mock()`, `stub()`,
`override(token).useValue / useClass / useFactory`, `spy()`, `get()`,
`resetMocks()`, `clearMocks()` и `restore()`.

:::warning{title="`createTestModule` и `TestModule.createApplication()` в `v0.4.47`"}
- `createTestModule({ modules })` вызывает `Container.loadModule` напрямую, который
  читает только собственные поля `module.name` / `module.providers` / `module.imports`
  и игнорирует метаданные декоратора `@Module(...)`. Передача `new AppModule()` для
  класса с декоратором `@Module` регистрирует ноль провайдеров, а передача
  дескрипторов `DynamicModule` без `.name` (таких как
  `DatabaseTestingModule.forTest(...)` или `TitanDatabaseModule.forRoot(...)`)
  не проходит проверку TypeScript и выбрасывает `Circular module dependency detected: undefined -> undefined`
  во время выполнения. Загружайте классы `@Module` и `DynamicModule` через
  `Application.create({ modules: [...], processHandlers: false, disableGracefulShutdown: true })`
  (или `new Application(...)` + `app.registerModule(...)` + `app.register(..., { override: true })`).
- `TestModule.createApplication()` **не** запускает приложение, а в
  `v0.4.47` пытается перезаписать доступное только через геттер свойство `container`
  у `Application` (`TypeError` в строгом режиме ESM). Используйте `createTestModule`
  только для тестов на уровне контейнера через `mod.getContainer()`.
:::

`testModule()` делает то же самое с помощью текучего конструктора (`withModule`,
`withProvider`, `withMock`, `withConfig`, `withAutoMock`):

```typescript
const mod = testModule()
  .withModule(UsersNexusModule)
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

Более тонкая обёртка для случаев, когда вам нужен сам объект Application (также предоставляет
`TestApplication.create(rootModule, options?)`, `has()`, `getApplication()`,
`getContainer()`, `addCleanup()`, `spyOn()` и `mock()`):

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

Обратите внимание на два нюанса `TestApplication` в `v0.4.47`: `bootstrap()` передаёт
`gracefulShutdown: false` (что `Application` игнорирует в пользу
`disableGracefulShutdown` / `processHandlers`), а `override()` обращается к
несуществующей карте `container.bindings` (`TypeError`); чтобы корректно переопределить
провайдеры модуля, используйте `new Application({ processHandlers: false, disableGracefulShutdown: true })`
с `app.registerModule(...)` и `app.register(token, def, { override: true })`
до вызова `app.start()`.

### Фикстуры {#fixtures}

`TestSchemas`, `TestConfigs`, `TestRedisConfigs`, `TestModules`,
`TestData` и `TestTiming` — готовые фикстуры для типовых
структур, см. `packages/testing/src/titan/test-fixtures.ts`.

### Тестирование баз данных, моки и тестовые обвязки {#database-testing-mocks-and-harnesses}

`@omnitron-dev/testing/titan` также экспортирует высокоуровневые вспомогательные средства для баз данных,
моков базовых сервисов, наборов менеджера процессов и инспекции DI-контейнера:

| Область | Экспорты |
| --- | --- |
| **Тестирование баз данных** | `DatabaseTestingModule` (`forTest`, `createIsolatedModule`), `DatabaseTestingService`, `DATABASE_TESTING_SERVICE`, `createTestDatabase`, `withTestDatabase`, `createTestDatabaseConfigs`, `cleanupTestDatabaseConfigs`, `getRecommendedTestDatabase`, `isDockerAvailable` |
| **Моки сервисов** | `createMockLogger`, `createMockConfigService`, `createMockRedisManager`, `createMockRedisClient`, `createMockSchedulerService`, `createMockEventBus` |
| **Фикстуры Redis** | `createRedisTestFixture`, `cleanupRedisTestFixture`, `waitForRedis`, `createMockRedis`, `resolveTestRedisEndpoint`, `RedisPerformanceTester` |
| **Менеджер процессов** | `TestProcessManager`, `createTestProcessManager`, `MockProcessSpawner`, `AdvancedMockProcessSpawner`, `SimpleMockProcessSpawner`, `MockWorker`, `MockNetronClient`, `MockWorkerHandle` |
| **DI-обвязки и проверки** | `TestContainer`, `createTestContainer`, `createIsolatedTestContainer`, `TestHarness`, `createTestHarness`, `MockProvider`, `SpyProvider`, `StubProvider`, `assertThrows`, `expectResolution`, `expectRejection`, `expectDependency`, `expectLifecycle` |
| **Утилиты Nexus DI и контейнера** | `createNexusTestContainer`, `createNexusTestModule`, `NexusTestModule`, `NexusTestModuleBuilder`, `MockProviderDI`, `createMockProvider`, `createAutoMockProvider`, `CallCountExpectation`, `CallArgumentsExpectation`, `NeverCalledExpectation`, `SnapshotContainer`, `IsolatedContainer`, `createTestProvider`, `createTestFactoryProvider`, `createTestClassProvider`, `createTestToken`, `verifyContainerState`, `cleanupTest`, `createTestSuite`, `registerModuleProviders`, `registerProvider`, `createSimpleTestContainer`, `resolveFromModule`, `hasProvider`, `getModuleTokens`, `MockContainer` |

:::note{title="Конфликт имён с `@omnitron-dev/testing/async`"}
`@omnitron-dev/testing/titan` реэкспортирует собственные функции Nexus `waitFor(condition, timeout?, interval?)`
(позиционные аргументы, выбрасывает обычный `Error`) и `createDeferred()` (простой объект
`{ promise, resolve, reject }` без `isSettled`), которые отличаются от
принимающей `WaitOptions` функции `waitFor` и возвращающей `DeferredPromise` функции `createDeferred`,
экспортируемых из `@omnitron-dev/testing` и `@omnitron-dev/testing/async`.
:::

Конкретные примеры с `DatabaseTestingModule.forTest` и `withTestDatabase` см. в разделе [Паттерны интеграции](./integration.md#database-integration).

## Вспомогательные средства Docker — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

Используйте вспомогательные средства для баз данных и Redis, когда интеграционному тесту нужен реальный сервис. Каждая фабрика возвращает `DockerContainer` с назначенными портами и методом `cleanup()`.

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

При `port: 'auto'` прочитайте назначенный loopback-порт из `container.ports.get(6379)`. Проверки готовности PostgreSQL и MySQL используют TCP, чтобы временный сокет инициализации не мог пометить базу данных как готовую. Пользовательский параметр `waitFor`, указывающий одновременно `port` и `healthcheck`, ожидает выполнения обоих условий.

Выбирайте уникальные имена для параллельных тестов. Конфликт имён приводит к ошибке ещё до того, как вспомогательное средство сможет затронуть существующий контейнер. Очистка обращается к Docker ID, созданному менеджером. Вы можете подключать тесты к существующей сети по имени — сеть остаётся у своего владельца.

В репозитории Omnitron команда `pnpm test:ci` запускает выделенный проект Compose, выполняет набор тестов рабочего пространства и удаляет тестовые ресурсы этого проекта. Сбой запуска, набора тестов или очистки возвращает ненулевой код завершения. При запуске двух наборов тестов на одном хосте назначьте разные тестовые порты, как описано в корневом файле Compose.

`RedisTestManager` также строит многоузловые топологии —
`createRedisCluster()`, `createRedisSentinel()` и вспомогательные средства с управляемым жизненным циклом
`withRedis`, `withRedisCluster`, `withRedisSentinel`, тогда как
`DatabaseTestManager` дополнительно предоставляет `createMySQLContainer`,
`createMariaDBContainer`, `withPostgres` и `withMySQL`, а
`DockerTestManager` (`withContainer` и др.) является общим низкоуровневым драйвером для них.

Для команд контейнера передавайте массив, чтобы сохранить буквальные аргументы, включая
пустые строки: `command: ['redis-server', '--save', '']`. Строка намеренно
запускается через `sh -c`; никогда не подставляйте недоверенные значения в такую форму. Запуски Docker
выполняются асинхронно, чтобы один узел не мог заблокировать проверки готовности другого узла. При сбое
создания кластера вспомогательное средство дожидается каждой запущенной попытки создания,
очищает все возвращённые узлы и удаляет собственную сеть. Ошибки запуска и очистки
остаются видимыми одновременно.

## Вспомогательные средства производительности — `@omnitron-dev/testing/performance` {#performance-helpers--omnitron-devtestingperformance}

```typescript
import { PerfTimer, MemoryLeakDetector } from '@omnitron-dev/testing/performance';

const timer = new PerfTimer();
timer.mark('start');
await parse(LARGE_INPUT);
timer.mark('end');

expect(timer.measure('parse', 'start', 'end')).toBeLessThan(50);
// Repeated runs: timer.getAverage('parse'), timer.getPercentile('parse', 95)
```

Полезная метрика здесь — процентиль по многократным запускам: одиночное
измерение астрономического времени, сравниваемое с фиксированным порогом в миллисекундах,
измеряет машину в той же степени, что и код. `MemoryLeakDetector` (`measure()`,
`hasLeak(threshold?)`, `getTrend()`, `reset()`) отслеживает рост кучи между
итерациями (для точных показаний запускайте Node с флагом `--expose-gc`).

## Вспомогательные средства окружения — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

Общие конечные точки для тестового стека. Порты намеренно отличаются от
значений по умолчанию, чтобы запуск тестов не затронул собственный Redis или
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

Используйте общий `TEST_POSTGRES_URL` в тестах базы данных вместо повторения
фиксированного порта. Явно заданный `TEST_POSTGRES_URL` имеет приоритет; существующая
переменная CI `TEST_DATABASE_URL` по-прежнему принимается общим резолвером.
`testPostgresUrl(name)` изменяет только имя базы данных и сохраняет выбранный
сервер, учётные данные и параметры запроса. Интеграционные проверки PostgreSQL в Omnitron
завершают CI с ошибкой, когда этот тестовый сервис недоступен. Локальные запуски отмечают
затронутые наборы тестов как пропущенные и объясняют, как запустить тестовую инфраструктуру.

Тесты рабочего пространства используют строгий режим окружения Turbo. Объявленные настройки `TEST_*`,
`OMNITRON_TEST_*`, `OMNITRON_HOME` и `USE_MOCK_REDIS` передаются тестовым
процессам и влияют на их ключи кэша. Параметры подключения к Docker и временные
каталоги передаются явно. Поэтому пользовательский тестовый порт выбирает
одну и ту же конечную точку как в тесте отдельного пакета, так и в общей команде рабочего пространства.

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

> **Примечание для `loadRuntimeAdapter()`:** адаптер среды выполнения Node читает
> `global.describe`, `global.test`, `global.it`, `global.expect` и
> `global.vi`. Наборы тестов, вызывающие `loadRuntimeAdapter()`, должны включать
> `globals: true` в своей конфигурации Vitest (либо использовать явные импорты из Vitest в
> наборах, предназначенных только для Node).

Когда в тестах включены глобальные переменные, укажите `"types": ["node", "vitest/globals"]` в
их конфигурации TypeScript. Разрешение пакетов поддерживает как плоскую (hoisted), так и
изолированную структуру зависимостей; явное включение `node_modules/vitest/globals.d.ts`
предполагает только одну из них. Omnitron разделяет эти параметры через
`tsconfig.vitest.json`. Держите тестовый `tsBuildInfoFile` отдельно от кэша сборки,
чтобы инкрементальные проверки не могли переиспользовать диагностику от другого набора файлов.

## Кросс-рантайм-тесты — Node + Bun + Deno {#cross-runtime-tests--node--bun--deno}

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
  несколько модулей — он связывает реальный DI и аккуратно освобождает ресурсы через `cleanup()`.
- **Переопределяйте зависимости на границах**, а не в середине. Переопределяйте
  почтовый клиент (внешнюю границу), а не внутренний
  сервис.
- **Выбирайте подходящее вспомогательное средство для базы данных:** `createTestDatabase({ forceSqlite: true })`
  или `withTestDatabase` для быстрых тестов на SQLite; `DatabaseTestingModule.forTest`
  с `TEST_POSTGRES_URL` или `DatabaseTestManager.createPostgresContainer`,
  когда поведение зависит от реальной семантики Postgres (RLS, рекомендательные блокировки, jsonb).
- **`waitForEvents` / `createEventSpy`** для проверки событий; избегайте `setTimeout`.
- **Используйте `assertRejects` (`@omnitron-dev/testing/helpers`) или `assertThrows`
  (`@omnitron-dev/testing/titan`)** вместо `try/catch + expect.fail` —
  это читается проще и фиксирует больше информации.

## Антипаттерны {#anti-patterns}

- **Ожидание разрешения промисов через паузу.** Используйте `flushPromises`, `waitFor` или
  `waitForCondition`.
- **Общий экземпляр `Application` между тестами** без надлежащего сброса.
  Изменённое состояние DI протекает между тестами.
- **Реальная сеть в модульных тестах.** Используйте моки; оставьте реальную сеть для
  интеграционных / E2E-тестов.
- **Тесты, зависящие от порядка выполнения.** Vitest распараллеливает запуск;
  тест, зависящий от порядка, неизбежно станет нестабильным.

## Смотрите также {#see-also}

- [Обзор тестирования](./index.md) — пирамида тестирования и когда что использовать
- [Паттерны интеграции](./integration.md) — рецепты `createTestModule` и работы с базами данных
- [Кросс-рантайм-тестирование](./cross-runtime.md) — Node + Bun + Deno
- [Тестирование React-компонентов](./react.md) — паттерны `TestNetronProvider`
- [common — вспомогательные средства для промисов](../utilities/common.md#promise-helpers) — базовые блоки, на которых строится `testing`
