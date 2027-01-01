---
sidebar_position: 6
id: "pl/frontend/netron/caching"
slug: "/pl/docs/frontend/netron/caching"
title: "Buforowanie"
description: "Pamięć podręczna LRU, strategia stale-while-revalidate, unieważnianie oparte na tagach."
locale: "pl"
canonicalId: "frontend/netron/caching"
canonicalSha256: "40adc27c19c96b56"
---

# Buforowanie {#caching}

netron-browser buforuje odpowiedzi HTTP poprzez swój **płynny interfejs
HTTP** (`HttpCacheManager`); netron-react nakłada na niego warstwę pamięci
podręcznej zapytań z subskrypcjami świadomymi Reacta.

## Dwie warstwy pamięci podręcznej {#two-cache-layers}

| Warstwa | Kiedy używać |
| ------- | ------------ |
| **Pamięć podręczna fluent netron-browser** (`HttpCacheManager`) | Vanilla JS / web workery / klienci HTTP bez Reacta |
| **netron-react QueryCache** | Aplikacje React — używane przez `useQuery` |

Obie współdzielą tę samą semantykę TTL / stale-while-revalidate / unieważniania
opartego na tagach. Wybierz jedną — nie buforuj podwójnie.

> Pamięć podręczna fluent jest włączana opcjonalnie dla pojedynczego wywołania
> (`.cache(...)`) w usłudze uzyskanej przez `peer.queryFluentInterface(...)`.
> Podstawowa ścieżka `createClient()` / `HttpClient` **nie** buforuje
> (`NetronClientOptions.http` nie ma opcji buforowania; jedynie wielobackendowe
> `HttpBackendOptions` zachowuje nieaktywne, przestarzałe pola
> `caching`/`cacheTTL`/`batching`).

## QueryCache w netron-react {#netron-react-querycache}

Używane automatycznie przez każde wywołanie `useQuery` / `useService(...).x.useQuery`:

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
| `staleTime` | `0` | Dane są świeże przez N ms; dopóki są świeże, nie następuje ponowne pobranie przy montowaniu/subskrypcji |
| `cacheTime` | `5 * 60_000` | Usunięcie z pamięci podręcznej N ms po odmontowaniu ostatniego subskrybenta |
| `refetchOnWindowFocus` | `true` | Ponowne pobranie, gdy karta odzyska fokus |
| `refetchOnReconnect` | `true` | Ponowne pobranie po ponownym połączeniu WS / sieci |
| `refetchInterval` | `false` | Okresowe ponowne pobieranie w ms (współdzieli jeden timer na `(cache, delay, queryKey)` między obserwatorami; pomija takty w trakcie wykonywania/kolejkowania/backoff oraz wartości nieprawidłowe lub `> 2_147_483_647` ms) |
| `refetchIntervalInBackground` | `false` | Kontynuacja odpytywania interwałowego, gdy karta jest ukryta (`document.hidden`) |
| `enabled` | `true` | Pominięcie zapytania, gdy `false` |
| `placeholderData` | — | Wartość początkowa przed pierwszym pobraniem |
| `select` | — | Przekształcenie `data` dla danej subskrypcji |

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

Argumenty są porównywane pod kątem głębokiej równości — `{a:1, b:2}` oraz
`{b:2, a:1}` są dopasowane. Niskopoziomowe funkcje pomocnicze do dopasowywania
kluczy i grupowania aktualizacji (`hashQueryKey`, `matchQueryKey`,
`matchQueryFilters`, `batchUpdates`, `deepEqual`, `calculateRetryDelay`,
`createAbortSignal`) można również zaimportować bezpośrednio z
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

Metody filtrujące w stylu TanStack znajdują się na obiekcie **klienta**,
natomiast niskopoziomowe metody odczytu/zapisu znajdują się w **QueryCache**
(`client.getQueryCache()`):

| Metoda | Gdzie się znajduje | Efekt |
| ------ | ------------------ | ----- |
| `getQueryCache().get(key)` | cache | Odczyt buforowanych danych bez subskrybowania |
| `getQueryCache().set(key, data)` | cache | Bezpośredni zapis do pamięci podręcznej i zastąpienie trwających odczytów dla tego klucza |
| `getQueryCache().setError(key, error)` | cache | Zapisanie jawnego stanu błędu we wpisie zapytania |
| `getQueryCache().getReadStats()` | cache | Agregacja liczników przyjmowania odczytów (`active`, `queued`, `peak`, `peakQueued`, `started`, `joined`, `rejected`, `cancelled`, `retries`) — bez kluczy, użytkowników ani ładunków |
| `invalidateQueries(filters)` | klient | Oznaczenie pasujących zapytań zwykłych i nieskończonych jako nieświeże przy zachowaniu widoczności buforowanych wartości; aktywni subskrybenci pobierają dane ponownie (zapytania nieskończone odświeżają zachowane strony po kolei i zatwierdzają razem) |
| `removeQueries(filters)` | klient | Usunięcie z pamięci podręcznej |
| `cancelQueries(filters)` | klient | Przerwanie trwających zapytań pasujących do filtra |
| `prefetchQuery(key, (signal) => ..., opts?)` | klient | Wstępne rozgrzanie pamięci podręcznej bez renderowania; dołącza do już oczekującego odczytu nawet przy pełnej kolejce, w przeciwnym razie pomija bez alokacji stanu pamięci podręcznej przy nasyceniu |
| `resetQueryScope()` | klient | Zwiększenie rewizji zakresu zapytań (`getQueryScopeRevision()`), wyczyszczenie pamięci podręcznej zapytań i mutacji oraz powiadomienie providerów |
| `clear()` | klient | Usunięcie wszystkiego |

Bezpośrednie zapisy (`set`) oraz unieważnianie zastępują trwające odczyty i
sygnalizują anulowanie, aby spóźniona odpowiedź z wcześniejszego żądania nie
mogła nadpisać nowszego stanu. Każda migawka zapytania śledzi `QueryRead`
(`lastReadRevision: number` oraz `isReadConfirmed: boolean`):
`lastReadRevision` rośnie monotonicznie raz na zaakceptowany odczyt z pamięci
podręcznej pomiędzy obserwatorami, podczas gdy lokalne zapisy (`set`/`update`),
`invalidate`, `setError`, backoff ponowień (`onBackoff`) oraz hydracja SSR
zerują `isReadConfirmed` na `false` bez cofania `lastReadRevision`. Ponowne
zamontowanie z zachowanymi danymi i zapisanym błędem ujawnia status `'error'`,
zamiast ukrywać nieudany odczyt w tle. Zapytania zwykłe i nieskończone przechowują
oddzielne wpisy w pamięci podręcznej, natomiast metody filtrujące klienta
(`invalidateQueries`, `removeQueries`, `cancelQueries`) dopasowują oba typy
według tego samego `QueryFilters`.

### Granice kont i uprawnień {#account-and-permission-boundaries}

Po zakończeniu przez warstwę transportu ewentualnego odświeżania tokena,
ostateczny kod `401` lub `403` czyści zarówno zwykłe, jak i nieskończone wpisy
dla tego konkretnego klucza zapytania (w tym zachowane strony i kursory) oraz
usuwa każdą kopię wyświetlaną przez `keepPreviousData`. Przejściowa awaria może
pozostawić ostatnią udaną odpowiedź widoczną, ale gdy dostęp został już
odrzucony, kolejna awaria pozostawia wynik pusty.

Gdy serwer wyśle zdarzenie cofnięcia dostępu przed kolejnym odczytem, oznacz
wskazany klucz natychmiast:

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` anuluje oczekujące odczyty dla tego klucza, aby spóźniona odpowiedź
nie mogła go ponownie wypełnić, a obserwatorzy ignorują `initialData` oraz
`placeholderData`, dopóki odmowa jest buforowana, aż do kolejnego udanego
odczytu lub jawnego zapisu.

Od wersji Omnitron 0.4.42 klient `NetronReactClient` automatycznie obserwuje
skonfigurowany obiekt `AuthenticationClient` za pomocą `watchAuthScope`
(używając `WeakRef`, aby klient nie był zatrzymywany w pamięci) i resetuje
pamięć podręczną zapytań oraz mutacji przy każdej zmianie uwierzytelnionego
zakresu (ID użytkownika, ID sesji, role, uprawnienia, zakresy,
typ/wystawca/odbiorca tokena, nieprzezroczyste tokeny lub niepuste metadane
kontekstu). Zwykłe odświeżenia tokena zachowujące ten sam zweryfikowany zakres
pozostawiają pamięć podręczną nienaruszoną.

Gdy aplikacja przełącza granicę autoryzacji poza samym tokenem
uwierzytelniającym (na przykład aktywną przestrzeń roboczą, tenanta lub
organizację), zresetuj zakres pamięci podręcznej jawnie bez zrywania połączeń
transportowych:

- Wywołaj `client.resetQueryScope()` na jednobackendowym kliencie
  `NetronReactClient` (`<NetronProvider>` przypisuje klucz do swojego poddrzewa
  kontekstu za pomocą `getQueryScopeRevision()`, dzięki czemu obserwatorzy
  montują się ponownie w czysty sposób, a własność transportu pozostaje poza
  granicą objętą kluczem).
- Przekaż nieprzezroczysty prop `cacheScope` (rewizję tenanta/organizacji/uprawnień,
  nigdy token) do `<MultiBackendProvider cacheScope={scopeRevision}>`.
- Uwzględniaj aktywną przestrzeń roboczą lub tenanta w kluczu zapytania i wyłącz
  `keepPreviousData` podczas przekraczania granic autoryzacji.
- Użyj [`useSensitiveQuery`](./react.md#usesensitivequery) dla widoków, które
  muszą wycofywać dane synchronicznie przy zdarzeniu `pagehide`, ukrytej karcie
  lub utracie fokusu okna. Warianty wrażliwe działają w prywatnych przestrzeniach
  nazw pamięci podręcznej odizolowanych od zwykłych wpisów `useQuery` (oraz
  wykluczonych z `dehydrate()`), wygasają natychmiast po odmontowaniu ostatniego
  obserwatora i nadal są odwoływane przez publiczne wywołania `remove(queryKey)`,
  `invalidate(queryKey)`, `cancelAll` oraz odmowy dostępu 401/403.

### Ograniczone współdzielone odczyty i anulowanie {#bounded-shared-reads-and-cancellation}

Każdy obiekt `QueryCache` egzekwuje przypisany do pamięci podręcznej harmonogram
`QueryScheduler` po złączeniu kluczy zapytań i przed wysłaniem RPC. Skonfiguruj
limity przez `QueryLimits` w `NetronReactClient` (`cache: { maxConcurrent, maxQueued }`)
lub `<MultiBackendProvider cacheOptions={{ maxConcurrent, maxQueued }}>`:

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

Nieprawidłowe limity rzucają wyjątek `RangeError`. Odrębne odczyty wykraczające
poza kolejkę FIFO są odrzucane błędem `QueryCapacityError` (`retryable === false`),
natomiast ponowienia utrzymują ten sam przydzielony slot przyjęcia. `QueryCache`
śledzi także aktywnych włączonych czytelników oddzielnie od pasywnych
nasłuchiwaczy: gdy ostatni włączony obserwator odmontuje się lub zostanie
wyłączony, niezachowany odczyt w tle zostaje przerwany po jednym mikrozadaniu
(z zachowaniem obsługi React StrictMode i ponownej subskrypcji rodzeństwa).
Jawne pobrania `refetch()`, `prefetchQuery()` oraz `suspense: true` pozostają
zachowane mimo odmontowania.

Aby bezpośrednio odczytać lub funkcyjnie zmodyfikować buforowaną wartość, użyj
`client.getQueryData(queryKey)` i `client.setQueryData(queryKey, updater)`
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
Domyślnie `queryKey` stosuje dopasowanie prefiksowe; dodaj `exact: true`,
aby uzyskać dokładne dopasowanie.

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

Funkcyjna postać `predicate` pozwala unieważniać wpisy według wieku, stanu lub
dowolnego niestandardowego warunku.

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

Właściwość `isStale` jest udostępniana w wyniku — komponenty mogą wyświetlać
subtelny wskaźnik „odświeżania”, gdy działa mechanizm stale-while-revalidate.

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
2. **Zrób migawkę** na potrzeby wycofania zmian (rollbacku).
3. **Zapisz optymistycznie**, aby natychmiast dać informację zwrotną w UI.
4. **Wycofaj w razie błędu** — przywróć migawkę.
5. **Unieważnij po zakończeniu** — zsynchronizuj ponownie ze stanem prawdy na serwerze.

## Unieważnianie oparte na tagach {#tag-based-invalidation}

W przypadku klientów HTTP bez Reacta podłącz `HttpCacheManager` do peera
i taguj wywołania za pomocą płynnego interfejsu `.cache({ tags })`:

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

- `user:<id>` — unieważnianie zapytań jednego użytkownika
- `tenant:<id>` — unieważnianie zapytań jednego tenanta
- `entity:<type>` — unieważnianie jednej kolekcji
- `feature:<flag>` — unieważnianie przy zmianie flagi funkcji

Pojedynczy wpis pamięci podręcznej może mieć wiele tagów; unieważnienie
ktokolwiek z nich usuwa wpis i odłącza pasujące oczekujące odczyty w trakcie
realizacji. `cache.invalidate()` przyjmuje także wyrażenie regularne `RegExp`
dla klucza lub ciąg `'prefix*'` do unieważniania na podstawie wzorca.

`HttpCacheManager` udostępnia ponadto obiekt `scope` obracany przy `clear()`
(co odwołuje trwające wypełnienia i resetuje zakres deduplikacji), metodę
`getShared(key, fetcher, options, onEntry?, signal?)` do łączenia współbieżnych
chybień współdzielących zgodną politykę buforowania i posortowane tagi, a także
łączoną eksmisję w kolejności zapisu `maxEntries` + `maxSizeBytes` (zbyt duże
wpisy omijają pamięć podręczną i czyszczą ewentualną starszą wartość pod tym
kluczem bez usuwania niepowiązanych wpisów). W `QueryBuilder` wywołanie
`.dedupe(intentId)` ogranicza deduplikację w trakcie wykonywania do
`(transport, cacheManager.scope, service, method, intent, optimistic)`
(optymistyczny zapis podlega deduplikacji wyłącznie z jawnym `.dedupe(intentId)`),
`.optimistic()` oraz `.background()` nie mogą być łączone, a `.invalidateOn(tags)`
unieważnia tagi raz po sukcesie w ramach macierzystego `cacheManager.scope`.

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
widok docelowy wyrenderował się natychmiast. Funkcja `fetcher` otrzymuje
`AbortSignal`; `prefetchQuery` dołącza do już oczekującego odczytu dla tego
samego klucza nawet wtedy, gdy kolejka odczytów jest pełna, a w przeciwnym
razie pomija operację bez alokowania stanu pamięci podręcznej (zwiększając
`getReadStats().rejected`), gdy pojemność jest nasycona.

## Statystyki pamięci podręcznej {#cache-stats}

Płynny `HttpCacheManager` udostępnia statystyki trafień i chybień:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Możesz je wyświetlić w narzędziach deweloperskich lub na panelu metryk.

## Zgodność z React Query {#react-query-parity}

Interfejs QueryCache w netron-react jest celowo zgodny na wysokim poziomie
z TanStack Query — jeśli znasz React Query, ten model mentalny przenosi się
bezpośrednio. Różnice:

- Klucz pamięci podręcznej ma postać `[service, method, args]`, a nie dowolnego kształtu.
- Pod spodem działa `netron-browser`, a nie surowy `fetch`.
- Subskrypcja odbywa się przez hooki `useService` / `useQuery`; kształt jest taki sam.

## Dobre praktyki {#best-practices}

- **`staleTime` ≥ 30 s** dla większości zapytań odczytujących — ogranicza
  niepotrzebne ponowne pobieranie.
- **`refetchOnWindowFocus: true`** w dashboardach i panelach administracyjnych —
  utrzymuje świeżość danych po powrocie na kartę.
- **Optymistyczne aktualizacje** dla mutacji wymagających szybkiej reakcji — ale
  zawsze unieważniaj po zakończeniu, aby zbiec ze stanem serwera.
- **Unieważniaj według najszerszego sensownego klucza** po mutacjach —
  unieważnienie `['users']` po utworzeniu użytkownika obejmuje wywołujących
  `list` + `count` + `getUser`.
- **Używaj tagów dla klientów bez Reacta** — łatwiejsze do opanowania niż
  wzorce kluczy.
- **Nie buforuj wywołań mutujących.** Operacje `delete` / `update` nigdy nie
  powinny czytać z pamięci podręcznej.

## Antywzorce {#anti-patterns}

- **`staleTime: 0` wszędzie.** Niweczy buforowanie; każde zamontowanie
  pobiera dane ponownie.
- **`cacheTime: Infinity`.** Pamięć podręczna rośnie bez ograniczeń; pierwsze wywołanie
  po przeładowaniu strony i tak jest zimne.
- **Ręczne zapisy do pamięci podręcznej z wielu komponentów.** Używaj
  inwalidacji; ręczne zapisy prowadzą do rozbieżności.
- **Buforowanie stronicowanych list bez kluczy uwzględniających numer strony.**
  `[users, list, {page: 1}]` i `[users, list, {page: 2}]`
  muszą być osobnymi kluczami.
- **Inwalidacja po każdym naciśnięciu klawisza.** Zastosuj debounce lub przenieś do
  `onBlur`.

## Zobacz także {#see-also}

- [Klient przeglądarkowy](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — płynny interfejs `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Wiele backendów](./multi-backend.md) — współdzielona pamięć podręczna między backendami
