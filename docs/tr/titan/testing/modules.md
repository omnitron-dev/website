---
sidebar_position: 4
id: "tr/titan/testing/modules"
slug: "/tr/docs/titan/testing/modules"
title: "Modülleri test etme"
description: "Birim ve entegrasyon testlerinde her ekosistem modülünün nasıl mock'lanacağı."
locale: "tr"
canonicalId: "titan/testing/modules"
canonicalSha256: "e79be9c2d6a74279"
---

# Modülleri test etme {#testing-modules}

Çerçeve düzeyindeki sayfalar test piramidini ([Genel Bakış](./overview.md))
ve DI tabanlı mock'lamayı ([DI Geçersiz Kılmaları](./di-overrides.md)) ele alır. Bu sayfa
modül bazında ilerler: test edilen kodunuzun gerçek arka uç olmadan
çalışmasını sağlayan en küçük mock yapısını sunar.

Temel kural aynı kalır: birim testleri sınıfı mock bağımlılıklarla
örnekler; entegrasyon testleri ise ağır altyapının `Application.create`
üzerindeki `providers:` tuple dizisi aracılığıyla geçersiz kılındığı gerçek bir
`Application` başlatır (bkz.
[DI Geçersiz Kılmaları](./di-overrides.md) — `overrides:` seçeneği yoktur).

## Yerleşik modüller {#built-in-modules}

### ConfigModule {#configmodule}

Çoğu test yalnızca yapılandırma değerlerine ihtiyaç duyar. Gerçek yükleyiciyi atlayın;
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

Çerçeve tam olarak bu durum için `createNullLogger()` işlevini sunar:

```typescript
import { createNullLogger } from '@omnitron-dev/titan/module/logger';

const logger = createNullLogger();   // discards everything
```

Günlük çağrıları üzerinde doğrulama (assert) yapan testler için casus (spying) bir logger kullanın:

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

Gerçek imzalamayı atlamak için `JWTService`'i mock'layın:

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

Yukarıdaki sahte nesne, `@omnitron-dev/titan-auth` içindeki `IAuthContext`
türüne göre yazılmıştır: `{ userId, role, tenantId, isServiceRole,
claims }`, tümü zorunludur. İki tür daha vardır ve bunlar birbirinin yerine kullanılamaz:

| Tür | Nerede | Yapı |
| ---- | ----- | ----- |
| `IAuthContext` | `@omnitron-dev/titan-auth` | `role: string`, ayrıca `tenantId`, `isServiceRole`, `claims` — tümü zorunlu |
| `IAuthContext` | titan `netron/interfaces/core-types` | `roles?: string[]`, `permissions?`, `claims?` — tümü isteğe bağlı |
| `AuthContext`  | titan `netron/auth/types` | `roles: string[]`, `permissions: string[]`, `scopes?`, `token?` |

Bu örneğin daha önceki bir sürümünde `{ userId, roles: ['user'] }` yazılmıştı
— netron yapıları için doğruydu ancak içe aktardığı tür için yanlıştı. Bir
bağlam değişmezinin tür denetimi başarısız olursa, cast eklemeden önce
üçünden hangisine sahip olduğunuzu kontrol edin; uyumsuzluk çalışma zamanına bu cast üzerinden taşınır.
:::

`@RequireAuth` dekoratör testleri için bir mock ara yazılımı (middleware) sağlayın:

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

Önbelleğe bağımlı servisler için `Map` destekli bir sahte nesne çoğu
durumu kapsar:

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

Dekoratör tabanlı önbelleklemeyi (`@Cacheable`) test etmek için bellek içi önbellekli
bir entegrasyon testi, mock'lamaktan daha temizdir:

```typescript
const app = await Application.create({
  modules: [TitanCacheModule.forRoot({ maxSize: 100, defaultTtl: 60 })],
  providers: [/* your service */],
});
```

### titan-redis {#titan-redis}

Birim testleri için kodunuzun kullandığı küçük arayüzü stub'layın:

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

Redis semantiğini (Lua, kümeleme) çalıştıran entegrasyon testleri için
`ioredis-mock` kullanın veya `pnpm test:up` aracılığıyla Docker'da Redis başlatın.

### titan-lock {#titan-lock}

En yaygın kalıp: `withLock` işlevini geri çağrıyı çalıştıracak veya
atlayacak şekilde stub'lamak.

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

`@WithDistributedLock` dekoratör testleri için mock'u
`__lockService__` altında enjekte edin:

```typescript
const service = new MyScheduledTasks();
(service as any).__lockService__ = fakeLockUnlocked;
(service as any).loggerModule   = { getLogger: () => fakeLogger };
await service.myJob();   // runs the body
```

### titan-database {#titan-database}

Testler **gerçek** bir veritabanına — geçici bir SQLite bile olsa — bağlanmalıdır;
çünkü çoğu hata çevreleyen kodda değil SQL'in kendisinde bulunur.

```typescript
TitanDatabaseModule.forRoot({
  connection: {
    dialect:    'sqlite',
    connection: ':memory:',
    migrationsPath: './migrations',
  },
})
```

Migration'ları `beforeAll` içinde çalıştırın; testler arasında temiz bir DB
dosyası veya `TRUNCATE` tarzı temizlik ile sıfırlama yapın.

Bir repository'ye bağımlı servisi birim testine tabi tutmak için
repository'yi doğrudan mock'layın:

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

`EventsService`, testlerde süreç içi yeni bir örnekle sorunsuz
çalışır — mock gerekmez:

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

Deterministik doğrulamalar için `events.waitFor(name, timeout)` kullanın:

```typescript
const promise = events.waitFor('user.created', 1000);
await service.create({ /* … */ });
const payload = await promise;
expect(payload.id).toBeDefined();
```

### titan-health {#titan-health}

Kontrol edilebilir bir durum döndüren mock bir gösterge kaydedin:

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

Testler için işlem yapmayan (no-op) bir metrik servisi genellikle yeterlidir:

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
  'counter', 'users.created.total', { source: 'web' }, 1,
);
```

### titan-notifications {#titan-notifications}

Modülün halihazırda dışa aktardığı mock kanalları kullanın:

```typescript
import { MockEmailChannel, MockSMSChannel, MockPushChannel }
  from '@omnitron-dev/titan-notifications';

NotificationsModule.forRoot({
  channels: [new MockEmailChannel(), new MockSMSChannel(), new MockPushChannel()],
  enableInApp: false,
})
```

Mock kanallar her teslimatı kaydeder; böylece testlerde doğrulama yapabilirsiniz:

```typescript
const emailMock = new MockEmailChannel();
await notify.send({ userId, email }, { template: 'welcome', data: { name } });
expect(emailMock.deliveries).toHaveLength(1);
expect(emailMock.deliveries[0].to).toBe('ada@example.com');
```

### titan-pm {#titan-pm}

Gerçek spawner'ı, worker sınıflarını aynı süreçte çalıştıran bir
mock ile değiştirmek için `testing.useMockSpawner: true` ayarlayın:

```typescript
ProcessManagerModule.forRoot({
  isolation: 'worker',
  testing:   { useMockSpawner: true },
})
```

Mock spawner, `@Process` dekoratörlü sınıfları süreç içinde çalıştırır; böylece
testler worker-thread maliyetine katlanmaz.

### titan-ratelimit {#titan-ratelimit}

Birim testleri için `consume` / `enforce` yöntemlerini stub'layın:

```typescript
const fakeRate = {
  consume: vi.fn(async () => ({ allowed: true, remaining: 99, resetAt: Date.now() + 60_000 })),
  enforce: vi.fn(),
  getStatus: vi.fn(async () => ({ allowed: true, remaining: 99, resetAt: 0 })),
  reset:   vi.fn(),
};
```

Gerçek sınırlamalı entegrasyon testleri için `storageType: 'memory'`
ve beklemekten kaçınmak amacıyla küçük pencere seçeneğini kullanın:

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

Birim testleri için servisi stub'layın:

```typescript
const fakeDiscovery = {
  registerNode:        vi.fn(async () => {}),
  deregisterNode:      vi.fn(async () => {}),
  getActiveNodes:      vi.fn(async () => [{ nodeId: 'test-node', address: 'http://localhost' }]),
  findNodesByService:  vi.fn(async () => []),
  isNodeActive:        vi.fn(async () => true),
};
```

Entegrasyon testleri için geçici bir Redis'e (Docker compose
veya `ioredis-mock`) yönlendirin.

### titan-scheduler {#titan-scheduler}

Zamanlayıcı, otomatik başlatma olmadan kayıt yapabilmek için iş başına
`disabled: true` seçeneğini kabul eder:

```typescript
@Cron(CronExpression.EVERY_HOUR, { disabled: true })
async myJob() { /* … */ }
```

Testlerde kayıtlı işi manuel olarak çağırın:

```typescript
const job = scheduler.getJob('TaskService.myJob');
await job!.handler();   // invoke without waiting for cron
```

Veya temelindeki yöntemi doğrudan çağırın — dekoratör doğrudan
çağrıları engellemez.

### titan-telemetry-relay {#titan-telemetry-relay}

Doğrulamalar için bellek içi bir `TelemetryAggregator` ile
`'aggregator'` modunu kullanın:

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

## Genel kalıplar {#generic-patterns}

### Paylaşılan değil, test başına bir mock {#one-mock-per-test-not-shared}

Testler arasında paylaşılan bir `FakeCache`, birbirinin verilerini görecektir.
Her teste temiz bir sahte nesne vermek için `beforeEach` kullanın.

### `disableGracefulShutdown: true` {#disablegracefulshutdown-true}

Entegrasyon testleri çok sayıda `Application` örneği başlatır. Bu bayrak
olmadan her test SIGTERM işleyicileri kurar — birbirlerinin üzerine yazarlar.

```typescript
const app = await Application.create({
  modules: [/* … */],
  disableGracefulShutdown: true,
});
```

### Çapraz çalışma zamanı testleri {#cross-runtime-testing}

`@omnitron-dev/testing`, çapraz çalışma zamanı konularını (Node / Bun /
Deno) kapsar. Modülünüzün her üçüne de dağıtılması gerekiyorsa, aynı test
dosyasını paketin test koşucusu (harness) aracılığıyla her çalışma zamanına karşı çalıştırın.

## Anti-kalıplar {#anti-patterns}

- **Her şeyi mock'lamak.** Her bağımlılığın mock'landığı bir test,
  kodu değil testi test eder. Yavaş / harici / güvenilmez olanları mock'layın;
  geri kalanı için gerçek örnekleri kullanın.
- **Testler arasında paylaşılan sahte durum.** Sıfırlamak için `beforeEach` kullanın.
- **Birim testi başına gerçek Redis / Postgres.** Test paketi başına
  bir kez başlatın (`beforeAll`); testler arasında sıfırlayın.
- **Çerçeveyi test etmek.** "`@Inject` çalışıyor mu?" sorusu çerçevenin
  işidir. Kendi kodunuzun davranışını onun üzerinden test edin.

## Ayrıca bakınız {#see-also}

- [Testler / Genel Bakış](./overview.md) — test piramidi
- [Testler / DI Geçersiz Kılmaları](./di-overrides.md) — sağlayıcıları değiştirme
- [Testler / Entegrasyon](./integration.md) — seçici sahtelerle gerçek `Application`
