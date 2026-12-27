---
sidebar_position: 2
id: "uk/testing/testing-package"
slug: "/uk/docs/testing/testing-package"
title: "Пакет @omnitron-dev/testing"
description: "Кросрантайм-утиліти для тестування — асинхронні хелпери, адаптери середовищ виконання та типізовані моки."
locale: "uk"
canonicalId: "testing/testing-package"
canonicalSha256: "bc20335163ff29cf"
---

# Пакет @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

Кросрантайм-хендлери та допоміжні утиліти для тестування. Один і той самий код тестів виконується у **Vitest** (Node + Bun) та **Deno test**. Пакет надає типізовані примітиви для моків, асинхронні хелпери, визначення середовища виконання та специфічні зв'язкові утиліти для тестів Titan.

Перевірено відповідно до `packages/testing/src/`.

## Що всередині {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — Хелпери для Promise, таймерів і подій у тестах
- `docker/` — Хелпери для запуску Postgres / Redis у тестах
- `helpers/` — Загальні тестові хелпери
- `performance/` — Утиліти для бенчмарків і вимірювання затримок
- `runtime/` — Адаптери середовища виконання (vitest / jest / bun / deno)
- `titan/` — Специфічні для Titan тестові утиліти (`Application`, перевизначення DI)
- `env.ts` — Хелпери для тестового середовища
- `errors.ts` — Хелпери для зіставлення помилок
- `globals.d.ts` — Глобальні оголошення Vitest / Jest (без імпорту)
:::

## Визначення середовища виконання {#runtime-detection}

```typescript
import { RUNTIME, loadRuntimeAdapter } from '@omnitron-dev/testing';

RUNTIME;                        // 'node' | 'bun' | 'deno'

const adapter = await loadRuntimeAdapter();
adapter.test('my test', () => { /* ... */ });
adapter.expect(actual).toBe(expected);
```

Один і той самий шлях виконання тестового коду працює без змін у Node + Bun (через Vitest) та Deno (через нативний `Deno.test`) для `describe`, `it`, `test`, `expect`, чотирьох хуків і `fakeTimers` — тест поверхневого API в пакеті впаде, якщо три адаптери розійдуться між собою.

**Мокування є винятком**: у Node та Bun це `vi`, а в Deno — `mockFn`. Якщо ваш тест використовує моки, ця частина не є переносною в такому вигляді.

## Типізована функція-мок {#typed-mock-function}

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

## Асинхронні хелпери — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

Також повторно експортуються з кореня пакета.

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

Періодично перевіряє предикат, доки він не поверне істинне значення, або викидає помилку після завершення часу очікування:

```typescript
import { waitFor } from '@omnitron-dev/testing';

await waitFor(() => queue.size === 0, {
  timeout: 5_000,
  interval: 50,
  message: 'queue did not drain',
});
```

Значення за замовчуванням: тайм-аут 5 с, інтервал 50 мс, повідомлення `'Condition not met'`. `waitForCondition(fn, timeout, interval)` виконує ту саму перевірку з позиційними аргументами.

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

Очікує одразу кілька подій на емітері та повертає Promise із їхніми корисними навантаженнями в запитаному порядку:

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` та `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy` записує кожне корисне навантаження для однієї події та повертає `{ events, clear }`. `EventCollector` робить те саме для кількох подій і додає методи перевірки:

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

Реєструє слухачів і видаляє їх усі одним викликом — типовою причиною витоків у тестовому наборі є слухач, якого ніхто не від'єднав:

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

`RetryOptions` має вигляд `{ retries?, delay?, backoff?, onRetry? }`. `retries` за замовчуванням дорівнює 3, тому виклик, який передає нерозпізнаний ключ, усе одно виконається тричі й виглядатиме так, ніби спрацював — раніше на цій сторінці було задокументовано `{ attempts: 3 }`, яке взагалі не зчитується.

`onRetry(error, attempt)` спрацьовує між спробами — це саме той хук, який варто використовувати, коли нестабільний тест має повідомити, ЧОМУ він повторив спробу, а не лише те, що він пройшов.

### `createDeferred()` / `defer()` — Promise, що вирішується ззовні {#createdeferred--defer--a-promise-resolved-from-outside}

Дві форми однієї й тієї самої ідеї, і різниця полягає в тому, що ви отримуєте у відповідь:

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()` повертає простий об'єкт `Deferred<T>` — `{ promise, resolve, reject }`, без класу. `createDeferred()` повертає `DeferredPromise<T>`, який додає одну річ: гетер `isSettled`.

У цьому полягає вся різниця, і її варто зазначити прямо, адже очевидне припущення є хибним. Повторний виклик `resolve` ігнорується ОБОМА варіантами — це звичайна семантика Promise, а не щось, що додає клас. Натомість клас додає можливість ЗАПИТАТИ, чи завершився Promise, не чекаючи на нього через `await`, що потрібно тесту, коли треба перевірити, що щось ЩЕ НЕ відбулося.

Використовуйте `defer()`, якщо вам не потрібна відповідь на це запитання.

Обидва варіанти є правильним вибором, коли тест має дочекатися сигналу від колбеку, і хибним вибором, коли умову можна просто перевіряти опитуванням — для цього існує `waitFor`, який не залишає підвішений Promise, якщо подія так і не надійде.

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

Збирає спрацювання однієї події, доки `condition(events)` не поверне `true`, а потім повертає Promise із зібраними значеннями. Описаний вище `waitForEvents` чекає по одній події КОЖНОГО з названих типів; цей же чекає стільки подій ОДНОГО типу, скільки вимагає умова.

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

Детерміновано просувають час уперед замість очікування через sleep.

## Помилки — `errors.ts` {#errors--errorsts}

Пакет експортує власні типи помилок, які викидаються наведеними вище хелперами:

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

Щоб перевірити, що виклик відхиляється з помилкою, використовуйте `assertRejects` з `@omnitron-dev/testing/helpers`:

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), NotFoundError);
```

Він приймає рядок, регулярний вираз (`RegExp`) або конструктор помилки.

## Загальні хелпери — `@omnitron-dev/testing/helpers` {#generic-helpers--omnitron-devtestinghelpers}

```typescript
import { createTempDir, cleanupTempDir, suppressConsole, withFixture } from '@omnitron-dev/testing/helpers';

const dir = await createTempDir();
afterEach(() => cleanupTempDir(dir));

const restore = suppressConsole();   // silence console.* for one test
restore();

await withFixture(myFixture, async (instance) => { /* … */ });
```

## Зв'язкові утиліти для Titan — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

Будує контейнер із вашими модулями, провайдерами та моками й може створити з нього `Application`:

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

`resetMocks()`, `clearMocks()` та `restore()` керують станом моків між тестами; `createApplication()` повертає запущений `Application`, коли тесту потрібен повний життєвий цикл.

`testModule()` — це те саме, але з fluent-білдером:

```typescript
const mod = testModule()
  .withModule(AppModule)
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

Тонша обгортка на випадок, коли вам потрібен сам `Application`:

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

### Фікстури {#fixtures}

`TestSchemas`, `TestConfigs`, `TestRedisConfigs`, `TestModules`, `TestData` та `TestTiming` — це готові фікстури для типових структур; див. `packages/testing/src/titan/test-fixtures.ts`.

## Хелпери для Docker — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

Використовуйте хелпери бази даних і Redis, коли інтеграційному тесту потрібен справжній сервіс. Кожна фабрика повертає `DockerContainer` із призначеними портами та методом `cleanup()`.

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

За значення `port: 'auto'` зчитуйте призначений порт loopback із `container.ports.get(6379)`. Перевірки готовності PostgreSQL і MySQL використовують TCP, щоб тимчасовий сокет ініціалізації не міг позначити базу даних як готову. Власна умова `waitFor`, яка задає водночас і `port`, і `healthcheck`, очікує виконання обох умов.

Обирайте унікальні імена для паралельних тестів. Колізія імен призведе до збою ще до того, як хелпер зможе торкнутися наявного контейнера. Очищення звертається до Docker ID, який створив менеджер. Ви можете приєднати тести до наявної мережі за назвою. Мережа залишається за своїм власником.

У репозиторії Omnitron команда `pnpm test:ci` запускає окремий проєкт Compose, виконує набір тестів робочого простору й видаляє тестові ресурси цього проєкту. Невдалий запуск, провал тестів або помилка очищення повертає ненульовий код виходу. Якщо на одному хості виконуються два набори тестів, призначайте різні тестові порти, як описано в кореневому файлі Compose.

`RedisTestManager` також будує багатовузлові топології — `createRedisCluster()` та `createRedisSentinel()` — а `DockerTestManager` є низькорівневим драйвером, яким користуються інші два.

Для команд контейнера передавайте масив, щоб зберегти буквальні аргументи, включно з порожніми рядками: `command: ['redis-server', '--save', '']`. Рядок навмисно виконується через `sh -c`; ніколи не інтерполюйте недовірені значення в таку форму. Запуски Docker відбуваються асинхронно, щоб один вузол не міг заблокувати перевірки готовності іншого вузла. Якщо створення кластера завершується помилкою, хелпер очікує завершення всіх розпочатих спроб створення, очищує всі повернуті вузли та видаляє власну мережу. Помилки запуску й очищення залишаються видимими одночасно.

## Хелпери продуктивності — `@omnitron-dev/testing/performance` {#performance-helpers--omnitron-devtestingperformance}

```typescript
import { PerfTimer, MemoryLeakDetector } from '@omnitron-dev/testing/performance';

const timer = new PerfTimer();
timer.mark('start');
await parse(LARGE_INPUT);
timer.mark('end');

expect(timer.measure('parse', 'start', 'end')).toBeLessThan(50);
// Repeated runs: timer.getAverage('parse'), timer.getPercentile('parse', 95)
```

Корисною формою тут є процентиль за результатами багаторазових прогонів: одиничне вимірювання реального часу (wall-clock), порівняне з фіксованою межею в мілісекундах, вимірює продуктивність машини не меншою мірою, ніж продуктивність коду.

## Хелпери змінних середовища — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

Спільні кінцеві точки для тестового стека. Порти навмисно відрізняються від стандартних, щоб тестовий запуск не міг звернутися до власного Redis або Postgres розробника:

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

Кожне значення можна перевизначити за допомогою відповідної змінної середовища (`TEST_REDIS_HOST`, `TEST_REDIS_PORT`, `TEST_POSTGRES_*`).

У тестах бази даних використовуйте спільну `TEST_POSTGRES_URL` замість повторення фіксованого порту. Явно задана `TEST_POSTGRES_URL` має вищий пріоритет; наявна CI-змінна `TEST_DATABASE_URL` і надалі приймається спільним резолвером. `testPostgresUrl(name)` змінює лише назву бази даних і зберігає вибраний сервер, облікові дані та параметри запиту. Інтеграційні перевірки PostgreSQL в Omnitron провалюють CI, якщо цей тестовий сервіс недоступний. Локальні запуски позначають відповідні набори тестів як пропущені та пояснюють, як запустити тестову інфраструктуру.

Тести робочого простору використовують строгий режим змінних середовища Turbo. Оголошені параметри `TEST_*`, `OMNITRON_TEST_*`, `OMNITRON_HOME` та `USE_MOCK_REDIS` передаються в тестові процеси й впливають на їхні ключі кешу. Параметри підключення до Docker та тимчасові каталоги передаються явно. Тому власний тестовий порт вибирає ту саму кінцеву точку як у прямому тесті пакета, так і в повній команді робочого простору.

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

Коли тести вмикають глобальні змінні, оголошуйте `"types": ["node", "vitest/globals"]` у своїй конфігурації TypeScript. Розв'язання пакетів підтримує як підняту (hoisted), так і ізольовану структуру залежностей; явне підключення `node_modules/vitest/globals.d.ts` прив'язується лише до одного варіанта структури. Omnitron ділиться цими параметрами через `tsconfig.vitest.json`. Тримайте тестовий `tsBuildInfoFile` окремо від кешу збірки, щоб інкрементальні перевірки не могли повторно використовувати діагностику з іншого набору файлів.

## Кросрантайм-тести — Node + Bun + Deno {#cross-runtime-tests--node--bun--deno}

```typescript
// test/cross.test.ts (same file)
import { loadRuntimeAdapter } from '@omnitron-dev/testing';

const t = await loadRuntimeAdapter();

t.test('runs everywhere', () => {
  t.expect(1 + 1).toBe(2);
});
```

Запускайте командами:

```bash
vitest run test/cross.test.ts            # Node
bun test test/cross.test.ts              # Bun
deno test test/cross.test.ts             # Deno
```

Один і той самий початковий код, три середовища виконання, ідентичні перевірки.

## Найкращі практики {#best-practices}

- **Використовуйте `createTestApp`** для будь-якого тесту, який зачіпає кілька модулів — він правильно керує життєвим циклом.
- **Перевизначайте на межах**, а не посередині. Перевизначайте поштовий сервіс (зовнішня межа), не перевизначайте внутрішній сервіс.
- **`database: 'memory'`** — для модульних тестів, близьких до юніт-тестів; `'rollback'` — коли поведінка залежить від реальної семантики Postgres (RLS, рекомендаційні блокування, запити jsonb).
- **`waitForEvent`** для асинхронних перевірок; уникайте `setTimeout`.
- **Використовуйте `expectThrowsAsync`** замість `try/catch + expect.fail` — це читабельніше та захоплює більше інформації.

## Антипатерни {#anti-patterns}

- **Очікування через sleep, поки вирішаться Promise.** Використовуйте `flushPromises` або `eventually`.
- **Спільний `Application` між тестами** без належного скидання. Змінений стан DI призводить до витоків.
- **Справжня мережа в юніт-тестах.** Використовуйте моки; реальну мережу залиште для інтеграційних та E2E-тестів.
- **Тести, що залежать від порядку виконання.** Vitest розпаралелює виконання; залежний від порядку тест у майбутньому стане нестабільним.

## Дивіться також {#see-also}

- [Огляд тестування](./index.md) — піраміда тестів і коли що використовувати
- [Патерни інтеграції](./integration.md) — рецепти `Application.create`
- [Кросрантайм-тестування](./cross-runtime.md) — Node + Bun + Deno
- [Тестування React-компонентів](./react.md) — патерни `TestNetronProvider`
- [common — хелпери для Promise](../utilities/common.md#promise-helpers) — будівельні блоки, на яких базується `testing`
