---
sidebar_position: 6
id: "pl/frontend/netron/caching"
slug: "/pl/docs/frontend/netron/caching"
title: "Buforowanie"
description: "Pamięć podręczna LRU, strategia stale-while-revalidate, unieważnianie oparte na tagach."
locale: "pl"
canonicalId: "frontend/netron/caching"
canonicalSha256: "d8b21813dec01133"
---

# Buforowanie {#caching}

`netron-browser` buforuje odpowiedzi HTTP za pośrednictwem swojego **płynnego interfejsu HTTP**
(`HttpCacheManager`); `netron-react` dokłada na wierzchu pamięć podręczną zapytań
z subskrypcjami świadomymi cyklu życia Reacta.

## Dwie warstwy buforowania {#two-cache-layers}

| Warstwa | Kiedy używać |
| ------- | ------------ |
| **Płynny cache `netron-browser`** (`HttpCacheManager`) | Vanilla JS / web workery / klienci HTTP bez Reacta |
| **QueryCache `netron-react`** | Aplikacje React — używany przez `useQuery` |

Obie warstwy współdzielą tę samą semantykę TTL / stale-while-revalidate /
unieważniania opartego na tagach. Wybierz jedną — nie buforuj podwójnie.

> Płynny cache włącza się jawnie dla pojedynczego wywołania (`.cache(...)`) w usłudze
> uzyskanej przez `peer.queryFluentInterface(...)`. Podstawowa ścieżka
> `createClient()` / `HttpClient` **nie** buforuje — jej opcje
> `http.caching` / `http.cacheTTL` są obecnie nieaktywne.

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
| `staleTime` | `0` | Dane są świeże przez N ms; dopóki są świeże, przy subskrypcji nie następuje ponowne pobranie |
| `cacheTime` | `5 * 60_000` | Usuń z pamięci podręcznej po upływie N ms od odmontowania ostatniego subskrybenta |
| `refetchOnMount` | `true` | Pobierz ponownie, gdy komponent montuje się z subskrypcją tego klucza |
| `refetchOnWindowFocus` | `false` | Pobierz ponownie, gdy karta przeglądarki odzyska fokus |
| `refetchOnReconnect` | `true` | Pobierz ponownie po ponownym połączeniu WS / sieci |
| `refetchInterval` | `false` | Okresowe ponowne pobieranie w ms |
| `enabled` | `true` | Pomiń zapytanie, gdy wartość wynosi `false` |
| `placeholderData` | — | Wartość początkowa przed pierwszym pobraniem |
| `select` | — | Przekształć `data` dla danej subskrypcji |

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

Argumenty są porównywane pod kątem głębokiej równości — `{a:1, b:2}` oraz `{b:2, a:1}`
są dopasowywane jako ten sam klucz.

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

Metody filtrowania w stylu TanStack znajdują się w **kliencie**;
niskopoziomowe metody odczytu i zapisu znajdują się w **QueryCache**
(`client.getQueryCache()`):

| Metoda | Gdzie się znajduje | Efekt |
| ------ | ------------------ | ----- |
| `getQueryCache().get(key)` | cache | Odczytaj zbuforowane dane bez subskrybowania |
| `getQueryCache().set(key, data)` | cache | Zapisz bezpośrednio do pamięci podręcznej i unieważnij trwające odczyty dla tego klucza |
| `getQueryCache().setError(key, error)` | cache | Zapisz jawny stan błędu dla wpisu zapytania |
| `invalidateQueries(filters)` | klient | Oznacz pasujące zapytania zwykłe i nieskończone jako nieświeże, utrzymując widoczność zbuforowanych wartości; aktywni subskrybenci pobierają dane ponownie (zapytania nieskończone odświeżają zachowane strony po kolei i zatwierdzają je razem) |
| `removeQueries(filters)` | klient | Usuń z pamięci podręcznej |
| `cancelQueries(filters)` | klient | Przerwij trwające zapytania pasujące do filtra |
| `prefetchQuery(key, fetcher)` | klient | Rozgrzej pamięć podręczną bez renderowania |
| `clear()` | klient | Usuń wszystko |

Bezpośrednie zapisy (`set`) i unieważnianie zastępują trwające odczyty oraz sygnalizują
anulowanie, dzięki czemu spóźniona odpowiedź z wcześniejszego żądania nie nadpisze nowszego
stanu. Zwykłe zapytania i zapytania nieskończone przechowują osobne wpisy w pamięci podręcznej, podczas gdy
metody filtrowania klienta (`invalidateQueries`, `removeQueries`, `cancelQueries`)
dopasowują oba rodzaje według tego samego obiektu `QueryFilters`.

### Granice kont i uprawnień {#account-and-permission-boundaries}

Po zakończeniu przez transport ewentualnego odświeżenia tokenu, końcowy kod `401` lub `403` czyści
zarówno zwykłe, jak i nieskończone wpisy dla tego konkretnego klucza zapytania (w tym zachowane
strony i kursory) oraz odrzuca każdą kopię wyświetlaną przez `keepPreviousData`. Przejściowa
awaria może pozostawić widoczną ostatnią udaną odpowiedź, natomiast po odmowie dostępu
późniejsza awaria utrzymuje wynik pusty.

Gdy serwer wyśle zdarzenie cofnięcia dostępu przed kolejnym odczytem, oznacz
dotknięty klucz natychmiast:

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` anuluje oczekujące odczyty dla tego klucza, więc spóźniona odpowiedź nie może
go ponownie wypełnić, a obserwatory ignorują `initialData` oraz `placeholderData`, dopóki
odmowa pozostaje zbuforowana — aż do kolejnego udanego odczytu lub jawnego zapisu.

Zmiana poświadczeń uwierzytelniania w istniejącym transporcie nadal nie
partycjonuje automatycznie `QueryCache`. Aby zapobiec pojawieniu się zbuforowanych odczytów
jednego konta lub roli po przełączeniu użytkowników bądź cofnięciu dostępu:

- Uwzględnij aktywne konto lub zakres uprawnień w kluczu zapytania, gdy zbuforowane
  widoki mogą przetrwać zmianę tożsamości.
- Wyłącz `keepPreviousData` na granicach przestrzeni roboczych lub poziomów autoryzacji.
- Wywołaj `client.clear()`, utwórz nową instancję `NetronReactClient` lub zamontuj ponownie
  `NetronProvider` / `MultiBackendProvider` z nowym reactowym atrybutem `key` przy wylogowaniu
  lub zmianie konta.

Aby funkcyjnie zaktualizować zbuforowaną wartość, wykonaj odczyt, a następnie zapis:

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### Wzorce filtrowania {#filter-patterns}

Metody filtrowania klienta przyjmują obiekt `QueryFilters` —
`{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`.
`queryKey` dopasowuje domyślnie po prefiksie; dodaj `exact: true`, aby uzyskać
dopasowanie dokładne.

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

Funkcyjna postać `predicate` pozwala unieważniać wpisy według wieku,
stanu lub dowolnego własnego warunku.

## Stale-while-revalidate {#stale-while-revalidate}

```tsx
users.getUser.useQuery([userId], {
  staleTime: 30_000,
  cacheTime: 5 * 60_000,
});
```

Przebieg po zamontowaniu komponentu:

```mermaid
flowchart LR
  Mount[Component mounts]
  Mount --> Check{In cache?}
  Check -- no --> Fetch[fetch + return]
  Check -- fresh --> Return[return cached]
  Check -- stale --> Revalidate[return stale + fetch in background]
  Revalidate --> UpdateCache[on success: cache update + re-render]
```

W wyniku udostępniana jest flaga `isStale` — komponenty mogą wyświetlać subtelny
wskaźnik odświeżania w trakcie działania strategii stale-while-revalidate.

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

Wzorzec postępowania:
1. **Anuluj** (`cancel`), aby uniknąć wyścigu z trwającymi pobraniami.
2. **Zrób migawkę** (`snapshot`) na potrzeby wycofania zmian.
3. **Zapisz optymistycznie**, aby natychmiast zaktualizować interfejs.
4. **Wycofaj przy błędzie** — przywróć migawkę.
5. **Unieważnij po zakończeniu** (`onSettled`) — zsynchronizuj ponownie ze stanem na serwerze.

## Unieważnianie oparte na tagach {#tag-based-invalidation}

W przypadku klientów HTTP bez Reacta podepnij `HttpCacheManager` do
peera i oznaczaj wywołania tagami przez płynne `.cache({ tags })`:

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

- `user:<id>` — unieważnij zapytania jednego użytkownika
- `tenant:<id>` — unieważnij zapytania jednego tenanta
- `entity:<type>` — unieważnij jedną kolekcję
- `feature:<flag>` — unieważnij po przełączeniu flagi funkcji

Pojedynczy wpis w pamięci podręcznej może mieć wiele tagów; unieważnienie któregokolwiek
z nich usuwa wpis. `cache.invalidate()` przyjmuje również wyrażenie regularne `RegExp`
dla klucza lub ciąg `'prefix*'` do unieważniania opartego na wzorcu.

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

Gdy użytkownik najedzie kursorem na link, pobierz wstępnie dane docelowe, aby
widok po przejściu wyrenderował się natychmiast.

## Statystyki pamięci podręcznej {#cache-stats}

Płynny `HttpCacheManager` udostępnia statystyki trafień i chybień:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Możesz je prezentować w narzędziach deweloperskich lub na panelu metryk.

## Zgodność z React Query {#react-query-parity}

API `QueryCache` w `netron-react` jest na wysokim poziomie celowo zgodne z TanStack
Query — jeśli znasz React Query, model mentalny przenosi się bezpośrednio. Różnice:

- Klucz pamięci podręcznej ma postać `[service, method, args]`, a nie dowolnego formatu.
- Warstwa pod spodem korzysta z `netron-browser`, a nie z surowego `fetch`.
- Subskrypcje działają przez hooki `useService` / `useQuery` o tym samym kształcie.

## Dobre praktyki {#best-practices}

- **`staleTime` ≥ 30 s** dla większości zapytań odczytujących — ogranicza zbędne
  ponowne pobrania.
- **`refetchOnWindowFocus: true`** dla paneli i widoków administracyjnych —
  utrzymuje świeżość danych po powrocie na kartę.
- **Aktualizacje optymistyczne** dla mutacji wymagających szybkiej reakcji — ale
  zawsze unieważniaj po zakończeniu (`settled`), aby zbiec ze stanem serwera.
- **Unieważniaj najszerszym sensownym kluczem** po mutacjach —
  unieważnienie `['users']` po utworzeniu użytkownika obejmuje wywołujących `list`
  + `count` + `getUser`.
- **Używaj tagów dla klientów bez Reacta** — łatwiej nad nimi zapanować
  niż nad wzorcami kluczy.
- **Nie buforuj wywołań mutujących.** `delete` / `update` nigdy nie powinny
  odczytywać z pamięci podręcznej.

## Antywzorce {#anti-patterns}

- **`staleTime: 0` wszędzie.** Niweczy sens buforowania; każde zamontowanie
  ponownie pobiera dane.
- **`cacheTime: Infinity`.** Pamięć podręczna rośnie bez ograniczeń; pierwsze wywołanie
  po przeładowaniu strony i tak jest zimne.
- **Ręczne zapisy do pamięci podręcznej z wielu komponentów.** Używaj
  unieważniania; ręczne zapisy się rozjeżdżają.
- **Buforowanie stronicowanych list bez kluczy uwzględniających stronę.**
  `[users, list, {page: 1}]` oraz `[users, list, {page: 2}]`
  muszą być osobnymi kluczami.
- **Unieważnianie po każdym naciśnięciu klawisza.** Zastosuj debounce lub przenieś do
  `onBlur`.

## Zobacz także {#see-also}

- [Klient przeglądarkowy](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — płynny `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Wiele backendów](./multi-backend.md) — współdzielona pamięć podręczna między backendami
