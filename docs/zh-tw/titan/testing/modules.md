---
sidebar_position: 4
id: "zh-tw/titan/testing/modules"
slug: "/zh-tw/docs/titan/testing/modules"
title: "測試模組"
description: "如何在單元測試與整合測試中模擬各個生態系模組。"
locale: "zh-tw"
canonicalId: "titan/testing/modules"
canonicalSha256: "88745bd128c4eec4"
---

# 測試模組 {#testing-modules}

框架層級的文件涵蓋了測試金字塔（[概覽](./overview.md)）與 DI 驅動的模擬（[DI 覆寫](./di-overrides.md)）。本頁則針對個別模組說明：讓受測程式碼在沒有真實後端的情況下也能執行的最小模擬方式。

基本原則始終相同：單元測試使用模擬相依性來實例化類別；整合測試則啟動一個真實的 `Application`，並透過測試模組、`app.register(token, def, { override: true })` 或 `createTestModule` 來替換繁重的基礎設施（請參閱 [DI 覆寫](./di-overrides.md) — `Application.create({ providers })` 會在不帶 `{ override: true }` 的情況下新增根提供者，若遇到模組已註冊的 token 將會拋出 `DuplicateRegistrationError`）。

## 內建模組 {#built-in-modules}

### ConfigModule {#configmodule}

大多數測試只需要組態值。直接略過真實的載入器，提供所需數值即可：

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

框架正是為此情境提供了 `createNullLogger()`：

```typescript
import { createNullLogger } from '@omnitron-dev/titan/module/logger';

const logger = createNullLogger();   // discards everything
```

對於需要對日誌呼叫進行斷言的測試，請使用 spy 日誌器：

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

:::caution{title="三個不同的驗證上下文共用這些名稱"}

上述假物件的型別來自 `@omnitron-dev/titan-auth` 的 `IAuthContext`：`{ userId, role, tenantId, isServiceRole, claims }`，所有欄位皆為必填。另外還有兩個同類型的定義，且彼此不可互換：

| 型別 | 來源位置 | 結構 |
| ---- | ----- | ----- |
| `IAuthContext` | `@omnitron-dev/titan-auth` | `role: string`，加上 `tenantId`、`isServiceRole`、`claims` — 皆為必填 |
| `IAuthContext` | titan `netron/interfaces/core-types` | `roles?: string[]`、`permissions?`、`claims?` — 皆為選填 |
| `AuthContext`  | titan `netron/auth/types` | `roles: string[]`、`permissions: string[]`、`scopes?`、`token?` |

此範例的早期版本曾寫為 `{ userId, roles: ['user'] }` — 這符合 netron 的結構，但對其所匯入的型別而言則是錯誤的。若上下文物件字面值無法通過型別檢查，請在加上型別斷言之前先確認你使用的是哪一個型別；盲目強制轉型會讓型別不符的問題延後到執行時期才爆發。
:::

針對 `@RequireAuth` 裝飾器測試，請提供一個模擬中介軟體：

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

對於相依於快取的服務，以 `Map` 為基礎的假物件足以涵蓋大多數情境：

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

若要測試裝飾器驅動的快取（`@Cacheable`），使用記憶體內快取進行整合測試會比模擬更簡潔：

```typescript
const app = await Application.create({
  modules: [TitanCacheModule.forRoot({ maxSize: 100, defaultTtl: 60 })],
  providers: [/* your service */],
});
```

### titan-redis {#titan-redis}

在單元測試中，僅針對你的程式碼所使用的小範圍介面進行存根：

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

針對需要驗證 Redis 語意（如 Lua、叢集）的整合測試，請使用 `ioredis-mock` 或透過 `pnpm test:up` 在 Docker 中啟動 Redis。

### titan-lock {#titan-lock}

最常見的模式：對 `withLock` 進行存根，使其直接執行回呼函式或將其略過。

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

針對 `@WithDistributedLock` 裝飾器測試，請將模擬物件注入至 `__lockService__` 下：

```typescript
const service = new MyScheduledTasks();
(service as any).__lockService__ = fakeLockUnlocked;
(service as any).loggerModule   = { logger: fakeLogger, child: () => fakeLogger };
await service.myJob();   // runs the body
```

### titan-database {#titan-database}

測試應該連接**真實的**資料庫 — 即使是暫時性的 SQLite — 因為大多數的錯誤都出在 SQL 本身，而非周邊的程式碼。

```typescript
TitanDatabaseModule.forRoot({
  connection: {
    dialect:    'sqlite',
    connection: ':memory:',
    migrationsPath: './migrations',
  },
})
```

在 `beforeAll` 中執行資料庫遷移；並在測試之間透過全新的資料庫檔案或類似 `TRUNCATE` 的清理方式重置資料。

若要針對相依於儲存庫的服務進行單元測試，請直接模擬該儲存庫：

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

`EventsService` 在測試中只需建立一個全新的行程內實例即可正常運作 — 不需要任何模擬：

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

使用 `events.waitFor(name, timeout)` 以進行具決定性的斷言：

```typescript
const promise = events.waitFor('user.created', 1000);
await service.create({ /* … */ });
const payload = await promise;
expect(payload.id).toBeDefined();
```

### titan-health {#titan-health}

註冊一個可回傳可控狀態的模擬指標：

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

在測試中，無操作的指標服務通常就已足夠：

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
  'counter', 'users.created.total', { source: 'web' }, 1,
);
```

### titan-notifications {#titan-notifications}

直接使用模組已匯出的模擬通道：

```typescript
import { MockEmailChannel, MockSMSChannel, MockPushChannel }
  from '@omnitron-dev/titan-notifications';

NotificationsModule.forRoot({
  channels: [new MockEmailChannel(), new MockSMSChannel(), new MockPushChannel()],
  enableInApp: false,
})
```

模擬通道會記錄每一次的發送，讓你在測試中進行斷言：

```typescript
const emailMock = new MockEmailChannel();
await notify.send({ userId, email }, { template: 'welcome', data: { name } });
expect(emailMock.deliveries).toHaveLength(1);
expect(emailMock.deliveries[0].to).toBe('ada@example.com');
```

### titan-pm {#titan-pm}

設定 `testing.useMockSpawner: true`，將真實的 spawner 替換為在相同行程中執行工作類別的模擬版本：

```typescript
ProcessManagerModule.forRoot({
  isolation: 'worker',
  testing:   { useMockSpawner: true },
})
```

模擬 spawner 會在行程內執行帶有 `@Process` 裝飾器的類別，讓測試不必負擔 worker 執行緒的開銷。

### titan-ratelimit {#titan-ratelimit}

在單元測試中對 `consume` / `enforce` 進行存根：

```typescript
const fakeRate = {
  consume: vi.fn(async () => ({ allowed: true, remaining: 99, resetAt: Date.now() + 60_000 })),
  enforce: vi.fn(),
  getStatus: vi.fn(async () => ({ allowed: true, remaining: 99, resetAt: 0 })),
  reset:   vi.fn(),
};
```

若要使用真實限流進行整合測試，請使用 `storageType: 'memory'` 並搭配短時間視窗選項，以避免等待：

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

在單元測試中對服務進行存根：

```typescript
const fakeDiscovery = {
  registerNode:        vi.fn(async () => {}),
  deregisterNode:      vi.fn(async () => {}),
  getActiveNodes:      vi.fn(async () => [{ nodeId: 'test-node', address: 'http://localhost' }]),
  findNodesByService:  vi.fn(async () => []),
  isNodeActive:        vi.fn(async () => true),
};
```

在整合測試中，請指向暫時性的 Redis（Docker compose 或 `ioredis-mock`）。

### titan-scheduler {#titan-scheduler}

排程器接受每個任務設定 `disabled: true` 選項，以便在註冊後不自動啟動：

```typescript
@Cron(CronExpression.EVERY_HOUR, { disabled: true })
async myJob() { /* … */ }
```

在測試中，手動觸發已註冊的任務：

```typescript
const job = scheduler.getJob('TaskService.myJob');
await job!.handler();   // invoke without waiting for cron
```

或者直接呼叫底層方法 — 裝飾器並不會阻擋直接呼叫。

### titan-telemetry-relay {#titan-telemetry-relay}

使用 `'aggregator'` 模式搭配記憶體內的 `TelemetryAggregator` 來進行斷言：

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

### 每個測試各自使用獨立模擬，切勿共用 {#one-mock-per-test-not-shared}

跨測試共用的 `FakeCache` 會讓測試彼此看到對方的資料。請使用 `beforeEach` 為每個測試建立全新的假物件。

### `processHandlers: false` 與 `disableGracefulShutdown: true` {#disablegracefulshutdown-true}

整合測試會啟動多個 `Application` 實例。請設定 `processHandlers: false`，使測試應用程式不會綁定全行程的 `SIGTERM`/`SIGINT`/`SIGHUP` 與嚴重錯誤處理常式（否則它們會互相覆蓋衝突），並可選擇設定 `disableGracefulShutdown: true` 以略過植入 Titan 的預設關閉任務：

```typescript
const app = await Application.create({
  modules:                 [/* … */],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

### 跨執行時期測試 {#cross-runtime-testing}

`@omnitron-dev/testing` 涵蓋跨執行時期（Node / Bun / Deno）的測試需求。若你的模組需要發佈給這三種執行時期，請透過該套件的測試架構針對每種執行時期執行同一份測試檔案。

## 反模式 {#anti-patterns}

- **模擬所有東西。** 若一個測試中所有的相依性都被模擬了，那它測試的是測試本身，而不是程式碼。僅模擬緩慢、外部或不可靠的相依性；其餘部分則使用真實實例。
- **跨測試共用假物件狀態。** 請使用 `beforeEach` 來重置狀態。
- **每個單元測試都啟動真實的 Redis / Postgres。** 每個測試套件只需啟動一次（`beforeAll`），並在測試之間重置資料即可。
- **測試框架本身的功能。** 「`@Inject` 是否正常運作？」是框架該負責的事。請透過它來測試你自己的程式碼行為。

## 延伸閱讀 {#see-also}

- [測試 / 概覽](./overview.md) — 測試金字塔
- [測試 / DI 覆寫](./di-overrides.md) — 替換提供者
- [測試 / 整合測試](./integration.md) — 搭配選擇性假物件的真實 `Application`
