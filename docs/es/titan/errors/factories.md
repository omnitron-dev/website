---
sidebar_position: 3
id: "es/titan/errors/factories"
slug: "/es/docs/titan/errors/factories"
title: "Fábricas de errores"
description: "Los espacios de nombres Errors / NetronErrors / HttpErrors / AuthErrors."
locale: "es"
canonicalId: "titan/errors/factories"
canonicalSha256: "aff9751fb130d35f"
---

# Fábricas de errores {#error-factories}

Una fábrica es una función que produce un `TitanError` correctamente tipado
para un patrón común. Titan agrupa las fábricas en cuatro espacios de nombres.

## `Errors` — el espacio de nombres general {#errors--the-general-namespace}

```typescript
import { Errors } from '@omnitron-dev/titan/errors';
```

| Fábrica                                          | Estado | Código                |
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
| `Errors.create(code, message, details?)`         | varía  | cualquiera            |

`Errors.validation(fields, options?)` recibe un arreglo de
`{ field, message, code? }` (delegando en
`ValidationError.fromFieldErrors`), no una cadena de mensaje.
`Errors.tooManyRequests` devuelve una subclase de `RateLimitError`.

El catálogo es exhaustivo; consulta el código fuente para ver los métodos
más recientes. Usa `Errors.create(code, message, details)` para códigos que
no cuentan con una fábrica dedicada.

## `NetronErrors` — específico de RPC {#netronerrors--rpc-specific}

```typescript
import { NetronErrors } from '@omnitron-dev/titan/errors';
```

Envuelve fallos de la capa de transporte. Netron lo utiliza internamente; por lo
general los capturarás en el cliente en lugar de lanzarlos en el servidor.

| Fábrica                                                                 | Qué representa                                                 |
| ----------------------------------------------------------------------- | -------------------------------------------------------------- |
| `NetronErrors.serviceNotFound(serviceId)`                               | No existe el servicio                                          |
| `NetronErrors.methodNotFound(serviceId, method)`                        | No existe el método en el servicio                             |
| `NetronErrors.connectionFailed(transport, address, cause?)`             | No se pudo establecer la conexión                              |
| `NetronErrors.connectionTimeout(transport, address)`                    | El intento de conexión agotó el tiempo de espera               |
| `NetronErrors.connectionClosed(transport, reason?)`                     | Conexión cerrada (cierre limpio)                               |
| `NetronErrors.transportLost(transport, peerId, packetId?, reason?)`     | La conexión se perdió en mitad de la RPC (resultado desconocido) |
| `NetronErrors.rpcTimeout(serviceId, method, timeoutMs)`                 | La llamada RPC superó su plazo de tiempo                       |
| `NetronErrors.invalidRequest(reason, details?)`                         | Solicitud RPC mal formada                                      |
| `NetronErrors.peerNotFound(peerId)` / `peerDisconnected(...)`           | Fallos a nivel de par (peer)                                   |
| `NetronErrors.streamClosed(streamId, reason?)` / `streamBackpressure(...)` | Fallos a nivel de flujo (stream)                            |
| `NetronErrors.serializeEncode(value, cause?)` / `serializeDecode(...)`  | Fallos de serialización y deserialización                      |

Cada una devuelve la subclase de `NetronError` correspondiente
(`ServiceNotFoundError`, `TransportError`, `TransportLostError`,
`RpcError`, `PeerError`, `StreamError`, `SerializationError`).

## `HttpErrors` — cuando necesitas una subclase de `HttpError` {#httperrors--when-you-need-an-httperror-subclass}

```typescript
import { HttpErrors } from '@omnitron-dev/titan/errors';
```

Al igual que `Errors`, pero produce instancias de `HttpError` (o sus
subclases) para que funcione `instanceof HttpError`:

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

## `AuthErrors` — subclases específicas de autenticación {#autherrors--auth-specific-subclasses}

```typescript
import { AuthErrors } from '@omnitron-dev/titan/errors';
```

Produce instancias de `AuthError`, `PermissionError` o `RateLimitError`.
Úsalo cuando el despacho basado en clases sea importante en el cliente.

## Funciones auxiliares de conversión {#conversion-helpers}

### `toTitanError(error)` {#totitanerrorerror}

Convierte cualquier valor lanzado (un `Error` nativo, una cadena, un objeto) en
un `TitanError`:

```typescript
try {
  await someThirdPartyCall();
} catch (e) {
  throw toTitanError(e);
}
```

Es útil en límites donde no controlas qué se lanza.

### `ensureError(value)` {#ensureerrorvalue}

Convierte un valor en un `TitanError`. Es igual que `toTitanError`, pero con
una política ligeramente distinta para entradas que no son errores.

### `assert(condition, errorOrMessage, details?)` {#assertcondition-errorormessage-details}

Lanza un `TitanError` si la condición es falsy. Reduce el tipo en la
rama truthy:

```typescript
import { assert, Errors } from '@omnitron-dev/titan/errors';

function process(input: Input | null) {
  assert(input !== null, Errors.badRequest('input required'));
  // input is `Input` here, not `Input | null`.
}
```

### `assertDefined(value, message)` {#assertdefinedvalue-message}

`assert` especializado para `null` o `undefined`:

```typescript
import { assertDefined } from '@omnitron-dev/titan/errors';

const user = await this.repo.findById(id);
assertDefined(user, 'user not found');
// `user` is `User`, not `User | undefined`.
```

### `assertType(value, predicate, message)` {#asserttypevalue-predicate-message}

`assert` especializado con un predicado de tipo.

## Fábricas personalizadas del proyecto {#custom-project-factories}

Para errores específicos de dominio que se repiten entre módulos, envuelve las
fábricas genéricas en una función auxiliar por dominio:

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

Vale la pena hacerlo cuando el mismo error aparece en múltiples métodos.
