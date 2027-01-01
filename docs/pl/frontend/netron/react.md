---
sidebar_position: 4
id: "pl/frontend/netron/react"
slug: "/pl/docs/frontend/netron/react"
title: "Wiązania netron-react"
description: "Produkcyjne wiązania React dla Netron RPC — typowane hooki, obsługa wielu backendów, uwierzytelnianie."
locale: "pl"
canonicalId: "frontend/netron/react"
canonicalSha256: "93eed083fb133c35"
---

# Wiązania netron-react {#netron-react}

`@omnitron-dev/netron-react` to **opcjonalna warstwa React** zbudowana na bazie
[netron-browser](./browser.md). Zapewnia wiązania dla React 18+ / 19:
typowane hooki do zapytań, mutacji, subskrypcji i zapytań nieskończonych;
pamięć podręczną zapytań i mutacji; obsługę wielu backendów; system
uwierzytelniania ze strażnikami tras oraz szkielet narzędzi deweloperskich.

> **Instaluj tylko wtedy, gdy Twój frontend korzysta z Reacta.** W przypadku
> Vue / Svelte / Solid / Angulara / Lit / czystego JS — użyj bezpośrednio
> [`netron-browser`](./browser.md) i opakuj wywołania w prymitywy
> reaktywności swojego frameworka.
>
> **Nie myl z serwerowym Netronem** z pakietu
> `@omnitron-dev/titan/netron` — ten należy do frameworka Titan.
> Niniejszy pakiet komunikuje się z serwerem za pośrednictwem
> `netron-browser`.

W aplikacji wykorzystującej React Server Components utwórz klienta Netron
wewnątrz komponentu klienckiego, który renderuje providera. Punkty wejścia
główny, hooków, uwierzytelniania oraz testów Reacta zachowują dyrektywę
kliencką w opublikowanym pakiecie. Kod po stronie serwera może bezpośrednio
importować `@omnitron-dev/netron-react/cache`, a konsumenci CommonJS uzyskują
te same eksporty `@omnitron-dev/netron-protocol` (`TitanError`, `ErrorCode`,
`isRetryableError`), co konsumenci ESM.

Zweryfikowano względem `packages/netron-react/src/` (warstwa danych jest
spójna we wszystkich trzech hookach zapytań; brak zewnętrznych zależności do
pobierania danych).

```bash
pnpm add @omnitron-dev/netron-react @omnitron-dev/netron-browser
```

`netron-browser` jest zależnością równorzędną (`peer dependency`) — zainstaluj oba pakiety.

## Provider klienta {#provider}

```tsx
import { NetronReactClient, NetronProvider } from '@omnitron-dev/netron-react';

const client = new NetronReactClient({
  url:       'https://api.example.com',
  transport: 'http',                 // matches this HTTP RPC endpoint
  timeout:   30_000,
  cache: {
    maxEntries: 1000,
    maxConcurrent: 16,               // QueryLimits default: 16 concurrent distinct reads
    maxQueued:     256,              // QueryLimits default: 256 queued reads before QueryCapacityError
  },
  defaults: {                        // applied to every query unless overridden
    staleTime:            30_000,
    cacheTime:            5 * 60_000,
    retry:                3,         // number | RetryConfig
    refetchOnWindowFocus: true,
    refetchOnReconnect:   true,
  },
  devTools: process.env.NODE_ENV === 'development',
});

function App() {
  return (
    <NetronProvider client={client}>
      <Outlet />
    </NetronProvider>
  );
}
```

`new NetronReactClient(config)` oraz fabryka `createNetronClient(config)`
zwracają tego samego klienta React. Użyj `'websocket'` dla punktu końcowego
z nasłuchiwaczem WebSocket Netron. Domyślna wartość `'auto'` (dostępna wyłącznie
w warstwie React) inicjalizuje HTTP po stronie serwera. W przeglądarce musi ona
ukończyć uzgadnianie WebSocket przed inicjalizacją HTTP. Zobacz
[wybór transportu](./transports.md#react-transport-selection).

> Nazwy pól konfiguracji muszą być dokładne: to `cacheTime` (a nie `gcTime`),
> a `retry` przyjmuje zwykłą liczbę **lub** obiekt `RetryConfig`
> (`{ attempts, initialDelay?, maxDelay?, backoff?, retryCondition? }`) — nie
> ma pola `maxAttempts`. Pole `defaults` jest płaskim obiektem, a nie
> `{ queryOptions: … }`.

## Przegląd hooków {#hooks-at-a-glance}

| Hook | Forma | Przeznaczenie |
| ---- | ----- | ------------- |
| `useQuery` | samodzielny lub proxy | Pobieranie danych z metody usługi z wykorzystaniem pamięci podręcznej |
| `useSensitiveQuery` | samodzielny | Prywatny odczyt o zakresie wizyty, który wycofuje się przy `pagehide`/ukryciu/`blur`, wyklucza SSR/dehydratację i deduplikuje przywracanie |
| `useMutation` | samodzielny lub proxy | Wywołanie mutujące z unieważnianiem i optymistycznymi aktualizacjami |
| `useInfiniteQuery` | samodzielny | Zapytania stronicowane / oparte na kursorach |
| `useQueries` | samodzielny | Zapytania równoległe — wiele naraz, z opcjonalnym `combine` |
| `useSubscription` | samodzielny | Subskrypcja zdarzeń na żywo synchronizowana ze stanem Reacta |
| `useService` | — | Typowany obiekt proxy usługi z metodami `.call` / `.useQuery` / `.useMutation` dla każdej metody |
| `createServiceHook` | — | `useService` z częściowo zastosowaną nazwą usługi |

Oraz hooki kontekstowe:

| Hook | Przeznaczenie |
| ---- | ------------- |
| `useNetronClient` / `useNetronClientSafe` | Dostęp do surowego klienta z kontekstu |
| `useNetronConnection` | Reaktywny stan połączenia |
| `useDefaults` | Odczyt domyślnych ustawień na poziomie providera |
| `useHydration` | Stan hydratacji SSR |

> **Proxy a wersja samodzielna.** Obiekt proxy z `useService` udostępnia dla
> każdej metody `.call`, `.useQuery` oraz `.useMutation`. Natomiast
> `useInfiniteQuery`, `useQueries` i `useSubscription` to **hooki samodzielne** —
> nie są one metodami na proxy. Wywołuj je bezpośrednio i samodzielnie buduj
> `queryKey` / `queryFn` (lub `event`).

## `useQuery` — główne narzędzie {#usequery--the-workhorse}

Przez typowane proxy (zalecane — przekaż tablicę argumentów pozycyjnych;
opcje pomijają `queryKey`/`queryFn`, ponieważ dostarcza je proxy):

```tsx
import { useService } from '@omnitron-dev/netron-react';

interface UserService {
  getUser(id: string): Promise<User>;
  list(filter: UserFilter): Promise<User[]>;
}

function UserCard({ userId }: { userId: string }) {
  const users = useService<UserService>('users');
  const { data, isLoading, error, refetch } = users.getUser.useQuery([userId]);

  if (isLoading) return <Skeleton />;
  if (error)     return <ErrorCard error={error} onRetry={refetch} />;
  return <div>{data!.email}</div>;
}
```

Wersja samodzielna — samodzielnie przekaż `queryKey` + `queryFn`:

```tsx
import { useQuery, useNetronClient } from '@omnitron-dev/netron-react';

const client = useNetronClient();
const { data } = useQuery<User>({
  queryKey: ['users', 'getUser', userId],
  queryFn: ({ signal }) => client.invoke('users', 'getUser', [userId], { signal }),
});
```

Zwracana wartość (`QueryResult<T>`):

```typescript
interface QueryResult<TData, TError = NetronError> {
  data:             TData | undefined;
  error:            TError | null;
  status:           'idle' | 'loading' | 'success' | 'error';
  isLoading:        boolean;
  isError:          boolean;
  isSuccess:        boolean;
  isIdle:           boolean;
  isFetching:       boolean;   // true also when refetching cached data
  isRefetching:     boolean;   // fetching while not in the initial load
  isStale:          boolean;
  isPreviousData:   boolean;   // true while keepPreviousData carries a prior key over
  lastReadRevision: number;    // monotonic revision advancing once per accepted cache read
  isReadConfirmed:  boolean;   // true only when displayed value comes from an accepted read for this key
  dataUpdatedAt:    number;
  errorUpdatedAt:   number;
  refetch:          () => Promise<QueryResult<TData, TError>>;
  remove:           () => void; // drop this query from the cache
}
```

### Obserwowanie zaakceptowanego odczytu (`QueryRead`) {#observing-an-accepted-read}

`useQuery`, `useQueries`, `useInfiniteQuery` oraz `useSensitiveQuery`
rozszerzają `QueryRead` (`{ lastReadRevision, isReadConfirmed }`):

- `lastReadRevision` zaczyna od `0` i rośnie monotonicznie raz na każdy
  zaakceptowany odczyt z pamięci podręcznej wśród wszystkich obserwatorów
  (nawet gdy ładunki lub znaczniki czasu są identyczne).
- `isReadConfirmed` ma wartość `true` wyłącznie wtedy, gdy wyświetlana wartość
  pochodzi z zaakceptowanego odczytu dla bieżącego klucza: pozostaje `true`
  podczas odświeżania w tle aż do pierwszego niepowodzenia i jest natychmiast
  czyszczone przy opóźnieniu ponowienia (`onBackoff`), lokalnych zapisach do
  pamięci podręcznej (`set`/`update`), `invalidate`, błędach, błędach selekcji,
  `initialData`/`placeholderData`/`keepPreviousData`, zhydratowanych migawkach
  SSR lub dołączeniu strony do unieważnionego zapytania nieskończonego.
- **Pasywni wyłączeni obserwatorzy (`QueryObserverOptions`):** `useQuery` i
  `useQueries` dopuszczają `{ queryKey, enabled: false }` **bez** `queryFn`,
  aby obserwować współdzielony klucz bez wysyłania wywołań RPC (`refetch()` bez
  `queryFn` zwraca bieżącą zatwierdzoną migawkę).

### Opcje zapytania {#query-options}

```tsx
users.getUser.useQuery([userId], {
  enabled:              userId != null,
  staleTime:            30_000,
  cacheTime:            5 * 60_000,
  refetchOnWindowFocus:        true,
  refetchOnReconnect:          true,
  refetchInterval:             60_000,   // number | false
  refetchIntervalInBackground: false,    // default false — skips hidden tabs
  retry:                       3,        // number | boolean | RetryConfig (capped at 10)
  retryDelay:           (attempt) => 2 ** attempt * 1000,
  select:               (user) => user.email,   // project/transform
  placeholderData:      previousData,
  initialData:          () => seedUser,
  keepPreviousData:     true,            // see below
  suspense:             false,           // see "Suspense + error boundaries"
  useErrorBoundary:     false,           // see "Suspense + error boundaries"
  onSuccess:            (user) => track('user.loaded'),
  onError:              (err)  => report(err),
  onSettled:            (user, err) => {},
});
```

`RetryConfig` (gdy `retry` jest obiektem):

```typescript
interface RetryConfig {
  attempts:        number;
  initialDelay?:   number;
  maxDelay?:       number;
  backoff?:        'exponential' | 'linear' | 'constant';
  retryCondition?: (error: Error, attempt: number) => boolean;
}
```

Ponowne próby domyślnie wynoszą 3 i mają twardy limit `MAX_RETRIES = 10`.
Ponawianie zatrzymuje się natychmiast przy błędach niepodlegających ponowieniu
(`retryable === false`, w tym `QueryCapacityError`), błędach
przerwania/anulowania, błędach uwierzytelniania lub niepodlegających
ponowieniu statusach HTTP (innych niż `ErrorCode.TOO_EARLY` i kody podlegające
ponowieniu). Gdy serwer zwraca okno ponowienia (`retryAfterMs` lub
`details.retryAfter`), `fetchWithRetry` korzysta z `retryDelayFloorMs(err)` z
`@omnitron-dev/netron-protocol`, aby respektować większą z wartości: opóźnienia
backoff albo okna serwera, i natychmiast odrzuca żądanie, jeśli wymagany czas
oczekiwania przekracza `maxDelay` lub limit timera (`2_147_483_647` ms).
Odpytywanie interwałowe współdzieli jeden `setInterval` na krotkę
`(cache, delay, queryKey)` między zamontowanymi obserwatorami, pomija
tyknięcia gdy `fetchStatus === 'fetching'` (wliczając w to kolejkowane odczyty
i oczekiwania backoff przed ponowieniem) oraz wstrzymuje się w ukrytych kartach,
chyba że ustawiono `refetchIntervalInBackground: true`.

### Klucz pamięci podręcznej {#cache-key}

W wersji proxy klucz ma postać `[service, method, ...args]`. Dwa komponenty
wywołujące to samo zapytanie współdzielą dane; jedno unieważnienie odświeża
oba. W wersji samodzielnej podajesz `queryKey` bezpośrednio.

### `keepPreviousData` {#keeppreviousdata}

Gdy `queryKey` ulega zmianie (stronicowanie, filtrowanie, zmiana wyboru),
utrzymuje wyświetlanie danych poprzedniego klucza podczas ładowania nowego,
zamiast czyszczenia widoku do stanu ładowania. Przeniesione renderowanie jest
oznaczone flagą `isPreviousData: true`:

```tsx
function UserPager({ id }: { id: string }) {
  const users = useService<UserService>('users');
  const { data, isPreviousData, isFetching } =
    users.getUser.useQuery([id], { keepPreviousData: true });

  return (
    <div style={{ opacity: isPreviousData ? 0.5 : 1 }}>
      {data?.email}
      {isFetching && <Spinner />}
    </div>
  );
}
```

`isPreviousData` wraca do `false`, gdy nowy klucz zostanie rozwiązany, a
`previousDataRef` wiąże razem `{ key, data, dataUpdatedAt }`, dzięki czemu
nieaktualne dane są natychmiast unieważniane w przypadku błędu klucza, zmiany
klienta lub usunięcia z pamięci podręcznej. Opcja jest obsługiwana w
`useQuery`, `useInfiniteQuery` oraz dla poszczególnych zapytań w `useQueries`.
Wyłącz `keepPreviousData` przy przekraczaniu granic kont lub uprawnień, aby
migawka poprzedniego podmiotu nie była wyświetlana podczas ładowania
nieautoryzowanego widoku (zobacz
[Pamięć podręczna — granice kont i uprawnień](./caching.md#account-and-permission-boundaries)).

## `useSensitiveQuery` — prywatne odczyty o zakresie wizyty {#usesensitivequery}

Użyj `useSensitiveQuery<TData, TError>(options: SensitiveQueryOptions<TData, TError>)`
(eksportowanego z `@omnitron-dev/netron-react` oraz
`@omnitron-dev/netron-react/hooks` i reeksportowanego jako
`useNetronSensitiveQuery` z `@omnitron-dev/prism/netron`) podczas wyświetlania
poświadczeń, kodów odzyskiwania, sald portfeli lub innych wrażliwych rekordów,
które nie mogą pozostawać w pamięci przy ukrytych kartach, nawigacji lub
zmianach uprawnień dostępu:

```tsx
import {
  useSensitiveQuery,
  useNetronClient,
  type SensitiveQueryOptions,
} from '@omnitron-dev/netron-react';

function RecoveryCodes({ visitId, sessionActive }: { visitId: string; sessionActive: () => boolean }) {
  const client = useNetronClient();
  const options: SensitiveQueryOptions<string[]> = {
    queryKey: ['account', 'recovery-codes'],
    queryFn: ({ signal }) => client.invoke('account', 'listRecoveryCodes', [], { signal }),
    visitKey: visitId,           // isolates this visit from earlier pending reads
    isSessionActive: sessionActive,
    clearOnWindowBlur: true,     // also withdraw on blur / missing document.hasFocus()
  };
  const { data, isLoading, refetch } = useSensitiveQuery(options);

  if (isLoading) return <Skeleton />;
  return <CodesList codes={data ?? []} onRefresh={() => void refetch()} />;
}
```

`SensitiveQueryOptions` akceptuje `'queryKey' | 'queryFn' | 'enabled' | 'staleTime' | 'select' | 'onSuccess' | 'onError' | 'onSettled'`
oraz `isSessionActive?: () => boolean`, `clearOnWindowBlur?: boolean`
(domyślnie `false`) i `visitKey?: string | number`. Automatyczne ponawianie
prób (`retry: false`), odpytywanie cykliczne, `placeholderData`, `initialData`,
`keepPreviousData`, `refetchOnWindowFocus` oraz `refetchOnReconnect` zostały
celowo pominięte:

- **Bariery SSR i widoczności:** Zwraca stan bezczynności podczas SSR, gdy jest
  wyłączony lub gdy okno/karta jest ukryta albo pozbawiona fokusu
  (automatycznie wykluczany z `QueryCache.dehydrate()`). Przy zdarzeniach
  `pagehide`, ukryciu `visibilitychange` lub `blur` (gdy
  `clearOnWindowBlur: true`, w tym wymuszenie pominiętego zdarzenia blur przez
  `document.hasFocus()`), wycofuje dane synchronicznie za pomocą `flushSync`,
  usuwa swoje prywatne wpisy w pamięci podręcznej i przerywa oczekujące odczyty.
  Bariera `pagehide` utrzymuje się mimo odmontowania obserwatorów i nowych
  wizyt aż do nadejścia zdarzenia `pageshow`.
- **Izolacja wizyt i pamięci podręcznej:** Przechowuje wpisy w prywatnych
  przestrzeniach nazw pamięci podręcznej indeksowanych według polityki,
  generacji i `visitKey`, odizolowanych od zwykłych wpisów `useQuery` o tym
  samym publicznym `queryKey` i nigdy nieinicjowanych przy montowaniu danymi
  odchodzącego czytelnika. Publiczne operacje `remove`, `invalidate`,
  `cancelAll` oraz unieważnienia 401/403 nadal docierają do każdego aktywnego
  wariantu wrażliwego pasującego do danego publicznego `queryKey`.
- **Deduplikowane przywracanie i `refetch()`:** Powrót przez `pageshow` / stan
  widoczny / odzyskanie fokusu wyzwala jeden wspólny świeży odczyt na każdą
  pamięć podręczną, politykę, wizytę i klucz niezależnie od `staleTime`.
  Wywołanie `refetch()` wycofuje bieżący prywatny wynik synchronicznie u
  wszystkich współdzielących go obserwatorów i przerywa każdy wcześniejszy
  odczyt przed ponownym pobraniem (nieudane odświeżenie czyści `data` do
  `undefined`). Przy ostatnim odmontowaniu ukończone wyniki wygasają
  natychmiast, podczas gdy odczyty w toku zachowują jedno mikrozadanie na
  potrzeby ponownego połączenia w React StrictMode.

## `useMutation` — do operacji zapisu {#usemutation--for-writes}

Przez proxy (`mutationFn` jest dostarczane automatycznie; argument funkcji
`mutate` odpowiada argumentowi metody):

```tsx
function InviteForm() {
  const users  = useService<UserService>('users');
  const invite = users.invite.useMutation({
    onSuccess:         (newUser) => toast.success(`Invited ${newUser.email}`),
    invalidateQueries: [['users', 'list']],   // exact option name
  });

  return (
    <form onSubmit={(e) => {
      e.preventDefault();
      invite.mutate(new FormData(e.currentTarget).get('email') as string);
    }}>
      <input name="email" />
      <Button disabled={invite.isLoading}>Invite</Button>
    </form>
  );
}
```

Pola `MutationResult`:

| Pole | Przeznaczenie |
| ---- | ------------- |
| `mutate(variables)` | Mutacja typu fire-and-forget |
| `mutateAsync(variables)` | Zwraca `Promise` z wynikiem |
| `isLoading` | Aktualnie trwa (**nie** `isPending`) |
| `isIdle` / `isSuccess` / `isError` | Flagi statusu |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | Wynik, błąd, ostatnie zmienne |
| `context` | Wartość zwrócona z `onMutate` |
| `reset()` | Czyści status z powrotem do stanu bezczynności |

Opcje: `mutationFn` (tylko w wersji samodzielnej), `mutationKey`, `onMutate`,
`onSuccess(data, variables, context)`, `onError(error, variables, context)`,
`onSettled(data, error, variables, context)`, `retry`, `retryDelay` oraz
`invalidateQueries: QueryKey[]` (unieważniane po sukcesie).

### Aktualizacje optymistyczne {#optimistic-updates}

Dostęp do pamięci podręcznej w celu bezpośrednich odczytów/zapisów (`get` /
`set`) uzyskuje się przez `client.getQueryCache()`, a sam klient udostępnia
metody pomocnicze `*Queries` (`cancelQueries`, `invalidateQueries`):

```tsx
const client = useNetronClient();
const cache  = client.getQueryCache();
const key    = ['users', 'getUser', userId];

const updateProfile = users.updateProfile.useMutation({
  onMutate: async (newProfile) => {
    client.cancelQueries({ queryKey: key });   // QueryFilters, not a bare key
    const previous = cache.get<User>(key);
    if (previous) cache.set(key, { ...previous, ...newProfile });
    return { previous };
  },
  onError: (_err, _newProfile, context) => {
    if (context?.previous) cache.set(key, context.previous); // rollback
  },
  onSettled: () => {
    client.invalidateQueries({ queryKey: key });
  },
});
```

## `useSubscription` — dane na żywo {#usesubscription--live-data}

`useSubscription` to **samodzielny hook oparty na zdarzeniach** (nie jest metodą
na proxy usługi). Wykorzystuje natywne zadania protokołu Netron
(`CORE_TASK_SUBSCRIBE`, `CORE_TASK_UNSUBSCRIBE`, przychodzące
`CORE_TASK_EMIT`) przy pierwszym połączeniu i ponownym połączeniu, działa
zarówno pod `<NetronProvider>` (pomiń `backend`), jak i
`<MultiBackendProvider>` (przekaż `backend` wskazujący backend WebSocket), i
dostarcza argumenty serwerowego `emit` jako krotkę:

```tsx
import { useSubscription } from '@omnitron-dev/netron-react';

function LiveOrders() {
  const { data, history, isConnected, isSubscribed, status, generation, gap, error } =
    useSubscription<[Order]>({
      event:  'orders.updated',
      // Under MultiBackendProvider, select the WebSocket backend: backend: 'streams',
      filter: ([o]) => o.tier === 'pro',
      onData: ([o]) => console.log('new order', o.id),
      onGap:  (reason) => console.warn('reconcile missed events:', reason), // 'disconnect' | 'buffer' | 'unconfirmed'
    });

  return (
    <div>
      <Status connected={isConnected} status={status} generation={generation} gap={gap} />
      <OrderStream items={history} latest={data?.[0]} />
    </div>
  );
}
```

`SubscriptionResult`: `data` (najnowszy element), `history` (odebrane elementy,
limitowane do 100), `isConnected`, `isSubscribed`, `status`
(`SubscriptionStatus`: `'idle' | 'disconnected' | 'pending' | 'accepted' | 'refused' | 'unconfirmed'`),
`generation` (monotoniczny licznik na połączenie), `gap` (licznik pominiętych
zdarzeń), `error`, `unsubscribe()`, `resubscribe()`, `clearHistory()`. Opcje:
`event` (wymagane), `backend` (wymagane w `MultiBackendProvider`, zabronione w
`NetronProvider`), `filter`, `transform`, `buffer` (`{ size, timeout,
strategy }`), `enabled`, `onData`, `onGap(reason: SubscriptionGap)`, `onError`,
`onConnect`, `onDisconnect`.

`isSubscribed` i `onConnect` uruchamiają się **dopiero po odpowiedzi serwera
`accepted`** (`null`/`undefined` lub `{ success: true }`): zdalna odpowiedź
negatywna ustawia `status: 'refused'`, natomiast błąd transportu/limitu czasu
lub nieprawidłowy ładunek ustawia `'unconfirmed'`. Wywołanie `resubscribe()`
ponawia na żądanie odrzuconą lub niepotwierdzoną subskrypcję, a rezygnacja z
subskrypcji anuluje buforowane aktualizacje hooka. Przed zawieszeniem
zapasowego odpytywania HTTP wykonaj autorytatywny odczyt dla bieżącego
backendu, zdarzenia, zakresu dostępu, `generation` oraz `gap`.

## `useInfiniteQuery` — stronicowanie {#useinfinitequery--pagination}

Samodzielny hook. Przekaż `queryKey`, funkcję `queryFn` przyjmującą
typowany parametr `pageParam`, `getNextPageParam` oraz `initialPageParam`:

```tsx
import { useInfiniteQuery, useNetronClient } from '@omnitron-dev/netron-react';

const client = useNetronClient();
const {
  data,
  fetchNextPage,
  hasNextPage,
  isFetchingNextPage,
  isPreviousData,
} = useInfiniteQuery<Page, NetronError, string | null>({
  queryKey:         ['feed', category],
  queryFn:          ({ pageParam, signal }) =>
                      client.invoke('feed', 'page', [category, pageParam], { signal }),
  initialPageParam: null,
  getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  maxPages:         10,            // optional cap; oldest pages drop out
  keepPreviousData: true,          // keep prior category's pages while switching
});

return (
  <>
    {data?.pages.flatMap(p => p.items).map(item => <Row key={item.id} {...item} />)}
    {hasNextPage && (
      <Button onClick={() => fetchNextPage()} disabled={isFetchingNextPage}>
        Load more
      </Button>
    )}
  </>
);
```

`InfiniteQueryResult`: `data` (`{ pages, pageParams }`),
`fetchNextPage()` / `fetchPreviousPage()`, `hasNextPage` /
`hasPreviousPage`, `isFetching` / `isFetchingNextPage` /
`isFetchingPreviousPage`, `status`, `isLoading` / `isError` /
`isSuccess`, `isPreviousData`, `lastReadRevision`, `isReadConfirmed`, `refetch()`. Opcje akceptują również
`getPreviousPageParam`, `staleTime`, `cacheTime`, `enabled`,
`retry`, `onSuccess(data)` / `onError`, a także `suspense`,
`useErrorBoundary` oraz `keepPreviousData` (o tej samej semantyce co w
`useQuery`).

> Typy zapytań nieskończonych (`InfiniteQueryOptions`,
> `InfiniteQueryResult`, `InfiniteData`,
> `InfiniteQueryFunctionContext`) są eksportowane z głównego punktu
> wejścia pakietu.

## `useQueries` — równoległe odczyty {#usequeries--parallel-reads}

Samodzielny hook. Każdy wpis to **pełna konfiguracja zapytania** (`queryKey`
+ `queryFn` oraz dowolne opcje dla pojedynczego zapytania) — a nie
struktura `{ service, method, args }`. Opcjonalny `combine` redukuje
wyniki do niestandardowej wartości:

```tsx
import { useQueries, useNetronClient } from '@omnitron-dev/netron-react';

const client  = useNetronClient();
const results = useQueries({
  queries: userIds.map(id => ({
    queryKey:         ['users', 'getUser', id],
    queryFn:          ({ signal }) => client.invoke('users', 'getUser', [id], { signal }),
    keepPreviousData: true,
  })),
});

const users = results.map(r => r.data).filter(Boolean);
```

Z `combine`:

```tsx
const { users, posts } = useQueries({
  queries: [
    { queryKey: ['users', 'list'], queryFn: () => client.invoke('users', 'list', []) },
    { queryKey: ['posts', 'list'], queryFn: () => client.invoke('posts', 'list', []) },
  ],
  combine: ([u, p]) => ({ users: u.data ?? [], posts: p.data ?? [] }),
});
```

Każdy wpis ma typ `QueryObserverResult<T>` (taka sama struktura jak
`QueryResult`, włącznie z `isPreviousData`, `lastReadRevision` i
`isReadConfirmed`, oraz z obsługą pasywnych wpisów `{ queryKey, enabled: false }`
bez `queryFn`); wszystkie zapytania uruchamiają się
równolegle. Opcje `suspense`, `useErrorBoundary` i `keepPreviousData`
są respektowane **niezależnie dla każdego zapytania**.

## Suspense + granice błędów {#suspense--error-boundaries}

**Nie ma** hooka `useSuspenseQuery`. Suspense jest **opcją**
w istniejących hookach — `suspense: true` sprawia, że hook rzuca
trwające żądanie pobrania, dzięki czemu najbliższa granica `<Suspense>` wyświetla
swój fallback do czasu rozwiązania danych:

```tsx
function UserName({ id }: { id: string }) {
  const users = useService<UserService>('users');
  // With suspense, data is guaranteed defined past this line.
  const { data } = users.getUser.useQuery([id], { suspense: true });
  return <span>{data!.name}</span>;
}

<Suspense fallback={<Skeleton />}>
  <UserName id={id} />
</Suspense>
```

`useErrorBoundary` ponownie rzuca błąd zapytania do najbliższej granicy
błędów Reacta zamiast zwracać go w `error`. Przyjmuje wartość
logiczną lub predykat `(error) => boolean` do selektywnej
eskalacji:

```tsx
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => (errorStatus(err) ?? err.httpStatus ?? 0) >= 500, // escalate only server errors
});
```

Zarówno `suspense`, jak i `useErrorBoundary` są obsługiwane w `useQuery`,
`useInfiniteQuery` oraz per zapytanie w `useQueries`. (Gdy włączone jest `suspense`,
błędy zapytań eskalują do granicy błędów automatycznie.)

## `useService` — typowane proxy {#useservice--typed-proxy}

Zalecany punkt wejścia. Zwraca proxy, w którym każda metoda
udostępnia `.call`, `.useQuery` oraz `.useMutation`:

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

Typy przepływają bezpośrednio z zaimportowanego interfejsu — bez synchronizacji schematów,
bez generowania kodu i bez rozjazdu struktur. (`useInfiniteQuery`, `useQueries` i
`useSubscription` są samodzielne — zobacz poświęcone im sekcje.)

### Niestandardowy hook usługi {#custom-service-hook}

```tsx
import { createServiceHook } from '@omnitron-dev/netron-react';

export const useUsers = createServiceHook<UserService>('users');

function Component() {
  const users = useUsers();
  const { data } = users.getUser.useQuery([id]);
}
```

`createServiceHook(name, defaultOptions?)` to `useService` częściowo zaaplikowane
z nazwą usługi — przydatne, gdy wiele komponentów korzysta z tej samej
usługi.

## Uwierzytelnianie {#authentication}

`@omnitron-dev/netron-react/auth` dostarcza kontekst uwierzytelniania + strażników
tras. Skonfiguruj dostawcę blokiem `config` oraz procedurą
`onLogin`, która wykonuje właściwe logowanie (np. uruchamiając
zadanie główne uwierzytelniania Netron) i zwraca `AuthResult`:

```tsx
import { AuthProvider, AuthGuard, GuestGuard, useAuth }
  from '@omnitron-dev/netron-react/auth';

function App() {
  return (
    <NetronProvider client={client}>
      <AuthProvider
        config={{
          refreshEndpoint:  '/auth/refresh',  // HTTP endpoint passed to AuthenticationClient
          logoutEndpoint:   '/auth/logout',   // HTTP endpoint passed to AuthenticationClient
          storage:          'local',          // 'local' | 'session' | 'memory'
          autoRefresh:      true,
          refreshThreshold: 5 * 60_000,
        }}
        onLogin={async (credentials) =>
          client.invoke('OmnitronAuth', 'signIn', [credentials])
        }
        onAuthenticated={(user) => track('auth.login', { id: user.id })}
      >
        <Routes />
      </AuthProvider>
    </NetronProvider>
  );
}

// In components — note login/logout (not signIn/signOut):
function UserMenu() {
  const { user, isAuthenticated, login, logout } = useAuth();
  if (!isAuthenticated) return <Button onClick={() => login({ /* creds */ })}>Sign in</Button>;
  return (
    <Menu>
      <MenuItem disabled>{user?.name ?? user?.id}</MenuItem>
      <MenuItem onClick={() => logout()}>Sign out</MenuItem>
    </Menu>
  );
}
```

`useAuth()` zwraca `{ isAuthenticated, user, login, logout,
refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole,
hasAllRoles }`. (`useUser`, `useIsAuthenticated` i `useAuthRequired`
to wygodne selektory.) `AuthProvider` nasłuchuje zdarzeń
`cross-tab-sync` z `AuthenticationClient` i wyodrębnia `user.roles`
oraz `user.permissions` bezpośrednio z `AuthContext.roles` / `permissions`.

### Strażnicy {#guards}

```tsx
// Render children only when authenticated; otherwise show `fallback`
// (and optionally redirect via `redirectTo`):
<AuthGuard fallback={<SignInPrompt />} redirectTo="/sign-in">
  <DashboardLayout />
</AuthGuard>

// Inverse — only for unauthenticated visitors:
<GuestGuard redirectTo="/">
  <SignInPage />
</GuestGuard>

// Role / permission gates:
<RoleGuard role="admin" fallback={<NotAllowed />}>
  <AdminPanel />
</RoleGuard>
<PermissionGuard permission="billing.write">
  <BillingControls />
</PermissionGuard>

// Lightweight conditional rendering:
<Show when={isAuthenticated}><AccountMenu /></Show>
<Hide when={isAuthenticated}><SignInButton /></Hide>
```

Eksportowani strażnicy: `AuthGuard`, `GuestGuard`, `RoleGuard`,
`PermissionGuard`, `Show`, `Hide`.

## Obsługa wielu backendów {#multi-backend-support}

Gdy aplikacja komunikuje się z kilkoma serwerami Netron — np. jednym dla
tożsamości, drugim dla mediów i trzecim dla analityki — użyj
`createMultiBackendClient` (z **netron-browser**) +
`MultiBackendProvider`:

```tsx
import { createMultiBackendClient }
  from '@omnitron-dev/netron-browser';
import { MultiBackendProvider, useBackendService }
  from '@omnitron-dev/netron-react';

// `backends` keys → path prefixes under `baseUrl`; `routing`
// maps service-name patterns to a specific backend.
const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:      { path: '/auth',      transport: 'http' },
    media:     { path: '/media',     transport: 'http' },
    analytics: { path: '/analytics', transport: 'http' },
  },
  routing: {
    patterns: [
      { pattern: 'users.',   backend: 'auth' },
      { pattern: 'objects.', backend: 'media' },
      { pattern: 'reports.', backend: 'analytics' },
    ],
  },
});

function App() {
  return (
    <MultiBackendProvider client={client}>
      <Routes />
    </MultiBackendProvider>
  );
}

// Use a specific backend:
function Component() {
  const users = useBackendService<UserService>('auth', 'users');
  const { data } = users.getUser.useQuery([id]);
}
```

`MultiBackendClientOptions` akceptuje również `defaultBackend` oraz
blok `shared` (limit czasu / nagłówki / uwierzytelnianie stosowane do wszystkich backendów);
`routing` obsługuje `patterns` oraz jawne mapy `services`.

### Hooki świadome backendu {#backend-aware-hooks}

| Hook | Przeznaczenie |
| ---- | ------------- |
| `useBackend(name)` | Pobiera typowanego klienta backendu według nazwy |
| `useBackendConnectionState(name)` | Stan połączenia dla konkretnego backendu |
| `useBackendService(backend, service)` | Typowana usługa z określonego backendu |
| `useBackendQuery(backend, query)` | Zapytanie kierowane do określonego backendu |
| `useBackendMutation(backend, mutation)` | Mutacja kierowana do określonego backendu |
| `useAllBackendsConnected()` | `true` wtedy i tylko wtedy, gdy wszystkie backendy są połączone |
| `useAnyBackendConnected()` | `true` wtedy i tylko wtedy, gdy co najmniej jeden jest połączony |

### Komponenty świadome backendu {#backend-aware-components}

Zobacz [renderowanie świadome połączenia](./multi-backend.md#connection-aware-rendering), aby przejrzeć działający przykład z pojedynczym nazwanym backendem, grupą wymaganych backendów oraz parą awaryjną (failover).

## Renderowanie świadome połączenia (pojedynczy backend) {#connection-aware-rendering-single-backend}

```tsx
import { ConnectionAware, RequireConnection } from '@omnitron-dev/netron-react';

function Dashboard() {
  return (
    <ConnectionAware connecting={<Spinner />} disconnected={<OfflineBanner />}
      error={(cause, reconnect) => <Disconnected error={cause} onReconnect={reconnect} />}>
      <RequireConnection fallback={<OfflineBanner />}>
        <SensitivePage />
      </RequireConnection>
    </ConnectionAware>
  );
}
```

## Zarządzanie pamięcią podręczną {#cache-management}

**Klient** udostępnia ogólne operacje na pamięci podręcznej;
`QueryCache` (przez `client.getQueryCache()`) udostępnia odczyty i zapisy
na poziomie pojedynczego klucza.

```tsx
import { useNetronClient } from '@omnitron-dev/netron-react';

function AdminControls() {
  const client = useNetronClient();

  return (
    <>
      <Button onClick={() => client.invalidateQueries({ queryKey: ['users'] })}>
        Refresh users
      </Button>
      <Button onClick={() => client.removeQueries({ queryKey: ['users'] })}>
        Clear users cache
      </Button>
      <Button onClick={() => client.clear()}>
        Clear ALL cache
      </Button>
    </>
  );
}
```

Metody klienta:

| Metoda | Efekt |
| ------ | ----- |
| `invalidateQueries(filters?)` | Oznacza pasujące zapytania jako nieaktualne; subskrybujące komponenty pobierają dane ponownie |
| `removeQueries(filters?)` | Usuwa pasujące zapytania z pamięci podręcznej |
| `cancelQueries(filters?)` | Przerywa trwające pasujące zapytania |
| `prefetchQuery(queryKey, (signal) => ..., { staleTime? })` | Wstępnie rozgrzewa pamięć podręczną bez renderowania (deduplikuje względem trwających żądań; pomija, gdy kolejka odczytów jest pełna) |
| `resetQueryScope()` / `getQueryScopeRevision()` | Czyści pamięć podręczną zapytań i mutacji oraz zwiększa rewizję zakresu, dzięki czemu `<NetronProvider>` ponownie montuje obserwatorów bez ponownego nawiązywania połączenia |
| `clear()` | Usuwa wszystko |
| `getQueryCache()` / `getMutationCache()` | Bazowe pamięci podręczne (`getQueryCache().getReadStats()` zwraca zagregowane liczniki dopuszczeń odczytów) |
| `getQueryState(queryKey)` | Odczytuje pełny stan zapytania |
| `dehydrate()` / `hydrate(state)` | SSR (zobacz poniżej) |

Metody `QueryCache` (do bezpośrednich odczytów/zapisów w `onMutate`):

| Metoda | Efekt |
| ------ | ----- |
| `get(queryKey)` | Odczytuje dane z pamięci podręcznej bez subskrybowania |
| `set(queryKey, data, staleTime?)` | Zapisuje do pamięci podręcznej |
| `invalidate(queryKey)` | Oznacza jeden klucz jako nieaktualny |
| `remove(queryKey)` | Usuwa jeden klucz |
| `findAll(filters?)` | Zwraca listę pasujących zapytań |
| `cancelAll(filters?)` | Przerywa pasujące trwające zapytania |
| `subscribe(queryKey, observer, cacheTime?)` | Niskopoziomowa subskrypcja zmian |

Filtry to obiekt `QueryFilters` — `{ queryKey?, exact?,
status?, stale?, fetching?, predicate? }` — a **nie** goła tablica
kluczy. Domyślne jest częściowe dopasowanie kluczy:

```tsx
client.invalidateQueries({ queryKey: ['users'] });                       // every users query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });            // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', id], exact: true }); // one
client.invalidateQueries({ stale: true });                               // every stale query
```

## Obsługa SSR {#ssr-support}

```tsx
// On the server, after running your queries:
const dehydratedState = client.dehydrate();   // synchronous; returns DehydratedState

// Serialize `dehydratedState` into the HTML, then on the client:
const client = createNetronClient({ url });
client.hydrate(dehydratedState);               // a method call, not a config field
```

Ustaw `ssr: { enabled: true, dehydrateTimeout? }` w konfiguracji klienta
dla trybu SSR. `useHydration()` udostępnia flagę hydracji
dla komponentów, które muszą uniknąć niezgodności hydracji przy pierwszym
renderowaniu. `<NetronProvider>` zabezpiecza również hydrację `dehydratedState` przed
zmianami zakresu zapytań zachodzącymi między początkowym renderowaniem a wykonaniem efektu, aby
nieaktualne dane SSR nie zostały zastosowane po resecie uwierzytelniania lub zakresu.

## Zarządzanie stanem {#state-management}

`netron-react` **nie** zawiera uniwersalnego rozwiązania do obsługi stanu.
(Wcześniejszy, nieeksportowany moduł atomów `state/` został usunięty — nie istnieje
podścieżka `@omnitron-dev/netron-react/state`.) Do lokalnego stanu UI
używaj wbudowanych mechanizmów Reacta; w przypadku magazynów na poziomie aplikacji preferuj
`createPrismStore` / `createPersistedStore` z
`@omnitron-dev/prism/state` (utrwalanie świadome wersji). Stan serwerowy
należy do pamięci podręcznej zapytań, a nie do osobnego
magazynu.

## Narzędzia deweloperskie {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **Szkielet, jeszcze nie renderuje.** `NetronDevtools` to obecnie
> zaślepka, która renderuje `null` (pełna implementacja panelu jest
> w toku). Podścieżka `/devtools` eksportuje również pomocniki
> logowania (`setLogger`, `getLogger`, `setLogLevel`, `log`) oraz
> typ `DevToolsConfig`. Nie polegaj jeszcze na wizualnym panelu narzędzi
> deweloperskich.

## Testowanie {#testing}

`@omnitron-dev/netron-react/test` dostarcza działającego w pamięci dostawcę
testowego + pomocniki do mockowania (bez prawdziwego WebSocketu / `fetch`):

```tsx
import { TestNetronProvider } from '@omnitron-dev/netron-react/test';
import { render, screen } from '@testing-library/react';

render(
  <TestNetronProvider
    testConfig={{
      mocks: [
        { service: 'users', method: 'getUser', response: { id: '1', email: 'a@b.c' } },
        { service: 'users', method: 'deleteUser', error: new Error('forbidden') },
      ],
      defaultDelay: 0,
    }}
  >
    <UserCard userId="1" />
  </TestNetronProvider>
);

await screen.findByText('a@b.c');
```

`TestNetronProvider` przyjmuje `testConfig` (na podstawie którego buduje
klienta) lub własnego klienta `client` utworzonego za pomocą
`createTestClient` — nie ma właściwości `services`. Mocki są
dopasowywane na podstawie pary `service.method` i odpowiadają **statyczną**
wartością `response` albo rzuconym `error`; `delay` obowiązuje per mock,
a `defaultDelay` służy jako wartość zapasowa. Nie ma wariantu opartego na funkcji wywoływanej per żądanie,
więc mock, którego odpowiedź musi zależeć od argumentów, powinien trafić do
ręcznie zbudowanego klienta zamiast tutaj.

`createMockService<T>(implementations)` to osobne narzędzie i
przyjmuje **jeden** argument — obiekt implementacji metod,
które mogą być dynamiczne. Zwraca prosty obiekt zaślepki (stub) do wstrzyknięcia
tam, gdzie oczekiwana jest instancja usługi; nie rejestruje
niczego u dostawcy.

Dla hooków `createWrapper(client?, testConfig?)` zwraca
wrapper dla `renderHook` oparty na tym samym dostawcy.

Ponadto eksportowane są: `createTestClient`, pomocniki zapytań
`waitForQuery` / `createQueryKey`, pomocniki asercji
`expectLoading` / `expectSuccess` / `expectError` oraz narzędzia do
timerów `advanceTimersAndFlush` / `nextTick`.

## Podścieżki {#subpaths}

Pakiet udostępnia dokładnie następujące punkty wejścia:

| Podścieżka | Zawartość |
| ---------- | --------- |
| `@omnitron-dev/netron-react` | Punkt główny — klient, dostawca, wszystkie hooki (`useSensitiveQuery`, `SensitiveQueryOptions`), `QueryRead`, `QueryObserverOptions`, `SubscriptionStatus`, `SubscriptionGap`, `SubscriptionObserver`, `SubscriptionReading`, klasy pamięci podręcznej (`QueryCapacityError`, `QueryLimits`), obsługa wielu backendów, hooki kontekstowe |
| `@omnitron-dev/netron-react/hooks` | Same hooki w izolacji (`useQuery`, `useSensitiveQuery`, `useMutation`, …) |
| `@omnitron-dev/netron-react/cache` | `QueryCache`, `MutationCache`, `SubscriptionManager`, `QueryCapacityError`, `QueryLimits`, narzędzia do kluczy |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`, `useAuth`, strażnicy (`AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`) |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools` (zaślepka) + pomocniki logowania |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`, `createMockService`, narzędzia testowe |

`NetronReactClient`, `MultiBackendProvider`, hooki wielobackendowe
oraz `useService` znajdują się w **głównym** punkcie wejścia — nie ma
podścieżek `/core`, `/service`, `/multi-backend` ani `/state`.

## Dobre praktyki {#best-practices}

- **Preferuj `useService` zamiast surowego `useQuery`.** Typy przepływają z
  interfejsu; refaktoryzacje są bezpieczne.
- **Jeden klient na backend.** Traktuj je jako długowieczne singletony —
  ponowne tworzenie przy renderowaniu niszczy pamięć podręczną i połączenie.
- **Unieważniaj najszerszym rozsądnym filtrem.** Mutacje wpływające na
  wiele widoków powinny wywoływać `invalidateQueries({ queryKey })`
  na najszerszym wspólnym prefiksie.
- **Używaj `select` do wydobywania wycinków.** Ogranicza ponowne renderowania, gdy
  zmienia się tylko część `data`.
- **`keepPreviousData`** do stronicowania/filtrowania, aby interfejs użytkownika nie
  mrugał pustką między zmianą kluczy.
- **Optymistyczne aktualizacje** dla szybkiej reakcji; wycofuj w
  `onError`; unieważniaj w `onSettled`.
- **`enabled: false`** dla zapytań warunkowych — lepsze niż
  wczesny powrót z komponentu (zachowuje pamięć podręczną + kolejność hooków).

## Antywzorce {#anti-patterns}

- **Wywoływanie `useQuery` wewnątrz pętli lub instrukcji warunkowych.** Zasady hooków
  Reacta — użyj `useQueries` dla dynamicznego zestawu.
- **Przechowywanie wyników zapytań w stanie komponentu.** Niweczy współdzielenie
  pamięci podręcznej; zamiast tego odczytuj z pamięci podręcznej.
- **Szukanie hooka `useSuspenseQuery`.** Nie istnieje —
  przekaż `suspense: true` do `useQuery`.
- **Przekazywanie gołej tablicy kluczy do `invalidateQueries`.** Przyjmuje obiekt
  `QueryFilters`: `{ queryKey: [...] }`.
- **Własne ponawianie prób ponad mechanizm ponawiania dostawcy.** Podwojone ponowienia
  wzmacniają obciążenie przy awarii.
- **Montowanie `<MultiBackendProvider>` na poziomie pojedynczej trasy.** To stan
  na poziomie całej aplikacji — zamontuj raz w korzeniu.
- **Odpytywanie (polling) zamiast `useSubscription`**, gdy serwer emituje
  zdarzenie. Subskrypcje są tańsze i bardziej responsywne.

## Zobacz też {#see-also}

- [netron-browser](./browser.md) — bazowa warstwa transportowa
- [Buforowanie](./caching.md) — mechanizmy pamięci podręcznej i unieważnianie
- [SSR](./ssr.md) — renderowanie po stronie serwera i hydracja
- [Testowanie](./testing.md) — provider testowy i mocki
- [Multi-backend](./multi-backend.md) — routing między wieloma serwerami
- [Prism](../prism/index.md) — komponenty UI współpracujące z tymi hookami
- [Przegląd frontendu](../overview.md) — architektura oparta na trzech pakietach
