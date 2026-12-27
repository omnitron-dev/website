---
sidebar_position: 2
id: "es/titan/testing/di-overrides"
slug: "/es/docs/titan/testing/di-overrides"
title: "Sobrescrituras de DI"
description: "Reemplazo de proveedores para pruebas — fakes, stubs e implementaciones en memoria."
locale: "es"
canonicalId: "titan/testing/di-overrides"
canonicalSha256: "55f8d9f003ac8e05"
---

# Sobrescrituras de DI {#di-overrides}

El papel central del contenedor facilita las pruebas: reemplaza cualquier
proveedor por un doble de prueba y cada consumidor resolverá dicho doble
sin cambios en el código. Esta página es la referencia sobre *cómo* intercambiar un
proveedor en una prueba de Titan — a nivel del contenedor, a nivel de
`Application.create` y con los helpers de `@omnitron-dev/testing/titan`.

## Cómo funciona la sobrescritura {#how-overriding-works}

Un contenedor de Nexus indexa los registros por token, y **el último
registro para un token prevalece**. Por lo tanto, sobrescribir consiste simplemente en
volver a registrar un token con una definición de proveedor diferente después de que
el original haya sido registrado.

Una definición de proveedor sigue la estructura estándar de Nexus (una de `useClass`,
`useValue`, `useFactory`, `useToken`, o un constructor directo — consulta
`Provider` en `Provider` en `packages/titan/src/nexus/types.ts`):

```typescript
import { Container } from '@omnitron-dev/titan/nexus';

const container = new Container();

container.register(DATABASE, { useClass: FakeDatabase });
container.register(USERS_SERVICE, { useClass: UsersService });
// UsersService resolves with FakeDatabase as its `database` dep.
```

Para forzar un nuevo registro sobre uno existente, pasa
`{ override: true }`:

```typescript
container.register(DATABASE, { useClass: RealDatabase });
container.register(DATABASE, { useClass: FakeDatabase }, { override: true });
// resolve(DATABASE) → FakeDatabase
```

`Application` expone la misma interfaz mediante `app.register(token,
provider, { override: true })`.

## Sobrescritura a través de `Application.create` {#overriding-through-applicationcreate}

Cuando arrancas una aplicación completa para una prueba de integración, pasa la
opción `providers` — un arreglo de **tuplas** `[token, providerDefinition]`:

```typescript
import { Application } from '@omnitron-dev/titan';

const app = await Application.create({
  modules:   [AppModule],
  providers: [
    [Database, { useClass: FakeDatabase }],
    [REDIS,    { useValue: fakeRedis     }],
  ],
  disableGracefulShutdown: true,
});
```

La estructura de `providers` está definida por `CreateOptions` en
`IModuleOptions.imports` en `packages/titan/src/application/application.ts`:

```typescript
providers?: Array<[InjectionToken<unknown>, Provider<unknown>]>;
```

`create()` registra estos proveedores en el contenedor **después** de conectar los
módulos (`Application.create`–288 — los módulos en las líneas 269–274 y
`providers` inmediatamente después), de modo que la definición de cada tupla prevalece sobre
lo que el módulo haya declarado para el mismo token. No existe una opción
`overrides` — `providers` es el mecanismo de sobrescritura.

La definición de proveedor de cada tupla utiliza la estructura estándar de Nexus:

```typescript
providers: [
  [Database, { useClass: FakeDatabase }],          // construct a fake
  [Clock,    { useValue: { now: () => 0 } }],       // pin a value
  [Cache,    { useFactory: () => new MapCache() }], // build per resolution
]
```

Después de registrar todos los módulos y proveedores, `create()` llama a
`container.eagerlyInitialize()` (`Application.create`), por lo que los proveedores
singleton — incluidos tus fakes — se construyen antes de que `create()`
se resuelva.

## Fake vs. mock vs. stub {#fake-vs-mock-vs-stub}

Tres estilos, todos válidos:

- **Fake** — una implementación funcional respaldada por un almacén más simple
  (base de datos en memoria, caché en memoria). Ideal para pruebas de integración
  de cableado e interconexión.
- **Mock** — un doble programable que registra llamadas y devuelve
  respuestas configuradas (`vi.fn()`). Ideal para pruebas unitarias de lógica
  de negocio.
- **Stub** — una respuesta fija en código, sin programación.

## Un fake canónico {#a-canonical-fake}

```typescript
import type { Database, User, NewUser } from './types.js';

export class FakeDatabase implements Database {
  private readonly users = new Map<string, User>();

  async findUser(id: string): Promise<User | null> {
    return this.users.get(id) ?? null;
  }

  async createUser(input: NewUser): Promise<User> {
    const user = { id: crypto.randomUUID(), ...input };
    this.users.set(user.id, user);
    return user;
  }

  async deleteUser(id: string): Promise<void> {
    this.users.delete(id);
  }

  /** Test affordance: wipe between tests. */
  reset(): void {
    this.users.clear();
  }
}
```

Conéctalo a través de `providers` y luego reinícialo en `beforeEach`:

```typescript
const app = await Application.create({
  modules:   [AppModule],
  providers: [[Database, { useClass: FakeDatabase }]],
  disableGracefulShutdown: true,
});
await app.start();

beforeEach(() => {
  (app.resolve(Database) as FakeDatabase).reset();
});
```

El mismo fake funciona en todos los niveles de prueba: unitarias, de integración y e2e.

## Los helpers de `@omnitron-dev/testing/titan` {#the-omnitron-devtestingtitan-helpers}

El paquete de pruebas incluye helpers de prueba a nivel de contenedor bajo el
subpath **`@omnitron-dev/testing/titan`** (la entrada `"./titan"` en el
mapa `exports` del paquete). **No** se exportan desde
la raíz del paquete — importa siempre desde el subpath:

```typescript
import {
  createTestModule,
  MockProvider,
  createMockProvider,
} from '@omnitron-dev/testing/titan';
```

Estos envuelven un `TestContainer` (una subclase de `Container`), no una
`Application` iniciada. Úsalos cuando necesites mocking granular, espionaje (spying)
y registro de interacciones sin levantar el ciclo de vida completo.

### `createTestModule` / `TestModule` {#createtestmodule--testmodule}

`createTestModule(options)` devuelve un `TestModule`
(`createTestModule` en `packages/testing/src/titan/test-module.ts`). Sus opciones
(`TestModuleOptions`, líneas 11–21 del mismo archivo):

```typescript
interface TestModuleOptions {
  modules?:   IModule[];
  providers?: Array<[InjectionToken<any>, ProviderDefinition<any>]>;
  mocks?:     Array<{ token: InjectionToken<any>; mock: any; spy?: boolean }>;
  config?:    Partial<IApplicationConfig>;
  autoMock?:  boolean;
}
```

`mocks` es aquí el canal de sobrescritura — cada entrada registra
`{ useValue: mock }` para su token (con envoltura opcional de spies).
`TestModule` también expone una API fluida:

```typescript
import { createTestModule } from '@omnitron-dev/testing/titan';

const harness = createTestModule({
  providers: [[USERS_SERVICE, { useClass: UsersService }]],
  mocks:     [{ token: DATABASE, mock: new FakeDatabase() }],
});

// Fluent overrides (each returns `this`):
harness
  .override(CLOCK).useValue({ now: () => 0 })
  .mock(MAILER, { send: vi.fn() }, /* spy */ true)
  .stub(FEATURE_FLAGS, { isEnabled: true });

const users = harness.get(USERS_SERVICE);  // resolves from the test container
```

Referencia de métodos (`TestModuleBuilder.mock`–159):

| Método | Efecto |
| ------ | ------ |
| `mock(token, mock, spy?)` | Registra `mock` como el valor del token; opcionalmente envuelve sus métodos en spies. |
| `stub(token, partial)` | Registra una implementación parcial. |
| `override(token)` | Devuelve `{ useValue, useClass, useFactory }` — elige uno. |
| `spy(token, method)` | Espía un método de la instancia ya registrada. |
| `get(token)` | Resuelve desde el contenedor de pruebas. |
| `resetMocks()` / `clearMocks()` / `restore()` | Control del ciclo de vida de los mocks. |
| `cleanup()` | Detiene la aplicación (si se llamó a `createApplication()`) y restaura el contenedor. |

> `TestModule.createApplication()` construye una `Application` y
> adjunta el contenedor de pruebas, pero **no llama a `start()`** — está
> pensado para pruebas de resolución del contenedor, no para pruebas de ciclo de vida. Para ejercitar
> el ciclo de vida real (`onStart`, orden de módulos, hooks), arranca con
> `Application.create({ ..., providers: [...] })` y llama a
> `app.start()` por tu cuenta (consulta [Integración](./integration.md)).

### `MockProvider` y `createMockProvider` {#mockprovider-and-createmockprovider}

Dos helpers distintos (`packages/testing/src/titan/nexus/mock-provider.ts`):

**`MockProvider`** (líneas 112–126) — envuelve un objeto plano para que cada
función se convierta en un `vi.fn()`. Pasa la instancia directamente a un
proveedor `useValue`:

```typescript
import { MockProvider } from '@omnitron-dev/testing/titan';

const mailer = new MockProvider({
  send:  async () => ({ id: 'msg_1' }),
  flush: () => {},
});

const app = await Application.create({
  modules:   [AppModule],
  providers: [[MAILER, { useValue: mailer }]],
  disableGracefulShutdown: true,
});

// `mailer.send` is a vi.fn — assert on it directly:
expect(mailer.send).toHaveBeenCalledWith(expect.objectContaining({ to: 'ada@x.com' }));
```

**`createMockProvider(config)`** (líneas 95–97) — construye un
`MockProviderDI` a partir de un objeto de configuración
(`MockProviderConfig`, líneas 9–15: `{ token, value?, factory?,
spy?, autoMock? }`). Llama a `.getProvider()` para obtener la definición de proveedor
de Nexus:

```typescript
import { createMockProvider } from '@omnitron-dev/testing/titan';

const dbMock = createMockProvider({
  token: DATABASE,
  value: new FakeDatabase(),
});

const app = await Application.create({
  modules:   [AppModule],
  providers: [[DATABASE, dbMock.getProvider()]],  // → { useValue: ... }
  disableGracefulShutdown: true,
});
```

Con `autoMock: true` (y sin `value`/`factory`), el proveedor es un
proxy que devuelve de forma diferida un `vi.fn()` para cada propiedad a la que se accede —
útil para una dependencia que debes satisfacer pero que nunca se invoca.

## Sobrescrituras a nivel de módulo {#module-level-overrides}

A veces querrás sobrescribir un *módulo* completo, no un único
proveedor. Define una variante de prueba e impórtala en lugar de la real:

```typescript
@Module({
  providers: [{ provide: Database, useClass: FakeDatabase }],
  exports:   [Database],
})
class FakeDatabaseModule {}

@Module({
  imports: [
    FakeDatabaseModule,   // instead of DatabaseModule
    UsersModule,
    OrdersModule,
  ],
})
class TestAppModule {}

const app = await Application.create(TestAppModule, {
  disableGracefulShutdown: true,
});
```

Resulta útil para intercambiar infraestructura (base de datos, Redis, almacenamiento de archivos) por
implementaciones aptas para pruebas en muchos tests. Ten en cuenta que esto usa la
estructura `{ provide, useClass }` del decorador de módulo, distinta de la
estructura de tupla de `create({ providers: [[token, def]] })`.

## Espiar sin reemplazar {#spying-without-replacing}

A veces querrás observar las llamadas sin alterar el comportamiento:

```typescript
import { vi } from 'vitest';

const real = app.resolve(LoggerService);
const spy  = vi.spyOn(real, 'info');

// run code that should log
expect(spy).toHaveBeenCalledWith('ready', expect.objectContaining({ port: 3000 }));
```

El spy envuelve la implementación; no la reemplaza. El
helper `TestModule.spy(token, method)` hace lo mismo sobre el contenedor
de pruebas.

## El patrón "dos reales, un fake" {#the-two-real-one-fake-pattern}

Una configuración habitual de integración — logger real, configuración real, base de datos fake,
servicios reales:

```typescript
const app = await Application.create({
  modules:   [LoggerModule, ConfigModule.forRoot({ /* ... */ }), UsersModule],
  providers: [[Database, { useClass: FakeDatabase }]],
  disableGracefulShutdown: true,
});
```

Detecta errores de cableado sin el coste de usar una base de datos real.

## Antipatrones {#anti-patterns}

- **Sobrescribir demasiado.** Una prueba en la que cada proveedor está mockeado
  está probando la propia prueba, no el código. Sobrescribe solo lo que necesites
  controlar.
- **Fakes compartidos mutables entre pruebas.** Dos pruebas que comparten una misma
  `FakeDatabase` ven los datos de la otra. Usa un fake nuevo por prueba o llama a
  `reset()` en `beforeEach`.
- **Probar el framework.** "¿El contenedor resuelve los proveedores?"
  es responsabilidad del framework. Prueba tu código; confía en el framework.
