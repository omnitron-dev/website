---
id: "titan/logging/child-loggers"
slug: "/docs/titan/logging/child-loggers"
sidebar_position: 4
title: Child Loggers
description: Bind context to a logger instance — service, request, trace.
---

# Child Loggers

A child logger is a logger with extra context bound to it. Every log
line written through the child carries the bound fields automatically.

This is the right way to add per-call or per-request fields without
repeating them at every call site.

## Creating a child {#creating-a-child}

```typescript
const child = this.logger.child({ requestId: 'r_42', userId: 'u_91' });

child.info('processing');
// → {"level":"info","requestId":"r_42","userId":"u_91","msg":"processing", …}

// Object-first when you have per-call fields:
child.error({ reason: 'db timeout' }, 'oops');
// → {"level":"error","requestId":"r_42","userId":"u_91","reason":"db timeout","msg":"oops", …}
```

The child carries the bound fields forever. Pass it down to
helpers, into other services, into queue handlers — every log line
through it has the same context.

## Per-service binding {#per-service-binding-automatic}

Inject `ILogger` via `LOGGER_TOKEN` (not `LoggerService`, which is the
`ILoggerModule` factory exposing `create`, `child`, `setLevel` and `logger`)
and bind a service child once in your constructor — there is no automatic
class-name binding:

```typescript
import { Service, Inject } from '@omnitron-dev/titan';
import { LOGGER_TOKEN, type ILogger } from '@omnitron-dev/titan/module/logger';

@Service('users@1.0.0')
class UsersService {
  private readonly log: ILogger;

  constructor(@Inject(LOGGER_TOKEN) logger: ILogger) {
    this.log = logger.child({ service: 'UsersService' });
  }
  // this.log.info('hello') → {"service":"UsersService","msg":"hello"}
}
```

## Per-call binding via invocation and trace context {#per-call-binding-via-context}

Inside any Netron `@Public()` handler, read the active call context from
`getCurrentInvocationContext()` (`@omnitron-dev/titan/netron`) and the active
span from `currentTrace()` (`@omnitron-dev/titan/tracing`) to create a
per-request child logger:

| Field           | Source                                  |
| --------------- | --------------------------------------- |
| `serviceName`   | `invocation?.serviceName`               |
| `methodName`    | `invocation?.methodName`                |
| `requestId`     | `invocation?.requestId`                 |
| `peerId`        | `invocation?.peerId`                    |
| `userId`        | `invocation?.auth?.userId`              |
| `traceId`       | `currentTrace()?.traceId`               |
| `spanId`        | `currentTrace()?.spanId`                |

```typescript
import { Service, Inject } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { LOGGER_TOKEN, type ILogger } from '@omnitron-dev/titan/module/logger';
import { getCurrentInvocationContext } from '@omnitron-dev/titan/netron';
import { currentTrace } from '@omnitron-dev/titan/tracing';

@Service('users@1.0.0')
class UsersService {
  private readonly log: ILogger;

  constructor(@Inject(LOGGER_TOKEN) logger: ILogger) {
    this.log = logger.child({ service: 'UsersService' });
  }

  private requestLogger(): ILogger {
    const inv = getCurrentInvocationContext();
    const trace = currentTrace();
    return this.log.child({
      requestId: inv?.requestId,
      userId: inv?.auth?.userId,
      traceId: trace?.traceId,
      spanId: trace?.spanId,
    });
  }

  @Public()
  async findById(id: string) {
    const log = this.requestLogger();
    log.debug({ id }, 'looking up user');
    return { id };
  }
}
```

## Across async boundaries {#across-async-boundaries}

Child loggers cross background async boundaries by *passing the reference*.
If you fire off a background task outside the request lifecycle, capture the
bound child and pass it in:

```typescript
const log = this.requestLogger();
void this.warmCache(id, log);
```

For synchronous-looking call chains within one request, `currentTrace()` and
`getCurrentInvocationContext()` propagate automatically via `AsyncLocalStorage`.

## Don't log with the unbound root logger {#dont-pass-the-parent-logger}

A common mistake is logging directly on the root `ILogger` without binding
service or request fields — the resulting entries carry no `service`,
`requestId` or `userId`, making incident triage slow. Bind a service child in
the constructor and derive a request child via `getCurrentInvocationContext()`
and `currentTrace()` at the entry point.

## Performance {#performance}

Creating a child is cheap (it's a shallow clone of the parent's
bound fields). Logging through a child is the same cost as logging
through the parent.

A common pattern in tight loops:

```typescript
// Bind once outside the loop.
const itemLogger = log.child({ batch: 'b_42' });

for (const item of items) {
  itemLogger.debug({ id: item.id }, 'processing item');
}
```

The child is created once; each log is normal cost.

## Anti-patterns {#anti-patterns}

- **Recreating the same static child on every call.** Bind
  `this.log = logger.child({ service: 'X' })` once in the constructor rather
  than rebuilding it per method call.
- **Mutating bound fields after binding.** Child loggers' fields
  are frozen at creation. To change context, create a new child.
- **Logging via `console.log`.** Bypasses the framework — no
  context, no level, no transport routing. Always use the
  injected logger.

→ Back to [Logging Overview](./overview.md).
