---
sidebar_position: 3
id: "zh/testing/integration"
slug: "/zh/docs/testing/integration"
title: "集成测试模式"
description: "真实的 Application 与模拟的外部边界——可扩展的实践方案。"
locale: "zh"
canonicalId: "testing/integration"
canonicalSha256: "b2a564f1cbd886b0"
---

# 集成测试模式 {#integration-patterns}

约 70% 的缺陷都潜藏在集成层中。在这一层，各模块通过真实的依赖注入（DI）装配在一起，而外部服务（数据库、邮件发送器、支付服务商、S3）则被替换为模拟实现。这是信噪比最高的一层测试。

## 基础模式 {#the-base-pattern}

```typescript
import { describe, beforeEach, afterEach, it, expect } from 'vitest';
import { Application } from '@omnitron-dev/titan';
import { AppModule } from '../src/app.module.js';

describe('user invite flow', () => {
  let app: Application;

  beforeEach(async () => {
    app = new Application({
      processHandlers: false,
      disableGracefulShutdown: true,
    });
    await app.registerModule(AppModule);
    app.register(MAILER_TOKEN, { useClass: FakeMailer }, { override: true });
    app.register(PAYMENT_PROVIDER, { useClass: FakeProvider }, { override: true });
    await app.start();
  });

  afterEach(async () => {
    await app.stop();
  });

  it('happy path', async () => {
    const users = app.resolve(UsersService);
    const mailer = app.resolve(MAILER_TOKEN) as FakeMailer;

    await users.invite({ email: 'a@b.c' });

    expect(mailer.sent).toMatchObject([{ to: 'a@b.c', template: 'invite' }]);
  });
});
```

各部分说明：

- **`Application` 配合 `registerModule` 与 `app.register(..., { override: true })`**
  会使用完整的 DI 和生命周期钩子来装配带有 `@Module` 装饰器的类以及 `DynamicModule` 工厂（`forRoot`、`forTest`）。仅对普通的 Nexus `IModule` 对象（例如 `createModule({ name, providers, imports })`）以及仅限容器的 provider 覆盖使用来自 `@omnitron-dev/testing/titan` 的 `createTestModule`——`createTestModule` 会直接调用 `Container.loadModule`，不会读取 `@Module` 装饰器元数据或没有 `.name` 属性的 `DynamicModule` 描述符（请参阅 [`createTestModule` 注意事项](./testing-package.md#createtestmoduleoptions--testmodule)）。
- **`app.register(token, definition, { override: true })`** 会在 `app.start()` 之前替换外部边界服务。（将 `providers` 传入 `Application.create({ modules, providers })` 会在不带 `{ override: true }` 的情况下注册额外的根 provider，若某个模块已注册该 token，则会抛出 `DuplicateRegistrationError`。）
- **`app.resolve(...)`** 可解析出任意 provider（包括模拟实现），以便测试检查实际调用情况。
- **`app.stop()`** 会清理释放容器并妥善执行拆解（teardown）钩子。

事务隔离不属于该 API 的职责——请围绕模块解析出的连接自行在 `beforeEach`/`afterEach` 中安排事务隔离，或为每个 worker 分配独立数据库（见下文）。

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

仅记录调用情况。在操作完成后对 `sent` 进行断言即可。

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

对于**任何依赖时间的逻辑**——退避重试、TTL、定时任务（cron）、防抖（debounce）——都应使用模拟计时器。真实时钟会让测试变慢且不稳定。

### 桩化的外部 HTTP {#stubbed-external-http}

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

当测试套件需要可重复的 schema 清理、种子数据填充（seeding）或按套件隔离的 schema 时，请使用来自 `@omnitron-dev/testing/titan` 的 `DatabaseTestingModule.forTest(...)` 和 `DatabaseTestingService`：

```typescript
import { Application } from '@omnitron-dev/titan';
import {
  DatabaseTestingModule,
  DATABASE_TESTING_SERVICE,
  type DatabaseTestingService,
} from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

// Load DynamicModules (`forTest` / `forRoot`) and `@Module` classes through
// `Application.create(...)`, not `createTestModule(...)`.
const app = await Application.create({
  modules: [
    DatabaseTestingModule.forTest({
      connection: { dialect: 'postgres', connection: process.env.TEST_POSTGRES_URL! },
      autoClean: true,
      preserveTables: ['migrations'],
    }),
    AppModule,
  ],
  processHandlers: false,
  disableGracefulShutdown: true,
});

// DATABASE_TESTING_SERVICE is registered with an async factory — resolve with resolveAsync()
// (synchronous `resolve()` throws AsyncResolutionError).
const dbTesting = await app.container.resolveAsync(DATABASE_TESTING_SERVICE) as DatabaseTestingService;
await dbTesting.initialize();
```

在测试钩子中调用 `await dbTesting.beforeEach()` 和 `await dbTesting.afterEach()` 以在测试之间清理表数据并按需重新填充种子数据，并在拆解阶段调用 `await dbTesting.afterAll()`。若希望在不截断（truncate）整个数据库的情况下实现事务级隔离，请用 `dbTesting.runInTransaction(async (trx) => ...)` 或 `dbTesting.runWithSavepoints(async (trx) => ...)` 包裹测试主体（注意，在 `v0.4.48` 中 `createSavepoint` 和 `rollbackToSavepoint` 始终会抛出异常，因为 `currentTransaction` 未被设置）。`assertDatabaseHas`、`assertDatabaseMissing` 和 `assertDatabaseCount` 返回 `Promise<boolean>`，本身绝不会抛出异常——请务必将其包裹在 `expect(await dbTesting.assertDatabaseHas(...)).toBe(true)` 中使用。

**注意事项**：事务作用域的隔离仅覆盖同一连接上的查询；跨多个连接的测试无法在事务之间看到未提交的写入。请将此类测试移至端到端（E2E）测试，或 `await` 调用 `DatabaseTestingModule.createIsolatedModule()`，其会返回 `Promise<{ module, service?, cleanup }>`。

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

用于断言生命周期执行顺序、钩子触发以及资源清理释放。

## 数据库集成 {#database-integration}

### 内存级 SQLite {#in-memory-sqlite}

当你需要快速、无外部依赖的内存级 SQLite 时，请配合 `forceSqlite: true` 使用来自 `@omnitron-dev/testing/titan` 的 `createTestDatabase` 或 `withTestDatabase`：

```typescript
import { Application } from '@omnitron-dev/titan';
import { withTestDatabase, DatabaseTestingModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

await withTestDatabase({ dialect: 'sqlite', forceSqlite: true }, async (ctx) => {
  const app = await Application.create({
    modules: [
      DatabaseTestingModule.forTest({ connection: ctx.connection, autoClean: true }),
      AppModule,
    ],
    processHandlers: false,
    disableGracefulShutdown: true,
  });
  await app.start();
  try {
    // Run assertions against ctx.connection
  } finally {
    await app.stop();
  }
});
```

适用场景：
- 测试以读操作为主，且未涉及 Postgres 特有功能。
- 速度优先于真实性。

如果不设置 `forceSqlite: true`，`createTestDatabase({ dialect: 'postgres' })` 会在 Docker 可用时自动启动一个 Docker 容器，否则回退到内存级 SQLite（传入 `requireDocker: true` 可在无法使用 Docker 时直接失败，而不是回退）。

### 真实 Postgres {#real-postgres}

当测试涉及 RLS、触发器、咨询锁（advisory locks）或 jsonb 查询，或 schema 针对 Postgres 定制时，请使用真实的 Postgres。共享测试技术栈可通过环境变量辅助函数访问：

```typescript
import { Application } from '@omnitron-dev/titan';
import { TEST_POSTGRES_URL } from '@omnitron-dev/testing/env';

const app = new Application({
  processHandlers: false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(DATABASE_URL_TOKEN, { useValue: TEST_POSTGRES_URL }, { override: true });
await app.start();
```

### Docker 托管的测试数据库 {#docker-managed-test-db}

当测试套件需要独立的数据库实例而非共享测试技术栈时：

```typescript
import { Application } from '@omnitron-dev/titan';
import { DatabaseTestManager, type DockerContainer } from '@omnitron-dev/testing/docker';

let postgres: DockerContainer;
let app: Application;

beforeAll(async () => {
  postgres = await DatabaseTestManager.createPostgresContainer({ port: 'auto' });
}, 60_000);

afterAll(async () => {
  await postgres.cleanup();
});

beforeEach(async () => {
  const port = postgres.ports.get(5432);
  // Default createPostgresContainer credentials are testuser / testpass / testdb
  app = new Application({
    processHandlers: false,
    disableGracefulShutdown: true,
  });
  await app.registerModule(AppModule);
  app.register(
    DATABASE_URL_TOKEN,
    { useValue: `postgresql://testuser:testpass@localhost:${port}/testdb` },
    { override: true },
  );
  await app.start();
});
```

`port: 'auto'` 会向操作系统请求一个空闲端口，这也是允许多个测试套件并行运行的关键——固定端口会导致冲突，且报错信息中显示的端口往往并非测试代码所指定的端口。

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
    const port = app.netron!.transportServers.get('http')!.port!;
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

这是价值最高的集成测试——覆盖真实的传输线格式、真实的序列化、真实的鉴权以及真实的中间件。它能捕获大量被模拟 RPC 测试漏掉的缺陷。

## 事件驱动断言 {#event-driven-assertions}

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

it('fires user.created after invite', async () => {
  const bus = app.resolve(EVENT_BUS_TOKEN);
  const users = app.resolve(UsersService);

  const eventPromise = waitForEvents(bus, ['user.created'], 2_000);
  await users.invite({ email: 'a@b.c' });

  const [user] = await eventPromise;
  expect(user.email).toBe('a@b.c');
});
```

`waitForEvents` 会按照请求的事件名称顺序，为每个事件返回一个载荷（payload）后完成解析。请务必在触发操作**之前**设置好等待——这样可以避免竞态条件。如果你想检查发出的所有事件而不只是等待第一个事件，可以改用 `createEventSpy(bus, 'user.created')`。

## 自定义路由 {#custom-routes}

除 RPC 之外的自定义路由也需要单独的测试：

```typescript
it('serves images via /render/image/*', async () => {
  await app.start();
  const port = app.netron!.transportServers.get('http')!.port!;

  const r = await fetch(`http://localhost:${port}/render/image/bucket-1/photo.jpg?width=200`);
  expect(r.status).toBe(200);
  expect(r.headers.get('content-type')).toBe('image/webp');
});
```

使用普通的 `fetch` 请求该路由；对状态码、响应头和响应体进行断言。

## 速度预算 {#speed-budget}

为了让集成测试套件保持高速运行：

| 层级 | 单测耗时预算 |
| ---- | ------------ |
| 纯模块 | <50 ms |
| 含内存级数据库 | <100 ms |
| 含 Postgres 回滚 | <200 ms |
| 含真实 HTTP 往返 | <500 ms |
| 含 Docker 启动 | 不纳入常规测试套件 |

如果超出上述预算，通常说明单个测试涵盖的内容过多——请拆分测试或将其移至 E2E 测试。

## CI 注意事项 {#ci-considerations}

- **并行性**：Vitest 按文件 fork 进程。同一文件内的测试共享进程；跨文件的测试则彼此隔离。请尽量减少文件级别的状态。
- **数据库连接**：在测试配置中限制连接池大小；大量并行 worker 加上过大的连接池会导致连接耗尽。
- **容器复用**：在 CI 中，建议在多次运行之间复用 Docker 容器（使用已知名称标记且不自动停止）。
- **快照更新**：必须通过显式的 `pnpm test --update` 控制——切勿在 CI 中自动更新快照。

## 最佳实践 {#best-practices}

- **一个测试，一个行为。** 失败的测试应当只指向单一变更。
- **在集成测试中使用真实的 DI**，而非桩实现（stub）。对 DI 使用桩实现会掩盖装配错误。
- **使用真实的 Application** 生命周期，而非模拟钩子。
- **仅在边界处进行覆盖**：邮件发送器、支付服务商、第三方 API。不要覆盖内部服务。
- **使用模拟时钟**，切勿使用 `sleep`。

## 反模式 {#anti-patterns}

- **对日志输出进行断言。** 日志随时可能变动；应对可观测的状态进行断言。
- **对私有状态进行断言。** 请通过公开 API 进行内省检查。
- **耦合测试执行顺序。** 每个测试都必须能够独立运行。
- **在未妥善重置的情况下跨测试共享应用实例。** 跨测试的状态泄漏非常隐蔽。
- **对非确定性输出进行快照测试。** 时间戳、ID、哈希值——务必排除或脱敏处理。

## 另请参阅 {#see-also}

- [测试概览](./index.md)
- [Testing 测试包](./testing-package.md) — `createTestModule` 与数据库测试 API
- [React 组件测试](./react.md)
- [跨运行时测试](./cross-runtime.md)
- [Titan / 测试 / DI 覆盖](../titan/testing/di-overrides.md)
