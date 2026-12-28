---
sidebar_position: 6
id: "it/frontend/netron/caching"
slug: "/it/docs/frontend/netron/caching"
title: "Gestione della cache"
description: "Cache LRU, stale-while-revalidate e invalidazione basata su tag."
locale: "it"
canonicalId: "frontend/netron/caching"
canonicalSha256: "a9a7d139dab3f450"
---

# Gestione della cache {#caching}

netron-browser mette in cache le risposte HTTP tramite la propria
**interfaccia HTTP fluente** (`HttpCacheManager`); netron-react vi
sovrappone una query cache con sottoscrizioni integrate con React.

## Due livelli di cache {#two-cache-layers}

| Livello | Quando usarlo |
| ------- | ------------- |
| **Cache fluente di netron-browser** (`HttpCacheManager`) | Vanilla JS / web worker / client HTTP non React |
| **QueryCache di netron-react** | App React — utilizzata da `useQuery` |

Entrambi condividono le stesse semantiche di TTL, stale-while-revalidate
e invalidazione tramite tag. Scegline uno solo — evita la doppia cache.

> La cache fluente è opt-in per singola chiamata (`.cache(...)`) su un
> servizio ottenuto tramite `peer.queryFluentInterface(...)`. Il percorso
> base `createClient()` / `HttpClient` **non** effettua caching — le sue
> opzioni `http.caching` / `http.cacheTTL` sono attualmente inattive.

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

| Opzione | Predefinito | Significato |
| ------- | ----------- | ----------- |
| `staleTime` | `0` | I dati restano freschi per N ms; finché sono freschi, nessun refetch alla sottoscrizione |
| `cacheTime` | `5 * 60_000` | Rimuove dalla cache N ms dopo lo smontaggio dell'ultimo sottoscrittore |
| `refetchOnMount` | `true` | Esegue il refetch quando un componente viene montato sottoscrivendosi a questa chiave |
| `refetchOnWindowFocus` | `true` | Esegue il refetch quando la scheda riacquista il focus |
| `refetchOnReconnect` | `true` | Esegue il refetch quando WS / la rete si riconnette |
| `refetchInterval` | `false` | Refetch periodico in ms |
| `enabled` | `true` | Salta la query quando è `false` |
| `placeholderData` | — | Valore iniziale prima del primo fetch |
| `select` | — | Trasforma `data` per singola sottoscrizione |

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

Gli argomenti vengono confrontati con deep equality — `{a:1, b:2}` e
`{b:2, a:1}` corrispondono. Anche gli helper di basso livello per il
matching delle chiavi e il batching (`hashQueryKey`, `matchQueryKey`,
`matchQueryFilters`, `batchUpdates`, `deepEqual`, `calculateRetryDelay`,
`createAbortSignal`) sono importabili direttamente da
`@omnitron-dev/netron-react/cache`.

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

I metodi di filtro in stile TanStack risiedono sul **client**; i metodi
di lettura/scrittura di basso livello risiedono su **QueryCache**
(`client.getQueryCache()`):

| Metodo | Risiede su | Effetto |
| ------ | ---------- | ------- |
| `getQueryCache().get(key)` | cache | Legge i dati in cache senza sottoscriversi |
| `getQueryCache().set(key, data)` | cache | Scrive direttamente in cache e sostituisce le letture in corso per quella chiave |
| `getQueryCache().setError(key, error)` | cache | Registra uno stato di errore esplicito sulla voce della query |
| `invalidateQueries(filters)` | client | Marca le query normali e infinite corrispondenti come stale mantenendo visibili i valori in cache; i sottoscrittori attivi eseguono il refetch (le query infinite aggiornano in ordine le pagine conservate e applicano il commit insieme) |
| `removeQueries(filters)` | client | Rimuove dalla cache |
| `cancelQueries(filters)` | client | Interrompe le query in corso che corrispondono al filtro |
| `prefetchQuery(key, fetcher)` | client | Precarica la cache senza effettuare rendering |
| `clear()` | client | Svuota tutto |

Le scritture dirette (`set`) e l'invalidazione sostituiscono le letture in
corso e segnalano l'annullamento, impedendo che una risposta tardiva di una
richiesta precedente sovrascriva lo stato più recente. Le query normali e
le query infinite memorizzano voci di cache separate, mentre i metodi di
filtro del client (`invalidateQueries`, `removeQueries`, `cancelQueries`)
individuano entrambe tramite gli stessi `QueryFilters`.

### Confini di account e permessi {#account-and-permission-boundaries}

Dopo che il trasporto ha completato l'eventuale refresh del token, un `401`
o `403` definitivo cancella sia le voci normali sia quelle infinite per
quella specifica chiave di query (incluse le pagine conservate e i cursori)
ed elimina qualsiasi copia mostrata tramite `keepPreviousData`. Un'interruzione
temporanea può lasciare visibile l'ultima risposta riuscita, mentre una volta
rifiutato l'accesso un'interruzione successiva mantiene il risultato vuoto.

Quando il server invia un evento di revoca dell'accesso prima della lettura
successiva, marca immediatamente la chiave interessata:

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` annulla le letture pendenti per quella chiave in modo che una
risposta tardiva non possa ripopolarla, e gli observer ignorano `initialData`
e `placeholderData` finché il rifiuto resta in cache, fino a una successiva
lettura riuscita o a una scrittura esplicita.

La modifica delle credenziali di autenticazione su un trasporto esistente non
partiziona comunque automaticamente `QueryCache`. Per evitare che le letture
in cache di un account o di un ruolo appaiano dopo il cambio utente o la
revoca dell'accesso:

- Includi l'account attivo o l'ambito dei permessi nella chiave di query quando
  le viste in cache possono sopravvivere a un cambio di identità.
- Disabilita `keepPreviousData` attraverso i confini di workspace o di
  autorizzazione.
- Chiama `client.clear()`, crea un nuovo `NetronReactClient` oppure rimonta
  `NetronProvider` / `MultiBackendProvider` con una nuova `key` React al
  momento del logout o del cambio account.

Per aggiornare parzialmente un valore in cache in modo funzionale, esegui
una lettura seguita da una scrittura:

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### Pattern di filtro {#filter-patterns}

I metodi di filtro del client accettano un oggetto `QueryFilters` —
`{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`.
Per impostazione predefinita `queryKey` esegue una corrispondenza per
prefisso; aggiungi `exact: true` per una corrispondenza esatta.

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

La forma funzionale con `predicate` consente di invalidare in base a età,
stato o qualsiasi condizione personalizzata.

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
indicatore di aggiornamento mentre stale-while-revalidate è in esecuzione.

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
2. **Acquisisci uno snapshot** per l'eventuale rollback.
3. **Scrittura ottimistica** per un feedback immediato nell'interfaccia.
4. **Rollback in caso di errore** — ripristina lo snapshot.
5. **Invalida al completamento** — riallinea con lo stato autorevole del server.

## Invalidazione basata su tag {#tag-based-invalidation}

Per client HTTP non React, collega un `HttpCacheManager` al peer ed etichetta
le chiamate tramite il metodo fluente `.cache({ tags })`:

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
- `entity:<type>` — invalida una collezione
- `feature:<flag>` — invalida quando cambia lo stato di un flag

Una singola voce di cache può avere più tag; l'invalidazione di uno qualsiasi
di essi rimuove la voce. `cache.invalidate()` accetta anche una `RegExp` sulla
chiave o una stringa `'prefix*'` per l'invalidazione basata su pattern.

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

Quando l'utente passa il puntatore su un link, esegui il prefetch dei dati
di destinazione così che la pagina si renderizzi istantaneamente.

## Statistiche della cache {#cache-stats}

L'interfaccia fluente `HttpCacheManager` espone statistiche su hit/miss:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Puoi esporle nei devtools o in una dashboard delle metriche.

## Parità con React Query {#react-query-parity}

L'API `QueryCache` di netron-react è intenzionalmente compatibile ad alto
livello con TanStack Query — se hai già usato React Query, il modello mentale
si trasferisce direttamente. Le differenze:

- La chiave di cache è `[service, method, args]`, non in formato libero.
- È supportata da netron-browser, non da fetch grezzo.
- Le sottoscrizioni avvengono tramite gli hook `useService` / `useQuery`; stessa struttura.

## Buone pratiche {#best-practices}

- **`staleTime` ≥ 30 s** per la maggior parte delle query di lettura — evita
  refetch superflui.
- **`refetchOnWindowFocus: true`** per dashboard e interfacce di
  amministrazione — mantiene i dati aggiornati al ritorno sulla scheda.
- **Aggiornamenti ottimistici** per mutazioni con feedback rapido — ma
  invalida sempre al completamento per convergere con lo stato del server.
- **Invalida usando la chiave più ampia sensata** dopo le mutazioni —
  invalidare `['users']` dopo aver creato un utente copre i chiamanti di
  `list`, `count` e `getUser`.
- **Usa i tag per client non React** — più semplici da gestire rispetto ai
  pattern sulle chiavi.
- **Non mettere in cache le chiamate di mutazione.** `delete` / `update` non
  dovrebbero mai leggere dalla cache.

## Anti-pattern {#anti-patterns}

- **`staleTime: 0` ovunque.** Annulla il beneficio della cache; ogni
  montaggio esegue un refetch.
- **`cacheTime: Infinity`.** La cache cresce senza limiti; la prima chiamata
  dopo il ricaricamento della pagina è comunque a freddo.
- **Scritture manuali in cache da più componenti.** Usa l'invalidazione;
  le scritture manuali portano a disallineamenti.
- **Mettere in cache liste paginate senza chiavi consapevoli della pagina.**
  `[users, list, {page: 1}]` e `[users, list, {page: 2}]` devono essere
  chiavi separate.
- **Invalidare a ogni pressione di tasto.** Applica il debounce o sposta
  l'invalidazione su `onBlur`.

## Vedi anche {#see-also}

- [Client browser](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — interfaccia fluente `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Multi-backend](./multi-backend.md) — cache condivisa tra backend
