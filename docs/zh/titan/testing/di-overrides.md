---
sidebar_position: 2
id: "zh/titan/testing/di-overrides"
slug: "/zh/docs/titan/testing/di-overrides"
title: "DI 覆盖"
description: "在测试中替换提供者——伪造对象、桩和内存实现。"
locale: "zh"
canonicalId: "titan/testing/di-overrides"
canonicalSha256: "55f8d9f003ac8e05"
---

# DI 覆盖 {#di-overrides}

容器的核心定位让测试变得简单：只需将任意提供者（provider）替换为测试替身，所有消费者无需修改代码即可解析到该替身。本文档作为参考指南，说明在 Titan 测试中*如何*替换提供者——涵盖容器级别、`Application.create` 级别以及使用 `@omnitron-dev/testing/titan` 辅助工具的方式。

## 覆盖的工作原理 {#how-overriding-works}

Nexus 容器以令牌（token）为键存储注册项，且**针对同一令牌的最后一次注册生效**。因此，覆盖本质上就是在原始提供者就位后，使用不同的提供者定义重新注册同一个令牌。

提供者定义采用标准的 Nexus 形态（`useClass`、`useValue`、`useFactory`、`useToken` 或裸构造函数之一——参见 `packages/titan/src/nexus/types.ts` 中 `Provider` 里的 `Provider`）：

```typescript
import { Container } from '@omnitron-dev/titan/nexus';

const container = new Container();

container.register(DATABASE, { useClass: FakeDatabase });
container.register(USERS_SERVICE, { useClass: UsersService });
// UsersService resolves with FakeDatabase as its `database` dep.
```

若要强制重新注册以覆盖已有注册项，请传入 `{ override: true }`：

```typescript
container.register(DATABASE, { useClass: RealDatabase });
container.register(DATABASE, { useClass: FakeDatabase }, { override: true });
// resolve(DATABASE) → FakeDatabase
```

`Application` 暴露了与 `app.register(token, provider, { override: true })` 相同的接口。

## 通过 `Application.create` 进行覆盖 {#overriding-through-applicationcreate}

当你在集成测试中启动完整应用时，可以传入 `providers` 选项——即一个由 `[token, providerDefinition]` **元组**组成的数组：

```typescript
import { Application } from '@omnitron-dev/titan';

const app = await Application.create({
  modules:   [AppModule],
  providers: [
    [Database, { useClass: FakeDatabase }],
    [REDIS,    { useValue: fakeRedis     }],
  ],
  disableGracefulShutdown: true,
});
```

`providers` 的结构由 `packages/titan/src/application/application.ts` 中 `IModuleOptions.imports` 里的 `CreateOptions` 定义：

```typescript
providers?: Array<[InjectionToken<unknown>, Provider<unknown>]>;
```

`create()` 会在模块装配完成**之后**将这些提供者注册到容器中（`Application.create`–288——模块位于第 269–274 行，`providers` 紧随其后），因此每个元组的定义都会覆盖模块为同一令牌声明的原有定义。这里没有单独的 `overrides` 选项——`providers` 本身就是覆盖机制。

每个元组的提供者定义均使用标准的 Nexus 形态：

```typescript
providers: [
  [Database, { useClass: FakeDatabase }],          // construct a fake
  [Clock,    { useValue: { now: () => 0 } }],       // pin a value
  [Cache,    { useFactory: () => new MapCache() }], // build per resolution
]
```

在所有模块和提供者注册完成后，`create()` 会调用 `container.eagerlyInitialize()`（`Application.create`），因此单例提供者——包括你的伪造对象——都会在 `create()` 返回前完成构造。

## Fake、Mock 与 Stub 对比 {#fake-vs-mock-vs-stub}

三种风格，各自适用：

- **Fake（伪造对象）**——由更简单的存储（如内存数据库、内存缓存）支撑的可用实现。最适合用于测试装配关系的集成测试。
- **Mock（模拟对象）**——可编程的替身，用于记录调用并返回预设的响应（`vi.fn()`）。最适合用于业务逻辑的单元测试。
- **Stub（桩）**——硬编码的响应，无需编程配置。

## 标准的 Fake 示例 {#a-canonical-fake}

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

通过 `providers` 进行装配，然后在 `beforeEach` 中重置它：

```typescript
const app = await Application.create({
  modules:   [AppModule],
  providers: [[Database, { useClass: FakeDatabase }]],
  disableGracefulShutdown: true,
});
await app.start();

beforeEach(() => {
  (app.resolve(Database) as FakeDatabase).reset();
});
```

同一个 Fake 适用于各个层级的测试——单元测试、集成测试和端到端测试。

## `@omnitron-dev/testing/titan` 辅助工具 {#the-omnitron-devtestingtitan-helpers}

测试包在 **`@omnitron-dev/testing/titan`** 子路径（即该包 `exports` 映射中的 `"./titan"` 入口）下提供了容器级别的测试辅助工具。它们**并未**从包根路径导出——请务必从该子路径导入：

```typescript
import {
  createTestModule,
  MockProvider,
  createMockProvider,
} from '@omnitron-dev/testing/titan';
```

这些工具封装的是 `TestContainer`（`Container` 的子类），而非已启动的 `Application`。当你想在不启动完整生命周期的情况下进行细粒度的 Mock、Spy 监听和交互记录时，可以使用它们。

### `createTestModule` / `TestModule` {#createtestmodule--testmodule}

`createTestModule(options)` 返回一个 `TestModule`（位于 `packages/testing/src/titan/test-module.ts` 中的 `createTestModule`）。其选项类型（`TestModuleOptions`，同文件第 11–21 行）：

```typescript
interface TestModuleOptions {
  modules?:   IModule[];
  providers?: Array<[InjectionToken<any>, ProviderDefinition<any>]>;
  mocks?:     Array<{ token: InjectionToken<any>; mock: any; spy?: boolean }>;
  config?:    Partial<IApplicationConfig>;
  autoMock?:  boolean;
}
```

这里的覆盖通道是 `mocks`——每一项都会为其令牌注册 `{ useValue: mock }`（并可选地进行 Spy 包装）。`TestModule` 还提供了链式 API：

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
| `stub(token, partial)` | 注册部分实现。 |
| `override(token)` | 返回 `{ useValue, useClass, useFactory }`——任选其一。 |
| `spy(token, method)` | 对已注册实例的某个方法进行 spy 监听。 |
| `get(token)` | 从测试容器中解析依赖。 |
| `resetMocks()` / `clearMocks()` / `restore()` | Mock 生命周期控制。 |
| `cleanup()` | 停止应用（如果调用过 `createApplication()`）并恢复容器。 |

> `TestModule.createApplication()` 会构造一个 `Application` 并挂载测试容器，但**不会调用 `start()`**——它用于容器解析测试，而非生命周期测试。如需测试真实生命周期（`onStart`、模块加载顺序、钩子），请使用 `Application.create({ ..., providers: [...] })` 启动并自行调用 `app.start()`（参见[集成测试](./integration.md)）。

### `MockProvider` 与 `createMockProvider` {#mockprovider-and-createmockprovider}

两个不同的辅助工具（`packages/testing/src/titan/nexus/mock-provider.ts`）：

**`MockProvider`**（第 112–126 行）——包装一个普通对象，使每个函数都成为 `vi.fn()`。将其实例直接传给 `useValue` 提供者即可：

```typescript
import { MockProvider } from '@omnitron-dev/testing/titan';

const mailer = new MockProvider({
  send:  async () => ({ id: 'msg_1' }),
  flush: () => {},
});

const app = await Application.create({
  modules:   [AppModule],
  providers: [[MAILER, { useValue: mailer }]],
  disableGracefulShutdown: true,
});

// `mailer.send` is a vi.fn — assert on it directly:
expect(mailer.send).toHaveBeenCalledWith(expect.objectContaining({ to: 'ada@x.com' }));
```

**`createMockProvider(config)`**（第 95–97 行）——根据配置对象（`MockProviderConfig`，第 9–15 行：`{ token, value?, factory?, spy?, autoMock? }`）构建一个 `MockProviderDI`。调用 `.getProvider()` 获取 Nexus 提供者定义：

```typescript
import { createMockProvider } from '@omnitron-dev/testing/titan';

const dbMock = createMockProvider({
  token: DATABASE,
  value: new FakeDatabase(),
});

const app = await Application.create({
  modules:   [AppModule],
  providers: [[DATABASE, dbMock.getProvider()]],  // → { useValue: ... }
  disableGracefulShutdown: true,
});
```

当启用 `autoMock: true`（且未提供 `value`/`factory`）时，该提供者是一个代理对象，会在每次访问属性时惰性返回一个 `vi.fn()`——非常适合用于必须满足依赖声明、但测试中永远不会实际调用的场景。

## 模块级覆盖 {#module-level-overrides}

有时你想覆盖整个*模块*，而非单个提供者。可以定义一个测试变体模块，并在导入时用它替换真实模块：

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
  disableGracefulShutdown: true,
});
```

这在需要跨多个测试将基础设施（数据库、Redis、文件存储）替换为测试友好实现时非常有用。注意这里使用的是模块装饰器的 `{ provide, useClass }` 形态，不同于 `create({ providers: [[token, def]] })` 的元组形态。

## 不替换实现直接进行 Spy 监听 {#spying-without-replacing}

有时你希望观察调用情况而不改变原有行为：

```typescript
import { vi } from 'vitest';

const real = app.resolve(LoggerService);
const spy  = vi.spyOn(real, 'info');

// run code that should log
expect(spy).toHaveBeenCalledWith('ready', expect.objectContaining({ port: 3000 }));
```

Spy 只是包装原实现，并不会替换它。`TestModule.spy(token, method)` 辅助方法对测试容器也能起到同样的效果。

## “两真一假”模式 {#the-two-real-one-fake-pattern}

一种常见的集成测试配置——真实日志器、真实配置、伪造数据库、真实服务：

```typescript
const app = await Application.create({
  modules:   [LoggerModule, ConfigModule.forRoot({ /* ... */ }), UsersModule],
  providers: [[Database, { useClass: FakeDatabase }]],
  disableGracefulShutdown: true,
});
```

无需承担真实数据库的开销即可捕获装配错误。

## 反模式 {#anti-patterns}

- **过度覆盖。** 如果一个测试中每个提供者都被 Mock 了，那么它测试的只是测试本身，而不是你的代码。仅覆盖你需要控制的部分。
- **跨测试共享可变 Fake。** 两个测试如果共享同一个 `FakeDatabase`，就会互相看到对方的数据。请为每个测试使用全新的 Fake，或在 `beforeEach` 中调用 `reset()`。
- **测试框架本身。** “容器能否正确解析提供者？”是框架的职责。请专注于测试你自己的代码，信任框架。
