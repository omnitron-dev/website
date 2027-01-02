---
sidebar_position: 4
id: "zh/titan/testing/modules"
slug: "/zh/docs/titan/testing/modules"
title: "测试模块"
description: "如何在单元测试和集成测试中模拟各个生态模块。"
locale: "zh"
canonicalId: "titan/testing/modules"
canonicalSha256: "829fce8a1c9a9abf"
---

# 测试模块 {#testing-modules}

框架级页面介绍了测试金字塔（[概览](./overview.md)）和基于 DI 的模拟（[DI 覆盖](./di-overrides.md)）。本页按模块逐一说明：能让被测代码在无需真实后端的情况下运行的最小化 Mock。

基本经验法则保持不变：单元测试使用 Mock 依赖直接实例化类；集成测试则启动真实的 `Application`，并通过测试模块、`app.register(token, def, { override: true })` 或 `createTestModule` 替换重量级基础设施（参见 [DI 覆盖](./di-overrides.md) —— `Application.create({ providers })` 添加根级提供者时不带 `{ override: true }`，对模块已注册的令牌会抛出 `DuplicateRegistrationError`）。

## 内置模块 {#built-in-modules}

### ConfigModule {#configmodule}

大多数测试只需要配置值。跳过真实加载器，直接提供配置值即可：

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

框架为此专门提供了 `createNullLogger()`：

```typescript
import { createNullLogger } from '@omnitron-dev/titan/module/logger';

const logger = createNullLogger();   // discards everything
```

对于需要针对日志调用进行断言的测试，请使用侦听日志记录器：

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

模拟 `JWTService` 以绕过真实签名：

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

:::caution{title="有三种不同的认证上下文共用这些名称"}

上述伪实现的类型基于 `@omnitron-dev/titan-auth` 中的 `IAuthContext`：`{ userId, role, tenantId, isServiceRole, claims }`，全部为必填项。此外还存在另外两种类型，且彼此不可互换：

| 类型 | 位置 | 结构 |
| ---- | ----- | ----- |
| `IAuthContext` | `@omnitron-dev/titan-auth` | `role: string`，以及 `tenantId`、`isServiceRole`、`claims` —— 均为必填 |
| `IAuthContext` | titan `netron/interfaces/core-types` | `roles?: string[]`、`permissions?`、`claims?` —— 均为可选 |
| `AuthContext`  | titan `netron/auth/types` | `roles: string[]`、`permissions: string[]`、`scopes?`、`token?` |

早期版本的示例曾写作 `{ userId, roles: ['user'] }` —— 这符合 netron 的结构定义，但对于此处导入的类型却是错误的。如果某个上下文字面量无法通过类型检查，在添加类型断言之前，请先确认你使用的是这三种中的哪一种；随意添加类型断言会导致类型不匹配一直潜伏到运行时才暴露。
:::

对于 `@RequireAuth` 装饰器测试，请提供 Mock 中间件：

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

对于依赖缓存的服务，基于 `Map` 实现的伪缓存即可满足大多数场景：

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

对于测试装饰器驱动的缓存（`@Cacheable`），使用内存缓存编写集成测试比 Mock 更加简洁：

```typescript
const app = await Application.create({
  modules: [TitanCacheModule.forRoot({ maxSize: 100, defaultTtl: 60 })],
  providers: [/* [MyService, { useClass: MyService }] tuples */],
});
```

### titan-redis {#titan-redis}

对于单元测试，仅存根代码所用到的少量接口即可：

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

对于需要验证 Redis 语义（Lua 脚本、集群模式）的集成测试，请使用 `ioredis-mock`，或通过 `pnpm test:up` 在 Docker 中启动 Redis。

### titan-lock {#titan-lock}

最常见的模式：对 `withLock` 进行存根，使其执行回调或跳过执行。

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

对于 `@WithDistributedLock` 装饰器测试，请在 `__lockService__` 下注入 Mock：

```typescript
const service = new MyScheduledTasks();
(service as any).__lockService__ = fakeLockUnlocked;
(service as any).loggerModule   = { logger: fakeLogger, child: () => fakeLogger };
await service.myJob();   // runs the body
```

### titan-database {#titan-database}

测试应当连接**真实**数据库 —— 哪怕是临时性的 SQLite —— 因为绝大多数 Bug 都出在 SQL 语句中，而非外围代码里。

```typescript
TitanDatabaseModule.forRoot({
  connection: {
    dialect:    'sqlite',
    connection: ':memory:',
    migrationsPath: './migrations',
  },
})
```

在 `beforeAll` 中运行迁移；在各测试之间通过全新的数据库文件或 `TRUNCATE` 风格的清理操作重置状态。

对于依赖于仓库的服务进行单元测试时，可直接 Mock 该仓库：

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

`EventsService` 在测试中直接使用全新的进程内实例即可正常运转 —— 无需 Mock：

```typescript
import { Application } from '@omnitron-dev/titan';
import { EventsModule } from '@omnitron-dev/titan-events';

const app = await Application.create({
  modules: [EventsModule.forRoot({ wildcard: true, history: { enabled: false } })],
  providers: [
    [MyEmitter, { useClass: MyEmitter }],
    [MyHandler, { useClass: MyHandler }],
  ],
});

await app.start();

// Trigger emission
await app.container.resolve(MyEmitter).doSomething();

// Assert handler ran
await new Promise(r => setImmediate(r));   // let async handlers flush
expect(spy).toHaveBeenCalled();
```

使用 `events.waitFor(name, timeout)` 实现确定性断言：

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
TitanHealthModule.forRoot({ enableMemoryIndicator: false });
// Register the controllable indicator instance directly on HealthService:
healthService.registerIndicator(fake);

// In test:
fake.status = 'unhealthy';
expect(await healthService.isReady()).toBe(false);
```

### titan-metrics {#titan-metrics}

对于常规测试，空操作指标服务通常已经足够：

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
  'counter', 'users_created_total', { source: 'web' }, 1,
);
```

### titan-notifications {#titan-notifications}

使用该模块已导出的 Mock 通道：

```typescript
import {
  NotificationsModule,
  MockEmailChannel,
  MockSMSChannel,
  MockPushChannel,
} from '@omnitron-dev/titan-notifications';

const emailMock = new MockEmailChannel();

NotificationsModule.forRoot({
  channels: [emailMock, new MockSMSChannel(), new MockPushChannel()],
  defaultChannels: ['email'],
  enableInApp: false,
});
```

将同一个 Mock 通道实例传入 `NotificationsModule.forRoot`，以便在测试中对记录的投递情况进行断言：

```typescript
await notify.send(
  { id: userId, email },
  { type: 'info', title: 'Welcome', message: `Welcome, ${name}!` },
);
const sent = emailMock.getSentEmails();
expect(sent).toHaveLength(1);
expect(sent[0].to).toBe('ada@example.com');
```

### titan-pm {#titan-pm}

设置 `testing.useMockSpawner: true`，将真实的进程生成器替换为在当前进程内运行 worker 类的 Mock：

```typescript
ProcessManagerModule.forRoot({
  isolation: 'worker',
  testing:   { useMockSpawner: true },
})
```

该 Mock 生成器会在进程内直接运行带有 `@Process` 装饰器的类，从而避免测试承担工作线程的开销。

### titan-ratelimit {#titan-ratelimit}

在单元测试中存根 `consume` / `enforce`：

```typescript
const fakeRate = {
  consume: vi.fn(async () => ({ allowed: true, remaining: 99, resetAt: Date.now() + 60_000 })),
  enforce: vi.fn(),
  getStatus: vi.fn(async () => ({ allowed: true, remaining: 99, resetAt: 0 })),
  reset:   vi.fn(),
};
```

对于验证真实限流逻辑的集成测试，请使用 `storageType: 'memory'` 和短时间窗口选项以避免等待：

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

在单元测试中存根该服务：

```typescript
const fakeDiscovery = {
  registerNode:        vi.fn(async () => {}),
  deregisterNode:      vi.fn(async () => {}),
  getActiveNodes:      vi.fn(async () => [{ nodeId: 'test-node', address: 'http://localhost' }]),
  findNodesByService:  vi.fn(async () => []),
  isNodeActive:        vi.fn(async () => true),
};
```

对于集成测试，请指向临时性的 Redis 实例（Docker compose 或 `ioredis-mock`）。

### titan-scheduler {#titan-scheduler}

在任务类上保持 `@Cron` 为启用状态（在 `@Cron` 上设置 `{ disabled: true }` 会彻底跳过任务注册），并通过 `SchedulerModule.forRoot({ enabled: false })` 在模块级别禁用自动定时器：

```typescript
@Cron(CronExpression.EVERY_HOUR)
async myJob() { /* … */ }
```

在测试中，通过 `triggerJob(name)` 显式触发已注册的任务：

```typescript
await scheduler.triggerJob('TaskService.myJob');   // invoke without waiting for cron
```

或者直接调用底层方法 —— 该装饰器并不会阻止直接调用。

### titan-telemetry-relay {#titan-telemetry-relay}

使用 `'aggregator'` 模式配合内存中的 `TelemetryAggregator` 进行断言：

```typescript
class InMemoryAggregator implements TelemetryAggregator {
  entries: TelemetryEntry[] = [];
  async ingest(_nodeId: string, entries: TelemetryEntry[]): Promise<number> {
    this.entries.push(...entries);
    return entries.length;
  }
  async query() { return this.entries; }
}

const agg = new InMemoryAggregator();
const relay = new TelemetryRelayService({ role: 'aggregator' });
relay.setAggregator(agg);
await relay.start();

// Producer side:
await relay.receive('test-node', [
  {
    id: '1',
    nodeId: 'test-node',
    timestamp: new Date().toISOString(),
    type: 'log',
    app: 'test',
    data: { msg: 'hello' },
  },
]);

expect(agg.entries).toHaveLength(1);
```

## 通用模式 {#generic-patterns}

### 每个测试独立 Mock，而非共享 {#one-mock-per-test-not-shared}

在测试间共享的 `FakeCache` 会导致彼此看到对方的数据。请使用 `beforeEach` 为每个测试创建全新的伪实现。

### `processHandlers: false` 与 `disableGracefulShutdown: true` {#disablegracefulshutdown-true}

集成测试会启动许多 `Application` 实例。设置 `processHandlers: false`，避免测试应用绑定进程级 `SIGTERM`/`SIGINT`/`SIGHUP` 及致命错误处理程序（否则会相互覆盖），并可根据需要设置 `disableGracefulShutdown: true` 以跳过初始化 Titan 的默认关闭任务：

```typescript
const app = await Application.create({
  modules:                 [/* … */],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

### 跨运行时测试 {#cross-runtime-testing}

`@omnitron-dev/testing` 涵盖了跨运行时（Node / Bun / Deno）相关问题。如果你的模块需要面向这三者发布，请通过该包的测试套件针对每个运行时运行相同的测试文件。

## 反模式 {#anti-patterns}

- **Mock 一切。** 如果每个依赖都被 Mock 了，测试验证的只是测试本身，而不是业务代码。只 Mock 慢速 / 外部 / 不可靠的依赖；其余部分使用真实实例。
- **在测试间共享伪实现状态。** 请使用 `beforeEach` 进行重置。
- **每个单元测试都启动真实 Redis / Postgres。** 每个测试套件（`beforeAll`）只需启动一次；在各测试之间重置数据即可。
- **测试框架自身。** “`@Inject` 是否生效？”是框架的职责。你的测试应当通过它来验证你自己的代码行为。

## 另请参阅 {#see-also}

- [测试 / 概览](./overview.md) —— 测试金字塔
- [测试 / DI 覆盖](./di-overrides.md) —— 替换提供者
- [测试 / 集成测试](./integration.md) —— 结合选择性伪实现的真实 `Application`
