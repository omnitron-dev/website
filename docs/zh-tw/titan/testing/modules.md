---
sidebar_position: 4
id: "zh-tw/titan/testing/modules"
slug: "/zh-tw/docs/titan/testing/modules"
title: "測試模組"
description: "如何在單元測試與整合測試中模擬各個生態系模組。"
locale: "zh-tw"
canonicalId: "titan/testing/modules"
canonicalSha256: "829fce8a1c9a9abf"
---

# 測試模組 {#testing-modules}

框架層級的頁面涵蓋了測試金字塔（[概覽](./overview.md)）
與相依性注入（DI）驅動的模擬機制（[DI 覆寫](./di-overrides.md)）。本頁
則逐一說明各個模組：能讓受測程式碼在沒有真實後端的情況下執行的最小模擬實作。

基本原則保持不變：單元測試使用模擬相依性直接實例化類別；整合測試則啟動真實的 `Application`，
並透過測試模組、`app.register(token, def, { override: true })` 或 `createTestModule`
來替換繁重的基礎設施（請參閱 [DI 覆寫](./di-overrides.md) —— `Application.create({ providers })`
會在不帶 `{ override: true }` 的情況下加入根提供者，若 token 已被模組註冊過，則會拋出
`DuplicateRegistrationError`）。

## 內建模組 {#built-in-modules}

### ConfigModule {#configmodule}

大多數測試只需要組態值。可以略過真實的載入器，直接提供所需的值：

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

針對使用真實 `ConfigModule` 的整合測試，請使用 `'object'` 來源：

```typescript
ConfigModule.forRoot({
  sources: [{ type: 'object', data: { database: { url: 'postgres://test' } } }],
})
```

### LoggerModule {#loggermodule}

框架針對這個情境內建了 `createNullLogger()`：

```typescript
import { createNullLogger } from '@omnitron-dev/titan/module/logger';

const logger = createNullLogger();   // discards everything
```

對於需要對記錄呼叫進行斷言（assert）的測試，請使用 spy logger：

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

## 官方模組 {#official-modules}

### titan-auth {#titan-auth}

模擬 `JWTService` 以略過真實的簽章流程：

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

:::caution{title="三個不同的驗證上下文共用了這些名稱"}

上方的假物件是依據 `@omnitron-dev/titan-auth` 的 `IAuthContext` 定義型別：
`{ userId, role, tenantId, isServiceRole, claims }`，皆為必填。另外還有兩個名稱相同但不可互換的型別：

| 型別 | 來源位置 | 結構 |
| ---- | ----- | ----- |
| `IAuthContext` | `@omnitron-dev/titan-auth` | `role: string`，加上 `tenantId`、`isServiceRole`、`claims` — 皆為必填 |
| `IAuthContext` | titan `netron/interfaces/core-types` | `roles?: string[]`、`permissions?`、`claims?` — 皆為選填 |
| `AuthContext`  | titan `netron/auth/types` | `roles: string[]`、`permissions: string[]`、`scopes?`、`token?` |

此範例的早期版本曾寫成 `{ userId, roles: ['user'] }` —— 這對 netron 的型別結構是正確的，但對它所匯入的型別卻是錯誤的。如果某個上下文物件字面值無法通過型別檢查，請在加上型別斷言（cast）之前先確認你使用的是這三個中的哪一個；加上型別斷言只會讓型別不符的問題延後到執行時期才爆發。
:::

針對 `@RequireAuth` 裝飾器的測試，請提供一個模擬中介軟體：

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

對於相依於快取的服務，以 `Map` 為底層的假實作就能涵蓋大多數情況：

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

若要測試裝飾器驅動的快取（`@Cacheable`），使用記憶體內快取進行整合測試會比手動模擬更簡潔：

```typescript
const app = await Application.create({
  modules: [TitanCacheModule.forRoot({ maxSize: 100, defaultTtl: 60 })],
  providers: [/* [MyService, { useClass: MyService }] tuples */],
});
```

### titan-redis {#titan-redis}

在單元測試中，只需為你的程式碼所使用的少量介面建立 stub：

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

對於需要驗證 Redis 語意（如 Lua、叢集）的整合測試，請使用 `ioredis-mock` 或透過 `pnpm test:up` 在 Docker 中啟動 Redis。

### titan-lock {#titan-lock}

最常見的模式是將 `withLock` stub 為直接執行回呼函式或直接略過：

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

針對 `@WithDistributedLock` 裝飾器測試，請將模擬物件注入於 `__lockService__` 名稱之下：

```typescript
const service = new MyScheduledTasks();
(service as any).__lockService__ = fakeLockUnlocked;
(service as any).loggerModule   = { logger: fakeLogger, child: () => fakeLogger };
await service.myJob();   // runs the body
```

### titan-database {#titan-database}

測試應該連接**真實的**資料庫 —— 即使是暫存的 SQLite —— 因為大多數錯誤都藏在 SQL 語句中，而不是周圍的程式碼裡。

```typescript
TitanDatabaseModule.forRoot({
  connection: {
    dialect:    'sqlite',
    connection: ':memory:',
    migrationsPath: './migrations',
  },
})
```

在 `beforeAll` 中執行資料庫遷移（migration）；並在測試之間透過全新的資料庫檔案或類似 `TRUNCATE` 的清理方式重設狀態。

若要對相依於 repository 的服務進行單元測試，請直接模擬該 repository：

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

`EventsService` 在測試中使用全新的行程內（in-process）實例即可正常運作 —— 不需要模擬：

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

使用 `events.waitFor(name, timeout)` 來進行具確定性的斷言：

```typescript
const promise = events.waitFor('user.created', 1000);
await service.create({ /* … */ });
const payload = await promise;
expect(payload.id).toBeDefined();
```

### titan-health {#titan-health}

註冊一個會回傳可控制狀態的模擬健康檢查指標：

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

在測試中，使用無操作（no-op）的 metrics 服務通常就已足夠：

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

針對需要對指標呼叫進行斷言的測試：

```typescript
expect(fakeMetrics.recordTyped).toHaveBeenCalledWith(
  'counter', 'users_created_total', { source: 'web' }, 1,
);
```

### titan-notifications {#titan-notifications}

使用該模組已經匯出的模擬通道：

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

將同一個模擬通道實例傳入 `NotificationsModule.forRoot`，這樣就能在測試中對已記錄的傳送結果進行斷言：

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

設定 `testing.useMockSpawner: true`，即可將真實的 spawner 替換為在同一個行程中執行 worker 類別的模擬版本：

```typescript
ProcessManagerModule.forRoot({
  isolation: 'worker',
  testing:   { useMockSpawner: true },
})
```

這個模擬 spawner 會在行程內執行帶有 `@Process` 裝飾器的類別，讓測試不必承擔 worker 執行緒的啟動成本。

### titan-ratelimit {#titan-ratelimit}

在單元測試中為 `consume` / `enforce` 建立 stub：

```typescript
const fakeRate = {
  consume: vi.fn(async () => ({ allowed: true, remaining: 99, resetAt: Date.now() + 60_000 })),
  enforce: vi.fn(),
  getStatus: vi.fn(async () => ({ allowed: true, remaining: 99, resetAt: 0 })),
  reset:   vi.fn(),
};
```

針對具有真實限流行為的整合測試，請使用 `storageType: 'memory'` 並搭配極小時間視窗的選項以避免等待：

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

在單元測試中為服務建立 stub：

```typescript
const fakeDiscovery = {
  registerNode:        vi.fn(async () => {}),
  deregisterNode:      vi.fn(async () => {}),
  getActiveNodes:      vi.fn(async () => [{ nodeId: 'test-node', address: 'http://localhost' }]),
  findNodesByService:  vi.fn(async () => []),
  isNodeActive:        vi.fn(async () => true),
};
```

在整合測試中，請指向暫存的 Redis（Docker compose 或 `ioredis-mock`）。

### titan-scheduler {#titan-scheduler}

請在任務類別上保持 `@Cron` 為啟用狀態（在 `@Cron` 上設定 `{ disabled: true }` 會完全略過任務註冊），並透過 `SchedulerModule.forRoot({ enabled: false })` 在模組層級停用自動計時器：

```typescript
@Cron(CronExpression.EVERY_HOUR)
async myJob() { /* … */ }
```

在測試中，透過 `triggerJob(name)` 明確觸發已註冊的任務：

```typescript
await scheduler.triggerJob('TaskService.myJob');   // invoke without waiting for cron
```

或者直接呼叫底層方法 —— 該裝飾器並不會阻止直接呼叫。

### titan-telemetry-relay {#titan-telemetry-relay}

使用 `'aggregator'` 模式搭配記憶體內的 `TelemetryAggregator` 來進行斷言：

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

### 每個測試各自使用獨立的模擬物件，不共用 {#one-mock-per-test-not-shared}

跨測試共用的 `FakeCache` 會讓彼此看到對方的資料。請使用 `beforeEach` 為每個測試提供全新的假物件。

### `processHandlers: false` 與 `disableGracefulShutdown: true` {#disablegracefulshutdown-true}

整合測試會啟動許多 `Application` 實例。請設定 `processHandlers: false`，讓測試應用程式不會綁定全行程的 `SIGTERM`/`SIGINT`/`SIGHUP` 與嚴重錯誤處理常式（否則它們會彼此覆蓋衝突），並可視需要設定 `disableGracefulShutdown: true` 以略過植入 Titan 的預設關閉任務：

```typescript
const app = await Application.create({
  modules:                 [/* … */],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

### 跨執行時期測試 {#cross-runtime-testing}

`@omnitron-dev/testing` 涵蓋了跨執行時期（Node / Bun / Deno）的測試需求。如果你的模組需要支援這三種環境，請透過該套件的測試架構（harness）在每個執行時期上執行同一份測試檔案。

## 反模式 {#anti-patterns}

- **模擬所有東西。** 當每個相依性都被模擬時，測試驗證的是測試本身，而不是你的程式碼。只模擬緩慢、外部或不可靠的元件；其餘部分請使用真實實例。
- **在測試之間共用假狀態。** 請使用 `beforeEach` 進行重設。
- **每個單元測試都啟動真實的 Redis / Postgres。** 每個測試套件只啟動一次（`beforeAll`），並在測試之間重設資料。
- **測試框架本身。**「`@Inject` 是否正常運作？」是框架的責任。請透過它來測試你自己的程式碼行為。

## 延伸閱讀 {#see-also}

- [測試 / 概覽](./overview.md) — 測試金字塔
- [測試 / DI 覆寫](./di-overrides.md) — 替換提供者
- [測試 / 整合測試](./integration.md) — 搭配選擇性假物件的真實 `Application`
