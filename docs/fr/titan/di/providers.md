---
sidebar_position: 2
id: "fr/titan/di/providers"
slug: "/fr/docs/titan/di/providers"
title: "Fournisseurs"
description: "Les types de fournisseurs reconnus par Nexus et les fonctions utilitaires qui les construisent."
locale: "fr"
canonicalId: "titan/di/providers"
canonicalSha256: "8ef7881ccbbc1411"
---

# Fournisseurs {#providers}

Un fournisseur indique au conteneur *comment* produire une valeur pour un jeton.
Nexus expose quatre formes de base ainsi que des variantes asynchrones,
conditionnelles et multiples — ainsi que des fonctions utilitaires permettant de les produire.

```typescript
import {
  createValueProvider,
  createFactoryProvider,
  createClassProvider,
  createTokenProvider,
  createMultiProvider,
  createConditionalProvider,
  isAsyncProvider,
  isMultiProvider,
  isConstructor,
  hasScope,
} from '@omnitron-dev/titan/nexus';
```

## 1. ClassProvider — `useClass` {#1-classprovider--useclass}

Le mode par défaut. Le conteneur appelle `new` sur la classe, en résolvant
d'abord les dépendances de son constructeur.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
  inject:   [],                // explicit dependency list for this provider
  multi:    false,             // single token
});
```

Un `ClassProvider` accepte également `condition` (un prédicat de contexte) et
`fallback` (un fournisseur à utiliser lorsque la condition échoue). `async` et
`timeout`/`retry` appartiennent à `FactoryProvider`, et non à `ClassProvider`.

Dans Titan, c'est ce que devient `@Module({ providers: [ConsoleLogger] })`.
La forme avec classe seule est un raccourci :

```typescript
@Module({ providers: [ConsoleLogger] })   // same as { useClass: ConsoleLogger }
```

À utiliser lorsque : la valeur est une classe que vous contrôlez et que le
conteneur peut instancier.

## 2. ValueProvider — `useValue` {#2-valueprovider--usevalue}

Une valeur préconstruite. Le conteneur renvoie systématiquement la même valeur.

```typescript
container.register(API_KEY, { useValue: 'sk_live_…' });
container.register(CONFIG,  { useValue: { tier: 'redis-lru', max: 10_000 } });
```

Ou via une fonction utilitaire — notez que ces utilitaires prennent le jeton en
paramètre et retournent un tuple `[token, provider]` prêt à être décomposé dans `register` :

```typescript
const [token, provider] = createValueProvider(API_KEY, 'sk_live_…');
container.register(token, provider);
```

À utiliser lorsque : la valeur est une donnée, un objet externe ou une constante.

## 3. FactoryProvider — `useFactory` {#3-factoryprovider--usefactory}

Une fonction appelée une seule fois (par portée) pour produire la valeur. La
fabrique peut déclarer ses propres dépendances via `inject`.

```typescript
container.register(DB_POOL, {
  useFactory: (config: ConfigService) => {
    return createPool({
      url: config.get('database.url'),
      max: config.get('database.pool.max'),
    });
  },
  inject: [ConfigService],
  scope:  Scope.Singleton,
});
```

La fabrique peut retourner une Promise ; déclarez-la avec `async: true` ou
utilisez `resolveAsync` côté appelant :

```typescript
container.register(REDIS_CLIENT, {
  useFactory: async (config: ConfigService) => {
    const client = createRedisClient({ url: config.get('redis.url') });
    await client.connect();
    return client;
  },
  inject: [ConfigService],
  async:  true,
  scope:  Scope.Singleton,
});

const redis = await container.resolveAsync(REDIS_CLIENT);
```

Lors de l'utilisation de `resolveAsync` (ou `resolveManyAsync`), un `FactoryProvider`
peut également déclarer `timeout` (en ms) et `retry` :

- Un `timeout` positif borne chaque tentative de la fabrique — y compris les
  fonctions simples qui retournent une Promise même sans `async: true`
  (définissez `async: true` sur les fabriques asynchrones encapsulées afin
  d'éviter un appel accidentel à `resolve()` synchrone).
- Les dépendances injectées sont résolues avant le démarrage du minuteur
  d'échéance : la première tentative réutilise ces dépendances résolues sans
  résoudre deux fois les dépendances transitoires, tandis que les tentatives
  suivantes résolvent de nouvelles dépendances transitoires. L'initialisation ne
  s'exécute qu'après la réussite de la fabrique, et les minuteurs d'échéance
  sont immédiatement annulés dès la résolution ou le rejet.
- L'expiration du délai n'**annule pas** le corps d'une fabrique déjà en cours
  d'exécution — n'activez `retry` que sur des fabriques pouvant se chevaucher
  sans risque.
- `clearCache()` cloisonne les résolutions asynchrones obsolètes afin que les
  fabriques en cours d'exécution ne puissent pas réalimenter les caches vidés
  tout en préservant le suivi de libération ; `destroyInstances()` et
  `dispose()` rejettent les créations tardives en cours avec
  `ContainerDisposedError` et libèrent les ressources tardives non réclamées.

À utiliser lorsque : la valeur nécessite une initialisation asynchrone, une
logique de construction complexe ou une décision à l'exécution.

## 4. TokenProvider — `useToken` {#4-tokenprovider--usetoken}

Crée un alias d'un jeton vers un autre. Résoudre l'alias retourne la valeur
vers laquelle l'autre jeton est résolu.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
});

container.register(AUDIT_LOGGER, {
  useToken: LOGGER,           // same instance as LOGGER
});
```

À utiliser lorsque : vous souhaitez que deux jetons désignent le même objet —
indicateurs de fonctionnalités contrôlant le choix d'une implémentation,
encapsuleurs d'abstraction, migration progressive entre deux interfaces.

## 5. MultiProvider — `multi: true` (ou `createMultiProvider`) {#5-multiprovider--multi-true-or-createmultiprovider}

Plusieurs fournisseurs sont enregistrés pour un même jeton multiple. Utilisez
`resolveAll` (ou `@InjectAll` depuis `@omnitron-dev/titan/decorators` dans un
constructeur) pour les résoudre tous sous forme de tableau
(`container.resolve(VALIDATORS)` ne retourne que le **premier** fournisseur
enregistré et lève `DependencyNotFoundError` si aucun n'est enregistré) :

```typescript
import { createMultiToken } from '@omnitron-dev/titan/nexus';

const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator }, { multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator }, { multi: true });

const validators = container.resolveAll(VALIDATORS);  // IValidator[]
```

Consultez [Injection multiple](./multi-injection.md) pour découvrir le modèle complet.

## Fournisseurs conditionnels — `createConditionalProvider` {#conditional-providers--createconditionalprovider}

```typescript
import { createConditionalProvider } from '@omnitron-dev/titan/nexus';

// createConditionalProvider(token, provider, condition, fallback?)
// returns a [token, provider] tuple with `condition`/`fallback` attached.
const [token, provider] = createConditionalProvider(
  BILLING_SERVICE,
  { useClass: StripeBillingService, scope: Scope.Singleton },
  (ctx) => ctx.metadata?.billingProvider === 'stripe',
  { useClass: NoopBillingService },
);

container.register(token, provider);
```

Le prédicat `condition` s'exécute au moment de la résolution sur le
`ResolutionContext` ; s'il retourne faux, le fournisseur `fallback` est
utilisé. (`condition` et `fallback` sont des champs de premier ordre sur chaque
forme de fournisseur — voir `types.ts`.)

## Récapitulatif des options des fournisseurs {#provider-options-summary}

| Option       | Par défaut           | Effet                                                       |
| ------------ | -------------------- | ----------------------------------------------------------- |
| `scope`      | `Scope.Singleton`    | Durée de vie — voir [Portées](./scopes.md)                  |
| `inject`     | `[]`                 | Jetons pour les arguments de `useFactory` ou les paramètres du constructeur |
| `multi`      | `false`              | Injection multiple — plusieurs fournisseurs par jeton       |
| `async`      | `false`              | `FactoryProvider` uniquement — le fournisseur produit une Promise (bloque `resolve()` synchrone) |
| `timeout`    | —                    | `FactoryProvider` uniquement — délai maximal par tentative en ms avec `resolveAsync` (borne également les fabriques à Promise sans `async`) |
| `retry`      | —                    | `FactoryProvider` uniquement — politique de nouvelle tentative pour les fabriques asynchrones tolérant le chevauchement avec `resolveAsync` |
| `condition`  | —                    | Prédicat de contexte ; bascule sur `fallback` lorsqu'il est faux |
| `fallback`   | —                    | Fournisseur utilisé lorsque `condition` retourne faux       |

## Prédicats de fournisseurs {#provider-predicates}

Prédicats utilitaires pour l'introspection :

| Fonction                       | Ce qu'elle vérifie                          |
| ------------------------------ | ------------------------------------------- |
| `isConstructor(value)`         | La valeur est-elle un constructeur de classe ? |
| `isAsyncProvider(provider)`    | Le fournisseur produit-il une Promise ?     |
| `isMultiProvider(provider)`    | Est-il enregistré avec `multi: true` ?      |
| `hasScope(provider, scope)`    | `provider` déclare-t-il le `Scope` spécifié (`provider.scope === scope`) ? |

## Choisir entre les types de fournisseurs {#choosing-between-provider-types}

| Si vous avez …                                               | Utilisez                         |
| ------------------------------------------------------------ | -------------------------------- |
| Une classe que vous pouvez instancier directement avec `new` | `useClass`                       |
| Un objet préconstruit, un littéral ou une constante          | `useValue`                       |
| Une fonction qui produit la valeur (synchrone ou asynchrone) | `useFactory`                     |
| Un jeton qui doit refléter un autre jeton                    | `useToken`                       |
| Plusieurs contributions indépendantes pour un même consommateur | `multi: true`                 |
| Une condition basée sur le contexte / la configuration       | `createConditionalProvider`      |

## Anti-modèles {#anti-patterns}

- **`useFactory` pour une construction triviale.** Si la fabrique est simplement
  `() => new MyClass()`, utilisez `useClass`.
- **`useValue` pour un état partagé mutable.** Un fournisseur `useValue`
  renvoie systématiquement la *même référence*. Si des consommateurs le modifient,
  l'état devient global. Encapsulez l'état mutable dans une classe.
- **Fournisseurs asynchrones dans les chemins critiques.** La résolution
  asynchrone attend une Promise à chaque appel (par portée). Privilégiez une
  initialisation asynchrone anticipée dans les hooks de cycle de vie `onStart`.

## Libération et vidage du cache {#disposal-and-cache-clearing}

`container.clearCache()` efface à la fois les instances mises en cache du
conteneur et les entrées `resolutionState.resolved` en cours sans modifier les
`scopedInstances` parents. Les appels concurrents à `container.dispose()`
suivent le graphe de libération actif via `AsyncLocalStorage` : les appelants
indépendants attendent la fin complète du nettoyage avant le déclenchement de
`LifecycleEvent.ContainerDisposed` (vérifiable via
`LifecycleManager.hasListeners(event)`), tandis que les appels imbriqués
cycliques à `dispose()` retournent immédiatement au lieu de provoquer un
interblocage.
