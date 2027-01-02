---
id: "titan/errors/overview"
slug: "/docs/titan/errors/overview"
sidebar_position: 1
title: Errors
description: A typed error system built on TitanError, HTTP status codes, and ErrorCode-driven factories.
---

# Errors

Errors in Titan are **values** — instances of `TitanError` (or one of
its narrow subclasses) carrying a code, an HTTP-style status, a
message, and a structured `details` object. They serialise across
Netron preserving their identity.

This page is the entry point. Detail in:

- [Hierarchy](./hierarchy.md) — every error class.
- [Factories](./factories.md) — the `Errors`, `NetronErrors`,
  `HttpErrors`, `AuthErrors` namespaces.
- [Classification](./classification.md) — partitioning errors for
  telemetry and resilience.

## The base class — `TitanError` {#the-base-class--titanerror}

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

Three reasons it inherits from native `Error`:

- `instanceof Error` keeps third-party tooling happy.
- The `stack` property is preserved.
- Async stack traces in modern Node attach naturally.

Constructed directly when no factory fits:

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

throw new TitanError({
  code:    ErrorCode.CONFLICT,
  message: 'Cannot delete user with active orders',
  details: { userId, orderCount: 5 },
});
```

## `ErrorCode` — the universal vocabulary {#errorcode--the-universal-vocabulary}

`ErrorCode` is the enum the framework uses to classify errors. Each
code maps to:

- An HTTP status (400, 401, 404, 422, 429, 500, 503, …).
- An `ErrorCategory` (client error vs server error vs transient).
- A default message.
- A retry policy hint.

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

## Throwing the right error {#throwing-the-right-error}

The idiomatic way to throw is through the `Errors` namespace —
short factory methods that produce a properly-typed `TitanError`:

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

The `Errors` namespace has methods for every common case:

| Factory                      | Status | Code                  |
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

Other namespaces:

- **`NetronErrors`** — transport-specific (`serviceNotFound`,
  `methodNotFound`, `connectionFailed`, `rpcTimeout`, …).
- **`HttpErrors`** — when you want a `HttpError` subclass
  specifically.
- **`AuthErrors`** — for `AuthError` and `PermissionError` subclasses
  (use `Errors.tooManyRequests` / `HttpErrors.tooManyRequests` for
  `RateLimitError`).

See [Factories](./factories.md) for the full surface.

## The HTTP status code is universal {#the-http-status-code-is-universal}

Status codes are the bridge between every transport and every
framework. Even if you serve over WebSocket, your error carries an
HTTP-style status code so the client (or any middleware) can route
on it.

## On the client {#on-the-client}

Netron preserves the error `code`, `httpStatus`, `message`, and `details`
across the wire. Remote clients receive a `TitanError` with that payload
preserved (across binary transports and `@omnitron-dev/netron-browser`,
wire-deserialized errors arrive as `TitanError`; only Node HTTP's
`parseHttpError` additionally reconstructs `AuthError` for `401` and
`RateLimitError` for `429` — `PermissionError`, `DomainError`, and
`AggregateError` are never reconstructed as subclasses on remote clients):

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

On remote clients, always discriminate on `e instanceof TitanError` together
with `e.code` (or `getDomainCode(e)` for domain-specific codes). Reserve
narrower subclass `instanceof` checks (`AuthError`, `PermissionError`,
`RateLimitError`, `AggregateError`, `DomainError`) for in-process catches
(or Node HTTP `401` / `429`) — see [Hierarchy](./hierarchy.md).

## Internal vs domain errors {#internal-vs-domain-errors}

Two categories the framework distinguishes:

- **Domain errors** — instances of `TitanError` (or its subclasses)
  thrown from your business logic. Client-visible. The client
  receives the typed error with intact code, status, and details.
- **Native / third-party errors** — converted through `toTitanError(error)`:
  - Zod validation errors become `400 BAD_REQUEST` with structured `issues`.
  - PostgreSQL `SQLSTATE` `22xxx` becomes `400` and `23xxx` becomes `409`
    (with masked client-safe messages).
  - Errors carrying `.status` / `.statusCode` preserve their HTTP status and
    message.
  - Programming faults (`TypeError`, `RangeError`, `ReferenceError`,
    `SyntaxError`), system errors (`errno` / `syscall` / `ERR_*`), and other
    database faults are masked as generic `500 INTERNAL_ERROR` responses so
    internals and stack traces never leak.
  - Plain `new Error('...')` without those markers becomes `500 INTERNAL_ERROR`
    while preserving its message (so never interpolate secrets or internal
    paths into plain `Error` messages).

**Always throw `TitanError` (via a factory) for client-visible
failures.** Plain `throw new Error('user not found')` becomes a 500
to the caller, with no structure they can act on.

## Errors in lifecycle hooks {#errors-in-lifecycle-hooks}

Failure handling depends on the phase:

- **Eager provider `onInit()` / `@PostConstruct`** — rejects
  `Application.create()` during `eagerlyInitialize()` (any remaining hooks
  swept by `container.initialize()` at the end of `start()` log errors without
  aborting start).
- **Module or app `onStart`** — logs the failing module/hook, rolls back
  started modules in reverse order, disposes the container, and re-throws
  from `Application.start()`.
- **App `onStop`** — re-throws unless `app.stop({ force: true })` is passed.
- **Module `onStop` and provider `onDestroy`** — logged and isolated during
  graceful shutdown so remaining teardown hooks still run (`app.stop({ graceful: false })`
  without `force: true` re-throws module `onStop` errors).

For retryable conditions in module `onStart` (or `app.onStart`), use the
`computeBackoff` helper in `@omnitron-dev/titan/utils` with your own retry
loop. Do not let a transient failure crash the whole boot.

## Helper functions {#helper-functions}

- `createError(options)` — build a `TitanError` from
  `{ code, message, details, ... }`.
- `isErrorCode(error, code)` — returns a plain `boolean` checking whether
  `error` carries `code` (it does not narrow `error` as a TypeScript type guard).
- `ensureError(value)` — coerce any thrown value into a
  `TitanError`. Useful for adapters that catch unknown values.
- `toTitanError(error)` — convert a native `Error` (or another
  error class) into a `TitanError`.
- `assert(condition, errorOrMessage)` — throw a `TitanError` if the
  condition is falsy. Type-narrows the value.

For structured, credential-redacted operational error reporting outside RPC
responses, `@omnitron-dev/titan/diagnostics` exports `describeError`,
`redactDiagnosticText` and `sanitizeDiagnostic` alongside the
`DiagnosticEvent` / `DiagnosticSink` contract. See
[Operational diagnostics](../../omnitron/diagnostics.md#one-transport-independent-contract).
