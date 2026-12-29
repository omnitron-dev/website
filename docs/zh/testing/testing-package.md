---
sidebar_position: 2
id: "zh/testing/testing-package"
slug: "/zh/docs/testing/testing-package"
title: "@omnitron-dev/testing 测试包"
description: "跨运行时测试工具——异步辅助函数、运行时适配器与模拟类型。"
locale: "zh"
canonicalId: "testing/testing-package"
canonicalSha256: "56cfaefa4a026bd2"
---

# @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

跨运行时测试辅助工具。同一份测试源码可直接在 **Vitest**（Node）、**`bun:test`**（Bun 上的 `bun test`）以及 **Deno test** 上运行。提供类型化的模拟（mock）原语、异步辅助函数、运行时检测以及 Titan 专属的测试胶水代码。

已对照 `packages/testing/src/` 验证。

## 包含内容 {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — 用于测试的 Promise + 定时器 + 事件辅助函数
- `docker/` — 用于在测试中启动 Postgres / Redis 的辅助函数
- `helpers/` — 通用测试辅助函数
- `performance/` — 基准测试与延迟工具
- `runtime/` — 运行时适配器（Node/Vitest、Bun、Deno）
- `titan/` — Titan 专属测试工具（Application、DI 覆写）
- `env.ts` — 测试环境辅助函数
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

对于 `describe`、`it`、`test`、`expect`、四个生命周期钩子以及核心 `vi` 模拟功能（`fn`、`spyOn`、`isMockFunction` 及定时器方法），同一条测试代码路径无需修改即可在 Node（通过 Vitest）、Bun（通过 `bun:test`）和 Deno（通过 `Deno.test`）上运行——这一点由该包在三大运行时上的适配器接口测试提供保障。（诸如模块模拟等仅限 Vitest 的高级 API 仍专属于 Node/Vitest。）

**模拟定时器注意事项：** `fakeTimers` 可在 Node/Vitest 和 Deno（`FakeTime`）上正常工作，但在 **Bun** 上，`fakeTimers` 会委托给 `timerUtils`，在 `v0.4.43` 中表现为静默空操作（no-op）（请通过 `supportsFakeTimers()` / `skipIfNoFakeTimers()` 进行检查）。根模块导出的运行时工具还包括 `isNode`、`isBun`、`isDeno`、`isVitest`、`normalizeGlobalChecks`、`expectAsync`、`sleep`、`timerUtils`、`setupFakeTimers`、`teardownFakeTimers`、`advanceTimersByTime`、`clearAllTimers`，以及直接的适配器子路径 `./runtime/vitest`、`./runtime/node`、`./runtime/bun` 和 `./runtime/deno`。

## 类型化模拟函数 {#typed-mock-function}

```typescript
import type { MockFunction } from '@omnitron-dev/testing';

const fetchMock: MockFunction<typeof fetch> = vi.fn();

fetchMock.mockResolvedValue(new Response('hello'));
await someCode(fetchMock);

expect(fetchMock).toHaveBeenCalledWith('/api/foo');
expect(fetchMock.mock.calls).toHaveLength(1);
expect(fetchMock.mock.lastCall()).toEqual(['/api/foo']);
```

`MockFunction<T>` 会保留 `T` 的类型信息，因此 `mock.calls[0]` 是推导出的参数元组类型，而不是 `any[]`。

## 异步辅助函数 — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

同时也会从包根路径重新导出。

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

持续轮询直到断言条件为真，或在超时后抛出错误：

```typescript
import { waitFor } from '@omnitron-dev/testing';

await waitFor(() => queue.size === 0, {
  timeout: 5_000,
  interval: 50,
  message: 'queue did not drain',
});
```

默认值：超时时间 5 秒，轮询间隔 50 毫秒，错误消息 `'Condition not met'`。`waitForCondition(fn, timeout, interval)` 使用位置参数执行相同的检查。

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

同时等待事件发射器上的多个事件，并按请求的顺序返回各自的事件负载（payload）：

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` 与 `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy` 会记录单个事件的每一次负载，并返回 `{ events, clear }`。`EventCollector` 对多个事件执行相同操作，并额外提供断言方法：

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

用于注册监听器并在一次调用中全部移除——测试套件出现内存泄漏的常见原因就是有监听器未被解绑：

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

`RetryOptions` 的结构为 `{ retries?, delay?, backoff?, onRetry? }`。`retries` 默认值为 3，因此即使传入了不被识别的键，调用仍会执行三次并看似正常运行——本页面此前曾误写为 `{ attempts: 3 }`，该字段实际上根本不会被读取。

`onRetry(error, attempt)` 会在重试间隙触发；当不稳定（flaky）的测试需要说明**为何**触发重试，而不仅仅是报告最终通过时，就应当使用这个钩子。

### `createDeferred()` / `defer()` — 从外部解决的 Promise {#createdeferred--defer--a-promise-resolved-from-outside}

同一思路的两种形态，区别在于返回的对象：

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()` 返回纯粹的 `Deferred<T>`——即 `{ promise, resolve, reject }`，不涉及类封装。`createDeferred()` 返回 `DeferredPromise<T>`，仅多了一项功能：`isSettled` getter。

这就是全部差异所在。之所以值得明确说明，是因为直觉上的猜测往往是错的：对**两者**而言，第二次调用 `resolve` 都会被忽略——这是普通 Promise 的固有语义，并非该类额外添加的行为。该类真正增加的能力是：无需 `await` 即可**查询**该 Promise 是否已经敲定（settled），当测试需要断言某事**尚未**发生时就会用到它。

除非你需要查询这个状态，否则直接使用 `defer()` 即可。

当测试必须等待回调发出信号时，两者都是正确的选择；但若某个条件只需轮询即可判断，使用它们就是错误的——`waitFor` 正是为此而生，而且在事件永远不会到达时也不会留下悬空的 Promise。

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

收集单个事件的多次触发，直到 `condition(events)` 返回 `true`，然后以收集到的事件列表解析返回。上面的 `waitForEvents` 等待的是**每个**指定事件各触发一次；而本函数等待的是**单个**事件触发至满足条件所需的次数。

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

确定性地推进时间，而无需真实休眠等待（提供 `install()`、`restore()`、`tick(ms)`、`getCurrentTime()`、`getPendingCount()`、`clearAll()`、`reset()`；注意 `setInterval` 是通过递归 `setTimeout` 模拟实现的）。

## 错误类 — `errors.ts` {#errors--errorsts}

该包导出了自有的错误类：

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

`TimeoutError` 由等待、超时和事件辅助函数抛出；`NotFoundError` 由 `PerfTimer.measure` 抛出；`RetryError` 是导出供使用方调用的错误类（`retry()` 会直接重新抛出 `fn` 最后抛出的原始错误，而不会将其包装为 `RetryError`）。

若要断言某次调用会拒绝（reject），请使用 `@omnitron-dev/testing/helpers` 中的 `assertRejects`：

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), NotFoundError);
```

请务必传入预期的字符串、正则表达式或错误构造函数作为第二个参数（在 `v0.4.43` 中若省略 `expectedError`，存在一个缺陷：已兑现 Promise 所触发的断言错误会被捕获并吞掉）。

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

const dir = createTempDir();             // synchronous (returns path)
afterEach(() => cleanupTempDir(dir));    // synchronous

const restore = suppressConsole();       // silence console.* for one test
restore();

await withFixture(myFixture, async (instance) => { /* … */ });
```

对于穷举式状态机测试，`verifyFiniteTraces(model, subject, bounds)` 会针对 `FiniteTraceModel` 探索有界动作轨迹（`readTraceBounds()` 用于读取环境边界），而 `recordTraceReceipt(report)` 则会写入可验证的轨迹回执。

## Titan 专属胶水代码 — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

使用你的模块、提供者（provider）和模拟对象构建容器，并可基于此创建 `Application`：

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

`TestModule` 还暴露了 `mock()`、`stub()`、`override(token).useValue / useClass / useFactory`、`spy()`、`get()`、`resetMocks()`、`clearMocks()` 和 `restore()`。

:::warning{title="`v0.4.43` 中的 `TestModule.createApplication()`"}
`createApplication()` 并**不会**启动应用，并且在 `v0.4.43` 中它会尝试重新赋值 `Application` 上仅具 getter 的 `container` 属性（在 ESM 严格模式下会抛出 `TypeError: Cannot set property container of #<Application> which has only a getter`）。请将 `createTestModule` 保留用于通过 `mod.getContainer()` 进行的容器级测试；当测试需要完整的 `Application` 生命周期时，请使用 `Application.create({ modules, providers, disableGracefulShutdown: true })`。
:::

`testModule()` 实现相同的功能，但采用了流式构建器 API（`withModule`、`withProvider`、`withMock`、`withConfig`、`withAutoMock`）：

```typescript
const mod = testModule()
  .withModule(new AppModule())
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

当你需要直接使用 Application 本身时，这是一个更轻量的封装（同时还暴露了 `TestApplication.create(rootModule, options?)`、`has()`、`getApplication()`、`getContainer()`、`addCleanup()`、`spyOn()` 和 `mock()`）：

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

请注意 `TestApplication` 在 `v0.4.43` 中的两个注意事项：`bootstrap()` 会传入 `gracefulShutdown: false`（而 `Application` 会忽略该项，转而采用 `disableGracefulShutdown` / `processHandlers`），且 `override()` 会访问不存在的 `container.bindings` 映射（导致 `TypeError`）；请改用 `Application.create({ modules, providers })` 传入覆写配置。

### 夹具（Fixtures） {#fixtures}

`TestSchemas`、`TestConfigs`、`TestRedisConfigs`、`TestModules`、`TestData` 和 `TestTiming` 是针对常见结构的现成测试夹具——详见 `packages/testing/src/titan/test-fixtures.ts`。

### 数据库测试、模拟对象与测试工具套件 {#database-testing-mocks-and-harnesses}

`@omnitron-dev/testing/titan` 还导出了用于数据库、核心服务模拟、进程管理器测试套件和 DI 容器检查的高级辅助工具：

| 领域 | 导出内容 |
| --- | --- |
| **数据库测试** | `DatabaseTestingModule`（`forTest`、`createIsolatedModule`）、`DatabaseTestingService`、`DATABASE_TESTING_SERVICE`、`createTestDatabase`、`withTestDatabase`、`createTestDatabaseConfigs`、`cleanupTestDatabaseConfigs`、`getRecommendedTestDatabase`、`isDockerAvailable` |
| **服务模拟** | `createMockLogger`、`createMockConfigService`、`createMockRedisManager`、`createMockRedisClient`、`createMockSchedulerService`、`createMockEventBus` |
| **Redis 夹具** | `createRedisTestFixture`、`cleanupRedisTestFixture`、`waitForRedis`、`createMockRedis`、`resolveTestRedisEndpoint`、`RedisPerformanceTester` |
| **进程管理器** | `TestProcessManager`、`createTestProcessManager`、`MockProcessSpawner`、`AdvancedMockProcessSpawner`、`SimpleMockProcessSpawner`、`MockWorker`、`MockNetronClient`、`MockWorkerHandle` |
| **DI 测试工具套件与断言** | `TestContainer`、`createTestContainer`、`createIsolatedTestContainer`、`TestHarness`、`createTestHarness`、`MockProvider`、`SpyProvider`、`StubProvider`、`assertThrows`、`expectResolution`、`expectRejection`、`expectDependency`、`expectLifecycle` |
| **Nexus DI 与容器工具** | `createNexusTestContainer`、`createNexusTestModule`、`NexusTestModule`、`NexusTestModuleBuilder`、`MockProviderDI`、`createMockProvider`、`createAutoMockProvider`、`CallCountExpectation`、`CallArgumentsExpectation`、`NeverCalledExpectation`、`SnapshotContainer`、`IsolatedContainer`、`createTestProvider`、`createTestFactoryProvider`、`createTestClassProvider`、`createTestToken`、`verifyContainerState`、`cleanupTest`、`createTestSuite`、`registerModuleProviders`、`registerProvider`、`createSimpleTestContainer`、`resolveFromModule`、`hasProvider`、`getModuleTokens`、`MockContainer` |

:::note{title="与 `@omnitron-dev/testing/async` 的命名冲突"}
`@omnitron-dev/testing/titan` 重新导出了 Nexus 自带的 `waitFor(condition, timeout?, interval?)`（位置参数，抛出普通 `Error`）和 `createDeferred()`（不带 `isSettled` 的普通 `{ promise, resolve, reject }`），它们与 `@omnitron-dev/testing` 及 `@omnitron-dev/testing/async` 导出的基于 `WaitOptions` 的 `waitFor` 和返回 `DeferredPromise` 的 `createDeferred` 有所不同。
:::

具体的 `DatabaseTestingModule.forTest` 和 `withTestDatabase` 示例请参阅[集成模式](./integration.md#database-integration)。

## Docker 辅助工具 — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

当集成测试需要真实服务时，可以使用数据库和 Redis 辅助工具。每个工厂都会返回一个带有已分配端口和 `cleanup()` 方法的 `DockerContainer`。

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

使用 `port: 'auto'` 时，请从 `container.ports.get(6379)` 读取分配的回环端口。PostgreSQL 和 MySQL 就绪探测使用 TCP，因此临时的初始化套接字不会将数据库误标为就绪。同时指定了 `port` 和 `healthcheck` 的自定义 `waitFor` 会等待这两个条件同时满足。

请为并行测试选择不同的名称。名称冲突会在辅助工具触及现有容器之前失败。清理操作会根据管理器创建的 Docker ID 进行处理。你可以按名称将测试附加到现有网络，该网络仍归其所有者保留。

在 Omnitron 仓库中，`pnpm test:ci` 会启动一个专用的 Compose 项目，运行工作区测试套件，并移除该项目的测试资源。启动、测试套件或清理失败时都会返回非零退出状态码。在同一主机上运行两个测试套件时，请按照根 Compose 文件中的说明分配不同的测试端口。

`RedisTestManager` 还可以构建多节点拓扑——`createRedisCluster()`、`createRedisSentinel()` 以及托管生命周期辅助函数 `withRedis`、`withRedisCluster`、`withRedisSentinel`——而 `DatabaseTestManager` 还额外提供了 `createMySQLContainer`、`createMariaDBContainer`、`withPostgres` 和 `withMySQL`，它们共同基于更底层的驱动 `DockerTestManager`（`withContainer` 等）。

对于容器命令，请传入数组以保留字面量参数（包括空字符串）：`command: ['redis-server', '--save', '']`。传入字符串会刻意通过 `sh -c` 执行；切勿将不受信任的值插值到该形式中。Docker 启动是异步运行的，因此一个节点不会阻塞另一个节点的就绪检查。如果集群创建失败，辅助工具会等待所有已发起的创建完成，清理所有已返回的节点，并移除其自身创建的网络。启动失败和清理失败都会一并呈现。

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

这里真正有用的是多次重复运行的百分位数：将单次挂钟时间测量值与固定毫秒阈值进行比较，测量的往往更多是机器性能而非代码本身。`MemoryLeakDetector`（`measure()`、`hasLeak(threshold?)`、`getTrend()`、`reset()`）用于跨迭代追踪堆内存增长（请使用 `--expose-gc` 运行 Node 以获得准确读数）。

## 环境变量辅助工具 — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

测试技术栈的共享端点。端口刻意与默认端口区分开来，以防止测试运行连接到开发者自己的 Redis 或 Postgres：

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

每个值都可以通过对应的环境变量覆盖（`TEST_REDIS_HOST`、`TEST_REDIS_PORT`、`TEST_POSTGRES_HOST`、`TEST_POSTGRES_PORT`、`TEST_POSTGRES_USER`、`TEST_POSTGRES_PASSWORD`、`TEST_POSTGRES_DB`——每一项也都作为常量从 `@omnitron-dev/testing/env` 导出）。

在数据库测试中请使用共享的 `TEST_POSTGRES_URL`，而不是重复硬编码固定端口。显式设置的 `TEST_POSTGRES_URL` 优先级更高；共享解析器仍然接受现有的 `TEST_DATABASE_URL` CI 变量。`testPostgresUrl(name)` 仅更改数据库名称，并保留所选的服务器、凭据和查询选项。当该测试服务不可用时，Omnitron 的 PostgreSQL 集成探测会使 CI 失败；而在本地运行中，受影响的测试套件会报告为已跳过，并说明如何启动测试基础设施。

工作区测试使用 Turbo 的严格环境模式。已声明的 `TEST_*`、`OMNITRON_TEST_*`、`OMNITRON_HOME` 和 `USE_MOCK_REDIS` 设置会传递到测试进程并影响其缓存键。Docker 连接设置和临时目录会显式透传。因此，无论是在直接运行包测试还是完整的 workspace 命令中，自定义测试端口都会选择相同的端点。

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

> **`loadRuntimeAdapter()` 注意事项：** Node 运行时适配器会读取
> `global.describe`、`global.test`、`global.it`、`global.expect` 和
> `global.vi`。调用 `loadRuntimeAdapter()` 的测试套件必须在 Vitest 配置中启用
> `globals: true`（或在仅限 Node 的测试套件中显式导入 Vitest）。

当测试启用 globals 时，请在 TypeScript 配置中声明 `"types": ["node", "vitest/globals"]`。包解析同时支持提升（hoisted）和隔离（isolated）两种依赖布局，而显式包含 `node_modules/vitest/globals.d.ts` 则假定了其中一种布局。Omnitron 通过 `tsconfig.vitest.json` 共享这些选项。请将测试的 `tsBuildInfoFile` 与构建缓存分开，以免增量检查复用来自不同文件集的诊断信息。

## 跨运行时测试 — Node + Bun + Deno {#cross-runtime-tests--node--bun--deno}

```typescript
// test/cross.test.ts (same file)
import { loadRuntimeAdapter } from '@omnitron-dev/testing';

const t = await loadRuntimeAdapter();

t.test('runs everywhere', () => {
  t.expect(1 + 1).toBe(2);
});
```

运行方式：

```bash
vitest run test/cross.test.ts            # Node
bun test test/cross.test.ts              # Bun
deno test test/cross.test.ts             # Deno
```

同一份源码，三种运行时，完全一致的断言。

## 最佳实践 {#best-practices}

- **对于涉及多个模块的测试，请使用 `createTestModule`（或 `TestApplication`）**——它会连接真实的 DI，并通过 `cleanup()` 干净地销毁。
- **在边界处覆写**，而不是在中间环节。覆写邮件发送器（外部边界），不要覆写内部服务。
- **选择合适的数据库辅助工具：** 需要快速 SQLite 测试时使用 `createTestDatabase({ forceSqlite: true })` 或 `withTestDatabase`；当行为依赖于真实 Postgres 语义（RLS、咨询锁、jsonb）时，请基于 `TEST_POSTGRES_URL` 使用 `DatabaseTestingModule.forTest` 或 `DatabaseTestManager.createPostgresContainer`。
- **使用 `waitForEvents` / `createEventSpy`** 进行事件断言；避免使用 `setTimeout`。
- **使用 `assertRejects`（`@omnitron-dev/testing/helpers`）或 `assertThrows`（`@omnitron-dev/testing/titan`）** 代替 `try/catch + expect.fail`——可读性更强，能捕获更多信息。

## 反模式 {#anti-patterns}

- **通过休眠等待 Promise 兑现。** 请改用 `flushPromises`、`waitFor` 或 `waitForCondition`。
- **在测试间共享 `Application`** 却未进行适当重置。变更后的 DI 状态会发生泄漏。
- **在单元测试中使用真实网络。** 请使用 Mock；将真实网络留给集成测试或端到端（E2E）测试。
- **依赖执行顺序的测试。** Vitest 会并行执行测试；依赖顺序的测试日后必然会成为不稳定测试（flake）。

## 另请参阅 {#see-also}

- [测试概览](./index.md) — 测试金字塔与各工具的适用场景
- [集成测试模式](./integration.md) — `createTestModule` 与数据库配方
- [跨运行时测试](./cross-runtime.md) — Node + Bun + Deno
- [React 组件测试](./react.md) — `TestNetronProvider` 模式
- [common — Promise 辅助工具](../utilities/common.md#promise-helpers) — `testing` 所基于的基础构建块
