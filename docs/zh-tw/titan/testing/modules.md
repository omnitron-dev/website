---
sidebar_position: 4
id: "zh-tw/titan/testing/modules"
slug: "/zh-tw/docs/titan/testing/modules"
title: "測試模組"
description: "如何在單元測試與整合測試中模擬各個生態系模組。"
locale: "zh-tw"
canonicalId: "titan/testing/modules"
canonicalSha256: "e79be9c2d6a74279"
---

# 測試模組 {#testing-modules}

框架層級的文件涵蓋了測試金字塔（[概觀](./overview.md)）與 DI 驅動的模擬機制（[DI 覆寫](./di-overrides.md)）。本頁則依模組逐一說明：能讓待測程式碼在沒有真實後端的情況下運作的最小模擬方式。

基本原則不變：單元測試使用模擬相依性來實例化類別；整合測試則啟動真實的 `Application`，並透過 `Application.create` 上的 `providers:` 元組陣列覆寫較重的基礎設施（請參閱[DI 覆寫](./di-overrides.md)——這裡沒有 `overrides:` 選項）。

## 內建模組 {#built-in-modules}

### ConfigModule {#configmodule}

大多數測試只需要組態值。略過真實的載入器，直接提供數值即可：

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

若要在使用真實 `ConfigModule` 的整合測試中提供組態，請使用 `'object'` 來源：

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

若測試需要針對日誌呼叫進行斷言，請使用具備監視（spying）功能的記錄器：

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

模擬 `JWTService` 以繞過真實簽章：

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

上方模擬物件的型別是依據來自 `@omnitron-dev/titan-auth` 的 `IAuthContext`：`{ userId, role, tenantId, isServiceRole, claims }`，皆為必填。另外還存在兩個無法互換的型別：

| 型別 | 位置 | 結構 |
| ---- | ---- | ---- |
| `IAuthContext` | `@omnitron-dev/titan-auth` | `role: string`，加上 `tenantId`、`isServiceRole`、`claims` —— 皆為必填 |
| `IAuthContext` | titan `netron/interfaces/core-types` | `roles?: string[]`、`permissions?`、`claims?` —— 皆為選填 |
| `AuthContext`  | titan `netron/auth/types` | `roles: string[]`、`permissions: string[]`、`scopes?`、`token?` |

此範例的早期版本曾寫成 `{ userId, roles: ['user'] }`——這對 netron 的結構來說是正確的，但對它所匯入的型別卻是錯誤的。如果某個上下文常值無法通過型別檢查，在加上型別斷言轉型之前，請先確認你使用的是這三者中的哪一個；隨意轉型會讓型別不符的問題一路流向執行時期。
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

對於相依於快取的服務，以 `Map` 為底層的模擬實作即可涵蓋大多數情況：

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

若要測試由裝飾器驅動的快取（`@Cacheable`），使用記憶體內快取進行整合測試會比模擬更簡潔：

```typescript
const app = await Application.create({
  modules: [TitanCacheModule.forRoot({ maxSize: 100, defaultTtl: 60 })],
  providers: [/* your service */],
});
```

### titan-redis {#titan-redis}

在單元測試中，僅對你的程式碼所使用的小部分介面進行存根（stub）即可：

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

若整合測試需要驗證 Redis 的實際語意（例如 Lua、叢集），請使用 `ioredis-mock` 或透過 `pnpm test:up` 在 Docker 中啟動 Redis。

### titan-lock {#titan-lock}

最常見的模式是存根 `withLock`，使其直接執行回呼函式或略過它。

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

針對 `@WithDistributedLock` 裝飾器測試，請以 `__lockService__` 名稱注入模擬服務：

```typescript
const service = new MyScheduledTasks();
(service as any).__lockService__ = fakeLockUnlocked;
(service as any).loggerModule   = { getLogger: () => fakeLogger };
await service.myJob();   // runs the body
```

### titan-database {#titan-database}

測試應該連接**真實**的資料庫——即使是暫時性的 SQLite——因為大多數的錯誤都發生在 SQL 本身，而非周圍的程式碼。

```typescript
TitanDatabaseModule.forRoot({
  connection: {
    dialect:    'sqlite',
    connection: ':memory:',
    migrationsPath: './migrations',
  },
})
```

在 `beforeAll` 中執行資料庫遷移（migrations）；在各測試之間透過建立全新資料庫檔案或 `TRUNCATE` 風格的清理來重設狀態。

若要對相依於儲存庫（repository）的服務進行單元測試，請直接模擬該儲存庫：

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

`EventsService` 在測試中使用全新的行程內（in-process）實例即可正常運作，不需要模擬：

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

使用 `events.waitFor(name, timeout)` 來進行具決定性的斷言：

```typescript
const promise = events.waitFor('user.created', 1000);
await service.create({ /* … */ });
const payload = await promise;
expect(payload.id).toBeDefined();
```

### titan-health {#titan-health}

註冊一個可傳回可控狀態的模擬健康指標：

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

在測試中，無操作（no-op）的指標服務通常就已足夠：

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

若測試需要針對指標呼叫進行斷言：

```typescript
expect(fakeMetrics.recordTyped).toHaveBeenCalledWith(
  'counter', 'users.created.total', { source: 'web' }, 1,
);
```

### titan-notifications {#titan-notifications}

使用該模組已匯出的模擬通道：

```typescript
import { MockEmailChannel, MockSMSChannel, MockPushChannel }
  from '@omnitron-dev/titan-notifications';

NotificationsModule.forRoot({
  channels: [new MockEmailChannel(), new MockSMSChannel(), new MockPushChannel()],
  enableInApp: false,
})
```

模擬通道會記錄每一次傳遞，讓你可以直接在測試中進行斷言：

```typescript
const emailMock = new MockEmailChannel();
await notify.send({ userId, email }, { template: 'welcome', data: { name } });
expect(emailMock.deliveries).toHaveLength(1);
expect(emailMock.deliveries[0].to).toBe('ada@example.com');
```

### titan-pm {#titan-pm}

設定 `testing.useMockSpawner: true`，即可將真實的衍生器（spawner）替換為在同一個行程中執行背景工作類別（worker classes）的模擬衍生器：

```typescript
ProcessManagerModule.forRoot({
  isolation: 'worker',
  testing:   { useMockSpawner: true },
})
```

模擬衍生器會在行程內執行帶有 `@Process` 裝飾器的類別，讓測試不必負擔背景工作執行緒（worker-thread）的成本。

### titan-ratelimit {#titan-ratelimit}

在單元測試中存根 `consume` / `enforce`：

```typescript
const fakeRate = {
  consume: vi.fn(async () => ({ allowed: true, remaining: 99, resetAt: Date.now() + 60_000 })),
  enforce: vi.fn(),
  getStatus: vi.fn(async () => ({ allowed: true, remaining: 99, resetAt: 0 })),
  reset:   vi.fn(),
};
```

若要對真實限流進行整合測試，請使用 `storageType: 'memory'` 與短時間視窗選項，以避免等待：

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

在單元測試中存根該服務：

```typescript
const fakeDiscovery = {
  registerNode:        vi.fn(async () => {}),
  deregisterNode:      vi.fn(async () => {}),
  getActiveNodes:      vi.fn(async () => [{ nodeId: 'test-node', address: 'http://localhost' }]),
  findNodesByService:  vi.fn(async () => []),
  isNodeActive:        vi.fn(async () => true),
};
```

若為整合測試，請指向暫時性的 Redis（Docker compose 或 `ioredis-mock`）。

### titan-scheduler {#titan-scheduler}

排程器支援在每個工作上設定 `disabled: true` 選項，以便註冊工作而不自動啟動：

```typescript
@Cron(CronExpression.EVERY_HOUR, { disabled: true })
async myJob() { /* … */ }
```

在測試中，手動觸發已註冊的工作：

```typescript
const job = scheduler.getJob('TaskService.myJob');
await job!.handler();   // invoke without waiting for cron
```

或者直接呼叫底層方法——該裝飾器不會阻止直接呼叫。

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

### 每次測試建立獨立模擬，不共用狀態 {#one-mock-per-test-not-shared}

在多個測試間共用的 `FakeCache` 會互相看到彼此的資料。請使用 `beforeEach` 為每個測試提供全新的模擬實例。

### `disableGracefulShutdown: true` {#disablegracefulshutdown-true}

整合測試會啟動許多 `Application` 實例。若沒有此旗標，每個測試都會安裝 SIGTERM 處理常式，進而互相干擾覆蓋。

```typescript
const app = await Application.create({
  modules: [/* … */],
  disableGracefulShutdown: true,
});
```

### 跨執行時期測試 {#cross-runtime-testing}

`@omnitron-dev/testing` 涵蓋跨執行時期（Node / Bun / Deno）的相關處理。如果你的模組需要同時發佈到這三種環境，請透過該套件的測試架構（harness）針對每個執行時期執行同一份測試檔案。

## 反模式 {#anti-patterns}

- **模擬所有東西。** 當所有相依性都被模擬時，測試驗證的只是測試本身，而非程式碼。只模擬緩慢、外部或不可靠的部分；其餘請使用真實實例。
- **在測試之間共用模擬狀態。** 請使用 `beforeEach` 進行重設。
- **在每個單元測試中啟動真實的 Redis / Postgres。** 每個測試套件（`beforeAll`）啟動一次即可；並在測試之間重設資料。
- **測試框架本身。** 「`@Inject` 是否有效？」是框架的職責。請透過它來測試你自己的程式碼行為。

## 延伸閱讀 {#see-also}

- [測試 / 概觀](./overview.md) —— 測試金字塔
- [測試 / DI 覆寫](./di-overrides.md) —— 替換提供者
- [測試 / 整合測試](./integration.md) —— 搭配選擇性模擬實作的真實 `Application`
