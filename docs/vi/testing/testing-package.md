---
sidebar_position: 2
id: "vi/testing/testing-package"
slug: "/vi/docs/testing/testing-package"
title: "Gói @omnitron-dev/testing"
description: "Các tiện ích kiểm thử đa runtime — hàm hỗ trợ bất đồng bộ, adapter cho từng runtime và các kiểu mock."
locale: "vi"
canonicalId: "testing/testing-package"
canonicalSha256: "679bcfcc3f9f0159"
---

# Gói @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

Các hàm hỗ trợ kiểm thử đa runtime. Cùng một mã nguồn kiểm thử có thể chạy trên
**Vitest** (Node), **`bun:test`** (`bun test` trên Bun) và **Deno test**.
Gói cung cấp các kiểu dữ liệu mock có định kiểu chặt chẽ, hàm hỗ trợ bất đồng bộ, cơ chế phát hiện runtime và
các thành phần kết nối kiểm thử chuyên biệt cho Titan.

Đã được kiểm chứng dựa trên `packages/testing/src/`.

## Bên trong có gì {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — Các hàm hỗ trợ Promise, bộ định thời (timer) và sự kiện cho kiểm thử
- `docker/` — Các hàm hỗ trợ khởi tạo Postgres / Redis trong kiểm thử
- `helpers/` — Các hàm hỗ trợ kiểm thử tổng quát
- `performance/` — Các tiện ích đo benchmark và độ trễ
- `runtime/` — Các adapter cho từng runtime (Node/Vitest, Bun, Deno)
- `titan/` — Các tiện ích kiểm thử chuyên biệt cho Titan (Application, ghi đè DI)
- `env.ts` — Các hàm hỗ trợ môi trường kiểm thử
- `errors.ts` — Các hàm hỗ trợ khớp lỗi
- `globals.d.ts` — Các biến toàn cục của Vitest / Jest (không cần import)
:::

## Phát hiện runtime {#runtime-detection}

```typescript
import { RUNTIME, loadRuntimeAdapter } from '@omnitron-dev/testing';

RUNTIME;                        // 'node' | 'bun' | 'deno'

const adapter = await loadRuntimeAdapter();
adapter.test('my test', () => { /* ... */ });
adapter.expect(actual).toBe(expected);
```

Cùng một luồng mã kiểm thử chạy không cần sửa đổi trên Node (qua Vitest), Bun (qua
`bun:test`) và Deno (qua `Deno.test`) đối với `describe`, `it`, `test`,
`expect`, bốn hook vòng đời và các API mock `vi` cốt lõi (`fn`, `spyOn`,
`isMockFunction` và các phương thức timer) — được đảm bảo bởi bài kiểm thử bề mặt adapter
của gói trên cả ba runtime. (Các API nâng cao chỉ có ở Vitest như
mock module vẫn mang tính đặc thù cho Node/Vitest.)

**Lưu ý về fake timers:** `fakeTimers` hoạt động trên Node/Vitest và Deno
(`FakeTime`), nhưng trên **Bun**, `fakeTimers` ủy quyền sang `timerUtils` và hoạt động như
một no-op âm thầm trong `v0.4.45` (hãy kiểm tra `supportsFakeTimers()` /
`skipIfNoFakeTimers()`). Các export từ gốc runtime cũng bao gồm `isNode`, `isBun`,
`isDeno`, `isVitest`, `normalizeGlobalChecks`, `expectAsync`, `sleep`,
`timerUtils`, `setupFakeTimers`, `teardownFakeTimers`, `advanceTimersByTime`,
`clearAllTimers` và các subpath adapter trực tiếp `./runtime/vitest`,
`./runtime/node`, `./runtime/bun` và `./runtime/deno`.

## Hàm mock có định kiểu {#typed-mock-function}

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

Cũng được re-export từ gốc gói.

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

Thăm dò (poll) cho đến khi điều kiện đúng, hoặc ném lỗi khi quá hạn:

```typescript
import { waitFor } from '@omnitron-dev/testing';

await waitFor(() => queue.size === 0, {
  timeout: 5_000,
  interval: 50,
  message: 'queue did not drain',
});
```

Giá trị mặc định: timeout 5 giây, khoảng lặp (interval) 50 ms, thông báo `'Condition not met'`.
`waitForCondition(fn, timeout, interval)` thực hiện cùng phép kiểm tra nhưng nhận
các tham số theo vị trí.

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

Chờ đồng thời nhiều sự kiện trên một emitter, trả về (resolve) các
payload theo đúng thứ tự yêu cầu (và dọn dẹp toàn bộ timer cùng các
listener còn lại thông qua `EventListenerTracker` trong `finally` khi hết thời gian chờ hoặc đăng ký
thất bại):

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` và `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy` ghi lại mọi payload cho một sự kiện và trả về
`{ events, clear }`. `EventCollector` làm điều tương tự cho nhiều sự kiện
và bổ sung các hàm kiểm chứng (assertion):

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
nhất khiến bộ kiểm thử bị rò rỉ là một listener không được ai gỡ bỏ:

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
mặc định là 3, vì vậy một lời gọi truyền khóa không được nhận dạng vẫn sẽ chạy ba
lần và trông như thể đã hoạt động — trang này trước đây từng ghi tài liệu là
`{ attempts: 3 }`, nhưng khóa đó hoàn toàn không được đọc.

`onRetry(error, attempt)` kích hoạt giữa các lần thử, đây là hook nên dùng khi
một bài kiểm thử không ổn định cần cho biết TẠI SAO nó thử lại thay vì chỉ báo là đã đạt.

### `createDeferred()` / `defer()` — Promise được giải quyết từ bên ngoài {#createdeferred--defer--a-promise-resolved-from-outside}

Hai hình thức của cùng một ý tưởng, và điểm khác biệt nằm ở thứ bạn nhận về:

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()` trả về một `Deferred<T>` thuần túy — `{ promise, resolve, reject }`, không dùng
class. `createDeferred()` trả về một `DeferredPromise<T>`, bổ sung thêm một thứ:
getter `isSettled`.

Đó là toàn bộ sự khác biệt, và điều này cần được nêu rõ ràng vì
suy đoán thông thường thường bị sai. Một lần gọi `resolve` thứ hai đều bị CẢ HAI bỏ qua — đó là
ngữ nghĩa thông thường của Promise, không phải tính năng do class thêm vào. Thứ mà class bổ sung
là khả năng HỎI xem promise đã settled hay chưa mà không cần `await` nó,
điều mà bài kiểm thử cần khi phải khẳng định rằng một việc gì đó VẪN CHƯA xảy ra.

Hãy dùng `defer()` trừ khi bạn cần trả lời câu hỏi đó.

Cả hai đều là lựa chọn đúng khi bài kiểm thử phải chờ một thứ được callback
báo hiệu, và là lựa chọn sai khi điều kiện có thể được thăm dò đơn giản —
`waitFor` sinh ra để làm việc đó và không để lại một promise treo lơ lửng nếu sự kiện
không bao giờ đến.

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

Thu thập các lần phát của một sự kiện cho đến khi `condition(events)` trả về `true`, sau đó
resolve với danh sách đó. `waitForEvents` ở trên chờ một lần cho MỖI sự kiện được đặt tên;
hàm này chờ số lượng lần phát của MỘT sự kiện theo đúng yêu cầu của điều kiện.

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

Điều khiển thời gian tiến về phía trước một cách tất định thay vì dùng sleep (`install()`,
`restore()`, `tick(ms)`, `getCurrentTime()`, `getPendingCount()`, `clearAll()`,
`reset()`; lưu ý rằng `setInterval` được giả lập thông qua `setTimeout` đệ quy).

## Lỗi — `errors.ts` {#errors--errorsts}

Gói export các lớp lỗi riêng của mình:

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

`TimeoutError` được ném ra bởi các hàm hỗ trợ wait, timeout và event;
`NotFoundError` được ném ra bởi `PerfTimer.measure`; còn `RetryError` là một
lớp lỗi được export cho người dùng cuối sử dụng (`retry()` ném lại trực tiếp lỗi gốc cuối cùng
do `fn` ném ra thay vì bọc nó trong `RetryError`).

Để khẳng định một lời gọi bị reject, hãy dùng `assertRejects` từ
`@omnitron-dev/testing/helpers`:

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), NotFoundError);
```

Luôn truyền chuỗi, RegExp hoặc constructor lỗi kỳ vọng làm đối số thứ hai
(việc bỏ qua `expectedError` gặp một lỗi ở phiên bản `v0.4.45` khiến lỗi assertion của một promise đã resolve
bị bắt lại và nuốt mất).

## Các hàm hỗ trợ tổng quát — `@omnitron-dev/testing/helpers` {#generic-helpers--omnitron-devtestinghelpers}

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

Đối với các bài kiểm thử máy trạng thái (state-machine) vét cạn, `verifyFiniteTraces(model, subject, bounds)`
duyệt các vết hành động có giới hạn đối chiếu với một `FiniteTraceModel` (`readTraceBounds()`
đọc các giới hạn từ môi trường) và `recordTraceReceipt(report)` ghi lại một biên nhận
vết có thể kiểm chứng.

## Thành phần kết nối chuyên biệt cho Titan — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

Xây dựng một container cùng các module, provider và mock của bạn, đồng thời có thể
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

:::warning{title="`TestModule.createApplication()` trong `v0.4.45`"}
`createApplication()` **không** khởi chạy ứng dụng, và trong `v0.4.45` nó
cố gắng gán lại thuộc tính `container` vốn chỉ có getter của `Application` (ném ra
`TypeError: Cannot set property container of #<Application> which has only a getter`
trong ESM strict mode). Hãy dành `createTestModule` cho các bài kiểm thử cấp container thông qua
`mod.getContainer()`, và sử dụng `Application.create({ modules, providers, disableGracefulShutdown: true })`
khi bài kiểm thử cần toàn bộ vòng đời của `Application`.
:::

`testModule()` cũng là công cụ tương tự nhưng sử dụng fluent builder (`withModule`,
`withProvider`, `withMock`, `withConfig`, `withAutoMock`):

```typescript
const mod = testModule()
  .withModule(new AppModule())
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

Lưu ý hai điểm cần cẩn trọng ở `v0.4.45` đối với `TestApplication`: `bootstrap()` truyền
`gracefulShutdown: false` (mà `Application` bỏ qua để ưu tiên
`disableGracefulShutdown` / `processHandlers`), và `override()` chạm vào một
map `container.bindings` không tồn tại (`TypeError`); thay vào đó hãy truyền các ghi đè thông qua
`Application.create({ modules, providers })`.

### Dữ liệu mẫu (Fixtures) {#fixtures}

`TestSchemas`, `TestConfigs`, `TestRedisConfigs`, `TestModules`,
`TestData` và `TestTiming` là các fixture dựng sẵn cho các cấu trúc
phổ biến — xem `packages/testing/src/titan/test-fixtures.ts`.

### Kiểm thử cơ sở dữ liệu, mock và harness {#database-testing-mocks-and-harnesses}

`@omnitron-dev/testing/titan` cũng export các hàm hỗ trợ cấp cao hơn cho cơ sở dữ liệu,
mock các dịch vụ cốt lõi, bộ kiểm thử trình quản lý tiến trình và kiểm tra DI container:

| Lĩnh vực | Các thành phần export |
| --- | --- |
| **Kiểm thử cơ sở dữ liệu** | `DatabaseTestingModule` (`forTest`, `createIsolatedModule`), `DatabaseTestingService`, `DATABASE_TESTING_SERVICE`, `createTestDatabase`, `withTestDatabase`, `createTestDatabaseConfigs`, `cleanupTestDatabaseConfigs`, `getRecommendedTestDatabase`, `isDockerAvailable` |
| **Mock dịch vụ** | `createMockLogger`, `createMockConfigService`, `createMockRedisManager`, `createMockRedisClient`, `createMockSchedulerService`, `createMockEventBus` |
| **Fixture cho Redis** | `createRedisTestFixture`, `cleanupRedisTestFixture`, `waitForRedis`, `createMockRedis`, `resolveTestRedisEndpoint`, `RedisPerformanceTester` |
| **Trình quản lý tiến trình** | `TestProcessManager`, `createTestProcessManager`, `MockProcessSpawner`, `AdvancedMockProcessSpawner`, `SimpleMockProcessSpawner`, `MockWorker`, `MockNetronClient`, `MockWorkerHandle` |
| **DI harness & assertion** | `TestContainer`, `createTestContainer`, `createIsolatedTestContainer`, `TestHarness`, `createTestHarness`, `MockProvider`, `SpyProvider`, `StubProvider`, `assertThrows`, `expectResolution`, `expectRejection`, `expectDependency`, `expectLifecycle` |
| **Tiện ích Nexus DI & container** | `createNexusTestContainer`, `createNexusTestModule`, `NexusTestModule`, `NexusTestModuleBuilder`, `MockProviderDI`, `createMockProvider`, `createAutoMockProvider`, `CallCountExpectation`, `CallArgumentsExpectation`, `NeverCalledExpectation`, `SnapshotContainer`, `IsolatedContainer`, `createTestProvider`, `createTestFactoryProvider`, `createTestClassProvider`, `createTestToken`, `verifyContainerState`, `cleanupTest`, `createTestSuite`, `registerModuleProviders`, `registerProvider`, `createSimpleTestContainer`, `resolveFromModule`, `hasProvider`, `getModuleTokens`, `MockContainer` |

:::note{title="Xung đột tên với `@omnitron-dev/testing/async`"}
`@omnitron-dev/testing/titan` re-export `waitFor(condition, timeout?, interval?)` của riêng Nexus
(tham số theo vị trí, ném `Error` thuần túy) và `createDeferred()` (trả về đối tượng thuần
`{ promise, resolve, reject }` không có `isSettled`), khác với
`waitFor` dựa trên `WaitOptions` và `createDeferred` trả về `DeferredPromise`
được export từ `@omnitron-dev/testing` và `@omnitron-dev/testing/async`.
:::

Xem [Các mẫu tích hợp](./integration.md#database-integration) để xem các ví dụ cụ thể về
`DatabaseTestingModule.forTest` và `withTestDatabase`.

## Trình trợ giúp Docker — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

Sử dụng các trình trợ giúp cơ sở dữ liệu và Redis khi một bài kiểm thử tích hợp cần một dịch vụ thực. Mỗi factory trả về một `DockerContainer` với các cổng đã được gán và một phương thức `cleanup()`.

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

Với `port: 'auto'`, đọc cổng loopback được gán từ `container.ports.get(6379)`. Các đầu dò kiểm tra trạng thái sẵn sàng của PostgreSQL và MySQL sử dụng TCP để một socket khởi tạo tạm thời không thể đánh dấu cơ sở dữ liệu là sẵn sàng. Một cấu hình `waitFor` tùy chỉnh chỉ định cả `port` và `healthcheck` sẽ chờ cả hai điều kiện.

Chọn các tên riêng biệt cho những bài kiểm thử chạy song song. Xung đột tên sẽ gây lỗi trước khi trình trợ giúp có thể chạm tới container đang tồn tại. Quá trình dọn dẹp nhắm đúng Docker ID mà trình quản lý đã tạo. Bạn có thể gắn các bài kiểm thử vào một mạng có sẵn theo tên. Mạng đó vẫn thuộc về chủ sở hữu của nó.

Trong kho mã nguồn Omnitron, `pnpm test:ci` khởi động một dự án Compose riêng biệt, chạy bộ kiểm thử của workspace và xóa các tài nguyên kiểm thử của dự án đó. Việc khởi động, chạy bộ kiểm thử hoặc dọn dẹp thất bại đều trả về mã thoát khác 0. Khi chạy hai bộ kiểm thử trên cùng một máy chủ, hãy gán các cổng kiểm thử khác nhau như được mô tả trong tệp Compose gốc.

`RedisTestManager` cũng xây dựng các cấu trúc mạng nhiều node —
`createRedisCluster()`, `createRedisSentinel()`, và các trình trợ giúp quản lý vòng đời
`withRedis`, `withRedisCluster`, `withRedisSentinel` — trong khi
`DatabaseTestManager` cung cấp thêm `createMySQLContainer`,
`createMariaDBContainer`, `withPostgres` và `withMySQL`, còn
`DockerTestManager` (`withContainer`, v.v.) là trình điều khiển cấp thấp hơn mà chúng dùng chung.

Đối với các lệnh container, hãy truyền một mảng để giữ nguyên các tham số nguyên văn,
bao gồm cả chuỗi rỗng: `command: ['redis-server', '--save', '']`. Một chuỗi văn bản sẽ chủ đích
được chạy qua `sh -c`; tuyệt đối không nội suy các giá trị không đáng tin cậy vào dạng đó. Các lệnh khởi động
Docker chạy bất đồng bộ để một node không thể chặn các bước kiểm tra trạng thái sẵn sàng của node khác.
Nếu quá trình tạo cluster thất bại, trình trợ giúp sẽ chờ tất cả các lượt tạo đã thử,
dọn dẹp toàn bộ các node đã trả về và xóa mạng của chính nó. Các lỗi khởi động và dọn dẹp
đều được hiển thị cùng nhau.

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

Phân vị trên nhiều lần chạy lặp lại mới là chỉ số hữu ích ở đây: một phép đo
thời gian thực đơn lẻ so sánh với ngưỡng mili-giây cố định
phản ánh năng lực máy nhiều ngang với chất lượng mã nguồn. `MemoryLeakDetector` (`measure()`,
`hasLeak(threshold?)`, `getTrend()`, `reset()`) theo dõi mức tăng trưởng heap qua
các vòng lặp (chạy Node với `--expose-gc` để có số liệu chính xác).

## Trình trợ giúp biến môi trường — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

Các endpoint dùng chung cho stack kiểm thử. Các cổng được chọn khác với
giá trị mặc định một cách có chủ đích để một lượt chạy kiểm thử không thể kết nối nhầm vào Redis hoặc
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
cổng cố định. Một `TEST_POSTGRES_URL` tường minh sẽ được ưu tiên; biến CI
`TEST_DATABASE_URL` hiện có vẫn được trình phân giải dùng chung chấp nhận.
`testPostgresUrl(name)` chỉ thay đổi tên cơ sở dữ liệu và giữ nguyên máy chủ,
thông tin xác thực và các tùy chọn truy vấn đã chọn. Các đầu dò tích hợp PostgreSQL của Omnitron
sẽ đánh trượt CI khi dịch vụ kiểm thử đó không khả dụng. Các lượt chạy cục bộ sẽ báo cáo các bộ kiểm thử bị ảnh hưởng
ở trạng thái bị bỏ qua (skipped) và giải thích cách khởi động hạ tầng kiểm thử.

Các bài kiểm thử trong workspace sử dụng chế độ biến môi trường nghiêm ngặt của Turbo. Các thiết lập đã khai báo `TEST_*`,
`OMNITRON_TEST_*`, `OMNITRON_HOME` và `USE_MOCK_REDIS` sẽ truyền tới các tiến trình
kiểm thử và ảnh hưởng đến khóa cache của chúng. Các thiết lập kết nối Docker và thư mục tạm
được truyền qua một cách tường minh. Do đó, một cổng kiểm thử tùy chỉnh sẽ chọn
cùng một endpoint dù chạy kiểm thử trực tiếp trên gói hay chạy lệnh cho toàn bộ workspace.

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

> **Lưu ý đối với `loadRuntimeAdapter()`:** Bộ điều hợp runtime của Node đọc
> `global.describe`, `global.test`, `global.it`, `global.expect` và
> `global.vi`. Các bộ kiểm thử gọi `loadRuntimeAdapter()` phải bật
> `globals: true` trong cấu hình Vitest của chúng (hoặc sử dụng các lệnh import Vitest tường minh trong
> các bộ kiểm thử chỉ chạy trên Node).

Khi các bài kiểm thử bật globals, hãy khai báo `"types": ["node", "vitest/globals"]` trong
cấu hình TypeScript của chúng. Cơ chế phân giải gói hỗ trợ cả bố cục phụ thuộc dạng hoisted và
isolated; việc include tường minh `node_modules/vitest/globals.d.ts`
sẽ giả định cố định một bố cục. Omnitron dùng chung các tùy chọn này thông qua
`tsconfig.vitest.json`. Hãy giữ `tsBuildInfoFile` của kiểm thử tách biệt khỏi cache biên dịch
để các lượt kiểm tra tăng dần không thể tái sử dụng kết quả chẩn đoán từ một tập tệp khác.

## Kiểm thử đa runtime — Node + Bun + Deno {#cross-runtime-tests--node--bun--deno}

```typescript
// test/cross.test.ts (same file)
import { loadRuntimeAdapter } from '@omnitron-dev/testing';

const t = await loadRuntimeAdapter();

t.test('runs everywhere', () => {
  t.expect(1 + 1).toBe(2);
});
```

Chạy với:

```bash
vitest run test/cross.test.ts            # Node
bun test test/cross.test.ts              # Bun
deno test test/cross.test.ts             # Deno
```

Cùng một mã nguồn, ba runtime, các khẳng định giống hệt nhau.

## Thực hành tốt nhất {#best-practices}

- **Sử dụng `createTestModule` (hoặc `TestApplication`)** cho bất kỳ bài kiểm thử nào chạm tới
  nhiều module — nó kết nối DI thực và dọn dẹp gọn gàng qua `cleanup()`.
- **Ghi đè ở các ranh giới**, không ghi đè ở giữa. Hãy ghi đè
  mailer (ranh giới bên ngoài), đừng ghi đè một dịch vụ
  nội bộ.
- **Chọn đúng trình trợ giúp cơ sở dữ liệu:** `createTestDatabase({ forceSqlite: true })`
  hoặc `withTestDatabase` cho các bài kiểm thử SQLite nhanh; `DatabaseTestingModule.forTest`
  kết nối tới `TEST_POSTGRES_URL` hoặc `DatabaseTestManager.createPostgresContainer`
  khi hành vi phụ thuộc vào ngữ nghĩa Postgres thực tế (RLS, advisory locks, jsonb).
- **Dùng `waitForEvents` / `createEventSpy`** cho các khẳng định về sự kiện; tránh dùng `setTimeout`.
- **Sử dụng `assertRejects` (`@omnitron-dev/testing/helpers`) hoặc `assertThrows`
  (`@omnitron-dev/testing/titan`)** thay cho `try/catch + expect.fail` —
  dễ đọc hơn và thu thập được nhiều thông tin hơn.

## Các mẫu cần tránh {#anti-patterns}

- **Chờ ngủ (sleep) để các promise hoàn tất.** Hãy sử dụng `flushPromises`, `waitFor` hoặc
  `waitForCondition`.
- **Dùng chung `Application` qua các bài kiểm thử** mà không đặt lại đúng cách.
  Trạng thái DI bị biến đổi sẽ bị rò rỉ.
- **Dùng mạng thực trong kiểm thử đơn vị.** Hãy dùng mock; dành kết nối thực cho
  kiểm thử tích hợp / E2E.
- **Các bài kiểm thử phụ thuộc vào thứ tự chạy.** Vitest chạy song song; một
  bài kiểm thử phụ thuộc thứ tự sẽ trở thành bài kiểm thử chập chờn (flaky) trong tương lai.

## Xem thêm {#see-also}

- [Tổng quan về kiểm thử](./index.md) — kim tự tháp kiểm thử + khi nào dùng gì
- [Các mẫu kiểm thử tích hợp](./integration.md) — `createTestModule` và các công thức cơ sở dữ liệu
- [Kiểm thử đa runtime](./cross-runtime.md) — Node + Bun + Deno
- [Kiểm thử thành phần React](./react.md) — các mẫu `TestNetronProvider`
- [common — trình trợ giúp promise](../utilities/common.md#promise-helpers) — các khối nền tảng mà `testing` xây dựng trên đó
