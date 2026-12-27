---
sidebar_position: 3
id: "zh/titan/testing/integration"
slug: "/zh/docs/titan/testing/integration"
title: "集成测试"
description: "使用模拟基础设施启动真实的 Application。"
locale: "zh"
canonicalId: "titan/testing/integration"
canonicalSha256: "8214c6829901c034"
---

# 集成测试 {#integration-tests}

集成测试会使用有选择地模拟的基础设施来启动真实的 Titan `Application`。它可以捕获纯单元测试无法发现的装配、生命周期和模块组合方面的缺陷。

模拟实现通过 `providers` 选项注入——这是一个由 `[token, providerDefinition]` 元组组成的数组，`Application.create` 会在你的模块之后注册它们，因此它们会覆盖模块自身的提供者。完整机制请参阅 [依赖注入覆盖](./di-overrides.md)。

## 基本模式 {#the-pattern}

```typescript
import { Application } from '@omnitron-dev/titan';

describe('UsersModule (integration)', () => {
  let app: Application;
  let users: UsersService;

  beforeAll(async () => {
    app = await Application.create({
      modules:   [AppModule],
      providers: [
        [Database, { useClass: FakeDatabase }],
        [REDIS,    { useValue: fakeRedis     }],
      ],
      disableGracefulShutdown: true,
    });
    await app.start();
    users = await app.resolve(UsersService);
  });

  afterAll(async () => {
    await app.stop();
  });

  beforeEach(async () => {
    await (await app.resolve(Database)).reset();   // FakeDatabase impl
  });

  it('creates a user and finds it', async () => {
    const created = await users.create({ email: 'ada@x.com' });
    const found   = await users.findById(created.id);
    expect(found).toEqual(created);
  });
});
```

## 使用真实 Application 能获得什么 {#what-you-get-from-a-real-application}

- **生命周期**会执行。每个提供者的 `onInit` 和 `onStart` 都会运行，从而捕获“忘记 `await connect()`”这类问题。
- **装配**是真实的。容器会从你的模块中解析提供者，而不是依赖测试中的临时配置，从而捕获缺失或类型错误的导出。
- **装饰器**会生效。`@Cache`、`@RateLimit`、`@Auth`、`@Validate` 都会运行，从而捕获装饰器顺序错误的问题。
- **事件**会触发。订阅者会收到 `module:initialized` 以及各类生命周期事件，从而捕获在订阅回调中崩溃的处理程序。

你会跳过的部分：

- 传输层。调用直接经过容器进行，而不走网络传输。
- 真实后端（数据库、Redis、第三方 API）。通过 `providers` 元组数组对它们进行模拟。

## 测试夹具生命周期 {#fixture-lifetime}

共有三种模式：

### 按测试套件（Per-suite）—— 最快 {#per-suite--fastest}

```typescript
beforeAll(...);          // boot once
afterAll(...);           // shut down once
beforeEach(...);         // reset state per test
```

适合大多数测试共享相同设置的场景。风险在于：如果你忘记在 `beforeEach` 中重置，状态可能会在测试之间泄漏。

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

速度较慢（每个测试都要启动一次），但不会发生状态泄漏。当测试需要各自不同的配置时使用此模式。

### 混合模式 {#hybrid}

```typescript
beforeAll(...);          // boot the heavy stuff (modules) once
beforeEach(...);         // reset light stuff (database, cache) per test
```

对于大多数测试套件而言，这是最恰当的平衡方案。

## 辅助函数 {#helpers}

常用的测试设置值得封装成辅助函数。`providers` 选项的类型为 `Array<[InjectionToken<unknown>, Provider<unknown>]>`（详见 `packages/titan/src/application/application.ts` 中的 `CreateOptions` 和 `IModuleOptions.imports`），因此按测试套件启动的辅助函数只需展开传入额外的元组即可：

```typescript
// test/setup.ts
import { Application } from '@omnitron-dev/titan';
import type { InjectionToken, Provider } from '@omnitron-dev/titan/nexus';

export async function bootTestApp(
  extraProviders: Array<[InjectionToken<unknown>, Provider<unknown>]> = [],
) {
  const app = await Application.create({
    modules:   [AppModule],
    providers: [
      [Database, { useClass: FakeDatabase }],
      ...extraProviders,
    ],
    disableGracefulShutdown: true,
  });
  await app.start();
  return app;
}
```

这可以减少每个测试文件中的样板代码：

```typescript
const app = await bootTestApp([[REDIS, { useValue: fakeRedis }]]);
```

如果只需要容器级别的 Mock、Spy 和交互记录，而无需启动完整生命周期，可以使用 [依赖注入覆盖](./di-overrides.md) 中介绍的 `@omnitron-dev/testing/titan` 辅助工具（`createTestModule`、`MockProvider`、`createMockProvider`）。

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

  const app = await Application.create(TestModule, { disableGracefulShutdown: true });
  await app.start();

  expect(order).toEqual(['A', 'B']);

  await app.stop();
});
```

## 测试异步启动失败 {#testing-async-startup-failures}

```typescript
it('aborts start when onInit throws', async () => {
  @Injectable()
  class Broken implements OnInit {
    async onInit() { throw new Error('boom'); }
  }

  @Module({ providers: [Broken] })
  class TestModule {}

  const app = await Application.create(TestModule, { disableGracefulShutdown: true });
  await expect(app.start()).rejects.toThrow('boom');

  // Failed start rolls back started modules and disposes the
  // container; the app settles in ApplicationState.Failed ('failed').
  expect(app.state).toBe('failed');
});
```

## 反模式 {#anti-patterns}

- **在所有测试套件间共享同一个应用实例。** 这会破坏测试隔离性。每个套件都应拥有自己的应用实例，或者在共享时严格执行状态重置。
- **忘记设置 `disableGracefulShutdown`。** 如果不设置该选项，每个测试应用都会注册 SIGTERM 处理程序，导致多个测试应用互相覆盖。
- **使用真实后端。** 这会使测试变得缓慢且不稳定。应使用模拟实现，将针对真实后端的测试保留在单独的、运行频率较低的套件中。
- **只测试单个方法的装配。** 那是单元测试的职责。集成测试应当覆盖模块级别的交互。

→ 返回 [测试概览](./overview.md)。
