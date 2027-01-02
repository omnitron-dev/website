---
id: "frontend/netron/caching"
slug: "/docs/frontend/netron/caching"
sidebar_position: 6
title: Caching
description: LRU cache, stale-while-revalidate, tag invalidation.
---

# Caching

netron-browser caches HTTP responses through its **fluent HTTP
interface** (`HttpCacheManager`); netron-react layers a query
cache on top with React-aware subscriptions.

## Two cache layers {#two-cache-layers}

| Layer | When to use |
| ----- | ----------- |
| **netron-browser fluent cache** (`HttpCacheManager`) | Vanilla JS / web workers / non-React HTTP clients |
| **netron-react QueryCache** | React apps — used by `useQuery` |

Both share the same TTL / stale-while-revalidate / tag
invalidation semantics. Pick one — don't double-cache.

> The fluent cache is opt-in per call (`.cache(...)`) on a
> service obtained via `peer.queryFluentInterface(...)`. The
> basic `createClient()` / `HttpClient` path does **not** cache
> (`NetronClientOptions.http` has no caching options; only multi-backend
> `HttpBackendOptions` retains inert legacy `caching`/`cacheTTL`/`batching`
> fields).

## netron-react QueryCache {#netron-react-querycache}

Used automatically by every `useQuery` / `useService(...).x.useQuery`:

```tsx
const { data, isLoading, isStale } = users.getUser.useQuery([userId], {
  staleTime:    30_000,
  cacheTime:    5 * 60_000,
  refetchOnWindowFocus:  true,
  refetchOnReconnect:    true,
  refetchInterval:       60_000,
});
```

| Option | Default | Meaning |
| ------ | ------- | ------- |
| `staleTime` | `0` | Data is fresh for N ms; while fresh, no refetch on mount/subscribe |
| `cacheTime` | `5 * 60_000` | Drop from cache N ms after last subscriber unmounts |
| `refetchOnWindowFocus` | `true` | Refetch when tab regains focus |
| `refetchOnReconnect` | `true` | Refetch when WS / network reconnects |
| `refetchInterval` | `false` | Periodic refetch in ms (shares one timer per `(cache, delay, queryKey)` across observers; skips in-flight/queued/backoff ticks and invalid/`> 2_147_483_647` ms values) |
| `refetchIntervalInBackground` | `false` | Continue interval polling while the tab is hidden (`document.hidden`) |
| `enabled` | `true` | Skip the query when `false` |
| `placeholderData` | — | Initial value before first fetch |
| `select` | — | Transform `data` per subscription |

### Cache key {#cache-key}

Generated from `[service, method, args]`:

```typescript
// All these are the same cache key:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_42']);

// These are different keys:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_43']);
```

Args are deep-equal-compared — `{a:1, b:2}` and `{b:2, a:1}`
match. Low-level key matching and batching helpers (`hashQueryKey`,
`matchQueryKey`, `matchQueryFilters`, `batchUpdates`, `deepEqual`,
`calculateRetryDelay`, `createAbortSignal`) are also importable directly from
`@omnitron-dev/netron-react/cache`.

### Programmatic cache access {#programmatic-cache-access}

```tsx
import { useNetronClient } from '@omnitron-dev/netron-react';

function CacheManager() {
  const client = useNetronClient();
  const cache  = client.getQueryCache();

  return (
    <>
      <Button onClick={() => client.invalidateQueries({ queryKey: ['users'] })}>
        Refresh all users queries
      </Button>
      <Button onClick={() => client.removeQueries({ queryKey: ['users', 'getUser', 'u_42'] })}>
        Drop one specific
      </Button>
      <Button onClick={() => client.setQueryData(['users', 'getUser', 'u_42'], updatedUser)}>
        Patch cached value
      </Button>
      <Button onClick={() => client.clear()}>
        Nuke everything
      </Button>
    </>
  );
}
```

The TanStack-style filter methods live on the **client**; the
low-level read/write methods live on the **QueryCache**
(`client.getQueryCache()`):

| Method | Lives on | Effect |
| ------ | -------- | ------ |
| `getQueryCache().get(key)` | cache | Read cached data without subscribing |
| `getQueryCache().set(key, data)` | cache | Write to cache directly and supersede in-flight reads for that key |
| `getQueryCache().setError(key, error)` | cache | Record an explicit error state on the query entry |
| `getQueryCache().getReadStats()` | cache | Aggregate read admission counters (`active`, `queued`, `peak`, `peakQueued`, `started`, `joined`, `rejected`, `cancelled`, `retries`) — no keys, users or payloads |
| `invalidateQueries(filters)` | client | Mark matching regular and infinite queries stale while keeping cached values visible; active subscribers refetch (infinite queries refresh retained pages in order and commit together) |
| `removeQueries(filters)` | client | Drop from cache |
| `cancelQueries(filters)` | client | Abort in-flight queries matching filter |
| `prefetchQuery(key, (signal) => ..., opts?)` | client | Warm cache without rendering; joins an already-pending read even when the queue is full, otherwise skips without allocating cache state when saturated |
| `resetQueryScope()` | client | Increment the query scope revision (`getQueryScopeRevision()`), clear query + mutation caches and notify providers |
| `clear()` | client | Drop everything |

Direct writes (`set`) and invalidation supersede in-flight reads and signal
cancellation so a late response from an earlier request cannot overwrite newer
state. Every query snapshot tracks `QueryRead` (`lastReadRevision: number` and
`isReadConfirmed: boolean`): `lastReadRevision` advances monotonically once per
accepted cache read across observers, while local writes (`set`/`update`),
`invalidate`, `setError`, retry backoff (`onBackoff`) and SSR hydration clear
`isReadConfirmed` to `false` without rolling back `lastReadRevision`. Remounting
with retained data and a recorded error surfaces `'error'` status rather than
hiding the failed background read. Regular queries and infinite queries store separate cache entries, while
client filter methods (`invalidateQueries`, `removeQueries`, `cancelQueries`)
match both by the same `QueryFilters`.

### Account and permission boundaries {#account-and-permission-boundaries}

After the transport finishes any token refresh, a final `401` or `403` clears
both regular and infinite entries for that exact query key (including retained
pages and cursors) and drops any copy shown via `keepPreviousData`. A transient
outage can leave the last successful response visible, whereas once access has
been refused a later outage keeps the result empty.

When the server pushes an access-revoked event before the next read, mark the
affected key immediately:

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` cancels pending reads for that key so a late response cannot
repopulate it, and observers ignore `initialData` and `placeholderData` while
the refusal is cached until a subsequent successful read or explicit write.

From Omnitron 0.4.42, `NetronReactClient` automatically watches its configured
`AuthenticationClient` through `watchAuthScope` (using a `WeakRef` so the client
is not retained in memory) and resets the query and mutation caches whenever the
authenticated scope changes (user ID, session ID, roles, permissions, scopes,
token type/issuer/audience, opaque tokens, or non-empty context metadata).
Ordinary token refreshes that preserve the same verified scope keep the cache
intact.

When your application switches an authorization boundary outside the auth token
itself (for example an active workspace, tenant or organization), reset the
cache scope explicitly without dropping transport connections:

- Call `client.resetQueryScope()` on a single-backend `NetronReactClient`
  (`<NetronProvider>` keys its context subtree by `getQueryScopeRevision()` so
  observers remount cleanly while transport ownership stays outside the keyed
  boundary).
- Pass an opaque `cacheScope` prop (a tenant/org/permission revision, never a
  token) to `<MultiBackendProvider cacheScope={scopeRevision}>`.
- Include the active workspace or tenant in the query key and disable
  `keepPreviousData` when crossing authorization boundaries.
- Use [`useSensitiveQuery`](./react.md#usesensitivequery) for views that must
  withdraw synchronously on `pagehide`, hidden tab, or window blur. Sensitive
  variants live in private cache namespaces isolated from ordinary `useQuery`
  entries (and excluded from `dehydrate()`), expire immediately when the last
  observer unmounts, and are still revoked by public `remove(queryKey)`,
  `invalidate(queryKey)`, `cancelAll`, and 401/403 access refusals.

### Bounded shared reads and cancellation {#bounded-shared-reads-and-cancellation}

Each `QueryCache` enforces a per-cache `QueryScheduler` after query-key
coalescing and before RPC dispatch. Configure limits via `QueryLimits` on
`NetronReactClient` (`cache: { maxConcurrent, maxQueued }`) or
`<MultiBackendProvider cacheOptions={{ maxConcurrent, maxQueued }}>`:

```typescript
import {
  NetronReactClient,
  QueryCapacityError,
  type QueryLimits,
} from '@omnitron-dev/netron-react';

const limits: QueryLimits = {
  maxConcurrent: 16, // default 16 (safe integer >= 1)
  maxQueued: 256,    // default 256 (safe integer >= 0; 0 rejects immediately when busy)
};

const client = new NetronReactClient({
  url: 'https://api.example.com',
  transport: 'http',
  cache: limits,
});

try {
  // Inspect aggregate admission counters without exposing keys or user data:
  const stats = client.getQueryCache().getReadStats();
  console.log(stats.active, stats.queued, stats.joined, stats.rejected);
} catch (error) {
  if (error instanceof QueryCapacityError) {
    // `retryable === false` — distinct reads exceeded maxConcurrent + maxQueued
  }
}
```

Invalid limits throw `RangeError`. Distinct reads beyond the FIFO queue reject
with `QueryCapacityError` (`retryable === false`), while retries hold the same
admission slot. `QueryCache` also tracks active enabled readers separately from
passive listeners: when the last enabled observer unmounts or disables, a
non-retained background read aborts after a microtask (preserving React
StrictMode and sibling re-subscription). Explicit `refetch()`,
`prefetchQuery()`, and `suspense: true` fetches stay retained across unmount.

To read or functionally patch a cached value directly, use
`client.getQueryData(queryKey)` and `client.setQueryData(queryKey, updater)`
(which emits `'queryUpdated'` to active observers):

```tsx
const prev = client.getQueryData<User>(['users', 'getUser', 'u_42']);
client.setQueryData<User>(['users', 'getUser', 'u_42'], (cur) =>
  cur ? { ...cur, ...patch } : prev,
);
```

### Filter patterns {#filter-patterns}

The client's filter methods take a `QueryFilters` object —
`{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`.
`queryKey` is a prefix match by default; add `exact: true` for
an exact match.

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

The functional `predicate` form lets you invalidate by age,
state, or any custom condition.

## Stale-while-revalidate {#stale-while-revalidate}

```tsx
users.getUser.useQuery([userId], {
  staleTime: 30_000,
  cacheTime: 5 * 60_000,
});
```

Flow when component mounts:

```mermaid
flowchart LR
  Mount[Component mounts]
  Mount --> Check{In cache?}
  Check -- no --> Fetch[fetch + return]
  Check -- fresh --> Return[return cached]
  Check -- stale --> Revalidate[return stale + fetch in background]
  Revalidate --> UpdateCache[on success: cache update + re-render]
```

`isStale` is exposed in the result — components can show a
subtle "refreshing" indicator while stale-while-revalidate
runs.

## Optimistic updates {#optimistic-updates}

```tsx
const updateProfile = users.updateProfile.useMutation({
  onMutate: async ([newProfile]) => {
    // 1. Cancel any in-flight queries that would clobber the optimistic update
    client.cancelQueries({ queryKey: ['users', 'getUser', userId] });

    // 2. Snapshot the previous value
    const previous = cache.get<User>(['users', 'getUser', userId]);

    // 3. Optimistically update
    if (previous) {
      cache.set(['users', 'getUser', userId], {
        ...previous,
        ...newProfile,
      });
    }

    // 4. Return context for rollback
    return { previous };
  },
  onError: (err, _newProfile, context) => {
    // Rollback to snapshot
    if (context?.previous) {
      cache.set(['users', 'getUser', userId], context.previous);
    }
  },
  onSettled: () => {
    // Always re-fetch authoritative state
    client.invalidateQueries({ queryKey: ['users', 'getUser', userId] });
  },
});
```

Pattern:
1. **Cancel** to avoid race with in-flight fetches.
2. **Snapshot** for rollback.
3. **Optimistic write** for instant UI feedback.
4. **Rollback on error** — restore snapshot.
5. **Invalidate on settled** — re-sync with server truth.

## Tag-based invalidation {#tag-based-invalidation}

For non-React HTTP clients, attach an `HttpCacheManager` to the
peer and tag calls through the fluent `.cache({ tags })`:

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

const users = await peer.queryFluentInterface<UserService>('users@1.0.0');

// Tag a cached call with arbitrary labels:
await users
  .cache({
    maxAge:               60_000,
    staleWhileRevalidate: 10_000,
    tags:                 ['user:u_42', 'tier:pro'],
  })
  .getUser('u_42');

// Later, when user u_42 changes — invalidate by tag.
// (The array form of invalidate() matches tags; a bare string
// matches cache keys, so pass tags as an array.)
cache.invalidate(['user:u_42']);

// Or all pro-tier cached data:
cache.invalidate(['tier:pro']);
```

Tags are arbitrary strings — typical patterns:

- `user:<id>` — invalidate one user's queries
- `tenant:<id>` — invalidate one tenant's queries
- `entity:<type>` — invalidate one collection
- `feature:<flag>` — invalidate when a flag flips

A single cache entry can carry multiple tags; invalidating any
one drops the entry and detaches any matching in-flight pending reads.
`cache.invalidate()` also accepts a key `RegExp` or a `'prefix*'` string for
pattern-based invalidation.

`HttpCacheManager` also exposes a `scope` object rotated on `clear()` (revoking
in-flight fills and resetting deduplication scope), `getShared(key, fetcher, options, onEntry?, signal?)`
to coalesce concurrent misses that share matching cache policy and sorted tags,
and combined `maxEntries` + `maxSizeBytes` write-order eviction (oversized
entries bypass storage and clear any older value at that key without evicting
unrelated entries). In `QueryBuilder`, `.dedupe(intentId)` scopes in-flight
deduplication to `(transport, cacheManager.scope, service, method, intent, optimistic)`
(an optimistic write deduplicates only with an explicit `.dedupe(intentId)`),
`.optimistic()` and `.background()` cannot be combined, and `.invalidateOn(tags)`
invalidates tags once on success within the originating `cacheManager.scope`.

## Prefetching {#prefetching}

```tsx
import { useNetronClient, useService } from '@omnitron-dev/netron-react';

function ProjectLink({ id }: { id: string }) {
  const client   = useNetronClient();
  const projects = useService<ProjectService>('projects');
  return (
    <Link
      to={`/projects/${id}`}
      onMouseEnter={() => {
        client.prefetchQuery(
          ['projects', 'getProject', id],
          (signal) => client.invoke('projects', 'getProject', [id], { signal }),
        );
      }}
    >
      {name}
    </Link>
  );
}
```

When the user hovers a link, prefetch the target's data so the
destination renders instantly. The `fetcher` receives an `AbortSignal`;
`prefetchQuery` joins an already-pending read for the same key even if the read
queue is full, and otherwise skips without allocating cache state (incrementing
`getReadStats().rejected`) when capacity is saturated.

## Cache stats {#cache-stats}

The fluent `HttpCacheManager` exposes hit/miss statistics:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Surface in devtools or a metrics dashboard.

## React Query parity {#react-query-parity}

netron-react's QueryCache API is intentionally TanStack
Query–compatible at the high level — if you've used React
Query, the mental model carries over. The differences:

- Cache key is `[service, method, args]` not free-form.
- Backed by netron-browser, not raw fetch.
- Subscribes via `useService` / `useQuery` hooks; same shape.

## Best practices {#best-practices}

- **`staleTime` ≥ 30 s** for most read queries — saves needless
  refetches.
- **`refetchOnWindowFocus: true`** for dashboards and admin
  surfaces — keeps data fresh after returning to a tab.
- **Optimistic updates** for fast-feedback mutations — but
  always invalidate on settled to converge with server truth.
- **Invalidate by widest sensible key** after mutations —
  invalidating `['users']` after creating a user catches `list`
  + `count` + `getUser` callers.
- **Use tags for non-React clients** — easier to reason about
  than key patterns.
- **Don't cache mutating calls.** `delete` / `update` should
  never read from cache.

## Anti-patterns {#anti-patterns}

- **`staleTime: 0` everywhere.** Defeats caching; every mount
  refetches.
- **`cacheTime: Infinity`.** Cache grows unboundedly; first call
  after page reload is cold anyway.
- **Manual cache writes from multiple components.** Use
  invalidation; manual writes drift.
- **Caching paginated lists without page-aware keys.**
  `[users, list, {page: 1}]` and `[users, list, {page: 2}]`
  must be separate keys.
- **Invalidating after every keystroke.** Debounce or move to
  `onBlur`.

## See also {#see-also}

- [Browser client](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — fluent `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Multi-backend](./multi-backend.md) — shared cache across backends
