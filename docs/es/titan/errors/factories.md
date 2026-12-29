---
sidebar_position: 3
id: "es/titan/errors/factories"
slug: "/es/docs/titan/errors/factories"
title: "Fábricas de errores"
description: "Los espacios de nombres Errors / NetronErrors / HttpErrors / AuthErrors."
locale: "es"
canonicalId: "titan/errors/factories"
canonicalSha256: "9ce69ab9ce11fa4b"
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
más recientes. Usa `Errors.create(code, message, details)` para los códigos que
no tengan una fábrica dedicada.

## `NetronErrors` — específico para RPC {#netronerrors--rpc-specific}

```typescript
import { NetronErrors } from '@omnitron-dev/titan/errors';
```

Envuelve fallos de la capa de transporte. Netron lo utiliza internamente; por lo
general capturarás estos errores en el cliente en lugar de lanzarlos en el
servidor.

| Fábrica                                                       | Qué representa                              |
| ------------------------------------------------------------- | ------------------------------------------- |
| `NetronErrors.serviceNotFound(serviceId)`                     | El servicio no existe                       |
| `NetronErrors.methodNotFound(serviceId, method)`              | El método no existe en el servicio          |
| `NetronErrors.connectionFailed(transport, address, cause?)`   | No se pudo establecer la conexión           |
| `NetronErrors.connectionTimeout(transport, address)`          | El intento de conexión agotó el tiempo de espera |
| `NetronErrors.connectionClosed(transport, reason?)`           | Conexión cerrada (cierre limpio)            |
| `NetronErrors.transportLost(transport, peerId, packetId?, reason?)` | La conexión se perdió en mitad de la RPC (resultado desconocido) |
| `NetronErrors.rpcTimeout(serviceId, method, timeoutMs)`       | La llamada RPC superó su tiempo límite      |
| `NetronErrors.invalidRequest(reason, details?)` / `invalidResponse(...)` | Solicitud o respuesta RPC mal formada |
| `NetronErrors.peerNotFound(peerId)` / `peerDisconnected(...)` / `peerUnauthorized(...)` | Fallos a nivel de peer |
| `NetronErrors.streamClosed(streamId, reason?)` / `streamBackpressure(...)` / `streamError(...)` | Fallos a nivel de stream |
| `NetronErrors.serializeEncode(value, cause?)` / `serializeDecode(...)` | Fallos de (des)serialización       |

Cada método devuelve la subclase de `NetronError` correspondiente
(`ServiceNotFoundError`, `TransportError`, `TransportLostError`,
`RpcError`, `PeerError`, `StreamError`, `SerializationError`).

## `HttpErrors` — cuando necesitas una subclase de `HttpError` {#httperrors--when-you-need-an-httperror-subclass}

```typescript
import { HttpErrors } from '@omnitron-dev/titan/errors';
```

Es similar a `Errors`, pero produce instancias de `HttpError` (o de sus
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

`HttpErrors` también proporciona `HttpErrors.fromStatus(status, message?, details?)`
y `HttpErrors.tooManyRequests(retryAfter?)` (que devuelve `RateLimitError`).

## `AuthErrors` — subclases específicas de autenticación {#autherrors--auth-specific-subclasses}

```typescript
import { AuthErrors } from '@omnitron-dev/titan/errors';
```

Expone `bearerTokenRequired`, `invalidToken`, `tokenExpired` (que producen
`AuthError`) e `insufficientPermissions` (que produce `PermissionError`). Para
`RateLimitError`, usa `Errors.tooManyRequests` o `HttpErrors.tooManyRequests`.

## Funciones auxiliares de conversión {#conversion-helpers}

### `toTitanError(error)` {#totitanerrorerror}

Convierte cualquier valor lanzado (un `Error` nativo, una cadena de texto, un objeto) en
un `TitanError`, clasificando errores de Zod (`400`), códigos `SQLSTATE` de PostgreSQL `22xxx`
(`400`) / `23xxx` (`409`), errores de estado HTTP (`.status` / `.statusCode`),
y enmascarando fallos de programación, del sistema y otros fallos de base de datos como errores `500` genéricos:

```typescript
try {
  await someThirdPartyCall();
} catch (e) {
  throw toTitanError(e);
}
```

Es útil en los límites donde no controlas lo que se lanza.

### `ensureError(value)` {#ensureerrorvalue}

Fuerza la conversión de un valor a un `TitanError`. A diferencia de `toTitanError`, `ensureError`
siempre envuelve un `Error` plano como `500 INTERNAL_ERROR` con su mensaje sin procesar
(sin mapeo de Zod / SQLSTATE ni enmascaramiento de fallos).

### `assert(condition, errorOrMessage, details?)` {#assertcondition-errorormessage-details}

Lanza un `TitanError` si la condición es falsa (pasar una cadena de mensaje simple
lanza `500 INTERNAL_ERROR`; pasa una instancia de `TitanError` para un código de estado
específico). Acota el tipo en la rama verdadera:

```typescript
import { assert, Errors } from '@omnitron-dev/titan/errors';

function process(input: Input | null) {
  assert(input !== null, Errors.badRequest('input required'));
  // input is `Input` here, not `Input | null`.
}
```

### `assertDefined(value, message)` {#assertdefinedvalue-message}

Un `assert` especializado para null/undefined — ten en cuenta que lanza
`500 INTERNAL_ERROR` (no `404`), así que usa `if (!user) throw Errors.notFound(...)`
o `assert(user != null, Errors.notFound('user', id))` para errores 404 orientados al cliente:

```typescript
import { assertDefined } from '@omnitron-dev/titan/errors';

const config = registry.get('primary');
assertDefined(config, 'primary config missing');
// `config` is narrowed to non-null / non-undefined.
```

### `assertType(value, predicate, message)` {#asserttypevalue-predicate-message}

Un `assert` especializado con un predicado de tipo (lanza `400 BAD_REQUEST` si
no coincide).

Entre las utilidades adicionales de manejo de errores exportadas desde `@omnitron-dev/titan/errors`
se incluyen `tryAsync`, `trySync`, `handleError`, `ErrorHandlerChain`,
`createErrorBoundary`, `retryWithBackoff`, `ErrorLogger`, `ErrorMatcher` y
`documentContractErrors`. (Ten en cuenta que `@omnitron-dev/titan/errors` también exporta
una clase ligera `CircuitBreaker<T>` que es distinta de la clase completa
`CircuitBreaker` con emisión de eventos en `@omnitron-dev/titan/utils`.)

## Fábricas personalizadas de proyecto {#custom-project-factories}

Para errores específicos del dominio que se repiten entre módulos, envuelve las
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
