---
sidebar_position: 3
id: "zh/testing/integration"
slug: "/zh/docs/testing/integration"
title: "集成测试模式"
description: "真实应用实例，模拟外部边界——可扩展的实战方案。"
locale: "zh"
canonicalId: "testing/integration"
canonicalSha256: "b628d40c5a78e59e"
---

# 集成测试模式 {#integration-patterns}

集成测试层是约 70% Bug 潜伏的地方。各模块通过真实的依赖注入（DI）装配在一起，而外部服务（数据库、邮件发送器、支付服务商、S3）则被替换为模拟实现（Fake）。这一层的信噪比最高。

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

- **`Application` 配合 `registerModule` + `app.register(..., { override: true })`**：
  使用完整的依赖注入与生命周期钩子，装配带 `@Module` 装饰器的类以及 `DynamicModule` 工厂（`forRoot`、`forTest`）。仅在针对普通的 Nexus `IModule` 对象（例如 `createModule({ name, providers, imports })`）以及仅限容器级别的提供者覆盖时，才使用 `@omnitron-dev/testing/titan` 中的 `createTestModule`——`createTestModule` 会直接调用 `Container.loadModule`，不会读取 `@Module` 装饰器元数据或没有 `.name` 属性的 `DynamicModule` 描述符（参见 [`createTestModule` 注意事项](./testing-package.md#createtestmoduleoptions--testmodule)）。
- **`app.register(token, definition, { override: true })`**：
  在 `app.start()` 之前替换外部边界服务。（将 `providers` 传入 `Application.create({ modules, providers })` 会在不带 `{ override: true }` 的情况下注册额外的根级提供者，如果某个模块已经注册了该令牌，则会抛出 `DuplicateRegistrationError`。）
- **`app.resolve(...)`**：
  取出包括模拟实现在内的任意提供者，以便测试断言其被调用的情况。
- **`app.stop()`**：
  销毁容器并干净地执行清理钩子。

事务隔离不属于此 API 的职责范围——请围绕模块解析出的连接在自己的 `beforeEach`/`afterEach` 中自行安排，或者为每个 Worker 分配独立数据库（见下文）。

## 模拟实现模式 {#fake-patterns}

### 模拟邮件发送器 {#fake-mailer}

```typescript
class FakeMailer implements IMailer {
  public sent: SentMessage[] = [];

  async send(msg: SentMessage) {
    this.sent.push(msg);
  }
}
```

只负责记录调用情况。执行操作后直接对 `sent` 进行断言即可。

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

对**任何与时间相关的逻辑**——退避重试、TTL、定时任务（cron）、防抖（debounce）——都应使用模拟定时器。真实时钟会让测试既慢又容易出现偶发失败。

### 桩替换外部 HTTP {#stubbed-external-http}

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

[`msw`](https://mswjs.io/) 会在网络层拦截请求，无需改动应用代码。

## 数据库隔离与清理 {#transaction-rollback-in-detail}

当测试套件需要可重复的 Schema 清理、数据填充（seeding）或按套件隔离的 Schema 时，请使用 `@omnitron-dev/testing/titan` 中的 `DatabaseTestingModule.forTest(...)` 与 `DatabaseTestingService`：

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

在测试钩子中调用 `await dbTesting.beforeEach()` 和 `await dbTesting.afterEach()`，即可在测试之间清理并按需重新填充数据表；在清理阶段调用 `await dbTesting.afterAll()`。当某个测试将自身的 PostgreSQL 查询包裹在事务中时，`dbTesting.createSavepoint('sp1')` 与 `dbTesting.rollbackToSavepoint('sp1')` 可以回滚嵌套的变更，而无需截断整张数据库表。`assertDatabaseHas`、`assertDatabaseMissing` 和 `assertDatabaseCount` 返回 `Promise<boolean>`，它们本身不会抛出异常——务必将其包裹在 `expect(await dbTesting.assertDatabaseHas(...)).toBe(true)` 中使用。

**注意事项**：事务作用域的隔离仅覆盖同一连接上的查询；跨多个连接的测试无法看到跨事务的未提交写入。请将这类测试移至端到端测试（E2E），或者等待 `DatabaseTestingModule.createIsolatedModule()`，它会返回 `Promise<{ module, service?, cleanup }>`。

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

用于断言生命周期的执行顺序、钩子触发以及清理销毁逻辑。

## 数据库集成 {#database-integration}

### 内存级 SQLite {#in-memory-sqlite}

如果你需要快速、零外部依赖的内存级 SQLite，请使用 `@omnitron-dev/testing/titan` 中的 `createTestDatabase` 或 `withTestDatabase`，并传入 `forceSqlite: true`：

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
- 测试以读操作为主，且未用到 Postgres 特有特性。
- 速度优先于环境真实性。

若未传入 `forceSqlite: true`，`createTestDatabase({ dialect: 'postgres' })` 会在 Docker 可用时自动启动一个 Docker 容器，否则回退到内存级 SQLite（传入 `requireDocker: true` 可使其在无 Docker 时直接失败而非回退）。

### 真实 Postgres {#real-postgres}

当测试涉及行级安全（RLS）、触发器、咨询锁（advisory locks）或 jsonb 查询，或者 Schema 本身依赖 Postgres 特性时，请使用真实的 Postgres。可通过环境辅助函数连接共享测试栈：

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

当测试套件需要独立数据库实例而不是共享测试栈时：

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

`port: 'auto'` 会向操作系统申请一个空闲端口，这也是多个测试套件能够并行运行的关键——固定端口会导致冲突，而且报错信息中显示的端口往往并不是测试原本指定的那一个。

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

这是最具价值的集成测试——覆盖真实的线协议格式、真实的序列化、真实的鉴权以及真实的中间件，能够捕获大量 Mock RPC 测试会漏掉的 Bug。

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

`waitForEvents` 会按照请求的顺序，为每个事件名解析返回一个负载（payload）。请在触发操作**之前**设置好等待——这样可以避免竞态条件。如果你希望检查已发出的所有事件，而不只是等待首个事件，可以使用替代方案 `createEventSpy(bus, 'user.created')`。

## 自定义路由 {#custom-routes}

与 RPC 并存的自定义路由也需要各自的测试：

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

## 耗时预算 {#speed-budget}

为了保持集成测试套件的高速执行：

| 层级 | 单条测试耗时预算 |
| ---- | ---------------- |
| 纯模块 | <50 ms |
| 带内存数据库 | <100 ms |
| 带 Postgres 回滚 | <200 ms |
| 带真实 HTTP 往返 | <500 ms |
| 带 Docker 启动引导 | 不纳入常规测试套件 |

如果超出了这些预算，说明单条测试可能承担了过多职责——请拆分测试，或将其移至端到端测试（E2E）。

## CI 注意事项 {#ci-considerations}

- **并行执行**：Vitest 按文件派生进程（fork）。同一文件内的测试共享进程；跨文件的测试则相互隔离。请尽量减少文件级共享状态。
- **数据库连接**：在测试配置中限制连接池大小；过多并行 Worker 加上过大的连接池会导致连接耗尽。
- **容器复用**：在 CI 环境中，建议跨次运行复用 Docker 容器（使用已知名称标记且不自动停止）。
- **快照更新**：将快照更新严格限制在显式执行 `pnpm test --update` 时——切勿在 CI 中自动更新快照。

## 最佳实践 {#best-practices}

- **一个测试，一个行为。** 失败的测试应当能明确指向单一变更。
- **在集成测试中使用真实的 DI**，而非桩对象（Stub）。DI 桩对象会掩盖装配错误。
- **使用真实的 Application** 生命周期，而非模拟的钩子。
- **仅在边界处覆盖**：邮件发送器、支付服务商、第三方 API。不要覆盖内部服务。
- **使用模拟时钟**，切勿使用 sleep。

## 反模式 {#anti-patterns}

- **对日志输出进行断言。** 日志随时可能变动；应当对可观测的状态进行断言。
- **对私有状态进行断言。** 请通过公开 API 进行状态检查。
- **耦合测试执行顺序。** 每条测试都必须能够独立运行。
- **跨测试共享应用实例**却未做妥善重置。跨测试的状态泄漏非常隐蔽且难以排查。
- **对非确定性输出做快照测试。** 时间戳、ID、哈希值等必须排除或进行脱敏处理。

## 另请参阅 {#see-also}

- [测试概览](./index.md)
- [测试包](./testing-package.md) — `createTestModule` 与数据库测试 API
- [React 组件测试](./react.md)
- [跨运行时测试](./cross-runtime.md)
- [Titan / 测试 / DI 覆盖](../titan/testing/di-overrides.md)
