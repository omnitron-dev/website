---
sidebar_position: 2
id: "fr/testing/testing-package"
slug: "/fr/docs/testing/testing-package"
title: "Paquet @omnitron-dev/testing"
description: "Utilitaires de test multi-environnements — assistants asynchrones, adaptateurs d'exécution et types de mocks."
locale: "fr"
canonicalId: "testing/testing-package"
canonicalSha256: "d212061cef2802e7"
---

# @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

Utilitaires de test multi-environnements. Le même code source de test s'exécute sur
**Vitest** (Node + Bun) et **Deno test**. Le paquet fournit des primitives de
mock typées, des assistants asynchrones, la détection de l'environnement d'exécution
ainsi que la couche d'intégration dédiée à Titan.

Vérifié par rapport à `packages/testing/src/`.

## Contenu du paquet {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — Assistants de promesses, minuteurs et événements pour les tests
- `docker/` — Assistants pour démarrer Postgres / Redis dans les tests
- `helpers/` — Assistants de test génériques
- `performance/` — Utilitaires de benchmark et de latence
- `runtime/` — Adaptateurs d'environnement d'exécution (vitest / jest / bun / deno)
- `titan/` — Utilitaires de test spécifiques à Titan (Application, surcharges DI)
- `env.ts` — Assistants d'environnement de test
- `errors.ts` — Assistants de correspondance d'erreurs
- `globals.d.ts` — Variables globales Vitest / Jest (sans import)
:::

## Détection de l'environnement d'exécution {#runtime-detection}

```typescript
import { RUNTIME, loadRuntimeAdapter } from '@omnitron-dev/testing';

RUNTIME;                        // 'node' | 'bun' | 'deno'

const adapter = await loadRuntimeAdapter();
adapter.test('my test', () => { /* ... */ });
adapter.expect(actual).toBe(expected);
```

Le même chemin de code de test s'exécute sans modification sur Node + Bun (via Vitest) et
sur Deno (via `Deno.test` natif de Deno) pour `describe`, `it`, `test`,
`expect`, les quatre hooks et `fakeTimers` — un test de surface dans le
paquet échoue si les trois adaptateurs divergent.

**Le mocking fait exception** : c'est `vi` sur Node et Bun, et `mockFn` sur
Deno. Si votre test utilise des mocks, cette partie n'est pas portable telle quelle.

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

`MockFunction<T>` préserve le type de `T` afin que `mock.calls[0]` soit le
tuple de paramètres inféré, et non `any[]`.

## Assistants asynchrones — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

Également réexportés depuis la racine du paquet.

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

Interroge périodiquement jusqu'à ce qu'un prédicat soit vrai, ou lève une exception à l'échéance :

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

Attend plusieurs événements sur un émetteur simultanément et se résout avec leurs
charges utiles dans l'ordre demandé :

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

Enregistre des écouteurs et les supprime tous en un seul appel — la cause
habituelle d'une suite de tests qui fuit est un écouteur que personne n'a détaché :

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

`RetryOptions` est `{ retries?, delay?, backoff?, onRetry? }`. `retries`
vaut 3 par défaut, donc un appel qui passe une clé non reconnue s'exécute tout de même trois
fois et donne l'impression d'avoir fonctionné — cette page documentait précédemment
`{ attempts: 3 }`, qui n'est pas lu du tout.

`onRetry(error, attempt)` se déclenche entre les tentatives, ce qui en fait le hook idéal lorsqu'un
test instable doit indiquer POURQUOI il a réessayé plutôt que seulement signaler qu'il a réussi.

### `createDeferred()` / `defer()` — une promesse résolue de l'extérieur {#createdeferred--defer--a-promise-resolved-from-outside}

Deux variantes de la même idée, dont la différence réside dans ce qui vous est renvoyé :

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()` renvoie un `Deferred<T>` nu — `{ promise, resolve, reject }`, sans
classe. `createDeferred()` renvoie un `DeferredPromise<T>`, qui ajoute une seule chose :
le accesseur `isSettled`.

C'est toute la différence, et elle mérite d'être énoncée clairement car
l'intuition évidente est trompeuse. Un second appel à `resolve` est ignoré par LES DEUX — c'est
la sémantique standard des promesses, pas un ajout de la classe. Ce que la classe ajoute,
c'est la possibilité de DEMANDER si la promesse est réglée sans l'attendre avec `await`,
ce dont un test a besoin lorsqu'il doit affirmer que quelque chose ne s'est PAS encore produit.

Utilisez `defer()` sauf si vous avez besoin de cette information.

Les deux constituent la bonne réponse lorsqu'un test doit attendre un signal émis par un
callback, et la mauvaise réponse lorsqu'une condition peut simplement être interrogée —
`waitFor` existe pour cela et ne laisse pas de promesse en suspens si l'événement
n'arrive jamais.

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

Rassemble les émissions d'un événement jusqu'à ce que `condition(events)` renvoie `true`, puis
se résout avec celles-ci. `waitForEvents` ci-dessus attend une occurrence de CHAQUE événement nommé ;
celui-ci attend autant d'occurrences d'UN SEUL événement que la condition le demande.

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

Faites avancer le temps de manière déterministe au lieu d'utiliser des pauses réelles.

## Erreurs — `errors.ts` {#errors--errorsts}

Le paquet exporte ses propres types d'erreur, levés par les assistants ci-dessus :

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

Pour vérifier qu'un appel rejette, utilisez `assertRejects` depuis
`@omnitron-dev/testing/helpers` :

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), NotFoundError);
```

Il accepte une chaîne, une expression régulière (`RegExp`) ou un constructeur d'erreur.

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

Pour les tests exhaustifs de machines à états, `verifyFiniteTraces(model, subject, bounds)`
explore des traces d'actions bornées par rapport à un `FiniteTraceModel` (`readTraceBounds()`
lit les bornes d'environnement) et `recordTraceReceipt(report)` écrit un reçu
de trace vérifiable.

## Intégration spécifique à Titan — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

Construit un conteneur avec vos modules, fournisseurs et mocks, et permet de
créer une `Application` à partir de celui-ci :

```typescript
import { createTestModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

describe('users service', () => {
  let mod: TestModule;

  beforeEach(() => {
    mod = createTestModule({
      modules: [AppModule],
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

`resetMocks()`, `clearMocks()` et `restore()` gèrent l'état des mocks entre
les tests ; `createApplication()` renvoie une `Application` démarrée lorsque le
test nécessite le cycle de vie complet.

`testModule()` fait la même chose avec un constructeur fluide :

```typescript
const mod = testModule()
  .withModule(AppModule)
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

Une enveloppe plus légère lorsque vous souhaitez manipuler directement l'`Application` :

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

### Fixtures de test {#fixtures}

`TestSchemas`, `TestConfigs`, `TestRedisConfigs`, `TestModules`,
`TestData` et `TestTiming` sont des fixtures prêtes à l'emploi pour les cas
courants — voir `packages/testing/src/titan/test-fixtures.ts`.

### Tests de base de données, mocks et harnais {#database-testing-mocks-and-harnesses}

`@omnitron-dev/testing/titan` exporte également des assistants de plus haut niveau pour les bases de données,
les mocks des services principaux, les suites de gestionnaires de processus et l'inspection du conteneur DI :

| Domaine | Exports |
| --- | --- |
| **Tests de base de données** | `DatabaseTestingModule` (`forTest`, `createIsolatedModule`), `DatabaseTestingService`, `DATABASE_TESTING_SERVICE`, `createTestDatabase`, `withTestDatabase`, `createTestDatabaseConfigs`, `cleanupTestDatabaseConfigs`, `getRecommendedTestDatabase`, `isDockerAvailable` |
| **Mocks de services** | `createMockLogger`, `createMockConfigService`, `createMockRedisManager`, `createMockRedisClient`, `createMockSchedulerService`, `createMockEventBus` |
| **Fixtures Redis** | `createRedisTestFixture`, `cleanupRedisTestFixture`, `waitForRedis`, `createMockRedis`, `resolveTestRedisEndpoint`, `RedisPerformanceTester` |
| **Gestionnaire de processus** | `TestProcessManager`, `createTestProcessManager`, `MockProcessSpawner`, `AdvancedMockProcessSpawner`, `SimpleMockProcessSpawner`, `MockWorker`, `MockNetronClient`, `MockWorkerHandle` |
| **Harnais et assertions DI** | `TestContainer`, `createTestContainer`, `createIsolatedTestContainer`, `TestHarness`, `createTestHarness`, `MockProvider`, `SpyProvider`, `StubProvider`, `assertThrows`, `expectResolution`, `expectRejection`, `expectDependency`, `expectLifecycle` |

Consultez [Modèles d'intégration](./integration.md#database-integration) pour des exemples concrets de
`DatabaseTestingModule.forTest` et `withTestDatabase`.

## Assistants Docker — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

Utilisez les assistants de base de données et de Redis lorsqu'un test d'intégration nécessite un service réel. Chaque fabrique renvoie un `DockerContainer` avec ses ports attribués et une méthode `cleanup()`.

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

Avec `port: 'auto'`, lisez le port de boucle locale attribué depuis `container.ports.get(6379)`. Les sondes de disponibilité PostgreSQL et MySQL utilisent TCP afin qu'un socket d'initialisation temporaire ne puisse pas marquer la base de données comme prête. Un `waitFor` personnalisé qui spécifie à la fois `port` et `healthcheck` attend les deux conditions.

Choisissez des noms distincts pour les tests parallèles. Une collision de noms échoue avant que l'assistant ne puisse toucher au conteneur existant. Le nettoyage cible l'ID Docker créé par le gestionnaire. Vous pouvez attacher des tests à un réseau existant par son nom. Le réseau reste sous le contrôle de son propriétaire.

Dans le dépôt Omnitron, `pnpm test:ci` démarre un projet Compose dédié, exécute la suite de l'espace de travail et supprime les ressources de test de ce projet. Un échec de démarrage, de suite ou de nettoyage renvoie un code de sortie non nul. Lorsque vous exécutez deux suites sur le même hôte, attribuez des ports de test différents comme indiqué dans le fichier Compose racine.

`RedisTestManager` construit également des topologies multi-nœuds —
`createRedisCluster()` et `createRedisSentinel()` — et
`DockerTestManager` est le pilote bas niveau utilisé par les deux autres.

Pour les commandes de conteneur, passez un tableau afin de préserver les arguments littéraux, y compris
les chaînes vides : `command: ['redis-server', '--save', '']`. Une chaîne s'exécute
délibérément via `sh -c` ; n'interpolez jamais de valeurs non fiables sous cette forme. Les démarrages Docker
s'exécutent de façon asynchrone afin qu'un nœud ne puisse pas bloquer les vérifications de disponibilité d'un autre nœud. Si la création d'un cluster échoue, l'assistant attend chaque tentative de création,
nettoie tous les nœuds renvoyés et supprime son propre réseau. Les échecs de démarrage et de nettoyage
restent visibles ensemble.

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

Un centile calculé sur des exécutions répétées est l'indicateur pertinent ici : une seule
mesure d'horloge murale comparée à un seuil fixe en millisecondes
mesure autant la machine que le code.

## Assistants d'environnement — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

Les points de terminaison partagés pour la pile de test. Les ports diffèrent délibérément des
ports par défaut afin qu'une exécution de test ne puisse pas atteindre le Redis ou le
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
(`TEST_REDIS_HOST`, `TEST_REDIS_PORT`, `TEST_POSTGRES_*`).

Utilisez la variable partagée `TEST_POSTGRES_URL` dans les tests de base de données au lieu de répéter un
port fixe. Une variable `TEST_POSTGRES_URL` explicite prévaut ; la variable CI existante
`TEST_DATABASE_URL` reste acceptée par le résolveur partagé.
`testPostgresUrl(name)` ne modifie que le nom de la base de données et préserve le
serveur sélectionné, les identifiants et les options de requête. Les sondes d'intégration PostgreSQL d'Omnitron
font échouer la CI lorsque ce service de test est indisponible. Les exécutions locales signalent les
suites concernées comme ignorées et expliquent comment démarrer l'infrastructure de test.

Les tests de l'espace de travail utilisent le mode d'environnement strict de Turbo. Les paramètres déclarés `TEST_*`,
`OMNITRON_TEST_*`, `OMNITRON_HOME` et `USE_MOCK_REDIS` atteignent les processus de test
et affectent leurs clés de cache. Les paramètres de connexion Docker et les répertoires temporaires
sont transmis explicitement. Un port de test personnalisé sélectionne donc le
même point de terminaison dans un test de paquet direct et dans la commande globale de l'espace de travail.

## Base de configuration Vitest {#vitest-configuration-baseline}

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
    globals:       false,             // explicit imports
  },
});
```

Lorsque les tests activent les variables globales, déclarez `"types": ["node", "vitest/globals"]` dans
leur configuration TypeScript. La résolution des paquets prend en charge les dispositions de dépendances
remontées (hoisted) et isolées ; une inclusion explicite de `node_modules/vitest/globals.d.ts`
suppose une disposition unique. Omnitron partage ces options via
`tsconfig.vitest.json`. Conservez le `tsBuildInfoFile` des tests séparé du cache de
compilation afin que les vérifications incrémentielles ne puissent pas réutiliser des diagnostics issus d'un autre ensemble de fichiers.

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

- **Utilisez `createTestModule` (ou `TestApplication`)** pour tout test qui touche à
  plusieurs modules — cela câble la véritable DI et assure un nettoyage propre via `cleanup()`.
- **Surchargez aux frontières**, pas au milieu. Surchargez le
  service d'envoi d'e-mails (frontière externe), ne surchargez pas un
  service interne.
- **Choisissez le bon assistant de base de données :** `createTestDatabase({ forceSqlite: true })`
  ou `withTestDatabase` pour des tests SQLite rapides ; `DatabaseTestingModule.forTest`
  avec `TEST_POSTGRES_URL` ou `DatabaseTestManager.createPostgresContainer`
  lorsque le comportement dépend de la sémantique réelle de Postgres (RLS, verrous consultatifs, jsonb).
- **`waitForEvents` / `createEventSpy`** pour les assertions sur les événements ; évitez `setTimeout`.
- **Utilisez `assertRejects` (`@omnitron-dev/testing/helpers`) ou `assertThrows`
  (`@omnitron-dev/testing/titan`)** plutôt que `try/catch + expect.fail` —
  plus lisible, capture davantage d'informations.

## Anti-modèles {#anti-patterns}

- **Attendre avec un délai fixe que les promesses se résolvent.** Utilisez `flushPromises`, `waitFor` ou
  `waitForCondition`.
- **`Application` partagée entre les tests** sans réinitialisation appropriée.
  Les mutations de l'état de la DI fuient d'un test à l'autre.
- **Réseau réel dans les tests unitaires.** Utilisez des mocks ; réservez les appels réels aux
  tests d'intégration / E2E.
- **Tests dépendants de l'ordre d'exécution.** Vitest parallélise ; un
  test dépendant de l'ordre est un futur test instable.

## Voir aussi {#see-also}

- [Aperçu des tests](./index.md) — la pyramide + quand utiliser quoi
- [Modèles d'intégration](./integration.md) — `createTestModule` et recettes de bases de données
- [Tests multi-runtimes](./cross-runtime.md) — Node + Bun + Deno
- [Tests de composants React](./react.md) — modèles avec `TestNetronProvider`
- [common — assistants pour les promesses](../utilities/common.md#promise-helpers) — les briques de base sur lesquelles s'appuie `testing`
