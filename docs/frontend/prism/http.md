---
id: "frontend/prism/http"
slug: "/docs/frontend/prism/http"
title: HTTP client
description: Typed REST requests, cancellation, interceptors and explicit retries.
---

# HTTP client

`@omnitron-dev/prism/http` provides `createHttpClient` and the shared `http`
instance for ordinary HTTP APIs. It is separate from the Netron RPC client.
Use it for REST endpoints and downloads; use
[Prism's Netron bindings](./index.md#netron-integration--omnitron-devprismnetron)
for named RPC services.

## Make a request {#make-a-request}

```typescript
import { createHttpClient } from '@omnitron-dev/prism/http';

const api = createHttpClient({
  baseUrl: '/api',
  timeout: 10_000,
  retry: { maxRetries: 0 },
});

interface Profile { id: string; displayName: string }
const response = await api.get<Profile>('/profile');
console.log(response.data.displayName, response.status);
```

The result is `HttpResponse<T>` with `data`, `status`, `statusText`,
`headers` (normalized to lowercase keys) and the original `config`. The generic
describes the expected payload; it does not validate JSON at runtime. Validate
untrusted payloads at the application boundary.

Request `data` is always serialized with `JSON.stringify` — `FormData`, `Blob`,
`URLSearchParams`, and raw string bodies are not passed through verbatim (use
native `fetch` for multipart uploads or binary request bodies). The automatic
`Content-Type: application/json` check tests lowercase `headers['content-type']`.
When `responseType` is `'json'`, an unreadable or non-JSON response body now
rejects with an `HttpError` carrying the HTTP status (never silently returning
`data: null` and never replaying a 2xx response).

## Request surface {#request-surface}

| Method | Arguments |
| --- | --- |
| `get`, `delete`, `head`, `options` | URL and optional request configuration |
| `post`, `put`, `patch` | URL, body and optional request configuration |
| `request` | A complete `HttpRequestConfig` |
| `extend` | Creates another client with merged configuration |
| `getConfig` | Reads the current client configuration |

`createHttpClient` accepts `baseUrl`, `headers`, `timeout` (default `30_000` ms),
`retry`, `withCredentials` (default `false`, mapping to `credentials: 'same-origin'`),
and initial `requestInterceptors`, `responseInterceptors`, and `errorInterceptors`.
Per-request configuration (`HttpRequestConfig`) adds `params` for query parameters,
`headers`, `responseType` (`json`, `text`, `blob`, or `arraybuffer`),
`rawResponse` (skip response parsing), and `tags` (caller metadata). Configure
the server's CORS and CSRF policy whenever `withCredentials: true` crosses an
origin. `extend()` snapshots the parent's current interceptors and shallow-merges
`headers` (it does not deep-merge nested `retry` options).

## Cancel work on disposal {#cancel-work-on-disposal}

```typescript
const controller = new AbortController();
const pending = api.get('/reports', { signal: controller.signal });
// On navigation or component cleanup:
controller.abort();
try {
  await pending;
} catch (error) {
  // Distinguish cancellation from an actionable request failure.
}
```

`HttpError` is a TypeScript interface rather than a runtime class (narrow caught
values with `err instanceof Error && err.name === 'HttpError'`), exposing
optional `status`, `statusText`, `data`, `headers`, `cancelled` and `timeout`
fields, plus the request `config`. `timeout` applies per attempt (covering
`fetch` and response body reading, and cleared before retry backoff waits),
while `signal` remains active across response body reading and retry backoff
waits. A network failure may have no HTTP status.
Narrow the caught value before reading those properties.

## Interceptors and retries {#interceptors-and-retries}

`addRequestInterceptor`, `addResponseInterceptor` and `addErrorInterceptor`
return removal functions. Install long-lived interceptors once; remove
temporary ones when their owner is disposed. Request interceptors re-run on each
retry attempt; error interceptors run only after retries are exhausted and
always rethrow (they cannot substitute a recovery response).

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

Retry configuration accepts `maxRetries` (default `0`), `retryDelay`
(default exponential backoff `Math.min(1000 * 2 ** attempt, 30_000)` ms) and
`retryCondition(error, attempt)`. When retries are enabled, the default
`retryCondition` retries **only safe HTTP methods (`GET`, `HEAD`, `OPTIONS`)**
on network errors, `5xx` and `429` (never retrying cancelled or timed-out
requests, 2xx body-parse failures or response-interceptor failures). Writes
(`POST`, `PUT`, `PATCH`, `DELETE`) require an explicit caller `retryCondition`
and server-side idempotency support before replay is safe. The default
request `timeout` is `30_000` ms.

The client supplies transport mechanics, not a React cache. Use
[Netron query hooks](../netron/react.md) for Netron server state, or let
the consuming application own caching and invalidation for a REST API.
