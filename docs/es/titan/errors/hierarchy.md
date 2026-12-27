---
sidebar_position: 2
id: "es/titan/errors/hierarchy"
slug: "/es/docs/titan/errors/hierarchy"
title: "Jerarquía de errores"
description: "Las clases que exporta el framework y los códigos que clasifican lo que son."
locale: "es"
canonicalId: "titan/errors/hierarchy"
canonicalSha256: "f50ef04bfcdaf503"
---

# Jerarquía de errores {#error-hierarchy}

Titan distingue entre **clases** (los tipos de JavaScript sobre los que puedes usar `instanceof`) y **códigos** (los valores del enum `ErrorCode` que clasifican el error subyacente). La mayoría de los errores son instancias de `TitanError` con un `ErrorCode` específico; unos pocos tienen subclases dedicadas.

## Jerarquía de clases {#class-hierarchy}

```mermaid
classDiagram
  Error <|-- TitanError
  TitanError <|-- HttpError
  HttpError <|-- AuthError
  HttpError <|-- PermissionError
  HttpError <|-- RateLimitError
  TitanError <|-- AggregateError
  TitanError <|-- DomainError

  class TitanError {
    +code: ErrorCode | number
    +category: ErrorCategory
    +httpStatus: number
    +details: object
    +context?: ErrorContext
    +correlationId?: string
    +traceId?: string
  }
  class HttpError { +httpStatus }
  class AuthError { 401 }
  class PermissionError { 403 }
  class RateLimitError { 429 }
  class AggregateError { +errors }
  class DomainError { +domainCode }
```

Ese es el árbol completo de clases.

Errores como "no encontrado" (404), "conflicto" (409) o "validación" (422) **no** son clases separadas: son instancias de `TitanError` con `code: ErrorCode.NOT_FOUND`, `ErrorCode.CONFLICT`, `ErrorCode.VALIDATION_ERROR`. Usa el espacio de nombres `Errors` para lanzarlos; usa `e.code === ErrorCode.X` para discriminarlos en el cliente.

## Las subclases específicas — cuando importa la identidad de la clase {#the-narrow-subclasses--when-class-identity-matters}

Hay subclases dedicadas porque necesitan campos adicionales más allá de lo que transporta `TitanError`:

### `AuthError` (401) {#autherror-401}

Fallo de autenticación. Transporta contexto específico de autenticación (proveedor, motivo e indicaciones para el cliente sobre cómo volver a autenticarse).

```typescript
import { AuthError } from '@omnitron-dev/titan/errors';

// Constructor is positional: (message?, details?, options?)
throw new AuthError('session expired', { reason: 'token_expired', refreshable: true });

// Or use a static factory:
throw AuthError.tokenExpired();
throw AuthError.bearerTokenRequired('api');
throw AuthError.invalidToken('signature mismatch');
```

Captúralo con `instanceof AuthError` cuando quieras un manejo específico de autenticación (por ejemplo, redirigir al inicio de sesión). El tercer argumento `options` incluye `{ authType, realm }` para el encabezado `WWW-Authenticate`.

### `PermissionError` (403) {#permissionerror-403}

Fallo de autorización: quien realiza la llamada es conocido, pero carece del alcance (scope) o rol adecuado. Incluye la capacidad faltante para fines de diagnóstico.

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

Limitación de tasa (throttling). Transporta la indicación de reintento (`retry-after`):

```typescript
import { RateLimitError } from '@omnitron-dev/titan/errors';

// Constructor is positional: (message?, details?, options?)
throw new RateLimitError('too many requests', undefined, { retryAfter: 60 }); // seconds

// Or, most commonly, via the factory:
import { Errors } from '@omnitron-dev/titan/errors';
throw Errors.tooManyRequests(60);
```

`options` acepta `{ limit, remaining, resetTime, retryAfter }`; `getRateLimitHeaders()` genera los encabezados de respuesta `X-RateLimit-*` / `Retry-After` correspondientes.

### `AggregateError` {#aggregateerror}

Múltiples errores agrupados en uno solo. Resulta útil cuando una operación por lotes falla parcialmente:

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

Los errores agrupados se exponen en `.errors`, junto con un resumen de una línea en `.summary`. `TitanError.aggregate(errors, opts?)` es un atajo estático equivalente.

### `DomainError` {#domainerror}

Clase base para clases de error específicas del proyecto. Usa la función auxiliar `defineDomainCodes` para declarar un espacio de nombres de códigos tipado y luego crea errores a partir de él:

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

El framework proporciona las utilidades `createDomainErrorFactory`, `createSimpleDomainFactory`, `isDomainCode`, `isDomainError` y `getDomainCode` para un tipado más rico; consulta el código fuente para ver las firmas actuales.

## El uso amplio de `ErrorCode` {#the-wide-use-of-errorcode}

Para todo lo que *no* esté en el árbol de clases anterior, usa el `ErrorCode` adecuado:

| Estado | Código                     | Lanzar mediante                                                          |
| ------ | -------------------------- | ------------------------------------------------------------------------ |
| 400    | `BAD_REQUEST`              | `Errors.badRequest(...)`                                                 |
| 401    | `UNAUTHORIZED`             | `Errors.unauthorized(...)` o `new AuthError(...)`                        |
| 403    | `FORBIDDEN`                | `Errors.forbidden(...)` o `new PermissionError(...)`                     |
| 404    | `NOT_FOUND`                | `Errors.notFound(resource, id?)`                                         |
| 409    | `CONFLICT`                 | `Errors.conflict(...)` / `Errors.alreadyExists(...)`                     |
| 422    | `VALIDATION_ERROR`         | `Errors.validation(fields, opts?)`                                       |
| 429    | `TOO_MANY_REQUESTS`        | `Errors.tooManyRequests(retryAfter?)` o `new RateLimitError(...)`        |
| 500    | `INTERNAL_ERROR`           | `Errors.internal(...)` (poco frecuente; el framework suele envolverlo)   |
| 503    | `SERVICE_UNAVAILABLE`      | `Errors.unavailable(...)`                                                |

El espacio de nombres `NetronErrors` cubre los fallos específicos de transporte: `serviceNotFound`, `methodNotFound`, `connectionFailed`, `connectionTimeout`, `connectionClosed`, `transportLost`, `peerNotFound`, `rpcTimeout`, `invalidRequest`, `streamClosed`, `serializeEncode`/`serializeDecode`. Producen la subclase de `NetronError` correspondiente (`ServiceNotFoundError`, `TransportError`, `RpcError`, …) con el código apropiado.

## Discriminación en el cliente {#discrimination-on-the-client}

Hay dos formas, ambas compatibles:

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

Usa el despacho basado en clases cuando tengas una subclase. Usa el despacho basado en códigos para el resto de las variantes de `TitanError`.
