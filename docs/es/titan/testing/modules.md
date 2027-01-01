---
sidebar_position: 4
id: "es/titan/testing/modules"
slug: "/es/docs/titan/testing/modules"
title: "Pruebas de módulos"
description: "Cómo simular cada módulo del ecosistema en pruebas unitarias y de integración."
locale: "es"
canonicalId: "titan/testing/modules"
canonicalSha256: "88745bd128c4eec4"
---

# Pruebas de módulos {#testing-modules}

Las páginas a nivel de framework cubren la pirámide de pruebas ([Descripción general](./overview.md))
y los mocks basados en inyección de dependencias ([Sobrescrituras de DI](./di-overrides.md)). Esta página
aborda cada módulo por separado: el mock mínimo que permite que el código bajo prueba
se ejecute sin el backend real.

La regla general sigue siendo la misma: las pruebas unitarias instancian la clase
con dependencias simuladas; las pruebas de integración arrancan una `Application` real
reemplazando la infraestructura pesada mediante un módulo de pruebas,
`app.register(token, def, { override: true })` o `createTestModule`
(consulta [Sobrescrituras de DI](./di-overrides.md) — `Application.create({ providers })`
añade proveedores raíz sin `{ override: true }` y lanza
`DuplicateRegistrationError` en los tokens que ya haya registrado un módulo).

## Módulos integrados {#built-in-modules}

### ConfigModule {#configmodule}

La mayoría de las pruebas solo necesitan valores de configuración. Omite el cargador real y proporciona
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

Para pruebas de integración con un `ConfigModule` real, utiliza la
fuente `'object'`:

```typescript
ConfigModule.forRoot({
  sources: [{ type: 'object', data: { database: { url: 'postgres://test' } } }],
})
```

### LoggerModule {#loggermodule}

El framework incluye `createNullLogger()` exactamente para este caso:

```typescript
import { createNullLogger } from '@omnitron-dev/titan/module/logger';

const logger = createNullLogger();   // discards everything
```

Para pruebas que verifican llamadas de registro, utiliza un logger espía:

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

El fake anterior está tipado contra `IAuthContext` de
`@omnitron-dev/titan-auth`: `{ userId, role, tenantId, isServiceRole,
claims }`, todos obligatorios. Existen otros dos y no son intercambiables:

| Tipo | Dónde | Estructura |
| ---- | ----- | ---------- |
| `IAuthContext` | `@omnitron-dev/titan-auth` | `role: string`, más `tenantId`, `isServiceRole`, `claims` — todos obligatorios |
| `IAuthContext` | titan `netron/interfaces/core-types` | `roles?: string[]`, `permissions?`, `claims?` — todos opcionales |
| `AuthContext`  | titan `netron/auth/types` | `roles: string[]`, `permissions: string[]`, `scopes?`, `token?` |

Una versión anterior de este ejemplo escribía `{ userId, roles: ['user'] }`
— correcto para las estructuras de netron, incorrecto para el tipo que importaba. Si un
literal de contexto no pasa la verificación de tipos, comprueba cuál de los tres tienes
antes de añadir un cast; el cast es la forma en que la discrepancia llega al tiempo de ejecución.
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

Para servicios que dependen de una caché, un fake respaldado por `Map` cubre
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
con una caché en memoria es más limpia que simularla:

```typescript
const app = await Application.create({
  modules: [TitanCacheModule.forRoot({ maxSize: 100, defaultTtl: 60 })],
  providers: [/* your service */],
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

El patrón más habitual: crea un stub de `withLock` para ejecutar el callback
o bien omitirlo.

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

Las pruebas deberían conectarse a una base de datos **real** — incluso un SQLite transitorio —
porque la mayoría de los errores residen en el SQL, no en el código circundante.

```typescript
TitanDatabaseModule.forRoot({
  connection: {
    dialect:    'sqlite',
    connection: ':memory:',
    migrationsPath: './migrations',
  },
})
```

Ejecuta las migraciones en `beforeAll`; restablece el estado entre pruebas mediante un archivo de BD
nuevo o una limpieza de tipo `TRUNCATE`.

Para pruebas unitarias de un servicio que depende de un repositorio, simula el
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

`EventsService` funciona sin problemas en pruebas con una instancia nueva en proceso
— no hace falta mock:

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
TitanHealthModule.forRoot({
  enableMemoryIndicator: false,
  indicators: [class extends FakeHealthIndicator {}],   // or register at runtime
});

// In test:
fake.status = 'unhealthy';
expect(await healthService.isReady()).toBe(false);
```

### titan-metrics {#titan-metrics}

Para pruebas, un servicio de métricas no-op suele ser suficiente:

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

Para pruebas que verifican llamadas de métricas:

```typescript
expect(fakeMetrics.recordTyped).toHaveBeenCalledWith(
  'counter', 'users.created.total', { source: 'web' }, 1,
);
```

### titan-notifications {#titan-notifications}

Usa los canales simulados que el módulo ya exporta:

```typescript
import { MockEmailChannel, MockSMSChannel, MockPushChannel }
  from '@omnitron-dev/titan-notifications';

NotificationsModule.forRoot({
  channels: [new MockEmailChannel(), new MockSMSChannel(), new MockPushChannel()],
  enableInApp: false,
})
```

Los canales simulados registran cada entrega para que puedas verificarla en las pruebas:

```typescript
const emailMock = new MockEmailChannel();
await notify.send({ userId, email }, { template: 'welcome', data: { name } });
expect(emailMock.deliveries).toHaveLength(1);
expect(emailMock.deliveries[0].to).toBe('ada@example.com');
```

### titan-pm {#titan-pm}

Establece `testing.useMockSpawner: true` para reemplazar el spawner real por un
mock que ejecuta clases de worker en el mismo proceso:

```typescript
ProcessManagerModule.forRoot({
  isolation: 'worker',
  testing:   { useMockSpawner: true },
})
```

El spawner simulado ejecuta las clases decoradas con `@Process` en el propio proceso para que
las pruebas no paguen el coste de los hilos de worker.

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

El programador acepta la opción `disabled: true` por tarea para registrarla
sin iniciarla automáticamente:

```typescript
@Cron(CronExpression.EVERY_HOUR, { disabled: true })
async myJob() { /* … */ }
```

En las pruebas, invoca manualmente la tarea registrada:

```typescript
const job = scheduler.getJob('TaskService.myJob');
await job!.handler();   // invoke without waiting for cron
```

O invoca el método subyacente directamente — el decorador no
impide las llamadas directas.

### titan-telemetry-relay {#titan-telemetry-relay}

Usa el modo `'aggregator'` con un `TelemetryAggregator` en memoria
para las aserciones:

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

## Patrones genéricos {#generic-patterns}

### Un mock por prueba, sin compartir {#one-mock-per-test-not-shared}

Un `FakeCache` compartido entre pruebas verá los datos de unas en otras. Usa
`beforeEach` para darle a cada prueba un fake limpio.

### `processHandlers: false` y `disableGracefulShutdown: true` {#disablegracefulshutdown-true}

Las pruebas de integración arrancan muchas instancias de `Application`. Establece
`processHandlers: false` para que las aplicaciones de prueba no vinculen manejadores globales de proceso
`SIGTERM`/`SIGINT`/`SIGHUP` ni de errores fatales (que de otro modo se pisarían entre
sí), y opcionalmente establece `disableGracefulShutdown: true` para omitir
el registro de las tareas de apagado predeterminadas de Titan:

```typescript
const app = await Application.create({
  modules:                 [/* … */],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

### Pruebas entre runtimes {#cross-runtime-testing}

`@omnitron-dev/testing` cubre aspectos entre runtimes (Node / Bun /
Deno). Si tu módulo debe distribuirse para los tres, ejecuta el mismo archivo de
pruebas en cada runtime mediante el harness del paquete.

## Antipatrones {#anti-patterns}

- **Simularlo todo.** Una prueba en la que cada dependencia está simulada prueba
  la propia prueba, no el código. Simula lo lento / externo / poco fiable;
  usa instancias reales para el resto.
- **Estado fake compartido entre pruebas.** Usa `beforeEach` para restablecerlo.
- **Redis / Postgres real por cada prueba unitaria.** Levántalo una sola vez por suite de
  pruebas (`beforeAll`); restablece los datos entre pruebas.
- **Probar el framework.** «¿Funciona `@Inject`?» es responsabilidad del
  framework. Prueba el comportamiento de tu código a través de él.

## Véase también {#see-also}

- [Pruebas / Descripción general](./overview.md) — la pirámide de pruebas
- [Pruebas / Sobrescrituras de DI](./di-overrides.md) — reemplazo de proveedores
- [Pruebas / Integración](./integration.md) — `Application` real
  con fakes selectivos
