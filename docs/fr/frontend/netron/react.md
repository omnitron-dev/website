---
sidebar_position: 4
id: "fr/frontend/netron/react"
slug: "/fr/docs/frontend/netron/react"
title: "netron-react — Liaisons React"
description: "Liaisons React prêtes pour la production pour Netron RPC — hooks typés, multi-backend et authentification."
locale: "fr"
canonicalId: "frontend/netron/react"
canonicalSha256: "99d164b8eb74e245"
---

# netron-react {#netron-react}

`@omnitron-dev/netron-react` est la **couche React optionnelle** au-dessus
de [netron-browser](./browser.md). Elle fournit des liaisons pour React 18+ / 19 :
des hooks typés pour les requêtes, mutations, abonnements et
requêtes infinies ; un cache de requêtes et de mutations ; la prise en charge
multi-backend ; un système d'authentification avec gardes de routes ; ainsi que
la structure pour les outils de développement.

> **Installez ce package uniquement si votre frontend utilise React.** Pour Vue / Svelte
> / Solid / Angular / Lit / JS vanilla — utilisez
> directement [`netron-browser`](./browser.md) et encapsulez les appels dans
> les primitives de réactivité de votre framework.
>
> **Ne le confondez pas avec le Netron côté serveur** dans
> `@omnitron-dev/titan/netron` — celui-ci fait partie du framework
> Titan. Ce package consomme le serveur via
> `netron-browser`.

Dans une application React Server Components, créez le client Netron à l'intérieur du
composant client qui rend le fournisseur. Les points d'entrée racine, des hooks, d'authentification et
de test React conservent la directive client dans le package publié.
Le code côté serveur peut importer `@omnitron-dev/netron-react/cache` directement.

Vérifié sur `packages/netron-react/src/` (couche de données à
parité sur l'ensemble des trois hooks de requête ; aucune dépendance externe
pour la récupération de données).

```bash
pnpm add @omnitron-dev/netron-react @omnitron-dev/netron-browser
```

`netron-browser` est une dépendance pair — installez les deux packages.

## Fournisseur {#provider}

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

`new NetronReactClient(config)` et la fabrique `createNetronClient(config)`
retournent le même client React. Utilisez `'websocket'` pour un point de terminaison doté
d'un écouteur WebSocket Netron. La valeur par défaut `'auto'` (propre à React) initialise HTTP
sur le serveur. Dans le navigateur, elle doit achever la négociation WebSocket avant
d'initialiser HTTP. Voir [sélection du transport](./transports.md#react-transport-selection).

> Les noms des champs de configuration sont stricts : c'est `cacheTime` (et non `gcTime`),
> et `retry` accepte un simple nombre **ou** un objet `RetryConfig`
> (`{ attempts, initialDelay?, maxDelay?, backoff?,
> retryCondition? }`) — il n'existe pas de `maxAttempts`. `defaults` est un
> objet plat, et non `{ queryOptions: … }`.

## Aperçu des hooks {#hooks-at-a-glance}

| Hook | Forme | Rôle |
| ---- | ---- | ------- |
| `useQuery` | autonome ou proxy | Récupération de données mise en cache depuis une méthode de service |
| `useMutation` | autonome ou proxy | Appel mutant avec invalidation et mises à jour optimistes |
| `useInfiniteQuery` | autonome | Requêtes paginées ou par curseur |
| `useQueries` | autonome | Requêtes en parallèle — plusieurs à la fois, `combine` optionnel |
| `useSubscription` | autonome | Abonnement aux événements en direct synchronisé avec l'état React |
| `useService` | — | Proxy de service typé avec `.call` / `.useQuery` / `.useMutation` par méthode |
| `createServiceHook` | — | `useService` curryfié avec un nom de service |

Plus les hooks de contexte :

| Hook | Rôle |
| ---- | ------- |
| `useNetronClient` / `useNetronClientSafe` | Accéder au client brut depuis le contexte |
| `useNetronConnection` | État de connexion réactif |
| `useDefaults` | Lire les valeurs par défaut au niveau du fournisseur |
| `useHydration` | État d'hydratation SSR |

> **Proxy ou autonome.** Le proxy `useService` expose
> `.call`, `.useQuery` et `.useMutation` par méthode.
> `useInfiniteQuery`, `useQueries` et `useSubscription` sont des
> **hooks autonomes** — ce ne sont pas des méthodes sur le proxy. Appelez-les
> directement et construisez vous-même `queryKey` / `queryFn` (ou `event`).

## `useQuery` — le pilier central {#usequery--the-workhorse}

Via le proxy typé (recommandé — passez un tableau positionnel
d'arguments ; les options omettent `queryKey`/`queryFn` car le proxy
les fournit) :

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

Forme autonome — fournissez vous-même `queryKey` + `queryFn` :

```tsx
import { useQuery, useNetronClient } from '@omnitron-dev/netron-react';

const client = useNetronClient();
const { data } = useQuery<User>({
  queryKey: ['users', 'getUser', userId],
  queryFn: ({ signal }) => client.invoke('users', 'getUser', [userId], { signal }),
});
```

Ce que vous obtenez en retour (`QueryResult<T>`) :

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

### Options de requête {#query-options}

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

`RetryConfig` (lorsque `retry` est un objet) :

```typescript
interface RetryConfig {
  attempts:        number;
  initialDelay?:   number;
  maxDelay?:       number;
  backoff?:        'exponential' | 'linear' | 'constant';
  retryCondition?: (error: Error, attempt: number) => boolean;
}
```

### Clé de cache {#cache-key}

Dans la forme proxy, la clé est `[service, method, ...args]`. Deux
composants appelant la même requête partagent les données ; une seule invalidation
rafraîchit les deux. Dans la forme autonome, vous fournissez directement la
`queryKey`.

### `keepPreviousData` {#keeppreviousdata}

Lorsque `queryKey` change (pagination, filtrage, changement de
sélection), continuez d'afficher les données de la clé précédente pendant que la nouvelle
se charge au lieu de revenir à un état de chargement vide. Le
rendu conservé est marqué avec `isPreviousData: true` :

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

`isPreviousData` repasse à `false` une fois la nouvelle clé résolue.
Pris en charge sur `useQuery`, `useInfiniteQuery` et par requête dans
`useQueries`. Désactivez `keepPreviousData` lors du franchissement de frontières de compte ou
de permissions afin que l'instantané d'un principal précédent ne soit pas affiché pendant le chargement
d'une vue non autorisée (voir [Mise en cache — frontières de compte et de permissions](./caching.md#account-and-permission-boundaries)).

## `useMutation` — pour les écritures {#usemutation--for-writes}

Via le proxy (`mutationFn` est fournie automatiquement ;
l'argument de `mutate` est l'argument de la méthode) :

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

Champs de `MutationResult` :

| Champ | Rôle |
| ----- | ------- |
| `mutate(variables)` | Mutation sans attente de retour (fire-and-forget) |
| `mutateAsync(variables)` | Retourne une `Promise` du résultat |
| `isLoading` | En cours d'exécution (**pas** `isPending`) |
| `isIdle` / `isSuccess` / `isError` | Indicateurs de statut |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | Résultat, erreur, dernières variables |
| `context` | Valeur retournée par `onMutate` |
| `reset()` | Réinitialise le statut à inactif (`idle`) |

Options : `mutationFn` (forme autonome uniquement), `mutationKey`, `onMutate`,
`onSuccess(data, variables, context)`, `onError(error, variables,
context)`, `onSettled(data, error, variables, context)`, `retry`,
`retryDelay` et `invalidateQueries: QueryKey[]` (invalidées en cas de
succès).

### Mises à jour optimistes {#optimistic-updates}

Le cache est accessible via `client.getQueryCache()` pour des lectures/écritures
directes (`get` / `set`), et le client lui-même expose les
assistants `*Queries` (`cancelQueries`, `invalidateQueries`) :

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

## `useSubscription` — données en temps réel {#usesubscription--live-data}

`useSubscription` est un hook **autonome, basé sur les événements** (ce n'est pas
une méthode du proxy de service). Abonnez-vous à un événement serveur nommé
diffusé sur WebSocket :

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

`SubscriptionResult` : `data` (dernier élément), `history` (éléments
reçus, plafonnés à 100), `isConnected`, `isSubscribed`, `error`,
`unsubscribe()`, `resubscribe()`, `clearHistory()`. Options :
`event` (requis), `filter`, `transform`, `buffer` (`{ size,
timeout, strategy }`), `enabled`, `onData`, `onError`, `onConnect`,
`onDisconnect`. Le gestionnaire d'abonnements React réenregistre les événements après la reconnexion WebSocket.
Récupérez les événements manqués depuis le curseur du service ou via un nouvel instantané.

## `useInfiniteQuery` — pagination {#useinfinitequery--pagination}

Hook autonome. Fournissez `queryKey`, une fonction `queryFn` qui reçoit le
`pageParam` typé, `getNextPageParam` et `initialPageParam` :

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

`InfiniteQueryResult` : `data` (`{ pages, pageParams }`),
`fetchNextPage()` / `fetchPreviousPage()`, `hasNextPage` /
`hasPreviousPage`, `isFetching` / `isFetchingNextPage` /
`isFetchingPreviousPage`, `status`, `isLoading` / `isError` /
`isSuccess`, `isPreviousData`, `refetch()`. Les options acceptent également
`getPreviousPageParam`, `staleTime`, `cacheTime`, `enabled`,
`retry`, `onSuccess(data)` / `onError`, ainsi que `suspense`,
`useErrorBoundary` et `keepPreviousData` (mêmes sémantiques que
`useQuery`).

> Les types de requête infinie (`InfiniteQueryOptions`,
> `InfiniteQueryResult`, `InfiniteData`,
> `InfiniteQueryFunctionContext`) sont exportés depuis la racine
> du package.

## `useQueries` — lectures en parallèle {#usequeries--parallel-reads}

Hook autonome. Chaque entrée est une **configuration de requête complète** (`queryKey`
+ `queryFn`, plus toute option par requête) — pas une forme
`{ service, method, args }`. Une fonction `combine` optionnelle réduit
les résultats en une valeur personnalisée :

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

Avec `combine` :

```tsx
const { users, posts } = useQueries({
  queries: [
    { queryKey: ['users', 'list'], queryFn: () => client.invoke('users', 'list', []) },
    { queryKey: ['posts', 'list'], queryFn: () => client.invoke('posts', 'list', []) },
  ],
  combine: ([u, p]) => ({ users: u.data ?? [], posts: p.data ?? [] }),
});
```

Chaque entrée est un `QueryObserverResult<T>` (de même forme que
`QueryResult`, y compris `isPreviousData`) ; toutes les requêtes sont lancées en
parallèle. `suspense`, `useErrorBoundary` et `keepPreviousData`
sont honorés **par requête**.

## Suspense et limites d'erreur {#suspense--error-boundaries}

Il n'y a **pas** de hook `useSuspenseQuery`. Suspense est une **option**
sur les hooks existants — `suspense: true` amène le hook à lever la promesse de
récupération en cours afin que la limite `<Suspense>` la plus proche affiche son
contenu de repli jusqu'à ce que les données soient résolues :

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

`useErrorBoundary` relance une erreur de requête vers la limite d'erreur React
la plus proche au lieu de la retourner dans `error`. Elle accepte un
booléen ou un prédicat `(error) => boolean` pour une escalade
sélective :

```tsx
useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => err.status >= 500,   // escalate only server errors
});
```

`suspense` et `useErrorBoundary` sont tous deux pris en charge sur `useQuery`,
`useInfiniteQuery` et par requête dans `useQueries`. (Lorsque `suspense`
est activé, les erreurs de requête remontent automatiquement à la limite d'erreur.)

## `useService` — proxy typé {#useservice--typed-proxy}

Le point d'entrée recommandé. Retourne un proxy où chaque méthode
expose `.call`, `.useQuery` et `.useMutation` :

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

Les types découlent de l'interface importée — aucune synchronisation de schéma,
aucune génération de code, aucune dérive de structure. (`useInfiniteQuery`, `useQueries` et
`useSubscription` sont autonomes — voir leurs sections.)

### Hook de service personnalisé {#custom-service-hook}

```tsx
import { createServiceHook } from '@omnitron-dev/netron-react';

export const useUsers = createServiceHook<UserService>('users');

function Component() {
  const users = useUsers();
  const { data } = users.getUser.useQuery([id]);
}
```

`createServiceHook(name, defaultOptions?)` est `useService` curryfié
avec un nom de service — pratique lorsque de nombreux composants sollicitent le même
service.

## Authentification {#authentication}

`@omnitron-dev/netron-react/auth` fournit un contexte d'authentification et des gardes
de routes. Configurez le fournisseur avec un bloc `config` et un
gestionnaire `onLogin` qui effectue la connexion réelle (par ex. en exécutant
votre tâche principale d'authentification Netron) et retourne un `AuthResult` :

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

`useAuth()` retourne `{ isAuthenticated, user, login, logout,
refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole,
hasAllRoles }`. (`useUser`, `useIsAuthenticated` et
`useAuthRequired` sont des sélecteurs de commodité.)

### Gardes d'accès {#guards}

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

Gardes exportés : `AuthGuard`, `GuestGuard`, `RoleGuard`,
`PermissionGuard`, `Show`, `Hide`.

## Prise en charge multi-backend {#multi-backend-support}

Lorsque l'application communique avec plusieurs serveurs Netron — par ex. un pour
l'identité, un pour les médias, un pour l'analytique — utilisez
`createMultiBackendClient` (depuis **netron-browser**) +
`MultiBackendProvider` :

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

`MultiBackendClientOptions` accepte également `defaultBackend` et un
bloc `shared` (délai d'expiration / en-têtes / authentification appliqués à tous les backends) ;
`routing` prend en charge `patterns` et des tables `services` explicites.

### Hooks sensibles au backend {#backend-aware-hooks}

| Hook | Rôle |
| ---- | ------- |
| `useBackend(name)` | Obtenir le client backend typé par son nom |
| `useBackendConnectionState(name)` | État de connexion par backend |
| `useBackendService(backend, service)` | Service typé depuis un backend spécifique |
| `useBackendQuery(backend, query)` | Requête ciblant un backend spécifique |
| `useBackendMutation(backend, mutation)` | Mutation ciblant un backend spécifique |
| `useAllBackendsConnected()` | Vrai si et seulement si tous les backends sont connectés |
| `useAnyBackendConnected()` | Vrai si et seulement si au moins un backend est connecté |

### Composants orientés backend {#backend-aware-components}

Voir [rendu sensible à la connexion](./multi-backend.md#connection-aware-rendering) pour un exemple fonctionnel avec un backend nommé unique, un groupe de backends requis et une paire de basculement.

## Rendu sensible à la connexion (backend unique) {#connection-aware-rendering-single-backend}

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

## Gestion du cache {#cache-management}

Le **client** expose les opérations globales sur le cache ; `QueryCache` (via `client.getQueryCache()`) expose les lectures/écritures par clé.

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

Méthodes du client :

| Méthode | Effet |
| ------- | ----- |
| `invalidateQueries(filters?)` | Marque les requêtes correspondantes comme périmées ; les composants abonnés réactualisent les données |
| `removeQueries(filters?)` | Supprime les requêtes correspondantes du cache |
| `cancelQueries(filters?)` | Interrompt les requêtes correspondantes en cours |
| `prefetchQuery(queryKey, fetcher, { staleTime? })` | Précharge le cache sans rendu (déduplique avec les requêtes en cours) |
| `clear()` | Vide l'ensemble du cache |
| `getQueryCache()` / `getMutationCache()` | Retourne les caches sous-jacents |
| `getQueryState(queryKey)` | Lit l'état complet d'une requête |
| `dehydrate()` / `hydrate(state)` | SSR (voir ci-dessous) |

Méthodes de `QueryCache` (pour les lectures/écritures directes dans `onMutate`) :

| Méthode | Effet |
| ------- | ----- |
| `get(queryKey)` | Lit les données en cache sans s'abonner |
| `set(queryKey, data, staleTime?)` | Écrit dans le cache |
| `invalidate(queryKey)` | Marque une clé comme périmée |
| `remove(queryKey)` | Supprime une clé |
| `findAll(filters?)` | Liste les requêtes correspondantes |
| `cancelAll(filters?)` | Interrompt les requêtes en cours correspondantes |
| `subscribe(queryKey, observer, cacheTime?)` | Abonnement bas niveau aux changements |

Les filtres prennent la forme d'un objet `QueryFilters` — `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }` — et **non** d'un simple tableau de clés. La correspondance partielle des clés s'applique par défaut :

```tsx
client.invalidateQueries({ queryKey: ['users'] });                       // every users query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });            // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', id], exact: true }); // one
client.invalidateQueries({ stale: true });                               // every stale query
```

## Prise en charge du SSR {#ssr-support}

```tsx
// On the server, after running your queries:
const dehydratedState = client.dehydrate();   // synchronous; returns DehydratedState

// Serialize `dehydratedState` into the HTML, then on the client:
const client = createNetronClient({ url });
client.hydrate(dehydratedState);               // a method call, not a config field
```

Définissez `ssr: { enabled: true, dehydrateTimeout? }` dans la configuration du client pour activer le mode SSR. `useHydration()` expose l'indicateur d'hydratation pour les composants qui doivent éviter une incohérence d'hydratation lors du premier rendu.

## Gestion d'état {#state-management}

`netron-react` ne fournit **pas** de bibliothèque de gestion d'état généraliste. (Un ancien module d'atomes `state/` non exporté a été supprimé — il n'existe pas de sous-chemin `@omnitron-dev/netron-react/state`.) Pour l'état local de l'interface utilisateur, utilisez les primitives natives de React ; pour les stores au niveau de l'application, privilégiez `createPrismStore` / `createPersistedStore` de Prism depuis `@omnitron-dev/prism/state` (persistance prenant en charge le versionnement). L'état serveur a sa place dans le cache de requêtes, et non dans un store séparé.

## Outils de développement {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **Ébauché, aucun rendu pour le moment.** `NetronDevtools` est actuellement un composant fictif qui renvoie `null` (l'implémentation complète du panneau est en attente). Le sous-chemin `/devtools` exporte également les utilitaires de journalisation (`setLogger`, `getLogger`, `setLogLevel`, `log`) ainsi que le type `DevToolsConfig`. Ne comptez pas encore sur un panneau visuel d'outils de développement.

## Tests {#testing}

`@omnitron-dev/netron-react/test` fournit un fournisseur de test en mémoire et des utilitaires de simulation (sans véritable WebSocket / fetch) :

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

`TestNetronProvider` accepte `testConfig` (à partir duquel il construit un client) ou un `client` que vous avez construit vous-même avec `createTestClient` — il n'existe pas de prop `services`. Les mocks sont mis en correspondance sur la paire `service.method` et répondent avec une `response` **statique** ou une `error` levée ; `delay` est défini par mock, avec `defaultDelay` comme valeur de repli. Il n'existe pas de forme sous forme de fonction par appel : un mock dont la réponse doit dépendre des arguments a donc sa place dans un client construit manuellement plutôt qu'ici.

`createMockService<T>(implementations)` est un outil distinct qui prend **un seul** argument — l'objet contenant les implémentations des méthodes, qui peuvent être dynamiques. Il retourne un simple objet bouchon (stub) à injecter là où une instance de service est attendue ; il n'enregistre rien auprès du fournisseur.

Pour les hooks, `createWrapper(client?, testConfig?)` retourne un wrapper `renderHook` autour du même fournisseur.

Sont également exportés : `createTestClient`, les utilitaires de requête `waitForQuery` / `createQueryKey`, les utilitaires d'assertion `expectLoading` / `expectSuccess` / `expectError`, ainsi que les utilitaires de temporisation `advanceTimersAndFlush` / `nextTick`.

## Sous-chemins {#subpaths}

Le package expose exactement ces points d'entrée :

| Sous-chemin | Contenu |
| ----------- | ------- |
| `@omnitron-dev/netron-react` | Racine — client, fournisseur, tous les hooks, classes de cache, multi-backend, hooks de contexte |
| `@omnitron-dev/netron-react/hooks` | Les hooks isolés (`useQuery`, `useMutation`, …) |
| `@omnitron-dev/netron-react/cache` | `QueryCache`, `MutationCache`, `SubscriptionManager`, utilitaires de clés |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`, `useAuth`, gardes (`AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`) |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools` (composant fictif) + utilitaires de journalisation |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`, `createMockService`, utilitaires de test |

`NetronReactClient`, `MultiBackendProvider`, les hooks multi-backend et `useService` se trouvent tous au point d'entrée **racine** — il n'existe pas de sous-chemin `/core`, `/service`, `/multi-backend` ni `/state`.

## Bonnes pratiques {#best-practices}

- **Privilégiez `useService` plutôt que `useQuery` brut.** Les types découlent de l'interface ; les refactorisations sont sûres.
- **Un client par backend.** Considérez-les comme des singletons persistants : les recréer à chaque rendu détruit le cache et la connexion.
- **Invalidez avec le filtre pertinent le plus large.** Les mutations qui affectent plusieurs vues doivent appeler `invalidateQueries({ queryKey })` au préfixe partagé le plus large.
- **Utilisez `select` pour extraire des sous-ensembles.** Cela réduit les re-rendus lorsqu'une seule partie de `data` change.
- **`keepPreviousData`** pour la pagination ou le filtrage afin d'éviter que l'interface ne clignote à vide entre deux clés.
- **Mises à jour optimistes** pour un retour visuel immédiat ; annulez les changements dans `onError` ; invalidez dans `onSettled`.
- **`enabled: false`** pour les requêtes conditionnelles — préférable à un retour anticipé dans le composant (préserve le cache et l'ordre des hooks).

## Pratiques à éviter {#anti-patterns}

- **Appeler `useQuery` dans des boucles ou des conditions.** Règles des hooks React — utilisez `useQueries` pour un ensemble dynamique.
- **Stocker les résultats des requêtes dans l'état du composant.** Cela annule l'intérêt du partage de cache ; lisez plutôt directement depuis le cache.
- **Chercher un hook `useSuspenseQuery`.** Il n'existe pas — passez plutôt `suspense: true` à `useQuery`.
- **Passer un simple tableau de clés à `invalidateQueries`.** Cette méthode attend un objet `QueryFilters` : `{ queryKey: [...] }`.
- **Ajouter une logique de nouvelle tentative personnalisée par-dessus celle du fournisseur.** Les tentatives doublées amplifient la charge en cas d'échec.
- **Monter `<MultiBackendProvider>` par route.** Il s'agit d'un état au niveau de l'application — montez-le une seule fois à la racine.
- **Utiliser du polling au lieu de `useSubscription`** lorsque le serveur émet l'événement. Les abonnements sont plus économiques et plus réactifs.

## Voir aussi {#see-also}

- [netron-browser](./browser.md) — le transport sous-jacent
- [Mise en cache](./caching.md) — fonctionnement interne du cache et invalidation
- [SSR](./ssr.md) — rendu côté serveur et hydratation
- [Tests](./testing.md) — le fournisseur de test et les mocks
- [Multi-backend](./multi-backend.md) — routage multi-serveur
- [Prism](../prism/index.md) — composants d'interface utilisateur associés à ces hooks
- [Vue d'ensemble du frontend](../overview.md) — présentation des trois packages
