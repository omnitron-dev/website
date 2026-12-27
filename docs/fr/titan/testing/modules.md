---
sidebar_position: 4
id: "fr/titan/testing/modules"
slug: "/fr/docs/titan/testing/modules"
title: "Tester les modules"
description: "Comment simuler chaque module de l'écosystème dans vos tests unitaires et d'intégration."
locale: "fr"
canonicalId: "titan/testing/modules"
canonicalSha256: "e79be9c2d6a74279"
---

# Tester les modules {#testing-modules}

Les pages dédiées au framework couvrent la pyramide de tests ([Vue d'ensemble](./overview.md))
et le mocking piloté par l'injection de dépendances ([Surcharges DI](./di-overrides.md)). Cette page
procède module par module : le mock minimal permettant à votre code testé
de s'exécuter sans le backend réel.

La règle générale reste la même : les tests unitaires instancient la classe
avec des dépendances simulées ; les tests d'intégration démarrent une véritable `Application`
dont l'infrastructure lourde est remplacée via le tableau de tuples `providers:`
de `Application.create` (voir
[Surcharges DI](./di-overrides.md) — il n'existe pas d'option `overrides:`).

## Modules intégrés {#built-in-modules}

### ConfigModule {#configmodule}

La plupart des tests ont simplement besoin de valeurs de configuration. Ignorez le chargeur réel et fournissez
les valeurs directement :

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

Pour les tests d'intégration avec un véritable `ConfigModule`, utilisez la
source `'object'` :

```typescript
ConfigModule.forRoot({
  sources: [{ type: 'object', data: { database: { url: 'postgres://test' } } }],
})
```

### LoggerModule {#loggermodule}

Le framework fournit `createNullLogger()` précisément pour ce cas :

```typescript
import { createNullLogger } from '@omnitron-dev/titan/module/logger';

const logger = createNullLogger();   // discards everything
```

Pour les tests qui vérifient les appels de journalisation, utilisez un logger espion :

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

## Modules officiels {#official-modules}

### titan-auth {#titan-auth}

Simulez `JWTService` pour contourner la signature réelle :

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

:::caution{title="Trois contextes d'authentification différents partagent ces noms"}

Le faux objet ci-dessus est typé selon `IAuthContext` de
`@omnitron-dev/titan-auth` : `{ userId, role, tenantId, isServiceRole,
claims }`, tous obligatoires. Deux autres types existent et ne sont pas interchangeables :

| Type | Emplacement | Structure |
| ---- | ----------- | --------- |
| `IAuthContext` | `@omnitron-dev/titan-auth` | `role: string`, plus `tenantId`, `isServiceRole`, `claims` — tous obligatoires |
| `IAuthContext` | titan `netron/interfaces/core-types` | `roles?: string[]`, `permissions?`, `claims?` — tous optionnels |
| `AuthContext`  | titan `netron/auth/types` | `roles: string[]`, `permissions: string[]`, `scopes?`, `token?` |

Une version précédente de cet exemple écrivait `{ userId, roles: ['user'] }`
— ce qui est correct pour les structures netron, mais erroné pour celle importée ici. Si un
littéral de contexte échoue à la vérification de type, vérifiez lequel des trois vous utilisez
avant d'ajouter un transtypage ; c'est précisément ce transtypage qui laisse l'incompatibilité atteindre l'exécution.
:::

Pour les tests du décorateur `@RequireAuth`, fournissez un middleware simulé :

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

Pour les services qui dépendent d'un cache, une implémentation factice basée sur `Map` couvre
la plupart des cas :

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

Pour tester la mise en cache pilotée par décorateur (`@Cacheable`), un test
d'intégration avec un cache en mémoire est plus propre qu'un mock :

```typescript
const app = await Application.create({
  modules: [TitanCacheModule.forRoot({ maxSize: 100, defaultTtl: 60 })],
  providers: [/* your service */],
});
```

### titan-redis {#titan-redis}

Pour les tests unitaires, créez un stub pour la surface restreinte utilisée par votre code :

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

Pour les tests d'intégration qui sollicitent la sémantique Redis (Lua,
clustering), utilisez `ioredis-mock` ou lancez Redis dans Docker via
`pnpm test:up`.

### titan-lock {#titan-lock}

Le modèle le plus courant : créez un stub de `withLock` pour exécuter le callback
ou l'ignorer.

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

Pour les tests du décorateur `@WithDistributedLock`, injectez le mock sous
`__lockService__` :

```typescript
const service = new MyScheduledTasks();
(service as any).__lockService__ = fakeLockUnlocked;
(service as any).loggerModule   = { getLogger: () => fakeLogger };
await service.myJob();   // runs the body
```

### titan-database {#titan-database}

Les tests devraient interroger une **véritable** base de données — même une base SQLite transitoire —
car la plupart des bugs résident dans le SQL, et non dans le code environnant.

```typescript
TitanDatabaseModule.forRoot({
  connection: {
    dialect:    'sqlite',
    connection: ':memory:',
    migrationsPath: './migrations',
  },
})
```

Exécutez les migrations dans `beforeAll` ; réinitialisez entre les tests via un nouveau fichier de base de données
ou un nettoyage de type `TRUNCATE`.

Pour tester unitairement un service qui dépend d'un repository, simulez directement
le repository :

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

`EventsService` fonctionne très bien dans les tests avec une nouvelle instance
en processus — aucun mock n'est nécessaire :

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

Utilisez `events.waitFor(name, timeout)` pour des assertions déterministes :

```typescript
const promise = events.waitFor('user.created', 1000);
await service.create({ /* … */ });
const payload = await promise;
expect(payload.id).toBeDefined();
```

### titan-health {#titan-health}

Enregistrez un indicateur simulé qui renvoie un statut contrôlable :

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

Pour les tests, un service de métriques sans effet (*no-op*) suffit généralement :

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

Pour les tests qui vérifient les appels de métriques :

```typescript
expect(fakeMetrics.recordTyped).toHaveBeenCalledWith(
  'counter', 'users.created.total', { source: 'web' }, 1,
);
```

### titan-notifications {#titan-notifications}

Utilisez les canaux simulés que le module exporte déjà :

```typescript
import { MockEmailChannel, MockSMSChannel, MockPushChannel }
  from '@omnitron-dev/titan-notifications';

NotificationsModule.forRoot({
  channels: [new MockEmailChannel(), new MockSMSChannel(), new MockPushChannel()],
  enableInApp: false,
})
```

Les canaux simulés enregistrent chaque livraison afin que vous puissiez effectuer des assertions dans vos tests :

```typescript
const emailMock = new MockEmailChannel();
await notify.send({ userId, email }, { template: 'welcome', data: { name } });
expect(emailMock.deliveries).toHaveLength(1);
expect(emailMock.deliveries[0].to).toBe('ada@example.com');
```

### titan-pm {#titan-pm}

Définissez `testing.useMockSpawner: true` pour remplacer le spawner réel par un
mock qui exécute les classes worker dans le même processus :

```typescript
ProcessManagerModule.forRoot({
  isolation: 'worker',
  testing:   { useMockSpawner: true },
})
```

Le spawner simulé exécute les classes décorées par `@Process` dans le même processus afin que
les tests ne paient pas le coût des worker threads.

### titan-ratelimit {#titan-ratelimit}

Créez un stub pour `consume` / `enforce` dans vos tests unitaires :

```typescript
const fakeRate = {
  consume: vi.fn(async () => ({ allowed: true, remaining: 99, resetAt: Date.now() + 60_000 })),
  enforce: vi.fn(),
  getStatus: vi.fn(async () => ({ allowed: true, remaining: 99, resetAt: 0 })),
  reset:   vi.fn(),
};
```

Pour les tests d'intégration avec une limitation réelle, utilisez `storageType: 'memory'`
et l'option de petite fenêtre pour éviter d'attendre :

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

Créez un stub du service pour les tests unitaires :

```typescript
const fakeDiscovery = {
  registerNode:        vi.fn(async () => {}),
  deregisterNode:      vi.fn(async () => {}),
  getActiveNodes:      vi.fn(async () => [{ nodeId: 'test-node', address: 'http://localhost' }]),
  findNodesByService:  vi.fn(async () => []),
  isNodeActive:        vi.fn(async () => true),
};
```

Pour les tests d'intégration, pointez vers un Redis transitoire (Docker Compose
ou `ioredis-mock`).

### titan-scheduler {#titan-scheduler}

Le planificateur accepte une option par tâche `disabled: true` pour l'enregistrer
sans démarrage automatique :

```typescript
@Cron(CronExpression.EVERY_HOUR, { disabled: true })
async myJob() { /* … */ }
```

Dans les tests, invoquez manuellement la tâche enregistrée :

```typescript
const job = scheduler.getJob('TaskService.myJob');
await job!.handler();   // invoke without waiting for cron
```

Ou invoquez directement la méthode sous-jacente — le décorateur n'empêche
pas les appels directs.

### titan-telemetry-relay {#titan-telemetry-relay}

Utilisez le mode `'aggregator'` avec un `TelemetryAggregator` en mémoire
pour vos assertions :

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

## Modèles génériques {#generic-patterns}

### Un mock par test, non partagé {#one-mock-per-test-not-shared}

Un `FakeCache` partagé entre les tests exposera les données des uns aux autres. Utilisez
`beforeEach` pour fournir à chaque test une nouvelle instance factice.

### `disableGracefulShutdown: true` {#disablegracefulshutdown-true}

Les tests d'intégration démarrent de nombreuses instances d'`Application`. Sans cet
indicateur, chaque test installe des gestionnaires SIGTERM qui entrent en conflit les uns avec les
autres.

```typescript
const app = await Application.create({
  modules: [/* … */],
  disableGracefulShutdown: true,
});
```

### Tests multi-runtimes {#cross-runtime-testing}

`@omnitron-dev/testing` couvre les aspects multi-runtimes (Node / Bun /
Deno). Si votre module doit être distribué pour ces trois environnements, exécutez le même fichier
de test sur chaque runtime via le harnais du paquet.

## Anti-patterns {#anti-patterns}

- **Tout simuler.** Un test où chaque dépendance est simulée teste
  le test, pas le code. Simulez ce qui est lent, externe ou peu fiable ;
  utilisez de vraies instances pour le reste.
- **État factice partagé entre les tests.** Utilisez `beforeEach` pour réinitialiser.
- **Un vrai Redis / Postgres par test unitaire.** Lancez-le une fois par suite
  de tests (`beforeAll`) ; réinitialisez entre les tests.
- **Tester le framework.** Vérifier que « `@Inject` fonctionne » relève de la
  responsabilité du framework. Testez plutôt le comportement de votre code à travers lui.

## Voir aussi {#see-also}

- [Tests / Vue d'ensemble](./overview.md) — la pyramide de tests
- [Tests / Surcharges DI](./di-overrides.md) — remplacer des fournisseurs
- [Tests / Intégration](./integration.md) — une véritable `Application`
  avec des implémentations factices sélectives
