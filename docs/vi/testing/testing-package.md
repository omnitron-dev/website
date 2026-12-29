---
sidebar_position: 2
id: "vi/testing/testing-package"
slug: "/vi/docs/testing/testing-package"
title: "Gói @omnitron-dev/testing"
description: "Các tiện ích kiểm thử đa runtime — hàm hỗ trợ bất đồng bộ, bộ điều hợp runtime, kiểu mock."
locale: "vi"
canonicalId: "testing/testing-package"
canonicalSha256: "56cfaefa4a026bd2"
---

# @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

Các hàm hỗ trợ kiểm thử đa runtime. Cùng một mã nguồn kiểm thử có thể chạy trên
**Vitest** (Node), **`bun:test`** (`bun test` trên Bun) và **Deno test**.
Cung cấp các thành phần mock có kiểu dữ liệu, hàm hỗ trợ bất đồng bộ, cơ chế phát hiện runtime và
các thành phần kết nối kiểm thử riêng cho Titan.

Đã được kiểm chứng đối chiếu với `packages/testing/src/`.

## Thành phần bên trong {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — Hàm hỗ trợ Promise + bộ định thời + sự kiện cho kiểm thử
- `docker/` — Hàm hỗ trợ khởi chạy Postgres / Redis trong kiểm thử
- `helpers/` — Các hàm hỗ trợ kiểm thử dùng chung
- `performance/` — Tiện ích đo hiệu năng (benchmark) & độ trễ
- `runtime/` — Bộ điều hợp runtime (Node/Vitest, Bun, Deno)
- `titan/` — Tiện ích kiểm thử riêng cho Titan (Application, ghi đè DI)
- `env.ts` — Hàm hỗ trợ môi trường kiểm thử
- `errors.ts` — Hàm hỗ trợ đối khớp lỗi
- `globals.d.ts` — Khai báo toàn cục Vitest / Jest (không cần import)
:::

## Phát hiện runtime {#runtime-detection}

```typescript
import { RUNTIME, loadRuntimeAdapter } from '@omnitron-dev/testing';

RUNTIME;                        // 'node' | 'bun' | 'deno'

const adapter = await loadRuntimeAdapter();
adapter.test('my test', () => { /* ... */ });
adapter.expect(actual).toBe(expected);
```

Cùng một nhánh mã kiểm thử có thể chạy không cần chỉnh sửa trên Node (qua Vitest), Bun (qua
`bun:test`) và Deno (qua `Deno.test`) đối với `describe`, `it`, `test`,
`expect`, bốn hook vòng đời và các API mock cốt lõi của `vi` (`fn`, `spyOn`,
`isMockFunction` và các phương thức timer) — được đảm bảo bởi bài kiểm thử bề mặt bộ điều hợp
của gói trên cả ba runtime. (Các API nâng cao chỉ có ở Vitest như
mock module vẫn chỉ dành riêng cho Node/Vitest.)

**Lưu ý về fake timers:** `fakeTimers` hoạt động trên Node/Vitest và Deno
(`FakeTime`), nhưng trên **Bun**, `fakeTimers` ủy quyền cho `timerUtils` và hoạt động như
một hàm rỗng (no-op) âm thầm trong `v0.4.43` (hãy kiểm tra `supportsFakeTimers()` /
`skipIfNoFakeTimers()`). Các export ở gốc của runtime cũng bao gồm `isNode`, `isBun`,
`isDeno`, `isVitest`, `normalizeGlobalChecks`, `expectAsync`, `sleep`,
`timerUtils`, `setupFakeTimers`, `teardownFakeTimers`, `advanceTimersByTime`,
`clearAllTimers` và các subpath bộ điều hợp trực tiếp `./runtime/vitest`,
`./runtime/node`, `./runtime/bun` và `./runtime/deno`.

## Hàm mock có kiểu {#typed-mock-function}

```typescript
import type { MockFunction } from '@omnitron-dev/testing';

const fetchMock: MockFunction<typeof fetch> = vi.fn();

fetchMock.mockResolvedValue(new Response('hello'));
await someCode(fetchMock);

expect(fetchMock).toHaveBeenCalledWith('/api/foo');
expect(fetchMock.mock.calls).toHaveLength(1);
expect(fetchMock.mock.lastCall()).toEqual(['/api/foo']);
```

`MockFunction<T>` bảo toàn kiểu của `T` để `mock.calls[0]` là
tuple tham số được suy luận kiểu, chứ không phải `any[]`.

## Hàm hỗ trợ bất đồng bộ — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

Cũng được re-export từ gốc của gói.

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

Thăm dò định kỳ cho đến khi điều kiện đúng, hoặc ném lỗi khi quá hạn:

```typescript
import { waitFor } from '@omnitron-dev/testing';

await waitFor(() => queue.size === 0, {
  timeout: 5_000,
  interval: 50,
  message: 'queue did not drain',
});
```

Mặc định: timeout 5 giây, chu kỳ 50 ms, thông báo `'Condition not met'`.
`waitForCondition(fn, timeout, interval)` là cùng phép kiểm tra đó với
các tham số theo vị trí.

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

Chờ đồng thời nhiều sự kiện trên một emitter, resolve với payload của chúng
theo đúng thứ tự đã yêu cầu:

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` và `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy` ghi lại mọi payload cho một sự kiện và trả về
`{ events, clear }`. `EventCollector` làm điều tương tự cho nhiều sự kiện
và bổ sung các phương thức khẳng định (assertion):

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

Đăng ký các listener và gỡ bỏ tất cả chúng chỉ trong một lần gọi — nguyên nhân
phổ biến gây rò rỉ trong bộ test là một listener chưa được gỡ bỏ:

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

`RetryOptions` là `{ retries?, delay?, backoff?, onRetry? }`. `retries`
mặc định là 3, vì vậy một lệnh gọi truyền khóa không được nhận dạng vẫn chạy ba
lần và trông như đã hoạt động — trang này trước đây từng ghi tài liệu là
`{ attempts: 3 }`, nhưng khóa đó hoàn toàn không được đọc.

`onRetry(error, attempt)` được gọi giữa các lần thử lại, đây là hook cần dùng khi
một bài kiểm thử không ổn định cần cho biết TẠI SAO nó thử lại chứ không chỉ báo rằng nó đã pass.

### `createDeferred()` / `defer()` — promise được resolve từ bên ngoài {#createdeferred--defer--a-promise-resolved-from-outside}

Hai hình thái của cùng một ý tưởng, và điểm khác biệt nằm ở giá trị bạn nhận lại:

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()` trả về một `Deferred<T>` thuần túy — `{ promise, resolve, reject }`, không
dùng class. `createDeferred()` trả về một `DeferredPromise<T>`, bổ sung thêm một thứ:
getter `isSettled`.

Đó là toàn bộ sự khác biệt, và cần nêu rõ điều này vì
suy đoán thông thường thường sai. Một lần gọi `resolve` thứ hai đều bị bỏ qua bởi CẢ HAI — đó là
ngữ nghĩa Promise thông thường, không phải thứ mà class thêm vào. Thứ mà class thêm vào
là khả năng KIỂM TRA xem promise đã settle hay chưa mà không cần await nó,
điều mà một bài kiểm thử cần khi phải khẳng định rằng một việc gì đó CHƯA xảy ra.

Hãy dùng `defer()` trừ khi bạn cần câu trả lời cho câu hỏi đó.

Cả hai đều là lựa chọn đúng khi bài kiểm thử phải chờ một tín hiệu từ callback,
và là lựa chọn sai khi một điều kiện có thể được kiểm tra bằng cách thăm dò định kỳ —
`waitFor` sinh ra để làm việc đó và không để lại một promise treo lơ lửng nếu sự kiện
không bao giờ đến.

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

Thu thập các lần phát ra của một sự kiện cho đến khi `condition(events)` trả về true, rồi
resolve với danh sách đó. `waitForEvents` ở trên chờ một lần cho MỖI sự kiện được đặt tên;
hàm này chờ bao nhiêu lần của MỘT sự kiện tùy theo điều kiện yêu cầu.

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

Điều khiển thời gian tiến tới một cách xác định thay vì dùng sleep (`install()`,
`restore()`, `tick(ms)`, `getCurrentTime()`, `getPendingCount()`, `clearAll()`,
`reset()`; lưu ý rằng `setInterval` được mô phỏng thông qua `setTimeout` đệ quy).

## Lỗi — `errors.ts` {#errors--errorsts}

Gói này export các lớp lỗi riêng của nó:

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

`TimeoutError` được ném ra bởi các hàm hỗ trợ wait, timeout và event;
`NotFoundError` được ném ra bởi `PerfTimer.measure`; còn `RetryError` là một
lớp lỗi được export để người dùng sử dụng (`retry()` ném lại trực tiếp lỗi cuối cùng
do `fn` ném ra thay vì bọc nó trong `RetryError`).

Để khẳng định rằng một lời gọi bị reject, hãy dùng `assertRejects` từ
`@omnitron-dev/testing/helpers`:

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), NotFoundError);
```

Luôn truyền chuỗi kỳ vọng, RegExp hoặc constructor lỗi làm đối số thứ hai
(việc bỏ qua `expectedError` có một lỗi trong `v0.4.43` khiến assertion error của một promise đã resolve
bị bắt lại và nuốt mất).

## Hàm hỗ trợ dùng chung — `@omnitron-dev/testing/helpers` {#generic-helpers--omnitron-devtestinghelpers}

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

Đối với các bài kiểm thử máy trạng thái vét cạn, `verifyFiniteTraces(model, subject, bounds)`
duyệt các vết hành động có giới hạn dựa trên một `FiniteTraceModel` (`readTraceBounds()`
đọc các giới hạn môi trường) và `recordTraceReceipt(report)` ghi lại một biên nhận vết
có thể xác minh.

## Thành phần kết nối riêng cho Titan — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

Xây dựng một container với các module, provider và mock của bạn, đồng thời có thể
tạo một `Application` từ đó:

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

`TestModule` cũng cung cấp `mock()`, `stub()`,
`override(token).useValue / useClass / useFactory`, `spy()`, `get()`,
`resetMocks()`, `clearMocks()` và `restore()`.

:::warning{title="`TestModule.createApplication()` trong `v0.4.43`"}
`createApplication()` **không** khởi chạy ứng dụng, và trong `v0.4.43` nó
cố gán lại thuộc tính chỉ có getter `container` của `Application` (ném ra
`TypeError: Cannot set property container of #<Application> which has only a getter`
trong strict mode của ESM). Hãy dành `createTestModule` cho các bài kiểm thử ở cấp độ container thông qua
`mod.getContainer()`, và dùng `Application.create({ modules, providers, disableGracefulShutdown: true })`
khi bài kiểm thử cần toàn bộ vòng đời `Application`.
:::

`testModule()` cũng là cơ chế tương tự với fluent builder (`withModule`,
`withProvider`, `withMock`, `withConfig`, `withAutoMock`):

```typescript
const mod = testModule()
  .withModule(new AppModule())
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

Một lớp bọc mỏng hơn khi bạn muốn làm việc trực tiếp với Application (cũng cung cấp
`TestApplication.create(rootModule, options?)`, `has()`, `getApplication()`,
`getContainer()`, `addCleanup()`, `spyOn()` và `mock()`):

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

Lưu ý hai hạn chế trong `v0.4.43` trên `TestApplication`: `bootstrap()` truyền
`gracefulShutdown: false` (mà `Application` bỏ qua để ưu tiên
`disableGracefulShutdown` / `processHandlers`), và `override()` chạm vào một
map `container.bindings` không tồn tại (`TypeError`); thay vào đó hãy truyền các bản ghi đè qua
`Application.create({ modules, providers })`.

### Dữ liệu mẫu (Fixtures) {#fixtures}

`TestSchemas`, `TestConfigs`, `TestRedisConfigs`, `TestModules`,
`TestData` và `TestTiming` là các fixture dựng sẵn cho những cấu trúc
thường gặp — xem `packages/testing/src/titan/test-fixtures.ts`.

### Kiểm thử cơ sở dữ liệu, mock và harness {#database-testing-mocks-and-harnesses}

`@omnitron-dev/testing/titan` cũng export các hàm hỗ trợ cấp cao hơn cho cơ sở dữ liệu,
mock dịch vụ lõi, bộ công cụ process-manager và kiểm tra DI container:

| Lĩnh vực | Các export |
| --- | --- |
| **Kiểm thử cơ sở dữ liệu** | `DatabaseTestingModule` (`forTest`, `createIsolatedModule`), `DatabaseTestingService`, `DATABASE_TESTING_SERVICE`, `createTestDatabase`, `withTestDatabase`, `createTestDatabaseConfigs`, `cleanupTestDatabaseConfigs`, `getRecommendedTestDatabase`, `isDockerAvailable` |
| **Mock dịch vụ** | `createMockLogger`, `createMockConfigService`, `createMockRedisManager`, `createMockRedisClient`, `createMockSchedulerService`, `createMockEventBus` |
| **Fixture Redis** | `createRedisTestFixture`, `cleanupRedisTestFixture`, `waitForRedis`, `createMockRedis`, `resolveTestRedisEndpoint`, `RedisPerformanceTester` |
| **Trình quản lý tiến trình** | `TestProcessManager`, `createTestProcessManager`, `MockProcessSpawner`, `AdvancedMockProcessSpawner`, `SimpleMockProcessSpawner`, `MockWorker`, `MockNetronClient`, `MockWorkerHandle` |
| **Harness & assertion cho DI** | `TestContainer`, `createTestContainer`, `createIsolatedTestContainer`, `TestHarness`, `createTestHarness`, `MockProvider`, `SpyProvider`, `StubProvider`, `assertThrows`, `expectResolution`, `expectRejection`, `expectDependency`, `expectLifecycle` |
| **Tiện ích Nexus DI & container** | `createNexusTestContainer`, `createNexusTestModule`, `NexusTestModule`, `NexusTestModuleBuilder`, `MockProviderDI`, `createMockProvider`, `createAutoMockProvider`, `CallCountExpectation`, `CallArgumentsExpectation`, `NeverCalledExpectation`, `SnapshotContainer`, `IsolatedContainer`, `createTestProvider`, `createTestFactoryProvider`, `createTestClassProvider`, `createTestToken`, `verifyContainerState`, `cleanupTest`, `createTestSuite`, `registerModuleProviders`, `registerProvider`, `createSimpleTestContainer`, `resolveFromModule`, `hasProvider`, `getModuleTokens`, `MockContainer` |

:::note{title="Trùng tên với `@omnitron-dev/testing/async`"}
`@omnitron-dev/testing/titan` re-export hàm `waitFor(condition, timeout?, interval?)` của riêng Nexus
(tham số theo vị trí, ném `Error` thuần) và `createDeferred()` (trả về đối tượng thuần
`{ promise, resolve, reject }` không có `isSettled`), khác với
`waitFor` dựa trên `WaitOptions` và `createDeferred` trả về `DeferredPromise`
được export từ `@omnitron-dev/testing` và `@omnitron-dev/testing/async`.
:::

Xem [Các mẫu tích hợp](./integration.md#database-integration) để biết các ví dụ cụ thể về
`DatabaseTestingModule.forTest` và `withTestDatabase`.

## Trình trợ giúp Docker — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

Sử dụng các trình trợ giúp cơ sở dữ liệu và Redis khi một bài kiểm thử tích hợp cần dịch vụ thực. Mỗi factory trả về một `DockerContainer` kèm các cổng được cấp phát và phương thức `cleanup()`.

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

Với `port: 'auto'`, hãy đọc cổng loopback được cấp phát từ `container.ports.get(6379)`. Các probe kiểm tra trạng thái sẵn sàng của PostgreSQL và MySQL sử dụng TCP để một socket khởi tạo tạm thời không thể đánh dấu cơ sở dữ liệu là đã sẵn sàng. Một `waitFor` tùy chỉnh có chỉ định cả `port` và `healthcheck` sẽ chờ cả hai điều kiện.

Hãy chọn tên riêng biệt cho các bài kiểm thử chạy song song. Xung đột tên sẽ gây lỗi trước khi trình trợ giúp kịp chạm vào container đang tồn tại. Quá trình dọn dẹp nhắm đúng Docker ID mà trình quản lý đã tạo. Bạn có thể gắn các bài kiểm thử vào một mạng hiện có theo tên. Mạng đó vẫn thuộc về chủ sở hữu của nó.

Trong kho mã nguồn Omnitron, `pnpm test:ci` sẽ khởi chạy một dự án Compose riêng biệt, chạy bộ kiểm thử của workspace và xóa các tài nguyên kiểm thử của dự án đó. Quá trình khởi động, chạy bộ kiểm thử hoặc dọn dẹp bị lỗi sẽ trả về mã thoát khác 0. Khi chạy hai bộ kiểm thử trên cùng một máy chủ, hãy gán các cổng kiểm thử khác nhau như được mô tả trong tệp Compose gốc.

`RedisTestManager` cũng xây dựng các cấu trúc mạng nhiều node — `createRedisCluster()`, `createRedisSentinel()` và các trình trợ giúp vòng đời được quản lý `withRedis`, `withRedisCluster`, `withRedisSentinel` — trong khi `DatabaseTestManager` cung cấp thêm `createMySQLContainer`, `createMariaDBContainer`, `withPostgres` và `withMySQL`, còn `DockerTestManager` (`withContainer`, v.v.) là trình điều khiển cấp thấp hơn mà chúng dùng chung.

Đối với các lệnh của container, hãy truyền một mảng để giữ nguyên các đối số nguyên văn, bao gồm cả chuỗi rỗng: `command: ['redis-server', '--save', '']`. Một chuỗi sẽ chủ ý được chạy qua `sh -c`; không bao giờ nội suy các giá trị không đáng tin cậy vào dạng đó. Các lệnh khởi động Docker chạy bất đồng bộ để một node không thể chặn quá trình kiểm tra trạng thái sẵn sàng của node khác. Nếu quá trình tạo cụm thất bại, trình trợ giúp sẽ chờ mọi nỗ lực tạo đang chạy, dọn dẹp tất cả các node được trả về và xóa mạng do chính nó tạo. Lỗi khởi động và lỗi dọn dẹp đều được hiển thị cùng nhau.

## Trình trợ giúp hiệu năng — `@omnitron-dev/testing/performance` {#performance-helpers--omnitron-devtestingperformance}

```typescript
import { PerfTimer, MemoryLeakDetector } from '@omnitron-dev/testing/performance';

const timer = new PerfTimer();
timer.mark('start');
await parse(LARGE_INPUT);
timer.mark('end');

expect(timer.measure('parse', 'start', 'end')).toBeLessThan(50);
// Repeated runs: timer.getAverage('parse'), timer.getPercentile('parse', 95)
```

Phân vị qua nhiều lần chạy lặp lại là dạng thước đo hữu ích ở đây: một phép đo thời gian thực tế đơn lẻ so sánh với một ngưỡng mili-giây cố định sẽ đo hiệu năng của máy nhiều tương đương với mã nguồn. `MemoryLeakDetector` (`measure()`, `hasLeak(threshold?)`, `getTrend()`, `reset()`) theo dõi mức tăng trưởng heap qua các lần lặp (chạy Node với `--expose-gc` để có kết quả đo chính xác).

## Trình trợ giúp biến môi trường — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

Các endpoint dùng chung cho stack kiểm thử. Các cổng cố ý khác với cổng mặc định để một lượt chạy kiểm thử không thể kết nối nhầm vào Redis hoặc Postgres riêng của nhà phát triển:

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

Mọi giá trị đều có thể ghi đè thông qua biến môi trường tương ứng (`TEST_REDIS_HOST`, `TEST_REDIS_PORT`, `TEST_POSTGRES_HOST`, `TEST_POSTGRES_PORT`, `TEST_POSTGRES_USER`, `TEST_POSTGRES_PASSWORD`, `TEST_POSTGRES_DB` — mỗi biến cũng được export dưới dạng hằng số từ `@omnitron-dev/testing/env`).

Hãy sử dụng `TEST_POSTGRES_URL` dùng chung trong các bài kiểm thử cơ sở dữ liệu thay vì lặp lại một cổng cố định. Biến `TEST_POSTGRES_URL` được chỉ định tường minh sẽ được ưu tiên; biến CI `TEST_DATABASE_URL` hiện có vẫn được trình phân giải dùng chung chấp nhận. `testPostgresUrl(name)` chỉ thay đổi tên cơ sở dữ liệu và giữ nguyên máy chủ, thông tin xác thực và các tùy chọn truy vấn đã chọn. Các probe kiểm thử tích hợp PostgreSQL của Omnitron sẽ làm CI thất bại khi dịch vụ kiểm thử đó không khả dụng. Các lượt chạy cục bộ sẽ báo cáo các bộ kiểm thử bị ảnh hưởng là đã bỏ qua (skipped) và giải thích cách khởi động hạ tầng kiểm thử.

Các bài kiểm thử của workspace sử dụng chế độ môi trường nghiêm ngặt (strict environment mode) của Turbo. Các thiết lập `TEST_*`, `OMNITRON_TEST_*`, `OMNITRON_HOME` và `USE_MOCK_REDIS` đã khai báo sẽ được truyền tới các tiến trình kiểm thử và ảnh hưởng đến cache key của chúng. Các thiết lập kết nối Docker và thư mục tạm thời được truyền qua một cách tường minh. Do đó, một cổng kiểm thử tùy chỉnh sẽ chọn cùng một endpoint trong cả bài kiểm thử gói trực tiếp lẫn lệnh toàn workspace.

## Cấu hình Vitest cơ sở {#vitest-configuration-baseline}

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

> **Lưu ý đối với `loadRuntimeAdapter()`:** Adapter runtime của Node đọc `global.describe`, `global.test`, `global.it`, `global.expect` và `global.vi`. Các bộ kiểm thử gọi `loadRuntimeAdapter()` phải bật `globals: true` trong cấu hình Vitest của chúng (hoặc sử dụng import Vitest tường minh trong các bộ kiểm thử chỉ chạy trên Node).

Khi các bài kiểm thử bật globals, hãy khai báo `"types": ["node", "vitest/globals"]` trong cấu hình TypeScript của chúng. Cơ chế phân giải gói hỗ trợ cả bố cục dependency dạng hoisted lẫn isolated; việc include tường minh `node_modules/vitest/globals.d.ts` sẽ mặc định chỉ một bố cục. Omnitron chia sẻ các tùy chọn này thông qua `tsconfig.vitest.json`. Hãy giữ `tsBuildInfoFile` của kiểm thử tách biệt khỏi bộ nhớ đệm build để các lần kiểm tra gia tăng (incremental check) không thể dùng lại kết quả chẩn đoán từ một tập tệp khác.

## Kiểm thử đa runtime — Node + Bun + Deno {#cross-runtime-tests--node--bun--deno}

```typescript
// test/cross.test.ts (same file)
import { loadRuntimeAdapter } from '@omnitron-dev/testing';

const t = await loadRuntimeAdapter();

t.test('runs everywhere', () => {
  t.expect(1 + 1).toBe(2);
});
```

Chạy bằng lệnh:

```bash
vitest run test/cross.test.ts            # Node
bun test test/cross.test.ts              # Bun
deno test test/cross.test.ts             # Deno
```

Cùng một mã nguồn, ba runtime, các khẳng định (assertion) giống hệt nhau.

## Thực hành tốt nhất {#best-practices}

- **Sử dụng `createTestModule` (hoặc `TestApplication`)** cho bất kỳ bài kiểm thử nào chạm tới nhiều module — nó kết nối DI thực và dọn dẹp gọn gàng qua `cleanup()`.
- **Ghi đè (override) ở các ranh giới**, không ghi đè ở phần giữa. Hãy ghi đè mailer (ranh giới bên ngoài), đừng ghi đè một dịch vụ nội bộ.
- **Chọn đúng trình trợ giúp cơ sở dữ liệu:** `createTestDatabase({ forceSqlite: true })` hoặc `withTestDatabase` cho các bài kiểm thử SQLite nhanh; `DatabaseTestingModule.forTest` với `TEST_POSTGRES_URL` hoặc `DatabaseTestManager.createPostgresContainer` khi hành vi phụ thuộc vào ngữ nghĩa Postgres thực (RLS, advisory lock, jsonb).
- **`waitForEvents` / `createEventSpy`** cho các khẳng định sự kiện; tránh dùng `setTimeout`.
- **Sử dụng `assertRejects` (`@omnitron-dev/testing/helpers`) hoặc `assertThrows` (`@omnitron-dev/testing/titan`)** thay vì `try/catch + expect.fail` — dễ đọc hơn và thu thập được nhiều thông tin hơn.

## Mẫu cần tránh (Anti-patterns) {#anti-patterns}

- **Chờ bằng sleep để các promise hoàn thành.** Hãy sử dụng `flushPromises`, `waitFor` hoặc `waitForCondition`.
- **Dùng chung `Application` giữa các bài kiểm thử** mà không đặt lại đúng cách. Trạng thái DI bị biến đổi sẽ rò rỉ sang bài kiểm thử khác.
- **Sử dụng mạng thực trong unit test.** Hãy dùng mock; chỉ dành kết nối thực cho kiểm thử tích hợp / E2E.
- **Các bài kiểm thử phụ thuộc vào thứ tự chạy.** Vitest chạy song song; một bài kiểm thử phụ thuộc thứ tự sẽ dễ gây lỗi chập chờn (flake) về sau.

## Xem thêm {#see-also}

- [Tổng quan kiểm thử](./index.md) — mô hình kim tự tháp và khi nào nên dùng công cụ nào
- [Các mẫu kiểm thử tích hợp](./integration.md) — các công thức `createTestModule` và cơ sở dữ liệu
- [Kiểm thử đa runtime](./cross-runtime.md) — Node + Bun + Deno
- [Kiểm thử thành phần React](./react.md) — các mẫu `TestNetronProvider`
- [common — trình trợ giúp promise](../utilities/common.md#promise-helpers) — các khối nền tảng mà `testing` xây dựng dựa trên đó
