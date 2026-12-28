---
sidebar_position: 6
id: "pl/frontend/netron/caching"
slug: "/pl/docs/frontend/netron/caching"
title: "Buforowanie"
description: "Cache LRU, stale-while-revalidate, unieważnianie po tagach."
locale: "pl"
canonicalId: "frontend/netron/caching"
canonicalSha256: "a9a7d139dab3f450"
---

# Buforowanie {#caching}

netron-browser buforuje odpowiedzi HTTP za pośrednictwem swojego **interfejsu fluent HTTP** (`HttpCacheManager`); netron-react dokłada na to warstwę cache zapytań z subskrypcjami świadomymi cyklu życia Reacta.

## Dwie warstwy cache {#two-cache-layers}

| Warstwa | Kiedy używać |
| ------- | ------------ |
| **Cache fluent w netron-browser** (`HttpCacheManager`) | Czysty JS / Web Workery / klienci HTTP bez Reacta |
| **QueryCache w netron-react** | Aplikacje React — używany przez `useQuery` |

Obie warstwy współdzielą tę samą semantykę TTL / stale-while-revalidate / unieważniania po tagach. Wybierz jedną — nie buforuj podwójnie.

> Cache fluent wymaga jawnego włączenia dla każdego wywołania (`.cache(...)`) w usłudze uzyskanej przez `peer.queryFluentInterface(...)`. Podstawowa ścieżka `createClient()` / `HttpClient` **nie** buforuje odpowiedzi — jej opcje `http.caching` / `http.cacheTTL` są obecnie nieaktywne.

## QueryCache w netron-react {#netron-react-querycache}

Używany automatycznie przez każde wywołanie `useQuery` / `useService(...).x.useQuery`:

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
| `staleTime` | `0` | Dane pozostają świeże przez N ms; dopóki są świeże, subskrypcja nie wyzwala ponownego pobrania |
| `cacheTime` | `5 * 60_000` | Usuwa wpis z cache po upływie N ms od odmontowania ostatniego subskrybenta |
| `refetchOnMount` | `true` | Pobiera ponownie przy montowaniu komponentu subskrybującego ten klucz |
| `refetchOnWindowFocus` | `true` | Pobiera ponownie, gdy karta przeglądarki odzyskuje fokus |
| `refetchOnReconnect` | `true` | Pobiera ponownie po odzyskaniu połączenia WS / sieciowego |
| `refetchInterval` | `false` | Okresowe ponowne pobieranie co określoną liczbę ms |
| `enabled` | `true` | Pomija wykonanie zapytania, gdy ma wartość `false` |
| `placeholderData` | — | Wartość początkowa przed pierwszym pobraniem |
| `select` | — | Transformuje `data` osobno dla każdej subskrypcji |

### Klucz cache {#cache-key}

Generowany na podstawie `[service, method, args]`:

```typescript
// All these are the same cache key:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_42']);

// These are different keys:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_43']);
```

Argumenty są porównywane przez głęboką równość (deep-equal) — `{a:1, b:2}` oraz `{b:2, a:1}` pasują do siebie. Niskopoziomowe funkcje pomocnicze do dopasowywania kluczy i grupowania aktualizacji (`hashQueryKey`, `matchQueryKey`, `matchQueryFilters`, `batchUpdates`, `deepEqual`, `calculateRetryDelay`, `createAbortSignal`) można też importować bezpośrednio z `@omnitron-dev/netron-react/cache`.

### Programowy dostęp do cache {#programmatic-cache-access}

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

Metody filtrujące w stylu TanStack znajdują się na obiekcie **klienta**; niskopoziomowe metody odczytu i zapisu znajdują się w **QueryCache** (`client.getQueryCache()`):

| Metoda | Obiekt docelowy | Działanie |
| ------ | --------------- | --------- |
| `getQueryCache().get(key)` | cache | Odczytuje zbuforowane dane bez tworzenia subskrypcji |
| `getQueryCache().set(key, data)` | cache | Zapisuje bezpośrednio do cache i unieważnia trwające odczyty w locie dla tego klucza |
| `getQueryCache().setError(key, error)` | cache | Zapisuje jawny stan błędu dla danego wpisu zapytania |
| `invalidateQueries(filters)` | klient | Oznacza pasujące zwykłe i nieskończone (infinite) zapytania jako nieaktualne (stale), zachowując widoczność zbuforowanych wartości; aktywni subskrybenci pobierają dane ponownie (zapytania infinite odświeżają zachowane strony po kolei i zatwierdzają je razem) |
| `removeQueries(filters)` | klient | Usuwa z cache |
| `cancelQueries(filters)` | klient | Przerywa trwające zapytania pasujące do filtra |
| `prefetchQuery(key, fetcher)` | klient | Wstępnie wypełnia cache bez renderowania |
| `clear()` | klient | Usuwa wszystkie wpisy |

Bezpośrednie zapisy (`set`) oraz unieważnianie zastępują trwające odczyty i sygnalizują ich anulowanie, dzięki czemu spóźniona odpowiedź z wcześniejszego żądania nie nadpisze nowszego stanu. Zwykłe zapytania i zapytania nieskończone (infinite) przechowują oddzielne wpisy w cache, natomiast metody filtrujące klienta (`invalidateQueries`, `removeQueries`, `cancelQueries`) dopasowują oba typy za pomocą tego samego obiektu `QueryFilters`.

### Granice konta i uprawnień {#account-and-permission-boundaries}

Po zakończeniu ewentualnego odświeżania tokena przez warstwę transportu końcowa odpowiedź `401` lub `403` czyści zarówno zwykłe, jak i nieskończone wpisy dla dokładnie tego klucza zapytania (łącznie z zachowanymi stronami i kursorami) oraz usuwa każdą kopię wyświetlaną przez `keepPreviousData`. Przejściowa awaria może pozostawić widoczną ostatnią udaną odpowiedź, natomiast po odmowie dostępu późniejsza awaria utrzymuje wynik pusty.

Gdy serwer wyśle zdarzenie cofnięcia dostępu przed kolejnym odczytem, oznacz od razu odpowiedni klucz:

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` anuluje oczekujące odczyty dla tego klucza, aby spóźniona odpowiedź nie mogła go ponownie wypełnić, a obserwatory ignorują `initialData` i `placeholderData`, dopóki odmowa znajduje się w cache — aż do kolejnego udanego odczytu lub jawnego zapisu.

Zmiana poświadczeń uwierzytelniania na istniejącym transporcie nadal nie powoduje automatycznego partycjonowania `QueryCache`. Aby zapobiec pojawianiu się zbuforowanych odczytów jednego konta lub roli po przełączeniu użytkownika bądź cofnięciu dostępu:

- Dołącz aktywne konto lub zakres uprawnień do klucza zapytania, gdy zbuforowane widoki mogą przetrwać zmianę tożsamości.
- Wyłącz `keepPreviousData` przy przekraczaniu granic przestrzeni roboczej (workspace) lub autoryzacji.
- Wywołaj `client.clear()`, utwórz nową instancję `NetronReactClient` albo zamontuj ponownie `NetronProvider` / `MultiBackendProvider` z nowym atrybutem React `key` podczas wylogowania lub przełączania konta.

Aby zmodyfikować zbuforowaną wartość funkcyjnie, zastosuj odczyt i zapis:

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

Funkcyjna forma `predicate` pozwala unieważniać wpisy według wieku, stanu lub dowolnego własnego warunku.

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

Wartość `isStale` jest udostępniana w wyniku — komponenty mogą wyświetlać subtelny wskaźnik odświeżania w trakcie działania stale-while-revalidate.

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

Schemat działania:
1. **Anulowanie** — aby uniknąć wyścigu z trwającymi pobieraniami.
2. **Migawka (snapshot)** — na potrzeby wycofania zmian.
3. **Zapis optymistyczny** — dla natychmiastowej reakcji interfejsu.
4. **Wycofanie w razie błędu** — przywrócenie zapisanej migawki.
5. **Unieważnienie po zakończeniu** — ponowna synchronizacja ze stanem po stronie serwera.

## Unieważnianie oparte na tagach {#tag-based-invalidation}

W przypadku klientów HTTP bez Reacta podepnij `HttpCacheManager` do peera i oznaczaj wywołania tagami za pomocą płynnej metody `.cache({ tags })`:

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

Tagi to dowolne ciągi znaków — typowe wzorce:

- `user:<id>` — unieważnia zapytania jednego użytkownika
- `tenant:<id>` — unieważnia zapytania jednego tenanta
- `entity:<type>` — unieważnia jedną kolekcję
- `feature:<flag>` — unieważnia po zmianie flagi funkcji

Pojedynczy wpis w cache może mieć wiele tagów; unieważnienie któregokolwiek z nich usuwa wpis. `cache.invalidate()` akceptuje także wyrażenie regularne `RegExp` dla klucza lub ciąg znaków `'prefix*'` do unieważniania na podstawie wzorca.

## Wstępne pobieranie (prefetching) {#prefetching}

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

Gdy użytkownik najedzie kursorem na link, pobierz wstępnie dane widoku docelowego, aby wyrenderował się natychmiast.

## Statystyki cache {#cache-stats}

Płynny interfejs `HttpCacheManager` udostępnia statystyki trafień i chybień (hit/miss):

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Wyświetl je w narzędziach deweloperskich lub na panelu metryk.

## Zgodność z React Query {#react-query-parity}

API QueryCache w netron-react jest celowo zgodne na wysokim poziomie z TanStack Query — jeśli korzystałeś z React Query, model mentalny przenosi się bezpośrednio. Różnice:

- Klucz cache ma postać `[service, method, args]`, a nie dowolnej struktury.
- Opiera się na netron-browser, a nie na surowym fetch.
- Subskrypcja odbywa się przez hooki `useService` / `useQuery` o tym samym kształcie.

## Dobre praktyki {#best-practices}

- **`staleTime` ≥ 30 s** dla większości zapytań odczytu — pozwala uniknąć zbędnych ponownych pobrań.
- **`refetchOnWindowFocus: true`** dla dashboardów i paneli administracyjnych — utrzymuje świeżość danych po powrocie do karty.
- **Optymistyczne aktualizacje** dla mutacji wymagających szybkiej informacji zwrotnej — ale zawsze unieważniaj po zakończeniu, aby uzgodnić stan z serwerem.
- **Unieważniaj możliwie najszerszym sensownym kluczem** po mutacjach — unieważnienie `['users']` po utworzeniu użytkownika obejmuje wywołania `list`, `count` i `getUser`.
- **Używaj tagów dla klientów bez Reacta** — łatwiej nad nimi zapanować niż nad wzorcami kluczy.
- **Nie buforuj wywołań mutujących.** Operacje `delete` / `update` nigdy nie powinny czytać z cache.

## Antywzorce {#anti-patterns}

- **`staleTime: 0` wszędzie.** Niweczy sens buforowania; każde zamontowanie pobiera dane od nowa.
- **`cacheTime: Infinity`.** Cache rośnie bez ograniczeń, a pierwsze wywołanie po przeładowaniu strony i tak jest zimne.
- **Ręczne zapisy do cache z wielu komponentów.** Używaj unieważniania; ręczne zapisy prowadzą do rozjazdów stanu.
- **Buforowanie stronicowanych list bez uwzględnienia strony w kluczu.** `[users, list, {page: 1}]` i `[users, list, {page: 2}]` muszą być osobnymi kluczami.
- **Unieważnianie po każdym naciśnięciu klawisza.** Zastosuj debounce lub przenieś je do `onBlur`.

## Zobacz też {#see-also}

- [Klient przeglądarkowy](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — płynny `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Obsługa wielu backendów](./multi-backend.md) — współdzielony cache między backendami
