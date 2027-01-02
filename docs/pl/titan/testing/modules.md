---
sidebar_position: 4
id: "pl/titan/testing/modules"
slug: "/pl/docs/titan/testing/modules"
title: "Testowanie modułów"
description: "Jak mockować poszczególne moduły ekosystemu w testach jednostkowych i integracyjnych."
locale: "pl"
canonicalId: "titan/testing/modules"
canonicalSha256: "829fce8a1c9a9abf"
---

# Testowanie modułów {#testing-modules}

Strony na poziomie frameworka omawiają piramidę testów ([Przegląd](./overview.md))
oraz mockowanie oparte na DI ([Nadpisania DI](./di-overrides.md)). Na tej stronie
przechodzimy moduł po module: najmniejszy mock, który pozwala uruchomić testowany kod
bez prawdziwego backendu.

Ogólna zasada pozostaje niezmienna: testy jednostkowe tworzą instancję klasy
z zamockowanymi zależnościami; testy integracyjne uruchamiają prawdziwą instancję `Application`
z ciężką infrastrukturą zastąpioną przez moduł testowy,
`app.register(token, def, { override: true })` lub `createTestModule`
(zob. [Nadpisania DI](./di-overrides.md) — `Application.create({ providers })`
dodaje providerów głównych bez `{ override: true }` i rzuca
`DuplicateRegistrationError` dla tokenów już zarejestrowanych przez moduł).

## Moduły wbudowane {#built-in-modules}

### ConfigModule {#configmodule}

Większość testów potrzebuje wyłącznie wartości konfiguracyjnych. Pomiń prawdziwy loader; podaj
wartości bezpośrednio:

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

Zamockuj `JWTService`, aby ominąć prawdziwe podpisywanie:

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

Powyższy fake jest typowany względem `IAuthContext` z
`@omnitron-dev/titan-auth`: `{ userId, role, tenantId, isServiceRole,
claims }`, wszystkie pola wymagane. Istnieją dwa inne typy, które nie są zamienne:

| Typ | Gdzie | Kształt |
| ---- | ----- | ----- |
| `IAuthContext` | `@omnitron-dev/titan-auth` | `role: string`, plus `tenantId`, `isServiceRole`, `claims` — wszystkie wymagane |
| `IAuthContext` | titan `netron/interfaces/core-types` | `roles?: string[]`, `permissions?`, `claims?` — wszystkie opcjonalne |
| `AuthContext`  | titan `netron/auth/types` | `roles: string[]`, `permissions: string[]`, `scopes?`, `token?` |

Wcześniejsza wersja tego przykładu zawierała zapis `{ userId, roles: ['user'] }`
— poprawny dla kształtów netron, błędny dla typu zaimportowanego w przykładzie. Jeśli literał
kontekstu nie przechodzi sprawdzania typów, sprawdź, z którym z trzech typów masz do czynienia,
zanim dodasz rzutowanie; to właśnie rzutowanie sprawia, że niezgodność trafia do czasu wykonania.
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

Dla serwisów zależnych od pamięci podręcznej fake oparty na `Map` pokrywa
większość przypadków:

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

Do testowania buforowania opartego na dekoratorach (`@Cacheable`) test integracyjny
z pamięcią podręczną w pamięci operacyjnej jest czystszy niż mockowanie:

```typescript
const app = await Application.create({
  modules: [TitanCacheModule.forRoot({ maxSize: 100, defaultTtl: 60 })],
  providers: [/* [MyService, { useClass: MyService }] tuples */],
});
```

### titan-redis {#titan-redis}

W testach jednostkowych zamockuj wąski interfejs używany przez Twój kod:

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
klastrowanie) użyj `ioredis-mock` lub uruchom Redisa w Dockerze przez
`pnpm test:up`.

### titan-lock {#titan-lock}

Najczęstszy wzorzec: zamockuj `withLock`, aby wykonać wywołanie zwrotne
albo je pominąć.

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
(service as any).loggerModule   = { logger: fakeLogger, child: () => fakeLogger };
await service.myJob();   // runs the body
```

### titan-database {#titan-database}

Testy powinny uderzać w **prawdziwą** bazę danych — nawet tymczasowy SQLite —
ponieważ większość błędów tkwi w SQL, a nie w otaczającym go kodzie.

```typescript
TitanDatabaseModule.forRoot({
  connection: {
    dialect:    'sqlite',
    connection: ':memory:',
    migrationsPath: './migrations',
  },
})
```

Uruchamiaj migracje w `beforeAll`; resetuj stan między testami przez świeży plik DB
lub czyszczenie w stylu `TRUNCATE`.

Aby przetestować jednostkowo serwis zależny od repozytorium, zamockuj
repozytorium bezpośrednio:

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

`EventsService` działa w testach bez zarzutu ze świeżą instancją
w ramach tego samego procesu — mock nie jest potrzebny:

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

Użyj `events.waitFor(name, timeout)`, aby uzyskać deterministyczne asercje:

```typescript
const promise = events.waitFor('user.created', 1000);
await service.create({ /* … */ });
const payload = await promise;
expect(payload.id).toBeDefined();
```

### titan-health {#titan-health}

Zarejestruj zamockowany wskaźnik zwracający kontrolowany status:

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
  'counter', 'users_created_total', { source: 'web' }, 1,
);
```

### titan-notifications {#titan-notifications}

Użyj zamockowanych kanałów, które moduł już eksportuje:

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

Przekaż tę samą instancję zamockowanego kanału do `NotificationsModule.forRoot`, aby móc
wykonywać asercje na zarejestrowanych dostarczeniach w testach:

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

Ustaw `testing.useMockSpawner: true`, aby zamienić prawdziwy spawner na
mocka uruchamiającego klasy workerów w tym samym procesie:

```typescript
ProcessManagerModule.forRoot({
  isolation: 'worker',
  testing:   { useMockSpawner: true },
})
```

Zamockowany spawner uruchamia klasy oznaczone `@Process` w tym samym procesie, dzięki czemu
testy nie ponoszą kosztu wątków roboczych.

### titan-ratelimit {#titan-ratelimit}

Zamockuj `consume` / `enforce` w testach jednostkowych:

```typescript
const fakeRate = {
  consume: vi.fn(async () => ({ allowed: true, remaining: 99, resetAt: Date.now() + 60_000 })),
  enforce: vi.fn(),
  getStatus: vi.fn(async () => ({ allowed: true, remaining: 99, resetAt: 0 })),
  reset:   vi.fn(),
};
```

W testach integracyjnych z prawdziwym ograniczaniem częstotliwości użyj `storageType: 'memory'`
oraz opcji małego okna czasowego, aby uniknąć czekania:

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

Zamockuj serwis w testach jednostkowych:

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

Pozostaw `@Cron` włączony w klasie zadania (ustawienie `{ disabled: true }` w
`@Cron` całkowicie pomija rejestrację zadania) i wyłącz automatyczne timery na poziomie
modułu za pomocą `SchedulerModule.forRoot({ enabled: false })`:

```typescript
@Cron(CronExpression.EVERY_HOUR)
async myJob() { /* … */ }
```

W testach wyzwalaj zarejestrowane zadanie jawnie przez `triggerJob(name)`:

```typescript
await scheduler.triggerJob('TaskService.myJob');   // invoke without waiting for cron
```

Możesz też wywołać bazową metodę bezpośrednio — dekorator nie
blokuje bezpośrednich wywołań.

### titan-telemetry-relay {#titan-telemetry-relay}

Użyj trybu `'aggregator'` z `TelemetryAggregator` w pamięci
na potrzeby asercji:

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

## Wzorce ogólne {#generic-patterns}

### Jeden mock na test, bez współdzielenia {#one-mock-per-test-not-shared}

`FakeCache` współdzielony między testami będzie widział dane z innych testów. Użyj
`beforeEach`, aby zapewnić każdemu testowi świeżego fake'a.

### `processHandlers: false` oraz `disableGracefulShutdown: true` {#disablegracefulshutdown-true}

Testy integracyjne uruchamiają wiele instancji `Application`. Ustaw
`processHandlers: false`, aby aplikacje testowe nie podpinały globalnych dla procesu
handlerów `SIGTERM`/`SIGINT`/`SIGHUP` oraz błędów krytycznych (które w przeciwnym razie
nadpisują się nawzajem), i opcjonalnie ustaw `disableGracefulShutdown: true`, aby pominąć
rejestrowanie domyślnych zadań zamykania Titan:

```typescript
const app = await Application.create({
  modules:                 [/* … */],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

### Testowanie między środowiskami uruchomieniowymi {#cross-runtime-testing}

`@omnitron-dev/testing` obejmuje kwestie wielośrodowiskowe (Node / Bun /
Deno). Jeśli Twój moduł musi działać we wszystkich trzech, uruchom ten sam plik testowy
w każdym środowisku uruchomieniowym za pomocą harnessa z tego pakietu.

## Antywzorce {#anti-patterns}

- **Mockowanie wszystkiego.** Test, w którym każda zależność jest zamockowana, testuje
  sam test, a nie kod. Mockuj to, co wolne, zewnętrzne lub zawodne;
  dla reszty używaj prawdziwych instancji.
- **Współdzielony stan fake'a między testami.** Użyj `beforeEach` do resetowania.
- **Prawdziwy Redis / Postgres dla każdego testu jednostkowego.** Uruchom raz na cały zestaw
  testów (`beforeAll`); resetuj stan między testami.
- **Testowanie frameworka.** Sprawdzenie „Czy `@Inject` działa?” to zadanie
  frameworka. Testuj zachowanie własnego kodu, który z niego korzysta.

## Zobacz także {#see-also}

- [Testowanie / Przegląd](./overview.md) — piramida testów
- [Testowanie / Nadpisania DI](./di-overrides.md) — zastępowanie providerów
- [Testowanie / Testy integracyjne](./integration.md) — prawdziwa `Application`
  z wybranymi fake'ami
