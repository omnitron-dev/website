---
sidebar_position: 3
id: "es/testing/integration"
slug: "/es/docs/testing/integration"
title: "Patrones de integración"
description: "Application real, límites simulados: las recetas que escalan."
locale: "es"
canonicalId: "testing/integration"
canonicalSha256: "e927caed7e9f97dc"
---

# Patrones de integración {#integration-patterns}

La capa de integración es donde se esconde ~70 % de los errores. Los módulos se conectan entre sí con DI real, pero los servicios externos (base de datos, servicio de correo, proveedor de pagos, S3) se simulan con fakes. Esta es la capa con mayor relación señal-ruido.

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

- **`createTestModule`** ensambla un contenedor a partir de tus módulos,
  sustituciones de proveedores y mocks. Llama a `createApplication()` sobre él cuando una
  prueba necesite el ciclo de vida completo de `Application` en lugar de solo el
  contenedor.
- **`providers`** recibe pares `[token, definition]` y reemplaza
  los servicios de límites externos por fakes. `mocks` recibe
  entradas `{ token, mock, spy? }` cuando quieres un objeto mock en lugar
  de una clase.
- **`getContainer().resolve(...)`** extrae cualquier dependencia, incluidos los
  fakes, para que una prueba pueda inspeccionar qué se llamó.
- **`cleanup()`** libera el contenedor y todo lo que haya iniciado.

El aislamiento transaccional no forma parte de esta API: configúralo en tu propio
`beforeEach`/`afterEach` alrededor de la conexión que resuelva tu módulo, o
asigna a cada worker su propia base de datos (consulta más abajo).

## Patrones con fakes {#fake-patterns}

### Servicio de correo fake {#fake-mailer}

```typescript
class FakeMailer implements IMailer {
  public sent: SentMessage[] = [];

  async send(msg: SentMessage) {
    this.sent.push(msg);
  }
}
```

Simplemente registra las llamadas. Realiza aserciones sobre `sent` después de la acción.

### Reloj fake {#fake-clock}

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

Usa temporizadores fake para **cualquier cosa que dependa del tiempo**: backoff,
TTL, cron, debounce. Los relojes reales hacen que las pruebas sean lentas e inestables.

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

[`msw`](https://mswjs.io/) intercepta en la capa de red
sin cambiar el código de la aplicación.

## Rollback de transacciones en detalle {#transaction-rollback-in-detail}

```typescript
app = await createTestApp({
  database: 'rollback',                  // implies wrapping
  modules:  [AppModule],
});
```

Entre bastidores:

```typescript
// Pseudo:
beforeEach: await db.exec('BEGIN');
afterEach:  await db.exec('ROLLBACK');
```

- Cada prueba comienza con un estado limpio de la base de datos.
- Sin `TRUNCATE` entre pruebas: órdenes de magnitud más rápido.
- El aislamiento entre pruebas es real (la transacción ve únicamente los datos
  iniciales y luego sus propias escrituras).

**Advertencia**: las pruebas que abarcan múltiples conexiones no verán las
escrituras entre sí (son transacciones distintas). Muévelas a E2E.

## Prueba de ciclo de vida {#lifecycle-test}

```typescript
it('runs onStart hooks in dependency order', async () => {
  const calls: string[] = [];

  class AModule implements OnStart {
    async onStart() { calls.push('A'); }
  }
  class BModule implements OnStart {
    async onStart() { calls.push('B'); }
  }

  const app = await createTestApp({
    modules: [
      { provide: 'A', useClass: AModule },
      { provide: 'B', useClass: BModule, dependencies: ['A'] },
    ],
  });
  await app.start();

  expect(calls).toEqual(['A', 'B']);
  await app.dispose();
});
```

Verifica el orden del ciclo de vida, la ejecución de hooks y la propagación de errores.

## Integración con bases de datos {#database-integration}

### SQLite en memoria {#in-memory-sqlite}

```typescript
app = await createTestApp({
  database: 'memory',                    // sqlite :memory:
  modules:  [AppModule],
});
```

Úsalo cuando:
- Las pruebas sean intensivas en lecturas y no utilicen características
  específicas de Postgres.
- La velocidad prime sobre el realismo.

### Postgres real {#real-postgres}

Usa un Postgres real cuando importen RLS, triggers, advisory locks o consultas
jsonb, o cuando el esquema sea específico de Postgres. La pila de pruebas
compartida es accesible mediante los helpers de entorno:

```typescript
import { TEST_POSTGRES_URL } from '@omnitron-dev/testing/env';

mod = createTestModule({
  modules: [AppModule],
  providers: [[DATABASE_URL_TOKEN, { useValue: TEST_POSTGRES_URL }]],
});
```

### Base de datos de pruebas gestionada con Docker {#docker-managed-test-db}

Cuando una suite necesita su propia instancia en lugar de la pila compartida:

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

`port: 'auto'` solicita al sistema operativo un puerto libre y es lo que permite ejecutar varias
suites en paralelo; un puerto fijo hace que colisionen y el
fallo menciona un puerto que la prueba nunca eligió.

## Pruebas de integración con Netron {#netron-integration-tests}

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

Esta es la prueba de integración de mayor valor: formato de transmisión real,
serialización real, autenticación real y middleware real. Detecta toda una
clase de errores que las pruebas con RPC simulado pasan por alto.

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

`waitForEvents` se resuelve con un payload por cada nombre de evento, en el orden
solicitado. Configura la espera **antes** de disparar la acción para evitar condiciones de carrera.
`createEventSpy(bus, 'user.created')` es la alternativa cuando quieres
inspeccionar todo lo que se emitió en lugar de esperar solo al primero.

## Rutas personalizadas {#custom-routes}

Las rutas personalizadas junto con RPC necesitan sus propias pruebas:

```typescript
it('serves images via /render/image/*', async () => {
  await app.start();
  const port = app.netron.getPort('http');

  const r = await fetch(`http://localhost:${port}/render/image/bucket-1/photo.jpg?width=200`);
  expect(r.status).toBe(200);
  expect(r.headers.get('content-type')).toBe('image/webp');
});
```

Haz la petición a la ruta con un `fetch` simple; realiza aserciones sobre el código de estado, las cabeceras y el
cuerpo.

## Presupuesto de velocidad {#speed-budget}

Para que una suite de integración siga siendo rápida:

| Nivel | Presupuesto por prueba |
| ----- | ---------------------- |
| Módulo aislado | <50 ms |
| Con BD en memoria | <100 ms |
| Con rollback de Postgres | <200 ms |
| Con ida y vuelta HTTP real | <500 ms |
| Con arranque de Docker | excluido de la suite común |

Si superas esos límites, probablemente estés probando demasiado en
una sola prueba: divídela o pásala a E2E.

## Consideraciones para CI {#ci-considerations}

- **Paralelismo**: Vitest crea procesos separados por archivo. Las pruebas dentro de un mismo archivo
  comparten proceso; las de archivos distintos no. Mantén el estado a nivel de
  archivo al mínimo.
- **Conexiones a la BD**: limita el tamaño del pool en la configuración de pruebas; muchos
  workers en paralelo + un pool grande = agotamiento de conexiones.
- **Reutilización de contenedores**: en CI, prefiere reutilizar los contenedores Docker
  entre ejecuciones (márcalos con un nombre conocido y no los detengas automáticamente).
- **Actualizaciones de snapshots**: protégelas detrás de un comando explícito `pnpm test --update`;
  nunca actualices automáticamente en CI.

## Buenas prácticas {#best-practices}

- **Una prueba, un comportamiento.** Una prueba que falla debe señalar un
  único cambio.
- **DI real en integración**, no stubs. Los stubs de DI ocultan errores
  de cableado.
- **Ciclo de vida real de Application**, no hooks simulados.
- **Sustituye en los límites**: servicio de correo, proveedor de pagos, APIs de
  terceros. No sustituyas servicios internos.
- **Simula el reloj**, nunca uses sleep.

## Antipatrones {#anti-patterns}

- **Hacer aserciones sobre la salida de logs.** Los logs cambian; haz aserciones sobre el estado
  observable.
- **Hacer aserciones sobre estado privado.** Usa APIs públicas para inspeccionar.
- **Acoplar el orden de las pruebas.** Cada prueba debe funcionar de forma independiente.
- **Compartir la aplicación entre pruebas** sin un reinicio adecuado. Las fugas de estado
  entre pruebas son difíciles de detectar.
- **Pruebas de snapshot para salidas no deterministas.** Marcas de tiempo,
  IDs, hashes: exclúyelos o sanitízalos.

## Véase también {#see-also}

- [Descripción general de las pruebas](./index.md)
- [Paquete de pruebas](./testing-package.md) — API de `createTestApp`
- [Pruebas de componentes React](./react.md)
- [Pruebas entre entornos de ejecución](./cross-runtime.md)
- [Titan / Pruebas / Sustituciones de DI](../titan/testing/di-overrides.md)
