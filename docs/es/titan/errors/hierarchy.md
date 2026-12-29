---
sidebar_position: 2
id: "es/titan/errors/hierarchy"
slug: "/es/docs/titan/errors/hierarchy"
title: "Jerarquía de errores"
description: "Las clases que exporta el framework y los códigos que clasifican qué representan."
locale: "es"
canonicalId: "titan/errors/hierarchy"
canonicalSha256: "75f7118e2742da15"
---

# Jerarquía de errores {#error-hierarchy}

Titan distingue entre **clases** (los tipos de JavaScript que puedes
comprobar con `instanceof`) y **códigos** (los valores del enum `ErrorCode`
que clasifican el error subyacente). La mayoría de los errores son instancias de
`TitanError` con un `ErrorCode` específico; unos pocos tienen subclases
dedicadas.

## Jerarquía de clases {#class-hierarchy}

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

`NetronError` se especializa además en 8 subclases: `ServiceNotFoundError`,
`MethodNotFoundError`, `TransportError`, `TransportLostError`, `PeerError`,
`RpcError`, `StreamError` y `SerializationError`.

Los errores como «not found» (404) y «conflict» (409) **no** son clases
independientes: son instancias de `TitanError` con `code: ErrorCode.NOT_FOUND`
y `ErrorCode.CONFLICT`. `Errors.validation(...)` devuelve la clase
`ValidationError` de `@omnitron-dev/titan/errors` (`code: ErrorCode.VALIDATION_ERROR`, 422).
Usa el espacio de nombres `Errors` para lanzarlos; usa `e.code === ErrorCode.X`
para discriminarlos en el cliente.

:::note{title="Dos clases `ValidationError` / `ServiceError`"}
`@omnitron-dev/titan/validation` exporta sus propias clases `ValidationError` y
`ServiceError`, que **no** comparten `instanceof` con `ValidationError` /
`ServiceError` de `@omnitron-dev/titan/errors`. Llama a `.toCanonical()` en los
errores del módulo de validación o comprueba `e.code` al manejar errores entre
ambos puntos de entrada.
:::

Cuando se decodifica desde una respuesta HTTP, `TitanError.responseStatus`
registra el estado real de transporte HTTP independientemente del `httpStatus`
mapeado (se excluye de los sobres de red RPC para que un código en el cuerpo no
pueda falsificar un estado de transporte, y es comprobado por
`TitanError.isRetryable()`).

## Las subclases específicas: cuándo importa la identidad de la clase {#the-narrow-subclasses--when-class-identity-matters}

Tres subclases son dedicadas porque necesitan campos adicionales más allá
de los que incluye `TitanError`:

### `AuthError` (401) {#autherror-401}

Fallo de autenticación. Incluye contexto específico de autenticación
(proveedor, motivo, indicaciones para el cliente sobre cómo volver a
autenticarse).

```typescript
import { AuthError } from '@omnitron-dev/titan/errors';

// Constructor is positional: (message?, details?, options?)
throw new AuthError('session expired', { reason: 'token_expired', refreshable: true });

// Or use a static factory:
throw AuthError.tokenExpired();
throw AuthError.bearerTokenRequired('api');
throw AuthError.invalidToken('signature mismatch');
```

Captura mediante `instanceof AuthError` cuando quieras un manejo específico
de autenticación (por ejemplo, redirigir al inicio de sesión). El tercer
argumento `options` lleva `{ authType, realm }` para la cabecera
`WWW-Authenticate`.

### `PermissionError` (403) {#permissionerror-403}

Fallo de autorización: el llamante es conocido, pero carece del ámbito o rol
adecuado. Incluye la capacidad faltante para diagnóstico.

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

Limitación de tasa. Incluye la indicación de reintento:

```typescript
import { RateLimitError } from '@omnitron-dev/titan/errors';

// Constructor is positional: (message?, details?, options?)
throw new RateLimitError('too many requests', undefined, { retryAfter: 60 }); // seconds

// Or, most commonly, via the factory:
import { Errors } from '@omnitron-dev/titan/errors';
throw Errors.tooManyRequests(60);
```

`options` acepta `{ limit, remaining, resetTime, retryAfter }`;
`getRateLimitHeaders()` genera las cabeceras de respuesta correspondientes
`X-RateLimit-*` / `Retry-After`. En las respuestas HTTP `429` y `503`,
`parseHttpError` / `decodeHttpError` conservan el mayor entre la cabecera
`Retry-After` y `details.retryAfter`, y `TitanError.getRetryStrategy()`
respeta ese mínimo, devolviendo `shouldRetry: false` si el retraso requerido
no es válido o supera `2_147_483_647` ms.

### `AggregateError` {#aggregateerror}

Múltiples errores agrupados en uno solo. Útil cuando una operación por lotes
falla parcialmente:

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

Los errores agrupados se exponen en `.errors`, junto con un resumen de una
línea en `.summary`. `TitanError.aggregate(errors, opts?)` es un atajo
estático equivalente.

### `DomainError` {#domainerror}

Base para clases de error específicas del proyecto. Usa el asistente
`defineDomainCodes` para declarar un espacio de nombres de códigos tipado
y luego crea errores a partir de él:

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

El framework proporciona los asistentes `createDomainErrorFactory`,
`createSimpleDomainFactory`, `isDomainCode`, `isDomainError` y
`getDomainCode` para un tipado más completo; consulta el código fuente
para ver las firmas actuales.

## El uso generalizado de `ErrorCode` {#the-wide-use-of-errorcode}

Para todo lo que *no* esté en el árbol de clases anterior, usa el
`ErrorCode` apropiado:

| Estado | Código                     | Lanzar mediante                    |
| ------ | -------------------------- | ---------------------------------- |
| 400    | `BAD_REQUEST`              | `Errors.badRequest(...)`           |
| 401    | `UNAUTHORIZED`             | `Errors.unauthorized(...)` o `new AuthError(...)` |
| 403    | `FORBIDDEN`                | `Errors.forbidden(...)` o `new PermissionError(...)` |
| 404    | `NOT_FOUND`                | `Errors.notFound(resource, id?)`   |
| 409    | `CONFLICT`                 | `Errors.conflict(...)` / `Errors.alreadyExists(...)` |
| 422    | `VALIDATION_ERROR`         | `Errors.validation(fields, opts?)` |
| 429    | `TOO_MANY_REQUESTS`        | `Errors.tooManyRequests(retryAfter?)` o `new RateLimitError(...)` |
| 500    | `INTERNAL_ERROR`           | `Errors.internal(...)` (poco común; el framework suele envolverlo) |
| 503    | `SERVICE_UNAVAILABLE`      | `Errors.unavailable(...)`          |

El espacio de nombres `NetronErrors` cubre fallos específicos de transporte:
`serviceNotFound`, `methodNotFound`, `connectionFailed`,
`connectionTimeout`, `connectionClosed`, `transportLost`,
`peerNotFound`, `rpcTimeout`, `invalidRequest`, `streamClosed`,
`serializeEncode`/`serializeDecode`. Producen la subclase correspondiente
de `NetronError` (`ServiceNotFoundError`, `TransportError`,
`RpcError`, …) con el código apropiado.

## Discriminación en el cliente {#discrimination-on-the-client}

Dos formas, ambas compatibles:

```typescript
import { TitanError, ErrorCode, AuthError, PermissionError, RateLimitError }
  from '@omnitron-dev/titan/errors';

catch (e) {
  // By class (works for the four subclasses above + DomainError)
  if (e instanceof AuthError)        return redirectToLogin();
  if (e instanceof PermissionError)  return showForbiddenScreen();
  if (e instanceof RateLimitError)   return backoff(e.details.retryAfter);

  // By code (for everything else)
  if (e instanceof TitanError) {
    switch (e.code) {
      case ErrorCode.NOT_FOUND:        return show404();
      case ErrorCode.CONFLICT:         return showConflict(e.details);
      case ErrorCode.VALIDATION_ERROR: return showFormErrors(e.details);
    }
  }

  // Unknown — re-throw
  throw e;
}
```

Usa el despacho basado en clases cuando tengas una subclase. Usa el despacho
basado en códigos para el resto de variantes de `TitanError`.
