---
sidebar_position: 2
id: "vi/testing/testing-package"
slug: "/vi/docs/testing/testing-package"
title: "Gói @omnitron-dev/testing"
description: "Tiện ích kiểm thử đa runtime — các hàm hỗ trợ bất đồng bộ, runtime adapter và các kiểu mock."
locale: "vi"
canonicalId: "testing/testing-package"
canonicalSha256: "d212061cef2802e7"
---

# @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

Các hàm hỗ trợ kiểm thử đa runtime. Cùng một mã nguồn kiểm thử có thể chạy trên
**Vitest** (Node + Bun) và **Deno test**. Cung cấp các thành phần mock
có định kiểu, hàm hỗ trợ bất đồng bộ, phát hiện runtime và lớp kết nối kiểm thử
dành riêng cho Titan.

Đã được kiểm chứng dựa trên `packages/testing/src/`.

## Bên trong có gì {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — Các hàm hỗ trợ Promise + timer + sự kiện cho kiểm thử
- `docker/` — Các hàm hỗ trợ khởi chạy Postgres / Redis trong kiểm thử
- `helpers/` — Các hàm hỗ trợ kiểm thử tổng quát
- `performance/` — Tiện ích benchmark & đo độ trễ
- `runtime/` — Các bộ điều hợp runtime (vitest / jest / bun / deno)
- `titan/` — Các tiện ích kiểm thử dành riêng cho Titan (Application, ghi đè DI)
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

Cùng một nhánh mã kiểm thử chạy không thay đổi trên Node + Bun (thông qua Vitest) và
Deno (thông qua `Deno.test` gốc của Deno) đối với `describe`, `it`, `test`,
`expect`, bốn hook vòng đời và `fakeTimers` — một bài kiểm thử bề mặt trong
gói sẽ thất bại nếu ba bộ điều hợp này lệch khỏi nhau.

**Mocking là ngoại lệ**: trên Node và Bun dùng `vi`, còn trên Deno dùng `mockFn`.
Nếu bài kiểm thử của bạn sử dụng mock, phần đó sẽ không thể dùng chung nguyên vẹn
giữa các runtime.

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

`MockFunction<T>` bảo toàn kiểu của `T` để `mock.calls[0]` có kiểu là
tuple tham số được suy luận, chứ không phải `any[]`.

## Hàm hỗ trợ bất đồng bộ — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

Cũng được re-export từ thư mục gốc của gói.

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

Thăm dò (poll) cho đến khi một điều kiện đúng, hoặc ném lỗi khi quá hạn:

```typescript
import { waitFor } from '@omnitron-dev/testing';

await waitFor(() => queue.size === 0, {
  timeout: 5_000,
  interval: 50,
  message: 'queue did not drain',
});
```

Giá trị mặc định: timeout 5 giây, khoảng lặp 50 ms, thông báo `'Condition not met'`.
`waitForCondition(fn, timeout, interval)` là cùng một phép kiểm tra nhưng
nhận các tham số theo vị trí.

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

Chờ nhiều sự kiện trên một emitter cùng lúc, resolve với payload của chúng
theo đúng thứ tự được yêu cầu:

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` và `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy` ghi lại mọi payload cho một sự kiện và trả về
`{ events, clear }`. `EventCollector` làm điều tương tự cho nhiều sự kiện
và bổ sung thêm các phương thức assertion:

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

Đăng ký các listener và gỡ bỏ toàn bộ chúng chỉ trong một lần gọi — nguyên nhân
phổ biến gây rò rỉ bộ kiểm thử là có listener không được gỡ bỏ:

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

`RetryOptions` có dạng `{ retries?, delay?, backoff?, onRetry? }`. `retries`
mặc định là 3, vì vậy một lệnh gọi truyền vào khóa không được nhận dạng vẫn chạy
ba lần và trông như thể đã hoạt động — trang này trước đây từng ghi tài liệu là
`{ attempts: 3 }`, nhưng khóa đó hoàn toàn không được đọc.

`onRetry(error, attempt)` được kích hoạt giữa các lần thử; đây là hook nên dùng khi
một bài kiểm thử thiếu ổn định (flaky) cần cho biết TẠI SAO nó phải thử lại thay vì chỉ báo là đã đạt.

### `createDeferred()` / `defer()` — promise được resolve từ bên ngoài {#createdeferred--defer--a-promise-resolved-from-outside}

Hai hình thức của cùng một ý tưởng, và điểm khác biệt nằm ở giá trị bạn nhận lại:

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()` trả về một `Deferred<T>` thuần túy — `{ promise, resolve, reject }`, không
dùng class. `createDeferred()` trả về một `DeferredPromise<T>`, bổ sung thêm một thứ duy nhất:
getter `isSettled`.

Đó là toàn bộ điểm khác biệt, và cần nêu rõ điều này vì suy đoán thông thường
rất dễ nhầm. Lần gọi `resolve` thứ hai đều bị bỏ qua ở CẢ HAI — đó là
ngữ nghĩa bình thường của Promise, không phải thứ mà class thêm vào. Điều mà class
bổ sung là khả năng HỎI xem promise đã settled hay chưa mà không cần await nó —
điều mà bài kiểm thử cần khi phải khẳng định một sự việc VẪN CHƯA xảy ra.

Hãy dùng `defer()` trừ khi bạn cần câu trả lời đó.

Cả hai đều là lựa chọn đúng khi bài kiểm thử phải chờ một tín hiệu từ callback,
và là lựa chọn sai khi điều kiện có thể được kiểm tra đơn giản bằng cách thăm dò (poll) —
`waitFor` sinh ra cho việc đó và không để lại một promise treo lơ lửng nếu sự kiện
không bao giờ tới.

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

Thu thập các lần phát của một sự kiện cho đến khi `condition(events)` trả về true, sau đó
resolve với danh sách đó. `waitForEvents` ở trên chờ một lần của MỖI sự kiện được chỉ định;
hàm này chờ đủ số lần của MỘT sự kiện theo điều kiện yêu cầu.

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

Đẩy thời gian tiến lên một cách xác định thay vì dùng sleep.

## Lỗi — `errors.ts` {#errors--errorsts}

Gói này export các kiểu lỗi riêng, được ném ra bởi các hàm hỗ trợ ở trên:

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

Để khẳng định rằng một lệnh gọi bị reject, hãy dùng `assertRejects` từ
`@omnitron-dev/testing/helpers`:

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), NotFoundError);
```

Hàm chấp nhận một chuỗi, một RegExp hoặc một constructor của lỗi.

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

const dir = await createTempDir();
afterEach(() => cleanupTempDir(dir));

const restore = suppressConsole();   // silence console.* for one test
restore();

await withFixture(myFixture, async (instance) => { /* … */ });
```

Đối với các bài kiểm thử máy trạng thái (state machine) toàn diện, `verifyFiniteTraces(model, subject, bounds)`
duyệt các chuỗi hành động hữu hạn dựa trên `FiniteTraceModel` (`readTraceBounds()`
đọc các giới hạn từ môi trường) và `recordTraceReceipt(report)` ghi lại
biên nhận trace có thể xác minh.

## Lớp kết nối dành riêng cho Titan — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

Xây dựng một container cùng với các module, provider và mock của bạn, đồng thời có thể
tạo một `Application` từ đó:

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

`resetMocks()`, `clearMocks()` và `restore()` quản lý trạng thái mock giữa các
bài kiểm thử; `createApplication()` trả về một `Application` đã khởi động khi
bài kiểm thử cần đầy đủ vòng đời.

`testModule()` là chức năng tương tự nhưng với fluent builder:

```typescript
const mod = testModule()
  .withModule(AppModule)
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

Một lớp bao bọc gọn nhẹ hơn khi bạn muốn làm việc trực tiếp với chính Application:

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

### Fixtures {#fixtures}

`TestSchemas`, `TestConfigs`, `TestRedisConfigs`, `TestModules`,
`TestData` và `TestTiming` là các fixture dựng sẵn cho những cấu trúc
phổ biến — xem `packages/testing/src/titan/test-fixtures.ts`.

### Kiểm thử cơ sở dữ liệu, mock và harness {#database-testing-mocks-and-harnesses}

`@omnitron-dev/testing/titan` cũng export các hàm hỗ trợ cấp cao hơn cho cơ sở dữ liệu,
mock dịch vụ lõi, bộ công cụ quản lý tiến trình và kiểm tra DI container:

| Lĩnh vực | Các thành phần export |
| --- | --- |
| **Kiểm thử cơ sở dữ liệu** | `DatabaseTestingModule` (`forTest`, `createIsolatedModule`), `DatabaseTestingService`, `DATABASE_TESTING_SERVICE`, `createTestDatabase`, `withTestDatabase`, `createTestDatabaseConfigs`, `cleanupTestDatabaseConfigs`, `getRecommendedTestDatabase`, `isDockerAvailable` |
| **Mock dịch vụ** | `createMockLogger`, `createMockConfigService`, `createMockRedisManager`, `createMockRedisClient`, `createMockSchedulerService`, `createMockEventBus` |
| **Fixture Redis** | `createRedisTestFixture`, `cleanupRedisTestFixture`, `waitForRedis`, `createMockRedis`, `resolveTestRedisEndpoint`, `RedisPerformanceTester` |
| **Trình quản lý tiến trình** | `TestProcessManager`, `createTestProcessManager`, `MockProcessSpawner`, `AdvancedMockProcessSpawner`, `SimpleMockProcessSpawner`, `MockWorker`, `MockNetronClient`, `MockWorkerHandle` |
| **Harness & assertion cho DI** | `TestContainer`, `createTestContainer`, `createIsolatedTestContainer`, `TestHarness`, `createTestHarness`, `MockProvider`, `SpyProvider`, `StubProvider`, `assertThrows`, `expectResolution`, `expectRejection`, `expectDependency`, `expectLifecycle` |

Xem [Các mẫu tích hợp](./integration.md#database-integration) để xem các ví dụ cụ thể
về `DatabaseTestingModule.forTest` và `withTestDatabase`.

## Hàm hỗ trợ Docker — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

Hãy sử dụng các hàm hỗ trợ cơ sở dữ liệu và Redis khi một bài kiểm thử tích hợp cần một dịch vụ thực. Mỗi factory trả về một `DockerContainer` kèm theo các cổng được cấp phát và một phương thức `cleanup()`.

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

Với `port: 'auto'`, hãy đọc cổng loopback được cấp phát từ `container.ports.get(6379)`. Các phép thăm dò sẵn sàng (readiness probe) của PostgreSQL và MySQL sử dụng TCP để một socket khởi tạo tạm thời không thể đánh dấu cơ sở dữ liệu là đã sẵn sàng. Một cấu hình `waitFor` tùy chỉnh chỉ định cả `port` và `healthcheck` sẽ chờ cả hai điều kiện.

Hãy chọn tên riêng biệt cho các bài kiểm thử chạy song song. Xung đột tên sẽ thất bại trước khi hàm hỗ trợ có thể chạm vào container đang tồn tại. Việc dọn dẹp tác động đúng theo Docker ID mà trình quản lý đã tạo. Bạn có thể gắn các bài kiểm thử vào một mạng (network) có sẵn theo tên. Mạng đó vẫn thuộc quyền sở hữu của chủ sở hữu ban đầu.

Trong kho lưu trữ Omnitron, `pnpm test:ci` khởi chạy một dự án Compose chuyên biệt, chạy bộ kiểm thử toàn workspace và xóa các tài nguyên kiểm thử của dự án đó. Quá trình khởi chạy, chạy bộ kiểm thử hoặc dọn dẹp thất bại đều trả về mã thoát khác không. Khi chạy hai bộ kiểm thử trên cùng một máy chủ, hãy gán các cổng kiểm thử khác nhau như được mô tả trong tệp Compose ở thư mục gốc.

`RedisTestManager` cũng xây dựng các mô hình đa nút (multi-node topology) —
`createRedisCluster()` và `createRedisSentinel()` — và
`DockerTestManager` là trình điều khiển cấp thấp hơn mà hai lớp kia sử dụng.

Đối với lệnh của container, hãy truyền một mảng để giữ nguyên các đối số theo đúng nghĩa đen,
bao gồm cả chuỗi rỗng: `command: ['redis-server', '--save', '']`. Một chuỗi đơn lẻ sẽ cố tình
chạy qua `sh -c`; tuyệt đối không nội suy các giá trị không đáng tin cậy vào dạng đó. Các thao tác
khởi chạy Docker chạy bất đồng bộ để một nút không thể chặn việc kiểm tra mức độ sẵn sàng
của nút khác. Nếu việc tạo cluster thất bại, hàm hỗ trợ sẽ chờ mọi lượt tạo đã thử,
dọn dẹp toàn bộ các nút được trả về và xóa mạng riêng của nó. Cả lỗi khởi chạy lẫn lỗi dọn dẹp
đều được hiển thị cùng nhau.

## Hàm hỗ trợ hiệu năng — `@omnitron-dev/testing/performance` {#performance-helpers--omnitron-devtestingperformance}

```typescript
import { PerfTimer, MemoryLeakDetector } from '@omnitron-dev/testing/performance';

const timer = new PerfTimer();
timer.mark('start');
await parse(LARGE_INPUT);
timer.mark('end');

expect(timer.measure('parse', 'start', 'end')).toBeLessThan(50);
// Repeated runs: timer.getAverage('parse'), timer.getPercentile('parse', 95)
```

Một giá trị phân vị (percentile) qua nhiều lần chạy lặp lại mới là dạng thước đo hữu ích ở đây: một phép đo
thời gian thực (wall-clock) đơn lẻ đem so sánh với một ngưỡng mili-giây cố định
sẽ đo lường phần cứng máy nhiều không kém gì mã nguồn.

## Hàm hỗ trợ biến môi trường — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

Các endpoint dùng chung cho stack kiểm thử. Các cổng được cố tình đặt khác với
mặc định để một lần chạy kiểm thử không thể kết nối nhầm vào Redis hoặc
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
(`TEST_REDIS_HOST`, `TEST_REDIS_PORT`, `TEST_POSTGRES_*`).

Hãy dùng `TEST_POSTGRES_URL` dùng chung trong các bài kiểm thử cơ sở dữ liệu thay vì lặp lại một
cổng cố định. Một biến `TEST_POSTGRES_URL` được chỉ định tường minh sẽ được ưu tiên; biến CI
`TEST_DATABASE_URL` hiện có vẫn được trình phân giải dùng chung chấp nhận.
`testPostgresUrl(name)` chỉ thay đổi tên cơ sở dữ liệu và giữ nguyên máy chủ,
thông tin xác thực và các tùy chọn truy vấn đã chọn. Các phép thăm dò tích hợp PostgreSQL của Omnitron
sẽ làm CI thất bại khi dịch vụ kiểm thử đó không khả dụng. Các lần chạy cục bộ sẽ báo cáo các
bộ kiểm thử bị ảnh hưởng là đã bỏ qua (skipped) và giải thích cách khởi chạy hạ tầng kiểm thử.

Các bài kiểm thử workspace sử dụng chế độ môi trường nghiêm ngặt của Turbo. Các thiết lập `TEST_*`,
`OMNITRON_TEST_*`, `OMNITRON_HOME` và `USE_MOCK_REDIS` đã khai báo sẽ đi tới các tiến trình
kiểm thử và ảnh hưởng đến cache key của chúng. Các thiết lập kết nối Docker và thư mục tạm
được truyền qua một cách tường minh. Do đó, một cổng kiểm thử tùy chỉnh sẽ chọn cùng một
endpoint cả khi chạy kiểm thử trực tiếp một gói lẫn khi chạy lệnh trên toàn workspace.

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
    globals:       false,             // explicit imports
  },
});
```

Khi các bài kiểm thử bật biến toàn cục (globals), hãy khai báo `"types": ["node", "vitest/globals"]` trong
cấu hình TypeScript của chúng. Cơ chế phân giải gói hỗ trợ cả bố cục phụ thuộc gộp (hoisted) và
cô lập (isolated); việc include tường minh `node_modules/vitest/globals.d.ts`
sẽ mặc định giả sử một kiểu bố cục duy nhất. Omnitron chia sẻ các tùy chọn này thông qua
`tsconfig.vitest.json`. Hãy tách riêng tệp `tsBuildInfoFile` của kiểm thử khỏi bộ nhớ đệm
build để các lần kiểm tra tăng dần (incremental check) không thể tái sử dụng kết quả chẩn đoán từ một tập tệp khác.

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

## Thực hành tốt nhất {#best-practices}

- **Sử dụng `createTestModule` (hoặc `TestApplication`)** cho mọi bài kiểm thử chạm tới nhiều module — công cụ này kết nối DI thực và dọn dẹp sạch sẽ thông qua `cleanup()`.
- **Ghi đè (override) ở các ranh giới**, không ghi đè ở tầng giữa. Hãy ghi đè mailer (ranh giới bên ngoài), đừng ghi đè một service nội bộ.
- **Chọn đúng helper cơ sở dữ liệu:** Dùng `createTestDatabase({ forceSqlite: true })` hoặc `withTestDatabase` cho các bài kiểm thử SQLite nhanh; dùng `DatabaseTestingModule.forTest` trỏ tới `TEST_POSTGRES_URL` hoặc `DatabaseTestManager.createPostgresContainer` khi hành vi phụ thuộc vào ngữ nghĩa Postgres thực tế (RLS, advisory lock, jsonb).
- **Dùng `waitForEvents` / `createEventSpy`** để kiểm chứng sự kiện; tránh dùng `setTimeout`.
- **Sử dụng `assertRejects` (`@omnitron-dev/testing/helpers`) hoặc `assertThrows` (`@omnitron-dev/testing/titan`)** thay cho `try/catch + expect.fail` — dễ đọc hơn và thu thập được nhiều thông tin hơn.

## Các anti-pattern {#anti-patterns}

- **Dùng sleep để chờ promise hoàn thành.** Hãy sử dụng `flushPromises`, `waitFor` hoặc `waitForCondition`.
- **Dùng chung `Application` giữa các bài kiểm thử** mà không đặt lại (reset) đúng cách. Trạng thái DI bị thay đổi sẽ bị rò rỉ.
- **Gọi mạng thực trong unit test.** Hãy sử dụng mock; dành kết nối thực cho kiểm thử tích hợp (integration) / E2E.
- **Các bài kiểm thử phụ thuộc vào thứ tự chạy.** Vitest chạy song song; một bài kiểm thử phụ thuộc vào thứ tự sẽ trở thành bài kiểm thử chập chờn (flaky) trong tương lai.

## Xem thêm {#see-also}

- [Tổng quan về kiểm thử](./index.md) — kim tự tháp kiểm thử và khi nào dùng công cụ nào
- [Các mẫu kiểm thử tích hợp](./integration.md) — `createTestModule` và các công thức cơ sở dữ liệu
- [Kiểm thử đa runtime](./cross-runtime.md) — Node + Bun + Deno
- [Kiểm thử component React](./react.md) — các mẫu `TestNetronProvider`
- [common — các helper cho promise](../utilities/common.md#promise-helpers) — các thành phần nền tảng mà `testing` xây dựng dựa trên
