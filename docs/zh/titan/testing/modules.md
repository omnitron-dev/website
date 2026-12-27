---
sidebar_position: 4
id: "zh/titan/testing/modules"
slug: "/zh/docs/titan/testing/modules"
title: "测试模块"
description: "如何在单元测试和集成测试中对各个生态模块进行 Mock。"
locale: "zh"
canonicalId: "titan/testing/modules"
canonicalSha256: "e79be9c2d6a74279"
---

# 测试模块 {#testing-modules}

框架级文档涵盖了测试金字塔（[概述](./overview.md)）和基于依赖注入的 Mock 机制（[DI 覆盖](./di-overrides.md)）。本页按模块逐一介绍：能够在无需真实后端的情况下运行被测代码的最小化 Mock 方案。

基本原则保持不变：单元测试通过传入 Mock 依赖直接实例化类；集成测试则启动真实的 `Application`，并通过 `Application.create` 上的 `providers:` 元组数组覆盖重量级基础设施（参见[DI 覆盖](./di-overrides.md)——框架中并没有 `overrides:` 选项）。

## 内置模块 {#built-in-modules}

### ConfigModule {#configmodule}

大多数测试只需要配置值。跳过真实的加载器，直接提供所需配置即可：

```typescript
import { ConfigService } from '@omnitron-dev/titan/module/config';

const mockConfig = {
  get: <T>(path: string, defaultValue?: T): T => {
    const map: Record<string, unknown> = {
      'database.url':  'postgres://test',
      'cache.ttlMs':   60_000,
    };
    return (map[path] ?? defaultValue) as T;
  },
  has:      () => true,
  onChange: () => () => {},   // returns an unsubscribe fn
} as unknown as ConfigService;
```

对于使用真实 `ConfigModule` 的集成测试，可以使用 `'object'` 配置源：

```typescript
ConfigModule.forRoot({
  sources: [{ type: 'object', data: { database: { url: 'postgres://test' } } }],
})
```

### LoggerModule {#loggermodule}

框架专门为此场景提供了 `createNullLogger()`：

```typescript
import { createNullLogger } from '@omnitron-dev/titan/module/logger';

const logger = createNullLogger();   // discards everything
```

对于需要对日志调用进行断言的测试，请使用带侦听功能的 Logger：

```typescript
import { vi } from 'vitest';

const logger = {
  debug: vi.fn(),
  info:  vi.fn(),
  warn:  vi.fn(),
  error: vi.fn(),
  child: vi.fn(() => logger),
} as any;

// Later:
expect(logger.info).toHaveBeenCalledWith(expect.objectContaining({ id: 'u_42' }), 'findById');
```

## 官方模块 {#official-modules}

### titan-auth {#titan-auth}

Mock `JWTService` 以绕过真实的签名逻辑：

```typescript
import type { IJWTService, IAuthContext, IJWTPayload } from '@omnitron-dev/titan-auth';

const claims: IJWTPayload = { sub: 'u_42', role: 'user' };

const fakeJwt: IJWTService = {
  verify:        vi.fn(async () => claims),
  createContext: vi.fn(
    async (): Promise<IAuthContext> => ({
      userId: 'u_42',
      role: 'user',            // singular, and a string — not `roles: string[]`
      tenantId: 't_1',
      isServiceRole: false,
      claims,
    }),
  ),
  clearCache:    vi.fn(),
  getCacheStats: () => ({ size: 0, maxSize: 1000, hits: 0, misses: 0, hitRate: 0 }),
};
```

:::caution{title="三个不同的认证上下文共用了这些名称"}

上方的测试替身（Fake）是按照 `@omnitron-dev/titan-auth` 中的 `IAuthContext` 类型编写的：`{ userId, role, tenantId, isServiceRole, claims }`，均为必填字段。此外还存在另外两个同名或相近的类型，它们之间不可互换：

| 类型 | 位置 | 结构 |
| ---- | ----- | ----- |
| `IAuthContext` | `@omnitron-dev/titan-auth` | `role: string`，以及 `tenantId`、`isServiceRole`、`claims` —— 均为必填 |
| `IAuthContext` | titan `netron/interfaces/core-types` | `roles?: string[]`、`permissions?`、`claims?` —— 均为可选 |
| `AuthContext`  | titan `netron/auth/types` | `roles: string[]`、`permissions: string[]`、`scopes?`、`token?` |

该示例的早期版本曾写成 `{ userId, roles: ['user'] }` —— 这符合 netron 的类型结构，但与此处实际导入的类型并不匹配。如果某个上下文字面量无法通过类型检查，在添加类型断言（cast）之前请先确认你使用的是这三者中的哪一个；盲目添加类型断言正是导致类型不匹配问题潜伏到运行时的根源。
:::

对于 `@RequireAuth` 装饰器的测试，可以提供一个 Mock 中间件：

```typescript
const fakeAuthMiddleware = {
  authenticate:         vi.fn(async () => fakeAuthContext),
  authenticateRequired: vi.fn(async () => fakeAuthContext),
  extractToken:         vi.fn(() => 'fake-token'),
  validateApiKey:       vi.fn(() => ({ valid: true, type: 'service' })),
};

const service = new MyService();
(service as any).__authMiddleware__ = fakeAuthMiddleware;
```

### titan-cache {#titan-cache}

对于依赖缓存的服务，一个基于 `Map` 的测试替身（Fake）即可覆盖大多数场景：

```typescript
class FakeCache<T> {
  private readonly store = new Map<string, T>();

  async get(key: string) { return this.store.get(key); }
  async set(key: string, value: T) { this.store.set(key, value); }
  async delete(key: string) { return this.store.delete(key); }
  async clear() { this.store.clear(); }
  async has(key: string) { return this.store.has(key); }
  async getOrSet(key: string, factory: () => Promise<T>) {
    if (!this.store.has(key)) this.store.set(key, await factory());
    return this.store.get(key)!;
  }
  async invalidateByTags() { /* ignore */ return 0; }
  // …minimal surface for your tests
}
```

对于测试由装饰器驱动的缓存（`@Cacheable`），使用内存缓存编写集成测试比使用 Mock 更加清晰简洁：

```typescript
const app = await Application.create({
  modules: [TitanCacheModule.forRoot({ maxSize: 100, defaultTtl: 60 })],
  providers: [/* your service */],
});
```

### titan-redis {#titan-redis}

在单元测试中，只需为您代码实际用到的最小接口集合创建 Stub：

```typescript
const fakeRedis = {
  get:     vi.fn(async () => null),
  set:     vi.fn(async () => 'OK'),
  del:     vi.fn(async () => 1),
  exists:  vi.fn(async () => 0),
  expire:  vi.fn(async () => 1),
  ttl:     vi.fn(async () => -2),
  ping:    vi.fn(async () => 'PONG'),
  // hash / set / list / sorted-set methods as your code needs
};
```

对于需要验证 Redis 语义（如 Lua 脚本、集群）的集成测试，请使用 `ioredis-mock`，或通过 `pnpm test:up` 在 Docker 中启动 Redis。

### titan-lock {#titan-lock}

最常见的模式：对 `withLock` 进行 Stub，使其直接执行回调或跳过执行。

```typescript
import type { IDistributedLockService } from '@omnitron-dev/titan-lock';

// "Lock always available" — runs the callback unconditionally
const fakeLockUnlocked: Partial<IDistributedLockService> = {
  withLock: async (key, fn) => fn(),
  acquireLock: async () => 'fake-lock-id',
  releaseLock: async () => true,
  isLocked:    async () => false,
};

// "Lock always held" — skips the callback
const fakeLockHeld: Partial<IDistributedLockService> = {
  withLock: async (_key, _fn, opts) => {
    if (opts?.skipOnLockFailure) return undefined;
    throw new Error('LockUnavailable');
  },
  acquireLock: async () => null,
  isLocked:    async () => true,
};
```

对于 `@WithDistributedLock` 装饰器的测试，请以 `__lockService__` 为键注入 Mock：

```typescript
const service = new MyScheduledTasks();
(service as any).__lockService__ = fakeLockUnlocked;
(service as any).loggerModule   = { getLogger: () => fakeLogger };
await service.myJob();   // runs the body
```

### titan-database {#titan-database}

测试应当连接**真实的**数据库——哪怕是临时的 SQLite 数据库——因为大多数 Bug 都潜藏在 SQL 语句中，而非外围代码里。

```typescript
TitanDatabaseModule.forRoot({
  connection: {
    dialect:    'sqlite',
    connection: ':memory:',
    migrationsPath: './migrations',
  },
})
```

在 `beforeAll` 中运行数据库迁移；在各个测试之间，通过创建全新的数据库文件或执行类似 `TRUNCATE` 的清理操作来重置状态。

当对依赖仓储（Repository）的服务进行单元测试时，直接 Mock 该仓储即可：

```typescript
const fakeRepo = {
  find:    vi.fn(async () => ({ id: 'u_42', email: 'ada@example.com' })),
  create:  vi.fn(async (data) => ({ id: 'new-id', ...data })),
  update:  vi.fn(async (id, patch) => ({ id, ...patch })),
  delete:  vi.fn(async () => true),
} as unknown as UsersRepository;

const service = new UsersService(fakeRepo);
```

### titan-events {#titan-events}

`EventsService` 在测试中可以直接使用全新的进程内实例正常工作——无需进行 Mock：

```typescript
import { EventsModule } from '@omnitron-dev/titan-events';

const app = await Application.create({
  modules: [EventsModule.forRoot({ wildcard: true, history: { enabled: false } })],
  providers: [MyEmitter, MyHandler],
});

await app.start();

// Trigger emission
await app.resolve(MyEmitter).doSomething();

// Assert handler ran
await new Promise(r => setImmediate(r));   // let async handlers flush
expect(spy).toHaveBeenCalled();
```

使用 `events.waitFor(name, timeout)` 来实现确定性的断言：

```typescript
const promise = events.waitFor('user.created', 1000);
await service.create({ /* … */ });
const payload = await promise;
expect(payload.id).toBeDefined();
```

### titan-health {#titan-health}

注册一个返回可控状态的 Mock 健康检查指示器：

```typescript
class FakeHealthIndicator implements IHealthIndicator {
  name = 'fake';
  constructor(public status: 'healthy' | 'degraded' | 'unhealthy' = 'healthy') {}
  async check() { return { status: this.status }; }
}

const fake = new FakeHealthIndicator();
TitanHealthModule.forRoot({
  enableMemoryIndicator: false,
  indicators: [class extends FakeHealthIndicator {}],   // or register at runtime
});

// In test:
fake.status = 'unhealthy';
expect(await healthService.isReady()).toBe(false);
```

### titan-metrics {#titan-metrics}

在测试中，使用空操作（no-op）指标服务通常就足够了：

```typescript
const fakeMetrics = {
  record:      vi.fn(),
  recordBatch: vi.fn(),
  recordTyped: vi.fn(),
  getSnapshot: async () => ({ metrics: [] }),
  start:       vi.fn(),
  stop:        vi.fn(),
};
```

对于需要断言指标调用的测试：

```typescript
expect(fakeMetrics.recordTyped).toHaveBeenCalledWith(
  'counter', 'users.created.total', { source: 'web' }, 1,
);
```

### titan-notifications {#titan-notifications}

直接使用该模块已经导出的 Mock 通知渠道：

```typescript
import { MockEmailChannel, MockSMSChannel, MockPushChannel }
  from '@omnitron-dev/titan-notifications';

NotificationsModule.forRoot({
  channels: [new MockEmailChannel(), new MockSMSChannel(), new MockPushChannel()],
  enableInApp: false,
})
```

Mock 渠道会记录每一次投递，便于你在测试中进行断言：

```typescript
const emailMock = new MockEmailChannel();
await notify.send({ userId, email }, { template: 'welcome', data: { name } });
expect(emailMock.deliveries).toHaveLength(1);
expect(emailMock.deliveries[0].to).toBe('ada@example.com');
```

### titan-pm {#titan-pm}

将 `testing.useMockSpawner: true` 设为 `true`，即可将真实的进程派生器替换为在同一进程中运行 Worker 类的 Mock 派生器：

```typescript
ProcessManagerModule.forRoot({
  isolation: 'worker',
  testing:   { useMockSpawner: true },
})
```

Mock 派生器会在进程内直接运行带有 `@Process` 装饰器的类，从而让测试免去创建工作线程（Worker Thread）的开销。

### titan-ratelimit {#titan-ratelimit}

在单元测试中对 `consume` / `enforce` 进行 Stub：

```typescript
const fakeRate = {
  consume: vi.fn(async () => ({ allowed: true, remaining: 99, resetAt: Date.now() + 60_000 })),
  enforce: vi.fn(),
  getStatus: vi.fn(async () => ({ allowed: true, remaining: 99, resetAt: 0 })),
  reset:   vi.fn(),
};
```

对于启用真实限流逻辑的集成测试，请使用 `storageType: 'memory'` 和短时间窗口选项以避免测试等待：

```typescript
TitanRateLimitModule.forRoot({
  storageType:     'memory',
  defaultLimit:    2,
  defaultWindowMs: 100,
})

// Test:
await rate.consume('key');
await rate.consume('key');
const r = await rate.consume('key');
expect(r.allowed).toBe(false);
```

### titan-discovery {#titan-discovery}

在单元测试中对该服务进行 Stub：

```typescript
const fakeDiscovery = {
  registerNode:        vi.fn(async () => {}),
  deregisterNode:      vi.fn(async () => {}),
  getActiveNodes:      vi.fn(async () => [{ nodeId: 'test-node', address: 'http://localhost' }]),
  findNodesByService:  vi.fn(async () => []),
  isNodeActive:        vi.fn(async () => true),
};
```

在集成测试中，将其指向临时的 Redis 实例（Docker Compose 或 `ioredis-mock`）。

### titan-scheduler {#titan-scheduler}

调度器支持按任务配置 `disabled: true` 选项，以便仅注册任务而不自动启动：

```typescript
@Cron(CronExpression.EVERY_HOUR, { disabled: true })
async myJob() { /* … */ }
```

在测试中，手动触发已注册的任务：

```typescript
const job = scheduler.getJob('TaskService.myJob');
await job!.handler();   // invoke without waiting for cron
```

或者直接调用底层方法——该装饰器并不会阻止直接调用。

### titan-telemetry-relay {#titan-telemetry-relay}

使用 `'aggregator'` 模式搭配内存中的 `TelemetryAggregator` 来进行断言：

```typescript
class InMemoryAggregator implements TelemetryAggregator {
  entries: TelemetryEntry[] = [];
  async write(entries: TelemetryEntry[]) { this.entries.push(...entries); }
  async query() { return this.entries; }
}

const agg = new InMemoryAggregator();
const relay = new TelemetryRelayService({ role: 'aggregator' });
relay.setAggregator(agg);
await relay.start();

// Producer side:
await relay.receive('test-node', [
  { id: '1', timestamp: Date.now(), type: 'log', app: 'test', data: { msg: 'hello' } },
]);

expect(agg.entries).toHaveLength(1);
```

## 通用模式 {#generic-patterns}

### 每个测试独立 Mock，不共享实例 {#one-mock-per-test-not-shared}

在多个测试之间共享同一个 `FakeCache` 实例会导致彼此看到对方的数据。请使用 `beforeEach` 为每个测试提供一个全新的替身实例。

### `disableGracefulShutdown: true` {#disablegracefulshutdown-true}

集成测试通常会启动多个 `Application` 实例。如果不开启此标志，每个测试都会注册 SIGTERM 信号处理器——导致它们彼此冲突踩踏。

```typescript
const app = await Application.create({
  modules: [/* … */],
  disableGracefulShutdown: true,
});
```

### 跨运行时测试 {#cross-runtime-testing}

`@omnitron-dev/testing` 涵盖了跨运行时测试（Node / Bun / Deno）。如果你的模块需要发布并支持这三种运行时，可以通过该包的测试框架（Harness）在每个运行时下运行同一份测试文件。

## 反模式 {#anti-patterns}

- **Mock 一切依赖。** 如果一个测试把所有依赖都 Mock 掉了，那它测试的只是测试本身，而不是业务代码。只 Mock 慢速、外部或不可靠的依赖；其余部分尽量使用真实实例。
- **在测试之间共享 Fake 状态。** 请务必使用 `beforeEach` 进行重置。
- **为每个单元测试启动独立的真实 Redis / Postgres。** 每个测试套件只需启动一次（`beforeAll`），并在各个测试之间重置数据状态。
- **测试框架本身。** “`@Inject` 是否生效？”是框架自身需要测试的职责。你应该通过它来测试你的业务代码行为。

## 另请参阅 {#see-also}

- [测试 / 概述](./overview.md) — 测试金字塔
- [测试 / DI 覆盖](./di-overrides.md) — 替换 Provider
- [测试 / 集成测试](./integration.md) — 结合选择性 Fake 实例使用真实的 `Application`
