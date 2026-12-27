---
sidebar_position: 3
id: "es/testing/integration"
slug: "/es/docs/testing/integration"
title: "Patrones de integración"
description: "Application real, límites simulados: las recetas que escalan."
locale: "es"
canonicalId: "testing/integration"
canonicalSha256: "3f61bffeb4e0d74e"
---

# Patrones de integración {#integration-patterns}

La capa de integración es donde se esconde aproximadamente el 70 % de los errores. Los módulos se conectan mediante inyección de dependencias (DI) real, pero los servicios externos (BD, mailer, proveedor de pagos, S3) se simulan. Esta es la capa con mayor relación señal-ruido.

## El patrón base {#the-base-pattern}

```typescript
import { describe, beforeEach, afterEach, it, expect } from 'vitest';
import { createTestModule, type TestModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

describe('user invite flow', () => {
  let mod: TestModule;

  beforeEach(() => {
    mod = createTestModule({
      modules: [AppModule],
      providers: [
        [MAILER_TOKEN, { useClass: FakeMailer }],
        [PAYMENT_PROVIDER, { useClass: FakeProvider }],
      ],
    });
  });

  afterEach(async () => {
    await mod.cleanup();
  });

  it('happy path', async () => {
    const container = mod.getContainer();
    const users = container.resolve(UsersService);
    const mailer = container.resolve(MAILER_TOKEN) as FakeMailer;

    await users.invite({ email: 'a@b.c' });

    expect(mailer.sent).toMatchObject([{ to: 'a@b.c', template: 'invite' }]);
  });
});
```

Piezas:

- **`createTestModule`** ensambla un contenedor a partir de tus módulos, sobrescrituras de proveedores y mocks. Llama a `createApplication()` sobre él cuando una prueba necesite el ciclo de vida completo de `Application` en lugar de solo el contenedor.
- **`providers`** recibe pares `[token, definition]` y reemplaza los servicios de límites externos por implementaciones simuladas (fakes). `mocks` recibe entradas `{ token, mock, spy? }` cuando quieres un objeto mock en lugar de una clase.
- **`getContainer().resolve(...)`** extrae cualquier dependencia, incluidas las simulaciones, para que una prueba pueda inspeccionar qué se invocó.
- **`cleanup()`** libera el contenedor y todo lo que haya iniciado.

El aislamiento transaccional no forma parte de esta API: configúralo en tu propio `beforeEach`/`afterEach` alrededor de la conexión que resuelve tu módulo, o asigna a cada worker su propia base de datos (ver más abajo).

## Patrones de simulación {#fake-patterns}

### Mailer simulado {#fake-mailer}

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

Usa temporizadores simulados para **cualquier cosa que dependa del tiempo**: backoff, TTL, cron, debounce. Los relojes reales hacen que las pruebas sean lentas e inestables.

### HTTP externo con stubs {#stubbed-external-http}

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

[`msw`](https://mswjs.io/) intercepta en la capa de red sin modificar el código de la aplicación.

## Aislamiento y limpieza de base de datos {#transaction-rollback-in-detail}

Usa `DatabaseTestingModule.forTest(...)` y `DatabaseTestingService` de `@omnitron-dev/testing/titan` cuando una suite necesite limpieza de esquema repetible, carga inicial de datos (seeding) o esquemas aislados por suite:

```typescript
import {
  createTestModule,
  DatabaseTestingModule,
  DATABASE_TESTING_SERVICE,
  type DatabaseTestingService,
} from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

const mod = createTestModule({
  modules: [
    DatabaseTestingModule.forTest({
      connection: { dialect: 'postgres', connection: process.env.TEST_POSTGRES_URL! },
      autoClean: true,
      preserveTables: ['migrations'],
    }),
    AppModule,
  ],
});

const dbTesting = mod.getContainer().resolve(DATABASE_TESTING_SERVICE) as DatabaseTestingService;
await dbTesting.initialize();
```

Llama a `await dbTesting.beforeEach()` y `await dbTesting.afterEach()` en los hooks de tus pruebas para limpiar y, opcionalmente, volver a poblar las tablas entre pruebas, y llama a `await dbTesting.afterAll()` en la fase de desmontaje. Cuando una prueba envuelve sus propias consultas PostgreSQL dentro de una transacción, `dbTesting.createSavepoint('sp1')` y `dbTesting.rollbackToSavepoint('sp1')` revierten los cambios anidados sin truncar toda la base de datos, mientras que `assertDatabaseHas`, `assertDatabaseMissing` y `assertDatabaseCount` verifican directamente las filas almacenadas.

**Advertencia**: el aislamiento con alcance de transacción solo cubre las consultas realizadas en esa misma conexión; las pruebas que abarcan múltiples conexiones no verán escrituras sin confirmar entre transacciones. Mueve esas pruebas a E2E o usa `DatabaseTestingModule.createIsolatedModule()`.

## Prueba de ciclo de vida {#lifecycle-test}

```typescript
import { createTestModule } from '@omnitron-dev/testing/titan';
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

  const mod = createTestModule({ modules: [new AModule(), new BModule()] });
  const app = await mod.createApplication();
  await app.start();

  expect(calls).toEqual(['A', 'B']);
  await mod.cleanup();
});
```

Verifica el orden del ciclo de vida, la ejecución de los hooks y la liberación de recursos durante la limpieza.

## Integración con base de datos {#database-integration}

### SQLite en memoria {#in-memory-sqlite}

Usa `createTestDatabase` o `withTestDatabase` de `@omnitron-dev/testing/titan` con `forceSqlite: true` cuando quieras SQLite en memoria rápido y sin dependencias:

```typescript
import { withTestDatabase, DatabaseTestingModule, createTestModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

await withTestDatabase({ dialect: 'sqlite', forceSqlite: true }, async (ctx) => {
  const mod = createTestModule({
    modules: [
      DatabaseTestingModule.forTest({ connection: ctx.connection, autoClean: true }),
      AppModule,
    ],
  });
  try {
    // Run assertions against ctx.connection
  } finally {
    await mod.cleanup();
  }
});
```

Úsalo cuando:
- Las pruebas realicen principalmente lecturas y no ejerciten características específicas de Postgres.
- Velocidad > realismo.

Sin `forceSqlite: true`, `createTestDatabase({ dialect: 'postgres' })` inicia automáticamente un contenedor Docker cuando Docker está disponible y recurre a SQLite en memoria en caso contrario (pasa `requireDocker: true` para fallar en lugar de usar el respaldo).

### Postgres real {#real-postgres}

Usa un Postgres real cuando importen RLS, triggers, bloqueos consultivos (advisory locks) o consultas `jsonb`, o cuando el esquema sea específico de Postgres. El stack de pruebas compartido es accesible mediante los helpers de entorno:

```typescript
import { TEST_POSTGRES_URL } from '@omnitron-dev/testing/env';

mod = createTestModule({
  modules: [AppModule],
  providers: [[DATABASE_URL_TOKEN, { useValue: TEST_POSTGRES_URL }]],
});
```

### Base de datos de pruebas gestionada con Docker {#docker-managed-test-db}

Cuando una suite necesite su propia instancia en lugar del stack compartido:

```typescript
import { DatabaseTestManager, type DockerContainer } from '@omnitron-dev/testing/docker';

let postgres: DockerContainer;

beforeAll(async () => {
  postgres = await DatabaseTestManager.createPostgresContainer({ port: 'auto' });
}, 60_000);

afterAll(async () => {
  await postgres.cleanup();
});

beforeEach(() => {
  const port = postgres.ports.get(5432);
  mod = createTestModule({
    modules: [AppModule],
    providers: [[DATABASE_URL_TOKEN, { useValue: `postgres://test:test@localhost:${port}/test` }]],
  });
});
```

`port: 'auto'` solicita al sistema operativo un puerto libre y es lo que permite ejecutar varias suites en paralelo: un puerto fijo provoca colisiones y el fallo indica un puerto que la prueba nunca eligió.

## Pruebas de integración de Netron {#netron-integration-tests}

```typescript
import { createTestModule } from '@omnitron-dev/testing/titan';
import { NetronClient } from '@omnitron-dev/netron-browser';
import type { Application } from '@omnitron-dev/titan';

describe('end-to-end users service', () => {
  let mod: TestModule;
  let app: Application;
  let client: NetronClient;

  beforeEach(async () => {
    mod = createTestModule({ modules: [AppModule] });
    app = await mod.createApplication();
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
    await mod.cleanup();
  });

  it('returns a user over the wire', async () => {
    const users = await client.service<UsersService>('users');
    const u     = await users.findById('u_42');
    expect(u.email).toBe('a@b.c');
  });
});
```

Esta es la prueba de integración de mayor valor: formato de red real, serialización real, autenticación real, middleware real. Detecta una enorme categoría de errores que las pruebas con RPC simulado pasan por alto.

## Aserciones basadas en eventos {#event-driven-assertions}

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

it('fires user.created after invite', async () => {
  const container = mod.getContainer();
  const bus = container.resolve(EVENT_BUS_TOKEN);
  const users = container.resolve(UsersService);

  const eventPromise = waitForEvents(bus, ['user.created'], 2_000);
  await users.invite({ email: 'a@b.c' });

  const [user] = await eventPromise;
  expect(user.email).toBe('a@b.c');
});
```

`waitForEvents` se resuelve con un payload por cada nombre de evento, en el orden solicitado. Configura la espera **antes** de desencadenar la acción para evitar condiciones de carrera. `createEventSpy(bus, 'user.created')` es la alternativa cuando quieres inspeccionar todo lo emitido en lugar de esperar al primer evento.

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

Llama a la ruta con un `fetch` simple; realiza aserciones sobre el estado, las cabeceras y el cuerpo.

## Presupuesto de velocidad {#speed-budget}

Para que una suite de integración siga siendo rápida:

| Nivel | Presupuesto por prueba |
| ----- | ---------------------- |
| Módulo básico | <50 ms |
| Con BD en memoria | <100 ms |
| Con rollback en Postgres | <200 ms |
| Con ida y vuelta HTTP real | <500 ms |
| Con arranque de Docker | excluido de la suite común |

Si superas estos tiempos, probablemente estés probando demasiado en una sola prueba: divídela o llévala a E2E.

## Consideraciones para CI {#ci-considerations}

- **Paralelismo**: Vitest crea procesos separados (forks) por archivo. Las pruebas dentro de un mismo archivo comparten proceso; las pruebas entre archivos distintos no. Mantén el estado a nivel de archivo al mínimo.
- **Conexiones a BD**: limita el tamaño del pool en la configuración de pruebas; muchos workers en paralelo + un pool grande = agotamiento de conexiones.
- **Reutilización de contenedores**: en CI, prefiere reutilizar contenedores Docker entre ejecuciones (márcalos con un nombre conocido y desactiva la detención automática).
- **Actualización de snapshots**: restríngela detrás de un `pnpm test --update` explícito; nunca actualices snapshots automáticamente en CI.

## Buenas prácticas {#best-practices}

- **Una prueba, un comportamiento.** Una prueba fallida debe señalar un único cambio.
- **DI real en integración**, no stubs. Los stubs de DI ocultan errores de cableado.
- **Ciclo de vida real de `Application`**, no hooks simulados.
- **Sobrescribe en los límites**: mailer, proveedor de pagos, APIs de terceros. No sobrescribas servicios internos.
- **Simula el reloj**, nunca uses esperas (`sleep`).

## Antipatrones {#anti-patterns}

- **Realizar aserciones sobre la salida de logs.** Los logs cambian; haz aserciones sobre el estado observable.
- **Realizar aserciones sobre estado privado.** Usa APIs públicas para inspeccionar.
- **Acoplar el orden de las pruebas.** Cada prueba debe funcionar de forma independiente.
- **Compartir la app entre pruebas** sin restablecerla adecuadamente. Las fugas de estado entre pruebas son insidiosas.
- **Pruebas de snapshot para salidas no deterministas.** Marcas de tiempo, IDs, hashes: exclúyelos o sanéalos.

## Véase también {#see-also}

- [Resumen de pruebas](./index.md)
- [Paquete de pruebas](./testing-package.md) — `createTestModule` y API de pruebas de base de datos
- [Pruebas de componentes React](./react.md)
- [Pruebas multi-runtime](./cross-runtime.md)
- [Titan / Pruebas / Sobrescrituras de DI](../titan/testing/di-overrides.md)
