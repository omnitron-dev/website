---
sidebar_position: 6
id: "it/frontend/netron/caching"
slug: "/it/docs/frontend/netron/caching"
title: "Gestione della cache"
description: "Cache LRU, strategia stale-while-revalidate, invalidazione basata su tag."
locale: "it"
canonicalId: "frontend/netron/caching"
canonicalSha256: "f693e04b7bcd3f4d"
---

# Gestione della cache {#caching}

netron-browser memorizza nella cache le risposte HTTP tramite la sua **interfaccia HTTP fluente** (`HttpCacheManager`); netron-react aggiunge un livello di query cache al di sopra, con sottoscrizioni integrate con React.

## Due livelli di cache {#two-cache-layers}

| Livello | Quando usarlo |
| ------- | ------------- |
| **Cache fluente di netron-browser** (`HttpCacheManager`) | Vanilla JS / web worker / client HTTP non React |
| **QueryCache di netron-react** | App React — utilizzato da `useQuery` |

Entrambi condividono la stessa semantica per TTL, stale-while-revalidate e invalidazione tramite tag. Scegline uno solo — evita la doppia memorizzazione in cache.

> La cache fluente è opt-in per singola chiamata (`.cache(...)`) su un servizio ottenuto tramite `peer.queryFluentInterface(...)`. Il percorso base `createClient()` / `HttpClient` **non** effettua caching — le relative opzioni `http.caching` / `http.cacheTTL` sono attualmente inerti.

## QueryCache di netron-react {#netron-react-querycache}

Utilizzato automaticamente da ogni `useQuery` / `useService(...).x.useQuery`:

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
| `staleTime` | `0` | I dati sono considerati freschi per N ms; finché sono freschi, nessun refetch alla sottoscrizione |
| `cacheTime` | `5 * 60_000` | Rimuove dalla cache N ms dopo lo smontaggio dell'ultimo sottoscrittore |
| `refetchOnMount` | `true` | Esegue il refetch quando un componente viene montato e si sottoscrive a questa chiave |
| `refetchOnWindowFocus` | `false` | Esegue il refetch quando la scheda riacquista il focus |
| `refetchOnReconnect` | `true` | Esegue il refetch alla riconnessione di WS / rete |
| `refetchInterval` | `false` | Refetch periodico in ms |
| `enabled` | `true` | Salta la query quando è `false` |
| `placeholderData` | — | Valore iniziale prima del primo fetch |
| `select` | — | Trasforma `data` per la singola sottoscrizione |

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

Gli argomenti vengono confrontati tramite deep-equal — `{a:1, b:2}` e `{b:2, a:1}` corrispondono.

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

I metodi di filtro in stile TanStack risiedono sul **client**; i metodi di lettura/scrittura a basso livello risiedono sul **QueryCache** (`client.getQueryCache()`):

| Metodo | Dove risiede | Effetto |
| ------ | ------------ | ------- |
| `getQueryCache().get(key)` | cache | Legge i dati in cache senza sottoscriversi |
| `getQueryCache().set(key, data)` | cache | Scrive direttamente nella cache |
| `invalidateQueries(filters)` | client | Segna come stale → i sottoscrittori eseguono il refetch |
| `removeQueries(filters)` | client | Rimuove dalla cache |
| `cancelQueries(filters)` | client | Interrompe le query in corso che corrispondono al filtro |
| `prefetchQuery(key, fetcher)` | client | Popola la cache in anticipo senza rendering |
| `clear()` | client | Svuota tutto |

Per aggiornare un valore in cache in modo funzionale, esegui una lettura seguita da scrittura:

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### Pattern di filtro {#filter-patterns}

I metodi di filtro del client accettano un oggetto `QueryFilters` — `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`. Per impostazione predefinita, `queryKey` esegue una corrispondenza per prefisso; aggiungi `exact: true` per una corrispondenza esatta.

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

`isStale` è esposto nel risultato — i componenti possono mostrare un discreto indicatore di "aggiornamento" mentre viene eseguito stale-while-revalidate.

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
3. **Scrittura ottimistica** per un feedback istantaneo nell'UI.
4. **Rollback in caso di errore** — ripristina lo snapshot.
5. **Invalida al completamento (settled)** — risincronizza con lo stato reale del server.

## Invalidazione basata su tag {#tag-based-invalidation}

Per i client HTTP non React, collega un `HttpCacheManager` al peer e assegna tag alle chiamate tramite `.cache({ tags })` dell'interfaccia fluente:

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
- `feature:<flag>` — invalida quando cambia un feature flag

Una singola voce in cache può avere più tag; l'invalidazione di uno qualsiasi di essi rimuove la voce. `cache.invalidate()` accetta anche una `RegExp` sulle chiavi oppure una stringa `'prefix*'` per l'invalidazione basata su pattern.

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
          () => projects.getProject.call(id),
        );
      }}
    >
      {name}
    </Link>
  );
}
```

Quando l'utente passa il cursore su un link, esegui il prefetch dei dati di destinazione così che la pagina venga renderizzata istantaneamente.

## Statistiche della cache {#cache-stats}

L'interfaccia fluente di `HttpCacheManager` espone le statistiche di hit/miss:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Mostrale nei devtools o in una dashboard di metriche.

## Parità con React Query {#react-query-parity}

L'API QueryCache di netron-react è progettata intenzionalmente per essere compatibile ad alto livello con TanStack Query — se hai già usato React Query, il modello mentale si trasferisce direttamente. Le differenze:

- La chiave di cache è `[service, method, args]` anziché a formato libero.
- Si appoggia a netron-browser, non a `fetch` diretto.
- Le sottoscrizioni avvengono tramite gli hook `useService` / `useQuery`; stessa struttura.

## Best practice {#best-practices}

- **`staleTime` ≥ 30 s** per la maggior parte delle query di lettura — evita refetch non necessari.
- **`refetchOnWindowFocus: true`** per dashboard e interfacce di amministrazione — mantiene i dati aggiornati al ritorno su una scheda.
- **Aggiornamenti ottimistici** per mutation che richiedono feedback immediato — ma invalida sempre al completamento (`settled`) per convergere con lo stato del server.
- **Invalida con la chiave più ampia sensata** dopo le mutation — invalidare `['users']` dopo la creazione di un utente copre i chiamanti di `list`, `count` e `getUser`.
- **Usa i tag per i client non React** — più semplici da gestire rispetto ai pattern sulle chiavi.
- **Non mettere in cache le chiamate mutanti.** `delete` / `update` non dovrebbero mai leggere dalla cache.

## Anti-pattern {#anti-patterns}

- **`staleTime: 0` ovunque.** Vanifica la cache; ogni montaggio esegue un nuovo fetch.
- **`cacheTime: Infinity`.** La cache cresce senza limite; in ogni caso, la prima chiamata dopo il ricaricamento della pagina parte a freddo.
- **Scritture manuali in cache da più componenti.** Usa l'invalidazione; le scritture manuali portano a disallineamenti.
- **Caching di liste paginate senza chiavi sensibili alla pagina.** `[users, list, {page: 1}]` e `[users, list, {page: 2}]` devono essere chiavi distinte.
- **Invalidare dopo ogni pressione di tasto.** Applica il debounce o sposta su `onBlur`.

## Vedi anche {#see-also}

- [Client browser](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — `HttpCacheManager` / `.cache()` fluente
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Multi-backend](./multi-backend.md) — cache condivisa tra backend
