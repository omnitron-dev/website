---
id: "reference/protocol"
slug: "/docs/reference/protocol"
title: Protocol and HTTP primitives
description: Shared wire contracts and HTTP machinery used by the server and browser clients.
---

# Protocol and HTTP primitives

Two packages hold definitions shared by Titan and the browser client.
Most applications use the higher-level
[server](../titan/netron.md) and [client](../frontend/netron/browser.md)
APIs. These packages matter when building an adapter, inspecting the wire
contract or diagnosing compatibility.

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| Export family | Purpose |
| --- | --- |
| `ServiceDescriptor`, `isServiceDescriptor`, `InterfaceOf`, `ServiceMethodName`, `ServiceArguments`, `ServiceResult` | Single-source-of-truth typed service contracts shared across `@Service(...)`, `netron-browser` and `netron-react` |
| `Uid`, `uuid`, `MAX_UID_VALUE` | Identifier generation and its wire limit |
| `Definition`, `Reference` | Service definitions and remote references |
| `ServiceContract`, `ServiceMetadata`, `ServiceMetadataWithContract`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | Shared service-description types |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | Packet construction, operation codes and stream kinds |
| `CORE_TASK_*` (`CORE_TASK_EMIT`, `CORE_TASK_SUBSCRIBE`, `CORE_TASK_UNSUBSCRIBE`, `CORE_TASK_EXPOSE_SERVICE`, `CORE_TASK_UNEXPOSE_SERVICE`, `CORE_TASK_UNREF_SERVICE`, `CORE_TASK_AUTHENTICATE`, `CORE_TASK_QUERY_INTERFACE`, `CORE_TASK_INVALIDATE_CACHE`) | Explicit wire task names shared between Titan and browser peers so minified builds preserve routing names |
| `RemoteSubscriptions` | Shared per-connection subscription coordinator used by Titan `RemotePeer` and browser `WebSocketPeer`: coalesces concurrent listeners onto one remote `subscribe`, acknowledges incoming `emit` packets arriving before acceptance and queues up to `1000` pending events (`maxQueued`) for ordered replay, discards queued events on refusal, routes replay errors to `onReplayError`, and clears/rejects pending operations on disconnect |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA`, `decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs` | Error taxonomy, HTTP error response decoding and `Retry-After` delay helpers shared by both ends |
| `TitanError`, `AggregateError`, `ErrorPool` | Structured failures (`TitanError.responseStatus` retains the raw HTTP transport status separately from mapped `httpStatus`, excluded from RPC wire envelopes) |
| `createError`, `ensureError`, `isErrorCode` | Error construction and narrowing |
| `isClientError`, `isServerError`, `isRetryableError`, `getErrorCategory`, `toHttpStatus` | Classification for callers and transports |
| `getErrorName`, `getDefaultMessage` | Stable names and fallback descriptions |

```typescript
import {
  ServiceDescriptor,
  Packet,
  createPacket,
  TYPE_CALL,
  decodeHttpError,
} from '@omnitron-dev/netron-protocol';

interface Catalog {
  read(id: string): Promise<string>;
}

export const CatalogDesc = ServiceDescriptor.of<Catalog>('Catalog', '1.0.0');
export const callPacket = createPacket(
  Packet.nextId(),
  1, // PacketImpulse: 1 = request, 0 = response
  TYPE_CALL,
  { service: CatalogDesc.qualifiedName },
);
export const decoded = decodeHttpError(404, { code: 404, message: 'Not found' });
```

The package has no runtime dependencies. It is more than a set of numeric
constants: service definitions, packet shapes and the error hierarchy are
also shared. Check the [API index](./api-index.mdx) for the exact exports
in the current source tree.

A compatible packet does not establish authentication or validate a
business payload. Keep those concerns at their documented boundaries.
Do not assign private meanings to an existing operation code; both peers
must agree on any protocol extension.

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| Export | Responsibility |
| --- | --- |
| `HttpCacheManager` | Shared HTTP cache mechanics: generation `scope` rotated on `clear()`, `getShared()` policy-matched single-flight coalescing with a `canContinue` liveness guard, `captureEntry()`, write-order `maxEntries` + `maxSizeBytes` eviction (bypassing single oversized entries), and in-flight invalidation detachment |
| `RetryManager` | Retries and rolling-window circuit breaker: requires `idempotent: true` for HTTP `429` as well as `408`, `5xx`, resets and timeouts (honouring `retryDelayFloorMs` up to `maxDelay` and `2_147_483_647` ms), validates timer bounds with `RangeError`, isolates observer exceptions, and fences half-open probes |
| `QueryBuilder` | Fluent query configuration: snapshots options and clones `methodInput` for retries or `.background(interval)` refreshes, rejects `.optimistic()` + `.background()`, scopes `.dedupe(intentId)` to transport/cache-scope/service/method/intent/optimistic (never deduplicating optimistic writes by cache key alone), and applies `.invalidateOn(tags)` on success |
| `ConfigurableProxy` | Fluent request configuration around an executor |
| `IHttpRequestExecutor` | Adapter contract for executing a configured request |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | Request types shared by adapters |
| `HttpCoreLogger` | Minimal logging contract |

The companion types include `CacheOptions`, `CacheStats`, `RetryOptions`,
`RetryStats`, `CircuitBreakerOptions` and `QueryOptions` (note that
`QueryOptions.customMiddleware` is declared on the type but not implemented at
runtime in `v0.4.47`).
This entry point does not export a `RequestBatcher`.

Prefer the [browser client's HTTP interface](../frontend/netron/browser.md)
unless you are implementing an executor. Define ownership for cache
invalidation, cancellation and disposal. Retry a side-effecting request
only when the operation's idempotency contract permits it.

## Upgrade server and client deliberately {#upgrade-server-and-client-deliberately}

Pin application dependencies and preserve the lockfile. Compile against
the intended contract, then exercise a real call and an error round trip.
Already-deployed clients do not acquire a new contract when the server
is rebuilt. See [compatibility](./compatibility.md) and
[serialization](../titan/netron/serialization.md).
