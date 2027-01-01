---
id: "frontend/netron/transports"
slug: "/docs/frontend/netron/transports"
sidebar_position: 4
title: Transports
description: Choose a Netron transport, bound the lifetime of a call, and observe connection recovery.
---

# Transports

Choose the transport the service exposes at the URL you are calling. A gateway
can serve HTTP RPC at one path and WebSocket upgrades at another.

| Client | Use it for | Transport selection |
| --- | --- | --- |
| `createClient` / `NetronClient` | Framework-independent RPC to one backend | `http` by default, or explicit `websocket` |
| `HttpClient` | HTTP RPC with authentication or custom middleware | HTTP |
| `WebSocketClient` | Binary RPC, server-initiated tasks and reconnect events | WebSocket |
| `createMultiBackendClient` | Several backends with separate endpoints and policies | Configure `http` or `websocket` per backend |
| `NetronReactClient` | React queries, mutations and event subscriptions | `http`, `websocket` or React-specific `auto` |

## HTTP {#http}

Supply an absolute base URL. The browser client appends `/netron/invoke` and
sends a JSON POST. HTTP `connect()` initializes the client locally. To check
whether a service is reachable, invoke a permitted read or its readiness probe.

```typescript
import { createClient } from '@omnitron-dev/netron-browser';

const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  timeout: 10_000,
  headers: { 'X-Client': 'web/1.0' },
  http: { retry: true, maxRetries: 3, redirect: 'error' },
});
await client.connect();
```

### Invocation lifetime and replay {#invocation-lifetime-and-replay}

```typescript
const controller = new AbortController();
const result = await client.invoke('Catalog', 'list', [], {
  signal: controller.signal,
  timeout: 10_000,
  idempotent: true,
});
```

`signal` is local control state, never part of the wire payload. Cancellation
rejects with `signal.reason`. The invocation deadline starts **before
`PRE_REQUEST` middleware** (middleware may tighten `ctx.request.timeout` but
cannot restart or extend the clock) and covers `PRE_REQUEST`, WebSocket
discovery, transport attempts, backoff, response-body decoding and
`POST_RESPONSE` middleware. A response whose headers arrive before the deadline
can still time out while its body is being read. Calling `disconnect()` on
`HttpClient` or closing/disconnecting `WebSocketClient` aborts all active and
queued invocations so they never resume over a replacement connection.
Cancellation and deadline expiry do not trigger network retry or auth refresh.
Aborting the caller does not roll back an operation already accepted by the server.

Network retries require **both** client `http.retry: true` and invocation
`idempotent: true`. The second option is the caller's assertion about the operation,
not an idempotency key or a server deduplication guarantee. Do not set it for a
write merely because a failed connection returned no answer. Use a domain
operation ID with server-side replay semantics when a write must be retried.
The direct HTTP client does not infer this property from a method name.

For a fixed RPC endpoint, use `http.redirect` on `createClient` or pass
`redirect: 'error'` directly to `HttpClient`.
Fetch then rejects a redirect before replaying the request at another address.
This protects publication bodies and custom credential headers. With multiple
backends, set `http.redirect` on the backend that needs this policy. Omitting
the option preserves the default Fetch redirect behavior.

Service query hooks forward the query cancellation signal. A component unmount does
not automatically cancel a mutation: its server-side outcome may already be committed.

### HTTP wire format {#http-wire-format}

The direct browser transport posts JSON to `/netron/invoke`:

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

A successful reply contains the same `id`, `success: true`, and `data`.
A failed invocation contains `success: false` and a structured `error`. Titan
or an upstream gateway may also reject a request before RPC admission with an
uncorrelated HTTP `429`/`503` refusal (`{ success: false, error: { code, message, details? } }`
without `id`/`data`/`result`, or Titan's flat `error: true` without
`id`/`success`/`data`/`result`), preserving `Retry-After` as
`HttpRefusalError.retryAfterMs`. A mismatched ID, mixed/malformed envelope or
an HTTP failure carrying an RPC success is rejected with `InvalidResponseError`.
Application payloads still require their own runtime schemas; a TypeScript
return type cannot validate bytes received over the network.

## WebSocket {#websocket}

Use the URL of a binary Netron WebSocket listener. Await `connect()` before
issuing calls. It waits for the Netron handshake. Use the direct client for
connection events, service discovery or server-initiated task handlers.

```typescript
import { WebSocketClient } from '@omnitron-dev/netron-browser';

const socket = new WebSocketClient({
  url: 'wss://api.example.com/rpc',
  enableServiceDiscovery: true,
  reconnect: true,
  reconnectInterval: 1_000,
  maxReconnectAttempts: 12,
});

socket.on('reconnecting', ({ attempt, delay, announced }) => {
  console.info(announced ? 'Server restarting' : 'Connection lost', { attempt, delay });
});
await socket.connect();
try {
  const items = await socket.invoke('Catalog@1.0.0', 'list', []);
  console.info(items);
} finally {
  await socket.disconnect();
}
```

Service discovery resolves a service's wire definition ID on the connected
server. It is opt-in. Only enable it for a trusted endpoint. Alternatively,
supply a known `serviceDefinitions` map. Register a named server-initiated task
with `socket.onTask(name, handler)` when the service contract requires it.
`discoverServices()` coalesces concurrent lookups with automatic `invoke()`
discovery, while `clearDiscoveredDefinitions()` and reconnects retire pending
lookups (late replies reject with `ConnectionError`). If an invocation hits a
stale definition error, `WebSocketClient` clears the cached `defId` and
auto-rediscovers + retries in the same call **only when `options.idempotent === true`**;
non-idempotent calls invalidate the cached definition and rethrow.

`isConnected()` becomes `true` and `'connect'` emits only after the Netron
handshake completes. Socket listeners are bound strictly to the current socket
instance so callbacks or task replies from a retired/closed socket are ignored.

For peer-to-peer WebSocket connections, `WebSocketPeer.connect()` enables
`netronHandshake: true` by default (covering the text or small binary UTF-8
`{ type: 'id' }` / `{ type: 'client-id' }` greeting inside `connectTimeout`;
raw `WebSocketConnection` defaults `netronHandshake` to `false`, closes any
`CLOSING` socket before reconnecting, and matches keep-alive pongs strictly by
`keepAlivePingId`). `WebSocketPeer` sends `set`, `get`, `call`,
`query_interface` and `invalidate_cache` in Titan's positional array wire
format, delegates `subscribe`/`unsubscribe`/incoming `emit` tasks to shared
`RemoteSubscriptions`, and evicts both definition caches and discovery service
entries/aliases on `invalidateDefinitionCache(pattern)` or disconnect.

### Reconnect behaviour {#reconnect-behaviour}

Automatic reconnect is enabled by default. The base retry interval is 1,000 ms
and the default attempt limit is `Infinity`. Ordinary retries use exponential
backoff with jitter, capped at 30 seconds with the default base. A server restart
announced by close code 1012 gets an initial jittered delay of 1–3 seconds.
The `reconnecting` event exposes the actual delay. Exhausting a finite limit
sets the state to `failed` and emits `reconnect-failed`. Explicit `disconnect()`
ends the reconnect loop.

A closed socket rejects its pending invocations. For an interrupted write,
check its recorded outcome before submitting it again. For events, the React
subscription manager re-registers subscribed names after reconnect. Recover
events missed during the outage using the service's cursor or a fresh snapshot.

Direct client classes are also importable individually from
`@omnitron-dev/netron-browser/client/http` and
`@omnitron-dev/netron-browser/client/websocket`.

### Multi-tab WebSocket leader election {#multi-tab-leader-election}

To keep one shared WebSocket per browser profile across multiple open tabs, use
`createLeaderElection` from `@omnitron-dev/netron-browser` (backed by
`createWebLocksAdapter` and `createBroadcastChannelAdapter`, or injectable
`ILeaderLock` / `ILeaderChannel` adapters in tests; throws
`LeaderElectionUnavailableError` when neither Web Locks nor BroadcastChannel is
present unless you opt into `fallback: 'single-tab'`, which runs in
`mode: 'single-tab'` with local microtask self-delivery):

```typescript
import { createLeaderElection } from '@omnitron-dev/netron-browser';

export function startTabElection(userId: string, onOpen: () => void, onClose: () => void) {
  const election = createLeaderElection({
    lockName: `ws:${userId}`,
    channelName: `ws:${userId}:bus`,
    heartbeatIntervalMs: 5_000, // default 5000 ms; pass `heartbeatChannel` when supplying a custom `channel`
    fallback: 'single-tab',
  });

  election.onRoleChange((role) => {
    if (role === 'leader') onOpen();
    else onClose();
  });

  election.onLeaderStatusChange((status) => {
    console.debug('leader liveness:', status); // 'unknown' | 'alive' | 'stale' (after 3 missed intervals)
  });

  election.onMessage((data) => {
    console.debug('broadcast event', data);
  });

  return election;
}
```

The handle exposes `mode` (`'coordinated' | 'single-tab'`) and `leaderStatus`
(`LeaderStatus`: `'unknown' | 'alive' | 'stale'`), using a separate heartbeat
control channel so liveness never usurps Web Lock ownership. On `pagehide` or
document `freeze`, a tab releases its Web Lock (aborting any queued
`ILeaderLock.acquire(..., signal)`), pauses `broadcast`/delivery while hidden
or frozen, and rejoins on `pageshow`/`resume`. When the leader tab closes or
calls `dispose()`, the browser releases the Web Lock and promotes the next
waiting tab automatically.

## React transport selection {#react-transport-selection}

Use `transport: 'http'` for an HTTP-only API, including a React application
behind an HTTP gateway. Use `'websocket'` for a WebSocket-only service.

`NetronReactClient` defaults to `'auto'`. Without a browser `window` it selects
HTTP. In the browser it opens WebSocket first, waits for the handshake, then
initializes HTTP with the same configured URL. Calls prefer the connected
WebSocket and can use the initialized HTTP client while the socket is down.
If the initial WebSocket connection fails, `connect()` rejects before HTTP
initialization. For this mode, supply an absolute HTTP(S) base that serves
both the WebSocket upgrade and the HTTP RPC path. For separate endpoints,
configure each backend explicitly.

## Connection state and metrics {#connection-state-and-metrics}

The direct browser clients expose `getState()` and `getMetrics()`.
Connection states are `disconnected`, `connecting`, `connected`,
`reconnecting` and `failed`. A React component inside `NetronProvider`
can read `state`, `error` and `reconnect` from `useNetronConnection()`.

```typescript
const { transport, state, requestsSent, responsesReceived, errors, avgLatency } =
  client.getMetrics();
```

These counters belong to this client. `avgLatency` is optional and measured
in milliseconds. Use a query cache or the [fluent HTTP interface](./browser.md#fluent-http-interface--caching-retry-circuit-breaking)
when individual reads require caching or deduplication.

## See also {#see-also}

- [HTTP and WebSocket clients](./browser.md)
- [Authentication and cookie transport](./auth.md)
- [React subscriptions](./react.md)
- [Multi-backend routing](./multi-backend.md)
