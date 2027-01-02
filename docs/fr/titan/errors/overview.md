---
sidebar_position: 1
id: "fr/titan/errors/overview"
slug: "/fr/docs/titan/errors/overview"
title: "Erreurs"
description: "Un système d'erreurs typées reposant sur TitanError, les codes de statut HTTP et des fabriques pilotées par ErrorCode."
locale: "fr"
canonicalId: "titan/errors/overview"
canonicalSha256: "879aeec551b16d33"
---

# Erreurs {#errors}

Dans Titan, les erreurs sont des **valeurs** — des instances de `TitanError` (ou de l'une de ses sous-classes spécialisées) portant un code, un statut de type HTTP, un message et un objet structuré `details`. Elles sont sérialisées à travers Netron tout en conservant leur identité.

Cette page constitue le point d'entrée. Retrouvez plus de détails dans :

- [Hiérarchie](./hierarchy.md) — chaque classe d'erreur.
- [Fabriques](./factories.md) — les espaces de noms `Errors`, `NetronErrors`, `HttpErrors` et `AuthErrors`.
- [Classification](./classification.md) — le découpage des erreurs pour la télémétrie et la résilience.

## La classe de base — `TitanError` {#the-base-class--titanerror}

```typescript
class TitanError extends Error {
  readonly code:        ErrorCode | number;
  readonly category:    ErrorCategory;
  readonly httpStatus:  number;
  readonly details:     Record<string, any>;
  readonly context:     ErrorContext;
  readonly timestamp:   number;
  readonly requestId?:     string;
  readonly correlationId?: string;
  readonly spanId?:     string;
  readonly traceId?:    string;
  // …plus isRetryable() / getRetryStrategy() / withContext() /
  //    withDetails() / toJSON() helpers
}
```

Trois raisons expliquent pourquoi elle hérite du type natif `Error` :

- `instanceof Error` assure la compatibilité avec les outils tiers.
- La propriété `stack` est préservée.
- Les traces d'appels asynchrones dans les versions modernes de Node s'y rattachent naturellement.

Construite directement lorsqu'aucune fabrique ne convient :

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

throw new TitanError({
  code:    ErrorCode.CONFLICT,
  message: 'Cannot delete user with active orders',
  details: { userId, orderCount: 5 },
});
```

## `ErrorCode` — le vocabulaire universel {#errorcode--the-universal-vocabulary}

`ErrorCode` est l'énumération utilisée par le framework pour classifier les erreurs. Chaque code correspond à :

- Un statut HTTP (400, 401, 404, 422, 429, 500, 503, …).
- Une `ErrorCategory` (erreur client, erreur serveur ou erreur transitoire).
- Un message par défaut.
- Une indication de politique de nouvelle tentative.

```typescript
import { ErrorCode } from '@omnitron-dev/titan/errors';

ErrorCode.BAD_REQUEST          // 400
ErrorCode.UNAUTHORIZED         // 401
ErrorCode.FORBIDDEN            // 403
ErrorCode.NOT_FOUND            // 404
ErrorCode.CONFLICT             // 409
ErrorCode.VALIDATION_ERROR     // 422
ErrorCode.RATE_LIMITED         // 429
ErrorCode.INTERNAL_ERROR       // 500
ErrorCode.SERVICE_UNAVAILABLE  // 503
// …more
```

## Lever la bonne erreur {#throwing-the-right-error}

La manière idiomatique de lever une erreur consiste à passer par l'espace de noms `Errors` — des méthodes de fabrique concises qui produisent une instance `TitanError` correctement typée :

```typescript
import { Errors } from '@omnitron-dev/titan/errors';

@Public()
async findById(id: string) {
  const user = await this.repo.findById(id);
  if (!user) throw Errors.notFound('user', id);
  return user;
}

@Public()
async create(input: CreateInput) {
  if (await this.repo.findByEmail(input.email)) {
    throw Errors.alreadyExists('user', input.email);
  }
  return this.repo.create(input);
}
```

L'espace de noms `Errors` propose des méthodes pour tous les cas courants :

| Fabrique | Statut | Code |
| --- | --- | --- |
| `Errors.badRequest(msg, …)` | 400 | `BAD_REQUEST` |
| `Errors.unauthorized(...)` | 401 | `UNAUTHORIZED` |
| `Errors.forbidden(...)` | 403 | `FORBIDDEN` |
| `Errors.notFound(resource, id?)` | 404 | `NOT_FOUND` |
| `Errors.conflict(msg, …)` | 409 | `CONFLICT` |
| `Errors.alreadyExists(resource, id?)` | 409 | `CONFLICT` |
| `Errors.validation(fields, opts?)` | 422 | `VALIDATION_ERROR` |
| `Errors.tooManyRequests(retryAfter?)` | 429 | `TOO_MANY_REQUESTS` |
| `Errors.internal(msg, ...)` | 500 | `INTERNAL_ERROR` |
| `Errors.unavailable(...)` | 503 | `SERVICE_UNAVAILABLE` |

Autres espaces de noms :

- **`NetronErrors`** — spécifique au transport (`serviceNotFound`, `methodNotFound`, `connectionFailed`, `rpcTimeout`, …).
- **`HttpErrors`** — lorsque vous souhaitez spécifiquement une sous-classe `HttpError`.
- **`AuthErrors`** — pour les sous-classes `AuthError` et `PermissionError` (utilisez `Errors.tooManyRequests` / `HttpErrors.tooManyRequests` pour `RateLimitError`).

Consultez [Fabriques](./factories.md) pour découvrir l'ensemble de l'API.

## Le code de statut HTTP est universel {#the-http-status-code-is-universal}

Les codes de statut constituent la passerelle entre chaque transport et chaque framework. Même si vous servez vos requêtes via WebSocket, votre erreur transporte un code de statut de type HTTP afin que le client (ou tout middleware) puisse effectuer un routage dessus.

## Côté client {#on-the-client}

Netron préserve les propriétés `code`, `httpStatus`, `message` et `details` de l'erreur sur le réseau. Les clients distants reçoivent une instance `TitanError` contenant cette charge utile intacte (sur les transports binaires et `@omnitron-dev/netron-browser`, les erreurs désérialisées depuis le réseau arrivent en tant que `TitanError` ; seul `parseHttpError` de Node HTTP reconstruit également `AuthError` pour `401` et `RateLimitError` pour `429` — `PermissionError`, `DomainError` et `AggregateError` ne sont jamais reconstruits en tant que sous-classes sur les clients distants) :

```typescript
import { TitanError, ErrorCode, getDomainCode } from '@omnitron-dev/titan/errors';

try {
  await users.findById('missing');
} catch (e) {
  if (e instanceof TitanError && e.code === ErrorCode.NOT_FOUND) {
    // e.details.resource === 'user', e.details.id === 'missing'
  }
}
```

Sur les clients distants, discriminez toujours à l'aide de `e instanceof TitanError` combiné à `e.code` (ou `getDomainCode(e)` pour les codes spécifiques au domaine). Réservez les vérifications `instanceof` sur des sous-classes plus étroites (`AuthError`, `PermissionError`, `RateLimitError`, `AggregateError`, `DomainError`) aux captures en cours de processus (ou aux codes HTTP Node `401` / `429`) — consultez [Hiérarchie](./hierarchy.md).

## Erreurs internes et erreurs de domaine {#internal-vs-domain-errors}

Le framework distingue deux catégories :

- **Erreurs de domaine** — instances de `TitanError` (ou de ses sous-classes) levées depuis votre logique métier. Elles sont visibles côté client, qui reçoit l'erreur typée avec son code, son statut et ses détails intacts.
- **Erreurs natives / tierces** — converties via `toTitanError(error)` :
  - Les erreurs de validation Zod deviennent des `400 BAD_REQUEST` accompagnées de `issues` structurées.
  - Les codes PostgreSQL `SQLSTATE` `22xxx` deviennent `400` et `23xxx` deviennent `409` (avec des messages masqués sûrs pour le client).
  - Les erreurs portant `.status` / `.statusCode` conservent leur statut HTTP et leur message.
  - Les erreurs de programmation (`TypeError`, `RangeError`, `ReferenceError`, `SyntaxError`), les erreurs système (`errno` / `syscall` / `ERR_*`) et les autres défaillances de base de données sont masquées sous forme de réponses génériques `500 INTERNAL_ERROR` afin que les détails internes et les traces d'appels ne fuitent jamais.
  - Un simple `new Error('...')` dépourvu de ces marqueurs devient `500 INTERNAL_ERROR` tout en conservant son message (n'interpolez donc jamais de secrets ou de chemins internes dans des messages d'`Error` ordinaires).

**Levez toujours une `TitanError` (via une fabrique) pour les échecs visibles par le client.** Un simple `throw new Error('user not found')` devient une erreur 500 pour l'appelant, sans aucune structure exploitable.

## Erreurs dans les hooks de cycle de vie {#errors-in-lifecycle-hooks}

La gestion des défaillances dépend de la phase :

- **`onInit()` / `@PostConstruct` d'un fournisseur eager** — rejette `Application.create()` pendant `eagerlyInitialize()` (tous les hooks restants balayés par `container.initialize()` à la fin de `start()` journalisent les erreurs sans interrompre le démarrage).
- **`onStart` du module ou de l'application** — journalise le module ou le hook défaillant, annule les modules démarrés dans l'ordre inverse, libère le conteneur et relève l'erreur depuis `Application.start()`.
- **`onStop` de l'application** — relève l'erreur, sauf si `app.stop({ force: true })` est passé.
- **`onStop` du module et `onDestroy` du fournisseur** — journalisés et isolés lors de l'arrêt gracieux afin que les hooks de nettoyage restants continuent de s'exécuter (`app.stop({ graceful: false })` sans `force: true` relève les erreurs de `onStop` du module).

Pour les conditions susceptibles d'être réessayées dans le `onStart` d'un module (ou `app.onStart`), utilisez l'assistant `computeBackoff` de `@omnitron-dev/titan/utils` avec votre propre boucle de nouvelle tentative. Ne laissez pas une défaillance transitoire faire planter tout le démarrage.

## Fonctions utilitaires {#helper-functions}

- `createError(options)` — construit une `TitanError` à partir de `{ code, message, details, ... }`.
- `isErrorCode(error, code)` — retourne un simple `boolean` vérifiant si `error` porte `code` (elle ne restreint pas le type de `error` en tant que garde de type TypeScript).
- `ensureError(value)` — convertit n'importe quelle valeur levée en `TitanError`. Utile pour les adaptateurs qui capturent des valeurs inconnues.
- `toTitanError(error)` — convertit une `Error` native (ou une autre classe d'erreur) en `TitanError`.
- `assert(condition, errorOrMessage)` — lève une `TitanError` si la condition est fausse (falsy). Restreint le type de la valeur.

Pour un signalement d'erreurs opérationnelles structuré et expurgé d'identifiants en dehors des réponses RPC, `@omnitron-dev/titan/diagnostics` exporte `describeError`, `redactDiagnosticText` et `sanitizeDiagnostic` aux côtés du contrat `DiagnosticEvent` / `DiagnosticSink`. Consultez [Diagnostics opérationnels](../../omnitron/diagnostics.md#one-transport-independent-contract).
