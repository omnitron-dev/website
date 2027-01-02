---
sidebar_position: 3
id: "es/testing/integration"
slug: "/es/docs/testing/integration"
title: "Patrones de integración"
description: "Application real, límites simulados: las recetas que escalan."
locale: "es"
canonicalId: "testing/integration"
canonicalSha256: "b628d40c5a78e59e"
---

# Patrones de integración {#integration-patterns}

La capa de integración es donde se esconde aproximadamente el 70 % de los errores. Los módulos se conectan entre sí con inyección de dependencias (DI) real, pero los servicios externos (base de datos, servicio de correo, proveedor de pagos, S3) se simulan. Esta es la capa con la mayor relación señal-ruido.

## El patrón base {#the-base-pattern}

```typescript
import { describe, beforeEach, afterEach, it, expect } from 'vitest';
import { Application } from '@omnitron-dev/titan';
import { AppModule } from '../src/app.module.js';

describe('user invite flow', () => {
  let app: Application;

  beforeEach(async () => {
    app = new Application({
      processHandlers: false,
      disableGracefulShutdown: true,
    });
    await app.registerModule(AppModule);
    app.register(MAILER_TOKEN, { useClass: FakeMailer }, { override: true });
    app.register(PAYMENT_PROVIDER, { useClass: FakeProvider }, { override: true });
    await app.start();
  });

  afterEach(async () => {
    await app.stop();
  });

  it('happy path', async () => {
    const users = app.resolve(UsersService);
    const mailer = app.resolve(MAILER_TOKEN) as FakeMailer;

    await users.invite({ email: 'a@b.c' });

    expect(mailer.sent).toMatchObject([{ to: 'a@b.c', template: 'invite' }]);
  });
});
```

Piezas:

- **`Application` con `registerModule` + `app.register(..., { override: true })`**
  conecta clases decoradas con `@Module` y fábricas `DynamicModule` (`forRoot`,
  `forTest`) con DI completa y hooks de ciclo de vida. Usa `createTestModule` de
  `@omnitron-dev/testing/titan` únicamente para objetos `IModule` planos de Nexus (por
  ejemplo, `createModule({ name, providers, imports })`) y anulaciones de proveedores
  solo a nivel de contenedor: `createTestModule` llama a `Container.loadModule` directamente
  y no lee metadatos del decorador `@Module` ni descriptores `DynamicModule`
  sin una propiedad `.name` (consulta la
  [advertencia sobre `createTestModule`](./testing-package.md#createtestmoduleoptions--testmodule)).
- **`app.register(token, definition, { override: true })`** reemplaza
  los servicios de límites externos antes de `app.start()`. (Pasar `providers` a
  `Application.create({ modules, providers })` registra proveedores raíz
  adicionales sin `{ override: true }` y lanza `DuplicateRegistrationError`
  si un módulo ya registró ese token).
- **`app.resolve(...)`** extrae cualquier proveedor, incluidos los simulados (fakes), para que una prueba pueda
  inspeccionar qué se llamó.
- **`app.stop()`** libera el contenedor y ejecuta los hooks de desmontaje de forma limpia.

El aislamiento de transacciones no forma parte de esta API: configúralo en tus propios
`beforeEach`/`afterEach` alrededor de la conexión que resuelve tu módulo, o
asigna a cada worker su propia base de datos (ver más abajo).

## Patrones de simulación (fakes) {#fake-patterns}

### Servicio de correo simulado {#fake-mailer}

```typescript
class FakeMailer implements IMailer {
  public sent: SentMessage[] = [];

  async send(msg: SentMessage) {
    this.sent.push(msg);
  }
}
```

Simplemente registra las llamadas. Realiza aserciones sobre `sent` después de la acción.

### Reloj simulado {#fake-clock}

```typescript
import { vi } from 'vitest';

beforeEach(() => vi.useFakeTimers());
afterEach(()  => vi.useRealTimers());

it('respects backoff', async () => {
  const promise = withRetry(() => failOnce());
  await vi.advanceTimersByTimeAsync(500);
  await vi.advanceTimersByTimeAsync(1_000);
  expect(await promise).toBe('success');
});
```

Usa temporizadores simulados para **cualquier cosa que dependa del tiempo**: backoff,
TTL, cron, debounce. Los relojes reales hacen que las pruebas sean lentas e inestables.

### HTTP externo simulado (stub) {#stubbed-external-http}

```typescript
import { setupServer } from 'msw/node';
import { http, HttpResponse } from 'msw';

const server = setupServer(
  http.get('https://api.partner.example/v1/users/:id', () =>
    HttpResponse.json({ id: 'remote-1', email: 'partner@x.com' })),
);

beforeAll(() => server.listen());
afterEach(() => server.resetHandlers());
afterAll(()  => server.close());
```

[`msw`](https://mswjs.io/) intercepta en la capa de red
sin modificar el código de la aplicación.

## Aislamiento y limpieza de base de datos {#transaction-rollback-in-detail}

Usa `DatabaseTestingModule.forTest(...)` y `DatabaseTestingService` de
`@omnitron-dev/testing/titan` cuando una suite necesite limpieza de esquemas repetible,
carga inicial de datos (seeding) o esquemas aislados por suite:

```typescript
import { Application } from '@omnitron-dev/titan';
import {
  DatabaseTestingModule,
  DATABASE_TESTING_SERVICE,
  type DatabaseTestingService,
} from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

// Load DynamicModules (`forTest` / `forRoot`) and `@Module` classes through
// `Application.create(...)`, not `createTestModule(...)`.
const app = await Application.create({
  modules: [
    DatabaseTestingModule.forTest({
      connection: { dialect: 'postgres', connection: process.env.TEST_POSTGRES_URL! },
      autoClean: true,
      preserveTables: ['migrations'],
    }),
    AppModule,
  ],
  processHandlers: false,
  disableGracefulShutdown: true,
});

// DATABASE_TESTING_SERVICE is registered with an async factory — resolve with resolveAsync()
// (synchronous `resolve()` throws AsyncResolutionError).
const dbTesting = await app.container.resolveAsync(DATABASE_TESTING_SERVICE) as DatabaseTestingService;
await dbTesting.initialize();
```

Llama a `await dbTesting.beforeEach()` y `await dbTesting.afterEach()` en tus
hooks de prueba para limpiar y, opcionalmente, volver a poblar tablas entre pruebas, y llama a
`await dbTesting.afterAll()` en el desmontaje. Cuando una prueba envuelve sus propias consultas
de PostgreSQL dentro de una transacción, `dbTesting.createSavepoint('sp1')` y
`dbTesting.rollbackToSavepoint('sp1')` revierten cambios anidados sin
truncar toda la base de datos. `assertDatabaseHas`, `assertDatabaseMissing`
y `assertDatabaseCount` devuelven `Promise<boolean>` y nunca lanzan errores por sí
solos: envuélvelos siempre en `expect(await dbTesting.assertDatabaseHas(...)).toBe(true)`.

**Advertencia**: el aislamiento con alcance de transacción solo cubre consultas en esa misma
conexión; las pruebas que abarcan múltiples conexiones no verán escrituras no confirmadas
entre transacciones. Mueve esas pruebas a E2E o espera a
`DatabaseTestingModule.createIsolatedModule()`, que devuelve
`Promise<{ module, service?, cleanup }>`.

## Prueba de ciclo de vida {#lifecycle-test}

```typescript
import { Application } from '@omnitron-dev/titan';
import { Module } from '@omnitron-dev/titan/decorators';
import type { IModule } from '@omnitron-dev/titan/nexus';

it('runs lifecycle hooks in module order', async () => {
  const calls: string[] = [];

  @Module({ providers: [] })
  class AModule implements IModule {
    readonly name = 'A';
    async onStart() { calls.push('A'); }
  }

  @Module({ imports: [AModule], providers: [] })
  class BModule implements IModule {
    readonly name = 'B';
    async onStart() { calls.push('B'); }
  }

  const app = await Application.create({
    modules:                 [AModule, BModule],
    disableGracefulShutdown: true,
    processHandlers:         false,
  });
  await app.start();

  try {
    expect(calls).toEqual(['A', 'B']);
  } finally {
    await app.stop();
  }
});
```

Comprueba el orden del ciclo de vida, la ejecución de hooks y la liberación en el desmontaje.

## Integración con base de datos {#database-integration}

### SQLite en memoria {#in-memory-sqlite}

Usa `createTestDatabase` o `withTestDatabase` de `@omnitron-dev/testing/titan`
con `forceSqlite: true` cuando quieras SQLite en memoria rápido y sin dependencias:

```typescript
import { Application } from '@omnitron-dev/titan';
import { withTestDatabase, DatabaseTestingModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

await withTestDatabase({ dialect: 'sqlite', forceSqlite: true }, async (ctx) => {
  const app = await Application.create({
    modules: [
      DatabaseTestingModule.forTest({ connection: ctx.connection, autoClean: true }),
      AppModule,
    ],
    processHandlers: false,
    disableGracefulShutdown: true,
  });
  await app.start();
  try {
    // Run assertions against ctx.connection
  } finally {
    await app.stop();
  }
});
```

Úsalo cuando:
- Las pruebas son principalmente de lectura y no se ejercitan características específicas
  de Postgres.
- La velocidad > el realismo.

Sin `forceSqlite: true`, `createTestDatabase({ dialect: 'postgres' })`
inicia automáticamente un contenedor Docker cuando Docker está disponible y recurre a
SQLite en memoria en caso contrario (pasa `requireDocker: true` para fallar en lugar de
recurrir al respaldo).

### Postgres real {#real-postgres}

Usa un Postgres real cuando importen RLS, triggers, bloqueos consultivos (advisory locks) o consultas
jsonb, o cuando el esquema sea específico de Postgres. El stack de pruebas
compartido es accesible mediante los helpers de entorno:

```typescript
import { Application } from '@omnitron-dev/titan';
import { TEST_POSTGRES_URL } from '@omnitron-dev/testing/env';

const app = new Application({
  processHandlers: false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(DATABASE_URL_TOKEN, { useValue: TEST_POSTGRES_URL }, { override: true });
await app.start();
```

### Base de datos de pruebas gestionada con Docker {#docker-managed-test-db}

Cuando una suite necesite su propia instancia en lugar del stack compartido:

```typescript
import { Application } from '@omnitron-dev/titan';
import { DatabaseTestManager, type DockerContainer } from '@omnitron-dev/testing/docker';

let postgres: DockerContainer;
let app: Application;

beforeAll(async () => {
  postgres = await DatabaseTestManager.createPostgresContainer({ port: 'auto' });
}, 60_000);

afterAll(async () => {
  await postgres.cleanup();
});

beforeEach(async () => {
  const port = postgres.ports.get(5432);
  // Default createPostgresContainer credentials are testuser / testpass / testdb
  app = new Application({
    processHandlers: false,
    disableGracefulShutdown: true,
  });
  await app.registerModule(AppModule);
  app.register(
    DATABASE_URL_TOKEN,
    { useValue: `postgresql://testuser:testpass@localhost:${port}/testdb` },
    { override: true },
  );
  await app.start();
});
```

`port: 'auto'` solicita al sistema operativo un puerto libre y es lo que permite que varias
suites se ejecuten en paralelo; un puerto fijo hace que colisionen y el
fallo indica un puerto que la prueba nunca eligió.

## Pruebas de integración con Netron {#netron-integration-tests}

```typescript
import { Application } from '@omnitron-dev/titan';
import { NetronClient } from '@omnitron-dev/netron-browser';

describe('end-to-end users service', () => {
  let app: Application;
  let client: NetronClient;

  beforeEach(async () => {
    app = await Application.create({
      modules:                 [AppModule],
      disableGracefulShutdown: true,
      processHandlers:         false,
    });
    await app.start();

    // Register the transport server with `port: 0` and read back the port
    // the OS assigned — the server reports the port it bound, not the one
    // it was asked for.
    const port = app.netron.transportServers.get('http')!.port!;
    client = new NetronClient({ url: `http://localhost:${port}` });
    await client.connect();
  });

  afterEach(async () => {
    await client.disconnect();
    await app.stop();
  });

  it('returns a user over the wire', async () => {
    const users = client.service<UsersService>('users');
    const u     = await users.findById('u_42');
    expect(u.email).toBe('a@b.c');
  });
});
```

Esta es la prueba de integración de mayor valor: formato de transmisión real,
serialización real, autenticación real y middleware real. Detecta una
gran variedad de errores que las pruebas con RPC simulado pasan por alto.

## Aserciones basadas en eventos {#event-driven-assertions}

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

it('fires user.created after invite', async () => {
  const bus = app.resolve(EVENT_BUS_TOKEN);
  const users = app.resolve(UsersService);

  const eventPromise = waitForEvents(bus, ['user.created'], 2_000);
  await users.invite({ email: 'a@b.c' });

  const [user] = await eventPromise;
  expect(user.email).toBe('a@b.c');
});
```

`waitForEvents` se resuelve con un payload por nombre de evento, en el orden
solicitado. Configura la espera **antes** de desencadenar la acción para evitar condiciones de carrera.
`createEventSpy(bus, 'user.created')` es la alternativa cuando quieres
inspeccionar todo lo que se emitió en lugar de esperar solo el primero.

## Rutas personalizadas {#custom-routes}

Las rutas personalizadas junto con RPC necesitan sus propias pruebas:

```typescript
it('serves images via /render/image/*', async () => {
  await app.start();
  const port = app.netron.transportServers.get('http')!.port!;

  const r = await fetch(`http://localhost:${port}/render/image/bucket-1/photo.jpg?width=200`);
  expect(r.status).toBe(200);
  expect(r.headers.get('content-type')).toBe('image/webp');
});
```

Haz la petición a la ruta con un `fetch` simple; realiza aserciones sobre el estado, las cabeceras
y el cuerpo.

## Presupuesto de velocidad {#speed-budget}

Para que una suite de integración siga siendo rápida:

| Nivel | Presupuesto por prueba |
| ---- | --------------- |
| Módulo básico | <50 ms |
| Con BD en memoria | <100 ms |
| Con rollback de Postgres | <200 ms |
| Con ida y vuelta HTTP real | <500 ms |
| Con arranque de Docker | excluido de la suite común |

Si superas esos límites, probablemente estés probando demasiado en una sola
prueba: divídela o llévala a E2E.

## Consideraciones de CI {#ci-considerations}

- **Paralelismo**: Vitest crea procesos (forks) por archivo. Las pruebas dentro de un mismo archivo
  comparten proceso; las pruebas entre archivos distintos no. Mantén al mínimo el estado
  a nivel de archivo.
- **Conexiones a la BD**: limita el tamaño del pool en la configuración de pruebas; muchos
  workers en paralelo + un pool grande = agotamiento de conexiones.
- **Reutilización de contenedores**: en CI, prefiere reutilizar contenedores Docker
  entre ejecuciones (márcalos con un nombre conocido y no los detengas automáticamente).
- **Actualizaciones de snapshots**: protégelas detrás de un `pnpm test --update` explícito;
  nunca las actualices automáticamente en CI.

## Buenas prácticas {#best-practices}

- **Una prueba, un comportamiento.** Una prueba que falla debe señalar un
  único cambio.
- **DI real en integración**, no stubs. Los stubs de DI enmascaran errores de
  conexión.
- **Ciclo de vida real de Application**, no hooks simulados.
- **Anula en los límites**: servicio de correo, proveedor de pagos, APIs de
  terceros. No anules servicios internos.
- **Simula el reloj**, nunca uses sleep.

## Antipatrones {#anti-patterns}

- **Hacer aserciones sobre la salida de logs.** Los logs cambian; haz aserciones sobre el
  estado observable.
- **Hacer aserciones sobre el estado privado.** Usa APIs públicas para introspeccionar.
- **Acoplar el orden de las pruebas.** Cada prueba debe funcionar de forma independiente.
- **Compartir la aplicación entre pruebas** sin el restablecimiento adecuado. Las fugas de
  estado entre pruebas son insidiosas.
- **Pruebas de snapshot para salidas no deterministas.** Marcas de tiempo,
  IDs, hashes: exclúyelos o sanéalos.

## Véase también {#see-also}

- [Resumen de pruebas](./index.md)
- [Paquete de pruebas](./testing-package.md) — `createTestModule` y API de pruebas de base de datos
- [Pruebas de componentes React](./react.md)
- [Pruebas entre entornos de ejecución](./cross-runtime.md)
- [Titan / Pruebas / Anulaciones de DI](../titan/testing/di-overrides.md)
