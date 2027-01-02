---
sidebar_position: 3
id: "zh/titan/testing/integration"
slug: "/zh/docs/titan/testing/integration"
title: "集成测试"
description: "使用模拟基础设施启动真实的 Application。"
locale: "zh"
canonicalId: "titan/testing/integration"
canonicalSha256: "313574dcbdff8939"
---

# 集成测试 {#integration-tests}

集成测试会启动一个真实的 Titan `Application`，并选择性地将基础设施替换为模拟实现。它能够捕获纯单元测试无法发现的装配、生命周期和模块组合方面的缺陷。

在调用 `app.start()` 之前，通过 `new Application(...)` + `app.registerModule(AppModule)` + `app.container.register(token, def, { override: true })` 替换基础设施提供者（传入类构造函数时请使用 `app.container`，因为 `Application.register` / `resolve` 需要 `Token<T>`；或者在 `TestAppModule` 中替换基础设施模块）。请注意，`Application.create({ providers })` 会在**不带** `{ override: true }` 的情况下注册额外的根级提供者；如果某个模块已经注册了该令牌，则会抛出 `DuplicateRegistrationError`。完整机制请参阅 [DI 覆盖](./di-overrides.md)。

## 基本模式 {#the-pattern}

```typescript
import { Application } from '@omnitron-dev/titan';

describe('UsersModule (integration)', () => {
  let app: Application;
  let users: UsersService;

  beforeAll(async () => {
    app = new Application({
      processHandlers:         false,
      disableGracefulShutdown: true,
    });
    await app.registerModule(AppModule);
    app.container.register(Database, { useClass: FakeDatabase }, { override: true });
    app.container.register(REDIS,    { useValue: fakeRedis },     { override: true });
    await app.start();
    users = app.container.resolve(UsersService);
  });

  afterAll(async () => {
    await app.stop();
  });

  beforeEach(async () => {
    await (app.container.resolve(Database) as FakeDatabase).reset();   // FakeDatabase impl
  });

  it('creates a user and finds it', async () => {
    const created = await users.create({ email: 'ada@x.com' });
    const found   = await users.findById(created.id);
    expect(found).toEqual(created);
  });
});
```

## 真实 Application 带来的收益 {#what-you-get-from-a-real-application}

- **生命周期**会真实运行：提供者的 `onInit` / `onDestroy` 以及 `@Module` 的 `onStart` / `onStop`。可捕获“忘记 await `connect()`”之类的缺陷。
- **依赖装配**是真实的。容器会从你的模块中解析提供者，而不是从测试配置中解析。可捕获缺失或类型错误的导出。
- **装饰器**会生效：包装拦截器（`@Retry`、`@Timeout`、`@Memoize`）以及 DI 元数据均处于激活状态（请注意，RPC 层的 `@Auth` 和 `@Contract` 检查会在 Netron 网络调用时执行，而 `@omnitron-dev/titan/decorators` 中的 `@RateLimit`/`@Cache` 仅作为元数据存在）。
- **事件**会触发。订阅者会收到 `module:registered`、`module:started`、`module:stopped` 以及生命周期事件。可捕获在订阅时崩溃的处理程序。

你将跳过的部分：

- 传输层。调用直接通过容器进行，而不经过网络传输。
- 真实后端（数据库、Redis、第三方 API）。可通过 `app.register(..., { override: true })` 或测试模块将其替换为模拟实现。

## 测试夹具生命周期 {#fixture-lifetime}

三种模式：

### 按测试套件（Per-suite）—— 最快 {#per-suite--fastest}

```typescript
beforeAll(...);          // boot once
afterAll(...);           // shut down once
beforeEach(...);         // reset state per test
```

适合大多数测试共享同一套配置的场景。风险：如果忘记在 `beforeEach` 中重置状态，状态会在测试之间泄漏。

### 按测试用例（Per-test）—— 最安全 {#per-test--safest}

```typescript
beforeEach(async () => {
  app = await Application.create(...);
  await app.start();
});

afterEach(async () => {
  await app.stop();
});
```

速度较慢（每个测试都要启动一次），但不会有状态泄漏。适合各个测试需要不同配置的场景。

### 混合模式 {#hybrid}

```typescript
beforeAll(...);          // boot the heavy stuff (modules) once
beforeEach(...);         // reset light stuff (database, cache) per test
```

适合大多数测试套件的理想平衡方案。

## 辅助函数 {#helpers}

对于通用的测试配置，值得编写一个辅助函数，在调用 `start()` 之前注册 `AppModule` 并使用 `{ override: true }` 应用覆盖：

```typescript
// test/setup.ts
import { Application } from '@omnitron-dev/titan';
import type { InjectionToken, Provider } from '@omnitron-dev/titan/nexus';

export async function bootTestApp(
  overrides: Array<[InjectionToken<unknown>, Provider<unknown>]> = [],
) {
  const app = new Application({
    processHandlers:         false,
    disableGracefulShutdown: true,
  });
  await app.registerModule(AppModule);
  app.container.register(Database, { useClass: FakeDatabase }, { override: true });
  for (const [token, provider] of overrides) {
    app.container.register(token, provider, { override: true });
  }
  await app.start();
  return app;
}
```

减少每个测试文件中的样板代码：

```typescript
const app = await bootTestApp([[REDIS, { useValue: fakeRedis }]]);
```

如果需要在不启动完整生命周期的情况下进行容器级别的模拟、监听（spying）和交互记录，请使用 [DI 覆盖](./di-overrides.md) 中介绍的 `@omnitron-dev/testing/titan` 辅助工具（`createTestModule`、`MockProvider`、`createMockProvider`）。

## 测试生命周期钩子 {#testing-lifecycle-hooks}

```typescript
it('calls onInit in dependency order', async () => {
  const order: string[] = [];

  @Injectable()
  class A implements OnInit {
    async onInit() { order.push('A'); }
  }
  @Injectable()
  class B implements OnInit {
    constructor(private a: A) {}
    async onInit() { order.push('B'); }
  }

  @Module({ providers: [A, B] })
  class TestModule {}

  const app = await Application.create(TestModule, {
    processHandlers:         false,
    disableGracefulShutdown: true,
  });
  await app.start();

  expect(order).toEqual(['A', 'B']);

  await app.stop();
});
```

## 测试异步启动失败 {#testing-async-startup-failures}

由于 `Application.create()` 会执行 `container.eagerlyInitialize()`，当立即初始化的提供者中的 `onInit()` 抛出异常时，`Application.create()` 本身就会被拒绝。当 `@Module` 的 `onStart()` 抛出异常时，`app.start()` 会被拒绝，并且 `app.state === 'failed'`：

```typescript
it('rejects Application.create when eager onInit throws', async () => {
  @Injectable()
  class Broken implements OnInit {
    async onInit() { throw new Error('boom'); }
  }

  @Module({ providers: [Broken] })
  class TestModule {}

  await expect(
    Application.create(TestModule, {
      processHandlers:         false,
      disableGracefulShutdown: true,
    }),
  ).rejects.toThrow('boom');
});

it('aborts start and sets failed state when module onStart throws', async () => {
  @Module({})
  class BrokenStartModule {
    async onStart() { throw new Error('start boom'); }
  }

  const app = await Application.create(BrokenStartModule, {
    processHandlers:         false,
    disableGracefulShutdown: true,
  });
  await expect(app.start()).rejects.toThrow('start boom');

  // Failed start rolls back started modules and disposes the
  // container; the app settles in ApplicationState.Failed ('failed').
  expect(app.state).toBe('failed');
});
```

## 反模式 {#anti-patterns}

- **在所有测试套件间共享同一个应用实例。** 这会破坏测试隔离性。每个测试套件应拥有各自的实例；或者只使用一个实例并在每次测试前严格重置状态。
- **忘记设置 `processHandlers: false`。** 如果不设置 `processHandlers: false`，每个测试应用都会在 `process` 上绑定 `SIGTERM`/`SIGINT`/`SIGHUP` 和致命错误处理程序，导致多个测试应用相互冲突。（当你还希望跳过默认关闭任务时，可同时配合 `disableGracefulShutdown: true` 使用。）
- **使用真实后端。** 测试会变得缓慢且不稳定。请使用模拟实现；将真实后端测试留给独立的、执行频率较低的测试套件。
- **测试单个方法的装配。** 那是单元测试的职责。集成测试应覆盖模块级别的交互。

→ 返回[测试概览](./overview.md)。
