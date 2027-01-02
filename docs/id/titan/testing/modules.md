---
sidebar_position: 4
id: "id/titan/testing/modules"
slug: "/id/docs/titan/testing/modules"
title: "Menguji modul"
description: "Cara melakukan mock untuk setiap modul ekosistem dalam pengujian unit dan integrasi."
locale: "id"
canonicalId: "titan/testing/modules"
canonicalSha256: "829fce8a1c9a9abf"
---

# Menguji modul {#testing-modules}

Halaman tingkat kerangka kerja membahas piramida pengujian ([Ikhtisar](./overview.md))
dan mocking berbasis DI ([Pengesampingan DI](./di-overrides.md)). Halaman ini
membahas per modul: mock terkecil yang memungkinkan kode yang sedang Anda uji
berjalan tanpa backend yang sebenarnya.

Aturan praktisnya tetap sama: pengujian unit menginstansiasi kelas
dengan dependensi mock; pengujian integrasi mem-boot `Application` yang sebenarnya
dengan infrastruktur berat yang diganti melalui modul pengujian,
`app.register(token, def, { override: true })`, atau `createTestModule`
(lihat [Pengesampingan DI](./di-overrides.md) — `Application.create({ providers })`
menambahkan penyedia root tanpa `{ override: true }` dan melempar
`DuplicateRegistrationError` pada token yang sudah didaftarkan oleh suatu modul).

## Modul bawaan {#built-in-modules}

### ConfigModule {#configmodule}

Sebagian besar pengujian hanya membutuhkan nilai konfigurasi. Lewati loader yang sebenarnya; berikan
nilainya secara langsung:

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

Untuk pengujian integrasi dengan `ConfigModule` yang sebenarnya, gunakan
sumber `'object'`:

```typescript
ConfigModule.forRoot({
  sources: [{ type: 'object', data: { database: { url: 'postgres://test' } } }],
})
```

### LoggerModule {#loggermodule}

Kerangka kerja menyediakan `createNullLogger()` khusus untuk kasus ini:

```typescript
import { createNullLogger } from '@omnitron-dev/titan/module/logger';

const logger = createNullLogger();   // discards everything
```

Untuk pengujian yang melakukan asersi pada pemanggilan log, gunakan logger pemantau (spying logger):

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

## Modul resmi {#official-modules}

### titan-auth {#titan-auth}

Lakukan mock pada `JWTService` untuk melewati penandatanganan yang sebenarnya:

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

:::caution{title="Tiga konteks autentikasi berbeda berbagi nama ini"}

Fake di atas bertipe `IAuthContext` dari
`@omnitron-dev/titan-auth`: `{ userId, role, tenantId, isServiceRole,
claims }`, semuanya wajib diisi. Ada dua tipe lain yang tidak dapat saling menggantikan:

| Tipe | Lokasi | Bentuk |
| ---- | ----- | ----- |
| `IAuthContext` | `@omnitron-dev/titan-auth` | `role: string`, ditambah `tenantId`, `isServiceRole`, `claims` — semuanya wajib |
| `IAuthContext` | titan `netron/interfaces/core-types` | `roles?: string[]`, `permissions?`, `claims?` — semuanya opsional |
| `AuthContext`  | titan `netron/auth/types` | `roles: string[]`, `permissions: string[]`, `scopes?`, `token?` |

Versi sebelumnya dari contoh ini menulis `{ userId, roles: ['user'] }`
— benar untuk bentuk netron, tetapi salah untuk yang diimpornya. Jika sebuah
literal konteks gagal melewati pemeriksaan tipe, periksa tipe mana dari ketiganya yang Anda miliki
sebelum menambahkan cast; cast adalah cara ketidakcocokan tersebut lolos hingga runtime.
:::

Untuk pengujian dekorator `@RequireAuth`, sediakan middleware mock:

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

Untuk layanan yang bergantung pada cache, fake berbasis `Map` mencakup
sebagian besar kasus:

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

Untuk menguji caching berbasis dekorator (`@Cacheable`), pengujian integrasi
dengan cache dalam memori lebih bersih daripada melakukan mock:

```typescript
const app = await Application.create({
  modules: [TitanCacheModule.forRoot({ maxSize: 100, defaultTtl: 60 })],
  providers: [/* [MyService, { useClass: MyService }] tuples */],
});
```

### titan-redis {#titan-redis}

Untuk pengujian unit, buat stub untuk permukaan kecil yang digunakan kode Anda:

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

Untuk pengujian integrasi yang menguji semantik Redis (Lua,
clustering), gunakan `ioredis-mock` atau jalankan Redis di Docker melalui
`pnpm test:up`.

### titan-lock {#titan-lock}

Pola yang paling umum: buat stub `withLock` untuk menjalankan callback
atau melewatinya.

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

Untuk pengujian dekorator `@WithDistributedLock`, injeksikan mock di bawah
`__lockService__`:

```typescript
const service = new MyScheduledTasks();
(service as any).__lockService__ = fakeLockUnlocked;
(service as any).loggerModule   = { logger: fakeLogger, child: () => fakeLogger };
await service.myJob();   // runs the body
```

### titan-database {#titan-database}

Pengujian sebaiknya menyentuh basis data **nyata** — meskipun hanya SQLite sementara —
karena sebagian besar bug berada di dalam SQL, bukan di kode di sekitarnya.

```typescript
TitanDatabaseModule.forRoot({
  connection: {
    dialect:    'sqlite',
    connection: ':memory:',
    migrationsPath: './migrations',
  },
})
```

Jalankan migrasi di `beforeAll`; reset di antara pengujian melalui berkas DB
baru atau pembersihan bergaya `TRUNCATE`.

Untuk pengujian unit layanan yang bergantung pada repositori, lakukan mock pada
repositori secara langsung:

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

`EventsService` bekerja dengan baik dalam pengujian menggunakan instans dalam proses
yang baru — tidak perlu mock:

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

Gunakan `events.waitFor(name, timeout)` untuk asersi yang deterministik:

```typescript
const promise = events.waitFor('user.created', 1000);
await service.create({ /* … */ });
const payload = await promise;
expect(payload.id).toBeDefined();
```

### titan-health {#titan-health}

Daftarkan indikator mock yang mengembalikan status yang dapat dikontrol:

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

Untuk pengujian, layanan metrik no-op biasanya sudah memadai:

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

Untuk pengujian yang melakukan asersi pada pemanggilan metrik:

```typescript
expect(fakeMetrics.recordTyped).toHaveBeenCalledWith(
  'counter', 'users_created_total', { source: 'web' }, 1,
);
```

### titan-notifications {#titan-notifications}

Gunakan saluran mock yang sudah diekspor oleh modul:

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

Teruskan instans saluran mock yang sama ke `NotificationsModule.forRoot` sehingga Anda
dapat melakukan asersi pada pengiriman yang tercatat dalam pengujian:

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

Atur `testing.useMockSpawner: true` untuk menukar spawner yang sebenarnya dengan
mock yang menjalankan kelas worker dalam proses yang sama:

```typescript
ProcessManagerModule.forRoot({
  isolation: 'worker',
  testing:   { useMockSpawner: true },
})
```

Spawner mock menjalankan kelas berdekorasi `@Process` di dalam proses sehingga
pengujian tidak menanggung biaya worker thread.

### titan-ratelimit {#titan-ratelimit}

Buat stub `consume` / `enforce` untuk pengujian unit:

```typescript
const fakeRate = {
  consume: vi.fn(async () => ({ allowed: true, remaining: 99, resetAt: Date.now() + 60_000 })),
  enforce: vi.fn(),
  getStatus: vi.fn(async () => ({ allowed: true, remaining: 99, resetAt: 0 })),
  reset:   vi.fn(),
};
```

Untuk pengujian integrasi dengan pembatasan yang sebenarnya, gunakan `storageType: 'memory'`
dan opsi jendela waktu kecil untuk menghindari menunggu:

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

Buat stub layanan untuk pengujian unit:

```typescript
const fakeDiscovery = {
  registerNode:        vi.fn(async () => {}),
  deregisterNode:      vi.fn(async () => {}),
  getActiveNodes:      vi.fn(async () => [{ nodeId: 'test-node', address: 'http://localhost' }]),
  findNodesByService:  vi.fn(async () => []),
  isNodeActive:        vi.fn(async () => true),
};
```

Untuk pengujian integrasi, arahkan ke Redis sementara (Docker compose
atau `ioredis-mock`).

### titan-scheduler {#titan-scheduler}

Biarkan `@Cron` tetap aktif pada kelas tugas (mengatur `{ disabled: true }` pada
`@Cron` akan melewati pendaftaran pekerjaan sama sekali) dan nonaktifkan timer otomatis di tingkat
modul dengan `SchedulerModule.forRoot({ enabled: false })`:

```typescript
@Cron(CronExpression.EVERY_HOUR)
async myJob() { /* … */ }
```

Dalam pengujian, picu pekerjaan yang terdaftar secara eksplisit melalui `triggerJob(name)`:

```typescript
await scheduler.triggerJob('TaskService.myJob');   // invoke without waiting for cron
```

Atau panggil metode dasarnya secara langsung — dekorator tidak
menghalangi pemanggilan langsung.

### titan-telemetry-relay {#titan-telemetry-relay}

Gunakan mode `'aggregator'` dengan `TelemetryAggregator` dalam memori
untuk asersi:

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

## Pola umum {#generic-patterns}

### Satu mock per pengujian, bukan berbagi {#one-mock-per-test-not-shared}

Sebuah `FakeCache` yang dibagikan antar pengujian akan saling melihat data satu sama lain. Gunakan
`beforeEach` untuk memberi setiap pengujian fake yang baru.

### `processHandlers: false` dan `disableGracefulShutdown: true` {#disablegracefulshutdown-true}

Pengujian integrasi mem-boot banyak instans `Application`. Atur
`processHandlers: false` agar aplikasi pengujian tidak mengikat handler
`SIGTERM`/`SIGINT`/`SIGHUP` dan fatal-error tingkat proses (yang jika tidak akan saling
menimpa), dan secara opsional atur `disableGracefulShutdown: true` untuk melewati
pengisian tugas shutdown bawaan Titan:

```typescript
const app = await Application.create({
  modules:                 [/* … */],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

### Pengujian lintas runtime {#cross-runtime-testing}

`@omnitron-dev/testing` mencakup kebutuhan lintas runtime (Node / Bun /
Deno). Jika modul Anda perlu dikirim ke ketiganya, jalankan berkas pengujian yang
sama terhadap setiap runtime melalui harness paket tersebut.

## Anti-pola {#anti-patterns}

- **Melakukan mock pada segalanya.** Pengujian di mana setiap dependensi di-mock menguji
  pengujiannya, bukan kodenya. Lakukan mock pada bagian yang lambat / eksternal / tidak andal;
  gunakan instans nyata untuk sisanya.
- **State fake yang dibagikan antar pengujian.** Gunakan `beforeEach` untuk mereset.
- **Redis / Postgres nyata per pengujian unit.** Jalankan sekali per test
  suite (`beforeAll`); reset di antara pengujian.
- **Menguji kerangka kerja.** "Apakah `@Inject` berfungsi?" adalah tugas
  kerangka kerja. Uji perilaku kode Anda melaluinya.

## Lihat juga {#see-also}

- [Pengujian / Ikhtisar](./overview.md) — piramida pengujian
- [Pengujian / Pengesampingan DI](./di-overrides.md) — mengganti penyedia
- [Pengujian / Integrasi](./integration.md) — `Application` nyata
  dengan fake selektif
