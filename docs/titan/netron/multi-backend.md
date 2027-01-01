---
id: "titan/netron/multi-backend"
slug: "/docs/titan/netron/multi-backend"
sidebar_position: 6
title: Multi-Backend
description: One client, many servers — pools, failover, method-level routing.
---

# Multi-Backend

A `MultiBackendClient` is a Netron client that fans out to multiple
servers. It exposes the same interface as a single-backend client; the
backend selection is internal. It is exported from
`@omnitron-dev/titan/netron/multi-backend`, and its option shape is the
`MultiBackendClientOptions` interface in
`packages/titan/src/netron/multi-backend/types.ts`.

```mermaid
flowchart LR
  Caller[Caller: users.findById]
  Client[MultiBackendClient]
  Router[ServiceRouter<br/>rule match]
  Pool[BackendPool<br/>health-aware]
  B1[backend-1]
  B2[backend-2]
  B3[backend-3]

  Caller --> Client --> Router
  Router -->|matched rule| Pool
  Pool -->|pick by strategy| B1
  Pool -.->|round-robin| B2
  Pool -.->|least-connections / weighted| B3
  Pool -.->|fail → retry| Pool
```

Use when you have:

- **Read replicas.** Round-robin reads across replicas; writes go
  to the primary.
- **Sharded backends.** Route by request key (user ID, tenant ID).
- **Failover targets.** Healthy backends serve traffic; unhealthy
  ones drop out, then come back when probes succeed.

## The minimal example {#the-minimal-example}

Every backend needs a unique `id` and a `url`:

```typescript
import { MultiBackendClient } from '@omnitron-dev/titan/netron/multi-backend';

const client = new MultiBackendClient({
  backends: [
    { id: 'api-1', url: 'http://api-1.internal' },
    { id: 'api-2', url: 'http://api-2.internal' },
    { id: 'api-3', url: 'http://api-3.internal' },
  ],
  // strategy is set per-route (see below), not at the top level.
});

// Connect before invoking (invoking while disconnected throws SERVICE_UNAVAILABLE).
await client.connect();

// `service(name)`, not `queryInterface` — that is the server-side Netron API.
// It returns a proxy whose every method call goes through `invoke()` and the
// router; there is no round trip to fetch a definition first.
const users = client.service<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');     // routed to one of the three
```

Lifecycle and topology methods on `MultiBackendClient` include `connect()`,
`disconnect()`, `addBackend(config)`, `removeBackend(id)`, `setBackendDraining(id, draining)`,
`getMetrics()`, and `getBackendStatuses()` (each `BackendStatus` exposes `draining`
and `inFlight`). The client emits `'backendConnect'`,
`'backendDisconnect'`, `'backendHealthChange'`, `'backendError'`, and
`'failover'` events.

By default, every call (including calls through `client.service<T>()`) makes
**one attempt** even when `failover` is `true`. Failover runs only when
`failover: true` **and** the individual call opts in with `hints: { idempotent: true }`
(without `hints.noFailover: true`), up to `maxFailoverAttempts` (default 2).

## Strategies {#strategies}

The load-balancing strategy is a `LoadBalancingStrategy` (`LoadBalancingStrategy` in `types.ts`),
set on a route (`router.routes[].strategy`) or as
`router.defaultStrategy` (default `round-robin`). The router dispatches
on it in `ServiceRouter.selectBackend`:

| Strategy             | Behaviour                                              |
| -------------------- | ------------------------------------------------------ |
| `round-robin`        | Cycle through backends evenly (default)                |
| `random`             | Pick a backend at random                               |
| `least-connections`  | Send to the backend with the fewest active connections |
| `weighted`           | Weighted random selection using `BackendConfig.weight` (carried on `BackendStatus.weight`; unset defaults to `1`, explicit `<= 0` drains traffic with weight `0`, falling back to uniform random only if total weight `<= 0`) |

Those four are the only values the type and the dispatch allow. There
is no `sticky`, `least-busy`, or `primary` strategy, and no
`stickyKey`/`sessionAffinity` hook. "Primary/fallback" semantics are
expressed through a route's `backends` vs `fallback` lists
(the route's `backends`/`fallback` handling in `ServiceRouter`), not a strategy name.

## Service-level routing rules {#service-level-routing-rules}

Routing matches on the **service name** (with `*` wildcards) — not on
method. Configure it under `router.routes`:

```typescript
new MultiBackendClient({
  backends: [
    { id: 'primary',  url: '…primary'  },
    { id: 'replica1', url: '…replica1' },
    { id: 'replica2', url: '…replica2' },
  ],
  router: {
    routes: [
      { service: 'orders@*', backends: ['primary'], fallback: ['replica1', 'replica2'] },
      { service: 'reports@*', backends: ['replica1', 'replica2'], strategy: 'round-robin' },
    ],
    defaultBackends: ['primary'],
    defaultStrategy: 'round-robin',
  },
});
```

A route targets backend **ids**. `fallback` ids are tried when the
primary `backends` are unavailable; exhausting an explicit route's primary and
fallback lists returns `null` rather than falling back to `defaultBackends`.
Set `router.localityAware: true` with `router.clientRegion` and per-backend
`BackendConfig.region` to prefer local backends before falling back across
regions. Passing `context.backendId` alone expresses a **preference** within
the route allowlist; combine `context.backendId` with `hints: { noFailover: true }`
to strictly require that backend (failing before dispatch if unavailable). To split reads vs
writes by method, expose them as separate services (e.g. `orders` and
`orders-read`) and route per service.

## Health monitoring {#health-monitoring}

Health-check options are **flat** top-level fields (`MultiBackendClientOptions` in `types.ts`),
not a nested `health` object:

```typescript
new MultiBackendClient({
  backends: [...],
  healthChecks:        true,          // default true
  healthCheckInterval: 30_000,        // default 30s
  unhealthyThreshold:  3,             // consecutive failures → unhealthy (default 3)
  healthyThreshold:    2,             // consecutive successes → healthy (default 2)
});
```

There is no per-check `timeoutMs` field. The router filters out any
backend whose `health` is `'unhealthy'` before selecting
(in `ServiceRouter`, before selection), so unhealthy backends drop out of the
rotation; the pool keeps polling them and they re-enter once the
`healthyThreshold` of consecutive successes is met.

## Failover {#failover}

`failover` is a **boolean** (default `true`), not an options object,
and `maxFailoverAttempts` (default 2) caps the extra retries:

```typescript
new MultiBackendClient({
  backends: [...],
  failover:            true,
  maxFailoverAttempts: 2,             // up to 2 extra backends tried for idempotent calls
});
```

**Failover is opt-in per call and error-classified.** Every invocation (including
proxies from `client.service<T>()`) makes **one attempt by default**. Failover
occurs only when:

1. `failover: true` and `maxFailoverAttempts > 0` on the client.
2. The call passes `hints: { idempotent: true }` and does **not** set `hints.noFailover: true`.
3. The failure is a retryable `TitanError` (`error.isRetryable()`) with `retryDelayFloorMs(error) === 0` — HTTP `401`/`403` auth refusals and responses carrying a non-zero `Retry-After` delay never fail over, and `401`/`403` or caller cancellation (`hints.signal`) do not trip circuit breakers or backend failure counters.

All routing, failover listeners and attempts share one end-to-end deadline
bounded by any parent invocation deadline and `min(client.timeout, hints.timeout)`
(pass `hints.signal` for caller cancellation). Direct HTTP `/netron/invoke` POSTs
enforce `redirect: 'error'`.

### Draining and failure inspection {#draining-and-failure-inspection}

Set `draining: true` on a `BackendConfig` or call
`client.setBackendDraining(backendId, true)` to exclude a backend from new
routing (`getHealthyBackends()`, `hasAvailableBackend()`, `ServiceRouter`, and
direct `BackendClient.invoke`) while keeping health probes active and letting
in-flight calls finish (`BackendStatus.draining` and `BackendStatus.inFlight`).
`removeBackend(id)` drains the backend first and clears router/circuit-breaker
state synchronously on `backendRemoved`.

To inspect local dispatch evidence on any failed call, pass the error to
`getBackendCallFailure(error)` from `@omnitron-dev/titan/netron/multi-backend`:

```typescript
import {
  getBackendCallFailure,
  type BackendCallFailure,
} from '@omnitron-dev/titan/netron/multi-backend';

export function describeFailure(error: unknown): BackendCallFailure | undefined {
  // { outcome: 'not-sent' | 'rejected' | 'unknown', cancelled: boolean, backendId?: string }
  return getBackendCallFailure(error);
}
```

For failure *isolation*, configure the **circuit breaker** (`circuitBreaker` in `types.ts`)
— this is the real mechanism for shedding a bad backend. It tracks
per-backend failures and transitions closed → open → half-open
(`recordFailure` / `isCircuitClosed`):

```typescript
circuitBreaker: {
  enabled:      true,
  threshold:    5,                    // failures inside the window (default 5)
  window:       60_000,               // error-tracking window (default 60s)
  resetTimeout: 30_000,               // wait before half-open (default 30s)
}
```

Only failures inside `window` count towards `threshold`; older ones age
out. A success while half-open closes the circuit and clears the
history. So the breaker measures a failure *rate* — three failures a
minute apart with a 60s window never coincide, and the circuit stays
closed.

## Connection model {#connection-model}

There is no sized connection pool. The `BackendPool` holds one
`BackendClient` per backend id (`BackendPool`), and each
`BackendClient` holds at most one transport — a single
`HttpTransportClient` *or* a single `WebSocketConnection`
(`BackendClient`), chosen by the backend's `transport` field.
Per-backend `pool: { min, max, idleTimeoutMs }` is not a real option.

## Observability {#observability}

Track per-call latency and the chosen backend (the exact metric shape
is up to your metrics layer — illustrative):

```typescript
metrics.recordTyped('histogram', 'rpc_duration_ms', {
  app:     'my-api',
  service: 'users@1.0.0',
  method:  'findById',
  backend: 'api-2',
}, duration);
```

Useful for catching imbalanced traffic, slow backends, or
overlooked failover events.

## When not to use MultiBackend {#when-not-to-use-multibackend}

- **One backend.** Connect a single peer
  (`netron.connect(url)` → `queryInterface`) — simpler.
- **Cross-region routing.** A client in one region routing across
  regions adds round-trip latency that a regional load balancer
  hides better. Put the multi-backend logic at the LB.
- **Stateful sessions.** WebSocket connections carry session state.
  A multi-backend client can re-route mid-session, which breaks
  state. For stateful sessions, pin to a backend.

## Anti-patterns {#anti-patterns}

- **Routing a whole hot service to one backend.** A route that pins a
  high-traffic service to a single backend id forfeits spreading. Give
  busy services multiple backends with `round-robin` /
  `least-connections`.
- **Aggressive `unhealthyThreshold`.** Marking a backend unhealthy
  after one failure is fragile to noise. Three (the default) is a good
  baseline; raise it for very flaky networks.
- **Setting `hints.idempotent: true` on side-effecting writes.** Failover
  only retries calls marked `idempotent: true` and skips `401`/`403` and
  `Retry-After` responses; reserve `idempotent: true` strictly for reads or
  idempotency-keyed writes, and inspect `getBackendCallFailure(error)` when
  `outcome === 'unknown'` before retrying a mutation.
