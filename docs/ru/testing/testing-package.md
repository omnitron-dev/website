---
sidebar_position: 2
id: "ru/testing/testing-package"
slug: "/ru/docs/testing/testing-package"
title: "Пакет @omnitron-dev/testing"
description: "Кросс-рантайм утилиты для тестирования — асинхронные хелперы, адаптеры сред выполнения, типы моков."
locale: "ru"
canonicalId: "testing/testing-package"
canonicalSha256: "bc20335163ff29cf"
---

# Пакет @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

Кросс-рантайм хелперы для тестирования. Один и тот же исходный код тестов
выполняется в **Vitest** (Node + Bun) и **Deno test**. Пакет предоставляет
типизированные примитивы для моков, асинхронные хелперы, определение среды
выполнения и связующий код для тестов Titan.

Проверено по `packages/testing/src/`.

## Что внутри {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — хелперы для работы с Promise, таймерами и событиями в тестах
- `docker/` — хелперы для запуска Postgres / Redis в тестах
- `helpers/` — общие тестовые хелперы
- `performance/` — бенчмарки и утилиты измерения задержек
- `runtime/` — адаптеры сред выполнения (vitest / jest / bun / deno)
- `titan/` — утилиты для тестирования Titan (Application, переопределения DI)
- `env.ts` — хелперы тестового окружения
- `errors.ts` — хелперы для сопоставления ошибок
- `globals.d.ts` — глобальные типы Vitest / Jest (без импорта)
:::

## Определение среды выполнения {#runtime-detection}

```typescript
import { RUNTIME, loadRuntimeAdapter } from '@omnitron-dev/testing';

RUNTIME;                        // 'node' | 'bun' | 'deno'

const adapter = await loadRuntimeAdapter();
adapter.test('my test', () => { /* ... */ });
adapter.expect(actual).toBe(expected);
```

Один и тот же путь выполнения теста без изменений работает в Node + Bun
(через Vitest) и Deno (через встроенный `Deno.test`) для `describe`, `it`,
`test`, `expect`, четырёх хуков и `fakeTimers` — поверхностный тест в пакете
упадёт, если три адаптера разойдутся между собой.

**Исключение — мокирование**: в Node и Bun используется `vi`, а в Deno —
`mockFn`. Если ваш тест использует моки, эта часть в текущем виде не
переносится между средами.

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

`MockFunction<T>` сохраняет тип `T`, поэтому `mock.calls[0]` является
выведенным кортежем параметров, а не `any[]`.

## Асинхронные хелперы — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

Также реэкспортируются из корня пакета.

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

Выполняет опрос до тех пор, пока предикат не станет истинным, либо
выбрасывает ошибку по истечении таймаута:

```typescript
import { waitFor } from '@omnitron-dev/testing';

await waitFor(() => queue.size === 0, {
  timeout: 5_000,
  interval: 50,
  message: 'queue did not drain',
});
```

Значения по умолчанию: таймаут 5 с, интервал 50 мс, сообщение
`'Condition not met'`. `waitForCondition(fn, timeout, interval)` — та же
проверка с позиционными аргументами.

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

Ожидает сразу несколько событий на эмиттере и разрешается их полезными
нагрузками в запрошенном порядке:

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` и `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy` записывает каждую полезную нагрузку для одного события и
возвращает `{ events, clear }`. `EventCollector` делает то же самое для
нескольких событий и добавляет методы проверок:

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

Регистрирует слушателей и удаляет их всех за один вызов — обычная причина
утечек в наборе тестов заключается в слушателе, которого никто не отписал:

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

`RetryOptions` имеет вид `{ retries?, delay?, backoff?, onRetry? }`. Параметр
`retries` по умолчанию равен 3, поэтому вызов с нераспознанным ключом всё
равно выполнится трижды и будет выглядеть так, будто сработал — ранее на
этой странице был задокументирован ключ `{ attempts: 3 }`, который вообще не
читается.

`onRetry(error, attempt)` вызывается между попытками — именно этот хук стоит
использовать, когда нестабильному тесту нужно сообщить, ПОЧЕМУ он повторил
попытку, а не только то, что он в итоге прошёл.

### `createDeferred()` / `defer()` — промис, разрешаемый извне {#createdeferred--defer--a-promise-resolved-from-outside}

Две формы одной и той же идеи, и разница заключается в том, что именно вы
получаете обратно:

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()` возвращает чистый `Deferred<T>` — `{ promise, resolve, reject }`,
без класса. `createDeferred()` возвращает `DeferredPromise<T>`, который
добавляет одну вещь: геттер `isSettled`.

В этом состоит вся разница, и об этом стоит сказать прямо, потому что
очевидная догадка ошибочна. Повторный вызов `resolve` игнорируется в ОБОИХ
случаях — это обычная семантика Promise, а не то, что добавляет класс. Класс
добавляет возможность СПРОСИТЬ, завершился ли промис, не дожидаясь его через
`await`, что нужно тесту, когда требуется проверить, что что-то ЕЩЁ не
произошло.

Используйте `defer()`, если вам не нужен ответ на этот вопрос.

Оба варианта подходят, когда тест должен дождаться события, о котором
сигнализирует колбэк, и оба не подходят, когда условие можно просто
периодически опрашивать — для этого существует `waitFor`, который не
оставляет висящий промис, если событие так и не наступит.

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

Собирает генерации одного события до тех пор, пока `condition(events)` не
вернёт true, после чего разрешается собранным массивом. Описанный выше
`waitForEvents` ждёт по одному событию КАЖДОГО указанного типа; этот хелпер
ждёт столько событий ОДНОГО типа, сколько требует условие.

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

Управляйте ходом времени детерминированно вместо реального ожидания.

## Ошибки — `errors.ts` {#errors--errorsts}

Пакет экспортирует собственные типы ошибок, которые выбрасывают описанные
выше хелперы:

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

Чтобы проверить, что вызов завершается отклонением промиса, используйте
`assertRejects` из `@omnitron-dev/testing/helpers`:

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), NotFoundError);
```

Функция принимает строку, регулярное выражение (`RegExp`) или конструктор
ошибки.

## Общие хелперы — `@omnitron-dev/testing/helpers` {#generic-helpers--omnitron-devtestinghelpers}

```typescript
import { createTempDir, cleanupTempDir, suppressConsole, withFixture } from '@omnitron-dev/testing/helpers';

const dir = await createTempDir();
afterEach(() => cleanupTempDir(dir));

const restore = suppressConsole();   // silence console.* for one test
restore();

await withFixture(myFixture, async (instance) => { /* … */ });
```

## Интеграция с Titan — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

Собирает контейнер с вашими модулями, провайдерами и моками и может создать
из него `Application`:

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

`resetMocks()`, `clearMocks()` и `restore()` управляют состоянием моков
между тестами; `createApplication()` возвращает запущенный экземпляр
`Application`, когда тесту нужен полный жизненный цикл.

`testModule()` делает то же самое через fluent-билдер:

```typescript
const mod = testModule()
  .withModule(AppModule)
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

`TestSchemas`, `TestConfigs`, `TestRedisConfigs`, `TestModules`, `TestData` и
`TestTiming` — это готовые фикстуры для типовых структур; см.
`packages/testing/src/titan/test-fixtures.ts`.

## Docker-хелперы — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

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

При `port: 'auto'` прочитайте назначенный loopback-порт из `container.ports.get(6379)`. Проверки готовности PostgreSQL и MySQL используют TCP, чтобы временный сокет инициализации не мог пометить базу данных как готовую. Пользовательский параметр `waitFor`, в котором указаны и `port`, и `healthcheck`, ожидает выполнения обоих условий.

Выбирайте уникальные имена для параллельных тестов. Конфликт имён приводит к ошибке ещё до того, как хелпер сможет затронуть существующий контейнер. Метод `cleanup` обращается к идентификатору Docker, созданному менеджером. Вы можете подключать тесты к существующей сети по имени. Сеть остаётся во владении своего создателя.

В репозитории Omnitron команда `pnpm test:ci` запускает выделенный проект Compose, выполняет набор тестов рабочего пространства и удаляет тестовые ресурсы этого проекта. Ошибка запуска, прохождения тестов или очистки возвращает ненулевой код завершения. При запуске двух наборов тестов на одном хосте назначьте разные тестовые порты, как описано в корневом файле Compose.

`RedisTestManager` также строит многоузловые топологии —
`createRedisCluster()` и `createRedisSentinel()` — а `DockerTestManager`
выступает низкоуровневым драйвером, который используют два других менеджера.

Для команд контейнера передавайте массив, чтобы сохранить буквальные
аргументы, включая пустые строки: `command: ['redis-server', '--save', '']`.
Строка намеренно запускается через `sh -c`; никогда не интерполируйте
недоверенные значения в такую форму. Запуск Docker выполняется асинхронно,
чтобы один узел не мог блокировать проверки готовности другого узла. Если
создание кластера завершается ошибкой, хелпер дожидается всех запущенных
операций создания, очищает все возвращённые узлы и удаляет собственную сеть.
Ошибки запуска и очистки остаются видимыми одновременно.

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

Полезной метрикой здесь является процентиль по серии повторных запусков:
одиночное измерение настенного времени, сравниваемое с жёстким порогом в
миллисекундах, тестирует саму машину не меньше, чем код.

## Хелперы окружения — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

Общие конечные точки для тестового стека. Порты намеренно отличаются от
значений по умолчанию, чтобы запуск тестов не мог обратиться к собственному
Redis или Postgres разработчика:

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

Каждое значение можно переопределить через соответствующую переменную
окружения (`TEST_REDIS_HOST`, `TEST_REDIS_PORT`, `TEST_POSTGRES_*`).

Используйте общую переменную `TEST_POSTGRES_URL` в тестах базы данных вместо
повторения фиксированного порта. Явно заданная `TEST_POSTGRES_URL` имеет
приоритет; существующая CI-переменная `TEST_DATABASE_URL` по-прежнему
принимается общим резолвером. `testPostgresUrl(name)` меняет только имя базы
данных и сохраняет выбранный сервер, учётные данные и параметры запроса.
Интеграционные проверки PostgreSQL в Omnitron завершают CI с ошибкой, если
этот тестовый сервис недоступен. Локальные запуски помечают затронутые наборы
тестов как пропущенные и объясняют, как запустить тестовую инфраструктуру.

Тесты рабочего пространства используют строгий режим окружения Turbo.
Объявленные настройки `TEST_*`, `OMNITRON_TEST_*`, `OMNITRON_HOME` и
`USE_MOCK_REDIS` передаются в тестовые процессы и влияют на их ключи кеша.
Параметры подключения к Docker и временные каталоги передаются явно. Поэтому
пользовательский тестовый порт выбирает одну и ту же конечную точку как в
прямом тесте пакета, так и в полной команде рабочего пространства.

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
    globals:       false,             // explicit imports
  },
});
```

Когда в тестах включены глобальные переменные, укажите
`"types": ["node", "vitest/globals"]` в конфигурации TypeScript. Разрешение
пакетов поддерживает как поднятую (hoisted), так и изолированную (isolated)
структуру зависимостей; явное включение `node_modules/vitest/globals.d.ts`
предполагает только одну из них. Omnitron разделяет эти параметры через
`tsconfig.vitest.json`. Держите тестовый `tsBuildInfoFile` отдельно от кеша
сборки, чтобы инкрементная проверка не могла повторно использовать
диагностику от другого набора файлов.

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

## Рекомендации {#best-practices}

- **Используйте `createTestApp`** для любого теста, который затрагивает
  несколько модулей — он корректно управляет жизненным циклом.
- **Переопределяйте на границах**, а не в середине. Переопределяйте почтовый
  клиент (внешнюю границу), не переопределяйте внутренний сервис.
- **`database: 'memory'`** — для модульных тестов ближе к unit-уровню;
  `'rollback'` — когда поведение зависит от реальной семантики Postgres
  (RLS, консультативные блокировки, jsonb-запросы).
- **`waitForEvent`** — для асинхронных проверок; избегайте `setTimeout`.
- **Используйте `expectThrowsAsync`** вместо `try/catch + expect.fail` — это
  читабельнее и захватывает больше информации.

## Антипаттерны {#anti-patterns}

- **Ожидание через sleep, пока разрешатся промисы.** Используйте
  `flushPromises` или `eventually`.
- **Общий `Application` между тестами** без надлежащего сброса. Изменённое
  состояние DI утекает между тестами.
- **Реальная сеть в модульных тестах.** Используйте моки; реальную сеть
  оставляйте для интеграционных и E2E-тестов.
- **Тесты, зависящие от порядка.** Vitest распараллеливает выполнение;
  зависящий от порядка тест — это будущая нестабильность.

## Смотрите также {#see-also}

- [Обзор тестирования](./index.md) — пирамида тестирования и выбор подхода
- [Паттерны интеграции](./integration.md) — рецепты с `Application.create`
- [Кросс-рантайм тестирование](./cross-runtime.md) — Node + Bun + Deno
- [Тестирование React-компонентов](./react.md) — паттерны `TestNetronProvider`
- [common — хелперы промисов](../utilities/common.md#promise-helpers) — базовые блоки, на которых строится `testing`
