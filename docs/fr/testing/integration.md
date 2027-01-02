---
sidebar_position: 3
id: "fr/testing/integration"
slug: "/fr/docs/testing/integration"
title: "Modèles d'intégration"
description: "Application réelle, frontières simulées — les recettes qui passent à l'échelle."
locale: "fr"
canonicalId: "testing/integration"
canonicalSha256: "9ff23f65c284854f"
---

# Modèles d'intégration {#integration-patterns}

La couche d'intégration est l'endroit où se cachent environ 70 % des bogues. Les modules s'assemblent avec une véritable injection de dépendances, mais les services externes (base de données, serveur d'e-mails, prestataire de paiement, S3) sont simulés. C'est la couche offrant le meilleur rapport signal sur bruit.

## Le modèle de base {#the-base-pattern}

```typescript
import { describe, beforeEach, afterEach, it, expect } from 'vitest';
import { Application } from '@omnitron-dev/titan';
import { AppModule } from '../src/app.module.js';

describe('user invite flow', () => {
  let app: Application;

  beforeEach(async () => {
    app = new Application({
      processHandlers: false,
      disableGracefulShutdown: true,
    });
    await app.registerModule(AppModule);
    app.register(MAILER_TOKEN, { useClass: FakeMailer }, { override: true });
    app.register(PAYMENT_PROVIDER, { useClass: FakeProvider }, { override: true });
    await app.start();
  });

  afterEach(async () => {
    await app.stop();
  });

  it('happy path', async () => {
    const users = app.resolve(UsersService);
    const mailer = app.resolve(MAILER_TOKEN) as FakeMailer;

    await users.invite({ email: 'a@b.c' });

    expect(mailer.sent).toMatchObject([{ to: 'a@b.c', template: 'invite' }]);
  });
});
```

Éléments :

- **`Application` avec `registerModule` + `app.register(..., { override: true })`**
  assemble des classes décorées avec `@Module` et des fabriques `DynamicModule` (`forRoot`,
  `forTest`) avec l'injection de dépendances complète et les hooks de cycle de vie. Utilisez `createTestModule` de
  `@omnitron-dev/testing/titan` uniquement pour les objets Nexus `IModule` simples (par
  exemple `createModule({ name, providers, imports })`) et les surcharges de fournisseurs au niveau du conteneur uniquement — `createTestModule` appelle `Container.loadModule` directement
  et ne lit pas les métadonnées du décorateur `@Module` ni les descripteurs `DynamicModule`
  dépourvus de propriété `.name` (voir l'[avertissement sur `createTestModule`](./testing-package.md#createtestmoduleoptions--testmodule)).
- **`app.register(token, definition, { override: true })`** remplace les services
  aux frontières externes avant `app.start()`. (Passer `providers` à
  `Application.create({ modules, providers })` enregistre des fournisseurs racine supplémentaires
  sans `{ override: true }` et lève `DuplicateRegistrationError`
  si un module a déjà enregistré ce jeton.)
- **`app.resolve(...)`** extrait n'importe quel fournisseur, y compris les simulations, afin qu'un test puisse
  inspecter ce qui a été appelé.
- **`app.stop()`** libère le conteneur et exécute proprement les hooks de nettoyage.

L'isolation transactionnelle ne fait pas partie de cette API — mettez-la en place dans vos propres
`beforeEach`/`afterEach` autour de la connexion que votre module résout, ou
attribuez à chaque worker sa propre base de données (voir ci-dessous).

## Modèles de simulation {#fake-patterns}

### Serveur d'e-mails simulé {#fake-mailer}

```typescript
class FakeMailer implements IMailer {
  public sent: SentMessage[] = [];

  async send(msg: SentMessage) {
    this.sent.push(msg);
  }
}
```

Enregistre simplement les appels. Effectuez vos assertions sur `sent` après l'action.

### Horloge simulée {#fake-clock}

```typescript
import { vi } from 'vitest';

beforeEach(() => vi.useFakeTimers());
afterEach(()  => vi.useRealTimers());

it('respects backoff', async () => {
  const promise = withRetry(() => failOnce());
  await vi.advanceTimersByTimeAsync(500);
  await vi.advanceTimersByTimeAsync(1_000);
  expect(await promise).toBe('success');
});
```

Utilisez des temporisateurs simulés pour **tout ce qui dépend du temps** — backoff,
TTL, cron, anti-rebond. Les horloges réelles rendent les tests lents et instables.

### Requêtes HTTP externes simulées {#stubbed-external-http}

```typescript
import { setupServer } from 'msw/node';
import { http, HttpResponse } from 'msw';

const server = setupServer(
  http.get('https://api.partner.example/v1/users/:id', () =>
    HttpResponse.json({ id: 'remote-1', email: 'partner@x.com' })),
);

beforeAll(() => server.listen());
afterEach(() => server.resetHandlers());
afterAll(()  => server.close());
```

[`msw`](https://mswjs.io/) intercepte au niveau de la couche réseau
sans modifier le code de l'application.

## Isolation et nettoyage de la base de données {#transaction-rollback-in-detail}

Utilisez `DatabaseTestingModule.forTest(...)` et `DatabaseTestingService` de
`@omnitron-dev/testing/titan` lorsqu'une suite nécessite un nettoyage de schéma reproductible,
un amorçage de données ou des schémas isolés par suite :

```typescript
import { Application } from '@omnitron-dev/titan';
import {
  DatabaseTestingModule,
  DATABASE_TESTING_SERVICE,
  type DatabaseTestingService,
} from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

// Load DynamicModules (`forTest` / `forRoot`) and `@Module` classes through
// `Application.create(...)`, not `createTestModule(...)`.
const app = await Application.create({
  modules: [
    DatabaseTestingModule.forTest({
      connection: { dialect: 'postgres', connection: process.env.TEST_POSTGRES_URL! },
      autoClean: true,
      preserveTables: ['migrations'],
    }),
    AppModule,
  ],
  processHandlers: false,
  disableGracefulShutdown: true,
});

// DATABASE_TESTING_SERVICE is registered with an async factory — resolve with resolveAsync()
// (synchronous `resolve()` throws AsyncResolutionError).
const dbTesting = await app.container.resolveAsync(DATABASE_TESTING_SERVICE) as DatabaseTestingService;
await dbTesting.initialize();
```

Appelez `await dbTesting.beforeEach()` et `await dbTesting.afterEach()` dans vos
hooks de test pour nettoyer et éventuellement réamorcer les tables entre les tests, et appelez
`await dbTesting.afterAll()` lors du démontage. Pour une isolation transactionnelle sans
tronquer toute la base de données, enveloppez le corps de votre test avec
`dbTesting.runInTransaction(async (trx) => ...)` ou
`dbTesting.runWithSavepoints(async (trx) => ...)` (notez que `createSavepoint`
et `rollbackToSavepoint` lèvent toujours une erreur dans `v0.4.49` car `currentTransaction`
n'est pas défini). `assertDatabaseHas`, `assertDatabaseMissing`
et `assertDatabaseCount` renvoient `Promise<boolean>` et ne lèvent jamais d'exception par
eux-mêmes — enveloppez-les toujours dans `expect(await dbTesting.assertDatabaseHas(...)).toBe(true)`.

**Mise en garde** : l'isolation à portée transactionnelle ne couvre que les requêtes sur cette même
connexion ; les tests qui s'étendent sur plusieurs connexions ne verront pas les écritures non validées
entre transactions. Déplacez ces tests vers E2E ou attendez
`DatabaseTestingModule.createIsolatedModule()`, qui renvoie
`Promise<{ module, service?, cleanup }>`.

## Test de cycle de vie {#lifecycle-test}

```typescript
import { Application } from '@omnitron-dev/titan';
import { Module } from '@omnitron-dev/titan/decorators';
import type { IModule } from '@omnitron-dev/titan/nexus';

it('runs lifecycle hooks in module order', async () => {
  const calls: string[] = [];

  @Module({ providers: [] })
  class AModule implements IModule {
    readonly name = 'A';
    async onStart() { calls.push('A'); }
  }

  @Module({ imports: [AModule], providers: [] })
  class BModule implements IModule {
    readonly name = 'B';
    async onStart() { calls.push('B'); }
  }

  const app = await Application.create({
    modules:                 [AModule, BModule],
    disableGracefulShutdown: true,
    processHandlers:         false,
  });
  await app.start();

  try {
    expect(calls).toEqual(['A', 'B']);
  } finally {
    await app.stop();
  }
});
```

Vérifie l'ordre du cycle de vie, le déclenchement des hooks et la libération lors du nettoyage.

## Intégration de base de données {#database-integration}

### SQLite en mémoire {#in-memory-sqlite}

Utilisez `createTestDatabase` ou `withTestDatabase` de `@omnitron-dev/testing/titan`
avec `forceSqlite: true` lorsque vous voulez une base SQLite en mémoire rapide et sans dépendances :

```typescript
import { Application } from '@omnitron-dev/titan';
import { withTestDatabase, DatabaseTestingModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

await withTestDatabase({ dialect: 'sqlite', forceSqlite: true }, async (ctx) => {
  const app = await Application.create({
    modules: [
      DatabaseTestingModule.forTest({ connection: ctx.connection, autoClean: true }),
      AppModule,
    ],
    processHandlers: false,
    disableGracefulShutdown: true,
  });
  await app.start();
  try {
    // Run assertions against ctx.connection
  } finally {
    await app.stop();
  }
});
```

À utiliser lorsque :
- Les tests sont principalement en lecture et les fonctionnalités spécifiques à Postgres ne sont pas
  sollicitées.
- La vitesse prime sur le réalisme.

Sans `forceSqlite: true`, `createTestDatabase({ dialect: 'postgres' })`
démarre automatiquement un conteneur Docker lorsque Docker est disponible et se rabat
sur SQLite en mémoire dans le cas contraire (passez `requireDocker: true` pour échouer au lieu de
basculer).

### Postgres réel {#real-postgres}

Utilisez un véritable Postgres lorsque les politiques RLS, les déclencheurs, les verrous consultatifs ou les requêtes jsonb
comptent, ou lorsque le schéma est spécifique à Postgres. La pile
de test partagée est accessible via les utilitaires d'environnement :

```typescript
import { Application } from '@omnitron-dev/titan';
import { TEST_POSTGRES_URL } from '@omnitron-dev/testing/env';

const app = new Application({
  processHandlers: false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(DATABASE_URL_TOKEN, { useValue: TEST_POSTGRES_URL }, { override: true });
await app.start();
```

### Base de données de test gérée par Docker {#docker-managed-test-db}

Lorsqu'une suite a besoin de sa propre instance plutôt que de la pile partagée :

```typescript
import { Application } from '@omnitron-dev/titan';
import { DatabaseTestManager, type DockerContainer } from '@omnitron-dev/testing/docker';

let postgres: DockerContainer;
let app: Application;

beforeAll(async () => {
  postgres = await DatabaseTestManager.createPostgresContainer({ port: 'auto' });
}, 60_000);

afterAll(async () => {
  await postgres.cleanup();
});

beforeEach(async () => {
  const port = postgres.ports.get(5432);
  // Default createPostgresContainer credentials are testuser / testpass / testdb
  app = new Application({
    processHandlers: false,
    disableGracefulShutdown: true,
  });
  await app.registerModule(AppModule);
  app.register(
    DATABASE_URL_TOKEN,
    { useValue: `postgresql://testuser:testpass@localhost:${port}/testdb` },
    { override: true },
  );
  await app.start();
});
```

`port: 'auto'` demande un port libre au système d'exploitation et c'est ce qui permet à plusieurs
suites de s'exécuter en parallèle — un port fixe les fait entrer en collision, et
l'échec mentionne un port que le test n'a jamais choisi.

## Tests d'intégration Netron {#netron-integration-tests}

```typescript
import { Application } from '@omnitron-dev/titan';
import { NetronClient } from '@omnitron-dev/netron-browser';

describe('end-to-end users service', () => {
  let app: Application;
  let client: NetronClient;

  beforeEach(async () => {
    app = await Application.create({
      modules:                 [AppModule],
      disableGracefulShutdown: true,
      processHandlers:         false,
    });
    await app.start();

    // Register the transport server with `port: 0` and read back the port
    // the OS assigned — the server reports the port it bound, not the one
    // it was asked for.
    const port = app.netron!.transportServers.get('http')!.port!;
    client = new NetronClient({ url: `http://localhost:${port}` });
    await client.connect();
  });

  afterEach(async () => {
    await client.disconnect();
    await app.stop();
  });

  it('returns a user over the wire', async () => {
    const users = client.service<UsersService>('users');
    const u     = await users.findById('u_42');
    expect(u.email).toBe('a@b.c');
  });
});
```

C'est le test d'intégration à plus forte valeur ajoutée — format filaire réel,
sérialisation réelle, authentification réelle, middleware réel. Il détecte toute une
catégorie de bogues que les tests RPC simulés manquent.

## Assertions pilotées par les événements {#event-driven-assertions}

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

it('fires user.created after invite', async () => {
  const bus = app.resolve(EVENT_BUS_TOKEN);
  const users = app.resolve(UsersService);

  const eventPromise = waitForEvents(bus, ['user.created'], 2_000);
  await users.invite({ email: 'a@b.c' });

  const [user] = await eventPromise;
  expect(user.email).toBe('a@b.c');
});
```

`waitForEvents` se résout avec une charge utile par nom d'événement, dans l'ordre
demandé. Configurez l'attente **avant** de déclencher l'action — sans condition de concurrence.
`createEventSpy(bus, 'user.created')` est l'alternative lorsque vous souhaitez
inspecter tout ce qui a été émis plutôt que d'attendre le premier événement.

## Routes personnalisées {#custom-routes}

Les routes personnalisées aux côtés du RPC nécessitent leurs propres tests :

```typescript
it('serves images via /render/image/*', async () => {
  await app.start();
  const port = app.netron!.transportServers.get('http')!.port!;

  const r = await fetch(`http://localhost:${port}/render/image/bucket-1/photo.jpg?width=200`);
  expect(r.status).toBe(200);
  expect(r.headers.get('content-type')).toBe('image/webp');
});
```

Sollicitez la route avec un simple `fetch` ; vérifiez le statut, les en-têtes
et le corps.

## Budget de vitesse {#speed-budget}

Pour qu'une suite d'intégration reste rapide :

| Niveau | Budget par test |
| ------ | --------------- |
| Module nu | <50 ms |
| Avec base de données en mémoire | <100 ms |
| Avec rollback Postgres | <200 ms |
| Avec aller-retour HTTP réel | <500 ms |
| Avec amorçage Docker | exclu de la suite commune |

Si vous dépassez ces seuils, vous testez probablement trop de choses à
la fois — découpez le test ou déplacez-le vers les tests E2E.

## Considérations CI {#ci-considerations}

- **Parallélisme** : Vitest fork par fichier. Les tests au sein d'un fichier
  partagent un processus ; les tests entre fichiers différents ne le font pas. Gardez l'état au niveau du fichier
  minimal.
- **Connexions à la base de données** : limitez la taille du pool dans la configuration de test ; de nombreux
  workers parallèles + un grand pool = épuisement des connexions.
- **Réutilisation des conteneurs** : en CI, privilégiez la réutilisation des conteneurs Docker
  entre les exécutions (marquez-les avec un nom connu + n'activez pas l'arrêt automatique).
- **Mises à jour des snapshots** : réservez-les explicitement derrière `pnpm test --update`
  — ne mettez jamais à jour automatiquement en CI.

## Bonnes pratiques {#best-practices}

- **Un test, un comportement.** Un test qui échoue doit pointer vers un
  seul changement.
- **De la vraie injection de dépendances en intégration**, pas de bouchons. Les bouchons d'injection de dépendances masquent les
  bogues de câblage.
- **Un vrai cycle de vie Application**, pas de hooks simulés.
- **Surchargez aux frontières** : serveur d'e-mails, prestataire de paiement, API
  tierces. Ne surchargez pas les services internes.
- **Simulez l'horloge**, n'utilisez jamais sleep.

## Anti-modèles {#anti-patterns}

- **Faire des assertions sur la sortie des journaux.** Les journaux changent ; faites vos assertions sur l'état
  observable.
- **Faire des assertions sur l'état privé.** Utilisez les API publiques pour l'introspection.
- **Coupler l'ordre des tests.** Chaque test doit fonctionner de manière autonome.
- **Partager l'application entre les tests** sans réinitialisation appropriée. Les fuites d'état
  entre tests sont insidieuses.
- **Tests de snapshot pour des sorties non déterministes.** Horodatages,
  identifiants, empreintes — excluez-les ou assainissez-les.

## Voir aussi {#see-also}

- [Vue d'ensemble des tests](./index.md)
- [Package de test](./testing-package.md) — `createTestModule` et API de test de base de données
- [Tests de composants React](./react.md)
- [Tests multi-environnements d'exécution](./cross-runtime.md)
- [Titan / Tests / Surcharges DI](../titan/testing/di-overrides.md)
