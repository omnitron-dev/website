---
sidebar_position: 2
id: "fr/titan/testing/di-overrides"
slug: "/fr/docs/titan/testing/di-overrides"
title: "Surcharges DI"
description: "Remplacer des fournisseurs pour les tests — fakes, stubs, implémentations en mémoire."
locale: "fr"
canonicalId: "titan/testing/di-overrides"
canonicalSha256: "f91425284d55d6e2"
---

# Surcharges DI {#di-overrides}

Le rôle central du conteneur facilite les tests : remplacez n'importe quel
fournisseur par une doublure de test, et chaque consommateur résout la doublure
sans modifier le code. Cette page sert de référence sur la *manière* de remplacer un
fournisseur dans un test Titan — au niveau du conteneur, au niveau de
`Application.create`, ainsi qu'avec les utilitaires de `@omnitron-dev/testing/titan`.

## Fonctionnement de la surcharge {#how-overriding-works}

Un conteneur Nexus indexe les enregistrements par jeton et **rejette par défaut
les enregistrements en double** (`DuplicateRegistrationError`), sauf si vous passez
`{ override: true }`. Une surcharge nécessite donc soit d'effectuer l'enregistrement avec
`{ override: true }` avant que le singleton dépendant ne soit résolu, soit de remplacer
le module qui enregistre le jeton.

Une définition de fournisseur suit la forme standard de Nexus (l'une des formes `useClass`,
`useValue`, `useFactory`, `useToken`, ou un constructeur nu — voir
`Provider` dans `packages/titan/src/nexus/types.ts`) :

```typescript
import { Container } from '@omnitron-dev/titan/nexus';

const container = new Container();

container.register(DATABASE, { useClass: FakeDatabase });
container.register(USERS_SERVICE, { useClass: UsersService });
// UsersService resolves with FakeDatabase as its `database` dep.
```

Pour remplacer un enregistrement existant sur un conteneur ou une `Application`, passez
`{ override: true }` :

```typescript
container.register(DATABASE, { useClass: RealDatabase });
container.register(DATABASE, { useClass: FakeDatabase }, { override: true });
// resolve(DATABASE) → FakeDatabase
```

`Application` expose la même surface via `app.register(token,
provider, { override: true })`.

## Surcharger sur `Application` vs `Application.create({ providers })` {#overriding-through-applicationcreate}

:::caution{title="`Application.create({ providers })` ajoute des fournisseurs — il ne surcharge PAS les jetons de module"}
`Application.create({ modules: [AppModule], providers: [...] })` enregistre chaque
tuple `[token, providerDefinition]` **sans `{ override: true }`**
(`packages/titan/src/application/application.ts`). Si `AppModule` (ou tout
module importé) a déjà enregistré `Database`, passer
`providers: [[Database, { useClass: FakeDatabase }]]` lève une erreur
`DuplicateRegistrationError`.
:::

Pour surcharger dans un test d'intégration un fournisseur qu'un module enregistre déjà,
utilisez l'un de ces trois modèles :

1. **`app.container.register(..., { override: true })` avant le démarrage** sur `new Application(...)` (utilisez `app.container` lorsque vous enregistrez directement des jetons de classe, car `Application.register` / `Application.resolve` exigent un `Token<T>`) :

```typescript
import { Application } from '@omnitron-dev/titan';

const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.container.register(Database, { useClass: FakeDatabase }, { override: true });
app.container.register(REDIS,    { useValue: fakeRedis },     { override: true });
await app.start();
```

2. **Remplacement de test au niveau du module** (`FakeDatabaseModule` importé par `TestAppModule`
   à la place de `DatabaseModule`, passé à `Application.create(TestAppModule, ...)`
   — voir [Surcharges au niveau du module](#module-level-overrides) ci-dessous).
3. **`createTestModule(...)`** depuis `@omnitron-dev/testing/titan` (pour des tests au niveau
   du conteneur avec `.override(token).useClass(...)` / `.mock(...)` — voir ci-dessous).

Utilisez `Application.create({ modules: [UsersModule], providers: [[token, def]] })`
lorsque vous fournissez des dépendances de niveau racine **non enregistrées** (des jetons que `UsersModule`
attend mais n'enregistre pas lui-même) :

```typescript
// CreateOptions.providers shape:
// providers?: Array<[InjectionToken<unknown>, Provider<unknown>]>;
const app = await Application.create({
  modules: [UsersModule], // expects Database, Clock, Cache — does not register them
  providers: [
    [Database, { useClass: FakeDatabase }],          // construct a fake
    [Clock,    { useValue: { now: () => 0 } }],       // pin a value
    [Cache,    { useFactory: () => new MapCache() }], // build per resolution
  ],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

Une fois tous les modules et fournisseurs enregistrés, `Application.create()` appelle
`container.eagerlyInitialize()`, de sorte que les fournisseurs singletons — y compris vos fakes
— sont construits avant la résolution de `create()`.

## Fake vs mock vs stub {#fake-vs-mock-vs-stub}

Trois approches, toutes valides :

- **Fake** — une implémentation fonctionnelle reposant sur un stockage plus simple
  (base de données en mémoire, cache en mémoire). Idéal pour les tests d'intégration
  du câblage.
- **Mock** — une doublure programmable qui enregistre les appels et retourne
  des réponses configurées (`vi.fn()`). Idéal pour les tests unitaires de la logique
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

Câblez-le avec `{ override: true }` avant `start()`, puis réinitialisez-le dans `beforeEach` :

```typescript
const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.container.register(Database, { useClass: FakeDatabase }, { override: true });
await app.start();

beforeEach(() => {
  (app.container.resolve(Database) as FakeDatabase).reset();
});
```

Le même fake fonctionne à tous les niveaux de test — unitaire, intégration, e2e.

## Les utilitaires `@omnitron-dev/testing/titan` {#the-omnitron-devtestingtitan-helpers}

Le package de test fournit des utilitaires de test au niveau du conteneur sous le
sous-chemin **`@omnitron-dev/testing/titan`** (l'entrée `"./titan"` dans la
table `exports` du package). Ils ne sont **pas** exportés depuis
la racine du package — importez toujours depuis ce sous-chemin :

```typescript
import {
  createTestModule,
  MockProvider,
  createMockProvider,
} from '@omnitron-dev/testing/titan';
```

Ils enveloppent un `TestContainer` (une sous-classe de `Container`), et non une
`Application` démarrée. Utilisez-les lorsque vous souhaitez un mocking fin, de l'espionnage
et un enregistrement des interactions sans démarrer le cycle de vie complet.

### `createTestModule` / `TestModule` {#createtestmodule--testmodule}

`createTestModule(options)` retourne un `TestModule`
(`createTestModule` dans `packages/testing/src/titan/test-module.ts`). Ses options
(`TestModuleOptions`, même fichier, lignes 11–21) :

```typescript
interface TestModuleOptions {
  modules?:   IModule[];
  providers?: Array<[InjectionToken<any>, ProviderDefinition<any>]>;
  mocks?:     Array<{ token: InjectionToken<any>; mock: any; spy?: boolean }>;
  config?:    Partial<IApplicationConfig>;
  autoMock?:  boolean;
}
```

Seul `.override(token).useValue/useClass/useFactory` passe `{ override: true }`
en interne. `options.mocks`, `.mock()` et `.stub()` enregistrent **sans**
`{ override: true }` — utilisez-les pour des jetons non enregistrés (passer un
jeton déjà enregistré lève `DuplicateRegistrationError` ; utilisez `.override()`
pour remplacer un enregistrement existant). Notez également que `.stub()` enveloppe
les propriétés qui ne sont pas des fonctions dans `vi.fn(() => value)` :

```typescript
import { createTestModule } from '@omnitron-dev/testing/titan';

const harness = createTestModule({
  providers: [[USERS_SERVICE, { useClass: UsersService }]],
  mocks:     [{ token: DATABASE, mock: new FakeDatabase() }],
});

// Fluent overrides & mocks (each returns `this`):
harness
  .override(CLOCK).useValue({ now: () => 0 })
  .mock(MAILER, { send: vi.fn() }, /* spy */ true)
  .stub(FEATURE_FLAGS, { isEnabled: () => true });

const users = harness.get(USERS_SERVICE);  // resolves from the test container
```

Référence des méthodes (`TestModule`) :

| Méthode | Effet |
| ------- | ----- |
| `mock(token, mock, spy?)` | Enregistre `mock` comme valeur d'un jeton non enregistré (sans `{ override: true }`) ; enveloppe éventuellement ses méthodes dans des espions. |
| `stub(token, partial)` | Enregistre une implémentation partielle sur un jeton non enregistré (enveloppe les propriétés qui ne sont pas des fonctions dans `vi.fn(() => value)`). |
| `override(token)` | Retourne `{ useValue, useClass, useFactory }` avec `{ override: true }` — remplace les enregistrements existants. |
| `spy(token, method)` | Espionne une méthode de l'instance déjà enregistrée. |
| `get(token)` | Résout depuis le conteneur de test. |
| `resetMocks()` / `clearMocks()` / `restore()` | Contrôle du cycle de vie des mocks. |
| `cleanup()` | Nettoie et restaure le conteneur de test. |

> **Avertissement (`v0.4.48`) :** `TestModule.createApplication()` lève une `TypeError`
> car elle tente d'assigner la propriété `Application.container` qui ne possède qu'un getter.
> Utilisez `harness.get(token)` pour les tests au niveau du conteneur, ou construisez
> `new Application({ processHandlers: false, disableGracefulShutdown: true })`
> + `app.registerModule(...)` + `app.container.register(..., { override: true })`
> + `await app.start()` (ou un module de test dans `Application.create`) pour les tests
> complets du cycle de vie (voir [Intégration](./integration.md)).

### `MockProvider` et `createMockProvider` {#mockprovider-and-createmockprovider}

Deux utilitaires distincts (`packages/testing/src/titan/nexus/mock-provider.ts`) :

**`MockProvider`** (lignes 112–126) — enveloppe un objet simple afin que chaque
fonction devienne un `vi.fn()`. Passez l'instance directement à un
fournisseur `useValue` :

```typescript
import { MockProvider } from '@omnitron-dev/testing/titan';

const mailer = new MockProvider({
  send:  async () => ({ id: 'msg_1' }),
  flush: () => {},
});

const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(MAILER, { useValue: mailer }, { override: true });
await app.start();

// `mailer.send` is a vi.fn — assert on it directly:
expect(mailer.send).toHaveBeenCalledWith(expect.objectContaining({ to: 'ada@x.com' }));
```

**`createMockProvider(config)`** (lignes 95–97) — construit un
`MockProviderDI` à partir d'un objet de configuration
(`MockProviderConfig`, lignes 9–15 : `{ token, value?, factory?,
spy?, autoMock? }`). Appelez `.getProvider()` pour obtenir la définition de fournisseur
Nexus :

```typescript
import { createMockProvider } from '@omnitron-dev/testing/titan';

const dbMock = createMockProvider({
  token: DATABASE,
  value: new FakeDatabase(),
});

const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(DATABASE, dbMock.getProvider(), { override: true }); // → { useValue: ... }
await app.start();
```

Avec `autoMock: true` (et sans `value`/`factory`), le fournisseur est un
proxy qui retourne paresseusement un `vi.fn()` pour chaque propriété consultée —
pratique pour une dépendance que vous devez satisfaire mais que vous n'appelez jamais.

## Surcharges au niveau du module {#module-level-overrides}

Il arrive que vous souhaitiez surcharger tout un *module*, et non un seul
fournisseur. Définissez une variante de test et importez-la à la place du module réel :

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
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

Utile pour remplacer l'infrastructure (base de données, redis, stockage de fichiers) par
des implémentations adaptées aux tests à travers de nombreux tests. Notez que cela utilise la
forme `{ provide, useClass }` du décorateur de module, distincte de la forme en tuple
`create({ providers: [[token, def]] })`.

## Espionner sans remplacer {#spying-without-replacing}

Il arrive que vous souhaitiez observer des appels sans modifier le comportement :

```typescript
import { vi } from 'vitest';
import { LOGGER_TOKEN } from '@omnitron-dev/titan/module/logger';

// Resolve LOGGER_TOKEN (`ILogger`) — LoggerModule does not register the
// LoggerService class token, and LoggerService itself has no `.info()` method.
const real = app.resolve(LOGGER_TOKEN);
const spy  = vi.spyOn(real, 'info');

// run code that should log
expect(spy).toHaveBeenCalledWith(expect.objectContaining({ port: 3000 }), 'ready');
```

L'espion enveloppe l'implémentation ; il ne la remplace pas. L'utilitaire
`TestModule.spy(token, method)` fait la même chose sur le conteneur
de test.

## Le modèle « deux réels, un fake » {#the-two-real-one-fake-pattern}

Une configuration d'intégration courante — vrai logger, vraie configuration, fausse base de données,
vrais services (lorsque `UsersModule` n'enregistre pas lui-même `Database`,
`providers` le fournit directement) :

```typescript
const app = await Application.create({
  modules:                 [LoggerModule, ConfigModule.forRoot({ /* ... */ }), UsersModule],
  providers:               [[Database, { useClass: FakeDatabase }]],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

Détecte les erreurs de câblage sans payer le coût d'une vraie base de données.

## Anti-patterns {#anti-patterns}

- **Trop surcharger.** Un test dans lequel chaque fournisseur est mocké
  teste le test, pas le code. Ne surchargez que ce que vous devez
  contrôler.
- **Fakes mutables partagés entre tests.** Deux tests qui partagent un même
  `FakeDatabase` voient les données l'un de l'autre. Utilisez un nouveau fake par test, ou
  appelez `reset()` dans `beforeEach`.
- **Tester le framework.** « Le conteneur résout-il les fournisseurs ? »
  est le travail du framework. Testez votre code ; faites confiance au framework.
