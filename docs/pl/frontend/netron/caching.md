---
sidebar_position: 6
id: "pl/frontend/netron/caching"
slug: "/pl/docs/frontend/netron/caching"
title: "Buforowanie"
description: "Pamięć podręczna LRU, strategia stale-while-revalidate, unieważnianie tagami."
locale: "pl"
canonicalId: "frontend/netron/caching"
canonicalSha256: "777b917ac7153d66"
---

# Buforowanie {#caching}

netron-browser buforuje odpowiedzi HTTP za pośrednictwem swojego **płynnego interfejsu
HTTP** (`HttpCacheManager`); netron-react nakłada na to pamięć podręczną
zapytań z subskrypcjami świadomymi cyklu życia Reacta.

## Dwie warstwy pamięci podręcznej {#two-cache-layers}

| Warstwa | Kiedy używać |
| ------- | ------------ |
| **Płynna pamięć podręczna netron-browser** (`HttpCacheManager`) | Czysty JS / Web Workery / klienci HTTP bez Reacta |
| **QueryCache w netron-react** | Aplikacje React — używane przez `useQuery` |

Obie warstwy współdzielą tę samą semantykę TTL, stale-while-revalidate oraz
unieważniania tagami. Wybierz jedną — nie buforuj podwójnie.

> Płynna pamięć podręczna jest włączana opcjonalnie dla poszczególnych wywołań (`.cache(...)`) w
> usłudze uzyskanej przez `peer.queryFluentInterface(...)`. Podstawowa
> ścieżka `createClient()` / `HttpClient` **nie** buforuje odpowiedzi
> (`NetronClientOptions.http` nie ma opcji buforowania; jedynie wielobackendowe
> `HttpBackendOptions` zachowuje nieaktywne, przestarzałe pola `caching`/`cacheTTL`/`batching`).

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
| `staleTime` | `0` | Dane pozostają świeże przez N ms; dopóki są świeże, nie następuje ponowne pobranie przy montowaniu/subskrypcji |
| `cacheTime` | `5 * 60_000` | Usunięcie z pamięci podręcznej po N ms od odmontowania ostatniego subskrybenta |
| `refetchOnWindowFocus` | `true` | Ponowne pobranie po odzyskaniu fokusu przez kartę |
| `refetchOnReconnect` | `true` | Ponowne pobranie po ponownym nawiązaniu połączenia WS / sieciowego |
| `refetchInterval` | `false` | Okresowe odświeżanie w ms (współdzieli jeden timer na `(cache, delay, queryKey)` między obserwatorami; pomija takty w trakcie realizacji/oczekujące/w backoffie oraz wartości nieprawidłowe lub `> 2_147_483_647` ms) |
| `refetchIntervalInBackground` | `false` | Kontynuuj odpytywanie interwałowe, gdy karta jest ukryta (`document.hidden`) |
| `enabled` | `true` | Pomija zapytanie, gdy ma wartość `false` |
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

Argumenty są porównywane przez głęboką równość — `{a:1, b:2}` oraz `{b:2, a:1}`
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
      <Button onClick={() => client.setQueryData(['users', 'getUser', 'u_42'], updatedUser)}>
        Patch cached value
      </Button>
      <Button onClick={() => client.clear()}>
        Nuke everything
      </Button>
    </>
  );
}
```

Metody filtrujące w stylu TanStack znajdują się na **kliencie**, natomiast
niskopoziomowe metody odczytu i zapisu znajdują się w **QueryCache**
(`client.getQueryCache()`):

| Metoda | Gdzie się znajduje | Działanie |
| ------ | ------------------ | --------- |
| `getQueryCache().get(key)` | cache | Odczytaj zbuforowane dane bez tworzenia subskrypcji |
| `getQueryCache().set(key, data)` | cache | Zapisz bezpośrednio do pamięci podręcznej i unieważnij bieżące odczyty w locie dla tego klucza |
| `getQueryCache().setError(key, error)` | cache | Zapisz jawny stan błędu we wpisie zapytania |
| `getQueryCache().getReadStats()` | cache | Zbiorcze liczniki dopuszczania odczytów (`active`, `queued`, `peak`, `peakQueued`, `started`, `joined`, `rejected`, `cancelled`, `retries`) — bez kluczy, użytkowników ani ładunków |
| `invalidateQueries(filters)` | klient | Oznacz pasujące zapytania zwykłe i nieskończone jako nieświeże, zachowując widoczność zbuforowanych wartości; aktywni subskrybenci ponawiają pobranie (zapytania nieskończone odświeżają zachowane strony po kolei i zatwierdzają je razem) |
| `removeQueries(filters)` | klient | Usuń z pamięci podręcznej |
| `cancelQueries(filters)` | klient | Przerwij trwające zapytania pasujące do filtra |
| `prefetchQuery(key, (signal) => ..., opts?)` | klient | Wstępnie wypełnij pamięć podręczną bez renderowania; dołącza do już oczekującego odczytu nawet przy pełnej kolejce, w przeciwnym razie pomija operację bez alokacji stanu w cache przy nasyceniu |
| `resetQueryScope()` | klient | Zwiększ rewizję zakresu zapytań (`getQueryScopeRevision()`), wyczyść pamięć podręczną zapytań i mutacji oraz powiadom providery |
| `clear()` | klient | Wyczyść wszystko |

Bezpośrednie zapisy (`set`) oraz unieważnianie zastępują bieżące odczyty w locie i sygnalizują
anulowanie, dzięki czemu spóźniona odpowiedź z wcześniejszego żądania nie może nadpisać nowszego
stanu. Każdy migawkowy stan zapytania śledzi `QueryRead` (`lastReadRevision: number` oraz
`isReadConfirmed: boolean`): `lastReadRevision` rośnie monotonicznie raz na
zaakceptowany odczyt z pamięci podręcznej pomiędzy obserwatorami, podczas gdy lokalne zapisy (`set`/`update`),
`invalidate`, `setError`, opóźnienie ponowienia (`onBackoff`) oraz hydracja SSR zerują
`isReadConfirmed` na `false` bez cofania `lastReadRevision`. Ponowne zamontowanie
z zachowanymi danymi i zapisanym błędem ujawnia status `'error'`, zamiast
ukrywać nieudany odczyt w tle. Zwykłe zapytania i zapytania nieskończone przechowują osobne wpisy w pamięci podręcznej, natomiast
metody filtrujące klienta (`invalidateQueries`, `removeQueries`, `cancelQueries`)
dopasowują oba typy według tych samych `QueryFilters`.

### Granice konta i uprawnień {#account-and-permission-boundaries}

Po zakończeniu ewentualnego odświeżania tokena przez warstwę transportową ostateczny kod `401` lub `403` czyści
zarówno zwykłe, jak i nieskończone wpisy dla tego konkretnego klucza zapytania (łącznie z zachowanymi
stronami i kursorami) oraz odrzuca każdą kopię wyświetlaną przez `keepPreviousData`. Przejściowa
awaria może pozostawić widoczną ostatnią udaną odpowiedź, natomiast po odmowie
dostępu kolejna awaria utrzymuje pusty wynik.

Gdy serwer prześle zdarzenie cofnięcia dostępu przed kolejnym odczytem, oznacz od razu
klucz, którego to dotyczy:

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` anuluje oczekujące odczyty dla tego klucza, aby spóźniona odpowiedź nie mogła
go ponownie wypełnić, a obserwatorzy ignorują `initialData` oraz `placeholderData`, dopóki
odmowa pozostaje w pamięci podręcznej, aż do kolejnego udanego odczytu lub jawnego zapisu.

Od wersji Omnitron 0.4.42 `NetronReactClient` automatycznie obserwuje skonfigurowany
`AuthenticationClient` za pomocą `watchAuthScope` (używając `WeakRef`, aby klient
nie był zatrzymywany w pamięci) i resetuje pamięć podręczną zapytań oraz mutacji przy każdej
zmianie uwierzytelnionego zakresu (ID użytkownika, ID sesji, ról, uprawnień, zakresów,
typu/wystawcy/odbiorcy tokena, nieprzezroczystych tokenów lub niepustych metadanych kontekstu).
Zwykłe odświeżenia tokena zachowujące ten sam zweryfikowany zakres pozostawiają pamięć podręczną
nienaruszoną.

Gdy aplikacja przełącza granicę autoryzacji poza samym tokenem uwierzytelniania
(na przykład aktywną przestrzeń roboczą, tenanta lub organizację), zresetuj jawnie
zakres pamięci podręcznej bez zrywania połączeń transportowych:

- Wywołaj `client.resetQueryScope()` w jednobackendowym `NetronReactClient`
  (`<NetronProvider>` kluczuje swoje poddrzewo kontekstu za pomocą `getQueryScopeRevision()`, dzięki czemu
  obserwatorzy montują się ponownie w czysty sposób, podczas gdy własność transportu pozostaje poza kluczowaną
  granicą).
- Przekaż nieprzezroczysty prop `cacheScope` (rewizję tenanta, organizacji lub uprawnień, nigdy
  token) do `<MultiBackendProvider cacheScope={scopeRevision}>`.
- Umieszczaj aktywną przestrzeń roboczą lub tenanta w kluczu zapytania oraz wyłącz
  `keepPreviousData` przy przekraczaniu granic autoryzacji.
- Użyj [`useSensitiveQuery`](./react.md#usesensitivequery) dla widoków, które muszą
  wycofywać dane synchronicznie przy zdarzeniach `pagehide`, ukryciu karty lub utracie fokusu okna. Warianty
  wrażliwe rezydują w prywatnych przestrzeniach nazw pamięci podręcznej odizolowanych od zwykłych wpisów `useQuery`
  (i wykluczonych z `dehydrate()`), wygasają natychmiast po odmontowaniu ostatniego
  obserwatora i nadal podlegają unieważnieniu przez publiczne metody `remove(queryKey)`,
  `invalidate(queryKey)`, `cancelAll` oraz odmowy dostępu 401/403.

### Ograniczone współdzielone odczyty i anulowanie {#bounded-shared-reads-and-cancellation}

Każdy `QueryCache` wymusza własny `QueryScheduler` dla danej pamięci podręcznej po scaleniu
kluczy zapytań i przed wysłaniem wywołania RPC. Limity konfiguruje się przez `QueryLimits` w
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

Nieprawidłowe limity rzucają `RangeError`. Odrębne odczyty wykraczające poza kolejkę FIFO są odrzucane
z błędem `QueryCapacityError` (`retryable === false`), podczas gdy ponowienia zachowują ten sam
przydzielony slot. `QueryCache` śledzi także aktywnych, włączonych czytelników osobno od
pasywnych słuchaczy: gdy ostatni włączony obserwator zostaje odmontowany lub wyłączony,
niezachowywany odczyt w tle zostaje przerwany po wykonaniu mikrozadania (co pozwala zachować zgodność z React
StrictMode oraz ponownymi subskrypcjami komponentów równorzędnych). Jawne pobrania przez `refetch()`,
`prefetchQuery()` oraz z `suspense: true` pozostają zachowane mimo odmontowania.

Aby bezpośrednio odczytać lub funkcyjnie zmodyfikować zbuforowaną wartość, użyj
`client.getQueryData(queryKey)` oraz `client.setQueryData(queryKey, updater)`
(co emituje zdarzenie `'queryUpdated'` do aktywnych obserwatorów):

```tsx
const prev = client.getQueryData<User>(['users', 'getUser', 'u_42']);
client.setQueryData<User>(['users', 'getUser', 'u_42'], (cur) =>
  cur ? { ...cur, ...patch } : prev,
);
```

### Wzorce filtrowania {#filter-patterns}

Metody filtrujące klienta przyjmują obiekt `QueryFilters` —
`{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`.
`queryKey` działa domyślnie jako dopasowanie prefiksowe; dodaj `exact: true`, aby wymusić
dopasowanie dokładne.

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

Funkcyjna postać `predicate` pozwala unieważniać wpisy według wieku,
stanu lub dowolnego własnego warunku.

## Strategia stale-while-revalidate {#stale-while-revalidate}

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

`isStale` jest udostępniane w wyniku — komponenty mogą wyświetlać
subtelny wskaźnik „odświeżania” podczas działania mechanizmu stale-while-revalidate.

## Aktualizacje optymistyczne {#optimistic-updates}

```tsx
const updateProfile = users.updateProfile.useMutation({
  onMutate: async ([newProfile]) => {
    // 1. Cancel any in-flight queries that would clobber the optimistic update
    client.cancelQueries({ queryKey: ['users', 'getUser', userId] });

    // 2. Snapshot the previous value
    const previous = cache.get<User>(['users', 'getUser', userId]);

    // 3. Optimistically update
    if (previous) {
      cache.set(['users', 'getUser', userId], {
        ...previous,
        ...newProfile,
      });
    }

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
3. **Zapis optymistyczny**, aby zapewnić natychmiastową informację zwrotną w interfejsie.
4. **Wycofanie przy błędzie** — przywróć migawkę.
5. **Unieważnienie po zakończeniu** — zsynchronizuj ponownie ze stanem serwera.

## Unieważnianie oparte na tagach {#tag-based-invalidation}

Dla wywołań HTTP bez użycia Reacta dołącz `HttpCacheManager` do
węzła peer i oznaczaj wywołania za pomocą płynnego `.cache({ tags })`:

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
  .getUser('u_42');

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
- `feature:<flag>` — unieważnienie przy zmianie flagi

Pojedynczy wpis w pamięci podręcznej może mieć wiele tagów; unieważnienie dowolnego
z nich usuwa wpis i odłącza pasujące oczekujące odczyty w locie.
`cache.invalidate()` akceptuje również wyrażenie regularne `RegExp` dla klucza lub ciąg `'prefix*'` do
unieważniania opartego na wzorcach.

`HttpCacheManager` udostępnia również obiekt `scope` rotowany przy wywołaniu `clear()` (unieważniający
bieżące wypełnienia w locie i resetujący zakres deduplikacji), metodę `getShared(key, fetcher, options, onEntry?, signal?)`
do scalania współbieżnych chybień dzielących zgodną politykę buforowania oraz posortowane tagi,
a także łączone usuwanie w kolejności zapisu `maxEntries` + `maxSizeBytes` (zbyt duże
wpisy omijają zapis i czyszczą ewentualną starszą wartość pod tym kluczem bez usuwania
niepowiązanych wpisów). W `QueryBuilder` metoda `.dedupe(intentId)` ogranicza deduplikację w locie
do krotki `(transport, cacheManager.scope, service, method, intent, optimistic)`
(zapis optymistyczny podlega deduplikacji wyłącznie z jawnym `.dedupe(intentId)`),
`.optimistic()` i `.background()` nie mogą być łączone, a `.invalidateOn(tags)`
unieważnia tagi jednorazowo po sukcesie w ramach źródłowego `cacheManager.scope`.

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

Gdy użytkownik najedzie kursorem na odnośnik, pobierz wstępnie dane docelowe, aby
widok docelowy wyrenderował się natychmiast. Funkcja `fetcher` otrzymuje `AbortSignal`;
`prefetchQuery` dołącza do już oczekującego odczytu dla tego samego klucza nawet wtedy, gdy kolejka
odczytów jest pełna, a w przeciwnym razie przy nasyceniu pojemności pomija operację bez alokacji stanu w pamięci podręcznej (zwiększając licznik
`getReadStats().rejected`).

## Statystyki pamięci podręcznej {#cache-stats}

Płynny `HttpCacheManager` udostępnia statystyki trafień i chybień:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Możesz je wyświetlić w narzędziach deweloperskich lub na pulpicie metryk.

## Zgodność z React Query {#react-query-parity}

API QueryCache w netron-react jest celowo zgodne z TanStack
Query na wysokim poziomie — jeśli korzystałeś wcześniej z React
Query, model mentalny przenosi się bezpośrednio. Różnice:

- Klucz pamięci podręcznej ma postać `[service, method, args]`, a nie dowolną strukturę.
- Warstwa spodnia opiera się na netron-browser, a nie na surowym `fetch`.
- Subskrypcja odbywa się przez hooki `useService` / `useQuery`; kształt zwracanych danych pozostaje taki sam.

## Dobre praktyki {#best-practices}

- **`staleTime` ≥ 30 s** dla większości zapytań odczytujących — ogranicza zbędne
  ponowne pobrania.
- **`refetchOnWindowFocus: true`** dla paneli analitycznych i administracyjnych —
  utrzymuje świeżość danych po powrocie do karty.
- **Aktualizacje optymistyczne** dla mutacji wymagających szybkiej reakcji — ale
  zawsze unieważniaj po zakończeniu (`settled`), aby zbiec się ze stanem serwera.
- **Unieważniaj najszerszym sensownym kluczem** po mutacjach —
  unieważnienie `['users']` po utworzeniu użytkownika obejmuje wywołujących `list`,
  `count` oraz `getUser`.
- **Stosuj tagi przy wywołaniach bez Reacta** — są prostsze w utrzymaniu
  niż wzorce kluczy.
- **Nie buforuj wywołań mutujących.** Operacje `delete` / `update` nigdy nie powinny
  odczytywać z pamięci podręcznej.

## Antywzorce {#anti-patterns}

- **`staleTime: 0` wszędzie.** Niweczy sens pamięci podręcznej; każde zamontowanie
  komponentu wymusza ponowne pobranie danych.
- **`cacheTime: Infinity`.** Pamięć podręczna rośnie bez ograniczeń; pierwsze
  wywołanie po przeładowaniu strony i tak trafia na pusty cache.
- **Ręczne zapisy do pamięci podręcznej z wielu komponentów.** Korzystaj
  z unieważniania; ręczne aktualizacje z czasem się rozjeżdżają.
- **Buforowanie list stronicowanych bez uwzględnienia numeru strony w kluczu.**
  `[users, list, {page: 1}]` oraz `[users, list, {page: 2}]`
  muszą być osobnymi kluczami.
- **Unieważnianie po każdym naciśnięciu klawisza.** Zastosuj debounce albo
  przenieś unieważnianie do `onBlur`.

## Zobacz też {#see-also}

- [Klient przeglądarkowy](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — płynny interfejs `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Obsługa wielu backendów](./multi-backend.md) — współdzielona pamięć podręczna między backendami
