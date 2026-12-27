---
sidebar_position: 1
id: "fr/titan/errors/overview"
slug: "/fr/docs/titan/errors/overview"
title: "Erreurs"
description: "Un système d'erreurs typé reposant sur TitanError, des codes de statut HTTP et des fabriques pilotées par ErrorCode."
locale: "fr"
canonicalId: "titan/errors/overview"
canonicalSha256: "2eb8ab0a1d2d954c"
---

# Erreurs {#errors}

Dans Titan, les erreurs sont des **valeurs** : des instances de `TitanError` (ou de l'une de ses sous-classes spécialisées) portant un code, un statut de type HTTP, un message et un objet `details` structuré. Elles sont sérialisées à travers Netron tout en conservant leur identité.

Cette page constitue le point d'entrée. Retrouvez plus de détails dans :

- [Hiérarchie](./hierarchy.md) — chaque classe d'erreur.
- [Fabriques](./factories.md) — les espaces de noms `Errors`, `NetronErrors`, `HttpErrors` et `AuthErrors`.
- [Classification](./classification.md) — le partitionnement des erreurs pour la télémétrie et la résilience.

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

Elle hérite de la classe native `Error` pour trois raisons :

- `instanceof Error` assure la compatibilité avec les outils tiers.
- La propriété `stack` est préservée.
- Les traces d'appels asynchrones dans Node moderne s'y rattachent naturellement.

Elle s'instancie directement lorsqu'aucune fabrique ne convient :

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

La manière idiomatique de lever une erreur passe par l'espace de noms `Errors` : des méthodes fabriques concises qui produisent une instance `TitanError` correctement typée :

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

L'espace de noms `Errors` propose des méthodes pour chaque cas courant :

| Fabrique                     | Statut | Code                  |
| ---------------------------- | ------ | --------------------- |
| `Errors.badRequest(msg, …)`  | 400    | `BAD_REQUEST`         |
| `Errors.unauthorized(...)`   | 401    | `UNAUTHORIZED`        |
| `Errors.forbidden(...)`      | 403    | `FORBIDDEN`           |
| `Errors.notFound(resource, id?)` | 404 | `NOT_FOUND`          |
| `Errors.conflict(msg, …)`    | 409    | `CONFLICT`            |
| `Errors.alreadyExists(resource, id?)` | 409 | `CONFLICT`       |
| `Errors.validation(fields, opts?)` | 422 | `VALIDATION_ERROR`  |
| `Errors.tooManyRequests(retryAfter?)` | 429 | `TOO_MANY_REQUESTS` |
| `Errors.internal(msg, ...)`  | 500    | `INTERNAL_ERROR`      |
| `Errors.unavailable(...)`    | 503    | `SERVICE_UNAVAILABLE` |

Autres espaces de noms :

- **`NetronErrors`** — spécifique au transport (`serviceNotFound`, `methodNotFound`, `connectionFailed`, `rpcTimeout`, …).
- **`HttpErrors`** — lorsque vous souhaitez spécifiquement une sous-classe `HttpError`.
- **`AuthErrors`** — pour les sous-classes `AuthError`, `PermissionError` et `RateLimitError`.

Consultez [Fabriques](./factories.md) pour découvrir l'ensemble de l'API.

## Le code de statut HTTP est universel {#the-http-status-code-is-universal}

Les codes de statut constituent le pont entre chaque transport et chaque framework. Même si vous communiquez via WebSocket, votre erreur transporte un code de statut de type HTTP afin que le client (ou tout middleware) puisse effectuer un routage sur cette base.

## Côté client {#on-the-client}

Netron préserve le code d'erreur, le statut et les détails sur le réseau. Le client reçoit une instance `TitanError` (ou la sous-classe correspondante) avec la même charge utile :

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

try {
  await users.findById('missing');
} catch (e) {
  if (e instanceof TitanError && e.code === ErrorCode.NOT_FOUND) {
    // e.details.resource === 'user', e.details.id === 'missing'
  }
}
```

Pour discriminer selon la classe, testez les classes d'erreurs plus spécifiques (`HttpError`, `AuthError`, `PermissionError`, `RateLimitError`, `AggregateError`, `DomainError`) — voir [Hiérarchie](./hierarchy.md).

## Erreurs internes vs erreurs métier {#internal-vs-domain-errors}

Le framework distingue deux catégories :

- **Erreurs métier** — instances de `TitanError` (ou de ses sous-classes) levées par votre logique métier. Visibles par le client. Celui-ci reçoit l'erreur typée avec son code, son statut et ses détails intacts.
- **Erreurs internes** — instances natives de `Error` remontant depuis le code de votre service. Le framework les encapsule sous forme d'`INTERNAL_ERROR` (statut 500), journalise l'erreur d'origine avec la trace d'appels complète et renvoie un message générique au client. Le client ne voit jamais votre trace d'appels ni vos noms de classes internes.

**Levez toujours une `TitanError` (via une fabrique) pour les échecs visibles par le client.** Un simple `throw new Error('user not found')` devient une erreur 500 pour l'appelant, sans aucune structure exploitable.

## Erreurs dans les hooks de cycle de vie {#errors-in-lifecycle-hooks}

Un hook de cycle de vie qui lève une erreur interrompt la phase correspondante. L'erreur est journalisée avec le nom du fournisseur défaillant puis relancée depuis `Application.start()` (pour `onInit` / `onStart`), ou journalisée et isolée (pour `onStop` / `onDestroy`).

Pour les conditions pouvant être réessayées dans `onStart`, utilisez l'utilitaire `computeBackoff` de `@omnitron-dev/titan/utils/backoff` avec votre propre boucle de nouvelle tentative. Ne laissez pas une défaillance transitoire faire planter tout le démarrage.

## Fonctions utilitaires {#helper-functions}

- `createError(options)` — construit une `TitanError` à partir de `{ code, message, details, ... }`.
- `isErrorCode(error, code)` — vérifie un code spécifique tout en affinant le type.
- `ensureError(value)` — convertit n'importe quelle valeur levée en `TitanError`. Utile pour les adaptateurs qui capturent des valeurs de type inconnu.
- `toTitanError(error)` — convertit une `Error` native (ou une autre classe d'erreur) en `TitanError`.
- `assert(condition, errorOrMessage)` — lève une `TitanError` si la condition est fausse (falsy). Affine le type de la valeur.
