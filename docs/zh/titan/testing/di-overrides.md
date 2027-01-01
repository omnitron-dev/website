---
sidebar_position: 2
id: "zh/titan/testing/di-overrides"
slug: "/zh/docs/titan/testing/di-overrides"
title: "DI 覆盖"
description: "为测试替换提供者——伪造实现、桩与内存实现。"
locale: "zh"
canonicalId: "titan/testing/di-overrides"
canonicalSha256: "0ed812e86453ad11"
---

# DI 覆盖 {#di-overrides}

容器的核心定位让测试变得非常简单：只需将任意提供者（provider）替换为测试替身，所有依赖它的消费者无需修改代码即可解析到该替身。本文档将作为参考指南，介绍在 Titan 测试中*如何*替换提供者——包括在容器层面、在 `Application.create` 层面，以及使用 `@omnitron-dev/testing/titan` 辅助工具。

## 覆盖的工作原理 {#how-overriding-works}

Nexus 容器以令牌（token）为键管理注册项，并且**默认会拒绝重复注册**（抛出 `DuplicateRegistrationError`），除非你传入 `{ override: true }`。因此，进行覆盖要么需要在依赖它的单例被解析之前使用 `{ override: true }` 注册，要么需要替换负责注册该令牌的模块。

提供者定义采用标准的 Nexus 形态（`useClass`、`useValue`、`useFactory`、`useToken` 或裸构造函数之一——参见 `packages/titan/src/nexus/types.ts` 中的 `Provider`）：

```typescript
import { Container } from '@omnitron-dev/titan/nexus';

const container = new Container();

container.register(DATABASE, { useClass: FakeDatabase });
container.register(USERS_SERVICE, { useClass: UsersService });
// UsersService resolves with FakeDatabase as its `database` dep.
```

要在容器或 `Application` 上替换已有注册项，请传入 `{ override: true }`：

```typescript
container.register(DATABASE, { useClass: RealDatabase });
container.register(DATABASE, { useClass: FakeDatabase }, { override: true });
// resolve(DATABASE) → FakeDatabase
```

`Application` 暴露了与 `app.register(token, provider, { override: true })` 相同的接口。

## 在 `Application` 上覆盖 vs `Application.create({ providers })` {#overriding-through-applicationcreate}

:::caution{title="`Application.create({ providers })` 用于添加提供者——它不会覆盖模块令牌"}
`Application.create({ modules: [AppModule], providers: [...] })` 会在**不带 `{ override: true }`** 的情况下注册每一个 `[token, providerDefinition]` 元组（`packages/titan/src/application/application.ts`）。如果 `AppModule`（或任何导入的模块）已经注册了 `Database`，再传入 `providers: [[Database, { useClass: FakeDatabase }]]` 将会抛出 `DuplicateRegistrationError`。
:::

在集成测试中，如果要覆盖模块已经注册的提供者，请使用以下三种模式之一：

1. 在 `new Application(...)` 上**启动前调用 `app.register(..., { override: true })`**：

```typescript
import { Application } from '@omnitron-dev/titan';

const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(Database, { useClass: FakeDatabase }, { override: true });
app.register(REDIS,    { useValue: fakeRedis },     { override: true });
await app.start();
```

2. **模块级测试替换**（由 `TestAppModule` 导入 `FakeDatabaseModule` 而非 `DatabaseModule`，并将其传入 `Application.create(TestAppModule, ...)`——参见下文的[模块级覆盖](#module-level-overrides)）。
3. 来自 `@omnitron-dev/testing/titan` 的 **`createTestModule(...)`**（适用于容器级测试，配合 `.override(token).useClass(...)` / `.mock(...)` 使用——参见下文）。

当你需要提供**尚未注册**的根级依赖（即 `UsersModule` 预期存在但自身并未注册的令牌）时，请使用 `Application.create({ modules: [UsersModule], providers: [[token, def]] })`：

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

在所有模块和提供者都注册完成后，`Application.create()` 会调用 `container.eagerlyInitialize()`，因此单例提供者——包括你的伪造实现——会在 `create()` 返回前完成构造。

## 伪造实现（Fake）vs 模拟对象（Mock）vs 桩（Stub） {#fake-vs-mock-vs-stub}

三种风格均适用：

- **Fake（伪造实现）** — 基于更简单存储的真实可用实现（如内存数据库、内存缓存）。最适合用于验证装配关系的集成测试。
- **Mock（模拟对象）** — 可编程的测试替身，用于记录调用并返回配置的响应（`vi.fn()`）。最适合用于业务逻辑的单元测试。
- **Stub（桩）** — 硬编码的固定响应，无需编程配置。

## 一个标准的 Fake 实现 {#a-canonical-fake}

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

在 `start()` 之前使用 `{ override: true }` 完成装配，然后在 `beforeEach` 中重置其状态：

```typescript
const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(Database, { useClass: FakeDatabase }, { override: true });
await app.start();

beforeEach(() => {
  (app.resolve(Database) as FakeDatabase).reset();
});
```

同一个 Fake 实现可用于各个层级的测试——单元测试、集成测试和端到端测试。

## `@omnitron-dev/testing/titan` 辅助工具 {#the-omnitron-devtestingtitan-helpers}

测试包在 **`@omnitron-dev/testing/titan`** 子路径下提供了容器级测试辅助工具（对应包中 `exports` 映射的 `"./titan"` 入口）。它们**不会**从包根路径导出——请始终从该子路径导入：

```typescript
import {
  createTestModule,
  MockProvider,
  createMockProvider,
} from '@omnitron-dev/testing/titan';
```

这些辅助工具封装的是 `TestContainer`（`Container` 的子类），而不是已启动的 `Application`。当你需要细粒度的模拟、监听（spy）和交互记录，又不想启动完整应用生命周期时，可以使用它们。

### `createTestModule` / `TestModule` {#createtestmodule--testmodule}

`createTestModule(options)` 会返回一个 `TestModule`（位于 `packages/testing/src/titan/test-module.ts` 的 `createTestModule`）。其选项（同文件第 11–21 行的 `TestModuleOptions`）如下：

```typescript
interface TestModuleOptions {
  modules?:   IModule[];
  providers?: Array<[InjectionToken<any>, ProviderDefinition<any>]>;
  mocks?:     Array<{ token: InjectionToken<any>; mock: any; spy?: boolean }>;
  config?:    Partial<IApplicationConfig>;
  autoMock?:  boolean;
}
```

在这里，`mocks` 就是覆盖通道——每一项都会为其对应的令牌注册 `{ useValue: mock }`（并支持可选的 spy 包装）。`TestModule` 还提供了一套链式 API：

```typescript
import { createTestModule } from '@omnitron-dev/testing/titan';

const harness = createTestModule({
  providers: [[USERS_SERVICE, { useClass: UsersService }]],
  mocks:     [{ token: DATABASE, mock: new FakeDatabase() }],
});

// Fluent overrides (each returns `this`):
harness
  .override(CLOCK).useValue({ now: () => 0 })
  .mock(MAILER, { send: vi.fn() }, /* spy */ true)
  .stub(FEATURE_FLAGS, { isEnabled: true });

const users = harness.get(USERS_SERVICE);  // resolves from the test container
```

方法参考（`TestModuleBuilder.mock`–159）：

| 方法 | 作用 |
| ------ | ------ |
| `mock(token, mock, spy?)` | 将 `mock` 注册为该令牌的值；可选地将其方法包装为 spy。 |
| `stub(token, partial)` | 注册一个部分实现。 |
| `override(token)` | 返回 `{ useValue, useClass, useFactory }`——任选其一使用。 |
| `spy(token, method)` | 对已注册实例上的某个方法进行监听（spy）。 |
| `get(token)` | 从测试容器中解析实例。 |
| `resetMocks()` / `clearMocks()` / `restore()` | Mock 生命周期控制。 |
| `cleanup()` | 停止应用（如果曾调用 `createApplication()`）并恢复容器。 |

> `TestModule.createApplication()` 会构造一个 `Application` 并挂载测试容器，但**不会调用 `start()`**——它仅用于容器解析测试，而非生命周期测试。若要测试真实的生命周期（`onStart`、模块顺序、钩子函数），请使用 `new Application({ processHandlers: false, disableGracefulShutdown: true })` + `app.registerModule(...)` + `app.register(..., { override: true })`（或在 `Application.create` 中使用测试模块）启动，并自行调用 `app.start()`（参见[集成测试](./integration.md)）。

### `MockProvider` 与 `createMockProvider` {#mockprovider-and-createmockprovider}

两个不同的辅助工具（`packages/testing/src/titan/nexus/mock-provider.ts`）：

**`MockProvider`**（第 112–126 行）— 包装一个普通对象，使其中的每个函数都变成 `vi.fn()`。可直接将返回的实例传给 `useValue` 提供者：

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

**`createMockProvider(config)`**（第 95–97 行）— 根据配置对象（第 9–15 行的 `MockProviderConfig`：`{ token, value?, factory?, spy?, autoMock? }`）构建一个 `MockProviderDI`。调用 `.getProvider()` 即可获取 Nexus 提供者定义：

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

当设置了 `autoMock: true`（且未提供 `value` / `factory`）时，该提供者是一个代理（Proxy），会在访问任何属性时惰性返回一个 `vi.fn()`——非常适合处理那些你必须满足依赖注入、但测试中实际不会调用的依赖项。

## 模块级覆盖 {#module-level-overrides}

有时你希望替换整个*模块*，而不仅仅是单个提供者。你可以定义一个测试变体模块，并导入它来替代真实模块：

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

这在需要跨多个测试将基础设施（数据库、Redis、文件存储）替换为测试友好实现时非常有用。注意此处使用的是模块装饰器的 `{ provide, useClass }` 形式，与 `create({ providers: [[token, def]] })` 的元组形式不同。

## 在不替换的情况下进行监听 {#spying-without-replacing}

有时你只想观察方法调用，而不改变原有行为：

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

spy 会包装原有实现，而不会替换它。`TestModule.spy(token, method)` 辅助方法在测试容器中也能实现相同的效果。

## “两真一假”模式 {#the-two-real-one-fake-pattern}

一种常见的集成测试配置——真实日志器、真实配置、伪造数据库、真实服务（当 `UsersModule` 自身不注册 `Database` 时，由 `providers` 直接提供）：

```typescript
const app = await Application.create({
  modules:                 [LoggerModule, ConfigModule.forRoot({ /* ... */ }), UsersModule],
  providers:               [[Database, { useClass: FakeDatabase }]],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

这样无需承担真实数据库的开销，就能捕获装配错误。

## 反模式 {#anti-patterns}

- **过度覆盖。** 如果一个测试中几乎所有提供者都被 mock 了，那它测试的只是测试本身，而不是业务代码。只覆盖你需要控制的部分即可。
- **在测试之间共享可变 Fake。** 两个测试如果共用同一个 `FakeDatabase`，就会彼此看到对方的数据。请为每个测试创建独立的 Fake 实例，或在 `beforeEach` 中调用 `reset()`。
- **测试框架本身。** “容器能否正确解析提供者”是框架的职责。请测试你自己的代码，信任框架。
