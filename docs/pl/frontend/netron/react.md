---
sidebar_position: 4
id: "pl/frontend/netron/react"
slug: "/pl/docs/frontend/netron/react"
title: "netron-react — warstwa React"
description: "Produkcyjne powiązania React dla Netron RPC — typowane hooki, obsługa wielu backendów i uwierzytelnianie."
locale: "pl"
canonicalId: "frontend/netron/react"
canonicalSha256: "155383d1bb91806d"
---

# netron-react — warstwa React {#netron-react}

`@omnitron-dev/netron-react` to **opcjonalna warstwa React** zbudowana na
bazie [netron-browser](./browser.md). Udostępnia powiązania dla React 18+ / 19:
typowane hooki do zapytań, mutacji, subskrypcji oraz zapytań nieskończonych
(infinite queries); pamięć podręczną (cache) zapytań i mutacji; obsługę wielu
backendów; system uwierzytelniania ze strażnikami tras (route guards) oraz
szkielet narzędzi deweloperskich (devtools).

> **Instaluj tylko wtedy, gdy Twój frontend korzysta z Reacta.** W przypadku
> Vue / Svelte / Solid / Angular / Lit lub czystego JS użyj bezpośrednio
> [`netron-browser`](./browser.md) i opakuj wywołania w prymitywy reaktywności
> swojego frameworka.
>
> **Nie myl z serwerowym Netronem** w pakiecie `@omnitron-dev/titan/netron` —
> to część frameworka Titan. Ten pakiet komunikuje się z serwerem za
> pośrednictwem `netron-browser`.

W aplikacji opartej na React Server Components twórz klienta Netron wewnątrz
komponentu klienckiego, który renderuje providera. Główny punkt wejścia, hooki,
moduł uwierzytelniania oraz punkty wejścia testów React zachowują dyrektywę
kliencką w opublikowanym pakiecie. Kod serwerowy może importować
`@omnitron-dev/netron-react/cache` bezpośrednio, a konsumenci CommonJS uzyskują
te same eksporty `@omnitron-dev/netron-protocol` (`TitanError`, `ErrorCode`,
`isRetryableError`) co konsumenci ESM.

Zweryfikowano względem `packages/netron-react/src/` (warstwa danych na tym samym
poziomie funkcjonalności we wszystkich trzech hookach zapytań; brak zewnętrznych
zależności do pobierania danych).

```bash
pnpm add @omnitron-dev/netron-react @omnitron-dev/netron-browser
```

`netron-browser` jest bezpośrednią zależnością `netron-react` (zaleca się
jawne zainstalowanie obu pakietów, gdy bezpośrednio importujesz
`AuthenticationClient` lub funkcje pomocnicze transportu).

## Dostawca (Provider) {#provider}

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

`new NetronReactClient(config)` oraz funkcja fabrykująca
`createNetronClient(config)` zwracają tego samego klienta React. Użyj
`'websocket'` dla endpointu z nasłuchiwaniem Netron WebSocket. Domyślna wartość
`'auto'` (dostępna tylko w React) inicjalizuje HTTP na serwerze. W przeglądarce
musi ona ukończyć uzgadnianie (handshake) WebSocket przed zainicjalizowaniem
HTTP. Zobacz [wybór transportu](./transports.md#react-transport-selection).

> Nazwy pól konfiguracji muszą być dokładne: to `cacheTime` (nie `gcTime`),
> a `retry` przyjmuje zwykłą liczbę **lub** obiekt `RetryConfig`
> (`{ attempts, initialDelay?, maxDelay?, backoff?, retryCondition? }`) — nie
> istnieje pole `maxAttempts`. `defaults` to płaski obiekt, a nie
> `{ queryOptions: … }`.

## Przegląd hooków {#hooks-at-a-glance}

| Hook | Forma | Przeznaczenie |
| ---- | ----- | ------------- |
| `useQuery` | samodzielna lub proxy | Pobieranie danych z metody serwisu z wykorzystaniem pamięci podręcznej |
| `useSensitiveQuery` | samodzielna | Prywatny odczyt ograniczony do wizyty, który wycofuje dane przy `pagehide`/ukryciu/utracie fokusu, pomija SSR/dehydratację i deduplikuje przywracanie |
| `useMutation` | samodzielna lub proxy | Wywołanie modyfikujące z inwalidacją i aktualizacjami optymistycznymi |
| `useInfiniteQuery` | samodzielna | Zapytania stronicowane / oparte na kursorze |
| `useQueries` | samodzielna | Zapytania równoległe — wiele naraz, opcjonalne `combine` |
| `useSubscription` | samodzielna | Subskrypcja zdarzeń na żywo synchronizowana ze stanem React |
| `useService` | — | Typowane proxy serwisu z metodami `.call` / `.useQuery` / `.useMutation` dla każdej operacji |
| `createServiceHook` | — | `useService` poddane curryingowi z nazwą serwisu |

Dodatkowo hooki kontekstu:

| Hook | Przeznaczenie |
| ---- | ------------- |
| `useNetronClient` / `useNetronClientSafe` | Dostęp do surowego klienta z kontekstu |
| `useNetronConnection` | Reaktywny stan połączenia |
| `useDefaults` | Odczyt domyślnych ustawień na poziomie providera |
| `useHydration` | Stan hydratacji SSR |

> **Proxy vs. forma samodzielna.** Proxy `useService` udostępnia dla każdej
> metody `.call`, `.useQuery` oraz `.useMutation`. `useInfiniteQuery`,
> `useQueries` i `useSubscription` to **hooki samodzielne** — nie są metodami
> na obiekcie proxy. Wywołuj je bezpośrednio i samodzielnie buduj `queryKey` /
> `queryFn` (lub `event`).

## `useQuery` — podstawowy hook {#usequery--the-workhorse}

Przez typowane proxy (zalecane — przekaż tablicę argumentów pozycyjnych; opcje
pomijają `queryKey`/`queryFn`, ponieważ dostarcza je proxy):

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

Forma samodzielna — samodzielnie przekaż `queryKey` oraz `queryFn`:

```tsx
import { useQuery, useNetronClient } from '@omnitron-dev/netron-react';

const client = useNetronClient();
const { data } = useQuery<User>({
  queryKey: ['users', 'getUser', userId],
  queryFn: ({ signal }) => client.invoke('users', 'getUser', [userId], { signal }),
});
```

Co otrzymujesz w odpowiedzi (`QueryResult<T>`):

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

- `lastReadRevision` zaczyna się od `0` i rośnie monotonicznie raz na każdy
  zaakceptowany odczyt z pamięci podręcznej u wszystkich obserwatorów (nawet gdy
  dane lub znaczniki czasu są identyczne).
- `isReadConfirmed` ma wartość `true` tylko wtedy, gdy wyświetlana wartość
  pochodzi z zaakceptowanego odczytu dla bieżącego klucza: pozostaje `true`
  podczas odświeżania w tle aż do pierwszego niepowodzenia i jest natychmiast
  czyszczona przy opóźnieniu ponowienia (`onBackoff`), lokalnych zapisach do
  pamięci podręcznej (`set`/`update`), `invalidate`, błędach, błędach selekcji,
  `initialData`/`placeholderData`/`keepPreviousData`, migawkach SSR po
  hydratacji lub dopisaniu strony do unieważnionego zapytania nieskończonego.
- **Pasywni wyłączeni obserwatorzy (`QueryObserverOptions`):** `useQuery` oraz
  `useQueries` dopuszczają `{ queryKey, enabled: false }` **bez** `queryFn`,
  aby obserwować współdzielony klucz bez wysyłania wywołań RPC (`refetch()` bez
  `queryFn` zwraca bieżącą zatwierdzoną migawkę).

### Opcje zapytań {#query-options}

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

Ponawianie domyślnie wykonuje 3 próby i ma sztywny limit `MAX_RETRIES = 10`.
Ponawianie zatrzymuje się natychmiast przy błędach nienadających się do
ponowienia (`retryable === false`, w tym `QueryCapacityError`), błędach
przerwania/anulowania, niepowodzeniach uwierzytelniania lub kodach statusu HTTP
niepodlegających ponowieniu (innych niż `ErrorCode.TOO_EARLY` i kody
ponawialne). Gdy serwer zwraca okno ponowienia (`retryAfterMs` lub
`details.retryAfter`), `fetchWithRetry` używa `retryDelayFloorMs(err)` z
`@omnitron-dev/netron-protocol`, aby respektować większą z dwóch wartości:
opóźnienie backoff albo okno serwera, i natychmiast odrzuca żądanie, jeśli
wymagany czas oczekiwania przekracza `maxDelay` lub limit timera
(`2_147_483_647` ms). Odpytywanie interwałowe (polling) współdzieli jeden
`setInterval` na `(cache, delay, queryKey)` pomiędzy zamontowanymi
obserwatorami, pomija takty, gdy `fetchStatus === 'fetching'` (w tym
kolejkowane odczyty oraz oczekiwania na backoff ponowienia), i wstrzymuje się w
ukrytych kartach, chyba że ustawiono `refetchIntervalInBackground: true`.

### Klucz pamięci podręcznej {#cache-key}

W formie z proxy klucz ma postać `[service, method, ...args]`. Dwa komponenty
wywołujące to samo zapytanie współdzielą dane; jedna inwalidacja odświeża oba.
W formie samodzielnej podajesz `queryKey` bezpośrednio.

### `keepPreviousData` {#keeppreviousdata}

Gdy zmienia się `queryKey` (stronicowanie, filtrowanie, zmiana zaznaczenia),
utrzymuj wyświetlanie danych poprzedniego klucza podczas ładowania nowego,
zamiast przełączać widok na stan ładowania. Przeniesione renderowanie jest
oznaczane flagą `isPreviousData: true`:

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
nieaktualne dane są natychmiast wycofywane przy błędzie klucza, zmianie klienta
lub usunięciu z pamięci podręcznej. Obsługiwane w `useQuery`,
`useInfiniteQuery` oraz dla pojedynczego zapytania w `useQueries`. Wyłącz
`keepPreviousData` przy przekraczaniu granic kont lub uprawnień, aby migawka
poprzedniego podmiotu (principal) nie była wyświetlana podczas ładowania
nieautoryzowanego widoku (zobacz
[Pamięć podręczna — granice kont i uprawnień](./caching.md#account-and-permission-boundaries)).

## `useSensitiveQuery` — prywatne odczyty ograniczone do wizyty {#usesensitivequery}

Użyj `useSensitiveQuery<TData, TError>(options: SensitiveQueryOptions<TData, TError>)`
(eksportowanego z `@omnitron-dev/netron-react` i
`@omnitron-dev/netron-react/hooks` oraz reeksportowanego jako
`useNetronSensitiveQuery` z `@omnitron-dev/prism/netron`) do wyświetlania
poświadczeń, kodów odzyskiwania, sald portfeli lub innych wrażliwych danych,
które nie mogą pozostawać w pamięci przy przełączeniu na ukrytą kartę,
nawigacji czy zmianach dostępu:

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

`SensitiveQueryOptions` przyjmuje
`'queryKey' | 'queryFn' | 'enabled' | 'staleTime' | 'select' | 'onSuccess' | 'onError' | 'onSettled'`
oraz `isSessionActive?: () => boolean`, `clearOnWindowBlur?: boolean`
(domyślnie `false`) i `visitKey?: string | number`. Automatyczne ponawianie
(`retry: false`), polling, `placeholderData`, `initialData`, `keepPreviousData`,
`refetchOnWindowFocus` oraz `refetchOnReconnect` zostały celowo pominięte:

- **Bariery SSR i widoczności:** Zwraca stan bezczynności podczas SSR, gdy jest
  wyłączony albo gdy strona jest ukryta/utraciła fokus (automatycznie wykluczane
  z `QueryCache.dehydrate()`). Przy zdarzeniu `pagehide`, ukrytym
  `visibilitychange` lub `blur` (gdy `clearOnWindowBlur: true`, w tym
  egzekwowanie pominiętego `blur` przez `document.hasFocus()`), synchronicznie
  wycofuje dane za pomocą `flushSync`, usuwa prywatne wpisy z pamięci
  podręcznej i przerywa oczekujące odczyty. Bariera `pagehide` utrzymuje się
  pomimo odmontowania obserwatorów i nowych wizyt aż do nadejścia zdarzenia
  `pageshow`.
- **Izolacja wizyt i pamięci podręcznej:** Przechowuje wpisy w prywatnych
  przestrzeniach nazw pamięci podręcznej indeksowanych według polityki,
  generacji i `visitKey`, odizolowanych od zwykłych wpisów `useQuery` o tym
  samym publicznym `queryKey`, i nigdy nie jest inicjalizowany przy montowaniu
  danymi poprzedniego czytelnika (departing reader). Publiczne operacje
  `remove`, `invalidate`, `cancelAll` oraz unieważnienia 401/403 nadal
  docierają do każdego aktywnego wrażliwego wariantu pasującego do tego
  publicznego `queryKey`.
- **Deduplikowane przywracanie i `refetch()`:** Powrót przez `pageshow` /
  widoczność / fokus wyzwala jeden współdzielony, świeży odczyt dla każdej
  kombinacji pamięci podręcznej, polityki, wizyty i klucza niezależnie od
  `staleTime`. Wywołanie `refetch()` synchronicznie wycofuje bieżący prywatny
  wynik u wszystkich współdzielących obserwatorów i przerywa każdy wcześniejszy
  odczyt przed ponownym pobraniem (nieudane odświeżenie czyści `data` do
  `undefined`). Przy ostatnim odmontowaniu zakończone wyniki wygasają
  natychmiast, podczas gdy odczyty w toku zachowują jedno mikrozadanie
  (microtask) dla ponownego połączenia w React StrictMode.

## `useMutation` — operacje zapisu {#usemutation--for-writes}

Przez proxy (`mutationFn` jest dostarczane automatycznie; argument `mutate`
odpowiada argumentowi metody):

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
| `mutate(variables)` | Mutacja typu „wyślij i zapomnij” (fire-and-forget) |
| `mutateAsync(variables)` | Zwraca `Promise` z wynikiem |
| `isLoading` | Aktualnie trwa (**nie** `isPending`) |
| `isIdle` / `isSuccess` / `isError` | Flagi statusu |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | Wynik, błąd, ostatnie zmienne |
| `context` | Wartość zwrócona z `onMutate` |
| `reset()` | Resetuje status z powrotem do stanu bezczynności |

Opcje: `mutationFn` (tylko forma samodzielna), `mutationKey`, `onMutate`,
`onSuccess(data, variables, context)`, `onError(error, variables, context)`,
`onSettled(data, error, variables, context)`, `retry`, `retryDelay` oraz
`invalidateQueries: QueryKey[]` (unieważniane po sukcesie).

### Optymistyczne aktualizacje {#optimistic-updates}

Dostęp do pamięci podręcznej uzyskuje się przez `client.getQueryCache()` do
bezpośrednich odczytów i zapisów (`get` / `set`), a sam klient udostępnia
funkcje pomocnicze `*Queries` (`cancelQueries`, `invalidateQueries`):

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

`useSubscription` to **samodzielny hook oparty na zdarzeniach** (nie jest
metodą na proxy serwisu). Przy pierwszym połączeniu oraz przy ponownym
nawiązaniu połączenia używa natywnych zadań protokołu Netron
(`CORE_TASK_SUBSCRIBE`, `CORE_TASK_UNSUBSCRIBE`, przychodzące `CORE_TASK_EMIT`).
Działa w ramach `<NetronProvider>` (pomiń `backend`) oraz
`<MultiBackendProvider>` (przekaż `backend` z nazwą backendu WebSocket)
i dostarcza argumenty serwerowego `emit` jako krotkę:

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

`SubscriptionResult`: `data` (najnowszy element), `history` (odebrane
elementy, z limitem 100), `isConnected`, `isSubscribed`, `status`
(`SubscriptionStatus`: `'idle' | 'disconnected' | 'pending' | 'accepted' | 'refused' | 'unconfirmed'`),
`generation` (licznik monotoniczny na połączenie), `gap` (licznik pominiętych zdarzeń),
`error`, `unsubscribe()`, `resubscribe()`, `clearHistory()`. Opcje:
`event` (wymagane), `backend` (wymagane w `MultiBackendProvider`, niedozwolone
w `NetronProvider`), `filter`, `transform`, `buffer` (`{ size,
timeout, strategy }`), `enabled`, `onData`, `onGap(reason: SubscriptionGap)`,
`onError`, `onConnect`, `onDisconnect`.

`isSubscribed` i `onConnect` uruchamiają się **wyłącznie po odpowiedzi serwera `accepted`**
(`null`/`undefined` lub `{ success: true }`): zdalna odpowiedź odmowna ustawia
`status: 'refused'`, natomiast błąd transportu, przekroczenie limitu czasu lub nieprawidłowy ładunek ustawia
`'unconfirmed'`. Wywołanie `resubscribe()` ponawia odrzuconą lub niepotwierdzoną
subskrypcję na żądanie, a anulowanie subskrypcji kasuje zbuforowane aktualizacje hooka.
Przed wstrzymaniem zapasowego odpytywania HTTP wykonaj wiarygodny odczyt dla bieżącego backendu, zdarzenia, zakresu dostępu,
wartości `generation` i `gap`.

## `useInfiniteQuery` — stronicowanie {#useinfinitequery--pagination}

Samodzielny hook. Przekaż `queryKey`, funkcję `queryFn` otrzymującą
typowany parametr `pageParam`, funkcję `getNextPageParam` oraz `initialPageParam`:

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
`isSuccess`, `isPreviousData`, `lastReadRevision`, `isReadConfirmed`, `refetch()`. Opcje przyjmują również
`getPreviousPageParam`, `staleTime`, `cacheTime`, `enabled`,
`retry`, `onSuccess(data)` / `onError`, a także `suspense`,
`useErrorBoundary` i `keepPreviousData` (taka sama semantyka jak
w `useQuery`).

> Typy dla zapytań nieskończonych (`InfiniteQueryOptions`,
> `InfiniteQueryResult`, `InfiniteData`,
> `InfiniteQueryFunctionContext`) są eksportowane z głównego punktu
> wejścia pakietu.

## `useQueries` — równoległe odczyty {#usequeries--parallel-reads}

Samodzielny hook. Każdy wpis stanowi **pełną konfigurację zapytania** (`queryKey`
+ `queryFn` oraz dowolne opcje tego zapytania) — nie strukturę
`{ service, method, args }`. Opcjonalna funkcja `combine` redukuje
wyniki do własnej wartości:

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

Z użyciem `combine`:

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
`QueryResult`, obejmująca pola `isPreviousData`, `lastReadRevision` oraz
`isReadConfirmed`, i akceptująca pasywne wpisy `{ queryKey, enabled: false }`
bez `queryFn`). Wszystkie zapytania uruchamiane są
równolegle. Opcje `suspense`, `useErrorBoundary` i `keepPreviousData`
są uwzględniane **oddzielnie w każdym zapytaniu**.

## Suspense + granice błędów {#suspense--error-boundaries}

Hook `useSuspenseQuery` **nie** istnieje. Suspense jest **opcją**
w istniejących hookach — ustawienie `suspense: true` sprawia, że hook rzuca
trwające żądanie, dzięki czemu najbliższa granica `<Suspense>` wyświetla
komponent zastępczy do czasu otrzymania danych:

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

Opcja `useErrorBoundary` przekazuje błąd zapytania wyżej, do najbliższej
granicy błędów Reacta, zamiast zwracać go w polu `error`. Przyjmuje
wartość logiczną lub predykat `(error) => boolean` do selektywnej
eskalacji:

```tsx
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => (errorStatus(err) ?? err.httpStatus ?? 0) >= 500, // escalate only server errors
});
```

Obie opcje — `suspense` oraz `useErrorBoundary` — są obsługiwane w `useQuery`,
`useInfiniteQuery` oraz indywidualnie w każdym zapytaniu w `useQueries`. (Gdy opcja `suspense`
jest włączona, błędy zapytania trafiają do granicy błędów automatycznie.)

## `useService` — typowane proxy {#useservice--typed-proxy}

Zalecany punkt wejścia. Zwraca obiekt proxy, w którym każda metoda
udostępnia `.call`, `.useQuery` oraz `.useMutation`:

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

Typy wynikają bezpośrednio z zaimportowanego interfejsu — bez synchronizacji schematu,
generowania kodu i rozbieżności struktur danych. (`useInfiniteQuery`, `useQueries` oraz
`useSubscription` to samodzielne hooki — zobacz poświęcone im sekcje.)

### Własny hook serwisu {#custom-service-hook}

```tsx
import { createServiceHook } from '@omnitron-dev/netron-react';

export const useUsers = createServiceHook<UserService>('users');

function Component() {
  const users = useUsers();
  const { data } = users.getUser.useQuery([id]);
}
```

`createServiceHook(name, defaultOptions?)` to częściowo zastosowana funkcja `useService`
z nazwą serwisu (currying) — przydaje się, gdy wiele komponentów korzysta z tego samego
serwisu.

## Uwierzytelnianie {#authentication}

Moduł `@omnitron-dev/netron-react/auth` udostępnia kontekst uwierzytelniania
oraz strażników tras. Utwórz **jeden** współdzielony obiekt `AuthenticationClient`.
Przekaż tę samą instancję do konfiguracji `NetronReactClient({ auth: { client: auth } })`
oraz do `<AuthProvider client={auth} ...>`,
aby wychodzące wywołania RPC zawierały token sesji, a `NetronReactClient` czyścił
buforowane zapytania przy logowaniu, wylogowaniu lub zmianie konta (przekazanie `config={...}`
bez współdzielonego obiektu `client` izoluje `AuthProvider` od `NetronReactClient`):

```tsx
import { AuthenticationClient, LocalTokenStorage } from '@omnitron-dev/netron-browser';
import { NetronReactClient, NetronProvider } from '@omnitron-dev/netron-react';
import { AuthProvider, AuthGuard, GuestGuard, useAuth }
  from '@omnitron-dev/netron-react/auth';

const auth = new AuthenticationClient({
  refreshConfig:    { endpoint: '/auth/refresh' },
  logoutConfig:     { endpoint: '/auth/logout' },
  storage:          new LocalTokenStorage(), // or SessionTokenStorage / MemoryTokenStorage / NoopTokenStorage
  autoRefresh:      true,
  refreshThreshold: 5 * 60_000,
});

const client = new NetronReactClient({
  url:       'https://api.example.com',
  transport: 'http',
  auth:      { client: auth },
});

function App() {
  return (
    <NetronProvider client={client}>
      <AuthProvider
        client={auth}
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

Hook `useAuth()` zwraca `{ isAuthenticated, isLoading, user, token, error, login,
logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole,
hasAllRoles }`. (`useUser`, `useIsAuthenticated` oraz
`useAuthRequired` to pomocnicze selektory.) `AuthProvider` nasłuchuje
zdarzeń `cross-tab-sync` z `AuthenticationClient` i pobiera `user.roles`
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

Gdy aplikacja komunikuje się z kilkoma serwerami Netron — np. osobnym do
tożsamości, osobnym do multimediów i osobnym do analityki — użyj funkcji
`createMultiBackendClient` (z pakietu **netron-browser**) oraz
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
      { pattern: 'users',   backend: 'auth' },
      { pattern: 'objects', backend: 'media' },
      { pattern: 'reports', backend: 'analytics' },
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

`MultiBackendClientOptions` przyjmuje również `defaultBackend` oraz
sekcję `shared` (limit czasu / nagłówki / uwierzytelnianie stosowane do wszystkich backendów);
opcja `routing` obsługuje `patterns` i jawne mapy `services`.

### Hooki świadome backendu {#backend-aware-hooks}

| Hook | Przeznaczenie |
| ---- | ------------- |
| `useBackend(name)` | Pobranie typowanego klienta backendu po nazwie |
| `useBackendConnectionState(name)` | Stan połączenia danego backendu |
| `useBackendService(backend, service)` | Typowany serwis ze wskazanego backendu |
| `useBackendQuery(backend, query)` | Zapytanie do wskazanego backendu |
| `useBackendMutation(backend, mutation)` | Mutacja we wskazanym backendzie |
| `useAllBackendsConnected()` | Wartość `true` wtedy i tylko wtedy, gdy wszystkie backendy są połączone |
| `useAnyBackendConnected()` | Wartość `true` wtedy i tylko wtedy, gdy co najmniej jeden backend jest połączony |

### Komponenty świadome backendu {#backend-aware-components}

Zobacz [renderowanie zależne od połączenia](./multi-backend.md#connection-aware-rendering), aby zapoznać się z działającym przykładem dla pojedynczego nazwanego backendu, grupy wymaganych backendów oraz pary przełączania awaryjnego.

## Renderowanie zależne od połączenia (pojedynczy backend) {#connection-aware-rendering-single-backend}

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

## Obsługa pamięci podręcznej {#cache-management}

**Klient** udostępnia ogólne operacje na pamięci podręcznej;
`QueryCache` (dostępny przez `client.getQueryCache()`) udostępnia odczyty i zapisy
dla poszczególnych kluczy.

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

| Metoda | Działanie |
| ------ | --------- |
| `invalidateQueries(filters?)` | Oznaczenie pasujących zapytań jako nieaktualnych; subskrybowane komponenty pobierają je ponownie |
| `removeQueries(filters?)` | Usunięcie pasujących zapytań z pamięci podręcznej |
| `cancelQueries(filters?)` | Przerwanie pasujących zapytań w trakcie wykonywania |
| `prefetchQuery(queryKey, (signal) => ..., { staleTime? })` | Wstępne wypełnienie pamięci podręcznej bez renderowania (deduplikacja wobec zapytań w toku; pomijanie przy pełnej kolejce odczytów) |
| `resetQueryScope()` / `getQueryScopeRevision()` | Wyczyszczenie pamięci podręcznej zapytań i mutacji oraz zwiększenie rewizji zakresu, aby `<NetronProvider>` ponownie zamontował obserwatorów bez ponownego łączenia |
| `clear()` | Usunięcie całej zawartości |
| `getQueryCache()` / `getMutationCache()` | Bazowe pamięci podręczne (`getQueryCache().getReadStats()` zwraca zbiorcze liczniki przyjmowania odczytów) |
| `getQueryData(queryKey)` / `setQueryData(queryKey, updater)` | Bezpośredni odczyt lub funkcyjna aktualizacja danych w pamięci podręcznej (emituje `'queryUpdated'`) |
| `getQueryState(queryKey)` | Odczyt pełnego stanu zapytania |
| `dehydrate()` / `hydrate(state)` | Obsługa SSR (zobacz poniżej) |

Metody `QueryCache` (do bezpośrednich odczytów i zapisów w `onMutate`):

| Metoda | Działanie |
| ------ | --------- |
| `get(queryKey)` | Odczyt danych z pamięci podręcznej bez subskrypcji |
| `set(queryKey, data, staleTime?)` | Zapis do pamięci podręcznej |
| `invalidate(queryKey)` | Oznaczenie pojedynczego klucza jako nieaktualnego |
| `remove(queryKey)` | Usunięcie pojedynczego klucza |
| `findAll(filters?)` | Lista pasujących zapytań |
| `cancelAll(filters?)` | Przerwanie pasujących zapytań w toku |
| `subscribe(queryKey, observer, cacheTime?)` | Niskopoziomowa subskrypcja zmian |

Filtry przekazuje się jako obiekt `QueryFilters` — `{ queryKey?, exact?,
status?, stale?, fetching?, predicate? }` — a **nie** jako samą tablicę
kluczy. Domyślnie stosowane jest częściowe dopasowanie klucza:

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

Aby włączyć tryb SSR, ustaw `ssr: { enabled: true, dehydrateTimeout? }` w konfiguracji
klienta. Hook `useHydration()` udostępnia flagę hydracji
komponentom, które muszą uniknąć rozbieżności hydracji przy pierwszym
renderowaniu. `<NetronProvider>` zabezpiecza także hydrację `dehydratedState` przed
zmianami zakresu zapytań zachodzącymi między pierwszym renderowaniem a wykonaniem efektu, dzięki czemu
nieaktualne dane SSR nie zostają zastosowane po resecie uwierzytelniania lub zakresu.

## Obsługa stanu {#state-management}

Pakiet `netron-react` **nie** zawiera biblioteki stanu ogólnego przeznaczenia
(wcześniejszy, nieeksportowany moduł atomów `state/` został usunięty — ścieżka
`@omnitron-dev/netron-react/state` nie istnieje). Dla lokalnego stanu interfejsu
wykorzystuj wbudowane prymitywy Reacta; dla magazynów na poziomie aplikacji wybieraj
funkcje `createPrismStore` / `createPersistedStore` z Prism
(`@omnitron-dev/prism/state`, z utrwalaniem uwzględniającym wersję). Stan serwerowy
powinien znajdować się w pamięci podręcznej zapytań, a nie w
osobnym magazynie.

## Narzędzia deweloperskie (Devtools) {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **Szkielet — jeszcze nie renderuje interfejsu.** Komponent `NetronDevtools` to obecnie
> zaślepka renderująca `null` (pełna implementacja panelu jest
> w toku). Ścieżka `/devtools` eksportuje również funkcje pomocnicze
> do logowania (`setLogger`, `getLogger`, `setLogLevel`, `log`) oraz
> typ `DevToolsConfig`. Nie polegaj jeszcze na wizualnym panelu
> narzędzi deweloperskich.

## Testowanie {#testing}

Moduł `@omnitron-dev/netron-react/test` dostarcza działającego w pamięci
providera testowego oraz narzędzia do mockowania (bez prawdziwego WebSocket / fetch):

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
klienta) albo instancję `client` utworzoną samodzielnie za pomocą
`createTestClient` — prop `services` nie istnieje. Mocki są
dopasowywane po parze `service.method` i zwracają **statyczną** odpowiedź
`response` lub rzucają błąd `error`; `delay` dotyczy pojedynczego mocka,
a `defaultDelay` jest wartością domyślną. Nie ma formy funkcyjnej dla pojedynczego wywołania,
więc mock, którego odpowiedź musi zależeć od argumentów, należy umieścić w
ręcznie zbudowanym kliencie zamiast tutaj.

`createMockService<T>(implementations)` to osobne narzędzie i
przyjmuje **jeden** argument — obiekt z implementacjami metod,
które mogą być dynamiczne. Zwraca zwykły obiekt zastępczy (stub) do wstrzyknięcia
tam, gdzie oczekiwana jest instancja serwisu; niczego nie rejestruje
w providerze.

Do testowania hooków funkcja `createWrapper(client?, testConfig?)` zwraca
wrapper `renderHook` oparty na tym samym providerze.

Eksportowane są również: `createTestClient`, funkcje pomocnicze dla zapytań
`waitForQuery` / `createQueryKey`, funkcje asercji
`expectLoading` / `expectSuccess` / `expectError` oraz narzędzia do obsługi
liczników czasu `advanceTimersAndFlush` / `nextTick`.

## Podścieżki {#subpaths}

Pakiet udostępnia dokładnie następujące punkty wejścia:

| Podścieżka | Zawartość |
| ------- | -------- |
| `@omnitron-dev/netron-react` | Główny punkt wejścia — klient, provider, wszystkie hooki (`useSensitiveQuery`, `SensitiveQueryOptions`), `QueryRead`, `QueryObserverOptions`, `SubscriptionStatus`, `SubscriptionGap`, `SubscriptionObserver`, `SubscriptionReading`, klasy pamięci podręcznej (`QueryCapacityError`, `QueryLimits`), obsługa wielu backendów, hooki kontekstowe |
| `@omnitron-dev/netron-react/hooks` | Same hooki w izolacji (`useQuery`, `useSensitiveQuery`, `useMutation`, …) |
| `@omnitron-dev/netron-react/cache` | `QueryCache`, `MutationCache`, `SubscriptionManager`, `QueryCapacityError`, `QueryLimits`, narzędzia do kluczy |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`, `useAuth`, guardy (`AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`) |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools` (zaślepka) + funkcje pomocnicze do logowania |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`, `createMockService`, narzędzia testowe |

`NetronReactClient`, `MultiBackendProvider`, hooki do obsługi wielu backendów
oraz `useService` wszystkie znajdują się w **głównym** punkcie wejścia — nie ma
podścieżki `/core`, `/service`, `/multi-backend` ani `/state`.

## Dobre praktyki {#best-practices}

- **Wybieraj `useService` zamiast surowego `useQuery`.** Typy wynikają
  bezpośrednio z interfejsu, a refaktoryzacje są bezpieczne.
- **Jeden klient na backend.** Traktuj go jako długowieczny singleton —
  ponowne tworzenie przy renderowaniu niszczy pamięć podręczną i połączenie.
- **Unieważniaj za pomocą najszerszego sensownego filtra.** Mutacje wpływające
  na wiele widoków powinny wywoływać `invalidateQueries({ queryKey })`
  dla najszerszego wspólnego prefiksu.
- **Używaj `select` do wybierania wycinków danych.** Ogranicza to liczbę
  ponownych renderowań, gdy zmienia się tylko część `data`.
- **`keepPreviousData`** przy stronicowaniu i filtrowaniu, aby interfejs nie
  migał pustym stanem między kolejnymi kluczami.
- **Aktualizacje optymistyczne** dla szybkiej informacji zwrotnej; wycofuj
  zmiany w `onError`, a unieważniaj w `onSettled`.
- **`enabled: false`** dla zapytań warunkowych — to lepsze rozwiązanie niż
  wczesny powrót z komponentu (zachowuje pamięć podręczną i kolejność hooków).

## Antywzorce {#anti-patterns}

- **Wywoływanie `useQuery` w pętlach lub instrukcjach warunkowych.** Zasady
  hooków Reacta — dla dynamicznego zestawu zapytań używaj `useQueries`.
- **Przechowywanie wyników zapytań w stanie komponentu.** Niweczy to
  współdzielenie pamięci podręcznej; zamiast tego odczytuj dane z pamięci podręcznej.
- **Sięganie po hook `useSuspenseQuery`.** Taki hook nie istnieje —
  przekaż `suspense: true` do `useQuery`.
- **Przekazywanie samej tablicy kluczy do `invalidateQueries`.** Przyjmuje
  obiekt `QueryFilters`: `{ queryKey: [...] }`.
- **Własna logika ponawiania ponad mechanizmem ponawiania providera.** Podwojone
  ponowienia potęgują obciążenie podczas awarii.
- **Montowanie `<MultiBackendProvider>` na poziomie pojedynczej trasy.** To
  stan na poziomie całej aplikacji — zamontuj go raz w korzeniu aplikacji.
- **Odpytywanie (polling) zamiast `useSubscription`**, gdy serwer emituje
  zdarzenie. Subskrypcje są tańsze i bardziej responsywne.

## Zobacz także {#see-also}

- [netron-browser](./browser.md) — bazowa warstwa transportowa
- [Buforowanie](./caching.md) — wewnętrzne mechanizmy pamięci podręcznej i unieważnianie
- [SSR](./ssr.md) — renderowanie po stronie serwera i hydracja
- [Testowanie](./testing.md) — provider testowy i mocki
- [Wiele backendów](./multi-backend.md) — routing między wieloma serwerami
- [Prism](../prism/index.md) — komponenty UI współpracujące z tymi hookami
- [Przegląd frontendu](../overview.md) — całościowy obraz trzech pakietów
