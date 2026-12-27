---
sidebar_position: 3
id: "zh/testing/integration"
slug: "/zh/docs/testing/integration"
title: "集成模式"
description: "真实的 Application，模拟的边界——可扩展的实践方案。"
locale: "zh"
canonicalId: "testing/integration"
canonicalSha256: "3f61bffeb4e0d74e"
---

# 集成模式 {#integration-patterns}

约 70% 的缺陷都隐藏在集成层中。各个模块通过真实的依赖注入（DI）装配在一起，而外部服务（数据库、邮件服务、支付提供商、S3）则被替换为模拟实现（fake）。这一层的信噪比最高。

## 基础模式 {#the-base-pattern}

```typescript
import { describe, beforeEach, afterEach, it, expect } from 'vitest';
import { createTestModule, type TestModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

describe('user invite flow', () => {
  let mod: TestModule;

  beforeEach(() => {
    mod = createTestModule({
      modules: [AppModule],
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

- **`createTestModule`** 根据你的模块、提供者覆写和模拟对象组装容器。当测试需要完整的 `Application` 生命周期而不只是容器时，可在其上调用 `createApplication()`。
- **`providers`** 接收 `[token, definition]` 键值对，用于将外部边界服务替换为模拟实现。当你希望使用模拟对象而非类时，`mocks` 接收 `{ token, mock, spy? }` 条目。
- **`getContainer().resolve(...)`** 可解析出任何实例（包括模拟实现），以便测试检查实际调用情况。
- **`cleanup()`** 销毁容器及其启动的所有资源。

事务隔离不属于该 API 的职责——请在你自己的 `beforeEach`/`afterEach` 中围绕模块解析出的连接自行编排，或者为每个工作进程分配独立的数据库（见下文）。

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

只负责记录调用。执行操作后，直接对 `sent` 进行断言即可。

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

对于**任何依赖时间的逻辑**——退避重试、TTL、cron 定时任务、防抖——都应使用模拟定时器。真实时钟会让测试变得缓慢且不稳定。

### 桩化外部 HTTP 请求 {#stubbed-external-http}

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

[`msw`](https://mswjs.io/) 在网络层进行拦截，无需修改应用代码。

## 数据库隔离与清理 {#transaction-rollback-in-detail}

当测试套件需要可重复的 schema 清理、数据填充（seeding）或按套件隔离的 schema 时，可使用来自 `@omnitron-dev/testing/titan` 的 `DatabaseTestingModule.forTest(...)` 和 `DatabaseTestingService`：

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
    AppModule,
  ],
});

const dbTesting = mod.getContainer().resolve(DATABASE_TESTING_SERVICE) as DatabaseTestingService;
await dbTesting.initialize();
```

在测试钩子中调用 `await dbTesting.beforeEach()` 和 `await dbTesting.afterEach()`，以在测试之间清理数据表并按需重新填充数据；在清理阶段调用 `await dbTesting.afterAll()`。当测试将自身的 PostgreSQL 查询包装在事务中时，`dbTesting.createSavepoint('sp1')` 和 `dbTesting.rollbackToSavepoint('sp1')` 可以回滚嵌套变更而无需清空整个数据库；同时，`assertDatabaseHas`、`assertDatabaseMissing` 和 `assertDatabaseCount` 可直接验证已存储的数据行。

**注意**：事务级隔离仅覆盖同一连接上的查询；跨多个连接的测试无法看到其他事务中未提交的写入。请将这类测试移至 E2E，或改用 `DatabaseTestingModule.createIsolatedModule()`。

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

用于断言生命周期顺序、钩子触发以及清理销毁逻辑。

## 数据库集成 {#database-integration}

### 内存 SQLite {#in-memory-sqlite}

如果你希望使用快速、无外部依赖的内存 SQLite，可使用来自 `@omnitron-dev/testing/titan` 的 `createTestDatabase` 或 `withTestDatabase`，并设置 `forceSqlite: true`：

```typescript
import { withTestDatabase, DatabaseTestingModule, createTestModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

await withTestDatabase({ dialect: 'sqlite', forceSqlite: true }, async (ctx) => {
  const mod = createTestModule({
    modules: [
      DatabaseTestingModule.forTest({ connection: ctx.connection, autoClean: true }),
      AppModule,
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
- 测试以读取为主，且不涉及 Postgres 特有功能。
- 速度优先于真实性。

如果不设置 `forceSqlite: true`，`createTestDatabase({ dialect: 'postgres' })` 会在 Docker 可用时自动启动一个 Docker 容器，否则回退到内存 SQLite（传入 `requireDocker: true` 可在无法启动时直接失败，而不回退）。

### 真实 Postgres {#real-postgres}

当行级安全（RLS）、触发器、咨询锁（advisory locks）或 jsonb 查询至关重要，或者 schema 本身依赖 Postgres 特性时，请使用真实的 Postgres。共享测试技术栈可通过环境变量辅助函数访问：

```typescript
import { TEST_POSTGRES_URL } from '@omnitron-dev/testing/env';

mod = createTestModule({
  modules: [AppModule],
  providers: [[DATABASE_URL_TOKEN, { useValue: TEST_POSTGRES_URL }]],
});
```

### Docker 托管的测试数据库 {#docker-managed-test-db}

当某个测试套件需要独立实例而非共享技术栈时：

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
    modules: [AppModule],
    providers: [[DATABASE_URL_TOKEN, { useValue: `postgres://test:test@localhost:${port}/test` }]],
  });
});
```

`port: 'auto'` 会向操作系统请求一个空闲端口，从而允许多个测试套件并行运行——固定端口会导致端口冲突，而报错信息中显示的端口往往并非测试主动选择的值。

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
    mod = createTestModule({ modules: [AppModule] });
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

这是价值最高的集成测试——涵盖真实的线缆协议格式、真实的序列化、真实的鉴权以及真实的中间件。它可以捕获大量模拟 RPC 测试会漏掉的缺陷。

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

`waitForEvents` 会按请求的顺序为每个事件名称返回对应的一个负载（payload）。务必在触发操作**之前**设置等待，以避免竞态条件。如果你想检查所有已发出的事件而非仅等待第一个，可以使用替代方案 `createEventSpy(bus, 'user.created')`。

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

## 耗时预算 {#speed-budget}

为了保持集成测试套件的高效运行：

| 层级 | 单测试耗时预算 |
| ---- | --------------- |
| 纯模块 | <50 ms |
| 搭配内存数据库 | <100 ms |
| 搭配 Postgres 回滚 | <200 ms |
| 搭配真实 HTTP 往返 | <500 ms |
| 搭配 Docker 启动 | 不计入常规测试套件 |

如果超出这些预算，说明单个测试覆盖的内容可能过多——请拆分测试或将其移至 E2E。

## CI 注意事项 {#ci-considerations}

- **并行度**：Vitest 按文件派生（fork）进程。同一文件内的测试共享一个进程；跨文件的测试则不共享。请尽量减少文件级状态。
- **数据库连接**：在测试配置中限制连接池大小；大量并行工作进程叠加大型连接池会导致连接耗尽。
- **容器复用**：在 CI 中，建议在多次运行间复用 Docker 容器（使用已知名称标记并关闭自动停止）。
- **快照更新**：必须通过显式的 `pnpm test --update` 触发——切勿在 CI 中自动更新。

## 最佳实践 {#best-practices}

- **一个测试只测一种行为。** 失败的测试应当只指向单一变更。
- **集成测试中使用真实的 DI**，不要使用桩对象（stub）。对 DI 打桩会掩盖装配缺陷。
- **使用真实的 Application 生命周期**，不要模拟钩子函数。
- **仅在边界处覆写**：邮件服务、支付提供商、第三方 API。不要覆写内部服务。
- **使用模拟时钟**，绝不使用 sleep。

## 反模式 {#anti-patterns}

- **对日志输出进行断言。** 日志内容容易变化；应当对可观测状态进行断言。
- **对私有状态进行断言。** 请使用公共 API 进行状态检查。
- **耦合测试执行顺序。** 每个测试都必须能够独立运行。
- **在测试间共享应用实例**却未妥善重置。跨测试的状态泄漏极具隐蔽性。
- **对非确定性输出做快照测试。** 时间戳、ID、哈希值等应排除或进行脱敏规范化处理。

## 另请参阅 {#see-also}

- [测试概览](./index.md)
- [测试包](./testing-package.md) — `createTestModule` 与数据库测试 API
- [React 组件测试](./react.md)
- [跨运行时测试](./cross-runtime.md)
- [Titan / 测试 / DI 覆写](../titan/testing/di-overrides.md)
