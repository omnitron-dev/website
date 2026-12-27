---
sidebar_position: 4
id: "pl/titan/testing/modules"
slug: "/pl/docs/titan/testing/modules"
title: "Testowanie modułów"
description: "Jak mockować poszczególne moduły ekosystemu w testach jednostkowych i integracyjnych."
locale: "pl"
canonicalId: "titan/testing/modules"
canonicalSha256: "e79be9c2d6a74279"
---

# Testowanie modułów {#testing-modules}

Strony dotyczące samego frameworka omawiają piramidę testów ([Przegląd](./overview.md))
oraz mockowanie oparte na DI ([Nadpisania DI](./di-overrides.md)). Ta strona
przechodzi przez poszczególne moduły: pokazuje najmniejszy mock, który pozwala
uruchomić testowany kod bez prawdziwego backendu.

Ogólna zasada pozostaje ta sama: testy jednostkowe tworzą instancję klasy
z mockowanymi zależnościami; testy integracyjne uruchamiają prawdziwą instancję `Application`
z ciężką infrastrukturą nadpisaną za pomocą tablicy krotek `providers:`
w `Application.create` (zobacz
[Nadpisania DI](./di-overrides.md) — nie ma opcji `overrides:`).

## Moduły wbudowane {#built-in-modules}

### ConfigModule {#configmodule}

Większość testów potrzebuje jedynie wartości konfiguracyjnych. Pomiń prawdziwy loader
i przekaż wartości bezpośrednio:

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

W testach integracyjnych z prawdziwym `ConfigModule` użyj źródła
`'object'`:

```typescript
ConfigModule.forRoot({
  sources: [{ type: 'object', data: { database: { url: 'postgres://test' } } }],
})
```

### LoggerModule {#loggermodule}

Framework dostarcza `createNullLogger()` dokładnie na potrzeby tego przypadku:

```typescript
import { createNullLogger } from '@omnitron-dev/titan/module/logger';

const logger = createNullLogger();   // discards everything
```

W testach weryfikujących wywołania logowania użyj szpiegującego loggera:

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

## Oficjalne moduły {#official-modules}

### titan-auth {#titan-auth}

Zmockuj `JWTService`, aby pominąć prawdziwe podpisywanie:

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

:::caution{title="Trzy różne konteksty uwierzytelniania współdzielą te nazwy"}

Powyższa atrapa jest typowana względem `IAuthContext` z
`@omnitron-dev/titan-auth`: `{ userId, role, tenantId, isServiceRole,
claims }`, przy czym wszystkie pola są wymagane. Istnieją jeszcze dwa inne typy, które nie są wymienne:

| Typ | Gdzie | Kształt |
| --- | ----- | ------- |
| `IAuthContext` | `@omnitron-dev/titan-auth` | `role: string`, plus `tenantId`, `isServiceRole`, `claims` — wszystkie wymagane |
| `IAuthContext` | titan `netron/interfaces/core-types` | `roles?: string[]`, `permissions?`, `claims?` — wszystkie opcjonalne |
| `AuthContext`  | titan `netron/auth/types` | `roles: string[]`, `permissions: string[]`, `scopes?`, `token?` |

Wcześniejsza wersja tego przykładu zawierała zapis `{ userId, roles: ['user'] }`
— poprawny dla typów netron, ale błędny dla typu zaimportowanego w przykładzie. Jeśli
literał kontekstu nie przechodzi sprawdzania typów, sprawdź przed dodaniem rzutowania,
z którym z trzech typów masz do czynienia; to właśnie przez rzutowanie niezgodność przedostaje się do czasu wykonania.
:::

Na potrzeby testów dekoratora `@RequireAuth` dostarcz mock middleware'u:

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

W przypadku serwisów zależnych od pamięci podręcznej większość przypadków pokrywa
atrapa oparta na `Map`:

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

Do testowania buforowania sterowanego dekoratorami (`@Cacheable`) test integracyjny
z pamięcią podręczną w pamięci jest czystszy niż mockowanie:

```typescript
const app = await Application.create({
  modules: [TitanCacheModule.forRoot({ maxSize: 100, defaultTtl: 60 })],
  providers: [/* your service */],
});
```

### titan-redis {#titan-redis}

W testach jednostkowych zastąp stubem ten niewielki wycinek API, z którego korzysta Twój kod:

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

W testach integracyjnych, które sprawdzają semantykę Redisa (Lua,
klastrowanie), użyj `ioredis-mock` albo uruchom Redisa w Dockerze przez
`pnpm test:up`.

### titan-lock {#titan-lock}

Najczęstszy wzorzec: zastąp `withLock` stubem, który albo uruchamia callback,
albo go pomija.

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

W testach dekoratora `@WithDistributedLock` wstrzyknij mocka pod nazwą
`__lockService__`:

```typescript
const service = new MyScheduledTasks();
(service as any).__lockService__ = fakeLockUnlocked;
(service as any).loggerModule   = { getLogger: () => fakeLogger };
await service.myJob();   // runs the body
```

### titan-database {#titan-database}

Testy powinny trafiać do **prawdziwej** bazy danych — nawet ulotnej bazy SQLite —
ponieważ większość błędów kryje się w zapytaniach SQL, a nie w kodzie wokół nich.

```typescript
TitanDatabaseModule.forRoot({
  connection: {
    dialect:    'sqlite',
    connection: ':memory:',
    migrationsPath: './migrations',
  },
})
```

Uruchamiaj migracje w `beforeAll`; między testami resetuj stan za pomocą świeżego pliku
bazy danych lub czyszczenia w stylu `TRUNCATE`.

Do testowania jednostkowego serwisu zależnego od repozytorium zmockuj
samo repozytorium bezpośrednio:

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

`EventsService` działa w testach bez problemu ze świeżą instancją wewnątrz procesu —
mock nie jest potrzebny:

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

Użyj `events.waitFor(name, timeout)`, aby uzyskać deterministyczne asercje:

```typescript
const promise = events.waitFor('user.created', 1000);
await service.create({ /* … */ });
const payload = await promise;
expect(payload.id).toBeDefined();
```

### titan-health {#titan-health}

Zarejestruj mockowy wskaźnik, który zwraca kontrolowany status:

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

W testach zazwyczaj wystarcza serwis metryk typu no-op:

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

W testach weryfikujących wywołania metryk:

```typescript
expect(fakeMetrics.recordTyped).toHaveBeenCalledWith(
  'counter', 'users.created.total', { source: 'web' }, 1,
);
```

### titan-notifications {#titan-notifications}

Użyj mockowych kanałów, które moduł już eksportuje:

```typescript
import { MockEmailChannel, MockSMSChannel, MockPushChannel }
  from '@omnitron-dev/titan-notifications';

NotificationsModule.forRoot({
  channels: [new MockEmailChannel(), new MockSMSChannel(), new MockPushChannel()],
  enableInApp: false,
})
```

Mockowe kanały rejestrują każde dostarczenie, dzięki czemu możesz wykonywać na nich asercje w testach:

```typescript
const emailMock = new MockEmailChannel();
await notify.send({ userId, email }, { template: 'welcome', data: { name } });
expect(emailMock.deliveries).toHaveLength(1);
expect(emailMock.deliveries[0].to).toBe('ada@example.com');
```

### titan-pm {#titan-pm}

Ustaw `testing.useMockSpawner: true`, aby zamienić prawdziwy spawner na
mocka uruchamiającego klasy workerów w tym samym procesie:

```typescript
ProcessManagerModule.forRoot({
  isolation: 'worker',
  testing:   { useMockSpawner: true },
})
```

Mockowy spawner uruchamia klasy oznaczone dekoratorem `@Process` w tym samym procesie,
dzięki czemu testy nie ponoszą kosztu wątków roboczych.

### titan-ratelimit {#titan-ratelimit}

Zastąp `consume` / `enforce` stubem w testach jednostkowych:

```typescript
const fakeRate = {
  consume: vi.fn(async () => ({ allowed: true, remaining: 99, resetAt: Date.now() + 60_000 })),
  enforce: vi.fn(),
  getStatus: vi.fn(async () => ({ allowed: true, remaining: 99, resetAt: 0 })),
  reset:   vi.fn(),
};
```

W testach integracyjnych z rzeczywistym ograniczaniem użyj `storageType: 'memory'`
oraz opcji krótkiego okna, aby uniknąć czekania:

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

Zastąp serwis stubem w testach jednostkowych:

```typescript
const fakeDiscovery = {
  registerNode:        vi.fn(async () => {}),
  deregisterNode:      vi.fn(async () => {}),
  getActiveNodes:      vi.fn(async () => [{ nodeId: 'test-node', address: 'http://localhost' }]),
  findNodesByService:  vi.fn(async () => []),
  isNodeActive:        vi.fn(async () => true),
};
```

W testach integracyjnych wskaż ulotną instancję Redisa (Docker Compose
lub `ioredis-mock`).

### titan-scheduler {#titan-scheduler}

Harmonogram akceptuje opcję `disabled: true` dla pojedynczego zadania, aby zarejestrować je
bez automatycznego uruchamiania:

```typescript
@Cron(CronExpression.EVERY_HOUR, { disabled: true })
async myJob() { /* … */ }
```

W testach wywołaj ręcznie zarejestrowane zadanie:

```typescript
const job = scheduler.getJob('TaskService.myJob');
await job!.handler();   // invoke without waiting for cron
```

Możesz też wywołać bezpośrednio metodę źródłową — dekorator nie blokuje
bezpośrednich wywołań.

### titan-telemetry-relay {#titan-telemetry-relay}

Użyj trybu `'aggregator'` z działającym w pamięci `TelemetryAggregator`
na potrzeby asercji:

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

## Wzorce ogólne {#generic-patterns}

### Jeden mock na test, bez współdzielenia {#one-mock-per-test-not-shared}

`FakeCache` współdzielona między testami będzie widzieć dane z innych testów. Użyj
`beforeEach`, aby każdy test otrzymywał świeżą atrapę.

### `disableGracefulShutdown: true` {#disablegracefulshutdown-true}

Testy integracyjne uruchamiają wiele instancji `Application`. Bez tej
flagi każdy test instaluje handlery SIGTERM — i zaczynają one na siebie
nachodzić.

```typescript
const app = await Application.create({
  modules: [/* … */],
  disableGracefulShutdown: true,
});
```

### Testowanie między środowiskami uruchomieniowymi {#cross-runtime-testing}

`@omnitron-dev/testing` obsługuje kwestie związane z pracą w wielu środowiskach uruchomieniowych (Node / Bun /
Deno). Jeśli Twój moduł ma być dostarczany dla wszystkich trzech, uruchom ten sam plik
testowy w każdym środowisku uruchomieniowym za pomocą harnessa z tego pakietu.

## Antywzorce {#anti-patterns}

- **Mockowanie wszystkiego.** Test, w którym każda zależność jest zmockowana,
  testuje sam test, a nie kod. Mockuj to, co wolne, zewnętrzne lub zawodne;
  dla reszty używaj prawdziwych instancji.
- **Współdzielony stan atrap między testami.** Użyj `beforeEach`, aby go resetować.
- **Prawdziwy Redis / Postgres na każdy test jednostkowy.** Uruchamiaj raz na zestaw
  testów (`beforeAll`); resetuj stan między testami.
- **Testowanie frameworka.** Sprawdzenie, czy `@Inject` działa, to zadanie
  samego frameworka. Testuj zachowanie własnego kodu korzystającego z niego.

## Zobacz także {#see-also}

- [Testowanie / Przegląd](./overview.md) — piramida testów
- [Testowanie / Nadpisania DI](./di-overrides.md) — podmienianie providerów
- [Testowanie / Integracja](./integration.md) — prawdziwe `Application`
  z wybiórczymi atrapami
