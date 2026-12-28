---
sidebar_position: 4
id: "de/frontend/netron/react"
slug: "/de/docs/frontend/netron/react"
title: "netron-react – React-Anbindung"
description: "Produktionsreife React-Bindings für Netron RPC – typsichere Hooks, Multi-Backend und Authentifizierung."
locale: "de"
canonicalId: "frontend/netron/react"
canonicalSha256: "03f0acc9acf86184"
---

# netron-react {#netron-react}

`@omnitron-dev/netron-react` ist der **optionale React-Layer** auf Basis von
[netron-browser](./browser.md). Das Paket stellt Bindings für React 18+ / 19
bereit: typsichere Hooks für Queries, Mutations, Subscriptions und Infinite
Queries, einen Query- und Mutation-Cache, Multi-Backend-Unterstützung, ein
Authentifizierungssystem mit Route-Guards sowie Devtools-Scaffolding.

> **Installieren Sie dieses Paket nur, wenn Ihr Frontend React verwendet.** Für
> Vue / Svelte / Solid / Angular / Lit / Vanilla JS nutzen Sie
> [`netron-browser`](./browser.md) direkt und binden die Aufrufe in die
> Reaktivitätsprimitive Ihres Frameworks ein.
>
> **Nicht zu verwechseln mit serverseitigem Netron** unter
> `@omnitron-dev/titan/netron` – das ist Teil des Titan-Frameworks. Dieses
> Paket greift über `netron-browser` auf den Server zu.

Erstellen Sie den Netron-Client in einer React-Server-Component-Anwendung
innerhalb der Client-Komponente, die den Provider rendert. Die Einstiegspunkte
für Root, Hooks, Authentifizierung und React-Tests bewahren im veröffentlichten
Paket die Client-Direktive. Serverseitiger Code kann
`@omnitron-dev/netron-react/cache` direkt importieren, und CommonJS-Consumer
lösen dieselben `@omnitron-dev/netron-protocol`-Exporte (`TitanError`,
`ErrorCode`, `isRetryableError`) auf wie ESM-Consumer.

Verifiziert gegen `packages/netron-react/src/` (Data-Layer über alle drei
Query-Hooks hinweg identisch; keine externe Data-Fetching-Abhängigkeit).

```bash
pnpm add @omnitron-dev/netron-react @omnitron-dev/netron-browser
```

`netron-browser` ist eine Peer-Dependency – installieren Sie beide Pakete.

## Provider {#provider}

```tsx
import { NetronReactClient, NetronProvider } from '@omnitron-dev/netron-react';

const client = new NetronReactClient({
  url:       'https://api.example.com',
  transport: 'http',                 // matches this HTTP RPC endpoint
  timeout:   30_000,
  cache: {
    maxEntries: 1000,
    maxConcurrent: 16,               // QueryLimits default: 16 concurrent distinct reads
    maxQueued:     256,              // QueryLimits default: 256 queued reads before QueryCapacityError
  },
  defaults: {                        // applied to every query unless overridden
    staleTime:            30_000,
    cacheTime:            5 * 60_000,
    retry:                3,         // number | RetryConfig
    refetchOnWindowFocus: true,
    refetchOnReconnect:   true,
  },
  devTools: process.env.NODE_ENV === 'development',
});

function App() {
  return (
    <NetronProvider client={client}>
      <Outlet />
    </NetronProvider>
  );
}
```

`new NetronReactClient(config)` und die Factory `createNetronClient(config)`
geben denselben React-Client zurück. Verwenden Sie `'websocket'` für einen
Endpunkt mit einem Netron-WebSocket-Listener. Der React-spezifische
Standardwert `'auto'` initialisiert HTTP auf dem Server. Im Browser muss
zuerst der WebSocket-Handshake abgeschlossen werden, bevor HTTP initialisiert
wird. Siehe [Transport-Auswahl](./transports.md#react-transport-selection).

> Die Namen der Konfigurationsfelder sind exakt einzuhalten: Es heißt
> `cacheTime` (nicht `gcTime`), und `retry` akzeptiert eine einfache Zahl
> **oder** ein `RetryConfig`-Objekt (`{ attempts, initialDelay?, maxDelay?,
> backoff?, retryCondition? }`) – ein Feld `maxAttempts` existiert nicht.
> `defaults` ist ein flaches Objekt, nicht `{ queryOptions: … }`.

## Hooks auf einen Blick {#hooks-at-a-glance}

| Hook | Form | Zweck |
| ---- | ---- | ----- |
| `useQuery` | eigenständig oder Proxy | Zwischengespeichertes Abrufen von Daten aus einer Service-Methode |
| `useMutation` | eigenständig oder Proxy | Schreibender Aufruf mit Invalidierung + optimistischen Updates |
| `useInfiniteQuery` | eigenständig | Paginierte / Cursor-basierte Queries |
| `useQueries` | eigenständig | Parallele Queries – viele auf einmal, optionales `combine` |
| `useSubscription` | eigenständig | Live-Event-Subscription, synchronisiert mit dem React-State |
| `useService` | — | Typisierter Service-Proxy mit `.call` / `.useQuery` / `.useMutation` pro Methode |
| `createServiceHook` | — | Mit einem Service-Namen vorgebundenes (curried) `useService` |

Zusätzliche Context-Hooks:

| Hook | Zweck |
| ---- | ----- |
| `useNetronClient` / `useNetronClientSafe` | Zugriff auf den zugrunde liegenden Client aus dem Context |
| `useNetronConnection` | Reaktiver Verbindungszustand |
| `useDefaults` | Defaults auf Provider-Ebene auslesen |
| `useHydration` | SSR-Hydration-Zustand |

> **Proxy vs. eigenständig.** Der `useService`-Proxy stellt pro Methode `.call`,
> `.useQuery` und `.useMutation` bereit. `useInfiniteQuery`, `useQueries` und
> `useSubscription` sind **eigenständige Hooks** – sie sind keine Methoden auf
> dem Proxy. Rufen Sie sie direkt auf und erstellen Sie `queryKey` / `queryFn`
> (oder `event`) selbst.

## `useQuery` – das Arbeitspferd {#usequery--the-workhorse}

Über den typisierten Proxy (empfohlen – übergeben Sie ein Array mit
Positionsargumenten; in den Optionen entfallen `queryKey`/`queryFn`, da der
Proxy diese bereitstellt):

```tsx
import { useService } from '@omnitron-dev/netron-react';

interface UserService {
  getUser(id: string): Promise<User>;
  list(filter: UserFilter): Promise<User[]>;
}

function UserCard({ userId }: { userId: string }) {
  const users = useService<UserService>('users');
  const { data, isLoading, error, refetch } = users.getUser.useQuery([userId]);

  if (isLoading) return <Skeleton />;
  if (error)     return <ErrorCard error={error} onRetry={refetch} />;
  return <div>{data!.email}</div>;
}
```

Eigenständige Form – geben Sie `queryKey` + `queryFn` selbst an:

```tsx
import { useQuery, useNetronClient } from '@omnitron-dev/netron-react';

const client = useNetronClient();
const { data } = useQuery<User>({
  queryKey: ['users', 'getUser', userId],
  queryFn: ({ signal }) => client.invoke('users', 'getUser', [userId], { signal }),
});
```

Das erhalten Sie zurück (`QueryResult<T>`):

```typescript
interface QueryResult<TData, TError = NetronError> {
  data:           TData | undefined;
  error:          TError | null;
  status:         'idle' | 'loading' | 'success' | 'error';
  isLoading:      boolean;
  isError:        boolean;
  isSuccess:      boolean;
  isIdle:         boolean;
  isFetching:     boolean;   // true also when refetching cached data
  isRefetching:   boolean;   // fetching while not in the initial load
  isStale:        boolean;
  isPreviousData: boolean;   // true while keepPreviousData carries a prior key over
  dataUpdatedAt:  number;
  errorUpdatedAt: number;
  refetch:        () => Promise<QueryResult<TData, TError>>;
  remove:         () => void; // drop this query from the cache
}
```

### Query-Optionen {#query-options}

```tsx
users.getUser.useQuery([userId], {
  enabled:              userId != null,
  staleTime:            30_000,
  cacheTime:            5 * 60_000,
  refetchOnWindowFocus:        true,
  refetchOnReconnect:          true,
  refetchInterval:             60_000,   // number | false
  refetchIntervalInBackground: false,    // default false — skips hidden tabs
  retry:                       3,        // number | boolean | RetryConfig (capped at 10)
  retryDelay:           (attempt) => 2 ** attempt * 1000,
  select:               (user) => user.email,   // project/transform
  placeholderData:      previousData,
  initialData:          () => seedUser,
  keepPreviousData:     true,            // see below
  suspense:             false,           // see "Suspense + error boundaries"
  useErrorBoundary:     false,           // see "Suspense + error boundaries"
  onSuccess:            (user) => track('user.loaded'),
  onError:              (err)  => report(err),
  onSettled:            (user, err) => {},
});
```

`RetryConfig` (wenn `retry` ein Objekt ist):

```typescript
interface RetryConfig {
  attempts:        number;
  initialDelay?:   number;
  maxDelay?:       number;
  backoff?:        'exponential' | 'linear' | 'constant';
  retryCondition?: (error: Error, attempt: number) => boolean;
}
```

Wiederholungen sind standardmäßig auf 3 Versuche eingestellt und fest auf
`MAX_RETRIES = 10` begrenzt. Die Wiederholung stoppt sofort bei nicht
wiederholbaren Fehlern (`retryable === false`, einschließlich
`QueryCapacityError`), Abbruch-/Stornierungsfehlern,
Authentifizierungsfehlern oder nicht wiederholbaren HTTP-Statuscodes (außer
`ErrorCode.TOO_EARLY` und wiederholbaren Codes). Wenn ein Server ein
Retry-Fenster zurückgibt (`retryAfterMs` oder `details.retryAfter`),
berücksichtigt die Verzögerung den größeren Wert aus Backoff-Verzögerung und
Server-Fenster und lehnt sofort ab, wenn die erforderliche Wartezeit `maxDelay`
oder das Timer-Limit (`2_147_483_647` ms) überschreitet. Intervall-Polling
überspringt Keys, die bereits abgerufen werden, und pausiert in ausgeblendeten
Tabs, sofern nicht `refetchIntervalInBackground: true` gesetzt ist.

### Cache-Schlüssel {#cache-key}

In der Proxy-Form lautet der Schlüssel `[service, method, ...args]`. Zwei
Komponenten, die dieselbe Query aufrufen, teilen sich die Daten; eine
Invalidierung aktualisiert beide. In der eigenständigen Form geben Sie den
`queryKey` direkt an.

### `keepPreviousData` {#keeppreviousdata}

Wenn sich der `queryKey` ändert (Paginierung, Filterung, Wechsel der Auswahl),
werden die Daten des vorherigen Schlüssels weiterhin angezeigt, während der neue
lädt, statt auf einen leeren Ladezustand zurückzufallen. Das übernommene
Rendering wird mit `isPreviousData: true` gekennzeichnet:

```tsx
function UserPager({ id }: { id: string }) {
  const users = useService<UserService>('users');
  const { data, isPreviousData, isFetching } =
    users.getUser.useQuery([id], { keepPreviousData: true });

  return (
    <div style={{ opacity: isPreviousData ? 0.5 : 1 }}>
      {data?.email}
      {isFetching && <Spinner />}
    </div>
  );
}
```

`isPreviousData` wird wieder `false`, sobald der neue Schlüssel aufgelöst ist.
Unterstützt bei `useQuery`, `useInfiniteQuery` und pro Query in `useQueries`.
Deaktivieren Sie `keepPreviousData`, wenn Konto- oder Berechtigungsgrenzen
überschritten werden, damit kein Snapshot eines vorherigen Principals angezeigt
wird, während eine nicht autorisierte Ansicht lädt (siehe
[Caching – Konto- und Berechtigungsgrenzen](./caching.md#account-and-permission-boundaries)).

## `useMutation` – für Schreibvorgänge {#usemutation--for-writes}

Über den Proxy (die `mutationFn` wird automatisch bereitgestellt; das Argument
von `mutate` entspricht dem Argument der Methode):

```tsx
function InviteForm() {
  const users  = useService<UserService>('users');
  const invite = users.invite.useMutation({
    onSuccess:         (newUser) => toast.success(`Invited ${newUser.email}`),
    invalidateQueries: [['users', 'list']],   // exact option name
  });

  return (
    <form onSubmit={(e) => {
      e.preventDefault();
      invite.mutate(new FormData(e.currentTarget).get('email') as string);
    }}>
      <input name="email" />
      <Button disabled={invite.isLoading}>Invite</Button>
    </form>
  );
}
```

Felder von `MutationResult`:

| Feld | Zweck |
| ---- | ----- |
| `mutate(variables)` | Fire-and-forget-Mutation |
| `mutateAsync(variables)` | Gibt ein `Promise` mit dem Ergebnis zurück |
| `isLoading` | Wird aktuell ausgeführt (**nicht** `isPending`) |
| `isIdle` / `isSuccess` / `isError` | Status-Flags |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | Ergebnis, Fehler, letzte Variablen |
| `context` | Rückgabewert aus `onMutate` |
| `reset()` | Status wieder auf Idle zurücksetzen |

Optionen: `mutationFn` (nur eigenständig), `mutationKey`, `onMutate`,
`onSuccess(data, variables, context)`, `onError(error, variables, context)`,
`onSettled(data, error, variables, context)`, `retry`, `retryDelay` und
`invalidateQueries: QueryKey[]` (werden bei Erfolg invalidiert).

### Optimistische Updates {#optimistic-updates}

Der Cache ist über `client.getQueryCache()` für direkte Lese- und
Schreibvorgänge (`get` / `set`) erreichbar, und der Client selbst stellt die
`*Queries`-Hilfsfunktionen (`cancelQueries`, `invalidateQueries`) bereit:

```tsx
const client = useNetronClient();
const cache  = client.getQueryCache();
const key    = ['users', 'getUser', userId];

const updateProfile = users.updateProfile.useMutation({
  onMutate: async (newProfile) => {
    client.cancelQueries({ queryKey: key });   // QueryFilters, not a bare key
    const previous = cache.get<User>(key);
    if (previous) cache.set(key, { ...previous, ...newProfile });
    return { previous };
  },
  onError: (_err, _newProfile, context) => {
    if (context?.previous) cache.set(key, context.previous); // rollback
  },
  onSettled: () => {
    client.invalidateQueries({ queryKey: key });
  },
});
```

## `useSubscription` – Live-Daten {#usesubscription--live-data}

`useSubscription` ist ein **eigenständiger, eventbasierter** Hook (er ist
keine Methode auf dem Service-Proxy). Abonnieren Sie ein benanntes
Server-Event, das über WebSocket zugestellt wird:

```tsx
import { useSubscription } from '@omnitron-dev/netron-react';

function LiveOrders() {
  const { data, history, isConnected, isSubscribed, error } =
    useSubscription<Order>({
      event:  'orders.updated',
      filter: (o) => o.tier === 'pro',
      onData: (o) => console.log('new order', o.id),
    });

  return (
    <div>
      <Status connected={isConnected} />
      <OrderStream items={history} latest={data} />
    </div>
  );
}
```

`SubscriptionResult`: `data` (aktuellstes Element), `history` (empfangene
Elemente, begrenzt auf 100), `isConnected`, `isSubscribed`, `error`,
`unsubscribe()`, `resubscribe()`, `clearHistory()`. Optionen: `event`
(erforderlich), `filter`, `transform`, `buffer` (`{ size, timeout, strategy }`),
`enabled`, `onData`, `onError`, `onConnect`, `onDisconnect`. Der
React-Subscription-Manager registriert Events nach einer erneuten
WebSocket-Verbindung automatisch neu. Stellen Sie verpasste Events über den
Cursor des Services oder einen frischen Snapshot wieder her.

## `useInfiniteQuery` – Paginierung {#useinfinitequery--pagination}

Eigenständiger Hook. Übergeben Sie `queryKey`, eine `queryFn`, die das typisierte
`pageParam` erhält, `getNextPageParam` sowie `initialPageParam`:

```tsx
import { useInfiniteQuery, useNetronClient } from '@omnitron-dev/netron-react';

const client = useNetronClient();
const {
  data,
  fetchNextPage,
  hasNextPage,
  isFetchingNextPage,
  isPreviousData,
} = useInfiniteQuery<Page, NetronError, string | null>({
  queryKey:         ['feed', category],
  queryFn:          ({ pageParam, signal }) =>
                      client.invoke('feed', 'page', [category, pageParam], { signal }),
  initialPageParam: null,
  getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  maxPages:         10,            // optional cap; oldest pages drop out
  keepPreviousData: true,          // keep prior category's pages while switching
});

return (
  <>
    {data?.pages.flatMap(p => p.items).map(item => <Row key={item.id} {...item} />)}
    {hasNextPage && (
      <Button onClick={() => fetchNextPage()} disabled={isFetchingNextPage}>
        Load more
      </Button>
    )}
  </>
);
```

`InfiniteQueryResult`: `data` (`{ pages, pageParams }`),
`fetchNextPage()` / `fetchPreviousPage()`, `hasNextPage` / `hasPreviousPage`,
`isFetching` / `isFetchingNextPage` / `isFetchingPreviousPage`, `status`,
`isLoading` / `isError` / `isSuccess`, `isPreviousData`, `refetch()`. Die
Optionen akzeptieren außerdem `getPreviousPageParam`, `staleTime`, `cacheTime`,
`enabled`, `retry`, `onSuccess(data)` / `onError` sowie `suspense`,
`useErrorBoundary` und `keepPreviousData` (mit derselben Semantik wie bei
`useQuery`).

> Die Infinite-Query-Typen (`InfiniteQueryOptions`, `InfiniteQueryResult`,
> `InfiniteData`, `InfiniteQueryFunctionContext`) werden aus dem Paket-Root
> exportiert.

## `useQueries` – parallele Lesevorgänge {#usequeries--parallel-reads}

Eigenständiger Hook. Jeder Eintrag ist eine **vollständige Query-Konfiguration**
(`queryKey` + `queryFn` sowie beliebige Query-spezifische Optionen) – keine
`{ service, method, args }`-Struktur. Ein optionales `combine` reduziert die
Ergebnisse auf einen benutzerdefinierten Wert:

```tsx
import { useQueries, useNetronClient } from '@omnitron-dev/netron-react';

const client  = useNetronClient();
const results = useQueries({
  queries: userIds.map(id => ({
    queryKey:         ['users', 'getUser', id],
    queryFn:          ({ signal }) => client.invoke('users', 'getUser', [id], { signal }),
    keepPreviousData: true,
  })),
});

const users = results.map(r => r.data).filter(Boolean);
```

Mit `combine`:

```tsx
const { users, posts } = useQueries({
  queries: [
    { queryKey: ['users', 'list'], queryFn: () => client.invoke('users', 'list', []) },
    { queryKey: ['posts', 'list'], queryFn: () => client.invoke('posts', 'list', []) },
  ],
  combine: ([u, p]) => ({ users: u.data ?? [], posts: p.data ?? [] }),
});
```

Jeder Eintrag ist ein `QueryObserverResult<T>` (dieselbe Form wie `QueryResult`,
einschließlich `isPreviousData`); alle Queries werden parallel ausgeführt.
`suspense`, `useErrorBoundary` und `keepPreviousData` werden **pro Query**
berücksichtigt.

## Suspense + Error Boundaries {#suspense--error-boundaries}

Es gibt **keinen** `useSuspenseQuery`-Hook. Suspense ist eine **Option** an den
bestehenden Hooks – `suspense: true` sorgt dafür, dass der Hook das laufende
Fetch-Promise wirft, sodass die nächste `<Suspense>`-Boundary ihr Fallback
anzeigt, bis die Daten aufgelöst sind:

```tsx
function UserName({ id }: { id: string }) {
  const users = useService<UserService>('users');
  // With suspense, data is guaranteed defined past this line.
  const { data } = users.getUser.useQuery([id], { suspense: true });
  return <span>{data!.name}</span>;
}

<Suspense fallback={<Skeleton />}>
  <UserName id={id} />
</Suspense>
```

`useErrorBoundary` wirft einen Query-Fehler erneut an die nächste
React-Error-Boundary, anstatt ihn in `error` zurückzugeben. Die Option
akzeptiert einen Boolean oder ein Prädikat `(error) => boolean` für eine
selektive Eskalation:

```tsx
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => (errorStatus(err) ?? err.httpStatus ?? 0) >= 500, // escalate only server errors
});
```

Sowohl `suspense` als auch `useErrorBoundary` werden bei `useQuery`,
`useInfiniteQuery` und pro Query in `useQueries` unterstützt. (Wenn `suspense`
aktiviert ist, eskalieren Query-Fehler automatisch an die Error Boundary.)

## `useService` – typisierter Proxy {#useservice--typed-proxy}

Der empfohlene Einstiegspunkt. Gibt einen Proxy zurück, bei dem jede Methode
`.call`, `.useQuery` und `.useMutation` bereitstellt:

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

Die Typen fließen direkt aus dem importierten Interface – keine
Schema-Synchronisierung, kein Codegen, keine Abweichungen der Datenstruktur.
(`useInfiniteQuery`, `useQueries` und `useSubscription` sind eigenständig –
siehe deren jeweilige Abschnitte.)

### Benutzerdefinierter Service-Hook {#custom-service-hook}

```tsx
import { createServiceHook } from '@omnitron-dev/netron-react';

export const useUsers = createServiceHook<UserService>('users');

function Component() {
  const users = useUsers();
  const { data } = users.getUser.useQuery([id]);
}
```

`createServiceHook(name, defaultOptions?)` ist ein mit einem Service-Namen
vorgebundenes (curried) `useService` – nützlich, wenn viele Komponenten auf
denselben Service zugreifen.

## Authentifizierung {#authentication}

`@omnitron-dev/netron-react/auth` stellt einen Auth-Context sowie Route-Guards
bereit. Konfigurieren Sie den Provider mit einem `config`-Block und einem
`onLogin`-Handler, der die eigentliche Anmeldung durchführt (z. B. durch
Ausführen Ihres Netron-Auth-Core-Tasks) und ein `AuthResult` zurückgibt:

```tsx
import { AuthProvider, AuthGuard, GuestGuard, useAuth }
  from '@omnitron-dev/netron-react/auth';

function App() {
  return (
    <NetronProvider client={client}>
      <AuthProvider
        config={{
          refreshEndpoint:  '/auth/refresh',  // HTTP endpoint passed to AuthenticationClient
          logoutEndpoint:   '/auth/logout',   // HTTP endpoint passed to AuthenticationClient
          storage:          'local',          // 'local' | 'session' | 'memory'
          autoRefresh:      true,
          refreshThreshold: 5 * 60_000,
        }}
        onLogin={async (credentials) =>
          client.invoke('OmnitronAuth', 'signIn', [credentials])
        }
        onAuthenticated={(user) => track('auth.login', { id: user.id })}
      >
        <Routes />
      </AuthProvider>
    </NetronProvider>
  );
}

// In components — note login/logout (not signIn/signOut):
function UserMenu() {
  const { user, isAuthenticated, login, logout } = useAuth();
  if (!isAuthenticated) return <Button onClick={() => login({ /* creds */ })}>Sign in</Button>;
  return (
    <Menu>
      <MenuItem disabled>{user?.name ?? user?.id}</MenuItem>
      <MenuItem onClick={() => logout()}>Sign out</MenuItem>
    </Menu>
  );
}
```

`useAuth()` gibt `{ isAuthenticated, user, login, logout, refresh,
getAuthHeaders, hasRole, hasPermission, hasAnyRole, hasAllRoles }` zurück.
(`useUser`, `useIsAuthenticated` und `useAuthRequired` sind praktische
Selektoren.) `AuthProvider` lauscht auf `cross-tab-sync`-Events von
`AuthenticationClient` und extrahiert `user.roles` sowie `user.permissions`
direkt aus `AuthContext.roles` / `permissions`.

### Guards {#guards}

```tsx
// Render children only when authenticated; otherwise show `fallback`
// (and optionally redirect via `redirectTo`):
<AuthGuard fallback={<SignInPrompt />} redirectTo="/sign-in">
  <DashboardLayout />
</AuthGuard>

// Inverse — only for unauthenticated visitors:
<GuestGuard redirectTo="/">
  <SignInPage />
</GuestGuard>

// Role / permission gates:
<RoleGuard role="admin" fallback={<NotAllowed />}>
  <AdminPanel />
</RoleGuard>
<PermissionGuard permission="billing.write">
  <BillingControls />
</PermissionGuard>

// Lightweight conditional rendering:
<Show when={isAuthenticated}><AccountMenu /></Show>
<Hide when={isAuthenticated}><SignInButton /></Hide>
```

Exportierte Guards: `AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`,
`Show`, `Hide`.

## Multi-Backend-Unterstützung {#multi-backend-support}

Wenn die Anwendung mit mehreren Netron-Servern kommuniziert – z. B. einem für
Identität, einem für Medien und einem für Analysen –, verwenden Sie
`createMultiBackendClient` (aus **netron-browser**) + `MultiBackendProvider`:

```tsx
import { createMultiBackendClient }
  from '@omnitron-dev/netron-browser';
import { MultiBackendProvider, useBackendService }
  from '@omnitron-dev/netron-react';

// `backends` keys → path prefixes under `baseUrl`; `routing`
// maps service-name patterns to a specific backend.
const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:      { path: '/auth',      transport: 'http' },
    media:     { path: '/media',     transport: 'http' },
    analytics: { path: '/analytics', transport: 'http' },
  },
  routing: {
    patterns: [
      { pattern: 'users.',   backend: 'auth' },
      { pattern: 'objects.', backend: 'media' },
      { pattern: 'reports.', backend: 'analytics' },
    ],
  },
});

function App() {
  return (
    <MultiBackendProvider client={client}>
      <Routes />
    </MultiBackendProvider>
  );
}

// Use a specific backend:
function Component() {
  const users = useBackendService<UserService>('auth', 'users');
  const { data } = users.getUser.useQuery([id]);
}
```

`MultiBackendClientOptions` akzeptiert außerdem `defaultBackend` und einen
`shared`-Block (Timeout / Header / Auth, angewendet auf alle Backends);
`routing` unterstützt `patterns` sowie explizite `services`-Maps.

### Backend-bewusste Hooks {#backend-aware-hooks}

| Hook | Zweck |
| ---- | ----- |
| `useBackend(name)` | Den typisierten Backend-Client anhand seines Namens abrufen |
| `useBackendConnectionState(name)` | Verbindungszustand pro Backend |
| `useBackendService(backend, service)` | Typisierter Service von einem bestimmten Backend |
| `useBackendQuery(backend, query)` | Query gegen ein bestimmtes Backend |
| `useBackendMutation(backend, mutation)` | Mutation gegen ein bestimmtes Backend |
| `useAllBackendsConnected()` | `true` genau dann, wenn alle Backends verbunden sind |
| `useAnyBackendConnected()` | `true` genau dann, wenn mindestens ein Backend verbunden ist |

### Backend-bewusste Komponenten {#backend-aware-components}

Siehe [verbindungsbewusstes Rendering](./multi-backend.md#connection-aware-rendering) für ein funktionierendes Beispiel mit einem einzelnen benannten Backend, einer Gruppe erforderlicher Backends und einem Failover-Paar.

## Verbindungsbewusstes Rendering (einzelnes Backend) {#connection-aware-rendering-single-backend}

```tsx
import { ConnectionAware, RequireConnection } from '@omnitron-dev/netron-react';

function Dashboard() {
  return (
    <ConnectionAware connecting={<Spinner />} disconnected={<OfflineBanner />}
      error={(cause, reconnect) => <Disconnected error={cause} onReconnect={reconnect} />}>
      <RequireConnection fallback={<OfflineBanner />}>
        <SensitivePage />
      </RequireConnection>
    </ConnectionAware>
  );
}
```

## Cache-Verwaltung {#cache-management}

Der **Client** stellt die übergeordneten Cache-Operationen bereit; der
`QueryCache` (über `client.getQueryCache()`) ermöglicht Lese- und
Schreibzugriffe pro Schlüssel.

```tsx
import { useNetronClient } from '@omnitron-dev/netron-react';

function AdminControls() {
  const client = useNetronClient();

  return (
    <>
      <Button onClick={() => client.invalidateQueries({ queryKey: ['users'] })}>
        Refresh users
      </Button>
      <Button onClick={() => client.removeQueries({ queryKey: ['users'] })}>
        Clear users cache
      </Button>
      <Button onClick={() => client.clear()}>
        Clear ALL cache
      </Button>
    </>
  );
}
```

Client-Methoden:

| Methode | Wirkung |
| ------- | ------- |
| `invalidateQueries(filters?)` | Markiert passende Queries als veraltet; abonnierte Komponenten rufen die Daten erneut ab |
| `removeQueries(filters?)` | Entfernt passende Queries aus dem Cache |
| `cancelQueries(filters?)` | Bricht laufende passende Queries ab |
| `prefetchQuery(queryKey, (signal) => ..., { staleTime? })` | Wärmt den Cache ohne Rendering vor (dedupliziert gegen laufende Queries; wird übersprungen, wenn die Lese-Warteschlange voll ist) |
| `resetQueryScope()` / `getQueryScopeRevision()` | Leert Query- und Mutation-Caches und erhöht die Scope-Revision, sodass `<NetronProvider>` Observer neu einhängt, ohne die Verbindung neu aufzubauen |
| `clear()` | Löscht alles |
| `getQueryCache()` / `getMutationCache()` | Die zugrunde liegenden Caches (`getQueryCache().getReadStats()` liefert aggregierte Zähler für die Lesezulassung) |
| `getQueryState(queryKey)` | Liest den vollständigen Zustand einer Query |
| `dehydrate()` / `hydrate(state)` | SSR (siehe unten) |

`QueryCache`-Methoden (für direkte Lese-/Schreibzugriffe in `onMutate`):

| Methode | Wirkung |
| ------- | ------- |
| `get(queryKey)` | Liest zwischengespeicherte Daten ohne Abonnement |
| `set(queryKey, data, staleTime?)` | Schreibt in den Cache |
| `invalidate(queryKey)` | Markiert einen Schlüssel als veraltet |
| `remove(queryKey)` | Entfernt einen Schlüssel |
| `findAll(filters?)` | Listet passende Queries auf |
| `cancelAll(filters?)` | Bricht passende laufende Queries ab |
| `subscribe(queryKey, observer, cacheTime?)` | Low-Level-Änderungsabonnement |

Filter sind ein `QueryFilters`-Objekt — `{ queryKey?, exact?,
status?, stale?, fetching?, predicate? }` — **kein** bloßes
Schlüssel-Array. Partielle Schlüsselübereinstimmung ist der Standard:

```tsx
client.invalidateQueries({ queryKey: ['users'] });                       // every users query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });            // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', id], exact: true }); // one
client.invalidateQueries({ stale: true });                               // every stale query
```

## SSR-Unterstützung {#ssr-support}

```tsx
// On the server, after running your queries:
const dehydratedState = client.dehydrate();   // synchronous; returns DehydratedState

// Serialize `dehydratedState` into the HTML, then on the client:
const client = createNetronClient({ url });
client.hydrate(dehydratedState);               // a method call, not a config field
```

Setzen Sie `ssr: { enabled: true, dehydrateTimeout? }` in der Client-Konfiguration
für den SSR-Modus. `useHydration()` stellt das Hydration-Flag
für Komponenten bereit, die beim ersten Render ein Hydration-Mismatch
vermeiden müssen. `<NetronProvider>` schützt die Hydration von `dehydratedState` zudem vor
Änderungen des Query-Scopes, die zwischen dem initialen Render und der Effect-Ausführung auftreten, sodass
veraltete SSR-Daten nach einem Auth- oder Scope-Reset nicht angewendet werden.

## State-Management {#state-management}

`netron-react` liefert **keine** allgemeine State-Bibliothek mit.
(Ein früheres, nicht exportiertes `state/`-Atom-Modul wurde entfernt — es gibt
keinen Subpath `@omnitron-dev/netron-react/state`.) Verwenden Sie für lokalen UI-State
die eigenen Primitive von React; für Stores auf Anwendungsebene bevorzugen Sie Prism's
`createPrismStore` / `createPersistedStore` aus
`@omnitron-dev/prism/state` (versionsbewusste Persistenz). Server-State
gehört in den Query-Cache, nicht in einen
separaten Store.

## Devtools {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **Grundgerüst vorhanden, rendert noch nicht.** `NetronDevtools` ist derzeit
> ein Platzhalter, der `null` rendert (die vollständige Panel-Implementierung
> steht noch aus). Der Subpath `/devtools` exportiert außerdem die
> Logging-Hilfsfunktionen (`setLogger`, `getLogger`, `setLogLevel`, `log`) sowie den
> Typ `DevToolsConfig`. Verlassen Sie sich noch nicht auf ein visuelles Devtools-Panel.

## Testing {#testing}

`@omnitron-dev/netron-react/test` stellt einen In-Memory-Test-Provider
samt Mock-Hilfsfunktionen bereit (kein echtes WebSocket / `fetch`):

```tsx
import { TestNetronProvider } from '@omnitron-dev/netron-react/test';
import { render, screen } from '@testing-library/react';

render(
  <TestNetronProvider
    testConfig={{
      mocks: [
        { service: 'users', method: 'getUser', response: { id: '1', email: 'a@b.c' } },
        { service: 'users', method: 'deleteUser', error: new Error('forbidden') },
      ],
      defaultDelay: 0,
    }}
  >
    <UserCard userId="1" />
  </TestNetronProvider>
);

await screen.findByText('a@b.c');
```

`TestNetronProvider` akzeptiert `testConfig` (woraus ein
Client erstellt wird) oder einen `client`, den Sie selbst mit
`createTestClient` erstellt haben — ein `services`-Prop gibt es nicht. Mocks werden
anhand des `service.method`-Paares zugeordnet und antworten mit einer **statischen**
`response` oder einem geworfenen `error`; `delay` gilt pro Mock,
`defaultDelay` dient als Fallback. Es gibt keine Funktionsform pro Aufruf;
ein Mock, dessen Antwort von den Argumenten abhängen muss, gehört daher in einen
manuell erstellten Client statt hierhin.

`createMockService<T>(implementations)` ist ein separates Werkzeug und
erwartet **ein** Argument — das Objekt mit den Methodenimplementierungen,
die dynamisch sein können. Es gibt ein einfaches Stub-Objekt zurück, das dort injiziert wird,
wo eine Service-Instanz erwartet wird; beim Provider wird dadurch nichts
registriert.

Für Hooks gibt `createWrapper(client?, testConfig?)` einen
`renderHook`-Wrapper um denselben Provider zurück.

Ebenfalls exportiert werden: `createTestClient`, die Query-Hilfsfunktionen
`waitForQuery` / `createQueryKey`, die Assertion-Hilfsfunktionen
`expectLoading` / `expectSuccess` / `expectError` sowie die Timer-Hilfsprogramme
`advanceTimersAndFlush` / `nextTick`.

## Subpaths {#subpaths}

Das Paket stellt genau diese Einstiegspunkte bereit:

| Subpath | Inhalt |
| ------- | ------ |
| `@omnitron-dev/netron-react` | Root — Client, Provider, alle Hooks, Cache-Klassen (`QueryCapacityError`, `QueryLimits`), Multi-Backend, Context-Hooks |
| `@omnitron-dev/netron-react/hooks` | Die Hooks isoliert (`useQuery`, `useMutation`, …) |
| `@omnitron-dev/netron-react/cache` | `QueryCache`, `MutationCache`, `SubscriptionManager`, `QueryCapacityError`, `QueryLimits`, Schlüssel-Hilfsfunktionen |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`, `useAuth`, Guards (`AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`) |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools` (Platzhalter) + Logging-Hilfsfunktionen |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`, `createMockService`, Test-Hilfsfunktionen |

`NetronReactClient`, `MultiBackendProvider`, die Multi-Backend-Hooks
und `useService` befinden sich alle im **Root**-Einstiegspunkt — es gibt keinen
Subpath `/core`, `/service`, `/multi-backend` oder `/state`.

## Best Practices {#best-practices}

- **Bevorzugen Sie `useService` gegenüber rohem `useQuery`.** Typen fließen direkt aus
  dem Interface; Refactorings sind sicher.
- **Ein Client pro Backend.** Behandeln Sie Clients als langlebige Singletons —
  eine Neuerstellung beim Render zerstört Cache und Verbindung.
- **Mit dem breitesten sinnvollen Filter invalidieren.** Mutations, die
  mehrere Ansichten betreffen, sollten `invalidateQueries({ queryKey })`
  auf dem breitesten gemeinsamen Präfix aufrufen.
- **`select` zum Extrahieren von Teilbereichen verwenden.** Reduziert Re-Renders, wenn
  sich nur ein Teil von `data` ändert.
- **`keepPreviousData`** für Paging/Filterung einsetzen, damit die UI zwischen Schlüsseln
  nicht kurzzeitig leer aufblitzt.
- **Optimistic Updates** für schnelles Feedback; Rollback in
  `onError`; Invalidierung in `onSettled`.
- **`enabled: false`** für bedingte Queries — besser als ein
  vorzeitiges Return aus der Komponente (erhält Cache und Hook-Reihenfolge).

## Anti-Patterns {#anti-patterns}

- **Aufruf von `useQuery` in Schleifen/Bedingungen.** Regeln für React Hooks
  — verwenden Sie `useQueries` für eine dynamische Menge.
- **Speichern von Query-Ergebnissen im Komponenten-State.** Untergräbt die
  Cache-Nutzung; lesen Sie stattdessen direkt aus dem Cache.
- **Versuch, einen `useSuspenseQuery`-Hook zu verwenden.** Dieser existiert nicht —
  übergeben Sie `suspense: true` an `useQuery`.
- **Übergabe eines bloßen Schlüssel-Arrays an `invalidateQueries`.** Die Methode erwartet ein
  `QueryFilters`-Objekt: `{ queryKey: [...] }`.
- **Eigene Retry-Logik zusätzlich zum Provider-Retry.** Doppelte Wiederholungsversuche
  verstärken die Fehlerlast.
- **Einbinden von `<MultiBackendProvider>` pro Route.** Es handelt sich um State auf Anwendungsebene
  — binden Sie ihn einmalig am Root ein.
- **Polling statt `useSubscription`**, wenn der Server
  das Ereignis aussendet. Subscriptions sind ressourcenschonender und reaktionsschneller.

## Siehe auch {#see-also}

- [netron-browser](./browser.md) — der zugrunde liegende Transport
- [Caching](./caching.md) — Cache-Interna + Invalidierung
- [SSR](./ssr.md) — Server-Rendering + Hydration
- [Testing](./testing.md) — der Test-Provider + Mocks
- [Multi-Backend](./multi-backend.md) — Multi-Server-Routing
- [Prism](../prism/index.md) — UI-Komponenten, die mit diesen Hooks zusammenspielen
- [Frontend-Übersicht](../overview.md) — das Gesamtbild der drei Pakete
