---
sidebar_position: 2
id: "vi/testing/testing-package"
slug: "/vi/docs/testing/testing-package"
title: "Gói @omnitron-dev/testing"
description: "Tiện ích kiểm thử đa runtime — trình trợ giúp bất đồng bộ, bộ điều hợp runtime và kiểu mock."
locale: "vi"
canonicalId: "testing/testing-package"
canonicalSha256: "708c72172b855fda"
---

# @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

Các trình trợ giúp kiểm thử đa runtime. Cùng một mã nguồn kiểm thử chạy trên
**Vitest** (Node), **`bun:test`** (`bun test` trên Bun) và **Deno test**.
Cung cấp các thành phần mock định kiểu, trình trợ giúp bất đồng bộ, phát hiện runtime và
lớp kết nối kiểm thử chuyên biệt cho Titan.

Đã kiểm chứng đối chiếu với `packages/testing/src/`.

## Thành phần bên trong {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — Trình trợ giúp Promise + bộ định thời + sự kiện cho kiểm thử
- `docker/` — Trình trợ giúp khởi chạy Postgres / Redis trong kiểm thử
- `helpers/` — Trình trợ giúp kiểm thử tổng quát
- `performance/` — Tiện ích đo hiệu năng & độ trễ
- `runtime/` — Bộ điều hợp runtime (Node/Vitest, Bun, Deno)
- `titan/` — Tiện ích kiểm thử chuyên biệt cho Titan (Application, ghi đè DI)
- `env.ts` — Trình trợ giúp môi trường kiểm thử
- `errors.ts` — Trình trợ giúp đối khớp lỗi
- `globals.d.ts` — Biến toàn cục Vitest / Jest (không cần import)
:::

## Phát hiện runtime {#runtime-detection}

```typescript
import { RUNTIME, loadRuntimeAdapter } from '@omnitron-dev/testing';

RUNTIME;                        // 'node' | 'bun' | 'deno'

const adapter = await loadRuntimeAdapter();
adapter.test('my test', () => { /* ... */ });
adapter.expect(actual).toBe(expected);
```

Cùng một nhánh mã kiểm thử chạy không thay đổi trên Node (qua Vitest), Bun (qua
`bun:test`) và Deno (qua `Deno.test`) cho `describe`, `it`, `test`,
`expect`, bốn hook và các hàm mock cốt lõi của `vi` (`fn`, `spyOn`,
`isMockFunction` và các phương thức bộ định thời) — được đảm bảo bởi bài kiểm thử bề mặt bộ điều hợp
của gói trên cả ba runtime. (Các API nâng cao chỉ có trên Vitest như
mock module vẫn mang tính đặc thù của Node/Vitest.)

**Lưu ý về bộ định thời giả (fake timers):** `fakeTimers` hoạt động trên Node/Vitest và Deno
(`FakeTime`), nhưng trên **Bun**, `fakeTimers` ủy quyền sang `timerUtils` và hoạt động như
một thao tác rỗng âm thầm (silent no-op) ở phiên bản `v0.4.47` (hãy kiểm tra bằng `supportsFakeTimers()` /
`skipIfNoFakeTimers()`). Các export ở cấp gốc runtime cũng bao gồm `isNode`, `isBun`,
`isDeno`, `isVitest`, `normalizeGlobalChecks`, `expectAsync`, `sleep`,
`timerUtils`, `setupFakeTimers`, `teardownFakeTimers`, `advanceTimersByTime`,
`clearAllTimers` cùng các đường dẫn con bộ điều hợp trực tiếp `./runtime/vitest`,
`./runtime/node`, `./runtime/bun` và `./runtime/deno`.

## Hàm mock định kiểu {#typed-mock-function}

```typescript
import { vi } from 'vitest';

const fetchMock = vi.fn<typeof fetch>();

fetchMock.mockResolvedValue(new Response('hello'));
await someCode(fetchMock);

expect(fetchMock).toHaveBeenCalledWith('/api/foo');
expect(fetchMock.mock.calls).toHaveLength(1);
expect(fetchMock.mock.calls.at(-1)).toEqual(['/api/foo']);
```

Ưu tiên dùng `mock.calls.at(-1)` để kiểm tra lần gọi cuối cùng một cách khả chuyển trên Node, Bun
và Deno. Lưu ý rằng interface `MockFunction<T>` được export định kiểu
`mock.lastCall` là một hàm (`() => Parameters<T> | undefined`, khớp với
bộ điều hợp Deno), trong khi `vi.fn()` của Vitest để lộ `mock.lastCall` dưới dạng một thuộc tính mảng
(`Parameters<T> | undefined`), vì vậy việc gán trực tiếp `vi.fn()` cho
`MockFunction<T>` hoặc gọi `mock.lastCall()` sẽ thất bại trên Vitest.

## Trình trợ giúp bất đồng bộ — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

Cũng được export lại từ gốc của gói.

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

Thăm dò liên tục cho đến khi điều kiện đúng, hoặc ném lỗi khi hết thời hạn:

```typescript
import { waitFor } from '@omnitron-dev/testing';

await waitFor(() => queue.size === 0, {
  timeout: 5_000,
  interval: 50,
  message: 'queue did not drain',
});
```

Giá trị mặc định: timeout 5 giây, khoảng lặp 50 ms, thông báo `'Condition not met'`.
`waitForCondition(fn, timeout, interval)` là cùng phép kiểm tra đó với
các tham số theo vị trí.

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

Chờ đồng thời nhiều sự kiện trên một emitter, resolve với
payload của chúng theo đúng thứ tự được yêu cầu (và dọn dẹp toàn bộ bộ định thời cũng như các listener còn lại
qua `EventListenerTracker` trong `finally` khi hết thời gian chờ hoặc đăng ký
thất bại):

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` và `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy` ghi lại mọi payload cho một sự kiện và trả về
`{ events, clear }`. `EventCollector` làm điều tương tự cho nhiều sự kiện
và bổ sung thêm các phép kiểm chứng:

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

Đăng ký các listener và gỡ bỏ toàn bộ chỉ với một lần gọi — nguyên nhân phổ biến
khiến bộ kiểm thử bị rò rỉ tài nguyên là một listener không được ai gỡ bỏ:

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

`RetryOptions` có dạng `{ retries?, delay?, backoff?, onRetry? }`. `retries`
mặc định là 3, nên một lời gọi truyền vào khóa không hợp lệ vẫn chạy ba
lần và trông như thể đã hoạt động — trang này trước đây từng ghi tài liệu là
`{ attempts: 3 }`, nhưng khóa đó hoàn toàn không được đọc.

`onRetry(error, attempt)` kích hoạt giữa các lần thử, đây là hook cần dùng khi
một bài kiểm thử không ổn định (flaky test) cần cho biết TẠI SAO nó thử lại thay vì chỉ báo đã vượt qua.

### `createDeferred()` / `defer()` — promise được resolve từ bên ngoài {#createdeferred--defer--a-promise-resolved-from-outside}

Hai dạng thức của cùng một ý tưởng, và sự khác biệt nằm ở giá trị nhận lại:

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
phỏng đoán thông thường dễ bị nhầm lẫn. Lần gọi `resolve` thứ hai bị bỏ qua bởi CẢ HAI — đó là
ngữ nghĩa thông thường của Promise, không phải thứ mà class thêm vào. Thứ mà class bổ sung
là khả năng HỎI xem promise đã hoàn tất (settled) hay chưa mà không cần await nó,
điều mà một bài kiểm thử cần khi phải khẳng định rằng một việc gì đó VẪN CHƯA xảy ra.

Hãy dùng `defer()` trừ khi bạn cần câu trả lời cho câu hỏi đó.

Cả hai đều là lựa chọn đúng khi một bài kiểm thử phải chờ thứ gì đó mà một callback
báo hiệu, và là lựa chọn sai khi một điều kiện có thể đơn giản được thăm dò —
`waitFor` sinh ra cho việc đó và không để lại một promise treo lơ lửng nếu sự kiện
không bao giờ tới.

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

Thu thập các lần phát của một sự kiện cho đến khi `condition(events)` trả về true, sau đó
resolve với danh sách đó. `waitForEvents` ở trên chờ một lần của MỖI sự kiện được đặt tên;
hàm này chờ số lần của MỘT sự kiện nhiều đến mức điều kiện yêu cầu.

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

Đẩy thời gian tiến lên một cách tất định thay vì sleep (`install()`,
`restore()`, `tick(ms)`, `getCurrentTime()`, `getPendingCount()`, `clearAll()`,
`reset()`; lưu ý rằng `setInterval` được mô phỏng thông qua `setTimeout` đệ quy).

## Lỗi — `errors.ts` {#errors--errorsts}

Gói này export các lớp lỗi riêng của mình:

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

`TimeoutError` được ném bởi các trình trợ giúp chờ, timeout và sự kiện;
`NotFoundError` được ném bởi `PerfTimer.measure`; còn `RetryError` là một
lớp lỗi được export để người dùng sử dụng (`retry()` ném lại trực tiếp lỗi cuối cùng thô
do `fn` ném ra thay vì bọc nó trong `RetryError`).

Để khẳng định rằng một lời gọi bị reject, hãy dùng `assertRejects` từ
`@omnitron-dev/testing/helpers`:

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), NotFoundError);
```

Luôn truyền chuỗi kỳ vọng, RegExp hoặc hàm khởi tạo lỗi làm tham số
thứ hai (việc bỏ qua `expectedError` gặp một lỗi ở `v0.4.47` khiến lỗi kiểm chứng của một promise đã resolve
bị bắt lại và nuốt mất).

## Trình trợ giúp tổng quát — `@omnitron-dev/testing/helpers` {#generic-helpers--omnitron-devtestinghelpers}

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
khám phá các vết hành động có giới hạn dựa trên một `FiniteTraceModel` (`readTraceBounds()`
đọc các giới hạn môi trường) và `recordTraceReceipt(report)` ghi lại một biên nhận
vết có thể kiểm chứng.

## Tích hợp chuyên biệt cho Titan — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

Xây dựng một `TestContainer` với các đối tượng `IModule` thuần của Nexus, các provider và mock để chạy unit test nhanh ở cấp độ container:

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

`TestModule` cũng cung cấp `mock()`, `stub()`,
`override(token).useValue / useClass / useFactory`, `spy()`, `get()`,
`resetMocks()`, `clearMocks()` và `restore()`.

:::warning{title="`createTestModule` và `TestModule.createApplication()` trong `v0.4.47`"}
- `createTestModule({ modules })` gọi trực tiếp `Container.loadModule`, vốn
  chỉ đọc các trường riêng `module.name` / `module.providers` / `module.imports`
  và bỏ qua metadata của decorator `@Module(...)`. Việc truyền `new AppModule()` cho
  một lớp có decorator `@Module` sẽ không đăng ký provider nào, còn việc truyền
  các bộ mô tả `DynamicModule` không có `.name` (như
  `DatabaseTestingModule.forTest(...)` hoặc `TitanDatabaseModule.forRoot(...)`)
  sẽ lỗi TypeScript và ném `Circular module dependency detected: undefined -> undefined`
  lúc chạy. Hãy nạp các lớp `@Module` và `DynamicModule` thông qua
  `Application.create({ modules: [...], processHandlers: false, disableGracefulShutdown: true })`
  (hoặc `new Application(...)` + `app.registerModule(...)` + `app.register(..., { override: true })`).
- `TestModule.createApplication()` **không** khởi động ứng dụng, và trong
  `v0.4.47` nó tìm cách gán lại thuộc tính `container` chỉ có getter của `Application`
  (`TypeError` trong ESM strict mode). Chỉ nên dùng `createTestModule` cho
  các bài kiểm thử ở cấp độ container thông qua `mod.getContainer()`.
:::

`testModule()` thực hiện chức năng tương tự với fluent builder (`withModule`,
`withProvider`, `withMock`, `withConfig`, `withAutoMock`):

```typescript
const mod = testModule()
  .withModule(UsersNexusModule)
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

Một lớp bọc mỏng hơn khi bạn muốn làm việc trực tiếp với chính Application (cũng cung cấp
`TestApplication.create(rootModule, options?)`, `has()`, `getApplication()`,
`getContainer()`, `addCleanup()`, `spyOn()` và `mock()`):

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

Lưu ý hai điểm cần thận trọng trên `TestApplication` ở `v0.4.47`: `bootstrap()` truyền
`gracefulShutdown: false` (mà `Application` bỏ qua để ưu tiên
`disableGracefulShutdown` / `processHandlers`), và `override()` truy cập vào
map `container.bindings` không tồn tại (`TypeError`); để ghi đè provider của module
một cách gọn gàng, hãy dùng `new Application({ processHandlers: false, disableGracefulShutdown: true })`
cùng với `app.registerModule(...)` và `app.register(token, def, { override: true })`
trước khi gọi `app.start()`.

### Fixtures {#fixtures}

`TestSchemas`, `TestConfigs`, `TestRedisConfigs`, `TestModules`,
`TestData` và `TestTiming` là các fixture dựng sẵn cho những cấu trúc
phổ biến — xem `packages/testing/src/titan/test-fixtures.ts`.

### Kiểm thử cơ sở dữ liệu, mock và harness {#database-testing-mocks-and-harnesses}

`@omnitron-dev/testing/titan` cũng export các helper cấp cao hơn cho cơ sở dữ liệu,
mock các dịch vụ cốt lõi, bộ công cụ trình quản lý tiến trình và kiểm tra DI container:

| Lĩnh vực | Các thành phần export |
| --- | --- |
| **Kiểm thử cơ sở dữ liệu** | `DatabaseTestingModule` (`forTest`, `createIsolatedModule`), `DatabaseTestingService`, `DATABASE_TESTING_SERVICE`, `createTestDatabase`, `withTestDatabase`, `createTestDatabaseConfigs`, `cleanupTestDatabaseConfigs`, `getRecommendedTestDatabase`, `isDockerAvailable` |
| **Mock dịch vụ** | `createMockLogger`, `createMockConfigService`, `createMockRedisManager`, `createMockRedisClient`, `createMockSchedulerService`, `createMockEventBus` |
| **Fixture Redis** | `createRedisTestFixture`, `cleanupRedisTestFixture`, `waitForRedis`, `createMockRedis`, `resolveTestRedisEndpoint`, `RedisPerformanceTester` |
| **Trình quản lý tiến trình** | `TestProcessManager`, `createTestProcessManager`, `MockProcessSpawner`, `AdvancedMockProcessSpawner`, `SimpleMockProcessSpawner`, `MockWorker`, `MockNetronClient`, `MockWorkerHandle` |
| **DI harness & assertion** | `TestContainer`, `createTestContainer`, `createIsolatedTestContainer`, `TestHarness`, `createTestHarness`, `MockProvider`, `SpyProvider`, `StubProvider`, `assertThrows`, `expectResolution`, `expectRejection`, `expectDependency`, `expectLifecycle` |
| **Tiện ích Nexus DI & container** | `createNexusTestContainer`, `createNexusTestModule`, `NexusTestModule`, `NexusTestModuleBuilder`, `MockProviderDI`, `createMockProvider`, `createAutoMockProvider`, `CallCountExpectation`, `CallArgumentsExpectation`, `NeverCalledExpectation`, `SnapshotContainer`, `IsolatedContainer`, `createTestProvider`, `createTestFactoryProvider`, `createTestClassProvider`, `createTestToken`, `verifyContainerState`, `cleanupTest`, `createTestSuite`, `registerModuleProviders`, `registerProvider`, `createSimpleTestContainer`, `resolveFromModule`, `hasProvider`, `getModuleTokens`, `MockContainer` |

:::note{title="Trùng tên với `@omnitron-dev/testing/async`"}
`@omnitron-dev/testing/titan` re-export hàm `waitFor(condition, timeout?, interval?)` của riêng Nexus
(tham số theo vị trí, ném `Error` thuần) và `createDeferred()` (đối tượng
`{ promise, resolve, reject }` thuần không có `isSettled`), khác với
`waitFor` dựa trên `WaitOptions` và `createDeferred` trả về `DeferredPromise`
được export từ `@omnitron-dev/testing` và `@omnitron-dev/testing/async`.
:::

Xem [Các mẫu tích hợp](./integration.md#database-integration) để có các ví dụ
cụ thể về `DatabaseTestingModule.forTest` và `withTestDatabase`.

## Các helper Docker — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

Hãy sử dụng các helper cơ sở dữ liệu và Redis khi bài kiểm thử tích hợp cần một dịch vụ thực. Mỗi factory trả về một `DockerContainer` kèm các cổng được gán và phương thức `cleanup()`.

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

Với `port: 'auto'`, hãy đọc cổng loopback được gán từ `container.ports.get(6379)`. Các probe kiểm tra độ sẵn sàng của PostgreSQL và MySQL sử dụng TCP để socket khởi tạo tạm thời không thể đánh dấu cơ sở dữ liệu là đã sẵn sàng. Một `waitFor` tùy chỉnh chỉ định cả `port` và `healthcheck` sẽ chờ cả hai điều kiện.

Hãy chọn tên riêng biệt cho các bài kiểm thử chạy song song. Xung đột tên sẽ báo lỗi trước khi helper có thể chạm vào container đang tồn tại. Quá trình dọn dẹp nhắm đến đúng Docker ID mà trình quản lý đã tạo. Bạn có thể gắn các bài kiểm thử vào một mạng có sẵn theo tên. Mạng đó vẫn thuộc quyền sở hữu của chủ thể tạo ra nó.

Trong kho mã Omnitron, `pnpm test:ci` khởi chạy một Compose project riêng, chạy bộ kiểm thử của workspace và xóa các tài nguyên kiểm thử của project đó. Quá trình khởi động, chạy bộ kiểm thử hoặc dọn dẹp thất bại đều trả về mã thoát khác 0. Khi chạy hai bộ kiểm thử trên cùng một máy chủ, hãy gán các cổng kiểm thử khác nhau như mô tả trong tệp Compose gốc.

`RedisTestManager` cũng xây dựng các cấu trúc liên kết đa nút —
`createRedisCluster()`, `createRedisSentinel()`, cùng các helper quản lý vòng đời
`withRedis`, `withRedisCluster`, `withRedisSentinel` — trong khi
`DatabaseTestManager` cung cấp thêm `createMySQLContainer`,
`createMariaDBContainer`, `withPostgres` và `withMySQL`, còn
`DockerTestManager` (`withContainer`, v.v.) là driver cấp thấp hơn mà chúng dùng chung.

Đối với các lệnh container, hãy truyền một mảng để giữ nguyên các đối số nguyên văn, bao gồm
cả chuỗi rỗng: `command: ['redis-server', '--save', '']`. Một chuỗi văn bản được cố ý
chạy qua `sh -c`; tuyệt đối không nội suy các giá trị không đáng tin cậy vào dạng đó. Quá trình
khởi động Docker chạy bất đồng bộ để một nút không thể chặn các bước kiểm tra độ sẵn sàng của nút khác. Nếu việc tạo cụm thất bại, helper sẽ chờ mọi lượt khởi tạo đã thực hiện,
dọn dẹp tất cả các nút trả về và xóa mạng của chính nó. Cả lỗi khởi động lẫn lỗi dọn dẹp
đều được hiển thị cùng nhau.

## Các helper hiệu năng — `@omnitron-dev/testing/performance` {#performance-helpers--omnitron-devtestingperformance}

```typescript
import { PerfTimer, MemoryLeakDetector } from '@omnitron-dev/testing/performance';

const timer = new PerfTimer();
timer.mark('start');
await parse(LARGE_INPUT);
timer.mark('end');

expect(timer.measure('parse', 'start', 'end')).toBeLessThan(50);
// Repeated runs: timer.getAverage('parse'), timer.getPercentile('parse', 95)
```

Giá trị phân vị qua nhiều lần chạy lặp lại mới là chỉ số hữu ích ở đây: một phép đo
thời gian thực đơn lẻ so sánh với ngưỡng mili-giây cố định sẽ
đo hiệu năng của máy nhiều tương đương với mã nguồn. `MemoryLeakDetector` (`measure()`,
`hasLeak(threshold?)`, `getTrend()`, `reset()`) theo dõi mức tăng trưởng heap qua các
vòng lặp (hãy chạy Node với `--expose-gc` để có số đo chính xác).

## Các helper môi trường — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

Các endpoint dùng chung cho stack kiểm thử. Các cổng được cố ý đặt khác với
giá trị mặc định để một lần chạy kiểm thử không thể kết nối nhầm vào Redis hoặc
Postgres riêng của lập trình viên:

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

Mọi giá trị đều có thể ghi đè thông qua biến môi trường tương ứng
(`TEST_REDIS_HOST`, `TEST_REDIS_PORT`, `TEST_POSTGRES_HOST`,
`TEST_POSTGRES_PORT`, `TEST_POSTGRES_USER`, `TEST_POSTGRES_PASSWORD`,
`TEST_POSTGRES_DB` — mỗi biến cũng được export dưới dạng hằng số từ
`@omnitron-dev/testing/env`).

Hãy dùng biến dùng chung `TEST_POSTGRES_URL` trong các bài kiểm thử cơ sở dữ liệu thay vì lặp lại một
cổng cố định. Biến `TEST_POSTGRES_URL` được khai báo tường minh sẽ được ưu tiên; biến CI
`TEST_DATABASE_URL` hiện có vẫn được trình phân giải dùng chung chấp nhận.
`testPostgresUrl(name)` chỉ thay đổi tên cơ sở dữ liệu và giữ nguyên máy chủ,
thông tin xác thực cũng như các tùy chọn truy vấn đã chọn. Các probe tích hợp PostgreSQL của Omnitron
sẽ đánh trượt CI khi dịch vụ kiểm thử đó không khả dụng. Các lần chạy cục bộ sẽ báo cáo các bộ
kiểm thử bị ảnh hưởng ở trạng thái bị bỏ qua và giải thích cách khởi động hạ tầng kiểm thử.

Các bài kiểm thử của workspace sử dụng chế độ môi trường nghiêm ngặt của Turbo. Các thiết lập `TEST_*`,
`OMNITRON_TEST_*`, `OMNITRON_HOME` và `USE_MOCK_REDIS` đã khai báo sẽ được truyền tới các tiến trình
kiểm thử và ảnh hưởng đến khóa cache của chúng. Các thiết lập kết nối Docker và thư mục
tạm được truyền qua một cách tường minh. Do đó, một cổng kiểm thử tùy chỉnh sẽ chọn
cùng một endpoint cả khi chạy kiểm thử trực tiếp trên gói lẫn khi chạy lệnh trên toàn workspace.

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

> **Lưu ý cho `loadRuntimeAdapter()`:** Bộ điều hợp runtime của Node đọc
> `global.describe`, `global.test`, `global.it`, `global.expect` và
> `global.vi`. Các bộ kiểm thử gọi `loadRuntimeAdapter()` phải bật
> `globals: true` trong cấu hình Vitest của chúng (hoặc sử dụng các câu lệnh import Vitest tường minh trong
> các bộ kiểm thử chỉ chạy trên Node).

Khi các bài kiểm thử bật globals, hãy khai báo `"types": ["node", "vitest/globals"]` trong
cấu hình TypeScript của chúng. Cơ chế phân giải gói hỗ trợ cả bố cục dependency dạng hoisted lẫn
isolated; việc include tường minh `node_modules/vitest/globals.d.ts`
lại giả định một bố cục cố định. Omnitron chia sẻ các tùy chọn này thông qua
`tsconfig.vitest.json`. Hãy giữ tệp `tsBuildInfoFile` của kiểm thử tách biệt khỏi cache
build để các bước kiểm tra tăng dần không thể tái sử dụng kết quả chẩn đoán từ một tập tệp khác.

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

Cùng một mã nguồn, ba runtime, các assertion giống hệt nhau.

## Thực hành tốt nhất {#best-practices}

- **Sử dụng `createTestModule` (hoặc `TestApplication`)** cho mọi bài kiểm thử đụng tới
  nhiều module — chúng kết nối DI thực và dọn dẹp gọn gàng qua `cleanup()`.
- **Ghi đè ở ranh giới**, không ghi đè ở giữa. Hãy ghi đè
  mailer (ranh giới bên ngoài), đừng ghi đè một dịch vụ nội bộ.
- **Chọn đúng helper cơ sở dữ liệu:** `createTestDatabase({ forceSqlite: true })`
  hoặc `withTestDatabase` cho các bài kiểm thử SQLite nhanh; `DatabaseTestingModule.forTest`
  với `TEST_POSTGRES_URL` hoặc `DatabaseTestManager.createPostgresContainer`
  khi hành vi phụ thuộc vào ngữ nghĩa Postgres thực (RLS, advisory lock, jsonb).
- Dùng **`waitForEvents` / `createEventSpy`** để kiểm tra sự kiện; tránh dùng `setTimeout`.
- **Sử dụng `assertRejects` (`@omnitron-dev/testing/helpers`) hoặc `assertThrows`
  (`@omnitron-dev/testing/titan`)** thay cho `try/catch + expect.fail` —
  dễ đọc hơn và thu thập được nhiều thông tin hơn.

## Các mẫu cần tránh (Anti-patterns) {#anti-patterns}

- **Dùng sleep để chờ promise hoàn thành.** Hãy sử dụng `flushPromises`, `waitFor` hoặc
  `waitForCondition`.
- **Dùng chung `Application` giữa các bài kiểm thử** mà không reset đúng cách.
  Trạng thái DI bị biến đổi sẽ rò rỉ sang nhau.
- **Sử dụng mạng thực trong unit test.** Hãy dùng mock; dành kết nối thực cho
  kiểm thử tích hợp / E2E.
- **Các bài kiểm thử phụ thuộc vào thứ tự.** Vitest chạy song song; một
  bài kiểm thử phụ thuộc thứ tự sẽ trở thành bài kiểm thử chập chờn (flaky) trong tương lai.

## Xem thêm {#see-also}

- [Tổng quan về kiểm thử](./index.md) — kim tự tháp kiểm thử + khi nào nên dùng công cụ nào
- [Các mẫu tích hợp](./integration.md) — công thức dùng `createTestModule` và cơ sở dữ liệu
- [Kiểm thử đa runtime](./cross-runtime.md) — Node + Bun + Deno
- [Kiểm thử thành phần React](./react.md) — các mẫu `TestNetronProvider`
- [common — các helper cho promise](../utilities/common.md#promise-helpers) — các khối nền tảng mà `testing` xây dựng trên đó
