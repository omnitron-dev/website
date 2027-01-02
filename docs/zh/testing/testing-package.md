---
sidebar_position: 2
id: "zh/testing/testing-package"
slug: "/zh/docs/testing/testing-package"
title: "@omnitron-dev/testing 测试工具包"
description: "跨运行时测试工具集 — 提供异步辅助函数、运行时适配器与 Mock 类型定义。"
locale: "zh"
canonicalId: "testing/testing-package"
canonicalSha256: "06c08da1d0dd730b"
---

# @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

跨运行时测试辅助工具。同一份测试源码可直接在 **Vitest**（Node）、**`bun:test`**（Bun 上的 `bun test`）以及 **Deno test** 上运行。提供类型化的 Mock 原语、异步辅助函数、运行时检测以及 Titan 专用的测试粘合工具。

已对照 `packages/testing/src/` 完成验证。

## 内容概览 {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — 用于测试的 Promise、定时器与事件辅助函数
- `docker/` — 用于在测试中启动 Postgres / Redis 的辅助工具
- `helpers/` — 通用测试辅助函数
- `performance/` — 基准测试与延迟测量工具
- `runtime/` — 运行时适配器（Node/Vitest、Bun、Deno）
- `titan/` — Titan 专用测试工具（Application、DI 覆写）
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

在 Node（通过 Vitest）、Bun（通过 `bun:test`）和 Deno（通过 `Deno.test`）上，同一段测试代码路径无需修改即可运行 `describe`、`it`、`test`、`expect`、四个生命周期钩子，以及核心 `vi` Mock API（`fn`、`spyOn`、`isMockFunction` 和定时器方法）——这一点由该包跨越三大运行时的适配器接口表面测试来强制保障。（诸如模块 Mock 等仅限 Vitest 的高级 API 仍专属于 Node/Vitest。）

**伪定时器（Fake timers）注意事项：** `fakeTimers` 在 Node/Vitest 和 Deno（`FakeTime`）上均可正常工作，但在 **Bun** 上，`fakeTimers` 会委托给 `timerUtils`，在 `v0.4.48` 中实际上是静默空操作（no-op）（请使用 `supportsFakeTimers()` / `skipIfNoFakeTimers()` 进行检查）。根路径的运行时导出还包括 `isNode`、`isBun`、`isDeno`、`isVitest`、`normalizeGlobalChecks`、`expectAsync`、`sleep`、`timerUtils`、`setupFakeTimers`、`teardownFakeTimers`、`advanceTimersByTime`、`clearAllTimers`，以及直接的适配器子路径 `./runtime/vitest`、`./runtime/node`、`./runtime/bun` 和 `./runtime/deno`。

## 类型化 Mock 函数 {#typed-mock-function}

```typescript
import { vi } from 'vitest';

const fetchMock = vi.fn<typeof fetch>();

fetchMock.mockResolvedValue(new Response('hello'));
await someCode(fetchMock);

expect(fetchMock).toHaveBeenCalledWith('/api/foo');
expect(fetchMock.mock.calls).toHaveLength(1);
expect(fetchMock.mock.calls.at(-1)).toEqual(['/api/foo']);
```

为了在 Node、Bun 和 Deno 上实现可移植的末次调用断言，请优先使用 `mock.calls.at(-1)`。请注意，导出的 `MockFunction<T>` 接口将 `mock.lastCall` 类型定义为函数（`() => Parameters<T> | undefined`，与 Deno 适配器保持一致），而 Vitest 的 `vi.fn()` 则将 `mock.lastCall` 暴露为数组属性（`Parameters<T> | undefined`），因此将 `vi.fn()` 直接赋值给 `MockFunction<T>` 或调用 `mock.lastCall()` 在 Vitest 上会失败。

## 异步辅助函数 — @omnitron-dev/testing/async {#async-helpers--omnitron-devtestingasync}

这些函数也会从包根路径重新导出。

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

持续轮询直到断言条件为真，或在超时截止时抛出错误：

```typescript
import { waitFor } from '@omnitron-dev/testing';

await waitFor(() => queue.size === 0, {
  timeout: 5_000,
  interval: 50,
  message: 'queue did not drain',
});
```

默认值：超时 5 秒、间隔 50 毫秒、错误消息 `'Condition not met'`。`waitForCondition(fn, timeout, interval)` 执行相同的检查，只是采用位置参数形式。

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

同时等待一个事件发射器上的多个事件，并按请求的顺序解析其载荷（在超时或注册失败时，会在 `finally` 中通过 `EventListenerTracker` 清理所有定时器与剩余监听器）：

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` 与 `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy` 会记录单个事件的每一次载荷，并返回 `{ events, clear }`。`EventCollector` 则针对多个事件完成相同的工作，并额外提供断言方法：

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

注册监听器，并支持在一次调用中全部移除——测试套件发生泄漏的常见原因就是有监听器未被解绑：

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

`RetryOptions` 的类型为 `{ retries?, delay?, backoff?, onRetry? }`。`retries` 默认为 3，因此即使调用时传入了无法识别的键，它仍会执行三次并表现得像正常工作一样——本文档此前曾误记为 `{ attempts: 3 }`，而实际上该字段完全不会被读取。

`onRetry(error, attempt)` 会在两次尝试之间触发；当不稳定（flaky）的测试需要说明**为什么**重试而不仅仅是报告其最终通过时，应当使用这个钩子。

### `createDeferred()` / `defer()` — 从外部解决的 Promise {#createdeferred--defer--a-promise-resolved-from-outside}

这是同一个思路的两种形态，区别在于返回的对象不同：

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()` 返回一个纯正的 `Deferred<T>` —— 即 `{ promise, resolve, reject }`，不带包装类。`createDeferred()` 返回一个 `DeferredPromise<T>`，它只多了一项能力：`isSettled` getter。

这就是全部区别，之所以值得明确指出，是因为人们凭直觉做出的猜测往往是错的。二次调用 `resolve` 在**两者**中都会被忽略——这是普通 Promise 的原生语义，而非该类额外添加的行为。这个类真正增加的能力，是在不 await Promise 的前提下**查询**它是否已经落定（settled）；当测试需要断言某件事“尚未发生”时，就需要用到这项能力。

除非你需要回答“是否已落定”这个问题，否则请直接使用 `defer()`。

当测试必须等待某个回调发出信号时，两者都是合适的选择；而当某个条件可以直接轮询时，它们就是错误的选择——此时应当使用 `waitFor`，如果事件一直未到达，它也不会留下悬而未决的 Promise。

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

收集单个事件的多次触发，直到 `condition(events)` 返回 true，随后以收集到的事件列表解析。上文的 `waitForEvents` 会等待**每个**指定事件各触发一次；而本函数则等待**单个**事件触发至满足条件所需的次数。

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

以确定性方式推进时间，避免使用真实的休眠等待（包含 `install()`、`restore()`、`tick(ms)`、`getCurrentTime()`、`getPendingCount()`、`clearAll()`、`reset()`；注意 `setInterval` 是通过递归 `setTimeout` 模拟实现的）。

## 错误处理 — `errors.ts` {#errors--errorsts}

该包导出了自有错误类：

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

`TimeoutError` 由 wait、timeout 和事件辅助函数抛出；`NotFoundError` 由 `PerfTimer.measure` 抛出；而 `RetryError` 是导出供外部使用方使用的错误类（`retry()` 会直接重新抛出 `fn` 抛出的原始最后一次错误，而不是将其包装为 `RetryError`）。

若要断言某个调用发生 reject，请使用 `@omnitron-dev/testing/helpers` 中的 `assertRejects`：

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), NotFoundError);
```

请务必传入预期的字符串、正则表达式或错误构造函数作为第二个参数（在 `v0.4.48` 中，如果省略 `expectedError`，当 Promise 意外 resolve 时，断言错误会被捕获并被静默吞掉）。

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

对于穷举式状态机测试，`verifyFiniteTraces(model, subject, bounds)` 会针对 `FiniteTraceModel` 探索有界操作轨迹（`readTraceBounds()` 用于读取环境边界），而 `recordTraceReceipt(report)` 则用于写入可验证的轨迹回执。

## Titan 专用胶水层 — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

使用纯 Nexus `IModule` 对象、提供者（provider）和 mock 构建 `TestContainer`，用于快速的容器级单元测试：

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

`TestModule` 还暴露了 `mock()`、`stub()`、`override(token).useValue / useClass / useFactory`、`spy()`、`get()`、`resetMocks()`、`clearMocks()` 和 `restore()`。

:::warning{title="`v0.4.48` 中的 `createTestModule` 与 `TestModule.createApplication()`"}
- `createTestModule({ modules })` 会直接调用 `Container.loadModule`，该方法仅读取对象自身的 `module.name` / `module.providers` / `module.imports` 字段，并会忽略 `@Module(...)` 装饰器元数据。为带有 `@Module` 装饰器的类传入 `new AppModule()` 将不会注册任何提供者，而传入缺少 `.name` 的 `DynamicModule` 描述符（例如 `DatabaseTestingModule.forTest(...)` 或 `TitanDatabaseModule.forRoot(...)`）则无法通过 TypeScript 检查，并在运行时抛出 `Circular module dependency detected: undefined -> undefined`。请改用 `Application.create({ modules: [...], processHandlers: false, disableGracefulShutdown: true })`（或 `new Application(...)` + `app.registerModule(...)` + `app.register(..., { override: true })`）来加载 `@Module` 类和 `DynamicModule`。
- `TestModule.createApplication()` **不会**启动应用程序，并且在 `v0.4.48` 中会尝试重新赋值 `Application` 仅含 getter 的 `container` 属性（在 ESM 严格模式下会抛出 `TypeError`）。请将 `createTestModule` 保留给通过 `mod.getContainer()` 进行的容器级测试。
:::

`testModule()` 提供相同的功能，但采用流式构建器 API（`withModule`、`withProvider`、`withMock`、`withConfig`、`withAutoMock`）：

```typescript
const mod = testModule()
  .withModule(UsersNexusModule)
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

当你需要直接使用 Application 本身时，可以使用这个更薄的封装（同时还暴露了 `TestApplication.create(rootModule, options?)`、`has()`、`getApplication()`、`getContainer()`、`addCleanup()`、`spyOn()` 和 `mock()`）：

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

请注意 `TestApplication` 在 `v0.4.48` 中的两个注意事项：`bootstrap()` 会传入 `gracefulShutdown: false`（但 `Application` 会忽略该参数，转而使用 `disableGracefulShutdown` / `processHandlers`），且 `override()` 会访问不存在的 `container.bindings` 映射（导致 `TypeError`）；若要干净地覆盖模块提供者，请在 `app.start()` 之前使用 `new Application({ processHandlers: false, disableGracefulShutdown: true })` 配合 `app.registerModule(...)` 与 `app.register(token, def, { override: true })`。

### 测试夹具 {#fixtures}

`TestSchemas`、`TestConfigs`、`TestRedisConfigs`、`TestModules`、`TestData` 和 `TestTiming` 是针对常见数据结构的现成测试夹具 —— 参见 `packages/testing/src/titan/test-fixtures.ts`。

### 数据库测试、Mock 与测试工具集 {#database-testing-mocks-and-harnesses}

`@omnitron-dev/testing/titan` 还导出了用于数据库、核心服务 mock、进程管理器测试套件以及 DI 容器检查的高级辅助工具：

| 领域 | 导出内容 |
| --- | --- |
| **数据库测试** | `DatabaseTestingModule` (`forTest`, `createIsolatedModule`), `DatabaseTestingService`, `DATABASE_TESTING_SERVICE`, `createTestDatabase`, `withTestDatabase`, `createTestDatabaseConfigs`, `cleanupTestDatabaseConfigs`, `getRecommendedTestDatabase`, `isDockerAvailable` |
| **服务 Mock** | `createMockLogger`, `createMockConfigService`, `createMockRedisManager`, `createMockRedisClient`, `createMockSchedulerService`, `createMockEventBus` |
| **Redis 夹具** | `createRedisTestFixture`, `cleanupRedisTestFixture`, `waitForRedis`, `createMockRedis`, `resolveTestRedisEndpoint`, `RedisPerformanceTester` |
| **进程管理器** | `TestProcessManager`, `createTestProcessManager`, `MockProcessSpawner`, `AdvancedMockProcessSpawner`, `SimpleMockProcessSpawner`, `MockWorker`, `MockNetronClient`, `MockWorkerHandle` |
| **DI 测试工具集与断言** | `TestContainer`, `createTestContainer`, `createIsolatedTestContainer`, `TestHarness`, `createTestHarness`, `MockProvider`, `SpyProvider`, `StubProvider`, `assertThrows`, `expectResolution`, `expectRejection`, `expectDependency`, `expectLifecycle` |
| **Nexus DI 与容器工具** | `createNexusTestContainer`, `createNexusTestModule`, `NexusTestModule`, `NexusTestModuleBuilder`, `MockProviderDI`, `createMockProvider`, `createAutoMockProvider`, `CallCountExpectation`, `CallArgumentsExpectation`, `NeverCalledExpectation`, `SnapshotContainer`, `IsolatedContainer`, `createTestProvider`, `createTestFactoryProvider`, `createTestClassProvider`, `createTestToken`, `verifyContainerState`, `cleanupTest`, `createTestSuite`, `registerModuleProviders`, `registerProvider`, `createSimpleTestContainer`, `resolveFromModule`, `hasProvider`, `getModuleTokens`, `MockContainer` |

:::note{title="与 `@omnitron-dev/testing/async` 的命名冲突"}
`@omnitron-dev/testing/titan` 重新导出了 Nexus 自带的 `waitFor(condition, timeout?, interval?)`（按位置传参，抛出普通 `Error`）和 `createDeferred()`（普通 `{ promise, resolve, reject }` 对象，不含 `isSettled`），这与 `@omnitron-dev/testing` 和 `@omnitron-dev/testing/async` 导出的基于 `WaitOptions` 的 `waitFor` 以及返回 `DeferredPromise` 的 `createDeferred` 有所不同。
:::

有关 `DatabaseTestingModule.forTest` 和 `withTestDatabase` 的具体示例，请参阅[集成模式](./integration.md#database-integration)。

## Docker 辅助工具 — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

当集成测试需要真实服务时，可以使用数据库和 Redis 辅助工具。每个工厂函数都会返回一个带有已分配端口和 `cleanup()` 方法的 `DockerContainer`。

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

当设置 `port: 'auto'` 时，请从 `container.ports.get(6379)` 读取分配的回环端口。PostgreSQL 和 MySQL 的就绪探针使用 TCP，因此临时的初始化套接字不会将数据库标记为就绪。若自定义的 `waitFor` 同时指定了 `port` 和 `healthcheck`，则会等待这两个条件全部满足。

为并行测试选择不同的名称。名称冲突会在辅助工具接触已有容器之前即告失败。清理操作作用于管理器创建的 Docker ID。你也可以按名称将测试挂载到现有网络上，该网络的所有权仍归其原所有者。

在 Omnitron 仓库中，`pnpm test:ci` 会启动一个专用的 Compose 项目，运行工作区测试套件，然后移除该项目的测试资源。启动、测试套件或清理阶段的失败都会返回非零退出状态码。在同一台主机上运行两个测试套件时，请按照根 Compose 文件中的说明分配不同的测试端口。

`RedisTestManager` 还可构建多节点拓扑 —— `createRedisCluster()`、`createRedisSentinel()` 以及托管生命周期辅助函数 `withRedis`、`withRedisCluster`、`withRedisSentinel` —— 而 `DatabaseTestManager` 还额外提供了 `createMySQLContainer`、`createMariaDBContainer`、`withPostgres` 和 `withMySQL`；它们共同基于更底层的驱动 `DockerTestManager`（`withContainer` 等）。

对于容器命令，请传入数组以保留字面量参数（包括空字符串）：`command: ['redis-server', '--save', '']`。传入字符串会刻意通过 `sh -c` 执行；切勿将不受信任的值插值到该形式中。Docker 启动过程是异步执行的，因此一个节点不会阻塞另一个节点的就绪检查。如果集群创建失败，辅助工具会等待所有已发起的创建请求完成，清理所有返回的节点，并移除其自身的网络。启动失败与清理失败都会一并保留可见。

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

在这里，多次运行的百分位数才是更有意义的指标：将单次挂钟时间测量值与固定的毫秒阈值进行比较，很大程度上测的是机器性能而非代码本身。`MemoryLeakDetector`（`measure()`、`hasLeak(threshold?)`、`getTrend()`、`reset()`）可在多次迭代间追踪堆内存增长（请使用 `--expose-gc` 运行 Node 以获得准确读数）。

## 环境变量辅助工具 — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

测试技术栈的共享服务端点。端口号刻意与默认值错开，以防止测试运行连接到开发者本地自用的 Redis 或 Postgres：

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

每个值均可通过对应的环境变量覆盖（`TEST_REDIS_HOST`、`TEST_REDIS_PORT`、`TEST_POSTGRES_HOST`、`TEST_POSTGRES_PORT`、`TEST_POSTGRES_USER`、`TEST_POSTGRES_PASSWORD`、`TEST_POSTGRES_DB` —— 它们各自也作为常量从 `@omnitron-dev/testing/env` 导出）。

请在数据库测试中使用共享的 `TEST_POSTGRES_URL`，而不要重复硬编码固定端口。显式设置的 `TEST_POSTGRES_URL` 优先级最高；共享解析器仍然兼容现有的 `TEST_DATABASE_URL` CI 变量。`testPostgresUrl(name)` 仅更改数据库名称，同时保留所选的服务器、凭据和查询选项。当该测试服务不可用时，Omnitron 的 PostgreSQL 集成探针会导致 CI 失败；而在本地运行时，受影响的测试套件会报告为已跳过，并说明如何启动测试基础设施。

工作区测试使用 Turbo 的严格环境变量模式。已声明的 `TEST_*`、`OMNITRON_TEST_*`、`OMNITRON_HOME` 和 `USE_MOCK_REDIS` 设置会传递到测试进程并影响其缓存键。Docker 连接设置和临时目录则会显式透传。因此，无论是在单个包的直接测试中，还是在完整的工作区命令中，自定义测试端口都会选中同一个服务端点。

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

当测试启用 globals 时，请在 TypeScript 配置中声明 `"types": ["node", "vitest/globals"]`。包解析同时支持提升（hoisted）和隔离（isolated）的依赖布局；显式包含 `node_modules/vitest/globals.d.ts` 则预设了单一布局。Omnitron 通过 `tsconfig.vitest.json` 共享这些选项。请将测试的 `tsBuildInfoFile` 与构建缓存分开存放，以免增量检查复用来自不同文件集的诊断结果。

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

- **对涉及多个模块的测试使用 `createTestModule`（或 `TestApplication`）** —— 它会连接真实的 DI，并通过 `cleanup()` 干净地销毁资源。
- **在边界处进行覆盖**，而不是在中间环节。应覆盖邮件发送器（外部边界），不要覆盖内部服务。
- **选择合适的数据库辅助工具：** 需要快速 SQLite 测试时使用 `createTestDatabase({ forceSqlite: true })` 或 `withTestDatabase`；当行为依赖真实 Postgres 语义（RLS、咨询锁、jsonb）时，使用配合 `TEST_POSTGRES_URL` 的 `DatabaseTestingModule.forTest` 或 `DatabaseTestManager.createPostgresContainer`。
- **使用 `waitForEvents` / `createEventSpy`** 进行事件断言；避免使用 `setTimeout`。
- **使用 `assertRejects`（`@omnitron-dev/testing/helpers`）或 `assertThrows`（`@omnitron-dev/testing/titan`）**，而不要用 `try/catch + expect.fail` —— 可读性更好，捕获的信息也更完整。

## 反模式 {#anti-patterns}

- **通过休眠等待 Promise 解析。** 请改用 `flushPromises`、`waitFor` 或 `waitForCondition`。
- **在测试之间共享 `Application`** 而未进行适当重置。被修改的 DI 状态会发生泄漏。
- **在单元测试中使用真实网络。** 请使用 mock，将真实网络留给集成测试或端到端（E2E）测试。
- **依赖执行顺序的测试。** Vitest 会并行执行测试；依赖顺序的测试日后必然成为不稳定测试（flaky test）。

## 另请参阅 {#see-also}

- [测试概览](./index.md) —— 测试金字塔与各工具适用场景
- [集成模式](./integration.md) —— `createTestModule` 与数据库实战方案
- [跨运行时测试](./cross-runtime.md) —— Node + Bun + Deno
- [React 组件测试](./react.md) —— `TestNetronProvider` 使用模式
- [common — Promise 辅助函数](../utilities/common.md#promise-helpers) —— `testing` 所基于的底层构建块
