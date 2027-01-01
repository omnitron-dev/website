---
sidebar_position: 4
id: "vi/titan/testing/modules"
slug: "/vi/docs/titan/testing/modules"
title: "Kiểm thử các module"
description: "Cách mock từng module trong hệ sinh thái cho unit test và integration test."
locale: "vi"
canonicalId: "titan/testing/modules"
canonicalSha256: "88745bd128c4eec4"
---

# Kiểm thử các module {#testing-modules}

Các trang ở cấp độ framework trình bày về tháp kiểm thử ([Tổng quan](./overview.md))
và việc mock thông qua DI ([Ghi đè DI](./di-overrides.md)). Trang này đi
vào từng module cụ thể: phần mock tối giản nhất giúp mã nguồn cần kiểm thử
của bạn chạy được mà không cần backend thật.

Nguyên tắc chung vẫn giữ nguyên: unit test khởi tạo trực tiếp class
với các dependency mock; integration test khởi chạy một `Application` thật
với phần hạ tầng nặng được thay thế qua một test module,
`app.register(token, def, { override: true })`, hoặc `createTestModule`
(xem [Ghi đè DI](./di-overrides.md) — `Application.create({ providers })`
thêm các root provider mà không có `{ override: true }` và sẽ ném ra
`DuplicateRegistrationError` đối với các token đã được đăng ký bởi một module).

## Các module tích hợp sẵn {#built-in-modules}

### ConfigModule {#configmodule}

Hầu hết các bài test chỉ cần giá trị cấu hình. Hãy bỏ qua trình tải thật; cung cấp
trực tiếp các giá trị đó:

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

Đối với integration test sử dụng `ConfigModule` thật, hãy dùng
nguồn `'object'`:

```typescript
ConfigModule.forRoot({
  sources: [{ type: 'object', data: { database: { url: 'postgres://test' } } }],
})
```

### LoggerModule {#loggermodule}

Framework cung cấp sẵn `createNullLogger()` cho chính trường hợp này:

```typescript
import { createNullLogger } from '@omnitron-dev/titan/module/logger';

const logger = createNullLogger();   // discards everything
```

Đối với các bài test cần kiểm tra các lời gọi log, hãy dùng một spying logger:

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

## Các module chính thức {#official-modules}

### titan-auth {#titan-auth}

Mock `JWTService` để bỏ qua quá trình ký thật:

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

:::caution{title="Có ba auth context khác nhau dùng chung các tên này"}

Bản giả lập ở trên được định kiểu theo `IAuthContext` từ
`@omnitron-dev/titan-auth`: `{ userId, role, tenantId, isServiceRole,
claims }`, tất cả đều bắt buộc. Có hai kiểu khác cũng tồn tại và không thể thay thế cho nhau:

| Kiểu | Nơi khai báo | Cấu trúc |
| ---- | ------------ | -------- |
| `IAuthContext` | `@omnitron-dev/titan-auth` | `role: string`, cùng `tenantId`, `isServiceRole`, `claims` — tất cả đều bắt buộc |
| `IAuthContext` | titan `netron/interfaces/core-types` | `roles?: string[]`, `permissions?`, `claims?` — tất cả đều tùy chọn |
| `AuthContext`  | titan `netron/auth/types` | `roles: string[]`, `permissions: string[]`, `scopes?`, `token?` |

Một phiên bản trước đây của ví dụ này đã viết `{ userId, roles: ['user'] }`
— đúng với các cấu trúc của netron, nhưng sai với kiểu mà nó đã import. Nếu một
context literal không vượt qua bước kiểm tra kiểu, hãy kiểm tra xem bạn đang dùng kiểu nào trong ba kiểu trên
trước khi thêm ép kiểu; chính việc ép kiểu là nguyên nhân khiến sự sai lệch này lọt xuống runtime.
:::

Đối với các bài test decorator `@RequireAuth`, hãy cung cấp một mock middleware:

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

Đối với các service phụ thuộc vào cache, một bản giả lập dựa trên `Map` đáp ứng được
hầu hết các trường hợp:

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

Để kiểm thử caching dựa trên decorator (`@Cacheable`), một integration
test dùng in-memory cache sẽ gọn gàng hơn so với việc mock:

```typescript
const app = await Application.create({
  modules: [TitanCacheModule.forRoot({ maxSize: 100, defaultTtl: 60 })],
  providers: [/* your service */],
});
```

### titan-redis {#titan-redis}

Đối với unit test, hãy stub phần bề mặt nhỏ mà mã của bạn sử dụng:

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

Đối với integration test kiểm tra các ngữ nghĩa của Redis (Lua,
clustering), hãy dùng `ioredis-mock` hoặc khởi chạy Redis trong Docker qua
`pnpm test:up`.

### titan-lock {#titan-lock}

Mẫu phổ biến nhất: stub `withLock` để thực thi callback
hoặc bỏ qua nó.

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

Đối với các bài test decorator `@WithDistributedLock`, hãy inject bản mock dưới khóa
`__lockService__`:

```typescript
const service = new MyScheduledTasks();
(service as any).__lockService__ = fakeLockUnlocked;
(service as any).loggerModule   = { logger: fakeLogger, child: () => fakeLogger };
await service.myJob();   // runs the body
```

### titan-database {#titan-database}

Các bài test nên kết nối tới một cơ sở dữ liệu **thật** — dù chỉ là một SQLite tạm thời —
vì hầu hết lỗi nằm trong câu lệnh SQL, chứ không phải mã xung quanh.

```typescript
TitanDatabaseModule.forRoot({
  connection: {
    dialect:    'sqlite',
    connection: ':memory:',
    migrationsPath: './migrations',
  },
})
```

Chạy migration trong `beforeAll`; đặt lại trạng thái giữa các bài test bằng một tệp DB mới
hoặc dọn dẹp theo kiểu `TRUNCATE`.

Để unit-test một service phụ thuộc vào repository, hãy mock trực tiếp
repository đó:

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

`EventsService` hoạt động tốt trong các bài test với một instance mới ngay trong tiến trình
— không cần mock:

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

Dùng `events.waitFor(name, timeout)` cho các assertion có tính xác định:

```typescript
const promise = events.waitFor('user.created', 1000);
await service.create({ /* … */ });
const payload = await promise;
expect(payload.id).toBeDefined();
```

### titan-health {#titan-health}

Đăng ký một mock indicator trả về trạng thái có thể kiểm soát được:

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

Đối với kiểm thử, một metrics service không thực hiện thao tác (no-op) thường đã đủ:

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

Đối với các bài test kiểm tra lời gọi metric:

```typescript
expect(fakeMetrics.recordTyped).toHaveBeenCalledWith(
  'counter', 'users.created.total', { source: 'web' }, 1,
);
```

### titan-notifications {#titan-notifications}

Sử dụng các mock channel mà module đã export sẵn:

```typescript
import { MockEmailChannel, MockSMSChannel, MockPushChannel }
  from '@omnitron-dev/titan-notifications';

NotificationsModule.forRoot({
  channels: [new MockEmailChannel(), new MockSMSChannel(), new MockPushChannel()],
  enableInApp: false,
})
```

Các mock channel ghi lại mọi lượt gửi để bạn có thể kiểm tra trong bài test:

```typescript
const emailMock = new MockEmailChannel();
await notify.send({ userId, email }, { template: 'welcome', data: { name } });
expect(emailMock.deliveries).toHaveLength(1);
expect(emailMock.deliveries[0].to).toBe('ada@example.com');
```

### titan-pm {#titan-pm}

Đặt `testing.useMockSpawner: true` để hoán đổi spawner thật sang một
bản mock chạy các worker class trong cùng tiến trình:

```typescript
ProcessManagerModule.forRoot({
  isolation: 'worker',
  testing:   { useMockSpawner: true },
})
```

Mock spawner chạy các class được trang trí `@Process` ngay trong tiến trình để
các bài test không phải chịu chi phí của worker thread.

### titan-ratelimit {#titan-ratelimit}

Stub `consume` / `enforce` cho unit test:

```typescript
const fakeRate = {
  consume: vi.fn(async () => ({ allowed: true, remaining: 99, resetAt: Date.now() + 60_000 })),
  enforce: vi.fn(),
  getStatus: vi.fn(async () => ({ allowed: true, remaining: 99, resetAt: 0 })),
  reset:   vi.fn(),
};
```

Đối với integration test với cơ chế giới hạn thật, hãy dùng `storageType: 'memory'`
và tùy chọn cửa sổ thời gian nhỏ để tránh phải chờ đợi:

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

Stub service cho unit test:

```typescript
const fakeDiscovery = {
  registerNode:        vi.fn(async () => {}),
  deregisterNode:      vi.fn(async () => {}),
  getActiveNodes:      vi.fn(async () => [{ nodeId: 'test-node', address: 'http://localhost' }]),
  findNodesByService:  vi.fn(async () => []),
  isNodeActive:        vi.fn(async () => true),
};
```

Đối với integration test, hãy trỏ tới một Redis tạm thời (Docker compose
hoặc `ioredis-mock`).

### titan-scheduler {#titan-scheduler}

Scheduler chấp nhận tùy chọn `disabled: true` trên từng job để đăng ký
mà không tự động khởi chạy:

```typescript
@Cron(CronExpression.EVERY_HOUR, { disabled: true })
async myJob() { /* … */ }
```

Trong các bài test, hãy gọi thủ công job đã đăng ký:

```typescript
const job = scheduler.getJob('TaskService.myJob');
await job!.handler();   // invoke without waiting for cron
```

Hoặc gọi trực tiếp phương thức bên dưới — decorator không
ngăn cản việc gọi trực tiếp.

### titan-telemetry-relay {#titan-telemetry-relay}

Dùng chế độ `'aggregator'` với một `TelemetryAggregator` trong bộ nhớ
để thực hiện các assertion:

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

## Các mẫu chung {#generic-patterns}

### Một mock cho mỗi test, không dùng chung {#one-mock-per-test-not-shared}

Một `FakeCache` dùng chung giữa các bài test sẽ nhìn thấy dữ liệu của nhau. Hãy dùng
`beforeEach` để cấp cho mỗi bài test một bản giả lập mới.

### `processHandlers: false` và `disableGracefulShutdown: true` {#disablegracefulshutdown-true}

Integration test khởi chạy nhiều instance `Application`. Hãy đặt
`processHandlers: false` để các app test không gắn các handler trên phạm vi toàn tiến trình cho
`SIGTERM`/`SIGINT`/`SIGHUP` và fatal-error (nếu không chúng sẽ giẫm lên
nhau), và tùy chọn đặt `disableGracefulShutdown: true` để bỏ qua
việc khởi tạo sẵn các tác vụ shutdown mặc định của Titan:

```typescript
const app = await Application.create({
  modules:                 [/* … */],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

### Kiểm thử đa runtime {#cross-runtime-testing}

`@omnitron-dev/testing` bao phủ các vấn đề đa runtime (Node / Bun /
Deno). Nếu module của bạn cần phát hành cho cả ba, hãy chạy cùng một tệp test
trên từng runtime thông qua harness của package.

## Các phản mẫu {#anti-patterns}

- **Mock mọi thứ.** Một bài test mà mọi dependency đều bị mock chỉ kiểm thử
  chính bài test đó, chứ không phải mã nguồn. Hãy mock những thứ chậm / bên ngoài / không ổn định;
  dùng instance thật cho phần còn lại.
- **Dùng chung trạng thái giả lập giữa các bài test.** Hãy dùng `beforeEach` để đặt lại.
- **Khởi tạo Redis / Postgres thật cho mỗi unit test.** Chỉ khởi chạy một lần cho mỗi test
  suite (`beforeAll`); đặt lại dữ liệu giữa các bài test.
- **Kiểm thử framework.** "`@Inject` có hoạt động không?" là việc của
  framework. Hãy kiểm thử hành vi mã nguồn của bạn thông qua nó.

## Xem thêm {#see-also}

- [Kiểm thử / Tổng quan](./overview.md) — tháp kiểm thử
- [Kiểm thử / Ghi đè DI](./di-overrides.md) — thay thế các provider
- [Kiểm thử / Kiểm thử tích hợp](./integration.md) — `Application` thật
  với các bản giả lập có chọn lọc
