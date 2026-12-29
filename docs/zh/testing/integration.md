---
sidebar_position: 3
id: "zh/testing/integration"
slug: "/zh/docs/testing/integration"
title: "集成模式"
description: "真实的 Application，模拟的外部边界——可扩展的测试方案。"
locale: "zh"
canonicalId: "testing/integration"
canonicalSha256: "9e09319977dc1322"
---

# 集成模式 {#integration-patterns}

大约 70% 的缺陷都隐藏在集成层中。各模块通过真实的依赖注入（DI）组装在一起，而外部服务（数据库、邮件服务、支付提供商、S3）则被替换为模拟实现。这一层拥有最高的信噪比。

## 基础模式 {#the-base-pattern}

```typescript
import { describe, beforeEach, afterEach, it, expect } from 'vitest';
import { createTestModule, type TestModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

describe('user invite flow', () => {
  let mod: TestModule;

  beforeEach(() => {
    // `TestModuleOptions.modules` expects `IModule` instances (for example
    // `new AppModule()` or an object implementing `IModule`), not bare `@Module`
    // class constructors.
    mod = createTestModule({
      modules: [new AppModule()],
      providers: [
        [MAILER_TOKEN, { useClass: FakeMailer }],
        [PAYMENT_PROVIDER, { useClass: FakeProvider }],
      ],
    });
  });

  afterEach(async () => {
    await mod.cleanup();
  });

  it('happy path', async () => {
    const container = mod.getContainer();
    const users = container.resolve(UsersService);
    const mailer = container.resolve(MAILER_TOKEN) as FakeMailer;

    await users.invite({ email: 'a@b.c' });

    expect(mailer.sent).toMatchObject([{ to: 'a@b.c', template: 'invite' }]);
  });
});
```

核心组成：

- **`createTestModule`** 根据你的模块、Provider 覆盖项和 Mock 配置组装一个 DI 容器，用于通过 `mod.getContainer()` 进行容器级测试。当测试需要完整的 `Application` 生命周期（`start()` / `stop()`、模块钩子、Netron 监听器）时，请直接使用 `Application.create({ modules, providers, disableGracefulShutdown: true })` 构建（参见 [`TestModule.createApplication()` 注意事项](./testing-package.md#createtestmoduleoptions--testmodule)）。
- **`providers`** 接收 `[token, definition]` 键值对，将外部边界服务替换为模拟实现（fake）。当你希望使用 Mock 对象而非类时，`mocks` 接收 `{ token, mock, spy? }` 条目。
- **`getContainer().resolve(...)`** 可以解析容器中的任意内容（包括模拟实现），以便测试检查哪些方法被调用过。
- **`cleanup()`** 销毁容器及其启动的所有资源。

事务隔离不属于此 API 的职责范围——请在你的 `beforeEach`/`afterEach` 中围绕模块解析出的连接自行编排，或为每个工作进程分配独立的数据库（见下文）。

## 模拟模式 {#fake-patterns}

### 模拟邮件服务 {#fake-mailer}

```typescript
class FakeMailer implements IMailer {
  public sent: SentMessage[] = [];

  async send(msg: SentMessage) {
    this.sent.push(msg);
  }
}
```

仅用于记录调用。在执行操作后对 `sent` 进行断言即可。

### 模拟时钟 {#fake-clock}

```typescript
import { vi } from 'vitest';

beforeEach(() => vi.useFakeTimers());
afterEach(()  => vi.useRealTimers());

it('respects backoff', async () => {
  const promise = withRetry(() => failOnce());
  await vi.advanceTimersByTimeAsync(500);
  await vi.advanceTimersByTimeAsync(1_000);
  expect(await promise).toBe('success');
});
```

对于**任何与时间相关的逻辑**——退避重试、TTL、定时任务（cron）、防抖（debounce）——都应使用模拟定时器（fake timers）。真实时钟会让测试变得缓慢且不稳定。

### 外部 HTTP 测试桩 {#stubbed-external-http}

```typescript
import { setupServer } from 'msw/node';
import { http, HttpResponse } from 'msw';

const server = setupServer(
  http.get('https://api.partner.example/v1/users/:id', () =>
    HttpResponse.json({ id: 'remote-1', email: 'partner@x.com' })),
);

beforeAll(() => server.listen());
afterEach(() => server.resetHandlers());
afterAll(()  => server.close());
```

[`msw`](https://mswjs.io/) 会在网络层进行拦截，无需修改应用代码。

## 数据库隔离与清理 {#transaction-rollback-in-detail}

当测试套件需要可重复的 schema 清理、数据填充（seeding）或按套件隔离的 schema 时，请使用 `@omnitron-dev/testing/titan` 中的 `DatabaseTestingModule.forTest(...)` 和 `DatabaseTestingService`：

```typescript
import {
  createTestModule,
  DatabaseTestingModule,
  DATABASE_TESTING_SERVICE,
  type DatabaseTestingService,
} from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

const mod = createTestModule({
  modules: [
    DatabaseTestingModule.forTest({
      connection: { dialect: 'postgres', connection: process.env.TEST_POSTGRES_URL! },
      autoClean: true,
      preserveTables: ['migrations'],
    }),
    new AppModule(),
  ],
});

// DATABASE_TESTING_SERVICE is registered with an async factory — resolve with resolveAsync()
// (synchronous `resolve()` throws AsyncResolutionError).
const dbTesting = await mod.getContainer().resolveAsync(DATABASE_TESTING_SERVICE) as DatabaseTestingService;
await dbTesting.initialize();
```

在测试钩子中调用 `await dbTesting.beforeEach()` 和 `await dbTesting.afterEach()`，以在测试之间清理并按需重新填充数据表，并在收尾阶段调用 `await dbTesting.afterAll()`。当测试在事务中包装其自身的 PostgreSQL 查询时，`dbTesting.createSavepoint('sp1')` 和 `dbTesting.rollbackToSavepoint('sp1')` 可以在不清空整个数据库的情况下回滚嵌套变更。`assertDatabaseHas`、`assertDatabaseMissing` 和 `assertDatabaseCount` 返回 `Promise<boolean>`，它们本身不会抛出异常——请务必将它们包装在 `expect(await dbTesting.assertDatabaseHas(...)).toBe(true)` 中使用。

**注意事项**：事务作用域的隔离仅覆盖同一连接上的查询；跨多个连接的测试无法看到跨事务未提交的写入。请将这类测试移至 E2E，或等待 `DatabaseTestingModule.createIsolatedModule()`，该函数返回 `Promise<{ module, service?, cleanup }>`。

## 生命周期测试 {#lifecycle-test}

```typescript
import { Application } from '@omnitron-dev/titan';
import { Module } from '@omnitron-dev/titan/decorators';
import type { IModule } from '@omnitron-dev/titan/nexus';

it('runs lifecycle hooks in module order', async () => {
  const calls: string[] = [];

  @Module({ providers: [] })
  class AModule implements IModule {
    readonly name = 'A';
    async onStart() { calls.push('A'); }
  }

  @Module({ imports: [AModule], providers: [] })
  class BModule implements IModule {
    readonly name = 'B';
    async onStart() { calls.push('B'); }
  }

  const app = await Application.create({
    modules:                 [AModule, BModule],
    disableGracefulShutdown: true,
    processHandlers:         false,
  });
  await app.start();

  try {
    expect(calls).toEqual(['A', 'B']);
  } finally {
    await app.stop();
  }
});
```

断言生命周期执行顺序、钩子触发以及清理销毁逻辑。

## 数据库集成 {#database-integration}

### 内存版 SQLite {#in-memory-sqlite}

当你希望使用快速、无外部依赖的内存版 SQLite 时，请配合 `forceSqlite: true` 使用 `@omnitron-dev/testing/titan` 中的 `createTestDatabase` 或 `withTestDatabase`：

```typescript
import { withTestDatabase, DatabaseTestingModule, createTestModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

await withTestDatabase({ dialect: 'sqlite', forceSqlite: true }, async (ctx) => {
  const mod = createTestModule({
    modules: [
      DatabaseTestingModule.forTest({ connection: ctx.connection, autoClean: true }),
      new AppModule(),
    ],
  });
  try {
    // Run assertions against ctx.connection
  } finally {
    await mod.cleanup();
  }
});
```

适用场景：
- 测试以读操作为主，且不涉及 Postgres 特有功能。
- 速度优先于真实性。

若未设置 `forceSqlite: true`，当 Docker 可用时，`createTestDatabase({ dialect: 'postgres' })` 会自动启动一个 Docker 容器，否则回退到内存版 SQLite（传入 `requireDocker: true` 可在无法使用 Docker 时直接失败而非回退）。

### 真实 Postgres {#real-postgres}

当行级安全（RLS）、触发器、咨询锁（advisory locks）或 jsonb 查询非常重要，或者 schema 专属于 Postgres 时，请使用真实的 Postgres。共享测试栈可通过环境变量辅助函数访问：

```typescript
import { TEST_POSTGRES_URL } from '@omnitron-dev/testing/env';

mod = createTestModule({
  modules: [new AppModule()],
  providers: [[DATABASE_URL_TOKEN, { useValue: TEST_POSTGRES_URL }]],
});
```

### Docker 托管的测试数据库 {#docker-managed-test-db}

当某个测试套件需要独立实例而非共享测试栈时：

```typescript
import { DatabaseTestManager, type DockerContainer } from '@omnitron-dev/testing/docker';

let postgres: DockerContainer;

beforeAll(async () => {
  postgres = await DatabaseTestManager.createPostgresContainer({ port: 'auto' });
}, 60_000);

afterAll(async () => {
  await postgres.cleanup();
});

beforeEach(() => {
  const port = postgres.ports.get(5432);
  // Default createPostgresContainer credentials are testuser / testpass / testdb
  mod = createTestModule({
    modules: [new AppModule()],
    providers: [[DATABASE_URL_TOKEN, { useValue: `postgresql://testuser:testpass@localhost:${port}/testdb` }]],
  });
});
```

`port: 'auto'` 会向操作系统请求一个空闲端口，这也是多个测试套件能够并行运行的关键——固定端口会导致端口冲突，且报错中提及的端口往往并非测试显式选择的端口。

## Netron 集成测试 {#netron-integration-tests}

```typescript
import { Application } from '@omnitron-dev/titan';
import { NetronClient } from '@omnitron-dev/netron-browser';

describe('end-to-end users service', () => {
  let app: Application;
  let client: NetronClient;

  beforeEach(async () => {
    app = await Application.create({
      modules:                 [AppModule],
      disableGracefulShutdown: true,
      processHandlers:         false,
    });
    await app.start();

    // Register the transport server with `port: 0` and read back the port
    // the OS assigned — the server reports the port it bound, not the one
    // it was asked for.
    const port = app.netron.transportServers.get('http')!.port!;
    client = new NetronClient({ url: `http://localhost:${port}` });
    await client.connect();
  });

  afterEach(async () => {
    await client.disconnect();
    await app.stop();
  });

  it('returns a user over the wire', async () => {
    const users = client.service<UsersService>('users');
    const u     = await users.findById('u_42');
    expect(u.email).toBe('a@b.c');
  });
});
```

这是价值最高的集成测试——真实的传输格式、真实的序列化、真实的鉴权、真实的中间件。它能捕获大量被 Mock RPC 测试遗漏的缺陷。

## 事件驱动断言 {#event-driven-assertions}

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

it('fires user.created after invite', async () => {
  const container = mod.getContainer();
  const bus = container.resolve(EVENT_BUS_TOKEN);
  const users = container.resolve(UsersService);

  const eventPromise = waitForEvents(bus, ['user.created'], 2_000);
  await users.invite({ email: 'a@b.c' });

  const [user] = await eventPromise;
  expect(user.email).toBe('a@b.c');
});
```

`waitForEvents` 会按请求的顺序解析为每个事件名称对应的一份载荷。请在触发操作**之前**设置等待——这样可以避免竞态条件。当你希望检查所有已发出的事件而非仅等待第一个时，可以使用替代方案 `createEventSpy(bus, 'user.created')`。

## 自定义路由 {#custom-routes}

与 RPC 并存的自定义路由需要单独的测试：

```typescript
it('serves images via /render/image/*', async () => {
  await app.start();
  const port = app.netron.transportServers.get('http')!.port!;

  const r = await fetch(`http://localhost:${port}/render/image/bucket-1/photo.jpg?width=200`);
  expect(r.status).toBe(200);
  expect(r.headers.get('content-type')).toBe('image/webp');
});
```

使用普通的 `fetch` 请求该路由；对状态码、响应头和响应体进行断言。

## 速度预算 {#speed-budget}

为了让集成测试套件保持高速运行：

| 层级 | 单测试耗时预算 |
| ---- | -------------- |
| 裸模块 | <50 ms |
| 搭配内存数据库 | <100 ms |
| 搭配 Postgres 回滚 | <200 ms |
| 搭配真实 HTTP 往返 | <500 ms |
| 搭配 Docker 启动 | 从常规套件中排除 |

如果超出这些预算，说明你在单个测试中测了太多内容——请拆分测试或将其移至 E2E。

## CI 注意事项 {#ci-considerations}

- **并行性**：Vitest 按文件派生进程（fork）。同一文件内的测试共享进程；跨文件的测试则相互独立。请尽量减少文件级状态。
- **数据库连接数**：在测试配置中限制连接池大小；大量并行工作进程加上过大的连接池会导致连接耗尽。
- **容器复用**：在 CI 中，优先在多次运行之间复用 Docker 容器（使用已知名称标记且不自动停止）。
- **快照更新**：将更新控制在显式的 `pnpm test --update` 命令下——切勿在 CI 中自动更新快照。

## 最佳实践 {#best-practices}

- **一个测试，一种行为。** 失败的测试应当明确指向单一变更。
- **在集成测试中使用真实的 DI**，而非桩实现（stub）。DI 的桩实现会掩盖装配缺陷。
- **使用真实的 Application** 生命周期，而非 Mock 钩子。
- **仅在边界处进行覆盖**：邮件服务、支付提供商、第三方 API。不要覆盖内部服务。
- **模拟时钟**，切勿使用 sleep。

## 反模式 {#anti-patterns}

- **对日志输出进行断言。** 日志内容会变化；应对可观测的状态进行断言。
- **对私有状态进行断言。** 请使用公开 API 进行状态检查。
- **耦合测试执行顺序。** 每个测试都必须能够独立运行。
- **在未妥善重置的情况下跨测试共享应用实例。** 测试间的状态泄漏非常隐蔽。
- **对非确定性输出使用快照测试。** 时间戳、ID、哈希值——请排除或进行脱敏规范化处理。

## 另请参阅 {#see-also}

- [测试概览](./index.md)
- [Testing 包](./testing-package.md) — `createTestModule` 与数据库测试 API
- [React 组件测试](./react.md)
- [跨运行时测试](./cross-runtime.md)
- [Titan / 测试 / DI 覆盖](../titan/testing/di-overrides.md)
