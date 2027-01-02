---
id: "frontend/netron/errors"
slug: "/docs/frontend/netron/errors"
sidebar_position: 9
title: Error handling
description: Typed errors across the wire, retry classification, recovery patterns.
---

# Error handling

Remote error shapes differ between the default browser `HttpClient` and binary/peer transports:

- **Default `HttpClient`** (`createClient({ transport: 'http' })`, `NetronReactClient({ transport: 'http' })`, HTTP `MultiBackendClient`) throws a plain `Error` matching the `HttpRefusalError` interface (`{ status?, code?, details?, retryAfterMs? }`, exported as a **type only**, not a runtime class) for server rejections, with string `code` (the HTTP status string such as `'404'` or business `details.errorCode`). Timeouts and fetch failures throw plain `Error` with `code: 'TIMEOUT'` or `code: 'NETWORK_ERROR'`.
- **Binary `WebSocketClient`** and lower-level **`HttpRemotePeer` / `HttpConnection`** reconstruct `TitanError` instances (carrying numeric `ErrorCode`) and raise `NetworkError` / `TimeoutError`.

Branch on HTTP status (`errorStatus(e)` from `@omnitron-dev/netron-browser/middleware`) or check `code` rather than assuming `instanceof TitanError` on HTTP clients.

## TitanError and `errorStatus` {#titanerror}

`TitanError` and `ErrorCode` come from the `/errors` subpath, not
the package root. The root exports the transport-level errors
(`NetronError`, `ConnectionError`, `TimeoutError`, …) used by
`WebSocketClient` and `HttpRemotePeer`, while `/errors` carries
`TitanError`, `ErrorCode`, the `Errors` factory and `toTitanError`.

Using `errorStatus(e)` works identically across both `HttpClient`
(`HttpRefusalError`) and `WebSocketClient` / `HttpRemotePeer` (`TitanError`):

```typescript
import { ErrorCode } from '@omnitron-dev/netron-browser/errors';
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';
import type { HttpRefusalError } from '@omnitron-dev/netron-browser/client';

try {
  await users.findById('missing');
} catch (e) {
  const details = (e as HttpRefusalError)?.details as { errors?: unknown[] } | undefined;

  switch (errorStatus(e)) {
    case ErrorCode.NOT_FOUND:           return null;
    case ErrorCode.UNAUTHORIZED:        return reauth();
    case ErrorCode.FORBIDDEN:           return showAccessDenied();
    case ErrorCode.TOO_MANY_REQUESTS:   return scheduleRetry(e);
    case ErrorCode.VALIDATION_ERROR:    return showFieldErrors(details?.errors);
    case ErrorCode.SERVICE_UNAVAILABLE: return showOutage();
    case ErrorCode.REQUEST_TIMEOUT:     return showTimeout();
    default:                            throw e;
  }
}
```

The full `ErrorCode` enum mirrors HTTP status codes — see
[Titan / Errors catalog](../../titan/modules/errors-catalog.mdx)
for the complete reference.

## HTTP error contract {#http-error-contract}

Node and browser HTTP clients share the decoder in `netron-protocol`
(`decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs`). Peer,
connection and per-request-hint paths preserve numeric codes, decimal code strings
and shared symbolic codes such as `FORBIDDEN`. Application-specific symbols stay
in `details.errorCode`; their numeric category comes from the HTTP status.
`TitanError.responseStatus` records the actual HTTP transport status separately
from the mapped `httpStatus` (it is omitted from RPC wire envelopes so a
rate-limit code inside an HTTP 503 payload cannot masquerade as a pre-execution
429 refusal). On HTTP `429` and `503` responses, `decodeHttpError` parses
`Retry-After` via `parseRetryAfterMs` and merges the longer window into
`details.retryAfter`; `retryDelayFloorMs(error)` computes the combined millisecond
floor (returning `Infinity` on malformed or negative values so retry callers never
schedule an immediate timer), and `TitanError.getRetryStrategy()` refuses delays
above `2_147_483_647` ms. `HttpClient` also exports the `HttpRefusalError` TypeScript interface (from
`@omnitron-dev/netron-browser` and `/client`), representing plain `Error`
rejections including uncorrelated HTTP `429`/`503` gateway refusals
(`{ success: false, error }` without `id`/`data`/`result`) with optional
`retryAfterMs` while strictly rejecting mixed RPC envelopes with
`InvalidResponseError`.
Malformed codes fall back to a failure category, never `NaN` or a success status.
`X-Request-Id`, `X-Correlation-Id`, `X-Trace-Id` and `X-Span-Id` remain available on
the error for diagnostics, including authentication and rate-limit failures.

A permission refusal remains 403; an authority outage remains 503. This distinction
controls both the message shown to an operator and the decision an agent can make.
Do not repeat a denied mutation or interpret a timeout as proof of cancellation.
The request deadline includes reading the body, not only receiving its headers;
one expired request does not cancel another request on the same connection.

## Transport-level errors {#transport-level-errors}

Errors that don't come from the server's `TitanError` system:

| Class | When | Recoverable? |
| ----- | ---- | :----------: |
| `NetworkError` | DNS failure, connection refused, browser offline | ✓ (often) |
| `TimeoutError` | Request exceeded `timeout` | ⚠ (sometimes) |
| `ConnectionError` | WS upgrade failed; HTTP cert invalid | ✗ |
| `TransportError` | Generic transport-layer failure | ⚠ |

These are exported from the package root alongside the other
Netron error classes (`NetronError`, `ProtocolError`,
`ServiceError`, `MethodNotFoundError`, `InvalidArgumentsError`,
`SerializationError`).

> There is **no** `CircuitOpenError` class. When the fluent HTTP
> interface's circuit breaker is open it throws a `TitanError`
> with `code: ErrorCode.SERVICE_UNAVAILABLE` (message
> `"Circuit breaker is open"`) — check the code, not a class.

```typescript
import { NetworkError, TimeoutError } from '@omnitron-dev/netron-browser';
import { ErrorCode } from '@omnitron-dev/netron-browser/errors';
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

try {
  await users.findById(id);
} catch (e) {
  const code = (e as { code?: unknown })?.code;
  if (e instanceof NetworkError || code === 'NETWORK_ERROR') {
    return showOfflineBanner();
  }
  if (e instanceof TimeoutError || code === 'TIMEOUT') {
    return showSlowNetworkWarning();
  }
  // Circuit breaker open (fluent HTTP interface) or 503 outage:
  if (errorStatus(e) === ErrorCode.SERVICE_UNAVAILABLE) {
    return showServiceUnavailable();
  }
  throw e;
}
```

## Errors in `useQuery` / `useMutation` {#errors-in-usequery--usemutation}

Errors land on `error`:

```tsx
const { data, error, isError } = users.getUser.useQuery([id]);

if (isError) {
  if (errorStatus(error) === ErrorCode.NOT_FOUND) {
    return <NotFoundCard />;
  }
  return <ErrorCard error={error} onRetry={() => refetch()} />;
}
```

For mutations:

```tsx
const invite = users.invite.useMutation({
  onError: (error) => {
    const fieldErrors = (error as HttpRefusalError)?.details?.errors as
      | Array<{ path: string; message: string }>
      | undefined;
    if (errorStatus(error) === ErrorCode.VALIDATION_ERROR && fieldErrors) {
      for (const fieldErr of fieldErrors) {
        form.setError(fieldErr.path, { type: 'server', message: fieldErr.message });
      }
    } else {
      toast.error('Could not send invite');
    }
  },
});
```

## Server-side validation errors {#server-side-validation-errors}

When a service wrapped in `ValidationMiddleware` rejects with `ValidationError`
(`422`), the error carries field-level details under `details.errors` (note that
built-in Netron `@Contract` input validation without `ValidationMiddleware`
returns `400 INVALID_ARGUMENT` with a minimal message — see
[Titan / Validation](../../titan/validation/overview.md)):

```typescript
{
  code: ErrorCode.VALIDATION_ERROR,
  message: 'Validation failed',
  details: {
    errors: [
      { path: 'email',    message: 'Invalid email format',  expected: 'email', received: 'foo' },
      { path: 'password', message: 'Must be ≥ 8 characters' },
    ],
  },
}
```

Map these onto form fields:

```tsx
catch (e) {
  const fieldErrors = (e as HttpRefusalError)?.details?.errors as
    | Array<{ path: string; message: string }>
    | undefined;
  if (errorStatus(e) === ErrorCode.VALIDATION_ERROR && fieldErrors) {
    for (const err of fieldErrors) {
      form.setError(err.path as any, { type: 'server', message: err.message });
    }
    return;
  }
  form.setError('root', { message: 'Something went wrong' });
}
```

The error appears under the matching `<Field>` exactly like
client-side errors — no special UI path.

## Retry classification {#retry-classification}

The fluent HTTP interface's retry (`RetryOptions`, via
`.retry({ ... })`) ships a default `shouldRetry` that classifies
failures by whether the request provably never reached the
server vs. an *ambiguous* failure where it may have been
processed. Ambiguous failures are retried **only when you mark
the call `idempotent: true`**, so a mutation is never silently
re-executed:

| Failure | Retried by default? | Why |
| ------- | :-----------------: | --- |
| Connection refused / DNS / unreachable | ✓ | Request provably never reached the server |
| `429 TOO_MANY_REQUESTS` | only if `idempotent` | A handler or post-invocation hook can return `429` after committing a write; honours `Retry-After` (`retryDelayFloorMs`) |
| Connection reset / timeout | only if `idempotent` | Ambiguous — may have been processed |
| `5xx` (server) / `408` | only if `idempotent` | Ambiguous |
| `SERVICE_UNAVAILABLE` / `REQUEST_TIMEOUT` / `INTERNAL_ERROR` | only if `idempotent` | Ambiguous |
| Other `4xx` (`400`/`403`/`404`/`409`/`422`) | ✗ | Deterministic client error — won't change |
| `TypeError` / `ReferenceError` | ✗ | Programming bug |
| `401 UNAUTHORIZED` | special | An auth-error middleware refreshes the token and re-invokes once (separate from retry) |

Transport `responseStatus` (when present) takes precedence over decoded error
codes when classifying retries, and any `Retry-After` delay exceeding `maxDelay`
or `2_147_483_647` ms rejects immediately rather than waiting indefinitely.

A custom `shouldRetry` overrides the gate entirely — you own the
decision (signature `(error, attempt) => boolean | Promise<boolean>`):

```typescript
const users = await peer.queryFluentInterface<UserService>('users@1.0.0');

await users
  .retry({
    attempts: 3,
    shouldRetry: (error, attempt) => {
      // Cap retries on timeout (it may have succeeded server-side):
      if (error instanceof TimeoutError && attempt >= 2) return false;
      // Retry network failures and 5xx:
      return error instanceof NetworkError ||
             (error instanceof TitanError && error.code >= 500);
    },
  })
  .findById(id);
```

## Circuit breaker integration {#circuit-breaker-integration}

The circuit breaker is **not** a middleware — it lives on a
`RetryManager` (the fluent HTTP interface) configured with
`CircuitBreakerOptions`:

```typescript
import { RetryManager } from '@omnitron-dev/netron-browser';

const retryManager = new RetryManager({
  circuitBreaker: {
    threshold:    5,         // open after 5 failures…
    windowTime:   10_000,    // …within a 10s window
    cooldownTime: 30_000,    // try half-open after 30s
  },
});

peer.setRetryManager(retryManager);

const users = await peer.queryFluentInterface<UserService>('users@1.0.0');
await users.retry({ attempts: 3 }).findById(id);
```

The breaker is checked **before `execute()` begins** (in-flight
retries check `circuitRevision` to detect if another call tripped
the breaker): while it is open, calls fail fast — the
`RetryManager` throws a `TitanError` with
`code: ErrorCode.SERVICE_UNAVAILABLE` (message `"Circuit breaker
is open"`) without attempting the request. After `cooldownTime`,
the breaker enters `half-open` and closes after
`successThreshold` consecutive probe successes (default `3`).
There is no `CircuitOpenError` class — match on the code.

## Error UI patterns {#error-ui-patterns}

### Inline form errors (mutations) {#inline-form-errors-mutations}

`FormAlert` takes the message as **children** — there is no
`error` prop. The distinction matters more than it looks: the
component renders with empty children rather than unmounting (so
a conditional slot causes no layout shift), and it announces
itself with `role="alert"`, `aria-live="assertive"` and
`aria-atomic="true"`. Passing the error object to a prop that
does not exist therefore produces an alert that a screen reader
announces as empty — silence where the failure should be.

```tsx
<form>
  {form.formState.errors.root && (
    <FormAlert title="Couldn't sign in">
      {form.formState.errors.root.message}
    </FormAlert>
  )}
  <Field name="email" />
  <Field name="password" />
</form>
```

### Page-level error (query failure) {#page-level-error-query-failure}

```tsx
if (errorStatus(error) === ErrorCode.NOT_FOUND) {
  return <EmptyContent
    title="Not found"
    description="The thing you're looking for doesn't exist."
    action={<Button onClick={() => navigate('/')}>Home</Button>}
  />;
}

if (error) {
  return <EmptyContent
    title="Something broke"
    description={error.message}
    action={<Button onClick={() => refetch()}>Try again</Button>}
  />;
}
```

### Toast (background failure) {#toast-background-failure}

```tsx
const save = useMutation({
  onError: (error) => {
    toast.error(`Save failed: ${error instanceof Error ? error.message : 'unknown'}`);
  },
});
```

Toasts for **background events** (autosave failed, webhook
errored); page-level cards for primary content; inline alerts
for form submissions.

## Error boundaries {#error-boundaries}

For synchronous render errors (rare with proper data fetching):

```tsx
import Button from '@mui/material/Button';
import { EmptyContent, ErrorBoundary } from '@omnitron-dev/prism';

<ErrorBoundary
  fallback={({ error, resetErrorBoundary }) => (
    <EmptyContent
      title="Something broke"
      description={error.message}
      action={<Button onClick={resetErrorBoundary}>Reload section</Button>}
    />
  )}
  onError={(error, info) => recordRenderFailure(error, info)}
>
  <SuspectComponent />
</ErrorBoundary>
```

Boundary catches **render-time** errors only — async failures
go through the standard `useQuery` `error` flow.

## Global error handling {#global-error-handling}

`NetronClient` and `HttpClient` do not expose an `.on('error', ...)` listener
(and `WebSocketClient` / `NetronReactClient` emit `'error'` only for socket
connection errors without RPC context). To observe RPC failures globally across
all calls, register a `MiddlewareStage.ERROR` handler (or
`createAuthErrorMiddleware` for 401/403/429 handling):

```typescript
import { MiddlewareStage, type MiddlewareFunction } from '@omnitron-dev/netron-browser';
import { ErrorCode } from '@omnitron-dev/netron-browser/errors';
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

const globalErrorObserver: MiddlewareFunction = async (ctx, next) => {
  if (errorStatus(ctx.error) === ErrorCode.UNAUTHORIZED) {
    auth.clearAuth();
    navigate('/sign-in');
  } else if (ctx.error) {
    reportToSentry(ctx.error, { service: ctx.service, method: ctx.method });
  }
  await next();
};

client.use(globalErrorObserver, { name: 'global-errors', priority: 150 }, MiddlewareStage.ERROR);
```

Use sparingly — most errors should be handled at the call site
where the context is richer.

## Reporting to Sentry {#reporting-to-sentry}

```typescript
import {
  type MiddlewareFunction,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser';

const sentryMiddleware: MiddlewareFunction = async (ctx, next) => {
  Sentry.withScope((scope) => {
    scope.setTag('rpc.service', ctx.service);
    scope.setTag('rpc.method',  ctx.method);
    scope.setContext('rpc',     { args: ctx.args });
    Sentry.captureException(ctx.error);   // populated in the error stage
  });
  await next();        // re-throw
};

// Register on the error stage:
client.use(sentryMiddleware, { name: 'sentry', priority: 200 }, MiddlewareStage.ERROR);
```

Filter noise — don't report `NOT_FOUND` or `UNAUTHORIZED`,
they're not bugs.

## Anti-patterns {#anti-patterns}

- **Catching `Error` generically without inspecting status/code.** Use `errorStatus(e)` (or check `e instanceof TitanError` on binary/peer transports and `(e as HttpRefusalError).status` on `HttpClient`) so 401/403/404/422/503 are routed accurately.
- **Mapping every error to "Something went wrong".** Users get
  no actionable info; check `code` and route accordingly.
- **Retry on `4xx`.** Won't help; logs the user out of all
  patience.
- **Logging full `TitanError` details client-side.** Server
  details may be sensitive; log `code` + `message`.
- **Throwing custom error classes without registering them.**
  Wire-format only preserves classes the receiver knows about;
  for app-specific errors, extend `TitanError` and ensure both
  sides import the same definition.
- **No error UI for `useQuery`.** Users see infinite spinner
  on backend failure; always handle `isError`.

## Best practices {#best-practices}

- **Switch on `code`, not `message`.** Messages are
  human-readable; codes are stable.
- **Show field-level errors next to fields**; form-level
  errors above the form; transient/background errors in toasts.
- **Wire `sentryMiddleware` once** for global reporting; let
  call sites handle UI.
- **Pair retry with circuit breaker.** Configure the
  `RetryManager` with `circuitBreaker` so retries don't amplify
  failure load on a sick backend.
- **Mark idempotent calls `idempotent: true`.** The default
  fluent retry only retries ambiguous failures (`429`, `5xx`, `408`,
  reset, timeout) for idempotent calls — mutations stay safe.
- **Honour `Retry-After`** on `TOO_MANY_REQUESTS` — the fluent
  `RetryManager` reads it automatically; do it manually if you
  write your own retry loop.

## See also {#see-also}

- [Titan / Errors catalog](../../titan/modules/errors-catalog.mdx) — full server-side error reference
- [Browser client / Fluent HTTP interface](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — fluent retry & circuit breaking
- [Middleware / Not middleware](./middleware.md#not-middleware) — why retry/cache/circuit-breaking aren't middleware
- [Auth / 401 handling](./auth.md#auto-refresh-flow)
