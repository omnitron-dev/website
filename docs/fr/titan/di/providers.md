---
sidebar_position: 2
id: "fr/titan/di/providers"
slug: "/fr/docs/titan/di/providers"
title: "Fournisseurs"
description: "Les types de fournisseurs pris en charge par Nexus et les fonctions d'aide qui les construisent."
locale: "fr"
canonicalId: "titan/di/providers"
canonicalSha256: "cd0f1b834e9ff4b2"
---

# Fournisseurs {#providers}

Un fournisseur indique au conteneur *comment* produire une valeur pour un jeton.
Nexus expose quatre formes principales ainsi que des variantes async / conditionnelles / multi — et des fonctions d'aide pour les produire.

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

Le cas par défaut. Le conteneur appelle `new` sur la classe en résolvant d'abord les dépendances de son constructeur.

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

Dans Titan, voici ce que devient `@Module({ providers: [ConsoleLogger] })`.
La forme en classe nue est un raccourci :

```typescript
@Module({ providers: [ConsoleLogger] })   // same as { useClass: ConsoleLogger }
```

À utiliser lorsque : la valeur est une classe que vous contrôlez et que le conteneur
peut l'instancier.

## 2. ValueProvider — `useValue` {#2-valueprovider--usevalue}

Une valeur pré-construite. Le conteneur renvoie la même valeur à chaque fois.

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

Une fonction appelée une fois (par portée) pour produire la valeur. La fabrique
peut déclarer ses propres dépendances via `inject`.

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

La fabrique peut retourner une Promise ; déclarez-la avec `async: true` ou utilisez
`resolveAsync` côté appelant :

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

Lors de l'utilisation de `resolveAsync` (ou `resolveManyAsync`), un `FactoryProvider` peut également
déclarer `timeout` (ms) et `retry` :

- Un `timeout` positif borne chaque tentative de la fabrique — y compris les fonctions simples
  qui retournent une Promise même sans `async: true` (définissez `async: true` sur les
  fabriques asynchrones encapsulées pour éviter un appel synchrone accidentel à `resolve()`).
- Les dépendances injectées sont résolues avant le démarrage du minuteur d'échéance : la tentative 1
  réutilise ces dépendances résolues sans résoudre deux fois les dépendances transitoires, tandis que
  les nouvelles tentatives résolvent de nouvelles dépendances transitoires. L'initialisation ne s'exécute
  qu'une fois que la fabrique a réussi, et les minuteurs d'échéance sont immédiatement effacés
  dès la résolution ou le rejet.
- L'expiration du délai n'annule **pas** un corps de fabrique déjà en cours d'exécution — n'activez
  `retry` que sur des fabriques qui supportent sans danger le chevauchement d'exécutions.
- `clearCache()` isole les résolutions asynchrones obsolètes afin que les fabriques en cours
  d'exécution ne puissent pas repeupler les caches vidés tout en préservant le suivi de libération ;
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

À utiliser lorsque : vous souhaitez que deux jetons fassent référence au même objet —
drapeaux de fonctionnalités contrôlant quelle implémentation utiliser, enveloppes d'abstraction,
migration progressive entre deux interfaces.

## 5. MultiProvider — `multi: true` (ou `createMultiProvider`) {#5-multiprovider--multi-true-or-createmultiprovider}

Plusieurs fournisseurs sont enregistrés pour le même multi-jeton. Utilisez `resolveAll`
(ou `@InjectAll` depuis `@omnitron-dev/titan/decorators` dans un constructeur) pour
tous les résoudre sous forme de tableau (`container.resolve(VALIDATORS)` retourne uniquement
le **premier** fournisseur enregistré et lève `DependencyNotFoundError` si aucun
n'est enregistré) :

```typescript
import { createMultiToken } from '@omnitron-dev/titan/nexus';

const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator }, { multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator }, { multi: true });

const validators = container.resolveAll(VALIDATORS);  // IValidator[]
```

Consultez [Multi-injection](./multi-injection.md) pour le patron complet.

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

## Récapitulatif des options de fournisseur {#provider-options-summary}

| Option       | Par défaut           | Effet                                                       |
| ------------ | -------------------- | ----------------------------------------------------------- |
| `scope`      | `Scope.Singleton`    | Durée de vie — voir [Portées](./scopes.md)                  |
| `inject`     | `[]`                 | Jetons pour les arguments de `useFactory` ou les paramètres du constructeur |
| `multi`      | `false`              | Multi-injection — plusieurs fournisseurs par jeton          |
| `async`      | `false`              | `FactoryProvider` uniquement — le fournisseur produit une Promise (bloque `resolve()` synchrone) |
| `timeout`    | —                    | `FactoryProvider` uniquement — délai limite par tentative en ms sous `resolveAsync` (borne aussi les fabriques à Promise sans `async`) |
| `retry`      | —                    | `FactoryProvider` uniquement — politique de nouvelle tentative pour les fabriques asynchrones supportant le chevauchement sous `resolveAsync` |
| `condition`  | —                    | Prédicat de contexte ; bascule sur `fallback` lorsqu'il est faux |
| `fallback`   | —                    | Fournisseur utilisé lorsque `condition` retourne faux       |

## Prédicats de fournisseur {#provider-predicates}

Prédicats d'aide pour l'introspection :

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
| Un objet pré-construit, un littéral ou une constante         | `useValue`                       |
| Une fonction qui produit la valeur (synchrone ou asynchrone) | `useFactory`                     |
| Un jeton qui doit refléter un autre jeton                    | `useToken`                       |
| Plusieurs contributions indépendantes pour un même consommateur | `multi: true`                  |
| Une sélection conditionnelle selon le contexte / la configuration | `createConditionalProvider`  |

## Anti-patrons {#anti-patterns}

- **`useFactory` pour une construction triviale.** Si la fabrique est simplement
  `() => new MyClass()`, utilisez `useClass`.
- **`useValue` pour un état partagé mutable.** Un fournisseur `useValue`
  distribue la *même référence* à chaque fois. Si les consommateurs la modifient,
  l'état devient global. Encapsulez l'état mutable dans une classe.
- **Des fournisseurs asynchrones sur les chemins critiques.** La résolution asynchrone
  attend une Promise à chaque appel (par portée). Préférez une initialisation
  asynchrone anticipée dans les hooks de cycle de vie `onStart`.
