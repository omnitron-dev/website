---
sidebar_position: 6
id: "pl/frontend/netron/caching"
slug: "/pl/docs/frontend/netron/caching"
title: "Buforowanie"
description: "Pamięć podręczna LRU, strategia stale-while-revalidate, unieważnianie na podstawie tagów."
locale: "pl"
canonicalId: "frontend/netron/caching"
canonicalSha256: "301ea4e9f384857b"
---

# Buforowanie {#caching}

netron-browser buforuje odpowiedzi HTTP poprzez swój **płynny interfejs HTTP** (`HttpCacheManager`); netron-react nakłada na niego pamięć podręczną zapytań z subskrypcjami dostosowanymi do Reacta.

## Dwie warstwy pamięci podręcznej {#two-cache-layers}

| Warstwa | Kiedy używać |
| ------- | ------------ |
| **Płynny cache netron-browser** (`HttpCacheManager`) | Vanilla JS / web workery / klienci HTTP bez Reacta |
| **QueryCache w netron-react** | Aplikacje React — używany przez `useQuery` |

Obie warstwy współdzielą tę samą semantykę TTL / stale-while-revalidate / unieważniania po tagach. Wybierz jedną — nie buforuj podwójnie.

> Płynny cache jest włączany opcjonalnie dla pojedynczego wywołania (`.cache(...)`) na
> usłudze uzyskanej przez `peer.queryFluentInterface(...)`. Podstawowa ścieżka
> `createClient()` / `HttpClient` **nie** buforuje — jej opcje `http.caching` /
> `http.cacheTTL` są obecnie nieaktywne.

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
| `staleTime` | `0` | Dane są świeże przez N ms; dopóki są świeże, subskrypcja nie ponawia zapytania |
| `cacheTime` | `5 * 60_000` | Usunięcie z pamięci podręcznej N ms po odmontowaniu ostatniego subskrybenta |
| `refetchOnMount` | `true` | Ponowne pobranie przy zamontowaniu komponentu subskrybującego ten klucz |
| `refetchOnWindowFocus` | `true` | Ponowne pobranie, gdy karta przeglądarki odzyska fokus |
| `refetchOnReconnect` | `true` | Ponowne pobranie po ponownym nawiązaniu połączenia WS / sieciowego |
| `refetchInterval` | `false` | Okresowe ponowne pobieranie w ms (pomija klucze w trakcie realizacji oraz nieprawidłowe wartości / `> 2_147_483_647` ms) |
| `refetchIntervalInBackground` | `false` | Kontynuowanie odpytywania interwałowego, gdy karta jest ukryta (`document.hidden`) |
| `enabled` | `true` | Pominięcie zapytania, gdy ma wartość `false` |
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

Argumenty są porównywane za pomocą głębokiej równości (deep-equal) — `{a:1, b:2}` i `{b:2, a:1}`
pasują do siebie. Niskopoziomowe funkcje pomocnicze do dopasowywania kluczy i grupowania aktualizacji (`hashQueryKey`,
`matchQueryKey`, `matchQueryFilters`, `batchUpdates`, `deepEqual`,
`calculateRetryDelay`, `createAbortSignal`) można również zaimportować bezpośrednio z
`@omnitron-dev/netron-react/cache`.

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

Metody filtrujące w stylu TanStack znajdują się na **kliencie**; niskopoziomowe metody odczytu i zapisu znajdują się w **QueryCache** (`client.getQueryCache()`):

| Metoda | Gdzie się znajduje | Działanie |
| ------ | ------------------ | --------- |
| `getQueryCache().get(key)` | cache | Odczyt zbuforowanych danych bez tworzenia subskrypcji |
| `getQueryCache().set(key, data)` | cache | Bezpośredni zapis do pamięci podręcznej i unieważnienie trwających odczytów dla tego klucza |
| `getQueryCache().setError(key, error)` | cache | Zapisanie jawnego stanu błędu dla wpisu zapytania |
| `getQueryCache().getReadStats()` | cache | Agregacja liczników przyjętych odczytów (`active`, `queued`, `peak`, `peakQueued`, `started`, `joined`, `rejected`, `cancelled`, `retries`) — bez kluczy, użytkowników ani ładunków |
| `invalidateQueries(filters)` | klient | Oznaczenie pasujących zapytań zwykłych i nieskończonych jako nieaktualnych przy zachowaniu widoczności zbuforowanych wartości; aktywni subskrybenci pobierają dane ponownie (zapytania nieskończone odświeżają zachowane strony po kolei i zatwierdzają je razem) |
| `removeQueries(filters)` | klient | Usunięcie z pamięci podręcznej |
| `cancelQueries(filters)` | klient | Przerwanie trwających zapytań pasujących do filtra |
| `prefetchQuery(key, (signal) => ..., opts?)` | klient | Wstępne wypełnienie pamięci podręcznej bez renderowania; dołącza do już trwającego odczytu nawet przy pełnej kolejce, w przeciwnym razie pomija operację bez alokowania stanu w pamięci podręcznej przy nasyceniu |
| `resetQueryScope()` | klient | Zwiększenie rewizji zakresu zapytań (`getQueryScopeRevision()`), wyczyszczenie pamięci podręcznej zapytań i mutacji oraz powiadomienie providerów |
| `clear()` | klient | Usunięcie wszystkiego |

Bezpośrednie zapisy (`set`) oraz unieważnianie zastępują trwające odczyty i sygnalizują anulowanie, dzięki czemu spóźniona odpowiedź z wcześniejszego żądania nie nadpisze nowszego stanu. Zwykłe zapytania i zapytania nieskończone przechowują osobne wpisy w pamięci podręcznej, natomiast metody filtrujące klienta (`invalidateQueries`, `removeQueries`, `cancelQueries`) dopasowują oba typy za pomocą tego samego `QueryFilters`.

### Granice kont i uprawnień {#account-and-permission-boundaries}

Gdy warstwa transportu zakończy ewentualne odświeżanie tokenu, końcowy status `401` lub `403` czyści zarówno zwykłe, jak i nieskończone wpisy dla tego konkretnego klucza zapytania (łącznie z zachowanymi stronami i kursorami) oraz usuwa kopię wyświetlaną przez `keepPreviousData`. Przejściowa awaria może pozostawić widoczną ostatnią poprawną odpowiedź, natomiast po odmowie dostępu późniejsza awaria utrzymuje pusty wynik.

Gdy serwer wyśle zdarzenie cofnięcia dostępu przed kolejnym odczytem, oznacz od razu odpowiedni klucz:

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` anuluje oczekujące odczyty dla tego klucza, aby spóźniona odpowiedź nie mogła go ponownie wypełnić, a obserwatorzy ignorują `initialData` oraz `placeholderData`, dopóki odmowa jest zbuforowana — aż do kolejnego udanego odczytu lub jawnego zapisu.

Od wersji Omnitron 0.4.42 `NetronReactClient` automatycznie obserwuje skonfigurowanego klienta `AuthenticationClient` za pomocą `watchAuthScope` (używając `WeakRef`, aby nie zatrzymywać klienta w pamięci) i resetuje pamięć podręczną zapytań oraz mutacji za każdym razem, gdy zmieni się uwierzytelniony zakres (ID użytkownika, ID sesji, role, uprawnienia, zakresy, typ/wystawca/odbiorca tokenu, nieprzezroczyste tokeny lub niepuste metadane kontekstu). Zwykłe odświeżenia tokenu, które zachowują ten sam zweryfikowany zakres, utrzymują pamięć podręczną w stanie nienaruszonym.

Gdy aplikacja przełącza granicę autoryzacji poza samym tokenem uwierzytelniania (na przykład aktywny obszar roboczy, tenanta lub organizację), zresetuj zakres pamięci podręcznej jawnie bez zrywania połączeń transportowych:

- Wywołaj `client.resetQueryScope()` na kliencie `NetronReactClient` dla pojedynczego backendu (`<NetronProvider>` kluczuje swoje poddrzewo kontekstu za pomocą `getQueryScopeRevision()`, dzięki czemu obserwatorzy montują się czysto od nowa, podczas gdy własność transportu pozostaje poza kluczowaną granicą).
- Przekaż nieprzezroczystą właściwość `cacheScope` (rewizję tenanta/organizacji/uprawnień, nigdy token) do `<MultiBackendProvider cacheScope={scopeRevision}>`.
- Uwzględnij aktywny obszar roboczy lub tenanta w kluczu zapytania i wyłącz `keepPreviousData` przy przekraczaniu granic autoryzacji.

### Ograniczone współdzielone odczyty i anulowanie {#bounded-shared-reads-and-cancellation}

Każdy `QueryCache` egzekwuje własny `QueryScheduler` po scaleniu kluczy zapytań i przed wysłaniem wywołania RPC. Skonfiguruj limity za pomocą `QueryLimits` w `NetronReactClient` (`cache: { maxConcurrent, maxQueued }`) lub `<MultiBackendProvider cacheOptions={{ maxConcurrent, maxQueued }}>`:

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

Nieprawidłowe limity rzucają `RangeError`. Odrębne odczyty wykraczające poza kolejkę FIFO są odrzucane z błędem `QueryCapacityError` (`retryable === false`), podczas gdy ponowne próby zachowują to samo miejsce w kolejce przyjęć. `QueryCache` śledzi również aktywnych włączonych czytelników niezależnie od pasywnych słuchaczy: gdy ostatni włączony obserwator odmontuje się lub zostanie wyłączony, niezachowywany odczyt w tle zostaje przerwany po jednym mikrozadaniu (co chroni działanie React StrictMode i ponowne subskrypcje sąsiednich komponentów). Jawne wywołania `refetch()`, `prefetchQuery()` oraz pobrania z `suspense: true` pozostają zachowane po odmontowaniu.

Aby zmodyfikować zbuforowaną wartość funkcyjnie, wykonaj odczyt, a następnie zapis:

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### Wzorce filtrowania {#filter-patterns}

Metody filtrujące klienta przyjmują obiekt `QueryFilters` — `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`. `queryKey` domyślnie dopasowuje prefiks; dodaj `exact: true`, aby uzyskać dokładne dopasowanie.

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

Flaga `isStale` jest udostępniana w wyniku — komponenty mogą wyświetlać subtelny wskaźnik „odświeżania” podczas działania strategii stale-while-revalidate.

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
1. **Anuluj**, aby uniknąć wyścigu z trwającymi pobraniami.
2. **Zrób migawkę** na potrzeby wycofania zmian.
3. **Zapisz optymistycznie**, aby zapewnić natychmiastową reakcję interfejsu.
4. **Wycofaj w razie błędu** — przywróć migawkę.
5. **Unieważnij po zakończeniu** — zsynchronizuj stan ze stanem serwera.

## Unieważnianie na podstawie tagów {#tag-based-invalidation}

Dla klientów HTTP bez Reacta podłącz `HttpCacheManager` do peera i oznaczaj wywołania tagami poprzez płynne `.cache({ tags })`:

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

- `user:<id>` — unieważnienie zapytań jednego użytkownika
- `tenant:<id>` — unieważnienie zapytań jednego tenanta
- `entity:<type>` — unieważnienie jednej kolekcji
- `feature:<flag>` — unieważnienie przy przełączeniu flagi

Pojedynczy wpis w pamięci podręcznej może mieć wiele tagów; unieważnienie któregokolwiek z nich usuwa wpis. `cache.invalidate()` akceptuje również wyrażenie regularne `RegExp` dla klucza lub ciąg znaków `'prefix*'` do unieważniania na podstawie wzorca.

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
          (signal) => client.invoke('projects', 'getProject', [id], { signal }),
        );
      }}
    >
      {name}
    </Link>
  );
}
```

Gdy użytkownik najedzie kursorem na link, pobierz wstępnie dane docelowe, aby widok po przejściu wyrenderował się natychmiast. Funkcja `fetcher` otrzymuje `AbortSignal`; `prefetchQuery` dołącza do już trwającego odczytu dla tego samego klucza nawet wtedy, gdy kolejka odczytów jest pełna, a w przeciwnym razie pomija operację bez alokowania stanu w pamięci podręcznej (zwiększając `getReadStats().rejected`), gdy przepustowość jest nasycona.

## Statystyki pamięci podręcznej {#cache-stats}

Płynny `HttpCacheManager` udostępnia statystyki trafień i chybień:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Wyświetl je w devtoolsach lub na pulpicie metryk.

## Zgodność z React Query {#react-query-parity}

Interfejs API QueryCache w netron-react jest celowo zgodny na wysokim poziomie z TanStack Query — jeśli znasz React Query, model mentalny pozostaje taki sam. Różnice:

- Klucz pamięci podręcznej ma postać `[service, method, args]`, a nie dowolny format.
- Warstwa bazowa to netron-browser, a nie surowe fetch.
- Subskrypcje odbywają się przez hooki `useService` / `useQuery`; ten sam kształt API.

## Dobre praktyki {#best-practices}

- **`staleTime` ≥ 30 s** dla większości zapytań odczytu — ogranicza zbędne ponowne pobrania.
- **`refetchOnWindowFocus: true`** dla pulpitów i paneli administracyjnych — utrzymuje świeżość danych po powrocie na kartę.
- **Optymistyczne aktualizacje** dla mutacji wymagających szybkiej reakcji — ale zawsze unieważniaj po zakończeniu, aby zrównać stan z prawdą po stronie serwera.
- **Unieważniaj najszerszym sensownym kluczem** po mutacjach — unieważnienie `['users']` po utworzeniu użytkownika obejmuje wywołujących `list` + `count` + `getUser`.
- **Używaj tagów dla klientów bez Reacta** — łatwiej nad nimi zapanować niż nad wzorcami kluczy.
- **Nie buforuj wywołań mutujących.** Operacje `delete` / `update` nigdy nie powinny czytać z pamięci podręcznej.

## Antywzorce {#anti-patterns}

- **`staleTime: 0` wszędzie.** Niweczy sens buforowania; każde zamontowanie pobiera dane od nowa.
- **`cacheTime: Infinity`.** Pamięć podręczna rośnie bez ograniczeń; pierwsze wywołanie po przeładowaniu strony i tak jest zimne.
- **Ręczne zapisy do pamięci podręcznej z wielu komponentów.** Używaj unieważniania; ręczne zapisy prowadzą do rozjazdów stanu.
- **Buforowanie stronicowanych list bez kluczy uwzględniających stronę.** `[users, list, {page: 1}]` i `[users, list, {page: 2}]` muszą być osobnymi kluczami.
- **Unieważnianie po każdym naciśnięciu klawisza.** Zastosuj debounce lub przenieś je do `onBlur`.

## Zobacz także {#see-also}

- [Klient przeglądarkowy](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — płynny `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Obsługa wielu backendów](./multi-backend.md) — współdzielona pamięć podręczna między backendami
