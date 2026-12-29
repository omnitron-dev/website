---
sidebar_position: 3
id: "fr/titan/errors/factories"
slug: "/fr/docs/titan/errors/factories"
title: "Fabriques d'erreurs"
description: "Les espaces de noms Errors / NetronErrors / HttpErrors / AuthErrors."
locale: "fr"
canonicalId: "titan/errors/factories"
canonicalSha256: "9ce69ab9ce11fa4b"
---

# Fabriques d'erreurs {#error-factories}

Une fabrique est une fonction qui produit une `TitanError` correctement typée pour un cas courant. Titan regroupe les fabriques en quatre espaces de noms.

## `Errors` — l'espace de noms général {#errors--the-general-namespace}

```typescript
import { Errors } from '@omnitron-dev/titan/errors';
```

| Fabrique                                         | Statut   | Code                  |
| ------------------------------------------------ | -------- | --------------------- |
| `Errors.badRequest(message?, details?)`          | 400      | `BAD_REQUEST`         |
| `Errors.unauthorized(message?, details?)`        | 401      | `UNAUTHORIZED`        |
| `Errors.forbidden(message?, details?)`           | 403      | `FORBIDDEN`           |
| `Errors.notFound(resource, id?)`                 | 404      | `NOT_FOUND`           |
| `Errors.conflict(message, details?)`             | 409      | `CONFLICT`            |
| `Errors.alreadyExists(resource, identifier?)`    | 409      | `CONFLICT`            |
| `Errors.validation(fields, options?)`            | 422      | `VALIDATION_ERROR`    |
| `Errors.tooManyRequests(retryAfter?)`            | 429      | `TOO_MANY_REQUESTS`   |
| `Errors.timeout(operation, timeoutMs)`           | 408      | `REQUEST_TIMEOUT`     |
| `Errors.internal(message?, cause?)`              | 500      | `INTERNAL_ERROR`      |
| `Errors.notImplemented(feature)`                 | 501      | `NOT_IMPLEMENTED`     |
| `Errors.unavailable(service, reason?)`           | 503      | `SERVICE_UNAVAILABLE` |
| `Errors.invalidCredentials(message?)`            | 401      | `UNAUTHORIZED`        |
| `Errors.permissionDenied(permission)`            | 403      | `FORBIDDEN`           |
| `Errors.create(code, message, details?)`         | variable | quelconque            |

`Errors.validation(fields, options?)` attend un tableau d'éléments
`{ field, message, code? }` (en déléguant à
`ValidationError.fromFieldErrors`) — et non une simple chaîne de message.
`Errors.tooManyRequests` renvoie une sous-classe de `RateLimitError`.

Le catalogue est exhaustif — consultez le code source pour découvrir les
méthodes les plus récentes. Utilisez `Errors.create(code, message, details)`
pour les codes qui ne disposent pas de fabrique dédiée.

## `NetronErrors` — spécifique aux RPC {#netronerrors--rpc-specific}

```typescript
import { NetronErrors } from '@omnitron-dev/titan/errors';
```

Encapsule les défaillances de la couche transport. Utilisé en interne par
Netron ; vous interceptez généralement ces erreurs côté client plutôt que
de les lever côté serveur.

| Fabrique                                                                                   | Ce qu'elle représente                                       |
| ------------------------------------------------------------------------------------------ | ----------------------------------------------------------- |
| `NetronErrors.serviceNotFound(serviceId)`                                                  | Service introuvable                                         |
| `NetronErrors.methodNotFound(serviceId, method)`                                           | Méthode introuvable sur le service                          |
| `NetronErrors.connectionFailed(transport, address, cause?)`                                | Impossible d'établir la connexion                           |
| `NetronErrors.connectionTimeout(transport, address)`                                       | La tentative de connexion a expiré                          |
| `NetronErrors.connectionClosed(transport, reason?)`                                        | Connexion fermée (arrêt propre)                             |
| `NetronErrors.transportLost(transport, peerId, packetId?, reason?)`                        | Connexion perdue en cours d'appel RPC (résultat inconnu)    |
| `NetronErrors.rpcTimeout(serviceId, method, timeoutMs)`                                    | L'appel RPC a dépassé son délai limite                      |
| `NetronErrors.invalidRequest(reason, details?)` / `invalidResponse(...)`                   | Requête ou réponse RPC mal formée                           |
| `NetronErrors.peerNotFound(peerId)` / `peerDisconnected(...)` / `peerUnauthorized(...)`    | Défaillances au niveau du pair                              |
| `NetronErrors.streamClosed(streamId, reason?)` / `streamBackpressure(...)` / `streamError(...)` | Défaillances au niveau du flux                         |
| `NetronErrors.serializeEncode(value, cause?)` / `serializeDecode(...)`                     | Échecs de (dé)sérialisation                                 |

Chacune renvoie la sous-classe de `NetronError` correspondante
(`ServiceNotFoundError`, `TransportError`, `TransportLostError`,
`RpcError`, `PeerError`, `StreamError`, `SerializationError`).

## `HttpErrors` — lorsque vous avez besoin d'une sous-classe d'`HttpError` {#httperrors--when-you-need-an-httperror-subclass}

```typescript
import { HttpErrors } from '@omnitron-dev/titan/errors';
```

Fonctionne comme `Errors`, mais produit des instances de `HttpError` (ou de
ses sous-classes) afin que `instanceof HttpError` fonctionne :

```typescript
import { HttpErrors, HttpError } from '@omnitron-dev/titan/errors';

try {
  const user = await users.findById(userId);
  if (!user) throw HttpErrors.notFound('User not found', { userId });
} catch (e) {
  if (e instanceof HttpError) {
    console.log(e.httpStatus);
  }
  throw e;
}
```

`HttpErrors` fournit également `HttpErrors.fromStatus(status, message?, details?)`
et `HttpErrors.tooManyRequests(retryAfter?)` (qui renvoie `RateLimitError`).

## `AuthErrors` — sous-classes spécifiques à l'authentification {#autherrors--auth-specific-subclasses}

```typescript
import { AuthErrors } from '@omnitron-dev/titan/errors';
```

Expose `bearerTokenRequired`, `invalidToken`, `tokenExpired` (produisant une
`AuthError`), ainsi que `insufficientPermissions` (produisant une
`PermissionError`). Pour `RateLimitError`, utilisez `Errors.tooManyRequests`
ou `HttpErrors.tooManyRequests`.

## Utilitaires de conversion {#conversion-helpers}

### `toTitanError(error)` {#totitanerrorerror}

Convertit toute valeur levée (une `Error` native, une chaîne de caractères,
un objet) en une `TitanError`, en classant les erreurs Zod (`400`), les codes
PostgreSQL `SQLSTATE` `22xxx` (`400`) / `23xxx` (`409`), les erreurs
comportant un statut HTTP (`.status` / `.statusCode`), et en masquant les
erreurs de programmation, système et autres erreurs de base de données sous
forme d'erreurs génériques `500` :

```typescript
try {
  await someThirdPartyCall();
} catch (e) {
  throw toTitanError(e);
}
```

Utile aux frontières du système où vous ne maîtrisez pas ce qui est levé.

### `ensureError(value)` {#ensureerrorvalue}

Convertit une valeur en `TitanError`. Contrairement à `toTitanError`,
`ensureError` encapsule toujours une `Error` standard en `500 INTERNAL_ERROR`
avec son message brut (sans mappage Zod / SQLSTATE ni masquage des erreurs).

### `assert(condition, errorOrMessage, details?)` {#assertcondition-errorormessage-details}

Lève une `TitanError` si la condition est fausse (« falsy » ; passer une
simple chaîne de caractères lève une `500 INTERNAL_ERROR` ; passez une
instance de `TitanError` pour obtenir un code de statut spécifique). Affine
le type sur la branche vraie :

```typescript
import { assert, Errors } from '@omnitron-dev/titan/errors';

function process(input: Input | null) {
  assert(input !== null, Errors.badRequest('input required'));
  // input is `Input` here, not `Input | null`.
}
```

### `assertDefined(value, message)` {#assertdefinedvalue-message}

Variante spécialisée d'`assert` pour null/undefined — notez qu'elle lève
`500 INTERNAL_ERROR` (et non `404`) ; utilisez donc
`if (!user) throw Errors.notFound(...)` ou
`assert(user != null, Errors.notFound('user', id))` pour les erreurs 404
destinées au client :

```typescript
import { assertDefined } from '@omnitron-dev/titan/errors';

const config = registry.get('primary');
assertDefined(config, 'primary config missing');
// `config` is narrowed to non-null / non-undefined.
```

### `assertType(value, predicate, message)` {#asserttypevalue-predicate-message}

Variante spécialisée d'`assert` utilisant un prédicat de type (lève
`400 BAD_REQUEST` en cas de non-correspondance).

Parmi les autres utilitaires de gestion d'erreurs exportés par
`@omnitron-dev/titan/errors` figurent `tryAsync`, `trySync`, `handleError`,
`ErrorHandlerChain`, `createErrorBoundary`, `retryWithBackoff`, `ErrorLogger`,
`ErrorMatcher` et `documentContractErrors`. (Notez que
`@omnitron-dev/titan/errors` exporte également une classe légère
`CircuitBreaker<T>`, distincte de la classe complète `CircuitBreaker`
émettrice d'événements dans `@omnitron-dev/titan/utils`.)

## Fabriques personnalisées par projet {#custom-project-factories}

Pour les erreurs spécifiques à un domaine qui reviennent dans plusieurs
modules, encapsulez les fabriques génériques dans un utilitaire dédié au
domaine :

```typescript
// users/errors.ts
import { Errors } from '@omnitron-dev/titan/errors';

export const usersErrors = {
  notFound:   (id: string)    => Errors.notFound('user', id),
  emailTaken: (email: string) => Errors.alreadyExists('user', email),
  inactive:   (id: string)    => Errors.conflict('user inactive', { userId: id }),
};
```

```typescript
// users/users.service.ts
import { usersErrors } from './errors.js';

throw usersErrors.notFound(id);
```

Cela vaut la peine lorsque la même erreur apparaît dans plusieurs méthodes.
