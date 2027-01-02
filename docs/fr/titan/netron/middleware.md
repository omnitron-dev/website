---
sidebar_position: 3
id: "fr/titan/netron/middleware"
slug: "/fr/docs/titan/netron/middleware"
title: "Middleware RPC"
description: "Encapsulation par appel pour les préoccupations transversales."
locale: "fr"
canonicalId: "titan/netron/middleware"
canonicalSha256: "3a3abdba5158666a"
---

# Middleware RPC {#rpc-middleware}

Le middleware RPC encapsule les appels Netron sur HTTP. Il s'exécute côté serveur, autour de la répartition des appels. Utilisez-le pour les préoccupations transversales qui s'appliquent de manière uniforme : vérifications d'authentification, limitation de débit, traçage, journalisation et métriques.

Le middleware est **une fonctionnalité du transport HTTP**. Le pipeline réside dans `netron/transport/http/middleware/`, et son point d'entrée réel est la classe `MiddlewarePipeline` (`MiddlewarePipeline` dans `netron/transport/http/middleware/pipeline.ts`) — il n'existe ni interface `INetronMiddleware` ni méthode `netron.use()`. Les transports persistants (WebSocket / TCP / Unix) n'instancient **pas** ce pipeline. Ils appellent, lors de la répartition des paquets, la même fonction d'autorisation d'invocation que celle utilisée par le middleware d'authentification HTTP : ACL enregistrées, exigences déclarées des méthodes et refus par défaut optionnel. Le wrapper d'invocation reçoit le contexte d'autorité qui en résulte. Les modèles décrits sur cette page s'appliquent donc lorsque vous exposez vos services sur HTTP. (Le type de *contexte* indépendant du transport utilisé ci-dessous, `NetronMiddlewareContext`, est défini une seule fois dans `NetronMiddlewareContext` dans `netron/transport/http/middleware/types.ts` et réutilisé par l'extension spécifique à HTTP.)

> À ne pas confondre avec le **middleware d'injection de dépendances (DI)**, qui encapsule la résolution du conteneur. Consultez [Middleware DI](../di/middleware.md) pour connaître la différence.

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
- `serviceName` / `methodName` — le service et la méthode invoqués.
- `input` — l'entrée de l'appel ; `result` — la valeur de retour (définie autour de `next()`).
- `error` — défini si la répartition a levé une erreur.
- `metadata` — une `Map<string, unknown>` pour les données propres à l'appel ; le contexte d'authentification et l'en-tête d'autorisation y sont stockés (`ctx.metadata.get('authContext')`).
- `timing` — `{ start, middlewareTimes }`.
- `signal` / `deadline` — `AbortSignal` optionnel et échéance d'invocation locale `performance.now()` partagée avec `getCurrentInvocationContext()`.
- `skipRemaining` — définissez à `true` pour court-circuiter le reste de l'étape.

Le type spécifique à HTTP `HttpMiddlewareContext` étend ce contexte avec `request`, `response`, `route`, `params`, `query`, `body`, `cookies`.

`next()` appelle uniquement le middleware suivant au sein de la **même étape** — `HttpServer` exécute `PRE_PROCESS`, `PRE_INVOKE`, la répartition de la méthode, `POST_INVOKE`, `POST_PROCESS` et `ERROR` comme des passes de pipeline distinctes, de sorte que `next()` n'encapsule jamais la répartition de la méthode. Elle retourne `Promise<void>` (pour les charges utiles de réponse HTTP, `HttpServer` sérialise `(ctx as { output?: unknown }).output`, et non `ctx.result`).

## Enregistrer un middleware {#registering-middleware}

Les middlewares sont enregistrés sur le `MiddlewarePipeline` du serveur HTTP (`httpServer.globalPipeline`), et non sur `Netron`. Le pipeline expose :

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

Chaque enregistrement accepte un `MiddlewareConfig` optionnel (`{ name, priority?, condition?, onError?, services?, methods? }`) et un `MiddlewareStage`. En pratique, le serveur HTTP connecte ses propres middlewares par défaut (identifiant de requête, extraction du jeton, `NetronAuthMiddleware`) ; le code d'amorçage de l'application ajoute les middlewares personnalisés à l'endroit où il construit le transport.

## Étapes et ordre d'exécution {#stages-and-order}

Le pipeline s'exécute en cinq **étapes** (`MiddlewareStage`), et au sein d'une même étape, les middlewares sont ordonnés par `priority` (les plus faibles s'exécutent en premier, valeur par défaut `100`) :

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — tout au début ; le serveur HTTP y enregistre l'identifiant de requête et l'extraction du jeton.
- **`PRE_INVOKE`** — avant l'exécution de la méthode ; l'authentification/autorisation (`NetronAuthMiddleware`), la limitation de débit et la validation ont leur place ici.
- **`POST_INVOKE` / `POST_PROCESS`** — après la répartition ; mise en forme de la réponse, compression, journalisation.
- **`ERROR`** — s'exécute lorsqu'une étape lève une erreur.

Placez les vérifications peu coûteuses avant les plus lourdes (vérification de limitation de débit avant une analyse coûteuse) en leur attribuant une `priority` plus faible.

## Un middleware personnalisé — mesure du temps d'exécution {#a-custom-middleware--timing}

```typescript
import { type MiddlewareFunction, MiddlewareStage } from '@omnitron-dev/titan/netron/transport/http/middleware';

// Because each MiddlewareStage runs as a separate pass (next() does not wrap
// dispatch), measure end-to-end call duration using ctx.timing.start across
// POST_INVOKE (success) and ERROR (failure):
const recordSuccessTiming: MiddlewareFunction = async (ctx, next) => {
  metrics.recordTyped('histogram', 'rpc_duration_ms', {
    app:     'my-api',
    service: ctx.serviceName,
    method:  ctx.methodName,
    outcome: 'ok',
  }, performance.now() - ctx.timing.start);
  await next();
};

const recordErrorTiming: MiddlewareFunction = async (ctx, next) => {
  metrics.recordTyped('histogram', 'rpc_duration_ms', {
    app:     'my-api',
    service: ctx.serviceName,
    method:  ctx.methodName,
    outcome: 'error',
  }, performance.now() - ctx.timing.start);
  await next();
};

pipeline.use(recordSuccessTiming, { name: 'timing-ok', priority: 5 }, MiddlewareStage.POST_INVOKE);
pipeline.use(recordErrorTiming,   { name: 'timing-err', priority: 5 }, MiddlewareStage.ERROR);
```

Titan fournit également des fabriques de middlewares prêtes à l'emploi sur `NetronBuiltinMiddleware` et `HttpBuiltinMiddleware` (`@omnitron-dev/titan/netron/transport/http`) :

| Espace de noms | Assistants middleware prêts à l'emploi |
| --- | --- |
| `NetronBuiltinMiddleware` | `requestId`, `logging`, `metrics`, `tracingMiddleware`, `validationMiddleware`, `rateLimit`, `circuitBreaker`, `timeoutMiddleware`, `retryMiddleware`, `cachingMiddleware`, `authenticationMiddleware`, `authorizationMiddleware`, `compressionMiddleware` (plus les alias `*Middleware`) |
| `HttpBuiltinMiddleware` | `cors`, `compression`, `bodyParserMiddleware`, `securityHeadersMiddleware`, `requestIdMiddleware`, `requestLoggingMiddleware` |

## Politique par méthode via des décorateurs {#per-method-policy-via-decorators}

Les décorateurs de méthode (`@Auth`, `@RateLimit`, `@Cache`) de `@omnitron-dev/titan/decorators` ne sont **pas** des classes de middleware — ils inscrivent des métadonnées `reflect-metadata` sur la méthode (`METHOD_AUTH`, `METHOD_RATE_LIMIT`, `METHOD_CACHE`).

- **`@Auth` (et `@Public({ auth })`)** EST appliqué automatiquement par le middleware d'authentification HTTP de Netron et par le chemin de répartition en ligne sur WebSocket / TCP / Unix.
- **`@RateLimit` et `@Cache` de `@omnitron-dev/titan/decorators`** attachent uniquement des métadonnées dans la version `v0.4.49` — le répartiteur Netron ne les applique **pas** automatiquement. Pour la limitation de débit par méthode, utilisez `@RateLimit` de [`@omnitron-dev/titan-ratelimit`](../modules/ratelimit.mdx) ou `BuiltInPolicies.rateLimit` dans `@Auth({ policies })` ; pour des budgets de requêtes à l'échelle de l'écouteur, configurez `TransportRequestLimiter` / `options.rateLimit` sur le serveur de transport.

```typescript
import { Public, Auth } from '@omnitron-dev/titan/decorators';
import { RateLimit } from '@omnitron-dev/titan-ratelimit';

@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, windowMs: 60_000 })
async dangerousOp() { /* … */ }
```

La politique d'autorisation peut également être exprimée directement sur `@Public` lui-même (`@Public({ auth: { roles: ['admin'], scopes: ['write:users'] } })`).

## Restreindre un middleware à des méthodes spécifiques {#scoping-middleware-to-specific-methods}

Il n'existe pas de décorateur `@Skip`. Pour limiter (ou exclure) un middleware, utilisez les filtres d'enregistrement sur `MiddlewareConfig` — `services` / `methods` (liste de chaînes ou `RegExp`) et `condition` :

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

Le middleware d'authentification intégré (`createAuthMiddleware` / `NetronAuthMiddleware`) accepte également les options `skipServices` / `skipMethods` (`AuthMiddlewareOptions`), et tout middleware peut définir `ctx.skipRemaining` pour court-circuiter le reste de son étape (pris en compte par le pipeline via `ctx.skipRemaining` dans `MiddlewarePipeline`).

## Modifier la requête {#modifying-the-request}

Dans la version `v0.4.49`, `HttpServer.invokeMethod` valide `message.input` après `PRE_PROCESS` et `PRE_INVOKE`, écrase `ctx.input` et transmet la charge utile validée au gestionnaire de service — ainsi, modifier `ctx.input` dans un middleware n'atteint **pas** la méthode de service. Pour transmettre des données dérivées propres à la requête tout au long du pipeline, attachez-les à `ctx.metadata` ; pour normaliser ou supprimer les espaces superflus des arguments RPC, appliquez un schéma Zod `.transform(...)` sur le contrat ou normalisez directement dans le gestionnaire :

```typescript
const attachRequestMeta: MiddlewareFunction = async (ctx, next) => {
  ctx.metadata.set('receivedAt', Date.now());
  await next();
};

pipeline.use(attachRequestMeta, { name: 'request-meta' }, MiddlewareStage.PRE_INVOKE);
```

## Modifier la réponse {#modifying-the-response}

Enregistrez un middleware de mise en forme de réponse dans `MiddlewareStage.POST_INVOKE` (ou `POST_PROCESS`). `HttpServer` sérialise `(ctx as { output?: unknown }).output` dans la réponse HTTP (et non `ctx.result`) :

```typescript
const stamp: MiddlewareFunction = async (ctx, next) => {
  const httpCtx = ctx as { output?: unknown };
  if (typeof httpCtx.output === 'object' && httpCtx.output !== null) {
    httpCtx.output = { ...httpCtx.output, _serverTimeMs: Date.now() };
  }
  await next();
};

pipeline.use(stamp, { name: 'stamp' }, MiddlewareStage.POST_INVOKE);
```

Utile pour les enveloppes de réponse, le marquage de version et l'occultation de données sensibles.

## Interception des erreurs {#error-interception}

Comme `PRE_INVOKE` se termine avant la répartition, un bloc `try { await next(); } catch` dans `PRE_INVOKE` n'intercepte pas les exceptions levées par le gestionnaire. À la place, `HttpServer` assigne la `TitanError` interceptée à `ctx.error` et exécute `MiddlewareStage.ERROR` pour la journalisation, les métriques et les alertes (la réponse HTTP reste formatée à partir de la `TitanError` d'origine interceptée ; `MiddlewareStage.ERROR` observe donc les erreurs plutôt que de réécrire le corps de la réponse dans la version `v0.4.49`) :

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

const observeErrors: MiddlewareFunction = async (ctx, next) => {
  if (ctx.error instanceof TitanError && ctx.error.code === ErrorCode.NOT_FOUND) {
    logger.warn({ service: ctx.serviceName, method: ctx.methodName }, ctx.error.message);
  }
  await next();
};

pipeline.use(observeErrors, { name: 'observe-errors' }, MiddlewareStage.ERROR);
```

## Anti-modèles {#anti-patterns}

- **Appeler `next()` plusieurs fois.** Le résultat est indéfini. Certains middlewares de la chaîne s'exécuteront deux fois ; le client risque de recevoir deux réponses ou une réponse mal formée.
- **Ignorer `next()` selon une condition.** Si vous contournez la méthode, vous devez produire une valeur de retour. Le contournement est le modèle approprié pour un middleware de mise en cache (retourner une valeur en cache) ; pour les gardes, levez plutôt une erreur.
- **Traitements asynchrones longs.** Chaque middleware allonge la durée de l'appel. Gardez vos middlewares rapides ou exécutez le traitement de manière asynchrone après le retour de `next()` (par exemple pour la journalisation asynchrone).
- **Partager un état entre middlewares via des variables globales.** Utilisez `ctx.metadata` — il est propre à chaque appel et isolé.
