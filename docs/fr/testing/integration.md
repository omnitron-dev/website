---
sidebar_position: 3
id: "fr/testing/integration"
slug: "/fr/docs/testing/integration"
title: "Modèles d'intégration"
description: "Une véritable Application, des frontières simulées : les recettes qui passent à l'échelle."
locale: "fr"
canonicalId: "testing/integration"
canonicalSha256: "1abefa63101bb562"
---

# Modèles d'intégration {#integration-patterns}

La couche d'intégration est l'endroit où se cachent environ 70 % des bogues. Les modules
s'assemblent avec une véritable injection de dépendances (DI), mais les services externes (base de données, service d'envoi d'e-mails,
fournisseur de paiement, S3) sont simulés. C'est la couche offrant le meilleur
rapport signal sur bruit.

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

Éléments clés :

- **`createTestModule`** assemble un conteneur à partir de vos modules,
  de vos surcharges de fournisseurs et de vos mocks. Appelez `createApplication()` dessus lorsqu'un
  test a besoin du cycle de vie complet de `Application` plutôt que du simple
  conteneur.
- **`providers`** accepte des paires `[token, definition]` et remplace
  les services aux frontières externes par des implémentations factices. `mocks` accepte
  des entrées `{ token, mock, spy? }` lorsque vous souhaitez un objet mock plutôt
  qu'une classe.
- **`getContainer().resolve(...)`** extrait n'importe quel élément, y compris les
  factices, afin qu'un test puisse inspecter ce qui a été appelé.
- **`cleanup()`** libère le conteneur et tout ce qu'il a démarré.

L'isolation transactionnelle ne fait pas partie de cette API : organisez-la dans vos propres
hooks `beforeEach`/`afterEach` autour de la connexion résolue par votre module, ou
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

Enregistre simplement les appels. Vérifiez les assertions sur `sent` après l'action.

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

Utilisez de faux minuteurs pour **tout ce qui dépend du temps** : backoff,
TTL, cron, debounce. Les horloges réelles rendent les tests lents et instables.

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
`@omnitron-dev/testing/titan` lorsqu'une suite nécessite un nettoyage de schéma reproductible,
un amorçage de données (seeding) ou des schémas isolés par suite :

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
hooks de test pour nettoyer et éventuellement réamorcer les tables entre les tests, et appelez
`await dbTesting.afterAll()` lors du démontage. Lorsqu'un test encapsule ses propres requêtes
PostgreSQL dans une transaction, `dbTesting.createSavepoint('sp1')` et
`dbTesting.rollbackToSavepoint('sp1')` annulent les modifications imbriquées sans
vider toute la base de données, tandis que `assertDatabaseHas`,
`assertDatabaseMissing` et `assertDatabaseCount` vérifient directement les lignes stockées.

**Avertissement** : l'isolation au niveau de la transaction ne couvre que les requêtes sur cette même
connexion ; les tests qui s'étendent sur plusieurs connexions ne verront pas les écritures non validées
d'une transaction à l'autre. Déplacez ces tests vers des tests E2E ou utilisez `DatabaseTestingModule.createIsolatedModule()`.

## Test du cycle de vie {#lifecycle-test}

```typescript
import { createTestModule } from '@omnitron-dev/testing/titan';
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

  const mod = createTestModule({ modules: [new AModule(), new BModule()] });
  const app = await mod.createApplication();
  await app.start();

  expect(calls).toEqual(['A', 'B']);
  await mod.cleanup();
});
```

Vérifie l'ordre du cycle de vie, le déclenchement des hooks et la libération des ressources lors du nettoyage.

## Intégration avec la base de données {#database-integration}

### SQLite en mémoire {#in-memory-sqlite}

Utilisez `createTestDatabase` ou `withTestDatabase` depuis `@omnitron-dev/testing/titan`
avec `forceSqlite: true` lorsque vous souhaitez un SQLite en mémoire rapide et sans dépendance :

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
- Les tests effectuent principalement des lectures et les fonctionnalités spécifiques à Postgres ne sont pas
  sollicitées.
- La vitesse prime sur le réalisme.

Sans `forceSqlite: true`, `createTestDatabase({ dialect: 'postgres' })`
démarre automatiquement un conteneur Docker lorsque Docker est disponible et bascule
sur SQLite en mémoire dans le cas contraire (passez `requireDocker: true` pour échouer au lieu de
basculer).

### Postgres réel {#real-postgres}

Utilisez un véritable Postgres lorsque les politiques RLS, les déclencheurs (triggers), les verrous consultatifs (advisory locks) ou les requêtes jsonb
sont importants, ou lorsque le schéma est spécifique à Postgres. La pile de test partagée
est accessible via les utilitaires d'environnement :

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
  mod = createTestModule({
    modules: [new AppModule()],
    providers: [[DATABASE_URL_TOKEN, { useValue: `postgres://test:test@localhost:${port}/test` }]],
  });
});
```

`port: 'auto'` demande au système d'exploitation un port libre et permet ainsi à plusieurs
suites de s'exécuter en parallèle — un port fixe provoque des collisions, et
l'échec mentionne un port que le test n'a jamais choisi.

## Tests d'intégration Netron {#netron-integration-tests}

```typescript
import { createTestModule } from '@omnitron-dev/testing/titan';
import { NetronClient } from '@omnitron-dev/netron-browser';
import type { Application } from '@omnitron-dev/titan';

describe('end-to-end users service', () => {
  let mod: TestModule;
  let app: Application;
  let client: NetronClient;

  beforeEach(async () => {
    mod = createTestModule({ modules: [new AppModule()] });
    app = await mod.createApplication();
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
    await mod.cleanup();
  });

  it('returns a user over the wire', async () => {
    const users = await client.service<UsersService>('users');
    const u     = await users.findById('u_42');
    expect(u.email).toBe('a@b.c');
  });
});
```

Il s'agit du test d'intégration à plus forte valeur ajoutée : format réseau réel,
sérialisation réelle, authentification réelle, middleware réel. Il détecte une
vaste catégorie de bogues que les tests avec RPC mockés laissent passer.

## Assertions basées sur les événements {#event-driven-assertions}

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
demandé. Mettez en place l'attente **avant** de déclencher l'action pour éviter toute situation de compétition.
`createEventSpy(bus, 'user.created')` est l'alternative lorsque vous souhaitez
inspecter tout ce qui a été émis plutôt que d'attendre le premier événement.

## Routes personnalisées {#custom-routes}

Les routes personnalisées situées aux côtés des RPC nécessitent leurs propres tests :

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

## Budget de performance {#speed-budget}

Pour qu'une suite de tests d'intégration reste rapide :

| Niveau | Budget par test |
| ------ | --------------- |
| Module nu | <50 ms |
| Avec base de données en mémoire | <100 ms |
| Avec rollback Postgres | <200 ms |
| Avec aller-retour HTTP réel | <500 ms |
| Avec amorçage Docker | exclu de la suite commune |

Si vous dépassez ces seuils, vous testez probablement trop de choses en
une seule fois : scindez le test ou déplacez-le vers les tests E2E.

## Considérations pour l'intégration continue (CI) {#ci-considerations}

- **Parallélisme** : Vitest lance des processus distincts par fichier. Les tests au sein d'un même fichier
  partagent un processus ; les tests entre fichiers différents n'en partagent pas. Gardez un état
  minimal au niveau du fichier.
- **Connexions à la base de données** : limitez la taille du pool dans la configuration de test ; de nombreux
  workers parallèles associés à un grand pool entraînent un épuisement des connexions.
- **Réutilisation des conteneurs** : en CI, privilégiez la réutilisation des conteneurs Docker
  entre les exécutions (marquez-les avec un nom connu et ne les arrêtez pas automatiquement).
- **Mises à jour des snapshots** : réservez-les explicitement à `pnpm test --update`
  — ne les mettez jamais à jour automatiquement en CI.

## Bonnes pratiques {#best-practices}

- **Un test, un comportement.** Un test qui échoue doit pointer vers une
  unique modification.
- **Une véritable DI en intégration**, pas de bouchons. Les bouchons de DI masquent les bogues
  de câblage.
- **Un véritable cycle de vie `Application`**, pas de hooks mockés.
- **Surchargez aux frontières** : service d'envoi d'e-mails, fournisseur de paiement, API
  tierces. Ne surchargez pas les services internes.
- **Simulez l'horloge**, n'utilisez jamais de pause (`sleep`).

## Anti-modèles {#anti-patterns}

- **Faire des assertions sur les journaux de logs.** Les logs changent ; vérifiez plutôt l'état
  observable.
- **Faire des assertions sur l'état privé.** Utilisez les API publiques pour l'introspection.
- **Coupler l'ordre des tests.** Chaque test doit fonctionner de manière autonome.
- **Partager l'application entre les tests** sans réinitialisation appropriée. Les fuites d'état
  entre les tests sont insidieuses.
- **Tests par snapshots sur des sorties non déterministes.** Horodatages,
  identifiants, hachages : excluez-les ou assainissez-les.

## Voir aussi {#see-also}

- [Vue d'ensemble des tests](./index.md)
- [Paquet de test](./testing-package.md) — `createTestModule` et l'API de test de base de données
- [Tests de composants React](./react.md)
- [Tests multi-runtimes](./cross-runtime.md)
- [Titan / Tests / Surcharges de DI](../titan/testing/di-overrides.md)
