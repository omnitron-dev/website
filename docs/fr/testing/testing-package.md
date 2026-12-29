---
sidebar_position: 2
id: "fr/testing/testing-package"
slug: "/fr/docs/testing/testing-package"
title: "Paquet @omnitron-dev/testing"
description: "Utilitaires de test multi-environnements — assistants asynchrones, adaptateurs de runtime, types de mocks."
locale: "fr"
canonicalId: "testing/testing-package"
canonicalSha256: "56cfaefa4a026bd2"
---

# @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

Utilitaires de test multi-environnements. Le même code source de test s'exécute sans modification sur
**Vitest** (Node), **`bun:test`** (`bun test` sous Bun) et **Deno test**.
Fournit des primitives de mock typées, des assistants asynchrones, une détection d'environnement d'exécution ainsi que des outils d'intégration spécifiques à Titan.

Vérifié par rapport à `packages/testing/src/`.

## Contenu du paquet {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — Assistants pour promesses, temporisateurs et événements dédiés aux tests
- `docker/` — Utilitaires pour démarrer Postgres / Redis dans les tests
- `helpers/` — Utilitaires de test génériques
- `performance/` — Outils de benchmark et de mesure de latence
- `runtime/` — Adaptateurs de runtime (Node/Vitest, Bun, Deno)
- `titan/` — Utilitaires de test spécifiques à Titan (`Application`, surcharges DI)
- `env.ts` — Assistants d'environnement de test
- `errors.ts` — Utilitaires de correspondance d'erreurs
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

Le même code de test s'exécute à l'identique sur Node (via Vitest), Bun (via
`bun:test`) et Deno (via `Deno.test`) pour `describe`, `it`, `test`,
`expect`, les quatre hooks et les fonctions de base de `vi` (`fn`, `spyOn`,
`isMockFunction` et les méthodes de temporisation) — ce comportement est garanti par
la suite de tests de surface d'adaptateur du paquet sur les trois runtimes. (Les API
avancées propres à Vitest, comme le mocking de modules, restent spécifiques à Node/Vitest.)

**Mise en garde sur les faux temporisateurs :** `fakeTimers` fonctionne sur Node/Vitest et Deno
(`FakeTime`), mais sur **Bun**, `fakeTimers` délègue à `timerUtils` et agit comme un
no-op silencieux dans la version `v0.4.43` (vérifiez avec `supportsFakeTimers()` /
`skipIfNoFakeTimers()`). Les exports racine du runtime incluent également `isNode`, `isBun`,
`isDeno`, `isVitest`, `normalizeGlobalChecks`, `expectAsync`, `sleep`,
`timerUtils`, `setupFakeTimers`, `teardownFakeTimers`, `advanceTimersByTime`,
`clearAllTimers`, ainsi que les sous-chemins directs d'adaptateurs `./runtime/vitest`,
`./runtime/node`, `./runtime/bun` et `./runtime/deno`.

## Fonction mock typée {#typed-mock-function}

```typescript
import type { MockFunction } from '@omnitron-dev/testing';

const fetchMock: MockFunction<typeof fetch> = vi.fn();

fetchMock.mockResolvedValue(new Response('hello'));
await someCode(fetchMock);

expect(fetchMock).toHaveBeenCalledWith('/api/foo');
expect(fetchMock.mock.calls).toHaveLength(1);
expect(fetchMock.mock.lastCall()).toEqual(['/api/foo']);
```

`MockFunction<T>` préserve le type de `T` afin que `mock.calls[0]` corresponde au
tuple de paramètres inféré, et non à `any[]`.

## Utilitaires asynchrones — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

Également réexportés depuis la racine du paquet.

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

Interroge périodiquement jusqu'à ce qu'un prédicat devienne vrai, ou lève une erreur à l'expiration du délai :

```typescript
import { waitFor } from '@omnitron-dev/testing';

await waitFor(() => queue.size === 0, {
  timeout: 5_000,
  interval: 50,
  message: 'queue did not drain',
});
```

Valeurs par défaut : délai d'expiration de 5 s, intervalle de 50 ms, message `'Condition not met'`.
`waitForCondition(fn, timeout, interval)` effectue la même vérification avec des
arguments positionnels.

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

Attend simultanément plusieurs événements sur un émetteur, puis résout avec leurs
charges utiles dans l'ordre demandé :

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` et `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy` enregistre chaque charge utile pour un événement et retourne
`{ events, clear }`. `EventCollector` fait de même pour plusieurs événements
et ajoute des méthodes d'assertion :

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

Enregistre des écouteurs et les supprime tous en un seul appel — la cause la plus
fréquente de fuites dans une suite de tests étant un écouteur que personne n'a détaché :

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

`RetryOptions` correspond à `{ retries?, delay?, backoff?, onRetry? }`. `retries`
vaut 3 par défaut : ainsi, un appel qui passe une clé non reconnue s'exécute malgré tout trois
fois et donne l'impression d'avoir fonctionné — cette page documentait précédemment
`{ attempts: 3 }`, qui n'est pas lu du tout.

`onRetry(error, attempt)` s'exécute entre les tentatives ; c'est le hook à utiliser lorsqu'un
test instable doit indiquer POURQUOI il a réessayé plutôt que seulement signaler qu'il a fini par réussir.

### `createDeferred()` / `defer()` — une promesse résolue depuis l'extérieur {#createdeferred--defer--a-promise-resolved-from-outside}

Deux variantes d'une même idée, dont la différence réside dans ce que vous récupérez :

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()` retourne un simple objet `Deferred<T>` — `{ promise, resolve, reject }`, sans
classe. `createDeferred()` retourne une instance de `DeferredPromise<T>`, qui ajoute un seul élément :
le getter `isSettled`.

C'est là toute la différence, et il vaut la peine de l'énoncer clairement car
l'intuition première est trompeuse. Un second appel à `resolve` est ignoré dans LES DEUX cas — il s'agit
de la sémantique standard des Promise, et non d'un ajout de la classe. Ce qu'ajoute la classe,
c'est la possibilité de DEMANDER si la promesse a déjà été réglée sans l'attendre avec `await`,
ce dont un test a besoin lorsqu'il doit affirmer que quelque chose ne s'est PAS encore produit.

Utilisez `defer()` sauf si vous avez besoin de répondre à cette question.

L'un ou l'autre est la bonne solution lorsqu'un test doit attendre quelque chose qu'un callback
signale, et la mauvaise solution lorsqu'une condition peut simplement être sondée —
`waitFor` existe pour cela et ne laisse aucune promesse en suspens si l'événement
n'arrive jamais.

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

Collecte les émissions d'un seul événement jusqu'à ce que `condition(events)` retourne vrai, puis
résout avec la liste obtenue. `waitForEvents` ci-dessus attend une occurrence de CHAQUE événement nommé ;
celle-ci attend autant d'occurrences d'UN seul événement que le demande la condition.

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

Fait avancer le temps de manière déterministe au lieu d'utiliser des pauses réelles (`install()`,
`restore()`, `tick(ms)`, `getCurrentTime()`, `getPendingCount()`, `clearAll()`,
`reset()` ; notez que `setInterval` est émulé via des appels récursifs à `setTimeout`).

## Erreurs — `errors.ts` {#errors--errorsts}

Le paquet exporte ses propres classes d'erreur :

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

`TimeoutError` est levée par les utilitaires d'attente, de délai d'expiration et d'événements ;
`NotFoundError` est levée par `PerfTimer.measure` ; et `RetryError` est une
classe d'erreur exportée à l'usage des consommateurs (`retry()` relance directement la dernière erreur brute
levée par `fn` plutôt que de l'envelopper dans `RetryError`).

Pour vérifier qu'un appel est rejeté, utilisez `assertRejects` depuis
`@omnitron-dev/testing/helpers` :

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), NotFoundError);
```

Passez toujours une chaîne attendue, une RegExp ou un constructeur d'erreur en second
argument (l'omission d'`expectedError` souffre d'un bogue en `v0.4.43` où l'erreur d'assertion
d'une promesse résolue est interceptée et avalée).

## Utilitaires génériques — `@omnitron-dev/testing/helpers` {#generic-helpers--omnitron-devtestinghelpers}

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
explore des traces d'actions bornées par rapport à un `FiniteTraceModel` (`readTraceBounds()`
lit les bornes d'environnement) et `recordTraceReceipt(report)` écrit un reçu
de trace vérifiable.

## Outils spécifiques à Titan — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

Construit un conteneur avec vos modules, fournisseurs et mocks, et peut
créer une instance d'`Application` à partir de celui-ci :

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

`TestModule` expose également `mock()`, `stub()`,
`override(token).useValue / useClass / useFactory`, `spy()`, `get()`,
`resetMocks()`, `clearMocks()` et `restore()`.

:::warning{title="`TestModule.createApplication()` en `v0.4.43`"}
`createApplication()` ne démarre **pas** l'application, et en `v0.4.43`, elle
tente de réaffecter la propriété `container` en lecture seule d'`Application` (levant
`TypeError: Cannot set property container of #<Application> which has only a getter`
en mode strict ESM). Réservez `createTestModule` aux tests au niveau du conteneur via
`mod.getContainer()`, et utilisez `Application.create({ modules, providers, disableGracefulShutdown: true })`
lorsqu'un test nécessite le cycle de vie complet d'`Application`.
:::

`testModule()` offre la même chose avec un constructeur fluide (`withModule`,
`withProvider`, `withMock`, `withConfig`, `withAutoMock`) :

```typescript
const mod = testModule()
  .withModule(new AppModule())
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

Un wrapper plus léger lorsque vous souhaitez manipuler l'Application elle-même (expose également
`TestApplication.create(rootModule, options?)`, `has()`, `getApplication()`,
`getContainer()`, `addCleanup()`, `spyOn()` et `mock()`) :

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

Notez deux mises en garde concernant `TestApplication` en `v0.4.43` : `bootstrap()` passe
`gracefulShutdown: false` (qu'`Application` ignore au profit de
`disableGracefulShutdown` / `processHandlers`), et `override()` accède à une
map `container.bindings` inexistante (`TypeError`) ; passez plutôt les surcharges via
`Application.create({ modules, providers })`.

### Jeux de test (fixtures) {#fixtures}

`TestSchemas`, `TestConfigs`, `TestRedisConfigs`, `TestModules`,
`TestData` et `TestTiming` sont des jeux de test prêts à l'emploi pour les formes
courantes — consultez `packages/testing/src/titan/test-fixtures.ts`.

### Tests de base de données, mocks et harnais {#database-testing-mocks-and-harnesses}

`@omnitron-dev/testing/titan` exporte également des utilitaires de plus haut niveau pour les bases de données,
les mocks de services centraux, les suites de gestionnaires de processus et l'inspection du conteneur DI :

| Domaine | Exports |
| --- | --- |
| **Tests de base de données** | `DatabaseTestingModule` (`forTest`, `createIsolatedModule`), `DatabaseTestingService`, `DATABASE_TESTING_SERVICE`, `createTestDatabase`, `withTestDatabase`, `createTestDatabaseConfigs`, `cleanupTestDatabaseConfigs`, `getRecommendedTestDatabase`, `isDockerAvailable` |
| **Mocks de services** | `createMockLogger`, `createMockConfigService`, `createMockRedisManager`, `createMockRedisClient`, `createMockSchedulerService`, `createMockEventBus` |
| **Fixtures Redis** | `createRedisTestFixture`, `cleanupRedisTestFixture`, `waitForRedis`, `createMockRedis`, `resolveTestRedisEndpoint`, `RedisPerformanceTester` |
| **Gestionnaire de processus** | `TestProcessManager`, `createTestProcessManager`, `MockProcessSpawner`, `AdvancedMockProcessSpawner`, `SimpleMockProcessSpawner`, `MockWorker`, `MockNetronClient`, `MockWorkerHandle` |
| **Harnais DI et assertions** | `TestContainer`, `createTestContainer`, `createIsolatedTestContainer`, `TestHarness`, `createTestHarness`, `MockProvider`, `SpyProvider`, `StubProvider`, `assertThrows`, `expectResolution`, `expectRejection`, `expectDependency`, `expectLifecycle` |
| **DI Nexus et utilitaires de conteneur** | `createNexusTestContainer`, `createNexusTestModule`, `NexusTestModule`, `NexusTestModuleBuilder`, `MockProviderDI`, `createMockProvider`, `createAutoMockProvider`, `CallCountExpectation`, `CallArgumentsExpectation`, `NeverCalledExpectation`, `SnapshotContainer`, `IsolatedContainer`, `createTestProvider`, `createTestFactoryProvider`, `createTestClassProvider`, `createTestToken`, `verifyContainerState`, `cleanupTest`, `createTestSuite`, `registerModuleProviders`, `registerProvider`, `createSimpleTestContainer`, `resolveFromModule`, `hasProvider`, `getModuleTokens`, `MockContainer` |

:::note{title="Collision de noms avec `@omnitron-dev/testing/async`"}
`@omnitron-dev/testing/titan` réexporte les propres fonctions de Nexus `waitFor(condition, timeout?, interval?)`
(arguments positionnels, lève une `Error` simple) et `createDeferred()` (un simple objet
`{ promise, resolve, reject }` sans `isSettled`), qui diffèrent du
`waitFor` basé sur `WaitOptions` et du `createDeferred` retournant `DeferredPromise`
exportés depuis `@omnitron-dev/testing` et `@omnitron-dev/testing/async`.
:::

Consultez [Modèles d'intégration](./integration.md#database-integration) pour des exemples concrets
avec `DatabaseTestingModule.forTest` et `withTestDatabase`.

## Utilitaires Docker — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

Utilisez les utilitaires de base de données et Redis lorsqu'un test d'intégration nécessite un véritable service. Chaque fabrique retourne un `DockerContainer` avec ses ports attribués et une méthode `cleanup()`.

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

Avec `port: 'auto'`, lisez le port de bouclage attribué via `container.ports.get(6379)`. Les sondes de disponibilité PostgreSQL et MySQL utilisent TCP afin qu'un socket d'initialisation temporaire ne puisse pas marquer la base de données comme prête. Un `waitFor` personnalisé qui spécifie à la fois `port` et `healthcheck` attend que les deux conditions soient remplies.

Choisissez des noms distincts pour les tests parallèles. Une collision de noms échoue avant que l'utilitaire ne puisse toucher au conteneur existant. Le nettoyage cible l'identifiant Docker créé par le gestionnaire. Vous pouvez rattacher des tests à un réseau existant par son nom. Le réseau reste sous la responsabilité de son propriétaire.

Dans le dépôt Omnitron, `pnpm test:ci` démarre un projet Compose dédié, exécute la suite du workspace et supprime les ressources de test de ce projet. Un échec au démarrage, lors de la suite ou pendant le nettoyage renvoie un code de sortie non nul. Lorsque vous exécutez deux suites sur le même hôte, attribuez des ports de test différents comme décrit dans le fichier Compose racine.

`RedisTestManager` construit également des topologies multi-nœuds —
`createRedisCluster()`, `createRedisSentinel()`, ainsi que les utilitaires à cycle de vie géré
`withRedis`, `withRedisCluster` et `withRedisSentinel` — tandis que
`DatabaseTestManager` fournit en plus `createMySQLContainer`,
`createMariaDBContainer`, `withPostgres` et `withMySQL`, et que
`DockerTestManager` (`withContainer`, etc.) constitue le pilote de plus bas niveau qu'ils partagent.

Pour les commandes de conteneur, passez un tableau afin de préserver les arguments littéraux, y compris
les chaînes vides : `command: ['redis-server', '--save', '']`. Une chaîne de caractères s'exécute délibérément
via `sh -c` ; n'interpolez jamais de valeurs non fiables dans cette forme. Les démarrages Docker
s'exécutent de manière asynchrone afin qu'un nœud ne puisse pas bloquer les vérifications de disponibilité
d'un autre nœud. Si la création du cluster échoue, l'utilitaire attend la fin de chaque tentative de création,
nettoie tous les nœuds retournés et supprime son propre réseau. Les échecs de démarrage et de nettoyage
restent visibles conjointement.

## Utilitaires de performance — `@omnitron-dev/testing/performance` {#performance-helpers--omnitron-devtestingperformance}

```typescript
import { PerfTimer, MemoryLeakDetector } from '@omnitron-dev/testing/performance';

const timer = new PerfTimer();
timer.mark('start');
await parse(LARGE_INPUT);
timer.mark('end');

expect(timer.measure('parse', 'start', 'end')).toBeLessThan(50);
// Repeated runs: timer.getAverage('parse'), timer.getPercentile('parse', 95)
```

Un centile calculé sur des exécutions répétées est la mesure pertinente ici : une mesure
unique du temps réel comparée à une borne fixe en millisecondes
mesure tout autant la machine que le code. `MemoryLeakDetector` (`measure()`,
`hasLeak(threshold?)`, `getTrend()`, `reset()`) suit la croissance du tas au fil des
itérations (exécutez Node avec `--expose-gc` pour obtenir des relevés précis).

## Utilitaires d'environnement — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

Les points de terminaison partagés pour la pile de test. Les ports diffèrent délibérément
des valeurs par défaut afin qu'une exécution de tests ne puisse pas atteindre le Redis ou le
Postgres d'un développeur :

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

Chaque valeur peut être surchargée via la variable d'environnement correspondante
(`TEST_REDIS_HOST`, `TEST_REDIS_PORT`, `TEST_POSTGRES_HOST`,
`TEST_POSTGRES_PORT`, `TEST_POSTGRES_USER`, `TEST_POSTGRES_PASSWORD`,
`TEST_POSTGRES_DB` — chacune étant également exportée en tant que constante depuis
`@omnitron-dev/testing/env`).

Utilisez la variable partagée `TEST_POSTGRES_URL` dans les tests de base de données plutôt que de répéter un
port fixe. Une variable `TEST_POSTGRES_URL` explicite prévaut ; la variable CI existante
`TEST_DATABASE_URL` reste acceptée par le résolveur partagé.
`testPostgresUrl(name)` modifie uniquement le nom de la base de données et conserve le serveur
sélectionné, les identifiants et les options de requête. Les sondes d'intégration PostgreSQL d'Omnitron
font échouer la CI lorsque ce service de test est indisponible. Les exécutions locales signalent les suites
concernées comme ignorées et expliquent comment démarrer l'infrastructure de test.

Les tests du workspace utilisent le mode d'environnement strict de Turbo. Les paramètres déclarés `TEST_*`,
`OMNITRON_TEST_*`, `OMNITRON_HOME` et `USE_MOCK_REDIS` atteignent les processus de
test et influencent leurs clés de cache. Les paramètres de connexion Docker et les répertoires
temporaires sont transmis explicitement. Un port de test personnalisé sélectionne donc le
même point de terminaison dans un test direct de paquet et dans la commande globale du workspace.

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

> **Note concernant `loadRuntimeAdapter()` :** L'adaptateur d'exécution Node lit
> `global.describe`, `global.test`, `global.it`, `global.expect` et
> `global.vi`. Les suites qui appellent `loadRuntimeAdapter()` doivent activer
> `globals: true` dans leur configuration Vitest (ou utiliser des imports Vitest explicites dans
> les suites réservées à Node).

Lorsque les tests activent les variables globales, déclarez `"types": ["node", "vitest/globals"]` dans
leur configuration TypeScript. La résolution des paquets prend en charge aussi bien les arborescences de dépendances
remontées (hoisted) qu'isolées ; une inclusion explicite de `node_modules/vitest/globals.d.ts`
suppose une seule organisation. Omnitron partage ces options via
`tsconfig.vitest.json`. Conservez le fichier `tsBuildInfoFile` des tests séparé du cache
de build afin que les vérifications incrémentielles ne puissent pas réutiliser les diagnostics d'un autre ensemble de fichiers.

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

- **Utilisez `createTestModule` (ou `TestApplication`)** pour tout test qui touche
  plusieurs modules — cela câble une véritable injection de dépendances et assure un arrêt propre via `cleanup()`.
- **Surchargez aux frontières**, pas au milieu. Surchargez le service d'envoi
  d'e-mails (frontière externe), ne surchargez pas un service
  interne.
- **Choisissez le bon utilitaire de base de données :** `createTestDatabase({ forceSqlite: true })`
  ou `withTestDatabase` pour les tests SQLite rapides ; `DatabaseTestingModule.forTest`
  avec `TEST_POSTGRES_URL` ou `DatabaseTestManager.createPostgresContainer`
  lorsque le comportement dépend de la sémantique réelle de Postgres (RLS, verrous consultatifs, jsonb).
- **`waitForEvents` / `createEventSpy`** pour les assertions sur les événements ; évitez `setTimeout`.
- **Utilisez `assertRejects` (`@omnitron-dev/testing/helpers`) ou `assertThrows`
  (`@omnitron-dev/testing/titan`)** au lieu de `try/catch + expect.fail` —
  c'est plus lisible et cela capture davantage d'informations.

## Anti-patrons {#anti-patterns}

- **Attendre avec une temporisation que les promesses se résolvent.** Utilisez `flushPromises`, `waitFor` ou
  `waitForCondition`.
- **Une `Application` partagée entre les tests** sans réinitialisation appropriée.
  L'état muté de l'injection de dépendances fuit d'un test à l'autre.
- **Du réseau réel dans les tests unitaires.** Utilisez des mocks ; réservez le réseau réel aux
  tests d'intégration / E2E.
- **Des tests qui dépendent de l'ordre d'exécution.** Vitest parallélise les tests ; un
  test dépendant de l'ordre est un futur test instable.

## Voir aussi {#see-also}

- [Vue d'ensemble des tests](./index.md) — la pyramide et quand utiliser chaque outil
- [Modèles d'intégration](./integration.md) — `createTestModule` et recettes pour les bases de données
- [Tests multi-environnements](./cross-runtime.md) — Node + Bun + Deno
- [Tests de composants React](./react.md) — modèles avec `TestNetronProvider`
- [common — utilitaires de promesses](../utilities/common.md#promise-helpers) — briques de base sur lesquelles `testing` s'appuie
