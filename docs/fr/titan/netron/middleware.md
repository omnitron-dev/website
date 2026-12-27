---
sidebar_position: 3
id: "fr/titan/netron/middleware"
slug: "/fr/docs/titan/netron/middleware"
title: "Middleware RPC"
description: "Encapsulation par appel pour les préoccupations transversales."
locale: "fr"
canonicalId: "titan/netron/middleware"
canonicalSha256: "ecf71613ca05ed8b"
---

# Middleware RPC {#rpc-middleware}

Le middleware RPC encapsule les appels Netron sur HTTP. Il s'exécute côté serveur, autour de la distribution des appels (dispatch). Utilisez-le pour les préoccupations transversales qui s'appliquent de manière uniforme : vérifications d'authentification, limitation de débit (rate limiting), traçage, journalisation et métriques.

Le middleware est **une fonctionnalité du transport HTTP**. Le pipeline se trouve dans `netron/transport/http/middleware/`, et la véritable interface exposée est la classe `MiddlewarePipeline` (`MiddlewarePipeline` dans `netron/transport/http/middleware/pipeline.ts`) — il n'existe ni interface `INetronMiddleware`, ni méthode `netron.use()`. Les transports persistants (WebSocket / TCP / Unix) n'instancient **pas** ce pipeline. Ils appellent lors de la distribution des paquets la même fonction d'autorisation d'invocation que celle utilisée par le middleware d'authentification HTTP : ACL enregistrées, exigences déclarées sur les méthodes et refus par défaut optionnel. L'enveloppe d'invocation reçoit le contexte d'autorité qui en résulte. Les modèles présentés sur cette page s'appliquent donc lorsque vous servez via HTTP. (Le type de *contexte* agnostique au transport utilisé ci-dessous, `NetronMiddlewareContext`, est défini une seule fois via `NetronMiddlewareContext` dans `netron/transport/http/middleware/types.ts` et réutilisé par l'extension spécifique à HTTP.)

> À ne pas confondre avec le **middleware d'injection de dépendances (DI)**, qui encapsule la résolution du conteneur. Consultez [Middleware DI](../di/middleware.md) pour connaître la distinction.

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
- `error` — défini si la distribution de l'appel a levé une exception.
- `metadata` — une `Map<string, unknown>` pour les données propres à chaque appel ; le contexte d'authentification et l'en-tête d'autorisation s'y trouvent (`ctx.metadata.get('authContext')`).
- `timing` — `{ start, middlewareTimes }`.
- `skipRemaining` — définissez sur `true` pour court-circuiter le reste de l'étape.

Le type `HttpMiddlewareContext`, spécifique à HTTP, étend ce contexte avec `request`, `response`, `route`, `params`, `query`, `body`, `cookies`.

`next()` invoque le middleware suivant (ou la distribution de l'appel). Elle renvoie `Promise<void>` — il n'y a aucune valeur à retourner ; lisez et écrivez plutôt dans `ctx.result`.

## Enregistrement d'un middleware {#registering-middleware}

Le middleware s'enregistre sur le `MiddlewarePipeline` du serveur HTTP, et non sur `Netron`. Le pipeline expose :

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

Chaque enregistrement accepte un objet `MiddlewareConfig` optionnel (`{ name, priority?, condition?, onError?, services?, methods? }`) ainsi qu'un `MiddlewareStage`. En pratique, le serveur HTTP câble ses propres middlewares par défaut (identifiant de requête, extraction de jeton, `NetronAuthMiddleware`) ; le code d'amorçage de l'application ajoute les middlewares personnalisés à l'endroit où il construit le transport.

## Étapes et ordre d'exécution {#stages-and-order}

Le pipeline s'exécute en cinq **étapes** (`MiddlewareStage`), et au sein d'une même étape, les middlewares sont ordonnés selon `priority` (la valeur la plus faible s'exécute en premier, `100` par défaut) :

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — tout au début ; le serveur HTTP y enregistre l'identifiant de requête et l'extraction de jeton.
- **`PRE_INVOKE`** — avant l'exécution de la méthode ; l'authentification/autorisation (`NetronAuthMiddleware`), la limitation de débit et la validation ont leur place ici.
- **`POST_INVOKE` / `POST_PROCESS`** — après la distribution de l'appel ; mise en forme de la réponse, compression, journalisation.
- **`ERROR`** — s'exécute lorsqu'une étape lève une exception.

Placez les vérifications peu coûteuses avant les plus lourdes (par exemple, la consultation de la limite de débit avant une analyse complexe) en leur attribuant une valeur de `priority` plus faible.

## Un middleware personnalisé — mesure de temps {#a-custom-middleware--timing}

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

Titan fournit également des fabriques prêtes à l'emploi sur `NetronBuiltinMiddleware` (métriques, journalisation, disjoncteur, nouvelles tentatives, mise en cache, …) et `HttpBuiltinMiddleware` (CORS, compression, analyse du corps de requête, en-têtes de sécurité).

## Politique par méthode via des décorateurs {#per-method-policy-via-decorators}

Les décorateurs de méthode (`@Auth`, `@RateLimit`, `@Cache`) ne sont **pas** des classes de middleware — ils inscrivent des métadonnées `reflect-metadata` sur la méthode (le décorateur `Auth` dans `decorators/core.ts`, `:805`, `:822`, enregistrant `METHOD_AUTH` / `METHOD_RATE_LIMIT` / `METHOD_CACHE`). Le middleware d'authentification (et, sur WS/TCP, le chemin de distribution en ligne) lit ces métadonnées et les applique :

```typescript
@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, window: 60_000 })
async dangerousOp() { /* … */ }
```

La même politique peut être exprimée directement dans `@Public` (`@Public({ auth: { roles: ['admin'] }, rateLimit: { limit: 5, window: 60_000 } })`) ; les décorateurs autonomes permettent simplement de séparer visuellement les préoccupations.

Dans les deux cas, l'application s'effectue *à l'intérieur* de l'étape d'authentification/limitation de débit du pipeline (ou en ligne sur WS/TCP) — il n'y a pas d'instance de middleware distincte par méthode. L'étape globale assure le travail principal (valider le jeton, résoudre l'utilisateur) ; les métadonnées du décorateur fournissent la politique spécifique.

## Cibler un middleware sur des méthodes spécifiques {#scoping-middleware-to-specific-methods}

Il n'existe pas de décorateur `@Skip`. Pour restreindre (ou exclure) un middleware, utilisez les filtres d'enregistrement sur `MiddlewareConfig` — `services` / `methods` (liste de chaînes ou `RegExp`) et `condition` :

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

Le middleware d'authentification intégré (`createAuthMiddleware` / `NetronAuthMiddleware`) accepte également les options `skipServices` / `skipMethods` (`AuthMiddlewareOptions`), et tout middleware peut définir `ctx.skipRemaining` pour court-circuiter le reste de son étape (pris en compte par le pipeline via `ctx.skipRemaining` dans `MiddlewarePipeline`).

## Modification de la requête {#modifying-the-request}

Un middleware peut modifier `ctx.input` avant d'appeler `next()` — par exemple pour normaliser les données d'entrée ou injecter des données dérivées :

```typescript
const trim: MiddlewareFunction = async (ctx, next) => {
  if (Array.isArray(ctx.input)) {
    ctx.input = ctx.input.map(a => typeof a === 'string' ? a.trim() : a);
  }
  await next();
};
```

Modifiez les données avec parcimonie. Une validation par méthode convient mieux aux règles de contenu ; le middleware doit se limiter aux transformations transversales (normalisation, suppression des espaces superflus, conversion vers une forme canonique).

## Modification de la réponse {#modifying-the-response}

`next()` exécute la distribution de l'appel et renseigne `ctx.result` ; transformez le résultat ensuite :

```typescript
const stamp: MiddlewareFunction = async (ctx, next) => {
  await next();
  if (typeof ctx.result === 'object' && ctx.result !== null) {
    ctx.result = { ...ctx.result, _serverTimeMs: Date.now() };
  }
};
```

Utile pour les enveloppes de réponse, l'ajout d'un numéro de version ou l'occultation de données sensibles.

## Interception des erreurs {#error-interception}

Les erreurs de distribution se manifestent par une exception levée par `next()` (et sont également enregistrées dans `ctx.error`). Modèle courant :

```typescript
const mapErrors: MiddlewareFunction = async (ctx, next) => {
  try {
    await next();
  } catch (e) {
    if (e instanceof NotFoundError) {
      // Convert framework error to project-specific shape.
      throw new ProjectNotFoundError(e.message, { /* … */ });
    }
    throw e;
  }
};
```

Évitez d'étouffer les erreurs. Celles qu'un middleware supprime deviennent des échecs silencieux ; le client reçoit une réponse indiquant un succès sans véritable résultat.

## Anti-modèles {#anti-patterns}

- **Appeler `next()` plus d'une fois.** Le comportement est indéfini. Certains middlewares de la chaîne s'exécuteront deux fois ; le client risque de recevoir deux réponses ou une réponse malformée.
- **Ignorer `next()` selon une condition.** Si vous court-circuitez la méthode, vous devez produire une valeur de retour. Le court-circuit est adapté au middleware de mise en cache (renvoyer une valeur en cache) ; pour les gardes, levez plutôt une exception.
- **Traitements asynchrones longs.** Chaque middleware allonge la durée de l'appel. Gardez vos middlewares rapides ou exécutez le traitement de manière asynchrone après le retour de `next()` (par exemple pour la journalisation asynchrone).
- **Partager un état entre middlewares via des variables globales.** Utilisez `ctx.metadata` — il est propre à chaque appel et isolé.
