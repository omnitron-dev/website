---
sidebar_position: 1
id: "es/titan/errors/overview"
slug: "/es/docs/titan/errors/overview"
title: "Errores"
description: "Un sistema de errores tipados basado en TitanError, códigos de estado HTTP y fábricas impulsadas por ErrorCode."
locale: "es"
canonicalId: "titan/errors/overview"
canonicalSha256: "4232f2fd219eb592"
---

# Errores {#errors}

Los errores en Titan son **valores**: instancias de `TitanError` (o de una de sus subclases específicas) que contienen un código, un estado de estilo HTTP, un mensaje y un objeto estructurado `details`. Se serializan a través de Netron conservando su identidad.

Esta página es el punto de entrada. Más detalles en:

- [Jerarquía](./hierarchy.md) — cada clase de error.
- [Fábricas](./factories.md) — los espacios de nombres `Errors`, `NetronErrors`,
  `HttpErrors`, `AuthErrors`.
- [Clasificación](./classification.md) — particionamiento de errores para
  telemetría y resiliencia.

## La clase base — `TitanError` {#the-base-class--titanerror}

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

Tres razones por las que hereda del `Error` nativo:

- `instanceof Error` mantiene la compatibilidad con herramientas de terceros.
- Se conserva la propiedad `stack`.
- Los seguimientos de pila asíncronos en versiones modernas de Node se adjuntan de forma natural.

Se construye directamente cuando ninguna fábrica se ajusta:

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

throw new TitanError({
  code:    ErrorCode.CONFLICT,
  message: 'Cannot delete user with active orders',
  details: { userId, orderCount: 5 },
});
```

## `ErrorCode` — el vocabulario universal {#errorcode--the-universal-vocabulary}

`ErrorCode` es la enumeración que utiliza el framework para clasificar errores. Cada código se asigna a:

- Un estado HTTP (400, 401, 404, 422, 429, 500, 503, …).
- Una `ErrorCategory` (error de cliente frente a error de servidor o transitorio).
- Un mensaje predeterminado.
- Una sugerencia de política de reintentos.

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

## Lanzar el error adecuado {#throwing-the-right-error}

La forma idiomática de lanzar un error es mediante el espacio de nombres `Errors`: métodos de fábrica concisos que producen un `TitanError` correctamente tipado:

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

El espacio de nombres `Errors` dispone de métodos para cada caso común:

| Fábrica                               | Estado | Código                |
| ------------------------------------- | ------ | --------------------- |
| `Errors.badRequest(msg, …)`           | 400    | `BAD_REQUEST`         |
| `Errors.unauthorized(...)`            | 401    | `UNAUTHORIZED`        |
| `Errors.forbidden(...)`               | 403    | `FORBIDDEN`           |
| `Errors.notFound(resource, id?)`      | 404    | `NOT_FOUND`           |
| `Errors.conflict(msg, …)`             | 409    | `CONFLICT`            |
| `Errors.alreadyExists(resource, id?)` | 409    | `CONFLICT`            |
| `Errors.validation(fields, opts?)`    | 422    | `VALIDATION_ERROR`    |
| `Errors.tooManyRequests(retryAfter?)` | 429    | `TOO_MANY_REQUESTS`   |
| `Errors.internal(msg, ...)`           | 500    | `INTERNAL_ERROR`      |
| `Errors.unavailable(...)`             | 503    | `SERVICE_UNAVAILABLE` |

Otros espacios de nombres:

- **`NetronErrors`** — específicos del transporte (`serviceNotFound`,
  `methodNotFound`, `connectionFailed`, `rpcTimeout`, …).
- **`HttpErrors`** — cuando desea específicamente una subclase
  `HttpError`.
- **`AuthErrors`** — para las subclases `AuthError` y `PermissionError`
  (utilice `Errors.tooManyRequests` / `HttpErrors.tooManyRequests` para
  `RateLimitError`).

Consulte [Fábricas](./factories.md) para ver la API completa.

## El código de estado HTTP es universal {#the-http-status-code-is-universal}

Los códigos de estado son el puente entre cada transporte y cada framework. Incluso si sirve a través de WebSocket, su error lleva un código de estado de estilo HTTP para que el cliente (o cualquier middleware) pueda enrutar según este.

## En el cliente {#on-the-client}

Netron conserva el código de error, el estado y los detalles a través de la red. El cliente recibe un `TitanError` (o la subclase correspondiente) con la misma carga útil:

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

Para la discriminación basada en clases, compruebe las clases de error más específicas (`HttpError`, `AuthError`, `PermissionError`, `RateLimitError`, `AggregateError`, `DomainError`); consulte [Jerarquía](./hierarchy.md).

## Errores internos frente a errores de dominio {#internal-vs-domain-errors}

El framework distingue dos categorías:

- **Errores de dominio** — instancias de `TitanError` (o sus subclases)
  lanzadas desde su lógica de negocio. Visibles para el cliente. El cliente
  recibe el error tipado con el código, el estado y los detalles intactos.
- **Errores nativos o de terceros** — convertidos mediante `toTitanError(error)`:
  - Los errores de validación de Zod se convierten en `400 BAD_REQUEST` con `issues` estructurados.
  - Los `SQLSTATE` `22xxx` de PostgreSQL se convierten en `400` y los `23xxx` en `409`
    (con mensajes enmascarados seguros para el cliente).
  - Los errores que contienen `.status` / `.statusCode` conservan su estado HTTP y su
    mensaje.
  - Los fallos de programación (`TypeError`, `RangeError`, `ReferenceError`,
    `SyntaxError`), los errores del sistema (`errno` / `syscall` / `ERR_*`) y otros
    fallos de base de datos se enmascaran como respuestas genéricas `500 INTERNAL_ERROR` para que
    nunca se filtren detalles internos ni seguimientos de pila.
  - Un `new Error('...')` simple sin esos marcadores se convierte en `500 INTERNAL_ERROR`
    conservando su mensaje (por lo que nunca debe interpolar secretos ni rutas internas
    en mensajes de `Error` simples).

**Lance siempre un `TitanError` (mediante una fábrica) para los fallos visibles para el cliente.** Un simple `throw new Error('user not found')` se convierte en un 500 para el llamador, sin estructura sobre la que pueda actuar.

## Errores en hooks del ciclo de vida {#errors-in-lifecycle-hooks}

Un hook del ciclo de vida que lanza un error aborta la fase correspondiente. El error se registra con el nombre del proveedor o módulo que falló y se vuelve a lanzar desde `Application.start()` (para `onInit` del proveedor o `onStart` del módulo o aplicación) o se registra y aísla (para `onStop` del módulo o aplicación o `onDestroy` del proveedor).

Para condiciones reintentables en `onStart` del módulo (o `app.onStart`), utilice la función auxiliar `computeBackoff` en `@omnitron-dev/titan/utils` con su propio bucle de reintentos. No permita que un fallo transitorio bloquee todo el arranque.

## Funciones auxiliares {#helper-functions}

- `createError(options)` — construye un `TitanError` a partir de
  `{ code, message, details, ... }`.
- `isErrorCode(error, code)` — devuelve un `boolean` simple que comprueba si
  `error` contiene `code` (no estrecha el tipo de `error` como un guardia de tipos de TypeScript).
- `ensureError(value)` — convierte por coerción cualquier valor lanzado en un
  `TitanError`. Útil para adaptadores que capturan valores desconocidos.
- `toTitanError(error)` — convierte un `Error` nativo (u otra
  clase de error) en un `TitanError`.
- `assert(condition, errorOrMessage)` — lanza un `TitanError` si la
  condición es falsy. Estrecha el tipo del valor.

Para la notificación estructurada de errores operativos con credenciales redactadas fuera de las respuestas RPC, `@omnitron-dev/titan/diagnostics` exporta `describeError`, `redactDiagnosticText` y `sanitizeDiagnostic` junto con el contrato `DiagnosticEvent` / `DiagnosticSink`. Consulte [Diagnósticos operativos](../../omnitron/diagnostics.md#one-transport-independent-contract).
