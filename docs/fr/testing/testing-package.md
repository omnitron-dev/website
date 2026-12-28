---
sidebar_position: 2
id: "fr/testing/testing-package"
slug: "/fr/docs/testing/testing-package"
title: "Le package @omnitron-dev/testing"
description: "Utilitaires de test multi-environnements — assistants asynchrones, adaptateurs d'exécution et types de mocks."
locale: "fr"
canonicalId: "testing/testing-package"
canonicalSha256: "55742b6b4e59350c"
---

# @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

Utilitaires de test multi-environnements. La même source de test s'exécute sur **Vitest** (Node + Bun) et **Deno test**. Le package fournit des primitives de mock typées, des assistants asynchrones, une détection d'environnement d'exécution ainsi que les utilitaires de test propres à Titan.

Vérifié par rapport à `packages/testing/src/`.

## Contenu du package {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — Assistants pour les promesses, timers et événements dans les tests
- `docker/` — Assistants pour démarrer Postgres / Redis dans les tests
- `helpers/` — Assistants de test génériques
- `performance/` — Utilitaires de benchmark et de mesure de latence
- `runtime/` — Adaptateurs d'exécution (Node/Vitest, Bun, Deno)
- `titan/` — Utilitaires de test spécifiques à Titan (Application, surcharges d'injection de dépendances)
- `env.ts` — Assistants d'environnement de test
- `errors.ts` — Assistants de correspondance d'erreurs
- `globals.d.ts` — Déclarations globales Vitest / Jest (sans import)
:::

## Détection de l'environnement d'exécution {#runtime-detection}

```typescript
import { RUNTIME, loadRuntimeAdapter } from '@omnitron-dev/testing';

RUNTIME;                        // 'node' | 'bun' | 'deno'

const adapter = await loadRuntimeAdapter();
adapter.test('my test', () => { /* ... */ });
adapter.expect(actual).toBe(expected);
```

Le même code de test s'exécute sans modification sur Node + Bun (via Vitest) et Deno (via l'API native `Deno.test`) pour `describe`, `it`, `test`, `expect`, les quatre hooks et `fakeTimers` — un test de surface dans le package échoue si les trois adaptateurs divergent.

**Le mocking fait exception** : il utilise `vi` sur Node et Bun, et `mockFn` sur Deno. Si votre test utilise des mocks, cette partie n'est pas portable telle quelle.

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

`MockFunction<T>` préserve le type de `T` de sorte que `mock.calls[0]` corresponde au tuple de paramètres inféré, et non à `any[]`.

## Assistants asynchrones — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

Également réexportés depuis la racine du package.

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

Interroge un prédicat jusqu'à ce qu'il soit vrai, ou lève une erreur à l'échéance :

```typescript
import { waitFor } from '@omnitron-dev/testing';

await waitFor(() => queue.size === 0, {
  timeout: 5_000,
  interval: 50,
  message: 'queue did not drain',
});
```

Valeurs par défaut : délai d'expiration de 5 s, intervalle de 50 ms, message `'Condition not met'`. `waitForCondition(fn, timeout, interval)` effectue la même vérification avec des arguments positionnels.

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

Attend simultanément plusieurs événements sur un émetteur et résout avec leurs charges utiles dans l'ordre demandé :

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` et `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy` enregistre chaque charge utile pour un événement et renvoie `{ events, clear }`. `EventCollector` fait de même pour plusieurs événements et ajoute des assertions :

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

Enregistre des écouteurs et les supprime tous en un seul appel — la cause la plus fréquente de fuite dans une suite de tests étant un écouteur que personne n'a détaché :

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

### `withTimeout(promise, ms)` / `retry(fn, options?)` / `delay(ms)` / `nextTick()` {#withtimeoutpromise-ms--retryfn-options--delayms--nexttick}

```typescript
const result = await withTimeout(longRunning(), 3_000);  // throws TimeoutError
const value = await retry(() => flakyCall(), { retries: 3, delay: 100, backoff: 2 });
```

`RetryOptions` correspond à `{ retries?, delay?, backoff?, onRetry? }`. `retries` vaut 3 par défaut, si bien qu'un appel passant une clé non reconnue s'exécute malgré tout trois fois et donne l'impression de fonctionner — cette page documentait précédemment `{ attempts: 3 }`, qui n'est pas lu du tout.

`onRetry(error, attempt)` se déclenche entre les tentatives ; c'est le hook à utiliser lorsqu'un test instable doit expliquer POURQUOI il a réessayé plutôt que d'indiquer simplement qu'il a réussi.

### `createDeferred()` / `defer()` — une promesse résolue de l'extérieur {#createdeferred--defer--a-promise-resolved-from-outside}

Deux variantes d'une même idée, et la différence réside dans ce que vous récupérez :

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()` renvoie un simple objet `Deferred<T>` — `{ promise, resolve, reject }`, sans classe. `createDeferred()` renvoie une instance de `DeferredPromise<T>`, qui ajoute un élément : le accesseur `isSettled`.

C'est toute la différence, et elle mérite d'être énoncée clairement car l'intuition première est trompeuse. Un second appel à `resolve` est ignoré dans LES DEUX cas — c'est le comportement standard d'une Promise, et non un ajout de la classe. Ce que la classe ajoute, c'est la possibilité de SAVOIR si la promesse a été réglée sans avoir à l'attendre avec `await`, ce dont un test a besoin lorsqu'il doit vérifier qu'un événement ne s'est PAS encore produit.

Utilisez `defer()` sauf si vous avez besoin d'obtenir cette réponse.

L'une comme l'autre constituent la bonne approche lorsqu'un test doit attendre quelque chose signalé par un callback, et la mauvaise lorsqu'une condition peut simplement être interrogée périodiquement — `waitFor` existe pour cela et ne laisse pas de promesse en suspens si l'événement n'arrive jamais.

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

Collecte les émissions d'un événement donné jusqu'à ce que `condition(events)` renvoie `true`, puis résout avec celles-ci. `waitForEvents` ci-dessus attend une occurrence de CHAQUE événement nommé ; cette fonction attend autant d'occurrences d'UN SEUL événement que la condition le demande.

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

Fait avancer le temps de façon déterministe au lieu d'utiliser des pauses (`sleep`).

## Erreurs — `errors.ts` {#errors--errorsts}

Le package exporte ses propres types d'erreur, levés par les assistants ci-dessus :

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

Pour vérifier qu'un appel rejette, utilisez `assertRejects` depuis `@omnitron-dev/testing/helpers` :

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), NotFoundError);
```

Il accepte une chaîne de caractères, une expression régulière (`RegExp`) ou un constructeur d'erreur.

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

const dir = await createTempDir();
afterEach(() => cleanupTempDir(dir));

const restore = suppressConsole();   // silence console.* for one test
restore();

await withFixture(myFixture, async (instance) => { /* … */ });
```

Pour les tests exhaustifs de machines à états, `verifyFiniteTraces(model, subject, bounds)` explore des traces d'actions bornées par rapport à un `FiniteTraceModel` (`readTraceBounds()` lit les bornes d'environnement) et `recordTraceReceipt(report)` écrit un reçu de trace vérifiable.

## Utilitaires spécifiques à Titan — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

Construit un conteneur avec vos modules, fournisseurs et mocks, et permet d'en créer une `Application` :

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

`resetMocks()`, `clearMocks()` et `restore()` gèrent l'état des mocks entre les tests ; `createApplication()` renvoie une `Application` démarrée lorsque le test nécessite le cycle de vie complet.

`testModule()` offre la même fonctionnalité avec un constructeur fluide :

```typescript
const mod = testModule()
  .withModule(new AppModule())
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

Un wrapper plus léger lorsque vous souhaitez manipuler directement l'`Application` :

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

### Fixtures {#fixtures}

`TestSchemas`, `TestConfigs`, `TestRedisConfigs`, `TestModules`, `TestData` et `TestTiming` sont des fixtures prêtes à l'emploi pour les structures courantes — voir `packages/testing/src/titan/test-fixtures.ts`.

### Tests de base de données, mocks et harnais de test {#database-testing-mocks-and-harnesses}

`@omnitron-dev/testing/titan` exporte également des assistants de plus haut niveau pour les bases de données, les mocks de services principaux, les suites de gestionnaire de processus et l'inspection du conteneur d'injection de dépendances :

| Domaine | Exports |
| --- | --- |
| **Tests de base de données** | `DatabaseTestingModule` (`forTest`, `createIsolatedModule`), `DatabaseTestingService`, `DATABASE_TESTING_SERVICE`, `createTestDatabase`, `withTestDatabase`, `createTestDatabaseConfigs`, `cleanupTestDatabaseConfigs`, `getRecommendedTestDatabase`, `isDockerAvailable` |
| **Mocks de services** | `createMockLogger`, `createMockConfigService`, `createMockRedisManager`, `createMockRedisClient`, `createMockSchedulerService`, `createMockEventBus` |
| **Fixtures Redis** | `createRedisTestFixture`, `cleanupRedisTestFixture`, `waitForRedis`, `createMockRedis`, `resolveTestRedisEndpoint`, `RedisPerformanceTester` |
| **Gestionnaire de processus** | `TestProcessManager`, `createTestProcessManager`, `MockProcessSpawner`, `AdvancedMockProcessSpawner`, `SimpleMockProcessSpawner`, `MockWorker`, `MockNetronClient`, `MockWorkerHandle` |
| **Harnais DI et assertions** | `TestContainer`, `createTestContainer`, `createIsolatedTestContainer`, `TestHarness`, `createTestHarness`, `MockProvider`, `SpyProvider`, `StubProvider`, `assertThrows`, `expectResolution`, `expectRejection`, `expectDependency`, `expectLifecycle` |

Voir [Modèles d'intégration](./integration.md#database-integration) pour des exemples concrets de `DatabaseTestingModule.forTest` et `withTestDatabase`.

## Assistants Docker — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

Utilisez les assistants de base de données et Redis lorsqu'un test d'intégration nécessite un service réel. Chaque fabrique renvoie un `DockerContainer` avec ses ports attribués et une méthode `cleanup()`.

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

Avec `port: 'auto'`, lisez le port loopback attribué depuis `container.ports.get(6379)`. Les sondes de disponibilité PostgreSQL et MySQL utilisent TCP afin qu'un socket d'initialisation temporaire ne puisse pas marquer la base de données comme prête. Un `waitFor` personnalisé qui spécifie à la fois `port` et `healthcheck` attend ces deux conditions.

Choisissez des noms distincts pour les tests en parallèle. Une collision de noms échoue avant que l'assistant ne puisse toucher au conteneur existant. Le nettoyage cible l'identifiant Docker créé par le gestionnaire. Vous pouvez rattacher des tests à un réseau existant par son nom ; le réseau reste alors sous le contrôle de son propriétaire.

Dans le dépôt Omnitron, `pnpm test:ci` démarre un projet Compose dédié, exécute la suite de l'espace de travail et supprime les ressources de test de ce projet. Un échec au démarrage, lors de la suite ou au nettoyage renvoie un code de sortie non nul. Lorsque vous exécutez deux suites sur le même hôte, attribuez des ports de test différents comme indiqué dans le fichier Compose racine.

`RedisTestManager` construit également des topologies multi-nœuds — `createRedisCluster()` et `createRedisSentinel()` — et `DockerTestManager` est le pilote bas niveau utilisé par les deux autres.

Pour les commandes de conteneur, passez un tableau afin de préserver les arguments littéraux, y compris les chaînes vides : `command: ['redis-server', '--save', '']`. Passer une chaîne exécute délibérément la commande via `sh -c` ; n'interpolez jamais de valeurs non fiables sous cette forme. Les démarrages Docker s'exécutent de manière asynchrone afin qu'un nœud ne puisse pas bloquer les vérifications de disponibilité d'un autre nœud. Si la création d'un cluster échoue, l'assistant attend chaque tentative de création, nettoie tous les nœuds renvoyés et supprime son propre réseau. Les erreurs de démarrage et de nettoyage restent visibles conjointement.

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

Un centile calculé sur des exécutions répétées est la mesure pertinente ici : une unique mesure de temps réel comparée à une borne fixe en millisecondes évalue autant la machine que le code.

## Assistants d'environnement — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

Les points de terminaison partagés pour la pile de test. Les ports diffèrent délibérément des ports par défaut afin qu'une exécution de test ne puisse pas atteindre le Redis ou le Postgres personnel d'un développeur :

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

Chaque valeur peut être surchargée via la variable d'environnement correspondante (`TEST_REDIS_HOST`, `TEST_REDIS_PORT`, `TEST_POSTGRES_*`).

Utilisez la variable partagée `TEST_POSTGRES_URL` dans les tests de base de données plutôt que de répéter un port fixe. Une variable `TEST_POSTGRES_URL` explicite a priorité ; la variable CI existante `TEST_DATABASE_URL` reste acceptée par le résolveur partagé. `testPostgresUrl(name)` modifie uniquement le nom de la base de données et préserve le serveur sélectionné, les identifiants ainsi que les options de requête. Les sondes d'intégration PostgreSQL d'Omnitron font échouer la CI lorsque ce service de test est indisponible. Les exécutions locales signalent les suites concernées comme ignorées et expliquent comment démarrer l'infrastructure de test.

Les tests de l'espace de travail utilisent le mode d'environnement strict de Turbo. Les paramètres déclarés `TEST_*`, `OMNITRON_TEST_*`, `OMNITRON_HOME` et `USE_MOCK_REDIS` parviennent aux processus de test et affectent leurs clés de cache. Les paramètres de connexion Docker et les répertoires temporaires sont transmis explicitement. Un port de test personnalisé sélectionne donc le même point de terminaison dans un test direct de package et dans la commande globale de l'espace de travail.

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

> **Note pour `loadRuntimeAdapter()` :** L'adaptateur d'exécution Node lit `global.describe`, `global.test`, `global.it`, `global.expect` et `global.vi`. Les suites qui appellent `loadRuntimeAdapter()` doivent activer `globals: true` dans leur configuration Vitest (ou utiliser des imports Vitest explicites dans les suites réservées à Node).

Lorsque les tests activent les variables globales, déclarez `"types": ["node", "vitest/globals"]` dans leur configuration TypeScript. La résolution des packages prend en charge à la fois les architectures de dépendances plates (hoisted) et isolées ; une inclusion explicite de `node_modules/vitest/globals.d.ts` présuppose une seule architecture. Omnitron partage ces options via `tsconfig.vitest.json`. Conservez le fichier `tsBuildInfoFile` des tests séparé du cache de build afin que les vérifications incrémentales ne réutilisent pas les diagnostics provenant d'un autre ensemble de fichiers.

## Tests multi-runtimes — Node + Bun + Deno {#cross-runtime-tests--node--bun--deno}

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

Même source, trois runtimes, assertions identiques.

## Bonnes pratiques {#best-practices}

- **Utilisez `createTestModule` (ou `TestApplication`)** pour tout test qui touche
  plusieurs modules — cela connecte la véritable DI et démonte proprement via `cleanup()`.
- **Surchargez aux frontières**, pas au milieu. Surchargez le service d'envoi d'e-mails
  (frontière externe), ne surchargez pas un service interne.
- **Choisissez le bon utilitaire de base de données :** `createTestDatabase({ forceSqlite: true })`
  ou `withTestDatabase` pour des tests SQLite rapides ; `DatabaseTestingModule.forTest`
  avec `TEST_POSTGRES_URL` ou `DatabaseTestManager.createPostgresContainer`
  lorsque le comportement dépend de la sémantique réelle de Postgres (RLS, verrous consultatifs, jsonb).
- **`waitForEvents` / `createEventSpy`** pour les assertions sur les événements ; évitez `setTimeout`.
- **Utilisez `assertRejects` (`@omnitron-dev/testing/helpers`) ou `assertThrows`
  (`@omnitron-dev/testing/titan`)** au lieu de `try/catch + expect.fail` —
  plus lisible, capture davantage d'informations.

## Anti-patterns {#anti-patterns}

- **Attendre avec une temporisation la résolution des promesses.** Utilisez `flushPromises`, `waitFor` ou
  `waitForCondition`.
- **Partager une `Application` entre plusieurs tests** sans réinitialisation appropriée.
  L'état modifié de la DI fuit d'un test à l'autre.
- **Accès réseau réel dans les tests unitaires.** Utilisez des mocks ; réservez le réseau réel aux
  tests d'intégration / E2E.
- **Tests dépendant de l'ordre d'exécution.** Vitest parallélise les exécutions ; un
  test dépendant de l'ordre est un futur test instable.

## Voir aussi {#see-also}

- [Vue d'ensemble des tests](./index.md) — la pyramide et quand utiliser chaque approche
- [Modèles d'intégration](./integration.md) — `createTestModule` et recettes pour les bases de données
- [Tests multi-runtimes](./cross-runtime.md) — Node + Bun + Deno
- [Tests de composants React](./react.md) — modèles avec `TestNetronProvider`
- [common — utilitaires de promesses](../utilities/common.md#promise-helpers) — briques de base sur lesquelles s'appuie `testing`
