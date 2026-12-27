---
sidebar_position: 2
id: "vi/testing/testing-package"
slug: "/vi/docs/testing/testing-package"
title: "Gói kiểm thử @omnitron-dev/testing"
description: "Các tiện ích kiểm thử đa runtime — hàm hỗ trợ bất đồng bộ, bộ điều hợp runtime và kiểu mock."
locale: "vi"
canonicalId: "testing/testing-package"
canonicalSha256: "bc20335163ff29cf"
---

# @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

Các tiện ích kiểm thử đa runtime. Cùng một mã nguồn kiểm thử có thể chạy trên **Vitest** (Node + Bun) và **Deno test**. Cung cấp các thành phần mock có kiểu tĩnh (typed mock primitives), hàm hỗ trợ bất đồng bộ, phát hiện runtime và các thành phần kết nối kiểm thử riêng cho Titan.

Đã được kiểm chứng đối chiếu với `packages/testing/src/`.

## Nội dung bên trong {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — Các tiện ích Promise + timer + sự kiện cho kiểm thử
- `docker/` — Các tiện ích khởi chạy Postgres / Redis trong kiểm thử
- `helpers/` — Các tiện ích kiểm thử dùng chung
- `performance/` — Tiện ích benchmark và đo độ trễ
- `runtime/` — Các bộ điều hợp runtime (vitest / jest / bun / deno)
- `titan/` — Các tiện ích kiểm thử riêng cho Titan (Application, ghi đè DI)
- `env.ts` — Các tiện ích môi trường kiểm thử
- `errors.ts` — Các tiện ích so khớp lỗi
- `globals.d.ts` — Các biến toàn cục Vitest / Jest (không cần import)
:::

## Phát hiện runtime {#runtime-detection}

```typescript
import { RUNTIME, loadRuntimeAdapter } from '@omnitron-dev/testing';

RUNTIME;                        // 'node' | 'bun' | 'deno'

const adapter = await loadRuntimeAdapter();
adapter.test('my test', () => { /* ... */ });
adapter.expect(actual).toBe(expected);
```

Cùng một nhánh mã kiểm thử chạy nguyên vẹn trên Node + Bun (thông qua Vitest) và Deno (thông qua `Deno.test` gốc của Deno) đối với `describe`, `it`, `test`, `expect`, bốn hook và `fakeTimers` — một bài kiểm thử bề mặt (surface test) trong gói sẽ thất bại nếu ba bộ điều hợp này bị lệch nhau.

**Mocking là ngoại lệ**: trên Node và Bun là `vi`, còn trên Deno là `mockFn`. Nếu bài kiểm thử của bạn sử dụng mock, phần đó sẽ không thể chạy chéo trực tiếp như nguyên bản.

## Hàm mock có kiểu tĩnh {#typed-mock-function}

```typescript
import type { MockFunction } from '@omnitron-dev/testing';

const fetchMock: MockFunction<typeof fetch> = vi.fn();

fetchMock.mockResolvedValue(new Response('hello'));
await someCode(fetchMock);

expect(fetchMock).toHaveBeenCalledWith('/api/foo');
expect(fetchMock.mock.calls).toHaveLength(1);
expect(fetchMock.mock.lastCall()).toEqual(['/api/foo']);
```

`MockFunction<T>` bảo toàn kiểu của `T` để `mock.calls[0]` là bộ tuple tham số được suy luận, thay vì `any[]`.

## Tiện ích bất đồng bộ — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

Cũng được xuất lại (re-export) từ gốc của gói.

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

Thăm dò liên tục cho đến khi điều kiện đúng, hoặc ném lỗi khi hết thời gian chờ:

```typescript
import { waitFor } from '@omnitron-dev/testing';

await waitFor(() => queue.size === 0, {
  timeout: 5_000,
  interval: 50,
  message: 'queue did not drain',
});
```

Giá trị mặc định: timeout 5 giây, chu kỳ kiểm tra 50 ms, thông báo `'Condition not met'`. `waitForCondition(fn, timeout, interval)` thực hiện cùng phép kiểm tra đó nhưng nhận tham số theo vị trí.

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

Chờ đồng thời nhiều sự kiện trên một emitter và resolve với các payload theo đúng thứ tự đã yêu cầu:

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` và `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy` ghi lại mọi payload của một sự kiện và trả về `{ events, clear }`. `EventCollector` làm điều tương tự cho nhiều sự kiện và bổ sung các phương thức assertion:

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

Đăng ký các listener và gỡ bỏ toàn bộ chỉ trong một lần gọi — nguyên nhân phổ biến gây rò rỉ trong bộ kiểm thử là các listener bị quên không gỡ bỏ:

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

`RetryOptions` có dạng `{ retries?, delay?, backoff?, onRetry? }`. `retries` mặc định là 3, vì vậy một lệnh gọi truyền khóa không được nhận diện vẫn chạy ba lần và trông như thể đã hoạt động — trang tài liệu này trước đây từng ghi `{ attempts: 3 }`, nhưng khóa đó hoàn toàn không được đọc.

`onRetry(error, attempt)` kích hoạt giữa các lần thử lại; đây là hook nên dùng khi một bài kiểm thử không ổn định (flaky test) cần nêu rõ TẠI SAO nó phải thử lại thay vì chỉ báo là đã vượt qua.

### `createDeferred()` / `defer()` — một promise được resolve từ bên ngoài {#createdeferred--defer--a-promise-resolved-from-outside}

Hai biến thể của cùng một ý tưởng, và điểm khác biệt nằm ở giá trị trả về:

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()` trả về một đối tượng `Deferred<T>` thuần — `{ promise, resolve, reject }`, không dùng class. `createDeferred()` trả về một `DeferredPromise<T>`, bổ sung thêm duy nhất một thứ: getter `isSettled`.

Đó là toàn bộ sự khác biệt, và cần nêu rõ điều này vì suy đoán thông thường rất dễ nhầm lẫn. Lần gọi `resolve` thứ hai đều bị CẢ HAI bỏ qua — đó là ngữ nghĩa chuẩn của Promise, không phải tính năng do class thêm vào. Thứ mà class bổ sung là khả năng HỎI xem promise đã ổn định (settled) hay chưa mà không cần await nó, điều mà bài kiểm thử cần khi phải khẳng định một việc gì đó CHƯA xảy ra.

Hãy dùng `defer()` trừ khi bạn cần câu trả lời cho trạng thái đó.

Cả hai đều là lựa chọn đúng khi bài kiểm thử phải chờ một tín hiệu từ callback, và là lựa chọn sai khi điều kiện có thể được thăm dò đơn giản — `waitFor` sinh ra cho việc đó và sẽ không để lại một promise treo lơ lửng nếu sự kiện không bao giờ đến.

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

Thu thập các lần phát ra của một sự kiện cho đến khi `condition(events)` trả về `true`, sau đó resolve với danh sách đó. `waitForEvents` ở trên chờ một lần của MỖI sự kiện được nêu tên; hàm này chờ bao nhiêu lần của CÙNG MỘT sự kiện tùy theo yêu cầu của `condition`.

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

Điều khiển thời gian tiến lên một cách tất định thay vì dùng sleep.

## Các lớp lỗi — `errors.ts` {#errors--errorsts}

Gói xuất ra các kiểu lỗi riêng được ném bởi các tiện ích ở trên:

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

Để khẳng định một lời gọi bị reject, hãy dùng `assertRejects` từ `@omnitron-dev/testing/helpers`:

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), NotFoundError);
```

Hàm này chấp nhận chuỗi, RegExp hoặc một constructor của lỗi.

## Các tiện ích dùng chung — `@omnitron-dev/testing/helpers` {#generic-helpers--omnitron-devtestinghelpers}

```typescript
import { createTempDir, cleanupTempDir, suppressConsole, withFixture } from '@omnitron-dev/testing/helpers';

const dir = await createTempDir();
afterEach(() => cleanupTempDir(dir));

const restore = suppressConsole();   // silence console.* for one test
restore();

await withFixture(myFixture, async (instance) => { /* … */ });
```

## Tiện ích kết nối riêng cho Titan — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

Xây dựng một container cùng các module, provider và mock của bạn, đồng thời có thể tạo một `Application` từ đó:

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

`resetMocks()`, `clearMocks()` và `restore()` quản lý trạng thái mock giữa các bài kiểm thử; `createApplication()` trả về một `Application` đã khởi chạy khi bài kiểm thử cần đầy đủ vòng đời.

`testModule()` cũng thực hiện chức năng tương tự nhưng theo dạng fluent builder:

```typescript
const mod = testModule()
  .withModule(AppModule)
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

### Dữ liệu mẫu (Fixtures) {#fixtures}

`TestSchemas`, `TestConfigs`, `TestRedisConfigs`, `TestModules`, `TestData` và `TestTiming` là các fixture dựng sẵn cho những cấu trúc phổ biến — xem `packages/testing/src/titan/test-fixtures.ts`.

## Tiện ích Docker — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

Hãy dùng các tiện ích cơ sở dữ liệu và Redis khi một bài kiểm thử tích hợp cần dịch vụ thật. Mỗi factory trả về một `DockerContainer` kèm các cổng đã được cấp phát và phương thức `cleanup()`.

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

Với `port: 'auto'`, hãy đọc cổng loopback được cấp phát từ `container.ports.get(6379)`. Các phép thăm dò mức độ sẵn sàng (readiness probes) cho PostgreSQL và MySQL sử dụng TCP để một socket khởi tạo tạm thời không thể đánh dấu nhầm là cơ sở dữ liệu đã sẵn sàng. Một cấu hình `waitFor` tùy chỉnh chỉ định cả `port` và `healthcheck` sẽ chờ cả hai điều kiện.

Hãy chọn tên phân biệt cho các bài kiểm thử chạy song song. Xung đột tên sẽ thất bại trước khi tiện ích có thể chạm vào container đang tồn tại. Quá trình dọn dẹp nhắm đúng vào Docker ID mà manager đã tạo ra. Bạn có thể gắn các bài kiểm thử vào một mạng có sẵn theo tên; mạng đó vẫn thuộc quyền sở hữu của chủ sở hữu ban đầu.

Trong kho mã Omnitron, `pnpm test:ci` khởi chạy một dự án Compose riêng, chạy bộ kiểm thử toàn workspace rồi xóa các tài nguyên kiểm thử của dự án đó. Quá trình khởi chạy, chạy bộ kiểm thử hoặc dọn dẹp thất bại đều trả về mã thoát khác 0. Khi chạy hai bộ kiểm thử trên cùng một máy chủ, hãy gán các cổng kiểm thử khác nhau như mô tả trong tệp Compose gốc.

`RedisTestManager` cũng xây dựng các mô hình đa nút — `createRedisCluster()` và `createRedisSentinel()` — và `DockerTestManager` là driver cấp thấp hơn mà hai trình quản lý kia sử dụng.

Đối với lệnh container, hãy truyền một mảng để giữ nguyên từng tham số nguyên văn, bao gồm cả chuỗi rỗng: `command: ['redis-server', '--save', '']`. Việc truyền một chuỗi sẽ chủ đích chạy qua `sh -c`; tuyệt đối không nội suy các giá trị không đáng tin cậy vào dạng đó. Quá trình khởi chạy Docker diễn ra bất đồng bộ để một nút không thể chặn bước kiểm tra sẵn sàng của nút khác. Nếu việc tạo cluster thất bại, tiện ích sẽ chờ mọi tiến trình tạo đã khởi chạy hoàn tất, dọn dẹp tất cả các nút được trả về và xóa mạng riêng của nó. Cả lỗi khởi chạy lẫn lỗi dọn dẹp đều được hiển thị cùng nhau.

## Tiện ích đo hiệu năng — `@omnitron-dev/testing/performance` {#performance-helpers--omnitron-devtestingperformance}

```typescript
import { PerfTimer, MemoryLeakDetector } from '@omnitron-dev/testing/performance';

const timer = new PerfTimer();
timer.mark('start');
await parse(LARGE_INPUT);
timer.mark('end');

expect(timer.measure('parse', 'start', 'end')).toBeLessThan(50);
// Repeated runs: timer.getAverage('parse'), timer.getPercentile('parse', 95)
```

Một giá trị phân vị (percentile) qua nhiều lần chạy lặp lại là dạng đo hữu ích ở đây: một phép đo thời gian thực (wall-clock) đơn lẻ đem so sánh với một ngưỡng mili-giây cố định sẽ phản ánh hiệu năng của máy chạy nhiều không kém gì bản thân mã nguồn.

## Tiện ích biến môi trường — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

Các endpoint dùng chung cho ngăn xếp kiểm thử. Các cổng được đặt cố tình khác với cổng mặc định để một lần chạy kiểm thử không thể kết nối nhầm tới Redis hoặc Postgres cá nhân của lập trình viên:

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

Mọi giá trị đều có thể ghi đè thông qua biến môi trường tương ứng (`TEST_REDIS_HOST`, `TEST_REDIS_PORT`, `TEST_POSTGRES_*`).

Hãy sử dụng `TEST_POSTGRES_URL` dùng chung trong các bài kiểm thử cơ sở dữ liệu thay vì lặp lại một cổng cố định. Biến `TEST_POSTGRES_URL` được chỉ định tường minh sẽ được ưu tiên; biến CI `TEST_DATABASE_URL` hiện có vẫn được trình phân giải dùng chung chấp nhận. `testPostgresUrl(name)` chỉ thay đổi tên cơ sở dữ liệu và giữ nguyên máy chủ, thông tin xác thực cũng như các tùy chọn truy vấn đã chọn. Các phép kiểm tra tích hợp PostgreSQL của Omnitron sẽ làm CI thất bại khi dịch vụ kiểm thử đó không khả dụng. Các lần chạy cục bộ sẽ báo cáo các bộ kiểm thử bị ảnh hưởng ở trạng thái bị bỏ qua (skipped) và giải thích cách khởi chạy hạ tầng kiểm thử.

Các bài kiểm thử workspace sử dụng chế độ môi trường nghiêm ngặt (strict environment mode) của Turbo. Các thiết lập `TEST_*`, `OMNITRON_TEST_*`, `OMNITRON_HOME` và `USE_MOCK_REDIS` đã khai báo sẽ đi vào các tiến trình kiểm thử và ảnh hưởng đến khóa cache của chúng. Cấu hình kết nối Docker và thư mục tạm được truyền qua một cách tường minh. Do đó, một cổng kiểm thử tùy chỉnh sẽ chọn cùng một endpoint dù chạy kiểm thử trực tiếp trong từng gói hay bằng lệnh toàn workspace.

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

Khi các bài kiểm thử bật globals, hãy khai báo `"types": ["node", "vitest/globals"]` trong cấu hình TypeScript của chúng. Cơ chế phân giải gói hỗ trợ cả bố cục phụ thuộc gộp (hoisted) và cô lập (isolated); việc include tường minh `node_modules/vitest/globals.d.ts` sẽ mặc định giả sử một bố cục duy nhất. Omnitron chia sẻ các tùy chọn này thông qua `tsconfig.vitest.json`. Hãy giữ `tsBuildInfoFile` của kiểm thử tách biệt với cache build để các lần kiểm tra tăng dần (incremental checks) không thể tái sử dụng chẩn đoán từ một tập tệp khác.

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

Cùng một mã nguồn, ba runtime, các phép khẳng định giống hệt nhau.

## Thực hành tốt nhất {#best-practices}

- **Dùng `createTestApp`** cho mọi bài kiểm thử chạm tới nhiều module — hàm này xử lý vòng đời đúng chuẩn.
- **Ghi đè ở các ranh giới**, không ghi đè ở tầng giữa. Hãy ghi đè mailer (ranh giới bên ngoài), đừng ghi đè một dịch vụ nội bộ.
- **`database: 'memory'`** cho các bài kiểm thử module mang tính đơn vị (unit); **`'rollback'`** khi hành vi phụ thuộc vào ngữ nghĩa Postgres thật (RLS, advisory locks, truy vấn jsonb).
- **`waitForEvent`** cho các phép khẳng định bất đồng bộ; tránh dùng `setTimeout`.
- **Dùng `expectThrowsAsync`** thay cho `try/catch + expect.fail` — dễ đọc hơn và thu thập được nhiều thông tin hơn.

## Các phản mẫu (Anti-patterns) cần tránh {#anti-patterns}

- **Dùng sleep để chờ promise resolve.** Hãy dùng `flushPromises` hoặc `eventually`.
- **Dùng chung `Application` giữa các bài kiểm thử** mà không đặt lại (reset) đúng cách. Trạng thái DI bị thay đổi sẽ gây rò rỉ.
- **Dùng mạng thật trong kiểm thử đơn vị.** Hãy dùng mock; dành mạng thật cho kiểm thử tích hợp / E2E.
- **Các bài kiểm thử phụ thuộc vào thứ tự chạy.** Vitest chạy song song; một bài kiểm thử phụ thuộc thứ tự là mầm mống lỗi chập chờn (flake) trong tương lai.

## Xem thêm {#see-also}

- [Tổng quan về kiểm thử](./index.md) — mô hình kim tự tháp + khi nào dùng gì
- [Các mẫu kiểm thử tích hợp](./integration.md) — các công thức dùng `Application.create`
- [Kiểm thử đa runtime](./cross-runtime.md) — Node + Bun + Deno
- [Kiểm thử thành phần React](./react.md) — các mẫu dùng `TestNetronProvider`
- [common — tiện ích Promise](../utilities/common.md#promise-helpers) — các khối nền tảng mà `testing` xây dựng trên đó
