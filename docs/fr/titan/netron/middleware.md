---
sidebar_position: 3
id: "fr/titan/netron/middleware"
slug: "/fr/docs/titan/netron/middleware"
title: "Middleware RPC"
description: "Encapsulation par appel pour les préoccupations transversales."
locale: "fr"
canonicalId: "titan/netron/middleware"
canonicalSha256: "86e93258517c74f9"
---

# Middleware RPC {#rpc-middleware}

Le middleware RPC encapsule les appels Netron sur HTTP. Il s'exécute côté serveur, autour de la distribution (`dispatch`). Utilisez-le pour les préoccupations transversales qui s'appliquent de manière uniforme : vérifications d'authentification, limitation de débit (*rate limiting*), traçage, journalisation et métriques.

Le middleware est **une fonctionnalité du transport HTTP**. Le pipeline réside dans `netron/transport/http/middleware/`, et la surface réelle correspond à la classe `MiddlewarePipeline` (`MiddlewarePipeline` dans `netron/transport/http/middleware/pipeline.ts`) — il n'existe ni interface `INetronMiddleware`, ni méthode `netron.use()`. Les transports persistants (WebSocket / TCP / Unix) n'instancie **pas** ce pipeline. Lors de la distribution des paquets, ils appellent la même fonction d'autorisation d'invocation que celle utilisée par le middleware d'authentification HTTP : ACL enregistrées, exigences déclarées par méthode et refus par défaut optionnel. Le wrapper d'invocation reçoit le contexte d'autorité qui en résulte. Les modèles présentés sur cette page s'appliquent donc lorsque vous exposez votre service sur HTTP. (Le type de *contexte* indépendant du transport utilisé ci-dessous, `NetronMiddlewareContext`, est défini une seule fois dans `NetronMiddlewareContext` dans `netron/transport/http/middleware/types.ts` et réutilisé par l'extension spécifique à HTTP.)

> Ne pas confondre avec le **middleware d'injection de dépendances (DI)**, qui encapsule la résolution du conteneur. Consultez [Middleware DI](../di/middleware.md) pour connaître la distinction.

## La fonction middleware {#the-middleware-function}

Un middleware est une simple fonction, et non une classe dotée d'une méthode `handle()` :

```typescript
import {
  type MiddlewareFunction,
  type NetronMiddlewareContext,
  MiddlewareStage,
} from '@omnitron-dev/titan/netron/transport/http/middleware';

const timing: MiddlewareFunction = async (ctx, next) => {
  const t0 = performance.now();
  await next();                       // returns void; result lives on ctx.result
  record(ctx.serviceName, ctx.methodName, performance.now() - t0);
};
```

`ctx` (`NetronMiddlewareContext`) transporte :

- `peer` — le `LocalPeer | RemotePeer` qui traite l'appel.
- `serviceName` / `methodName` — ce qui est invoqué.
- `input` — l'entrée de l'appel ; `result` — la valeur de retour (définie autour de `next()`).
- `error` — défini si la distribution a levé une exception.
- `metadata` — une `Map<string, unknown>` pour les données propres à chaque appel ; le contexte d'authentification et l'en-tête d'autorisation y résident (`ctx.metadata.get('authContext')`).
- `timing` — `{ start, middlewareTimes }`.
- `signal` / `deadline` — un `AbortSignal` optionnel et une échéance locale d'invocation `performance.now()` partagée avec `getCurrentInvocationContext()`.
- `skipRemaining` — définissez sur `true` pour court-circuiter le reste de la phase.

Le contexte spécifique à HTTP, `HttpMiddlewareContext`, étend ceci avec `request`, `response`, `route`, `params`, `query`, `body`, `cookies`.

`next()` invoque le middleware suivant (ou la distribution). Il renvoie `Promise<void>` — il n'y a pas de résultat à retourner ; lisez ou modifiez plutôt `ctx.result`.

## Enregistrement d'un middleware {#registering-middleware}

Le middleware est enregistré sur le `MiddlewarePipeline` du serveur HTTP (`httpServer.globalPipeline`), et non sur `Netron`. Le pipeline expose :

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

Chaque enregistrement accepte un objet `MiddlewareConfig` optionnel (`{ name, priority?, condition?, onError?, services?, methods? }`) ainsi qu'un `MiddlewareStage`. En pratique, le serveur HTTP câble ses propres valeurs par défaut (identifiant de requête, extraction de jeton, `NetronAuthMiddleware`) ; le code d'amorçage de l'application ajoute des middlewares personnalisés là où il construit le transport.

## Phases et ordre d'exécution {#stages-and-order}

Le pipeline s'exécute en cinq **phases** (`MiddlewareStage`), et au sein d'une même phase, les middlewares sont ordonnés par `priority` (la valeur la plus basse s'exécute en premier, `100` par défaut) :

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — la toute première phase ; le serveur HTTP y enregistre l'identifiant de requête et l'extraction de jeton.
- **`PRE_INVOKE`** — avant l'exécution de la méthode ; l'authentification/autorisation (`NetronAuthMiddleware`), la limitation de débit et la validation ont leur place ici.
- **`POST_INVOKE` / `POST_PROCESS`** — après la distribution ; mise en forme de la réponse, compression, journalisation.
- **`ERROR`** — s'exécute lorsqu'une phase lève une exception.

Placez les vérifications peu coûteuses avant les opérations lourdes (vérification de limitation de débit avant une analyse coûteuse) en leur attribuant une `priority` plus faible.

## Un middleware personnalisé — mesure du temps d'exécution {#a-custom-middleware--timing}

```typescript
import { type MiddlewareFunction, MiddlewareStage } from '@omnitron-dev/titan/netron/transport/http/middleware';

const timingMiddleware: MiddlewareFunction = async (ctx, next) => {
  const t0 = performance.now();
  try {
    await next();
    metrics.recordTyped('histogram', 'rpc_duration_ms', {
      app:     'my-api',
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'ok',
    }, performance.now() - t0);
  } catch (e) {
    metrics.recordTyped('histogram', 'rpc_duration_ms', {
      app:     'my-api',
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'error',
    }, performance.now() - t0);
    throw e;
  }
};

pipeline.use(timingMiddleware, { name: 'timing', priority: 5 }, MiddlewareStage.PRE_INVOKE);
```

Titan fournit également des fabriques de middlewares prêtes à l'emploi sur `NetronBuiltinMiddleware` et `HttpBuiltinMiddleware` (`@omnitron-dev/titan/netron/transport/http`) :

| Espace de noms | Helpers de middleware prêts à l'emploi |
| --- | --- |
| `NetronBuiltinMiddleware` | `requestId`, `logging`, `metrics`, `tracingMiddleware`, `validationMiddleware`, `rateLimit`, `circuitBreaker`, `timeoutMiddleware`, `retryMiddleware`, `cachingMiddleware`, `authenticationMiddleware`, `authorizationMiddleware`, `compressionMiddleware` (ainsi que les alias `*Middleware`) |
| `HttpBuiltinMiddleware` | `cors`, `compression`, `bodyParserMiddleware`, `securityHeadersMiddleware`, `requestIdMiddleware`, `requestLoggingMiddleware` |

## Politique par méthode via les décorateurs {#per-method-policy-via-decorators}

Les décorateurs de méthode (`@Auth`, `@RateLimit`, `@Cache`) issus de `@omnitron-dev/titan/decorators` ne sont **pas** des classes de middleware — ils inscrivent des métadonnées `reflect-metadata` sur la méthode (`METHOD_AUTH`, `METHOD_RATE_LIMIT`, `METHOD_CACHE`).

- **`@Auth` (et `@Public({ auth })`)** EST appliqué automatiquement par le middleware d'authentification HTTP de Netron et par le chemin de distribution en ligne sur WebSocket / TCP / Unix.
- **`@RateLimit` et `@Cache` de `@omnitron-dev/titan/decorators`** attachent uniquement des métadonnées dans la version `v0.4.46` — le répartiteur Netron ne les applique **pas** automatiquement. Pour une limitation de débit par méthode, utilisez `@RateLimit` de [`@omnitron-dev/titan-ratelimit`](../modules/ratelimit.mdx) ou `BuiltInPolicies.rateLimit` à l'intérieur de `@Auth({ policies })` ; pour les budgets de requêtes à l'échelle de l'écouteur, configurez `TransportRequestLimiter` / `options.rateLimit` sur le serveur de transport.

```typescript
import { Public, Auth } from '@omnitron-dev/titan/decorators';
import { RateLimit } from '@omnitron-dev/titan-ratelimit';

@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, windowMs: 60_000 })
async dangerousOp() { /* … */ }
```

La politique d'autorisation peut également être exprimée directement en ligne sur `@Public` lui-même (`@Public({ auth: { roles: ['admin'], scopes: ['write:users'] } })`).

## Limitation d'un middleware à des méthodes spécifiques {#scoping-middleware-to-specific-methods}

Il n'existe pas de décorateur `@Skip`. Pour restreindre (ou exclure) un middleware, utilisez les filtres d'enregistrement sur `MiddlewareConfig` — `services` / `methods` (liste de chaînes ou `RegExp`) et `condition` :

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

Le middleware d'authentification intégré (`createAuthMiddleware` / `NetronAuthMiddleware`) accepte également les options `skipServices` / `skipMethods` (`AuthMiddlewareOptions`), et n'importe quel middleware peut définir `ctx.skipRemaining` pour court-circuiter le reste de sa phase (pris en compte par le pipeline au niveau de `ctx.skipRemaining` dans `MiddlewarePipeline`).

## Modification de la requête {#modifying-the-request}

Un middleware peut muter `ctx.input` avant d'appeler `next()` — par exemple pour normaliser l'entrée ou injecter des données dérivées :

```typescript
const trim: MiddlewareFunction = async (ctx, next) => {
  if (Array.isArray(ctx.input)) {
    ctx.input = ctx.input.map(a => typeof a === 'string' ? a.trim() : a);
  }
  await next();
};
```

Mutez avec parcimonie. La validation par méthode est plus adaptée aux règles de contenu ; le middleware doit se charger des transformations transversales (normalisation, suppression des espaces superflus, conversion vers une forme canonique).

## Modification de la réponse {#modifying-the-response}

`next()` exécute la distribution et renseigne `ctx.result` ; transformez-le ensuite :

```typescript
const stamp: MiddlewareFunction = async (ctx, next) => {
  await next();
  if (typeof ctx.result === 'object' && ctx.result !== null) {
    ctx.result = { ...ctx.result, _serverTimeMs: Date.now() };
  }
};
```

Utile pour les enveloppes de réponse, l'horodatage de version ou le caviardage de données sensibles.

## Interception des erreurs {#error-interception}

Les erreurs de distribution remontent sous la forme d'une exception levée par `next()` (et sont également définies sur `ctx.error`). Modèle courant :

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

const mapErrors: MiddlewareFunction = async (ctx, next) => {
  try {
    await next();
  } catch (e) {
    if (e instanceof TitanError && e.code === ErrorCode.NOT_FOUND) {
      // Convert framework NOT_FOUND error to project-specific shape.
      throw new ProjectNotFoundError(e.message, { /* … */ });
    }
    throw e;
  }
};
```

Évitez d'absorber les erreurs. Les erreurs qu'un middleware supprime deviennent des échecs silencieux ; le client reçoit alors une réponse réussie dépourvue de résultat réel.

## Anti-patterns {#anti-patterns}

- **Appeler `next()` plus d'une fois.** Le résultat est indéfini. Certains middlewares de la chaîne s'exécuteront deux fois ; le client risque de recevoir deux réponses ou une réponse malformée.
- **Ignorer `next()` selon une condition.** Si vous contournez la méthode, vous devez produire une valeur de retour. Le contournement convient au middleware de mise en cache (renvoyer une valeur en cache) ; pour les gardes, levez plutôt une erreur.
- **Tâches asynchrones de longue durée.** Chaque middleware prolonge la durée de l'appel. Gardez vos middlewares rapides ou exécutez le traitement de manière asynchrone après le retour de `next()` (par exemple, journalisation asynchrone).
- **Partager un état entre middlewares via des variables globales.** Utilisez `ctx.metadata` — il est propre à chaque appel et isolé.
