---
id: "titan/application/shutdown"
slug: "/docs/titan/application/shutdown"
sidebar_position: 3
title: Graceful Shutdown
description: Phased shutdown with hard-exit guarantees.
---

# Graceful Shutdown

Production systems must shut down cleanly under three conditions:

1. The orchestrator sends `SIGTERM` (deploy, scale-down, restart).
2. Operator pressed Ctrl-C (`SIGINT`).
3. The process supervisor signals reload (`SIGHUP`).

Titan handles all three with a phased shutdown coordinator that
guarantees a hard exit within `gracefulShutdownTimeout`, regardless
of in-flight work.

## Hook-driven shutdown {#hook-driven-shutdown}

For most providers, you do not register shutdown tasks directly —
implement `OnDestroy` (`onDestroy()` / `dispose()` / `@PreDestroy`) on
providers, and `onStop(app)` on `@Module` classes (or `app.onStop(...)`) for
module-level stop work. (Nexus DI invokes `onDestroy()` / `dispose()` on
`@Injectable()` / `@Service()` providers, not `onStop()`, and if a provider
defines both `dispose()` and `onDestroy()`, only `dispose()` runs.)

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnDestroy {
  async onDestroy() {
    await this.queue.drain();
    await this.metrics.flush();
  }
}
```

The shutdown coordinator drains inbound Netron work, runs `app.onStop()` hooks
and custom shutdown tasks, disposes DI provider instances (`onDestroy` /
`dispose`) and runs module `onStop` / `onDestroy` hooks in reverse dependency
order, then enforces a final hard-exit guarantee.

## Triggering shutdown {#triggering-shutdown}

| Source                     | Effect                                                      |
| -------------------------- | ----------------------------------------------------------- |
| `await app.stop()`         | Programmatic; reason = `ShutdownReason.Manual`              |
| `SIGTERM`                  | Standard orchestrator stop; reason = `SIGTERM`              |
| `SIGINT`                   | Ctrl-C; reason = `SIGINT`                                   |
| `SIGHUP`                   | Reload; reason = `ShutdownReason.Reload` on `Application` (standalone `LifecycleController` uses `'SIGHUP'`) |
| Uncaught exception         | reason = `UncaughtException`                                |
| Unhandled rejection        | reason = `UnhandledRejection`                               |

Reasons (from `ShutdownReason` enum): `Manual`, `SIGTERM`, `SIGINT`,
`SIGHUP`, `Signal`, `UncaughtException`, `UnhandledRejection`,
`Timeout`, `Error`, `Reload`, `Upgrade`, `Maintenance`.

## `app.stop()` options {#appstop-options}

`IShutdownOptions` is `{ timeout?, drainTimeout?, force?, graceful?, signal? }`
(`drainTimeout` defaults to `TITAN_DRAIN_TIMEOUT_MS` when set):

```typescript
await app.stop({
  timeout:      10_000, // override gracefulShutdownTimeout for this call
  drainTimeout: 5_000,  // bound inbound Netron drain wait
  force:        false,  // true → swallow hook/task/module errors, push to Stopped
  graceful:     true,   // false → a module-stop error aborts (unless force)
});
```

A direct `app.stop()` always reports `ShutdownReason.Manual` to
shutdown-task handlers and the `ShutdownComplete` event. The reason
variants (`SIGTERM`, `Maintenance`, …) come from the signal/programmatic
path that calls the internal `shutdown(reason)` entry, not from a
`reason` field on `stop()`.

When calling `app.stop({ timeout })` directly with a finite positive `timeout`
and `force` unset or `false`, Titan computes a single monotonic deadline
(`performance.now() + timeout`) and shares that remaining budget across every
graceful stop phase: inbound Netron drain, reverse-order stop hooks (capped at
`Math.min(remaining, hook.timeout)`), user shutdown tasks, DI instance teardown,
module `onStop` and `onDestroy`, Netron transport stop, cleanup handlers and the
final logger flush turn. Synchronous event-loop blocking that exhausts the
deadline is detected as soon as control returns; deadline errors during
container disposal, module teardown, Netron stop or cleanup escape instead of
being swallowed, and later cleanup handlers do not start. Passing `force: true`
retains best-effort per-step timeouts. Signal-driven shutdown continues to use
`gracefulShutdownTimeout` (default `30_000` ms).

## Draining Netron work {#draining-netron-work}

Before provider teardown, the inbound gate refuses new calls, property reads/writes and Netron tasks with `SHUTTING_DOWN`. Already admitted work stays counted until its result or error has been written to the transport. The drain has a deadline; it cannot promise completion of an operation that outlives shutdown.

If a connection disappears first, pending callers receive `TransportLostError` with the packet ID instead of waiting for the request timeout. A lost response does not reveal whether a mutation committed. Netron does not replay it automatically. Reconcile by operation ID or state, and retry only under an application-defined idempotency contract.

Stopping Netron also cancels unfinished handshakes and reconnect timers. Long-lived streams and event subscriptions belong to their original connection and must be reopened explicitly; use a durable journal or outbox when messages must survive that connection.

## Custom shutdown tasks {#custom-shutdown-tasks}

For tasks that don't belong to any single provider, register them
directly with the application:

```typescript
import { ShutdownPriority } from '@omnitron-dev/titan';

app.registerShutdownTask({
  id:       'audit.flush',
  name:     'Flush audit log',
  priority: ShutdownPriority.High,
  timeout:  5_000,
  handler:  async () => {
    await auditClient.flush();
  },
});

// Later, if you no longer want this task:
app.unregisterShutdownTask('audit.flush');
```

`ShutdownPriority` is a numeric enum (lower = runs first):
`First (0)`, `VeryHigh (10)`, `High (20)`, `AboveNormal (30)`,
`Normal (50)`, `BelowNormal (70)`, `Low (80)`, `VeryLow (90)`,
`Last (100)`.

### Completion and deadlines {#completion-and-deadlines}

A shutdown handler that rejects has finished. If it is noncritical, Titan records
its failure and continues cleanup. A handler whose deadline expires may still be
writing or using dependencies. That outcome is incomplete shutdown, even when
`critical` is false: subsequent tasks and disposal phases do not start, and the
shutdown rejects with `LifecycleTimeoutError`. A standalone controller exits
with a nonzero code. Failed phases do not emit `phase-finish`.

Already admitted parallel tasks are joined within the phase budget. Sequential
tasks receive the remaining phase budget directly (capped by any shorter task
timeout) using monotonic `performance.now()` timing; if the phase budget expires
before a sequential task begins, `LifecycleController` emits `phase-timeout`
without a `taskName` and throws `LifecycleTimeoutError`, and synchronous
blocking past a task's limit is likewise reported on settlement. Critical
failures preserve their causes; multiple failures are aggregated. Application
uses the same controller result, without a second timer or an inference from
telemetry events. Callers receive the same completion contract whether they use
the standalone controller or Application shutdown tasks.

A deadline cannot terminate arbitrary JavaScript or retract a remote write.
Embedded hosts must treat incomplete shutdown as a failure and avoid reusing or
disposing resources that unfinished work may still access. Explicit force-stop
policy is separate from graceful completion. Do not retry a timed-out business
effect without receiver evidence or an idempotency contract.

## Standalone `LifecycleController` (`@omnitron-dev/titan/lifecycle`) {#standalone-lifecycle-controller}

Scripts and worker processes that do not boot a full Titan `Application` can use
the same phased shutdown coordinator directly from `@omnitron-dev/titan/lifecycle`
(`LifecycleController`, `LifecycleTimeoutError`, `bucketOf`, `LifecycleControllerOptions`,
`LifecyclePhase`, `LifecyclePhaseEvent`):

```typescript
import {
  LifecycleController,
  LifecycleTimeoutError,
  bucketOf,
} from '@omnitron-dev/titan/lifecycle';

const lifecycle = new LifecycleController({
  bucketTimeoutMs: 10_000,
  totalTimeoutMs: 30_000,
  onPhaseEvent: (ev) => {
    console.info(ev.phase, ev.kind);
  },
});

const drainPhase = bucketOf(20); // maps numeric priority to its LifecyclePhase bucket
lifecycle.register({
  id: 'drain-worker',
  name: `drain-worker (${drainPhase})`,
  priority: 20,
  handler: async () => {
    // flush buffers and close connections
  },
});

lifecycle.installSignalHandlers();

export async function stopWorker() {
  try {
    await lifecycle.shutdown('manual');
  } catch (err) {
    if (err instanceof LifecycleTimeoutError) throw err;
    throw err;
  }
}
```

Pass `exitOverride: (code) => false` to `new LifecycleController({ exitOverride: (code) => false })`
in tests so `LifecycleController` reports its exit code instead of terminating
the test runner process.

### Prepared work gating (`PreparedWork`) {#prepared-work-gating}

`@omnitron-dev/titan/lifecycle` also exports `PreparedWork` and
`PreparedOperation` for gating side-effecting background work behind verified
serving-generation readiness (used by Omnitron's `activation: 'after-ready'`
process hook `hooks.prepare(app, signal)`):

```typescript
import { PreparedWork, type PreparedOperation } from '@omnitron-dev/titan/lifecycle';

export async function runPreparedPoller(operationId: string) {
  const work = await PreparedWork.prepare(async (): Promise<PreparedOperation> => ({
    operationId,
    claim:    async () => 'claimed',
    activate: async () => { /* start polling once all workers & probes pass */ },
    drain:    async () => { /* stop accepting work & await active cycle */ },
  }));

  await work.claim();
  await work.activate();
  await work.drain();
}
```

`PreparedWork.prepare(fn)` supplies an `AbortSignal` to `fn`, validates the
returned `PreparedOperation` (`operationId`, `claim`, `activate`, `drain`), and
drains automatically on failure. Call `await work.claim()` before
`await work.activate()` so only the confirmed serving generation activates the
operation (repeated RPC calls join the same outcome), and call
`await work.drain()` before provider disposal so prepared or active work
settles cleanly during shutdown.

## The hard-exit guarantee {#the-hard-exit-guarantee}

The coordinator runs a watchdog timer for the whole shutdown:

```typescript
gracefulShutdownTimeout: 30_000  // default
```

If the timer fires before shutdown completes, the process exits
with a non-zero code. A misbehaving handler cannot hold the process
alive forever.

> **Why this matters.** A single `await db.disconnect()` that hangs
> because the connection is half-closed can deadlock the entire
> process. In production this means the orchestrator's restart loop
> stalls; the deploy hangs; on-call gets paged. The hard exit is
> strictly better: a forced exit is recoverable, an indefinite hang
> is not.

## Disabling auto-binding {#disabling-auto-binding}

If you embed Titan inside a larger Node.js process (test harness,
another framework, an Electron renderer), set `processHandlers: false` so Titan
does not bind `SIGTERM` / `SIGINT` / `SIGHUP` or fatal-error handlers (you call
`app.stop()` yourself). `disableGracefulShutdown: true` is separate: it only skips seeding Titan's three
default shutdown tasks (`flush-logs` at `ShutdownPriority.Last`,
`close-connections` at `ShutdownPriority.High`, and `save-state` at
`ShutdownPriority.VeryHigh`).

```typescript
const app = await Application.create({
  modules:                 [AppModule],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

## Observability {#observability}

The shutdown coordinator emits these events through the Application
event bus:

| Event                                | Payload                                       |
| ------------------------------------ | --------------------------------------------- |
| `ApplicationEvent.ShutdownStart`     | `{ reason, details }`                         |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }`                                 |
| `ApplicationEvent.ShutdownTaskError` | `{ task, error }`                             |
| `ApplicationEvent.ShutdownComplete`  | `{ reason, success }`                         |
| `ApplicationEvent.ShutdownError`     | `{ reason, error }`                           |

Per-phase timing flows through `ApplicationEvent.LifecyclePhaseEvent`
(a `LifecyclePhaseEvent` with `phase`, `kind`, and timing fields), which
is where duration histograms belong. Subscribe in production to record
shutdown outcomes:

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.recordTyped('counter', 'app_shutdown_total', {
    app:     'my-api',
    reason,
    success: String(success),
  }, 1);
});
```

## Anti-patterns {#anti-patterns}

- **Long-running work outside `onStop`/`onDestroy`.** Anything that
  needs to clean up at shutdown should be hooked in via the lifecycle
  interfaces, not started with `setTimeout`.
- **Catching errors in shutdown tasks and continuing.** A failed
  task should fail (and let the coordinator move on or escalate),
  not silently swallow. The coordinator already isolates failures.
- **Spawning new async work in shutdown.** The framework cannot wait
  for promises you do not return. If you `setTimeout` something
  during shutdown, it will be killed on hard exit.
- **Long blocking sync code.** The coordinator can only timeout
  async work. A 30 s synchronous CPU loop will not be interrupted.
