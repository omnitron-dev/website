---
sidebar_position: 6
id: "it/frontend/netron/caching"
slug: "/it/docs/frontend/netron/caching"
title: "Gestione della cache"
description: "Cache LRU, stale-while-revalidate, invalidazione basata su tag."
locale: "it"
canonicalId: "frontend/netron/caching"
canonicalSha256: "301ea4e9f384857b"
---

# Gestione della cache {#caching}

`netron-browser` memorizza in cache le risposte HTTP tramite la propria **interfaccia HTTP fluente** (`HttpCacheManager`); `netron-react` sovrappone una query cache con sottoscrizioni integrate per React.

## Due livelli di cache {#two-cache-layers}

| Livello | Quando usarlo |
| ------- | ------------- |
| **Cache fluente di netron-browser** (`HttpCacheManager`) | Vanilla JS / web worker / client HTTP non React |
| **QueryCache di netron-react** | App React — utilizzata da `useQuery` |

Entrambi condividono la stessa semantica per TTL, stale-while-revalidate e invalidazione basata su tag. Scegline uno solo — evita la doppia memorizzazione in cache.

> La cache fluente è opt-in per singola chiamata (`.cache(...)`) su un servizio ottenuto tramite `peer.queryFluentInterface(...)`. Il percorso base `createClient()` / `HttpClient` **non** effettua caching — le relative opzioni `http.caching` / `http.cacheTTL` sono attualmente inerti.

## QueryCache di netron-react {#netron-react-querycache}

Utilizzata automaticamente da ogni `useQuery` / `useService(...).x.useQuery`:

```tsx
const { data, isLoading, isStale } = users.getUser.useQuery([userId], {
  staleTime:    30_000,
  cacheTime:    5 * 60_000,
  refetchOnWindowFocus:  true,
  refetchOnReconnect:    true,
  refetchInterval:       60_000,
});
```

| Opzione | Valore predefinito | Significato |
| ------- | ------------------ | ----------- |
| `staleTime` | `0` | I dati rimangono freschi per N ms; finché sono freschi, non viene eseguito alcun refetch alla sottoscrizione |
| `cacheTime` | `5 * 60_000` | Rimuove dalla cache N ms dopo lo smontaggio dell'ultimo subscriber |
| `refetchOnMount` | `true` | Riesegue il fetch quando viene montato un componente che si sottoscrive a questa chiave |
| `refetchOnWindowFocus` | `true` | Riesegue il fetch quando la scheda riacquista il focus |
| `refetchOnReconnect` | `true` | Riesegue il fetch quando il WebSocket o la rete si riconnette |
| `refetchInterval` | `false` | Refetch periodico in ms (salta le chiavi già in corso e i valori non validi o `> 2_147_483_647` ms) |
| `refetchIntervalInBackground` | `false` | Continua il polling a intervalli mentre la scheda è nascosta (`document.hidden`) |
| `enabled` | `true` | Salta la query quando è `false` |
| `placeholderData` | — | Valore iniziale prima del primo fetch |
| `select` | — | Trasforma `data` per ciascuna sottoscrizione |

### Chiave di cache {#cache-key}

Generata da `[service, method, args]`:

```typescript
// All these are the same cache key:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_42']);

// These are different keys:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_43']);
```

Gli argomenti vengono confrontati tramite deep-equality — `{a:1, b:2}` e `{b:2, a:1}` corrispondono. Gli helper di basso livello per il matching delle chiavi e il batching (`hashQueryKey`, `matchQueryKey`, `matchQueryFilters`, `batchUpdates`, `deepEqual`, `calculateRetryDelay`, `createAbortSignal`) sono inoltre importabili direttamente da `@omnitron-dev/netron-react/cache`.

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

I metodi di filtro in stile TanStack risiedono sul **client**; i metodi di lettura/scrittura di basso livello risiedono sulla **QueryCache** (`client.getQueryCache()`):

| Metodo | Risiede su | Effetto |
| ------ | ---------- | ------- |
| `getQueryCache().get(key)` | cache | Legge i dati in cache senza sottoscriversi |
| `getQueryCache().set(key, data)` | cache | Scrive direttamente in cache e sostituisce le letture in corso per quella chiave |
| `getQueryCache().setError(key, error)` | cache | Registra uno stato di errore esplicito sulla voce della query |
| `getQueryCache().getReadStats()` | cache | Aggrega i contatori di ammissione delle letture (`active`, `queued`, `peak`, `peakQueued`, `started`, `joined`, `rejected`, `cancelled`, `retries`) — senza chiavi, utenti o payload |
| `invalidateQueries(filters)` | client | Contrassegna come stale le query normali e infinite corrispondenti mantenendo visibili i valori in cache; i subscriber attivi rieseguono il fetch (le query infinite aggiornano le pagine mantenute in ordine ed effettuano il commit insieme) |
| `removeQueries(filters)` | client | Rimuove dalla cache |
| `cancelQueries(filters)` | client | Interrompe le query in corso che corrispondono al filtro |
| `prefetchQuery(key, (signal) => ..., opts?)` | client | Precarica la cache senza effettuare il rendering; si unisce a una lettura già pendente anche quando la coda è piena, altrimenti salta senza allocare stato in cache quando satura |
| `resetQueryScope()` | client | Incrementa la revisione dello scope della query (`getQueryScopeRevision()`), svuota le cache di query e mutation e notifica i provider |
| `clear()` | client | Rimuove tutto |

Le scritture dirette (`set`) e l'invalidazione sostituiscono le letture in corso e segnalano la cancellazione in modo che una risposta tardiva di una richiesta precedente non possa sovrascrivere lo stato più recente. Le query normali e le query infinite archiviano voci di cache separate, mentre i metodi di filtro del client (`invalidateQueries`, `removeQueries`, `cancelQueries`) corrispondono a entrambe tramite lo stesso `QueryFilters`.

### Confini di account e permessi {#account-and-permission-boundaries}

Dopo che il trasporto ha completato l'eventuale refresh del token, un `401` o `403` finale rimuove sia le voci normali che quelle infinite per quella esatta chiave di query (incluse pagine e cursori mantenuti) ed elimina qualsiasi copia mostrata tramite `keepPreviousData`. Un'interruzione transitoria può lasciare visibile l'ultima risposta riuscita, mentre una volta rifiutato l'accesso un'interruzione successiva mantiene il risultato vuoto.

Quando il server invia un evento di revoca dell'accesso prima della lettura successiva, contrassegna immediatamente la chiave interessata:

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` annulla le letture pendenti per quella chiave in modo che una risposta tardiva non possa ripopolarla, e gli observer ignorano `initialData` e `placeholderData` mentre il rifiuto è memorizzato in cache fino a una successiva lettura riuscita o a una scrittura esplicita.

A partire da Omnitron 0.4.42, `NetronReactClient` osserva automaticamente il proprio `AuthenticationClient` configurato tramite `watchAuthScope` (utilizzando un `WeakRef` affinché il client non venga trattenuto in memoria) e reimposta le cache di query e mutation ogni volta che cambia lo scope autenticato (ID utente, ID sessione, ruoli, permessi, scope, tipo/issuer/audience del token, token opachi o metadati di contesto non vuoti). I normali refresh del token che preservano lo stesso scope verificato mantengono la cache intatta.

Quando la tua applicazione cambia un confine di autorizzazione al di fuori del token di autenticazione stesso (ad esempio un workspace, un tenant o un'organizzazione attiva), reimposta esplicitamente lo scope della cache senza interrompere le connessioni di trasporto:

- Chiama `client.resetQueryScope()` su un `NetronReactClient` a singolo backend (`<NetronProvider>` associa la chiave del proprio sottoalbero di contesto a `getQueryScopeRevision()` in modo che gli observer vengano rimontati in modo pulito mentre la gestione del trasporto rimane esterna al confine della chiave).
- Passa una prop opaca `cacheScope` (una revisione di tenant/organizzazione/permessi, mai un token) a `<MultiBackendProvider cacheScope={scopeRevision}>`.
- Includi il workspace o il tenant attivo nella chiave della query e disabilita `keepPreviousData` quando attraversi confini di autorizzazione.

### Letture condivise limitate e cancellazione {#bounded-shared-reads-and-cancellation}

Ogni `QueryCache` applica un `QueryScheduler` per singola cache dopo il coalescing della chiave di query e prima dell'invio RPC. Configura i limiti tramite `QueryLimits` su `NetronReactClient` (`cache: { maxConcurrent, maxQueued }`) o `<MultiBackendProvider cacheOptions={{ maxConcurrent, maxQueued }}>`:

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

Limiti non validi lanciano `RangeError`. Letture distinte oltre la coda FIFO vengono rifiutate con `QueryCapacityError` (`retryable === false`), mentre i retry mantengono lo stesso slot di ammissione. `QueryCache` tiene inoltre traccia dei lettori attivi abilitati separatamente dai listener passivi: quando l'ultimo observer abilitato viene smontato o disabilitato, una lettura in background non trattenuta viene interrotta dopo un microtask (preservando React StrictMode e la ri-sottoscrizione dei componenti fratelli). I fetch espliciti tramite `refetch()`, `prefetchQuery()` e `suspense: true` restano trattenuti anche dopo lo smontaggio.

Per aggiornare parzialmente un valore in cache in modo funzionale, esegui prima la lettura e poi la scrittura:

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### Pattern di filtraggio {#filter-patterns}

I metodi di filtro del client accettano un oggetto `QueryFilters` — `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`. `queryKey` corrisponde per prefisso per impostazione predefinita; aggiungi `exact: true` per una corrispondenza esatta.

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

La forma funzionale `predicate` consente di invalidare in base all'età, allo stato o a qualsiasi condizione personalizzata.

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

`isStale` è esposto nel risultato — i componenti possono mostrare un discreto indicatore di "aggiornamento" mentre stale-while-revalidate è in esecuzione.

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
1. **Annulla** per evitare race condition con i fetch in corso.
2. **Acquisisci uno snapshot** per l'eventuale rollback.
3. **Scrittura ottimistica** per un feedback immediato nella UI.
4. **Rollback in caso di errore** — ripristina lo snapshot.
5. **Invalida al completamento (`onSettled`)** — risincronizza con la sorgente di verità del server.

## Invalidazione basata su tag {#tag-based-invalidation}

Per i client HTTP non React, collega un `HttpCacheManager` al peer e applica i tag alle chiamate tramite l'interfaccia fluente `.cache({ tags })`:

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
- `entity:<type>` — invalida un'intera collezione
- `feature:<flag>` — invalida quando cambia un feature flag

Una singola voce di cache può avere più tag; l'invalidazione di uno qualsiasi di essi rimuove la voce. `cache.invalidate()` accetta anche una `RegExp` sulla chiave o una stringa `'prefix*'` per l'invalidazione basata su pattern.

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

Quando l'utente passa con il cursore su un link, esegui il prefetch dei dati di destinazione affinché la pagina venga renderizzata istantaneamente. Il `fetcher` riceve un `AbortSignal`; `prefetchQuery` si unisce a una lettura già pendente per la stessa chiave anche se la coda di lettura è piena, altrimenti salta senza allocare stato in cache (incrementando `getReadStats().rejected`) quando la capacità è satura.

## Statistiche della cache {#cache-stats}

L'interfaccia fluente `HttpCacheManager` espone statistiche di hit/miss:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Esponile nei devtools o in una dashboard delle metriche.

## Parità con React Query {#react-query-parity}

L'API `QueryCache` di `netron-react` è progettata intenzionalmente per essere compatibile ad alto livello con TanStack Query — se hai già utilizzato React Query, il modello mentale resta invariato. Le differenze:

- La chiave di cache è `[service, method, args]`, non a formato libero.
- È supportata da `netron-browser`, non da `fetch` grezzo.
- Le sottoscrizioni avvengono tramite gli hook `useService` / `useQuery`; stessa forma.

## Best practice {#best-practices}

- **`staleTime` ≥ 30 s** per la maggior parte delle query di lettura — evita refetch superflui.
- **`refetchOnWindowFocus: true`** per dashboard e interfacce di amministrazione — mantiene i dati aggiornati quando si torna su una scheda.
- **Aggiornamenti ottimistici** per mutation che richiedono un feedback rapido — ma invalida sempre in `onSettled` per convergere con lo stato del server.
- **Invalida utilizzando la chiave più ampia sensata** dopo le mutation — invalidare `['users']` dopo la creazione di un utente copre i chiamanti di `list`, `count` e `getUser`.
- **Usa i tag per i client non React** — sono più facili da gestire rispetto ai pattern sulle chiavi.
- **Non memorizzare in cache chiamate mutanti.** `delete` / `update` non dovrebbero mai leggere dalla cache.

## Anti-pattern {#anti-patterns}

- **`staleTime: 0` ovunque.** Vanifica il caching; ogni montaggio esegue un refetch.
- **`cacheTime: Infinity`.** La cache cresce senza limiti; la prima chiamata dopo il ricaricamento della pagina è comunque a freddo.
- **Scritture manuali in cache da più componenti.** Usa l'invalidazione; le scritture manuali portano a disallineamenti.
- **Caching di liste paginate senza chiavi consapevoli della pagina.** `[users, list, {page: 1}]` e `[users, list, {page: 2}]` devono essere chiavi separate.
- **Invalidazione a ogni pressione di tasto.** Applica il debounce o spostala su `onBlur`.

## Vedi anche {#see-also}

- [Client browser](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — `HttpCacheManager` fluente / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Multi-backend](./multi-backend.md) — cache condivisa tra backend
