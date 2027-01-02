---
sidebar_position: 2
id: "vi/testing/testing-package"
slug: "/vi/docs/testing/testing-package"
title: "Thư viện @omnitron-dev/testing"
description: "Các tiện ích kiểm thử đa runtime — hàm hỗ trợ bất đồng bộ, bộ điều hợp runtime và kiểu mock."
locale: "vi"
canonicalId: "testing/testing-package"
canonicalSha256: "a2eb9e139f8e3ffd"
---

# @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

Các hàm hỗ trợ kiểm thử đa runtime. Cùng một mã nguồn kiểm thử có thể chạy trên
**Vitest** (Node), **`bun:test`** (`bun test` trên Bun) và **Deno test**.
Cung cấp các thành phần cơ bản cho mock có định kiểu, hàm hỗ trợ bất đồng bộ, nhận diện runtime và
các thành phần kết nối kiểm thử chuyên biệt cho Titan.

Đã kiểm chứng dựa trên `packages/testing/src/`.

## Thành phần bên trong {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — Các hàm hỗ trợ Promise + timer + sự kiện cho kiểm thử
- `docker/` — Các hàm hỗ trợ khởi chạy Postgres / Redis trong kiểm thử
- `helpers/` — Các hàm hỗ trợ kiểm thử tổng quát
- `performance/` — Các tiện ích đo benchmark và độ trễ
- `runtime/` — Các bộ điều hợp runtime (Node/Vitest, Bun, Deno)
- `titan/` — Các tiện ích kiểm thử chuyên biệt cho Titan (Application, ghi đè DI)
- `env.ts` — Các hàm hỗ trợ biến môi trường kiểm thử
- `errors.ts` — Các hàm hỗ trợ khớp lỗi
- `globals.d.ts` — Các biến toàn cục của Vitest / Jest (không cần import)
:::

## Nhận diện runtime {#runtime-detection}

```typescript
import { RUNTIME, loadRuntimeAdapter } from '@omnitron-dev/testing';

RUNTIME;                        // 'node' | 'bun' | 'deno'

const adapter = await loadRuntimeAdapter();
adapter.test('my test', () => { /* ... */ });
adapter.expect(actual).toBe(expected);
```

Cùng một luồng mã kiểm thử chạy nguyên vẹn không cần sửa đổi trên Node (qua Vitest), Bun (qua
`bun:test`) và Deno (qua `Deno.test`) đối với `describe`, `it`, `test`,
`expect`, bốn hook vòng đời và các hàm mock `vi` cốt lõi (`fn`, `spyOn`,
`isMockFunction` và các phương thức timer) — được đảm bảo bởi bài kiểm thử bề mặt bộ điều hợp
của gói trên cả ba runtime. (Các API nâng cao chỉ có ở Vitest như
mock module vẫn mang tính đặc thù cho Node/Vitest.)

**Lưu ý về fake timer:** `adapter.fakeTimers` / `adapter.vi` hoạt động trên
Node/Vitest và Deno (`FakeTime`), nhưng trên **Bun** nó ủy quyền cho `timerUtils`
và hoạt động như một no-op im lặng trong phiên bản `v0.4.48`. Lưu ý thêm rằng `supportsFakeTimers()`
/ `skipIfNoFakeTimers()` và các hàm hỗ trợ gốc `timerUtils`, `setupFakeTimers`,
`teardownFakeTimers`, `advanceTimersByTime` và `clearAllTimers` chỉ
phát hiện/hoạt động trên Node/Vitest (trả về `false`/`true`/no-op trên cả Bun và
Deno). Các thành phần runtime được export ở cấp gốc cũng bao gồm `isNode`, `isBun`, `isDeno`,
`isVitest`, `normalizeGlobalChecks`, `expectAsync`, `sleep` và các subpath bộ điều hợp trực tiếp
`./runtime/vitest`, `./runtime/node`, `./runtime/bun` và
`./runtime/deno`.

## Hàm mock có định kiểu {#typed-mock-function}

```typescript
import { vi } from 'vitest';

const fetchMock = vi.fn<typeof fetch>();

fetchMock.mockResolvedValue(new Response('hello'));
await someCode(fetchMock);

expect(fetchMock).toHaveBeenCalledWith('/api/foo');
expect(fetchMock.mock.calls).toHaveLength(1);
expect(fetchMock.mock.calls.at(-1)).toEqual(['/api/foo']);
```

Ưu tiên dùng `mock.calls.at(-1)` để các assertion kiểm tra lần gọi cuối cùng có tính di động trên Node, Bun
và Deno. Lưu ý rằng interface `MockFunction<T>` được export định kiểu
`mock.lastCall` như một hàm (`() => Parameters<T> | undefined`, khớp với
bộ điều hợp Deno), trong khi `vi.fn()` của Vitest cung cấp `mock.lastCall` dưới dạng một thuộc tính mảng
(`Parameters<T> | undefined`), vì vậy việc gán trực tiếp `vi.fn()` cho
`MockFunction<T>` hoặc gọi `mock.lastCall()` sẽ lỗi trên Vitest.

## Hàm hỗ trợ bất đồng bộ — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

Cũng được re-export từ gốc gói.

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

Thăm dò (poll) cho đến khi điều kiện kiểm tra trả về true, hoặc ném lỗi khi hết thời hạn:

```typescript
import { waitFor } from '@omnitron-dev/testing';

await waitFor(() => queue.size === 0, {
  timeout: 5_000,
  interval: 50,
  message: 'queue did not drain',
});
```

Giá trị mặc định: timeout 5 giây, khoảng lặp 50 ms, thông báo `'Condition not met'`.
`waitForCondition(fn, timeout, interval)` thực hiện cùng một phép kiểm tra với
các tham số theo vị trí.

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

Chờ đồng thời nhiều sự kiện trên một emitter, resolve với
payload của chúng theo đúng thứ tự yêu cầu (đồng thời dọn dẹp toàn bộ timer và các listener
còn lại thông qua `EventListenerTracker` trong `finally` khi hết timeout hoặc lỗi
đăng ký):

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` và `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy` ghi lại mọi payload cho một sự kiện và trả về
`{ events, clear }`. `EventCollector` thực hiện tương tự cho nhiều sự kiện
và bổ sung thêm các hàm assertion:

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

Đăng ký các listener và gỡ bỏ toàn bộ chỉ trong một lần gọi — nguyên nhân phổ biến
khiến bộ test bị rò rỉ là do có listener không được gỡ bỏ:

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
mặc định là 3, vì vậy một lệnh gọi truyền vào key không được nhận diện vẫn chạy ba
lần và trông như hoạt động bình thường — trang này trước đây từng ghi nhận
`{ attempts: 3 }`, vốn hoàn toàn không được đọc.

`onRetry(error, attempt)` kích hoạt giữa các lần thử, đây là hook cần dùng khi
một bài test không ổn định cần cho biết TẠI SAO nó thử lại thay vì chỉ báo đã pass.

### `createDeferred()` / `defer()` — promise được resolve từ bên ngoài {#createdeferred--defer--a-promise-resolved-from-outside}

Hai hình thái của cùng một ý tưởng, và điểm khác biệt nằm ở thứ bạn nhận về:

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()` trả về một `Deferred<T>` thuần túy — `{ promise, resolve, reject }`, không có
class. `createDeferred()` trả về một `DeferredPromise<T>`, bổ sung thêm một thứ:
getter `isSettled`.

Đó là toàn bộ sự khác biệt, và cần nêu rõ điều này vì
phỏng đoán thông thường dễ bị sai. Lần gọi `resolve` thứ hai bị CẢ HAI bỏ qua — đó là
ngữ nghĩa thông thường của Promise, không phải thứ mà class thêm vào. Thứ class bổ sung
là khả năng HỎI xem promise đã settled hay chưa mà không cần await nó,
điều mà bài test cần khi phải khẳng định rằng một việc gì đó CHƯA xảy ra.

Hãy dùng `defer()` trừ khi bạn cần câu trả lời cho câu hỏi đó.

Cả hai đều là lựa chọn đúng khi bài test phải chờ một thứ gì đó được callback
báo hiệu, và là lựa chọn sai khi điều kiện có thể đơn giản được thăm dò (poll) —
`waitFor` sinh ra cho việc đó và không để lại một promise treo lơ lửng nếu sự kiện
không bao giờ xảy ra.

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

Thu thập các lần phát của một sự kiện cho đến khi `condition(events)` trả về true, sau đó
resolve với danh sách đó. `waitForEvents` ở trên chờ một lần cho MỖI sự kiện được chỉ định;
hàm này chờ số lượng lần phát của MỘT sự kiện theo yêu cầu của điều kiện.

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

Điều khiển thời gian tiến lên một cách tất định thay vì sleep (`install()`,
`restore()`, `tick(ms)`, `getCurrentTime()`, `getPendingCount()`, `clearAll()`,
`reset()`; lưu ý rằng `setInterval` được mô phỏng thông qua `setTimeout` đệ quy).

## Lỗi — `errors.ts` {#errors--errorsts}

Gói export các lớp lỗi riêng của nó:

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

`TimeoutError` được ném ra bởi các hàm hỗ trợ wait, timeout và event;
`NotFoundError` được ném ra bởi `PerfTimer.measure`; còn `RetryError` là một
lớp lỗi được export để phía sử dụng dùng (`retry()` ném lại nguyên bản lỗi cuối cùng
do `fn` ném ra thay vì bọc nó trong `RetryError`).

Để khẳng định một lệnh gọi bị reject, hãy dùng `assertRejects` từ
`@omnitron-dev/testing/helpers`:

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), Error);
```

Luôn truyền một chuỗi kỳ vọng, RegExp hoặc `ErrorConstructor` chuẩn
(`typeof Error`, ví dụ `Error`, `TypeError`) làm đối số thứ hai (việc bỏ qua
`expectedError` có một lỗi ở bản `v0.4.48` khiến lỗi assertion của một promise đã resolve
bị bắt lại và nuốt mất; đối với các lớp con `Error` tùy chỉnh có tham số hàm tạo
không chuẩn như `NotFoundError`, hãy dùng
`await expect(...).rejects.toBeInstanceOf(NotFoundError)`).

## Hàm hỗ trợ tổng quát — `@omnitron-dev/testing/helpers` {#generic-helpers--omnitron-devtestinghelpers}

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
khám phá các dấu vết hành động có giới hạn dựa trên một `FiniteTraceModel` (`readTraceBounds()`
đọc các giới hạn môi trường) và `recordTraceReceipt(report)` ghi lại một biên nhận
dấu vết có thể kiểm chứng.

## Thành phần kết nối dành riêng cho Titan — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

Xây dựng một `TestContainer` với các đối tượng Nexus `IModule` thuần túy, các provider và mock cho các bài kiểm thử đơn vị nhanh ở cấp độ container:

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
`resetMocks()`, `clearMocks()`, và `restore()`.

:::warning{title="`createTestModule` và `TestModule.createApplication()` trong `v0.4.48`"}
- `createTestModule({ modules })` gọi trực tiếp `Container.loadModule`, vốn
  chỉ đọc các trường riêng `module.name` / `module.providers` / `module.imports`
  và bỏ qua metadata của decorator `@Module(...)`. Việc truyền `new AppModule()` cho
  một class được gắn decorator `@Module` sẽ không đăng ký provider nào, và việc truyền
  các descriptor `DynamicModule` không có `.name` (như
  `DatabaseTestingModule.forTest(...)` hoặc `TitanDatabaseModule.forRoot(...)`)
  sẽ gây lỗi TypeScript và ném ngoại lệ `Circular module dependency detected: undefined -> undefined`
  lúc chạy. Hãy tải các class `@Module` và `DynamicModule` thông qua
  `Application.create({ modules: [...], processHandlers: false, disableGracefulShutdown: true })`
  (hoặc `new Application(...)` + `app.registerModule(...)` + `app.register(..., { override: true })`).
- `TestModule.createApplication()` **không** khởi động ứng dụng, và trong
  `v0.4.48` nó cố gắng gán lại thuộc tính `container` chỉ có getter của `Application`
  (gây ra `TypeError` trong ESM strict mode). Hãy dành `createTestModule` cho
  các bài kiểm thử cấp độ container thông qua `mod.getContainer()`.
:::

`testModule()` có chức năng tương tự nhưng sử dụng fluent builder (`withModule`,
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
`getContainer()`, `addCleanup()`, `spyOn()`, và `mock()`):

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

Lưu ý hai điểm cần cẩn trọng ở `v0.4.48` đối với `TestApplication`: `bootstrap()` truyền
`gracefulShutdown: false` (thứ mà `Application` bỏ qua để ưu tiên
`disableGracefulShutdown` / `processHandlers`), và `override()` truy cập vào
map `container.bindings` không tồn tại (`TypeError`); để ghi đè các module
provider một cách sạch sẽ, hãy sử dụng `new Application({ processHandlers: false, disableGracefulShutdown: true })`
cùng với `app.registerModule(...)` và `app.register(token, def, { override: true })`
trước khi gọi `app.start()`.

### Dữ liệu mẫu (Fixtures) {#fixtures}

`TestSchemas`, `TestConfigs`, `TestRedisConfigs`, `TestModules`,
`TestData` và `TestTiming` là các fixture có sẵn cho những cấu trúc
phổ biến — xem `packages/testing/src/titan/test-fixtures.ts`.

### Kiểm thử cơ sở dữ liệu, mock và harness {#database-testing-mocks-and-harnesses}

`@omnitron-dev/testing/titan` cũng export các helper cấp cao hơn cho cơ sở dữ liệu,
mock các service lõi, bộ kiểm thử trình quản lý tiến trình và kiểm tra DI container:

| Lĩnh vực | Thành phần export |
| --- | --- |
| **Kiểm thử cơ sở dữ liệu** | `DatabaseTestingModule` (`forTest`, `createIsolatedModule`), `DatabaseTestingService`, `DATABASE_TESTING_SERVICE`, `createTestDatabase`, `withTestDatabase`, `createTestDatabaseConfigs`, `cleanupTestDatabaseConfigs`, `getRecommendedTestDatabase`, `isDockerAvailable` |
| **Mock service** | `createMockLogger`, `createMockConfigService`, `createMockRedisManager`, `createMockRedisClient`, `createMockSchedulerService`, `createMockEventBus` |
| **Fixture Redis** | `createRedisTestFixture`, `cleanupRedisTestFixture`, `waitForRedis`, `createMockRedis`, `resolveTestRedisEndpoint`, `RedisPerformanceTester` |
| **Trình quản lý tiến trình** | `TestProcessManager`, `createTestProcessManager`, `MockProcessSpawner`, `AdvancedMockProcessSpawner`, `SimpleMockProcessSpawner`, `MockWorker`, `MockNetronClient`, `MockWorkerHandle` |
| **Harness & assertion cho DI** | `TestContainer`, `createTestContainer`, `createIsolatedTestContainer`, `TestHarness`, `createTestHarness`, `MockProvider`, `SpyProvider`, `StubProvider`, `assertThrows`, `expectResolution`, `expectRejection`, `expectDependency`, `expectLifecycle` |
| **Tiện ích Nexus DI & container** | `createNexusTestContainer`, `createNexusTestModule`, `NexusTestModule`, `NexusTestModuleBuilder`, `MockProviderDI`, `createMockProvider`, `createAutoMockProvider`, `CallCountExpectation`, `CallArgumentsExpectation`, `NeverCalledExpectation`, `SnapshotContainer`, `IsolatedContainer`, `createTestProvider`, `createTestFactoryProvider`, `createTestClassProvider`, `createTestToken`, `verifyContainerState`, `cleanupTest`, `createTestSuite`, `registerModuleProviders`, `registerProvider`, `createSimpleTestContainer`, `resolveFromModule`, `hasProvider`, `getModuleTokens`, `MockContainer` |

:::note{title="Trùng tên với `@omnitron-dev/testing/async`"}
`@omnitron-dev/testing/titan` export lại `waitFor(condition, timeout?, interval?)` của riêng Nexus
(tham số theo vị trí, ném ra `Error` thuần) và `createDeferred()` (đối tượng
`{ promise, resolve, reject }` thuần không có `isSettled`), khác với
`waitFor` dựa trên `WaitOptions` và `createDeferred` trả về `DeferredPromise`
được export từ `@omnitron-dev/testing` và `@omnitron-dev/testing/async`.
:::

Xem [Các mẫu tích hợp](./integration.md#database-integration) để có các ví dụ cụ thể về
`DatabaseTestingModule.forTest` và `withTestDatabase`.

## Các helper Docker — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

Sử dụng các helper cho cơ sở dữ liệu và Redis khi một bài kiểm thử tích hợp cần một service thật. Mỗi factory trả về một `DockerContainer` cùng các cổng được cấp phát và phương thức `cleanup()`.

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

Với `port: 'auto'`, hãy đọc cổng loopback được cấp từ `container.ports.get(6379)`. Các probe kiểm tra sẵn sàng của PostgreSQL và MySQL sử dụng TCP nên một socket khởi tạo tạm thời không thể đánh dấu cơ sở dữ liệu là đã sẵn sàng. Một `waitFor` tùy chỉnh chỉ định cả `port` và `healthcheck` sẽ đợi cả hai điều kiện.

Hãy chọn các tên khác biệt cho các bài kiểm thử chạy song song. Việc trùng tên sẽ thất bại trước khi helper có thể chạm vào container đang tồn tại. Quá trình dọn dẹp nhắm tới Docker ID mà manager đã tạo. Bạn có thể gắn các bài kiểm thử vào một mạng (network) có sẵn theo tên. Mạng đó vẫn thuộc quyền quản lý của chủ sở hữu ban đầu.

Trong repository Omnitron, `pnpm test:ci` khởi chạy một dự án Compose riêng biệt, chạy bộ kiểm thử của workspace và gỡ bỏ các tài nguyên kiểm thử của dự án đó. Nếu quá trình khởi động, chạy bộ kiểm thử hoặc dọn dẹp thất bại, lệnh sẽ trả về mã thoát khác 0. Khi chạy hai bộ kiểm thử trên cùng một máy chủ, hãy gán các cổng kiểm thử khác nhau như mô tả trong file Compose ở thư mục gốc.

`RedisTestManager` cũng xây dựng các topo đa node —
`createRedisCluster()`, `createRedisSentinel()`, và các helper quản lý vòng đời
`withRedis`, `withRedisCluster`, `withRedisSentinel` — trong khi
`DatabaseTestManager` còn cung cấp thêm `createMySQLContainer`,
`createMariaDBContainer`, `withPostgres`, và `withMySQL`, còn
`DockerTestManager` (`withContainer`, v.v.) là driver cấp thấp hơn mà chúng dùng chung.

Đối với lệnh của container, hãy truyền vào một mảng để giữ nguyên các đối số nguyên văn, bao gồm
cả chuỗi rỗng: `command: ['redis-server', '--save', '']`. Việc truyền một chuỗi sẽ chủ đích chạy qua `sh -c`; tuyệt đối không nội suy các giá trị không đáng tin cậy vào dạng đó. Các thao tác khởi động Docker
chạy bất đồng bộ để một node không thể làm nghẽn việc kiểm tra sẵn sàng của node khác. Nếu quá trình tạo cluster thất bại, helper sẽ đợi mọi lần thử tạo hoàn tất,
dọn dẹp toàn bộ các node đã trả về và xóa mạng do chính nó tạo. Cả lỗi khởi động lẫn lỗi dọn dẹp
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

Phân vị (percentile) qua nhiều lần chạy lặp lại là dạng thước đo hữu ích ở đây: một phép đo
thời gian thực (wall-clock) đơn lẻ so với một ngưỡng mili-giây cố định
sẽ phản ánh hiệu năng máy chạy nhiều ngang với mã nguồn. `MemoryLeakDetector` (`measure()`,
`hasLeak(threshold?)`, `getTrend()`, `reset()`) theo dõi mức tăng bộ nhớ heap qua các
vòng lặp (chạy Node với `--expose-gc` để có số liệu chính xác).

## Các helper biến môi trường (Env) — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

Các endpoint dùng chung cho stack kiểm thử. Các cổng chủ đích được đặt khác với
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

Hãy sử dụng `TEST_POSTGRES_URL` dùng chung trong các bài kiểm thử cơ sở dữ liệu thay vì lặp lại một
cổng cố định. Một `TEST_POSTGRES_URL` được chỉ định tường minh sẽ được ưu tiên; biến CI
`TEST_DATABASE_URL` hiện có vẫn được trình phân giải dùng chung chấp nhận.
`testPostgresUrl(name)` chỉ thay đổi tên cơ sở dữ liệu và giữ nguyên máy chủ,
thông tin đăng nhập và các tùy chọn truy vấn đã chọn. Các probe tích hợp PostgreSQL của Omnitron
sẽ làm CI thất bại khi service kiểm thử đó không khả dụng. Các lần chạy cục bộ sẽ báo cáo các bộ kiểm thử
bị ảnh hưởng ở trạng thái bị bỏ qua (skipped) và giải thích cách khởi động hạ tầng kiểm thử.

Các bài kiểm thử trong workspace sử dụng chế độ môi trường nghiêm ngặt (strict environment mode) của Turbo. Các thiết lập `TEST_*`,
`OMNITRON_TEST_*`, `OMNITRON_HOME` và `USE_MOCK_REDIS` đã khai báo sẽ đi tới các tiến trình
kiểm thử và ảnh hưởng đến cache key của chúng. Các thiết lập kết nối Docker và thư mục
tạm được truyền qua một cách tường minh. Do đó, một cổng kiểm thử tùy chỉnh sẽ chọn
cùng một endpoint khi chạy kiểm thử trực tiếp trong package cũng như khi chạy lệnh toàn bộ workspace.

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

> **Lưu ý cho `loadRuntimeAdapter()`:** Adapter runtime Node đọc
> `global.describe`, `global.test`, `global.it`, `global.expect` và
> `global.vi`. Các bộ kiểm thử gọi `loadRuntimeAdapter()` phải bật
> `globals: true` trong cấu hình Vitest của chúng (hoặc sử dụng import Vitest tường minh trong
> các bộ kiểm thử chỉ chạy trên Node).

Khi các bài kiểm thử bật globals, hãy khai báo `"types": ["node", "vitest/globals"]` trong
cấu hình TypeScript của chúng. Cơ chế phân giải package hỗ trợ cả bố cục phụ thuộc hoisted lẫn
isolated; việc include tường minh `node_modules/vitest/globals.d.ts`
chỉ giả định một bố cục duy nhất. Omnitron chia sẻ các tùy chọn này thông qua
`tsconfig.vitest.json`. Hãy giữ `tsBuildInfoFile` của kiểm thử tách biệt khỏi cache
build để các bước kiểm tra tăng dần không thể dùng lại kết quả chẩn đoán từ một tập file khác.

## Kiểm thử đa runtime — Node + Bun + Deno {#cross-runtime-tests--node--bun--deno}

```typescript
// test/cross.test.ts (same file)
import { loadRuntimeAdapter } from '@omnitron-dev/testing';

const t = await loadRuntimeAdapter();

t.test('runs everywhere', () => {
  t.expect(1 + 1).toBe(2);
});
```

Chạy bằng:

```bash
vitest run test/cross.test.ts            # Node
bun test test/cross.test.ts              # Bun
deno test test/cross.test.ts             # Deno
```

Cùng một mã nguồn, ba runtime, các assertion giống hệt nhau.

## Các thực hành tốt nhất {#best-practices}

- **Sử dụng `createTestModule` (hoặc `TestApplication`)** cho bất kỳ bài kiểm thử nào chạm tới
  nhiều module — nó kết nối DI thật và dọn dẹp gọn gàng thông qua `cleanup()`.
- **Ghi đè ở các ranh giới**, đừng ghi đè ở giữa. Hãy ghi đè
  mailer (ranh giới bên ngoài), đừng ghi đè một service
  nội bộ.
- **Chọn đúng helper cơ sở dữ liệu:** `createTestDatabase({ forceSqlite: true })`
  hoặc `withTestDatabase` cho các bài kiểm thử SQLite nhanh; `DatabaseTestingModule.forTest`
  với `TEST_POSTGRES_URL` hoặc `DatabaseTestManager.createPostgresContainer`
  khi hành vi phụ thuộc vào ngữ nghĩa Postgres thật (RLS, advisory lock, jsonb).
- **`waitForEvents` / `createEventSpy`** cho các assertion về sự kiện; tránh dùng `setTimeout`.
- **Sử dụng `assertRejects` (`@omnitron-dev/testing/helpers`) hoặc `assertThrows`
  (`@omnitron-dev/testing/titan`)** thay vì `try/catch + expect.fail` —
  dễ đọc hơn và thu thập được nhiều thông tin hơn.

## Các mẫu nên tránh (Anti-patterns) {#anti-patterns}

- **Dùng sleep để chờ promise hoàn thành.** Hãy sử dụng `flushPromises`, `waitFor` hoặc
  `waitForCondition`.
- **Dùng chung `Application` giữa các bài kiểm thử** mà không đặt lại đúng cách.
  Trạng thái DI bị thay đổi sẽ bị rò rỉ.
- **Dùng mạng thật trong kiểm thử đơn vị.** Hãy dùng mock; dành kết nối thật cho
  kiểm thử tích hợp / E2E.
- **Các bài kiểm thử phụ thuộc vào thứ tự chạy.** Vitest chạy song song; một
  bài kiểm thử phụ thuộc thứ tự là nguyên nhân gây chập chờn (flake) trong tương lai.

## Xem thêm {#see-also}

- [Tổng quan về kiểm thử](./index.md) — kim tự tháp kiểm thử + khi nào nên dùng công cụ nào
- [Các mẫu tích hợp](./integration.md) — `createTestModule` và các công thức cho cơ sở dữ liệu
- [Kiểm thử đa runtime](./cross-runtime.md) — Node + Bun + Deno
- [Kiểm thử component React](./react.md) — các mẫu `TestNetronProvider`
- [common — các helper cho promise](../utilities/common.md#promise-helpers) — các khối nền tảng mà `testing` xây dựng trên đó
