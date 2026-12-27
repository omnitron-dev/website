---
sidebar_position: 2
id: "zh/testing/testing-package"
slug: "/zh/docs/testing/testing-package"
title: "@omnitron-dev/testing 测试工具包"
description: "跨运行时测试工具——异步辅助函数、运行时适配器与 Mock 类型。"
locale: "zh"
canonicalId: "testing/testing-package"
canonicalSha256: "d212061cef2802e7"
---

# @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

跨运行时测试辅助工具。同一份测试源码可运行在 **Vitest**（Node + Bun）和 **Deno test** 上，提供类型化 Mock 原语、异步辅助函数、运行时检测以及 Titan 专用测试粘合工具。

已对照 `packages/testing/src/` 验证。

## 内部结构 {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — 用于测试的 Promise + 定时器 + 事件辅助函数
- `docker/` — 用于在测试中启动 Postgres / Redis 的辅助工具
- `helpers/` — 通用测试辅助函数
- `performance/` — 基准测试与延迟测量工具
- `runtime/` — 运行时适配器（vitest / jest / bun / deno）
- `titan/` — Titan 专用测试工具（Application、DI 覆写）
- `env.ts` — 测试环境辅助工具
- `errors.ts` — 错误匹配辅助函数
- `globals.d.ts` — Vitest / Jest 全局类型声明（无需导入）
:::

## 运行时检测 {#runtime-detection}

```typescript
import { RUNTIME, loadRuntimeAdapter } from '@omnitron-dev/testing';

RUNTIME;                        // 'node' | 'bun' | 'deno'

const adapter = await loadRuntimeAdapter();
adapter.test('my test', () => { /* ... */ });
adapter.expect(actual).toBe(expected);
```

对于 `describe`、`it`、`test`、`expect`、四个生命周期钩子以及 `fakeTimers`，同一份测试代码路径无需修改即可运行在 Node + Bun（通过 Vitest）和 Deno（通过 Deno 原生 `Deno.test`）上——若三个适配器出现差异，包内的接口一致性测试将会失败。

**Mock 是唯一的例外**：在 Node 和 Bun 上使用 `vi`，而在 Deno 上使用 `mockFn`。如果你的测试用到了 Mock，该部分代码无法按原样跨运行时移植。

## 类型化 Mock 函数 {#typed-mock-function}

```typescript
import type { MockFunction } from '@omnitron-dev/testing';

const fetchMock: MockFunction<typeof fetch> = vi.fn();

fetchMock.mockResolvedValue(new Response('hello'));
await someCode(fetchMock);

expect(fetchMock).toHaveBeenCalledWith('/api/foo');
expect(fetchMock.mock.calls).toHaveLength(1);
expect(fetchMock.mock.lastCall()).toEqual(['/api/foo']);
```

`MockFunction<T>` 会保留 `T` 的类型，因此 `mock.calls[0]` 是推断出的参数元组类型，而不是 `any[]`。

## 异步辅助函数 — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

同时也会从包根目录重新导出。

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

轮询直至谓词返回真值，或在超时截止时抛出异常：

```typescript
import { waitFor } from '@omnitron-dev/testing';

await waitFor(() => queue.size === 0, {
  timeout: 5_000,
  interval: 50,
  message: 'queue did not drain',
});
```

默认值：超时 5 秒、轮询间隔 50 毫秒、错误消息 `'Condition not met'`。`waitForCondition(fn, timeout, interval)` 执行相同的检查，只是采用位置参数形式。

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

在事件发射器上同时等待多个事件，并按请求的顺序返回它们的负载数组：

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` 与 `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy` 记录单个事件的每一次负载，并返回 `{ events, clear }`。`EventCollector` 对多个事件执行相同操作，并额外提供了断言方法：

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

注册监听器，并在一次调用中移除所有已注册监听器——测试套件发生泄漏的常见原因就是存在未被解绑的监听器：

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

`RetryOptions` 的结构为 `{ retries?, delay?, backoff?, onRetry? }`。`retries` 默认值为 3，因此即使传入了未被识别的键，调用仍会执行三次并看似正常运作——本页此前曾错误地记录过 `{ attempts: 3 }`，该键根本不会被读取。

`onRetry(error, attempt)` 会在重试间隙触发；当不稳定的测试需要说明“为什么”重试，而不仅仅报告其最终通过时，应当使用这个钩子。

### `createDeferred()` / `defer()` — 从外部解析的 Promise {#createdeferred--defer--a-promise-resolved-from-outside}

同一思路的两种形态，区别在于返回值：

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()` 返回纯粹的 `Deferred<T>`——即 `{ promise, resolve, reject }`，不带类封装。`createDeferred()` 返回 `DeferredPromise<T>`，仅多了一项功能：`isSettled` getter。

这就是全部区别，之所以需要明确指出，是因为按直觉猜测很容易出错。两者都会忽略第二次 `resolve` 调用——这是标准的 Promise 语义，并非类封装额外添加的行为。该类真正增加的能力是：无需 await 即可查询 Promise 是否已经落定（settled），当测试需要断言某事“尚未发生”时就会用到它。

除非你需要查询这一状态，否则请使用 `defer()`。

当测试必须等待某个由回调发出信号的事件时，这两者都是正确的选择；而当条件本身可以直接轮询时，使用它们就不合适了——`waitFor` 正是为此而生，且在事件始终未到达时不会留下悬空的 Promise。

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

收集单一事件的多次触发，直到 `condition(events)` 返回 true 后将其一并解析返回。前文的 `waitForEvents` 是等待每个具名事件各触发一次；而该函数是等待同一事件触发直到满足条件为止。

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

以确定性方式推进时间，避免使用真实休眠等待。

## 错误类型 — `errors.ts` {#errors--errorsts}

本包导出自有错误类型，由上述辅助函数抛出：

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

如需断言某个调用被拒绝（reject），请使用 `@omnitron-dev/testing/helpers` 中的 `assertRejects`：

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), NotFoundError);
```

它支持传入字符串、正则表达式（RegExp）或错误构造函数。

## 通用辅助函数 — `@omnitron-dev/testing/helpers` {#generic-helpers--omnitron-devtestinghelpers}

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

针对穷举式状态机测试，`verifyFiniteTraces(model, subject, bounds)` 会对照 `FiniteTraceModel` 探索有界动作轨迹（`readTraceBounds()` 用于读取环境边界），而 `recordTraceReceipt(report)` 则用于写入可验证的轨迹回执。

## Titan 专用粘合工具 — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

使用你的模块、提供者和 Mock 构建容器，并可基于它创建 `Application`：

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

`resetMocks()`、`clearMocks()` 和 `restore()` 用于在测试之间管理 Mock 状态；当测试需要完整生命周期时，`createApplication()` 会返回一个已启动的 `Application`。

`testModule()` 提供相同的功能，但采用流式构建器（fluent builder）风格：

```typescript
const mod = testModule()
  .withModule(AppModule)
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

当你只需要 Application 本身时，这是一个更轻量的包装器：

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

### 测试夹具 {#fixtures}

`TestSchemas`、`TestConfigs`、`TestRedisConfigs`、`TestModules`、`TestData` 和 `TestTiming` 是针对常见结构的现成测试夹具——详见 `packages/testing/src/titan/test-fixtures.ts`。

### 数据库测试、Mock 与测试装置 {#database-testing-mocks-and-harnesses}

`@omnitron-dev/testing/titan` 还导出了用于数据库、核心服务 Mock、进程管理器测试套件及 DI 容器检查的高级辅助工具：

| 领域 | 导出内容 |
| --- | --- |
| **数据库测试** | `DatabaseTestingModule` (`forTest`, `createIsolatedModule`), `DatabaseTestingService`, `DATABASE_TESTING_SERVICE`, `createTestDatabase`, `withTestDatabase`, `createTestDatabaseConfigs`, `cleanupTestDatabaseConfigs`, `getRecommendedTestDatabase`, `isDockerAvailable` |
| **服务 Mock** | `createMockLogger`, `createMockConfigService`, `createMockRedisManager`, `createMockRedisClient`, `createMockSchedulerService`, `createMockEventBus` |
| **Redis 夹具** | `createRedisTestFixture`, `cleanupRedisTestFixture`, `waitForRedis`, `createMockRedis`, `resolveTestRedisEndpoint`, `RedisPerformanceTester` |
| **进程管理器** | `TestProcessManager`, `createTestProcessManager`, `MockProcessSpawner`, `AdvancedMockProcessSpawner`, `SimpleMockProcessSpawner`, `MockWorker`, `MockNetronClient`, `MockWorkerHandle` |
| **DI 测试装置与断言** | `TestContainer`, `createTestContainer`, `createIsolatedTestContainer`, `TestHarness`, `createTestHarness`, `MockProvider`, `SpyProvider`, `StubProvider`, `assertThrows`, `expectResolution`, `expectRejection`, `expectDependency`, `expectLifecycle` |

有关 `DatabaseTestingModule.forTest` 和 `withTestDatabase` 的具体示例，请参阅 [集成模式](./integration.md#database-integration)。

## Docker 辅助工具 — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

当集成测试需要真实服务时，可使用数据库和 Redis 辅助工具。每个工厂函数都会返回一个 `DockerContainer`，其中包含已分配的端口和 `cleanup()` 方法。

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

使用 `port: 'auto'` 时，可通过 `container.ports.get(6379)` 读取分配的回环端口。PostgreSQL 和 MySQL 的就绪探测使用 TCP，因此临时初始化套接字不会将数据库误判为已就绪。如果自定义的 `waitFor` 同时指定了 `port` 和 `healthcheck`，则会等待这两个条件都满足。

并行测试请选用不同的容器名称。名称冲突会在辅助工具接触现有容器之前直接失败。清理操作会根据管理器创建的 Docker ID 进行定位。你可以按名称将测试附加到已有网络，该网络仍归其所有者管理。

在 Omnitron 仓库中，`pnpm test:ci` 会启动一个专用的 Compose 项目、运行工作区测试套件，然后移除该项目的测试资源。如果启动、测试套件或清理失败，命令会返回非零退出状态码。在同一主机上运行两套测试时，请按照根 Compose 文件中的说明分配不同的测试端口。

`RedisTestManager` 还能构建多节点拓扑——`createRedisCluster()` 和 `createRedisSentinel()`——而 `DockerTestManager` 是前两者底层使用的驱动程序。

对于容器命令，请传入数组以保留字面参数（包括空字符串）：`command: ['redis-server', '--save', '']`。传入字符串会刻意经由 `sh -c` 执行；切勿将不受信任的值插值到该形式中。Docker 启动过程是异步运行的，因此一个节点不会阻塞另一个节点的就绪检查。如果集群创建失败，辅助工具会等待所有已发起的创建请求完成、清理所有返回的节点，并移除其自身创建的网络。启动失败与清理失败信息会一并保留并呈现。

## 性能辅助工具 — `@omnitron-dev/testing/performance` {#performance-helpers--omnitron-devtestingperformance}

```typescript
import { PerfTimer, MemoryLeakDetector } from '@omnitron-dev/testing/performance';

const timer = new PerfTimer();
timer.mark('start');
await parse(LARGE_INPUT);
timer.mark('end');

expect(timer.measure('parse', 'start', 'end')).toBeLessThan(50);
// Repeated runs: timer.getAverage('parse'), timer.getPercentile('parse', 95)
```

在此场景下，对多次运行计算百分位数才是有效的方式：将单次挂钟时间测量值与固定的毫秒阈值比较，测量出来的往往是机器性能而非代码本身。

## 环境变量辅助工具 — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

测试技术栈的共享端点。端口号刻意与默认端口区分开来，以免测试运行误连到开发者本地的 Redis 或 Postgres：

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

每个值都可以通过对应的环境变量（`TEST_REDIS_HOST`、`TEST_REDIS_PORT`、`TEST_POSTGRES_*`）进行覆盖。

在数据库测试中请使用共享的 `TEST_POSTGRES_URL`，不要重复硬编码固定端口。显式设置的 `TEST_POSTGRES_URL` 具有最高优先级；共享解析器仍兼容现有的 `TEST_DATABASE_URL` CI 变量。`testPostgresUrl(name)` 仅更改数据库名称，同时保留所选的服务器、凭据和查询选项。当该测试服务不可用时，Omnitron 的 PostgreSQL 集成探测会在 CI 中报错失败；而本地运行则会将受影响的测试套件标记为跳过，并说明如何启动测试基础设施。

工作区测试使用 Turbo 的严格环境变量模式。已声明的 `TEST_*`、`OMNITRON_TEST_*`、`OMNITRON_HOME` 和 `USE_MOCK_REDIS` 设置会传入测试进程，并影响其缓存键。Docker 连接设置和临时目录会显式透传。因此，自定义测试端口在单独的包测试和完整的工作区命令中都会选中相同的端点。

## Vitest 配置基线 {#vitest-configuration-baseline}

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

当测试启用全局 API 时，请在 TypeScript 配置中声明 `"types": ["node", "vitest/globals"]`。包解析同时支持提升式（hoisted）和隔离式（isolated）依赖布局；显式包含 `node_modules/vitest/globals.d.ts` 则假定了单一布局。Omnitron 通过 `tsconfig.vitest.json` 共享这些选项。请将测试的 `tsBuildInfoFile` 与构建缓存分开存放，以免增量类型检查复用来自不同文件集合的诊断信息。

## 跨运行时测试 — Node + Bun + Deno {#cross-runtime-tests--node--bun--deno}

```typescript
// test/cross.test.ts (same file)
import { loadRuntimeAdapter } from '@omnitron-dev/testing';

const t = await loadRuntimeAdapter();

t.test('runs everywhere', () => {
  t.expect(1 + 1).toBe(2);
});
```

运行命令：

```bash
vitest run test/cross.test.ts            # Node
bun test test/cross.test.ts              # Bun
deno test test/cross.test.ts             # Deno
```

同一份源码，三种运行时，完全一致的断言。

## 最佳实践 {#best-practices}

- 对于涉及多个模块的任何测试，**使用 `createTestModule`（或 `TestApplication`）**——它会连接真实的 DI，并通过 `cleanup()` 彻底清理销毁。
- **在边界处进行覆盖**，而不是在中间环节。应覆盖邮件发送器（外部边界），而不要覆盖内部服务。
- **选择合适的数据库辅助工具：** 对于快速的 SQLite 测试，使用 `createTestDatabase({ forceSqlite: true })` 或 `withTestDatabase`；当行为依赖于真实的 Postgres 语义（RLS、咨询锁、jsonb）时，则使用针对 `TEST_POSTGRES_URL` 的 `DatabaseTestingModule.forTest` 或 `DatabaseTestManager.createPostgresContainer`。
- 使用 **`waitForEvents` / `createEventSpy`** 进行事件断言；避免使用 `setTimeout`。
- **使用 `assertRejects`（`@omnitron-dev/testing/helpers`）或 `assertThrows`（`@omnitron-dev/testing/titan`）** 替代 `try/catch + expect.fail` —— 可读性更高，且能捕获更多信息。

## 反模式 {#anti-patterns}

- **通过休眠等待 Promise 解析。** 应使用 `flushPromises`、`waitFor` 或 `waitForCondition`。
- **在多个测试之间共享 `Application`** 而未进行适当重置。被修改的 DI 状态会发生泄漏。
- **在单元测试中使用真实网络。** 应使用模拟对象（mock）；仅在集成测试 / E2E 测试中使用真实网络。
- **依赖执行顺序的测试。** Vitest 会并行执行测试；依赖顺序的测试日后必然成为不稳定测试。

## 另请参阅 {#see-also}

- [测试概览](./index.md) — 测试金字塔与各工具适用场景
- [集成测试模式](./integration.md) — `createTestModule` 与数据库配置方案
- [跨运行时测试](./cross-runtime.md) — Node + Bun + Deno
- [React 组件测试](./react.md) — `TestNetronProvider` 模式
- [common — Promise 辅助函数](../utilities/common.md#promise-helpers) — `testing` 所依赖的基础构件
