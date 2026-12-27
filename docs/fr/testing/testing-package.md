---
sidebar_position: 2
id: "fr/testing/testing-package"
slug: "/fr/docs/testing/testing-package"
title: "Le package @omnitron-dev/testing"
description: "Utilitaires de test multi-environnements — helpers asynchrones, adaptateurs d'exécution et types de mocks."
locale: "fr"
canonicalId: "testing/testing-package"
canonicalSha256: "bc20335163ff29cf"
---

# @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

Helpers de test multi-environnements. Le même code source de test s'exécute sur **Vitest** (Node + Bun) et **Deno test**. Fournit des primitives de mock typées, des helpers asynchrones, la détection de l'environnement d'exécution et des utilitaires de test spécifiques à Titan.

Vérifié par rapport à `packages/testing/src/`.

## Contenu du package {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — Helpers de promesses, minuteurs et événements pour les tests
- `docker/` — Helpers pour démarrer Postgres / Redis dans les tests
- `helpers/` — Helpers de test génériques
- `performance/` — Utilitaires de benchmarks et de latence
- `runtime/` — Adaptateurs d'exécution (vitest / jest / bun / deno)
- `titan/` — Utilitaires de test spécifiques à Titan (Application, surcharges DI)
- `env.ts` — Helpers d'environnement de test
- `errors.ts` — Helpers de correspondance d'erreurs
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

Le même code de test s'exécute sans modification sur Node + Bun (via Vitest) et Deno (via `Deno.test` natif de Deno) pour `describe`, `it`, `test`, `expect`, les quatre hooks et `fakeTimers` — un test de surface dans le package échoue si les trois adaptateurs divergent.

**Le mocking fait exception** : il s'agit de `vi` sur Node et Bun, et de `mockFn` sur Deno. Si votre test utilise des mocks, cette partie n'est pas portable telle quelle.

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

`MockFunction<T>` préserve le type de `T` de sorte que `mock.calls[0]` soit le tuple de paramètres inféré, et non `any[]`.

## Helpers asynchrones — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

Également réexportés depuis la racine du package.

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

Valeurs par défaut : délai d'expiration de 5 s, intervalle de 50 ms, message `'Condition not met'`. `waitForCondition(fn, timeout, interval)` effectue la même vérification avec des arguments positionnels.

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

Attend simultanément plusieurs événements sur un émetteur, et résout avec leurs charges utiles dans l'ordre demandé :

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

Enregistre des écouteurs et les supprime tous en un seul appel — la cause habituelle d'une fuite dans une suite de tests est un écouteur que personne n'a détaché :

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

`RetryOptions` est `{ retries?, delay?, backoff?, onRetry? }`. `retries` vaut 3 par défaut, donc un appel qui passe une clé non reconnue s'exécute quand même trois fois et donne l'impression d'avoir fonctionné — cette page documentait précédemment `{ attempts: 3 }`, qui n'est pas lu du tout.

`onRetry(error, attempt)` se déclenche entre les tentatives ; c'est le hook à utiliser lorsqu'un test instable doit indiquer POURQUOI il a réessayé plutôt que seulement s'il a réussi.

### `createDeferred()` / `defer()` — une promesse résolue de l'extérieur {#createdeferred--defer--a-promise-resolved-from-outside}

Deux formes de la même idée, dont la différence réside dans ce que vous récupérez :

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()` retourne un simple `Deferred<T>` — `{ promise, resolve, reject }`, sans classe. `createDeferred()` retourne un `DeferredPromise<T>`, qui ajoute une seule chose : le getter `isSettled`.

C'est toute la différence, et il vaut la peine de l'énoncer clairement car l'intuition évidente est fausse. Un second `resolve` est ignoré par LES DEUX — c'est la sémantique ordinaire d'une Promise, pas quelque chose que la classe ajoute. Ce que la classe ajoute, c'est la possibilité de DEMANDER si la promesse a été réglée sans l'attendre, ce dont un test a besoin lorsqu'il doit affirmer que quelque chose ne s'est PAS encore produit.

Utilisez `defer()` à moins d'avoir besoin d'une réponse à cette question.

L'une comme l'autre est la bonne solution lorsqu'un test doit attendre quelque chose qu'un callback signale, et la mauvaise solution lorsqu'une condition peut simplement être interrogée périodiquement — `waitFor` existe pour cela et ne laisse pas une promesse en suspens si l'événement n'arrive jamais.

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

Rassemble les émissions d'un même événement jusqu'à ce que `condition(events)` retourne vrai, puis résout avec celles-ci. `waitForEvents` ci-dessus attend une émission de CHAQUE événement nommé ; celle-ci attend autant d'émissions d'UN SEUL événement que la condition le demande.

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

Fait avancer le temps de manière déterministe au lieu de faire une pause.

## Erreurs — `errors.ts` {#errors--errorsts}

Le package exporte ses propres types d'erreurs, levés par les helpers ci-dessus :

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

Pour affirmer qu'un appel rejette, utilisez `assertRejects` depuis `@omnitron-dev/testing/helpers` :

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), NotFoundError);
```

Il accepte une chaîne de caractères, une RegExp ou un constructeur d'erreur.

## Helpers génériques — `@omnitron-dev/testing/helpers` {#generic-helpers--omnitron-devtestinghelpers}

```typescript
import { createTempDir, cleanupTempDir, suppressConsole, withFixture } from '@omnitron-dev/testing/helpers';

const dir = await createTempDir();
afterEach(() => cleanupTempDir(dir));

const restore = suppressConsole();   // silence console.* for one test
restore();

await withFixture(myFixture, async (instance) => { /* … */ });
```

## Intégration spécifique à Titan — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

Construit un conteneur avec vos modules, fournisseurs et mocks, et peut créer une `Application` à partir de celui-ci :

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

`resetMocks()`, `clearMocks()` et `restore()` gèrent l'état des mocks entre les tests ; `createApplication()` retourne une `Application` démarrée lorsque le test a besoin du cycle de vie complet.

`testModule()` fait la même chose avec un constructeur fluide :

```typescript
const mod = testModule()
  .withModule(AppModule)
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

Un wrapper plus léger lorsque vous voulez l'`Application` elle-même :

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

### Fixtures {#fixtures}

`TestSchemas`, `TestConfigs`, `TestRedisConfigs`, `TestModules`, `TestData` et `TestTiming` sont des fixtures prêtes à l'emploi pour les structures courantes — voir `packages/testing/src/titan/test-fixtures.ts`.

## Helpers Docker — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

Utilisez les helpers de base de données et Redis lorsqu'un test d'intégration a besoin d'un vrai service. Chaque fabrique retourne un `DockerContainer` avec ses ports assignés et une méthode `cleanup()`.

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

Avec `port: 'auto'`, lisez le port de boucle locale assigné via `container.ports.get(6379)`. Les sondes de disponibilité PostgreSQL et MySQL utilisent TCP afin qu'un socket d'initialisation temporaire ne puisse pas marquer la base de données comme prête. Un `waitFor` personnalisé qui spécifie à la fois `port` et `healthcheck` attend les deux conditions.

Choisissez des noms distincts pour les tests parallèles. Une collision de noms échoue avant même que le helper puisse toucher au conteneur existant. Le nettoyage cible l'ID Docker créé par le gestionnaire. Vous pouvez rattacher des tests à un réseau existant par son nom. Le réseau reste sous la responsabilité de son propriétaire.

Dans le dépôt Omnitron, `pnpm test:ci` démarre un projet Compose dédié, exécute la suite du workspace et supprime les ressources de test de ce projet. Un échec de démarrage, de suite ou de démontage renvoie un code de sortie non nul. Lors de l'exécution de deux suites sur le même hôte, attribuez des ports de test différents comme décrit dans le fichier Compose racine.

`RedisTestManager` construit également des topologies multi-nœuds — `createRedisCluster()` et `createRedisSentinel()` — et `DockerTestManager` est le pilote de plus bas niveau utilisé par les deux autres.

Pour les commandes de conteneur, passez un tableau afin de préserver les arguments littéraux, y compris les chaînes vides : `command: ['redis-server', '--save', '']`. Une chaîne de caractères s'exécute volontairement via `sh -c` ; n'interpolez jamais de valeurs non fiables sous cette forme. Les démarrages Docker s'exécutent de manière asynchrone afin qu'un nœud ne puisse pas bloquer les contrôles de disponibilité d'un autre nœud. Si la création du cluster échoue, le helper attend chaque tentative de création, nettoie tous les nœuds retournés et supprime son propre réseau. Les échecs de démarrage et de nettoyage restent visibles ensemble.

## Helpers de performance — `@omnitron-dev/testing/performance` {#performance-helpers--omnitron-devtestingperformance}

```typescript
import { PerfTimer, MemoryLeakDetector } from '@omnitron-dev/testing/performance';

const timer = new PerfTimer();
timer.mark('start');
await parse(LARGE_INPUT);
timer.mark('end');

expect(timer.measure('parse', 'start', 'end')).toBeLessThan(50);
// Repeated runs: timer.getAverage('parse'), timer.getPercentile('parse', 95)
```

Un percentile sur des exécutions répétées est la mesure pertinente ici : une mesure unique de temps réel comparée à une borne fixe en millisecondes mesure autant la machine que le code.

## Helpers d'environnement — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

Les points de terminaison partagés pour la pile de test. Les ports diffèrent délibérément des valeurs par défaut afin qu'une exécution de test ne puisse pas atteindre le Redis ou le Postgres d'un développeur :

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

Utilisez la variable partagée `TEST_POSTGRES_URL` dans les tests de base de données plutôt que de répéter un port fixe. Une variable `TEST_POSTGRES_URL` explicite est prioritaire ; l'ancienne variable CI `TEST_DATABASE_URL` reste acceptée par le résolveur partagé. `testPostgresUrl(name)` ne modifie que le nom de la base de données et préserve le serveur sélectionné, les identifiants et les options de requête. Les sondes d'intégration PostgreSQL d'Omnitron font échouer la CI lorsque ce service de test n'est pas disponible. Les exécutions locales signalent les suites concernées comme ignorées et expliquent comment démarrer l'infrastructure de test.

Les tests du workspace utilisent le mode d'environnement strict de Turbo. Les paramètres déclarés `TEST_*`, `OMNITRON_TEST_*`, `OMNITRON_HOME` et `USE_MOCK_REDIS` atteignent les processus de test et affectent leurs clés de cache. Les paramètres de connexion Docker et les répertoires temporaires sont transmis explicitement. Un port de test personnalisé sélectionne donc le même point de terminaison dans un test de package direct et dans la commande complète du workspace.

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
    globals:       false,             // explicit imports
  },
});
```

Lorsque les tests activent les globales, déclarez `"types": ["node", "vitest/globals"]` dans leur configuration TypeScript. La résolution de paquets prend en charge les dispositions de dépendances mutualisées (hoisted) et isolées ; une inclusion explicite de `node_modules/vitest/globals.d.ts` suppose une seule disposition. Omnitron partage ces options via `tsconfig.vitest.json`. Conservez le fichier `tsBuildInfoFile` des tests séparé du cache de build afin que les vérifications incrémentielles ne puissent pas réutiliser les diagnostics d'un autre ensemble de fichiers.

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

- **Utilisez `createTestApp`** pour tout test qui touche plusieurs modules — il gère correctement le cycle de vie.
- **Surchargez aux frontières**, pas au milieu. Surchargez le service d'envoi d'e-mails (frontière externe), ne surchargez pas un service interne.
- **`database: 'memory'`** pour les tests de modules de type unitaire ; `'rollback'` lorsque le comportement dépend de la véritable sémantique Postgres (RLS, verrous consultatifs, requêtes jsonb).
- **`waitForEvent`** pour les assertions asynchrones ; évitez `setTimeout`.
- **Utilisez `expectThrowsAsync`** au lieu de `try/catch + expect.fail` — plus lisible, capture davantage d'informations.

## Pratiques à éviter {#anti-patterns}

- **Attendre par une pause que les promesses se résolvent.** Utilisez `flushPromises` ou `eventually`.
- **`Application` partagée entre les tests** sans réinitialisation appropriée. L'état DI muté fuit.
- **Véritable réseau dans les tests unitaires.** Utilisez des mocks ; réservez le réel aux tests d'intégration / E2E.
- **Tests qui dépendent de l'ordre.** Vitest parallélise ; un test dépendant de l'ordre est un futur test instable.

## Voir aussi {#see-also}

- [Aperçu des tests](./index.md) — la pyramide + quand utiliser quoi
- [Modèles d'intégration](./integration.md) — recettes `Application.create`
- [Tests multi-environnements](./cross-runtime.md) — Node + Bun + Deno
- [Tests de composants React](./react.md) — modèles `TestNetronProvider`
- [common — helpers de promesses](../utilities/common.md#promise-helpers) — briques de base sur lesquelles s'appuie `testing`
