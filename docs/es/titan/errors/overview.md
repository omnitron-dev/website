---
sidebar_position: 1
id: "es/titan/errors/overview"
slug: "/es/docs/titan/errors/overview"
title: "Errores"
description: "Un sistema de errores tipado basado en TitanError, códigos de estado HTTP y factorías impulsadas por ErrorCode."
locale: "es"
canonicalId: "titan/errors/overview"
canonicalSha256: "879aeec551b16d33"
---

# Errores {#errors}

Los errores en Titan son **valores**: instancias de `TitanError` (o de una de
sus subclases específicas) que contienen un código, un estado de estilo HTTP, un
mensaje y un objeto `details` estructurado. Se serializan a través de
Netron preservando su identidad.

Esta página es el punto de entrada. Más detalles en:

- [Jerarquía](./hierarchy.md) — cada clase de error.
- [Factorías](./factories.md) — los espacios de nombres `Errors`, `NetronErrors`,
  `HttpErrors` y `AuthErrors`.
- [Clasificación](./classification.md) — partición de errores para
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
- Las trazas de pila asíncronas en Node moderno se adjuntan de forma natural.

Se construye directamente cuando ninguna factoría encaja:

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

throw new TitanError({
  code:    ErrorCode.CONFLICT,
  message: 'Cannot delete user with active orders',
  details: { userId, orderCount: 5 },
});
```

## `ErrorCode` — el vocabulario universal {#errorcode--the-universal-vocabulary}

`ErrorCode` es el enum que utiliza el framework para clasificar los errores. Cada
código se asigna a:

- Un estado HTTP (400, 401, 404, 422, 429, 500, 503, …).
- Una `ErrorCategory` (error de cliente frente a error de servidor o error transitorio).
- Un mensaje predeterminado.
- Una indicación de política de reintentos.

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

La forma idiomática de lanzar errores es a través del espacio de nombres `Errors`:
métodos de factoría concisos que producen un `TitanError` correctamente tipado:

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

El espacio de nombres `Errors` dispone de métodos para cada caso habitual:

| Factoría                     | Estado | Código                |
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

Otros espacios de nombres:

- **`NetronErrors`** — específicos del transporte (`serviceNotFound`,
  `methodNotFound`, `connectionFailed`, `rpcTimeout`, …).
- **`HttpErrors`** — cuando se desea específicamente una subclase
  `HttpError`.
- **`AuthErrors`** — para las subclases `AuthError` y `PermissionError`
  (usa `Errors.tooManyRequests` / `HttpErrors.tooManyRequests` para
  `RateLimitError`).

Consulta [Factorías](./factories.md) para ver la superficie completa.

## El código de estado HTTP es universal {#the-http-status-code-is-universal}

Los códigos de estado son el puente entre cada transporte y cada
framework. Incluso si sirves por WebSocket, tu error lleva un
código de estado de estilo HTTP para que el cliente (o cualquier middleware) pueda
enrutar según él.

## En el cliente {#on-the-client}

Netron preserva el `code`, `httpStatus`, `message` y `details` del error
a través de la red. Los clientes remotos reciben un `TitanError` con esa carga útil
preservada (en transportes binarios y `@omnitron-dev/netron-browser`,
los errores deserializados desde la red llegan como `TitanError`; solo
`parseHttpError` de Node HTTP reconstruye además `AuthError` para `401` y
`RateLimitError` para `429` — `PermissionError`, `DomainError` y
`AggregateError` nunca se reconstruyen como subclases en clientes remotos):

```typescript
import { TitanError, ErrorCode, getDomainCode } from '@omnitron-dev/titan/errors';

try {
  await users.findById('missing');
} catch (e) {
  if (e instanceof TitanError && e.code === ErrorCode.NOT_FOUND) {
    // e.details.resource === 'user', e.details.id === 'missing'
  }
}
```

En clientes remotos, discrimina siempre mediante `e instanceof TitanError` junto
con `e.code` (o `getDomainCode(e)` para códigos específicos de dominio). Reserva
las comprobaciones `instanceof` de subclases más específicas (`AuthError`, `PermissionError`,
`RateLimitError`, `AggregateError`, `DomainError`) para capturas dentro del mismo proceso
(o `401` / `429` de Node HTTP) — consulta [Jerarquía](./hierarchy.md).

## Errores internos frente a errores de dominio {#internal-vs-domain-errors}

El framework distingue dos categorías:

- **Errores de dominio** — instancias de `TitanError` (o sus subclases)
  lanzadas desde tu lógica de negocio. Visibles para el cliente. El cliente
  recibe el error tipado con su código, estado y detalles intactos.
- **Errores nativos / de terceros** — convertidos mediante `toTitanError(error)`:
  - Los errores de validación de Zod pasan a ser `400 BAD_REQUEST` con `issues` estructurados.
  - Un `SQLSTATE` `22xxx` de PostgreSQL pasa a ser `400` y `23xxx` pasa a ser `409`
    (con mensajes enmascarados seguros para el cliente).
  - Los errores que incluyen `.status` / `.statusCode` preservan su estado HTTP y
    su mensaje.
  - Los fallos de programación (`TypeError`, `RangeError`, `ReferenceError`,
    `SyntaxError`), los errores del sistema (`errno` / `syscall` / `ERR_*`) y otros
    fallos de base de datos se enmascaran como respuestas genéricas `500 INTERNAL_ERROR` para que
    nunca se filtren detalles internos ni trazas de pila.
  - Un `new Error('...')` simple sin esos marcadores se convierte en `500 INTERNAL_ERROR`
    conservando su mensaje (así que nunca interpoles secretos ni rutas internas
    en mensajes de `Error` simples).

**Lanza siempre `TitanError` (a través de una factoría) para los fallos visibles
para el cliente.** Un `throw new Error('user not found')` simple se convierte en un 500
para quien realiza la llamada, sin ninguna estructura sobre la que pueda actuar.

## Errores en los hooks del ciclo de vida {#errors-in-lifecycle-hooks}

El manejo de fallos depende de la fase:

- **`onInit()` / `@PostConstruct` de un proveedor eager** — rechaza
  `Application.create()` durante `eagerlyInitialize()` (cualquier hook restante
  recogido por `container.initialize()` al final de `start()` registra errores sin
  abortar el arranque).
- **`onStart` de módulo o de aplicación** — registra el módulo/hook que falló, revierte
  los módulos iniciados en orden inverso, desecha el contenedor y vuelve a lanzar el error
  desde `Application.start()`.
- **`onStop` de aplicación** — vuelve a lanzar el error a menos que se pase `app.stop({ force: true })`.
- **`onStop` de módulo y `onDestroy` de proveedor** — se registran y aíslan durante
  el apagado ordenado para que los demás hooks de desmontaje sigan ejecutándose (`app.stop({ graceful: false })`
  sin `force: true` vuelve a lanzar los errores de `onStop` del módulo).

Para condiciones reintentables en `onStart` de módulo (o `app.onStart`), usa el
helper `computeBackoff` en `@omnitron-dev/titan/utils` con tu propio bucle de
reintentos. No dejes que un fallo transitorio detenga todo el arranque.

## Funciones auxiliares {#helper-functions}

- `createError(options)` — construye un `TitanError` a partir de
  `{ code, message, details, ... }`.
- `isErrorCode(error, code)` — devuelve un `boolean` simple que comprueba si
  `error` contiene `code` (no estrecha el tipo de `error` como un type guard de TypeScript).
- `ensureError(value)` — fuerza cualquier valor lanzado a convertirse en un
  `TitanError`. Útil para adaptadores que capturan valores desconocidos.
- `toTitanError(error)` — convierte un `Error` nativo (u otra
  clase de error) en un `TitanError`.
- `assert(condition, errorOrMessage)` — lanza un `TitanError` si la
  condición es falsy. Estrecha el tipo del valor.

Para el reporte estructurado de errores operativos con credenciales ocultadas fuera de las
respuestas RPC, `@omnitron-dev/titan/diagnostics` exporta `describeError`,
`redactDiagnosticText` y `sanitizeDiagnostic` junto con el contrato
`DiagnosticEvent` / `DiagnosticSink`. Consulta
[Diagnósticos operativos](../../omnitron/diagnostics.md#one-transport-independent-contract).
