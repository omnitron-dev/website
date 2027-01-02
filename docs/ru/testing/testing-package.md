---
sidebar_position: 2
id: "ru/testing/testing-package"
slug: "/ru/docs/testing/testing-package"
title: "Пакет @omnitron-dev/testing"
description: "Кросс-рантаймовые утилиты тестирования — асинхронные хелперы, адаптеры сред выполнения, типы моков."
locale: "ru"
canonicalId: "testing/testing-package"
canonicalSha256: "fda1b588551c96f8"
---

# Пакет @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

Кросс-рантаймовые хелперы для тестирования. Один и тот же исходный код тестов выполняется в
**Vitest** (Node), **`bun:test`** (`bun test` в Bun) и **Deno test**.
Предоставляет типизированные примитивы для моков, асинхронные хелперы, определение среды выполнения и
тестовую обвязку, специфичную для Titan.

Проверено по `packages/testing/src/`.

## Что внутри {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — Хелперы для Promise + таймеров + событий в тестах
- `docker/` — Хелперы для запуска Postgres / Redis в тестах
- `helpers/` — Общие тестовые хелперы
- `performance/` — Бенчмарки и утилиты измерения задержек
- `runtime/` — Адаптеры сред выполнения (Node/Vitest, Bun, Deno)
- `titan/` — Утилиты тестирования, специфичные для Titan (Application, переопределения DI)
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

Один и тот же путь выполнения тестов работает без изменений в Node (через Vitest), Bun (через
`bun:test`) и Deno (через `Deno.test`) для `describe`, `it`, `test`,
`expect`, четырёх хуков и базового мокирования `vi` (`fn`, `spyOn`,
`isMockFunction` и методов таймеров) — что гарантируется тестом интерфейса
адаптера этого пакета во всех трёх средах выполнения. (Продвинутые API, доступные только в Vitest,
например мокирование модулей, остаются специфичными для Node/Vitest.)

**Ограничение фиктивных таймеров:** `adapter.fakeTimers` / `adapter.vi` работает в
Node/Vitest и Deno (`FakeTime`), но в **Bun** делегирует вызов `timerUtils`
и в версии `v0.4.51` работает как тихая заглушка (no-op). Также учтите, что `supportsFakeTimers()`
/ `skipIfNoFakeTimers()` и корневые хелперы `timerUtils`, `setupFakeTimers`,
`teardownFakeTimers`, `advanceTimersByTime` и `clearAllTimers` только
обнаруживают и работают в Node/Vitest (возвращая `false`/`true`/no-op как в Bun, так и в
Deno). Корневые экспорты среды выполнения также включают `isNode`, `isBun`, `isDeno`,
`isVitest`, `normalizeGlobalChecks`, `expectAsync`, `sleep` и прямые подпути
адаптеров `./runtime/vitest`, `./runtime/node`, `./runtime/bun` и
`./runtime/deno`.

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

Для переносимых проверок последнего вызова в Node, Bun и Deno используйте `mock.calls.at(-1)`.
Обратите внимание, что экспортируемый интерфейс `MockFunction<T>` типизирует
`mock.lastCall` как функцию (`() => Parameters<T> | undefined`, что соответствует
адаптеру Deno), тогда как `vi.fn()` в Vitest предоставляет `mock.lastCall` как свойство-массив
(`Parameters<T> | undefined`), поэтому прямое присваивание `vi.fn()` типу
`MockFunction<T>` или вызов `mock.lastCall()` в Vitest завершится ошибкой.

## Асинхронные хелперы — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

Также реэкспортируются из корня пакета.

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

Опрашивает предикат до тех пор, пока он не вернёт `true`, либо выбрасывает ошибку по истечении времени ожидания:

```typescript
import { waitFor } from '@omnitron-dev/testing';

await waitFor(() => queue.size === 0, {
  timeout: 5_000,
  interval: 50,
  message: 'queue did not drain',
});
```

Значения по умолчанию: таймаут 5 с, интервал 50 мс, сообщение `'Condition not met'`.
`waitForCondition(fn, timeout, interval)` — та же проверка с
позиционными аргументами.

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

Ожидает сразу несколько событий на эмиттере, разрешаясь их
полезными нагрузками в запрошенном порядке (и очищая все таймеры и оставшихся
слушателей через `EventListenerTracker` в блоке `finally` при таймауте или ошибке
регистрации):

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` и `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy` записывает каждую полезную нагрузку для одного события и возвращает
`{ events, clear }`. `EventCollector` делает то же самое для нескольких событий
и добавляет методы проверок:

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

Регистрирует слушателей и удаляет их все одним вызовом — обычной
причиной утечек в наборе тестов является слушатель, которого никто не отписал:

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

`RetryOptions` имеет вид `{ retries?, delay?, backoff?, onRetry? }`. По умолчанию `retries`
равен 3, поэтому вызов с нераспознанным ключом всё равно выполнится три
раза и будет выглядеть так, будто всё сработало — ранее на этой странице был задокументирован вариант
`{ attempts: 3 }`, который вообще не считывается.

`onRetry(error, attempt)` срабатывает между попытками — именно этот хук стоит использовать, когда
нестабильному тесту нужно сообщить, ПОЧЕМУ он повторил попытку, а не только то, что он в итоге прошёл.

### `createDeferred()` / `defer()` — промис, разрешаемый извне {#createdeferred--defer--a-promise-resolved-from-outside}

Две формы одной и той же идеи, и разница заключается в том, что вы получаете обратно:

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()` возвращает обычный объект `Deferred<T>` — `{ promise, resolve, reject }`, без
класса. `createDeferred()` возвращает `DeferredPromise<T>`, который добавляет ровно одну вещь:
геттер `isSettled`.

В этом и состоит вся разница, и об этом стоит сказать прямо, потому что
очевидная догадка ошибочна. Повторный вызов `resolve` игнорируется в ОБОИХ вариантах — это
обычная семантика `Promise`, а не что-то, что добавляет класс. Класс добавляет
возможность СПРОСИТЬ, завершился ли промис, не дожидаясь его через `await`, —
это нужно в тестах, когда необходимо проверить, что что-то ЕЩЁ не произошло.

Используйте `defer()`, если вам не нужен ответ на этот вопрос.

Оба варианта подходят, когда тест должен дождаться сигнала от колбэка,
и не подходят, когда условие можно просто периодически опрашивать —
для этого существует `waitFor`, который не оставляет висящий промис, если событие
так и не наступит.

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

Собирает срабатывания одного события, пока `condition(events)` не вернёт `true`, а затем
разрешается ими. Описанный выше `waitForEvents` ждёт по одному срабатыванию КАЖДОГО из указанных событий;
этот же хелпер ждёт столько срабатываний ОДНОГО события, сколько требует условие.

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

Детерминированно продвигает время вперёд вместо ожидания в реальном времени (`install()`,
`restore()`, `tick(ms)`, `getCurrentTime()`, `getPendingCount()`, `clearAll()`,
`reset()`; обратите внимание, что `setInterval` эмулируется через рекурсивный `setTimeout`).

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

Для проверки того, что вызов отклоняется, используйте `assertRejects` из
`@omnitron-dev/testing/helpers`:

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), Error);
```

Всегда передавайте ожидаемую строку, `RegExp` или стандартный `ErrorConstructor`
(`typeof Error`, например `Error`, `TypeError`) вторым аргументом (если опустить
`expectedError`, в версии `v0.4.51` проявляется ошибка, из-за которой ошибка проверки разрешившегося промиса
перехватывается и проглатывается; для пользовательских подклассов `Error` с нестандартными
параметрами конструктора, таких как `NotFoundError`, используйте
`await expect(...).rejects.toBeInstanceOf(NotFoundError)`).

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

Для исчерпывающих тестов конечных автоматов функция `verifyFiniteTraces(model, subject, bounds)`
исследует ограниченные трассы действий на соответствие `FiniteTraceModel` (`readTraceBounds()`
считывает границы из окружения), а `recordTraceReceipt(report)` записывает проверяемую
квитанцию трассировки.

## Связующий код для Titan — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

Создаёт `TestContainer` с обычными объектами Nexus `IModule`, провайдерами и
моками для быстрых модульных тестов на уровне контейнера:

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

:::warning{title="`createTestModule` и `TestModule.createApplication()` в `v0.4.51`"}
- `createTestModule({ modules })` вызывает `Container.loadModule` напрямую, который
  читает только собственные поля `module.name` / `module.providers` / `module.imports`
  и игнорирует метаданные декоратора `@Module(...)`. Передача `new AppModule()` для
  класса с декоратором `@Module` не регистрирует ни одного провайдера, а передача
  дескрипторов `DynamicModule` без `.name` (таких как
  `DatabaseTestingModule.forTest(...)` или `TitanDatabaseModule.forRoot(...)`)
  не проходит проверку TypeScript и выбрасывает `Circular module dependency detected: undefined -> undefined`
  во время выполнения. Загружайте классы `@Module` и `DynamicModule` через
  `Application.create({ modules: [...], processHandlers: false, disableGracefulShutdown: true })`
  (или `new Application(...)` + `app.registerModule(...)` + `app.register(..., { override: true })`).
- `TestModule.createApplication()` **не** запускает приложение, а в
  версии `v0.4.51` пытается перезаписать свойство `container` класса `Application`,
  доступное только для чтения через геттер (`TypeError` в строгом режиме ESM).
  Используйте `createTestModule` только для тестов на уровне контейнера через `mod.getContainer()`.
:::

`testModule()` делает то же самое, но с помощью цепочечного построителя (`withModule`,
`withProvider`, `withMock`, `withConfig`, `withAutoMock`):

```typescript
const mod = testModule()
  .withModule(UsersNexusModule)
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

Более тонкая обёртка для случаев, когда вам нужен сам экземпляр `Application`
(также предоставляет `TestApplication.create(rootModule, options?)`, `has()`,
`getApplication()`, `getContainer()`, `addCleanup()`, `spyOn()` и `mock()`):

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

Обратите внимание на две особенности `TestApplication` в `v0.4.51`: `bootstrap()` передаёт
`gracefulShutdown: false` (что `Application` игнорирует в пользу
`disableGracefulShutdown` / `processHandlers`), а `override()` обращается к
несуществующей карте `container.bindings` (`TypeError`); чтобы корректно
переопределить провайдеры модуля, используйте `new Application({ processHandlers: false, disableGracefulShutdown: true })`
с `app.registerModule(...)` и `app.register(token, def, { override: true })`
перед вызовом `app.start()`.

### Фикстуры {#fixtures}

`TestSchemas`, `TestConfigs`, `TestRedisConfigs`, `TestModules`,
`TestData` и `TestTiming` — готовые фикстуры для типовых структур;
см. `packages/testing/src/titan/test-fixtures.ts`.

### Тестирование баз данных, моки и тестовые обвязки {#database-testing-mocks-and-harnesses}

`@omnitron-dev/testing/titan` также экспортирует высокоуровневые хелперы для баз данных,
моков базовых сервисов, наборов тестов менеджера процессов и инспекции DI-контейнера:

| Область | Экспорты |
| --- | --- |
| **Тестирование баз данных** | `DatabaseTestingModule` (`forTest`, `createIsolatedModule`), `DatabaseTestingService`, `DATABASE_TESTING_SERVICE`, `createTestDatabase`, `withTestDatabase`, `createTestDatabaseConfigs`, `cleanupTestDatabaseConfigs`, `getRecommendedTestDatabase`, `isDockerAvailable` |
| **Моки сервисов** | `createMockLogger`, `createMockConfigService`, `createMockRedisManager`, `createMockRedisClient`, `createMockSchedulerService`, `createMockEventBus` |
| **Фикстуры Redis** | `createRedisTestFixture`, `cleanupRedisTestFixture`, `waitForRedis`, `createMockRedis`, `resolveTestRedisEndpoint`, `RedisPerformanceTester` |
| **Менеджер процессов** | `TestProcessManager`, `createTestProcessManager`, `MockProcessSpawner`, `AdvancedMockProcessSpawner`, `SimpleMockProcessSpawner`, `MockWorker`, `MockNetronClient`, `MockWorkerHandle` |
| **DI-обвязки и утверждения** | `TestContainer`, `createTestContainer`, `createIsolatedTestContainer`, `TestHarness`, `createTestHarness`, `MockProvider`, `SpyProvider`, `StubProvider`, `assertThrows`, `expectResolution`, `expectRejection`, `expectDependency`, `expectLifecycle` |
| **Утилиты Nexus DI и контейнеров** | `createNexusTestContainer`, `createNexusTestModule`, `NexusTestModule`, `NexusTestModuleBuilder`, `MockProviderDI`, `createMockProvider`, `createAutoMockProvider`, `CallCountExpectation`, `CallArgumentsExpectation`, `NeverCalledExpectation`, `SnapshotContainer`, `IsolatedContainer`, `createTestProvider`, `createTestFactoryProvider`, `createTestClassProvider`, `createTestToken`, `verifyContainerState`, `cleanupTest`, `createTestSuite`, `registerModuleProviders`, `registerProvider`, `createSimpleTestContainer`, `resolveFromModule`, `hasProvider`, `getModuleTokens`, `MockContainer` |

:::note{title="Конфликт имён с `@omnitron-dev/testing/async`"}
`@omnitron-dev/testing/titan` повторно экспортирует собственные функции Nexus — `waitFor(condition, timeout?, interval?)`
(позиционные аргументы, выбрасывает обычный `Error`) и `createDeferred()` (обычный объект
`{ promise, resolve, reject }` без `isSettled`), которые отличаются от
`waitFor` на основе `WaitOptions` и `createDeferred`, возвращающей `DeferredPromise`,
из `@omnitron-dev/testing` и `@omnitron-dev/testing/async`.
:::

Конкретные примеры использования `DatabaseTestingModule.forTest` и `withTestDatabase`
см. в разделе [Паттерны интеграции](./integration.md#database-integration).

## Хелперы Docker — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

Используйте хелперы для баз данных и Redis, когда интеграционному тесту требуется реальный сервис. Каждая фабрика возвращает объект `DockerContainer` с назначенными ему портами и методом `cleanup()`.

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

При `port: 'auto'` считывайте назначенный loopback-порт через `container.ports.get(6379)`. Проверки готовности PostgreSQL и MySQL используют TCP, поэтому временный сокет инициализации не может пометить базу данных как готовую. Пользовательский `waitFor`, в котором указаны и `port`, и `healthcheck`, ожидает выполнения обоих условий.

Выбирайте уникальные имена для параллельных тестов. При совпадении имён возникает ошибка ещё до того, как хелпер сможет затронуть существующий контейнер. Очистка обращается к Docker ID, созданному менеджером. Вы можете подключать тесты к существующей сети по имени — при этом сеть остаётся у своего владельца.

В репозитории Omnitron команда `pnpm test:ci` запускает отдельный проект Compose, выполняет набор тестов рабочего пространства и удаляет тестовые ресурсы этого проекта. Ошибка при запуске, выполнении тестов или очистке возвращает ненулевой код завершения. При запуске двух наборов тестов на одном хосте назначьте разные тестовые порты, как описано в корневом файле Compose.

`RedisTestManager` также создаёт многоузловые топологии —
`createRedisCluster()`, `createRedisSentinel()` и хелперы с управляемым жизненным циклом
`withRedis`, `withRedisCluster`, `withRedisSentinel`, — в то время как
`DatabaseTestManager` дополнительно предоставляет `createMySQLContainer`,
`createMariaDBContainer`, `withPostgres` и `withMySQL`, а
`DockerTestManager` (`withContainer` и др.) является общим для них низкоуровневым драйвером.

Для команд контейнера передавайте массив, чтобы сохранить буквальные аргументы, включая
пустые строки: `command: ['redis-server', '--save', '']`. Строка намеренно
выполняется через `sh -c`; никогда не подставляйте в неё недоверенные значения. Запуск
Docker выполняется асинхронно, чтобы один узел не мог блокировать проверки готовности
другого. Если создание кластера завершается ошибкой, хелпер дожидается завершения всех
попыток создания, очищает все возвращённые узлы и удаляет собственную сеть. Ошибки
запуска и очистки остаются видимыми одновременно.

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

Здесь полезно оценивать процентиль по серии повторных запусков: одиночное
измерение астрономического времени в сравнении с фиксированным порогом в миллисекундах
измеряет производительность машины не меньше, чем сам код. `MemoryLeakDetector` (`measure()`,
`hasLeak(threshold?)`, `getTrend()`, `reset()`) отслеживает рост кучи на протяжении
итераций (запускайте Node с флагом `--expose-gc` для точных показаний).

## Хелперы окружения — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

Общие конечные точки для тестового стека. Порты намеренно отличаются от
стандартных, чтобы тестовый запуск не мог затронуть локальные Redis или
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

Каждое значение можно переопределить с помощью соответствующей переменной окружения
(`TEST_REDIS_HOST`, `TEST_REDIS_PORT`, `TEST_POSTGRES_HOST`,
`TEST_POSTGRES_PORT`, `TEST_POSTGRES_USER`, `TEST_POSTGRES_PASSWORD`,
`TEST_POSTGRES_DB` — каждая из них также экспортируется как константа из
`@omnitron-dev/testing/env`).

Используйте общую переменную `TEST_POSTGRES_URL` в тестах баз данных вместо дублирования
фиксированного порта. Явно заданная переменная `TEST_POSTGRES_URL` имеет приоритет; существующая
переменная CI `TEST_DATABASE_URL` по-прежнему принимается общим резолвером.
`testPostgresUrl(name)` меняет только имя базы данных и сохраняет выбранный
сервер, учётные данные и параметры запроса. Интеграционные проверки PostgreSQL в Omnitron
завершают CI с ошибкой, если этот тестовый сервис недоступен. Локальные запуски отмечают
затронутые наборы тестов как пропущенные и объясняют, как запустить тестовую инфраструктуру.

Тесты рабочего пространства используют строгий режим окружения Turbo. Объявленные переменные `TEST_*`,
`OMNITRON_TEST_*`, `OMNITRON_HOME` и `USE_MOCK_REDIS` передаются в тестовые
процессы и влияют на их ключи кэша. Параметры подключения к Docker и временные
каталоги передаются явно. Таким образом, пользовательский тестовый порт выбирает
одну и ту же конечную точку как при прямом тесте пакета, так и при выполнении команды для всего рабочего пространства.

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

> **Примечание для `loadRuntimeAdapter()`:** адаптер среды выполнения Node считывает
> `global.describe`, `global.test`, `global.it`, `global.expect` и
> `global.vi`. Наборы тестов, вызывающие `loadRuntimeAdapter()`, должны включать
> `globals: true` в конфигурации Vitest (или использовать явный импорт из Vitest в
> наборах, предназначенных только для Node).

Когда в тестах включены глобальные переменные, укажите `"types": ["node", "vitest/globals"]` в
конфигурации TypeScript. Разрешение пакетов поддерживает как поднятую (hoisted), так и
изолированную (isolated) структуру зависимостей; явное подключение `node_modules/vitest/globals.d.ts`
предполагает только одну из них. Omnitron предоставляет эти общие параметры через
`tsconfig.vitest.json`. Храните файл `tsBuildInfoFile` для тестов отдельно от кэша
сборки, чтобы инкрементальные проверки не могли повторно использовать диагностику от другого набора файлов.

## Кросс-рантаймные тесты — Node + Bun + Deno {#cross-runtime-tests--node--bun--deno}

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

Один исходный код, три среды выполнения, идентичные утверждения.

## Лучшие практики {#best-practices}

- **Используйте `createTestModule` (или `TestApplication`)** для любых тестов, затрагивающих
  несколько модулей — они связывают реальный DI и выполняют корректную очистку через `cleanup()`.
- **Делайте переопределения на границах**, а не в середине. Переопределяйте
  почтовый клиент (внешнюю границу), а не внутренний
  сервис.
- **Выбирайте подходящий хелпер для базы данных:** `createTestDatabase({ forceSqlite: true })`
  или `withTestDatabase` для быстрых тестов на SQLite; `DatabaseTestingModule.forTest`
  с `TEST_POSTGRES_URL` или `DatabaseTestManager.createPostgresContainer`,
  когда поведение зависит от реальной семантики Postgres (RLS, рекомендательные блокировки, jsonb).
- **Используйте `waitForEvents` / `createEventSpy`** для проверок событий; избегайте `setTimeout`.
- **Используйте `assertRejects` (`@omnitron-dev/testing/helpers`) или `assertThrows`
  (`@omnitron-dev/testing/titan`)** вместо `try/catch + expect.fail` —
  это читаемее и собирает больше диагностической информации.

## Антипаттерны {#anti-patterns}

- **Ожидание разрешения промисов через задержку (sleep).** Используйте `flushPromises`, `waitFor` или
  `waitForCondition`.
- **Общий экземпляр `Application` между тестами** без надлежащего сброса.
  Изменённое состояние DI приводит к утечкам между тестами.
- **Реальная сеть в модульных тестах.** Используйте моки; оставьте реальную сеть для
  интеграционных и E2E-тестов.
- **Тесты, зависящие от порядка выполнения.** Vitest запускает тесты параллельно;
  тест, зависящий от порядка, в будущем станет нестабильным.

## Смотрите также {#see-also}

- [Обзор тестирования](./index.md) — пирамида тестирования и выбор инструментов
- [Паттерны интеграции](./integration.md) — рецепты для `createTestModule` и баз данных
- [Кросс-рантаймное тестирование](./cross-runtime.md) — Node + Bun + Deno
- [Тестирование React-компонентов](./react.md) — паттерны `TestNetronProvider`
- [common — хелперы для промисов](../utilities/common.md#promise-helpers) — базовые блоки, на которых строится `testing`
