---
sidebar_position: 4
id: "it/frontend/netron/react"
slug: "/it/docs/frontend/netron/react"
title: "Integrazione React per Netron (netron-react)"
description: "Binding React di livello produttivo per Netron RPC: hook type-safe, supporto multi-backend e autenticazione."
locale: "it"
canonicalId: "frontend/netron/react"
canonicalSha256: "03f0acc9acf86184"
---

# netron-react {#netron-react}

`@omnitron-dev/netron-react` è il **livello React opzionale** costruito sopra
[netron-browser](./browser.md). Fornisce i binding per React 18+ e 19:
hook type-safe per query, mutation, subscription e infinite query; una cache
per query e mutation; supporto multi-backend; un sistema di autenticazione
con guard per le rotte; e la predisposizione per i devtools.

> **Da installare solo se il frontend utilizza React.** Per Vue, Svelte,
> Solid, Angular, Lit o vanilla JS, usa direttamente
> [`netron-browser`](./browser.md) incapsulando le chiamate nelle
> primitive di reattività del tuo framework.
>
> **Da non confondere con il modulo Netron lato server** in
> `@omnitron-dev/titan/netron`, che fa parte del framework Titan.
> Questo pacchetto comunica con il server tramite `netron-browser`.

In un'applicazione React Server Components, crea il client Netron all'interno
del client component che renderizza il provider. Gli entry point principali, degli
hook, dell'autenticazione e dei test React preservano la direttiva client nel
pacchetto pubblicato. Il codice lato server può importare direttamente
`@omnitron-dev/netron-react/cache`, mentre i consumer CommonJS risolvono gli
stessi export di `@omnitron-dev/netron-protocol` (`TitanError`, `ErrorCode`,
`isRetryableError`) dei consumer ESM.

Verificato rispetto a `packages/netron-react/src/` (livello dati allineato
tra tutti e tre gli hook di query; nessuna dipendenza esterna per il
data fetching).

```bash
pnpm add @omnitron-dev/netron-react @omnitron-dev/netron-browser
```

`netron-browser` è una peer dependency: installa entrambi i pacchetti.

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

`new NetronReactClient(config)` e la factory `createNetronClient(config)`
restituiscono lo stesso client React. Usa `'websocket'` per un endpoint dotato
di un listener WebSocket Netron. Il valore predefinito `'auto'`, specifico per
React, inizializza HTTP sul server. Nel browser deve invece completare
l'handshake WebSocket prima di inizializzare HTTP. Consulta [selezione del trasporto](./transports.md#react-transport-selection).

> I nomi dei campi di configurazione sono esatti: si usa `cacheTime` (non `gcTime`),
> e `retry` accetta un semplice numero **oppure** un oggetto `RetryConfig`
> (`{ attempts, initialDelay?, maxDelay?, backoff?, retryCondition? }`) —
> non esiste `maxAttempts`. `defaults` è un oggetto piatto, non `{ queryOptions: … }`.

## Panoramica degli hook {#hooks-at-a-glance}

| Hook | Forma | Scopo |
| ---- | ----- | ----- |
| `useQuery` | standalone o proxy | Recupero dati con cache da un metodo di servizio |
| `useMutation` | standalone o proxy | Chiamata di scrittura con invalidazione e aggiornamenti ottimistici |
| `useInfiniteQuery` | standalone | Query paginate o basate su cursore |
| `useQueries` | standalone | Query parallele — più query insieme, con `combine` opzionale |
| `useSubscription` | standalone | Sottoscrizione a eventi in tempo reale sincronizzata con lo stato React |
| `useService` | — | Proxy tipizzato del servizio con `.call` / `.useQuery` / `.useMutation` per metodo |
| `createServiceHook` | — | `useService` pre-associato (curried) a un nome di servizio |

Inoltre, gli hook di contesto:

| Hook | Scopo |
| ---- | ----- |
| `useNetronClient` / `useNetronClientSafe` | Accesso al client grezzo dal contesto |
| `useNetronConnection` | Stato reattivo della connessione |
| `useDefaults` | Lettura dei valori predefiniti a livello di provider |
| `useHydration` | Stato dell'idratazione SSR |

> **Proxy vs. standalone.** Il proxy `useService` espone
> `.call`, `.useQuery` e `.useMutation` per ciascun metodo.
> `useInfiniteQuery`, `useQueries` e `useSubscription` sono
> **hook standalone**: non sono metodi sul proxy. Chiamali
> direttamente e costruisci manualmente `queryKey` / `queryFn` (oppure `event`).

## `useQuery` — il pilastro principale {#usequery--the-workhorse}

Tramite il proxy tipizzato (consigliato: passa un array posizionale di argomenti;
le opzioni omettono `queryKey`/`queryFn` perché vengono forniti dal proxy):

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

Forma standalone — fornisci manualmente `queryKey` e `queryFn`:

```tsx
import { useQuery, useNetronClient } from '@omnitron-dev/netron-react';

const client = useNetronClient();
const { data } = useQuery<User>({
  queryKey: ['users', 'getUser', userId],
  queryFn: ({ signal }) => client.invoke('users', 'getUser', [userId], { signal }),
});
```

Valore restituito (`QueryResult<T>`):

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

### Opzioni della query {#query-options}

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

`RetryConfig` (quando `retry` è un oggetto):

```typescript
interface RetryConfig {
  attempts:        number;
  initialDelay?:   number;
  maxDelay?:       number;
  backoff?:        'exponential' | 'linear' | 'constant';
  retryCondition?: (error: Error, attempt: number) => boolean;
}
```

I tentativi di ripetizione sono impostati per default a 3 e hanno un limite
massimo rigido di `MAX_RETRIES = 10`. I tentativi si interrompono immediatamente
in caso di errori non ripetibili (`retryable === false`, incluso
`QueryCapacityError`), errori di interruzione/cancellazione, fallimenti di
autenticazione o codici di stato HTTP non ripetibili (diversi da
`ErrorCode.TOO_EARLY` e dai codici ripetibili). Quando un server restituisce una
finestra di attesa (`retryAfterMs` o `details.retryAfter`), il ritardo tra i
tentativi rispetta il valore maggiore tra il backoff e la finestra del server,
rifiutando immediatamente se l'attesa richiesta supera `maxDelay` o il limite
del timer (`2_147_483_647` ms). Il polling a intervalli salta le chiavi già in
fase di recupero e si mette in pausa nelle schede nascoste, a meno che non sia
impostato `refetchIntervalInBackground: true`.

### Chiave di cache {#cache-key}

Nella forma proxy la chiave è `[service, method, ...args]`. Due componenti che
richiamano la stessa query condividono i dati; una singola invalidazione
aggiorna entrambi. Nella forma standalone fornisci direttamente la `queryKey`.

### `keepPreviousData` {#keeppreviousdata}

Quando la `queryKey` cambia (paginazione, filtraggio, cambio di selezione),
continua a mostrare i dati della chiave precedente mentre la nuova viene
caricata, invece di azzerare la vista sullo stato di caricamento. Il render
mantenuto è contrassegnato con `isPreviousData: true`:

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

`isPreviousData` torna a `false` non appena la nuova chiave viene risolta.
È supportato in `useQuery`, `useInfiniteQuery` e per singola query in
`useQueries`. Disattiva `keepPreviousData` quando attraversi confini di account
o di permessi, per evitare di mostrare lo snapshot di un principal precedente
durante il caricamento di una vista non autorizzata (vedi
[Caching — confini di account e permessi](./caching.md#account-and-permission-boundaries)).

## `useMutation` — per le operazioni di scrittura {#usemutation--for-writes}

Tramite il proxy (`mutationFn` viene fornita automaticamente;
l'argomento di `mutate` corrisponde all'argomento del metodo):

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

Campi di `MutationResult`:

| Campo | Scopo |
| ----- | ----- |
| `mutate(variables)` | Mutation fire-and-forget |
| `mutateAsync(variables)` | Restituisce una `Promise` del risultato |
| `isLoading` | Attualmente in esecuzione (**non** `isPending`) |
| `isIdle` / `isSuccess` / `isError` | Flag di stato |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | Risultato, errore, ultime variabili passate |
| `context` | Valore restituito da `onMutate` |
| `reset()` | Ripristina lo stato a idle |

Opzioni: `mutationFn` (solo standalone), `mutationKey`, `onMutate`,
`onSuccess(data, variables, context)`, `onError(error, variables,
context)`, `onSettled(data, error, variables, context)`, `retry`,
`retryDelay` e `invalidateQueries: QueryKey[]` (invalidate in caso di
successo).

### Aggiornamenti ottimistici {#optimistic-updates}

La cache è accessibile tramite `client.getQueryCache()` per letture e scritture
dirette (`get` / `set`), mentre il client stesso espone gli helper `*Queries`
(`cancelQueries`, `invalidateQueries`):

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

## `useSubscription` — dati in tempo reale {#usesubscription--live-data}

`useSubscription` è un hook **standalone basato su eventi** (non è un metodo
sul proxy del servizio). Permette di sottoscriversi a un evento server con nome
trasmesso via WebSocket:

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

`SubscriptionResult`: `data` (ultimo elemento), `history` (elementi ricevuti,
fino a un massimo di 100), `isConnected`, `isSubscribed`, `error`,
`unsubscribe()`, `resubscribe()`, `clearHistory()`. Opzioni:
`event` (obbligatorio), `filter`, `transform`, `buffer` (`{ size,
timeout, strategy }`), `enabled`, `onData`, `onError`, `onConnect`,
`onDisconnect`. Il manager delle sottoscrizioni di React registra nuovamente gli
eventi dopo la riconnessione del WebSocket. Recupera eventuali eventi persi dal
cursore del servizio oppure tramite uno snapshot aggiornato.

## `useInfiniteQuery` — paginazione {#useinfinitequery--pagination}

Hook standalone. Fornisci `queryKey`, una `queryFn` che riceve il `pageParam`
tipizzato, `getNextPageParam` e `initialPageParam`:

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
`fetchNextPage()` / `fetchPreviousPage()`, `hasNextPage` /
`hasPreviousPage`, `isFetching` / `isFetchingNextPage` /
`isFetchingPreviousPage`, `status`, `isLoading` / `isError` /
`isSuccess`, `isPreviousData`, `refetch()`. Le opzioni accettano inoltre
`getPreviousPageParam`, `staleTime`, `cacheTime`, `enabled`,
`retry`, `onSuccess(data)` / `onError`, oltre a `suspense`,
`useErrorBoundary` e `keepPreviousData` (con la stessa semantica di
`useQuery`).

> I tipi delle infinite query (`InfiniteQueryOptions`,
> `InfiniteQueryResult`, `InfiniteData`,
> `InfiniteQueryFunctionContext`) sono esportati dalla root del
> pacchetto.

## `useQueries` — letture parallele {#usequeries--parallel-reads}

Hook standalone. Ogni voce è una **configurazione completa di query** (`queryKey`
+ `queryFn`, più eventuali opzioni specifiche per la singola query), non una
struttura `{ service, method, args }`. Una funzione `combine` opzionale riduce
i risultati in un valore personalizzato:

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

Con `combine`:

```tsx
const { users, posts } = useQueries({
  queries: [
    { queryKey: ['users', 'list'], queryFn: () => client.invoke('users', 'list', []) },
    { queryKey: ['posts', 'list'], queryFn: () => client.invoke('posts', 'list', []) },
  ],
  combine: ([u, p]) => ({ users: u.data ?? [], posts: p.data ?? [] }),
});
```

Ogni voce è un `QueryObserverResult<T>` (con la stessa struttura di
`QueryResult`, incluso `isPreviousData`); tutte le query vengono avviate in
parallelo. `suspense`, `useErrorBoundary` e `keepPreviousData` sono rispettati
**per singola query**.

## Suspense ed error boundary {#suspense--error-boundaries}

Non esiste alcun hook `useSuspenseQuery`. Suspense è un'**opzione**
sugli hook esistenti: `suspense: true` fa sì che l'hook lanci la fetch in corso
in modo che il boundary `<Suspense>` più vicino mostri il proprio fallback fino
alla risoluzione dei dati:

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

`useErrorBoundary` rilancia l'errore di una query verso l'error boundary React
più vicino invece di restituirlo in `error`. Accetta un booleano oppure un
predicato `(error) => boolean` per una gestione selettiva:

```tsx
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => (errorStatus(err) ?? err.httpStatus ?? 0) >= 500, // escalate only server errors
});
```

Sia `suspense` sia `useErrorBoundary` sono supportati in `useQuery`,
`useInfiniteQuery` e per singola query in `useQueries`. (Quando `suspense` è
attivo, gli errori delle query vengono propagati automaticamente all'error
boundary.)

## `useService` — proxy tipizzato {#useservice--typed-proxy}

Il punto di ingresso consigliato. Restituisce un proxy in cui ogni metodo
espone `.call`, `.useQuery` e `.useMutation`:

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

I tipi derivano direttamente dall'interfaccia importata: nessuna sincronizzazione
di schemi, nessun codegen, nessun disallineamento delle strutture dati.
(`useInfiniteQuery`, `useQueries` e `useSubscription` sono hook standalone:
consulta le relative sezioni.)

### Hook di servizio personalizzato {#custom-service-hook}

```tsx
import { createServiceHook } from '@omnitron-dev/netron-react';

export const useUsers = createServiceHook<UserService>('users');

function Component() {
  const users = useUsers();
  const { data } = users.getUser.useQuery([id]);
}
```

`createServiceHook(name, defaultOptions?)` è la versione curried di `useService`
con un nome di servizio preimpostato — utile quando molti componenti interrogano
lo stesso servizio.

## Autenticazione {#authentication}

`@omnitron-dev/netron-react/auth` fornisce un contesto di autenticazione e dei
route guard. Configura il provider con un blocco `config` e un handler `onLogin`
che esegue il login effettivo (ad esempio avviando il core-task di
autenticazione Netron) e restituisce un `AuthResult`:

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

`useAuth()` restituisce `{ isAuthenticated, user, login, logout,
refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole,
hasAllRoles }`. (`useUser`, `useIsAuthenticated` e `useAuthRequired` sono
selettori di comodo.) `AuthProvider` ascolta gli eventi `cross-tab-sync`
provenienti da `AuthenticationClient` ed estrae `user.roles` e
`user.permissions` direttamente da `AuthContext.roles` / `permissions`.

### Route guard {#guards}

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

Guard esportati: `AuthGuard`, `GuestGuard`, `RoleGuard`,
`PermissionGuard`, `Show`, `Hide`.

## Supporto multi-backend {#multi-backend-support}

Quando l'applicazione comunica con più server Netron — ad esempio uno per
l'identità, uno per i media e uno per le analytics — utilizza
`createMultiBackendClient` (da **netron-browser**) insieme a
`MultiBackendProvider`:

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

`MultiBackendClientOptions` accetta anche `defaultBackend` e un blocco
`shared` (timeout, header e autenticazione applicati a tutti i backend);
`routing` supporta `patterns` e mappe `services` esplicite.

### Hook consapevoli del backend {#backend-aware-hooks}

| Hook | Scopo |
| ---- | ----- |
| `useBackend(name)` | Ottiene il client tipizzato del backend per nome |
| `useBackendConnectionState(name)` | Stato della connessione per singolo backend |
| `useBackendService(backend, service)` | Servizio tipizzato da uno specifico backend |
| `useBackendQuery(backend, query)` | Query verso uno specifico backend |
| `useBackendMutation(backend, mutation)` | Mutation verso uno specifico backend |
| `useAllBackendsConnected()` | Vero se e solo se tutti i backend sono connessi |
| `useAnyBackendConnected()` | Vero se almeno un backend è connesso |

### Componenti consapevoli del backend {#backend-aware-components}

Consulta [rendering consapevole della connessione](./multi-backend.md#connection-aware-rendering) per un esempio funzionante con un singolo backend nominato, un gruppo di backend richiesti e una coppia in failover.

## Rendering basato sulla connessione (singolo backend) {#connection-aware-rendering-single-backend}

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

## Gestione della cache {#cache-management}

Il **client** espone le operazioni sulla cache ad alto livello;
`QueryCache` (tramite `client.getQueryCache()`) espone letture e
scritture per singola chiave.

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

Metodi del client:

| Metodo | Effetto |
| ------ | ------- |
| `invalidateQueries(filters?)` | Contrassegna le query corrispondenti come obsolete; i componenti sottoscritti eseguono il refetch |
| `removeQueries(filters?)` | Rimuove le query corrispondenti dalla cache |
| `cancelQueries(filters?)` | Annulla le query corrispondenti in corso |
| `prefetchQuery(queryKey, (signal) => ..., { staleTime? })` | Precarica la cache senza eseguire il rendering (deduplica rispetto alle richieste in corso; salta se la coda di lettura è piena) |
| `resetQueryScope()` / `getQueryScopeRevision()` | Svuota le cache di query e mutazioni e incrementa la revisione dello scope in modo che `<NetronProvider>` rimonti gli observer senza riconnettersi |
| `clear()` | Elimina tutto |
| `getQueryCache()` / `getMutationCache()` | Le cache sottostanti (`getQueryCache().getReadStats()` restituisce i contatori aggregati di ammissione in lettura) |
| `getQueryState(queryKey)` | Legge lo stato completo di una query |
| `dehydrate()` / `hydrate(state)` | SSR (vedi sotto) |

Metodi di `QueryCache` (per letture/scritture dirette in `onMutate`):

| Metodo | Effetto |
| ------ | ------- |
| `get(queryKey)` | Legge i dati in cache senza sottoscriversi |
| `set(queryKey, data, staleTime?)` | Scrive nella cache |
| `invalidate(queryKey)` | Contrassegna una chiave come obsoleta |
| `remove(queryKey)` | Rimuove una chiave |
| `findAll(filters?)` | Elenca le query corrispondenti |
| `cancelAll(filters?)` | Annulla le query in corso corrispondenti |
| `subscribe(queryKey, observer, cacheTime?)` | Sottoscrizione alle modifiche a basso livello |

I filtri sono un oggetto `QueryFilters` — `{ queryKey?, exact?,
status?, stale?, fetching?, predicate? }` — **non** un semplice
array di chiavi. La corrispondenza parziale delle chiavi è il
comportamento predefinito:

```tsx
client.invalidateQueries({ queryKey: ['users'] });                       // every users query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });            // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', id], exact: true }); // one
client.invalidateQueries({ stale: true });                               // every stale query
```

## Supporto SSR {#ssr-support}

```tsx
// On the server, after running your queries:
const dehydratedState = client.dehydrate();   // synchronous; returns DehydratedState

// Serialize `dehydratedState` into the HTML, then on the client:
const client = createNetronClient({ url });
client.hydrate(dehydratedState);               // a method call, not a config field
```

Imposta `ssr: { enabled: true, dehydrateTimeout? }` nella
configurazione del client per la modalità SSR. `useHydration()` espone
il flag di hydration per i componenti che devono evitare un mismatch
di hydration al primo render. `<NetronProvider>` protegge inoltre
l'hydration di `dehydratedState` da eventuali modifiche dello scope delle
query che si verificano tra il render iniziale e l'esecuzione degli
effect, evitando che dati SSR obsoleti vengano applicati dopo un reset
dell'autenticazione o dello scope.

## Gestione dello stato {#state-management}

`netron-react` **non** include una libreria di gestione dello stato
generica. (Un precedente modulo di atom `state/` non esportato è stato
rimosso — non esiste alcun subpath `@omnitron-dev/netron-react/state`.)
Per lo stato locale della UI usa le primitive native di React; per gli
store a livello di applicazione preferisci `createPrismStore` /
`createPersistedStore` di Prism da `@omnitron-dev/prism/state`
(persistenza consapevole della versione). Lo stato del server
appartiene alla cache delle query, non a uno store separato.

## Devtools {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **Predisposto, non ancora renderizzato.** `NetronDevtools` è
> attualmente un segnaposto che renderizza `null` (l'implementazione
> completa del pannello è in attesa). Il subpath `/devtools` esporta
> anche gli helper di logging (`setLogger`, `getLogger`, `setLogLevel`,
> `log`) e il tipo `DevToolsConfig`. Non fare ancora affidamento su un
> pannello devtools visivo.

## Testing {#testing}

`@omnitron-dev/netron-react/test` fornisce un provider di test in
memoria e helper per il mocking (senza WebSocket / fetch reali):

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

`TestNetronProvider` accetta `testConfig` (da cui costruisce un client)
oppure un `client` creato manualmente con `createTestClient` — non
esiste una prop `services`. I mock vengono abbinati alla coppia
`service.method` e rispondono con una `response` **statica** o
lanciando un `error`; `delay` è specifico per singolo mock,
`defaultDelay` funge da fallback. Non esiste una forma a funzione per
singola chiamata, quindi un mock la cui risposta deve dipendere dagli
argomenti va inserito in un client costruito manualmente anziché qui.

`createMockService<T>(implementations)` è uno strumento separato e
accetta **un solo** argomento — l'oggetto con le implementazioni dei
metodi, che possono essere dinamiche. Restituisce un semplice oggetto
stub da iniettare dove è attesa un'istanza di servizio; non registra
nulla nel provider.

Per gli hook, `createWrapper(client?, testConfig?)` restituisce un
wrapper per `renderHook` attorno allo stesso provider.

Esporta inoltre: `createTestClient`, gli helper per le query
`waitForQuery` / `createQueryKey`, gli helper di asserzione
`expectLoading` / `expectSuccess` / `expectError` e le utility per i
timer `advanceTimersAndFlush` / `nextTick`.

## Subpath {#subpaths}

Il pacchetto espone esattamente questi entry point:

| Subpath | Contenuto |
| ------- | --------- |
| `@omnitron-dev/netron-react` | Root — client, provider, tutti gli hook, classi della cache (`QueryCapacityError`, `QueryLimits`), multi-backend, hook di contesto |
| `@omnitron-dev/netron-react/hooks` | Gli hook in isolamento (`useQuery`, `useMutation`, …) |
| `@omnitron-dev/netron-react/cache` | `QueryCache`, `MutationCache`, `SubscriptionManager`, `QueryCapacityError`, `QueryLimits`, utility per le chiavi |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`, `useAuth`, guard (`AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`) |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools` (segnaposto) + helper di logging |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`, `createMockService`, utility di test |

`NetronReactClient`, `MultiBackendProvider`, gli hook multi-backend e
`useService` si trovano tutti nell'entry point **root** — non esistono
subpath `/core`, `/service`, `/multi-backend` o `/state`.

## Best practice {#best-practices}

- **Preferisci `useService` a `useQuery` diretto.** I tipi derivano
  dall'interfaccia; i refactoring sono sicuri.
- **Un client per backend.** Trattali come singleton di lunga durata —
  ricrearli al render distrugge cache e connessione.
- **Invalida con il filtro più ampio sensato.** Le mutazioni che
  influenzano più viste dovrebbero chiamare
  `invalidateQueries({ queryKey })` sul prefisso condiviso più ampio.
- **Usa `select` per estrarre porzioni di dati.** Riduce i re-render
  quando cambia solo una parte di `data`.
- **`keepPreviousData`** per paginazione e filtraggio, così la UI non
  mostra un vuoto lampeggiante tra una chiave e l'altra.
- **Aggiornamenti ottimistici** per un feedback rapido; esegui il
  rollback in `onError`; invalida in `onSettled`.
- **`enabled: false`** per le query condizionali — meglio di un
  return anticipato dal componente (preserva cache e ordine degli hook).

## Anti-pattern {#anti-patterns}

- **Chiamare `useQuery` dentro cicli o condizioni.** Regole degli hook
  di React — usa `useQueries` per un insieme dinamico.
- **Salvare i risultati delle query nello stato del componente.**
  Vanifica la condivisione della cache; leggi invece dalla cache.
- **Cercare un hook `useSuspenseQuery`.** Non esiste — passa
  `suspense: true` a `useQuery`.
- **Passare un semplice array di chiavi a `invalidateQueries`.**
  Accetta un oggetto `QueryFilters`: `{ queryKey: [...] }`.
- **Retry personalizzato sopra il retry del provider.** I retry
  duplicati amplificano il carico in caso di errore.
- **Montare `<MultiBackendProvider>` per ogni rotta.** È stato a
  livello di applicazione — montalo una sola volta alla root.
- **Usare il polling invece di `useSubscription`** quando il server
  emette l'evento. Le sottoscrizioni sono più economiche e reattive.

## Vedi anche {#see-also}

- [netron-browser](./browser.md) — il trasporto sottostante
- [Caching](./caching.md) — funzionamento interno della cache e invalidazione
- [SSR](./ssr.md) — rendering lato server e hydration
- [Testing](./testing.md) — il provider di test e i mock
- [Multi-backend](./multi-backend.md) — routing multi-server
- [Prism](../prism/index.md) — componenti UI che si integrano con questi hook
- [Panoramica frontend](../overview.md) — il quadro complessivo dei tre pacchetti
