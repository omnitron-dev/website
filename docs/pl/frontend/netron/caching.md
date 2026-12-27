---
sidebar_position: 6
id: "pl/frontend/netron/caching"
slug: "/pl/docs/frontend/netron/caching"
title: "Buforowanie"
description: "Pamięć podręczna LRU, strategia stale-while-revalidate i unieważnianie tagami."
locale: "pl"
canonicalId: "frontend/netron/caching"
canonicalSha256: "e41e5fa6d7a7bd78"
---

# Buforowanie {#caching}

netron-browser buforuje odpowiedzi HTTP za pośrednictwem swojego **płynnego interfejsu HTTP** (`HttpCacheManager`); netron-react nakłada na niego warstwę pamięci podręcznej zapytań z subskrypcjami świadomymi cyklu życia Reacta.

## Dwie warstwy pamięci podręcznej {#two-cache-layers}

| Warstwa | Kiedy używać |
| ----- | ----------- |
| **Płynna pamięć podręczna netron-browser** (`HttpCacheManager`) | Zwykły JS / web workery / klienci HTTP bez Reacta |
| **netron-react QueryCache** | Aplikacje React — używana przez `useQuery` |

Obie współdzielą tę samą semantykę TTL / stale-while-revalidate / unieważniania tagami. Wybierz jedną — nie buforuj podwójnie.

> Płynna pamięć podręczna wymaga jawnego włączenia dla każdego wywołania (`.cache(...)`) w usłudze uzyskanej przez `peer.queryFluentInterface(...)`. Podstawowa ścieżka `createClient()` / `HttpClient` **nie** buforuje — jej opcje `http.caching` / `http.cacheTTL` są obecnie nieaktywne.

## netron-react QueryCache {#netron-react-querycache}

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
| ------ | ------- | ------- |
| `staleTime` | `0` | Dane są świeże przez N ms; dopóki są świeże, subskrypcja nie wyzwala ponownego pobrania |
| `cacheTime` | `5 * 60_000` | Usunięcie z pamięci podręcznej N ms po odmontowaniu ostatniego subskrybenta |
| `refetchOnMount` | `true` | Ponowne pobranie, gdy komponent montuje się i subskrybuje ten klucz |
| `refetchOnWindowFocus` | `false` | Ponowne pobranie, gdy karta przeglądarki odzyska fokus |
| `refetchOnReconnect` | `true` | Ponowne pobranie po ponownym połączeniu WS / sieci |
| `refetchInterval` | `false` | Okresowe ponowne pobieranie w ms |
| `enabled` | `true` | Pominięcie zapytania, gdy ustawione na `false` |
| `placeholderData` | — | Wartość początkowa przed pierwszym pobraniem |
| `select` | — | Transformacja `data` dla danej subskrypcji |

### Klucz pamięci podręcznej {#cache-key}

Generowany na podstawie `[service, method, args]`:

```typescript
// All these are the same cache key:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_42']);

// These are different keys:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_43']);
```

Argumenty są porównywane przez głęboką równość — `{a:1, b:2}` i `{b:2, a:1}` pasują do siebie.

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

Metody filtrujące w stylu TanStack znajdują się na obiekcie **klienta**, natomiast niskopoziomowe metody odczytu i zapisu znajdują się w **QueryCache** (`client.getQueryCache()`):

| Metoda | Gdzie się znajduje | Efekt |
| ------ | -------- | ------ |
| `getQueryCache().get(key)` | cache | Odczyt buforowanych danych bez tworzenia subskrypcji |
| `getQueryCache().set(key, data)` | cache | Bezpośredni zapis do pamięci podręcznej i zastąpienie trwających odczytów dla tego klucza |
| `getQueryCache().setError(key, error)` | cache | Zapisanie jawnego stanu błędu we wpisie zapytania |
| `invalidateQueries(filters)` | client | Oznaczenie pasujących zapytań zwykłych i nieskończonych jako nieświeże przy jednoczesnym zachowaniu widoczności buforowanych wartości; aktywni subskrybenci pobierają dane ponownie (zapytania nieskończone odświeżają zachowane strony po kolei i zatwierdzają je razem) |
| `removeQueries(filters)` | client | Usunięcie z pamięci podręcznej |
| `cancelQueries(filters)` | client | Przerwanie trwających zapytań pasujących do filtra |
| `prefetchQuery(key, fetcher)` | client | Rozgrzanie pamięci podręcznej bez renderowania |
| `clear()` | client | Usunięcie wszystkich wpisów |

Bezpośrednie zapisy (`set`) i unieważnienie zastępują trwające odczyty i sygnalizują anulowanie, dzięki czemu spóźniona odpowiedź z wcześniejszego żądania nie nadpisze nowszego stanu. Zwykłe zapytania i zapytania nieskończone przechowują osobne wpisy w pamięci podręcznej, natomiast metody filtrujące klienta (`invalidateQueries`, `removeQueries`, `cancelQueries`) dopasowują oba rodzaje według tych samych `QueryFilters`.

### Granice kont i uprawnień {#account-and-permission-boundaries}

Zmiana poświadczeń uwierzytelniania w istniejącym transporcie nie partycjonuje automatycznie `QueryCache`. Aby zapobiec pojawianiu się buforowanych odczytów jednego konta lub roli po przełączeniu użytkowników lub odebraniu dostępu:

- Dołącz aktywne konto lub zakres uprawnień do klucza zapytania, gdy buforowane widoki mogą przetrwać zmianę tożsamości.
- Wyłącz `keepPreviousData` na granicach obszarów roboczych lub autoryzacji.
- Wywołaj `client.clear()`, utwórz nową instancję `NetronReactClient` lub zamontuj ponownie `NetronProvider` / `MultiBackendProvider` z nowym kluczem Reacta `key` przy wylogowaniu lub przełączeniu konta.

Aby zmodyfikować buforowaną wartość funkcyjnie, zastosuj odczyt, a następnie zapis:

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### Wzorce filtrowania {#filter-patterns}

Metody filtrujące klienta przyjmują obiekt `QueryFilters` — `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`. `queryKey` domyślnie dopasowuje prefiks; dodaj `exact: true`, aby wymusić dokładne dopasowanie.

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

Funkcyjna postać `predicate` pozwala unieważniać wpisy według wieku, stanu lub dowolnego niestandardowego warunku.

## Stale-while-revalidate {#stale-while-revalidate}

```tsx
users.getUser.useQuery([userId], {
  staleTime: 30_000,
  cacheTime: 5 * 60_000,
});
```

Przepływ podczas montowania komponentu:

```mermaid
flowchart LR
  Mount[Component mounts]
  Mount --> Check{In cache?}
  Check -- no --> Fetch[fetch + return]
  Check -- fresh --> Return[return cached]
  Check -- stale --> Revalidate[return stale + fetch in background]
  Revalidate --> UpdateCache[on success: cache update + re-render]
```

Właściwość `isStale` jest udostępniana w wyniku — komponenty mogą wyświetlać subtelny wskaźnik „odświeżania”, gdy w tle działa mechanizm stale-while-revalidate.

## Aktualizacje optymistyczne {#optimistic-updates}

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
1. **Anuluj**, aby uniknąć wyścigu z trwającymi pobraniami.
2. **Zrób migawkę** na potrzeby wycofania zmian.
3. **Zapisz optymistycznie**, aby zapewnić natychmiastową reakcję interfejsu.
4. **Wycofaj w razie błędu** — przywróć migawkę.
5. **Unieważnij po zakończeniu** — zsynchronizuj ponownie ze stanem z serwera.

## Unieważnianie oparte na tagach {#tag-based-invalidation}

W przypadku klientów HTTP bez Reacta podłącz `HttpCacheManager` do peera i oznaczaj wywołania tagami za pomocą płynnego `.cache({ tags })`:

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

Tagi są dowolnymi ciągami znaków — typowe wzorce to:

- `user:<id>` — unieważnia zapytania jednego użytkownika
- `tenant:<id>` — unieważnia zapytania jednego tenanta
- `entity:<type>` — unieważnia jedną kolekcję
- `feature:<flag>` — unieważnia po przełączeniu flagi

Pojedynczy wpis w pamięci podręcznej może mieć wiele tagów; unieważnienie któregokolwiek z nich usuwa wpis. `cache.invalidate()` akceptuje również wyrażenie regularne `RegExp` dla klucza lub ciąg `'prefix*'` do unieważniania na podstawie wzorca.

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

Płynny `HttpCacheManager` udostępnia statystyki trafień i chybień:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Możesz je wyświetlać w narzędziach deweloperskich lub na pulpicie metryk.

## Zgodność z React Query {#react-query-parity}

API QueryCache w netron-react jest celowo zgodne na wysokim poziomie z TanStack Query — jeśli korzystałeś wcześniej z React Query, model mentalny pozostaje taki sam. Różnice:

- Klucz pamięci podręcznej ma postać `[service, method, args]`, a nie dowolną strukturę.
- Warstwą bazową jest netron-browser, a nie surowy fetch.
- Subskrypcja odbywa się przez hooki `useService` / `useQuery`; kształt wyniku jest taki sam.

## Dobre praktyki {#best-practices}

- **`staleTime` ≥ 30 s** dla większości zapytań odczytujących — pozwala uniknąć zbędnych ponownych pobrań.
- **`refetchOnWindowFocus: true`** dla pulpitów i paneli administracyjnych — utrzymuje świeżość danych po powrocie na kartę.
- **Aktualizacje optymistyczne** dla mutacji wymagających szybkiej reakcji — ale zawsze unieważniaj po zakończeniu, aby uzgodnić stan z serwerem.
- **Unieważniaj według najszerszego rozsądnego klucza** po mutacjach — unieważnienie `['users']` po utworzeniu użytkownika obejmuje wywołujących `list` + `count` + `getUser`.
- **Używaj tagów dla klientów bez Reacta** — są prostsze w utrzymaniu niż wzorce kluczy.
- **Nie buforuj wywołań mutujących.** Operacje `delete` / `update` nigdy nie powinny czytać z pamięci podręcznej.

## Antywzorce {#anti-patterns}

- **`staleTime: 0` wszędzie.** Niweczy sens buforowania; każde montowanie wyzwala ponowne pobranie.
- **`cacheTime: Infinity`.** Pamięć podręczna rośnie bez ograniczeń; pierwsze wywołanie po przeładowaniu strony i tak jest zimne.
- **Ręczne zapisy do pamięci podręcznej z wielu komponentów.** Używaj unieważniania; ręczne zapisy prowadzą do rozbieżności stanu.
- **Buforowanie stronicowanych list bez kluczy uwzględniających stronę.** `[users, list, {page: 1}]` oraz `[users, list, {page: 2}]` muszą być osobnymi kluczami.
- **Unieważnianie po każdym naciśnięciu klawisza.** Zastosuj debounce lub przenieś wywołanie do `onBlur`.

## Zobacz także {#see-also}

- [Klient przeglądarkowy](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — płynny `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Obsługa wielu backendów](./multi-backend.md) — współdzielona pamięć podręczna między backendami
