---
sidebar_position: 4
id: "pl/titan/testing/modules"
slug: "/pl/docs/titan/testing/modules"
title: "Testowanie modułów"
description: "Jak mockować poszczególne moduły ekosystemu w testach jednostkowych i integracyjnych."
locale: "pl"
canonicalId: "titan/testing/modules"
canonicalSha256: "88745bd128c4eec4"
---

# Testowanie modułów {#testing-modules}

Strony na poziomie frameworka opisują piramidę testów ([Przegląd](./overview.md))
oraz mockowanie oparte na DI ([Nadpisywanie DI](./di-overrides.md)). Na tej
stronie omawiamy każdy moduł z osobna: najmniejszy mock, który pozwala
testowanemu kodowi działać bez prawdziwego backendu.

Ogólna zasada pozostaje bez zmian: testy jednostkowe tworzą instancję
klasy z zamockowanymi zależnościami; testy integracyjne uruchamiają
prawdziwą instancję `Application`, w której ciężka infrastruktura jest
zastępowana przez moduł testowy, `app.register(token, def, { override: true })`
lub `createTestModule` (zobacz [Nadpisywanie DI](./di-overrides.md) —
`Application.create({ providers })` dodaje głównych providerów bez
`{ override: true }` i rzuca `DuplicateRegistrationError` dla tokenów
już zarejestrowanych przez moduł).

## Wbudowane moduły {#built-in-modules}

### ConfigModule {#configmodule}

Większość testów potrzebuje wyłącznie wartości konfiguracyjnych. Pomiń
prawdziwy loader i przekaż wartości bezpośrednio:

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

Framework dostarcza `createNullLogger()` dokładnie do tego celu:

```typescript
import { createNullLogger } from '@omnitron-dev/titan/module/logger';

const logger = createNullLogger();   // discards everything
```

W testach weryfikujących wywołania logowania użyj loggera szpiegującego:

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

Zamockuj `JWTService`, aby pominąć prawdziwe podpisywanie:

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

Powyższa atrapa jest otypowana zgodnie z `IAuthContext` z
`@omnitron-dev/titan-auth`: `{ userId, role, tenantId, isServiceRole,
claims }`, gdzie wszystkie pola są wymagane. Istnieją dwa inne typy,
które nie są wymienne:

| Typ | Gdzie | Kształt |
| ---- | ----- | ----- |
| `IAuthContext` | `@omnitron-dev/titan-auth` | `role: string` oraz `tenantId`, `isServiceRole`, `claims` — wszystkie wymagane |
| `IAuthContext` | titan `netron/interfaces/core-types` | `roles?: string[]`, `permissions?`, `claims?` — wszystkie opcjonalne |
| `AuthContext`  | titan `netron/auth/types` | `roles: string[]`, `permissions: string[]`, `scopes?`, `token?` |

Wcześniejsza wersja tego przykładu zawierała zapis `{ userId, roles: ['user'] }`
— poprawny dla typów z netron, ale błędny dla typu faktycznie
zaimportowanego. Jeśli literał kontekstu nie przechodzi sprawdzania typów,
sprawdź, z którym z tych trzech typów masz do czynienia, zanim dodasz
rzutowanie; to właśnie rzutowanie sprawia, że niezgodność ujawnia się
dopiero w czasie wykonania.
:::

W testach dekoratora `@RequireAuth` dostarcz zamockowane middleware:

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

W przypadku serwisów zależnych od pamięci podręcznej atrapa oparta na
`Map` pokrywa większość przypadków:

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

Do testowania cachowania opartego na dekoratorach (`@Cacheable`) test
integracyjny z pamięcią podręczną w pamięci jest czystszy niż mockowanie:

```typescript
const app = await Application.create({
  modules: [TitanCacheModule.forRoot({ maxSize: 100, defaultTtl: 60 })],
  providers: [/* your service */],
});
```

### titan-redis {#titan-redis}

W testach jednostkowych zastąp stubem jedynie ten niewielki wycinek API,
z którego korzysta Twój kod:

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

W testach integracyjnych sprawdzających semantykę Redisa (Lua,
klastrowanie) użyj `ioredis-mock` lub uruchom Redisa w Dockerze za pomocą
`pnpm test:up`.

### titan-lock {#titan-lock}

Najczęstszy wzorzec: zastąp `withLock` stubem, który uruchamia callback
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

W testach dekoratora `@WithDistributedLock` wstrzyknij mock pod nazwą
`__lockService__`:

```typescript
const service = new MyScheduledTasks();
(service as any).__lockService__ = fakeLockUnlocked;
(service as any).loggerModule   = { logger: fakeLogger, child: () => fakeLogger };
await service.myJob();   // runs the body
```

### titan-database {#titan-database}

Testy powinny łączyć się z **prawdziwą** bazą danych — nawet tymczasową
bazą SQLite — ponieważ większość błędów kryje się w samym SQL, a nie
w kodzie wokół niego.

```typescript
TitanDatabaseModule.forRoot({
  connection: {
    dialect:    'sqlite',
    connection: ':memory:',
    migrationsPath: './migrations',
  },
})
```

Uruchamiaj migracje w `beforeAll`; między testami resetuj stan za pomocą
świeżego pliku bazy danych lub czyszczenia w stylu `TRUNCATE`.

Do testów jednostkowych serwisu zależnego od repozytorium zamockuj
bezpośrednio samo repozytorium:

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

`EventsService` świetnie działa w testach ze świeżą instancją w tym samym
procesie — mock nie jest potrzebny:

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

Użyj `events.waitFor(name, timeout)` do deterministycznych asercji:

```typescript
const promise = events.waitFor('user.created', 1000);
await service.create({ /* … */ });
const payload = await promise;
expect(payload.id).toBeDefined();
```

### titan-health {#titan-health}

Zarejestruj zamockowany wskaźnik, który zwraca kontrolowany status:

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

W testach zwykle wystarcza serwis metryk typu no-op:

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

Użyj mocków kanałów, które moduł już eksportuje:

```typescript
import { MockEmailChannel, MockSMSChannel, MockPushChannel }
  from '@omnitron-dev/titan-notifications';

NotificationsModule.forRoot({
  channels: [new MockEmailChannel(), new MockSMSChannel(), new MockPushChannel()],
  enableInApp: false,
})
```

Zamockowane kanały rejestrują każde dostarczenie, dzięki czemu możesz
je weryfikować w testach:

```typescript
const emailMock = new MockEmailChannel();
await notify.send({ userId, email }, { template: 'welcome', data: { name } });
expect(emailMock.deliveries).toHaveLength(1);
expect(emailMock.deliveries[0].to).toBe('ada@example.com');
```

### titan-pm {#titan-pm}

Ustaw `testing.useMockSpawner: true`, aby podmienić prawdziwy spawner na
mock uruchamiający klasy workerów w tym samym procesie:

```typescript
ProcessManagerModule.forRoot({
  isolation: 'worker',
  testing:   { useMockSpawner: true },
})
```

Mock spawnera uruchamia klasy oznaczone dekoratorem `@Process` w tym
samym procesie, dzięki czemu testy nie ponoszą kosztu wątków roboczych.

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

W testach integracyjnych z prawdziwym ograniczaniem częstotliwości użyj
`storageType: 'memory'` oraz opcji krótkiego okna, aby uniknąć czekania:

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

W testach integracyjnych wskaż tymczasowego Redisa (Docker Compose
lub `ioredis-mock`).

### titan-scheduler {#titan-scheduler}

Harmonogram przyjmuje opcję `disabled: true` dla pojedynczego zadania,
aby zarejestrować je bez automatycznego uruchamiania:

```typescript
@Cron(CronExpression.EVERY_HOUR, { disabled: true })
async myJob() { /* … */ }
```

W testach wywołuj zarejestrowane zadanie ręcznie:

```typescript
const job = scheduler.getJob('TaskService.myJob');
await job!.handler();   // invoke without waiting for cron
```

Lub wywołaj bezpośrednio metodę bazową — dekorator nie blokuje
bezpośrednich wywołań.

### titan-telemetry-relay {#titan-telemetry-relay}

Użyj trybu `'aggregator'` z `TelemetryAggregator` w pamięci do
wykonywania asercji:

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

## Ogólne wzorce {#generic-patterns}

### Jeden mock na test, bez współdzielenia {#one-mock-per-test-not-shared}

`FakeCache` współdzielony między testami będzie widział dane z innych
testów. Użyj `beforeEach`, aby każdy test otrzymywał świeżą atrapę.

### `processHandlers: false` i `disableGracefulShutdown: true` {#disablegracefulshutdown-true}

Testy integracyjne uruchamiają wiele instancji `Application`. Ustaw
`processHandlers: false`, aby aplikacje testowe nie rejestrowały
globalnych dla procesu handlerów `SIGTERM`/`SIGINT`/`SIGHUP` oraz błędów
krytycznych (które w przeciwnym razie nadpisywałyby się nawzajem),
a opcjonalnie ustaw `disableGracefulShutdown: true`, aby pominąć
dodawanie domyślnych zadań zamykania Titan:

```typescript
const app = await Application.create({
  modules:                 [/* … */],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

### Testowanie wielośrodowiskowe {#cross-runtime-testing}

`@omnitron-dev/testing` obsługuje kwestie międzyśrodowiskowe (Node / Bun /
Deno). Jeśli Twój moduł musi działać we wszystkich trzech środowiskach,
uruchom ten sam plik testowy w każdym z nich za pomocą harnessa z tego
pakietu.

## Antywzorce {#anti-patterns}

- **Mockowanie wszystkiego.** Test, w którym każda zależność jest
  zamockowana, testuje sam test, a nie kod. Mockuj to, co wolne,
  zewnętrzne lub zawodne; dla reszty używaj prawdziwych instancji.
- **Współdzielony stan atrap między testami.** Używaj `beforeEach` do
  resetowania stanu.
- **Prawdziwy Redis / Postgres dla każdego testu jednostkowego.**
  Uruchamiaj raz na zestaw testów (`beforeAll`), a między testami
  resetuj stan.
- **Testowanie frameworka.** Sprawdzenie, czy `@Inject` działa, to
  zadanie frameworka. Testuj za jego pomocą zachowanie własnego kodu.

## Zobacz też {#see-also}

- [Testowanie / Przegląd](./overview.md) — piramida testów
- [Testowanie / Nadpisywanie DI](./di-overrides.md) — zastępowanie providerów
- [Testowanie / Integracja](./integration.md) — prawdziwa instancja
  `Application` z wybranymi atrapami
