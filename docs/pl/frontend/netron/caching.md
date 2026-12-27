---
sidebar_position: 6
id: "pl/frontend/netron/caching"
slug: "/pl/docs/frontend/netron/caching"
title: "Buforowanie"
description: "Pamięć podręczna LRU, wzorzec stale-while-revalidate, unieważnianie tagami."
locale: "pl"
canonicalId: "frontend/netron/caching"
canonicalSha256: "f693e04b7bcd3f4d"
---

# Buforowanie {#caching}

netron-browser buforuje odpowiedzi HTTP za pośrednictwem swojego **interfejsu fluent HTTP** (`HttpCacheManager`); netron-react dokłada na wierzch pamięć podręczną zapytań z subskrypcjami świadomymi cyklu życia Reacta.

## Dwie warstwy pamięci podręcznej {#two-cache-layers}

| Warstwa | Kiedy używać |
| ------- | ------------ |
| **Pamięć podręczna interfejsu fluent w netron-browser** (`HttpCacheManager`) | Vanilla JS / web workery / klienci HTTP bez Reacta |
| **QueryCache w netron-react** | Aplikacje React — używana przez `useQuery` |

Obie warstwy dzielą tę samą semantykę TTL, stale-while-revalidate oraz unieważniania tagami. Wybierz jedną — nie buforuj podwójnie.

> Pamięć podręczna interfejsu fluent jest włączana opcjonalnie dla każdego wywołania (`.cache(...)`) w usłudze uzyskanej przez `peer.queryFluentInterface(...)`. Podstawowa ścieżka `createClient()` / `HttpClient` **nie** buforuje — jej opcje `http.caching` / `http.cacheTTL` są obecnie nieaktywne.

## QueryCache w netron-react {#netron-react-querycache}

Używana automatycznie przez każde wywołanie `useQuery` / `useService(...).x.useQuery`:

```tsx
const { data, isLoading, isStale } = users.getUser.useQuery([userId], {
  staleTime:    30_000,
  cacheTime:    5 * 60_000,
  refetchOnWindowFocus:  true,
  refetchOnReconnect:    true,
  refetchInterval:       60_000,
});
```

| Opcja | Domyślnie | Znaczenie |
| ----- | --------- | --------- |
| `staleTime` | `0` | Dane są świeże przez N ms; dopóki są świeże, przy subskrypcji nie następuje ponowne pobranie |
| `cacheTime` | `5 * 60_000` | Usunięcie z pamięci podręcznej po N ms od odmontowania ostatniego subskrybenta |
| `refetchOnMount` | `true` | Ponowne pobranie po zamontowaniu komponentu subskrybującego ten klucz |
| `refetchOnWindowFocus` | `false` | Ponowne pobranie po odzyskaniu fokusu przez kartę |
| `refetchOnReconnect` | `true` | Ponowne pobranie po ponownym nawiązaniu połączenia WS / sieci |
| `refetchInterval` | `false` | Okresowe ponowne pobieranie w ms |
| `enabled` | `true` | Pominięcie zapytania, gdy ma wartość `false` |
| `placeholderData` | — | Wartość początkowa przed pierwszym pobraniem |
| `select` | — | Transformacja `data` dla danej subskrypcji |

### Klucz pamięci podręcznej {#cache-key}

Generowany z `[service, method, args]`:

```typescript
// All these are the same cache key:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_42']);

// These are different keys:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_43']);
```

Argumenty są porównywane przez głęboką równość (deep-equal) — `{a:1, b:2}` i `{b:2, a:1}` są traktowane jako zgodne.

### Programowy dostęp do pamięci podręcznej {#programmatic-cache-access}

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

Metody filtrujące w stylu TanStack znajdują się w **kliencie**; niskopoziomowe metody odczytu i zapisu znajdują się w **QueryCache** (`client.getQueryCache()`):

| Metoda | Gdzie się znajduje | Efekt |
| ------ | ------------------ | ----- |
| `getQueryCache().get(key)` | pamięć podręczna | Odczyt zbuforowanych danych bez subskrypcji |
| `getQueryCache().set(key, data)` | pamięć podręczna | Bezpośredni zapis do pamięci podręcznej |
| `invalidateQueries(filters)` | klient | Oznaczenie jako nieświeże → subskrybenci pobierają ponownie |
| `removeQueries(filters)` | klient | Usunięcie z pamięci podręcznej |
| `cancelQueries(filters)` | klient | Przerwanie trwających zapytań pasujących do filtra |
| `prefetchQuery(key, fetcher)` | klient | Rozgrzanie pamięci podręcznej bez renderowania |
| `clear()` | klient | Wyczyszczenie wszystkiego |

Aby zmodyfikować zbuforowaną wartość funkcyjnie, wykonaj odczyt, a następnie zapis:

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### Wzorce filtrowania {#filter-patterns}

Metody filtrujące klienta przyjmują obiekt `QueryFilters` — `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`. `queryKey` dopasowuje domyślnie po prefiksie; dodaj `exact: true`, aby wymusić dokładne dopasowanie.

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

Funkcyjna postać `predicate` pozwala unieważniać wpisy na podstawie wieku, stanu lub dowolnego własnego warunku.

## Stale-while-revalidate {#stale-while-revalidate}

```tsx
users.getUser.useQuery([userId], {
  staleTime: 30_000,
  cacheTime: 5 * 60_000,
});
```

Przepływ po zamontowaniu komponentu:

```mermaid
flowchart LR
  Mount[Component mounts]
  Mount --> Check{In cache?}
  Check -- no --> Fetch[fetch + return]
  Check -- fresh --> Return[return cached]
  Check -- stale --> Revalidate[return stale + fetch in background]
  Revalidate --> UpdateCache[on success: cache update + re-render]
```

Pole `isStale` jest udostępniane w wyniku — komponenty mogą wyświetlać subtelny wskaźnik „odświeżania”, gdy w tle działa stale-while-revalidate.

## Optymistyczne aktualizacje {#optimistic-updates}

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

Wzorzec:
1. **Anuluj**, aby uniknąć wyścigu z trwającymi pobieraniami.
2. **Zrób migawkę** na potrzeby wycofania zmian.
3. **Zapisz optymistycznie**, aby zapewnić natychmiastową reakcję interfejsu.
4. **Wycofaj w razie błędu** — przywróć migawkę.
5. **Unieważnij po zakończeniu** — zsynchronizuj ponownie ze stanem serwera.

## Unieważnianie oparte na tagach {#tag-based-invalidation}

W przypadku klientów HTTP bez Reacta dołącz `HttpCacheManager` do peera i oznaczaj wywołania tagami za pomocą płynnej metody `.cache({ tags })`:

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

Tagi są dowolnymi ciągami znaków — typowe wzorce:

- `user:<id>` — unieważnienie zapytań jednego użytkownika
- `tenant:<id>` — unieważnienie zapytań jednego tenanta
- `entity:<type>` — unieważnienie jednej kolekcji
- `feature:<flag>` — unieważnienie przy przełączeniu flagi

Pojedynczy wpis w pamięci podręcznej może mieć wiele tagów; unieważnienie dowolnego z nich usuwa wpis. Metoda `cache.invalidate()` akceptuje również wyrażenie regularne `RegExp` dla klucza lub ciąg `'prefix*'` do unieważniania na podstawie wzorca.

## Wstępne pobieranie {#prefetching}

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

Gdy użytkownik najedzie kursorem na link, pobierz wstępnie dane docelowe, aby strona docelowa wyrenderowała się natychmiast.

## Statystyki pamięci podręcznej {#cache-stats}

Interfejs fluent `HttpCacheManager` udostępnia statystyki trafień i chybień:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Udostępnij je w narzędziach deweloperskich lub na dashboardzie metryk.

## Zgodność z React Query {#react-query-parity}

API QueryCache w netron-react jest celowo zgodne z TanStack Query na poziomie ogólnym — jeśli znasz React Query, model mentalny pozostaje taki sam. Różnice:

- Klucz pamięci podręcznej to `[service, method, args]`, a nie dowolna tablica.
- Warstwa opiera się na netron-browser, a nie na surowym fetch.
- Subskrypcja odbywa się przez hooki `useService` / `useQuery`; kształt API jest taki sam.

## Dobre praktyki {#best-practices}

- **`staleTime` ≥ 30 s** dla większości zapytań odczytujących — ogranicza zbędne ponowne pobierania.
- **`refetchOnWindowFocus: true`** dla dashboardów i paneli administracyjnych — utrzymuje świeżość danych po powrocie na kartę.
- **Optymistyczne aktualizacje** dla mutacji wymagających szybkiej reakcji — ale zawsze unieważniaj po zakończeniu, aby uzgodnić stan z prawdą po stronie serwera.
- **Unieważniaj po najszerszym sensownym kluczu** po mutacjach — unieważnienie `['users']` po utworzeniu użytkownika obejmuje wywołania `list`, `count` oraz `getUser`.
- **Używaj tagów w klientach bez Reacta** — łatwiejsze w utrzymaniu niż wzorce kluczy.
- **Nie buforuj wywołań mutujących.** Operacje `delete` / `update` nigdy nie powinny czytać z pamięci podręcznej.

## Antywzorce {#anti-patterns}

- **`staleTime: 0` wszędzie.** Niweczy sens buforowania; każde zamontowanie pobiera dane na nowo.
- **`cacheTime: Infinity`.** Pamięć podręczna rośnie bez ograniczeń; pierwsze wywołanie po przeładowaniu strony i tak jest zimne.
- **Ręczne zapisy do pamięci podręcznej z wielu komponentów.** Używaj unieważniania; ręczne zapisy prowadzą do rozjazdów danych.
- **Buforowanie stronicowanych list bez kluczy uwzględniających stronę.** `[users, list, {page: 1}]` i `[users, list, {page: 2}]` muszą być osobnymi kluczami.
- **Unieważnianie po każdym naciśnięciu klawisza.** Zastosuj debounce albo przenieś do `onBlur`.

## Zobacz też {#see-also}

- [Klient przeglądarkowy](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — interfejs fluent `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Wiele backendów](./multi-backend.md) — współdzielona pamięć podręczna między backendami
