---
sidebar_position: 2
id: "fr/titan/testing/di-overrides"
slug: "/fr/docs/titan/testing/di-overrides"
title: "Surcharges DI"
description: "Remplacer des fournisseurs pour les tests — fakes, stubs et implémentations en mémoire."
locale: "fr"
canonicalId: "titan/testing/di-overrides"
canonicalSha256: "55f8d9f003ac8e05"
---

# Surcharges DI {#di-overrides}

Le rôle central du conteneur facilite les tests : remplacez n'importe quel
fournisseur par une doublure de test, et chaque consommateur résout la doublure
sans aucune modification de code. Cette page sert de référence sur *comment* substituer un
fournisseur dans un test Titan — au niveau du conteneur, au niveau de
`Application.create`, et avec les assistants
`@omnitron-dev/testing/titan`.

## Fonctionnement de la surcharge {#how-overriding-works}

Un conteneur Nexus indexe les enregistrements par jeton, et **le dernier
enregistrement pour un jeton l'emporte**. Surcharger consiste donc simplement
à réenregistrer un jeton avec une définition de fournisseur différente après la
mise en place de l'original.

Une définition de fournisseur suit la forme Nexus standard (l'une des propriétés `useClass`,
`useValue`, `useFactory`, `useToken`, ou un constructeur nu — voir
`Provider` dans `Provider` dans `packages/titan/src/nexus/types.ts`) :

```typescript
import { Container } from '@omnitron-dev/titan/nexus';

const container = new Container();

container.register(DATABASE, { useClass: FakeDatabase });
container.register(USERS_SERVICE, { useClass: UsersService });
// UsersService resolves with FakeDatabase as its `database` dep.
```

Pour forcer un réenregistrement par-dessus un enregistrement existant, passez
`{ override: true }` :

```typescript
container.register(DATABASE, { useClass: RealDatabase });
container.register(DATABASE, { useClass: FakeDatabase }, { override: true });
// resolve(DATABASE) → FakeDatabase
```

`Application` expose la même interface via `app.register(token,
provider, { override: true })`.

## Surcharger via `Application.create` {#overriding-through-applicationcreate}

Lorsque vous démarrez une application complète pour un test d'intégration, passez
l'option `providers` — un tableau de **tuples** `[token, providerDefinition]` :

```typescript
import { Application } from '@omnitron-dev/titan';

const app = await Application.create({
  modules:   [AppModule],
  providers: [
    [Database, { useClass: FakeDatabase }],
    [REDIS,    { useValue: fakeRedis     }],
  ],
  disableGracefulShutdown: true,
});
```

La forme de `providers` est définie par `CreateOptions` dans
`IModuleOptions.imports` dans `packages/titan/src/application/application.ts` :

```typescript
providers?: Array<[InjectionToken<unknown>, Provider<unknown>]>;
```

`create()` les enregistre dans le conteneur **après** le câblage des modules
(`Application.create`–288 — les modules aux lignes 269–274,
`providers` immédiatement après), de sorte que la définition de chaque tuple l'emporte sur
ce que le module a déclaré pour le même jeton. Il n'existe pas
d'option `overrides` — `providers` constitue le mécanisme de surcharge.

La définition de fournisseur de chaque tuple utilise la forme Nexus standard :

```typescript
providers: [
  [Database, { useClass: FakeDatabase }],          // construct a fake
  [Clock,    { useValue: { now: () => 0 } }],       // pin a value
  [Cache,    { useFactory: () => new MapCache() }], // build per resolution
]
```

Une fois tous les modules et fournisseurs enregistrés, `create()` appelle
`container.eagerlyInitialize()` (`Application.create`), afin que les fournisseurs
singletons — y compris vos fakes — soient construits avant que `create()`
ne soit résolue.

## Fake vs mock vs stub {#fake-vs-mock-vs-stub}

Trois approches, toutes valides :

- **Fake** — une implémentation fonctionnelle reposant sur un stockage plus simple
  (base de données en mémoire, cache en mémoire). Idéal pour les tests d'intégration
  du câblage.
- **Mock** — une doublure programmable qui enregistre les appels et retourne des
  réponses configurées (`vi.fn()`). Idéal pour les tests unitaires de la logique
  métier.
- **Stub** — une réponse codée en dur, sans programmation.

## Un fake canonique {#a-canonical-fake}

```typescript
import type { Database, User, NewUser } from './types.js';

export class FakeDatabase implements Database {
  private readonly users = new Map<string, User>();

  async findUser(id: string): Promise<User | null> {
    return this.users.get(id) ?? null;
  }

  async createUser(input: NewUser): Promise<User> {
    const user = { id: crypto.randomUUID(), ...input };
    this.users.set(user.id, user);
    return user;
  }

  async deleteUser(id: string): Promise<void> {
    this.users.delete(id);
  }

  /** Test affordance: wipe between tests. */
  reset(): void {
    this.users.clear();
  }
}
```

Câblez-le via `providers`, puis réinitialisez-le dans `beforeEach` :

```typescript
const app = await Application.create({
  modules:   [AppModule],
  providers: [[Database, { useClass: FakeDatabase }]],
  disableGracefulShutdown: true,
});
await app.start();

beforeEach(() => {
  (app.resolve(Database) as FakeDatabase).reset();
});
```

Le même fake fonctionne à chaque niveau de test — unitaire, intégration et e2e.

## Les assistants `@omnitron-dev/testing/titan` {#the-omnitron-devtestingtitan-helpers}

Le paquet de test fournit des assistants de test au niveau du conteneur sous le
sous-chemin **`@omnitron-dev/testing/titan`** (l'entrée `"./titan"` dans la
table `exports` du paquet). Ils ne sont **pas** exportés depuis la
racine du paquet — importez toujours depuis le sous-chemin :

```typescript
import {
  createTestModule,
  MockProvider,
  createMockProvider,
} from '@omnitron-dev/testing/titan';
```

Ceux-ci enveloppent un `TestContainer` (une sous-classe de `Container`), et non une
`Application` démarrée. Utilisez-les lorsque vous souhaitez effectuer du mocking fin,
de l'espionnage et de l'enregistrement d'interactions sans mettre en place tout le cycle de vie.

### `createTestModule` / `TestModule` {#createtestmodule--testmodule}

`createTestModule(options)` retourne un `TestModule`
(`createTestModule` dans `packages/testing/src/titan/test-module.ts`). Ses options
(`TestModuleOptions`, même fichier lignes 11–21) :

```typescript
interface TestModuleOptions {
  modules?:   IModule[];
  providers?: Array<[InjectionToken<any>, ProviderDefinition<any>]>;
  mocks?:     Array<{ token: InjectionToken<any>; mock: any; spy?: boolean }>;
  config?:    Partial<IApplicationConfig>;
  autoMock?:  boolean;
}
```

`mocks` constitue ici le canal de surcharge — chaque entrée enregistre
`{ useValue: mock }` pour son jeton (avec encapsulation optionnelle par espion).
`TestModule` expose également une API fluide :

```typescript
import { createTestModule } from '@omnitron-dev/testing/titan';

const harness = createTestModule({
  providers: [[USERS_SERVICE, { useClass: UsersService }]],
  mocks:     [{ token: DATABASE, mock: new FakeDatabase() }],
});

// Fluent overrides (each returns `this`):
harness
  .override(CLOCK).useValue({ now: () => 0 })
  .mock(MAILER, { send: vi.fn() }, /* spy */ true)
  .stub(FEATURE_FLAGS, { isEnabled: true });

const users = harness.get(USERS_SERVICE);  // resolves from the test container
```

Référence des méthodes (`TestModuleBuilder.mock`–159) :

| Méthode | Effet |
| ------- | ----- |
| `mock(token, mock, spy?)` | Enregistre `mock` comme valeur du jeton ; enveloppe éventuellement ses méthodes dans des espions. |
| `stub(token, partial)` | Enregistre une implémentation partielle. |
| `override(token)` | Retourne `{ useValue, useClass, useFactory }` — choisissez-en un. |
| `spy(token, method)` | Espionne une méthode de l'instance déjà enregistrée. |
| `get(token)` | Résout depuis le conteneur de test. |
| `resetMocks()` / `clearMocks()` / `restore()` | Contrôle du cycle de vie des mocks. |
| `cleanup()` | Arrête l'application (si `createApplication()` a été appelée) et restaure le conteneur. |

> `TestModule.createApplication()` construit une `Application` et
> attache le conteneur de test, mais **n'appelle pas `start()`** — elle
> sert aux tests de résolution de conteneur, pas aux tests de cycle de vie. Pour exercer
> le véritable cycle de vie (`onStart`, ordre des modules, hooks), démarrez avec
> `Application.create({ ..., providers: [...] })` et appelez
> `app.start()` vous-même (voir [Intégration](./integration.md)).

### `MockProvider` et `createMockProvider` {#mockprovider-and-createmockprovider}

Deux assistants distincts (`packages/testing/src/titan/nexus/mock-provider.ts`) :

**`MockProvider`** (lignes 112–126) — enveloppe un objet simple afin que chaque
fonction devienne un `vi.fn()`. Passez directement l'instance à un
fournisseur `useValue` :

```typescript
import { MockProvider } from '@omnitron-dev/testing/titan';

const mailer = new MockProvider({
  send:  async () => ({ id: 'msg_1' }),
  flush: () => {},
});

const app = await Application.create({
  modules:   [AppModule],
  providers: [[MAILER, { useValue: mailer }]],
  disableGracefulShutdown: true,
});

// `mailer.send` is a vi.fn — assert on it directly:
expect(mailer.send).toHaveBeenCalledWith(expect.objectContaining({ to: 'ada@x.com' }));
```

**`createMockProvider(config)`** (lignes 95–97) — construit un
`MockProviderDI` à partir d'un objet de configuration
(`MockProviderConfig`, lignes 9–15 : `{ token, value?, factory?,
spy?, autoMock? }`). Appelez `.getProvider()` pour obtenir la définition du fournisseur
Nexus :

```typescript
import { createMockProvider } from '@omnitron-dev/testing/titan';

const dbMock = createMockProvider({
  token: DATABASE,
  value: new FakeDatabase(),
});

const app = await Application.create({
  modules:   [AppModule],
  providers: [[DATABASE, dbMock.getProvider()]],  // → { useValue: ... }
  disableGracefulShutdown: true,
});
```

Avec `autoMock: true` (et sans `value`/`factory`), le fournisseur est un
proxy qui retourne paresseusement un `vi.fn()` pour chaque propriété accédée —
pratique pour une dépendance que vous devez satisfaire sans jamais l'appeler.

## Surcharges au niveau du module {#module-level-overrides}

Parfois, vous souhaitez surcharger un *module* entier, et non un seul
fournisseur. Définissez une variante de test et importez-la à la place de la véritable :

```typescript
@Module({
  providers: [{ provide: Database, useClass: FakeDatabase }],
  exports:   [Database],
})
class FakeDatabaseModule {}

@Module({
  imports: [
    FakeDatabaseModule,   // instead of DatabaseModule
    UsersModule,
    OrdersModule,
  ],
})
class TestAppModule {}

const app = await Application.create(TestAppModule, {
  disableGracefulShutdown: true,
});
```

Utile pour remplacer une infrastructure (base de données, redis, stockage de fichiers) par des
implémentations adaptées aux tests dans de nombreux tests. Notez que cela utilise la
forme du décorateur de module `{ provide, useClass }`, distincte de la
forme en tuple `create({ providers: [[token, def]] })`.

## Espionner sans remplacer {#spying-without-replacing}

Parfois, vous souhaitez observer les appels sans modifier le comportement :

```typescript
import { vi } from 'vitest';

const real = app.resolve(LoggerService);
const spy  = vi.spyOn(real, 'info');

// run code that should log
expect(spy).toHaveBeenCalledWith('ready', expect.objectContaining({ port: 3000 }));
```

L'espion enveloppe l'implémentation ; il ne la remplace pas. L'assistant
`TestModule.spy(token, method)` fait de même sur le conteneur de test.

## Le modèle « deux réels, un fake » {#the-two-real-one-fake-pattern}

Une configuration d'intégration courante — vrai logger, vraie configuration, fausse base de données,
vrais services :

```typescript
const app = await Application.create({
  modules:   [LoggerModule, ConfigModule.forRoot({ /* ... */ }), UsersModule],
  providers: [[Database, { useClass: FakeDatabase }]],
  disableGracefulShutdown: true,
});
```

Détecte les erreurs de câblage sans le coût d'une véritable base de données.

## Anti-patterns {#anti-patterns}

- **Trop surcharger.** Un test où chaque fournisseur est mocké
  teste le test, pas le code. Ne surchargez que ce que vous devez
  contrôler.
- **Fakes partagés mutables entre les tests.** Deux tests qui partagent une même instance de
  `FakeDatabase` voient les données l'un de l'autre. Utilisez un nouveau fake par test, ou
  appelez `reset()` dans `beforeEach`.
- **Tester le framework.** « Le conteneur résout-il les fournisseurs ? »
  relève du framework. Testez votre code ; faites confiance au framework.
