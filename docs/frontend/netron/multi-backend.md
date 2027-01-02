---
id: "frontend/netron/multi-backend"
slug: "/docs/frontend/netron/multi-backend"
sidebar_position: 8
title: Multi-backend
description: One frontend, many Netron servers — routing, hooks, components.
---

# Multi-backend

When the app talks to several Netron backends — typical in a
fan-out architecture — build a client for all of them and hand
it to `MultiBackendProvider`.

Two things follow from the shape of that client and are worth
knowing before the examples. Backends live behind **one
`baseUrl`, separated by path** — a gateway with `/auth`,
`/media`, `/streams` under it, not a client per hostname. And the
provider does not build the client: it takes one you built, which
is why the same client can be used outside React (a worker, an
SSR pass, a test) without a second configuration.

## Setup {#setup}

```tsx
import {
  createMultiBackendClient,
  type MultiBackendClientEvent,
} from '@omnitron-dev/netron-browser/client/multi-backend';
import { MultiBackendProvider, useBackendService }
  from '@omnitron-dev/netron-react';

const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:    { path: '/auth' },
    media:   { path: '/media' },
    streams: { path: '/streams', transport: 'websocket' },
    reports: { path: '/reports', transport: 'http' },
  },
  defaultBackend: 'auth',
  routing: {
    services: { objects: 'media', transforms: 'media' },
    patterns: [
      { pattern: 'users',    backend: 'auth' },
      { pattern: 'sessions', backend: 'auth' },
      { pattern: /^events\./, backend: 'streams' },
    ],
  },
});

function App({ workspaceRevision }: { workspaceRevision: string }) {
  return (
    <MultiBackendProvider
      client={client}
      autoConnect
      cacheScope={workspaceRevision}
      cacheOptions={{ maxConcurrent: 16, maxQueued: 256 }}
    >
      <Outlet />
    </MultiBackendProvider>
  );
}
```

A string pattern matches by **prefix**, not as a glob — see
[Routing patterns](#routing-patterns). A call that matches
nothing goes to `defaultBackend`; it does not throw.

## Default backend {#default-backend}

`defaultBackend` is where anything unrouted lands, and it is
required in practice — without it the first backend in the
config is used, which makes the fallback depend on key order.

```tsx
const client = createMultiBackendClient({
  baseUrl: '/api',
  backends: {
    main:  { path: '/main' },
    media: { path: '/media' },
  },
  defaultBackend: 'main',
  routing: { services: { objects: 'media' } },
});
```

Anything not matched routes to `defaultBackend`. Useful when
most services live on one backend and a few are extracted.

## Per-backend service hooks {#per-backend-service-hooks}

```tsx
import { useBackendService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  const users = useBackendService<UserService>('auth', 'users');
  const { data } = users.getUser.useQuery([userId]);
  return data ? <div>{data.email}</div> : null;
}

function MediaPreview({ id }: { id: string }) {
  const media = useBackendService<MediaService>('media', 'objects');
  const { data } = media.getMetadata.useQuery([id]);
  return data ? <img src={data.thumbnailUrl} /> : null;
}
```

`useBackendService(backend, service)` explicitly addresses a
backend; the router's pattern matching is bypassed. When `autoConnect: true` is
passed to `useBackend` or `useBackendService`, auto-connection stops if that
backend already recorded a connection refusal error (`backendState?.error`),
preventing infinite reconnect loops; call explicit `connect()` to retry after a
refusal.

## Routed `useService` {#routed-useservice}

`useService` targets single-backend `<NetronProvider>` contexts — calling it
inside `<MultiBackendProvider>` fails because `MultiBackendQueryEngine` does
not expose `invoke()`. Inside `<MultiBackendProvider>`, use
`useBackendService(backend, service)` (or `useBackendQuery` /
`useBackendMutation`) when targeting a specific backend, or obtain a
router-resolved service proxy from `useMultiBackend().client.service<T>(name)`
and pass its call to `useQuery` / `useMutation`:

```tsx
import { useMultiBackend, useQuery } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const { client } = useMultiBackend();
  const users = client.service<UserService>('users');
  const { data } = useQuery({
    queryKey: ['users', 'getUser', userId],
    queryFn: () => users.getUser(userId),
  });
}
```

Routing through `client.service<T>()` keeps components decoupled from backend
names — the routing config remains the contract.

## Per-backend hooks {#per-backend-hooks}

| Hook | Purpose |
| ---- | ------- |
| `useBackend(name)` | Get the typed backend client by name |
| `useBackendConnectionState(name)` | Per-backend connection state |
| `useBackendService(backend, service)` | Typed service from a specific backend |
| `useBackendQuery(backend, query)` | Query against a specific backend |
| `useBackendMutation(backend, mutation)` | Mutation against a specific backend |
| `useAllBackendsConnected()` | True iff all backends connected |
| `useAnyBackendConnected()` | True iff at least one connected |
| `useMultiBackendContext()` / `useMultiBackend()` | Full context value (advanced; `useMultiBackend` is an alias; safe nullable variants `useMultiBackendContextSafe` / `useMultiBackendConnectionStateSafe` and raw contexts `MultiBackendContext` / `MultiBackendConnectionContext` are also exported) |
| `useMultiBackendConnectionState()` | All backends' connection states |

(`@omnitron-dev/netron-react/hooks` also exports default-context hook aliases
`useQueryDefault`, `useQueriesDefault`, `useInfiniteQueryDefault`,
`useMutationDefault`, `useSubscriptionDefault`, and `useServiceDefault`.)

## Connection-aware rendering {#connection-aware-rendering}

```tsx
import {
  BackendConnectionAware, BackendStatus, MultiBackendConnectionAware, RequireBackendConnection,
} from '@omnitron-dev/netron-react';

function Operations() {
  return (
    <>
      <RequireBackendConnection backend="media" fallback={<MediaOffline />}>
        <UploadForm />
      </RequireBackendConnection>
      <BackendConnectionAware backend="reports" connecting={<Spinner />}
        disconnected={<OfflineBanner />} error={(cause, retry) => <ErrorCard error={cause} onRetry={retry} />}>
        <Reports />
      </BackendConnectionAware>
      <MultiBackendConnectionAware backends={['auth', 'media']} requireAll disconnected={<OfflineBanner />}>
        <Dashboard />
      </MultiBackendConnectionAware>
      <MultiBackendConnectionAware backends={['auth-primary', 'auth-backup']} requireAll={false} disconnected={<OfflineBanner />}>
        <SignInButton />
      </MultiBackendConnectionAware>
      <BackendStatus backend="streams" showError />
    </>
  );
}
```

Use `RequireAllBackends` or `RequireAnyBackend` to check every backend in the provider. For a named subset, pass `backends` and `requireAll` to `MultiBackendConnectionAware`. Its children render once the selected condition is satisfied when you supply a disconnected fallback.

## Per-backend auth {#per-backend-auth}

A backend's `auth` takes an `AuthenticationClient` you already
built, or `AuthOptions` for the client to build one:

```tsx
import { AuthenticationClient, createMultiBackendClient } from '@omnitron-dev/netron-browser';

const jwtAuth = new AuthenticationClient();

const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:   { path: '/auth',   auth: jwtAuth },
    public: { path: '/public' },          // omit `auth` — no credentials sent
  },
  defaultBackend: 'auth',
});
```

Omitting `auth` is how a backend goes unauthenticated; there is
no `auth: false`.

Share an `AuthenticationClient` between backends only when they accept the same credentials. Assign separate clients to separate identities. The example keeps the token in memory. Use an explicit `LocalTokenStorage` adapter when the application requires browser persistence.

## Health checks {#health-checks}

`BackendPool` — the layer under the client — can poll its
backends: `enableHealthChecks` (off by default) and
`healthCheckInterval` (30s). What that buys is **observability,
not switching**.

Nothing inside the library reads the resulting flag:
`invoke(backend, service, method)` takes the backend name from
the caller, so there is no routing decision for a health result
to change. The only consumers are the public
`getHealthyBackends()` / `getUnhealthyBackends()` — useful for a
status indicator, and the place to build failover yourself.

So there is no `failover` map, no `onUnhealthy` policy and no
request queue. A call to a backend that is down fails like any
other call.

### Draining a named backend {#draining-a-named-backend}

To pause new RPCs to a specific backend during maintenance or retirement while
allowing in-flight calls to finish, start it with `draining: true` or call
`client.setBackendDraining('core', true)` and check
`client.getBackendStatus('core')` (`BackendAdmission`: `{ draining, inFlight }`):

- New calls (including through previously obtained service proxies) reject
  immediately with `TitanError` (`ErrorCode.SERVICE_UNAVAILABLE`,
  `details: { draining: true }`), HTTP auth/network retries stop, and the
  backend is excluded from `getHealthyBackends()` and
  `ServiceRouter.isBackendAvailable()`.
- Named services are **never** rerouted to another backend.
- `BackendPool.removeBackend` and `BackendPool.updateBackend` retire the previous pool entry
  immediately before awaiting `destroy()` so held proxies cannot reopen on a
  replacement backend with the same name (`updateBackend` preserves `draining`
  unless `config.draining` is supplied).

### WebSocket subscriptions under `MultiBackendProvider` {#multi-backend-subscriptions}

When using [`useSubscription`](./react.md#usesubscription--live-data) inside
`MultiBackendProvider`, pass `backend: '<ws-backend-name>'` pointing to a
WebSocket-enabled backend (required under `MultiBackendProvider`, forbidden
under single-backend `NetronProvider`). If that backend initializes lazily, the
subscription attaches automatically on its first `connect`.

:::note{title="The same option means something else on the server"}
`@omnitron-dev/titan`'s multi-backend does route on health — it
skips backends marked unhealthy and has a circuit breaker. One
option name, two packages in the same monorepo, and the browser
one is where it does not decide anything.
:::

## Shared cache {#shared-cache}

The provider's query engine owns a single `QueryCache` shared
across every backend, bounded by `cacheOptions`
(`MultiBackendQueryEngineConfig`, extending `QueryLimits` with `maxConcurrent`
default `16` and `maxQueued` default `256`). Cache keys distinguish entries —
encode the backend into the key (e.g. `['auth', 'users', 'getUser', 'u_42']`)
when the same service name lives on more than one backend.

`MultiBackendProvider` subscribes to `client.onQueryScopeChange` (watching
configured `AuthenticationClient` instances and backend config changes) and also
accepts an explicit `cacheScope?: string | number` prop for application-level
boundaries (such as a tenant, organization or permission revision — never pass
tokens). When either the auth scope or `cacheScope` changes, the provider builds
a fresh `MultiBackendQueryEngine` without disconnecting or re-opening transport
connections (`pendingConnections` and transport ownership stay bound strictly to
`client`).

Cross-backend invalidation — the bridged client invalidates over
the shared cache:

```tsx
import { useNetronClient } from '@omnitron-dev/netron-react';

function CacheManager() {
  const client = useNetronClient();
  return (
    <Button onClick={() => client.invalidateQueries({ queryKey: ['users'] })}>
      Refresh users everywhere
    </Button>
  );
}
```

## Backend pool (no React) {#backend-pool-no-react}

For vanilla JS / web workers / SSR:

```typescript
import { createMultiBackendClient } from '@omnitron-dev/netron-browser';

// One gateway, several backends behind it — the model is a shared origin
// with a path per backend, not a client per host. That is what makes one
// auth client, one middleware chain and one set of shared options apply
// across all of them.
const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:    { path: '/auth' },
    media:   { path: '/media' },
    streams: { path: '/streams', transport: 'websocket' },
  },
  defaultBackend: 'auth',
  routing: {
    // Explicit mappings win over patterns.
    services: { objects: 'media' },
    // A string pattern is a PREFIX, not a glob — 'users' matches
    // `users`, `users.admin`, `usersLegacy`. Use a RegExp when you need
    // more than that.
    patterns: [
      { pattern: 'users',        backend: 'auth' },
      { pattern: /^events\./,    backend: 'streams' },
    ],
  },
});

const users = client.service<UserService>('users');
const user = await users.getUser('u_42');   // routed to 'auth'
```

To reach a backend by name rather than by routing, `client.backend('media')`
returns its `BackendClient`. Importing `createMultiBackendClient` /
`MultiBackendClient` from `@omnitron-dev/netron-browser/client/multi-backend`
(or `BackendClient` from `@omnitron-dev/netron-browser/client/backend`) defers
transport loading so only the configured HTTP or WebSocket client module is
dynamically imported on first `connect()` / `invoke()`, sharing concurrent
initialization and retiring pending imports (`DOMException('Backend disconnected', 'AbortError')`)
if `disconnect()` or `destroy()` runs first. Constructor identity is preserved
across root, `/client`, `/client/backend`, and `/client/multi-backend`.
`BackendPool` — the layer underneath — is the registry alone: `get(name)`,
`connect(name)`, `connectAll()`, with no routing of its own.

`MultiBackendProvider` takes this same client — the routing
lives in the client, the provider adds the React subscription
glue. That separation is why the client above works unchanged in
a worker or an SSR pass.

## Routing patterns {#routing-patterns}

Not glob. A string pattern matches by **prefix** (or exactly);
anything more expressive is a `RegExp`. Patterns are tried in
array order and the first match wins — length plays no part.

| Pattern | Matches | Does not match |
| ------- | ------- | -------------- |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | that name exactly, and anything starting with it | — |

`'users.*'`, `'*.public'` and `'**'` are ordinary strings here:
`*` has no special meaning, so `'users.*'` matches only a service
literally named `users.*…`. For "everything else", set
`defaultBackend` — that is the fallback, and it applies whenever
no explicit mapping and no pattern matched.

Resolution order: `routing.services` (exact, wins outright) →
`routing.patterns` (in order) → `defaultBackend`.

There is no function form: `routing` takes `services` and
`patterns`, and a `RegExp` pattern is the escape hatch for
anything a prefix cannot express.

```typescript
routing: {
  patterns: [
    { pattern: /^Auth/,  backend: 'auth' },
    { pattern: /^Media/, backend: 'media' },
  ],
},
defaultBackend: 'default',
```

## Prism integration {#prism-integration}

`@omnitron-dev/prism/netron` re-exports `MultiBackendProvider` directly from
`@omnitron-dev/netron-react` (together with `createMultiBackendClient`,
`useNetronSensitiveQuery`, `SensitiveQueryOptions`, `QueryCapacityError`,
`QueryLimits` and the Netron hooks) as a single import surface alongside
Prism's UI and auth-guard components:

```tsx
import { createMultiBackendClient, MultiBackendProvider }
  from '@omnitron-dev/prism/netron';

const client = createMultiBackendClient({
  baseUrl:        '',
  backends: {
    main:    { path: '/api/main' },
    storage: { path: '/api/storage' },
  },
  defaultBackend: 'main',
});

<MultiBackendProvider client={client} autoConnect>
  <Outlet />
</MultiBackendProvider>
```

It is a pass-through re-export with identical behavior to
`@omnitron-dev/netron-react`'s `MultiBackendProvider` — mount `<PrismProvider>`
separately for Prism theming and settings.

## Best practices {#best-practices}

- **One `MultiBackendProvider` per app**, mounted at the root.
- **Routing config is the contract.** Components shouldn't
  know which backend they hit.
- **Match backend boundaries to logical concerns.** Don't split
  arbitrarily; split when scaling / ownership / lifecycle
  genuinely differs.
- **Shared `AuthenticationClient`** across backends in fan-out
  architectures.
- **`RequireBackendConnection`** for routes that need a specific
  backend up — fail-fast UX beats mystery loading state.
- **Handle a backend being down where you can act on it.** The
  client does not re-route away from an unhealthy backend, so a
  component that must survive one going away needs its own
  fallback.

## Anti-patterns {#anti-patterns}

- **Per-route `MultiBackendProvider`.** Loses connection
  sharing and cache; re-connects on every route change.
- **Per-backend `AuthenticationClient`** in a fan-out architecture.
  Multiple instances, mismatched tokens, sign-out doesn't
  propagate.
- **A catch-all pattern.** There is no glob to write one with,
  and `defaultBackend` already is the fallback.
- **Calling `useService` inside `MultiBackendProvider` or hard-coding backend names across components.** `useService` is for single-backend `<NetronProvider>` only; inside `<MultiBackendProvider>`, route through `useMultiBackend().client.service<T>(name)` or centralize backend names in domain hooks wrapping `useBackendService`.

## See also {#see-also}

- [netron-react](./react.md) — single-backend equivalents
- [Auth manager](./auth.md) — shared auth across backends
- [Caching](./caching.md) — shared cache across backends
- [Transports](./transports.md) — transport per backend
