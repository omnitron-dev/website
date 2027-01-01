---
sidebar_position: 3
id: "fr/titan/testing/integration"
slug: "/fr/docs/titan/testing/integration"
title: "Tests d'intégration"
description: "Démarrez une véritable Application avec une infrastructure simulée."
locale: "fr"
canonicalId: "titan/testing/integration"
canonicalSha256: "564355d2937bd5e6"
---

# Tests d'intégration {#integration-tests}

Un test d'intégration démarre une véritable `Application` Titan avec une
infrastructure sélectivement simulée. Il détecte les bogues de câblage, de cycle
de vie et de composition de modules que les tests unitaires purs ne peuvent pas
repérer.

Remplacez les fournisseurs d'infrastructure avant `app.start()` à l'aide de
`new Application(...)` + `app.registerModule(AppModule)` +
`app.register(token, def, { override: true })` (ou remplacez le module
d'infrastructure dans un `TestAppModule`). Notez que
`Application.create({ providers })` enregistre des fournisseurs racines
supplémentaires **sans** `{ override: true }` et lève une erreur
`DuplicateRegistrationError` si un module a déjà enregistré ce jeton.
Consultez [Surcharges DI](./di-overrides.md) pour le mécanisme complet.

## Le modèle {#the-pattern}

```typescript
import { Application } from '@omnitron-dev/titan';

describe('UsersModule (integration)', () => {
  let app: Application;
  let users: UsersService;

  beforeAll(async () => {
    app = new Application({
      processHandlers:         false,
      disableGracefulShutdown: true,
    });
    await app.registerModule(AppModule);
    app.register(Database, { useClass: FakeDatabase }, { override: true });
    app.register(REDIS,    { useValue: fakeRedis },     { override: true });
    await app.start();
    users = app.resolve(UsersService);
  });

  afterAll(async () => {
    await app.stop();
  });

  beforeEach(async () => {
    await (app.resolve(Database) as FakeDatabase).reset();   // FakeDatabase impl
  });

  it('creates a user and finds it', async () => {
    const created = await users.create({ email: 'ada@x.com' });
    const found   = await users.findById(created.id);
    expect(found).toEqual(created);
  });
});
```

## Ce qu'apporte une véritable Application {#what-you-get-from-a-real-application}

- **Le cycle de vie** s'exécute : `onInit` / `onDestroy` des fournisseurs et
  `onStart` / `onStop` de `@Module`. Détecte les bogues du type « j'ai oublié
  d'appeler `await connect()` ».
- **Le câblage** est réel. Le conteneur résout les fournisseurs à partir de
  vos modules, et non de votre configuration de test. Détecte les exports
  manquants ou mal typés.
- **Les décorateurs** s'appliquent : les intercepteurs enveloppants (`@Retry`,
  `@Timeout`, `@Memoize`) et les métadonnées DI sont actifs (notez que les
  vérifications `@Auth` et `@Contract` de la couche RPC s'exécutent sur les
  appels réseau Netron, et que `@RateLimit`/`@Cache` de
  `@omnitron-dev/titan/decorators` sont uniquement des métadonnées).
- **Les événements** sont émis. Les abonnés reçoivent `module:registered`,
  `module:started`, `module:stopped`, ainsi que les événements de cycle de vie.
  Détecte les gestionnaires qui plantent lors de l'abonnement.

Ce que vous ignorez :

- Le transport. Les appels passent directement par le conteneur, et non sur le
  réseau.
- Les backends réels (base de données, redis, API tierces). Remplacez-les par
  des simulations via `app.register(..., { override: true })` ou un module de
  test.

## Durée de vie des fixtures {#fixture-lifetime}

Trois approches :

### Par suite — la plus rapide {#per-suite--fastest}

```typescript
beforeAll(...);          // boot once
afterAll(...);           // shut down once
beforeEach(...);         // reset state per test
```

Utile lorsque la plupart des tests partagent la même configuration. Risque :
fuites d'état entre les tests si vous oubliez une réinitialisation dans
`beforeEach`.

### Par test — la plus sûre {#per-test--safest}

```typescript
beforeEach(async () => {
  app = await Application.create(...);
  await app.start();
});

afterEach(async () => {
  await app.stop();
});
```

Plus lente (démarrage à chaque test), mais aucune fuite d'état. À utiliser
lorsque les tests nécessitent des configurations distinctes.

### Hybride {#hybrid}

```typescript
beforeAll(...);          // boot the heavy stuff (modules) once
beforeEach(...);         // reset light stuff (database, cache) per test
```

Le juste équilibre pour la plupart des suites.

## Fonctions utilitaires {#helpers}

Une configuration de test courante mérite une fonction utilitaire qui
enregistre `AppModule` et applique les surcharges avec `{ override: true }`
avant `start()` :

```typescript
// test/setup.ts
import { Application } from '@omnitron-dev/titan';
import type { InjectionToken, Provider } from '@omnitron-dev/titan/nexus';

export async function bootTestApp(
  overrides: Array<[InjectionToken<unknown>, Provider<unknown>]> = [],
) {
  const app = new Application({
    processHandlers:         false,
    disableGracefulShutdown: true,
  });
  await app.registerModule(AppModule);
  app.register(Database, { useClass: FakeDatabase }, { override: true });
  for (const [token, provider] of overrides) {
    app.container.register(token, provider, { override: true });
  }
  await app.start();
  return app;
}
```

Réduit le code répétitif dans chaque fichier de test :

```typescript
const app = await bootTestApp([[REDIS, { useValue: fakeRedis }]]);
```

Pour le mocking, l'espionnage et l'enregistrement des interactions au niveau du
conteneur sans démarrer l'ensemble du cycle de vie, utilisez les utilitaires de
`@omnitron-dev/testing/titan` (`createTestModule`, `MockProvider`,
`createMockProvider`) documentés dans [Surcharges DI](./di-overrides.md).

## Tester les hooks de cycle de vie {#testing-lifecycle-hooks}

```typescript
it('calls onInit in dependency order', async () => {
  const order: string[] = [];

  @Injectable()
  class A implements OnInit {
    async onInit() { order.push('A'); }
  }
  @Injectable()
  class B implements OnInit {
    constructor(private a: A) {}
    async onInit() { order.push('B'); }
  }

  @Module({ providers: [A, B] })
  class TestModule {}

  const app = await Application.create(TestModule, {
    processHandlers:         false,
    disableGracefulShutdown: true,
  });
  await app.start();

  expect(order).toEqual(['A', 'B']);

  await app.stop();
});
```

## Tester les échecs de démarrage asynchrones {#testing-async-startup-failures}

Comme `Application.create()` exécute `container.eagerlyInitialize()`, une
méthode `onInit()` d'un fournisseur eager qui lève une exception rejette
`Application.create()` lui-même. Une méthode `onStart()` de `@Module` qui lève
une exception rejette `app.start()` et laisse `app.state === 'failed'` :

```typescript
it('rejects Application.create when eager onInit throws', async () => {
  @Injectable()
  class Broken implements OnInit {
    async onInit() { throw new Error('boom'); }
  }

  @Module({ providers: [Broken] })
  class TestModule {}

  await expect(
    Application.create(TestModule, {
      processHandlers:         false,
      disableGracefulShutdown: true,
    }),
  ).rejects.toThrow('boom');
});

it('aborts start and sets failed state when module onStart throws', async () => {
  @Module({})
  class BrokenStartModule {
    async onStart() { throw new Error('start boom'); }
  }

  const app = await Application.create(BrokenStartModule, {
    processHandlers:         false,
    disableGracefulShutdown: true,
  });
  await expect(app.start()).rejects.toThrow('start boom');

  // Failed start rolls back started modules and disposes the
  // container; the app settles in ApplicationState.Failed ('failed').
  expect(app.state).toBe('failed');
});
```

## Anti-modèles {#anti-patterns}

- **Partager une seule application entre toutes les suites.** L'isolation des
  tests est rompue. Chaque suite doit disposer de la sienne ; ou utilisez-en une
  seule en la réinitialisant rigoureusement.
- **Oublier `processHandlers: false`.** Sans `processHandlers: false`, chaque
  application de test attache des gestionnaires `SIGTERM`/`SIGINT`/`SIGHUP` et
  d'erreurs fatales sur `process`, ce qui fait que plusieurs applications de
  test se marchent dessus. (Combinez avec `disableGracefulShutdown: true`
  lorsque vous souhaitez également ignorer les tâches d'arrêt par défaut.)
- **Utiliser de vrais backends.** Les tests deviennent lents et instables.
  Utilisez des simulations ; réservez les tests sur de vrais backends à une
  suite distincte exécutée moins fréquemment.
- **Tester le câblage d'une seule méthode.** C'est le rôle d'un test unitaire.
  Les tests d'intégration doivent couvrir les interactions au niveau des
  modules.

→ Retour à [Aperçu des tests](./overview.md).
