---
sidebar_position: 2
id: "fr/titan/di/providers"
slug: "/fr/docs/titan/di/providers"
title: "Fournisseurs"
description: "Les types de fournisseurs compris par Nexus et les fonctions d'aide qui les construisent."
locale: "fr"
canonicalId: "titan/di/providers"
canonicalSha256: "278e75e9c7cb7760"
---

# Fournisseurs {#providers}

Un fournisseur indique au conteneur *comment* produire une valeur pour un jeton.
Nexus expose quatre formes principales ainsi que des variantes async / conditionnelles / multi —
et des fonctions d'aide qui les produisent.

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

La forme par défaut. Le conteneur appelle `new` sur la classe, en résolvant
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
`timeout`/`retry` appartiennent à `FactoryProvider`, pas à `ClassProvider`.

Dans Titan, c'est ce que devient `@Module({ providers: [ConsoleLogger] })`.
La forme en classe simple est un raccourci :

```typescript
@Module({ providers: [ConsoleLogger] })   // same as { useClass: ConsoleLogger }
```

À utiliser lorsque : la valeur est une classe que vous contrôlez et que le
conteneur peut l'instancier.

## 2. ValueProvider — `useValue` {#2-valueprovider--usevalue}

Une valeur préconstruite. Le conteneur renvoie systématiquement la même valeur.

```typescript
container.register(API_KEY, { useValue: 'sk_live_…' });
container.register(CONFIG,  { useValue: { tier: 'redis-lru', max: 10_000 } });
```

Ou via une fonction d'aide — notez que ces fonctions prennent le jeton et retournent
un tuple `[token, provider]` prêt à être décomposé dans `register` :

```typescript
const [token, provider] = createValueProvider(API_KEY, 'sk_live_…');
container.register(token, provider);
```

À utiliser lorsque : la valeur est une donnée, un objet externe ou une constante.

## 3. FactoryProvider — `useFactory` {#3-factoryprovider--usefactory}

Une fonction appelée une seule fois (par portée) pour produire la valeur. La fabrique
peut déclarer ses propres dépendances via `inject`.

```typescript
container.register(DB_POOL, {
  useFactory: (config: ConfigService) => {
    return createPool({
      url: config.get('database.url'),
      max: config.get('database.pool.max'),
    });
  },
  inject: [CONFIG_SERVICE_TOKEN],
  scope:  Scope.Singleton,
});
```

La fabrique peut retourner une Promise ; déclarez-la avec `async: true` ou utilisez
`resolveAsync` côté appelant :

```typescript
container.register(REDIS_CLIENT, {
  useFactory: async (config: ConfigService) => {
    const client = createRedisClient({ url: config.get('redis.url') });
    await client.connect();
    return client;
  },
  inject: [CONFIG_SERVICE_TOKEN],
  async:  true,
  scope:  Scope.Singleton,
});

const redis = await container.resolveAsync(REDIS_CLIENT);
```

Lors de l'utilisation de `resolveAsync` (ou `resolveManyAsync`), un `FactoryProvider` peut
également déclarer `timeout` (ms) et `retry` :

- Un `timeout` positif borne chaque tentative de fabrique — y compris les fonctions simples
  qui retournent une Promise même sans `async: true` (définissez `async: true` sur
  les fabriques asynchrones encapsulées pour éviter un `resolve()` synchrone accidentel).
- Les dépendances injectées sont résolues avant le démarrage du minuteur d'échéance : la
  tentative 1 réutilise ces dépendances résolues sans résoudre deux fois les instances
  transitoires, tandis que les tentatives suivantes résolvent de nouvelles dépendances
  transitoires. L'initialisation ne s'exécute qu'après le succès de la fabrique, et les
  minuteurs d'échéance sont immédiatement effacés dès la résolution.
- L'expiration du délai n'**annule pas** un corps de fabrique déjà en cours d'exécution —
  n'activez `retry` que sur des fabriques sûres en cas de chevauchement.
- `clearCache()` isole les résolutions asynchrones obsolètes afin que les fabriques en cours
  ne puissent pas repeupler des caches vidés tout en préservant le suivi de libération ;
  `destroyInstances()` et `dispose()` rejettent les créations tardives en cours avec
  `ContainerDisposedError` et libèrent les ressources tardives non réclamées.

À utiliser lorsque : la valeur nécessite une configuration asynchrone, une logique de
construction complexe ou une décision à l'exécution.

## 4. TokenProvider — `useToken` {#4-tokenprovider--usetoken}

Crée un alias d'un jeton vers un autre. Résoudre l'alias retourne ce vers quoi
l'autre jeton se résout.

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
des indicateurs de fonctionnalité qui sélectionnent l'implémentation, des enveloppes
d'abstraction ou une migration progressive entre deux interfaces.

## 5. MultiProvider — `multi: true` (ou `createMultiProvider`) {#5-multiprovider--multi-true-or-createmultiprovider}

Plusieurs fournisseurs s'enregistrent auprès du même multi-jeton. Utilisez `resolveAll`
(ou `@InjectAll` depuis `@omnitron-dev/titan/decorators` dans un constructeur) pour
tous les résoudre sous forme de tableau (`container.resolve(VALIDATORS)` ne retourne que
le **premier** fournisseur enregistré et lève `DependencyNotFoundError` si aucun
n'est enregistré) :

```typescript
import { createMultiToken } from '@omnitron-dev/titan/nexus';

const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator }, { multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator }, { multi: true });

const validators = container.resolveAll(VALIDATORS);  // IValidator[]
```

Consultez [Multi-injection](./multi-injection.md) pour le modèle complet.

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

## Résumé des options des fournisseurs {#provider-options-summary}

| Option       | Par défaut           | Effet                                                       |
| ------------ | -------------------- | ----------------------------------------------------------- |
| `scope`      | `Scope.Singleton`    | Durée de vie — voir [Portées](./scopes.md)                  |
| `inject`     | `[]`                 | Jetons pour les arguments de `useFactory` ou les paramètres de constructeur |
| `multi`      | `false`              | Multi-injection — plusieurs fournisseurs par jeton          |
| `async`      | `false`              | `FactoryProvider` uniquement — le fournisseur produit une Promise (bloque `resolve()` synchrone) |
| `timeout`    | —                    | `FactoryProvider` uniquement — délai limite par tentative en ms sous `resolveAsync` (borne aussi les fabriques Promise sans `async`) |
| `retry`      | —                    | `FactoryProvider` uniquement — politique de nouvelle tentative pour les fabriques asynchrones sûres en cas de chevauchement sous `resolveAsync` |
| `condition`  | —                    | Prédicat de contexte ; bascule sur `fallback` lorsqu'il est faux |
| `fallback`   | —                    | Fournisseur utilisé lorsque `condition` retourne faux       |

## Prédicats de fournisseurs {#provider-predicates}

Fonctions d'aide de prédicat pour l'introspection :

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
| Conditionnel selon le contexte / la configuration            | `createConditionalProvider`      |

## Anti-modèles {#anti-patterns}

- **`useFactory` pour une construction triviale.** Si la fabrique est simplement
  `() => new MyClass()`, utilisez `useClass`.
- **`useValue` pour un état partagé mutable.** Un fournisseur `useValue`
  renvoie la *même référence* à chaque fois. Si des consommateurs le modifient,
  l'état devient global. Encapsulez l'état mutable dans une classe.
- **Fournisseurs asynchrones dans les chemins critiques.** La résolution asynchrone attend une
  Promise à chaque appel (par portée). Privilégiez une configuration asynchrone anticipée dans
  les hooks de cycle de vie `onStart`.

## Libération et vidage du cache {#disposal-and-cache-clearing}

`container.clearCache()` efface à la fois les instances mises en cache du conteneur et
les entrées `resolutionState.resolved` actuellement en cours sans modifier le
`scopedInstances` parent. Les appels concurrents à `container.dispose()` suivent le graphe
de libération actif via `AsyncLocalStorage` : les appelants indépendants attendent la fermeture complète
avant que `LifecycleEvent.ContainerDisposed` ne soit déclenché (vérifiable via
`LifecycleManager.hasListeners(event)`), tandis que les appels imbriqués cycliques à `dispose()`
retournent immédiatement au lieu de provoquer un interblocage.
