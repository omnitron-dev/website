---
sidebar_position: 4
id: "de/titan/testing/modules"
slug: "/de/docs/titan/testing/modules"
title: "Module testen"
description: "Wie Sie jedes Ökosystem-Modul in Unit- und Integrationstests mocken."
locale: "de"
canonicalId: "titan/testing/modules"
canonicalSha256: "829fce8a1c9a9abf"
---

# Module testen {#testing-modules}

Die Seiten auf Framework-Ebene behandeln die Testpyramide ([Übersicht](./overview.md))
und DI-gesteuertes Mocking ([DI-Overrides](./di-overrides.md)). Diese Seite
geht Modul für Modul vor: der kleinste Mock, mit dem Ihr zu testender Code
ohne das echte Backend läuft.

Die Faustregel bleibt dieselbe: Unit-Tests instanziieren die Klasse
mit Mock-Abhängigkeiten; Integrationstests starten eine echte `Application`,
bei der aufwendige Infrastruktur über ein Testmodul,
`app.register(token, def, { override: true })` oder `createTestModule` ersetzt wird
(siehe [DI-Overrides](./di-overrides.md) — `Application.create({ providers })`
fügt Root-Provider ohne `{ override: true }` hinzu und wirft einen
`DuplicateRegistrationError` bei Tokens, die bereits von einem Modul registriert wurden).

## Integrierte Module {#built-in-modules}

### ConfigModule {#configmodule}

Die meisten Tests benötigen lediglich Konfigurationswerte. Überspringen Sie den echten Loader und stellen Sie
die Werte direkt bereit:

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
`'object'`-Quelle:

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

Für Tests, die Log-Aufrufe überprüfen, verwenden Sie einen Spy-Logger:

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

Der obige Fake ist gegen `IAuthContext` aus
`@omnitron-dev/titan-auth` typisiert: `{ userId, role, tenantId, isServiceRole,
claims }`, alle erforderlich. Es existieren zwei weitere Typen, die nicht austauschbar sind:

| Typ | Wo | Struktur |
| ---- | ----- | ----- |
| `IAuthContext` | `@omnitron-dev/titan-auth` | `role: string`, sowie `tenantId`, `isServiceRole`, `claims` — alle erforderlich |
| `IAuthContext` | Titan `netron/interfaces/core-types` | `roles?: string[]`, `permissions?`, `claims?` — alle optional |
| `AuthContext`  | Titan `netron/auth/types` | `roles: string[]`, `permissions: string[]`, `scopes?`, `token?` |

Eine frühere Version dieses Beispiels verwendete `{ userId, roles: ['user'] }`
— korrekt für die Netron-Strukturen, aber falsch für den importierten Typ. Wenn ein
Kontext-Literal die Typprüfung nicht besteht, prüfen Sie, welchen der drei Typen Sie vor sich haben,
bevor Sie einen Cast hinzufügen; durch den Cast gelangt die Typabweichung erst zur Laufzeit zum Vorschein.
:::

Für Tests des `@RequireAuth`-Decorators stellen Sie eine Mock-Middleware bereit:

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

Für Services, die von einem Cache abhängen, deckt ein auf `Map` basierender Fake
die meisten Fälle ab:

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

Zum Testen von Decorator-gesteuertem Caching (`@Cacheable`) ist ein Integrationstest
mit einem In-Memory-Cache sauberer als Mocking:

```typescript
const app = await Application.create({
  modules: [TitanCacheModule.forRoot({ maxSize: 100, defaultTtl: 60 })],
  providers: [/* [MyService, { useClass: MyService }] tuples */],
});
```

### titan-redis {#titan-redis}

Für Unit-Tests stubben Sie die kleine Oberfläche, die Ihr Code verwendet:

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

Für Integrationstests, die Redis-Semantik (Lua,
Clustering) prüfen, verwenden Sie `ioredis-mock` oder starten Sie Redis in Docker über
`pnpm test:up`.

### titan-lock {#titan-lock}

Das gebräuchlichste Muster: Stubben Sie `withLock`, um den Callback entweder auszuführen
oder zu überspringen.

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

Für Tests des `@WithDistributedLock`-Decorators injizieren Sie den Mock unter
`__lockService__`:

```typescript
const service = new MyScheduledTasks();
(service as any).__lockService__ = fakeLockUnlocked;
(service as any).loggerModule   = { logger: fakeLogger, child: () => fakeLogger };
await service.myJob();   // runs the body
```

### titan-database {#titan-database}

Tests sollten auf eine **echte** Datenbank zugreifen — selbst wenn es nur eine temporäre SQLite-Datenbank ist —,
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

Führen Sie Migrationen in `beforeAll` aus; setzen Sie den Zustand zwischen Tests über eine neue DB-Datei
oder eine Bereinigung im Stil von `TRUNCATE` zurück.

Für Unit-Tests eines Services, der von einem Repository abhängt, mocken Sie das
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

`EventsService` funktioniert in Tests problemlos mit einer neuen In-Process-Instanz
— kein Mock erforderlich:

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
TitanHealthModule.forRoot({ enableMemoryIndicator: false });
// Register the controllable indicator instance directly on HealthService:
healthService.registerIndicator(fake);

// In test:
fake.status = 'unhealthy';
expect(await healthService.isReady()).toBe(false);
```

### titan-metrics {#titan-metrics}

Für Tests reicht ein No-Op-Metrik-Service in der Regel aus:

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

Für Tests, die Metrik-Aufrufe überprüfen:

```typescript
expect(fakeMetrics.recordTyped).toHaveBeenCalledWith(
  'counter', 'users_created_total', { source: 'web' }, 1,
);
```

### titan-notifications {#titan-notifications}

Verwenden Sie die Mock-Kanäle, die das Modul bereits exportiert:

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

Übergeben Sie dieselbe Mock-Kanal-Instanz an `NotificationsModule.forRoot`, damit Sie
in Tests auf aufgezeichnete Zustellungen prüfen können:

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

Setzen Sie `testing.useMockSpawner: true`, um den echten Spawner gegen einen
Mock auszutauschen, der Worker-Klassen im selben Prozess ausführt:

```typescript
ProcessManagerModule.forRoot({
  isolation: 'worker',
  testing:   { useMockSpawner: true },
})
```

Der Mock-Spawner führt mit `@Process` dekorierte Klassen In-Process aus, sodass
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

Für Integrationstests verweisen Sie auf eine temporäre Redis-Instanz (Docker Compose
oder `ioredis-mock`).

### titan-scheduler {#titan-scheduler}

Lassen Sie `@Cron` auf der Task-Klasse aktiviert (das Setzen von `{ disabled: true }` auf
`@Cron` überspringt die Job-Registrierung vollständig) und deaktivieren Sie automatische Timer auf
Modulebene mit `SchedulerModule.forRoot({ enabled: false })`:

```typescript
@Cron(CronExpression.EVERY_HOUR)
async myJob() { /* … */ }
```

Lösen Sie den registrierten Job in Tests explizit über `triggerJob(name)` aus:

```typescript
await scheduler.triggerJob('TaskService.myJob');   // invoke without waiting for cron
```

Oder rufen Sie die zugrunde liegende Methode direkt auf — der Decorator verhindert
keine direkten Aufrufe.

### titan-telemetry-relay {#titan-telemetry-relay}

Verwenden Sie den `'aggregator'`-Modus mit einem In-Memory-`TelemetryAggregator`
für Assertions:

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

## Allgemeine Muster {#generic-patterns}

### Ein Mock pro Test, nicht geteilt {#one-mock-per-test-not-shared}

Ein über Tests hinweg geteilter `FakeCache` führt dazu, dass Tests gegenseitig ihre Daten sehen. Verwenden Sie
`beforeEach`, um jedem Test einen frischen Fake zu geben.

### `processHandlers: false` und `disableGracefulShutdown: true` {#disablegracefulshutdown-true}

Integrationstests starten viele `Application`-Instanzen. Setzen Sie
`processHandlers: false`, damit Test-Apps keine prozessweiten
`SIGTERM`/`SIGINT`/`SIGHUP`- und Fatal-Error-Handler registrieren (die sich sonst gegenseitig
überschreiben), und setzen Sie optional `disableGracefulShutdown: true`, um das
Initialisieren der Standard-Shutdown-Tasks von Titan zu überspringen:

```typescript
const app = await Application.create({
  modules:                 [/* … */],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

### Runtime-übergreifendes Testen {#cross-runtime-testing}

`@omnitron-dev/testing` deckt Runtime-übergreifende Aspekte (Node / Bun /
Deno) ab. Wenn Ihr Modul auf allen dreien laufen muss, führen Sie dieselbe Testdatei
über das Test-Harness des Pakets gegen jede Runtime aus.

## Anti-Patterns {#anti-patterns}

- **Alles mocken.** Ein Test, in dem jede Abhängigkeit gemockt ist, testet
  den Test, nicht den Code. Mocken Sie Langsames / Externes / Unzuverlässiges;
  verwenden Sie für den Rest echte Instanzen.
- **Geteilter Fake-Zustand über Tests hinweg.** Verwenden Sie `beforeEach` zum Zurücksetzen.
- **Echtes Redis / Postgres pro Unit-Test.** Einmal pro Test-Suite
  hochfahren (`beforeAll`); zwischen den Tests zurücksetzen.
- **Das Framework testen.** „Funktioniert `@Inject`?“ ist Aufgabe
  des Frameworks. Testen Sie das Verhalten Ihres Codes darüber.

## Siehe auch {#see-also}

- [Testen / Übersicht](./overview.md) — die Testpyramide
- [Testen / DI-Overrides](./di-overrides.md) — Provider ersetzen
- [Testen / Integration](./integration.md) — echte `Application`
  mit gezielten Fakes
