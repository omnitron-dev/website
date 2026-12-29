---
sidebar_position: 6
id: "pl/frontend/netron/caching"
slug: "/pl/docs/frontend/netron/caching"
title: "Buforowanie"
description: "Pamięć podręczna LRU, stale-while-revalidate, unieważnianie za pomocą tagów."
locale: "pl"
canonicalId: "frontend/netron/caching"
canonicalSha256: "513a04dacbd1db8d"
---

# Buforowanie {#caching}

netron-browser buforuje odpowiedzi HTTP poprzez swój **płynny interfejs HTTP** (`HttpCacheManager`); netron-react nakłada na niego pamięć podręczną zapytań z subskrypcjami świadomymi Reacta.

## Dwie warstwy buforowania {#two-cache-layers}

| Warstwa | Kiedy używać |
| ------- | ------------ |
| **płynna pamięć podręczna netron-browser** (`HttpCacheManager`) | Vanilla JS / web workery / klienci HTTP bez Reacta |
| **QueryCache w netron-react** | Aplikacje React — używany przez `useQuery` |

Obie warstwy współdzielą tę samą semantykę TTL / stale-while-revalidate / unieważniania za pomocą tagów. Wybierz jedną — nie buforuj podwójnie.

> Płynna pamięć podręczna wymaga jawnego włączenia dla każdego wywołania (`.cache(...)`) w usłudze uzyskanej przez `peer.queryFluentInterface(...)`. Podstawowa ścieżka `createClient()` / `HttpClient` **nie** buforuje — jej opcje `http.caching` / `http.cacheTTL` są obecnie nieaktywne.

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
| `staleTime` | `0` | Dane są świeże przez N ms; dopóki są świeże, subskrypcja nie wyzwala ponownego pobrania |
| `cacheTime` | `5 * 60_000` | Usunięcie z pamięci podręcznej po N ms od odmontowania ostatniego subskrybenta |
| `refetchOnMount` | `true` | Ponowne pobranie po zamontowaniu komponentu subskrybującego ten klucz |
| `refetchOnWindowFocus` | `true` | Ponowne pobranie po odzyskaniu fokusu przez kartę przeglądarki |
| `refetchOnReconnect` | `true` | Ponowne pobranie po ponownym nawiązaniu połączenia WS / sieciowego |
| `refetchInterval` | `false` | Okresowe ponowne pobieranie w ms (współdzieli jeden timer na `(cache, delay, queryKey)` pomiędzy obserwatorami; pomija cykle w trakcie wykonywania / w kolejce / w trakcie backoffu oraz nieprawidłowe wartości lub `> 2_147_483_647` ms) |
| `refetchIntervalInBackground` | `false` | Kontynuacja okresowego odpytywania, gdy karta jest ukryta (`document.hidden`) |
| `enabled` | `true` | Pominięcie zapytania, gdy wartość to `false` |
| `placeholderData` | — | Wartość początkowa przed pierwszym pobraniem |
| `select` | — | Transformacja `data` osobno dla każdej subskrypcji |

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

Argumenty są porównywane za pomocą głębokiej równości — `{a:1, b:2}` i `{b:2, a:1}` są dopasowywane jako równe. Niskopoziomowe funkcje pomocnicze do dopasowywania kluczy i grupowania aktualizacji (`hashQueryKey`, `matchQueryKey`, `matchQueryFilters`, `batchUpdates`, `deepEqual`, `calculateRetryDelay`, `createAbortSignal`) można również zaimportować bezpośrednio z `@omnitron-dev/netron-react/cache`.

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

Metody filtrujące w stylu TanStack znajdują się w obiekcie **klienta**; niskopoziomowe metody odczytu i zapisu znajdują się w **QueryCache** (`client.getQueryCache()`):

| Metoda | Miejsce | Efekt |
| ------ | ------- | ----- |
| `getQueryCache().get(key)` | cache | Odczyt buforowanych danych bez tworzenia subskrypcji |
| `getQueryCache().set(key, data)` | cache | Bezpośredni zapis do pamięci podręcznej oraz unieważnienie odczytów w toku dla tego klucza |
| `getQueryCache().setError(key, error)` | cache | Zapisanie jawnego stanu błędu dla wpisu zapytania |
| `getQueryCache().getReadStats()` | cache | Zagregowane liczniki dopuszczeń odczytów (`active`, `queued`, `peak`, `peakQueued`, `started`, `joined`, `rejected`, `cancelled`, `retries`) — bez kluczy, użytkowników ani ładunków |
| `invalidateQueries(filters)` | klient | Oznaczenie pasujących zapytań zwykłych i nieskończonych jako nieświeże przy zachowaniu widoczności buforowanych wartości; aktywni subskrybenci ponownie pobierają dane (zapytania nieskończone odświeżają zachowane strony po kolei i zatwierdzają je razem) |
| `removeQueries(filters)` | klient | Usunięcie z pamięci podręcznej |
| `cancelQueries(filters)` | klient | Przerwanie zapytań w toku pasujących do filtra |
| `prefetchQuery(key, (signal) => ..., opts?)` | klient | Wstępne wypełnienie pamięci podręcznej bez renderowania; dołącza do oczekującego już odczytu nawet przy pełnej kolejce, w przeciwnym razie pomija operację bez alokowania stanu w pamięci podręcznej po przekroczeniu limitu |
| `resetQueryScope()` | klient | Inkrementacja rewizji zakresu zapytań (`getQueryScopeRevision()`), wyczyszczenie pamięci podręcznej zapytań i mutacji oraz powiadomienie providerów |
| `clear()` | klient | Usunięcie wszystkiego |

Bezpośrednie zapisy (`set`) oraz unieważnianie unieważniają trwające odczyty i sygnalizują anulowanie, dzięki czemu spóźniona odpowiedź z wcześniejszego żądania nie nadpisze nowszego stanu. Zwykłe zapytania i zapytania nieskończone przechowują oddzielne wpisy w pamięci podręcznej, natomiast metody filtrujące klienta (`invalidateQueries`, `removeQueries`, `cancelQueries`) dopasowują oba rodzaje według tego samego obiektu `QueryFilters`.

### Granice konta i uprawnień {#account-and-permission-boundaries}

Po zakończeniu przez warstwę transportu ewentualnego odświeżania tokenu ostateczna odpowiedź `401` lub `403` czyści zarówno zwykłe, jak i nieskończone wpisy dla tego konkretnego klucza zapytania (w tym zachowane strony i kursory) oraz usuwa każdą kopię wyświetlaną przez `keepPreviousData`. Przejściowa awaria może pozostawić widoczną ostatnią pomyślną odpowiedź, natomiast po odmowie dostępu późniejsza awaria utrzymuje wynik pusty.

Gdy serwer prześle zdarzenie o odebraniu dostępu przed kolejnym odczytem, oznacz od razu odpowiedni klucz:

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` anuluje oczekujące odczyty dla tego klucza, więc spóźniona odpowiedź nie może go ponownie wypełnić, a obserwatorzy ignorują `initialData` oraz `placeholderData`, dopóki odmowa jest zapisana w pamięci podręcznej — aż do kolejnego pomyślnego odczytu lub jawnego zapisu.

Od wersji Omnitron 0.4.42 `NetronReactClient` automatycznie obserwuje skonfigurowany `AuthenticationClient` przez `watchAuthScope` (z użyciem `WeakRef`, aby klient nie był zatrzymywany w pamięci) i resetuje pamięci podręczne zapytań oraz mutacji zawsze, gdy zmieni się uwierzytelniony zakres (ID użytkownika, ID sesji, role, uprawnienia, zakresy, typ/wydawca/odbiorca tokenu, nieprzezroczyste tokeny lub niepuste metadane kontekstu). Zwykłe odświeżenia tokenu zachowujące ten sam zweryfikowany zakres pozostawiają pamięć podręczną nienaruszoną.

Gdy aplikacja przełącza granicę autoryzacji poza samym tokenem uwierzytelniania (na przykład aktywną przestrzeń roboczą, tenanta lub organizację), zresetuj zakres pamięci podręcznej jawnie, bez rozłączania połączeń transportowych:

- Wywołaj `client.resetQueryScope()` na kliencie `NetronReactClient` dla pojedynczego backendu (`<NetronProvider>` przypisuje klucz swojemu poddrzewu kontekstu według `getQueryScopeRevision()`, dzięki czemu obserwatorzy montują się ponownie w czysty sposób, a własność transportu pozostaje poza granicą objętą kluczem).
- Przekaż nieprzezroczysty prop `cacheScope` (rewizję tenanta/organizacji/uprawnień, nigdy token) do `<MultiBackendProvider cacheScope={scopeRevision}>`.
- Uwzględniaj aktywną przestrzeń roboczą lub tenanta w kluczu zapytania i wyłącz `keepPreviousData` przy przekraczaniu granic autoryzacji.
- Użyj [`useSensitiveQuery`](./react.md#usesensitivequery) dla widoków, które muszą wycofywać dane synchronicznie przy zdarzeniu `pagehide`, ukryciu karty lub utracie fokusu okna. Warianty wrażliwe działają w prywatnych przestrzeniach nazw pamięci podręcznej odizolowanych od zwykłych wpisów `useQuery` (i wykluczonych z `dehydrate()`), wygasają natychmiast po odmontowaniu ostatniego obserwatora i nadal są odwoływane przez publiczne `remove(queryKey)`, `invalidate(queryKey)`, `cancelAll` oraz odmowy dostępu 401/403.

### Ograniczone współdzielone odczyty i anulowanie {#bounded-shared-reads-and-cancellation}

Każdy `QueryCache` egzekwuje przypisany do siebie `QueryScheduler` po złączeniu po kluczu zapytania, a przed wysłaniem wywołania RPC. Limity skonfigurujesz przez `QueryLimits` w `NetronReactClient` (`cache: { maxConcurrent, maxQueued }`) lub w `<MultiBackendProvider cacheOptions={{ maxConcurrent, maxQueued }}>`:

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

Nieprawidłowe limity rzucają `RangeError`. Odrębne odczyty wykraczające poza kolejkę FIFO kończą się odrzuceniem z błędem `QueryCapacityError` (`retryable === false`), natomiast ponowne próby zachowują ten sam slot dopuszczenia. `QueryCache` śledzi także aktywnych włączonych czytelników osobno od pasywnych nasłuchujących: gdy ostatni włączony obserwator odmontuje się lub zostanie wyłączony, niezachowany odczyt w tle zostaje przerwany po jednym mikrozadaniu (co zachowuje działanie React StrictMode i ponownej subskrypcji przez rodzeństwo). Jawne wywołania `refetch()`, `prefetchQuery()` oraz pobierania z `suspense: true` pozostają zachowane po odmontowaniu.

Aby zmodyfikować buforowaną wartość funkcyjnie, wykonaj odczyt, a następnie zapis:

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### Wzorce filtrowania {#filter-patterns}

Metody filtrujące klienta przyjmują obiekt `QueryFilters` — `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`. Domyślnie `queryKey` działa jako dopasowanie prefiksowe; dodaj `exact: true`, aby wymusić dokładne dopasowanie.

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

Funkcyjna postać `predicate` pozwala unieważniać wpisy według wieku, stanu lub dowolnego własnego warunku.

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

Właściwość `isStale` jest udostępniana w wyniku — komponenty mogą wyświetlać subtelny wskaźnik „odświeżania”, gdy w tle działa mechanizm stale-while-revalidate.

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
2. **Migawka** na potrzeby wycofania zmian.
3. **Optymistyczny zapis** dla natychmiastowej reakcji interfejsu użytkownika.
4. **Wycofanie przy błędzie** — przywrócenie migawki.
5. **Unieważnienie po zakończeniu** — ponowna synchronizacja ze stanem serwera.

## Unieważnianie na podstawie tagów {#tag-based-invalidation}

W przypadku klientów HTTP bez Reacta podepnij `HttpCacheManager` do peera i oznaczaj wywołania tagami za pomocą płynnego `.cache({ tags })`:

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
- `feature:<flag>` — unieważnienie po zmianie flagi funkcji

Pojedynczy wpis w pamięci podręcznej może mieć wiele tagów; unieważnienie któregokolwiek z nich usuwa wpis i odłącza wszystkie pasujące oczekujące odczyty w toku. `cache.invalidate()` przyjmuje także wyrażenie regularne `RegExp` dla klucza lub ciąg `'prefix*'` do unieważniania opartego na wzorcu.

`HttpCacheManager` udostępnia również obiekt `scope` obracany przy `clear()` (unieważniający trwające wypełnienia i resetujący zakres deduplikacji), metodę `getShared(key, fetcher, options, onEntry?, signal?)` do łączenia współbieżnych chybień o zgodnej polityce buforowania i posortowanych tagach oraz połączone usuwanie wpisów według kolejności zapisu `maxEntries` + `maxSizeBytes` (zbyt duże wpisy omijają pamięć podręczną i czyszczą starszą wartość pod tym kluczem bez usuwania niepowiązanych wpisów). W `QueryBuilder` metoda `.dedupe(intentId)` zawęża deduplikację w toku do `(transport, cacheManager.scope, service, method, intent, optimistic)` (optymistyczny zapis deduplikuje się wyłącznie przy jawnym `.dedupe(intentId)`), `.optimistic()` i `.background()` nie mogą być łączone, a `.invalidateOn(tags)` unieważnia tagi jednorazowo po sukcesie w ramach źródłowego `cacheManager.scope`.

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

Gdy użytkownik najedzie kursorem na odnośnik, pobierz wstępnie dane docelowe, aby widok wyrenderował się natychmiast. Funkcja `fetcher` otrzymuje `AbortSignal`; `prefetchQuery` dołącza do oczekującego już odczytu dla tego samego klucza nawet wtedy, gdy kolejka odczytów jest pełna, a w przeciwnym razie pomija operację bez alokowania stanu pamięci podręcznej (zwiększając `getReadStats().rejected`), gdy pojemność jest wysycona.

## Statystyki pamięci podręcznej {#cache-stats}

Płynny `HttpCacheManager` udostępnia statystyki trafień i chybień:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Wyświetl je w narzędziach deweloperskich lub na pulpicie metryk.

## Zgodność z React Query {#react-query-parity}

API QueryCache w netron-react jest celowo zgodne na wysokim poziomie z TanStack Query — jeśli znasz React Query, model mentalny przenosi się bezpośrednio. Różnice:

- Klucz pamięci podręcznej to `[service, method, args]`, a nie dowolny format.
- Warstwą bazową jest netron-browser, a nie surowe fetch.
- Subskrypcja odbywa się przez hooki `useService` / `useQuery`; kształt API jest taki sam.

## Dobre praktyki {#best-practices}

- **`staleTime` ≥ 30 s** dla większości zapytań odczytujących — oszczędza zbędne ponowne pobrania.
- **`refetchOnWindowFocus: true`** w panelach i widokach administracyjnych — utrzymuje świeżość danych po powrocie do karty.
- **Optymistyczne aktualizacje** dla mutacji wymagających szybkiej reakcji — ale zawsze unieważniaj po zakończeniu, aby uzgodnić stan z serwerem.
- **Unieważniaj najszerszym rozsądnym kluczem** po mutacjach — unieważnienie `['users']` po utworzeniu użytkownika obejmuje wywołania `list`, `count` i `getUser`.
- **Używaj tagów dla klientów bez Reacta** — łatwiejsze do opanowania niż wzorce kluczy.
- **Nie buforuj wywołań mutujących.** `delete` / `update` nigdy nie powinny czytać z pamięci podręcznej.

## Antywzorce {#anti-patterns}

- **`staleTime: 0` wszędzie.** Niweczy sens buforowania; każde zamontowanie pobiera dane ponownie.
- **`cacheTime: Infinity`.** Pamięć podręczna rośnie bez ograniczeń; pierwsze wywołanie po przeładowaniu strony i tak jest zimne.
- **Ręczne zapisy do pamięci podręcznej z wielu komponentów.** Używaj unieważniania; ręczne zapisy rozjeżdżają się ze sobą.
- **Buforowanie stronicowanych list bez kluczy świadomych numeru strony.** `[users, list, {page: 1}]` oraz `[users, list, {page: 2}]` muszą być osobnymi kluczami.
- **Unieważnianie po każdym naciśnięciu klawisza.** Zastosuj debounce albo przenieś do `onBlur`.

## Zobacz też {#see-also}

- [Klient przeglądarkowy](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — płynny interfejs `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Wiele backendów](./multi-backend.md) — współdzielona pamięć podręczna między backendami
