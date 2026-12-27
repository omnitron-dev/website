---
sidebar_position: 3
id: "fr/titan/testing/integration"
slug: "/fr/docs/titan/testing/integration"
title: "Tests d'intégration"
description: "Démarrez une véritable Application avec une infrastructure simulée."
locale: "fr"
canonicalId: "titan/testing/integration"
canonicalSha256: "8214c6829901c034"
---

# Tests d'intégration {#integration-tests}

Un test d'intégration démarre une véritable `Application` Titan avec une infrastructure simulée
de manière sélective. Il détecte les bugs de câblage, de cycle de vie et de composition de
modules que les tests unitaires purs ne peuvent pas déceler.

Les simulacres sont injectés via l'option `providers` — un tableau de
tuples `[token, providerDefinition]` que `Application.create`
enregistre après vos modules, afin qu'ils l'emportent sur les propres fournisseurs des
modules. Consultez [Surcharges DI](./di-overrides.md) pour le mécanisme complet.

## Le modèle {#the-pattern}

```typescript
import { Application } from '@omnitron-dev/titan';

describe('UsersModule (integration)', () => {
  let app: Application;
  let users: UsersService;

  beforeAll(async () => {
    app = await Application.create({
      modules:   [AppModule],
      providers: [
        [Database, { useClass: FakeDatabase }],
        [REDIS,    { useValue: fakeRedis     }],
      ],
      disableGracefulShutdown: true,
    });
    await app.start();
    users = await app.resolve(UsersService);
  });

  afterAll(async () => {
    await app.stop();
  });

  beforeEach(async () => {
    await (await app.resolve(Database)).reset();   // FakeDatabase impl
  });

  it('creates a user and finds it', async () => {
    const created = await users.create({ email: 'ada@x.com' });
    const found   = await users.findById(created.id);
    expect(found).toEqual(created);
  });
});
```

## Ce qu'apporte une véritable Application {#what-you-get-from-a-real-application}

- **Le cycle de vie** s'exécute. `onInit` et `onStart` pour chaque fournisseur.
  Détecte les bugs du type « J'ai oublié d'attendre `connect()` ».
- **Le câblage** est réel. Le conteneur résout les fournisseurs depuis vos
  modules, et non depuis votre configuration de test. Détecte les exports manquants ou mal
  typés.
- **Les décorateurs** s'appliquent. `@Cache`, `@RateLimit`, `@Auth`, `@Validate`
  s'exécutent tous. Détecte les bugs d'ordre des décorateurs.
- **Les événements** sont émis. Les abonnés reçoivent `module:initialized`,
  les événements de cycle de vie. Détecte les gestionnaires qui plantent lors de l'abonnement.

Ce que vous ignorez :

- Le transport. Les appels passent directement par le conteneur, et non par
  le réseau.
- Les backends réels (base de données, redis, API tierces). Simulez-les
  via le tableau de tuples `providers`.

## Durée de vie des fixtures {#fixture-lifetime}

Trois modèles :

### Par suite — le plus rapide {#per-suite--fastest}

```typescript
beforeAll(...);          // boot once
afterAll(...);           // shut down once
beforeEach(...);         // reset state per test
```

Convient lorsque la plupart des tests partagent la même configuration. Risque : fuite d'état
entre les tests si vous oubliez une réinitialisation dans `beforeEach`.

### Par test — le plus sûr {#per-test--safest}

```typescript
beforeEach(async () => {
  app = await Application.create(...);
  await app.start();
});

afterEach(async () => {
  await app.stop();
});
```

Plus lent (démarrage à chaque test), mais aucune fuite d'état. À utiliser lorsque les tests nécessitent
des configurations distinctes.

### Hybride {#hybrid}

```typescript
beforeAll(...);          // boot the heavy stuff (modules) once
beforeEach(...);         // reset light stuff (database, cache) per test
```

Le bon équilibre pour la plupart des suites.

## Fonctions utilitaires {#helpers}

Une configuration de test courante mérite une fonction utilitaire. L'option `providers` est typée
comme `Array<[InjectionToken<unknown>, Provider<unknown>]>`
(`CreateOptions`, `IModuleOptions.imports` dans `packages/titan/src/application/application.ts`),
de sorte qu'un démarreur par suite décompose simplement les tuples supplémentaires :

```typescript
// test/setup.ts
import { Application } from '@omnitron-dev/titan';
import type { InjectionToken, Provider } from '@omnitron-dev/titan/nexus';

export async function bootTestApp(
  extraProviders: Array<[InjectionToken<unknown>, Provider<unknown>]> = [],
) {
  const app = await Application.create({
    modules:   [AppModule],
    providers: [
      [Database, { useClass: FakeDatabase }],
      ...extraProviders,
    ],
    disableGracefulShutdown: true,
  });
  await app.start();
  return app;
}
```

Réduit le code répétitif par fichier de test :

```typescript
const app = await bootTestApp([[REDIS, { useValue: fakeRedis }]]);
```

Pour le mocking au niveau du conteneur, l'espionnage et l'enregistrement des interactions
sans démarrer tout le cycle de vie, utilisez les utilitaires de
`@omnitron-dev/testing/titan` (`createTestModule`,
`MockProvider`, `createMockProvider`) documentés dans
[Surcharges DI](./di-overrides.md).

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

  const app = await Application.create(TestModule, { disableGracefulShutdown: true });
  await app.start();

  expect(order).toEqual(['A', 'B']);

  await app.stop();
});
```

## Tester les échecs de démarrage asynchrones {#testing-async-startup-failures}

```typescript
it('aborts start when onInit throws', async () => {
  @Injectable()
  class Broken implements OnInit {
    async onInit() { throw new Error('boom'); }
  }

  @Module({ providers: [Broken] })
  class TestModule {}

  const app = await Application.create(TestModule, { disableGracefulShutdown: true });
  await expect(app.start()).rejects.toThrow('boom');

  // Failed start rolls back started modules and disposes the
  // container; the app settles in ApplicationState.Failed ('failed').
  expect(app.state).toBe('failed');
});
```

## Anti-modèles {#anti-patterns}

- **Partager une seule application entre toutes les suites.** L'isolation des tests est rompue.
  Chaque suite doit avoir la sienne ; ou n'en utilisez qu'une seule en la réinitialisant rigoureusement.
- **Oublier `disableGracefulShutdown`.** Sans cette option, chaque
  application de test installe des gestionnaires SIGTERM ; plusieurs applications de test se marchent
  alors dessus.
- **Utiliser de vrais backends.** Les tests deviennent lents et instables. Utilisez des simulacres ;
  réservez les tests sur de vrais backends à une suite distincte et moins fréquente.
- **Tester le câblage d'une seule méthode.** C'est le rôle d'un test unitaire.
  Les tests d'intégration doivent couvrir les interactions au niveau des modules.

→ Retour à la [vue d'ensemble des tests](./overview.md).
