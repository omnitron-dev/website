---
sidebar_position: 4
id: "zh/titan/testing/modules"
slug: "/zh/docs/titan/testing/modules"
title: "模块测试"
description: "如何在单元测试和集成测试中对各个生态模块进行 Mock。"
locale: "zh"
canonicalId: "titan/testing/modules"
canonicalSha256: "88745bd128c4eec4"
---

# 模块测试 {#testing-modules}

框架级文档涵盖了测试金字塔（[概述](./overview.md)）和基于 DI 的 Mock 方式（[DI 覆盖](./di-overrides.md)）。本页按模块逐一介绍：能够在无需真实后端的情况下运行待测代码的最小 Mock 方案。

经验法则依然相同：单元测试使用 Mock 依赖实例化类；集成测试则启动真实的 `Application`，并通过测试模块、`app.register(token, def, { override: true })` 或 `createTestModule` 替换重量级基础设施（参见 [DI 覆盖](./di-overrides.md) —— `Application.create({ providers })` 会在不使用 `{ override: true }` 的情况下添加根级提供者，如果遇到模块已注册的 Token 会抛出 `DuplicateRegistrationError`）。

## 内置模块 {#built-in-modules}

### ConfigModule {#configmodule}

大多数测试只需要配置值。跳过真实的加载器，直接提供值即可：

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

对于使用真实 `ConfigModule` 的集成测试，请使用 `'object'` 配置源：

```typescript
ConfigModule.forRoot({
  sources: [{ type: 'object', data: { database: { url: 'postgres://test' } } }],
})
```

### LoggerModule {#loggermodule}

框架为此场景专门提供了 `createNullLogger()`：

```typescript
import { createNullLogger } from '@omnitron-dev/titan/module/logger';

const logger = createNullLogger();   // discards everything
```

对于需要断言日志调用的测试，请使用带 Spy 能力的 Logger：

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

Mock `JWTService` 以绕过真实签名：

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

:::caution{title="三种不同的认证上下文共用这些名称"}

上述 Fake 对象的类型来自 `@omnitron-dev/titan-auth` 中的 `IAuthContext`：`{ userId, role, tenantId, isServiceRole, claims }`，全部为必填字段。另外还存在两个同名或近似类型，且彼此不可互换：

| 类型 | 位置 | 结构 |
| ---- | ----- | ----- |
| `IAuthContext` | `@omnitron-dev/titan-auth` | `role: string`，以及 `tenantId`、`isServiceRole`、`claims` —— 全部必填 |
| `IAuthContext` | titan `netron/interfaces/core-types` | `roles?: string[]`、`permissions?`、`claims?` —— 全部可选 |
| `AuthContext` | titan `netron/auth/types` | `roles: string[]`、`permissions: string[]`、`scopes?`、`token?` |

该示例的早期版本曾写成 `{ userId, roles: ['user'] }` —— 这符合 netron 的类型结构，但与所导入的类型不匹配。如果上下文对象字面量无法通过类型检查，请先确认你使用的是这三种类型中的哪一种，再决定是否添加类型强制转换；随意强转会把类型不匹配问题带到运行时。
:::

对于 `@RequireAuth` 装饰器测试，请提供一个 Mock 中间件：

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

对于依赖缓存的服务，基于 `Map` 实现的 Fake 对象可以覆盖大多数场景：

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

对于测试装饰器驱动的缓存（`@Cacheable`），使用内存缓存进行集成测试比 Mock 更简洁：

```typescript
const app = await Application.create({
  modules: [TitanCacheModule.forRoot({ maxSize: 100, defaultTtl: 60 })],
  providers: [/* your service */],
});
```

### titan-redis {#titan-redis}

对于单元测试，只需对代码中用到的少数接口进行 Stub：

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

对于需要验证 Redis 语义（如 Lua 脚本、集群）的集成测试，请使用 `ioredis-mock` 或通过 `pnpm test:up` 在 Docker 中启动 Redis。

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

对于 `@WithDistributedLock` 装饰器测试，请将 Mock 注入到 `__lockService__` 下：

```typescript
const service = new MyScheduledTasks();
(service as any).__lockService__ = fakeLockUnlocked;
(service as any).loggerModule   = { logger: fakeLogger, child: () => fakeLogger };
await service.myJob();   // runs the body
```

### titan-database {#titan-database}

测试应当连接**真实**数据库 —— 哪怕是临时的 SQLite —— 因为绝大多数 Bug 都出在 SQL 中，而不是外围代码里。

```typescript
TitanDatabaseModule.forRoot({
  connection: {
    dialect:    'sqlite',
    connection: ':memory:',
    migrationsPath: './migrations',
  },
})
```

在 `beforeAll` 中运行迁移；在测试之间通过全新的数据库文件或类似 `TRUNCATE` 的清理操作重置状态。

对于单元测试依赖于仓库（Repository）的服务，可以直接 Mock 该仓库：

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

`EventsService` 在测试中直接使用全新的进程内实例即可正常工作 —— 无需 Mock：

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

使用 `events.waitFor(name, timeout)` 进行确定性断言：

```typescript
const promise = events.waitFor('user.created', 1000);
await service.create({ /* … */ });
const payload = await promise;
expect(payload.id).toBeDefined();
```

### titan-health {#titan-health}

注册一个返回可控状态的 Mock 指示器：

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

在测试中，空操作（no-op）指标服务通常就已足够：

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

直接使用该模块已经导出的 Mock 通道：

```typescript
import { MockEmailChannel, MockSMSChannel, MockPushChannel }
  from '@omnitron-dev/titan-notifications';

NotificationsModule.forRoot({
  channels: [new MockEmailChannel(), new MockSMSChannel(), new MockPushChannel()],
  enableInApp: false,
})
```

Mock 通道会记录每一次投递，便于你在测试中进行断言：

```typescript
const emailMock = new MockEmailChannel();
await notify.send({ userId, email }, { template: 'welcome', data: { name } });
expect(emailMock.deliveries).toHaveLength(1);
expect(emailMock.deliveries[0].to).toBe('ada@example.com');
```

### titan-pm {#titan-pm}

设置 `testing.useMockSpawner: true`，将真实的 Spawner 替换为在同一进程内运行 Worker 类的 Mock：

```typescript
ProcessManagerModule.forRoot({
  isolation: 'worker',
  testing:   { useMockSpawner: true },
})
```

Mock Spawner 会在进程内运行带有 `@Process` 装饰器的类，从而避免测试承担工作线程（worker-thread）的开销。

### titan-ratelimit {#titan-ratelimit}

单元测试时对 `consume` / `enforce` 进行 Stub：

```typescript
const fakeRate = {
  consume: vi.fn(async () => ({ allowed: true, remaining: 99, resetAt: Date.now() + 60_000 })),
  enforce: vi.fn(),
  getStatus: vi.fn(async () => ({ allowed: true, remaining: 99, resetAt: 0 })),
  reset:   vi.fn(),
};
```

对于启用真实限流的集成测试，请使用 `storageType: 'memory'` 并配合短时间窗口选项以避免等待：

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

单元测试时对该服务进行 Stub：

```typescript
const fakeDiscovery = {
  registerNode:        vi.fn(async () => {}),
  deregisterNode:      vi.fn(async () => {}),
  getActiveNodes:      vi.fn(async () => [{ nodeId: 'test-node', address: 'http://localhost' }]),
  findNodesByService:  vi.fn(async () => []),
  isNodeActive:        vi.fn(async () => true),
};
```

集成测试时，请指向临时 Redis（Docker Compose 或 `ioredis-mock`）。

### titan-scheduler {#titan-scheduler}

调度器支持在单个任务选项中传入 `disabled: true`，以便注册任务但不自动启动：

```typescript
@Cron(CronExpression.EVERY_HOUR, { disabled: true })
async myJob() { /* … */ }
```

在测试中，手动触发已注册的任务：

```typescript
const job = scheduler.getJob('TaskService.myJob');
await job!.handler();   // invoke without waiting for cron
```

或者直接调用底层方法 —— 装饰器并不会阻止直接调用。

### titan-telemetry-relay {#titan-telemetry-relay}

使用 `'aggregator'` 模式并配合内存中的 `TelemetryAggregator` 进行断言：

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

### 每个测试独立 Mock，互不共享 {#one-mock-per-test-not-shared}

在多个测试之间共享的 `FakeCache` 会导致测试互相看到对方的数据。请使用 `beforeEach` 为每个测试提供全新的 Fake 实例。

### `processHandlers: false` 与 `disableGracefulShutdown: true` {#disablegracefulshutdown-true}

集成测试会启动大量 `Application` 实例。设置 `processHandlers: false`，避免测试应用绑定进程级的 `SIGTERM`/`SIGINT`/`SIGHUP` 及致命错误处理程序（否则会彼此覆盖）；也可选择设置 `disableGracefulShutdown: true` 以跳过初始化 Titan 默认的关闭任务：

```typescript
const app = await Application.create({
  modules:                 [/* … */],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

### 跨运行时测试 {#cross-runtime-testing}

`@omnitron-dev/testing` 涵盖了跨运行时相关的能力（Node / Bun / Deno）。如果你的模块需要同时发布到这三个运行时，请通过该包的测试工具链在每个运行时上分别运行同一份测试文件。

## 反模式 {#anti-patterns}

- **Mock 一切。** 如果一个测试把所有依赖都 Mock 掉了，它测的是测试本身，而不是代码。只 Mock 慢速、外部或不可靠的依赖；其余部分尽量使用真实实例。
- **在测试之间共享 Fake 状态。** 请使用 `beforeEach` 进行重置。
- **每个单元测试都启动真实的 Redis / Postgres。** 每个测试套件仅启动一次（`beforeAll`），并在测试之间重置数据。
- **测试框架本身。** “`@Inject` 能否正常工作？”是框架的职责。应当通过框架来测试你自己的业务代码行为。

## 另请参阅 {#see-also}

- [测试 / 概述](./overview.md) —— 测试金字塔
- [测试 / DI 覆盖](./di-overrides.md) —— 替换提供者
- [测试 / 集成测试](./integration.md) —— 结合选择性 Fake 的真实 `Application`
