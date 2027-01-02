---
sidebar_position: 4
id: "it/titan/testing/modules"
slug: "/it/docs/titan/testing/modules"
title: "Testare i moduli"
description: "Come creare mock per ciascun modulo dell'ecosistema negli unit test e nei test di integrazione."
locale: "it"
canonicalId: "titan/testing/modules"
canonicalSha256: "829fce8a1c9a9abf"
---

# Testare i moduli {#testing-modules}

Le pagine a livello di framework trattano la piramide dei test ([Panoramica](./overview.md))
e il mocking basato su DI ([Override DI](./di-overrides.md)). Questa pagina
scende nel dettaglio dei singoli moduli: il mock più piccolo possibile che consente al codice sotto test
di essere eseguito senza il backend reale.

La regola generale rimane la stessa: gli unit test istanziano la classe
con dipendenze mock; i test di integrazione avviano una `Application` reale
con l'infrastruttura pesante sostituita tramite un modulo di test,
`app.register(token, def, { override: true })` oppure `createTestModule`
(vedi [Override DI](./di-overrides.md) — `Application.create({ providers })`
aggiunge provider root senza `{ override: true }` e lancia
`DuplicateRegistrationError` sui token già registrati da un modulo).

## Moduli integrati {#built-in-modules}

### ConfigModule {#configmodule}

La maggior parte dei test necessita solo dei valori di configurazione. Salta il loader reale; fornisci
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

Per i test di integrazione con un `ConfigModule` reale, usa la
sorgente `'object'`:

```typescript
ConfigModule.forRoot({
  sources: [{ type: 'object', data: { database: { url: 'postgres://test' } } }],
})
```

### LoggerModule {#loggermodule}

Il framework include `createNullLogger()` proprio per questo caso:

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

Mocka `JWTService` per aggirare la firma reale:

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

Il fake qui sopra è tipizzato rispetto a `IAuthContext` da
`@omnitron-dev/titan-auth`: `{ userId, role, tenantId, isServiceRole,
claims }`, tutti obbligatori. Ne esistono altri due e non sono intercambiabili:

| Tipo | Dove | Forma |
| ---- | ----- | ----- |
| `IAuthContext` | `@omnitron-dev/titan-auth` | `role: string`, più `tenantId`, `isServiceRole`, `claims` — tutti obbligatori |
| `IAuthContext` | titan `netron/interfaces/core-types` | `roles?: string[]`, `permissions?`, `claims?` — tutti opzionali |
| `AuthContext`  | titan `netron/auth/types` | `roles: string[]`, `permissions: string[]`, `scopes?`, `token?` |

Una versione precedente di questo esempio riportava `{ userId, roles: ['user'] }`
— corretto per le forme di netron, errato per quella importata. Se un
letterale di contesto non supera il typecheck, verifica quale dei tre stai usando
prima di aggiungere un cast; il cast è il modo in cui la discrepanza arriva a runtime.
:::

Per i test sul decoratore `@RequireAuth`, fornisci un middleware mock:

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

Per testare il caching basato su decoratori (`@Cacheable`), un test di integrazione
con una cache in-memory è più pulito rispetto al mocking:

```typescript
const app = await Application.create({
  modules: [TitanCacheModule.forRoot({ maxSize: 100, defaultTtl: 60 })],
  providers: [/* [MyService, { useClass: MyService }] tuples */],
});
```

### titan-redis {#titan-redis}

Per gli unit test, crea uno stub della piccola superficie usata dal tuo codice:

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

Per i test sul decoratore `@WithDistributedLock`, inietta il mock sotto
`__lockService__`:

```typescript
const service = new MyScheduledTasks();
(service as any).__lockService__ = fakeLockUnlocked;
(service as any).loggerModule   = { logger: fakeLogger, child: () => fakeLogger };
await service.myJob();   // runs the body
```

### titan-database {#titan-database}

I test dovrebbero appoggiarsi a un database **reale** — anche un SQLite transitorio —
perché la maggior parte dei bug risiede nell'SQL, non nel codice circostante.

```typescript
TitanDatabaseModule.forRoot({
  connection: {
    dialect:    'sqlite',
    connection: ':memory:',
    migrationsPath: './migrations',
  },
})
```

Esegui le migrazioni in `beforeAll`; ripristina lo stato tra i test tramite un nuovo file DB
o una pulizia in stile `TRUNCATE`.

Per eseguire gli unit test di un servizio che dipende da un repository, mocka direttamente il
repository:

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

`EventsService` funziona bene nei test con una nuova istanza in-process
— non serve alcun mock:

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

Usa `events.waitFor(name, timeout)` per asserzioni deterministiche:

```typescript
const promise = events.waitFor('user.created', 1000);
await service.create({ /* … */ });
const payload = await promise;
expect(payload.id).toBeDefined();
```

### titan-health {#titan-health}

Registra un indicatore mock che restituisca uno stato controllabile:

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

Per i test, un servizio metriche no-op è solitamente sufficiente:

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
  'counter', 'users_created_total', { source: 'web' }, 1,
);
```

### titan-notifications {#titan-notifications}

Usa i canali mock già esportati dal modulo:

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

Passa la stessa istanza del canale mock dentro `NotificationsModule.forRoot` così da poter
verificare gli invii registrati nei test:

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

Imposta `testing.useMockSpawner: true` per sostituire lo spawner reale con un
mock che esegue le classi worker nello stesso processo:

```typescript
ProcessManagerModule.forRoot({
  isolation: 'worker',
  testing:   { useMockSpawner: true },
})
```

Lo spawner mock esegue le classi decorate con `@Process` in-process in modo che
i test non paghino il costo dei worker thread.

### titan-ratelimit {#titan-ratelimit}

Crea uno stub di `consume` / `enforce` per gli unit test:

```typescript
const fakeRate = {
  consume: vi.fn(async () => ({ allowed: true, remaining: 99, resetAt: Date.now() + 60_000 })),
  enforce: vi.fn(),
  getStatus: vi.fn(async () => ({ allowed: true, remaining: 99, resetAt: 0 })),
  reset:   vi.fn(),
};
```

Per i test di integrazione con limitazione reale, usa `storageType: 'memory'`
e l'opzione per finestre brevi per evitare attese:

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

Crea uno stub del servizio per gli unit test:

```typescript
const fakeDiscovery = {
  registerNode:        vi.fn(async () => {}),
  deregisterNode:      vi.fn(async () => {}),
  getActiveNodes:      vi.fn(async () => [{ nodeId: 'test-node', address: 'http://localhost' }]),
  findNodesByService:  vi.fn(async () => []),
  isNodeActive:        vi.fn(async () => true),
};
```

Per i test di integrazione, punta a un Redis transitorio (Docker compose
o `ioredis-mock`).

### titan-scheduler {#titan-scheduler}

Mantieni `@Cron` abilitato sulla classe del task (impostare `{ disabled: true }` su
`@Cron` salta del tutto la registrazione del job) e disabilita i timer automatici a livello di
modulo con `SchedulerModule.forRoot({ enabled: false })`:

```typescript
@Cron(CronExpression.EVERY_HOUR)
async myJob() { /* … */ }
```

Nei test, attiva esplicitamente il job registrato tramite `triggerJob(name)`:

```typescript
await scheduler.triggerJob('TaskService.myJob');   // invoke without waiting for cron
```

Oppure invoca direttamente il metodo sottostante — il decoratore non
impedisce le chiamate dirette.

### titan-telemetry-relay {#titan-telemetry-relay}

Usa la modalità `'aggregator'` con un `TelemetryAggregator` in-memory
per le asserzioni:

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

## Pattern generici {#generic-patterns}

### Un mock per test, non condiviso {#one-mock-per-test-not-shared}

Un `FakeCache` condiviso tra più test vedrà i dati degli altri test. Usa
`beforeEach` per fornire a ogni test un fake nuovo.

### `processHandlers: false` e `disableGracefulShutdown: true` {#disablegracefulshutdown-true}

I test di integrazione avviano molte istanze di `Application`. Imposta
`processHandlers: false` affinché le app di test non associno gestori globali di processo
`SIGTERM`/`SIGINT`/`SIGHUP` ed error handler fatali (che altrimenti si sovrascriverebbero a vicenda),
e imposta opzionalmente `disableGracefulShutdown: true` per evitare
il seeding dei task di shutdown predefiniti di Titan:

```typescript
const app = await Application.create({
  modules:                 [/* … */],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

### Test cross-runtime {#cross-runtime-testing}

`@omnitron-dev/testing` copre gli aspetti cross-runtime (Node / Bun /
Deno). Se il tuo modulo deve essere distribuito su tutti e tre, esegui lo stesso file di test
su ciascun runtime tramite l'harness del pacchetto.

## Anti-pattern {#anti-patterns}

- **Mockare tutto.** Un test in cui ogni dipendenza è mockata testa
  il test stesso, non il codice. Mocka ciò che è lento / esterno / inaffidabile;
  usa istanze reali per il resto.
- **Stato fake condiviso tra i test.** Usa `beforeEach` per ripristinarlo.
- **Redis / Postgres reali per ogni unit test.** Avviali una sola volta per suite
  di test (`beforeAll`); ripristina lo stato tra un test e l'altro.
- **Testare il framework.** "Funziona `@Inject`?" è compito
  del framework. Testa il comportamento del tuo codice attraverso di esso.

## Vedi anche {#see-also}

- [Testing / Panoramica](./overview.md) — la piramide dei test
- [Testing / Override DI](./di-overrides.md) — sostituire i provider
- [Testing / Integrazione](./integration.md) — `Application` reale
  con fake selettivi
