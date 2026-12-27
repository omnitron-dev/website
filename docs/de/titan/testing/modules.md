---
sidebar_position: 4
id: "de/titan/testing/modules"
slug: "/de/docs/titan/testing/modules"
title: "Module testen"
description: "Wie Sie jedes Ökosystem-Modul in Unit- und Integrationstests mocken."
locale: "de"
canonicalId: "titan/testing/modules"
canonicalSha256: "e79be9c2d6a74279"
---

# Module testen {#testing-modules}

Die Seiten auf Framework-Ebene behandeln die Testpyramide ([Übersicht](./overview.md))
und das DI-gestützte Mocking ([DI-Overrides](./di-overrides.md)). Diese Seite
betrachtet jedes Modul einzeln: das kleinste Mock, mit dem Ihr zu testender Code
ohne das echte Backend ausgeführt werden kann.

Die Faustregel bleibt unverändert: Unit-Tests instanziieren die Klasse
mit Mock-Abhängigkeiten; Integrationstests starten eine echte `Application`,
wobei die schwergewichtige Infrastruktur über das `providers:`-Tupel-Array
in `Application.create` überschrieben wird (siehe
[DI-Overrides](./di-overrides.md) — eine Option `overrides:` gibt es nicht).

## Integrierte Module {#built-in-modules}

### ConfigModule {#configmodule}

Die meisten Tests benötigen lediglich Konfigurationswerte. Überspringen Sie den echten Loader und stellen Sie die Werte direkt bereit:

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

Für Integrationstests mit einem echten `ConfigModule` verwenden Sie die
Quelle `'object'`:

```typescript
ConfigModule.forRoot({
  sources: [{ type: 'object', data: { database: { url: 'postgres://test' } } }],
})
```

### LoggerModule {#loggermodule}

Das Framework liefert für genau diesen Fall `createNullLogger()` mit:

```typescript
import { createNullLogger } from '@omnitron-dev/titan/module/logger';

const logger = createNullLogger();   // discards everything
```

Für Tests, die Log-Aufrufe prüfen, verwenden Sie einen Spy-Logger:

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

## Offizielle Module {#official-modules}

### titan-auth {#titan-auth}

Mocken Sie `JWTService`, um die echte Signierung zu umgehen:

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

:::caution{title="Drei verschiedene Auth-Kontexte teilen sich diese Namen"}

Das obige Fake ist gegen `IAuthContext` aus
`@omnitron-dev/titan-auth` typisiert: `{ userId, role, tenantId, isServiceRole,
claims }`, alle erforderlich. Es existieren zwei weitere Typen, die nicht austauschbar sind:

| Typ | Wo | Struktur |
| --- | -- | -------- |
| `IAuthContext` | `@omnitron-dev/titan-auth` | `role: string`, plus `tenantId`, `isServiceRole`, `claims` — alle erforderlich |
| `IAuthContext` | titan `netron/interfaces/core-types` | `roles?: string[]`, `permissions?`, `claims?` — alle optional |
| `AuthContext`  | titan `netron/auth/types` | `roles: string[]`, `permissions: string[]`, `scopes?`, `token?` |

Eine frühere Version dieses Beispiels enthielt `{ userId, roles: ['user'] }`
— korrekt für die netron-Strukturen, aber falsch für den importierten Typ. Wenn ein
Kontext-Literal die Typprüfung nicht besteht, prüfen Sie, welchen der drei Typen Sie verwenden,
bevor Sie einen Cast hinzufügen; durch den Cast gelangt diese Diskrepanz bis in die Runtime.
:::

Für Tests mit dem `@RequireAuth`-Dekorator stellen Sie eine Mock-Middleware bereit:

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

Für Services, die von einem Cache abhängen, deckt ein `Map`-basiertes Fake die meisten Fälle ab:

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

Um dekoratorgestütztes Caching (`@Cacheable`) zu testen, ist ein Integrationstest
mit einem In-Memory-Cache sauberer als Mocking:

```typescript
const app = await Application.create({
  modules: [TitanCacheModule.forRoot({ maxSize: 100, defaultTtl: 60 })],
  providers: [/* your service */],
});
```

### titan-redis {#titan-redis}

Für Unit-Tests erstellen Sie ein Stub für die kleine API-Oberfläche, die Ihr Code nutzt:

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

Für Integrationstests, die Redis-Semantik (Lua, Clustering) prüfen, verwenden Sie
`ioredis-mock` oder starten Sie Redis in Docker über `pnpm test:up`.

### titan-lock {#titan-lock}

Das gängigste Muster: Stubben Sie `withLock`, sodass der Callback entweder ausgeführt
oder übersprungen wird.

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

Für Tests mit dem `@WithDistributedLock`-Dekorator injizieren Sie das Mock unter
`__lockService__`:

```typescript
const service = new MyScheduledTasks();
(service as any).__lockService__ = fakeLockUnlocked;
(service as any).loggerModule   = { getLogger: () => fakeLogger };
await service.myJob();   // runs the body
```

### titan-database {#titan-database}

Tests sollten auf eine **echte** Datenbank zugreifen — selbst auf eine temporäre SQLite-Instanz —,
da die meisten Fehler im SQL liegen und nicht im umgebenden Code.

```typescript
TitanDatabaseModule.forRoot({
  connection: {
    dialect:    'sqlite',
    connection: ':memory:',
    migrationsPath: './migrations',
  },
})
```

Führen Sie Migrationen in `beforeAll` aus; setzen Sie den Zustand zwischen den Tests über eine frische
DB-Datei oder eine Bereinigung im `TRUNCATE`-Stil zurück.

Für das Unit-Testing eines Service, der von einem Repository abhängt, mocken Sie das
Repository direkt:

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

`EventsService` funktioniert in Tests problemlos mit einer frischen In-Process-Instanz
— kein Mock erforderlich:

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

Verwenden Sie `events.waitFor(name, timeout)` für deterministische Assertions:

```typescript
const promise = events.waitFor('user.created', 1000);
await service.create({ /* … */ });
const payload = await promise;
expect(payload.id).toBeDefined();
```

### titan-health {#titan-health}

Registrieren Sie einen Mock-Indikator, der einen steuerbaren Status zurückgibt:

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

Für Tests reicht in der Regel ein No-Op-Metrik-Service aus:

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

Für Tests, die Metrik-Aufrufe prüfen:

```typescript
expect(fakeMetrics.recordTyped).toHaveBeenCalledWith(
  'counter', 'users.created.total', { source: 'web' }, 1,
);
```

### titan-notifications {#titan-notifications}

Verwenden Sie die Mock-Kanäle, die das Modul bereits exportiert:

```typescript
import { MockEmailChannel, MockSMSChannel, MockPushChannel }
  from '@omnitron-dev/titan-notifications';

NotificationsModule.forRoot({
  channels: [new MockEmailChannel(), new MockSMSChannel(), new MockPushChannel()],
  enableInApp: false,
})
```

Mock-Kanäle zeichnen jede Zustellung auf, sodass Sie in Tests Assertions darauf ausführen können:

```typescript
const emailMock = new MockEmailChannel();
await notify.send({ userId, email }, { template: 'welcome', data: { name } });
expect(emailMock.deliveries).toHaveLength(1);
expect(emailMock.deliveries[0].to).toBe('ada@example.com');
```

### titan-pm {#titan-pm}

Setzen Sie `testing.useMockSpawner: true`, um den echten Spawner gegen ein
Mock auszutauschen, das Worker-Klassen im selben Prozess ausführt:

```typescript
ProcessManagerModule.forRoot({
  isolation: 'worker',
  testing:   { useMockSpawner: true },
})
```

Der Mock-Spawner führt mit `@Process` dekorierte Klassen in-process aus, sodass
Tests nicht den Overhead von Worker-Threads zahlen müssen.

### titan-ratelimit {#titan-ratelimit}

Stubben Sie `consume` / `enforce` für Unit-Tests:

```typescript
const fakeRate = {
  consume: vi.fn(async () => ({ allowed: true, remaining: 99, resetAt: Date.now() + 60_000 })),
  enforce: vi.fn(),
  getStatus: vi.fn(async () => ({ allowed: true, remaining: 99, resetAt: 0 })),
  reset:   vi.fn(),
};
```

Für Integrationstests mit echtem Rate-Limiting verwenden Sie `storageType: 'memory'`
und die Option für kleine Zeitfenster, um Wartezeiten zu vermeiden:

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

Stubben Sie den Service für Unit-Tests:

```typescript
const fakeDiscovery = {
  registerNode:        vi.fn(async () => {}),
  deregisterNode:      vi.fn(async () => {}),
  getActiveNodes:      vi.fn(async () => [{ nodeId: 'test-node', address: 'http://localhost' }]),
  findNodesByService:  vi.fn(async () => []),
  isNodeActive:        vi.fn(async () => true),
};
```

Für Integrationstests verweisen Sie auf ein temporäres Redis (Docker Compose
oder `ioredis-mock`).

### titan-scheduler {#titan-scheduler}

Der Scheduler akzeptiert pro Job die Option `disabled: true`, um Jobs zu registrieren,
ohne sie automatisch zu starten:

```typescript
@Cron(CronExpression.EVERY_HOUR, { disabled: true })
async myJob() { /* … */ }
```

Rufen Sie den registrierten Job in Tests manuell auf:

```typescript
const job = scheduler.getJob('TaskService.myJob');
await job!.handler();   // invoke without waiting for cron
```

Oder rufen Sie die zugrunde liegende Methode direkt auf — der Dekorator verhindert
keine direkten Aufrufe.

### titan-telemetry-relay {#titan-telemetry-relay}

Verwenden Sie den Modus `'aggregator'` mit einem In-Memory-`TelemetryAggregator`
für Assertions:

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

## Allgemeine Muster {#generic-patterns}

### Ein Mock pro Test, nicht gemeinsam genutzt {#one-mock-per-test-not-shared}

Ein über mehrere Tests hinweg gemeinsam genutztes `FakeCache` sieht die Daten der anderen Tests. Verwenden Sie
`beforeEach`, um jedem Test ein frisches Fake zu geben.

### `disableGracefulShutdown: true` {#disablegracefulshutdown-true}

Integrationstests starten viele `Application`-Instanzen. Ohne dieses
Flag installiert jeder Test SIGTERM-Handler — diese kommen sich gegenseitig in die Quere.

```typescript
const app = await Application.create({
  modules: [/* … */],
  disableGracefulShutdown: true,
});
```

### Runtime-übergreifendes Testen {#cross-runtime-testing}

`@omnitron-dev/testing` deckt Runtime-übergreifende Aspekte (Node / Bun /
Deno) ab. Wenn Ihr Modul für alle drei ausgeliefert werden muss, führen Sie dieselbe Testdatei
über das Harness des Pakets gegen jede Runtime aus.

## Anti-Patterns {#anti-patterns}

- **Alles mocken.** Ein Test, in dem jede Abhängigkeit gemockt ist, testet
  den Test, nicht den Code. Mocken Sie das Langsame / Externe / Unzuverlässige;
  verwenden Sie für den Rest echte Instanzen.
- **Gemeinsamer Fake-Zustand über Tests hinweg.** Nutzen Sie `beforeEach` zum Zurücksetzen.
- **Echtes Redis / Postgres pro Unit-Test.** Starten Sie die Instanz einmal pro Test-Suite
  (`beforeAll`); setzen Sie die Daten zwischen den Tests zurück.
- **Das Framework testen.** „Funktioniert `@Inject`?“ ist Aufgabe des
  Frameworks. Testen Sie das Verhalten Ihres Codes dadurch hindurch.

## Siehe auch {#see-also}

- [Testen / Übersicht](./overview.md) — die Testpyramide
- [Testen / DI-Overrides](./di-overrides.md) — Provider ersetzen
- [Testen / Integration](./integration.md) — echte `Application`
  mit gezielten Fakes
