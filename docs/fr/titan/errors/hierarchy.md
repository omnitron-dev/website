---
sidebar_position: 2
id: "fr/titan/errors/hierarchy"
slug: "/fr/docs/titan/errors/hierarchy"
title: "Hiérarchie des erreurs"
description: "Les classes exportées par le framework — et les codes qui classifient leur nature."
locale: "fr"
canonicalId: "titan/errors/hierarchy"
canonicalSha256: "98b1b7a4a6c1240f"
---

# Hiérarchie des erreurs {#error-hierarchy}

Titan fait la distinction entre les **classes** (les types JavaScript testables avec `instanceof`) et les **codes** (les valeurs de l'énumération `ErrorCode` qui classifient l'erreur sous-jacente). La plupart des erreurs sont des instances de `TitanError` dotées d'un `ErrorCode` spécifique ; quelques-unes disposent de sous-classes dédiées.

## Hiérarchie des classes {#class-hierarchy}

```mermaid
classDiagram
  Error <|-- TitanError
  TitanError <|-- HttpError
  HttpError <|-- AuthError
  HttpError <|-- PermissionError
  HttpError <|-- RateLimitError
  TitanError <|-- ValidationError
  TitanError <|-- ServiceError
  TitanError <|-- ContractError
  TitanError <|-- AggregateError
  TitanError <|-- DomainError
  TitanError <|-- NetronError

  class TitanError {
    +code: ErrorCode | number
    +category: ErrorCategory
    +httpStatus: number
    +responseStatus?: number
    +details: object
    +context?: ErrorContext
    +correlationId?: string
    +traceId?: string
  }
  class HttpError { +httpStatus }
  class AuthError { 401 }
  class PermissionError { 403 }
  class RateLimitError { 429 }
  class ValidationError { 422 }
  class ServiceError { service faults }
  class ContractError { schema/contract }
  class AggregateError { +errors }
  class DomainError { +domainCode }
  class NetronError { 8 RPC/transport subclasses }
```

`NetronError` se spécialise à son tour en 8 sous-classes : `ServiceNotFoundError`,
`MethodNotFoundError`, `TransportError`, `TransportLostError`, `PeerError`,
`RpcError`, `StreamError` et `SerializationError`.

Les erreurs telles que « introuvable » (404) et « conflit » (409) ne sont **pas** des
classes distinctes : ce sont des instances de `TitanError` avec `code: ErrorCode.NOT_FOUND`
et `ErrorCode.CONFLICT`. `Errors.validation(...)` renvoie la classe `ValidationError` de
`@omnitron-dev/titan/errors` (`code: ErrorCode.VALIDATION_ERROR`, 422). Utilisez l'espace de
noms `Errors` pour les lever ; utilisez `e.code === ErrorCode.X` pour les discriminer
côté client.

:::note{title="Deux classes `ValidationError` / `ServiceError`"}
`@omnitron-dev/titan/validation` exporte ses propres classes `ValidationError` et
`ServiceError` qui ne partagent **pas** de relation `instanceof` avec
`ValidationError` / `ServiceError` de `@omnitron-dev/titan/errors`. Appelez
`.toCanonical()` sur les erreurs du module de validation ou vérifiez `e.code` lorsque
vous traitez des erreurs provenant des deux points d'entrée.
:::

Lorsqu'elle est décodée à partir d'une réponse HTTP, la propriété `TitanError.responseStatus`
enregistre le statut réel du transport HTTP indépendamment du `httpStatus` mappé (elle est
exclue des enveloppes réseau RPC afin qu'un code présent dans le corps ne puisse pas usurper un
statut de transport, et est vérifiée par `TitanError.isRetryable()`).

## Les sous-classes spécialisées — quand l'identité de classe compte {#the-narrow-subclasses--when-class-identity-matters}

Trois sous-classes sont dédiées car elles nécessitent des champs supplémentaires au-delà
de ce que transporte `TitanError` :

### `AuthError` (401) {#autherror-401}

Échec d'authentification. Transporte un contexte spécifique à l'authentification
(fournisseur, motif, indications pour le client sur la façon de se réauthentifier).

```typescript
import { AuthError } from '@omnitron-dev/titan/errors';

// Constructor is positional: (message?, details?, options?)
throw new AuthError('session expired', { reason: 'token_expired', refreshable: true });

// Or use a static factory:
throw AuthError.tokenExpired();
throw AuthError.bearerTokenRequired('api');
throw AuthError.invalidToken('signature mismatch');
```

Interceptez avec `instanceof AuthError` lorsque vous souhaitez un traitement spécifique
à l'authentification (par exemple, une redirection vers la page de connexion). Le troisième
argument `options` transporte `{ authType, realm }` pour l'en-tête `WWW-Authenticate`.

### `PermissionError` (403) {#permissionerror-403}

Échec d'autorisation — l'appelant est identifié mais ne dispose pas du scope ou du
rôle adéquat. Transporte la capacité manquante à des fins de diagnostic.

```typescript
import { PermissionError } from '@omnitron-dev/titan/errors';

// Constructor is positional: (message?, details?, options?)
throw new PermissionError('users:write scope required', undefined, {
  requiredPermission: 'users:write',
  userPermissions:    ['users:read'],
});

// Or use the static factory:
throw PermissionError.insufficientPermissions('users:write', ['users:read']);
```

### `RateLimitError` (429) {#ratelimiterror-429}

Limitation de débit. Transporte l'indication de délai avant nouvelle tentative :

```typescript
import { RateLimitError } from '@omnitron-dev/titan/errors';

// Constructor is positional: (message?, details?, options?)
throw new RateLimitError('too many requests', undefined, { retryAfter: 60 }); // seconds

// Or, most commonly, via the factory:
import { Errors } from '@omnitron-dev/titan/errors';
throw Errors.tooManyRequests(60);
```

`options` accepte `{ limit, remaining, resetTime, retryAfter }` ;
`getRateLimitHeaders()` génère les en-têtes de réponse `X-RateLimit-*` /
`Retry-After` correspondants. Sur les réponses HTTP `429` et `503`,
`parseHttpError` / `decodeHttpError` conservent la plus grande valeur entre l'en-tête
`Retry-After` et `details.retryAfter`, et `TitanError.getRetryStrategy()` respecte
ce plancher tout en renvoyant `shouldRetry: false` si le délai requis est invalide ou
dépasse `2_147_483_647` ms.

### `AggregateError` {#aggregateerror}

Plusieurs erreurs regroupées en une seule. Utile lorsqu'une opération par lot
échoue partiellement :

```typescript
import { AggregateError, toTitanError, type TitanError } from '@omnitron-dev/titan/errors';

const errors: TitanError[] = [];
for (const item of batch) {
  try {
    await this.processItem(item);
  } catch (e) {
    errors.push(toTitanError(e));
  }
}
if (errors.length > 0) {
  // Constructor is positional: (errors[], options?). Code is MULTIPLE_ERRORS (600),
  // message is auto-generated ("N errors occurred"); pass { deduplicate: true } to
  // collapse identical code+message pairs.
  throw new AggregateError(errors, { deduplicate: true });
}
```

Les erreurs regroupées sont exposées sur `.errors`, accompagnées d'un résumé
sur une ligne sur `.summary`. `TitanError.aggregate(errors, opts?)` est un
raccourci statique équivalent.

### `DomainError` {#domainerror}

Classe de base pour les classes d'erreurs spécifiques à un projet. Utilisez l'assistant
`defineDomainCodes` pour déclarer un espace de noms de codes typé, puis créez des erreurs
à partir de celui-ci :

```typescript
import { defineDomainCodes, DomainError } from '@omnitron-dev/titan/errors';

// Code config keys are `status` (HTTP) + `message` (+ optional `retryable`).
const BillingCodes = defineDomainCodes('BILLING', {
  CARD_DECLINED:        { status: 402, message: 'Payment declined' },
  INSUFFICIENT_BALANCE: { status: 409, message: 'Insufficient balance' },
  FRAUD_DETECTED:       { status: 403, message: 'Fraudulent activity detected' },
});

// BillingCodes.CARD_DECLINED is the string 'BILLING_CARD_DECLINED'.
// DomainError takes { domainCode, httpStatus?, message, details? }.
throw new DomainError({
  domainCode: BillingCodes.CARD_DECLINED,
  httpStatus: 402,
  message:    'Card 4242 declined',
  details:    { last4: '4242', reason: 'do_not_honor' },
});
```

Le framework fournit les assistants `createDomainErrorFactory`,
`createSimpleDomainFactory`, `isDomainCode`, `isDomainError` et
`getDomainCode` pour un typage plus riche — consultez le code source pour
connaître les signatures actuelles.

## L'utilisation étendue d'`ErrorCode` {#the-wide-use-of-errorcode}

Pour tout ce qui ne figure *pas* dans l'arborescence de classes ci-dessus, utilisez le
`ErrorCode` approprié :

| Statut | Code                       | Lever via                          |
| ------ | -------------------------- | ---------------------------------- |
| 400    | `BAD_REQUEST`              | `Errors.badRequest(...)`           |
| 401    | `UNAUTHORIZED`             | `Errors.unauthorized(...)` ou `new AuthError(...)` |
| 403    | `FORBIDDEN`                | `Errors.forbidden(...)` ou `new PermissionError(...)` |
| 404    | `NOT_FOUND`                | `Errors.notFound(resource, id?)`   |
| 409    | `CONFLICT`                 | `Errors.conflict(...)` / `Errors.alreadyExists(...)` |
| 422    | `VALIDATION_ERROR`         | `Errors.validation(fields, opts?)` |
| 429    | `TOO_MANY_REQUESTS`        | `Errors.tooManyRequests(retryAfter?)` ou `new RateLimitError(...)` |
| 500    | `INTERNAL_ERROR`           | `Errors.internal(...)` (rare ; le framework l'enveloppe généralement) |
| 503    | `SERVICE_UNAVAILABLE`      | `Errors.unavailable(...)`          |

L'espace de noms `NetronErrors` couvre les défaillances spécifiques au transport :
`serviceNotFound`, `methodNotFound`, `connectionFailed`,
`connectionTimeout`, `connectionClosed`, `transportLost`,
`peerNotFound`, `rpcTimeout`, `invalidRequest`, `streamClosed`,
`serializeEncode`/`serializeDecode`. Elles produisent la sous-classe de
`NetronError` correspondante (`ServiceNotFoundError`, `TransportError`,
`RpcError`, …) avec le code approprié.

## Discrimination côté client {#discrimination-on-the-client}

Sur les transports binaires Netron et `@omnitron-dev/netron-browser`, les erreurs
distantes sont désérialisées en `TitanError` avec `code`, `httpStatus` et `details`
intacts (seul `parseHttpError` de Node HTTP reconstruit en plus `AuthError`
pour `401` et `RateLimitError` pour `429` ; `PermissionError`, `DomainError` et
`AggregateError` ne sont jamais reconstruites sur les clients distants). Discriminez avec
`e instanceof TitanError` + `e.code` (et `getDomainCode(e)` pour les codes métier)
sur les clients distants, et réservez les vérifications `instanceof` sur les sous-classes
aux captures en mémoire dans le même processus :

```typescript
import { TitanError, ErrorCode, getDomainCode }
  from '@omnitron-dev/titan/errors';

catch (e) {
  if (e instanceof TitanError) {
    switch (e.code) {
      case ErrorCode.UNAUTHORIZED:     return redirectToLogin();
      case ErrorCode.FORBIDDEN:        return showForbiddenScreen();
      case ErrorCode.TOO_MANY_REQUESTS: return backoff(e.details?.retryAfter);
      case ErrorCode.NOT_FOUND:        return show404();
      case ErrorCode.CONFLICT:         return showConflict(e.details);
      case ErrorCode.VALIDATION_ERROR: return showFormErrors(e.details);
      default: {
        const domainCode = getDomainCode(e);
        if (domainCode) return handleDomainError(domainCode, e.details);
      }
    }
  }

  // Unknown — re-throw
  throw e;
}
```

La vérification `e instanceof TitanError` + `e.code` / `getDomainCode(e)` fonctionne
de manière uniforme aussi bien dans le même processus que sur chaque transport Netron.
