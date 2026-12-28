---
sidebar_position: 3
id: "fr/titan/netron/middleware"
slug: "/fr/docs/titan/netron/middleware"
title: "Middleware RPC"
description: "Enrobage par appel pour les préoccupations transversales."
locale: "fr"
canonicalId: "titan/netron/middleware"
canonicalSha256: "dcd77b3bb2a25a96"
---

# Middleware RPC {#rpc-middleware}

Le middleware RPC enveloppe les appels Netron sur HTTP. Il s'exécute côté
serveur, autour du dispatch. Utilisez-le pour les préoccupations transversales
qui s'appliquent uniformément — vérifications d'authentification, limitation de débit, traçage, journalisation, métriques.

Le middleware est **une fonctionnalité du transport HTTP**. Le pipeline réside dans
`netron/transport/http/middleware/`, et la surface réelle est la classe
`MiddlewarePipeline` (`MiddlewarePipeline` dans `netron/transport/http/middleware/pipeline.ts`) — il n'existe pas
d'interface `INetronMiddleware` ni de méthode `netron.use()`. Les
transports persistants (WebSocket / TCP / Unix) n'instancient **pas**
ce pipeline. Ils appellent la même fonction d'autorisation d'invocation lors du dispatch
des paquets que celle utilisée par le middleware d'authentification HTTP : ACL enregistrées, exigences
de méthode déclarées et refus par défaut optionnel. Le wrapper d'invocation reçoit
le contexte d'autorité qui en résulte. Les modèles présentés sur cette page s'appliquent donc lorsque vous servez
via HTTP. (Le type de *contexte* indépendant du transport utilisé ci-dessous,
`NetronMiddlewareContext`, est défini une seule fois dans
`NetronMiddlewareContext` dans `netron/transport/http/middleware/types.ts` et réutilisé par l'extension spécifique à HTTP.)

> À ne pas confondre avec le **middleware DI**, qui enveloppe la résolution
> du conteneur. Consultez [Middleware DI](../di/middleware.md) pour connaître la
> distinction.

## La fonction middleware {#the-middleware-function}

Un middleware est une simple fonction, et non une classe avec `handle()` :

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
- `metadata` — une `Map<string, unknown>` pour les données par appel ; le contexte
  d'authentification et l'en-tête d'autorisation y résident
  (`ctx.metadata.get('authContext')`).
- `timing` — `{ start, middlewareTimes }`.
- `skipRemaining` — définissez à `true` pour court-circuiter le reste de la phase.

Le `HttpMiddlewareContext` spécifique à HTTP étend cela avec `request`,
`response`, `route`, `params`, `query`, `body`, `cookies`.

`next()` invoque le middleware suivant (ou le dispatch). Il renvoie
`Promise<void>` — il n'y a pas de résultat à retourner ; lisez/écrivez `ctx.result`
à la place.

## Enregistrement de middleware {#registering-middleware}

Le middleware est enregistré sur le `MiddlewarePipeline` du serveur HTTP,
et non sur `Netron`. Le pipeline expose :

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

Chaque enregistrement accepte un `MiddlewareConfig` optionnel
(`{ name, priority?, condition?, onError?, services?, methods? }`) et
un `MiddlewareStage`. En pratique, le serveur HTTP câble ses propres
valeurs par défaut (identifiant de requête, extraction de jeton, `NetronAuthMiddleware`) ;
le code d'amorçage de l'application ajoute des middlewares personnalisés là où il construit le
transport.

## Phases et ordre {#stages-and-order}

Le pipeline s'exécute en cinq **phases** (`MiddlewareStage`), et au sein d'une
phase, les middlewares sont ordonnés par `priority` (la plus petite s'exécute en premier, par défaut
`100`) :

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — la plus précoce ; le serveur HTTP y enregistre l'identifiant de requête
  et l'extraction de jeton.
- **`PRE_INVOKE`** — avant l'exécution de la méthode ; l'authentification/autorisation
  (`NetronAuthMiddleware`), la limitation de débit et la validation y ont leur place.
- **`POST_INVOKE` / `POST_PROCESS`** — après le dispatch ; mise en forme de la réponse,
  compression, journalisation.
- **`ERROR`** — s'exécute lorsqu'une phase lève une exception.

Placez les vérifications peu coûteuses avant les plus coûteuses (vérification de limite de débit avant une
analyse lourde) en leur attribuant une `priority` plus basse.

## Un middleware personnalisé — chronométrage {#a-custom-middleware--timing}

```typescript
import { type MiddlewareFunction, MiddlewareStage } from '@omnitron-dev/titan/netron/transport/http/middleware';

const timingMiddleware: MiddlewareFunction = async (ctx, next) => {
  const t0 = performance.now();
  try {
    await next();
    metrics.histogram('rpc.duration_ms', {
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'ok',
    }).observe(performance.now() - t0);
  } catch (e) {
    metrics.histogram('rpc.duration_ms', {
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'error',
    }).observe(performance.now() - t0);
    throw e;
  }
};

pipeline.use(timingMiddleware, { name: 'timing', priority: 5 }, MiddlewareStage.PRE_INVOKE);
```

Titan fournit également des fabriques de middlewares prêtes à l'emploi sur `NetronBuiltinMiddleware`
et `HttpBuiltinMiddleware` (`@omnitron-dev/titan/netron/transport/http`) :

| Espace de noms | Assistants de middleware prêts à l'emploi |
| --- | --- |
| `NetronBuiltinMiddleware` | `requestId`, `logging`, `metrics`, `tracingMiddleware`, `validationMiddleware`, `rateLimit`, `circuitBreaker`, `timeoutMiddleware`, `retryMiddleware`, `cachingMiddleware` |
| `HttpBuiltinMiddleware` | `cors`, `compression`, `bodyParserMiddleware`, `securityHeadersMiddleware`, `requestIdMiddleware`, `requestLoggingMiddleware` |

## Politique par méthode via des décorateurs {#per-method-policy-via-decorators}

Les décorateurs de méthode (`@Auth`, `@RateLimit`, `@Cache`) ne sont **pas** des
classes de middleware — ils apposent des `reflect-metadata` sur la méthode
(le décorateur `Auth` dans `decorators/core.ts`, `:805`, `:822`, stockant `METHOD_AUTH` /
`METHOD_RATE_LIMIT` / `METHOD_CACHE`). Le middleware d'authentification (et, sur
WS/TCP, le chemin de dispatch en ligne) lit ces métadonnées et les applique :

```typescript
@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, window: 60_000 })
async dangerousOp() { /* … */ }
```

La même politique peut être exprimée directement en ligne sur `@Public` lui-même
(`@Public({ auth: { roles: ['admin'] }, rateLimit: { limit: 5, window: 60_000 } })`) ;
les décorateurs autonomes permettent simplement de séparer visuellement les préoccupations.

Dans les deux cas, l'application s'exécute *à l'intérieur* de l'étape d'authentification/limitation de débit du
pipeline (ou en ligne sur WS/TCP) — il n'y a pas d'instance de middleware par méthode
distincte. L'étape globale fait le gros du travail (valider le
jeton, résoudre l'utilisateur) ; les métadonnées du décorateur fournissent la
politique spécifique.

## Cibler un middleware sur des méthodes spécifiques {#scoping-middleware-to-specific-methods}

Il n'y a pas de décorateur `@Skip`. Pour limiter (ou exclure) un middleware, utilisez
les filtres d'enregistrement sur `MiddlewareConfig` — `services` /
`methods` (liste de chaînes ou `RegExp`) et `condition` :

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

Le middleware d'authentification intégré (`createAuthMiddleware` /
`NetronAuthMiddleware`) accepte également les options
`skipServices` / `skipMethods` (`AuthMiddlewareOptions`), et n'importe quel
middleware peut définir `ctx.skipRemaining` pour court-circuiter le reste de sa
phase (honoré par le pipeline à `ctx.skipRemaining` dans `MiddlewarePipeline`).

## Modifier la requête {#modifying-the-request}

Un middleware peut muter `ctx.input` avant d'appeler `next()` — par
exemple pour normaliser l'entrée ou injecter des données dérivées :

```typescript
const trim: MiddlewareFunction = async (ctx, next) => {
  if (Array.isArray(ctx.input)) {
    ctx.input = ctx.input.map(a => typeof a === 'string' ? a.trim() : a);
  }
  await next();
};
```

Mutez avec parcimonie. La validation par méthode convient mieux aux
règles de contenu ; les middlewares doivent gérer les transformations transversales
(normalisation, suppression des espaces superflus, conversion vers une forme canonique).

## Modifier la réponse {#modifying-the-response}

`next()` exécute le dispatch et renseigne `ctx.result` ; transformez-le après :

```typescript
const stamp: MiddlewareFunction = async (ctx, next) => {
  await next();
  if (typeof ctx.result === 'object' && ctx.result !== null) {
    ctx.result = { ...ctx.result, _serverTimeMs: Date.now() };
  }
};
```

Utile pour les enveloppes de réponse, l'estampillage de version, le masquage.

## Interception d'erreurs {#error-interception}

Les erreurs de dispatch remontent sous forme d'exception levée par `next()` (et sont également définies sur
`ctx.error`). Modèle courant :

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

Évitez d'étouffer les erreurs. Les erreurs qu'un middleware supprime deviennent des échecs
silencieux ; le client voit une réponse réussie qui ne contient aucun résultat
réel.

## Anti-modèles {#anti-patterns}

- **Appeler `next()` plus d'une fois.** Le résultat est indéfini.
  Certains middlewares de la chaîne s'exécuteront deux fois ; le client peut recevoir
  deux réponses ou une réponse malformée.
- **Ignorer `next()` selon une condition.** Si vous court-circuitez la
  méthode, vous devez produire une valeur de retour. Le court-circuit est le bon
  modèle pour un middleware de mise en cache (retourner une valeur en cache) ; pour
  des gardes, levez plutôt une erreur.
- **Traitements asynchrones longs.** Chaque middleware allonge la durée
  de l'appel. Gardez les middlewares rapides ou exécutez le traitement de façon asynchrone après
  le retour de `next()` (par exemple une journalisation asynchrone).
- **Partager l'état entre middlewares via des variables globales.** Utilisez
  `ctx.metadata` — il est propre à chaque appel et isolé.
