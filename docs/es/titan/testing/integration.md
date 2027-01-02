---
sidebar_position: 3
id: "es/titan/testing/integration"
slug: "/es/docs/titan/testing/integration"
title: "Pruebas de integración"
description: "Arranca una Application real con infraestructura simulada."
locale: "es"
canonicalId: "titan/testing/integration"
canonicalSha256: "313574dcbdff8939"
---

# Pruebas de integración {#integration-tests}

Una prueba de integración arranca una `Application` real de Titan con infraestructura simulada de forma selectiva. Detecta errores de cableado, ciclo de vida y composición de módulos que las pruebas unitarias puras no pueden encontrar.

Reemplaza los proveedores de infraestructura antes de `app.start()` usando `new Application(...)` + `app.registerModule(AppModule)` + `app.container.register(token, def, { override: true })` (usa `app.container` al pasar constructores de clase, ya que `Application.register` / `resolve` requieren un `Token<T>`; o bien intercambia el módulo de infraestructura en un `TestAppModule`). Ten en cuenta que `Application.create({ providers })` registra proveedores raíz adicionales **sin** `{ override: true }` y lanza `DuplicateRegistrationError` si un módulo ya registró ese token. Consulta [Sobrescrituras de DI](./di-overrides.md) para ver el mecanismo completo.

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
    app.container.register(Database, { useClass: FakeDatabase }, { override: true });
    app.container.register(REDIS,    { useValue: fakeRedis },     { override: true });
    await app.start();
    users = app.container.resolve(UsersService);
  });

  afterAll(async () => {
    await app.stop();
  });

  beforeEach(async () => {
    await (app.container.resolve(Database) as FakeDatabase).reset();   // FakeDatabase impl
  });

  it('creates a user and finds it', async () => {
    const created = await users.create({ email: 'ada@x.com' });
    const found   = await users.findById(created.id);
    expect(found).toEqual(created);
  });
});
```

## Qué obtienes de una Application real {#what-you-get-from-a-real-application}

- Se ejecuta el **ciclo de vida**: `onInit` / `onDestroy` de los proveedores y `onStart` / `onStop` de `@Module`. Detecta errores del tipo «olvidé hacer `await` de `connect()`».
- El **cableado** es real. El contenedor resuelve los proveedores desde tus módulos, no desde la configuración de tu prueba. Detecta exportaciones faltantes o con tipos incorrectos.
- Se aplican los **decoradores**: los interceptores envolventes (`@Retry`, `@Timeout`, `@Memoize`) y los metadatos de DI están activos (ten en cuenta que las comprobaciones de `@Auth` y `@Contract` en la capa RPC se ejecutan en llamadas por red de Netron, y que `@RateLimit`/`@Cache` de `@omnitron-dev/titan/decorators` son solo metadatos).
- Se emiten los **eventos**. Los suscriptores reciben `module:registered`, `module:started`, `module:stopped` y eventos del ciclo de vida. Detecta manejadores que fallan al suscribirse.

Lo que omites:

- El transporte. Las llamadas pasan directamente por el contenedor, no a través de la red.
- Backends reales (base de datos, Redis, APIs de terceros). Reemplázalos con implementaciones simuladas mediante `app.register(..., { override: true })` o un módulo de pruebas.

## Tiempo de vida del fixture {#fixture-lifetime}

Tres patrones:

### Por suite — el más rápido {#per-suite--fastest}

```typescript
beforeAll(...);          // boot once
afterAll(...);           // shut down once
beforeEach(...);         // reset state per test
```

Bueno cuando la mayoría de las pruebas comparten la misma configuración. Riesgo: fuga de estado entre pruebas si olvidas reiniciar en `beforeEach`.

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

Más lento (arranca en cada prueba), pero sin fugas de estado. Úsalo cuando las pruebas necesiten configuraciones distintas.

### Híbrido {#hybrid}

```typescript
beforeAll(...);          // boot the heavy stuff (modules) once
beforeEach(...);         // reset light stuff (database, cache) per test
```

El equilibrio adecuado para la mayoría de las suites.

## Funciones auxiliares {#helpers}

Una configuración de pruebas común merece una función auxiliar que registre `AppModule` y aplique las sobrescrituras con `{ override: true }` antes de `start()`:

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
  app.container.register(Database, { useClass: FakeDatabase }, { override: true });
  for (const [token, provider] of overrides) {
    app.container.register(token, provider, { override: true });
  }
  await app.start();
  return app;
}
```

Reduce el código repetitivo en cada archivo de pruebas:

```typescript
const app = await bootTestApp([[REDIS, { useValue: fakeRedis }]]);
```

Para mocking, espionaje y registro de interacciones a nivel de contenedor sin arrancar todo el ciclo de vida, recurre a las utilidades de `@omnitron-dev/testing/titan` (`createTestModule`, `MockProvider`, `createMockProvider`) documentadas en [Sobrescrituras de DI](./di-overrides.md).

## Pruebas de hooks del ciclo de vida {#testing-lifecycle-hooks}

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

## Pruebas de fallos asíncronos en el arranque {#testing-async-startup-failures}

Debido a que `Application.create()` ejecuta `container.eagerlyInitialize()`, un `onInit()` de un proveedor eager que lance una excepción rechaza la propia llamada a `Application.create()`. Un `onStart()` de `@Module` que lance una excepción rechaza `app.start()` y deja `app.state === 'failed'`:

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

- **Compartir una sola aplicación entre todas las suites.** Se rompe el aislamiento de las pruebas. Cada suite debe tener la suya; o bien usa una sola y reiníciala rigurosamente.
- **Olvidar `processHandlers: false`.** Sin `processHandlers: false`, cada aplicación de pruebas enlaza `SIGTERM`/`SIGINT`/`SIGHUP` y manejadores de errores fatales en `process`, por lo que múltiples aplicaciones de pruebas se pisan entre sí. (Combínalo con `disableGracefulShutdown: true` cuando también quieras omitir las tareas de apagado predeterminadas).
- **Usar backends reales.** Las pruebas se vuelven lentas e inestables. Usa implementaciones simuladas; reserva las pruebas con backends reales para una suite separada y menos frecuente.
- **Probar el cableado de un solo método.** Eso es trabajo de una prueba unitaria. Las pruebas de integración deben cubrir interacciones a nivel de módulo.

→ Volver al [Resumen de pruebas](./overview.md).
