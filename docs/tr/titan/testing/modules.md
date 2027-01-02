---
sidebar_position: 4
id: "tr/titan/testing/modules"
slug: "/tr/docs/titan/testing/modules"
title: "Modülleri test etme"
description: "Birim ve entegrasyon testlerinde her ekosistem modülünün nasıl mock edileceği."
locale: "tr"
canonicalId: "titan/testing/modules"
canonicalSha256: "829fce8a1c9a9abf"
---

# Modülleri test etme {#testing-modules}

Framework düzeyindeki sayfalar test piramidini ([Genel Bakış](./overview.md))
ve DI tabanlı mocklamayı ([DI Geçersiz Kılmaları](./di-overrides.md)) ele alır. Bu sayfa ise
modül bazında ilerler: test edilen kodunuzun gerçek arka uç (backend) olmadan
çalışmasını sağlayan en küçük mock yapısı.

Temel kural aynı kalır: birim testleri sınıfı mock bağımlılıklarla
örnekler; entegrasyon testleri ise ağır altyapının bir test modülü,
`app.register(token, def, { override: true })` veya `createTestModule`
aracılığıyla değiştirildiği gerçek bir `Application` başlatır
(bkz. [DI Geçersiz Kılmaları](./di-overrides.md) — `Application.create({ providers })`
kök sağlayıcıları `{ override: true }` olmadan ekler ve bir modül tarafından
zaten kaydedilmiş token'larda `DuplicateRegistrationError` fırlatır).

## Yerleşik modüller {#built-in-modules}

### ConfigModule {#configmodule}

Çoğu test yalnızca yapılandırma değerlerini ister. Gerçek yükleyiciyi atlayın;
değerleri doğrudan sağlayın:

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

Gerçek bir `ConfigModule` ile yapılan entegrasyon testleri için
`'object'` kaynağını kullanın:

```typescript
ConfigModule.forRoot({
  sources: [{ type: 'object', data: { database: { url: 'postgres://test' } } }],
})
```

### LoggerModule {#loggermodule}

Framework tam olarak bu durum için `createNullLogger()` işlevini sunar:

```typescript
import { createNullLogger } from '@omnitron-dev/titan/module/logger';

const logger = createNullLogger();   // discards everything
```

Log çağrıları üzerinde doğrulama (assertion) yapan testler için casus (spying) bir logger kullanın:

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

## Resmi modüller {#official-modules}

### titan-auth {#titan-auth}

Gerçek imzalamayı atlamak için `JWTService`'i mock edin:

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

:::caution{title="Üç farklı auth bağlamı bu adları paylaşır"}

Yukarıdaki sahte nesne (fake), `@omnitron-dev/titan-auth` içindeki `IAuthContext`
türüne göre tiplendirilmiştir: `{ userId, role, tenantId, isServiceRole, claims }`,
tümü zorunludur. İki farklı tür daha mevcuttur ve birbirinin yerine kullanılamaz:

| Tür | Konum | Yapı |
| --- | ----- | ---- |
| `IAuthContext` | `@omnitron-dev/titan-auth` | `role: string`, ayrıca `tenantId`, `isServiceRole`, `claims` — tümü zorunlu |
| `IAuthContext` | titan `netron/interfaces/core-types` | `roles?: string[]`, `permissions?`, `claims?` — tümü isteğe bağlı |
| `AuthContext`  | titan `netron/auth/types` | `roles: string[]`, `permissions: string[]`, `scopes?`, `token?` |

Bu örneğin daha önceki bir sürümünde `{ userId, roles: ['user'] }` yazılmıştı
— netron yapıları için doğru, ancak içe aktarılan tür için yanlıştı. Bir bağlam
değişmezi (literal) tip denetiminden geçmiyorsa, tür dönüştürme (cast) eklemeden önce
üçünden hangisine sahip olduğunuzu kontrol edin; uyumsuzluğun çalışma zamanına
taşınmasının yolu cast kullanmaktır.
:::

`@RequireAuth` dekoratör testleri için bir mock ara yazılım (middleware) sağlayın:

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

Bir önbelleğe bağımlı olan servisler için, `Map` tabanlı bir sahte nesne (fake)
çoğu durumu kapsar:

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

Dekoratör tabanlı önbelleklemeyi (`@Cacheable`) test etmek için, bellek içi
bir önbellek ile yapılan entegrasyon testi mocklamaktan daha temizdir:

```typescript
const app = await Application.create({
  modules: [TitanCacheModule.forRoot({ maxSize: 100, defaultTtl: 60 })],
  providers: [/* [MyService, { useClass: MyService }] tuples */],
});
```

### titan-redis {#titan-redis}

Birim testleri için kodunuzun kullandığı küçük arayüzü stub edin:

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

Redis semantiğini (Lua, kümeleme / clustering) test eden entegrasyon
testleri için `ioredis-mock` kullanın veya `pnpm test:up` aracılığıyla
Docker içinde Redis başlatın.

### titan-lock {#titan-lock}

En yaygın kalıp: geri çağrıyı (callback) çalıştırması veya atlaması için
`withLock`'u stub etmek.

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

`@WithDistributedLock` dekoratör testleri için, mock nesneyi
`__lockService__` altında enjekte edin:

```typescript
const service = new MyScheduledTasks();
(service as any).__lockService__ = fakeLockUnlocked;
(service as any).loggerModule   = { logger: fakeLogger, child: () => fakeLogger };
await service.myJob();   // runs the body
```

### titan-database {#titan-database}

Testler **gerçek** bir veritabanına — geçici bir SQLite olsa bile — erişmelidir;
çünkü çoğu hata çevreleyen kodda değil, SQL sorgularında bulunur.

```typescript
TitanDatabaseModule.forRoot({
  connection: {
    dialect:    'sqlite',
    connection: ':memory:',
    migrationsPath: './migrations',
  },
})
```

Migration'ları `beforeAll` içinde çalıştırın; testler arasında temiz bir
veritabanı dosyası veya `TRUNCATE` tarzı temizleme ile sıfırlayın.

Bir repository'ye bağımlı olan bir servisi birim testine tabi tutmak için
repository'yi doğrudan mock edin:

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

`EventsService`, testlerde yeni bir süreç içi (in-process) örnekle sorunsuz
çalışır — mock gerekmez:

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

Belirleyici (deterministic) doğrulamalar için `events.waitFor(name, timeout)` kullanın:

```typescript
const promise = events.waitFor('user.created', 1000);
await service.create({ /* … */ });
const payload = await promise;
expect(payload.id).toBeDefined();
```

### titan-health {#titan-health}

Kontrol edilebilir bir durum döndüren bir mock gösterge (indicator) kaydedin:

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

Testler için genellikle işlem yapmayan (no-op) bir metrik servisi yeterlidir:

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

Metrik çağrılarını doğrulayan testler için:

```typescript
expect(fakeMetrics.recordTyped).toHaveBeenCalledWith(
  'counter', 'users_created_total', { source: 'web' }, 1,
);
```

### titan-notifications {#titan-notifications}

Modülün halihazırda dışa aktardığı mock kanalları kullanın:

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

Testlerde kaydedilen teslimatları doğrulayabilmek için aynı mock kanal
örneğini `NotificationsModule.forRoot` içine geçirin:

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

Gerçek başlatıcıyı (spawner) worker sınıflarını aynı süreçte çalıştıran bir
mock ile değiştirmek için `testing.useMockSpawner: true` ayarını yapın:

```typescript
ProcessManagerModule.forRoot({
  isolation: 'worker',
  testing:   { useMockSpawner: true },
})
```

Mock spawner, `@Process` ile dekore edilmiş sınıfları süreç içinde (in-process)
çalıştırır; böylece testler worker-thread maliyetini ödemez.

### titan-ratelimit {#titan-ratelimit}

Birim testleri için `consume` / `enforce` yöntemlerini stub edin:

```typescript
const fakeRate = {
  consume: vi.fn(async () => ({ allowed: true, remaining: 99, resetAt: Date.now() + 60_000 })),
  enforce: vi.fn(),
  getStatus: vi.fn(async () => ({ allowed: true, remaining: 99, resetAt: 0 })),
  reset:   vi.fn(),
};
```

Gerçek sınırlama ile yapılan entegrasyon testleri için `storageType: 'memory'`
ve beklemekten kaçınmak adına küçük pencere (small-window) seçeneğini kullanın:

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

Birim testleri için servisi stub edin:

```typescript
const fakeDiscovery = {
  registerNode:        vi.fn(async () => {}),
  deregisterNode:      vi.fn(async () => {}),
  getActiveNodes:      vi.fn(async () => [{ nodeId: 'test-node', address: 'http://localhost' }]),
  findNodesByService:  vi.fn(async () => []),
  isNodeActive:        vi.fn(async () => true),
};
```

Entegrasyon testleri için geçici bir Redis'e (Docker compose veya `ioredis-mock`) yönlendirin.

### titan-scheduler {#titan-scheduler}

Görev sınıfında `@Cron`'u etkin tutun (`@Cron` üzerinde `{ disabled: true }`
ayarlamak iş kaydını tamamen atlar) ve `SchedulerModule.forRoot({ enabled: false })`
ile modül düzeyinde otomatik zamanlayıcıları devre dışı bırakın:

```typescript
@Cron(CronExpression.EVERY_HOUR)
async myJob() { /* … */ }
```

Testlerde kayıtlı işi `triggerJob(name)` aracılığıyla açıkça tetikleyin:

```typescript
await scheduler.triggerJob('TaskService.myJob');   // invoke without waiting for cron
```

Veya altta yatan metodu doğrudan çağırın — dekoratör doğrudan
çağrıları engellemez.

### titan-telemetry-relay {#titan-telemetry-relay}

Doğrulamalar için bellek içi `TelemetryAggregator` ile `'aggregator'` modunu
kullanın:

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

## Genel kalıplar {#generic-patterns}

### Test başına bir mock, paylaşılan değil {#one-mock-per-test-not-shared}

Testler arasında paylaşılan bir `FakeCache`, birbirinin verilerini görecektir.
Her teste temiz bir sahte nesne (fake) vermek için `beforeEach` kullanın.

### `processHandlers: false` ve `disableGracefulShutdown: true` {#disablegracefulshutdown-true}

Entegrasyon testleri çok sayıda `Application` örneği başlatır. Test
uygulamalarının süreç genelindeki `SIGTERM`/`SIGINT`/`SIGHUP` ve ölümcül hata
işleyicilerini bağlamaması için (aksi halde birbirlerini ezerler)
`processHandlers: false` ayarını yapın ve isteğe bağlı olarak Titan'ın
varsayılan kapatma görevlerinin eklenmesini atlamak için `disableGracefulShutdown: true`
ayarını yapın:

```typescript
const app = await Application.create({
  modules:                 [/* … */],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

### Çapraz çalışma zamanı testleri {#cross-runtime-testing}

`@omnitron-dev/testing` çapraz çalışma zamanı (Node / Bun / Deno)
konularını kapsar. Modülünüzün her üçüne de dağıtılması gerekiyorsa,
paketin test donanımı (harness) aracılığıyla aynı test dosyasını her çalışma zamanına karşı çalıştırın.

## Anti-pattern'ler {#anti-patterns}

- **Her şeyi mocklamak.** Her bağımlılığın mocklandığı bir test, kodu değil
  testin kendisini test eder. Yavaş / harici / güvenilmez olanları mocklayın;
  geri kalanı için gerçek örnekler kullanın.
- **Testler arasında paylaşılan sahte durum.** Sıfırlamak için `beforeEach` kullanın.
- **Birim testi başına gerçek Redis / Postgres.** Test paketi başına bir kez
  (`beforeAll`) başlatın; testler arasında sıfırlayın.
- **Framework'ü test etmek.** "`@Inject` çalışıyor mu?" sorusu framework'ün
  işidir. Kendi kodunuzun davranışını bunun üzerinden test edin.

## Ayrıca bakınız {#see-also}

- [Test Etme / Genel Bakış](./overview.md) — test piramidi
- [Test Etme / DI Geçersiz Kılmaları](./di-overrides.md) — sağlayıcıları değiştirme
- [Test Etme / Entegrasyon](./integration.md) — seçici sahte nesnelerle (fakes) gerçek `Application`
