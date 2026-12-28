---
sidebar_position: 3
id: "zh/testing/integration"
slug: "/zh/docs/testing/integration"
title: "集成测试模式"
description: "真实的 Application，模拟的边界——可扩展的实践方案。"
locale: "zh"
canonicalId: "testing/integration"
canonicalSha256: "1abefa63101bb562"
---

# 集成测试模式 {#integration-patterns}

大约 70% 的缺陷都隐藏在集成层中。各个模块通过真实的依赖注入（DI）装配在一起，但外部服务（数据库、邮件服务、支付提供商、S3）则使用模拟实现。这是信噪比最高的一层。

## 基本模式 {#the-base-pattern}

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

组成部分：

- **`createTestModule`** 会根据你的模块、Provider 覆盖项和 Mock 来组装容器。当测试需要完整的 `Application` 生命周期而不仅仅是容器时，可以对其调用 `createApplication()`。
- **`providers`** 接收 `[token, definition]` 键值对，用于将外部边界服务替换为模拟实现。当你需要的是 Mock 对象而不是类时，`mocks` 则接收 `{ token, mock, spy? }` 条目。
- **`getContainer().resolve(...)`** 可以取出任何依赖（包括模拟实现），以便测试检查调用情况。
- **`cleanup()`** 会销毁容器以及由它启动的所有资源。

事务隔离并不属于此 API 的一部分——请在你的 `beforeEach`/`afterEach` 中围绕模块解析出的连接自行安排，或者为每个 Worker 分配独立的数据库（见下文）。

## 模拟实现模式 {#fake-patterns}

### 模拟邮件服务 {#fake-mailer}

```typescript
class FakeMailer implements IMailer {
  public sent: SentMessage[] = [];

  async send(msg: SentMessage) {
    this.sent.push(msg);
  }
}
```

只需记录调用即可。在操作执行后对 `sent` 进行断言。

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

对于**任何时间相关的逻辑**——退避（backoff）、TTL、cron、防抖（debounce）——都应使用模拟定时器。真实时钟会让测试变慢且不稳定。

### 桩件化的外部 HTTP {#stubbed-external-http}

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

[`msw`](https://mswjs.io/) 会在网络层进行拦截，而无需修改应用代码。

## 数据库隔离与清理 {#transaction-rollback-in-detail}

当测试套件需要可重复的 schema 清理、数据填充或按套件隔离的 schema 时，可以使用 `@omnitron-dev/testing/titan` 中的 `DatabaseTestingModule.forTest(...)` 和 `DatabaseTestingService`：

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

在测试钩子中调用 `await dbTesting.beforeEach()` 和 `await dbTesting.afterEach()` 来清理并在测试之间按需重新填充数据表，并在清理阶段调用 `await dbTesting.afterAll()`。当测试将自身的 PostgreSQL 查询包裹在事务中时，`dbTesting.createSavepoint('sp1')` 和 `dbTesting.rollbackToSavepoint('sp1')` 可以回滚嵌套变更而无需清空整个数据库，同时 `assertDatabaseHas`、`assertDatabaseMissing` 和 `assertDatabaseCount` 可以直接校验存储的数据行。

**注意事项**：事务作用域的隔离仅覆盖同一个连接上的查询；跨多个连接的测试无法看到跨事务的未提交写入。请将这类测试移至端到端测试（E2E），或使用 `DatabaseTestingModule.createIsolatedModule()`。

## 生命周期测试 {#lifecycle-test}

```typescript
import { createTestModule } from '@omnitron-dev/testing/titan';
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

  const mod = createTestModule({ modules: [new AModule(), new BModule()] });
  const app = await mod.createApplication();
  await app.start();

  expect(calls).toEqual(['A', 'B']);
  await mod.cleanup();
});
```

用于断言生命周期执行顺序、钩子触发以及清理销毁逻辑。

## 数据库集成 {#database-integration}

### 内存版 SQLite {#in-memory-sqlite}

当你希望使用快速、无外部依赖的内存版 SQLite 时，可以使用 `@omnitron-dev/testing/titan` 中的 `createTestDatabase` 或 `withTestDatabase`，并传入 `forceSqlite: true`：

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
- 测试以读操作为主，且未用到 Postgres 特有功能。
- 速度优先于真实性。

若不传入 `forceSqlite: true`，`createTestDatabase({ dialect: 'postgres' })` 会在 Docker 可用时自动启动一个 Docker 容器，否则回退到内存版 SQLite（传入 `requireDocker: true` 可使其直接失败而不回退）。

### 真实 Postgres {#real-postgres}

当行级安全（RLS）、触发器、咨询锁或 jsonb 查询非常重要，或者 schema 具有 Postgres 特有特性时，请使用真实的 Postgres。共享测试技术栈可通过环境变量辅助函数访问：

```typescript
import { TEST_POSTGRES_URL } from '@omnitron-dev/testing/env';

mod = createTestModule({
  modules: [new AppModule()],
  providers: [[DATABASE_URL_TOKEN, { useValue: TEST_POSTGRES_URL }]],
});
```

### Docker 托管的测试数据库 {#docker-managed-test-db}

当某个测试套件需要独立的实例而非共享技术栈时：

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
  mod = createTestModule({
    modules: [new AppModule()],
    providers: [[DATABASE_URL_TOKEN, { useValue: `postgres://test:test@localhost:${port}/test` }]],
  });
});
```

`port: 'auto'` 会向操作系统申请一个空闲端口，这正是多个测试套件能够并行运行的原因——固定端口会导致冲突，且报错中出现的端口甚至不是测试主动选择的那个。

## Netron 集成测试 {#netron-integration-tests}

```typescript
import { createTestModule } from '@omnitron-dev/testing/titan';
import { NetronClient } from '@omnitron-dev/netron-browser';
import type { Application } from '@omnitron-dev/titan';

describe('end-to-end users service', () => {
  let mod: TestModule;
  let app: Application;
  let client: NetronClient;

  beforeEach(async () => {
    mod = createTestModule({ modules: [new AppModule()] });
    app = await mod.createApplication();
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
    await mod.cleanup();
  });

  it('returns a user over the wire', async () => {
    const users = await client.service<UsersService>('users');
    const u     = await users.findById('u_42');
    expect(u.email).toBe('a@b.c');
  });
});
```

这是价值最高的集成测试——涵盖了真实的传输格式、真实的序列化、真实的鉴权以及真实的中间件，能够捕获大量被 Mock RPC 测试漏掉的缺陷。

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

`waitForEvents` 会按照请求的顺序，为每个事件名称解析返回一个载荷。请在触发操作**之前**设置好等待——这样可以避免竞态条件。如果你希望检查所有已发出的事件而非仅等待第一个事件，可以使用替代方案 `createEventSpy(bus, 'user.created')`。

## 自定义路由 {#custom-routes}

与 RPC 并存的自定义路由需要单独编写测试：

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

| 层级 | 单次测试预算 |
| ---- | --------------- |
| 裸模块 | <50 ms |
| 含内存数据库 | <100 ms |
| 含 Postgres 回滚 | <200 ms |
| 含真实 HTTP 往返 | <500 ms |
| 含 Docker 启动 | 从常规测试套件中排除 |

如果你超出了这些预算，很可能是单个测试承担了过多的验证内容——请将其拆分，或上移至端到端测试（E2E）。

## CI 注意事项 {#ci-considerations}

- **并行性**：Vitest 按文件 fork 进程。同一文件内的测试共享同一个进程；跨文件的测试则不共享。请尽量减少文件级状态。
- **数据库连接**：在测试配置中限制连接池大小；过多的并行 Worker 加上过大的连接池会导致连接耗尽。
- **容器复用**：在 CI 中，优先跨运行复用 Docker 容器（使用已知名称进行标记，且不自动停止）。
- **快照更新**：将其置于显式的 `pnpm test --update` 命令门控之后——切勿在 CI 中自动更新。

## 最佳实践 {#best-practices}

- **一个测试，一种行为。** 失败的测试应当指向单一的变更。
- **在集成测试中使用真实的 DI**，而不是桩件。DI 的桩件会掩盖装配缺陷。
- **使用真实的 Application 生命周期**，而不是模拟的钩子。
- **在边界处进行覆盖**：邮件服务、支付提供商、第三方 API。不要覆盖内部服务。
- **模拟时钟**，切勿使用 sleep。

## 反模式 {#anti-patterns}

- **对日志输出进行断言。** 日志会变化；请对可观测状态进行断言。
- **对私有状态进行断言。** 请使用公开 API 进行内省。
- **耦合测试执行顺序。** 每个测试都必须能够独立运行。
- **在测试之间共享应用实例**却不进行妥善重置。跨测试的状态泄漏非常隐蔽且难以排查。
- **对非确定性输出使用快照测试。** 时间戳、ID、哈希值——应当排除或进行标准化处理。

## 另请参阅 {#see-also}

- [测试概览](./index.md)
- [测试包](./testing-package.md) — `createTestModule` 与数据库测试 API
- [React 组件测试](./react.md)
- [跨运行时测试](./cross-runtime.md)
- [Titan / 测试 / DI 覆盖](../titan/testing/di-overrides.md)
