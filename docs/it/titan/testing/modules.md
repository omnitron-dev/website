---
sidebar_position: 4
id: "it/titan/testing/modules"
slug: "/it/docs/titan/testing/modules"
title: "Testing dei moduli"
description: "Come simulare ciascun modulo dell'ecosistema nei test unitari e di integrazione."
locale: "it"
canonicalId: "titan/testing/modules"
canonicalSha256: "e79be9c2d6a74279"
---

# Testing dei moduli {#testing-modules}

Le pagine dedicate al framework trattano la piramide dei test ([Panoramica](./overview.md))
e il mocking guidato dalla DI ([Override DI](./di-overrides.md)). Questa pagina
entra nel dettaglio dei singoli moduli: il mock minimo necessario per eseguire il codice sotto test
senza il backend reale.

La regola pratica resta la stessa: i test unitari istanziano la classe
con dipendenze mock; i test di integrazione avviano una vera `Application`
sovrascrivendo l'infrastruttura pesante tramite l'array di tuple `providers:`
in `Application.create` (vedi
[Override DI](./di-overrides.md) — non esiste alcuna opzione `overrides:`).

## Moduli integrati {#built-in-modules}

### ConfigModule {#configmodule}

La maggior parte dei test richiede solo i valori di configurazione. Salta il loader reale e fornisci
direttamente i valori:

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

Per i test di integrazione con un `ConfigModule` reale, utilizza la
sorgente `'object'`:

```typescript
ConfigModule.forRoot({
  sources: [{ type: 'object', data: { database: { url: 'postgres://test' } } }],
})
```

### LoggerModule {#loggermodule}

Il framework mette a disposizione `createNullLogger()` proprio per questo caso:

```typescript
import { createNullLogger } from '@omnitron-dev/titan/module/logger';

const logger = createNullLogger();   // discards everything
```

Per i test che verificano le chiamate ai log, usa un logger con spy:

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

## Moduli ufficiali {#official-modules}

### titan-auth {#titan-auth}

Esegui il mock di `JWTService` per aggirare la firma reale:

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

:::caution{title="Tre diversi contesti di autenticazione condividono questi nomi"}

Il fake sopra è tipizzato rispetto a `IAuthContext` di
`@omnitron-dev/titan-auth`: `{ userId, role, tenantId, isServiceRole,
claims }`, tutti obbligatori. Ne esistono altri due che non sono intercambiabili:

| Tipo | Dove | Struttura |
| ---- | ----- | ----- |
| `IAuthContext` | `@omnitron-dev/titan-auth` | `role: string`, più `tenantId`, `isServiceRole`, `claims` — tutti obbligatori |
| `IAuthContext` | titan `netron/interfaces/core-types` | `roles?: string[]`, `permissions?`, `claims?` — tutti opzionali |
| `AuthContext`  | titan `netron/auth/types` | `roles: string[]`, `permissions: string[]`, `scopes?`, `token?` |

Una versione precedente di questo esempio scriveva `{ userId, roles: ['user'] }`
— corretto per le strutture di netron, errato per quella importata. Se un
literal di contesto non supera il typecheck, verifica quale dei tre stai usando
prima di aggiungere un cast: il cast è esattamente il modo in cui l'incompatibilità arriva fino al runtime.
:::

Per i test del decoratore `@RequireAuth`, fornisci un middleware mock:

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

Per i servizi che dipendono da una cache, un fake basato su `Map` copre
la maggior parte dei casi:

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

Per testare il caching basato su decoratori (`@Cacheable`), un test
di integrazione con una cache in memoria è più pulito rispetto al mocking:

```typescript
const app = await Application.create({
  modules: [TitanCacheModule.forRoot({ maxSize: 100, defaultTtl: 60 })],
  providers: [/* your service */],
});
```

### titan-redis {#titan-redis}

Per i test unitari, crea uno stub della piccola superficie utilizzata dal tuo codice:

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

Per i test di integrazione che esercitano la semantica di Redis (Lua,
clustering), usa `ioredis-mock` oppure avvia Redis in Docker tramite
`pnpm test:up`.

### titan-lock {#titan-lock}

Il pattern più comune: crea uno stub di `withLock` per eseguire la callback
oppure saltarla.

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

Per i test del decoratore `@WithDistributedLock`, inietta il mock sotto
`__lockService__`:

```typescript
const service = new MyScheduledTasks();
(service as any).__lockService__ = fakeLockUnlocked;
(service as any).loggerModule   = { getLogger: () => fakeLogger };
await service.myJob();   // runs the body
```

### titan-database {#titan-database}

I test dovrebbero appoggiarsi a un database **reale** — anche un SQLite temporaneo —
perché la maggior parte dei bug si annida nell'SQL, non nel codice circostante.

```typescript
TitanDatabaseModule.forRoot({
  connection: {
    dialect:    'sqlite',
    connection: ':memory:',
    migrationsPath: './migrations',
  },
})
```

Esegui le migrazioni in `beforeAll`; ripristina lo stato tra un test e l'altro tramite un nuovo file
di DB o una pulizia in stile `TRUNCATE`.

Per eseguire il test unitario di un servizio che dipende da un repository, esegui direttamente
il mock del repository:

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

`EventsService` funziona senza problemi nei test con un'istanza fresca in-process —
non serve alcun mock:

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

Usa `events.waitFor(name, timeout)` per asserzioni deterministiche:

```typescript
const promise = events.waitFor('user.created', 1000);
await service.create({ /* … */ });
const payload = await promise;
expect(payload.id).toBeDefined();
```

### titan-health {#titan-health}

Registra un indicatore mock che restituisce uno stato controllabile:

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

Per i test, un servizio di metriche no-op è solitamente sufficiente:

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

Per i test che verificano le chiamate alle metriche:

```typescript
expect(fakeMetrics.recordTyped).toHaveBeenCalledWith(
  'counter', 'users.created.total', { source: 'web' }, 1,
);
```

### titan-notifications {#titan-notifications}

Usa i canali mock già esportati dal modulo:

```typescript
import { MockEmailChannel, MockSMSChannel, MockPushChannel }
  from '@omnitron-dev/titan-notifications';

NotificationsModule.forRoot({
  channels: [new MockEmailChannel(), new MockSMSChannel(), new MockPushChannel()],
  enableInApp: false,
})
```

I canali mock registrano ogni consegna così puoi effettuare le asserzioni nei test:

```typescript
const emailMock = new MockEmailChannel();
await notify.send({ userId, email }, { template: 'welcome', data: { name } });
expect(emailMock.deliveries).toHaveLength(1);
expect(emailMock.deliveries[0].to).toBe('ada@example.com');
```

### titan-pm {#titan-pm}

Imposta `testing.useMockSpawner: true` per sostituire lo spawner reale con un
mock che esegue le classi worker nello stesso processo:

```typescript
ProcessManagerModule.forRoot({
  isolation: 'worker',
  testing:   { useMockSpawner: true },
})
```

Lo spawner mock esegue le classi decorate con `@Process` in-process, così
i test non pagano il costo dei worker thread.

### titan-ratelimit {#titan-ratelimit}

Crea uno stub di `consume` / `enforce` per i test unitari:

```typescript
const fakeRate = {
  consume: vi.fn(async () => ({ allowed: true, remaining: 99, resetAt: Date.now() + 60_000 })),
  enforce: vi.fn(),
  getStatus: vi.fn(async () => ({ allowed: true, remaining: 99, resetAt: 0 })),
  reset:   vi.fn(),
};
```

Per i test di integrazione con rate limiting reale, usa `storageType: 'memory'`
e l'opzione per finestre temporali ridotte per evitare attese:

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

Crea uno stub del servizio per i test unitari:

```typescript
const fakeDiscovery = {
  registerNode:        vi.fn(async () => {}),
  deregisterNode:      vi.fn(async () => {}),
  getActiveNodes:      vi.fn(async () => [{ nodeId: 'test-node', address: 'http://localhost' }]),
  findNodesByService:  vi.fn(async () => []),
  isNodeActive:        vi.fn(async () => true),
};
```

Per i test di integrazione, punta a un'istanza Redis temporanea (Docker compose
o `ioredis-mock`).

### titan-scheduler {#titan-scheduler}

Lo scheduler accetta l'opzione per singolo job `disabled: true` per registrarlo
senza avvio automatico:

```typescript
@Cron(CronExpression.EVERY_HOUR, { disabled: true })
async myJob() { /* … */ }
```

Nei test, invoca manualmente il job registrato:

```typescript
const job = scheduler.getJob('TaskService.myJob');
await job!.handler();   // invoke without waiting for cron
```

Oppure invoca direttamente il metodo sottostante — il decoratore non
impedisce le chiamate dirette.

### titan-telemetry-relay {#titan-telemetry-relay}

Usa la modalità `'aggregator'` con un `TelemetryAggregator` in memoria
per le asserzioni:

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

## Pattern generici {#generic-patterns}

### Un mock per test, non condiviso {#one-mock-per-test-not-shared}

Un `FakeCache` condiviso tra più test vedrà i dati degli altri test. Usa
`beforeEach` per dare a ciascun test un fake pulito.

### `disableGracefulShutdown: true` {#disablegracefulshutdown-true}

I test di integrazione avviano molte istanze di `Application`. Senza questo
flag, ogni test installa i propri handler SIGTERM che finiscono per interferire
tra loro.

```typescript
const app = await Application.create({
  modules: [/* … */],
  disableGracefulShutdown: true,
});
```

### Testing cross-runtime {#cross-runtime-testing}

`@omnitron-dev/testing` gestisce gli aspetti cross-runtime (Node / Bun /
Deno). Se il tuo modulo deve essere distribuito su tutti e tre, esegui lo stesso file
di test su ciascun runtime tramite l'harness del pacchetto.

## Anti-pattern {#anti-patterns}

- **Fare il mock di tutto.** Un test in cui ogni dipendenza è mockata testa
  il test stesso, non il codice. Fai il mock di ciò che è lento, esterno o inaffidabile;
  usa istanze reali per il resto.
- **Stato fake condiviso tra i test.** Usa `beforeEach` per effettuare il reset.
- **Redis / Postgres reali per ogni test unitario.** Avviali una sola volta per suite
  di test (`beforeAll`) e ripristina lo stato tra un test e l'altro.
- **Testare il framework.** "Funziona `@Inject`?" è responsabilità
  del framework. Testa il comportamento del tuo codice attraverso di esso.

## Vedi anche {#see-also}

- [Testing / Panoramica](./overview.md) — la piramide dei test
- [Testing / Override DI](./di-overrides.md) — sostituzione dei provider
- [Testing / Integrazione](./integration.md) — `Application` reale
  con fake selettivi
