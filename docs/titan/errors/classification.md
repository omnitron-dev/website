---
id: "titan/errors/classification"
slug: "/docs/titan/errors/classification"
sidebar_position: 4
title: Error Classification
description: Categorise errors for telemetry, retry, and alerting decisions.
---

# Error Classification

Different kinds of failure deserve different responses. A 404 is not
a 500. A timeout is not an auth failure. Titan provides classifier
helpers in two places.

## `ErrorCode`-driven classification {#errorcode-driven-classification}

The fastest classification uses the error code itself. For a known
`ErrorCode`:

```typescript
import {
  ErrorCode,
  ErrorCategory,
  getErrorCategory,
  isClientError,
  isServerError,
  isRetryableError,
  getErrorName,
  getDefaultMessage,
} from '@omnitron-dev/titan/errors';

const code = ErrorCode.SERVICE_UNAVAILABLE;

getErrorCategory(code);   // ErrorCategory.SERVER
isClientError(code);      // false  — 5xx
isServerError(code);      // true
isRetryableError(code);   // true   — 503 is retryable
getErrorName(code);       // 'SERVICE_UNAVAILABLE'
getDefaultMessage(code);  // 'The service is temporarily unavailable'
```

These helpers operate on the code alone — no need for the full error
instance (companion exports include `toHttpStatus` and `ERROR_METADATA`).
Useful in middleware and telemetry where you only have the code. Note that
`isRetryableError(code)` returns `true` for `408`, `429`, `500`, `502`, `503`,
`504`, `507`, and `511` — including `500 INTERNAL_SERVER_ERROR`.

## `ErrorCategory` enum {#errorcategory-enum}

```typescript
import { ErrorCategory } from '@omnitron-dev/titan/errors';

ErrorCategory.CLIENT       // 4xx
ErrorCategory.SERVER       // 5xx
ErrorCategory.AUTH         // 401, 403, 407
ErrorCategory.VALIDATION   // 422
ErrorCategory.RATE_LIMIT   // 429
ErrorCategory.SUCCESS      // 2xx
ErrorCategory.CUSTOM       // 600+
```

The mapping from `ErrorCode` to `ErrorCategory` is the
implementation's responsibility (`getErrorCategory(code)`); the
enum is the vocabulary.

## `isOperationalError(error)` — for retry decisions {#isoperationalerrorerror--for-retry-decisions}

Operational errors are those caused by external systems (network,
disk, database, third-party API) — distinct from programming bugs.
They are typically retryable.

```typescript
import { isOperationalError } from '@omnitron-dev/titan/utils';

if (isOperationalError(e)) {
  // Retry, log, alert as transient.
} else {
  // Programming error — log with full stack and fix the bug.
}
```

The classifier inspects `code` / `errno` (and recursively `cause`) against two
exported sets:

- `OPERATIONAL_PG_SQLSTATES` — Postgres `SQLSTATE` codes for connection and
  server-shutdown faults (`08000`–`08007` connection exceptions,
  `57P01`–`57P03` admin/crash/cannot-connect shutdown, and `53300` too many
  connections). Note that `40001` (serialization failure) and `57014`
  (`query_canceled` / statement timeout) are **not** in this set — match them
  explicitly if your retry policy covers them.
- `OPERATIONAL_NET_CODES` — network error codes (`ECONNREFUSED`, `ETIMEDOUT`,
  `EHOSTUNREACH`, `ENETUNREACH`, …).

To detect sustained operational error storms, use
`createOperationalErrorRecorder({ windowMs?, maxErrors? })` (from
`@omnitron-dev/titan/utils`), which returns a `() => boolean` sliding-window
counter (default `25` errors per `60_000` ms) — it tracks storm escalation
rather than extending the operational code sets.

## Putting it together {#putting-it-together}

A typical retry / telemetry pattern:

```typescript
import { delay } from '@omnitron-dev/common';
import { computeBackoff, isOperationalError } from '@omnitron-dev/titan/utils';
import { TitanError, isRetryableError } from '@omnitron-dev/titan/errors';

async function callWithRetry<T>(fn: () => Promise<T>, maxAttempts = 3): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (e) {
      lastError = e;
      const retryable =
        isOperationalError(e) ||
        (e instanceof TitanError && isRetryableError(e.code));
      if (!retryable) throw e;
      await delay(computeBackoff({ attempt, baseMs: 100, maxMs: 5_000 }));
    }
  }
  throw lastError;
}
```

For ready-made resilience, use `retry()` and `CircuitBreaker` from
`@omnitron-dev/titan/utils` — see
[Resilience](../resilience/overview.md).

## Telemetry partitioning {#telemetry-partitioning}

```typescript
catch (e) {
  const code =
    e instanceof TitanError ? e.code : ErrorCode.INTERNAL_ERROR;
  metrics.recordTyped('counter', 'rpc_errors_total', {
    app:      'my-api',
    code:     String(code),
    category: getErrorCategory(code),
  }, 1);
  throw e;
}
```

Now your dashboards can show "client errors" separately from "server
errors" — the former are usually client bugs; the latter usually
indicate something wrong on your side.

## Alerting policy {#alerting-policy}

```typescript
app.on(ApplicationEvent.Error, (data) => {
  const error = data instanceof Error ? data : (data as { error?: Error }).error;
  const code = error instanceof TitanError ? error.code : ErrorCode.INTERNAL_ERROR;

  if (isServerError(code) || isRetryableError(code)) {
    oncall.page({ error });
  }
  if (code === ErrorCode.UNAUTHORIZED || code === ErrorCode.FORBIDDEN) {
    securityFeed.report(error);
  }
});
```

## Anti-patterns {#anti-patterns}

- **Retrying based on `instanceof Error`.** Catches everything,
  including programming bugs (which will fail again) and validation
  errors (which won't change). Classify before retrying.
- **String-matching error messages.** Brittle. If the message
  changes (i18n, library upgrade), classification breaks silently.
  Use codes.
- **Blindly retrying `500 INTERNAL_ERROR`.** Because `isRetryableError(500)`
  returns `true` (the retryable set is `408, 429, 500, 502, 503, 504, 507, 511`),
  explicitly exclude `ErrorCode.INTERNAL_ERROR` in your predicate when retrying
  non-idempotent calls or when 500s indicate application bugs rather than
  transient infrastructure faults.

→ Back to [Errors Overview](./overview.md).
