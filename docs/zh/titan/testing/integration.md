---
sidebar_position: 3
id: "zh/titan/testing/integration"
slug: "/zh/docs/titan/testing/integration"
title: "集成测试"
description: "使用模拟基础设施启动真实的 Application。"
locale: "zh"
canonicalId: "titan/testing/integration"
canonicalSha256: "564355d2937bd5e6"
---

# 集成测试 {#integration-tests}

集成测试会结合选择性模拟的基础设施，启动一个真实的 Titan `Application`。它可以捕获纯单元测试无法发现的依赖装配、生命周期以及模块组合方面的缺陷。

在调用 `app.start()` 之前，通过 `new Application(...)` + `app.registerModule(AppModule)` + `app.register(token, def, { override: true })` 来替换基础设施提供者（或者在 `TestAppModule` 中替换基础设施模块）。请注意，`Application.create({ providers })` 会在**不带** `{ override: true }` 的情况下注册额外的根级提供者；如果某个模块已经注册了该 token，则会抛出 `DuplicateRegistrationError`。完整机制请参阅[DI 覆盖](./di-overrides.md)。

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
    app.register(Database, { useClass: FakeDatabase }, { override: true });
    app.register(REDIS,    { useValue: fakeRedis },     { override: true });
    await app.start();
    users = app.resolve(UsersService);
  });

  afterAll(async () => {
    await app.stop();
  });

  beforeEach(async () => {
    await (app.resolve(Database) as FakeDatabase).reset();   // FakeDatabase impl
  });

  it('creates a user and finds it', async () => {
    const created = await users.create({ email: 'ada@x.com' });
    const found   = await users.findById(created.id);
    expect(found).toEqual(created);
  });
});
```

## 真实 Application 带来的收益 {#what-you-get-from-a-real-application}

- **生命周期**会真实运行：包括提供者的 `onInit` / `onDestroy` 以及 `@Module` 的 `onStart` / `onStop`。这可以捕获诸如“忘记 await `connect()`”之类的缺陷。
- **依赖装配**是真实的。容器会从你的模块而非测试配置中解析提供者，从而捕获缺失或类型错误的导出项。
- **装饰器**会生效：包装拦截器（`@Retry`、`@Timeout`、`@Memoize`）与 DI 元数据均处于激活状态（请注意，RPC 层的 `@Auth` 和 `@Contract` 检查仅在 Netron 网络调用时执行，而来自 `@omnitron-dev/titan/decorators` 的 `@RateLimit`/`@Cache` 仅包含元数据）。
- **事件**会正常触发。订阅者会收到 `module:registered`、`module:started`、`module:stopped` 以及生命周期事件，从而捕获在订阅时崩溃的处理器。

你会跳过的部分：

- 传输层。调用直接经过容器，而不是通过网络发送。
- 真实后端（数据库、Redis、第三方 API）。通过 `app.register(..., { override: true })` 或测试模块将其替换为模拟实现。

## 测试夹具生命周期 {#fixture-lifetime}

有三种模式：

### 按测试套件（Per-suite）—— 最快 {#per-suite--fastest}

```typescript
beforeAll(...);          // boot once
afterAll(...);           // shut down once
beforeEach(...);         // reset state per test
```

适用于大多数测试共享相同配置的场景。风险在于：如果忘记在 `beforeEach` 中重置，状态可能会在测试之间泄漏。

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

速度较慢（每个测试都要重新启动），但不会发生状态泄漏。适用于各个测试需要不同配置的场景。

### 混合模式 {#hybrid}

```typescript
beforeAll(...);          // boot the heavy stuff (modules) once
beforeEach(...);         // reset light stuff (database, cache) per test
```

对大多数测试套件而言，这是最恰当的平衡点。

## 辅助函数 {#helpers}

通用的测试设置值得封装成一个辅助函数，在调用 `start()` 之前注册 `AppModule` 并使用 `{ override: true }` 应用覆盖：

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
  app.register(Database, { useClass: FakeDatabase }, { override: true });
  for (const [token, provider] of overrides) {
    app.container.register(token, provider, { override: true });
  }
  await app.start();
  return app;
}
```

这能减少每个测试文件中的样板代码：

```typescript
const app = await bootTestApp([[REDIS, { useValue: fakeRedis }]]);
```

如果需要在不启动完整生命周期的情况下进行容器级别的模拟（mocking）、监视（spying）和交互记录，可以使用 `@omnitron-dev/testing/titan` 提供的辅助工具（`createTestModule`、`MockProvider`、`createMockProvider`），相关文档请参见[DI 覆盖](./di-overrides.md)。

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

由于 `Application.create()` 会执行 `container.eagerlyInitialize()`，因此预加载提供者（eager provider）的 `onInit()` 若抛出异常，会导致 `Application.create()` 本身被拒绝。而 `@Module` 的 `onStart()` 若抛出异常，则会使 `app.start()` 被拒绝，并使 `app.state === 'failed'`：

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

- **在所有测试套件之间共享同一个 app。** 这会破坏测试隔离性。每个测试套件都应拥有自己的实例；或者只用一个实例并严格执行状态重置。
- **忘记设置 `processHandlers: false`。** 如果不设置 `processHandlers: false`，每个测试 app 都会在 `process` 上绑定 `SIGTERM`/`SIGINT`/`SIGHUP` 及致命错误处理器，导致多个测试 app 互相干扰。（如果你还希望跳过默认的优雅关闭任务，可同时配合使用 `disableGracefulShutdown: true`。）
- **使用真实后端。** 这会让测试变得缓慢且不稳定。应使用模拟实现；将基于真实后端的测试保留在独立的、运行频率较低的测试套件中。
- **仅测试单个方法的依赖装配。** 那是单元测试的职责。集成测试应当覆盖模块级别的交互。

→ 返回[测试概览](./overview.md)。
