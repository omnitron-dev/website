---
sidebar_position: 4
id: "fr/frontend/netron/react"
slug: "/fr/docs/frontend/netron/react"
title: "netron-react — Bindings React"
description: "Bindings React de niveau production pour Netron RPC — hooks typés de bout en bout, multi-backend et authentification."
locale: "fr"
canonicalId: "frontend/netron/react"
canonicalSha256: "e114239e381a9887"
---

# netron-react {#netron-react}

`@omnitron-dev/netron-react` est la **couche React optionnelle** au-dessus de
[netron-browser](./browser.md). Elle fournit des bindings pour React 18+ / 19 :
des hooks typés pour les requêtes, mutations, abonnements et requêtes infinies ;
un cache de requêtes et de mutations ; la prise en charge multi-backend ; un
système d'authentification avec gardes de routes ; ainsi qu'une base pour les
outils de développement (devtools).

> **N'installez ce paquet que si votre frontend utilise React.** Pour Vue /
> Svelte / Solid / Angular / Lit / JS vanilla — utilisez
> [`netron-browser`](./browser.md) directement et encapsulez les appels dans
> les primitives de réactivité de votre framework.
>
> **À ne pas confondre avec le Netron côté serveur** dans
> `@omnitron-dev/titan/netron` — qui fait partie du framework Titan. Ce paquet
> consomme le serveur via `netron-browser`.

Dans une application React Server Components, créez le client Netron à
l'intérieur du composant client qui effectue le rendu du fournisseur. Les
points d'entrée racine, hooks, authentification et tests React conservent la
directive client dans le paquet publié. Le code côté serveur peut importer
`@omnitron-dev/netron-react/cache` directement, et les consommateurs CommonJS
résolvent les mêmes exports `@omnitron-dev/netron-protocol` (`TitanError`,
`ErrorCode`, `isRetryableError`) que les consommateurs ESM.

Vérifié par rapport à `packages/netron-react/src/` (couche de données à parité
sur les trois hooks de requête ; aucune dépendance externe de récupération de
données).

```bash
pnpm add @omnitron-dev/netron-react @omnitron-dev/netron-browser
```

`netron-browser` est une dépendance directe de `netron-react` (l'installation
explicite des deux est recommandée lorsque vous importez `AuthenticationClient`
ou des utilitaires de transport directement).

## Fournisseur {#provider}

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

`new NetronReactClient(config)` et la fabrique `createNetronClient(config)`
retournent le même client React. Utilisez `'websocket'` pour un point de
terminaison doté d'un écouteur WebSocket Netron. La valeur par défaut `'auto'`
(spécifique à React) initialise HTTP sur le serveur. Dans le navigateur, elle
doit terminer le handshake WebSocket avant d'initialiser HTTP. Voir
[sélection du transport](./transports.md#react-transport-selection).

> Les noms des champs de configuration sont exacts : il s'agit de `cacheTime`
> (et non `gcTime`), et `retry` accepte un simple nombre **ou** un objet
> `RetryConfig` (`{ attempts, initialDelay?, maxDelay?, backoff?,
> retryCondition? }`) — il n'existe pas de `maxAttempts`. `defaults` est un
> objet plat, et non `{ queryOptions: … }`.

## Aperçu des hooks {#hooks-at-a-glance}

| Hook | Forme | Rôle |
| ---- | ----- | ---- |
| `useQuery` | autonome ou proxy | Récupération de données mise en cache depuis une méthode de service |
| `useSensitiveQuery` | autonome | Lecture privée liée à la visite qui se retire lors de `pagehide`/masquage/perte de focus, exclut le SSR/la déshydratation et déduplique la restauration |
| `useMutation` | autonome ou proxy | Appel de mutation avec invalidation et mises à jour optimistes |
| `useInfiniteQuery` | autonome | Requêtes paginées / basées sur curseur |
| `useQueries` | autonome | Requêtes parallèles — plusieurs à la fois, avec `combine` optionnel |
| `useSubscription` | autonome | Abonnement aux événements en direct synchronisé avec l'état React |
| `useService` | — | Proxy de service typé avec `.call` / `.useQuery` / `.useMutation` par méthode |
| `createServiceHook` | — | `useService` curryfié avec un nom de service |

Ainsi que les hooks de contexte :

| Hook | Rôle |
| ---- | ---- |
| `useNetronClient` / `useNetronClientSafe` | Accéder au client brut depuis le contexte |
| `useNetronConnection` | État réactif de la connexion |
| `useDefaults` | Lire les valeurs par défaut au niveau du fournisseur |
| `useHydration` | État d'hydratation SSR |

> **Proxy vs autonome.** Le proxy `useService` expose `.call`, `.useQuery` et
> `.useMutation` par méthode. `useInfiniteQuery`, `useQueries` et
> `useSubscription` sont des **hooks autonomes** — ce ne sont pas des méthodes
> du proxy. Appelez-les directement et construisez vous-même `queryKey` /
> `queryFn` (ou `event`).

## `useQuery` — le hook principal {#usequery--the-workhorse}

Via le proxy typé (recommandé — passez un tableau d'arguments positionnels ;
les options omettent `queryKey`/`queryFn` car le proxy les fournit) :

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

Forme autonome — fournissez `queryKey` + `queryFn` vous-même :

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
  data:             TData | undefined;
  error:            TError | null;
  status:           'idle' | 'loading' | 'success' | 'error';
  isLoading:        boolean;
  isError:          boolean;
  isSuccess:        boolean;
  isIdle:           boolean;
  isFetching:       boolean;   // true also when refetching cached data
  isRefetching:     boolean;   // fetching while not in the initial load
  isStale:          boolean;
  isPreviousData:   boolean;   // true while keepPreviousData carries a prior key over
  lastReadRevision: number;    // monotonic revision advancing once per accepted cache read
  isReadConfirmed:  boolean;   // true only when displayed value comes from an accepted read for this key
  dataUpdatedAt:    number;
  errorUpdatedAt:   number;
  refetch:          () => Promise<QueryResult<TData, TError>>;
  remove:           () => void; // drop this query from the cache
}
```

### Observer une lecture acceptée (`QueryRead`) {#observing-an-accepted-read}

`useQuery`, `useQueries`, `useInfiniteQuery` et `useSensitiveQuery` étendent
`QueryRead` (`{ lastReadRevision, isReadConfirmed }`) :

- `lastReadRevision` démarre à `0` et progresse de manière monotone une fois
  par lecture de cache acceptée à travers tous les observateurs (même lorsque
  les charges utiles ou les horodatages sont identiques).
- `isReadConfirmed` vaut `true` uniquement lorsque la valeur affichée provient
  d'une lecture acceptée pour la clé courante : il reste à `true` pendant un
  rafraîchissement en arrière-plan jusqu'au premier échec, et est immédiatement
  réinitialisé lors d'un délai de réessai (`onBackoff`), d'écritures locales dans
  le cache (`set`/`update`), d'un appel à `invalidate`, d'erreurs, d'erreurs de
  sélection, de `initialData`/`placeholderData`/`keepPreviousData`, de clichés
  SSR hydratés ou de l'ajout d'une page à une requête infinie invalidée.
- **Observateurs passifs désactivés (`QueryObserverOptions`) :** `useQuery` et
  `useQueries` autorisent `{ queryKey, enabled: false }` **sans** `queryFn` afin
  d'observer une clé partagée sans déclencher d'appel RPC (`refetch()` sans
  `queryFn` retourne le cliché validé courant).

### Options de requête {#query-options}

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

Les réessais sont fixés par défaut à 3 tentatives et plafonnés de manière
stricte à `MAX_RETRIES = 10`. Les réessais s'arrêtent immédiatement en cas
d'erreurs non réessayables (`retryable === false`, y compris
`QueryCapacityError`), d'erreurs d'abandon/d'annulation, d'échecs
d'authentification ou de statuts HTTP non réessayables (autres que
`ErrorCode.TOO_EARLY` et les codes réessayables). Lorsqu'un serveur renvoie une
fenêtre de réessai (`retryAfterMs` ou `details.retryAfter`), `fetchWithRetry`
utilise `retryDelayFloorMs(err)` issu de `@omnitron-dev/netron-protocol` pour
respecter la plus grande valeur entre le délai de backoff et la fenêtre du
serveur, et rejette immédiatement si l'attente requise dépasse `maxDelay` ou la
limite du minuteur (`2_147_483_647` ms). Le polling par intervalle partage un
seul `setInterval` par `(cache, delay, queryKey)` entre les observateurs
montés, ignore les ticks tant que `fetchStatus === 'fetching'` (y compris les
lectures en file d'attente et les attentes de backoff de réessai), et se met en
pause dans les onglets masqués sauf si `refetchIntervalInBackground: true` est
défini.

### Clé de cache {#cache-key}

Dans la forme proxy, la clé est `[service, method, ...args]`. Deux composants
appelant la même requête partagent les données ; une seule invalidation
rafraîchit les deux. Dans la forme autonome, vous fournissez directement la
`queryKey`.

### `keepPreviousData` {#keeppreviousdata}

Lorsque la `queryKey` change (pagination, filtrage, changement de sélection),
conservez l'affichage des données de la clé précédente pendant le chargement de
la nouvelle au lieu de basculer vers un état de chargement vide. Le rendu
reporté est marqué avec `isPreviousData: true` :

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

`isPreviousData` repasse à `false` une fois la nouvelle clé résolue, et
`previousDataRef` associe `{ key, data, dataUpdatedAt }` afin que les données
obsolètes soient immédiatement révoquées en cas d'erreur sur la clé, de
changement de client ou de suppression du cache. Pris en charge sur `useQuery`,
`useInfiniteQuery` et par requête dans `useQueries`. Désactivez
`keepPreviousData` lors du franchissement de frontières de compte ou de
permissions afin que le cliché d'un principal précédent ne soit pas affiché
pendant le chargement d'une vue non autorisée (voir
[Mise en cache — frontières de compte et de permissions](./caching.md#account-and-permission-boundaries)).

## `useSensitiveQuery` — lectures privées liées à la visite {#usesensitivequery}

Utilisez `useSensitiveQuery<TData, TError>(options: SensitiveQueryOptions<TData, TError>)`
(exporté depuis `@omnitron-dev/netron-react` et
`@omnitron-dev/netron-react/hooks`, et réexporté sous le nom
`useNetronSensitiveQuery` depuis `@omnitron-dev/prism/netron`) lorsque vous
affichez des identifiants, codes de récupération, soldes de portefeuille ou
d'autres enregistrements sensibles qui ne doivent pas persister en mémoire à
travers des onglets masqués, des navigations ou des changements d'accès :

```tsx
import {
  useSensitiveQuery,
  useNetronClient,
  type SensitiveQueryOptions,
} from '@omnitron-dev/netron-react';

function RecoveryCodes({ visitId, sessionActive }: { visitId: string; sessionActive: () => boolean }) {
  const client = useNetronClient();
  const options: SensitiveQueryOptions<string[]> = {
    queryKey: ['account', 'recovery-codes'],
    queryFn: ({ signal }) => client.invoke('account', 'listRecoveryCodes', [], { signal }),
    visitKey: visitId,           // isolates this visit from earlier pending reads
    isSessionActive: sessionActive,
    clearOnWindowBlur: true,     // also withdraw on blur / missing document.hasFocus()
  };
  const { data, isLoading, refetch } = useSensitiveQuery(options);

  if (isLoading) return <Skeleton />;
  return <CodesList codes={data ?? []} onRefresh={() => void refetch()} />;
}
```

`SensitiveQueryOptions` accepte
`'queryKey' | 'queryFn' | 'enabled' | 'staleTime' | 'select' | 'onSuccess' | 'onError' | 'onSettled'`
ainsi que `isSessionActive?: () => boolean`, `clearOnWindowBlur?: boolean` (`false`
par défaut) et `visitKey?: string | number`. Les réessais automatiques
(`retry: false`), le polling, `placeholderData`, `initialData`,
`keepPreviousData`, `refetchOnWindowFocus` et `refetchOnReconnect` sont
volontairement omis :

- **Barrières SSR et de visibilité :** Retourne l'état inactif (`idle`) pendant
  le SSR, lorsque le hook est désactivé ou lorsque la page est masquée / sans
  focus (automatiquement exclu de `QueryCache.dehydrate()`). Lors de `pagehide`,
  d'un `visibilitychange` masqué ou de `blur` (quand
  `clearOnWindowBlur: true`, y compris l'application des pertes de focus
  manquées via `document.hasFocus()`), il se retire de manière synchrone via
  `flushSync`, supprime ses entrées privées du cache et abandonne les lectures
  en cours. Une barrière `pagehide` persiste à travers les démontages
  d'observateurs et les nouvelles visites jusqu'à l'arrivée de `pageshow`.
- **Isolation de la visite et du cache :** Stocke les entrées dans des espaces
  de noms de cache privés indexés par politique, génération et `visitKey`,
  isolés des entrées `useQuery` ordinaires partageant la même `queryKey`
  publique, et jamais pré-remplis au montage depuis un lecteur sortant. Les
  opérations publiques `remove`, `invalidate`, `cancelAll` et les révocations
  401/403 atteignent néanmoins chaque variante sensible active correspondant à
  cette `queryKey` publique.
- **Restauration dédupliquée et `refetch()` :** Le retour via `pageshow` /
  visible / focus déclenche une seule lecture fraîche partagée par cache,
  politique, visite et clé, quel que soit `staleTime`. L'appel à `refetch()`
  retire le résultat privé courant de façon synchrone sur tous les
  observateurs partageant la clé et abandonne toute lecture antérieure avant de
  relancer la récupération (un rafraîchissement échoué réinitialise `data` à
  `undefined`). Au dernier démontage, les résultats terminés expirent
  immédiatement tandis que les lectures en cours conservent une microtâche pour
  la reconnexion de React StrictMode.

## `useMutation` — pour les écritures {#usemutation--for-writes}

Via le proxy (la `mutationFn` est fournie automatiquement ; l'argument de
`mutate` correspond au tuple d'arguments `TArgs` de la méthode) :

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
      invite.mutate([new FormData(e.currentTarget).get('email') as string]);
    }}>
      <input name="email" />
      <Button disabled={invite.isLoading}>Invite</Button>
    </form>
  );
}
```

Champs de `MutationResult` :

| Champ | Rôle |
| ----- | ---- |
| `mutate(variables)` | Mutation sans attente de retour (fire-and-forget) |
| `mutateAsync(variables)` | Retourne une `Promise` du résultat |
| `isLoading` | En cours d'exécution (**pas** `isPending`) |
| `isIdle` / `isSuccess` / `isError` | Indicateurs d'état |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | Résultat, erreur, dernières variables |
| `context` | Valeur retournée par `onMutate` |
| `reset()` | Réinitialise le statut à `idle` |

Options : `mutationFn` (forme autonome uniquement), `mutationKey`, `onMutate`,
`onSuccess(data, variables, context)`, `onError(error, variables, context)`,
`onSettled(data, error, variables, context)`, `retry`, `retryDelay` et
`invalidateQueries: QueryKey[]` (invalidées en cas de succès).

### Mises à jour optimistes {#optimistic-updates}

Le cache est accessible via `client.getQueryCache()` pour des lectures/écritures
directes (`get` / `set`), et le client lui-même expose les utilitaires
`*Queries` (`cancelQueries`, `invalidateQueries`) :

```tsx
const client = useNetronClient();
const cache  = client.getQueryCache();
const key    = ['users', 'getUser', userId];

const updateProfile = users.updateProfile.useMutation({
  onMutate: async ([newProfile]) => {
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

## `useSubscription` — données en direct {#usesubscription--live-data}

`useSubscription` est un hook **autonome, basé sur les événements** (ce n'est pas
une méthode sur le proxy de service). Il utilise les tâches réseau natives de Netron
(`CORE_TASK_SUBSCRIBE`, `CORE_TASK_UNSUBSCRIBE`, `CORE_TASK_EMIT` entrant) lors de la
première connexion et de la reconnexion, fonctionne aussi bien sous `<NetronProvider>` (omettez
`backend`) que sous `<MultiBackendProvider>` (passez `backend` en indiquant le nom d'un backend
WebSocket), et fournit les arguments `emit` du serveur sous forme de tuple :

```tsx
import { useSubscription } from '@omnitron-dev/netron-react';

function LiveOrders() {
  const { data, history, isConnected, isSubscribed, status, generation, gap, error } =
    useSubscription<[Order]>({
      event:  'orders.updated',
      // Under MultiBackendProvider, select the WebSocket backend: backend: 'streams',
      filter: ([o]) => o.tier === 'pro',
      onData: ([o]) => console.log('new order', o.id),
      onGap:  (reason) => console.warn('reconcile missed events:', reason), // 'disconnect' | 'buffer' | 'unconfirmed'
    });

  return (
    <div>
      <Status connected={isConnected} status={status} generation={generation} gap={gap} />
      <OrderStream items={history} latest={data?.[0]} />
    </div>
  );
}
```

`SubscriptionResult` : `data` (dernier élément), `history` (éléments
reçus, plafonnés à 100), `isConnected`, `isSubscribed`, `status`
(`SubscriptionStatus` : `'idle' | 'disconnected' | 'pending' | 'accepted' | 'refused' | 'unconfirmed'`),
`generation` (compteur monotone par connexion), `gap` (compteur d'événements manqués),
`error`, `unsubscribe()`, `resubscribe()`, `clearHistory()`. Options :
`event` (requis), `backend` (requis sous `MultiBackendProvider`, interdit
sous `NetronProvider`), `filter`, `transform`, `buffer` (`{ size,
timeout, strategy }`), `enabled`, `onData`, `onGap(reason: SubscriptionGap)`,
`onError`, `onConnect`, `onDisconnect`.

`isSubscribed` et `onConnect` ne se déclenchent **qu'après une réponse serveur `accepted`**
(`null`/`undefined` ou `{ success: true }`) : une réponse négative distante définit
`status: 'refused'`, tandis qu'une erreur de transport/délai d'attente ou une charge utile invalide définit
`'unconfirmed'`. L'appel à `resubscribe()` relance à la demande un abonnement refusé ou non confirmé,
et le désabonnement annule les mises à jour mises en tampon du hook.
Effectuez une lecture faisant autorité pour le backend, l'événement, la portée d'accès,
`generation` et `gap` courants avant de suspendre le sondage HTTP de repli.

## `useInfiniteQuery` — pagination {#useinfinitequery--pagination}

Hook autonome. Fournissez `queryKey`, une fonction `queryFn` qui reçoit le
paramètre typé `pageParam`, `getNextPageParam` et `initialPageParam` :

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
`isSuccess`, `isPreviousData`, `lastReadRevision`, `isReadConfirmed`, `refetch()`. Les options acceptent également
`getPreviousPageParam`, `staleTime`, `cacheTime`, `enabled`,
`retry`, `onSuccess(data)` / `onError`, ainsi que `suspense`,
`useErrorBoundary` et `keepPreviousData` (même sémantique que
`useQuery`).

> Les types de requête infinie (`InfiniteQueryOptions`,
> `InfiniteQueryResult`, `InfiniteData`,
> `InfiniteQueryFunctionContext`) sont exportés depuis la racine
> du paquet.

## `useQueries` — lectures en parallèle {#usequeries--parallel-reads}

Hook autonome. Chaque entrée est une **configuration de requête complète** (`queryKey`
+ `queryFn`, ainsi que toute option par requête) — et non une forme
`{ service, method, args }`. Un paramètre optionnel `combine` réduit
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
`QueryResult`, incluant `isPreviousData`, `lastReadRevision` et
`isReadConfirmed`, et acceptant les entrées passives `{ queryKey, enabled: false }`
sans `queryFn`) ; toutes les requêtes sont lancées en
parallèle. `suspense`, `useErrorBoundary` et `keepPreviousData`
sont respectés **par requête**.

## Suspense + bornes d'erreur {#suspense--error-boundaries}

Il n'existe **pas** de hook `useSuspenseQuery`. Suspense est une **option**
sur les hooks existants — `suspense: true` fait que le hook lève la promesse
de récupération en cours afin que la borne `<Suspense>` la plus proche affiche son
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

`useErrorBoundary` relance une erreur de requête vers la borne d'erreur React
la plus proche au lieu de la renvoyer dans `error`. Elle accepte un
booléen ou un prédicat `(error) => boolean` pour une remontée
sélective :

```tsx
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => (errorStatus(err) ?? err.httpStatus ?? 0) >= 500, // escalate only server errors
});
```

`suspense` et `useErrorBoundary` sont tous deux pris en charge sur `useQuery`,
`useInfiniteQuery` et par requête dans `useQueries`. (Lorsque `suspense`
est activé, les erreurs de requête remontent automatiquement vers la borne d'erreur.)

## `useService` — proxy typé {#useservice--typed-proxy}

Le point d'entrée recommandé. Retourne un proxy où chaque méthode
expose `.call`, `.useQuery` et `.useMutation` :

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

Les types proviennent directement de l'interface importée — aucune synchronisation de schéma,
aucune génération de code, aucune dérive de structure. (`useInfiniteQuery`, `useQueries` et
`useSubscription` sont autonomes — voir leurs sections dédiées.)

### Hook de service personnalisé {#custom-service-hook}

```tsx
import { createServiceHook } from '@omnitron-dev/netron-react';

export const useUsers = createServiceHook<UserService>('users');

function Component() {
  const users = useUsers();
  const { data } = users.getUser.useQuery([id]);
}
```

`createServiceHook(name, defaultOptions?)` est une version curryfiée de `useService`
avec un nom de service — pratique lorsque de nombreux composants sollicitent le même
service.

## Authentification {#authentication}

`@omnitron-dev/netron-react/auth` fournit un contexte d'authentification et des gardes
de route. Créez **un seul** `AuthenticationClient` partagé et passez-le à la fois à
`NetronReactClient({ auth: { client: auth } })` et à `<AuthProvider client={auth} ...>`
afin que les appels RPC sortants transportent le jeton de session et que `NetronReactClient` vide
les requêtes en cache lors de la connexion, de la déconnexion ou du changement de compte (passer `config={...}`
sans `client` partagé isole `AuthProvider` de `NetronReactClient`) :

```tsx
import { AuthenticationClient, LocalTokenStorage } from '@omnitron-dev/netron-browser';
import { NetronReactClient, NetronProvider } from '@omnitron-dev/netron-react';
import { AuthProvider, AuthGuard, GuestGuard, useAuth }
  from '@omnitron-dev/netron-react/auth';

const auth = new AuthenticationClient({
  refreshConfig:    { endpoint: '/auth/refresh' },
  logoutConfig:     { endpoint: '/auth/logout' },
  storage:          new LocalTokenStorage(), // or SessionTokenStorage / MemoryTokenStorage / NoopTokenStorage
  autoRefresh:      true,
  refreshThreshold: 5 * 60_000,
});

const client = new NetronReactClient({
  url:       'https://api.example.com',
  transport: 'http',
  auth:      { client: auth },
});

function App() {
  return (
    <NetronProvider client={client}>
      <AuthProvider
        client={auth}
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

`useAuth()` retourne `{ isAuthenticated, isLoading, user, token, error, login,
logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole,
hasAllRoles }`. (`useUser`, `useIsAuthenticated` et
`useAuthRequired` sont des sélecteurs de commodité.) `AuthProvider` écoute les
événements `cross-tab-sync` de `AuthenticationClient` et extrait `user.roles`
et `user.permissions` directement depuis `AuthContext.roles` / `permissions`.

### Gardes {#guards}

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

Lorsque l'application communique avec plusieurs serveurs Netron — par exemple, un pour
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
      { pattern: 'users',   backend: 'auth' },
      { pattern: 'objects', backend: 'media' },
      { pattern: 'reports', backend: 'analytics' },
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
bloc `shared` (délai d'attente / en-têtes / authentification appliqués à tous les backends) ;
`routing` prend en charge `patterns` ainsi que des tables explicites `services`.

### Hooks sensibles au backend {#backend-aware-hooks}

| Hook | Rôle |
| ---- | ---- |
| `useBackend(name)` | Obtenir le client backend typé par son nom |
| `useBackendConnectionState(name)` | État de connexion par backend |
| `useBackendService(backend, service)` | Service typé issu d'un backend spécifique |
| `useBackendQuery(backend, query)` | Requête ciblant un backend spécifique |
| `useBackendMutation(backend, mutation)` | Mutation ciblant un backend spécifique |
| `useAllBackendsConnected()` | Vrai si et seulement si tous les backends sont connectés |
| `useAnyBackendConnected()` | Vrai si et seulement si au moins un backend est connecté |

### Composants sensibles au backend {#backend-aware-components}

Voir [rendu sensible à la connexion](./multi-backend.md#connection-aware-rendering) pour un exemple fonctionnel avec un seul backend nommé, un groupe de backends requis et une paire à basculement.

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

Le **client** expose les opérations de cache générales ; le
`QueryCache` (via `client.getQueryCache()`) expose les lectures et
écritures par clé.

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
| `invalidateQueries(filters?)` | Marque les requêtes correspondantes comme périmées ; les composants abonnés relancent la récupération |
| `removeQueries(filters?)` | Supprime du cache les requêtes correspondantes |
| `cancelQueries(filters?)` | Interrompt les requêtes correspondantes en cours |
| `prefetchQuery(queryKey, (signal) => ..., { staleTime? })` | Préchauffe le cache sans rendu (déduplique par rapport aux requêtes en cours ; ignore si la file de lecture est pleine) |
| `resetQueryScope()` / `getQueryScopeRevision()` | Vide les caches de requêtes et de mutations et incrémente la révision de portée afin que `<NetronProvider>` remonte les observateurs sans se reconnecter |
| `clear()` | Supprime tout |
| `getQueryCache()` / `getMutationCache()` | Les caches sous-jacents (`getQueryCache().getReadStats()` retourne les compteurs agrégés d'admission en lecture) |
| `getQueryData(queryKey)` / `setQueryData(queryKey, updater)` | Lit ou met à jour fonctionnellement les données en cache directement (en émettant `'queryUpdated'`) |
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

Les filtres prennent la forme d'un objet `QueryFilters` — `{ queryKey?, exact?,
status?, stale?, fetching?, predicate? }` — et **non** d'un simple tableau de clés.
La correspondance partielle des clés est le comportement par défaut :

```tsx
client.invalidateQueries({ queryKey: ['users'] });                       // every users query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });            // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', id], exact: true }); // one
client.invalidateQueries({ stale: true });                               // every stale query
```

## Prise en charge SSR {#ssr-support}

```tsx
// On the server, after running your queries:
const dehydratedState = client.dehydrate();   // synchronous; returns DehydratedState

// Serialize `dehydratedState` into the HTML, then on the client:
const client = createNetronClient({ url });
client.hydrate(dehydratedState);               // a method call, not a config field
```

`client.dehydrate()` et `client.hydrate(dehydratedState)` fonctionnent directement sans
indicateurs SSR supplémentaires (`ssr.enabled` est actuellement inutilisé et `ssr.dehydrateTimeout` n'est
pas encore implémenté). Passez `dehydratedState` à `<NetronProvider>` afin que
`useHydration()` expose l'indicateur d'hydratation pour les composants qui doivent éviter une
discordance d'hydratation au premier rendu. `<NetronProvider>` protège également
l'hydratation de `dehydratedState` contre les changements de portée de requête survenant entre
le rendu initial et l'exécution de l'effet, afin que des données SSR périmées ne soient pas appliquées après une
réinitialisation d'authentification ou de portée.

## Gestion d'état {#state-management}

`netron-react` n'inclut **pas** de bibliothèque d'état généraliste.
(Un ancien module d'atomes `state/` non exporté a été supprimé — il n'existe
pas de sous-chemin `@omnitron-dev/netron-react/state`.) Pour l'état local de l'interface,
utilisez les primitives propres à React ; pour les stores au niveau applicatif, privilégiez
`createPrismStore` / `createPersistedStore` de Prism depuis
`@omnitron-dev/prism/state` (persistance sensible aux versions). L'état serveur
a sa place dans le cache de requêtes, et non dans un
store séparé.

## Outils de développement {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **Ébauché, pas encore affiché.** `NetronDevtools` est actuellement
> un composant de substitution qui rend `null` (l'implémentation complète du panneau est
> en attente). Le sous-chemin `/devtools` exporte également les utilitaires de
> journalisation (`setLogger`, `getLogger`, `setLogLevel`, `log`) ainsi que le
> type `DevToolsConfig`. Ne comptez pas encore sur un panneau visuel
> d'outils de développement.

## Tests {#testing}

`@omnitron-dev/netron-react/test` fournit un fournisseur de test en mémoire
ainsi que des utilitaires de simulation (sans véritable WebSocket / fetch) :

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

`TestNetronProvider` accepte `testConfig` (à partir duquel il construit un
client) ou un `client` que vous avez construit vous-même avec
`createTestClient` — il n'y a pas de prop `services`. Les simulations sont
associées selon la paire `service.method` et répondent par une `response` **statique**
ou une `error` levée ; `delay` est défini par simulation,
`defaultDelay` servant de valeur de repli. Il n'existe pas de forme fonctionnelle par appel,
de sorte qu'une simulation dont la réponse doit dépendre des arguments a sa place dans un
client construit manuellement plutôt qu'ici.

`createMockService<T>(implementations)` est un outil distinct qui
accepte **un seul** argument — l'objet contenant les implémentations des méthodes,
qui peuvent être dynamiques. Il retourne un simple objet bouchon à injecter
là où une instance de service est attendue ; il n'enregistre
rien auprès du fournisseur.

Pour les hooks, `createWrapper(client?, testConfig?)` retourne un
enveloppeur `renderHook` autour du même fournisseur.

Sont également exportés : `createTestClient`, les utilitaires de requête
`waitForQuery` / `createQueryKey`, les utilitaires d'assertion
`expectLoading` / `expectSuccess` / `expectError`, ainsi que les utilitaires de
minuterie `advanceTimersAndFlush` / `nextTick`.

## Sous-chemins {#subpaths}

Le paquet expose exactement ces points d'entrée :

| Sous-chemin | Contenu |
| ----------- | ------- |
| `@omnitron-dev/netron-react` | Racine — client, fournisseur, tous les hooks (`useSensitiveQuery`, `SensitiveQueryOptions`), `QueryRead`, `QueryObserverOptions`, `SubscriptionStatus`, `SubscriptionGap`, `SubscriptionObserver`, `SubscriptionReading`, classes de cache (`QueryCapacityError`, `QueryLimits`), multi-backend, hooks de contexte |
| `@omnitron-dev/netron-react/hooks` | Les hooks isolément (`useQuery`, `useSensitiveQuery`, `useMutation`, …) |
| `@omnitron-dev/netron-react/cache` | `QueryCache`, `MutationCache`, `SubscriptionManager`, `QueryCapacityError`, `QueryLimits`, utilitaires de clés |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`, `useAuth`, gardes (`AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`) |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools` (espace réservé) + assistants de journalisation |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`, `createMockService`, utilitaires de test |

`NetronReactClient`, `MultiBackendProvider`, les hooks multi-backend
et `useService` se trouvent tous sur le point d'entrée **racine** — il n'existe pas
de sous-chemin `/core`, `/service`, `/multi-backend` ou `/state`.

## Bonnes pratiques {#best-practices}

- **Privilégiez `useService` à `useQuery` brut.** Les types découlent de
  l'interface ; les refactorisations sont sûres.
- **Un client par backend.** Traitez-les comme des singletons durables —
  les recréer à chaque rendu détruit le cache et la connexion.
- **Invalidez avec le filtre pertinent le plus large.** Les mutations qui
  affectent plusieurs vues doivent appeler `invalidateQueries({ queryKey })`
  au préfixe partagé le plus large.
- **Utilisez `select` pour extraire des tranches.** Réduit les re-rendus lorsqu'une
  seule partie de `data` change.
- **`keepPreviousData`** pour la pagination ou le filtrage afin que l'interface
  ne clignote pas à vide entre deux clés.
- **Mises à jour optimistes** pour un retour rapide ; restaurez l'état dans
  `onError` ; invalidez dans `onSettled`.
- **`enabled: false`** pour les requêtes conditionnelles — préférable à un
  retour anticipé du composant (préserve le cache et l'ordre des hooks).

## Anti-patrons {#anti-patterns}

- **Appeler `useQuery` dans des boucles ou des conditions.** Règles des hooks
  React — utilisez `useQueries` pour un ensemble dynamique.
- **Stocker les résultats de requête dans l'état du composant.** Annule le
  partage du cache ; lisez plutôt depuis le cache.
- **Chercher un hook `useSuspenseQuery`.** Il n'existe pas —
  passez `suspense: true` à `useQuery`.
- **Passer un tableau de clés nu à `invalidateQueries`.** Il attend un
  objet `QueryFilters` : `{ queryKey: [...] }`.
- **Réessais personnalisés en plus des réessais du fournisseur.** Les réessais
  doublés amplifient la charge en cas d'échec.
- **Monter `<MultiBackendProvider>` par route.** Il s'agit d'un état au niveau
  de l'application — montez-le une seule fois à la racine.
- **Interroger par polling au lieu d'utiliser `useSubscription`** lorsque le serveur
  émet l'événement. Les abonnements sont moins coûteux et plus réactifs.

## Voir aussi {#see-also}

- [netron-browser](./browser.md) — le transport sous-jacent
- [Mise en cache](./caching.md) — fonctionnement interne du cache et invalidation
- [SSR](./ssr.md) — rendu côté serveur et hydratation
- [Tests](./testing.md) — le fournisseur de test et les mocks
- [Multi-backend](./multi-backend.md) — routage multi-serveur
- [Prism](../prism/index.md) — composants d'interface utilisateur associés à ces hooks
- [Présentation du frontend](../overview.md) — vue d'ensemble des trois paquets
