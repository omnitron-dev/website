---
sidebar_position: 2
id: "es/titan/testing/di-overrides"
slug: "/es/docs/titan/testing/di-overrides"
title: "Sobrescrituras de DI"
description: "Reemplazo de proveedores para pruebas: fakes, stubs e implementaciones en memoria."
locale: "es"
canonicalId: "titan/testing/di-overrides"
canonicalSha256: "f91425284d55d6e2"
---

# Sobrescrituras de DI {#di-overrides}

El rol central del contenedor facilita las pruebas: reemplaza cualquier
proveedor por un doble de prueba y cada consumidor resolverá el doble
sin cambios en el código. Esta página es la referencia sobre *cómo* intercambiar un
proveedor en una prueba de Titan: a nivel del contenedor, a nivel de
`Application.create` y con los helpers de `@omnitron-dev/testing/titan`.

## Cómo funciona la sobrescritura {#how-overriding-works}

Un contenedor Nexus indexa los registros por token y **rechaza los registros
duplicados de forma predeterminada** (`DuplicateRegistrationError`), a menos que pases
`{ override: true }`. Por lo tanto, sobrescribir requiere registrar con
`{ override: true }` antes de que se resuelva el singleton dependiente, o bien intercambiar
el módulo que registra el token.

Una definición de proveedor tiene la forma estándar de Nexus (una de `useClass`,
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

## Sobrescribir en `Application` frente a `Application.create({ providers })` {#overriding-through-applicationcreate}

:::caution{title="`Application.create({ providers })` agrega proveedores; NO sobrescribe tokens de módulos"}
`Application.create({ modules: [AppModule], providers: [...] })` registra cada
tupla `[token, providerDefinition]` **sin `{ override: true }`**
(`packages/titan/src/application/application.ts`). Si `AppModule` (o cualquier
módulo importado) ya registró `Database`, pasar
`providers: [[Database, { useClass: FakeDatabase }]]` lanza
`DuplicateRegistrationError`.
:::

Para sobrescribir un proveedor que un módulo ya registra en una prueba de integración,
usa uno de estos tres patrones:

1. **`app.container.register(..., { override: true })` antes del arranque** sobre `new Application(...)` (usa `app.container` al registrar tokens de clase directamente, ya que `Application.register` / `Application.resolve` requieren un `Token<T>`):

```typescript
import { Application } from '@omnitron-dev/titan';

const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.container.register(Database, { useClass: FakeDatabase }, { override: true });
app.container.register(REDIS,    { useValue: fakeRedis },     { override: true });
await app.start();
```

2. **Intercambio de módulo para pruebas** (`FakeDatabaseModule` importado por `TestAppModule`
   en lugar de `DatabaseModule`, pasado a `Application.create(TestAppModule, ...)`
   — consulta [Sobrescrituras a nivel de módulo](#module-level-overrides) más abajo).
3. **`createTestModule(...)`** de `@omnitron-dev/testing/titan` (para pruebas a nivel
   de contenedor con `.override(token).useClass(...)` / `.mock(...)` — consulta más abajo).

Usa `Application.create({ modules: [UsersModule], providers: [[token, def]] })`
cuando proporciones dependencias de nivel raíz **no registradas** (tokens que `UsersModule`
espera pero que no registra por sí mismo):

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
`container.eagerlyInitialize()`, por lo que los proveedores singleton —incluidos tus fakes—
se construyen antes de que `create()` se resuelva.

## Fake frente a mock frente a stub {#fake-vs-mock-vs-stub}

Tres estilos, todos válidos:

- **Fake**: una implementación funcional respaldada por un almacenamiento más simple
  (base de datos en memoria, caché en memoria). Es la mejor opción para pruebas de integración
  de cableado.
- **Mock**: un doble programable que registra llamadas y devuelve
  respuestas configuradas (`vi.fn()`). Es la mejor opción para pruebas unitarias de lógica
  de negocio.
- **Stub**: una respuesta fija en código, sin programación.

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
app.container.register(Database, { useClass: FakeDatabase }, { override: true });
await app.start();

beforeEach(() => {
  (app.container.resolve(Database) as FakeDatabase).reset();
});
```

El mismo fake funciona en todos los niveles de prueba: unitarias, de integración y e2e.

## Los helpers de `@omnitron-dev/testing/titan` {#the-omnitron-devtestingtitan-helpers}

El paquete de pruebas incluye helpers de prueba a nivel de contenedor bajo la
subruta **`@omnitron-dev/testing/titan`** (la entrada `"./titan"` en el
mapa `exports` del paquete). **No** se exportan desde la raíz del paquete;
impórtalos siempre desde la subruta:

```typescript
import {
  createTestModule,
  MockProvider,
  createMockProvider,
} from '@omnitron-dev/testing/titan';
```

Estos envuelven un `TestContainer` (una subclase de `Container`), no una
`Application` iniciada. Úsalos cuando quieras realizar mocking detallado, espionaje (spying)
y registro de interacciones sin levantar todo el ciclo de vida.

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

Solo `.override(token).useValue/useClass/useFactory` pasa `{ override: true }`
internamente. `options.mocks`, `.mock()` y `.stub()` registran **sin**
`{ override: true }` — úsalos para tokens no registrados (pasar un token
ya registrado lanza `DuplicateRegistrationError`; usa `.override()`
para reemplazar un registro existente). Ten en cuenta también que `.stub()` envuelve
las propiedades que no son funciones en `vi.fn(() => value)`:

```typescript
import { createTestModule } from '@omnitron-dev/testing/titan';

const harness = createTestModule({
  providers: [[USERS_SERVICE, { useClass: UsersService }]],
  mocks:     [{ token: DATABASE, mock: new FakeDatabase() }],
});

// Fluent overrides & mocks (each returns `this`):
harness
  .override(CLOCK).useValue({ now: () => 0 })
  .mock(MAILER, { send: vi.fn() }, /* spy */ true)
  .stub(FEATURE_FLAGS, { isEnabled: () => true });

const users = harness.get(USERS_SERVICE);  // resolves from the test container
```

Referencia de métodos (`TestModule`):

| Método | Efecto |
| ------ | ------ |
| `mock(token, mock, spy?)` | Registra `mock` como el valor de un token no registrado (sin `{ override: true }`); opcionalmente envuelve sus métodos en espías. |
| `stub(token, partial)` | Registra una implementación parcial en un token no registrado (envuelve las propiedades que no son funciones en `vi.fn(() => value)`). |
| `override(token)` | Devuelve `{ useValue, useClass, useFactory }` con `{ override: true }` — reemplaza registros existentes. |
| `spy(token, method)` | Espía un método de la instancia ya registrada. |
| `get(token)` | Resuelve desde el contenedor de pruebas. |
| `resetMocks()` / `clearMocks()` / `restore()` | Control del ciclo de vida de los mocks. |
| `cleanup()` | Limpia y restaura el contenedor de pruebas. |

> **Advertencia (`v0.4.48`):** `TestModule.createApplication()` lanza un `TypeError`
> porque asigna a la propiedad de solo lectura (getter-only) `Application.container`.
> Usa `harness.get(token)` para pruebas a nivel de contenedor, o construye
> `new Application({ processHandlers: false, disableGracefulShutdown: true })`
> + `app.registerModule(...)` + `app.container.register(..., { override: true })`
> + `await app.start()` (o un módulo de prueba en `Application.create`) para pruebas
> completas del ciclo de vida (consulta [Integración](./integration.md)).

### `MockProvider` y `createMockProvider` {#mockprovider-and-createmockprovider}

Dos helpers distintos (`packages/testing/src/titan/nexus/mock-provider.ts`):

**`MockProvider`** (líneas 112–126): envuelve un objeto plano para que cada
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

**`createMockProvider(config)`** (líneas 95–97): construye un
`MockProviderDI` a partir de un objeto de configuración
(`MockProviderConfig`, líneas 9–15: `{ token, value?, factory?,
spy?, autoMock? }`). Llama a `.getProvider()` para obtener la definición del proveedor
Nexus:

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
proxy que devuelve de forma perezosa un `vi.fn()` para cada propiedad a la que se accede;
resulta útil para una dependencia que debes satisfacer pero a la que nunca llamas.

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

Útil para intercambiar infraestructura (base de datos, redis, almacenamiento de archivos) por
implementaciones adecuadas para pruebas en muchos tests. Ten en cuenta que esto usa la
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

El espía envuelve la implementación; no la reemplaza. El
helper `TestModule.spy(token, method)` hace lo mismo sobre el contenedor
de pruebas.

## El patrón "dos reales, un fake" {#the-two-real-one-fake-pattern}

Una configuración de integración común — logger real, configuración real, base de datos fake,
servicios reales (cuando `UsersModule` no registra `Database` por sí mismo,
`providers` lo proporciona directamente):

```typescript
const app = await Application.create({
  modules:                 [LoggerModule, ConfigModule.forRoot({ /* ... */ }), UsersModule],
  providers:               [[Database, { useClass: FakeDatabase }]],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

Detecta errores de cableado sin pagar el costo de una base de datos real.

## Antipatrones {#anti-patterns}

- **Sobrescribir demasiado.** Una prueba en la que cada proveedor es un mock está
  probando la prueba, no el código. Sobrescribe solo lo que necesitas
  controlar.
- **Fakes mutables compartidos entre pruebas.** Dos pruebas que comparten un único
  `FakeDatabase` ven los datos de la otra. Usa un fake nuevo por prueba o llama a
  `reset()` en `beforeEach`.
- **Probar el framework.** «¿El contenedor resuelve los proveedores?»
  es trabajo del framework. Prueba tu código; confía en el framework.
