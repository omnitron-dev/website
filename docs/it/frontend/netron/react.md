---
sidebar_position: 4
id: "it/frontend/netron/react"
slug: "/it/docs/frontend/netron/react"
title: "Binding React per Netron"
description: "Binding React di livello produttivo per Netron RPC — hook type-safe, supporto multi-backend e autenticazione."
locale: "it"
canonicalId: "frontend/netron/react"
canonicalSha256: "3cd6cc73797288ad"
---

# netron-react — Binding React {#netron-react}

`@omnitron-dev/netron-react` è il **livello React opzionale** basato su
[netron-browser](./browser.md). Fornisce binding per React 18+ / 19:
hook type-safe per query, mutazioni, sottoscrizioni e query infinite;
una cache per query e mutazioni; supporto multi-backend; un sistema di
autenticazione con route guard; e lo scaffolding per i devtools.

> **Installalo solo se il tuo frontend usa React.** Per Vue / Svelte
> / Solid / Angular / Lit / vanilla JS — usa direttamente
> [`netron-browser`](./browser.md) e incapsula le chiamate nelle
> primitive di reattività del tuo framework.
>
> **Non confonderlo con la versione lato server di Netron** disponibile in
> `@omnitron-dev/titan/netron` — quella fa parte del framework Titan.
> Questo pacchetto interagisce con il server tramite `netron-browser`.

In un'applicazione React Server Components, crea il client Netron
all'interno del componente client che renderizza il provider. Gli entry
point root, hooks, autenticazione e test React mantengono la direttiva
client nel pacchetto pubblicato. Il codice lato server può importare
direttamente `@omnitron-dev/netron-react/cache`, e i consumer CommonJS
risolvono gli stessi export di `@omnitron-dev/netron-protocol`
(`TitanError`, `ErrorCode`, `isRetryableError`) dei consumer ESM.

Verificato rispetto a `packages/netron-react/src/` (livello dati
allineato su tutti e tre gli hook di query; nessuna dipendenza esterna
per il data fetching).

```bash
pnpm add @omnitron-dev/netron-react @omnitron-dev/netron-browser
```

`netron-browser` è una peer dependency — installali entrambi.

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
restituiscono lo stesso client React. Usa `'websocket'` per un endpoint
con un listener WebSocket Netron. Il valore predefinito `'auto'` (solo
React) inizializza HTTP lato server; nel browser deve completare
l'handshake WebSocket prima di inizializzare HTTP. Consulta
[selezione del trasporto](./transports.md#react-transport-selection).

> I nomi dei campi di configurazione sono esatti: è `cacheTime` (non
> `gcTime`), e `retry` accetta un numero semplice **oppure** un oggetto
> `RetryConfig` (`{ attempts, initialDelay?, maxDelay?, backoff?,
> retryCondition? }`) — non esiste `maxAttempts`. `defaults` è un
> oggetto piatto, non `{ queryOptions: … }`.

## Panoramica degli hook {#hooks-at-a-glance}

| Hook | Forma | Scopo |
| ---- | ----- | ----- |
| `useQuery` | standalone o proxy | Recupero dati con cache da un metodo del servizio |
| `useSensitiveQuery` | standalone | Lettura privata legata alla visita che si ritira su `pagehide`/hidden/blur, esclude SSR/deidratazione e deduplica il ripristino |
| `useMutation` | standalone o proxy | Chiamata di mutazione con invalidazione + aggiornamenti ottimistici |
| `useInfiniteQuery` | standalone | Query paginate / basate su cursore |
| `useQueries` | standalone | Query in parallelo — molte insieme, `combine` opzionale |
| `useSubscription` | standalone | Sottoscrizione a eventi live sincronizzata con lo stato React |
| `useService` | — | Proxy tipizzato del servizio con `.call` / `.useQuery` / `.useMutation` per metodo |
| `createServiceHook` | — | `useService` applicato parzialmente con il nome di un servizio |

Inoltre, gli hook di contesto:

| Hook | Scopo |
| ---- | ----- |
| `useNetronClient` / `useNetronClientSafe` | Accede al client raw dal contesto |
| `useNetronConnection` | Stato reattivo della connessione |
| `useDefaults` | Legge i valori predefiniti a livello di provider |
| `useHydration` | Stato di idratazione SSR |

> **Proxy vs. standalone.** Il proxy `useService` espone `.call`,
> `.useQuery` e `.useMutation` per ogni metodo. `useInfiniteQuery`,
> `useQueries` e `useSubscription` sono **hook standalone** — non sono
> metodi del proxy. Chiamali direttamente e costruisci tu stesso
> `queryKey` / `queryFn` (oppure `event`).

## `useQuery` — il fulcro delle query {#usequery--the-workhorse}

Tramite il proxy tipizzato (consigliato — passa un array di argomenti
posizionali; le opzioni omettono `queryKey`/`queryFn` perché li fornisce
il proxy):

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

Forma standalone — fornisci tu stesso `queryKey` + `queryFn`:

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

### Opzioni delle query {#query-options}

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

I tentativi di ripetizione sono predefiniti a 3 e hanno un limite massimo
assoluto di `MAX_RETRIES = 10`. I tentativi si interrompono immediatamente
in caso di errori non ripetibili (`retryable === false`, incluso
`QueryCapacityError`), errori di interruzione/cancellazione, errori di
autenticazione o stati HTTP non ripetibili (diversi da
`ErrorCode.TOO_EARLY` e dai codici ripetibili). Quando un server
restituisce una finestra di attesa (`retryAfterMs` o
`details.retryAfter`), `fetchWithRetry` utilizza `retryDelayFloorMs(err)`
da `@omnitron-dev/netron-protocol` per rispettare il valore maggiore tra
il ritardo di backoff e la finestra indicata dal server, e rifiuta
immediatamente se l'attesa richiesta supera `maxDelay` o il limite del
timer (`2_147_483_647` ms). Il polling ad intervalli condivide un unico
`setInterval` per `(cache, delay, queryKey)` tra gli osservatori montati,
salta i tick mentre `fetchStatus === 'fetching'` (incluse le letture in
coda e le attese di backoff tra tentativi) e va in pausa nelle schede
nascoste a meno che non sia impostato `refetchIntervalInBackground: true`.

### Chiave di cache {#cache-key}

Nella forma proxy la chiave è `[service, method, ...args]`. Due
componenti che invocano la stessa query condividono i dati; una singola
invalidazione li aggiorna entrambi. Nella forma standalone fornisci
direttamente la `queryKey`.

### `keepPreviousData` {#keeppreviousdata}

Quando la `queryKey` cambia (paginazione, filtri, cambio di selezione),
continua a mostrare i dati della chiave precedente mentre la nuova viene
caricata, invece di tornare allo stato di caricamento vuoto. Il render
mantenuto è contrassegnato da `isPreviousData: true`:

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

`isPreviousData` torna a `false` non appena la nuova chiave viene
risolta. È supportato su `useQuery`, `useInfiniteQuery` e per singola
query in `useQueries`. Disattiva `keepPreviousData` quando si attraversano
confini di account o permessi, in modo che lo snapshot di un'identità
precedente non venga mostrato durante il caricamento di una vista non
autorizzata (vedi
[Caching — confini di account e permessi](./caching.md#account-and-permission-boundaries)).

## `useSensitiveQuery` — letture private legate alla visita {#usesensitivequery}

Usa `useSensitiveQuery<TData, TError>(options: SensitiveQueryOptions<TData, TError>)`
(esportato da `@omnitron-dev/netron-react` e
`@omnitron-dev/netron-react/hooks`, e riesportato come
`useNetronSensitiveQuery` da `@omnitron-dev/prism/netron`) quando mostri
credenziali, codici di recupero, saldi di wallet o altri record sensibili
che non devono permanere in memoria tra schede nascoste, navigazioni o
cambi di accesso:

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

`SensitiveQueryOptions` accetta
`'queryKey' | 'queryFn' | 'enabled' | 'staleTime' | 'select' | 'onSuccess' | 'onError' | 'onSettled'`
più `isSessionActive?: () => boolean`, `clearOnWindowBlur?: boolean`
(predefinito `false`) e `visitKey?: string | number`. I retry automatici
(`retry: false`), il polling, `placeholderData`, `initialData`,
`keepPreviousData`, `refetchOnWindowFocus` e `refetchOnReconnect` sono
omessi deliberatamente:

- **Barriere SSR e di visibilità:** Restituisce lo stato idle durante
  l'SSR, quando disabilitato o mentre la pagina è nascosta/priva di focus
  (escluso automaticamente da `QueryCache.dehydrate()`). Su `pagehide`,
  `visibilitychange` verso nascosto o `blur` (quando
  `clearOnWindowBlur: true`, inclusa la verifica di eventi blur mancati
  tramite `document.hasFocus()`), si ritira in modo sincrono tramite
  `flushSync`, elimina le proprie voci di cache private e interrompe le
  letture in corso. Una barriera `pagehide` persiste tra smontaggi di
  osservatori e nuove visite fino all'arrivo di `pageshow`.
- **Isolamento di visita e cache:** Memorizza le voci in namespace di
  cache privati indicizzati per policy, generazione e `visitKey`, isolati
  dalle normali voci di `useQuery` con la stessa `queryKey` pubblica, e
  non viene mai precaricato al mount da un lettore uscente. Le chiamate
  pubbliche `remove`, `invalidate`, `cancelAll` e le revoche 401/403
  raggiungono comunque ogni variante sensibile attiva corrispondente a
  quella `queryKey` pubblica.
- **Ripristino deduplicato e `refetch()`:** Il ritorno tramite
  `pageshow` / visibile / focus avvia una singola lettura aggiornata
  condivisa per cache, policy, visita e chiave, indipendentemente da
  `staleTime`. La chiamata a `refetch()` ritira in modo sincrono il
  risultato privato corrente tra gli osservatori condivisi e interrompe
  eventuali letture precedenti prima di rieffettuare il fetch (un
  aggiornamento fallito reimposta `data` a `undefined`). All'ultimo
  smontaggio, i risultati completati scadono immediatamente mentre le
  letture in volo restano attive per un microtask per consentire la
  riconnessione di React StrictMode.

## `useMutation` — per le scritture {#usemutation--for-writes}

Tramite il proxy (la `mutationFn` viene fornita automaticamente;
l'argomento di `mutate` è l'argomento del metodo):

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
| `mutate(variables)` | Mutazione fire-and-forget |
| `mutateAsync(variables)` | Restituisce una `Promise` del risultato |
| `isLoading` | Attualmente in esecuzione (**non** `isPending`) |
| `isIdle` / `isSuccess` / `isError` | Flag di stato |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | Risultato, errore, ultime variabili |
| `context` | Valore restituito da `onMutate` |
| `reset()` | Ripristina lo stato a idle |

Opzioni: `mutationFn` (solo standalone), `mutationKey`, `onMutate`,
`onSuccess(data, variables, context)`, `onError(error, variables,
context)`, `onSettled(data, error, variables, context)`, `retry`,
`retryDelay` e `invalidateQueries: QueryKey[]` (invalidate in caso di
successo).

### Aggiornamenti ottimistici {#optimistic-updates}

La cache è accessibile tramite `client.getQueryCache()` per letture e
scritture dirette (`get` / `set`), mentre il client stesso espone gli
helper `*Queries` (`cancelQueries`, `invalidateQueries`):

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

`useSubscription` è un hook **standalone basato su eventi** (non è un
metodo del proxy del servizio). Sottoscriviti a un evento nominato del
server trasmesso su WebSocket:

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

`SubscriptionResult`: `data` (ultimo elemento), `history` (elementi
ricevuti, limitata a 100), `isConnected`, `isSubscribed`, `error`,
`unsubscribe()`, `resubscribe()`, `clearHistory()`. Opzioni: `event`
(obbligatorio), `filter`, `transform`, `buffer` (`{ size, timeout,
strategy }`), `enabled`, `onData`, `onError`, `onConnect`,
`onDisconnect`. Il gestore delle sottoscrizioni React registra nuovamente
gli eventi dopo la riconnessione WebSocket. Recupera gli eventi persi dal
cursore del servizio o tramite uno snapshot aggiornato.

## `useInfiniteQuery` — paginazione {#useinfinitequery--pagination}

Hook standalone. Fornisci `queryKey`, una `queryFn` che riceve il
`pageParam` tipizzato, `getNextPageParam` e `initialPageParam`:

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
`isSuccess`, `isPreviousData`, `refetch()`. Le opzioni accettano anche
`getPreviousPageParam`, `staleTime`, `cacheTime`, `enabled`, `retry`,
`onSuccess(data)` / `onError`, più `suspense`, `useErrorBoundary` e
`keepPreviousData` (con la stessa semantica di `useQuery`).

> I tipi delle query infinite (`InfiniteQueryOptions`,
> `InfiniteQueryResult`, `InfiniteData`,
> `InfiniteQueryFunctionContext`) sono esportati dalla root del pacchetto.

## `useQueries` — letture in parallelo {#usequeries--parallel-reads}

Hook standalone. Ogni voce è una **configurazione completa di query**
(`queryKey` + `queryFn`, più eventuali opzioni per singola query) — non
una struttura `{ service, method, args }`. Un parametro `combine`
opzionale riduce i risultati in un valore personalizzato:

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

Ogni elemento è un `QueryObserverResult<T>` (la stessa struttura di
`QueryResult`, incluso `isPreviousData`); tutte le query vengono eseguite
in parallelo. `suspense`, `useErrorBoundary` e `keepPreviousData` sono
rispettati **per singola query**.

## Suspense ed error boundary {#suspense--error-boundaries}

Non esiste **alcun** hook `useSuspenseQuery`. Suspense è un'**opzione**
degli hook esistenti — `suspense: true` fa sì che l'hook lanci il fetch in
corso affinché il boundary `<Suspense>` più vicino mostri il proprio
fallback fino alla risoluzione dei dati:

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

`useErrorBoundary` rilancia un errore della query al più vicino error
boundary React anziché restituirlo in `error`. Accetta un booleano o un
predicato `(error) => boolean` per un'escalation selettiva:

```tsx
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => (errorStatus(err) ?? err.httpStatus ?? 0) >= 500, // escalate only server errors
});
```

Sia `suspense` che `useErrorBoundary` sono supportati su `useQuery`,
`useInfiniteQuery` e per singola query in `useQueries`. (Quando
`suspense` è attivo, gli errori delle query vengono propagati
automaticamente all'error boundary.)

## `useService` — proxy tipizzato {#useservice--typed-proxy}

Il punto di ingresso consigliato. Restituisce un proxy in cui ogni metodo
espone `.call`, `.useQuery` e `.useMutation`:

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

I tipi fluiscono dall'interfaccia importata: nessuna sincronizzazione di schemi,
nessuna generazione di codice, nessuna deriva della struttura. (`useInfiniteQuery`, `useQueries` e
`useSubscription` sono standalone: consulta le relative sezioni.)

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
con un nome di servizio — utile quando molti componenti interrogano lo stesso
servizio.

## Autenticazione {#authentication}

`@omnitron-dev/netron-react/auth` fornisce un contesto di autenticazione e le
guardie per le rotte. Configura il provider con un blocco `config` e un
gestore `onLogin` che esegue l'accesso vero e proprio (ad esempio eseguendo
il tuo core-task di autenticazione Netron) e restituisce un `AuthResult`:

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
hasAllRoles }`. (`useUser`, `useIsAuthenticated` e
`useAuthRequired` sono selettori di utilità.) `AuthProvider` ascolta gli
eventi `cross-tab-sync` provenienti da `AuthenticationClient` ed estrae `user.roles`
e `user.permissions` direttamente da `AuthContext.roles` / `permissions`.

### Guardie {#guards}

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

Guardie esportate: `AuthGuard`, `GuestGuard`, `RoleGuard`,
`PermissionGuard`, `Show`, `Hide`.

## Supporto multi-backend {#multi-backend-support}

Quando l'applicazione comunica con più server Netron — ad esempio uno per
l'identità, uno per i media, uno per l'analitica — usa
`createMultiBackendClient` (da **netron-browser**) +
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
`shared` (timeout / header / auth applicati a tutti i backend);
`routing` supporta `patterns` e mappe esplicite `services`.

### Hook consapevoli del backend {#backend-aware-hooks}

| Hook | Scopo |
| ---- | ----- |
| `useBackend(name)` | Ottiene il client tipizzato del backend per nome |
| `useBackendConnectionState(name)` | Stato della connessione per singolo backend |
| `useBackendService(backend, service)` | Servizio tipizzato da un backend specifico |
| `useBackendQuery(backend, query)` | Query su un backend specifico |
| `useBackendMutation(backend, mutation)` | Mutation su un backend specifico |
| `useAllBackendsConnected()` | True se e solo se tutti i backend sono connessi |
| `useAnyBackendConnected()` | True se e solo se almeno uno è connesso |

### Componenti consapevoli del backend {#backend-aware-components}

Consulta [rendering consapevole della connessione](./multi-backend.md#connection-aware-rendering) per un esempio funzionante con un singolo backend denominato, un gruppo di backend richiesti e una coppia in failover.

## Rendering consapevole della connessione (singolo backend) {#connection-aware-rendering-single-backend}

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

Il **client** espone le operazioni di cache ad alto livello;
`QueryCache` (tramite `client.getQueryCache()`) espone le operazioni di
lettura/scrittura per singola chiave.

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
| `invalidateQueries(filters?)` | Contrassegna le query corrispondenti come obsolete; i componenti iscritti eseguono il refetch |
| `removeQueries(filters?)` | Rimuove dalla cache le query corrispondenti |
| `cancelQueries(filters?)` | Interrompe le query corrispondenti in corso |
| `prefetchQuery(queryKey, (signal) => ..., { staleTime? })` | Preriscalda la cache senza eseguire il rendering (deduplica rispetto alle richieste in corso; salta l'operazione quando la coda di lettura è piena) |
| `resetQueryScope()` / `getQueryScopeRevision()` | Svuota le cache delle query e delle mutation e incrementa la revisione dello scope in modo che `<NetronProvider>` rimonti gli observer senza riconnettersi |
| `clear()` | Elimina tutto |
| `getQueryCache()` / `getMutationCache()` | Le cache sottostanti (`getQueryCache().getReadStats()` restituisce i contatori aggregati di ammissione in lettura) |
| `getQueryState(queryKey)` | Legge lo stato completo di una query |
| `dehydrate()` / `hydrate(state)` | SSR (vedi sotto) |

Metodi di `QueryCache` (per letture/scritture dirette in `onMutate`):

| Metodo | Effetto |
| ------ | ------- |
| `get(queryKey)` | Legge i dati in cache senza sottoscriversi |
| `set(queryKey, data, staleTime?)` | Scrive nella cache |
| `invalidate(queryKey)` | Contrassegna una singola chiave come obsoleta |
| `remove(queryKey)` | Rimuove una singola chiave |
| `findAll(filters?)` | Elenca le query corrispondenti |
| `cancelAll(filters?)` | Interrompe le query corrispondenti in corso |
| `subscribe(queryKey, observer, cacheTime?)` | Sottoscrizione alle modifiche a basso livello |

I filtri sono un oggetto `QueryFilters` — `{ queryKey?, exact?,
status?, stale?, fetching?, predicate? }` — **non** un semplice array di
chiavi. La corrispondenza parziale delle chiavi è il comportamento predefinito:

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

Imposta `ssr: { enabled: true, dehydrateTimeout? }` nella configurazione
del client per la modalità SSR. `useHydration()` espone il flag di idratazione
per i componenti che devono evitare un mismatch di idratazione al primo
render. `<NetronProvider>` protegge inoltre l'idratazione di `dehydratedState`
da eventuali modifiche allo scope delle query che si verificano tra il render iniziale e l'esecuzione dell'effect,
così da non applicare dati SSR obsoleti dopo un reset dell'autenticazione o dello scope.

## Gestione dello stato {#state-management}

`netron-react` **non** include una libreria di gestione dello stato generica.
(Un precedente modulo di atomi `state/` non esportato è stato rimosso: non esiste
alcun sottopercorso `@omnitron-dev/netron-react/state`.) Per lo stato locale della UI
usa le primitive native di React; per gli store a livello di applicazione preferisci
`createPrismStore` / `createPersistedStore` di Prism da
`@omnitron-dev/prism/state` (persistenza consapevole della versione). Lo stato del server
appartiene alla cache delle query, non a uno
store separato.

## Devtools {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **Predisposto, non ancora renderizzato.** `NetronDevtools` è attualmente
> un segnaposto che restituisce `null` (l'implementazione completa del pannello è
> in sospeso). Il sottopercorso `/devtools` esporta anche gli helper di
> logging (`setLogger`, `getLogger`, `setLogLevel`, `log`) e il tipo
> `DevToolsConfig`. Non fare ancora affidamento su un pannello devtools
> visivo.

## Testing {#testing}

`@omnitron-dev/netron-react/test` fornisce un provider di test in memoria
e helper per i mock (senza WebSocket o fetch reali):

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

`TestNetronProvider` accetta `testConfig` (da cui costruisce un
client) oppure un `client` creato manualmente con
`createTestClient` — non esiste alcuna prop `services`. I mock vengono
abbinati alla coppia `service.method` e rispondono con una `response` **statica**
o un `error` sollevato; `delay` è specifico per ogni mock,
mentre `defaultDelay` funge da fallback. Non esiste una forma a funzione per singola chiamata,
quindi un mock la cui risposta deve dipendere dagli argomenti va inserito in un
client costruito manualmente anziché qui.

`createMockService<T>(implementations)` è uno strumento separato e
accetta **un solo** argomento: l'oggetto delle implementazioni dei metodi,
che possono essere dinamiche. Restituisce un semplice oggetto stub da iniettare
dove è attesa un'istanza di servizio; non registra
nulla nel provider.

Per gli hook, `createWrapper(client?, testConfig?)` restituisce un
wrapper per `renderHook` basato sullo stesso provider.

Sono inoltre esportati: `createTestClient`, gli helper per le query
`waitForQuery` / `createQueryKey`, gli helper di asserzione
`expectLoading` / `expectSuccess` / `expectError` e le utility per i
timer `advanceTimersAndFlush` / `nextTick`.

## Sottopercorsi {#subpaths}

Il pacchetto espone esattamente questi punti di ingresso:

| Sottopercorso | Contenuti |
| ------------- | --------- |
| `@omnitron-dev/netron-react` | Root — client, provider, tutti gli hook (`useSensitiveQuery`, `SensitiveQueryOptions`), classi della cache (`QueryCapacityError`, `QueryLimits`), multi-backend, hook di contesto |
| `@omnitron-dev/netron-react/hooks` | Gli hook in isolamento (`useQuery`, `useSensitiveQuery`, `useMutation`, …) |
| `@omnitron-dev/netron-react/cache` | `QueryCache`, `MutationCache`, `SubscriptionManager`, `QueryCapacityError`, `QueryLimits`, utility per le chiavi |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`, `useAuth`, guardie (`AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`) |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools` (segnaposto) + helper di logging |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`, `createMockService`, utility di test |

`NetronReactClient`, `MultiBackendProvider`, gli hook multi-backend
e `useService` si trovano tutti nel punto di ingresso **root** — non esistono
sottopercorsi `/core`, `/service`, `/multi-backend` o `/state`.

## Best practice {#best-practices}

- **Preferisci `useService` rispetto a `useQuery` diretto.** I tipi fluiscono
  dall'interfaccia; i refactoring sono sicuri.
- **Un client per backend.** Trattali come singleton di lunga durata:
  ricrearli al render distrugge la cache e la connessione.
- **Invalida con il filtro ragionevolmente più ampio.** Le mutation che
  influenzano più viste dovrebbero chiamare `invalidateQueries({ queryKey })`
  sul prefisso condiviso più ampio.
- **Usa `select` per estrarre porzioni di dati.** Riduce i re-render quando
  cambia solo una parte di `data`.
- **`keepPreviousData`** per la paginazione e il filtraggio, così che la UI non
  mostri uno sfarfallio vuoto tra una chiave e l'altra.
- **Aggiornamenti ottimistici** per un feedback rapido; esegui il rollback in
  `onError`; invalida in `onSettled`.
- **`enabled: false`** per le query condizionali: meglio di un
  return anticipato nel componente (preserva la cache e l'ordine degli hook).

## Anti-pattern {#anti-patterns}

- **Chiamare `useQuery` dentro cicli o condizioni.** Regole degli hook di
  React: usa `useQueries` per un insieme dinamico.
- **Salvare i risultati delle query nello stato del componente.** Vanifica la
  condivisione della cache; leggi invece direttamente dalla cache.
- **Cercare un hook `useSuspenseQuery`.** Non esiste:
  passa `suspense: true` a `useQuery`.
- **Passare un semplice array di chiavi a `invalidateQueries`.** Accetta un
  oggetto `QueryFilters`: `{ queryKey: [...] }`.
- **Retry personalizzati sopra quelli del provider.** I tentativi raddoppiati
  amplificano il carico dovuto ai guasti.
- **Montare `<MultiBackendProvider>` per singola rotta.** È uno stato a livello
  di applicazione: montalo una sola volta alla radice.
- **Fare polling invece di usare `useSubscription`** quando il server emette
  l'evento. Le sottoscrizioni sono più leggere e più reattive.

## Vedi anche {#see-also}

- [netron-browser](./browser.md) — il trasporto sottostante
- [Caching](./caching.md) — funzionamento interno della cache e invalidazione
- [SSR](./ssr.md) — rendering lato server e idratazione
- [Testing](./testing.md) — il provider di test e i mock
- [Multi-backend](./multi-backend.md) — routing multi-server
- [Prism](../prism/index.md) — componenti UI che si integrano con questi hook
- [Panoramica frontend](../overview.md) — il quadro d'insieme dei tre pacchetti
