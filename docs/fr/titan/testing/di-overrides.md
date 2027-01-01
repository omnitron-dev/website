---
sidebar_position: 2
id: "fr/titan/testing/di-overrides"
slug: "/fr/docs/titan/testing/di-overrides"
title: "Substitutions DI"
description: "Remplacement des fournisseurs pour les tests — fakes, stubs et implémentations en mémoire."
locale: "fr"
canonicalId: "titan/testing/di-overrides"
canonicalSha256: "0ed812e86453ad11"
---

# Substitutions DI {#di-overrides}

Le rôle central du conteneur facilite les tests : remplacez n'importe quel fournisseur par une doublure de test (*test double*), et chaque consommateur résout cette doublure sans aucune modification de code. Cette page constitue la référence sur la *façon* de substituer un fournisseur dans un test Titan — au niveau du conteneur, au niveau de `Application.create`, et avec les utilitaires de `@omnitron-dev/testing/titan`.

## Fonctionnement du remplacement {#how-overriding-works}

Un conteneur Nexus indexe les enregistrements par jeton et **rejette les enregistrements en double par défaut** (`DuplicateRegistrationError`), sauf si vous passez `{ override: true }`. Un remplacement nécessite donc soit d'enregistrer avec `{ override: true }` avant que le singleton dépendant ne soit résolu, soit de substituer le module qui enregistre le jeton.

Une définition de fournisseur suit la forme Nexus standard (l'une des options `useClass`, `useValue`, `useFactory`, `useToken`, ou un constructeur nu — voir `Provider` dans `packages/titan/src/nexus/types.ts`) :

```typescript
import { Container } from '@omnitron-dev/titan/nexus';

const container = new Container();

container.register(DATABASE, { useClass: FakeDatabase });
container.register(USERS_SERVICE, { useClass: UsersService });
// UsersService resolves with FakeDatabase as its `database` dep.
```

Pour remplacer un enregistrement existant sur un conteneur ou une `Application`, passez `{ override: true }` :

```typescript
container.register(DATABASE, { useClass: RealDatabase });
container.register(DATABASE, { useClass: FakeDatabase }, { override: true });
// resolve(DATABASE) → FakeDatabase
```

`Application` expose la même interface via `app.register(token, provider, { override: true })`.

## Remplacement sur `Application` vs `Application.create({ providers })` {#overriding-through-applicationcreate}

:::caution{title="`Application.create({ providers })` ajoute des fournisseurs — il ne remplace PAS les jetons de modules"}
`Application.create({ modules: [AppModule], providers: [...] })` enregistre chaque tuple `[token, providerDefinition]` **sans `{ override: true }`** (`packages/titan/src/application/application.ts`). Si `AppModule` (ou tout module importé) a déjà enregistré `Database`, passer `providers: [[Database, { useClass: FakeDatabase }]]` lève une `DuplicateRegistrationError`.
:::

Pour remplacer un fournisseur qu'un module enregistre déjà dans un test d'intégration, utilisez l'un de ces trois modèles :

1. **`app.register(..., { override: true })` avant le démarrage** sur `new Application(...)` :

```typescript
import { Application } from '@omnitron-dev/titan';

const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(Database, { useClass: FakeDatabase }, { override: true });
app.register(REDIS,    { useValue: fakeRedis },     { override: true });
await app.start();
```

2. **Substitution de test au niveau du module** (`FakeDatabaseModule` importé par `TestAppModule` à la place de `DatabaseModule`, passé à `Application.create(TestAppModule, ...)` — voir [Remplacements au niveau du module](#module-level-overrides) ci-dessous).
3. **`createTestModule(...)`** depuis `@omnitron-dev/testing/titan` (pour des tests au niveau du conteneur avec `.override(token).useClass(...)` / `.mock(...)` — voir ci-dessous).

Utilisez `Application.create({ modules: [UsersModule], providers: [[token, def]] })` lorsque vous fournissez des dépendances de niveau racine **non enregistrées** (des jetons que `UsersModule` attend mais n'enregistre pas lui-même) :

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

Une fois tous les modules et fournisseurs enregistrés, `Application.create()` appelle `container.eagerlyInitialize()`, de sorte que les fournisseurs singletons — y compris vos fakes — sont construits avant que `create()` ne soit résolu.

## Fake vs mock vs stub {#fake-vs-mock-vs-stub}

Trois styles, tous valides :

- **Fake** — une implémentation fonctionnelle reposant sur un stockage plus simple (base de données en mémoire, cache en mémoire). Idéal pour les tests d'intégration du câblage.
- **Mock** — une doublure programmable qui enregistre les appels et renvoie des réponses configurées (`vi.fn()`). Idéal pour les tests unitaires de la logique métier.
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

Branchez-le avec `{ override: true }` avant `start()`, puis réinitialisez-le dans `beforeEach` :

```typescript
const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(Database, { useClass: FakeDatabase }, { override: true });
await app.start();

beforeEach(() => {
  (app.resolve(Database) as FakeDatabase).reset();
});
```

Le même fake fonctionne à chaque niveau de test — unitaire, intégration et e2e.

## Les utilitaires de `@omnitron-dev/testing/titan` {#the-omnitron-devtestingtitan-helpers}

Le paquet de test fournit des utilitaires de test au niveau du conteneur sous le sous-chemin **`@omnitron-dev/testing/titan`** (l'entrée `"./titan"` dans la table `exports` du paquet). Ils ne sont **pas** exportés depuis la racine du paquet — importez toujours depuis le sous-chemin :

```typescript
import {
  createTestModule,
  MockProvider,
  createMockProvider,
} from '@omnitron-dev/testing/titan';
```

Ceux-ci encapsulent un `TestContainer` (une sous-classe de `Container`), et non une `Application` démarrée. Utilisez-les lorsque vous souhaitez un mocking fin, de l'espionnage (*spying*) et l'enregistrement des interactions sans mettre en place le cycle de vie complet.

### `createTestModule` / `TestModule` {#createtestmodule--testmodule}

`createTestModule(options)` renvoie un `TestModule` (`createTestModule` dans `packages/testing/src/titan/test-module.ts`). Ses options (`TestModuleOptions`, même fichier lignes 11–21) :

```typescript
interface TestModuleOptions {
  modules?:   IModule[];
  providers?: Array<[InjectionToken<any>, ProviderDefinition<any>]>;
  mocks?:     Array<{ token: InjectionToken<any>; mock: any; spy?: boolean }>;
  config?:    Partial<IApplicationConfig>;
  autoMock?:  boolean;
}
```

`mocks` est ici le canal de remplacement — chaque entrée enregistre `{ useValue: mock }` pour son jeton (avec encapsulation optionnelle par des espions). `TestModule` expose également une API fluide :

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
| `mock(token, mock, spy?)` | Enregistre `mock` comme valeur du jeton ; encapsule éventuellement ses méthodes avec des espions. |
| `stub(token, partial)` | Enregistre une implémentation partielle. |
| `override(token)` | Renvoie `{ useValue, useClass, useFactory }` — choisissez-en un. |
| `spy(token, method)` | Espionne une méthode de l'instance déjà enregistrée. |
| `get(token)` | Résout depuis le conteneur de test. |
| `resetMocks()` / `clearMocks()` / `restore()` | Contrôle du cycle de vie des mocks. |
| `cleanup()` | Arrête l'application (si `createApplication()` a été appelée) et restaure le conteneur. |

> `TestModule.createApplication()` construit une `Application` et y attache le conteneur de test, mais **n'appelle pas `start()`** — il est destiné aux tests de résolution du conteneur, et non aux tests de cycle de vie. Pour tester le cycle de vie réel (`onStart`, ordonnancement des modules, hooks), démarrez avec `new Application({ processHandlers: false, disableGracefulShutdown: true })` + `app.registerModule(...)` + `app.register(..., { override: true })` (ou un module de test dans `Application.create`) et appelez vous-même `app.start()` (voir [Intégration](./integration.md)).

### `MockProvider` et `createMockProvider` {#mockprovider-and-createmockprovider}

Deux utilitaires distincts (`packages/testing/src/titan/nexus/mock-provider.ts`) :

**`MockProvider`** (lignes 112–126) — encapsule un objet simple afin que chaque fonction devienne un `vi.fn()`. Passez directement l'instance à un fournisseur `useValue` :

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

**`createMockProvider(config)`** (lignes 95–97) — construit un `MockProviderDI` à partir d'un objet de configuration (`MockProviderConfig`, lignes 9–15 : `{ token, value?, factory?, spy?, autoMock? }`). Appelez `.getProvider()` pour obtenir la définition de fournisseur Nexus :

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

Avec `autoMock: true` (et sans `value` ni `factory`), le fournisseur est un proxy qui renvoie paresseusement un `vi.fn()` pour chaque propriété consultée — pratique pour une dépendance que vous devez satisfaire sans jamais l'appeler.

## Remplacements au niveau du module {#module-level-overrides}

Il arrive que vous souhaitiez remplacer un *module* entier plutôt qu'un seul fournisseur. Définissez une variante de test et importez-la à la place de l'original :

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

Utile pour basculer l'infrastructure (base de données, Redis, stockage de fichiers) vers des implémentations adaptées aux tests dans de nombreux tests. Notez que cela utilise la forme `{ provide, useClass }` du décorateur de module, distincte de la forme en tuple `create({ providers: [[token, def]] })`.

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

L'espion encapsule l'implémentation ; il ne la remplace pas. L'utilitaire `TestModule.spy(token, method)` fait de même sur le conteneur de test.

## Le modèle « deux réels, un fake » {#the-two-real-one-fake-pattern}

Une configuration d'intégration courante — vrai logger, vraie configuration, fausse base de données, vrais services (lorsque `UsersModule` n'enregistre pas `Database` lui-même, `providers` le fournit directement) :

```typescript
const app = await Application.create({
  modules:                 [LoggerModule, ConfigModule.forRoot({ /* ... */ }), UsersModule],
  providers:               [[Database, { useClass: FakeDatabase }]],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

Permet de détecter les erreurs de câblage sans le coût d'une véritable base de données.

## Anti-modèles {#anti-patterns}

- **Trop remplacer.** Un test où chaque fournisseur est mocké teste le test, pas le code. Ne remplacez que ce que vous devez contrôler.
- **Fakes mutables partagés entre les tests.** Deux tests qui partagent un même `FakeDatabase` voient les données l'un de l'autre. Utilisez un fake neuf par test, ou appelez `reset()` dans `beforeEach`.
- **Tester le framework.** « Le conteneur résout-il les fournisseurs ? » relève du framework. Testez votre code ; faites confiance au framework.
