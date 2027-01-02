---
sidebar_position: 2
id: "es/testing/testing-package"
slug: "/es/docs/testing/testing-package"
title: "Paquete @omnitron-dev/testing"
description: "Utilidades de pruebas multi-runtime — helpers asíncronos, adaptadores de runtime y tipos de mock."
locale: "es"
canonicalId: "testing/testing-package"
canonicalSha256: "89e81b9f1d970243"
---

# @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

Helpers de pruebas multi-runtime. El mismo código fuente de pruebas se ejecuta en
**Vitest** (Node), **`bun:test`** (`bun test` en Bun) y **Deno test**.
Proporciona primitivas de mock tipadas, helpers asíncronos, detección de runtime
y código de integración específico para Titan.

Verificado frente a `packages/testing/src/`.

## Qué incluye {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — Helpers de promesas, temporizadores y eventos para pruebas
- `docker/` — Helpers para levantar Postgres / Redis en pruebas
- `helpers/` — Helpers genéricos para pruebas
- `performance/` — Benchmarks y utilidades de latencia
- `runtime/` — Adaptadores de runtime (Node/Vitest, Bun, Deno)
- `titan/` — Utilidades de prueba específicas de Titan (Application, sobrescrituras de DI)
- `env.ts` — Helpers de entorno de pruebas
- `errors.ts` — Helpers de coincidencia de errores
- `globals.d.ts` — Globales de Vitest / Jest (sin importación)
:::

## Detección de runtime {#runtime-detection}

```typescript
import { RUNTIME, loadRuntimeAdapter } from '@omnitron-dev/testing';

RUNTIME;                        // 'node' | 'bun' | 'deno'

const adapter = await loadRuntimeAdapter();
adapter.test('my test', () => { /* ... */ });
adapter.expect(actual).toBe(expected);
```

La misma ruta de código de pruebas se ejecuta sin cambios en Node (mediante Vitest), Bun (mediante
`bun:test`) y Deno (mediante `Deno.test`) para `describe`, `it`, `test`,
`expect`, los cuatro hooks y el mocking principal de `vi` (`fn`, `spyOn`,
`isMockFunction` y métodos de temporizador), garantizado por la prueba de superficie
del adaptador del paquete en los tres runtimes. (Las API avanzadas exclusivas de Vitest, como
el mocking de módulos, siguen siendo específicas de Node/Vitest.)

**Advertencia sobre temporizadores falsos:** `adapter.fakeTimers` / `adapter.vi` funciona en
Node/Vitest y Deno (`FakeTime`), pero en **Bun** delega en `timerUtils`
y actúa como un no-op silencioso en `v0.4.49`. Ten en cuenta también que `supportsFakeTimers()`
/ `skipIfNoFakeTimers()` y los helpers raíz `timerUtils`, `setupFakeTimers`,
`teardownFakeTimers`, `advanceTimersByTime` y `clearAllTimers` solo
detectan/operan en Node/Vitest (devolviendo `false`/`true`/no-op tanto en Bun como en
Deno). Las exportaciones raíz de runtime también incluyen `isNode`, `isBun`, `isDeno`,
`isVitest`, `normalizeGlobalChecks`, `expectAsync`, `sleep` y las subrutas directas
de adaptador `./runtime/vitest`, `./runtime/node`, `./runtime/bun` y
`./runtime/deno`.

## Función mock tipada {#typed-mock-function}

```typescript
import { vi } from 'vitest';

const fetchMock = vi.fn<typeof fetch>();

fetchMock.mockResolvedValue(new Response('hello'));
await someCode(fetchMock);

expect(fetchMock).toHaveBeenCalledWith('/api/foo');
expect(fetchMock.mock.calls).toHaveLength(1);
expect(fetchMock.mock.calls.at(-1)).toEqual(['/api/foo']);
```

Prefiere `mock.calls.at(-1)` para aserciones portables de la última llamada en Node, Bun
y Deno. Ten en cuenta que la interfaz exportada `MockFunction<T>` tipa
`mock.lastCall` como una función (`() => Parameters<T> | undefined`, coincidiendo con el
adaptador de Deno), mientras que `vi.fn()` de Vitest expone `mock.lastCall` como una propiedad
de arreglo (`Parameters<T> | undefined`), por lo que asignar `vi.fn()` directamente a
`MockFunction<T>` o invocar `mock.lastCall()` falla en Vitest.

## Helpers asíncronos — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

También se reexporta desde la raíz del paquete.

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

Consulta periódicamente hasta que un predicado sea verdadero, o lanza un error al cumplirse el plazo:

```typescript
import { waitFor } from '@omnitron-dev/testing';

await waitFor(() => queue.size === 0, {
  timeout: 5_000,
  interval: 50,
  message: 'queue did not drain',
});
```

Valores predeterminados: 5 s de tiempo de espera, 50 ms de intervalo, mensaje `'Condition not met'`.
`waitForCondition(fn, timeout, interval)` realiza la misma comprobación con
argumentos posicionales.

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

Espera varios eventos en un emisor a la vez, resolviendo con sus
payloads en el orden solicitado (y limpiando todos los temporizadores y listeners
restantes mediante `EventListenerTracker` en `finally` si ocurre un timeout o un fallo
de registro):

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` y `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy` registra cada payload de un evento y devuelve
`{ events, clear }`. `EventCollector` hace lo mismo para varios eventos
y añade aserciones:

```typescript
import { EventCollector, createEventSpy } from '@omnitron-dev/testing';

const spy = createEventSpy(bus, 'user.created');
await service.invite({ email: 'a@b.c' });
expect(spy.events).toHaveLength(1);

const collector = new EventCollector(bus);
collector.collect('user.created').collect('user.deleted');
// …
collector.assertEmitted('user.created', 1);
collector.assertNotEmitted('user.deleted');
collector.stop();
```

### `EventListenerTracker` {#eventlistenertracker}

Registra listeners y los elimina todos en una sola llamada — la causa habitual
de fugas en una suite de pruebas es un listener que nadie desvinculó:

```typescript
const tracker = new EventListenerTracker();
tracker.on(emitter, 'data', handler);
afterEach(() => tracker.cleanup());
```

### `flushPromises()` {#flushpromises}

```typescript
import { flushPromises } from '@omnitron-dev/testing';

doSomethingThatScheduledMicrotasks();
await flushPromises();             // microtask queue drained
expect(someState).toBe(/* … */);
```

### `withTimeout(promise, ms, errorMessage?)` / `retry(fn, options?)` / `delay(ms)` / `nextTick()` {#withtimeoutpromise-ms--retryfn-options--delayms--nexttick}

```typescript
const result = await withTimeout(longRunning(), 3_000, 'timed out waiting for job'); // throws TimeoutError
const value = await retry(() => flakyCall(), { retries: 3, delay: 100, backoff: 2 });
```

`RetryOptions` es `{ retries?, delay?, backoff?, onRetry? }`. `retries`
toma el valor predeterminado 3, por lo que una llamada que pase una clave no reconocida seguirá ejecutándose
tres veces y parecerá que funcionó — esta página documentaba anteriormente
`{ attempts: 3 }`, que no se lee en absoluto.

`onRetry(error, attempt)` se dispara entre intentos, que es el hook adecuado cuando
una prueba inestable necesita indicar POR QUÉ se reintentó y no solo que pasó.

### `createDeferred()` / `defer()` — una promesa resuelta desde fuera {#createdeferred--defer--a-promise-resolved-from-outside}

Dos formas de la misma idea, y la diferencia está en lo que recibes de vuelta:

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()` devuelve un `Deferred<T>` simple — `{ promise, resolve, reject }`, sin
clase. `createDeferred()` devuelve un `DeferredPromise<T>`, que añade una cosa:
el getter `isSettled`.

Esa es toda la diferencia, y vale la pena dejarlo claro porque la
suposición obvia es errónea. AMBOS ignoran un segundo `resolve` — eso es
semántica ordinaria de Promise, no algo que añada la clase. Lo que la clase añade
es la capacidad de PREGUNTAR si la promesa se ha resuelto o rechazado sin hacer `await`,
algo que una prueba necesita cuando debe afirmar que algo AÚN NO ha sucedido.

Usa `defer()` a menos que necesites responder esa pregunta.

Cualquiera de los dos es la respuesta correcta cuando una prueba debe esperar algo que un callback
señala, y la respuesta incorrecta cuando una condición simplemente puede sondearse —
`waitFor` existe para eso y no deja una promesa pendiente si el evento
nunca llega.

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

Recopila emisiones de un evento hasta que `condition(events)` devuelve verdadero, y luego
resuelve con ellas. `waitForEvents` arriba espera una de CADA evento nombrado;
esta espera tantas de UN evento como pida la condición.

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

Haz avanzar el tiempo de forma determinista en lugar de usar esperas (`install()`,
`restore()`, `tick(ms)`, `getCurrentTime()`, `getPendingCount()`, `clearAll()`,
`reset()`; ten en cuenta que `setInterval` se emula mediante `setTimeout` recursivo).

## Errores — `errors.ts` {#errors--errorsts}

El paquete exporta sus propias clases de error:

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

`TimeoutError` es lanzado por los helpers de espera, timeout y eventos;
`NotFoundError` es lanzado por `PerfTimer.measure`; y `RetryError` es una
clase de error exportada para uso del consumidor (`retry()` vuelve a lanzar el último error sin procesar
lanzado por `fn` en lugar de envolverlo en `RetryError`).

Para afirmar que una llamada es rechazada, usa `assertRejects` de
`@omnitron-dev/testing/helpers`:

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), Error);
```

Pasa siempre una cadena esperada, una RegExp o un `ErrorConstructor` estándar
(`typeof Error`, por ejemplo `Error`, `TypeError`) como segundo argumento (omitir
`expectedError` tiene un bug en `v0.4.49` por el cual el error de aserción de una promesa resuelta
se captura y se silencia; para subclases personalizadas de `Error` con parámetros
de constructor no estándar como `NotFoundError`, usa
`await expect(...).rejects.toBeInstanceOf(NotFoundError)`).

## Helpers genéricos — `@omnitron-dev/testing/helpers` {#generic-helpers--omnitron-devtestinghelpers}

```typescript
import {
  createTempDir,
  cleanupTempDir,
  suppressConsole,
  withFixture,
  verifyFiniteTraces,
  readTraceBounds,
  recordTraceReceipt,
} from '@omnitron-dev/testing/helpers';

const dir = createTempDir();             // synchronous (returns path)
afterEach(() => cleanupTempDir(dir));    // synchronous

const restore = suppressConsole();       // silence console.* for one test
restore();

await withFixture(myFixture, async (instance) => { /* … */ });
```

Para pruebas exhaustivas de máquinas de estados, `verifyFiniteTraces(model, subject, bounds)`
explora trazas de acciones acotadas frente a un `FiniteTraceModel` (`readTraceBounds()`
lee los límites del entorno) y `recordTraceReceipt(report)` escribe un recibo
de traza verificable.

## Integración específica con Titan — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

Construye un `TestContainer` con objetos `IModule` planos de Nexus, proveedores y
mocks para pruebas unitarias rápidas a nivel de contenedor:

```typescript
import { createModule } from '@omnitron-dev/titan/nexus';
import { createTestModule, type TestModule } from '@omnitron-dev/testing/titan';

const UsersNexusModule = createModule({
  name: 'UsersModule',
  providers: [UsersService],
});

describe('users service', () => {
  let mod: TestModule;

  beforeEach(() => {
    // `modules` expects plain Nexus `IModule` objects (with own `name` and
    // `providers` properties, such as `createModule(...)`), NOT `@Module`-decorated
    // class instances (`new AppModule()`) or `DynamicModule` objects without `.name`.
    mod = createTestModule({
      modules: [UsersNexusModule],
      providers: [[MAILER_TOKEN, { useClass: FakeMailer }]],
      mocks: [{ token: CLOCK_TOKEN, mock: fixedClock, spy: true }],
      config: { name: 'test-app' },
    });
  });

  afterEach(async () => {
    await mod.cleanup();
  });

  it('invites a user', async () => {
    const users = mod.getContainer().resolve(UsersService);
    await users.invite({ email: 'a@b.c' });
  });
});
```

`TestModule` también expone `mock()`, `stub()`,
`override(token).useValue / useClass / useFactory`, `spy()`, `get()`,
`resetMocks()`, `clearMocks()` y `restore()`.

:::warning{title="`createTestModule` y `TestModule.createApplication()` en `v0.4.49`"}
- `createTestModule({ modules })` llama a `Container.loadModule` directamente, lo que
  lee únicamente los campos propios `module.name` / `module.providers` / `module.imports`
  e ignora los metadatos del decorador `@Module(...)`. Pasar `new AppModule()` para
  una clase decorada con `@Module` registra cero proveedores, y pasar
  descriptores `DynamicModule` sin `.name` (como
  `DatabaseTestingModule.forTest(...)` o `TitanDatabaseModule.forRoot(...)`)
  falla en TypeScript y lanza `Circular module dependency detected: undefined -> undefined`
  en tiempo de ejecución. Carga las clases `@Module` y los `DynamicModule` mediante
  `Application.create({ modules: [...], processHandlers: false, disableGracefulShutdown: true })`
  (o `new Application(...)` + `app.registerModule(...)` + `app.register(..., { override: true })`).
- `TestModule.createApplication()` **no** inicia la aplicación y, en
  `v0.4.49`, intenta reasignar la propiedad `container` de solo getter de `Application`
  (`TypeError` en modo estricto de ESM). Reserva `createTestModule` para
  pruebas a nivel de contenedor mediante `mod.getContainer()`.
:::

`testModule()` es lo mismo con un constructor fluido (`withModule`,
`withProvider`, `withMock`, `withConfig`, `withAutoMock`):

```typescript
const mod = testModule()
  .withModule(UsersNexusModule)
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

Un envoltorio más ligero cuando necesitas la propia instancia de `Application` (también expone
`TestApplication.create(rootModule, options?)`, `has()`, `getApplication()`,
`getContainer()`, `addCleanup()`, `spyOn()` y `mock()`):

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

Ten en cuenta dos salvedades de la versión `v0.4.49` sobre `TestApplication`: `bootstrap()` pasa
`gracefulShutdown: false` (que `Application` ignora en favor de
`disableGracefulShutdown` / `processHandlers`), y `override()` accede a un
mapa `container.bindings` inexistente (`TypeError`); para sobrescribir proveedores
de módulos de forma limpia, usa `new Application({ processHandlers: false, disableGracefulShutdown: true })`
con `app.registerModule(...)` y `app.register(token, def, { override: true })`
antes de `app.start()`.

### Fixtures {#fixtures}

`TestSchemas`, `TestConfigs`, `TestRedisConfigs`, `TestModules`,
`TestData` y `TestTiming` son fixtures prediseñados para las formas
comunes — consulta `packages/testing/src/titan/test-fixtures.ts`.

### Pruebas de base de datos, mocks y harnesses {#database-testing-mocks-and-harnesses}

`@omnitron-dev/testing/titan` también exporta helpers de mayor nivel para bases de datos,
mocks de servicios principales, suites de gestor de procesos e inspección del contenedor DI:

| Área | Exportaciones |
| --- | --- |
| **Pruebas de base de datos** | `DatabaseTestingModule` (`forTest`, `createIsolatedModule`), `DatabaseTestingService`, `DATABASE_TESTING_SERVICE`, `createTestDatabase`, `withTestDatabase`, `createTestDatabaseConfigs`, `cleanupTestDatabaseConfigs`, `getRecommendedTestDatabase`, `isDockerAvailable` |
| **Mocks de servicios** | `createMockLogger`, `createMockConfigService`, `createMockRedisManager`, `createMockRedisClient`, `createMockSchedulerService`, `createMockEventBus` |
| **Fixtures de Redis** | `createRedisTestFixture`, `cleanupRedisTestFixture`, `waitForRedis`, `createMockRedis`, `resolveTestRedisEndpoint`, `RedisPerformanceTester` |
| **Gestor de procesos** | `TestProcessManager`, `createTestProcessManager`, `MockProcessSpawner`, `AdvancedMockProcessSpawner`, `SimpleMockProcessSpawner`, `MockWorker`, `MockNetronClient`, `MockWorkerHandle` |
| **Harnesses y aserciones de DI** | `TestContainer`, `createTestContainer`, `createIsolatedTestContainer`, `TestHarness`, `createTestHarness`, `MockProvider`, `SpyProvider`, `StubProvider`, `assertThrows`, `expectResolution`, `expectRejection`, `expectDependency`, `expectLifecycle` |
| **Utilidades de DI y contenedor de Nexus** | `createNexusTestContainer`, `createNexusTestModule`, `NexusTestModule`, `NexusTestModuleBuilder`, `MockProviderDI`, `createMockProvider`, `createAutoMockProvider`, `CallCountExpectation`, `CallArgumentsExpectation`, `NeverCalledExpectation`, `SnapshotContainer`, `IsolatedContainer`, `createTestProvider`, `createTestFactoryProvider`, `createTestClassProvider`, `createTestToken`, `verifyContainerState`, `cleanupTest`, `createTestSuite`, `registerModuleProviders`, `registerProvider`, `createSimpleTestContainer`, `resolveFromModule`, `hasProvider`, `getModuleTokens`, `MockContainer` |

:::note{title="Colisión de nombres con `@omnitron-dev/testing/async`"}
`@omnitron-dev/testing/titan` reexporta las propias utilidades de Nexus `waitFor(condition, timeout?, interval?)`
(argumentos posicionales, lanza un `Error` estándar) y `createDeferred()` (objeto plano
`{ promise, resolve, reject }` sin `isSettled`), que difieren de
`waitFor` basado en `WaitOptions` y `createDeferred` que devuelve `DeferredPromise`
exportados desde `@omnitron-dev/testing` y `@omnitron-dev/testing/async`.
:::

Consulta [Patrones de integración](./integration.md#database-integration) para ver ejemplos concretos de
`DatabaseTestingModule.forTest` y `withTestDatabase`.

## Helpers de Docker — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

Usa los helpers de base de datos y Redis cuando una prueba de integración necesite un servicio real. Cada fábrica devuelve un `DockerContainer` con sus puertos asignados y un método `cleanup()`.

```typescript
import { RedisTestManager, DatabaseTestManager, type DockerContainer } from '@omnitron-dev/testing/docker';

let redis: DockerContainer;
let postgres: DockerContainer;

beforeAll(async () => {
  redis = await RedisTestManager.createRedisContainer({ port: 'auto' });
  postgres = await DatabaseTestManager.createPostgresContainer({ port: 'auto' });
}, 60_000);

afterAll(async () => {
  await redis.cleanup();
  await postgres.cleanup();
});
```

Con `port: 'auto'`, lee el puerto de loopback asignado desde `container.ports.get(6379)`. Las sondas de disponibilidad de PostgreSQL y MySQL usan TCP para que un socket de inicialización temporal no pueda marcar la base de datos como lista. Un `waitFor` personalizado que especifique tanto `port` como `healthcheck` espera a que se cumplan ambas condiciones.

Elige nombres distintos para pruebas en paralelo. Una colisión de nombres falla antes de que el helper pueda tocar el contenedor existente. La limpieza apunta al ID de Docker que creó el gestor. Puedes conectar pruebas a una red existente por nombre. La red permanece con su propietario.

En el repositorio de Omnitron, `pnpm test:ci` inicia un proyecto de Compose dedicado, ejecuta la suite del espacio de trabajo y elimina los recursos de prueba de ese proyecto. Un fallo en el arranque, la suite o el desmontaje devuelve un estado de salida distinto de cero. Al ejecutar dos suites en el mismo host, asigna puertos de prueba diferentes tal como se describe en el archivo Compose raíz.

`RedisTestManager` también construye topologías multinodo —
`createRedisCluster()`, `createRedisSentinel()` y los helpers de ciclo de vida gestionado
`withRedis`, `withRedisCluster`, `withRedisSentinel` — mientras que
`DatabaseTestManager` proporciona adicionalmente `createMySQLContainer`,
`createMariaDBContainer`, `withPostgres` y `withMySQL`, y
`DockerTestManager` (`withContainer`, etc.) es el controlador de menor nivel que comparten.

Para los comandos de contenedor, pasa un array para preservar los argumentos literales, incluidas
las cadenas vacías: `command: ['redis-server', '--save', '']`. Una cadena de texto se ejecuta
deliberadamente a través de `sh -c`; nunca interpoles valores no confiables en esa forma. Los arranques de Docker
se ejecutan de forma asíncrona para que un nodo no pueda bloquear las comprobaciones de disponibilidad de otro nodo. Si falla la creación del clúster, el helper espera a cada intento de creación,
limpia todos los nodos devueltos y elimina su propia red. Los fallos de arranque y de limpieza
permanecen visibles juntos.

## Helpers de rendimiento — `@omnitron-dev/testing/performance` {#performance-helpers--omnitron-devtestingperformance}

```typescript
import { PerfTimer, MemoryLeakDetector } from '@omnitron-dev/testing/performance';

const timer = new PerfTimer();
timer.mark('start');
await parse(LARGE_INPUT);
timer.mark('end');

expect(timer.measure('parse', 'start', 'end')).toBeLessThan(50);
// Repeated runs: timer.getAverage('parse'), timer.getPercentile('parse', 95)
```

Un percentil sobre ejecuciones repetidas es la métrica útil aquí: una única
medición de tiempo de reloj comparada contra un límite fijo en milisegundos
mide tanto la máquina como el código. `MemoryLeakDetector` (`measure()`,
`hasLeak(threshold?)`, `getTrend()`, `reset()`) rastrea el crecimiento del heap entre
iteraciones (ejecuta Node con `--expose-gc` para obtener lecturas precisas).

## Helpers de entorno — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

Los endpoints compartidos para el stack de pruebas. Los puertos difieren deliberadamente de
los valores predeterminados para que una ejecución de pruebas no pueda alcanzar el Redis o
Postgres propio de un desarrollador:

```typescript
import {
  TEST_REDIS_URL,      // redis://localhost:16379
  TEST_POSTGRES_URL,   // postgresql://test:test@localhost:15432/test
  testRedisUrl,
  testPostgresUrl,
} from '@omnitron-dev/testing/env';

const url = testRedisUrl(5);            // …:16379/5
const dbUrl = testPostgresUrl('other'); // …:15432/other
```

Cada valor se puede sobrescribir mediante la variable de entorno correspondiente
(`TEST_REDIS_HOST`, `TEST_REDIS_PORT`, `TEST_POSTGRES_HOST`,
`TEST_POSTGRES_PORT`, `TEST_POSTGRES_USER`, `TEST_POSTGRES_PASSWORD`,
`TEST_POSTGRES_DB` — cada una también exportada como constante desde
`@omnitron-dev/testing/env`).

Usa la constante compartida `TEST_POSTGRES_URL` en las pruebas de base de datos en lugar de repetir un
puerto fijo. Un `TEST_POSTGRES_URL` explícito tiene prioridad; la variable de CI existente
`TEST_DATABASE_URL` sigue siendo aceptada por el resolvedor compartido.
`testPostgresUrl(name)` cambia únicamente el nombre de la base de datos y preserva el servidor,
las credenciales y las opciones de consulta seleccionados. Las sondas de integración de PostgreSQL de Omnitron
hacen que la CI falle cuando ese servicio de pruebas no está disponible. Las ejecuciones locales informan las
suites afectadas como omitidas y explican cómo iniciar la infraestructura de pruebas.

Las pruebas del espacio de trabajo usan el modo de entorno estricto de Turbo. Los ajustes declarados `TEST_*`,
`OMNITRON_TEST_*`, `OMNITRON_HOME` y `USE_MOCK_REDIS` llegan a los procesos de prueba
y afectan sus claves de caché. Los ajustes de conexión de Docker y los directorios temporales
pasan de forma explícita. Por lo tanto, un puerto de pruebas personalizado selecciona el
mismo endpoint en una prueba directa de paquete y en el comando completo del espacio de trabajo.

## Configuración base de Vitest {#vitest-configuration-baseline}

```typescript
// vitest.config.ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment:   'node',
    setupFiles:    ['./test/setup.ts'],
    include:       ['src/**/*.test.ts', 'test/**/*.test.ts'],
    coverage:      { reporter: ['text', 'html', 'lcov'] },
    pool:          'forks',          // crash isolation
    maxWorkers:    2,               // bounded concurrency
    testTimeout:   10_000,
    hookTimeout:   30_000,
    globals:       false,             // explicit imports; set `true` in suites using `loadRuntimeAdapter()`
  },
});
```

> **Nota para `loadRuntimeAdapter()`:** El adaptador de entorno de ejecución de Node lee
> `global.describe`, `global.test`, `global.it`, `global.expect` y
> `global.vi`. Las suites que llamen a `loadRuntimeAdapter()` deben habilitar
> `globals: true` en su configuración de Vitest (o usar importaciones explícitas de Vitest en
> suites exclusivas de Node).

Cuando las pruebas habiliten globals, declara `"types": ["node", "vitest/globals"]` en
su configuración de TypeScript. La resolución de paquetes admite tanto diseños de dependencias
elevados (hoisted) como aislados; una inclusión explícita de `node_modules/vitest/globals.d.ts`
asume un único diseño. Omnitron comparte estas opciones mediante
`tsconfig.vitest.json`. Mantén el `tsBuildInfoFile` de pruebas separado de la caché de compilación
para que las comprobaciones incrementales no puedan reutilizar diagnósticos de un conjunto de archivos diferente.

## Pruebas multi-entorno — Node + Bun + Deno {#cross-runtime-tests--node--bun--deno}

```typescript
// test/cross.test.ts (same file)
import { loadRuntimeAdapter } from '@omnitron-dev/testing';

const t = await loadRuntimeAdapter();

t.test('runs everywhere', () => {
  t.expect(1 + 1).toBe(2);
});
```

Ejecuta con:

```bash
vitest run test/cross.test.ts            # Node
bun test test/cross.test.ts              # Bun
deno test test/cross.test.ts             # Deno
```

Mismo código fuente, tres entornos de ejecución, aserciones idénticas.

## Buenas prácticas {#best-practices}

- **Usa `createTestModule` (o `TestApplication`)** para cualquier prueba que toque
  múltiples módulos — conecta el DI real y desmonta limpiamente mediante `cleanup()`.
- **Sobrescribe en los límites**, no en el medio. Sobrescribe el
  servicio de correo (límite externo); no sobrescribas un servicio
  interno.
- **Elige el helper de base de datos adecuado:** `createTestDatabase({ forceSqlite: true })`
  o `withTestDatabase` para pruebas rápidas en SQLite; `DatabaseTestingModule.forTest`
  frente a `TEST_POSTGRES_URL` o `DatabaseTestManager.createPostgresContainer`
  cuando el comportamiento dependa de la semántica real de Postgres (RLS, bloqueos consultivos, jsonb).
- **`waitForEvents` / `createEventSpy`** para aserciones de eventos; evita `setTimeout`.
- **Usa `assertRejects` (`@omnitron-dev/testing/helpers`) o `assertThrows`
  (`@omnitron-dev/testing/titan`)** en lugar de `try/catch + expect.fail` —
  es más legible y captura más información.

## Antipatrones {#anti-patterns}

- **Esperar con pausas fijas a que se resuelvan promesas.** Usa `flushPromises`, `waitFor` o
  `waitForCondition`.
- **Compartir `Application` entre pruebas** sin un reinicio adecuado.
  El estado de DI mutado se filtra.
- **Red real en pruebas unitarias.** Usa mocks; reserva la red real para
  integración / E2E.
- **Pruebas que dependen del orden.** Vitest paraleliza; una
  prueba dependiente del orden es un fallo intermitente futuro.

## Véase también {#see-also}

- [Resumen de pruebas](./index.md) — la pirámide y cuándo usar cada herramienta
- [Patrones de integración](./integration.md) — `createTestModule` y recetas de base de datos
- [Pruebas multi-entorno](./cross-runtime.md) — Node + Bun + Deno
- [Pruebas de componentes React](./react.md) — patrones de `TestNetronProvider`
- [common — helpers de promesas](../utilities/common.md#promise-helpers) — bloques básicos sobre los que se construye `testing`
