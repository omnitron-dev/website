---
sidebar_position: 3
id: "fr/testing/integration"
slug: "/fr/docs/testing/integration"
title: "Modèles d'intégration"
description: "Application réelle, frontières simulées — des recettes qui passent à l'échelle."
locale: "fr"
canonicalId: "testing/integration"
canonicalSha256: "9e09319977dc1322"
---

# Modèles d'intégration {#integration-patterns}

La couche d'intégration est celle où se cachent environ 70 % des bogues. Les modules
s'assemblent avec une véritable injection de dépendances, mais les services externes (base de données, service d'envoi d'e-mails,
prestataire de paiement, S3) sont simulés. C'est la couche offrant le
meilleur rapport signal/bruit.

## Le modèle de base {#the-base-pattern}

```typescript
import { describe, beforeEach, afterEach, it, expect } from 'vitest';
import { createTestModule, type TestModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

describe('user invite flow', () => {
  let mod: TestModule;

  beforeEach(() => {
    // `TestModuleOptions.modules` expects `IModule` instances (for example
    // `new AppModule()` or an object implementing `IModule`), not bare `@Module`
    // class constructors.
    mod = createTestModule({
      modules: [new AppModule()],
      providers: [
        [MAILER_TOKEN, { useClass: FakeMailer }],
        [PAYMENT_PROVIDER, { useClass: FakeProvider }],
      ],
    });
  });

  afterEach(async () => {
    await mod.cleanup();
  });

  it('happy path', async () => {
    const container = mod.getContainer();
    const users = container.resolve(UsersService);
    const mailer = container.resolve(MAILER_TOKEN) as FakeMailer;

    await users.invite({ email: 'a@b.c' });

    expect(mailer.sent).toMatchObject([{ to: 'a@b.c', template: 'invite' }]);
  });
});
```

Éléments :

- **`createTestModule`** assemble un conteneur d'injection de dépendances à partir de vos modules,
  de vos substitutions de fournisseurs et de vos mocks pour les tests au niveau du conteneur via `mod.getContainer()`.
  Lorsqu'un test nécessite le cycle de vie complet de `Application` (`start()` / `stop()`,
  hooks de modules, écouteurs Netron), construisez-le directement avec
  `Application.create({ modules, providers, disableGracefulShutdown: true })`
  (voir la [mise en garde concernant `TestModule.createApplication()`](./testing-package.md#createtestmoduleoptions--testmodule)).
- **`providers`** accepte des paires `[token, definition]` et remplace les
  services aux frontières externes par des simulations. `mocks` accepte des entrées
  `{ token, mock, spy? }` lorsque vous souhaitez un objet mock plutôt
  qu'une classe.
- **`getContainer().resolve(...)`** extrait n'importe quel élément, y compris les
  simulations, afin qu'un test puisse inspecter ce qui a été appelé.
- **`cleanup()`** libère le conteneur et tout ce qu'il a démarré.

L'isolation transactionnelle ne fait pas partie de cette API : mettez-la en place dans vos propres
hooks `beforeEach`/`afterEach` autour de la connexion que votre module résout, ou
attribuez à chaque worker sa propre base de données (voir ci-dessous).

## Modèles de simulation {#fake-patterns}

### Service d'e-mails simulé {#fake-mailer}

```typescript
class FakeMailer implements IMailer {
  public sent: SentMessage[] = [];

  async send(msg: SentMessage) {
    this.sent.push(msg);
  }
}
```

Enregistre simplement les appels. Vérifiez le contenu de `sent` après l'action.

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

Utilisez des minuteurs simulés pour **tout ce qui dépend du temps** : backoff,
TTL, tâches cron, anti-rebond (debounce). Les horloges réelles rendent les tests lents et instables.

### Appels HTTP externes simulés {#stubbed-external-http}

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

Utilisez `DatabaseTestingModule.forTest(...)` et `DatabaseTestingService` depuis
`@omnitron-dev/testing/titan` lorsqu'une suite nécessite un nettoyage répétable du schéma,
un remplissage initial (seeding) ou des schémas isolés par suite :

```typescript
import {
  createTestModule,
  DatabaseTestingModule,
  DATABASE_TESTING_SERVICE,
  type DatabaseTestingService,
} from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

const mod = createTestModule({
  modules: [
    DatabaseTestingModule.forTest({
      connection: { dialect: 'postgres', connection: process.env.TEST_POSTGRES_URL! },
      autoClean: true,
      preserveTables: ['migrations'],
    }),
    new AppModule(),
  ],
});

// DATABASE_TESTING_SERVICE is registered with an async factory — resolve with resolveAsync()
// (synchronous `resolve()` throws AsyncResolutionError).
const dbTesting = await mod.getContainer().resolveAsync(DATABASE_TESTING_SERVICE) as DatabaseTestingService;
await dbTesting.initialize();
```

Appelez `await dbTesting.beforeEach()` et `await dbTesting.afterEach()` dans vos
hooks de test pour nettoyer et éventuellement réinitialiser les tables entre les tests, et appelez
`await dbTesting.afterAll()` lors du démontage. Lorsqu'un test encapsule ses propres requêtes
PostgreSQL dans une transaction, `dbTesting.createSavepoint('sp1')` et
`dbTesting.rollbackToSavepoint('sp1')` annulent les modifications imbriquées sans
vider toute la base de données. `assertDatabaseHas`, `assertDatabaseMissing`
et `assertDatabaseCount` retournent `Promise<boolean>` et ne lèvent jamais d'exception d'eux-mêmes :
encapsulez-les toujours dans `expect(await dbTesting.assertDatabaseHas(...)).toBe(true)`.

**Mise en garde** : l'isolation à l'échelle de la transaction ne couvre que les requêtes sur cette même
connexion ; les tests qui s'étendent sur plusieurs connexions ne verront pas les écritures non validées
d'une transaction à l'autre. Déplacez ces tests vers des tests E2E ou attendez
`DatabaseTestingModule.createIsolatedModule()`, qui retourne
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

Vérifie l'ordre du cycle de vie, le déclenchement des hooks et la libération des ressources lors du nettoyage.

## Intégration avec la base de données {#database-integration}

### SQLite en mémoire {#in-memory-sqlite}

Utilisez `createTestDatabase` ou `withTestDatabase` depuis `@omnitron-dev/testing/titan`
avec `forceSqlite: true` lorsque vous souhaitez une base SQLite en mémoire rapide et sans dépendance :

```typescript
import { withTestDatabase, DatabaseTestingModule, createTestModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

await withTestDatabase({ dialect: 'sqlite', forceSqlite: true }, async (ctx) => {
  const mod = createTestModule({
    modules: [
      DatabaseTestingModule.forTest({ connection: ctx.connection, autoClean: true }),
      new AppModule(),
    ],
  });
  try {
    // Run assertions against ctx.connection
  } finally {
    await mod.cleanup();
  }
});
```

À utiliser lorsque :
- Les tests effectuent surtout des lectures et les fonctionnalités propres à Postgres ne sont pas
  sollicitées.
- La vitesse prime sur le réalisme.

Sans `forceSqlite: true`, `createTestDatabase({ dialect: 'postgres' })`
démarre automatiquement un conteneur Docker lorsque Docker est disponible et se rabat
sur SQLite en mémoire dans le cas contraire (passez `requireDocker: true` pour échouer plutôt que de
vous rabattre sur SQLite).

### Postgres réel {#real-postgres}

Utilisez un véritable Postgres lorsque la sécurité au niveau des lignes (RLS), les déclencheurs (triggers), les verrous consultatifs ou les requêtes jsonb
comptent, ou lorsque le schéma est spécifique à Postgres. La pile de test
partagée est accessible via les helpers d'environnement :

```typescript
import { TEST_POSTGRES_URL } from '@omnitron-dev/testing/env';

mod = createTestModule({
  modules: [new AppModule()],
  providers: [[DATABASE_URL_TOKEN, { useValue: TEST_POSTGRES_URL }]],
});
```

### Base de données de test gérée par Docker {#docker-managed-test-db}

Lorsqu'une suite a besoin de sa propre instance plutôt que de la pile partagée :

```typescript
import { DatabaseTestManager, type DockerContainer } from '@omnitron-dev/testing/docker';

let postgres: DockerContainer;

beforeAll(async () => {
  postgres = await DatabaseTestManager.createPostgresContainer({ port: 'auto' });
}, 60_000);

afterAll(async () => {
  await postgres.cleanup();
});

beforeEach(() => {
  const port = postgres.ports.get(5432);
  // Default createPostgresContainer credentials are testuser / testpass / testdb
  mod = createTestModule({
    modules: [new AppModule()],
    providers: [[DATABASE_URL_TOKEN, { useValue: `postgresql://testuser:testpass@localhost:${port}/testdb` }]],
  });
});
```

`port: 'auto'` demande un port libre au système d'exploitation et permet à plusieurs
suites de s'exécuter en parallèle : un port fixe les fait entrer en collision, et l'échec
indique un port que le test n'a jamais choisi.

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

C'est le test d'intégration à plus forte valeur ajoutée : format filaire réel,
sérialisation réelle, authentification réelle, middleware réel. Il détecte toute une
catégorie de bogues que les tests avec RPC simulé laissent passer.

## Assertions pilotées par les événements {#event-driven-assertions}

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

it('fires user.created after invite', async () => {
  const container = mod.getContainer();
  const bus = container.resolve(EVENT_BUS_TOKEN);
  const users = container.resolve(UsersService);

  const eventPromise = waitForEvents(bus, ['user.created'], 2_000);
  await users.invite({ email: 'a@b.c' });

  const [user] = await eventPromise;
  expect(user.email).toBe('a@b.c');
});
```

`waitForEvents` se résout avec une charge utile par nom d'événement, dans l'ordre
demandé. Mettez l'attente en place **avant** de déclencher l'action : c'est sans condition de concurrence.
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

Interrogez la route avec un simple `fetch` ; vérifiez le statut, les en-têtes
et le corps de la réponse.

## Budget de vitesse {#speed-budget}

Pour qu'une suite d'intégration reste rapide :

| Niveau | Budget par test |
| ---- | --------------- |
| Module nu | <50 ms |
| Avec base de données en mémoire | <100 ms |
| Avec rollback Postgres | <200 ms |
| Avec aller-retour HTTP réel | <500 ms |
| Avec amorçage Docker | exclu de la suite commune |

Si vous dépassez ces budgets, vous testez probablement trop de choses dans un seul
test : découpez le test ou déplacez-le vers les tests E2E.

## Considérations CI {#ci-considerations}

- **Parallélisme** : Vitest lance un processus distinct par fichier. Les tests au sein d'un même fichier
  partagent un processus ; les tests entre fichiers différents ne le partagent pas. Limitez au minimum
  l'état au niveau du fichier.
- **Connexions à la base de données** : limitez la taille du pool dans la configuration de test ; de nombreux
  workers parallèles combinés à un grand pool provoquent l'épuisement des connexions.
- **Réutilisation des conteneurs** : en CI, privilégiez la réutilisation des conteneurs Docker
  entre les exécutions (marquez-les avec un nom connu et ne les arrêtez pas automatiquement).
- **Mises à jour des snapshots** : conditionnez-les à un `pnpm test --update` explicite
  — ne les mettez jamais à jour automatiquement en CI.

## Bonnes pratiques {#best-practices}

- **Un test, un comportement.** Un test qui échoue doit pointer vers une
  seule modification.
- **Une véritable injection de dépendances en intégration**, pas de stubs. Les stubs d'injection de dépendances masquent les
  erreurs de câblage.
- **Un véritable cycle de vie Application**, pas de hooks simulés.
- **Substituez aux frontières** : service d'e-mails, prestataire de paiement, API
  tierces. Ne substituez pas les services internes.
- **Simulez l'horloge**, n'utilisez jamais de `sleep`.

## Anti-modèles {#anti-patterns}

- **Faire des assertions sur la sortie des journaux.** Les journaux changent ; vérifiez plutôt l'état
  observable.
- **Faire des assertions sur l'état privé.** Utilisez les API publiques pour l'introspection.
- **Coupler l'ordre des tests.** Chaque test doit fonctionner de manière autonome.
- **Partager l'application entre les tests** sans réinitialisation appropriée. Les fuites d'état
  entre les tests sont insidieuses.
- **Tests par snapshot pour des sorties non déterministes.** Horodatages,
  identifiants, empreintes — excluez-les ou nettoyez-les.

## Voir aussi {#see-also}

- [Vue d'ensemble des tests](./index.md)
- [Paquet de test](./testing-package.md) — `createTestModule` et API de test de base de données
- [Test de composants React](./react.md)
- [Tests multi-environnements](./cross-runtime.md)
- [Titan / Tests / Substitutions DI](../titan/testing/di-overrides.md)
