---
sidebar_position: 3
id: "es/titan/testing/integration"
slug: "/es/docs/titan/testing/integration"
title: "Pruebas de integración"
description: "Inicie una Application real con infraestructura simulada."
locale: "es"
canonicalId: "titan/testing/integration"
canonicalSha256: "8214c6829901c034"
---

# Pruebas de integración {#integration-tests}

Una prueba de integración inicia una `Application` de Titan real con infraestructura
simulada de forma selectiva. Detecta errores de cableado, ciclo de vida y composición
de módulos que las pruebas unitarias puras no pueden detectar.

Los simuladores se inyectan mediante la opción `providers` — un arreglo de
tuplas `[token, providerDefinition]` que `Application.create`
registra después de sus módulos, por lo que prevalecen sobre los proveedores
propios de los módulos. Consulte [Anulación de DI](./di-overrides.md) para ver el mecanismo
completo.

## El patrón {#the-pattern}

```typescript
import { Application } from '@omnitron-dev/titan';

describe('UsersModule (integration)', () => {
  let app: Application;
  let users: UsersService;

  beforeAll(async () => {
    app = await Application.create({
      modules:   [AppModule],
      providers: [
        [Database, { useClass: FakeDatabase }],
        [REDIS,    { useValue: fakeRedis     }],
      ],
      disableGracefulShutdown: true,
    });
    await app.start();
    users = await app.resolve(UsersService);
  });

  afterAll(async () => {
    await app.stop();
  });

  beforeEach(async () => {
    await (await app.resolve(Database)).reset();   // FakeDatabase impl
  });

  it('creates a user and finds it', async () => {
    const created = await users.create({ email: 'ada@x.com' });
    const found   = await users.findById(created.id);
    expect(found).toEqual(created);
  });
});
```

## Qué obtiene de una Application real {#what-you-get-from-a-real-application}

- **El ciclo de vida** se ejecuta. `onInit` y `onStart` para cada proveedor.
  Detecta errores del tipo "olvidé hacer await de `connect()`".
- **El cableado** es real. El contenedor resuelve proveedores de sus
  módulos, no de la configuración de su prueba. Detecta exportaciones faltantes o mal
  tipadas.
- **Los decoradores** se aplican. `@Cache`, `@RateLimit`, `@Auth`, `@Validate`
  se ejecutan todos. Detecta errores de orden de decoradores.
- **Los eventos** se disparan. Los suscriptores reciben `module:initialized`,
  eventos del ciclo de vida. Detecta manejadores que fallan al suscribirse.

Lo que omite:

- El transporte. Las llamadas van directamente a través del contenedor, no por
  la red.
- Backends reales (base de datos, redis, APIs de terceros). Simúlelos
  mediante el arreglo de tuplas `providers`.

## Tiempo de vida del fixture {#fixture-lifetime}

Tres patrones:

### Por suite — el más rápido {#per-suite--fastest}

```typescript
beforeAll(...);          // boot once
afterAll(...);           // shut down once
beforeEach(...);         // reset state per test
```

Bueno cuando la mayoría de las pruebas comparten la misma configuración. Riesgo: fugas de estado
entre pruebas si olvida un reinicio en `beforeEach`.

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

Más lento (arranque por prueba), pero sin fugas de estado. Úselo cuando las pruebas necesiten
configuraciones distintas.

### Híbrido {#hybrid}

```typescript
beforeAll(...);          // boot the heavy stuff (modules) once
beforeEach(...);         // reset light stuff (database, cache) per test
```

El equilibrio adecuado para la mayoría de las suites.

## Auxiliares {#helpers}

La configuración común de pruebas merece un auxiliar. La opción `providers` está tipada
como `Array<[InjectionToken<unknown>, Provider<unknown>]>`
(`CreateOptions`, `IModuleOptions.imports` en `packages/titan/src/application/application.ts`),
por lo que un iniciador por suite simplemente propaga cualquier tupla adicional:

```typescript
// test/setup.ts
import { Application } from '@omnitron-dev/titan';
import type { InjectionToken, Provider } from '@omnitron-dev/titan/nexus';

export async function bootTestApp(
  extraProviders: Array<[InjectionToken<unknown>, Provider<unknown>]> = [],
) {
  const app = await Application.create({
    modules:   [AppModule],
    providers: [
      [Database, { useClass: FakeDatabase }],
      ...extraProviders,
    ],
    disableGracefulShutdown: true,
  });
  await app.start();
  return app;
}
```

Reduce el código repetitivo por archivo de prueba:

```typescript
const app = await bootTestApp([[REDIS, { useValue: fakeRedis }]]);
```

Para mocks, espías y registro de interacciones a nivel de contenedor
sin iniciar todo el ciclo de vida, recurra a los auxiliares de
`@omnitron-dev/testing/titan` (`createTestModule`,
`MockProvider`, `createMockProvider`) documentados en
[Anulación de DI](./di-overrides.md).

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

  const app = await Application.create(TestModule, { disableGracefulShutdown: true });
  await app.start();

  expect(order).toEqual(['A', 'B']);

  await app.stop();
});
```

## Pruebas de fallos de inicio asíncronos {#testing-async-startup-failures}

```typescript
it('aborts start when onInit throws', async () => {
  @Injectable()
  class Broken implements OnInit {
    async onInit() { throw new Error('boom'); }
  }

  @Module({ providers: [Broken] })
  class TestModule {}

  const app = await Application.create(TestModule, { disableGracefulShutdown: true });
  await expect(app.start()).rejects.toThrow('boom');

  // Failed start rolls back started modules and disposes the
  // container; the app settles in ApplicationState.Failed ('failed').
  expect(app.state).toBe('failed');
});
```

## Antipatrones {#anti-patterns}

- **Compartir una aplicación entre todas las suites.** El aislamiento de pruebas se rompe.
  Cada suite tiene la suya; o use una y reiníciela rigurosamente.
- **Olvidar `disableGracefulShutdown`.** Sin ello, cada
  aplicación de prueba instala manejadores SIGTERM; múltiples aplicaciones de prueba se pisan
  entre sí.
- **Usar backends reales.** Las pruebas se vuelven lentas e inestables. Use simuladores;
  reserve las pruebas con backends reales para una suite separada y menos frecuente.
- **Probar el cableado de un método.** Ese es trabajo de una prueba unitaria.
  Las pruebas de integración deben cubrir interacciones a nivel de módulo.

→ Volver a [Resumen de pruebas](./overview.md).
