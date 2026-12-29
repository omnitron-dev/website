---
sidebar_position: 3
id: "fr/titan/netron/middleware"
slug: "/fr/docs/titan/netron/middleware"
title: "Middleware RPC"
description: "Enveloppement par appel pour les préoccupations transversales."
locale: "fr"
canonicalId: "titan/netron/middleware"
canonicalSha256: "a5b6c4846798488b"
---

# Middleware RPC {#rpc-middleware}

Le middleware RPC enveloppe les appels Netron via HTTP. Il s'exécute côté
serveur, autour du dispatch. Utilisez-le pour les préoccupations transversales
qui s'appliquent de manière uniforme : vérifications d'authentification,
limitation de débit, traçage, journalisation et métriques.

Le middleware est **une fonctionnalité du transport HTTP**. Le pipeline se
trouve dans `netron/transport/http/middleware/`, et l'interface réelle est la
classe `MiddlewarePipeline` (`MiddlewarePipeline` dans `netron/transport/http/middleware/pipeline.ts`) — il n'existe ni interface
`INetronMiddleware` ni méthode `netron.use()`. Les transports persistants
(WebSocket / TCP / Unix) n'instancie**nt pas** ce pipeline. Ils appellent, lors
du dispatch des paquets, la même fonction d'autorisation d'invocation que celle
utilisée par le middleware d'authentification HTTP : listes de contrôle d'accès
(ACL) enregistrées, exigences déclarées par les méthodes et refus par défaut
optionnel. L'enveloppe d'invocation reçoit le contexte d'autorité résultant.
Les modèles présentés sur cette page s'appliquent donc lorsque vous exposez vos
services via HTTP. (Le type de *contexte* indépendant du transport utilisé
ci-dessous, `NetronMiddlewareContext`, est défini une seule fois dans
`NetronMiddlewareContext` dans `netron/transport/http/middleware/types.ts` et réutilisé par l'extension spécifique à HTTP.)

> Ne pas confondre avec le **middleware DI**, qui enveloppe la résolution du
> conteneur. Consultez [Middleware DI](../di/middleware.md) pour connaître la
> distinction.

## La fonction middleware {#the-middleware-function}

Un middleware est une simple fonction, et non une classe dotée d'une méthode
`handle()` :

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
- `error` — défini si le dispatch a levé une exception.
- `metadata` — une `Map<string, unknown>` pour les données propres à l'appel ; le
  contexte d'authentification et l'en-tête d'autorisation y résident
  (`ctx.metadata.get('authContext')`).
- `timing` — `{ start, middlewareTimes }`.
- `skipRemaining` — définissez à `true` pour court-circuiter le reste de l'étape.

Le type spécifique à HTTP `HttpMiddlewareContext` étend ce contexte avec
`request`, `response`, `route`, `params`, `query`, `body` et `cookies`.

`next()` invoque le middleware suivant (ou le dispatch). Elle retourne
`Promise<void>` — il n'y a pas de résultat à retourner ; lisez et modifiez
`ctx.result` à la place.

## Enregistrement d'un middleware {#registering-middleware}

Le middleware est enregistré sur le `MiddlewarePipeline` du serveur HTTP
(`httpServer.globalPipeline`), et non sur `Netron`. Le pipeline expose :

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

Chaque enregistrement accepte un `MiddlewareConfig` optionnel
(`{ name, priority?, condition?, onError?, services?, methods? }`) ainsi qu'un
`MiddlewareStage`. En pratique, le serveur HTTP configure ses propres éléments
par défaut (identifiant de requête, extraction de jeton, `NetronAuthMiddleware`) ;
le code d'amorçage de l'application ajoute les middlewares personnalisés à
l'endroit où il construit le transport.

## Étapes et ordre d'exécution {#stages-and-order}

Le pipeline s'exécute en cinq **étapes** (`MiddlewareStage`) et, au sein d'une
même étape, les middlewares sont ordonnés par `priority` (la valeur la plus
basse s'exécute en premier, `100` par défaut) :

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — la plus précoce ; le serveur HTTP y enregistre
  l'identifiant de requête et l'extraction de jeton.
- **`PRE_INVOKE`** — avant l'exécution de la méthode ; l'authentification et
  l'autorisation (`NetronAuthMiddleware`), la limitation de débit et la
  validation y ont leur place.
- **`POST_INVOKE` / `POST_PROCESS`** — après le dispatch ; mise en forme de la
  réponse, compression, journalisation.
- **`ERROR`** — s'exécute lorsqu'une étape lève une exception.

Placez les vérifications peu coûteuses avant les opérations lourdes (vérification
de la limite de débit avant une analyse coûteuse) en leur attribuant une
`priority` plus faible.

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

Titan fournit également des fabriques de middlewares prêtes à l'emploi sur
`NetronBuiltinMiddleware` et `HttpBuiltinMiddleware`
(`@omnitron-dev/titan/netron/transport/http`) :

| Espace de noms | Assistants de middleware prêts à l'emploi |
| --- | --- |
| `NetronBuiltinMiddleware` | `requestId`, `logging`, `metrics`, `tracingMiddleware`, `validationMiddleware`, `rateLimit`, `circuitBreaker`, `timeoutMiddleware`, `retryMiddleware`, `cachingMiddleware`, `authenticationMiddleware`, `authorizationMiddleware`, `compressionMiddleware` (ainsi que les alias `*Middleware`) |
| `HttpBuiltinMiddleware` | `cors`, `compression`, `bodyParserMiddleware`, `securityHeadersMiddleware`, `requestIdMiddleware`, `requestLoggingMiddleware` |

## Politiques par méthode via les décorateurs {#per-method-policy-via-decorators}

Les décorateurs de méthode (`@Auth`, `@RateLimit`, `@Cache`) issus de
`@omnitron-dev/titan/decorators` ne sont **pas** des classes de middleware —
ils appliquent des métadonnées `reflect-metadata` sur la méthode
(`METHOD_AUTH`, `METHOD_RATE_LIMIT`, `METHOD_CACHE`).

- **`@Auth` (et `@Public({ auth })`)** EST appliqué automatiquement par le
  middleware d'authentification HTTP de Netron et par le chemin de dispatch
  en ligne sur WebSocket / TCP / Unix.
- **`@RateLimit` et `@Cache` issus de `@omnitron-dev/titan/decorators`**
  attachent uniquement des métadonnées dans la version `v0.4.43` — le
  répartiteur Netron ne les applique **pas** automatiquement. Pour la limitation
  de débit par méthode, utilisez `@RateLimit` depuis
  [`@omnitron-dev/titan-ratelimit`](../modules/ratelimit.mdx) ou
  `BuiltInPolicies.rateLimit` à l'intérieur de `@Auth({ policies })` ; pour des
  budgets de requêtes à l'échelle de l'écouteur, configurez
  `TransportRequestLimiter` / `options.rateLimit` sur le serveur de transport.

```typescript
import { Public, Auth } from '@omnitron-dev/titan/decorators';
import { RateLimit } from '@omnitron-dev/titan-ratelimit';

@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, windowMs: 60_000 })
async dangerousOp() { /* … */ }
```

La politique d'autorisation peut également être exprimée directement dans
`@Public` (`@Public({ auth: { roles: ['admin'], scopes: ['write:users'] } })`).

## Cibler des méthodes spécifiques avec un middleware {#scoping-middleware-to-specific-methods}

Il n'existe pas de décorateur `@Skip`. Pour restreindre (ou exclure) un
middleware, utilisez les filtres d'enregistrement sur `MiddlewareConfig` —
`services` / `methods` (liste de chaînes ou `RegExp`) et `condition` :

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

Le middleware d'authentification intégré (`createAuthMiddleware` /
`NetronAuthMiddleware`) accepte également les options
`skipServices` / `skipMethods` (`AuthMiddlewareOptions`), et tout middleware
peut définir `ctx.skipRemaining` pour court-circuiter le reste de son étape
(pris en compte par le pipeline via `ctx.skipRemaining` dans `MiddlewarePipeline`).

## Modification de la requête {#modifying-the-request}

Un middleware peut modifier `ctx.input` avant d'appeler `next()` — par exemple
pour normaliser les données d'entrée ou injecter des données dérivées :

```typescript
const trim: MiddlewareFunction = async (ctx, next) => {
  if (Array.isArray(ctx.input)) {
    ctx.input = ctx.input.map(a => typeof a === 'string' ? a.trim() : a);
  }
  await next();
};
```

Modifiez les données avec parcimonie. La validation par méthode est plus adaptée
aux règles métier sur le contenu ; le middleware doit prendre en charge les
transformations transversales (normalisation, suppression des espaces superflus,
conversion vers une forme canonique).

## Modification de la réponse {#modifying-the-response}

`next()` exécute le dispatch et renseigne `ctx.result` ; transformez-le
ensuite :

```typescript
const stamp: MiddlewareFunction = async (ctx, next) => {
  await next();
  if (typeof ctx.result === 'object' && ctx.result !== null) {
    ctx.result = { ...ctx.result, _serverTimeMs: Date.now() };
  }
};
```

Utile pour les enveloppes de réponse, l'ajout de version et le masquage de
données sensibles.

## Interception des erreurs {#error-interception}

Les erreurs de dispatch se manifestent sous forme d'exceptions levées par
`next()` (et sont également enregistrées dans `ctx.error`). Modèle courant :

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

Évitez d'étouffer les erreurs. Les erreurs qu'un middleware supprime deviennent
des échecs silencieux ; le client reçoit alors une réponse réussie dépourvue de
résultat réel.

## Anti-modèles {#anti-patterns}

- **Appeler `next()` plus d'une fois.** Le comportement résultant est indéfini.
  Certains middlewares de la chaîne s'exécuteront deux fois ; le client risque
  de recevoir deux réponses ou une réponse malformée.
- **Ignorer `next()` selon une condition.** Si vous contournez l'exécution de
  la méthode, vous devez produire une valeur de retour. Le contournement est
  adapté à un middleware de mise en cache (retourner une valeur en cache) ; pour
  des gardes, levez plutôt une erreur.
- **Traitements asynchrones de longue durée.** Chaque middleware allonge la
  durée de l'appel. Gardez vos middlewares rapides ou exécutez le traitement de
  manière asynchrone après le retour de `next()` (par exemple, journalisation
  asynchrone).
- **Partager un état entre middlewares via des variables globales.** Utilisez
  `ctx.metadata` — cet objet est propre à chaque appel et isolé.
