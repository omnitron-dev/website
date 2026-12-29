---
id: "titan/errors/factories"
slug: "/docs/titan/errors/factories"
sidebar_position: 3
title: Error Factories
description: The Errors / NetronErrors / HttpErrors / AuthErrors namespaces.
---

# Error Factories

A factory is a function that produces a properly-typed `TitanError`
for a common pattern. Titan groups factories into four namespaces.

## `Errors` — the general namespace {#errors--the-general-namespace}

```typescript
import { Errors } from '@omnitron-dev/titan/errors';
```

| Factory                                          | Status | Code                  |
| ------------------------------------------------ | ------ | --------------------- |
| `Errors.badRequest(message?, details?)`          | 400    | `BAD_REQUEST`         |
| `Errors.unauthorized(message?, details?)`        | 401    | `UNAUTHORIZED`        |
| `Errors.forbidden(message?, details?)`           | 403    | `FORBIDDEN`           |
| `Errors.notFound(resource, id?)`                 | 404    | `NOT_FOUND`           |
| `Errors.conflict(message, details?)`             | 409    | `CONFLICT`            |
| `Errors.alreadyExists(resource, identifier?)`    | 409    | `CONFLICT`            |
| `Errors.validation(fields, options?)`            | 422    | `VALIDATION_ERROR`    |
| `Errors.tooManyRequests(retryAfter?)`            | 429    | `TOO_MANY_REQUESTS`   |
| `Errors.timeout(operation, timeoutMs)`           | 408    | `REQUEST_TIMEOUT`     |
| `Errors.internal(message?, cause?)`              | 500    | `INTERNAL_ERROR`      |
| `Errors.notImplemented(feature)`                 | 501    | `NOT_IMPLEMENTED`     |
| `Errors.unavailable(service, reason?)`           | 503    | `SERVICE_UNAVAILABLE` |
| `Errors.invalidCredentials(message?)`            | 401    | `UNAUTHORIZED`        |
| `Errors.permissionDenied(permission)`            | 403    | `FORBIDDEN`           |
| `Errors.create(code, message, details?)`         | varies | any                   |

`Errors.validation(fields, options?)` takes an array of
`{ field, message, code? }` (delegating to
`ValidationError.fromFieldErrors`) — not a message string.
`Errors.tooManyRequests` returns a `RateLimitError` subclass.

The catalogue is exhaustive — check the source for the latest
methods. Use `Errors.create(code, message, details)` for codes that
don't have a dedicated factory.

## `NetronErrors` — RPC-specific {#netronerrors--rpc-specific}

```typescript
import { NetronErrors } from '@omnitron-dev/titan/errors';
```

Wraps transport-layer failures. Used internally by Netron; you
usually catch these on the client rather than throwing them on the
server.

| Factory                                                       | What it represents                          |
| ------------------------------------------------------------- | ------------------------------------------- |
| `NetronErrors.serviceNotFound(serviceId)`                     | No such service                             |
| `NetronErrors.methodNotFound(serviceId, method)`              | No such method on the service               |
| `NetronErrors.connectionFailed(transport, address, cause?)`   | Could not establish the connection          |
| `NetronErrors.connectionTimeout(transport, address)`          | Connection attempt timed out                |
| `NetronErrors.connectionClosed(transport, reason?)`           | Connection closed (clean shutdown)          |
| `NetronErrors.transportLost(transport, peerId, packetId?, reason?)` | Connection vanished mid-RPC (result unknown) |
| `NetronErrors.rpcTimeout(serviceId, method, timeoutMs)`       | RPC call exceeded its deadline              |
| `NetronErrors.invalidRequest(reason, details?)` / `invalidResponse(...)` | Malformed RPC request or response |
| `NetronErrors.peerNotFound(peerId)` / `peerDisconnected(...)` / `peerUnauthorized(...)` | Peer-level failures |
| `NetronErrors.streamClosed(streamId, reason?)` / `streamBackpressure(...)` / `streamError(...)` | Stream-level failures |
| `NetronErrors.serializeEncode(value, cause?)` / `serializeDecode(...)` | (De)serialization failures        |

Each returns the matching `NetronError` subclass
(`ServiceNotFoundError`, `TransportError`, `TransportLostError`,
`RpcError`, `PeerError`, `StreamError`, `SerializationError`).

## `HttpErrors` — when you need an `HttpError` subclass {#httperrors--when-you-need-an-httperror-subclass}

```typescript
import { HttpErrors } from '@omnitron-dev/titan/errors';
```

Like `Errors`, but produces `HttpError` instances (or its
subclasses) so `instanceof HttpError` works:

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

`HttpErrors` also provides `HttpErrors.fromStatus(status, message?, details?)`
and `HttpErrors.tooManyRequests(retryAfter?)` (returning `RateLimitError`).

## `AuthErrors` — auth-specific subclasses {#autherrors--auth-specific-subclasses}

```typescript
import { AuthErrors } from '@omnitron-dev/titan/errors';
```

Exposes `bearerTokenRequired`, `invalidToken`, `tokenExpired` (producing
`AuthError`), and `insufficientPermissions` (producing `PermissionError`). For
`RateLimitError`, use `Errors.tooManyRequests` or `HttpErrors.tooManyRequests`.

## Conversion helpers {#conversion-helpers}

### `toTitanError(error)` {#totitanerrorerror}

Convert any thrown value (a native `Error`, a string, an object) into
a `TitanError`, classifying Zod errors (`400`), PostgreSQL `SQLSTATE` `22xxx`
(`400`) / `23xxx` (`409`), HTTP-status errors (`.status` / `.statusCode`),
and masking programming, system, and other database faults as generic `500`s:

```typescript
try {
  await someThirdPartyCall();
} catch (e) {
  throw toTitanError(e);
}
```

Useful at boundaries where you do not control what's thrown.

### `ensureError(value)` {#ensureerrorvalue}

Coerce a value into a `TitanError`. Unlike `toTitanError`, `ensureError`
always wraps a plain `Error` as `500 INTERNAL_ERROR` with its raw message
(no Zod / SQLSTATE mapping or fault masking).

### `assert(condition, errorOrMessage, details?)` {#assertcondition-errorormessage-details}

Throw a `TitanError` if the condition is falsy (passing a plain string message
throws `500 INTERNAL_ERROR`; pass a `TitanError` instance for a specific status
code). Type-narrows on the truthy branch:

```typescript
import { assert, Errors } from '@omnitron-dev/titan/errors';

function process(input: Input | null) {
  assert(input !== null, Errors.badRequest('input required'));
  // input is `Input` here, not `Input | null`.
}
```

### `assertDefined(value, message)` {#assertdefinedvalue-message}

Specialised `assert` for null/undefined — note that it throws
`500 INTERNAL_ERROR` (not `404`), so use `if (!user) throw Errors.notFound(...)`
or `assert(user != null, Errors.notFound('user', id))` for client-facing 404s:

```typescript
import { assertDefined } from '@omnitron-dev/titan/errors';

const config = registry.get('primary');
assertDefined(config, 'primary config missing');
// `config` is narrowed to non-null / non-undefined.
```

### `assertType(value, predicate, message)` {#asserttypevalue-predicate-message}

Specialised `assert` with a type predicate (throws `400 BAD_REQUEST` on
mismatch).

Additional error-handling utilities exported from `@omnitron-dev/titan/errors`
include `tryAsync`, `trySync`, `handleError`, `ErrorHandlerChain`,
`createErrorBoundary`, `retryWithBackoff`, `ErrorLogger`, `ErrorMatcher`, and
`documentContractErrors`. (Note that `@omnitron-dev/titan/errors` also exports
a lightweight `CircuitBreaker<T>` class that is distinct from the full
event-emitting `CircuitBreaker` in `@omnitron-dev/titan/utils`.)

## Custom project factories {#custom-project-factories}

For domain-specific errors that recur across modules, wrap the
generic factories in a per-domain helper:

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

Worth doing when the same error appears in multiple methods.
