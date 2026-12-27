---
sidebar_position: 7
id: "fr/titan/di/middleware"
slug: "/fr/docs/titan/di/middleware"
title: "Middleware DI"
description: "Encapsulez la résolution du conteneur elle-même — nouvelles tentatives, mise en cache, limitation de débit, disjoncteur, journalisation, validation, transactions."
locale: "fr"
canonicalId: "titan/di/middleware"
canonicalSha256: "264a7e3a70fa8598"
---

# Middleware DI {#di-middleware}

Le middleware DI encapsule la **résolution du conteneur**. Il s'exécute au moment de la construction, et non lors des appels. Utilisez-le pour ajouter un comportement transversal à la façon dont les fournisseurs sont construits, et non à la façon dont leurs méthodes sont appelées.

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
> de la résolution des fournisseurs. Pour encapsuler la distribution RPC par appel,
> consultez [Middleware Netron](../netron/middleware.md).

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

`context` contient :

- `token` — le jeton en cours de résolution.
- `scope` — la portée de résolution actuelle.
- `parent` — la résolution qui a déclenché celle-ci (suivi de la profondeur et des cycles).

`next()` résout le fournisseur ; appelez-la exactement une fois et retournez la valeur.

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

| Middleware                 | Rôle                                                                     |
| -------------------------- | ------------------------------------------------------------------------ |
| `RetryMiddleware`          | Réessayer la construction en cas d'exception                             |
| `LoggingMiddleware`        | Journaliser chaque résolution avec sa durée                              |
| `CachingMiddleware`        | Mettre en cache les instances résolues par jeton + contexte              |
| `RateLimitMiddleware`      | Rejeter les résolutions dépassant un seuil                               |
| `ValidationMiddleware`     | Valider l'instance résolue par rapport à un schéma                       |
| `TransactionMiddleware`    | Encapsuler la résolution dans une transaction (contextes liés à la BDD)  |
| `CircuitBreakerMiddleware` | Ouvrir un circuit après des échecs de résolution consécutifs             |

Ces middlewares existent sous deux formes. `LoggingMiddleware`, `CachingMiddleware`,
`RetryMiddleware`, `ValidationMiddleware` et `TransactionMiddleware`
sont des **objets middleware préconstruits** (`export const … = createMiddleware(…)`)
— ajoutez-les directement. `CircuitBreakerMiddleware` et
`RateLimitMiddleware` sont des **classes** que vous instanciez avec `new`
(par exemple `new RateLimitMiddleware(100, 60000)`).

## Appliquer un middleware {#applying-middleware}

Les middlewares sont ajoutés un par un via `container.addMiddleware()`,
qui retourne le conteneur pour permettre le chaînage :

```typescript
const container = createContainer();

container.addMiddleware(LoggingMiddleware);
container.addMiddleware(CachingMiddleware);
container.addMiddleware(new CircuitBreakerMiddleware({ threshold: 5 }));
container.addMiddleware(new RateLimitMiddleware(100, 60000)); // 100/min
```

L'ordre d'exécution est régi par le champ `priority` de chaque middleware
(la priorité la plus élevée s'exécute en premier) ; le conteneur effectue le tri à l'insertion. Il
n'y a pas d'ordre basé sur la position dans un tableau — définissez `priority` explicitement lorsque l'ordre
importe.

## Middleware personnalisé via `createMiddleware` {#custom-middleware-via-createmiddleware}

```typescript
import { createMiddleware, getTokenName } from '@omnitron-dev/titan/nexus';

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

## Composer des middlewares {#composing-middleware}

`composeMiddleware(...middlewares)` prend des middlewares en paramètres du reste (*rest arguments*)
et produit un middleware unique qui les enchaîne. C'est utile pour regrouper
des middlewares liés en une seule unité, puis ajouter le middleware composite en un seul
appel à `addMiddleware()`.

`MiddlewarePipeline` est la classe qui pilote l'exécution ; le
conteneur en crée une en interne, mais vous pouvez en construire une
vous-même si vous avez besoin de tester un middleware de manière isolée.

## Exécution conditionnelle {#conditional-execution}

Un middleware peut se désactiver par résolution via `condition` :

```typescript
const ExpensiveMiddleware: Middleware = {
  name: 'expensive',
  condition: (ctx) => ctx.token === MY_TOKEN,
  execute: async (ctx, next) => { /* … */ return next(); },
};
```

Lorsque `condition(ctx)` retourne faux, le middleware est ignoré pour cette
résolution et `next()` s'exécute directement.

## Middleware par jeton {#per-token-middleware}

Certaines suites de middlewares prennent en charge l'application par jeton. Vérifiez
dans le middleware intégré concerné s'il accepte un filtre `tokens`, et dans la
définition du fournisseur s'il dispose d'un champ `middleware:`. L'interface exacte
varie et est documentée dans le code source de chaque middleware.

## Quand écrire un middleware DI {#when-to-write-di-middleware}

Écrire un middleware DI personnalisé est *rare*. Les middlewares intégrés couvrent la plupart des cas.
Écrivez le vôtre lorsque vous avez besoin de :

- **Télémétrie spécifique au projet** — émettre vers un backend de métriques que
  les middlewares intégrés ne connaissent pas.
- **Validation transversale** — vérifier que chaque fournisseur
  résolu correspond à un schéma.
- **Instrumentation de traçage** — attacher un span à chaque résolution.
- **Middleware réservé aux tests** — capturer le graphe de résolution pour une
  assertion de test.

La majorité du code applicatif n'a pas du tout besoin de middleware DI.

## Anti-patrons {#anti-patterns}

- **Mettre de la logique métier dans un middleware DI.** Il s'exécute au
  moment de la construction, pas à chaque appel. Les préoccupations liées aux appels de méthodes relèvent du
  middleware Netron.
- **Effets de bord dans un middleware.** Un middleware doit observer et
  décorer, pas muter l'application. Un middleware qui
  enregistre d'autres fournisseurs est un mauvais signal (*code smell*).
- **Travail asynchrone qui devrait se trouver dans `onStart`.** L'initialisation lourde a sa place
  dans les hooks de cycle de vie où le framework peut l'ordonnancer.
