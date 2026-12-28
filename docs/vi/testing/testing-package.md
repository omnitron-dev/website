---
sidebar_position: 2
id: "vi/testing/testing-package"
slug: "/vi/docs/testing/testing-package"
title: "Gói @omnitron-dev/testing"
description: "Các tiện ích kiểm thử đa runtime — trình hỗ trợ bất đồng bộ, bộ điều hợp runtime và các kiểu mock."
locale: "vi"
canonicalId: "testing/testing-package"
canonicalSha256: "55742b6b4e59350c"
---

# @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

Các trình hỗ trợ kiểm thử đa runtime. Cùng một mã nguồn kiểm thử có thể chạy trên
**Vitest** (Node + Bun) và **Deno test**. Gói này cung cấp các thành phần gốc
cho mock định kiểu, trình hỗ trợ bất đồng bộ, phát hiện runtime và phần kết nối
kiểm thử dành riêng cho Titan.

Đã được xác minh đối chiếu với `packages/testing/src/`.

## Thành phần bên trong {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — Trình hỗ trợ Promise, bộ hẹn giờ và sự kiện cho kiểm thử
- `docker/` — Trình hỗ trợ khởi chạy Postgres / Redis trong kiểm thử
- `helpers/` — Các trình hỗ trợ kiểm thử tổng quát
- `performance/` — Tiện ích đo chuẩn hiệu năng (benchmark) và độ trễ
- `runtime/` — Các bộ điều hợp runtime (Node/Vitest, Bun, Deno)
- `titan/` — Tiện ích kiểm thử dành riêng cho Titan (`Application`, ghi đè DI)
- `env.ts` — Trình hỗ trợ môi trường kiểm thử
- `errors.ts` — Trình hỗ trợ đối chiếu lỗi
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

Cùng một luồng mã kiểm thử chạy nguyên vẹn trên Node + Bun (thông qua Vitest) và
Deno (thông qua `Deno.test` gốc của Deno) cho `describe`, `it`, `test`,
`expect`, bốn hook và `fakeTimers` — một bài kiểm thử bề mặt trong gói sẽ
thất bại nếu ba bộ điều hợp bị lệch pha nhau.

**Mocking là ngoại lệ**: trên Node và Bun là `vi`, còn trên Deno là
`mockFn`. Nếu bài kiểm thử của bạn sử dụng mock, phần đó không thể di chuyển
nguyên trạng giữa các runtime.

## Hàm mock định kiểu {#typed-mock-function}

```typescript
import type { MockFunction } from '@omnitron-dev/testing';

const fetchMock: MockFunction<typeof fetch> = vi.fn();

fetchMock.mockResolvedValue(new Response('hello'));
await someCode(fetchMock);

expect(fetchMock).toHaveBeenCalledWith('/api/foo');
expect(fetchMock.mock.calls).toHaveLength(1);
expect(fetchMock.mock.lastCall()).toEqual(['/api/foo']);
```

`MockFunction<T>` bảo toàn kiểu của `T` để `mock.calls[0]` là bộ tham số
được suy luận chính xác, thay vì `any[]`.

## Các trình hỗ trợ bất đồng bộ — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

Cũng được xuất lại (re-export) từ thư mục gốc của gói.

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

Thăm dò định kỳ cho đến khi vị từ (predicate) trả về đúng, hoặc ném lỗi khi hết hạn:

```typescript
import { waitFor } from '@omnitron-dev/testing';

await waitFor(() => queue.size === 0, {
  timeout: 5_000,
  interval: 50,
  message: 'queue did not drain',
});
```

Giá trị mặc định: thời gian chờ 5 giây, khoảng lặp 50 ms, thông báo `'Condition not met'`.
`waitForCondition(fn, timeout, interval)` thực hiện cùng phép kiểm tra đó với
các tham số theo vị trí.

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

Chờ đồng thời nhiều sự kiện trên một emitter, và trả về payload của chúng
theo đúng thứ tự đã yêu cầu:

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` và `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy` ghi lại mọi payload cho một sự kiện và trả về
`{ events, clear }`. `EventCollector` làm điều tương tự cho nhiều sự kiện
và bổ sung thêm các phương thức khẳng định (assertion):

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

Đăng ký các listener và gỡ bỏ tất cả chỉ trong một lần gọi — nguyên nhân
thường gặp nhất gây rò rỉ trong bộ kiểm thử là có listener chưa được gỡ bỏ:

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
mặc định là 3, vì vậy một lệnh gọi truyền vào khóa không được nhận dạng vẫn
chạy ba lần và trông như thể hoạt động bình thường — trang này trước đây từng
tài liệu hóa `{ attempts: 3 }`, nhưng khóa đó hoàn toàn không được đọc.

`onRetry(error, attempt)` được kích hoạt giữa các lần thử, đây là hook cần dùng
khi một bài kiểm thử không ổn định cần cho biết TẠI SAO nó thử lại thay vì chỉ
báo rằng nó đã vượt qua.

### `createDeferred()` / `defer()` — promise được giải quyết từ bên ngoài {#createdeferred--defer--a-promise-resolved-from-outside}

Hai hình thái của cùng một ý tưởng, và điểm khác biệt nằm ở giá trị bạn nhận lại:

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()` trả về một đối tượng `Deferred<T>` thuần túy — `{ promise, resolve, reject }`,
không có class. `createDeferred()` trả về một `DeferredPromise<T>`, trong đó
bổ sung thêm một thứ: getter `isSettled`.

Đó là toàn bộ sự khác biệt, và cần nêu rõ điều này vì phán đoán thông thường
dễ bị nhầm lẫn. Lệnh gọi `resolve` thứ hai đều bị CẢ HAI bỏ qua — đó là ngữ nghĩa
bình thường của Promise, không phải thứ do class bổ sung. Điều class bổ sung là
khả năng HỎI xem promise đã ổn định (settled) hay chưa mà không cần `await` nó,
điều mà một bài kiểm thử cần đến khi phải khẳng định rằng một việc nào đó
CHƯA xảy ra.

Hãy dùng `defer()` trừ khi bạn cần câu trả lời cho câu hỏi đó.

Cả hai đều là lựa chọn đúng khi bài kiểm thử phải chờ một tín hiệu từ callback,
và là lựa chọn sai khi điều kiện chỉ cần được thăm dò định kỳ — `waitFor` sinh
ra cho việc đó và không để lại một promise treo lơ lửng nếu sự kiện không bao giờ đến.

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

Thu thập các lần phát của một sự kiện cho đến khi `condition(events)` trả về
true, rồi giải quyết promise với danh sách đó. `waitForEvents` ở trên chờ một lần
cho MỖI sự kiện được đặt tên; hàm này chờ bao nhiêu lần của MỘT sự kiện tùy theo
điều kiện yêu cầu.

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

Điều khiển thời gian tiến lên một cách tất định thay vì dùng hàm ngủ (sleep).

## Lỗi — `errors.ts` {#errors--errorsts}

Gói xuất các kiểu lỗi riêng của mình, được ném ra bởi các trình hỗ trợ ở trên:

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

Để khẳng định một lời gọi bị từ chối (reject), hãy dùng `assertRejects` từ
`@omnitron-dev/testing/helpers`:

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), NotFoundError);
```

Hàm này chấp nhận một chuỗi, một RegExp hoặc một constructor lỗi.

## Các trình hỗ trợ tổng quát — `@omnitron-dev/testing/helpers` {#generic-helpers--omnitron-devtestinghelpers}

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

Đối với các bài kiểm thử máy trạng thái vét cạn, `verifyFiniteTraces(model, subject, bounds)`
duyệt các dấu vết hành động hữu hạn đối chiếu với một `FiniteTraceModel`
(`readTraceBounds()` đọc các giới hạn từ môi trường) và `recordTraceReceipt(report)`
ghi lại một biên nhận dấu vết có thể kiểm chứng.

## Kết nối dành riêng cho Titan — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

Xây dựng một container cùng các module, provider và mock của bạn, đồng thời có thể
tạo ra một `Application` từ đó:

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

`resetMocks()`, `clearMocks()` và `restore()` quản lý trạng thái mock giữa các bài
kiểm thử; `createApplication()` trả về một `Application` đã khởi chạy khi bài
kiểm thử cần toàn bộ vòng đời.

`testModule()` cũng thực hiện tương tự với giao diện builder chuỗi lệnh (fluent builder):

```typescript
const mod = testModule()
  .withModule(new AppModule())
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

Một lớp bọc mỏng hơn khi bạn muốn làm việc trực tiếp với chính `Application`:

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

### Bộ dữ liệu mẫu (Fixtures) {#fixtures}

`TestSchemas`, `TestConfigs`, `TestRedisConfigs`, `TestModules`,
`TestData` và `TestTiming` là các fixture dựng sẵn cho những cấu trúc phổ biến
— xem `packages/testing/src/titan/test-fixtures.ts`.

### Kiểm thử cơ sở dữ liệu, mock và harness {#database-testing-mocks-and-harnesses}

`@omnitron-dev/testing/titan` cũng xuất các trình hỗ trợ bậc cao cho cơ sở dữ liệu,
mock dịch vụ lõi, bộ kiểm thử trình quản lý tiến trình và kiểm tra DI container:

| Lĩnh vực | Thành phần xuất |
| --- | --- |
| **Kiểm thử cơ sở dữ liệu** | `DatabaseTestingModule` (`forTest`, `createIsolatedModule`), `DatabaseTestingService`, `DATABASE_TESTING_SERVICE`, `createTestDatabase`, `withTestDatabase`, `createTestDatabaseConfigs`, `cleanupTestDatabaseConfigs`, `getRecommendedTestDatabase`, `isDockerAvailable` |
| **Mock dịch vụ** | `createMockLogger`, `createMockConfigService`, `createMockRedisManager`, `createMockRedisClient`, `createMockSchedulerService`, `createMockEventBus` |
| **Fixture Redis** | `createRedisTestFixture`, `cleanupRedisTestFixture`, `waitForRedis`, `createMockRedis`, `resolveTestRedisEndpoint`, `RedisPerformanceTester` |
| **Trình quản lý tiến trình** | `TestProcessManager`, `createTestProcessManager`, `MockProcessSpawner`, `AdvancedMockProcessSpawner`, `SimpleMockProcessSpawner`, `MockWorker`, `MockNetronClient`, `MockWorkerHandle` |
| **Harness & khẳng định DI** | `TestContainer`, `createTestContainer`, `createIsolatedTestContainer`, `TestHarness`, `createTestHarness`, `MockProvider`, `SpyProvider`, `StubProvider`, `assertThrows`, `expectResolution`, `expectRejection`, `expectDependency`, `expectLifecycle` |

Xem [Các mẫu tích hợp](./integration.md#database-integration) để xem các ví dụ
cụ thể về `DatabaseTestingModule.forTest` và `withTestDatabase`.

## Trình hỗ trợ Docker — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

Hãy sử dụng các trình hỗ trợ cơ sở dữ liệu và Redis khi một bài kiểm thử tích hợp cần một dịch vụ thực. Mỗi factory trả về một `DockerContainer` kèm các cổng được cấp phát và phương thức `cleanup()`.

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

Với `port: 'auto'`, hãy đọc cổng loopback được cấp phát từ `container.ports.get(6379)`. Các phép thăm dò mức độ sẵn sàng cho PostgreSQL và MySQL sử dụng TCP để một socket khởi tạo tạm thời không thể đánh dấu nhầm là cơ sở dữ liệu đã sẵn sàng. Một cấu hình `waitFor` tùy chỉnh chỉ định cả `port` và `healthcheck` sẽ chờ cả hai điều kiện.

Hãy chọn tên riêng biệt cho các bài kiểm thử chạy song song. Xung đột tên sẽ gây lỗi trước khi trình hỗ trợ kịp chạm vào container đang tồn tại. Quá trình dọn dẹp nhắm vào Docker ID do trình quản lý đã tạo ra. Bạn có thể gắn các bài kiểm thử vào một mạng (network) hiện có theo tên. Mạng đó vẫn thuộc quyền quản lý của chủ sở hữu ban đầu.

Trong kho mã Omnitron, `pnpm test:ci` khởi chạy một dự án Compose riêng biệt, chạy bộ kiểm thử toàn workspace, rồi xóa các tài nguyên kiểm thử của dự án đó. Quá trình khởi động, chạy bộ kiểm thử hoặc dọn dẹp thất bại đều trả về mã thoát khác 0. Khi chạy hai bộ kiểm thử trên cùng một máy chủ, hãy chỉ định các cổng kiểm thử khác nhau như mô tả trong tệp Compose gốc.

`RedisTestManager` cũng xây dựng các cấu trúc liên kết đa nút —
`createRedisCluster()` và `createRedisSentinel()` — và
`DockerTestManager` là trình điều khiển bậc thấp hơn mà hai trình kia sử dụng.

Đối với lệnh chạy container, hãy truyền một mảng để giữ nguyên các đối số nguyên văn, bao gồm cả
chuỗi rỗng: `command: ['redis-server', '--save', '']`. Một chuỗi đơn thuần được cố ý
chạy qua `sh -c`; tuyệt đối không nội suy các giá trị không đáng tin cậy vào dạng đó. Các thao tác khởi động
Docker chạy bất đồng bộ để một nút không thể chặn các bước kiểm tra mức độ sẵn sàng của nút khác. Nếu việc tạo cụm thất bại, trình hỗ trợ sẽ chờ mọi tác vụ tạo đang thử,
dọn dẹp toàn bộ các nút đã trả về và xóa mạng riêng của nó. Lỗi khởi động và lỗi dọn dẹp
vẫn hiển thị cùng lúc.

## Trình hỗ trợ hiệu năng — `@omnitron-dev/testing/performance` {#performance-helpers--omnitron-devtestingperformance}

```typescript
import { PerfTimer, MemoryLeakDetector } from '@omnitron-dev/testing/performance';

const timer = new PerfTimer();
timer.mark('start');
await parse(LARGE_INPUT);
timer.mark('end');

expect(timer.measure('parse', 'start', 'end')).toBeLessThan(50);
// Repeated runs: timer.getAverage('parse'), timer.getPercentile('parse', 95)
```

Một giá trị phân vị (percentile) trên nhiều lần chạy lặp lại là dạng thước đo hữu ích ở đây: một phép đo
thời gian thực tế đơn lẻ so sánh với ngưỡng mili-giây cố định sẽ đo hiệu năng của máy
chạy nhiều ngang với chính mã nguồn.

## Trình hỗ trợ biến môi trường — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

Các endpoint dùng chung cho ngăn xếp kiểm thử. Các cổng được cố ý đặt khác với
cổng mặc định để một lần chạy kiểm thử không vô tình kết nối tới Redis hoặc
Postgres của chính lập trình viên:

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
cổng cố định. Một biến `TEST_POSTGRES_URL` được khai báo tường minh sẽ được ưu tiên; biến CI
`TEST_DATABASE_URL` hiện có vẫn được trình phân giải dùng chung chấp nhận.
`testPostgresUrl(name)` chỉ thay đổi tên cơ sở dữ liệu và giữ nguyên máy chủ,
thông tin xác thực cũng như các tùy chọn truy vấn đã chọn. Các phép thăm dò tích hợp PostgreSQL của Omnitron
sẽ làm CI thất bại khi dịch vụ kiểm thử đó không khả dụng. Các lần chạy cục bộ sẽ báo cáo các bộ
bị ảnh hưởng là đã bỏ qua (skipped) và giải thích cách khởi động hạ tầng kiểm thử.

Các bài kiểm thử workspace sử dụng chế độ môi trường nghiêm ngặt của Turbo. Các thiết lập đã khai báo
`TEST_*`, `OMNITRON_TEST_*`, `OMNITRON_HOME` và `USE_MOCK_REDIS` sẽ đi tới các tiến trình kiểm thử
và ảnh hưởng đến khóa bộ nhớ đệm (cache key) của chúng. Các thiết lập kết nối Docker và thư mục tạm thời
được truyền qua một cách tường minh. Do đó, một cổng kiểm thử tùy chỉnh sẽ chọn đúng
cùng một endpoint khi chạy kiểm thử trực tiếp trên gói lẫn khi chạy lệnh toàn workspace.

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

> **Lưu ý cho `loadRuntimeAdapter()`:** Bộ điều hợp runtime Node đọc
> `global.describe`, `global.test`, `global.it`, `global.expect` và
> `global.vi`. Các bộ kiểm thử gọi `loadRuntimeAdapter()` bắt buộc phải bật
> `globals: true` trong cấu hình Vitest của mình (hoặc dùng các lệnh import Vitest tường minh trong
> các bộ kiểm thử chỉ chạy trên Node).

Khi các bài kiểm thử bật biến toàn cục, hãy khai báo `"types": ["node", "vitest/globals"]` trong
cấu hình TypeScript của chúng. Cơ chế phân giải gói hỗ trợ cả bố cục phụ thuộc dạng phẳng (hoisted) lẫn
cô lập (isolated); việc include tường minh `node_modules/vitest/globals.d.ts`
ngầm giả định chỉ có một bố cục. Omnitron chia sẻ các tùy chọn này thông qua
`tsconfig.vitest.json`. Hãy tách riêng `tsBuildInfoFile` của phần kiểm thử khỏi bộ nhớ đệm
build để các lần kiểm tra tăng dần không tái sử dụng chẩn đoán từ một tập tệp khác.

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

Cùng một mã nguồn, ba runtime, các assertion giống hệt nhau.

## Thực hành tốt nhất {#best-practices}

- **Sử dụng `createTestModule` (hoặc `TestApplication`)** cho bất kỳ bài kiểm thử nào
  chạm đến nhiều module — nó kết nối DI thực và dọn dẹp gọn gàng qua `cleanup()`.
- **Ghi đè ở các ranh giới**, chứ không phải ở phần giữa. Ghi đè
  mailer (ranh giới bên ngoài), đừng ghi đè một service
  nội bộ.
- **Chọn đúng helper cơ sở dữ liệu:** `createTestDatabase({ forceSqlite: true })`
  hoặc `withTestDatabase` cho các bài kiểm thử SQLite nhanh; `DatabaseTestingModule.forTest`
  với `TEST_POSTGRES_URL` hoặc `DatabaseTestManager.createPostgresContainer`
  khi hành vi phụ thuộc vào ngữ nghĩa Postgres thực tế (RLS, advisory lock, jsonb).
- **`waitForEvents` / `createEventSpy`** để kiểm tra sự kiện (event assertion); tránh dùng `setTimeout`.
- **Sử dụng `assertRejects` (`@omnitron-dev/testing/helpers`) hoặc `assertThrows`
  (`@omnitron-dev/testing/titan`)** thay vì `try/catch + expect.fail` —
  dễ đọc hơn và thu thập được nhiều thông tin hơn.

## Các anti-pattern {#anti-patterns}

- **Chờ ngủ (sleep) để promise hoàn tất.** Hãy sử dụng `flushPromises`, `waitFor` hoặc
  `waitForCondition`.
- **Dùng chung `Application` giữa các bài kiểm thử** mà không đặt lại đúng cách.
  Trạng thái DI bị thay đổi sẽ bị rò rỉ.
- **Dùng mạng thực trong unit test.** Hãy dùng mock; dành kết nối thực cho
  kiểm thử tích hợp / E2E.
- **Các bài kiểm thử phụ thuộc vào thứ tự.** Vitest chạy song song; một
  bài kiểm thử phụ thuộc vào thứ tự sẽ dễ bị lỗi chập chờn (flaky) trong tương lai.

## Xem thêm {#see-also}

- [Tổng quan về kiểm thử](./index.md) — kim tự tháp kiểm thử + khi nào dùng công cụ nào
- [Các mẫu kiểm thử tích hợp](./integration.md) — `createTestModule` và các công thức cơ sở dữ liệu
- [Kiểm thử đa runtime](./cross-runtime.md) — Node + Bun + Deno
- [Kiểm thử component React](./react.md) — các mẫu `TestNetronProvider`
- [common — các helper cho promise](../utilities/common.md#promise-helpers) — các thành phần nền tảng mà `testing` xây dựng dựa trên
