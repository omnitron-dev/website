---
sidebar_position: 2
id: "es/titan/testing/di-overrides"
slug: "/es/docs/titan/testing/di-overrides"
title: "Sobrescrituras de DI"
description: "Reemplazo de proveedores para pruebas: fakes, stubs e implementaciones en memoria."
locale: "es"
canonicalId: "titan/testing/di-overrides"
canonicalSha256: "0ed812e86453ad11"
---

# Sobrescrituras de DI {#di-overrides}

El papel central del contenedor facilita las pruebas: reemplaza cualquier
proveedor por un doble de prueba y cada consumidor resolverá ese doble
sin cambios en el código. Esta página es la referencia sobre *cómo* sustituir un
proveedor en una prueba de Titan: a nivel del contenedor, a nivel de
`Application.create` y con los helpers de `@omnitron-dev/testing/titan`.

## Cómo funciona la sobrescritura {#how-overriding-works}

Un contenedor de Nexus indexa los registros por token y **rechaza los registros
duplicados de forma predeterminada** (`DuplicateRegistrationError`) a menos que pases
`{ override: true }`. Por lo tanto, sobrescribir requiere registrar con
`{ override: true }` antes de que se resuelva el singleton dependiente, o bien sustituir
el módulo que registra el token.

Una definición de proveedor sigue la estructura estándar de Nexus (una de `useClass`,
`useValue`, `useFactory`, `useToken` o un constructor simple; consulta
`Provider` en `packages/titan/src/nexus/types.ts`):

```typescript
import { Container } from '@omnitron-dev/titan/nexus';

const container = new Container();

container.register(DATABASE, { useClass: FakeDatabase });
container.register(USERS_SERVICE, { useClass: UsersService });
// UsersService resolves with FakeDatabase as its `database` dep.
```

Para reemplazar un registro existente en un contenedor o en `Application`, pasa
`{ override: true }`:

```typescript
container.register(DATABASE, { useClass: RealDatabase });
container.register(DATABASE, { useClass: FakeDatabase }, { override: true });
// resolve(DATABASE) → FakeDatabase
```

`Application` expone la misma interfaz mediante `app.register(token,
provider, { override: true })`.

## Sobrescritura en `Application` frente a `Application.create({ providers })` {#overriding-through-applicationcreate}

:::caution{title="`Application.create({ providers })` agrega proveedores; NO sobrescribe los tokens de módulos"}
`Application.create({ modules: [AppModule], providers: [...] })` registra cada
tupla `[token, providerDefinition]` **sin `{ override: true }`**
(`packages/titan/src/application/application.ts`). Si `AppModule` (o cualquier
módulo importado) ya registró `Database`, pasar
`providers: [[Database, { useClass: FakeDatabase }]]` lanza
`DuplicateRegistrationError`.
:::

Para sobrescribir un proveedor que un módulo ya registra en una prueba de integración,
usa uno de estos tres patrones:

1. **`app.register(..., { override: true })` antes del arranque** sobre `new Application(...)`:

```typescript
import { Application } from '@omnitron-dev/titan';

const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(Database, { useClass: FakeDatabase }, { override: true });
app.register(REDIS,    { useValue: fakeRedis },     { override: true });
await app.start();
```

2. **Sustitución de prueba a nivel de módulo** (`FakeDatabaseModule` importado por `TestAppModule`
   en lugar de `DatabaseModule`, pasado a `Application.create(TestAppModule, ...)`
   — consulta [Sobrescrituras a nivel de módulo](#module-level-overrides) más abajo).
3. **`createTestModule(...)`** de `@omnitron-dev/testing/titan` (para pruebas a nivel
   de contenedor con `.override(token).useClass(...)` / `.mock(...)` — consulta más abajo).

Usa `Application.create({ modules: [UsersModule], providers: [[token, def]] })`
cuando suministres dependencias **no registradas** de nivel raíz (tokens que `UsersModule`
espera pero no registra por sí mismo):

```typescript
// CreateOptions.providers shape:
// providers?: Array<[InjectionToken<unknown>, Provider<unknown>]>;
const app = await Application.create({
  modules: [UsersModule], // expects Database, Clock, Cache — does not register them
  providers: [
    [Database, { useClass: FakeDatabase }],          // construct a fake
    [Clock,    { useValue: { now: () => 0 } }],       // pin a value
    [Cache,    { useFactory: () => new MapCache() }], // build per resolution
  ],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

Después de registrar todos los módulos y proveedores, `Application.create()` llama a
`container.eagerlyInitialize()`, de modo que los proveedores singleton —incluidos tus fakes—
se construyen antes de que `create()` se resuelva.

## Fake frente a mock frente a stub {#fake-vs-mock-vs-stub}

Tres enfoques, todos válidos:

- **Fake** — una implementación funcional respaldada por un almacenamiento más simple
  (base de datos en memoria, caché en memoria). Ideal para pruebas de integración
  del cableado de dependencias.
- **Mock** — un doble programable que registra las llamadas y devuelve
  respuestas configuradas (`vi.fn()`). Ideal para pruebas unitarias de lógica
  de negocio.
- **Stub** — una respuesta codificada de forma fija, sin programación.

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

Conéctalo con `{ override: true }` antes de `start()` y luego reinícialo en `beforeEach`:

```typescript
const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(Database, { useClass: FakeDatabase }, { override: true });
await app.start();

beforeEach(() => {
  (app.resolve(Database) as FakeDatabase).reset();
});
```

El mismo fake funciona en todos los niveles de prueba: unitarias, de integración y e2e.

## Los helpers de `@omnitron-dev/testing/titan` {#the-omnitron-devtestingtitan-helpers}

El paquete de pruebas incluye helpers para pruebas a nivel de contenedor bajo la
subruta **`@omnitron-dev/testing/titan`** (la entrada `"./titan"` en el mapa
`exports` del paquete). **No** se exportan desde la raíz del paquete;
importa siempre desde la subruta:

```typescript
import {
  createTestModule,
  MockProvider,
  createMockProvider,
} from '@omnitron-dev/testing/titan';
```

Estos envuelven un `TestContainer` (una subclase de `Container`), no una
`Application` iniciada. Úsalos cuando necesites mocking granular, espionaje
y registro de interacciones sin levantar todo el ciclo de vida.

### `createTestModule` / `TestModule` {#createtestmodule--testmodule}

`createTestModule(options)` devuelve un `TestModule`
(`createTestModule` en `packages/testing/src/titan/test-module.ts`). Sus opciones
(`TestModuleOptions`, mismo archivo líneas 11–21):

```typescript
interface TestModuleOptions {
  modules?:   IModule[];
  providers?: Array<[InjectionToken<any>, ProviderDefinition<any>]>;
  mocks?:     Array<{ token: InjectionToken<any>; mock: any; spy?: boolean }>;
  config?:    Partial<IApplicationConfig>;
  autoMock?:  boolean;
}
```

`mocks` es aquí el canal de sobrescritura: cada entrada registra
`{ useValue: mock }` para su token (con envoltura opcional de espías).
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
| `mock(token, mock, spy?)` | Registra `mock` como el valor del token; opcionalmente envuelve sus métodos con espías. |
| `stub(token, partial)` | Registra una implementación parcial. |
| `override(token)` | Devuelve `{ useValue, useClass, useFactory }` — elige uno. |
| `spy(token, method)` | Espía un método de la instancia ya registrada. |
| `get(token)` | Resuelve desde el contenedor de pruebas. |
| `resetMocks()` / `clearMocks()` / `restore()` | Control del ciclo de vida de los mocks. |
| `cleanup()` | Detiene la aplicación (si se llamó a `createApplication()`) y restaura el contenedor. |

> `TestModule.createApplication()` construye una `Application` y
> adjunta el contenedor de pruebas, pero **no llama a `start()`**: está
> pensado para pruebas de resolución de contenedor, no para pruebas de ciclo de vida. Para ejercitar
> el ciclo de vida real (`onStart`, orden de módulos, hooks), arranca con
> `new Application({ processHandlers: false, disableGracefulShutdown: true })`
> + `app.registerModule(...)` + `app.register(..., { override: true })` (o un
> módulo de prueba en `Application.create`) y llama a `app.start()` tú mismo (consulta
> [Integración](./integration.md)).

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

const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(MAILER, { useValue: mailer }, { override: true });
await app.start();

// `mailer.send` is a vi.fn — assert on it directly:
expect(mailer.send).toHaveBeenCalledWith(expect.objectContaining({ to: 'ada@x.com' }));
```

**`createMockProvider(config)`** (líneas 95–97) — construye un
`MockProviderDI` a partir de un objeto de configuración
(`MockProviderConfig`, líneas 9–15: `{ token, value?, factory?,
spy?, autoMock? }`). Llama a `.getProvider()` para obtener la definición
de proveedor de Nexus:

```typescript
import { createMockProvider } from '@omnitron-dev/testing/titan';

const dbMock = createMockProvider({
  token: DATABASE,
  value: new FakeDatabase(),
});

const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(DATABASE, dbMock.getProvider(), { override: true }); // → { useValue: ... }
await app.start();
```

Con `autoMock: true` (y sin `value`/`factory`), el proveedor es un
proxy que devuelve de forma diferida un `vi.fn()` para cada propiedad a la que se accede;
útil para una dependencia que debes satisfacer pero que nunca llamas.

## Sobrescrituras a nivel de módulo {#module-level-overrides}

A veces quieres sobrescribir todo un *módulo*, no un único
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
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

Resulta útil para cambiar infraestructura (base de datos, Redis, almacenamiento de archivos) por
implementaciones adaptadas a pruebas en muchos tests. Ten en cuenta que esto usa la
forma `{ provide, useClass }` del decorador de módulo, distinta de la
forma de tupla `create({ providers: [[token, def]] })`.

## Espiar sin reemplazar {#spying-without-replacing}

A veces quieres observar las llamadas sin cambiar el comportamiento:

```typescript
import { vi } from 'vitest';
import { LOGGER_TOKEN } from '@omnitron-dev/titan/module/logger';

// Resolve LOGGER_TOKEN (`ILogger`) — LoggerModule does not register the
// LoggerService class token, and LoggerService itself has no `.info()` method.
const real = app.resolve(LOGGER_TOKEN);
const spy  = vi.spyOn(real, 'info');

// run code that should log
expect(spy).toHaveBeenCalledWith(expect.objectContaining({ port: 3000 }), 'ready');
```

El espía envuelve la implementación; no la reemplaza. El helper
`TestModule.spy(token, method)` hace lo mismo sobre el contenedor
de pruebas.

## El patrón «dos reales, un fake» {#the-two-real-one-fake-pattern}

Una configuración de integración habitual —logger real, configuración real, base de datos fake,
servicios reales (cuando `UsersModule` no registra `Database` por sí mismo,
`providers` lo suministra directamente):

```typescript
const app = await Application.create({
  modules:                 [LoggerModule, ConfigModule.forRoot({ /* ... */ }), UsersModule],
  providers:               [[Database, { useClass: FakeDatabase }]],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

Detecta errores de cableado sin el coste de una base de datos real.

## Antipatrones {#anti-patterns}

- **Sobrescribir demasiado.** Una prueba donde todos los proveedores están mockeados está
  probando la prueba, no el código. Sobrescribe solo lo que necesitas
  controlar.
- **Fakes mutables compartidos entre pruebas.** Dos pruebas que comparten un mismo
  `FakeDatabase` ven los datos de la otra. Usa un fake nuevo por prueba o
  `reset()` en `beforeEach`.
- **Probar el framework.** «¿El contenedor resuelve proveedores?»
  es trabajo del framework. Prueba tu código; confía en el framework.
