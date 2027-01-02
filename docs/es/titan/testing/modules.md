---
sidebar_position: 4
id: "es/titan/testing/modules"
slug: "/es/docs/titan/testing/modules"
title: "Pruebas de módulos"
description: "Cómo simular cada módulo del ecosistema en pruebas unitarias y de integración."
locale: "es"
canonicalId: "titan/testing/modules"
canonicalSha256: "829fce8a1c9a9abf"
---

# Pruebas de módulos {#testing-modules}

Las páginas a nivel de framework cubren la pirámide de pruebas ([Descripción general](./overview.md))
y el mocking basado en DI ([Sobrescrituras de DI](./di-overrides.md)). Esta página
aborda cada módulo por separado: el mock mínimo que permite que tu código bajo prueba
se ejecute sin el backend real.

La regla general sigue siendo la misma: las pruebas unitarias instancian la clase
con dependencias simuladas; las pruebas de integración arrancan una `Application` real
reemplazando la infraestructura pesada mediante un módulo de prueba,
`app.register(token, def, { override: true })` o `createTestModule`
(consulta [Sobrescrituras de DI](./di-overrides.md) — `Application.create({ providers })`
agrega proveedores raíz sin `{ override: true }` y lanza
`DuplicateRegistrationError` sobre tokens ya registrados por un módulo).

## Módulos integrados {#built-in-modules}

### ConfigModule {#configmodule}

La mayoría de las pruebas solo necesitan valores de configuración. Omite el cargador real; proporciona
los valores directamente:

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

Para pruebas de integración con un `ConfigModule` real, usa la fuente
`'object'`:

```typescript
ConfigModule.forRoot({
  sources: [{ type: 'object', data: { database: { url: 'postgres://test' } } }],
})
```

### LoggerModule {#loggermodule}

El framework incluye `createNullLogger()` para este caso exacto:

```typescript
import { createNullLogger } from '@omnitron-dev/titan/module/logger';

const logger = createNullLogger();   // discards everything
```

Para pruebas que realizan aserciones sobre las llamadas de registro, usa un logger espía:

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

## Módulos oficiales {#official-modules}

### titan-auth {#titan-auth}

Simula `JWTService` para omitir la firma real:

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

:::caution{title="Tres contextos de autenticación diferentes comparten estos nombres"}

El falso anterior está tipado contra `IAuthContext` de
`@omnitron-dev/titan-auth`: `{ userId, role, tenantId, isServiceRole,
claims }`, todos obligatorios. Existen otros dos y no son intercambiables:

| Tipo | Dónde | Estructura |
| ---- | ----- | ---------- |
| `IAuthContext` | `@omnitron-dev/titan-auth` | `role: string`, además de `tenantId`, `isServiceRole`, `claims` — todos obligatorios |
| `IAuthContext` | titan `netron/interfaces/core-types` | `roles?: string[]`, `permissions?`, `claims?` — todos opcionales |
| `AuthContext`  | titan `netron/auth/types` | `roles: string[]`, `permissions: string[]`, `scopes?`, `token?` |

Una versión anterior de este ejemplo escribía `{ userId, roles: ['user'] }`
— correcto para las estructuras de netron, incorrecto para la que importaba. Si un
literal de contexto no pasa la verificación de tipos, comprueba cuál de los tres tienes
antes de agregar un cast; el cast es la forma en que la discrepancia llega al tiempo de ejecución.
:::

Para pruebas del decorador `@RequireAuth`, proporciona un middleware simulado:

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

Para servicios que dependen de una caché, un falso respaldado por `Map` cubre
la mayoría de los casos:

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

Para probar el almacenamiento en caché mediante decoradores (`@Cacheable`), una prueba de integración
con una caché en memoria resulta más limpia que usar mocks:

```typescript
const app = await Application.create({
  modules: [TitanCacheModule.forRoot({ maxSize: 100, defaultTtl: 60 })],
  providers: [/* [MyService, { useClass: MyService }] tuples */],
});
```

### titan-redis {#titan-redis}

Para pruebas unitarias, crea un stub de la pequeña superficie que utiliza tu código:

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

Para pruebas de integración que ejercitan la semántica de Redis (Lua,
clustering), usa `ioredis-mock` o levanta Redis en Docker mediante
`pnpm test:up`.

### titan-lock {#titan-lock}

El patrón más común: crear un stub de `withLock` para ejecutar el callback
u omitirlo.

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

Para pruebas del decorador `@WithDistributedLock`, inyecta el mock bajo
`__lockService__`:

```typescript
const service = new MyScheduledTasks();
(service as any).__lockService__ = fakeLockUnlocked;
(service as any).loggerModule   = { logger: fakeLogger, child: () => fakeLogger };
await service.myJob();   // runs the body
```

### titan-database {#titan-database}

Las pruebas deben apuntar a una base de datos **real** — incluso un SQLite transitorio —
porque la mayoría de los errores viven en el SQL, no en el código circundante.

```typescript
TitanDatabaseModule.forRoot({
  connection: {
    dialect:    'sqlite',
    connection: ':memory:',
    migrationsPath: './migrations',
  },
})
```

Ejecuta las migraciones en `beforeAll`; restablece entre pruebas mediante un archivo de BD
nuevo o una limpieza estilo `TRUNCATE`.

Para hacer pruebas unitarias de un servicio que depende de un repositorio, simula el
repositorio directamente:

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

`EventsService` funciona bien en pruebas con una instancia nueva en proceso
— no se necesita ningún mock:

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

Usa `events.waitFor(name, timeout)` para aserciones deterministas:

```typescript
const promise = events.waitFor('user.created', 1000);
await service.create({ /* … */ });
const payload = await promise;
expect(payload.id).toBeDefined();
```

### titan-health {#titan-health}

Registra un indicador simulado que devuelva un estado controlable:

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

Para pruebas, un servicio de métricas sin operación (no-op) suele ser suficiente:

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

Para pruebas que realizan aserciones sobre llamadas a métricas:

```typescript
expect(fakeMetrics.recordTyped).toHaveBeenCalledWith(
  'counter', 'users_created_total', { source: 'web' }, 1,
);
```

### titan-notifications {#titan-notifications}

Usa los canales simulados que el módulo ya exporta:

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

Pasa la misma instancia de canal simulado a `NotificationsModule.forRoot` para poder
hacer aserciones sobre las entregas registradas en las pruebas:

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

Establece `testing.useMockSpawner: true` para cambiar el lanzador real por un
mock que ejecuta las clases worker en el mismo proceso:

```typescript
ProcessManagerModule.forRoot({
  isolation: 'worker',
  testing:   { useMockSpawner: true },
})
```

El lanzador simulado ejecuta las clases decoradas con `@Process` en proceso para que
las pruebas no paguen el costo de los hilos worker.

### titan-ratelimit {#titan-ratelimit}

Crea un stub de `consume` / `enforce` para pruebas unitarias:

```typescript
const fakeRate = {
  consume: vi.fn(async () => ({ allowed: true, remaining: 99, resetAt: Date.now() + 60_000 })),
  enforce: vi.fn(),
  getStatus: vi.fn(async () => ({ allowed: true, remaining: 99, resetAt: 0 })),
  reset:   vi.fn(),
};
```

Para pruebas de integración con limitación real, usa `storageType: 'memory'`
y la opción de ventana pequeña para evitar esperas:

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

Crea un stub del servicio para pruebas unitarias:

```typescript
const fakeDiscovery = {
  registerNode:        vi.fn(async () => {}),
  deregisterNode:      vi.fn(async () => {}),
  getActiveNodes:      vi.fn(async () => [{ nodeId: 'test-node', address: 'http://localhost' }]),
  findNodesByService:  vi.fn(async () => []),
  isNodeActive:        vi.fn(async () => true),
};
```

Para pruebas de integración, apunta a un Redis transitorio (Docker compose
o `ioredis-mock`).

### titan-scheduler {#titan-scheduler}

Mantén `@Cron` habilitado en la clase de tarea (establecer `{ disabled: true }` en
`@Cron` omite por completo el registro del trabajo) y deshabilita los temporizadores automáticos a nivel
de módulo con `SchedulerModule.forRoot({ enabled: false })`:

```typescript
@Cron(CronExpression.EVERY_HOUR)
async myJob() { /* … */ }
```

En las pruebas, dispara el trabajo registrado explícitamente mediante `triggerJob(name)`:

```typescript
await scheduler.triggerJob('TaskService.myJob');   // invoke without waiting for cron
```

O invoca el método subyacente directamente — el decorador no
impide las llamadas directas.

### titan-telemetry-relay {#titan-telemetry-relay}

Usa el modo `'aggregator'` con un `TelemetryAggregator` en memoria
para las aserciones:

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

## Patrones genéricos {#generic-patterns}

### Un mock por prueba, no compartido {#one-mock-per-test-not-shared}

Un `FakeCache` compartido entre pruebas verá los datos de las demás. Usa
`beforeEach` para darle a cada prueba un falso nuevo.

### `processHandlers: false` y `disableGracefulShutdown: true` {#disablegracefulshutdown-true}

Las pruebas de integración arrancan muchas instancias de `Application`. Establece
`processHandlers: false` para que las aplicaciones de prueba no enlacen manejadores globales de proceso
`SIGTERM`/`SIGINT`/`SIGHUP` ni de errores fatales (que de otro modo se pisarían entre sí),
y opcionalmente establece `disableGracefulShutdown: true` para omitir
la inicialización de las tareas de apagado predeterminadas de Titan:

```typescript
const app = await Application.create({
  modules:                 [/* … */],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

### Pruebas entre runtimes {#cross-runtime-testing}

`@omnitron-dev/testing` cubre aspectos entre runtimes (Node / Bun /
Deno). Si tu módulo necesita publicarse para los tres, ejecuta el mismo archivo
de prueba contra cada runtime mediante el arnés del paquete.

## Antipatrones {#anti-patterns}

- **Simular todo.** Una prueba en la que cada dependencia está simulada prueba
  la prueba, no el código. Simula lo lento / externo / poco fiable;
  usa instancias reales para el resto.
- **Estado falso compartido entre pruebas.** Usa `beforeEach` para restablecer.
- **Redis / Postgres real por prueba unitaria.** Levántalo una vez por suite
  de pruebas (`beforeAll`); restablece entre pruebas.
- **Probar el framework.** "¿Funciona `@Inject`?" es trabajo del
  framework. Prueba el comportamiento de tu código a través de él.

## Véase también {#see-also}

- [Pruebas / Descripción general](./overview.md) — la pirámide de pruebas
- [Pruebas / Sobrescrituras de DI](./di-overrides.md) — reemplazo de proveedores
- [Pruebas / Integración](./integration.md) — `Application` real
  con falsos selectivos
