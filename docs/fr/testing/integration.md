---
sidebar_position: 3
id: "fr/testing/integration"
slug: "/fr/docs/testing/integration"
title: "Modèles d'intégration"
description: "Une véritable Application, des frontières simulées — les recettes qui passent à l'échelle."
locale: "fr"
canonicalId: "testing/integration"
canonicalSha256: "e927caed7e9f97dc"
---

# Modèles d'intégration {#integration-patterns}

La couche d'intégration est l'endroit où se cachent environ 70 % des bogues. Les modules s'assemblent avec une véritable injection de dépendances (DI), mais les services externes (base de données, serveur de messagerie, fournisseur de paiement, S3) sont simulés. C'est la couche offrant le meilleur rapport signal/bruit.

## Le modèle de base {#the-base-pattern}

```typescript
import { describe, beforeEach, afterEach, it, expect } from 'vitest';
import { createTestModule, type TestModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

describe('user invite flow', () => {
  let mod: TestModule;

  beforeEach(() => {
    mod = createTestModule({
      modules: [AppModule],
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

- **`createTestModule`** assemble un conteneur à partir de vos modules, surcharges de fournisseurs et mocks. Appelez `createApplication()` dessus lorsqu'un test nécessite le cycle de vie complet de `Application` plutôt que le seul conteneur.
- **`providers`** accepte des paires `[token, definition]` et remplace les services aux frontières externes par des implémentations factices. `mocks` accepte des entrées `{ token, mock, spy? }` lorsque vous souhaitez un objet mock plutôt qu'une classe.
- **`getContainer().resolve(...)`** extrait n'importe quelle dépendance, y compris les implémentations factices, afin qu'un test puisse inspecter ce qui a été appelé.
- **`cleanup()`** libère le conteneur ainsi que tout ce qu'il a démarré.

L'isolation transactionnelle ne fait pas partie de cette API — organisez-la dans vos propres hooks `beforeEach`/`afterEach` autour de la connexion que votre module résout, ou attribuez à chaque worker sa propre base de données (voir ci-dessous).

## Modèles de simulation {#fake-patterns}

### Serveur de messagerie factice {#fake-mailer}

```typescript
class FakeMailer implements IMailer {
  public sent: SentMessage[] = [];

  async send(msg: SentMessage) {
    this.sent.push(msg);
  }
}
```

Enregistre simplement les appels. Effectuez vos assertions sur `sent` après l'action.

### Horloge factice {#fake-clock}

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

Utilisez des minuteurs factices pour **tout ce qui dépend du temps** — backoff, TTL, cron, debounce. Les horloges réelles rendent les tests lents et instables.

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

[`msw`](https://mswjs.io/) intercepte les requêtes au niveau de la couche réseau sans modifier le code de l'application.

## Le rollback de transaction en détail {#transaction-rollback-in-detail}

```typescript
app = await createTestApp({
  database: 'rollback',                  // implies wrapping
  modules:  [AppModule],
});
```

En coulisses :

```typescript
// Pseudo:
beforeEach: await db.exec('BEGIN');
afterEach:  await db.exec('ROLLBACK');
```

- Chaque test démarre avec un état de base de données propre.
- Aucun `TRUNCATE` entre les tests — des ordres de grandeur plus rapide.
- L'isolation des tests est réelle (la transaction ne voit que les données d'initialisation, puis ses propres écritures).

**Mise en garde** : les tests qui s'étendent sur plusieurs connexions ne verront pas les écritures des autres connexions (transactions distinctes). Déplacez-les en tests E2E.

## Test de cycle de vie {#lifecycle-test}

```typescript
it('runs onStart hooks in dependency order', async () => {
  const calls: string[] = [];

  class AModule implements OnStart {
    async onStart() { calls.push('A'); }
  }
  class BModule implements OnStart {
    async onStart() { calls.push('B'); }
  }

  const app = await createTestApp({
    modules: [
      { provide: 'A', useClass: AModule },
      { provide: 'B', useClass: BModule, dependencies: ['A'] },
    ],
  });
  await app.start();

  expect(calls).toEqual(['A', 'B']);
  await app.dispose();
});
```

Vérifie l'ordre du cycle de vie, le déclenchement des hooks et la propagation des erreurs.

## Intégration avec la base de données {#database-integration}

### SQLite en mémoire {#in-memory-sqlite}

```typescript
app = await createTestApp({
  database: 'memory',                    // sqlite :memory:
  modules:  [AppModule],
});
```

À utiliser lorsque :
- Les tests effectuent principalement des lectures et ne sollicitent pas de fonctionnalités spécifiques à Postgres.
- La rapidité prime sur le réalisme.

### Postgres réel {#real-postgres}

Utilisez une véritable instance Postgres lorsque la RLS, les déclencheurs, les verrous consultatifs ou les requêtes jsonb sont importants, ou lorsque le schéma est spécifique à Postgres. La pile de test partagée est accessible via les assistants d'environnement :

```typescript
import { TEST_POSTGRES_URL } from '@omnitron-dev/testing/env';

mod = createTestModule({
  modules: [AppModule],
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
    modules: [AppModule],
    providers: [[DATABASE_URL_TOKEN, { useValue: `postgres://test:test@localhost:${port}/test` }]],
  });
});
```

`port: 'auto'` demande un port libre au système d'exploitation et permet à plusieurs suites de s'exécuter en parallèle — un port fixe provoque des collisions, et l'échec mentionne un port que le test n'a jamais choisi.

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
    mod = createTestModule({ modules: [AppModule] });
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

C'est le test d'intégration à plus forte valeur ajoutée — format réseau réel, sérialisation réelle, authentification réelle, middleware réel. Il détecte toute une catégorie de bogues que les tests avec RPC mocké laissent passer.

## Assertions orientées événements {#event-driven-assertions}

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

`waitForEvents` se résout avec une charge utile par nom d'événement, dans l'ordre demandé. Mettez en place l'attente **avant** de déclencher l'action — sans situation de compétition. `createEventSpy(bus, 'user.created')` est l'alternative lorsque vous souhaitez inspecter tout ce qui a été émis plutôt que d'attendre la première occurrence.

## Routes personnalisées {#custom-routes}

Les routes personnalisées aux côtés du RPC nécessitent leurs propres tests :

```typescript
it('serves images via /render/image/*', async () => {
  await app.start();
  const port = app.netron.getPort('http');

  const r = await fetch(`http://localhost:${port}/render/image/bucket-1/photo.jpg?width=200`);
  expect(r.status).toBe(200);
  expect(r.headers.get('content-type')).toBe('image/webp');
});
```

Appelez la route avec un simple `fetch` ; vérifiez le statut, les en-têtes et le corps de la réponse.

## Budget de performance {#speed-budget}

Pour qu'une suite de tests d'intégration reste rapide :

| Niveau | Budget par test |
| ------ | --------------- |
| Module nu | <50 ms |
| Avec base de données en mémoire | <100 ms |
| Avec rollback Postgres | <200 ms |
| Avec aller-retour HTTP réel | <500 ms |
| Avec démarrage Docker | exclu de la suite commune |

Si vous dépassez ces seuils, vous testez probablement trop de choses en un seul test — découpez le test ou déplacez-le en E2E.

## Considérations pour la CI {#ci-considerations}

- **Parallélisme** : Vitest lance un fork par fichier. Les tests au sein d'un même fichier partagent un processus ; les tests entre fichiers différents ne le partagent pas. Limitez au minimum l'état au niveau du fichier.
- **Connexions à la base de données** : limitez la taille du pool dans la configuration de test ; de nombreux workers parallèles + un grand pool = épuisement des connexions.
- **Réutilisation des conteneurs** : en CI, privilégiez la réutilisation des conteneurs Docker d'une exécution à l'autre (marquez-les avec un nom connu et ne les arrêtez pas automatiquement).
- **Mises à jour des snapshots** : conditionnez-les à un appel explicite à `pnpm test --update` — ne mettez jamais à jour automatiquement en CI.

## Bonnes pratiques {#best-practices}

- **Un test, un comportement.** Un test qui échoue doit pointer vers une seule modification.
- **Une véritable DI en intégration**, pas de bouchons. Les bouchons d'injection de dépendances masquent les bogues de câblage.
- **Un véritable cycle de vie Application**, pas de hooks mockés.
- **Surchargez aux frontières** : serveur de messagerie, fournisseur de paiement, API tierces. Ne surchargez pas les services internes.
- **Simulez l'horloge**, ne mettez jamais le processus en pause.

## Anti-modèles {#anti-patterns}

- **Faire des assertions sur les sorties de logs.** Les logs changent ; effectuez des assertions sur l'état observable.
- **Faire des assertions sur l'état privé.** Utilisez les API publiques pour l'introspection.
- **Coupler l'ordre des tests.** Chaque test doit fonctionner de manière autonome.
- **Partager l'application entre les tests** sans réinitialisation appropriée. Les fuites d'état entre tests sont insidieuses.
- **Tests par snapshot sur des sorties non déterministes.** Horodatages, identifiants, hachages — excluez-les ou assainissez-les.

## Voir aussi {#see-also}

- [Vue d'ensemble des tests](./index.md)
- [Package de test](./testing-package.md) — API `createTestApp`
- [Tests de composants React](./react.md)
- [Tests multi-environnements d'exécution](./cross-runtime.md)
- [Titan / Tests / Surcharges DI](../titan/testing/di-overrides.md)
