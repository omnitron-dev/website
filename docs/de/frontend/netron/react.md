---
sidebar_position: 4
id: "de/frontend/netron/react"
slug: "/de/docs/frontend/netron/react"
title: "netron-react – React-Bindings"
description: "Produktionsreife React-Bindings für Netron RPC – typsichere Hooks, Multi-Backend-Unterstützung und Authentifizierung."
locale: "de"
canonicalId: "frontend/netron/react"
canonicalSha256: "99d164b8eb74e245"
---

# netron-react {#netron-react}

`@omnitron-dev/netron-react` ist der **optionale React-Layer** auf Basis von [netron-browser](./browser.md). Das Paket bietet Bindings für React 18+ und 19: typsichere Hooks für Queries, Mutationen, Subscriptions und Infinite Queries, einen Query- und Mutations-Cache, Multi-Backend-Unterstützung, ein Authentifizierungssystem mit Route Guards sowie ein Devtools-Grundgerüst.

> **Installieren Sie dieses Paket nur, wenn Ihr Frontend React verwendet.** Für Vue, Svelte, Solid, Angular, Lit oder Vanilla JS verwenden Sie [`netron-browser`](./browser.md) direkt und binden die Aufrufe in die Reaktivitäts-Primitive Ihres Frameworks ein.
>
> **Nicht zu verwechseln mit serverseitigem Netron** unter `@omnitron-dev/titan/netron` – dieses ist Bestandteil des Titan-Frameworks. Das vorliegende Paket spricht den Server über `netron-browser` an.

Erstellen Sie den Netron-Client in einer React-Server-Component-Anwendung innerhalb der Client-Komponente, die den Provider rendert. Die Einstiegspunkte für Root, Hooks, Authentifizierung und React-Tests bewahren die Client-Direktive im veröffentlichten Paket. Serverseitiger Code kann `@omnitron-dev/netron-react/cache` direkt importieren.

Verifiziert gegen `packages/netron-react/src/` (Funktionsparität der Datenschicht über alle drei Query-Hooks hinweg; keine externe Data-Fetching-Abhängigkeit).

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

`new NetronReactClient(config)` und die Factory-Funktion `createNetronClient(config)` liefern denselben React-Client zurück. Verwenden Sie `'websocket'` für einen Endpoint mit einem Netron-WebSocket-Listener. Der ausschließlich in React verfügbare Standardwert `'auto'` initialisiert HTTP auf dem Server. Im Browser muss zunächst der WebSocket-Handshake abgeschlossen werden, bevor HTTP initialisiert wird. Siehe [Transport-Auswahl](./transports.md#react-transport-selection).

> Die Namen der Konfigurationsfelder sind exakt einzuhalten: Es heißt `cacheTime` (nicht `gcTime`), und `retry` akzeptiert entweder eine einfache Zahl **oder** ein `RetryConfig`-Objekt (`{ attempts, initialDelay?, maxDelay?, backoff?, retryCondition? }`) – ein Feld `maxAttempts` existiert nicht. `defaults` ist ein flaches Objekt, kein `{ queryOptions: … }`.

## Hooks im Überblick {#hooks-at-a-glance}

| Hook | Form | Zweck |
| ---- | ---- | ----- |
| `useQuery` | eigenständig oder Proxy | Gecachter Datenabruf über eine Service-Methode |
| `useMutation` | eigenständig oder Proxy | Verändernder Aufruf mit Invalidierung und optimistischen Updates |
| `useInfiniteQuery` | eigenständig | Paginierte bzw. Cursor-basierte Queries |
| `useQueries` | eigenständig | Parallele Queries – mehrere gleichzeitig, optionales `combine` |
| `useSubscription` | eigenständig | Live-Event-Subscription synchronisiert mit dem React-State |
| `useService` | — | Typsicherer Service-Proxy mit `.call` / `.useQuery` / `.useMutation` pro Methode |
| `createServiceHook` | — | `useService` gecurried mit einem Servicenamen |

Zusätzliche Kontext-Hooks:

| Hook | Zweck |
| ---- | ----- |
| `useNetronClient` / `useNetronClientSafe` | Zugriff auf den zugrunde liegenden Client aus dem Kontext |
| `useNetronConnection` | Reaktiver Verbindungsstatus |
| `useDefaults` | Auslesen der Provider-Standardwerte |
| `useHydration` | Status der SSR-Hydration |

> **Proxy vs. eigenständig.** Der `useService`-Proxy stellt pro Methode `.call`, `.useQuery` und `.useMutation` bereit. `useInfiniteQuery`, `useQueries` und `useSubscription` sind **eigenständige Hooks** – sie stehen nicht als Methoden auf dem Proxy zur Verfügung. Rufen Sie diese direkt auf und erstellen Sie `queryKey` / `queryFn` (oder `event`) selbst.

## `useQuery` – das Arbeitspferd {#usequery--the-workhorse}

Über den typsicheren Proxy (empfohlen – übergeben Sie ein positionales Argument-Array; die Optionen lassen `queryKey`/`queryFn` weg, da der Proxy diese bereitstellt):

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

Eigenständige Form – geben Sie `queryKey` und `queryFn` selbst an:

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
  refetchOnWindowFocus: true,
  refetchOnReconnect:   true,
  refetchInterval:      60_000,          // number | false
  retry:                3,               // number | boolean | RetryConfig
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

### Cache-Schlüssel {#cache-key}

In der Proxy-Form lautet der Schlüssel `[service, method, ...args]`. Zwei Komponenten, die dieselbe Query aufrufen, teilen sich die Daten; eine einzige Invalidierung aktualisiert beide. In der eigenständigen Form geben Sie den `queryKey` direkt an.

### `keepPreviousData` {#keeppreviousdata}

Wenn sich der `queryKey` ändert (Paginierung, Filterung, Wechsel der Auswahl), bleiben die Daten des vorherigen Schlüssels sichtbar, während der neue Schlüssel geladen wird, statt in den Ladezustand zu wechseln. Der übernommene Render-Zustand wird mit `isPreviousData: true` markiert:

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

`isPreviousData` springt wieder auf `false`, sobald der neue Schlüssel aufgelöst wurde. Dies wird von `useQuery`, `useInfiniteQuery` sowie pro Query in `useQueries` unterstützt. Deaktivieren Sie `keepPreviousData`, wenn Konto- oder Berechtigungsgrenzen überschritten werden, damit während des Ladens einer nicht autorisierten Ansicht kein Snapshot eines vorherigen Principals angezeigt wird (siehe [Caching – Konto- und Berechtigungsgrenzen](./caching.md#account-and-permission-boundaries)).

## `useMutation` – für Schreibvorgänge {#usemutation--for-writes}

Über den Proxy (`mutationFn` wird automatisch bereitgestellt; das Argument von `mutate` entspricht dem Argument der Methode):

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
| `mutate(variables)` | Fire-and-Forget-Mutation |
| `mutateAsync(variables)` | Gibt ein `Promise` mit dem Ergebnis zurück |
| `isLoading` | Läuft derzeit (**nicht** `isPending`) |
| `isIdle` / `isSuccess` / `isError` | Status-Flags |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | Ergebnis, Fehler, zuletzt verwendete Variablen |
| `context` | Rückgabewert von `onMutate` |
| `reset()` | Setzt den Status zurück auf `idle` |

Optionen: `mutationFn` (nur eigenständig), `mutationKey`, `onMutate`, `onSuccess(data, variables, context)`, `onError(error, variables, context)`, `onSettled(data, error, variables, context)`, `retry`, `retryDelay` und `invalidateQueries: QueryKey[]` (wird bei Erfolg invalidiert).

### Optimistische Updates {#optimistic-updates}

Der Zugriff auf den Cache für direkte Lese-/Schreiboperationen (`get` / `set`) erfolgt über `client.getQueryCache()`, und der Client selbst stellt die `*Queries`-Hilfsmethoden (`cancelQueries`, `invalidateQueries`) bereit:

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

`useSubscription` ist ein **eigenständiger, ereignisbasierter** Hook (er ist keine Methode auf dem Service-Proxy). Abonnieren Sie damit ein benanntes Server-Event, das über WebSocket übertragen wird:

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

`SubscriptionResult`: `data` (aktuellstes Element), `history` (empfangene Elemente, auf 100 begrenzt), `isConnected`, `isSubscribed`, `error`, `unsubscribe()`, `resubscribe()`, `clearHistory()`. Optionen: `event` (erforderlich), `filter`, `transform`, `buffer` (`{ size, timeout, strategy }`), `enabled`, `onData`, `onError`, `onConnect`, `onDisconnect`. Der React-Subscription-Manager registriert Events nach einer Wiederverbindung des WebSockets erneut. Stellen Sie verpasste Events über den Cursor des Services oder einen frischen Snapshot wieder her.

## `useInfiniteQuery` – Paginierung {#useinfinitequery--pagination}

Eigenständiger Hook. Übergeben Sie `queryKey`, eine `queryFn`, die den typisierten `pageParam` erhält, `getNextPageParam` sowie `initialPageParam`:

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

`InfiniteQueryResult`: `data` (`{ pages, pageParams }`), `fetchNextPage()` / `fetchPreviousPage()`, `hasNextPage` / `hasPreviousPage`, `isFetching` / `isFetchingNextPage` / `isFetchingPreviousPage`, `status`, `isLoading` / `isError` / `isSuccess`, `isPreviousData`, `refetch()`. Zu den Optionen zählen außerdem `getPreviousPageParam`, `staleTime`, `cacheTime`, `enabled`, `retry`, `onSuccess(data)` / `onError` sowie `suspense`, `useErrorBoundary` und `keepPreviousData` (mit derselben Semantik wie bei `useQuery`).

> Die Infinite-Query-Typen (`InfiniteQueryOptions`, `InfiniteQueryResult`, `InfiniteData`, `InfiniteQueryFunctionContext`) werden vom Paket-Root exportiert.

## `useQueries` – parallele Lesezugriffe {#usequeries--parallel-reads}

Eigenständiger Hook. Jeder Eintrag ist eine **vollständige Query-Konfiguration** (`queryKey` + `queryFn` sowie beliebige Pro-Query-Optionen) – keine `{ service, method, args }`-Struktur. Ein optionales `combine` fasst die Ergebnisse zu einem benutzerdefinierten Wert zusammen:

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

Jeder Eintrag ist ein `QueryObserverResult<T>` (dieselbe Struktur wie `QueryResult`, einschließlich `isPreviousData`); alle Queries werden parallel ausgeführt. `suspense`, `useErrorBoundary` und `keepPreviousData` werden **pro Query** berücksichtigt.

## Suspense und Error Boundaries {#suspense--error-boundaries}

Es gibt **keinen** `useSuspenseQuery`-Hook. Suspense ist eine **Option** der bestehenden Hooks – `suspense: true` sorgt dafür, dass der Hook den laufenden Fetch wirft, sodass die nächstgelegene `<Suspense>`-Boundary ihren Fallback anzeigt, bis die Daten aufgelöst sind:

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

`useErrorBoundary` wirft einen Query-Fehler an die nächstgelegene React-Error-Boundary weiter, statt ihn in `error` zurückzugeben. Die Option akzeptiert einen Boolean oder ein Prädikat `(error) => boolean` für eine selektive Eskalation:

```tsx
useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => err.status >= 500,   // escalate only server errors
});
```

Sowohl `suspense` als auch `useErrorBoundary` werden von `useQuery`, `useInfiniteQuery` sowie pro Query in `useQueries` unterstützt. (Wenn `suspense` aktiviert ist, eskalieren Query-Fehler automatisch an die Error Boundary.)

## `useService` – typsicherer Proxy {#useservice--typed-proxy}

Der empfohlene Einstiegspunkt. Gibt einen Proxy zurück, bei dem jede Methode `.call`, `.useQuery` und `.useMutation` bereitstellt:

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

Die Typen fließen direkt aus dem importierten Interface – keine Schema-Synchronisierung, keine Code-Generierung, keine Abweichung der Datenstrukturen. (`useInfiniteQuery`, `useQueries` und `useSubscription` sind eigenständig – siehe die entsprechenden Abschnitte.)

### Benutzerdefinierter Service-Hook {#custom-service-hook}

```tsx
import { createServiceHook } from '@omnitron-dev/netron-react';

export const useUsers = createServiceHook<UserService>('users');

function Component() {
  const users = useUsers();
  const { data } = users.getUser.useQuery([id]);
}
```

`createServiceHook(name, defaultOptions?)` ist `useService` gecurried mit einem Servicenamen – praktisch, wenn viele Komponenten auf denselben Service zugreifen.

## Authentifizierung {#authentication}

`@omnitron-dev/netron-react/auth` stellt einen Auth-Kontext sowie Route Guards bereit. Konfigurieren Sie den Provider mit einem `config`-Block und einem `onLogin`-Handler, der die eigentliche Anmeldung durchführt (z. B. durch Ausführen Ihres Netron-Auth-Core-Tasks) und ein `AuthResult` zurückgibt:

```tsx
import { AuthProvider, AuthGuard, GuestGuard, useAuth }
  from '@omnitron-dev/netron-react/auth';

function App() {
  return (
    <NetronProvider client={client}>
      <AuthProvider
        config={{
          refreshEndpoint: 'OmnitronAuth.refreshSession',
          logoutEndpoint:  'OmnitronAuth.signOut',
          storage:         'local',           // 'local' | 'session' | 'memory'
          autoRefresh:     true,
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

`useAuth()` liefert `{ isAuthenticated, user, login, logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole, hasAllRoles }`. (`useUser`, `useIsAuthenticated` und `useAuthRequired` sind Komfort-Selektoren.)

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

Exportierte Guards: `AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`.

## Multi-Backend-Unterstützung {#multi-backend-support}

Wenn die Anwendung mit mehreren Netron-Servern kommuniziert – z. B. einem für Identity, einem für Media und einem für Analytics – verwenden Sie `createMultiBackendClient` (aus **netron-browser**) zusammen mit `MultiBackendProvider`:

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

`MultiBackendClientOptions` akzeptiert außerdem `defaultBackend` und einen `shared`-Block (Timeout / Header / Auth für alle Backends); `routing` unterstützt `patterns` sowie explizite `services`-Maps.

### Backend-spezifische Hooks {#backend-aware-hooks}

| Hook | Zweck |
| ---- | ----- |
| `useBackend(name)` | Den typsicheren Backend-Client anhand seines Namens abrufen |
| `useBackendConnectionState(name)` | Verbindungsstatus pro Backend |
| `useBackendService(backend, service)` | Typsicherer Service eines bestimmten Backends |
| `useBackendQuery(backend, query)` | Query gegen ein bestimmtes Backend |
| `useBackendMutation(backend, mutation)` | Mutation gegen ein bestimmtes Backend |
| `useAllBackendsConnected()` | `true`, genau dann wenn alle Backends verbunden sind |
| `useAnyBackendConnected()` | `true`, genau dann wenn mindestens ein Backend verbunden ist |

### Backend-spezifische Komponenten {#backend-aware-components}

Ein funktionierendes Beispiel mit einem einzelnen benannten Backend, einer Gruppe erforderlicher Backends und einem Failover-Paar finden Sie unter [verbindungsabhängiges Rendering](./multi-backend.md#connection-aware-rendering).

## Verbindungsabhängiges Rendering (einzelnes Backend) {#connection-aware-rendering-single-backend}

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

Der **Client** stellt die übergreifenden Cache-Operationen bereit; der
`QueryCache` (über `client.getQueryCache()`) ermöglicht Lese- und
Schreibzugriffe pro Key.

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
| `invalidateQueries(filters?)` | Passende Queries als veraltet (stale) markieren; abonnierte Komponenten laden neu |
| `removeQueries(filters?)` | Passende Queries aus dem Cache entfernen |
| `cancelQueries(filters?)` | Laufende passende Queries abbrechen |
| `prefetchQuery(queryKey, fetcher, { staleTime? })` | Den Cache ohne Rendering vorwärmen (dedupliziert gegen laufende Anfragen) |
| `clear()` | Alles verwerfen |
| `getQueryCache()` / `getMutationCache()` | Die zugrunde liegenden Caches |
| `getQueryState(queryKey)` | Den vollständigen Zustand einer Query auslesen |
| `dehydrate()` / `hydrate(state)` | SSR (siehe unten) |

`QueryCache`-Methoden (für direkte Lese-/Schreibzugriffe in `onMutate`):

| Methode | Wirkung |
| ------- | ------- |
| `get(queryKey)` | Zwischengespeicherte Daten ohne Abonnement auslesen |
| `set(queryKey, data, staleTime?)` | In den Cache schreiben |
| `invalidate(queryKey)` | Einen Key als veraltet markieren |
| `remove(queryKey)` | Einen Key entfernen |
| `findAll(filters?)` | Passende Queries auflisten |
| `cancelAll(filters?)` | Passende laufende Queries abbrechen |
| `subscribe(queryKey, observer, cacheTime?)` | Low-Level-Änderungsabonnement |

Filter werden als `QueryFilters`-Objekt übergeben — `{ queryKey?, exact?,
status?, stale?, fetching?, predicate? }` — **nicht** als bloßes
Key-Array. Partielles Key-Matching ist der Standard:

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

Setzen Sie `ssr: { enabled: true, dehydrateTimeout? }` in der
Client-Konfiguration für den SSR-Modus. `useHydration()` stellt das
Hydration-Flag für Komponenten bereit, die beim ersten Render einen
Hydration-Mismatch vermeiden müssen.

## State-Management {#state-management}

`netron-react` liefert **keine** Allzweck-State-Bibliothek mit.
(Ein früheres, nicht exportiertes `state/`-Atom-Modul wurde entfernt — es
gibt keinen Subpath `@omnitron-dev/netron-react/state`.) Nutzen Sie für
lokalen UI-State die React-eigenen Primitive; für Stores auf Anwendungsebene
sollten Sie `createPrismStore` / `createPersistedStore` von Prism aus
`@omnitron-dev/prism/state` (versionsbewusste Persistenz) bevorzugen.
Server-State gehört in den Query-Cache, nicht in einen separaten Store.

## Devtools {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **Vorbereitet, rendert noch nicht.** `NetronDevtools` ist derzeit ein
> Platzhalter, der `null` rendert (die vollständige Implementierung des
> Panels steht noch aus). Der Subpath `/devtools` exportiert außerdem die
> Logging-Hilfsfunktionen (`setLogger`, `getLogger`, `setLogLevel`, `log`)
> sowie den Typ `DevToolsConfig`. Verlassen Sie sich vorerst noch nicht auf
> ein visuelles Devtools-Panel.

## Testing {#testing}

`@omnitron-dev/netron-react/test` liefert einen In-Memory-Test-Provider
samt Mock-Hilfsfunktionen (ohne echtes WebSocket / fetch):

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

`TestNetronProvider` akzeptiert `testConfig` (woraus er einen Client
erstellt) oder einen `client`, den Sie selbst mit `createTestClient`
erzeugt haben — eine Prop `services` gibt es nicht. Mocks werden anhand
des `service.method`-Paares zugeordnet und antworten mit einer
**statischen** `response` oder einem geworfenen `error`; `delay` gilt pro
Mock, `defaultDelay` dient als Fallback. Eine Funktionsform pro Aufruf
existiert nicht; ein Mock, dessen Antwort von den Argumenten abhängen
muss, gehört daher eher in einen manuell erstellten Client als hierher.

`createMockService<T>(implementations)` ist ein separates Hilfsmittel und
nimmt **ein** Argument entgegen — das Objekt mit Methodenimplementierungen,
die auch dynamisch sein können. Es gibt ein einfaches Stub-Objekt zurück,
das dort injiziert wird, wo eine Service-Instanz erwartet wird; beim
Provider wird dadurch nichts registriert.

Für Hooks gibt `createWrapper(client?, testConfig?)` einen
`renderHook`-Wrapper um denselben Provider zurück.

Ebenfalls exportiert werden: `createTestClient`, die Query-Hilfsfunktionen
`waitForQuery` / `createQueryKey`, die Assertion-Hilfsfunktionen
`expectLoading` / `expectSuccess` / `expectError` sowie die
Timer-Utilities `advanceTimersAndFlush` / `nextTick`.

## Subpaths {#subpaths}

Das Paket stellt genau diese Einstiegspunkte bereit:

| Subpath | Inhalt |
| ------- | ------ |
| `@omnitron-dev/netron-react` | Root — Client, Provider, alle Hooks, Cache-Klassen, Multi-Backend, Context-Hooks |
| `@omnitron-dev/netron-react/hooks` | Die Hooks isoliert (`useQuery`, `useMutation`, …) |
| `@omnitron-dev/netron-react/cache` | `QueryCache`, `MutationCache`, `SubscriptionManager`, Key-Utilities |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`, `useAuth`, Guards (`AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`) |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools` (Platzhalter) + Logging-Hilfsfunktionen |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`, `createMockService`, Test-Utilities |

`NetronReactClient`, `MultiBackendProvider`, die Multi-Backend-Hooks und
`useService` liegen alle auf dem **Root**-Einstiegspunkt — es gibt keinen
Subpath `/core`, `/service`, `/multi-backend` oder `/state`.

## Best Practices {#best-practices}

- **`useService` gegenüber rohem `useQuery` bevorzugen.** Typen fließen
  direkt aus dem Interface; Refactorings bleiben sicher.
- **Ein Client pro Backend.** Behandeln Sie Clients als langlebige
  Singletons — eine Neuerzeugung beim Rendern zerstört Cache und
  Verbindung.
- **Mit dem breitesten sinnvollen Filter invalidieren.** Mutationen, die
  mehrere Ansichten betreffen, sollten `invalidateQueries({ queryKey })`
  auf dem breitesten gemeinsamen Präfix aufrufen.
- **`select` zum Extrahieren von Teilbereichen verwenden.** Reduziert
  Re-Renders, wenn sich nur ein Teil von `data` ändert.
- **`keepPreviousData`** für Paging/Filterung einsetzen, damit die UI
  zwischen Keys nicht kurzzeitig leer aufblitzt.
- **Optimistic Updates** für schnelles Feedback nutzen; in `onError`
  zurückrollen; in `onSettled` invalidieren.
- **`enabled: false`** für bedingte Queries verwenden — besser als ein
  vorzeitiges `return` aus der Komponente (erhält Cache und
  Hook-Reihenfolge).

## Anti-Patterns {#anti-patterns}

- **`useQuery` innerhalb von Schleifen oder Bedingungen aufrufen.**
  Verletzt die React-Hooks-Regeln — verwenden Sie `useQueries` für eine
  dynamische Menge.
- **Query-Ergebnisse im Komponenten-State speichern.** Unterläuft die
  gemeinsame Cache-Nutzung; lesen Sie stattdessen direkt aus dem Cache.
- **Nach einem `useSuspenseQuery`-Hook greifen.** Dieser existiert nicht —
  übergeben Sie stattdessen `suspense: true` an `useQuery`.
- **Ein reines Key-Array an `invalidateQueries` übergeben.** Die Methode
  erwartet ein `QueryFilters`-Objekt: `{ queryKey: [...] }`.
- **Eigenes Retry zusätzlich zum Provider-Retry.** Doppelte
  Wiederholungsversuche verstärken die Fehlerlast.
- **`<MultiBackendProvider>` pro Route einbinden.** Dabei handelt es sich
  um anwendungsweiten State — binden Sie ihn einmalig am Root ein.
- **Polling statt `useSubscription`**, wenn der Server das Event aussendet.
  Subscriptions sind ressourcenschonender und reaktionsschneller.

## Siehe auch {#see-also}

- [netron-browser](./browser.md) — der zugrunde liegende Transport
- [Caching](./caching.md) — Cache-Interna + Invalidierung
- [SSR](./ssr.md) — Server-Rendering + Hydration
- [Testing](./testing.md) — der Test-Provider + Mocks
- [Multi-Backend](./multi-backend.md) — Multi-Server-Routing
- [Prism](../prism/index.md) — UI-Komponenten, die mit diesen Hooks zusammenspielen
- [Frontend-Übersicht](../overview.md) — das Zusammenspiel der drei Pakete
