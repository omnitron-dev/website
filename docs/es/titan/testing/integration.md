---
sidebar_position: 3
id: "es/titan/testing/integration"
slug: "/es/docs/titan/testing/integration"
title: "Pruebas de integración"
description: "Inicia una Application real con infraestructura simulada."
locale: "es"
canonicalId: "titan/testing/integration"
canonicalSha256: "564355d2937bd5e6"
---

# Pruebas de integración {#integration-tests}

Una prueba de integración inicia una `Application` de Titan real con infraestructura simulada de forma selectiva. Detecta errores de conexión, ciclo de vida y composición de módulos que las pruebas unitarias puras no pueden encontrar.

Reemplaza los proveedores de infraestructura antes de `app.start()` usando `new Application(...)` + `app.registerModule(AppModule)` + `app.register(token, def, { override: true })` (o intercambia el módulo de infraestructura en un `TestAppModule`). Ten en cuenta que `Application.create({ providers })` registra proveedores raíz adicionales **sin** `{ override: true }` y lanza `DuplicateRegistrationError` si un módulo ya registró ese token. Consulta [Sobrescrituras de DI](./di-overrides.md) para ver el mecanismo completo.

## El patrón {#the-pattern}

```typescript
import { Application } from '@omnitron-dev/titan';

describe('UsersModule (integration)', () => {
  let app: Application;
  let users: UsersService;

  beforeAll(async () => {
    app = new Application({
      processHandlers:         false,
      disableGracefulShutdown: true,
    });
    await app.registerModule(AppModule);
    app.register(Database, { useClass: FakeDatabase }, { override: true });
    app.register(REDIS,    { useValue: fakeRedis },     { override: true });
    await app.start();
    users = app.resolve(UsersService);
  });

  afterAll(async () => {
    await app.stop();
  });

  beforeEach(async () => {
    await (app.resolve(Database) as FakeDatabase).reset();   // FakeDatabase impl
  });

  it('creates a user and finds it', async () => {
    const created = await users.create({ email: 'ada@x.com' });
    const found   = await users.findById(created.id);
    expect(found).toEqual(created);
  });
});
```

## Lo que obtienes de una Application real {#what-you-get-from-a-real-application}

- **El ciclo de vida** se ejecuta: `onInit` / `onDestroy` de los proveedores y `onStart` / `onStop` de `@Module`. Detecta errores del tipo «olvidé hacer `await` en `connect()`».
- **La conexión** es real. El contenedor resuelve los proveedores desde tus módulos, no desde la configuración de tus pruebas. Detecta exportaciones faltantes o mal tipadas.
- **Los decoradores** se aplican: los interceptores envolventes (`@Retry`, `@Timeout`, `@Memoize`) y los metadatos de DI están activos (ten en cuenta que las comprobaciones de la capa RPC `@Auth` y `@Contract` se ejecutan en llamadas por red de Netron, y `@RateLimit`/`@Cache` de `@omnitron-dev/titan/decorators` son solo metadatos).
- **Los eventos** se emiten. Los suscriptores reciben `module:registered`, `module:started`, `module:stopped` y eventos del ciclo de vida. Detecta manejadores que fallan al suscribirse.

Lo que omites:

- El transporte. Las llamadas pasan directamente por el contenedor, no por la red.
- Backends reales (base de datos, Redis, APIs de terceros). Reemplázalos con implementaciones falsas mediante `app.register(..., { override: true })` o un módulo de prueba.

## Tiempo de vida de los fixtures {#fixture-lifetime}

Tres patrones:

### Por suite — el más rápido {#per-suite--fastest}

```typescript
beforeAll(...);          // boot once
afterAll(...);           // shut down once
beforeEach(...);         // reset state per test
```

Es útil cuando la mayoría de las pruebas comparten la misma configuración. Riesgo: se filtra estado entre pruebas si olvidas reiniciar en un `beforeEach`.

### Por prueba — el más seguro {#per-test--safest}

```typescript
beforeEach(async () => {
  app = await Application.create(...);
  await app.start();
});

afterEach(async () => {
  await app.stop();
});
```

Es más lento (arranca en cada prueba), pero no hay filtración de estado. Úsalo cuando las pruebas necesiten configuraciones distintas.

### Híbrido {#hybrid}

```typescript
beforeAll(...);          // boot the heavy stuff (modules) once
beforeEach(...);         // reset light stuff (database, cache) per test
```

El equilibrio adecuado para la mayoría de las suites.

## Helpers {#helpers}

La configuración común de pruebas merece un helper que registre `AppModule` y aplique sobrescrituras con `{ override: true }` antes de `start()`:

```typescript
// test/setup.ts
import { Application } from '@omnitron-dev/titan';
import type { InjectionToken, Provider } from '@omnitron-dev/titan/nexus';

export async function bootTestApp(
  overrides: Array<[InjectionToken<unknown>, Provider<unknown>]> = [],
) {
  const app = new Application({
    processHandlers:         false,
    disableGracefulShutdown: true,
  });
  await app.registerModule(AppModule);
  app.register(Database, { useClass: FakeDatabase }, { override: true });
  for (const [token, provider] of overrides) {
    app.container.register(token, provider, { override: true });
  }
  await app.start();
  return app;
}
```

Reduce el código repetitivo por cada archivo de pruebas:

```typescript
const app = await bootTestApp([[REDIS, { useValue: fakeRedis }]]);
```

Para hacer mocking, spying y registro de interacciones a nivel de contenedor sin iniciar el ciclo de vida completo, utiliza los helpers de `@omnitron-dev/testing/titan` (`createTestModule`, `MockProvider`, `createMockProvider`) documentados en [Sobrescrituras de DI](./di-overrides.md).

## Pruebas de hooks de ciclo de vida {#testing-lifecycle-hooks}

```typescript
it('calls onInit in dependency order', async () => {
  const order: string[] = [];

  @Injectable()
  class A implements OnInit {
    async onInit() { order.push('A'); }
  }
  @Injectable()
  class B implements OnInit {
    constructor(private a: A) {}
    async onInit() { order.push('B'); }
  }

  @Module({ providers: [A, B] })
  class TestModule {}

  const app = await Application.create(TestModule, {
    processHandlers:         false,
    disableGracefulShutdown: true,
  });
  await app.start();

  expect(order).toEqual(['A', 'B']);

  await app.stop();
});
```

## Pruebas de fallos de inicio asíncrono {#testing-async-startup-failures}

Debido a que `Application.create()` ejecuta `container.eagerlyInitialize()`, un método `onInit()` de un proveedor eager que lance un error rechaza la propia llamada a `Application.create()`. Un método `onStart()` de `@Module` que lance un error rechaza `app.start()` y deja `app.state === 'failed'`:

```typescript
it('rejects Application.create when eager onInit throws', async () => {
  @Injectable()
  class Broken implements OnInit {
    async onInit() { throw new Error('boom'); }
  }

  @Module({ providers: [Broken] })
  class TestModule {}

  await expect(
    Application.create(TestModule, {
      processHandlers:         false,
      disableGracefulShutdown: true,
    }),
  ).rejects.toThrow('boom');
});

it('aborts start and sets failed state when module onStart throws', async () => {
  @Module({})
  class BrokenStartModule {
    async onStart() { throw new Error('start boom'); }
  }

  const app = await Application.create(BrokenStartModule, {
    processHandlers:         false,
    disableGracefulShutdown: true,
  });
  await expect(app.start()).rejects.toThrow('start boom');

  // Failed start rolls back started modules and disposes the
  // container; the app settles in ApplicationState.Failed ('failed').
  expect(app.state).toBe('failed');
});
```

## Antipatrones {#anti-patterns}

- **Compartir una única app entre todas las suites.** Se rompe el aislamiento de las pruebas. Cada suite debe tener la suya; o bien usa una sola y reiníciala rigurosamente.
- **Olvidar `processHandlers: false`.** Sin `processHandlers: false`, cada app de prueba vincula manejadores de `SIGTERM`/`SIGINT`/`SIGHUP` y de errores fatales en `process`, por lo que múltiples apps de prueba interfieren entre sí. (Combínalo con `disableGracefulShutdown: true` cuando también quieras omitir las tareas de apagado predeterminadas.)
- **Usar backends reales.** Las pruebas se vuelven lentas e inestables. Usa implementaciones falsas; reserva las pruebas contra backends reales para una suite separada y menos frecuente.
- **Probar la conexión de un único método.** Ese es el trabajo de una prueba unitaria. Las pruebas de integración deben cubrir interacciones a nivel de módulo.

→ Volver al [Resumen de pruebas](./overview.md).
