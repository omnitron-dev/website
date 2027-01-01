---
sidebar_position: 4
id: "it/frontend/netron/react"
slug: "/it/docs/frontend/netron/react"
title: "netron-react — Binding React"
description: "Binding React di livello produttivo per Netron RPC: hook type-safe, supporto multi-backend e autenticazione."
locale: "it"
canonicalId: "frontend/netron/react"
canonicalSha256: "93eed083fb133c35"
---

# netron-react — Binding React {#netron-react}

`@omnitron-dev/netron-react` è il **livello React opzionale** sopra
[netron-browser](./browser.md). Fornisce binding per React 18+ / 19:
hook type-safe per query, mutazioni, sottoscrizioni e query infinite;
una cache per query e mutazioni; supporto multi-backend; un sistema
di autenticazione con route guard; e scaffolding per i devtools.

> **Installa solo se il tuo frontend utilizza React.** Per Vue / Svelte
> / Solid / Angular / Lit / JS vanilla, usa direttamente
> [`netron-browser`](./browser.md) e incapsula le chiamate nelle
> primitive di reattività del tuo framework.
>
> **Non confonderlo con Netron lato server** in
> `@omnitron-dev/titan/netron`: quello fa parte del framework
> Titan. Questo pacchetto consuma il server tramite
> `netron-browser`.

In un'applicazione con React Server Components, crea il client Netron
all'interno del client component che renderizza il provider. Gli entry point
root, hooks, authentication e i test React mantengono la direttiva client
nel pacchetto pubblicato. Il codice lato server può importare direttamente
`@omnitron-dev/netron-react/cache`, e i consumer CommonJS risolvono gli stessi
export di `@omnitron-dev/netron-protocol` (`TitanError`, `ErrorCode`,
`isRetryableError`) dei consumer ESM.

Verificato rispetto a `packages/netron-react/src/` (livello dati
allineato su tutti e tre gli hook di query; nessuna dipendenza esterna
per il data-fetching).

```bash
pnpm add @omnitron-dev/netron-react @omnitron-dev/netron-browser
```

`netron-browser` è una peer dependency — installali entrambi.

## Il Provider {#provider}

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
restituiscono lo stesso client React. Usa `'websocket'` per un endpoint con
un listener WebSocket Netron. Il valore predefinito solo-React `'auto'`
inizializza HTTP sul server. Nel browser deve completare l'handshake WebSocket
prima di inizializzare HTTP. Consulta [selezione del trasporto](./transports.md#react-transport-selection).

> I nomi dei campi di configurazione sono esatti: si usa `cacheTime` (non `gcTime`)
> e `retry` accetta un semplice numero **oppure** un oggetto `RetryConfig`
> (`{ attempts, initialDelay?, maxDelay?, backoff?, retryCondition? }`) —
> non esiste `maxAttempts`. `defaults` è un oggetto piatto, non
> `{ queryOptions: … }`.

## Panoramica degli hook {#hooks-at-a-glance}

| Hook | Forma | Scopo |
| ---- | ----- | ----- |
| `useQuery` | standalone o proxy | Recupero dati con caching da un metodo di servizio |
| `useSensitiveQuery` | standalone | Lettura privata limitata alla visita che si ritira su `pagehide`/hidden/blur, esclude SSR/dehydration e deduplica il ripristino |
| `useMutation` | standalone o proxy | Chiamata mutante con invalidazione e aggiornamenti ottimistici |
| `useInfiniteQuery` | standalone | Query paginate / basate su cursore |
| `useQueries` | standalone | Query parallele — molte alla volta, con `combine` opzionale |
| `useSubscription` | standalone | Sottoscrizione a eventi live sincronizzata con lo stato React |
| `useService` | — | Proxy di servizio tipizzato con `.call` / `.useQuery` / `.useMutation` per singolo metodo |
| `createServiceHook` | — | `useService` applicato parzialmente (curried) con il nome di un servizio |

Più gli hook di contesto:

| Hook | Scopo |
| ---- | ----- |
| `useNetronClient` / `useNetronClientSafe` | Accesso al client raw dal contesto |
| `useNetronConnection` | Stato reattivo della connessione |
| `useDefaults` | Lettura dei valori predefiniti a livello di provider |
| `useHydration` | Stato di hydration SSR |

> **Proxy vs. standalone.** Il proxy `useService` espone
> `.call`, `.useQuery` e `.useMutation` per ciascun metodo.
> `useInfiniteQuery`, `useQueries` e `useSubscription` sono
> **hook standalone** — non sono metodi sul proxy. Chiamali
> direttamente e costruisci tu stesso `queryKey` / `queryFn` (o `event`).

## `useQuery` — il cavallo di battaglia {#usequery--the-workhorse}

Tramite il proxy tipizzato (consigliato — passa un array posizionale di
argomenti; le opzioni omettono `queryKey`/`queryFn` perché li fornisce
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

Forma standalone — fornisci direttamente `queryKey` + `queryFn`:

```tsx
import { useQuery, useNetronClient } from '@omnitron-dev/netron-react';

const client = useNetronClient();
const { data } = useQuery<User>({
  queryKey: ['users', 'getUser', userId],
  queryFn: ({ signal }) => client.invoke('users', 'getUser', [userId], { signal }),
});
```

Cosa ottieni in risposta (`QueryResult<T>`):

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

### Osservare una lettura accettata (`QueryRead`) {#observing-an-accepted-read}

`useQuery`, `useQueries`, `useInfiniteQuery` e `useSensitiveQuery` estendono
`QueryRead` (`{ lastReadRevision, isReadConfirmed }`):

- `lastReadRevision` parte da `0` e avanza in modo monotono una volta per ogni
  lettura di cache accettata tra tutti gli observer (anche quando i payload o
  i timestamp sono identici).
- `isReadConfirmed` è `true` solo quando il valore mostrato proviene da una
  lettura accettata per la chiave corrente: rimane `true` durante un
  aggiornamento in background fino al primo errore e viene azzerato
  immediatamente al backoff dei retry (`onBackoff`), alle scritture locali in
  cache (`set`/`update`), a `invalidate`, agli errori, agli errori di
  selezione, a `initialData`/`placeholderData`/`keepPreviousData`, agli
  snapshot SSR idratati o quando si accoda una pagina a una infinite query
  invalidata.
- **Observer disabilitati passivi (`QueryObserverOptions`):** `useQuery` e
  `useQueries` consentono `{ queryKey, enabled: false }` **senza** `queryFn`
  per osservare una chiave condivisa senza inviare lavoro RPC (`refetch()`
  senza una `queryFn` restituisce lo snapshot attualmente consolidato).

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

I retry hanno un valore predefinito di 3 tentativi e un limite massimo rigido
di `MAX_RETRIES = 10`. I tentativi si interrompono immediatamente su errori non
ripetibili (`retryable === false`, incluso `QueryCapacityError`), errori di
abort/cancellazione, errori di autenticazione o stati HTTP non ripetibili
(diversi da `ErrorCode.TOO_EARLY` e dai codici ripetibili). Quando un server
restituisce una finestra di retry (`retryAfterMs` o `details.retryAfter`),
`fetchWithRetry` utilizza `retryDelayFloorMs(err)` da
`@omnitron-dev/netron-protocol` per rispettare il valore maggiore tra il
ritardo di backoff e la finestra del server, e rifiuta immediatamente se
l'attesa richiesta supera `maxDelay` o il limite del timer (`2_147_483_647` ms).
Il polling a intervalli condivide un singolo `setInterval` per
`(cache, delay, queryKey)` tra gli observer montati, salta i tick mentre
`fetchStatus === 'fetching'` (incluse letture in coda e attese di backoff dei
retry) e si mette in pausa nelle schede nascoste a meno che non sia impostato
`refetchIntervalInBackground: true`.

### Chiave di cache {#cache-key}

Nella forma proxy la chiave è `[service, method, ...args]`. Due
componenti che chiamano la stessa query condividono i dati; una sola
invalidazione aggiorna entrambi. Nella forma standalone fornisci
direttamente la `queryKey`.

### `keepPreviousData` {#keeppreviousdata}

Quando la `queryKey` cambia (paginazione, filtraggio, cambio di
selezione), continua a mostrare i dati della chiave precedente mentre la
nuova viene caricata invece di svuotare allo stato di caricamento. Il render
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

`isPreviousData` torna a `false` non appena la nuova chiave si risolve, e
`previousDataRef` associa insieme `{ key, data, dataUpdatedAt }` così che i
dati obsoleti vengano revocati immediatamente in caso di errore della chiave,
cambio del client o rimozione dalla cache. Supportato su `useQuery`,
`useInfiniteQuery` e per singola query in `useQueries`. Disabilita
`keepPreviousData` quando attraversi confini di account o permessi, in modo
che lo snapshot di un principal precedente non venga mostrato durante il
caricamento di una vista non autorizzata (vedi
[Caching — confini di account e permessi](./caching.md#account-and-permission-boundaries)).

## `useSensitiveQuery` — letture private limitate alla visita {#usesensitivequery}

Usa `useSensitiveQuery<TData, TError>(options: SensitiveQueryOptions<TData, TError>)`
(esportato da `@omnitron-dev/netron-react` e `@omnitron-dev/netron-react/hooks`,
e riesportato come `useNetronSensitiveQuery` da `@omnitron-dev/prism/netron`)
quando mostri credenziali, codici di recupero, saldi del wallet o altri record
sensibili che non devono rimanere in memoria tra schede nascoste, navigazioni
o cambi di accesso:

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

`SensitiveQueryOptions` accetta `'queryKey' | 'queryFn' | 'enabled' | 'staleTime' | 'select' | 'onSuccess' | 'onError' | 'onSettled'`
più `isSessionActive?: () => boolean`, `clearOnWindowBlur?: boolean`
(predefinito `false`) e `visitKey?: string | number`. I retry automatici
(`retry: false`), il polling, `placeholderData`, `initialData`,
`keepPreviousData`, `refetchOnWindowFocus` e `refetchOnReconnect` sono
volutamente omessi:

- **Barriere SSR e di visibilità:** Restituisce lo stato idle durante SSR,
  quando disabilitato o mentre è nascosto/sfocato (escluso automaticamente da
  `QueryCache.dehydrate()`). Su `pagehide`, `visibilitychange` nascosto o
  `blur` (quando `clearOnWindowBlur: true`, inclusa l'applicazione dei blur
  mancati tramite `document.hasFocus()`), si ritira in modo sincrono tramite
  `flushSync`, elimina le sue voci private in cache e interrompe le letture in
  corso. Una barriera `pagehide` persiste tra gli unmount degli observer e le
  nuove visite fino all'arrivo di `pageshow`.
- **Isolamento di visita e cache:** Memorizza le voci in namespace privati
  della cache identificati da policy, generazione e `visitKey`, isolati dalle
  normali voci `useQuery` con la stessa `queryKey` pubblica e mai popolati al
  mount da un lettore uscente. Le operazioni pubbliche `remove`, `invalidate`,
  `cancelAll` e le revoche 401/403 raggiungono comunque ogni variante sensibile
  attiva corrispondente a quella `queryKey` pubblica.
- **Ripristino deduplicato e `refetch()`:** Il ritorno tramite `pageshow` /
  visible / focus attiva una singola lettura fresca condivisa per cache,
  policy, visita e chiave, indipendentemente da `staleTime`. Chiamare
  `refetch()` ritira in modo sincrono il risultato privato corrente tra gli
  observer condivisi e interrompe qualsiasi lettura precedente prima di
  rieseguire il fetch (un aggiornamento fallito riporta `data` a `undefined`).
  All'ultimo unmount, i risultati completati scadono immediatamente mentre le
  letture in corso mantengono un microtask per la riconnessione di React
  StrictMode.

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
`onSuccess(data, variables, context)`, `onError(error, variables, context)`,
`onSettled(data, error, variables, context)`, `retry`, `retryDelay` e
`invalidateQueries: QueryKey[]` (invalidate in caso di successo).

### Aggiornamenti ottimistici {#optimistic-updates}

La cache si raggiunge tramite `client.getQueryCache()` per letture/scritture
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
sul proxy di servizio). Utilizza i task nativi del protocollo Netron
(`CORE_TASK_SUBSCRIBE`, `CORE_TASK_UNSUBSCRIBE`, `CORE_TASK_EMIT` in ingresso)
alla prima connessione e alla riconnessione, funziona sia sotto
`<NetronProvider>` (ometti `backend`) sia sotto `<MultiBackendProvider>`
(passa `backend` indicando il nome di un backend WebSocket) e consegna gli
argomenti `emit` del server come tupla:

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

`SubscriptionResult`: `data` (ultimo elemento), `history` (elementi ricevuti,
limitati a 100), `isConnected`, `isSubscribed`, `status`
(`SubscriptionStatus`: `'idle' | 'disconnected' | 'pending' | 'accepted' | 'refused' | 'unconfirmed'`),
`generation` (contatore monotono per connessione), `gap` (contatore di eventi
persi), `error`, `unsubscribe()`, `resubscribe()`, `clearHistory()`. Opzioni:
`event` (obbligatorio), `backend` (obbligatorio sotto `MultiBackendProvider`,
vietato sotto `NetronProvider`), `filter`, `transform`, `buffer` (`{ size,
timeout, strategy }`), `enabled`, `onData`, `onGap(reason: SubscriptionGap)`,
`onError`, `onConnect`, `onDisconnect`.

`isSubscribed` e `onConnect` si attivano **solo dopo una risposta del server
`accepted`** (`null`/`undefined` o `{ success: true }`): una risposta negativa
remota imposta `status: 'refused'`, mentre un errore di trasporto/timeout o un
payload non valido imposta `'unconfirmed'`. Chiamare `resubscribe()` ritenta su
richiesta una sottoscrizione rifiutata o non confermata, e annullare la
sottoscrizione cancella gli aggiornamenti bufferizzati dell'hook. Completa una
lettura autorevole per il backend, l'evento, l'ambito di accesso, `generation`
e `gap` correnti prima di sospendere il polling HTTP di fallback.

## `useInfiniteQuery` — paginazione {#useinfinitequery--pagination}

Hook autonomo. Fornisci `queryKey`, una `queryFn` che riceve il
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
`isSuccess`, `isPreviousData`, `lastReadRevision`, `isReadConfirmed`, `refetch()`. Le opzioni accettano anche
`getPreviousPageParam`, `staleTime`, `cacheTime`, `enabled`,
`retry`, `onSuccess(data)` / `onError`, oltre a `suspense`,
`useErrorBoundary` e `keepPreviousData` (stessa semantica di
`useQuery`).

> I tipi per le infinite query (`InfiniteQueryOptions`,
> `InfiniteQueryResult`, `InfiniteData`,
> `InfiniteQueryFunctionContext`) sono esportati dalla root del
> pacchetto.

## `useQueries` — letture parallele {#usequeries--parallel-reads}

Hook autonomo. Ogni voce è una **configurazione completa di query** (`queryKey`
+ `queryFn`, oltre a eventuali opzioni per singola query) — non una forma
`{ service, method, args }`. Un parametro opzionale `combine` riduce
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

Ogni voce è un `QueryObserverResult<T>` (la stessa struttura di
`QueryResult`, inclusi `isPreviousData`, `lastReadRevision` e
`isReadConfirmed`, e accetta voci passive `{ queryKey, enabled: false }`
senza `queryFn`); tutte le query vengono eseguite in
parallelo. `suspense`, `useErrorBoundary` e `keepPreviousData`
sono rispettati **per singola query**.

## Suspense + error boundary {#suspense--error-boundaries}

Non esiste **alcun** hook `useSuspenseQuery`. Suspense è un'**opzione**
sugli hook esistenti — `suspense: true` fa sì che l'hook lanci la
fetch in corso così che il boundary `<Suspense>` più vicino mostri il suo
fallback finché i dati non vengono risolti:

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

`useErrorBoundary` rilancia un errore della query all'error boundary React
più vicino invece di restituirlo in `error`. Accetta un
booleano oppure un predicato `(error) => boolean` per un'escalation
selettiva:

```tsx
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => (errorStatus(err) ?? err.httpStatus ?? 0) >= 500, // escalate only server errors
});
```

Sia `suspense` che `useErrorBoundary` sono supportati su `useQuery`,
`useInfiniteQuery` e per singola query in `useQueries`. (Quando `suspense`
è attivo, gli errori delle query vengono propagati automaticamente all'error boundary.)

## `useService` — proxy tipizzato {#useservice--typed-proxy}

Il punto di ingresso consigliato. Restituisce un proxy in cui ogni metodo
espone `.call`, `.useQuery` e `.useMutation`:

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

I tipi fluiscono dall'interfaccia importata — nessuna sincronizzazione dello schema,
nessun codegen, nessun disallineamento dei tipi. (`useInfiniteQuery`, `useQueries` e
`useSubscription` sono autonomi — consulta le rispettive sezioni.)

### Hook di servizio personalizzato {#custom-service-hook}

```tsx
import { createServiceHook } from '@omnitron-dev/netron-react';

export const useUsers = createServiceHook<UserService>('users');

function Component() {
  const users = useUsers();
  const { data } = users.getUser.useQuery([id]);
}
```

`createServiceHook(name, defaultOptions?)` è `useService` applicato tramite currying
con un nome di servizio — utile quando molti componenti interrogano lo stesso
servizio.

## Autenticazione {#authentication}

`@omnitron-dev/netron-react/auth` fornisce un contesto di autenticazione + guardie di
rotta. Configura il provider con un blocco `config` e un
handler `onLogin` che esegue l'accesso effettivo (ad es. eseguendo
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
`useAuthRequired` sono selettori di comodità.) `AuthProvider` ascolta gli
eventi `cross-tab-sync` da `AuthenticationClient` ed estrae `user.roles`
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

Quando l'app comunica con più server Netron — ad es. uno per
l'identità, uno per i media, uno per l'analytics — usa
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

`MultiBackendClientOptions` accetta anche `defaultBackend` e un
blocco `shared` (timeout / header / autenticazione applicati a tutti i backend);
`routing` supporta `patterns` e mappe esplicite `services`.

### Hook dedicati ai backend {#backend-aware-hooks}

| Hook | Scopo |
| ---- | ----- |
| `useBackend(name)` | Ottiene il client tipizzato del backend per nome |
| `useBackendConnectionState(name)` | Stato della connessione per singolo backend |
| `useBackendService(backend, service)` | Servizio tipizzato da un backend specifico |
| `useBackendQuery(backend, query)` | Query verso un backend specifico |
| `useBackendMutation(backend, mutation)` | Mutation verso un backend specifico |
| `useAllBackendsConnected()` | Vero se e solo se tutti i backend sono connessi |
| `useAnyBackendConnected()` | Vero se e solo se almeno uno è connesso |

### Componenti consapevoli del backend {#backend-aware-components}

Consulta il [rendering basato sullo stato della connessione](./multi-backend.md#connection-aware-rendering) per un esempio funzionante con un singolo backend nominato, un gruppo di backend richiesti e una coppia in failover.

## Rendering basato sullo stato della connessione (singolo backend) {#connection-aware-rendering-single-backend}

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

Il **client** espone le operazioni di cache ad ampio raggio;
`QueryCache` (tramite `client.getQueryCache()`) espone letture/scritture
per singola chiave.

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
| `invalidateQueries(filters?)` | Marca come stale le query corrispondenti; i componenti sottoscritti eseguono un refetch |
| `removeQueries(filters?)` | Rimuove le query corrispondenti dalla cache |
| `cancelQueries(filters?)` | Interrompe le query corrispondenti in corso |
| `prefetchQuery(queryKey, (signal) => ..., { staleTime? })` | Precarica la cache senza rendering (deduplica rispetto alle richieste in corso; salta quando la coda di lettura è piena) |
| `resetQueryScope()` / `getQueryScopeRevision()` | Svuota le cache di query e mutation e incrementa la revisione dello scope in modo che `<NetronProvider>` rimonti gli observer senza riconnettersi |
| `clear()` | Rimuove tutto |
| `getQueryCache()` / `getMutationCache()` | Le cache sottostanti (`getQueryCache().getReadStats()` restituisce i contatori aggregati di ammissione alle letture) |
| `getQueryState(queryKey)` | Legge lo stato completo di una query |
| `dehydrate()` / `hydrate(state)` | SSR (vedi sotto) |

Metodi di `QueryCache` (per letture/scritture dirette in `onMutate`):

| Metodo | Effetto |
| ------ | ------- |
| `get(queryKey)` | Legge i dati in cache senza sottoscriversi |
| `set(queryKey, data, staleTime?)` | Scrive nella cache |
| `invalidate(queryKey)` | Marca una chiave come stale |
| `remove(queryKey)` | Rimuove una chiave |
| `findAll(filters?)` | Elenca le query corrispondenti |
| `cancelAll(filters?)` | Interrompe le query corrispondenti in corso |
| `subscribe(queryKey, observer, cacheTime?)` | Sottoscrizione ai cambiamenti a basso livello |

I filtri sono un oggetto `QueryFilters` — `{ queryKey?, exact?,
status?, stale?, fetching?, predicate? }` — **non** un semplice array
di chiavi. Il matching parziale della chiave è il comportamento predefinito:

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

Imposta `ssr: { enabled: true, dehydrateTimeout? }` nella configurazione del
client per la modalità SSR. `useHydration()` espone il flag di hydration
per i componenti che devono evitare un mismatch di hydration al primo
render. `<NetronProvider>` protegge inoltre l'hydration di `dehydratedState` da
eventuali cambi di query-scope che si verificano tra il render iniziale e l'esecuzione dell'effect, così che
dati SSR obsoleti non vengano applicati dopo un reset dell'autenticazione o dello scope.

## Gestione dello stato {#state-management}

`netron-react` **non** include una libreria di state management generica.
(Un precedente modulo atom `state/` non esportato è stato rimosso — non esiste
alcun subpath `@omnitron-dev/netron-react/state`.) Per lo stato UI locale
usa le primitive proprie di React; per gli store a livello di app preferisci
`createPrismStore` / `createPersistedStore` di Prism da
`@omnitron-dev/prism/state` (persistenza con supporto alle versioni). Lo stato del server
appartiene alla cache delle query, non a uno
store separato.

## Devtools {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **Predisposto, non ancora renderizzato.** `NetronDevtools` è attualmente
> un segnaposto che renderizza `null` (l'implementazione completa del pannello è
> in attesa). Il subpath `/devtools` esporta anche gli helper di logging
> (`setLogger`, `getLogger`, `setLogLevel`, `log`) e il tipo
> `DevToolsConfig`. Non fare ancora affidamento su un pannello devtools
> visivo.

## Testing {#testing}

`@omnitron-dev/netron-react/test` include un provider di test in memoria
+ helper di mock (nessun WebSocket / fetch reale):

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
client) oppure un `client` costruito manualmente con
`createTestClient` — non esiste alcuna prop `services`. I mock vengono
abbinati sulla coppia `service.method` e rispondono con una `response` **statica**
o un `error` lanciato; `delay` è per singolo mock,
`defaultDelay` è il fallback. Non esiste una forma a funzione per singola chiamata,
quindi un mock la cui risposta deve dipendere dagli argomenti va inserito in un
client costruito manualmente anziché qui.

`createMockService<T>(implementations)` è uno strumento separato e
accetta **un** solo argomento — l'oggetto delle implementazioni dei metodi,
che può essere dinamico. Restituisce un semplice oggetto stub da iniettare
dove è prevista un'istanza di servizio; non registra
nulla presso il provider.

Per gli hook, `createWrapper(client?, testConfig?)` restituisce un
wrapper `renderHook` attorno allo stesso provider.

Sono inoltre esportati: `createTestClient`, gli helper per le query
`waitForQuery` / `createQueryKey`, gli helper di asserzione
`expectLoading` / `expectSuccess` / `expectError` e le utility per i timer
`advanceTimersAndFlush` / `nextTick`.

## Subpath {#subpaths}

Il pacchetto espone esattamente questi punti di ingresso:

| Subpath | Contenuto |
| ------- | --------- |
| `@omnitron-dev/netron-react` | Root — client, provider, tutti gli hook (`useSensitiveQuery`, `SensitiveQueryOptions`), `QueryRead`, `QueryObserverOptions`, `SubscriptionStatus`, `SubscriptionGap`, `SubscriptionObserver`, `SubscriptionReading`, classi della cache (`QueryCapacityError`, `QueryLimits`), multi-backend, hook di contesto |
| `@omnitron-dev/netron-react/hooks` | Gli hook in isolamento (`useQuery`, `useSensitiveQuery`, `useMutation`, …) |
| `@omnitron-dev/netron-react/cache` | `QueryCache`, `MutationCache`, `SubscriptionManager`, `QueryCapacityError`, `QueryLimits`, utility per le chiavi |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`, `useAuth`, guardie (`AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`) |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools` (segnaposto) + helper di logging |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`, `createMockService`, utility di test |

`NetronReactClient`, `MultiBackendProvider`, gli hook multi-backend
e `useService` si trovano tutti sull'entry **root** — non esistono
subpath `/core`, `/service`, `/multi-backend` o `/state`.

## Best practice {#best-practices}

- **Preferisci `useService` rispetto a `useQuery` diretto.** I tipi fluiscono
  dall'interfaccia; i refactoring sono sicuri.
- **Un client per backend.** Trattali come singleton a lunga durata —
  ricrearli al render distrugge cache e connessione.
- **Invalida con il filtro più ampio sensato.** Le mutation che
  influenzano più viste dovrebbero chiamare `invalidateQueries({ queryKey })`
  al prefisso condiviso più ampio.
- **Usa `select` per estrarre sottoinsiemi.** Riduce i re-render quando
  cambia solo una parte di `data`.
- **`keepPreviousData`** per paginazione/filtraggio in modo che la UI non
  mostri un lampo vuoto tra una chiave e l'altra.
- **Aggiornamenti ottimistici** per un feedback rapido; esegui il rollback in
  `onError`; invalida in `onSettled`.
- **`enabled: false`** per le query condizionali — meglio di un
  return anticipato dal componente (preserva cache + ordine degli hook).

## Anti-pattern {#anti-patterns}

- **Chiamare `useQuery` dentro cicli/condizioni.** Regole degli hook di
  React — usa `useQueries` per un insieme dinamico.
- **Salvare i risultati delle query nello stato del componente.** Vanifica la
  condivisione della cache; leggi invece dalla cache.
- **Cercare un hook `useSuspenseQuery`.** Non esiste —
  passa `suspense: true` a `useQuery`.
- **Passare un semplice array di chiavi a `invalidateQueries`.** Accetta un
  oggetto `QueryFilters`: `{ queryKey: [...] }`.
- **Retry personalizzati sopra il retry del provider.** I retry raddoppiati
  amplificano il carico in caso di errore.
- **Montare `<MultiBackendProvider>` per singola rotta.** È stato a livello
  di app — montalo una sola volta alla root.
- **Usare il polling invece di `useSubscription`** quando il server emette
  l'evento. Le sottoscrizioni sono più economiche e reattive.

## Vedi anche {#see-also}

- [netron-browser](./browser.md) — il trasporto sottostante
- [Caching](./caching.md) — funzionamento interno della cache e invalidazione
- [SSR](./ssr.md) — rendering lato server e idratazione
- [Test](./testing.md) — il provider di test e i mock
- [Multi-backend](./multi-backend.md) — routing multi-server
- [Prism](../prism/index.md) — componenti UI da abbinare a questi hook
- [Panoramica frontend](../overview.md) — il quadro d'insieme dei tre pacchetti
