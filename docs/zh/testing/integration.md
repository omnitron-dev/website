---
sidebar_position: 3
id: "zh/testing/integration"
slug: "/zh/docs/testing/integration"
title: "集成模式"
description: "真实的 Application，模拟的外部边界——可扩展的测试方案。"
locale: "zh"
canonicalId: "testing/integration"
canonicalSha256: "e927caed7e9f97dc"
---

# 集成模式 {#integration-patterns}

约 70% 的缺陷都潜藏在集成层。在这一层中，各模块通过真实的依赖注入（DI）装配在一起，而外部服务（数据库、邮件服务、支付提供商、S3）则被替换为模拟实现（Fake）。这是信噪比最高的一层。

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

各部分说明：

- **`createTestModule`** 会根据你的模块、Provider 覆盖项以及 Mock 组装一个容器。当测试需要完整的 `Application` 生命周期而不仅仅是容器时，可以调用它的 `createApplication()`。
- **`providers`** 接收 `[token, definition]` 键值对，用于将外部边界服务替换为 Fake 实现。如果你需要的是一个 Mock 对象而非类，则可以在 `mocks` 中传入 `{ token, mock, spy? }` 条目。
- **`getContainer().resolve(...)`** 可以取出容器中的任何实例（包括 Fake 实现），以便测试检查具体发生了哪些调用。
- **`cleanup()`** 用于释放容器及其启动的所有资源。

事务隔离不属于该 API 的职责——请围绕模块解析出的数据库连接，在自己的 `beforeEach`/`afterEach` 中自行编排，或者为每个 worker 分配独立的数据库（见下文）。

## Fake 模式 {#fake-patterns}

### Fake 邮件发送器 {#fake-mailer}

```typescript
class FakeMailer implements IMailer {
  public sent: SentMessage[] = [];

  async send(msg: SentMessage) {
    this.sent.push(msg);
  }
}
```

它仅负责记录调用。执行操作后，直接对 `sent` 进行断言即可。

### Fake 时钟 {#fake-clock}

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

对于**任何依赖时间的逻辑**——退避重试、TTL、cron 定时任务、防抖（debounce）——都应使用虚拟定时器（fake timers）。真实时钟会让测试变得缓慢且不稳定。

### 外部 HTTP 存根 {#stubbed-external-http}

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

[`msw`](https://mswjs.io/) 会在网络层进行拦截，无需修改任何应用代码。

## 事务回滚详解 {#transaction-rollback-in-detail}

```typescript
app = await createTestApp({
  database: 'rollback',                  // implies wrapping
  modules:  [AppModule],
});
```

幕后原理：

```typescript
// Pseudo:
beforeEach: await db.exec('BEGIN');
afterEach:  await db.exec('ROLLBACK');
```

- 每个测试都从干净的数据库状态开始。
- 测试之间无需执行 `TRUNCATE`——速度提升数个数量级。
- 测试隔离是真实可靠的（事务只能看到初始种子数据以及自身的写入操作）。

**注意**：跨越多个连接的测试无法看到彼此的写入（因为位于不同的事务中）。请将这类测试移至端到端（E2E）测试中。

## 生命周期测试 {#lifecycle-test}

```typescript
it('runs onStart hooks in dependency order', async () => {
  const calls: string[] = [];

  class AModule implements OnStart {
    async onStart() { calls.push('A'); }
  }
  class BModule implements OnStart {
    async onStart() { calls.push('B'); }
  }

  const app = await createTestApp({
    modules: [
      { provide: 'A', useClass: AModule },
      { provide: 'B', useClass: BModule, dependencies: ['A'] },
    ],
  });
  await app.start();

  expect(calls).toEqual(['A', 'B']);
  await app.dispose();
});
```

用于断言生命周期顺序、钩子触发以及错误传播。

## 数据库集成 {#database-integration}

### 内存 SQLite {#in-memory-sqlite}

```typescript
app = await createTestApp({
  database: 'memory',                    // sqlite :memory:
  modules:  [AppModule],
});
```

适用场景：
- 测试以读操作为主，且不涉及 Postgres 特有功能。
- 执行速度优先于环境真实性。

### 真实 Postgres {#real-postgres}

当测试涉及行级安全（RLS）、触发器、咨询锁（advisory locks）或 jsonb 查询，或者模式本身针对 Postgres 设计时，请使用真实的 Postgres。共享测试技术栈可通过环境变量辅助函数访问：

```typescript
import { TEST_POSTGRES_URL } from '@omnitron-dev/testing/env';

mod = createTestModule({
  modules: [AppModule],
  providers: [[DATABASE_URL_TOKEN, { useValue: TEST_POSTGRES_URL }]],
});
```

### Docker 管理的测试数据库 {#docker-managed-test-db}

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

`port: 'auto'` 会向操作系统申请一个空闲端口，从而使多个测试套件能够并行运行——固定端口会导致端口冲突，而且报错信息中显示的端口号往往并不是测试主动指定的。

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

这是价值最高的集成测试——覆盖真实的传输格式（wire format）、真实的序列化、真实的鉴权以及真实的中间件。它能捕获大量被 Mock RPC 测试漏掉的缺陷。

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

`waitForEvents` 会按请求的顺序，为每个事件名称解析出对应的载荷。在触发操作**之前**设置等待，即可消除竞态条件。如果你想检查所有已发出的事件，而不是只等待第一个，可以使用替代方案 `createEventSpy(bus, 'user.created')`。

## 自定义路由 {#custom-routes}

与 RPC 并存的自定义路由需要单独编写测试：

```typescript
it('serves images via /render/image/*', async () => {
  await app.start();
  const port = app.netron.getPort('http');

  const r = await fetch(`http://localhost:${port}/render/image/bucket-1/photo.jpg?width=200`);
  expect(r.status).toBe(200);
  expect(r.headers.get('content-type')).toBe('image/webp');
});
```

使用普通的 `fetch` 请求该路由，然后对状态码、响应头和响应体进行断言。

## 耗时预算 {#speed-budget}

为了保持集成测试套件的高速执行：

| 层级 | 单测试耗时预算 |
| ---- | --------------- |
| 裸模块 | <50 ms |
| 搭配内存数据库 | <100 ms |
| 搭配 Postgres 事务回滚 | <200 ms |
| 搭配真实 HTTP 往返 | <500 ms |
| 搭配 Docker 启动 | 不纳入常规测试套件 |

如果你超出了这些预算，很可能是单个测试覆盖了过多内容——请拆分测试，或将其移至 E2E 测试。

## CI 注意事项 {#ci-considerations}

- **并行度**：Vitest 按文件派生（fork）进程。同一文件内的测试共享进程，不同文件之间则彼此隔离。请尽量减少文件级状态。
- **数据库连接**：在测试配置中限制连接池大小；大量并行 worker 加上过大的连接池会导致连接耗尽。
- **容器复用**：在 CI 中，优先在不同运行之间复用 Docker 容器（使用固定名称标记且不自动停止）。
- **快照更新**：仅在显式执行 `pnpm test --update` 时更新——切勿在 CI 中自动更新快照。

## 最佳实践 {#best-practices}

- **一个测试，一种行为。** 失败的测试应当只指向单一变更。
- **在集成测试中使用真实的 DI**，不要用桩（stub）替代。DI 桩会掩盖装配缺陷。
- **使用真实的 Application 生命周期**，不要 Mock 生命周期钩子。
- **仅在边界处覆盖**：邮件服务、支付提供商、第三方 API。不要覆盖内部服务。
- **模拟时钟**，永远不要使用 sleep。

## 反模式 {#anti-patterns}

- **对日志输出做断言。** 日志内容容易变动；应当对可观测状态进行断言。
- **对私有状态做断言。** 请使用公共 API 进行状态检查。
- **耦合测试执行顺序。** 每个测试都必须能够独立运行。
- **在测试间共享应用实例**却未正确重置。跨测试的状态泄漏非常隐蔽。
- **对非确定性输出做快照测试。** 时间戳、ID、哈希值等应当排除或脱敏处理。

## 另请参阅 {#see-also}

- [测试概览](./index.md)
- [Testing 包](./testing-package.md) — `createTestApp` API
- [React 组件测试](./react.md)
- [跨运行时测试](./cross-runtime.md)
- [Titan / 测试 / DI 覆盖](../titan/testing/di-overrides.md)
