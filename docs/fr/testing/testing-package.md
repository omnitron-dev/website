---
sidebar_position: 2
id: "fr/testing/testing-package"
slug: "/fr/docs/testing/testing-package"
title: "Paquet @omnitron-dev/testing"
description: "Utilitaires de test multi-environnements — assistants asynchrones, adaptateurs d'exécution et types de mocks."
locale: "fr"
canonicalId: "testing/testing-package"
canonicalSha256: "89e81b9f1d970243"
---

# @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

Assistants de test multi-environnements. Le même code source de test s'exécute sur
**Vitest** (Node), **`bun:test`** (`bun test` sur Bun) et **Deno test**.
Fournit des primitives de mock typées, des assistants asynchrones, une détection d'environnement d'exécution et des utilitaires de test spécifiques à Titan.

Vérifié par rapport à `packages/testing/src/`.

## Contenu du paquet {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — Assistants de promesses, minuteurs et événements pour les tests
- `docker/` — Assistants pour démarrer Postgres / Redis dans les tests
- `helpers/` — Assistants de test génériques
- `performance/` — Utilitaires de benchmarks et de latence
- `runtime/` — Adaptateurs d'environnement d'exécution (Node/Vitest, Bun, Deno)
- `titan/` — Utilitaires de test spécifiques à Titan (Application, surcharges DI)
- `env.ts` — Assistants d'environnement de test
- `errors.ts` — Assistants de correspondance d'erreurs
- `globals.d.ts` — Globales Vitest / Jest (sans import)
:::

## Détection de l'environnement d'exécution {#runtime-detection}

```typescript
import { RUNTIME, loadRuntimeAdapter } from '@omnitron-dev/testing';

RUNTIME;                        // 'node' | 'bun' | 'deno'

const adapter = await loadRuntimeAdapter();
adapter.test('my test', () => { /* ... */ });
adapter.expect(actual).toBe(expected);
```

Le même chemin de code de test s'exécute sans modification sur Node (via Vitest), Bun (via
`bun:test`) et Deno (via `Deno.test`) pour `describe`, `it`, `test`,
`expect`, les quatre hooks et les fonctions de base de simulation `vi` (`fn`, `spyOn`,
`isMockFunction` et les méthodes de minuteurs) — garantis par le test de surface d'adaptateur du paquet sur les trois environnements d'exécution. (Les API avancées propres à Vitest, telles que la simulation de modules, restent spécifiques à Node/Vitest.)

**Avertissement concernant les faux minuteurs :** `adapter.fakeTimers` / `adapter.vi` fonctionne sur
Node/Vitest et Deno (`FakeTime`), mais sur **Bun**, il délègue à `timerUtils`
et agit comme une opération sans effet silencieuse dans la version `v0.4.49`. Notez également que `supportsFakeTimers()`
/ `skipIfNoFakeTimers()` et les assistants racine `timerUtils`, `setupFakeTimers`,
`teardownFakeTimers`, `advanceTimersByTime` et `clearAllTimers` ne détectent et n'opèrent que sur Node/Vitest (en renvoyant `false`/`true`/sans effet sur Bun et Deno). Les exports racine de l'environnement d'exécution incluent également `isNode`, `isBun`, `isDeno`,
`isVitest`, `normalizeGlobalChecks`, `expectAsync`, `sleep` et les sous-chemins directs d'adaptateurs
`./runtime/vitest`, `./runtime/node`, `./runtime/bun` et
`./runtime/deno`.

## Fonction de mock typée {#typed-mock-function}

```typescript
import { vi } from 'vitest';

const fetchMock = vi.fn<typeof fetch>();

fetchMock.mockResolvedValue(new Response('hello'));
await someCode(fetchMock);

expect(fetchMock).toHaveBeenCalledWith('/api/foo');
expect(fetchMock.mock.calls).toHaveLength(1);
expect(fetchMock.mock.calls.at(-1)).toEqual(['/api/foo']);
```

Privilégiez `mock.calls.at(-1)` pour des assertions portables sur le dernier appel entre Node, Bun
et Deno. Notez que l'interface exportée `MockFunction<T>` type
`mock.lastCall` comme une fonction (`() => Parameters<T> | undefined`, correspondant à
l'adaptateur Deno), alors que `vi.fn()` de Vitest expose `mock.lastCall` comme une propriété de tableau (`Parameters<T> | undefined`), de sorte qu'affecter directement `vi.fn()` à
`MockFunction<T>` ou invoquer `mock.lastCall()` échoue sur Vitest.

## Assistants asynchrones — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

Également réexportés depuis la racine du paquet.

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

Interroge périodiquement jusqu'à ce qu'un prédicat soit vrai, ou lève une erreur à l'échéance :

```typescript
import { waitFor } from '@omnitron-dev/testing';

await waitFor(() => queue.size === 0, {
  timeout: 5_000,
  interval: 50,
  message: 'queue did not drain',
});
```

Valeurs par défaut : délai d'expiration de 5 s, intervalle de 50 ms, message `'Condition not met'`.
`waitForCondition(fn, timeout, interval)` effectue la même vérification avec
des arguments positionnels.

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

Attend plusieurs événements simultanément sur un émetteur, en résolvant avec leurs
charges utiles dans l'ordre demandé (et en nettoyant tous les minuteurs et écouteurs
restants via `EventListenerTracker` dans `finally` en cas de dépassement de délai ou d'échec
d'enregistrement) :

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` et `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy` enregistre chaque charge utile pour un événement et renvoie
`{ events, clear }`. `EventCollector` fait de même pour plusieurs événements
et ajoute des assertions :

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

Enregistre des écouteurs et les supprime tous en un seul appel — la cause habituelle
d'une suite de tests qui fuit est un écouteur que personne n'a détaché :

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

`RetryOptions` est `{ retries?, delay?, backoff?, onRetry? }`. `retries`
vaut 3 par défaut, de sorte qu'un appel qui transmet une clé non reconnue s'exécute tout de même trois
fois et semble avoir fonctionné — cette page documentait précédemment
`{ attempts: 3 }`, qui n'est pas lu du tout.

`onRetry(error, attempt)` se déclenche entre les tentatives, ce qui en fait le hook à utiliser lorsqu'un
test instable doit indiquer POURQUOI il a réessayé plutôt que seulement qu'il a réussi.

### `createDeferred()` / `defer()` — une promesse résolue de l'extérieur {#createdeferred--defer--a-promise-resolved-from-outside}

Deux formes de la même idée, et la différence réside dans ce que vous obtenez en retour :

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()` renvoie un simple `Deferred<T>` — `{ promise, resolve, reject }`, sans
classe. `createDeferred()` renvoie une `DeferredPromise<T>`, qui ajoute une seule chose :
le getter `isSettled`.

C'est là toute la différence, et cela mérite d'être énoncé clairement car l'intuition évidente
est fausse. Un second `resolve` est ignoré par LES DEUX — il s'agit de la
sémantique ordinaire des promesses, et non d'un comportement ajouté par la classe. Ce que la classe ajoute,
c'est la possibilité de DEMANDER si la promesse a été réglée sans l'attendre,
ce dont un test a besoin lorsqu'il doit vérifier que quelque chose ne s'est PAS encore produit.

Utilisez `defer()` sauf si vous avez besoin d'obtenir cette réponse.

L'une ou l'autre est la bonne solution lorsqu'un test doit attendre quelque chose qu'un callback
signale, et la mauvaise solution lorsqu'une condition peut simplement être interrogée périodiquement —
`waitFor` existe pour cela et ne laisse pas une promesse en suspens si l'événement
n'arrive jamais.

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

Rassemble les émissions d'un événement jusqu'à ce que `condition(events)` renvoie vrai, puis
résout avec celles-ci. `waitForEvents` ci-dessus attend une émission de CHAQUE événement nommé ;
celle-ci attend autant d'émissions d'UN SEUL événement que la condition le demande.

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

Fait avancer le temps de manière déterministe au lieu de mettre l'exécution en pause (`install()`,
`restore()`, `tick(ms)`, `getCurrentTime()`, `getPendingCount()`, `clearAll()`,
`reset()` ; notez que `setInterval` est émulé via un `setTimeout` récursif).

## Erreurs — `errors.ts` {#errors--errorsts}

Le paquet exporte ses propres classes d'erreurs :

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

`TimeoutError` est levée par les assistants d'attente, de délai d'expiration et d'événements ;
`NotFoundError` est levée par `PerfTimer.measure` ; et `RetryError` est une
classe d'erreur exportée à l'usage des consommateurs (`retry()` relance l'erreur brute finale
levée par `fn` plutôt que de l'encapsuler dans `RetryError`).

Pour vérifier qu'un appel rejette, utilisez `assertRejects` depuis
`@omnitron-dev/testing/helpers` :

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), Error);
```

Passez toujours une chaîne attendue, une RegExp ou un `ErrorConstructor` standard
(`typeof Error`, par ex. `Error`, `TypeError`) comme deuxième argument (omettre
`expectedError` souffre d'un bogue dans `v0.4.49` où l'erreur d'assertion d'une promesse résolue
est interceptée et avalée ; pour les sous-classes `Error` personnalisées avec des paramètres
de constructeur non standard telles que `NotFoundError`, utilisez
`await expect(...).rejects.toBeInstanceOf(NotFoundError)`).

## Assistants génériques — `@omnitron-dev/testing/helpers` {#generic-helpers--omnitron-devtestinghelpers}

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

Pour les tests exhaustifs de machines à états, `verifyFiniteTraces(model, subject, bounds)`
explore les traces d'actions bornées par rapport à un `FiniteTraceModel` (`readTraceBounds()`
lit les bornes d'environnement) et `recordTraceReceipt(report)` écrit un reçu de trace
vérifiable.

## Intégration spécifique à Titan — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

Construit un `TestContainer` avec des objets Nexus `IModule` simples, des fournisseurs et des mocks pour des tests unitaires rapides au niveau du conteneur :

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

`TestModule` expose également `mock()`, `stub()`, `override(token).useValue / useClass / useFactory`, `spy()`, `get()`, `resetMocks()`, `clearMocks()` et `restore()`.

:::warning{title="`createTestModule` et `TestModule.createApplication()` en `v0.4.49`"}
- `createTestModule({ modules })` appelle directement `Container.loadModule`, qui ne lit que les champs propres `module.name` / `module.providers` / `module.imports` et ignore les métadonnées du décorateur `@Module(...)`. Passer `new AppModule()` pour une classe décorée avec `@Module` n'enregistre aucun fournisseur, et passer des descripteurs `DynamicModule` sans `.name` (tels que `DatabaseTestingModule.forTest(...)` ou `TitanDatabaseModule.forRoot(...)`) échoue au typage TypeScript et lève `Circular module dependency detected: undefined -> undefined` à l'exécution. Chargez les classes `@Module` et les `DynamicModule` via `Application.create({ modules: [...], processHandlers: false, disableGracefulShutdown: true })` (ou `new Application(...)` + `app.registerModule(...)` + `app.register(..., { override: true })`).
- `TestModule.createApplication()` ne démarre **pas** l'application et, en `v0.4.49`, elle tente de réassigner la propriété `container` d'`Application` qui ne possède qu'un accesseur en lecture (`TypeError` en mode strict ESM). Réservez `createTestModule` aux tests au niveau du conteneur via `mod.getContainer()`.
:::

`testModule()` propose la même chose avec un constructeur fluide (`withModule`, `withProvider`, `withMock`, `withConfig`, `withAutoMock`) :

```typescript
const mod = testModule()
  .withModule(UsersNexusModule)
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

Un wrapper plus léger lorsque vous souhaitez manipuler l'Application elle-même (expose également `TestApplication.create(rootModule, options?)`, `has()`, `getApplication()`, `getContainer()`, `addCleanup()`, `spyOn()` et `mock()`) :

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

Notez deux limitations en `v0.4.49` sur `TestApplication` : `bootstrap()` passe `gracefulShutdown: false` (qu'`Application` ignore au profit de `disableGracefulShutdown` / `processHandlers`), et `override()` accède à une map `container.bindings` inexistante (`TypeError`) ; pour surcharger proprement des fournisseurs de module, utilisez `new Application({ processHandlers: false, disableGracefulShutdown: true })` avec `app.registerModule(...)` et `app.register(token, def, { override: true })` avant `app.start()`.

### Fixtures {#fixtures}

`TestSchemas`, `TestConfigs`, `TestRedisConfigs`, `TestModules`, `TestData` et `TestTiming` sont des fixtures prêtes à l'emploi pour les structures courantes — consultez `packages/testing/src/titan/test-fixtures.ts`.

### Tests de base de données, mocks et harnais {#database-testing-mocks-and-harnesses}

`@omnitron-dev/testing/titan` exporte également des assistants de plus haut niveau pour les bases de données, les mocks de services principaux, les suites de gestionnaire de processus et l'inspection du conteneur d'injection de dépendances :

| Domaine | Exports |
| --- | --- |
| **Tests de base de données** | `DatabaseTestingModule` (`forTest`, `createIsolatedModule`), `DatabaseTestingService`, `DATABASE_TESTING_SERVICE`, `createTestDatabase`, `withTestDatabase`, `createTestDatabaseConfigs`, `cleanupTestDatabaseConfigs`, `getRecommendedTestDatabase`, `isDockerAvailable` |
| **Mocks de services** | `createMockLogger`, `createMockConfigService`, `createMockRedisManager`, `createMockRedisClient`, `createMockSchedulerService`, `createMockEventBus` |
| **Fixtures Redis** | `createRedisTestFixture`, `cleanupRedisTestFixture`, `waitForRedis`, `createMockRedis`, `resolveTestRedisEndpoint`, `RedisPerformanceTester` |
| **Gestionnaire de processus** | `TestProcessManager`, `createTestProcessManager`, `MockProcessSpawner`, `AdvancedMockProcessSpawner`, `SimpleMockProcessSpawner`, `MockWorker`, `MockNetronClient`, `MockWorkerHandle` |
| **Harnais DI et assertions** | `TestContainer`, `createTestContainer`, `createIsolatedTestContainer`, `TestHarness`, `createTestHarness`, `MockProvider`, `SpyProvider`, `StubProvider`, `assertThrows`, `expectResolution`, `expectRejection`, `expectDependency`, `expectLifecycle` |
| **Utilitaires DI Nexus et conteneur** | `createNexusTestContainer`, `createNexusTestModule`, `NexusTestModule`, `NexusTestModuleBuilder`, `MockProviderDI`, `createMockProvider`, `createAutoMockProvider`, `CallCountExpectation`, `CallArgumentsExpectation`, `NeverCalledExpectation`, `SnapshotContainer`, `IsolatedContainer`, `createTestProvider`, `createTestFactoryProvider`, `createTestClassProvider`, `createTestToken`, `verifyContainerState`, `cleanupTest`, `createTestSuite`, `registerModuleProviders`, `registerProvider`, `createSimpleTestContainer`, `resolveFromModule`, `hasProvider`, `getModuleTokens`, `MockContainer` |

:::note{title="Collision de noms avec `@omnitron-dev/testing/async`"}
`@omnitron-dev/testing/titan` réexporte les propres fonctions de Nexus `waitFor(condition, timeout?, interval?)` (arguments positionnels, lève une `Error` simple) et `createDeferred()` (objet simple `{ promise, resolve, reject }` sans `isSettled`), qui diffèrent du `waitFor` basé sur `WaitOptions` et du `createDeferred` retournant un `DeferredPromise` exportés depuis `@omnitron-dev/testing` et `@omnitron-dev/testing/async`.
:::

Consultez [Modèles d'intégration](./integration.md#database-integration) pour des exemples concrets de `DatabaseTestingModule.forTest` et `withTestDatabase`.

## Assistants Docker — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

Utilisez les assistants de base de données et Redis lorsqu'un test d'intégration nécessite un véritable service. Chaque fabrique retourne un `DockerContainer` avec ses ports assignés et une méthode `cleanup()`.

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

Avec `port: 'auto'`, lisez le port de bouclage assigné depuis `container.ports.get(6379)`. Les sondes de disponibilité PostgreSQL et MySQL utilisent TCP afin qu'un socket d'initialisation temporaire ne puisse pas marquer la base de données comme prête. Un `waitFor` personnalisé qui spécifie à la fois `port` et `healthcheck` attend que les deux conditions soient remplies.

Choisissez des noms distincts pour les tests parallèles. Une collision de noms échoue avant que l'assistant ne puisse toucher au conteneur existant. Le nettoyage cible l'identifiant Docker créé par le gestionnaire. Vous pouvez attacher des tests à un réseau existant par son nom. Le réseau reste sous la responsabilité de son propriétaire.

Dans le dépôt Omnitron, `pnpm test:ci` démarre un projet Compose dédié, exécute la suite du workspace et supprime les ressources de test de ce projet. Un échec au démarrage, lors de la suite ou du nettoyage renvoie un code de sortie non nul. Lorsque vous exécutez deux suites sur le même hôte, attribuez des ports de test différents comme décrit dans le fichier Compose racine.

`RedisTestManager` construit également des topologies multi-nœuds — `createRedisCluster()`, `createRedisSentinel()`, ainsi que les assistants à cycle de vie géré `withRedis`, `withRedisCluster`, `withRedisSentinel` — tandis que `DatabaseTestManager` fournit en plus `createMySQLContainer`, `createMariaDBContainer`, `withPostgres` et `withMySQL`, et que `DockerTestManager` (`withContainer`, etc.) constitue le pilote de plus bas niveau qu'ils partagent.

Pour les commandes de conteneur, passez un tableau afin de préserver les arguments littéraux, y compris les chaînes vides : `command: ['redis-server', '--save', '']`. Une chaîne est volontairement exécutée via `sh -c` ; n'interpolez jamais de valeurs non fiables dans cette forme. Les démarrages Docker s'exécutent de manière asynchrone afin qu'un nœud ne puisse pas bloquer les vérifications de disponibilité d'un autre nœud. Si la création du cluster échoue, l'assistant attend chaque tentative de création, nettoie tous les nœuds retournés et supprime son propre réseau. Les échecs de démarrage et de nettoyage restent visibles ensemble.

## Assistants de performance — `@omnitron-dev/testing/performance` {#performance-helpers--omnitron-devtestingperformance}

```typescript
import { PerfTimer, MemoryLeakDetector } from '@omnitron-dev/testing/performance';

const timer = new PerfTimer();
timer.mark('start');
await parse(LARGE_INPUT);
timer.mark('end');

expect(timer.measure('parse', 'start', 'end')).toBeLessThan(50);
// Repeated runs: timer.getAverage('parse'), timer.getPercentile('parse', 95)
```

Un percentile sur des exécutions répétées constitue ici la mesure pertinente : une mesure unique en temps réel comparée à une borne fixe en millisecondes mesure tout autant la machine que le code. `MemoryLeakDetector` (`measure()`, `hasLeak(threshold?)`, `getTrend()`, `reset()`) suit la croissance du tas au fil des itérations (exécutez Node avec `--expose-gc` pour des mesures précises).

## Assistants d'environnement — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

Les points de terminaison partagés de la pile de test. Les ports diffèrent volontairement des ports par défaut afin qu'une exécution de test ne puisse pas atteindre le Redis ou le Postgres propre d'un développeur :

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

Chaque valeur peut être surchargée via la variable d'environnement correspondante (`TEST_REDIS_HOST`, `TEST_REDIS_PORT`, `TEST_POSTGRES_HOST`, `TEST_POSTGRES_PORT`, `TEST_POSTGRES_USER`, `TEST_POSTGRES_PASSWORD`, `TEST_POSTGRES_DB` — chacune également exportée comme constante depuis `@omnitron-dev/testing/env`).

Utilisez la variable partagée `TEST_POSTGRES_URL` dans les tests de base de données au lieu de répéter un port fixe. Une variable `TEST_POSTGRES_URL` explicite est prioritaire ; la variable CI existante `TEST_DATABASE_URL` reste acceptée par le résolveur partagé. `testPostgresUrl(name)` ne modifie que le nom de la base de données et conserve le serveur sélectionné, les identifiants ainsi que les options de requête. Les sondes d'intégration PostgreSQL d'Omnitron font échouer la CI lorsque ce service de test est indisponible. Les exécutions locales signalent les suites concernées comme ignorées et expliquent comment démarrer l'infrastructure de test.

Les tests du workspace utilisent le mode d'environnement strict de Turbo. Les paramètres déclarés `TEST_*`, `OMNITRON_TEST_*`, `OMNITRON_HOME` et `USE_MOCK_REDIS` parviennent aux processus de test et affectent leurs clés de cache. Les paramètres de connexion Docker et les répertoires temporaires sont transmis explicitement. Un port de test personnalisé sélectionne donc le même point de terminaison dans un test direct de paquet et dans la commande complète du workspace.

## Configuration Vitest de référence {#vitest-configuration-baseline}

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

> **Note pour `loadRuntimeAdapter()` :** L'adaptateur d'exécution Node lit `global.describe`, `global.test`, `global.it`, `global.expect` et `global.vi`. Les suites qui appellent `loadRuntimeAdapter()` doivent activer `globals: true` dans leur configuration Vitest (ou utiliser des imports Vitest explicites dans les suites exclusivement Node).

Lorsque les tests activent les variables globales, déclarez `"types": ["node", "vitest/globals"]` dans leur configuration TypeScript. La résolution de paquets prend en charge aussi bien les dispositions de dépendances hissées (hoisted) qu'isolées ; une inclusion explicite de `node_modules/vitest/globals.d.ts` suppose une seule disposition. Omnitron partage ces options via `tsconfig.vitest.json`. Gardez le `tsBuildInfoFile` des tests séparé du cache de build afin que les vérifications incrémentales ne puissent pas réutiliser les diagnostics d'un autre ensemble de fichiers.

## Tests multi-environnements — Node + Bun + Deno {#cross-runtime-tests--node--bun--deno}

```typescript
// test/cross.test.ts (same file)
import { loadRuntimeAdapter } from '@omnitron-dev/testing';

const t = await loadRuntimeAdapter();

t.test('runs everywhere', () => {
  t.expect(1 + 1).toBe(2);
});
```

Exécutez avec :

```bash
vitest run test/cross.test.ts            # Node
bun test test/cross.test.ts              # Bun
deno test test/cross.test.ts             # Deno
```

Même source, trois environnements d'exécution, assertions identiques.

## Bonnes pratiques {#best-practices}

- **Utilisez `createTestModule` (ou `TestApplication`)** pour tout test qui touche plusieurs modules — il câble une véritable injection de dépendances et effectue un nettoyage propre via `cleanup()`.
- **Surchargez aux frontières**, pas au milieu. Surchargez le service d'envoi d'e-mails (frontière externe), ne surchargez pas un service interne.
- **Choisissez le bon assistant de base de données :** `createTestDatabase({ forceSqlite: true })` ou `withTestDatabase` pour des tests SQLite rapides ; `DatabaseTestingModule.forTest` avec `TEST_POSTGRES_URL` ou `DatabaseTestManager.createPostgresContainer` lorsque le comportement dépend d'une véritable sémantique Postgres (RLS, verrous consultatifs, jsonb).
- **`waitForEvents` / `createEventSpy`** pour les assertions sur les événements ; évitez `setTimeout`.
- **Utilisez `assertRejects` (`@omnitron-dev/testing/helpers`) ou `assertThrows` (`@omnitron-dev/testing/titan`)** au lieu de `try/catch + expect.fail` — plus lisible, capture davantage d'informations.

## Anti-patrons {#anti-patterns}

- **Attendre avec un délai fixe que des promesses se résolvent.** Utilisez `flushPromises`, `waitFor` ou `waitForCondition`.
- **`Application` partagée entre les tests** sans réinitialisation appropriée. L'état muté de l'injection de dépendances fuit d'un test à l'autre.
- **Véritable réseau dans les tests unitaires.** Utilisez des mocks ; réservez les appels réels aux tests d'intégration et E2E.
- **Tests qui dépendent de l'ordre d'exécution.** Vitest parallélise ; un test dépendant de l'ordre est une source future d'instabilité.

## Voir aussi {#see-also}

- [Présentation des tests](./index.md) — la pyramide et quand utiliser chaque outil
- [Modèles d'intégration](./integration.md) — `createTestModule` et recettes de base de données
- [Tests multi-environnements](./cross-runtime.md) — Node + Bun + Deno
- [Tests de composants React](./react.md) — modèles `TestNetronProvider`
- [common — assistants de promesses](../utilities/common.md#promise-helpers) — briques de base sur lesquelles repose `testing`
