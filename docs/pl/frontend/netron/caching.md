---
sidebar_position: 6
id: "pl/frontend/netron/caching"
slug: "/pl/docs/frontend/netron/caching"
title: "Buforowanie"
description: "Cache LRU, strategia stale-while-revalidate, unieważnianie tagami."
locale: "pl"
canonicalId: "frontend/netron/caching"
canonicalSha256: "120690cbb5026590"
---

# Buforowanie {#caching}

netron-browser buforuje odpowiedzi HTTP za pomocą swojego **płynnego interfejsu HTTP**
(`HttpCacheManager`); netron-react nakłada na niego warstwę cache'u zapytań
z subskrypcjami dopasowanymi do Reacta.

## Dwie warstwy cache'u {#two-cache-layers}

| Warstwa | Kiedy używać |
| ------- | ------------ |
| **fluent cache w netron-browser** (`HttpCacheManager`) | Vanilla JS / Web Workery / klienci HTTP bez Reacta |
| **QueryCache w netron-react** | Aplikacje Reactowe — używany przez `useQuery` |

Obie warstwy współdzielą tę samą semantykę TTL, stale-while-revalidate oraz
unieważniania tagami. Wybierz jedną z nich — nie buforuj podwójnie.

> Cache typu fluent jest włączany jawnie dla każdego wywołania (`.cache(...)`) w
> usłudze uzyskanej przez `peer.queryFluentInterface(...)`.
> Podstawowa ścieżka `createClient()` / `HttpClient` **nie** buforuje —
> jej opcje `http.caching` / `http.cacheTTL` są obecnie
> nieaktywne.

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
| `staleTime` | `0` | Dane pozostają świeże przez N ms; dopóki są świeże, subskrypcja nie wywołuje ponownego pobrania |
| `cacheTime` | `5 * 60_000` | Usunięcie z cache'u po N ms od odmontowania ostatniego subskrybenta |
| `refetchOnMount` | `true` | Ponowne pobranie przy montowaniu komponentu subskrybującego ten klucz |
| `refetchOnWindowFocus` | `true` | Ponowne pobranie, gdy karta odzyska fokus |
| `refetchOnReconnect` | `true` | Ponowne pobranie po ponownym nawiązaniu połączenia WS / sieciowego |
| `refetchInterval` | `false` | Okresowe odświeżanie w ms (współdzieli jeden timer na krotkę `(cache, delay, queryKey)` między obserwatorami; pomija wywołania w trakcie, w kolejce, w stanie backoff oraz wartości nieprawidłowe lub `> 2_147_483_647` ms) |
| `refetchIntervalInBackground` | `false` | Kontynuuj okresowe odpytywanie, gdy karta jest ukryta (`document.hidden`) |
| `enabled` | `true` | Pomiń zapytanie, gdy wartość to `false` |
| `placeholderData` | — | Wartość początkowa przed pierwszym pobraniem |
| `select` | — | Przekształcenie `data` na poziomie pojedynczej subskrypcji |

### Klucz cache'u {#cache-key}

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
są uznawane za zgodne. Niskopoziomowe funkcje pomocnicze do dopasowywania kluczy i grupowania aktualizacji (`hashQueryKey`,
`matchQueryKey`, `matchQueryFilters`, `batchUpdates`, `deepEqual`,
`calculateRetryDelay`, `createAbortSignal`) można również zaimportować bezpośrednio z
`@omnitron-dev/netron-react/cache`.

### Programowy dostęp do cache'u {#programmatic-cache-access}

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

Metody filtrujące w stylu TanStack znajdują się na **kliencie**;
niskopoziomowe metody odczytu i zapisu znajdują się w **QueryCache**
(`client.getQueryCache()`):

| Metoda | Znajduje się na | Efekt |
| ------ | --------------- | ----- |
| `getQueryCache().get(key)` | cache | Odczyt zbuforowanych danych bez tworzenia subskrypcji |
| `getQueryCache().set(key, data)` | cache | Bezpośredni zapis do cache'u i zastąpienie trwających odczytów dla tego klucza |
| `getQueryCache().setError(key, error)` | cache | Zapisanie jawnego stanu błędu we wpisie zapytania |
| `getQueryCache().getReadStats()` | cache | Zbiorcze liczniki dopuszczania odczytów (`active`, `queued`, `peak`, `peakQueued`, `started`, `joined`, `rejected`, `cancelled`, `retries`) — bez kluczy, użytkowników ani ładunków |
| `invalidateQueries(filters)` | klient | Oznaczenie pasujących zapytań zwykłych i nieskończonych jako nieświeże przy zachowaniu widocznych wartości z cache'u; aktywni subskrybenci pobierają dane ponownie (zapytania nieskończone odświeżają zachowane strony po kolei i zatwierdzają wynik razem) |
| `removeQueries(filters)` | klient | Usunięcie z cache'u |
| `cancelQueries(filters)` | klient | Przerwanie trwających zapytań pasujących do filtra |
| `prefetchQuery(key, (signal) => ..., opts?)` | klient | Wstępne rozgrzanie cache'u bez renderowania; dołącza do już oczekującego odczytu nawet przy pełnej kolejce, w przeciwnym razie pomija bez alokowania stanu cache'u w przypadku nasycenia |
| `resetQueryScope()` | klient | Inkrementacja rewizji zakresu zapytań (`getQueryScopeRevision()`), wyczyszczenie cache'ów zapytań i mutacji oraz powiadomienie providerów |
| `clear()` | klient | Usunięcie wszystkiego |

Bezpośrednie zapisy (`set`) oraz unieważnienie wypierają trwające odczyty i sygnalizują
anulowanie, dzięki czemu spóźniona odpowiedź z wcześniejszego żądania nie może nadpisać nowszego
stanu. Każda migawka zapytania śledzi `QueryRead` (`lastReadRevision: number` oraz
`isReadConfirmed: boolean`): `lastReadRevision` rośnie monotonicznie raz na
zaakceptowany odczyt z cache'u między obserwatorami, natomiast zapisy lokalne (`set`/`update`),
`invalidate`, `setError`, backoff ponownych prób (`onBackoff`) oraz hydracja SSR ustawiają
`isReadConfirmed` na `false` bez cofania `lastReadRevision`. Ponowne zamontowanie
z zachowanymi danymi i zapisanym błędem uwidacznia status `'error'`, zamiast
ukrywać nieudany odczyt w tle. Zwykłe zapytania i zapytania nieskończone przechowują osobne wpisy w cache'u, natomiast
metody filtrujące klienta (`invalidateQueries`, `removeQueries`, `cancelQueries`)
dopasowują oba typy według tych samych `QueryFilters`.

### Granice kont i uprawnień {#account-and-permission-boundaries}

Po zakończeniu przez transport ewentualnego odświeżania tokenu ostateczny kod `401` lub `403` czyści
zarówno zwykłe, jak i nieskończone wpisy dla dokładnie tego klucza zapytania (w tym zachowane
strony i kursory) oraz odrzuca wszelkie kopie wyświetlane przez `keepPreviousData`. Przejściowa
awaria może pozostawić widoczną ostatnią poprawną odpowiedź, natomiast po odmowie
dostępu późniejsza awaria utrzymuje wynik pusty.

Gdy serwer wyśle zdarzenie cofnięcia dostępu przed kolejnym odczytem, oznacz
odpowiedni klucz natychmiast:

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` anuluje oczekujące odczyty dla tego klucza, aby spóźniona odpowiedź nie mogła
go ponownie wypełnić, a obserwatorzy ignorują `initialData` oraz `placeholderData`, dopóki
odmowa pozostaje w cache'u — aż do kolejnego udanego odczytu lub jawnego zapisu.

Od wersji Omnitron 0.4.42 `NetronReactClient` automatycznie obserwuje skonfigurowany obiekt
`AuthenticationClient` za pomocą `watchAuthScope` (wykorzystując `WeakRef`, dzięki czemu klient
nie jest przetrzymywany w pamięci) i resetuje cache'e zapytań oraz mutacji za każdym razem, gdy
zmieni się uwierzytelniony zakres (ID użytkownika, ID sesji, role, uprawnienia, zakresy,
typ/wystawca/odbiorca tokenu, nieprzezroczyste tokeny lub niepuste metadane kontekstu).
Zwykłe odświeżenia tokenu zachowujące ten sam zweryfikowany zakres pozostawiają cache
nienaruszony.

Gdy aplikacja przełącza granicę autoryzacji poza samym tokenem uwierzytelniania
(na przykład aktywną przestrzeń roboczą, najemcę lub organizację), zresetuj
zakres cache'u jawnie bez zrywania połączeń transportowych:

- Wywołaj `client.resetQueryScope()` na jednobackendowym `NetronReactClient`
  (`<NetronProvider>` przypisuje klucz swojemu poddrzewu kontekstu według `getQueryScopeRevision()`, dzięki czemu
  obserwatorzy montują się ponownie w czysty sposób, podczas gdy własność transportu pozostaje poza granicą
  objętą kluczem).
- Przekaż nieprzezroczysty prop `cacheScope` (rewizję najemcy/organizacji/uprawnień, nigdy
  token) do `<MultiBackendProvider cacheScope={scopeRevision}>`.
- Uwzględnij aktywną przestrzeń roboczą lub najemcę w kluczu zapytania i wyłącz
  `keepPreviousData` podczas przekraczania granic autoryzacji.
- Użyj [`useSensitiveQuery`](./react.md#usesensitivequery) w widokach, które muszą
  wycofywać dane synchronicznie przy zdarzeniu `pagehide`, ukryciu karty lub utracie fokusu okna. Warianty
  wrażliwe rezydują w prywatnych przestrzeniach nazw cache'u odizolowanych od zwykłych wpisów `useQuery`
  (oraz wykluczonych z `dehydrate()`), wygasają natychmiast po odmontowaniu ostatniego
  obserwatora i nadal są unieważniane przez publiczne `remove(queryKey)`,
  `invalidate(queryKey)`, `cancelAll` oraz odmowy dostępu 401/403.

### Ograniczone współdzielone odczyty i anulowanie {#bounded-shared-reads-and-cancellation}

Każdy `QueryCache` egzekwuje dedykowany harmonogram `QueryScheduler` po połączeniu zapytań o tym samym
kluczu i przed wysłaniem wywołania RPC. Limity konfiguruje się przez `QueryLimits` w
`NetronReactClient` (`cache: { maxConcurrent, maxQueued }`) lub
`<MultiBackendProvider cacheOptions={{ maxConcurrent, maxQueued }}>`:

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

Nieprawidłowe limity rzucają `RangeError`. Odrębne odczyty wykraczające poza kolejkę FIFO kończą się
błędem `QueryCapacityError` (`retryable === false`), podczas gdy ponowne próby utrzymują ten sam
przydzielony slot. `QueryCache` śledzi także aktywnych, włączonych czytelników oddzielnie od
pasywnych nasłuchiwaczy: gdy ostatni włączony obserwator zostanie odmontowany lub wyłączony,
niezachowany odczyt w tle zostaje przerwany po jednym mikrozadaniu (z zachowaniem działania React
StrictMode i ponownych subskrypcji rodzeństwa). Jawne wywołania `refetch()`,
`prefetchQuery()` oraz pobrania z `suspense: true` pozostają zachowane mimo odmontowania.

Aby zaktualizować zbuforowaną wartość funkcyjnie, wykonaj odczyt, a następnie zapis:

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### Wzorce filtrowania {#filter-patterns}

Metody filtrujące klienta przyjmują obiekt `QueryFilters` —
`{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`.
`queryKey` domyślnie dopasowuje prefiks; dodaj `exact: true`, aby wymusić
dokładne dopasowanie.

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

Funkcyjna forma `predicate` pozwala unieważniać wpisy według wieku,
stanu lub dowolnego własnego warunku.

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

`isStale` jest udostępniane w wyniku — komponenty mogą wyświetlić
subtelny wskaźnik „odświeżania” podczas działania mechanizmu stale-while-revalidate.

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
1. **Anulowanie** — aby uniknąć wyścigu z trwającymi pobraniami.
2. **Migawka** — na potrzeby wycofania zmian.
3. **Zapis optymistyczny** — dla natychmiastowej informacji zwrotnej w UI.
4. **Wycofanie przy błędzie** — przywrócenie migawki.
5. **Unieważnienie po zakończeniu** — ponowna synchronizacja ze stanem na serwerze.

## Unieważnianie oparte na tagach {#tag-based-invalidation}

Dla klientów HTTP bez Reacta podłącz `HttpCacheManager` do
peera i oznaczaj wywołania za pomocą płynnego `.cache({ tags })`:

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

- `user:<id>` — unieważnianie zapytań jednego użytkownika
- `tenant:<id>` — unieważnianie zapytań jednego najemcy
- `entity:<type>` — unieważnianie jednej kolekcji
- `feature:<flag>` — unieważnianie przy zmianie flagi funkcji

Pojedynczy wpis w cache'u może mieć wiele tagów; unieważnienie któregokolwiek
z nich usuwa wpis i odłącza pasujące oczekujące odczyty w trakcie realizacji.
`cache.invalidate()` akceptuje także wyrażenie `RegExp` dla klucza lub ciąg `'prefix*'` do
unieważniania opartego na wzorcach.

`HttpCacheManager` udostępnia ponadto obiekt `scope` rotowany przy wywołaniu `clear()` (co unieważnia
trwające uzupełnienia i resetuje zakres deduplikacji), metodę `getShared(key, fetcher, options, onEntry?, signal?)`
do łączenia współbieżnych chybień o pasującej polityce buforowania i posortowanych tagach
oraz połączone usuwanie według kolejności zapisu `maxEntries` + `maxSizeBytes` (zbyt duże
wpisy pomijają zapis i czyszczą starszą wartość pod tym kluczem bez usuwania
niepowiązanych wpisów). W `QueryBuilder` metoda `.dedupe(intentId)` ogranicza deduplikację w trakcie wykonania
do `(transport, cacheManager.scope, service, method, intent, optimistic)`
(zapis optymistyczny jest deduplikowany wyłącznie przy jawnym `.dedupe(intentId)`),
metod `.optimistic()` i `.background()` nie można łączyć, a `.invalidateOn(tags)`
unieważnia tagi jednokrotnie po sukcesie w ramach źródłowego `cacheManager.scope`.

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

Gdy użytkownik najedzie kursorem na link, pobierz wstępnie dane docelowe, aby
widok docelowy wyrenderował się natychmiast. Funkcja `fetcher` otrzymuje `AbortSignal`;
`prefetchQuery` dołącza do już oczekującego odczytu dla tego samego klucza nawet wtedy, gdy kolejka
odczytów jest pełna, a w przeciwnym razie pomija operację bez alokowania stanu cache'u (inkrementując
`getReadStats().rejected`), gdy pojemność jest wyczerpana.

## Statystyki cache'u {#cache-stats}

Płynny `HttpCacheManager` udostępnia statystyki trafień i chybień:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Możesz je wyświetlić w narzędziach deweloperskich lub na dashboardzie metryk.

## Zgodność z React Query {#react-query-parity}

API QueryCache w netron-react jest celowo zgodne na wysokim poziomie z TanStack
Query — jeśli korzystałeś z React Query, model mentalny
przenosi się bezpośrednio. Różnice są następujące:

- Klucz cache'u ma postać `[service, method, args]`, a nie dowolną strukturę.
- Warstwą bazową jest netron-browser, a nie surowy fetch.
- Subskrypcja odbywa się przez hooki `useService` / `useQuery`; kształt API jest taki sam.

## Dobre praktyki {#best-practices}

- **`staleTime` ≥ 30 s** dla większości zapytań odczytujących — ogranicza zbędne
  ponowne pobrania.
- **`refetchOnWindowFocus: true`** dla dashboardów i paneli
  administracyjnych — utrzymuje świeżość danych po powrocie do karty.
- **Aktualizacje optymistyczne** dla mutacji wymagających szybkiej reakcji — ale
  zawsze unieważniaj po zakończeniu, aby zsynchronizować się ze stanem serwera.
- **Unieważniaj po najszerszym sensownym kluczu** po mutacjach —
  unieważnienie `['users']` po utworzeniu użytkownika obejmuje wywołujących `list`
  + `count` + `getUser`.
- **Używaj tagów dla klientów bez Reacta** — są łatwiejsze do opanowania
  niż wzorce kluczy.
- **Nie buforuj wywołań mutujących.** `delete` / `update` nigdy nie powinny
  czytać z cache'u.

## Antywzorce {#anti-patterns}

- **`staleTime: 0` wszędzie.** Niweczy sens cache'owania; każde zamontowanie
  komponentu ponownie pobiera dane.
- **`cacheTime: Infinity`.** Cache rośnie bez ograniczeń; pierwsze wywołanie
  po przeładowaniu strony i tak jest zimne.
- **Ręczne zapisy do cache'u z wielu komponentów.** Używaj
  inwalidacji; ręczne zapisy prowadzą do rozbieżności.
- **Cache'owanie paginowanych list bez uwzględnienia strony w kluczach.**
  `[users, list, {page: 1}]` oraz `[users, list, {page: 2}]`
  muszą być osobnymi kluczami.
- **Inwalidacja po każdym naciśnięciu klawisza.** Zastosuj debounce lub przenieś ją do
  `onBlur`.

## Zobacz także {#see-also}

- [Klient przeglądarkowy](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — płynny interfejs `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Wiele backendów](./multi-backend.md) — współdzielony cache między backendami
