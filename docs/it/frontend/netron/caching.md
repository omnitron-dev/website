---
sidebar_position: 6
id: "it/frontend/netron/caching"
slug: "/it/docs/frontend/netron/caching"
title: "Gestione della cache"
description: "Cache LRU, stale-while-revalidate, invalidazione basata su tag."
locale: "it"
canonicalId: "frontend/netron/caching"
canonicalSha256: "513a04dacbd1db8d"
---

# Gestione della cache {#caching}

netron-browser memorizza in cache le risposte HTTP tramite la sua **interfaccia
HTTP fluente** (`HttpCacheManager`); netron-react aggiunge un livello di query
cache al di sopra con sottoscrizioni React-aware.

## Due livelli di cache {#two-cache-layers}

| Livello | Quando usarlo |
| ------- | ------------- |
| **Cache fluente di netron-browser** (`HttpCacheManager`) | Vanilla JS / web worker / client HTTP non-React |
| **QueryCache di netron-react** | App React — usata da `useQuery` |

Entrambi condividono la stessa semantica per TTL / stale-while-revalidate /
invalidazione tramite tag. Scegline uno — non applicare una doppia cache.

> La cache fluente è opt-in per ogni chiamata (`.cache(...)`) su un servizio
> ottenuto tramite `peer.queryFluentInterface(...)`. Il percorso base
> `createClient()` / `HttpClient` **non** effettua caching — le sue opzioni
> `http.caching` / `http.cacheTTL` sono attualmente inerti.

## QueryCache di netron-react {#netron-react-querycache}

Usata automaticamente da ogni `useQuery` / `useService(...).x.useQuery`:

```tsx
const { data, isLoading, isStale } = users.getUser.useQuery([userId], {
  staleTime:    30_000,
  cacheTime:    5 * 60_000,
  refetchOnWindowFocus:  true,
  refetchOnReconnect:    true,
  refetchInterval:       60_000,
});
```

| Opzione | Predefinito | Significato |
| ------- | ----------- | ----------- |
| `staleTime` | `0` | I dati sono freschi per N ms; finché sono freschi, nessun refetch alla sottoscrizione |
| `cacheTime` | `5 * 60_000` | Rimuove dalla cache N ms dopo lo smontaggio dell'ultimo sottoscrittore |
| `refetchOnMount` | `true` | Esegue il refetch quando un componente viene montato sottoscrivendosi a questa chiave |
| `refetchOnWindowFocus` | `true` | Esegue il refetch quando la scheda riacquista il focus |
| `refetchOnReconnect` | `true` | Esegue il refetch quando WS / rete si riconnette |
| `refetchInterval` | `false` | Refetch periodico in ms (condivide un timer per `(cache, delay, queryKey)` tra gli observer; salta i tick in corso/in coda/in backoff e i valori non validi/`> 2_147_483_647` ms) |
| `refetchIntervalInBackground` | `false` | Continua il polling a intervalli mentre la scheda è nascosta (`document.hidden`) |
| `enabled` | `true` | Salta la query quando è `false` |
| `placeholderData` | — | Valore iniziale prima del primo fetch |
| `select` | — | Trasforma `data` per ogni sottoscrizione |

### Chiave di cache {#cache-key}

Generata a partire da `[service, method, args]`:

```typescript
// All these are the same cache key:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_42']);

// These are different keys:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_43']);
```

Gli argomenti vengono confrontati con deep-equal — `{a:1, b:2}` e `{b:2, a:1}`
corrispondono. Gli helper di basso livello per la corrispondenza delle chiavi e il
batching (`hashQueryKey`, `matchQueryKey`, `matchQueryFilters`, `batchUpdates`,
`deepEqual`, `calculateRetryDelay`, `createAbortSignal`) sono importabili anche
direttamente da `@omnitron-dev/netron-react/cache`.

### Accesso programmatico alla cache {#programmatic-cache-access}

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
      <Button onClick={() => cache.set(['users', 'getUser', 'u_42'], updatedUser)}>
        Patch cached value
      </Button>
      <Button onClick={() => client.clear()}>
        Nuke everything
      </Button>
    </>
  );
}
```

I metodi di filtro in stile TanStack risiedono sul **client**; i metodi di
lettura/scrittura di basso livello risiedono su **QueryCache**
(`client.getQueryCache()`):

| Metodo | Risiede su | Effetto |
| ------ | ---------- | ------- |
| `getQueryCache().get(key)` | cache | Legge i dati in cache senza sottoscriversi |
| `getQueryCache().set(key, data)` | cache | Scrive direttamente in cache e sostituisce le letture in corso per quella chiave |
| `getQueryCache().setError(key, error)` | cache | Registra uno stato di errore esplicito sulla voce della query |
| `getQueryCache().getReadStats()` | cache | Aggrega i contatori di ammissione in lettura (`active`, `queued`, `peak`, `peakQueued`, `started`, `joined`, `rejected`, `cancelled`, `retries`) — senza chiavi, utenti o payload |
| `invalidateQueries(filters)` | client | Contrassegna le query regolari e infinite corrispondenti come stale mantenendo visibili i valori in cache; i sottoscrittori attivi eseguono il refetch (le query infinite aggiornano in ordine le pagine mantenute ed eseguono il commit insieme) |
| `removeQueries(filters)` | client | Rimuove dalla cache |
| `cancelQueries(filters)` | client | Interrompe le query in corso che corrispondono al filtro |
| `prefetchQuery(key, (signal) => ..., opts?)` | client | Precarica la cache senza rendering; si unisce a una lettura già pendente anche quando la coda è piena, altrimenti salta senza allocare stato in cache quando è satura |
| `resetQueryScope()` | client | Incrementa la revisione dello scope delle query (`getQueryScopeRevision()`), svuota le cache di query e mutation e notifica i provider |
| `clear()` | client | Rimuove tutto |

Le scritture dirette (`set`) e l'invalidazione sostituiscono le letture in corso
e segnalano la cancellazione in modo che una risposta tardiva di una richiesta
precedente non possa sovrascrivere lo stato più recente. Le query regolari e le
query infinite archiviano voci di cache separate, mentre i metodi di filtro del
client (`invalidateQueries`, `removeQueries`, `cancelQueries`) individuano
entrambe tramite gli stessi `QueryFilters`.

### Confini di account e permessi {#account-and-permission-boundaries}

Dopo che il trasporto ha completato l'eventuale aggiornamento del token, un
`401` o `403` finale rimuove sia le voci regolari che quelle infinite per quella
chiave di query esatta (incluse le pagine e i cursori mantenuti) ed elimina
qualsiasi copia mostrata tramite `keepPreviousData`. Un'interruzione transitoria
può lasciare visibile l'ultima risposta riuscita, mentre una volta che l'accesso
è stato rifiutato un'interruzione successiva mantiene il risultato vuoto.

Quando il server invia un evento di revoca dell'accesso prima della lettura
successiva, contrassegna immediatamente la chiave interessata:

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` annulla le letture pendenti per quella chiave affinché una risposta
tardiva non possa ripopolarla, e gli observer ignorano `initialData` e
`placeholderData` mentre il rifiuto è in cache fino a una successiva lettura
riuscita o a una scrittura esplicita.

A partire da Omnitron 0.4.42, `NetronReactClient` osserva automaticamente il
proprio `AuthenticationClient` configurato tramite `watchAuthScope` (usando un
`WeakRef` affinché il client non venga trattenuto in memoria) e reimposta le
cache di query e mutation ogni volta che cambia lo scope autenticato (ID
utente, ID sessione, ruoli, permessi, scope, tipo/issuer/audience del token,
token opachi o metadati di contesto non vuoti). I normali refresh del token che
preservano lo stesso scope verificato mantengono intatta la cache.

Quando la tua applicazione cambia un confine di autorizzazione al di fuori del
token di autenticazione stesso (ad esempio un workspace, tenant o
organizzazione attiva), reimposta esplicitamente lo scope della cache senza
chiudere le connessioni di trasporto:

- Chiama `client.resetQueryScope()` su un `NetronReactClient` a backend singolo
  (`<NetronProvider>` imposta la chiave del proprio sottoalbero di contesto su
  `getQueryScopeRevision()` così che gli observer si rimontino in modo pulito
  mentre la proprietà del trasporto resta al di fuori del confine associato alla
  chiave).
- Passa una prop opaca `cacheScope` (una revisione di tenant/org/permessi, mai
  un token) a `<MultiBackendProvider cacheScope={scopeRevision}>`.
- Includi il workspace o tenant attivo nella chiave della query e disabilita
  `keepPreviousData` quando attraversi confini di autorizzazione.
- Usa [`useSensitiveQuery`](./react.md#usesensitivequery) per le viste che
  devono ritirarsi in modo sincrono su `pagehide`, scheda nascosta o perdita di
  focus della finestra. Le varianti sensibili vivono in namespace di cache
  privati isolati dalle normali voci `useQuery` (ed esclusi da `dehydrate()`),
  scadono immediatamente allo smontaggio dell'ultimo observer e vengono comunque
  revocate da `remove(queryKey)`, `invalidate(queryKey)`, `cancelAll` pubblici
  e dai rifiuti di accesso 401/403.

### Letture condivise limitate e cancellazione {#bounded-shared-reads-and-cancellation}

Ogni `QueryCache` applica un `QueryScheduler` per singola cache dopo il
coalescing delle chiavi di query e prima dell'invio RPC. Configura i limiti
tramite `QueryLimits` su `NetronReactClient` (`cache: { maxConcurrent, maxQueued }`)
oppure `<MultiBackendProvider cacheOptions={{ maxConcurrent, maxQueued }}>`:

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

Limiti non validi sollevano `RangeError`. Letture distinte oltre la coda FIFO
vengono rifiutate con `QueryCapacityError` (`retryable === false`), mentre i
tentativi di retry mantengono lo stesso slot di ammissione. `QueryCache` traccia
inoltre i lettori attivi abilitati separatamente dai listener passivi: quando
l'ultimo observer abilitato si smonta o viene disabilitato, una lettura in
background non trattenuta si interrompe dopo un microtask (preservando React
StrictMode e la ri-sottoscrizione dei sibling). I fetch espliciti `refetch()`,
`prefetchQuery()` e `suspense: true` rimangono trattenuti anche dopo lo
smontaggio.

Per aggiornare funzionalmente un valore in cache, esegui prima una lettura e poi
una scrittura:

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### Pattern di filtro {#filter-patterns}

I metodi di filtro del client accettano un oggetto `QueryFilters` —
`{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`.
Per impostazione predefinita `queryKey` effettua una corrispondenza per prefisso;
aggiungi `exact: true` per una corrispondenza esatta.

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

La forma funzionale `predicate` consente di invalidare per età, stato o
qualsiasi condizione personalizzata.

## Stale-while-revalidate {#stale-while-revalidate}

```tsx
users.getUser.useQuery([userId], {
  staleTime: 30_000,
  cacheTime: 5 * 60_000,
});
```

Flusso al montaggio del componente:

```mermaid
flowchart LR
  Mount[Component mounts]
  Mount --> Check{In cache?}
  Check -- no --> Fetch[fetch + return]
  Check -- fresh --> Return[return cached]
  Check -- stale --> Revalidate[return stale + fetch in background]
  Revalidate --> UpdateCache[on success: cache update + re-render]
```

`isStale` è esposto nel risultato — i componenti possono mostrare un discreto
indicatore di "aggiornamento" mentre stale-while-revalidate è in esecuzione.

## Aggiornamenti ottimistici {#optimistic-updates}

```tsx
const updateProfile = users.updateProfile.useMutation({
  onMutate: async (newProfile) => {
    // 1. Cancel any in-flight queries that would clobber the optimistic update
    client.cancelQueries({ queryKey: ['users', 'getUser', userId] });

    // 2. Snapshot the previous value
    const previous = cache.get(['users', 'getUser', userId]);

    // 3. Optimistically update
    cache.set(['users', 'getUser', userId], {
      ...previous,
      ...newProfile,
    });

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
1. **Annulla** per evitare race condition con fetch in corso.
2. **Snapshot** per il rollback.
3. **Scrittura ottimistica** per un feedback immediato nella UI.
4. **Rollback in caso di errore** — ripristina lo snapshot.
5. **Invalida al completamento** — riallinea con lo stato effettivo del server.

## Invalidazione basata su tag {#tag-based-invalidation}

Per i client HTTP non-React, collega un `HttpCacheManager` al peer e assegna
tag alle chiamate tramite il metodo fluente `.cache({ tags })`:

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
  .api.getUser('u_42');

// Later, when user u_42 changes — invalidate by tag.
// (The array form of invalidate() matches tags; a bare string
// matches cache keys, so pass tags as an array.)
cache.invalidate(['user:u_42']);

// Or all pro-tier cached data:
cache.invalidate(['tier:pro']);
```

I tag sono stringhe arbitrarie — pattern tipici:

- `user:<id>` — invalida le query di un singolo utente
- `tenant:<id>` — invalida le query di un singolo tenant
- `entity:<type>` — invalida una singola collezione
- `feature:<flag>` — invalida quando un flag cambia stato

Una singola voce di cache può avere più tag; invalidarne uno qualsiasi rimuove
la voce e scollega le eventuali letture pendenti in corso corrispondenti.
`cache.invalidate()` accetta anche una chiave `RegExp` o una stringa `'prefix*'`
per l'invalidazione basata su pattern.

`HttpCacheManager` espone anche un oggetto `scope` ruotato su `clear()` (che
revoca i riempimenti in corso e reimposta lo scope di deduplicazione),
`getShared(key, fetcher, options, onEntry?, signal?)` per accorpare i miss
concorrenti che condividono policy di cache e tag ordinati corrispondenti, e
l'eviction combinata in ordine di scrittura `maxEntries` + `maxSizeBytes` (le
voci fuori misura aggirano l'archiviazione ed eliminano qualsiasi valore
precedente a quella chiave senza rimuovere voci non correlate). In
`QueryBuilder`, `.dedupe(intentId)` limita la deduplicazione in corso a
`(transport, cacheManager.scope, service, method, intent, optimistic)` (una
scrittura ottimistica viene deduplicata solo con un `.dedupe(intentId)`
esplicito), `.optimistic()` e `.background()` non possono essere combinati e
`.invalidateOn(tags)` invalida i tag una volta in caso di successo all'interno
dello `cacheManager.scope` di origine.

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

Quando l'utente passa il cursore su un link, esegui il prefetch dei dati di
destinazione in modo che la vista venga renderizzata istantaneamente. Il
`fetcher` riceve un `AbortSignal`; `prefetchQuery` si unisce a una lettura già
pendente per la stessa chiave anche se la coda di lettura è piena, altrimenti
salta senza allocare stato in cache (incrementando `getReadStats().rejected`)
quando la capacità è satura.

## Statistiche della cache {#cache-stats}

L'interfaccia fluente `HttpCacheManager` espone statistiche su hit e miss:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Esponile nei devtools o in una dashboard di metriche.

## Parità con React Query {#react-query-parity}

L'API QueryCache di netron-react è intenzionalmente compatibile ad alto livello
con TanStack Query — se hai usato React Query, il modello mentale si trasferisce
direttamente. Le differenze:

- La chiave di cache è `[service, method, args]` e non a formato libero.
- Si appoggia a netron-browser, non a fetch grezze.
- Si sottoscrive tramite gli hook `useService` / `useQuery`; stessa forma.

## Best practice {#best-practices}

- **`staleTime` ≥ 30 s** per la maggior parte delle query di lettura — evita
  refetch superflui.
- **`refetchOnWindowFocus: true`** per dashboard e superfici amministrative —
  mantiene i dati aggiornati al ritorno su una scheda.
- **Aggiornamenti ottimistici** per mutation con feedback rapido — ma invalida
  sempre al completamento per convergere con lo stato del server.
- **Invalida usando la chiave più ampia sensata** dopo le mutation — invalidare
  `['users']` dopo la creazione di un utente copre i chiamanti di `list` +
  `count` + `getUser`.
- **Usa i tag per i client non-React** — più facili da gestire rispetto ai
  pattern di chiavi.
- **Non mettere in cache le chiamate che mutano dati.** `delete` / `update` non
  devono mai leggere dalla cache.

## Anti-pattern {#anti-patterns}

- **`staleTime: 0` ovunque.** Annulla i vantaggi della cache; ogni montaggio
  esegue un refetch.
- **`cacheTime: Infinity`.** La cache cresce senza limite; la prima chiamata
  dopo il ricaricamento della pagina è comunque a freddo.
- **Scritture manuali in cache da più componenti.** Usa l'invalidazione; le
  scritture manuali divergono.
- **Mettere in cache liste paginate senza chiavi dipendenti dalla pagina.**
  `[users, list, {page: 1}]` e `[users, list, {page: 2}]` devono essere chiavi
  separate.
- **Invalidare dopo ogni pressione di tasto.** Applica il debounce o sposta su
  `onBlur`.

## Vedi anche {#see-also}

- [Client browser](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — interfaccia fluent `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Multi-backend](./multi-backend.md) — cache condivisa tra backend
