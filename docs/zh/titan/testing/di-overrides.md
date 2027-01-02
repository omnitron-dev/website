---
sidebar_position: 2
id: "zh/titan/testing/di-overrides"
slug: "/zh/docs/titan/testing/di-overrides"
title: "依赖注入覆盖"
description: "在测试中替换提供者——包括 fake、stub 与内存实现。"
locale: "zh"
canonicalId: "titan/testing/di-overrides"
canonicalSha256: "5f35420691cd7f9b"
---

# 依赖注入覆盖 {#di-overrides}

容器的核心地位让测试变得十分轻松：只需将任意提供者（provider）替换为测试替身（test double），所有使用方无需修改代码即可解析到该替身。本页面是如何在 Titan 测试中替换提供者的参考指南——涵盖容器级、`Application.create` 级以及借助 `@omnitron-dev/testing/titan` 辅助工具的多种方式。

## 覆盖的工作原理 {#how-overriding-works}

Nexus 容器以令牌（token）为键存储注册项，并且**默认拒绝重复注册**（抛出 `DuplicateRegistrationError`），除非传入 `{ override: true }`。因此，进行覆盖时必须在依赖该项的单例被解析之前使用 `{ override: true }` 重新注册，或者替换掉注册该令牌的模块。

提供者定义采用标准的 Nexus 形态（`useClass`、`useValue`、`useFactory`、`useToken` 或裸构造函数之一——参见 `packages/titan/src/nexus/types.ts` 中的 `Provider`）：

```typescript
import { Container } from '@omnitron-dev/titan/nexus';

const container = new Container();

container.register(DATABASE, { useClass: FakeDatabase });
container.register(USERS_SERVICE, { useClass: UsersService });
// UsersService resolves with FakeDatabase as its `database` dep.
```

要在容器或 `Application` 上替换已有注册，请传入 `{ override: true }`：

```typescript
container.register(DATABASE, { useClass: RealDatabase });
container.register(DATABASE, { useClass: FakeDatabase }, { override: true });
// resolve(DATABASE) → FakeDatabase
```

`Application` 暴露了与 `app.register(token, provider, { override: true })` 相同的接口。

## 在 `Application` 上覆盖与 `Application.create({ providers })` 的区别 {#overriding-through-applicationcreate}

:::caution{title="`Application.create({ providers })` 仅添加提供者——不会覆盖模块令牌"}
`Application.create({ modules: [AppModule], providers: [...] })` 注册每个 `[token, providerDefinition]` 元组时**不会传入 `{ override: true }`**（`packages/titan/src/application/application.ts`）。如果 `AppModule`（或任何被导入的模块）已经注册了 `Database`，再传入 `providers: [[Database, { useClass: FakeDatabase }]]` 将会抛出 `DuplicateRegistrationError`。
:::

在集成测试中，如果要覆盖模块已注册的提供者，请使用以下三种模式之一：

1. **在 `new Application(...)` 启动前调用 `app.container.register(..., { override: true })`**（直接注册类令牌时请使用 `app.container`，因为 `Application.register` / `Application.resolve` 要求传入 `Token<T>`）：

```typescript
import { Application } from '@omnitron-dev/titan';

const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.container.register(Database, { useClass: FakeDatabase }, { override: true });
app.container.register(REDIS,    { useValue: fakeRedis },     { override: true });
await app.start();
```

2. **模块级测试替换**（由 `TestAppModule` 导入 `FakeDatabaseModule` 而非 `DatabaseModule`，再传入 `Application.create(TestAppModule, ...)`——参见下文[模块级覆盖](#module-level-overrides)）。
3. **使用 `@omnitron-dev/testing/titan` 中的 `createTestModule(...)`**（用于搭配 `.override(token).useClass(...)` / `.mock(...)` 的容器级测试——见下文）。

当提供**未注册的**根级依赖（即 `UsersModule` 期望存在但自身并未注册的令牌）时，请使用 `Application.create({ modules: [UsersModule], providers: [[token, def]] })`：

```typescript
// CreateOptions.providers shape:
// providers?: Array<[InjectionToken<unknown>, Provider<unknown>]>;
const app = await Application.create({
  modules: [UsersModule], // expects Database, Clock, Cache — does not register them
  providers: [
    [Database, { useClass: FakeDatabase }],          // construct a fake
    [Clock,    { useValue: { now: () => 0 } }],       // pin a value
    [Cache,    { useFactory: () => new MapCache() }], // build per resolution
  ],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

在所有模块和提供者完成注册后，`Application.create()` 会调用 `container.eagerlyInitialize()`，因此包括你的 fake 在内的单例提供者都会在 `create()` 返回前完成构造。

## Fake、Mock 与 Stub 的区别 {#fake-vs-mock-vs-stub}

三种风格各有适用场景，均受支持：

- **Fake** —— 基于更简单存储（内存数据库、内存缓存）的可工作实现。最适合用于验证装配关系的集成测试。
- **Mock** —— 可编程的替身，能记录调用并返回预设响应（`vi.fn()`）。最适合用于业务逻辑的单元测试。
- **Stub** —— 硬编码的响应，无需编程配置。

## 标准的 Fake 实现 {#a-canonical-fake}

```typescript
import type { Database, User, NewUser } from './types.js';

export class FakeDatabase implements Database {
  private readonly users = new Map<string, User>();

  async findUser(id: string): Promise<User | null> {
    return this.users.get(id) ?? null;
  }

  async createUser(input: NewUser): Promise<User> {
    const user = { id: crypto.randomUUID(), ...input };
    this.users.set(user.id, user);
    return user;
  }

  async deleteUser(id: string): Promise<void> {
    this.users.delete(id);
  }

  /** Test affordance: wipe between tests. */
  reset(): void {
    this.users.clear();
  }
}
```

在 `start()` 之前使用 `{ override: true }` 完成装配，然后在 `beforeEach` 中重置它：

```typescript
const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.container.register(Database, { useClass: FakeDatabase }, { override: true });
await app.start();

beforeEach(() => {
  (app.container.resolve(Database) as FakeDatabase).reset();
});
```

同一个 fake 适用于所有测试层级——单元测试、集成测试以及端到端（e2e）测试。

## `@omnitron-dev/testing/titan` 辅助工具 {#the-omnitron-devtestingtitan-helpers}

测试包在 **`@omnitron-dev/testing/titan`** 子路径下（即包内 `exports` 映射中的 `"./titan"` 入口）提供了容器级测试辅助工具。它们**并未**从包根路径导出——请始终从该子路径导入：

```typescript
import {
  createTestModule,
  MockProvider,
  createMockProvider,
} from '@omnitron-dev/testing/titan';
```

这些工具封装的是 `TestContainer`（`Container` 的子类），而非完整的已启动 `Application`。当你希望在不启动完整生命周期的情况下进行细粒度的 mock、spy 和交互记录时，适合使用它们。

### `createTestModule` / `TestModule` {#createtestmodule--testmodule}

`createTestModule(options)` 返回一个 `TestModule`（位于 `packages/testing/src/titan/test-module.ts` 的 `createTestModule`）。其选项类型（`TestModuleOptions`，同文件第 11–21 行）：

```typescript
interface TestModuleOptions {
  modules?:   IModule[];
  providers?: Array<[InjectionToken<any>, ProviderDefinition<any>]>;
  mocks?:     Array<{ token: InjectionToken<any>; mock: any; spy?: boolean }>;
  config?:    Partial<IApplicationConfig>;
  autoMock?:  boolean;
}
```

底层只有 `.override(token).useValue/useClass/useFactory` 会传入 `{ override: true }`。`options.mocks`、`.mock()` 和 `.stub()` 注册时**不带** `{ override: true }`——它们适用于尚未注册的令牌（传入已注册的令牌会抛出 `DuplicateRegistrationError`；要替换已有注册，请使用 `.override()`）。另请注意，`.stub()` 会将非函数属性包装在 `vi.fn(() => value)` 中：

```typescript
import { createTestModule } from '@omnitron-dev/testing/titan';

const harness = createTestModule({
  providers: [[USERS_SERVICE, { useClass: UsersService }]],
  mocks:     [{ token: DATABASE, mock: new FakeDatabase() }],
});

// Fluent overrides & mocks (each returns `this`):
harness
  .override(CLOCK).useValue({ now: () => 0 })
  .mock(MAILER, { send: vi.fn() }, /* spy */ true)
  .stub(FEATURE_FLAGS, { isEnabled: () => true });

const users = harness.get(USERS_SERVICE);  // resolves from the test container
```

方法参考（`TestModule`）：

| 方法 | 效果 |
| ------ | ------ |
| `mock(token, mock, spy?)` | 将 `mock` 注册为未注册令牌的值（不带 `{ override: true }`）；可选择将其方法包装为 spy。 |
| `stub(token, partial)` | 在未注册令牌上注册部分实现（会将非函数属性包装在 `vi.fn(() => value)` 中）。 |
| `override(token)` | 返回带有 `{ override: true }` 的 `{ useValue, useClass, useFactory }`——用于替换现有注册。 |
| `spy(token, method)` | 监听已注册实例上的某个方法。 |
| `get(token)` | 从测试容器中解析依赖。 |
| `resetMocks()` / `clearMocks()` / `restore()` | Mock 生命周期控制。 |
| `cleanup()` | 清理并还原测试容器。 |

> **警告（`v0.4.51`）：** `TestModule.createApplication()` 会抛出 `TypeError`，因为它尝试向仅具 getter 的 `Application.container` 属性赋值。对于容器级测试请使用 `harness.get(token)`；对于完整生命周期测试，请构造 `new Application({ processHandlers: false, disableGracefulShutdown: true })` + `app.registerModule(...)` + `app.container.register(..., { override: true })` + `await app.start()`（或在 `Application.create` 中使用测试模块，参见[集成测试](./integration.md)）。

### `MockProvider` 与 `createMockProvider` {#mockprovider-and-createmockprovider}

两个不同的辅助工具（`packages/testing/src/titan/nexus/mock-provider.ts`）：

**`MockProvider`**（第 112–126 行）—— 包装一个普通对象，使其每个函数都变成 `vi.fn()`。可将其实例直接传给 `useValue` 提供者：

```typescript
import { MockProvider } from '@omnitron-dev/testing/titan';

const mailer = new MockProvider({
  send:  async () => ({ id: 'msg_1' }),
  flush: () => {},
});

const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(MAILER, { useValue: mailer }, { override: true });
await app.start();

// `mailer.send` is a vi.fn — assert on it directly:
expect(mailer.send).toHaveBeenCalledWith(expect.objectContaining({ to: 'ada@x.com' }));
```

**`createMockProvider(config)`**（第 95–97 行）—— 根据配置对象（`MockProviderConfig`，第 9–15 行：`{ token, value?, factory?, spy?, autoMock? }`）构建一个 `MockProviderDI`。调用 `.getProvider()` 即可获取 Nexus 提供者定义：

```typescript
import { createMockProvider } from '@omnitron-dev/testing/titan';

const dbMock = createMockProvider({
  token: DATABASE,
  value: new FakeDatabase(),
});

const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(DATABASE, dbMock.getProvider(), { override: true }); // → { useValue: ... }
await app.start();
```

当设置了 `autoMock: true`（且未提供 `value`/`factory`）时，该提供者是一个代理（proxy），会在访问任意属性时惰性地返回一个 `vi.fn()`——对于那些你必须满足依赖但实际上不会调用的组件非常方便。

## 模块级覆盖 {#module-level-overrides}

有时你希望覆盖整个*模块*，而不仅仅是单个提供者。可以定义一个测试变体模块并导入它，以替代真实模块：

```typescript
@Module({
  providers: [{ provide: Database, useClass: FakeDatabase }],
  exports:   [Database],
})
class FakeDatabaseModule {}

@Module({
  imports: [
    FakeDatabaseModule,   // instead of DatabaseModule
    UsersModule,
    OrdersModule,
  ],
})
class TestAppModule {}

const app = await Application.create(TestAppModule, {
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

这在需要跨多个测试将基础设施（数据库、Redis、文件存储）替换为对测试友好的实现时非常有用。注意此处使用的是模块装饰器中的 `{ provide, useClass }` 形态，区别于 `create({ providers: [[token, def]] })` 中的元组形态。

## 仅监听而不替换（Spying） {#spying-without-replacing}

有时你只希望观察调用情况，而不改变原有行为：

```typescript
import { vi } from 'vitest';
import { LOGGER_TOKEN } from '@omnitron-dev/titan/module/logger';

// Resolve LOGGER_TOKEN (`ILogger`) — LoggerModule does not register the
// LoggerService class token, and LoggerService itself has no `.info()` method.
const real = app.resolve(LOGGER_TOKEN);
const spy  = vi.spyOn(real, 'info');

// run code that should log
expect(spy).toHaveBeenCalledWith(expect.objectContaining({ port: 3000 }), 'ready');
```

Spy 会包装原实现，而不会替换它。`TestModule.spy(token, method)` 辅助方法在测试容器上也具有相同作用。

## “两个真实，一个 Fake”模式 {#the-two-real-one-fake-pattern}

一种常见的集成测试配置——真实日志记录器、真实配置、fake 数据库、真实业务服务（当 `UsersModule` 自身不注册 `Database` 时，`providers` 会直接提供它）：

```typescript
const app = await Application.create({
  modules:                 [LoggerModule, ConfigModule.forRoot({ /* ... */ }), UsersModule],
  providers:               [[Database, { useClass: FakeDatabase }]],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

这样既无需承担真实数据库的开销，又能捕获装配错误。

## 反模式 {#anti-patterns}

- **过度覆盖。** 如果一个测试中几乎所有提供者都被 mock 了，那它测试的只是测试本身，而不是业务代码。只覆盖你需要控制的部分。
- **在测试间共享可变的 fake。** 两个测试共用同一个 `FakeDatabase` 会互相看到对方的数据。请为每个测试创建全新的 fake，或者在 `beforeEach` 中调用 `reset()`。
- **测试框架本身。** “容器能否正确解析提供者？”是框架的职责。测试你自己的代码，信任框架。
