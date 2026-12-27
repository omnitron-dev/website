---
sidebar_position: 3
id: "fr/titan/errors/factories"
slug: "/fr/docs/titan/errors/factories"
title: "Fabriques d'erreurs"
description: "Les espaces de noms Errors / NetronErrors / HttpErrors / AuthErrors."
locale: "fr"
canonicalId: "titan/errors/factories"
canonicalSha256: "aff9751fb130d35f"
---

# Fabriques d'erreurs {#error-factories}

Une fabrique est une fonction qui produit une `TitanError` correctement typée pour un cas d'usage courant. Titan regroupe les fabriques dans quatre espaces de noms.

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

`Errors.validation(fields, options?)` prend un tableau d'objets `{ field, message, code? }` (en déléguant à `ValidationError.fromFieldErrors`) — et non une chaîne de message. `Errors.tooManyRequests` retourne une sous-classe `RateLimitError`.

Ce catalogue est exhaustif — consultez le code source pour découvrir les méthodes les plus récentes. Utilisez `Errors.create(code, message, details)` pour les codes qui ne disposent pas d'une fabrique dédiée.

## `NetronErrors` — spécifique au RPC {#netronerrors--rpc-specific}

```typescript
import { NetronErrors } from '@omnitron-dev/titan/errors';
```

Encapsule les défaillances de la couche transport. Utilisé en interne par Netron ; vous interceptez généralement ces erreurs côté client plutôt que de les lever côté serveur.

| Fabrique                                                               | Ce qu'elle représente                                            |
| ---------------------------------------------------------------------- | ---------------------------------------------------------------- |
| `NetronErrors.serviceNotFound(serviceId)`                              | Service inexistant                                               |
| `NetronErrors.methodNotFound(serviceId, method)`                       | Méthode inexistante sur ce service                               |
| `NetronErrors.connectionFailed(transport, address, cause?)`            | Impossible d'établir la connexion                                |
| `NetronErrors.connectionTimeout(transport, address)`                   | Délai d'attente dépassé lors de la tentative de connexion        |
| `NetronErrors.connectionClosed(transport, reason?)`                    | Connexion fermée (arrêt propre)                                  |
| `NetronErrors.transportLost(transport, peerId, packetId?, reason?)`    | Connexion perdue en plein appel RPC (résultat inconnu)           |
| `NetronErrors.rpcTimeout(serviceId, method, timeoutMs)`                | L'appel RPC a dépassé son délai limite                           |
| `NetronErrors.invalidRequest(reason, details?)`                        | Requête RPC malformée                                            |
| `NetronErrors.peerNotFound(peerId)` / `peerDisconnected(...)`          | Défaillances au niveau du pair                                   |
| `NetronErrors.streamClosed(streamId, reason?)` / `streamBackpressure(...)` | Défaillances au niveau du flux                               |
| `NetronErrors.serializeEncode(value, cause?)` / `serializeDecode(...)` | Échecs de sérialisation ou de désérialisation                    |

Chacune retourne la sous-classe `NetronError` correspondante (`ServiceNotFoundError`, `TransportError`, `TransportLostError`, `RpcError`, `PeerError`, `StreamError`, `SerializationError`).

## `HttpErrors` — lorsque vous avez besoin d'une sous-classe `HttpError` {#httperrors--when-you-need-an-httperror-subclass}

```typescript
import { HttpErrors } from '@omnitron-dev/titan/errors';
```

Identique à `Errors`, mais produit des instances d'`HttpError` (ou de ses sous-classes) afin que `instanceof HttpError` fonctionne :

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

## `AuthErrors` — sous-classes spécifiques à l'authentification {#autherrors--auth-specific-subclasses}

```typescript
import { AuthErrors } from '@omnitron-dev/titan/errors';
```

Produit des instances d'`AuthError`, de `PermissionError` ou de `RateLimitError`. À utiliser lorsque la répartition par classe compte côté client.

## Utilitaires de conversion {#conversion-helpers}

### `toTitanError(error)` {#totitanerrorerror}

Convertit n'importe quelle valeur levée (une `Error` native, une chaîne de caractères, un objet) en une `TitanError` :

```typescript
try {
  await someThirdPartyCall();
} catch (e) {
  throw toTitanError(e);
}
```

Utile aux frontières où vous ne maîtrisez pas ce qui est levé.

### `ensureError(value)` {#ensureerrorvalue}

Convertit de force une valeur en une `TitanError`. Identique à `toTitanError`, mais avec une politique légèrement différente pour les entrées qui ne sont pas des erreurs.

### `assert(condition, errorOrMessage, details?)` {#assertcondition-errorormessage-details}

Lève une `TitanError` si la condition est fausse (*falsy*). Restreint le type (*type narrowing*) sur la branche vraie :

```typescript
import { assert, Errors } from '@omnitron-dev/titan/errors';

function process(input: Input | null) {
  assert(input !== null, Errors.badRequest('input required'));
  // input is `Input` here, not `Input | null`.
}
```

### `assertDefined(value, message)` {#assertdefinedvalue-message}

Version spécialisée d'`assert` pour null/undefined :

```typescript
import { assertDefined } from '@omnitron-dev/titan/errors';

const user = await this.repo.findById(id);
assertDefined(user, 'user not found');
// `user` is `User`, not `User | undefined`.
```

### `assertType(value, predicate, message)` {#asserttypevalue-predicate-message}

Version spécialisée d'`assert` avec un prédicat de type.

## Fabriques personnalisées pour votre projet {#custom-project-factories}

Pour les erreurs propres à votre domaine qui reviennent dans plusieurs modules, encapsulez les fabriques génériques dans un utilitaire dédié au domaine :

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

Cela vaut la peine d'être mis en place lorsque la même erreur apparaît dans plusieurs méthodes.
