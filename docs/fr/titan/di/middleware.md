---
sidebar_position: 7
id: "fr/titan/di/middleware"
slug: "/fr/docs/titan/di/middleware"
title: "Middleware DI"
description: "Enveloppez la résolution du conteneur elle-même : nouvelles tentatives, mise en cache, limitation de débit, disjoncteur, journalisation, validation et transactions."
locale: "fr"
canonicalId: "titan/di/middleware"
canonicalSha256: "2c2b58316a4fa4aa"
---

# Middleware DI {#di-middleware}

Les middlewares DI enveloppent **la résolution du conteneur**. Ils s'exécutent au moment de la construction, et non au moment de l'appel. Utilisez-les pour ajouter un comportement transversal à la manière dont les fournisseurs sont construits, et non à la manière dont leurs méthodes sont appelées.

```typescript
import {
  type Middleware,
  type MiddlewareFunction,
  type MiddlewareNext,
  type MiddlewareResult,
  createMiddleware,
  composeMiddleware,
  MiddlewarePipeline,
  // Built-ins
  RetryMiddleware,
  LoggingMiddleware,
  CachingMiddleware,
  RateLimitMiddleware,
  ValidationMiddleware,
  TransactionMiddleware,
  CircuitBreakerMiddleware,
} from '@omnitron-dev/titan/nexus';
```

> **Middleware DI ≠ middleware Netron.** Cette page porte sur l'encapsulation
> de la résolution des fournisseurs. Pour l'encapsulation de la distribution
> RPC par appel, consultez [Middleware Netron](../netron/middleware.md).

## L'interface `Middleware` {#the-middleware-interface}

```typescript
interface Middleware<T = unknown> {
  name:     string;
  execute:  (context: MiddlewareContext<T>, next: () => T | Promise<T>) => T | Promise<T>;
  priority?: number;
  condition?: (context: MiddlewareContext<T>) => boolean;
  onError?:   (error: Error, context: MiddlewareContext<T>) => void;
}
```

`context` transporte :

- `token` — le jeton en cours de résolution.
- `scope` — la portée de résolution actuelle.
- `parent` — la résolution qui a déclenché celle-ci (suivi de la profondeur et
  des cycles).

`next()` résout le fournisseur ; appelez-la exactement une fois et retournez la
valeur.

## Middlewares intégrés {#built-in-middleware}

```mermaid
flowchart LR
  Resolve[container.resolve]
  Resolve --> M1[Logging]
  M1 --> M2[Retry]
  M2 --> M3[Caching]
  M3 --> M4[CircuitBreaker]
  M4 --> M5[Provider executes]
```

| Middleware                 | Rôle                                                      |
| -------------------------- | --------------------------------------------------------- |
| `RetryMiddleware`          | Réessaie la construction si elle lève une exception       |
| `LoggingMiddleware`        | Journalise chaque résolution avec le temps d'exécution (utilise `createNullLogger()` — silencieux sauf s'il est remplacé par un middleware de journalisation personnalisé) |
| `CachingMiddleware`        | Met en cache les instances résolues par nom de jeton lorsqu'une `Map` est attachée à `(container as any).__middlewareCache` (sans effet sinon) |
| `RateLimitMiddleware`      | Rejette les résolutions dépassant un seuil (**asynchrone** — nécessite `resolveAsync()`) |
| `ValidationMiddleware`     | Valide l'instance résolue par rapport à un schéma         |
| `TransactionMiddleware`    | Enveloppe la résolution dans une transaction (contextes prenant en charge les bases de données) |
| `CircuitBreakerMiddleware` | Ouvre un circuit après des échecs de résolution consécutifs |

Ceux-ci se présentent sous deux formes. `LoggingMiddleware`, `CachingMiddleware`,
`RetryMiddleware`, `ValidationMiddleware` et `TransactionMiddleware`
sont des **objets middleware préconstruits** (`export const … = createMiddleware(…)`)
— ajoutez-les directement. `CircuitBreakerMiddleware` et
`RateLimitMiddleware` sont des **classes** que vous instanciez avec `new`
(par exemple `new RateLimitMiddleware(100, 60000)`).

## Application des middlewares {#applying-middleware}

Un middleware est ajouté un par un via `container.addMiddleware()`,
qui retourne le conteneur pour permettre le chaînage :

```typescript
const container = createContainer();

container.addMiddleware(LoggingMiddleware);
container.addMiddleware(CachingMiddleware);
container.addMiddleware(new CircuitBreakerMiddleware({ threshold: 5 }));
// Note: RateLimitMiddleware is async — once added, resolve tokens with
// `await container.resolveAsync(token)` (sync `container.resolve()` throws
// `Middleware async/sync mismatch`).
container.addMiddleware(new RateLimitMiddleware(100, 60000)); // 100/min
```

> **Middleware synchrone vs asynchrone :** Tout middleware dont la fonction `execute` retourne
> une `Promise` (y compris `RateLimitMiddleware` et tout middleware personnalisé
> `async`) ne peut s'exécuter qu'avec `await container.resolveAsync(token)`. Appeler
> `container.resolve(token)` de manière synchrone alors qu'un middleware asynchrone est enregistré
> lève `TitanError('Middleware async/sync mismatch: ...')`. Écrivez des
> fonctions `execute` synchrones lorsque les appelants utilisent `container.resolve()`.

L'ordre d'exécution est régi par le champ `priority` de chaque middleware
(la priorité la plus élevée s'exécute en premier) ; le conteneur trie lors de l'insertion. Il
n'y a pas d'ordonnancement par position dans le tableau — définissez `priority` explicitement lorsque l'ordre
est important.

## Middleware personnalisé via `createMiddleware` {#custom-middleware-via-createmiddleware}

```typescript
import { createMiddleware, getTokenName } from '@omnitron-dev/titan/nexus';

// Async middleware — invoke resolutions via `await container.resolveAsync(...)`
const InstrumentationMiddleware = createMiddleware({
  name:    'instrumentation',
  execute: async (ctx, next) => {
    const t0 = performance.now();
    try {
      const instance = await next();
      // `ctx.token` is a ServiceIdentifier: a class, a string, a symbol or a
      // Token. Only two of those have `.name`, so use the exported helper.
      metrics.histogram('di.resolve.ms', { token: getTokenName(ctx.token) })
        .observe(performance.now() - t0);
      return instance;
    } catch (e) {
      metrics.counter('di.resolve.errors', { token: getTokenName(ctx.token) }).inc();
      throw e;
    }
  },
});

container.addMiddleware(InstrumentationMiddleware);
```

## Composition de middlewares {#composing-middleware}

`composeMiddleware(...middlewares)` prend des middlewares en paramètres du reste
et produit un middleware unique qui les enchaîne. Utile pour regrouper des
middlewares liés en une seule unité, puis ajouter le composite avec un seul
appel à `addMiddleware()`.

`MiddlewarePipeline` est la classe qui pilote l'exécution ; le
conteneur en crée une en interne, mais vous pouvez en construire une
vous-même si vous devez tester un middleware de manière isolée.

## Exécution conditionnelle {#conditional-execution}

Un middleware peut se désengager pour une résolution donnée via `condition` :

```typescript
const ExpensiveMiddleware: Middleware = {
  name: 'expensive',
  condition: (ctx) => ctx.token === MY_TOKEN,
  execute: async (ctx, next) => { /* … */ return next(); },
};
```

Lorsque `condition(ctx)` retourne false, le middleware est ignoré pour cette
résolution et `next()` s'exécute directement.

## Middleware par jeton {#per-token-middleware}

Nexus ne dispose ni d'un filtre `tokens` intégré sur les constructeurs de middleware, ni d'un
champ `middleware:` sur les définitions de fournisseurs. Limitez la portée d'un middleware à des
jetons spécifiques à l'aide de `condition: (ctx) => ctx.token === MY_TOKEN` (ou
`condition: (ctx) => TARGET_TOKENS.has(ctx.token)`), comme illustré ci-dessus.

## Quand écrire un middleware DI {#when-to-write-di-middleware}

Un middleware DI personnalisé est *rare*. Les middlewares intégrés couvrent la plupart des cas.
Écrivez le vôtre lorsque vous avez besoin de :

- **Télémétrie spécifique au projet** — émettre vers un backend de métriques que les
  middlewares intégrés ne connaissent pas.
- **Validation transversale** — vérifier que chaque fournisseur
  résolu correspond à un schéma.
- **Instrumentation de traçage** — attacher un span à chaque résolution.
- **Middleware réservé aux tests** — capturer le graphe de résolution pour une
  assertion de test.

La plupart du code applicatif n'a pas du tout besoin de middleware DI.

## Anti-modèles {#anti-patterns}

- **Mettre de la logique métier dans un middleware DI.** Il s'exécute au
  moment de la construction, et non à chaque appel. Les préoccupations liées aux appels de méthodes appartiennent aux
  middlewares Netron.
- **Effets de bord dans un middleware.** Un middleware doit observer et
  décorer, pas muter l'application. Un middleware qui
  enregistre d'autres fournisseurs est un mauvais signe.
- **Travail asynchrone qui devrait être dans `onStart`.** Les initialisations lourdes ont leur place
  dans les hooks de cycle de vie, où le framework peut les séquencer.
