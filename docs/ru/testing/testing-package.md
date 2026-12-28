---
sidebar_position: 2
id: "ru/testing/testing-package"
slug: "/ru/docs/testing/testing-package"
title: "Пакет @omnitron-dev/testing"
description: "Кросс-рантайм утилиты для тестирования — асинхронные хелперы, адаптеры сред выполнения, типы моков."
locale: "ru"
canonicalId: "testing/testing-package"
canonicalSha256: "55742b6b4e59350c"
---

# @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

Кросс-рантайм хелперы для тестирования. Один и тот же исходный код тестов запускается в **Vitest** (Node + Bun) и **Deno test**. Предоставляет типизированные примитивы мокирования, асинхронные хелперы, определение среды выполнения и связующий код для тестов Titan.

Проверено по исходникам в `packages/testing/src/`.

## Что внутри {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — Хелперы для промисов, таймеров и событий в тестах
- `docker/` — Хелперы для поднятия Postgres / Redis в тестах
- `helpers/` — Общие тестовые хелперы
- `performance/` — Бенчмарки и утилиты для измерения задержек
- `runtime/` — Адаптеры сред выполнения (Node/Vitest, Bun, Deno)
- `titan/` — Утилиты тестирования для Titan (Application, переопределения DI)
- `env.ts` — Хелперы тестового окружения
- `errors.ts` — Хелперы для сопоставления ошибок
- `globals.d.ts` — Глобальные определения Vitest / Jest (без импорта)
:::

## Определение среды выполнения {#runtime-detection}

```typescript
import { RUNTIME, loadRuntimeAdapter } from '@omnitron-dev/testing';

RUNTIME;                        // 'node' | 'bun' | 'deno'

const adapter = await loadRuntimeAdapter();
adapter.test('my test', () => { /* ... */ });
adapter.expect(actual).toBe(expected);
```

Один и тот же код тестов без изменений выполняется в Node + Bun (через Vitest) и в Deno (через встроенный `Deno.test`) для `describe`, `it`, `test`, `expect`, четырёх хуков и `fakeTimers` — тест публичного API пакета упадёт, если три адаптера разойдутся между собой.

**Исключение — мокирование**: в Node и Bun используется `vi`, а в Deno — `mockFn`. Если тест использует моки, эта часть не переносима в исходном виде.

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

`MockFunction<T>` сохраняет тип `T`, поэтому `mock.calls[0]` представляет собой выведенный кортеж параметров, а не `any[]`.

## Асинхронные хелперы — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

Также реэкспортируется из корня пакета.

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

Выполняет опрос, пока предикат не станет истинным, либо выбрасывает ошибку по истечении срока ожидания:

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

Ожидает сразу несколько событий на эмиттере и разрешается их полезными нагрузками в запрошенном порядке:

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` и `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy` записывает каждую полезную нагрузку для одного события и возвращает `{ events, clear }`. `EventCollector` делает то же самое для нескольких событий и добавляет проверки:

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

Регистрирует слушатели и удаляет их все одним вызовом — частая причина утечек в наборе тестов заключается в том, что кто-то забыл отписать слушатель:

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

`RetryOptions` имеет вид `{ retries?, delay?, backoff?, onRetry? }`. Значение `retries` по умолчанию равно 3, поэтому вызов с неизвестным ключом всё равно выполнится трижды и будет выглядеть рабочим — ранее на этой странице был указан параметр `{ attempts: 3 }`, который вообще не считывается.

`onRetry(error, attempt)` вызывается между попытками — именно этот хук стоит использовать, когда нестабильный тест должен сообщить, ПОЧЕМУ он повторил попытку, а не только то, что в итоге прошёл.

### `createDeferred()` / `defer()` — промис, разрешаемый извне {#createdeferred--defer--a-promise-resolved-from-outside}

Две формы одной и той же идеи; разница в том, что вы получаете в ответ:

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()` возвращает чистый объект `Deferred<T>` — `{ promise, resolve, reject }`, без класса. `createDeferred()` возвращает `DeferredPromise<T>`, добавляющий только одну деталь: геттер `isSettled`.

В этом заключается вся разница, и её стоит проговорить прямо, поскольку очевидная догадка ошибочна. Повторный вызов `resolve` игнорируется В ОБОИХ случаях — это обычная семантика Promise, а не особенность класса. Класс добавляет именно возможность УЗНАТЬ, завершился ли промис, не ожидая его завершения — это нужно в тестах, когда требуется проверить, что действие ЕЩЁ НЕ произошло.

Используйте `defer()`, если вам не нужен ответ на этот вопрос.

Оба варианта подходят, когда тест должен дождаться сигнала из колбэка, но не подходят там, где условие можно просто периодически опрашивать — для этого существует `waitFor`, который не оставляет висящий промис, если событие так и не наступит.

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

Собирает срабатывания одного события до тех пор, пока `condition(events)` не вернёт истину, после чего разрешается собранным массивом. Функция `waitForEvents` выше ждёт по одному экземпляру КАЖДОГО указанного события, а эта — столько срабатываний ОДНОГО события, сколько требует условие.

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

Детерминированно продвигайте время вперёд вместо использования задержек.

## Ошибки — `errors.ts` {#errors--errorsts}

Пакет экспортирует собственные типы ошибок, которые выбрасываются описанными выше хелперами:

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

Для проверки того, что вызов отклоняется с ошибкой, используйте `assertRejects` из `@omnitron-dev/testing/helpers`:

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), NotFoundError);
```

Она принимает строку, RegExp или конструктор ошибки.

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

const dir = await createTempDir();
afterEach(() => cleanupTempDir(dir));

const restore = suppressConsole();   // silence console.* for one test
restore();

await withFixture(myFixture, async (instance) => { /* … */ });
```

Для исчерпывающего тестирования конечных автоматов функция `verifyFiniteTraces(model, subject, bounds)` исследует ограниченные трассы действий относительно `FiniteTraceModel` (`readTraceBounds()` считывает ограничения из окружения), а `recordTraceReceipt(report)` записывает проверяемую квитанцию трассировки.

## Связующий код для Titan — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

Собирает контейнер с вашими модулями, провайдерами и моками и может создать из него `Application`:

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

`resetMocks()`, `clearMocks()` и `restore()` управляют состоянием моков между тестами; `createApplication()` возвращает запущенный экземпляр `Application`, когда тесту нужен полный жизненный цикл.

`testModule()` делает то же самое с помощью fluent-построителя:

```typescript
const mod = testModule()
  .withModule(new AppModule())
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

Более тонкая обёртка для случаев, когда вам нужен сам Application:

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

### Фикстуры {#fixtures}

`TestSchemas`, `TestConfigs`, `TestRedisConfigs`, `TestModules`, `TestData` и `TestTiming` — готовые фикстуры для типовых структур; см. `packages/testing/src/titan/test-fixtures.ts`.

### Тестирование баз данных, моки и тестовые обвязки {#database-testing-mocks-and-harnesses}

`@omnitron-dev/testing/titan` также экспортирует высокоуровневые хелперы для работы с базами данных, моки базовых сервисов, наборы для тестирования менеджера процессов и инструменты инспекции DI-контейнера:

| Область | Экспорты |
| --- | --- |
| **Тестирование баз данных** | `DatabaseTestingModule` (`forTest`, `createIsolatedModule`), `DatabaseTestingService`, `DATABASE_TESTING_SERVICE`, `createTestDatabase`, `withTestDatabase`, `createTestDatabaseConfigs`, `cleanupTestDatabaseConfigs`, `getRecommendedTestDatabase`, `isDockerAvailable` |
| **Моки сервисов** | `createMockLogger`, `createMockConfigService`, `createMockRedisManager`, `createMockRedisClient`, `createMockSchedulerService`, `createMockEventBus` |
| **Фикстуры Redis** | `createRedisTestFixture`, `cleanupRedisTestFixture`, `waitForRedis`, `createMockRedis`, `resolveTestRedisEndpoint`, `RedisPerformanceTester` |
| **Менеджер процессов** | `TestProcessManager`, `createTestProcessManager`, `MockProcessSpawner`, `AdvancedMockProcessSpawner`, `SimpleMockProcessSpawner`, `MockWorker`, `MockNetronClient`, `MockWorkerHandle` |
| **Тестовые обвязки и проверки DI** | `TestContainer`, `createTestContainer`, `createIsolatedTestContainer`, `TestHarness`, `createTestHarness`, `MockProvider`, `SpyProvider`, `StubProvider`, `assertThrows`, `expectResolution`, `expectRejection`, `expectDependency`, `expectLifecycle` |

Конкретные примеры использования `DatabaseTestingModule.forTest` и `withTestDatabase` смотрите в разделе [Паттерны интеграции](./integration.md#database-integration).

## Хелперы для Docker — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

Используйте хелперы для баз данных и Redis, когда интеграционному тесту нужен реальный сервис. Каждая фабрика возвращает `DockerContainer` с назначенными портами и методом `cleanup()`.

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

При указании `port: 'auto'` считывайте назначенный локальный порт из `container.ports.get(6379)`. Проверки готовности PostgreSQL и MySQL используют TCP, чтобы временный сокет инициализации не мог пометить базу данных как готовую. Пользовательская опция `waitFor`, в которой заданы и `port`, и `healthcheck`, дожидается выполнения обоих условий.

Выбирайте уникальные имена для параллельных тестов. Коллизия имён приводит к ошибке ещё до того, как хелпер сможет затронуть существующий контейнер. Очистка обращается к Docker ID, созданному менеджером. Вы можете подключать тесты к существующей сети по имени — сеть остаётся у своего владельца.

В репозитории Omnitron команда `pnpm test:ci` запускает выделенный проект Compose, выполняет набор тестов рабочего пространства и удаляет тестовые ресурсы этого проекта. Сбой на этапе запуска, прогона тестов или очистки возвращает ненулевой код выхода. При запуске двух наборов на одном хосте назначайте разные тестовые порты, как описано в корневом файле Compose.

`RedisTestManager` также строит многоузловые топологии — `createRedisCluster()` и `createRedisSentinel()` — а `DockerTestManager` служит низкоуровневым драйвером, который используют два других менеджера.

Для команд контейнера передавайте массив, чтобы сохранить буквальные аргументы, включая пустые строки: `command: ['redis-server', '--save', '']`. Строковая форма намеренно выполняется через `sh -c`; никогда не подставляйте в неё недоверенные значения. Запуск в Docker выполняется асинхронно, чтобы один узел не мог заблокировать проверки готовности другого узла. Если создание кластера завершается ошибкой, хелпер дожидается всех запущенных попыток создания, очищает все возвращённые узлы и удаляет собственную сеть. Ошибки запуска и очистки остаются видимыми вместе.

## Хелперы для оценки производительности — `@omnitron-dev/testing/performance` {#performance-helpers--omnitron-devtestingperformance}

```typescript
import { PerfTimer, MemoryLeakDetector } from '@omnitron-dev/testing/performance';

const timer = new PerfTimer();
timer.mark('start');
await parse(LARGE_INPUT);
timer.mark('end');

expect(timer.measure('parse', 'start', 'end')).toBeLessThan(50);
// Repeated runs: timer.getAverage('parse'), timer.getPercentile('parse', 95)
```

В данном случае полезной метрикой служит процентиль по результатам многократных прогонов: единичный замер реального времени, сравниваемый с фиксированным порогом в миллисекундах, измеряет саму машину в той же степени, что и код.

## Хелперы окружения — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

Общие конечные точки для тестового стека. Порты намеренно отличаются от стандартных, чтобы тестовый прогон не мог обратиться к собственному Redis или Postgres разработчика:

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

Каждое значение можно переопределить через соответствующую переменную окружения (`TEST_REDIS_HOST`, `TEST_REDIS_PORT`, `TEST_POSTGRES_*`).

Используйте общую переменную `TEST_POSTGRES_URL` в тестах баз данных вместо дублирования фиксированного порта. Явно заданная `TEST_POSTGRES_URL` имеет приоритет; существующая CI-переменная `TEST_DATABASE_URL` по-прежнему принимается общим резолвером. `testPostgresUrl(name)` меняет только имя базы данных, сохраняя выбранный сервер, учётные данные и параметры запроса. Интеграционные проверки PostgreSQL в Omnitron завершают CI с ошибкой, если этот тестовый сервис недоступен. Локальные прогоны отмечают затронутые наборы как пропущенные и объясняют, как запустить тестовую инфраструктуру.

Тесты рабочего пространства используют строгий режим окружения Turbo. Объявленные настройки `TEST_*`, `OMNITRON_TEST_*`, `OMNITRON_HOME` и `USE_MOCK_REDIS` передаются тестовым процессам и влияют на их ключи кэша. Параметры подключения к Docker и временные каталоги пробрасываются явно. Таким образом, пользовательский тестовый порт выбирает одну и ту же конечную точку как при прямом запуске теста пакета, так и в общей команде рабочего пространства.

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

> **Примечание для `loadRuntimeAdapter()`:** Адаптер среды выполнения Node считывает `global.describe`, `global.test`, `global.it`, `global.expect` и `global.vi`. Наборы тестов, вызывающие `loadRuntimeAdapter()`, должны включать `globals: true` в конфигурации Vitest (либо использовать явные импорты из Vitest в наборах, рассчитанных только на Node).

Когда в тестах включены глобальные переменные, объявите `"types": ["node", "vitest/globals"]` в их конфигурации TypeScript. Разрешение пакетов поддерживает как плоскую (hoisted), так и изолированную структуру зависимостей; явное включение `node_modules/vitest/globals.d.ts` предполагает лишь одну из структур. Omnitron разделяет эти параметры через `tsconfig.vitest.json`. Держите тестовый файл `tsBuildInfoFile` отдельно от кэша сборки, чтобы инкрементальные проверки не переиспользовали диагностику от другого набора файлов.

## Кросс-рантайм тестирование — Node + Bun + Deno {#cross-runtime-tests--node--bun--deno}

```typescript
// test/cross.test.ts (same file)
import { loadRuntimeAdapter } from '@omnitron-dev/testing';

const t = await loadRuntimeAdapter();

t.test('runs everywhere', () => {
  t.expect(1 + 1).toBe(2);
});
```

Запустите с помощью:

```bash
vitest run test/cross.test.ts            # Node
bun test test/cross.test.ts              # Bun
deno test test/cross.test.ts             # Deno
```

Один и тот же исходный код, три среды выполнения, идентичные проверки.

## Лучшие практики {#best-practices}

- **Используйте `createTestModule` (или `TestApplication`)** для любого теста, затрагивающего
  несколько модулей — он связывает реальный DI и корректно завершает работу через `cleanup()`.
- **Переопределяйте на границах**, а не в середине. Переопределите
  почтовый сервис (внешнюю границу), но не переопределяйте внутренний
  сервис.
- **Выбирайте подходящий хелпер базы данных:** `createTestDatabase({ forceSqlite: true })`
  или `withTestDatabase` для быстрых тестов с SQLite; `DatabaseTestingModule.forTest`
  с `TEST_POSTGRES_URL` или `DatabaseTestManager.createPostgresContainer`,
  когда поведение зависит от реальной семантики Postgres (RLS, рекомендательные блокировки, jsonb).
- **Используйте `waitForEvents` / `createEventSpy`** для проверки событий; избегайте `setTimeout`.
- **Используйте `assertRejects` (`@omnitron-dev/testing/helpers`) или `assertThrows`
  (`@omnitron-dev/testing/titan`)** вместо `try/catch + expect.fail` —
  это читаемее и собирает больше информации.

## Антипаттерны {#anti-patterns}

- **Ожидание разрешения промисов через паузу.** Используйте `flushPromises`, `waitFor` или
  `waitForCondition`.
- **Общий `Application` между тестами** без надлежащего сброса.
  Изменённое состояние DI утекает между тестами.
- **Реальная сеть в модульных тестах.** Используйте моки; реальную сеть оставьте для
  интеграционных и E2E-тестов.
- **Тесты, зависящие от порядка выполнения.** Vitest запускает тесты параллельно; тест,
  зависящий от порядка, в будущем станет нестабильным.

## Смотрите также {#see-also}

- [Обзор тестирования](./index.md) — пирамида тестирования и выбор подходящих инструментов
- [Паттерны интеграционного тестирования](./integration.md) — `createTestModule` и рецепты работы с базами данных
- [Кросс-рантайм тестирование](./cross-runtime.md) — Node + Bun + Deno
- [Тестирование React-компонентов](./react.md) — паттерны `TestNetronProvider`
- [common — хелперы промисов](../utilities/common.md#promise-helpers) — базовые блоки, на которых строится `testing`
