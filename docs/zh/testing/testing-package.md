---
sidebar_position: 2
id: "zh/testing/testing-package"
slug: "/zh/docs/testing/testing-package"
title: "@omnitron-dev/testing 测试工具包"
description: "跨运行时测试工具——提供异步辅助函数、运行时适配器与 Mock 类型。"
locale: "zh"
canonicalId: "testing/testing-package"
canonicalSha256: "55742b6b4e59350c"
---

# @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

跨运行时测试工具函数。同一套测试源码可同时运行在 **Vitest**（Node + Bun）和 **Deno test** 上，提供类型化 Mock 原语、异步辅助函数、运行时检测以及 Titan 专用测试粘合工具。

已对照 `packages/testing/src/` 验证。

## 包含内容 {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — 测试用 Promise、定时器与事件辅助函数
- `docker/` — 用于在测试中启动 Postgres / Redis 的辅助工具
- `helpers/` — 通用测试辅助函数
- `performance/` — 基准测试与延迟测量工具
- `runtime/` — 运行时适配器（Node/Vitest、Bun、Deno）
- `titan/` — Titan 专用测试工具（Application、DI 覆写）
- `env.ts` — 测试环境辅助函数
- `errors.ts` — 错误匹配辅助函数
- `globals.d.ts` — Vitest / Jest 全局声明（无需导入）
:::

## 运行时检测 {#runtime-detection}

```typescript
import { RUNTIME, loadRuntimeAdapter } from '@omnitron-dev/testing';

RUNTIME;                        // 'node' | 'bun' | 'deno'

const adapter = await loadRuntimeAdapter();
adapter.test('my test', () => { /* ... */ });
adapter.expect(actual).toBe(expected);
```

对于 `describe`、`it`、`test`、`expect`、四个生命周期钩子以及 `fakeTimers`，同一份测试代码路径无需修改即可运行在 Node + Bun（通过 Vitest）和 Deno（通过 Deno 原生 `Deno.test`）上——一旦三个适配器出现行为偏离，包内的接口一致性测试就会失败。

**Mock 功能是个例外**：在 Node 和 Bun 上使用的是 `vi`，而在 Deno 上使用的是 `mockFn`。如果测试中用到了 Mock，则该部分无法直接跨运行时复用。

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

`MockFunction<T>` 会保留 `T` 的类型信息，因此 `mock.calls[0]` 的类型是推断出的参数元组，而不是 `any[]`。

## 异步辅助函数 — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

这些函数也会从包根路径重新导出。

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

持续轮询直到断言条件为真，或在到达截止时间时抛出异常：

```typescript
import { waitFor } from '@omnitron-dev/testing';

await waitFor(() => queue.size === 0, {
  timeout: 5_000,
  interval: 50,
  message: 'queue did not drain',
});
```

默认值：5 秒超时、50 毫秒间隔、错误消息 `'Condition not met'`。`waitForCondition(fn, timeout, interval)` 使用位置参数执行相同的检查。

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

同时等待事件发射器上的多个事件，并按请求的顺序返回各自的载荷（payload）：

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` 与 `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy` 会记录单个事件的所有载荷，并返回 `{ events, clear }`。`EventCollector` 可同时处理多个事件，并附加了断言方法：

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

注册监听器，并在一次调用中将其全部移除——测试套件发生内存泄漏的常见原因就是有监听器未被解绑：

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

`RetryOptions` 的结构为 `{ retries?, delay?, backoff?, onRetry? }`。`retries` 默认值为 3，因此即使调用时传入了无法识别的键，函数仍会执行三次并看起来像是正常运行了——本文档此前曾错误地记录过 `{ attempts: 3 }`，实际上该键根本不会被读取。

`onRetry(error, attempt)` 会在重试间隔触发；当不稳定的测试需要说明**为何**重试而不仅仅是最终通过时，应当使用这个钩子。

### `createDeferred()` / `defer()` — 从外部解决的 Promise {#createdeferred--defer--a-promise-resolved-from-outside}

这是同一个思路的两种形态，区别在于返回的对象：

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()` 返回的是一个不带类封装的纯 `Deferred<T>` 对象——`{ promise, resolve, reject }`。`createDeferred()` 返回的则是 `DeferredPromise<T>`，仅多出一样东西：`isSettled` getter。

这就是全部区别，之所以值得明确说明，是因为凭直觉猜测往往会猜错。两者在第二次调用 `resolve` 时都会忽略它——这是标准 Promise 的固有语义，而非该类额外增加的行为。这个类真正新增的能力，是在不 `await` 该 Promise 的前提下**询问**它是否已经敲定（settled），这在测试需要断言“某事**尚未**发生”时非常有用。

除非确实需要查询该状态，否则请直接使用 `defer()`。

当测试必须等待回调发出的信号时，两者都是正确的选择；但如果条件本身可以直接轮询，则不应使用它们——`waitFor` 正是为此而设计的，而且在事件永远不会到达时也不会留下悬空的 Promise。

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

持续收集同一事件的发射结果，直到 `condition(events)` 返回 true，随后以这些结果兑现。上文的 `waitForEvents` 会等待**每个**指定事件各触发一次；而该函数则等待**单个**事件触发，直到满足 `condition` 要求的次数为止。

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

以确定性方式推进时间，从而替代实际的睡眠等待。

## 错误类型 — `errors.ts` {#errors--errorsts}

该包导出了上述辅助函数会抛出的自有错误类型：

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

若要断言某个调用会拒绝（reject），请使用 `@omnitron-dev/testing/helpers` 中的 `assertRejects`：

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), NotFoundError);
```

它接受字符串、正则表达式（RegExp）或错误构造函数作为匹配条件。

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

对于穷举式状态机测试，`verifyFiniteTraces(model, subject, bounds)` 会针对 `FiniteTraceModel` 探索有界动作轨迹（`readTraceBounds()` 用于读取环境边界），而 `recordTraceReceipt(report)` 则会写入可验证的轨迹回执。

## Titan 专用粘合工具 — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

使用你的模块、提供者和 Mock 构建一个容器，并可从中创建 `Application`：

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

`resetMocks()`、`clearMocks()` 和 `restore()` 用于在测试之间管理 Mock 状态；当测试需要完整的应用生命周期时，`createApplication()` 会返回一个已启动的 `Application`。

`testModule()` 提供相同的功能，但采用了流式构建器（fluent builder）风格：

```typescript
const mod = testModule()
  .withModule(new AppModule())
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

当你只需要直接使用 Application 本身时，可以使用这个更轻量的封装：

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

### 测试夹具 {#fixtures}

`TestSchemas`、`TestConfigs`、`TestRedisConfigs`、`TestModules`、`TestData` 和 `TestTiming` 是面向常见形态的现成夹具——参见 `packages/testing/src/titan/test-fixtures.ts`。

### 数据库测试、Mock 与测试工具集 {#database-testing-mocks-and-harnesses}

`@omnitron-dev/testing/titan` 还导出了用于数据库、核心服务 Mock、进程管理器测试套件及 DI 容器检查的高级辅助工具：

| 领域 | 导出内容 |
| --- | --- |
| **数据库测试** | `DatabaseTestingModule` (`forTest`, `createIsolatedModule`), `DatabaseTestingService`, `DATABASE_TESTING_SERVICE`, `createTestDatabase`, `withTestDatabase`, `createTestDatabaseConfigs`, `cleanupTestDatabaseConfigs`, `getRecommendedTestDatabase`, `isDockerAvailable` |
| **服务 Mock** | `createMockLogger`, `createMockConfigService`, `createMockRedisManager`, `createMockRedisClient`, `createMockSchedulerService`, `createMockEventBus` |
| **Redis 夹具** | `createRedisTestFixture`, `cleanupRedisTestFixture`, `waitForRedis`, `createMockRedis`, `resolveTestRedisEndpoint`, `RedisPerformanceTester` |
| **进程管理器** | `TestProcessManager`, `createTestProcessManager`, `MockProcessSpawner`, `AdvancedMockProcessSpawner`, `SimpleMockProcessSpawner`, `MockWorker`, `MockNetronClient`, `MockWorkerHandle` |
| **DI 测试工具集与断言** | `TestContainer`, `createTestContainer`, `createIsolatedTestContainer`, `TestHarness`, `createTestHarness`, `MockProvider`, `SpyProvider`, `StubProvider`, `assertThrows`, `expectResolution`, `expectRejection`, `expectDependency`, `expectLifecycle` |

有关 `DatabaseTestingModule.forTest` 和 `withTestDatabase` 的具体示例，请参阅[集成模式](./integration.md#database-integration)。

## Docker 辅助工具 — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

当集成测试需要真实服务时，可以使用数据库和 Redis 辅助工具。每个工厂函数都会返回一个 `DockerContainer`，其中包含分配的端口以及一个 `cleanup()` 方法。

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

配置 `port: 'auto'` 时，可通过 `container.ports.get(6379)` 读取分配的回环端口。PostgreSQL 和 MySQL 的就绪探针使用 TCP 检查，以避免临时初始化套接字误将数据库标记为就绪。如果自定义 `waitFor` 同时指定了 `port` 和 `healthcheck`，则会等待这两个条件同时满足。

并行测试请使用不同的容器名称。名称冲突会在辅助工具接触现有容器之前直接失败。清理操作会根据管理器创建的 Docker ID 进行定位。你可以按名称将测试附加到现有网络，且该网络仍归其所有者管理，不会被一并移除。

在 Omnitron 仓库中，`pnpm test:ci` 会启动一个专用的 Compose 项目，运行工作区测试套件，然后清理该项目的测试资源。任何启动、测试或清理阶段的失败都会返回非零退出状态码。在同一台主机上同时运行两个测试套件时，请按照根目录 Compose 文件中的说明分配不同的测试端口。

`RedisTestManager` 还支持构建多节点拓扑——`createRedisCluster()` 和 `createRedisSentinel()`——而 `DockerTestManager` 则是另外两个管理器底层使用的驱动程序。

配置容器启动命令时，请传入数组以原样保留字面参数（包括空字符串）：`command: ['redis-server', '--save', '']`。传入字符串会刻意通过 `sh -c` 执行；切勿将不可信的值插值拼接进该形式中。Docker 容器启动是异步执行的，因此一个节点不会阻塞其他节点的就绪检查。如果集群创建失败，辅助工具会等待所有已发起的创建请求完成、清理所有已返回的节点，并移除自身创建的网络，同时保留启动失败和清理失败的错误信息以便排查。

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

在这里，更有意义的做法是统计多次运行后的百分位数（percentile）：将单次挂钟时间测量结果与固定毫秒上限做比较，测出的往往更多是机器性能而非代码表现。

## 环境变量辅助工具 — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

测试技术栈共用的服务端点配置。端口刻意避开了默认端口，以免测试运行误连到开发者本地的 Redis 或 Postgres 实例：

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

所有配置值均可通过对应的环境变量覆写（`TEST_REDIS_HOST`、`TEST_REDIS_PORT`、`TEST_POSTGRES_*`）。

在数据库测试中请使用共享的 `TEST_POSTGRES_URL`，不要重复硬编码固定端口。显式设置的 `TEST_POSTGRES_URL` 优先级最高；共享解析器仍然兼容现有的 `TEST_DATABASE_URL` CI 变量。`testPostgresUrl(name)` 仅修改数据库名称，并保留所选的服务器、凭据及查询选项。当该测试服务不可用时，Omnitron 的 PostgreSQL 集成探针会在 CI 中报错失败；本地运行则会将其影响到的测试套件报告为已跳过，并提示如何启动测试基础设施。

工作区测试启用了 Turbo 的严格环境变量模式（strict environment mode）。声明的 `TEST_*`、`OMNITRON_TEST_*`、`OMNITRON_HOME` 和 `USE_MOCK_REDIS` 设置会传递给测试进程，并影响其缓存键。Docker 连接设置与临时目录也会显式透传。因此，自定义的测试端口在直接运行单个包测试和运行完整工作区命令时会指向相同的端点。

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
    globals:       false,             // explicit imports; set `true` in suites using `loadRuntimeAdapter()`
  },
});
```

> **`loadRuntimeAdapter()` 注意事项：** Node 运行时适配器会读取 `global.describe`、`global.test`、`global.it`、`global.expect` 和 `global.vi`。调用 `loadRuntimeAdapter()` 的测试套件必须在 Vitest 配置中启用 `globals: true`（或在仅限 Node 的测试套件中显式导入 Vitest API）。

当测试启用全局变量时，请在 TypeScript 配置中声明 `"types": ["node", "vitest/globals"]`。包解析同时支持提升（hoisted）和隔离（isolated）两种依赖布局；显式包含 `node_modules/vitest/globals.d.ts` 则默认假定了某一种布局。Omnitron 通过 `tsconfig.vitest.json` 共享这些选项。请将测试的 `tsBuildInfoFile` 与构建缓存分开存放，避免增量类型检查复用到来自不同文件集合的诊断结果。

## 跨运行时测试 — Node + Bun + Deno {#cross-runtime-tests--node--bun--deno}

```typescript
// test/cross.test.ts (same file)
import { loadRuntimeAdapter } from '@omnitron-dev/testing';

const t = await loadRuntimeAdapter();

t.test('runs everywhere', () => {
  t.expect(1 + 1).toBe(2);
});
```

使用以下命令运行：

```bash
vitest run test/cross.test.ts            # Node
bun test test/cross.test.ts              # Bun
deno test test/cross.test.ts             # Deno
```

同一份源码，三种运行时，完全一致的断言。

## 最佳实践 {#best-practices}

- **对任何涉及多个模块的测试使用 `createTestModule`（或 `TestApplication`）**——它会装配真实的 DI，并通过 `cleanup()` 干净地清理资源。
- **在边界处进行覆写**，而不是在中间层。覆写邮件发送器（外部边界），不要覆写内部服务。
- **选择合适的数据库辅助工具：**对于快速 SQLite 测试，使用 `createTestDatabase({ forceSqlite: true })` 或 `withTestDatabase`；当行为依赖真实的 Postgres 语义（RLS、咨询锁、jsonb）时，则结合 `TEST_POSTGRES_URL` 或 `DatabaseTestManager.createPostgresContainer` 使用 `DatabaseTestingModule.forTest`。
- 使用 **`waitForEvents` / `createEventSpy`** 进行事件断言；避免使用 `setTimeout`。
- **使用 `assertRejects`（`@omnitron-dev/testing/helpers`）或 `assertThrows`（`@omnitron-dev/testing/titan`）**代替 `try/catch + expect.fail`——可读性更高，捕获的信息也更丰富。

## 反模式 {#anti-patterns}

- **通过休眠等待 Promise 解析完成。**请改用 `flushPromises`、`waitFor` 或 `waitForCondition`。
- **在测试之间共享 `Application`** 却未正确重置。被修改的 DI 状态会发生泄漏。
- **在单元测试中使用真实网络。**应使用 Mock；将真实网络留给集成测试或端到端测试。
- **依赖执行顺序的测试。**Vitest 会并行执行测试；依赖顺序的测试日后必然成为不稳定测试。

## 另请参阅 {#see-also}

- [测试概览](./index.md) — 测试金字塔与各层级的适用场景
- [集成测试模式](./integration.md) — `createTestModule` 与数据库实践方案
- [跨运行时测试](./cross-runtime.md) — Node + Bun + Deno
- [React 组件测试](./react.md) — `TestNetronProvider` 使用模式
- [common — Promise 辅助函数](../utilities/common.md#promise-helpers) — `testing` 所依赖的基础构建块
