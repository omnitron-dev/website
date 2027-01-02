---
sidebar_position: 3
id: "fr/testing/integration"
slug: "/fr/docs/testing/integration"
title: "Modèles d'intégration"
description: "Une véritable Application, des frontières simulées : les recettes qui passent à l'échelle."
locale: "fr"
canonicalId: "testing/integration"
canonicalSha256: "b628d40c5a78e59e"
---

# Modèles d'intégration {#integration-patterns}

La couche d'intégration est l'endroit où se cachent environ 70 % des bogues. Les modules s'assemblent avec une véritable injection de dépendances, mais les services externes (base de données, service d'e-mail, fournisseur de paiement, S3) sont simulés. C'est la couche offrant le meilleur rapport signal/bruit.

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
  assemble les classes décorées par `@Module` et les fabriques `DynamicModule` (`forRoot`,
  `forTest`) avec une injection de dépendances et des hooks de cycle de vie complets. Utilisez `createTestModule` de
  `@omnitron-dev/testing/titan` uniquement pour les objets Nexus `IModule` simples (par
  exemple `createModule({ name, providers, imports })`) et les surcharges de fournisseurs
  limitées au conteneur — `createTestModule` appelle `Container.loadModule` directement
  et ne lit pas les métadonnées du décorateur `@Module` ni les descripteurs `DynamicModule`
  sans propriété `.name` (voir la
  [mise en garde concernant `createTestModule`](./testing-package.md#createtestmoduleoptions--testmodule)).
- **`app.register(token, definition, { override: true })`** remplace les
  services aux frontières externes avant `app.start()`. (Passer `providers` à
  `Application.create({ modules, providers })` enregistre des fournisseurs racine
  supplémentaires sans `{ override: true }` et lève `DuplicateRegistrationError`
  si un module a déjà enregistré ce jeton.)
- **`app.resolve(...)`** extrait n'importe quel fournisseur, y compris les simulations, afin qu'un test puisse
  inspecter ce qui a été appelé.
- **`app.stop()`** libère le conteneur et exécute proprement les hooks de nettoyage.

L'isolation transactionnelle ne fait pas partie de cette API — mettez-la en place dans vos propres
`beforeEach`/`afterEach` autour de la connexion résolue par votre module, ou
attribuez à chaque worker sa propre base de données (voir ci-dessous).

## Modèles de simulation {#fake-patterns}

### Service d'e-mail simulé {#fake-mailer}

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

Utilisez des minuteurs simulés pour **tout ce qui dépend du temps** — backoff,
TTL, cron, debounce. Les horloges réelles rendent les tests lents et instables.

### HTTP externe bouchonné {#stubbed-external-http}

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

[`msw`](https://mswjs.io/) intercepte les requêtes au niveau de la couche réseau
sans modifier le code de l'application.

## Isolation et nettoyage de la base de données {#transaction-rollback-in-detail}

Utilisez `DatabaseTestingModule.forTest(...)` et `DatabaseTestingService` de
`@omnitron-dev/testing/titan` lorsqu'une suite a besoin d'un nettoyage répétable du schéma,
d'un amorçage de données ou de schémas isolés par suite :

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
`await dbTesting.afterAll()` lors du nettoyage final. Lorsqu'un test encapsule ses propres requêtes
PostgreSQL dans une transaction, `dbTesting.createSavepoint('sp1')` et
`dbTesting.rollbackToSavepoint('sp1')` annulent les modifications imbriquées sans
tronquer toute la base de données. `assertDatabaseHas`, `assertDatabaseMissing`
et `assertDatabaseCount` retournent `Promise<boolean>` et ne lèvent jamais d'exception d'eux-mêmes — encapsulez-les toujours dans `expect(await dbTesting.assertDatabaseHas(...)).toBe(true)`.

**Mise en garde** : l'isolation à l'échelle de la transaction ne couvre que les requêtes sur cette même
connexion ; les tests qui s'étendent sur plusieurs connexions ne verront pas les écritures non validées
d'une transaction à l'autre. Déplacez ces tests vers les tests E2E ou attendez
`DatabaseTestingModule.createIsolatedModule()`, qui retourne
`Promise<{ module, service?, cleanup }>`.

## Test du cycle de vie {#lifecycle-test}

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

## Intégration avec la base de données {#database-integration}

### SQLite en mémoire {#in-memory-sqlite}

Utilisez `createTestDatabase` ou `withTestDatabase` de `@omnitron-dev/testing/titan`
avec `forceSqlite: true` lorsque vous souhaitez un SQLite en mémoire rapide et sans dépendance :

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
- Les tests effectuent surtout des lectures et les fonctionnalités spécifiques à Postgres ne sont pas
  sollicitées.
- La vitesse prime sur le réalisme.

Sans `forceSqlite: true`, `createTestDatabase({ dialect: 'postgres' })`
démarre automatiquement un conteneur Docker lorsque Docker est disponible et se replie
sur SQLite en mémoire dans le cas contraire (passez `requireDocker: true` pour échouer plutôt que de
vous replier).

### Véritable Postgres {#real-postgres}

Utilisez un véritable Postgres lorsque le RLS, les déclencheurs, les verrous consultatifs ou les requêtes jsonb
sont importants, ou lorsque le schéma est spécifique à Postgres. La pile de test partagée
est accessible via les utilitaires d'environnement :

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
suites de s'exécuter en parallèle — un port fixe provoque des collisions entre elles, et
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
    const port = app.netron.transportServers.get('http')!.port!;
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

C'est le test d'intégration à la plus forte valeur ajoutée — format de transmission réel,
sérialisation réelle, authentification réelle, middleware réel. Il détecte une
vaste catégorie de bogues que les tests avec RPC simulé manquent.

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
demandé. Mettez en place l'attente **avant** de déclencher l'action — sans situation de compétition.
`createEventSpy(bus, 'user.created')` est l'alternative lorsque vous souhaitez
inspecter tout ce qui a été émis plutôt que d'attendre le premier événement.

## Routes personnalisées {#custom-routes}

Les routes personnalisées aux côtés du RPC nécessitent leurs propres tests :

```typescript
it('serves images via /render/image/*', async () => {
  await app.start();
  const port = app.netron.transportServers.get('http')!.port!;

  const r = await fetch(`http://localhost:${port}/render/image/bucket-1/photo.jpg?width=200`);
  expect(r.status).toBe(200);
  expect(r.headers.get('content-type')).toBe('image/webp');
});
```

Appelez la route avec un simple `fetch` ; vérifiez le statut, les en-têtes et
le corps de la réponse.

## Budget de rapidité {#speed-budget}

Pour qu'une suite d'intégration reste rapide :

| Niveau | Budget par test |
| ------ | --------------- |
| Module nu | <50 ms |
| Avec base de données en mémoire | <100 ms |
| Avec annulation Postgres | <200 ms |
| Avec aller-retour HTTP réel | <500 ms |
| Avec démarrage Docker | exclu de la suite commune |

Si vous dépassez ces seuils, vous testez probablement trop de choses en
une seule fois — divisez le test ou déplacez-le vers les tests E2E.

## Considérations pour l'intégration continue {#ci-considerations}

- **Parallélisme** : Vitest lance un processus par fichier. Les tests au sein d'un même fichier
  partagent un processus ; les tests entre fichiers distincts n'en partagent pas. Gardez l'état
  au niveau du fichier minimal.
- **Connexions à la base de données** : limitez la taille du pool dans la configuration de test ; de nombreux
  workers en parallèle + un grand pool = épuisement des connexions.
- **Réutilisation des conteneurs** : en CI, préférez réutiliser les conteneurs Docker
  d'une exécution à l'autre (attribuez un nom connu + désactivez l'arrêt automatique).
- **Mises à jour des instantanés** : protégez-les derrière un `pnpm test --update` explicite
  — ne mettez jamais à jour automatiquement en CI.

## Bonnes pratiques {#best-practices}

- **Un test, un comportement.** Un test en échec doit pointer vers un
  seul changement.
- **Une véritable injection de dépendances en intégration**, pas de bouchons. Les bouchons d'injection de dépendances masquent les
  bogues de câblage.
- **Un véritable cycle de vie `Application`**, pas de hooks simulés.
- **Surchargez aux frontières** : service d'e-mail, fournisseur de paiement, API
  tierces. Ne surchargez pas les services internes.
- **Simulez l'horloge**, n'utilisez jamais de pause (`sleep`).

## Anti-modèles {#anti-patterns}

- **Faire des assertions sur les journaux de sortie.** Les journaux changent ; vérifiez l'état
  observable.
- **Faire des assertions sur l'état privé.** Utilisez les API publiques pour l'introspection.
- **Coupler l'ordre des tests.** Chaque test doit fonctionner de manière autonome.
- **Partager l'application entre les tests** sans réinitialisation appropriée. Les fuites d'état
  entre les tests sont insidieuses.
- **Tests d'instantanés pour des sorties non déterministes.** Horodatages,
  identifiants, hachages — excluez-les ou assainissez-les.

## Voir aussi {#see-also}

- [Présentation des tests](./index.md)
- [Package de test](./testing-package.md) — `createTestModule` et API de test de base de données
- [Tests de composants React](./react.md)
- [Tests inter-environnements d'exécution](./cross-runtime.md)
- [Titan / Tests / Surcharges d'injection de dépendances](../titan/testing/di-overrides.md)
