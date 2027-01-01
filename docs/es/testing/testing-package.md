---
sidebar_position: 2
id: "es/testing/testing-package"
slug: "/es/docs/testing/testing-package"
title: "Paquete @omnitron-dev/testing"
description: "Utilidades de prueba multi-entorno: asistentes asíncronos, adaptadores de entorno de ejecución y tipos de mocks."
locale: "es"
canonicalId: "testing/testing-package"
canonicalSha256: "bec71e7a633bdbea"
---

# @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

Asistentes de prueba multi-entorno de ejecución. El mismo código fuente de pruebas se ejecuta en
**Vitest** (Node), **`bun:test`** (`bun test` en Bun) y **Deno test**.
Proporciona primitivas de mock tipadas, asistentes asíncronos, detección del entorno de ejecución y
utilidades de integración específicas para Titan.

Verificado con `packages/testing/src/`.

## Contenido del paquete {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — Asistentes de promesas, temporizadores y eventos para pruebas
- `docker/` — Asistentes para iniciar Postgres / Redis en pruebas
- `helpers/` — Asistentes genéricos de prueba
- `performance/` — Utilidades de benchmarks y latencia
- `runtime/` — Adaptadores de entorno de ejecución (Node/Vitest, Bun, Deno)
- `titan/` — Utilidades de prueba específicas de Titan (Application, sobrescrituras de DI)
- `env.ts` — Asistentes de entorno de pruebas
- `errors.ts` — Asistentes para coincidencia de errores
- `globals.d.ts` — Globales de Vitest / Jest (sin importación)
:::

## Detección del entorno de ejecución {#runtime-detection}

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
`isMockFunction` y los métodos de temporizadores), garantizado por la prueba de superficie del adaptador
del paquete en los tres entornos de ejecución. (Las API avanzadas exclusivas de Vitest, como el
mocking de módulos, siguen siendo específicas de Node/Vitest.)

**Advertencia sobre temporizadores simulados:** `fakeTimers` funciona en Node/Vitest y Deno
(`FakeTime`), pero en **Bun**, `fakeTimers` delega en `timerUtils` y actúa como
una operación nula silenciosa en `v0.4.46` (comprueba `supportsFakeTimers()` /
`skipIfNoFakeTimers()`). Las exportaciones raíz del entorno de ejecución también incluyen `isNode`, `isBun`,
`isDeno`, `isVitest`, `normalizeGlobalChecks`, `expectAsync`, `sleep`,
`timerUtils`, `setupFakeTimers`, `teardownFakeTimers`, `advanceTimersByTime`,
`clearAllTimers` y las subrutas directas del adaptador `./runtime/vitest`,
`./runtime/node`, `./runtime/bun` y `./runtime/deno`.

## Función mock tipada {#typed-mock-function}

```typescript
import type { MockFunction } from '@omnitron-dev/testing';

const fetchMock: MockFunction<typeof fetch> = vi.fn();

fetchMock.mockResolvedValue(new Response('hello'));
await someCode(fetchMock);

expect(fetchMock).toHaveBeenCalledWith('/api/foo');
expect(fetchMock.mock.calls).toHaveLength(1);
expect(fetchMock.mock.lastCall()).toEqual(['/api/foo']);
```

`MockFunction<T>` conserva el tipo de `T` para que `mock.calls[0]` sea la
tupla de parámetros inferida y no `any[]`.

## Asistentes asíncronos — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

También se reexporta desde la raíz del paquete.

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

Consulta periódicamente hasta que un predicado sea verdadero o lanza un error al cumplirse el plazo:

```typescript
import { waitFor } from '@omnitron-dev/testing';

await waitFor(() => queue.size === 0, {
  timeout: 5_000,
  interval: 50,
  message: 'queue did not drain',
});
```

Valores predeterminados: tiempo de espera de 5 s, intervalo de 50 ms, mensaje `'Condition not met'`.
`waitForCondition(fn, timeout, interval)` realiza la misma comprobación con
argumentos posicionales.

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

Espera varios eventos en un emisor a la vez, resolviendo con sus
cargas útiles en el orden solicitado (y limpiando todos los temporizadores y listeners
restantes mediante `EventListenerTracker` en `finally` si se agota el tiempo o falla el registro):

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` y `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy` registra cada carga útil de un evento y devuelve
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

Registra listeners y los elimina todos en una sola llamada: la causa
habitual de una suite de pruebas con fugas es un listener que nadie desvinculó:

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
toma por defecto el valor 3, por lo que una llamada que pasa una clave no reconocida sigue ejecutándose tres
veces y parece haber funcionado; esta página documentaba anteriormente
`{ attempts: 3 }`, que no se lee en absoluto.

`onRetry(error, attempt)` se dispara entre intentos, que es el hook que debe usarse cuando
una prueba inestable necesita indicar POR QUÉ se reintentó en lugar de solo que pasó.

### `createDeferred()` / `defer()` — una promesa resuelta desde el exterior {#createdeferred--defer--a-promise-resolved-from-outside}

Dos formas de la misma idea, y la diferencia radica en lo que obtienes de vuelta:

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()` devuelve un `Deferred<T>` simple (`{ promise, resolve, reject }`), sin
clase. `createDeferred()` devuelve un `DeferredPromise<T>`, que añade una cosa:
el getter `isSettled`.

Esa es toda la diferencia, y vale la pena decirlo con claridad porque la
suposición obvia es incorrecta. AMBAS ignoran un segundo `resolve`: esa es
la semántica normal de las promesas, no algo que añada la clase. Lo que añade la clase
es la capacidad de PREGUNTAR si la promesa se ha resuelto o rechazado sin esperarla,
algo que una prueba necesita cuando debe afirmar que algo aún NO ha ocurrido.

Usa `defer()` a menos que necesites responder esa pregunta.

Cualquiera de las dos es la respuesta correcta cuando una prueba debe esperar algo que un callback
señala, y la respuesta incorrecta cuando una condición simplemente puede sondearse:
`waitFor` existe para eso y no deja una promesa colgada si el evento
nunca llega.

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

Recopila emisiones de un evento hasta que `condition(events)` devuelva true y luego
resuelve con ellas. `waitForEvents`, descrito arriba, espera una emisión de CADA evento nombrado;
este espera tantas de UN solo evento como indique la condición.

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

Haz avanzar el tiempo de forma determinista en lugar de esperar con sleep (`install()`,
`restore()`, `tick(ms)`, `getCurrentTime()`, `getPendingCount()`, `clearAll()`,
`reset()`; ten en cuenta que `setInterval` se emula mediante `setTimeout` recursivo).

## Errores — `errors.ts` {#errors--errorsts}

El paquete exporta sus propias clases de error:

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

Los asistentes de espera, tiempo límite y eventos lanzan `TimeoutError`;
`PerfTimer.measure` lanza `NotFoundError`; y `RetryError` es una
clase de error exportada para uso del consumidor (`retry()` vuelve a lanzar el último error sin procesar
lanzado por `fn` en lugar de envolverlo en `RetryError`).

Para afirmar que una llamada se rechaza, usa `assertRejects` de
`@omnitron-dev/testing/helpers`:

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), NotFoundError);
```

Pasa siempre una cadena esperada, una expresión regular (RegExp) o un constructor de error como segundo
argumento (omitir `expectedError` tiene un error en `v0.4.46` por el cual el error de aserción
de una promesa resuelta se captura y se silencia).

## Asistentes genéricos — `@omnitron-dev/testing/helpers` {#generic-helpers--omnitron-devtestinghelpers}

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
lee los límites del entorno) y `recordTraceReceipt(report)` escribe un comprobante
de traza verificable.

## Integración específica de Titan — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

Construye un contenedor con tus módulos, proveedores y mocks, y puede
crear una `Application` a partir de él:

```typescript
import { createTestModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

describe('users service', () => {
  let mod: TestModule;

  beforeEach(() => {
    // `modules` expects `IModule` instances (e.g. `new AppModule()`), not bare
    // `@Module` class constructors.
    mod = createTestModule({
      modules: [new AppModule()],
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

:::warning{title="`TestModule.createApplication()` en `v0.4.46`"}
`createApplication()` **no** inicia la aplicación y, en `v0.4.46`,
intenta reasignar la propiedad `container` de solo getter de `Application` (lanzando
`TypeError: Cannot set property container of #<Application> which has only a getter`
en modo estricto de ESM). Reserva `createTestModule` para pruebas a nivel de contenedor mediante
`mod.getContainer()` y usa `Application.create({ modules, providers, disableGracefulShutdown: true })`
cuando una prueba necesite el ciclo de vida completo de `Application`.
:::

`testModule()` es lo mismo con un constructor fluido (`withModule`,
`withProvider`, `withMock`, `withConfig`, `withAutoMock`):

```typescript
const mod = testModule()
  .withModule(new AppModule())
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

Un envoltorio más ligero cuando quieres la propia Application (también expone
`TestApplication.create(rootModule, options?)`, `has()`, `getApplication()`,
`getContainer()`, `addCleanup()`, `spyOn()` y `mock()`):

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

Ten en cuenta dos advertencias de `v0.4.46` en `TestApplication`: `bootstrap()` pasa
`gracefulShutdown: false` (que `Application` ignora en favor de
`disableGracefulShutdown` / `processHandlers`), y `override()` accede a un
mapa `container.bindings` inexistente (`TypeError`); en su lugar, pasa las sobrescrituras mediante
`Application.create({ modules, providers })`.

### Fixtures {#fixtures}

`TestSchemas`, `TestConfigs`, `TestRedisConfigs`, `TestModules`,
`TestData` y `TestTiming` son fixtures predefinidos para las estructuras
habituales; consulta `packages/testing/src/titan/test-fixtures.ts`.

### Pruebas de bases de datos, mocks y harnesses {#database-testing-mocks-and-harnesses}

`@omnitron-dev/testing/titan` también exporta asistentes de más alto nivel para bases de datos,
mocks de servicios principales, suites de gestor de procesos e inspección de contenedores de DI:

| Área | Exportaciones |
| --- | --- |
| **Pruebas de bases de datos** | `DatabaseTestingModule` (`forTest`, `createIsolatedModule`), `DatabaseTestingService`, `DATABASE_TESTING_SERVICE`, `createTestDatabase`, `withTestDatabase`, `createTestDatabaseConfigs`, `cleanupTestDatabaseConfigs`, `getRecommendedTestDatabase`, `isDockerAvailable` |
| **Mocks de servicios** | `createMockLogger`, `createMockConfigService`, `createMockRedisManager`, `createMockRedisClient`, `createMockSchedulerService`, `createMockEventBus` |
| **Fixtures de Redis** | `createRedisTestFixture`, `cleanupRedisTestFixture`, `waitForRedis`, `createMockRedis`, `resolveTestRedisEndpoint`, `RedisPerformanceTester` |
| **Gestor de procesos** | `TestProcessManager`, `createTestProcessManager`, `MockProcessSpawner`, `AdvancedMockProcessSpawner`, `SimpleMockProcessSpawner`, `MockWorker`, `MockNetronClient`, `MockWorkerHandle` |
| **Harnesses de DI y aserciones** | `TestContainer`, `createTestContainer`, `createIsolatedTestContainer`, `TestHarness`, `createTestHarness`, `MockProvider`, `SpyProvider`, `StubProvider`, `assertThrows`, `expectResolution`, `expectRejection`, `expectDependency`, `expectLifecycle` |
| **Utilidades de DI de Nexus y contenedores** | `createNexusTestContainer`, `createNexusTestModule`, `NexusTestModule`, `NexusTestModuleBuilder`, `MockProviderDI`, `createMockProvider`, `createAutoMockProvider`, `CallCountExpectation`, `CallArgumentsExpectation`, `NeverCalledExpectation`, `SnapshotContainer`, `IsolatedContainer`, `createTestProvider`, `createTestFactoryProvider`, `createTestClassProvider`, `createTestToken`, `verifyContainerState`, `cleanupTest`, `createTestSuite`, `registerModuleProviders`, `registerProvider`, `createSimpleTestContainer`, `resolveFromModule`, `hasProvider`, `getModuleTokens`, `MockContainer` |

:::note{title="Colisión de nombres con `@omnitron-dev/testing/async`"}
`@omnitron-dev/testing/titan` reexporta el propio `waitFor(condition, timeout?, interval?)` de Nexus
(argumentos posicionales, lanza un `Error` simple) y `createDeferred()` (`{ promise, resolve, reject }`
simple sin `isSettled`), que difieren del `waitFor` basado en `WaitOptions` y del `createDeferred`
que devuelve `DeferredPromise` exportados desde `@omnitron-dev/testing` y `@omnitron-dev/testing/async`.
:::

Consulta [Patrones de integración](./integration.md#database-integration) para ver ejemplos concretos
de `DatabaseTestingModule.forTest` y `withTestDatabase`.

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

Con `port: 'auto'`, lee el puerto de loopback asignado desde `container.ports.get(6379)`. Las sondas de disponibilidad de PostgreSQL y MySQL usan TCP para que un socket temporal de inicialización no pueda marcar la base de datos como lista. Un `waitFor` personalizado que especifique tanto `port` como `healthcheck` espera a que se cumplan ambas condiciones.

Elige nombres distintos para las pruebas en paralelo. Una colisión de nombres falla antes de que el helper pueda tocar el contenedor existente. La limpieza apunta al ID de Docker que creó el gestor. Puedes conectar las pruebas a una red existente por nombre. La red permanece con su propietario.

En el repositorio de Omnitron, `pnpm test:ci` inicia un proyecto de Compose dedicado, ejecuta la suite del espacio de trabajo y elimina los recursos de prueba de ese proyecto. Un fallo en el arranque, en la suite o en el desmontaje devuelve un código de salida distinto de cero. Al ejecutar dos suites en el mismo host, asigna diferentes puertos de prueba tal como se describe en el archivo Compose raíz.

`RedisTestManager` también construye topologías multinodo — `createRedisCluster()`, `createRedisSentinel()` y los helpers de ciclo de vida gestionado `withRedis`, `withRedisCluster`, `withRedisSentinel` — mientras que `DatabaseTestManager` proporciona además `createMySQLContainer`, `createMariaDBContainer`, `withPostgres` y `withMySQL`, y `DockerTestManager` (`withContainer`, etc.) es el controlador de más bajo nivel que comparten.

Para los comandos de contenedor, pasa un arreglo para preservar los argumentos literales, incluidas las cadenas vacías: `command: ['redis-server', '--save', '']`. Una cadena de texto se ejecuta deliberadamente a través de `sh -c`; nunca interpoles valores no confiables en esa forma. Los arranques de Docker se ejecutan de forma asíncrona para que un nodo no pueda bloquear las comprobaciones de disponibilidad de otro nodo. Si la creación del clúster falla, el helper espera a que finalice cada intento de creación, limpia todos los nodos devueltos y elimina su propia red. Los fallos de arranque y de limpieza permanecen visibles juntos.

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

Un percentil sobre ejecuciones repetidas es la métrica útil aquí: una única medición de tiempo de reloj comparada contra un límite fijo en milisegundos mide tanto la máquina como el código. `MemoryLeakDetector` (`measure()`, `hasLeak(threshold?)`, `getTrend()`, `reset()`) rastrea el crecimiento del heap entre iteraciones (ejecuta Node con `--expose-gc` para obtener lecturas precisas).

## Helpers de entorno — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

Los endpoints compartidos para el stack de pruebas. Los puertos difieren deliberadamente de los predeterminados para que una ejecución de pruebas no pueda alcanzar el Redis o Postgres propio de un desarrollador:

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

Cada valor se puede sobrescribir mediante la variable de entorno correspondiente (`TEST_REDIS_HOST`, `TEST_REDIS_PORT`, `TEST_POSTGRES_HOST`, `TEST_POSTGRES_PORT`, `TEST_POSTGRES_USER`, `TEST_POSTGRES_PASSWORD`, `TEST_POSTGRES_DB`; cada una también exportada como constante desde `@omnitron-dev/testing/env`).

Usa la variable compartida `TEST_POSTGRES_URL` en las pruebas de base de datos en lugar de repetir un puerto fijo. Una `TEST_POSTGRES_URL` explícita tiene prioridad; la variable de CI existente `TEST_DATABASE_URL` sigue siendo aceptada por el resolvedor compartido. `testPostgresUrl(name)` cambia únicamente el nombre de la base de datos y preserva el servidor seleccionado, las credenciales y las opciones de consulta. Las sondas de integración de PostgreSQL de Omnitron hacen fallar la CI cuando ese servicio de prueba no está disponible. Las ejecuciones locales informan las suites afectadas como omitidas y explican cómo iniciar la infraestructura de pruebas.

Las pruebas del espacio de trabajo usan el modo de entorno estricto de Turbo. Las configuraciones declaradas `TEST_*`, `OMNITRON_TEST_*`, `OMNITRON_HOME` y `USE_MOCK_REDIS` llegan a los procesos de prueba y afectan sus claves de caché. Los ajustes de conexión de Docker y los directorios temporales se propagan explícitamente. Por lo tanto, un puerto de prueba personalizado selecciona el mismo endpoint tanto en una prueba directa de paquete como en el comando completo del espacio de trabajo.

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

Cuando las pruebas habilitan globales, declara `"types": ["node", "vitest/globals"]` en su configuración de TypeScript. La resolución de paquetes admite disposiciones de dependencias tanto elevadas (hoisted) como aisladas; incluir explícitamente `node_modules/vitest/globals.d.ts` asume una sola disposición. Omnitron comparte estas opciones mediante `tsconfig.vitest.json`. Mantén el `tsBuildInfoFile` de pruebas separado de la caché de compilación para que las comprobaciones incrementales no puedan reutilizar diagnósticos de un conjunto de archivos diferente.

## Pruebas multi-runtime — Node + Bun + Deno {#cross-runtime-tests--node--bun--deno}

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

Mismo código fuente, tres runtimes, aserciones idénticas.

## Buenas prácticas {#best-practices}

- **Usa `createTestModule` (o `TestApplication`)** para cualquier prueba que involucre múltiples módulos: conecta la DI real y realiza el desmontaje limpiamente mediante `cleanup()`.
- **Sobrescribe en los límites**, no en el medio. Sobrescribe el servicio de correo (límite externo), no sobrescribas un servicio interno.
- **Elige el helper de base de datos adecuado:** `createTestDatabase({ forceSqlite: true })` o `withTestDatabase` para pruebas rápidas con SQLite; `DatabaseTestingModule.forTest` con `TEST_POSTGRES_URL` o `DatabaseTestManager.createPostgresContainer` cuando el comportamiento dependa de la semántica real de Postgres (RLS, bloqueos consultivos, jsonb).
- **`waitForEvents` / `createEventSpy`** para aserciones de eventos; evita `setTimeout`.
- **Usa `assertRejects` (`@omnitron-dev/testing/helpers`) o `assertThrows` (`@omnitron-dev/testing/titan`)** en lugar de `try/catch + expect.fail`: es más legible y captura más información.

## Antipatrones {#anti-patterns}

- **Esperar con pausas a que se resuelvan las promesas.** Usa `flushPromises`, `waitFor` o `waitForCondition`.
- **Compartir una instancia de `Application` entre pruebas** sin un reinicio adecuado. El estado mutado de la DI se filtra.
- **Red real en pruebas unitarias.** Usa mocks; reserva la red real para integración / E2E.
- **Pruebas que dependen del orden.** Vitest paraleliza; una prueba dependiente del orden es un fallo intermitente futuro.

## Véase también {#see-also}

- [Resumen de pruebas](./index.md) — la pirámide y cuándo usar cada herramienta
- [Patrones de integración](./integration.md) — `createTestModule` y recetas de bases de datos
- [Pruebas multi-runtime](./cross-runtime.md) — Node + Bun + Deno
- [Pruebas de componentes React](./react.md) — patrones de `TestNetronProvider`
- [common — helpers de promesas](../utilities/common.md#promise-helpers) — bloques fundamentales sobre los que se construye `testing`
