---
sidebar_position: 2
id: "fr/titan/di/providers"
slug: "/fr/docs/titan/di/providers"
title: "Fournisseurs"
description: "Les types de fournisseurs compris par Nexus et les fonctions d'aide qui les construisent."
locale: "fr"
canonicalId: "titan/di/providers"
canonicalSha256: "f5ed3b8f9485830b"
---

# Fournisseurs {#providers}

Un fournisseur indique au conteneur *comment* produire une valeur pour un jeton.
Nexus expose quatre formes de base ainsi que des variantes asynchrones,
conditionnelles et multiples — accompagnées de fonctions d'aide qui les produisent.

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

Le comportement par défaut. Le conteneur appelle `new` sur la classe, en
résolvant d'abord les dépendances de son constructeur.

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
La forme avec la classe seule est un raccourci :

```typescript
@Module({ providers: [ConsoleLogger] })   // same as { useClass: ConsoleLogger }
```

À utiliser lorsque : la valeur est une classe que vous contrôlez et que le
conteneur peut l'instancier.

## 2. ValueProvider — `useValue` {#2-valueprovider--usevalue}

Une valeur préconstruite. Le conteneur renvoie la même valeur à chaque fois.

```typescript
container.register(API_KEY, { useValue: 'sk_live_…' });
container.register(CONFIG,  { useValue: { tier: 'redis-lru', max: 10_000 } });
```

Ou via une fonction d'aide — notez que ces fonctions prennent le jeton et
retournent un tuple `[token, provider]` prêt à être déstructuré dans `register` :

```typescript
const [token, provider] = createValueProvider(API_KEY, 'sk_live_…');
container.register(token, provider);
```

À utiliser lorsque : la valeur est une donnée, un objet externe ou une constante.

## 3. FactoryProvider — `useFactory` {#3-factoryprovider--usefactory}

Une fonction appelée une seule fois (par portée) pour produire la valeur.
La fabrique peut déclarer ses propres dépendances via `inject`.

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
indicateurs de fonctionnalités choisissant une implémentation, encapsulations
d'abstraction, migration progressive entre deux interfaces.

## 5. MultiProvider — `multi: true` (ou `createMultiProvider`) {#5-multiprovider--multi-true-or-createmultiprovider}

Plusieurs fournisseurs sont enregistrés pour le même multi-jeton. Utilisez
`resolveAll` (ou `@InjectAll` de `@omnitron-dev/titan/decorators` dans un
constructeur) pour les résoudre tous sous forme de tableau
(`container.resolve(VALIDATORS)` retourne uniquement le **premier** fournisseur
enregistré et lève `DependencyNotFoundError` si aucun n'est enregistré) :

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
utilisé. (`condition` et `fallback` sont des champs de premier ordre sur
chaque forme de fournisseur — voir `types.ts`.)

## Récapitulatif des options des fournisseurs {#provider-options-summary}

| Option       | Défaut               | Effet                                                                     |
| ------------ | -------------------- | ------------------------------------------------------------------------- |
| `scope`      | `Scope.Singleton`    | Durée de vie — voir [Portées](./scopes.md)                                |
| `inject`     | `[]`                 | Jetons pour les arguments de `useFactory` ou les paramètres du constructeur |
| `multi`      | `false`              | Multi-injection — plusieurs fournisseurs par jeton                        |
| `async`      | `false`              | `FactoryProvider` uniquement — le fournisseur produit une Promise         |
| `condition`  | —                    | Prédicat de contexte ; bascule sur `fallback` lorsqu'il est faux          |
| `fallback`   | —                    | Fournisseur utilisé lorsque `condition` retourne faux                     |

## Prédicats de fournisseurs {#provider-predicates}

Prédicats d'aide pour l'introspection :

| Fonction                       | Ce qu'elle vérifie                                                        |
| ------------------------------ | ------------------------------------------------------------------------- |
| `isConstructor(value)`         | La valeur est-elle un constructeur de classe ?                            |
| `isAsyncProvider(provider)`    | Le fournisseur produit-il une Promise ?                                   |
| `isMultiProvider(provider)`    | Est-il enregistré avec `multi: true` ?                                    |
| `hasScope(provider, scope)`    | `provider` déclare-t-il la portée `Scope` spécifiée (`provider.scope === scope`) ? |

## Choisir entre les types de fournisseurs {#choosing-between-provider-types}

| Si vous avez …                                                        | Utilisez                         |
| --------------------------------------------------------------------- | -------------------------------- |
| Une classe que vous pouvez instancier directement avec `new`          | `useClass`                       |
| Un objet préconstruit, un littéral ou une constante                   | `useValue`                       |
| Une fonction qui produit la valeur (synchrone ou asynchrone)          | `useFactory`                     |
| Un jeton qui doit refléter un autre jeton                             | `useToken`                       |
| Plusieurs contributions indépendantes pour un même consommateur       | `multi: true`                    |
| Une sélection conditionnelle selon le contexte ou la configuration    | `createConditionalProvider`      |

## Anti-modèles {#anti-patterns}

- **`useFactory` pour une construction triviale.** Si la fabrique se limite
  à `() => new MyClass()`, utilisez `useClass`.
- **`useValue` pour un état partagé mutable.** Un fournisseur `useValue`
  renvoie la *même référence* à chaque fois. Si des consommateurs le
  modifient, l'état devient global. Encapsulez l'état mutable dans une classe.
- **Fournisseurs asynchrones dans les chemins critiques.** La résolution
  asynchrone attend une Promise à chaque appel (par portée). Privilégiez une
  initialisation asynchrone anticipée dans les hooks de cycle de vie `onStart`.
