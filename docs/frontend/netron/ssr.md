---
id: "frontend/netron/ssr"
slug: "/docs/frontend/netron/ssr"
sidebar_position: 11
title: SSR
description: Server-side rendering — dehydrate / hydrate, hydration safety.
---

# SSR

netron-react supports server-side rendering by serialising the
QueryCache on the server and rehydrating on the client.

## Pattern — Next.js / Remix style {#pattern--nextjs--remix-style}

```tsx
// server-side route loader:
export async function loader(req) {
  const client = new NetronReactClient({
    url:       process.env.API_URL,
    transport: 'http',
    ssr:       { enabled: true },
  });
  await client.connect();

  // Prefetch everything the page needs via client.invoke():
  await client.prefetchQuery(['users', 'list', { filter: 'active' }], (signal) =>
    client.invoke('users', 'list', [{ filter: 'active' }], { signal }),
  );
  await client.prefetchQuery(['projects', 'getMine'], (signal) =>
    client.invoke('projects', 'getMine', [], { signal }),
  );

  const dehydratedState = client.dehydrate();

  return { dehydratedState };
}

// client-side root:
function App({ dehydratedState }: { dehydratedState: DehydratedState }) {
  const [client] = useState(() => {
    const baseUrl =
      typeof window !== 'undefined'
        ? new URL('/api', window.location.origin).href
        : process.env.API_URL!;
    const c = new NetronReactClient({
      url: baseUrl,
      transport: 'http',
    });
    c.hydrate(dehydratedState);    // populate cache immediately for first render
    return c;
  });

  return (
    <NetronProvider client={client} dehydratedState={dehydratedState}>
      <Outlet />
    </NetronProvider>
  );
}
```

The server's `dehydrate()` returns a plain-object snapshot of
the cache (synchronously — no `await`). Calling `client.hydrate(dehydratedState)`
populates the cache before initial render, while passing `dehydratedState` to
`<NetronProvider>` drives `useHydration().isHydrating` and guards hydration
against query-scope resets (without the prop, `useHydration().isHydrating`
stays `false`).

## Hydration semantics {#hydration-semantics}

After hydration:
- Cached queries from the server **don't** refetch on mount
  (until they go stale per `staleTime`). `DehydratedState` omits `QueryRead`
  and `hydrate()` initializes every entry with `lastReadRevision: 0` and
  `isReadConfirmed: false` — hydrated SSR snapshots never assert client-side
  read confirmation.
- Subscriptions don't carry over — they re-subscribe on the
  client side.
- Mutation state isn't dehydrated (it's request-local).

```tsx
useQuery({
  queryKey: ['users', 'list', { filter: 'active' }],
  queryFn: () => users.list.call({ filter: 'active' }),
  staleTime: 30_000,
  // Server-fetched + dehydrated; client mount won't refetch unless > 30s stale.
});
```

## `useHydration` {#usehydration}

`useHydration()` returns `{ isHydrating, markHydrated }` (`HydrationContextValue`),
not a boolean. When client-side rendering needs to **branch** on whether
hydration has completed, destructure `isHydrating`:

```tsx
import { useHydration } from '@omnitron-dev/netron-react';

function ColorMode() {
  const { isHydrating } = useHydration();

  // Avoid a hydration mismatch by deferring browser-only state while hydrating
  // (or on the server, where `window` does not exist).
  if (isHydrating || typeof window === 'undefined') return null;

  const dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  return <span>{dark ? 'dark' : 'light'}</span>;
}
```

Useful for any UI that depends on browser-only state (localStorage,
`window.matchMedia`, etc.) — render `null` until hydrated to
avoid SSR/client divergence.

## Streaming SSR {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

For streaming, prefer `<Suspense>` boundaries around data-bound
sections; pass `{ suspense: true }` to `useQuery` and it
integrates cleanly.

## Per-user dehydration {#per-user-dehydration}

Use a request-scoped cache for authenticated data. For an upstream service
that accepts bearer credentials, put the token on the HTTP client that makes
the call. Keep the upstream base URL in trusted server configuration.

```typescript
import { HttpClient } from '@omnitron-dev/netron-browser';
import { NetronReactClient } from '@omnitron-dev/netron-react';

async function prefetchWorkspace(apiUrl: string, accessToken: string) {
  const rpc = new HttpClient({
    url: apiUrl,
    redirect: 'error',
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const client = new NetronReactClient({ url: apiUrl, transport: 'http' });
  await rpc.connect();
  try {
    await client.prefetchQuery(['workspace', 'current'], () =>
      rpc.invoke('Workspace', 'current', []),
    );
    return client.dehydrate();
  } finally {
    await rpc.disconnect();
  }
}
```

Only include data the requesting user may receive in the page.

## Excluding queries from dehydration {#excluding-queries-from-dehydration}

`dehydrate()` takes no arguments — it automatically dehydrates
only **successful** regular queries. Errored / in-flight queries and all
[`useSensitiveQuery`](./react.md#usesensitivequery) entries (which return idle
during SSR and live in private cache namespaces) are automatically excluded,
and mutation state is request-local. To keep additional ordinary cache entries
out of the snapshot, remove them before dehydrating:

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## Bundle size considerations {#bundle-size-considerations}

The browser and SSR use the same package entry point. Selecting
`transport: 'http'` runs the HTTP path and avoids opening a socket on the server.
Bundle size depends on the imports and bundler output.

## Caveats {#caveats}

- **Subscriptions don't persist.** Server-side they aren't
  initiated; client takes over.
- **Optimistic mutations** in flight at dehydration time are
  lost — let them complete first.
- **Time-sensitive data** (clocks, "X minutes ago") needs
  `suppressHydrationWarning` on the wrapper element or
  `useHydration`-gated rendering.

## Best practices {#best-practices}

- **Prefetch above-the-fold data.** Don't dehydrate the whole
  app — pick the queries that fill the initial render.
- **Per-user clients.** Don't reuse a server-side client
  across requests.
- **`staleTime > 0` for dehydrated queries.** Otherwise the
  client refetches immediately, defeating SSR.
- **`useHydration` for browser-only UI.** Theme toggle, geolocation,
  feature flags — gate them.

## Anti-patterns {#anti-patterns}

- **Sharing a dehydrated cache across users.** Leaks data.
- **Streaming WebSocket on the server.** WS doesn't work
  pre-hydration; the cache rehydrates, but live subscriptions
  start on the client.
- **`client.hydrate()` without a matching server prefetch.** The
  cache is empty; you've added complexity for nothing.

## See also {#see-also}

- [Caching](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — `useQuery` SSR semantics
- [Transports](./transports.md) — HTTP for edge runtimes
