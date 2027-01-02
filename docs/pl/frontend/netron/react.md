---
sidebar_position: 4
id: "pl/frontend/netron/react"
slug: "/pl/docs/frontend/netron/react"
title: "netron-react — warstwa React"
description: "Produkcyjne powiązania React dla Netron RPC — bezpieczne typowo hooki, obsługa wielu backendów i uwierzytelnianie."
locale: "pl"
canonicalId: "frontend/netron/react"
canonicalSha256: "e114239e381a9887"
---

# netron-react {#netron-react}

`@omnitron-dev/netron-react` to **opcjonalna warstwa React** zbudowana na
bazie [netron-browser](./browser.md). Zapewnia powiązania dla React 18+ / 19:
bezpieczne typowo hooki do zapytań, mutacji, subskrypcji i zapytań
stronicowanych (infinite queries), pamięć podręczną zapytań i mutacji, obsługę
wielu backendów, system uwierzytelniania ze strażnikami tras (route guards)
oraz szkielet narzędzi deweloperskich (devtools).

> **Instaluj tylko wtedy, gdy Twój frontend korzysta z Reacta.** W przypadku Vue / Svelte
> / Solid / Angular / Lit / czystego JS — użyj bezpośrednio
> [`netron-browser`](./browser.md) i opakuj wywołania w prymitywy
> reaktywności swojego frameworka.
>
> **Nie myl z serwerową warstwą Netron** w pakiecie
> `@omnitron-dev/titan/netron` — to część frameworka Titan.
> Ten pakiet komunikuje się z serwerem za pośrednictwem
> `netron-browser`.

W aplikacji React Server Components utwórz klienta Netron wewnątrz
komponentu klienckiego, który renderuje providera. Punkty wejścia główne, hooki,
uwierzytelnianie oraz testy React zachowują dyrektywę kliencką w opublikowanym pakiecie.
Kod po stronie serwera może bezpośrednio importować `@omnitron-dev/netron-react/cache`, a
konsumenci CommonJS uzyskują te same eksporty `@omnitron-dev/netron-protocol`
(`TitanError`, `ErrorCode`, `isRetryableError`), co konsumenci ESM.

Zweryfikowano względem `packages/netron-react/src/` (spójna warstwa danych
we wszystkich trzech hookach zapytań; brak zewnętrznych zależności do
pobierania danych).

```bash
pnpm add @omnitron-dev/netron-react @omnitron-dev/netron-browser
```

`netron-browser` jest bezpośrednią zależnością `netron-react` (jawna instalacja obu pakietów jest zalecana, jeśli bezpośrednio importujesz `AuthenticationClient` lub funkcje pomocnicze transportu).

## Provider {#provider}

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

`new NetronReactClient(config)` oraz funkcja fabrykująca `createNetronClient(config)`
zwracają tego samego klienta React. Użyj `'websocket'` dla punktu końcowego z
nasłuchiwaniem Netron WebSocket. Domyślna wartość `'auto'` (specyficzna dla Reacta) inicjalizuje HTTP
na serwerze. W przeglądarce musi ona najpierw ukończyć uzgadnianie (handshake) WebSocket, zanim
zainicjalizuje HTTP. Zobacz [wybór transportu](./transports.md#react-transport-selection).

> Nazwy pól konfiguracji są dokładne: to `cacheTime` (nie `gcTime`),
> a `retry` przyjmuje zwykłą liczbę **lub** obiekt `RetryConfig`
> (`{ attempts, initialDelay?, maxDelay?, backoff?,
> retryCondition? }`) — nie ma pola `maxAttempts`. `defaults` jest
> płaskim obiektem, a nie `{ queryOptions: … }`.

## Przegląd hooków {#hooks-at-a-glance}

| Hook | Forma | Przeznaczenie |
| ---- | ---- | ------- |
| `useQuery` | samodzielny lub proxy | Buforowane pobieranie danych z metody usługi |
| `useSensitiveQuery` | samodzielny | Prywatny odczyt w zakresie wizyty, który wycofuje się przy `pagehide`/ukryciu/utracie fokusu (`blur`), wyklucza SSR/dehydratację i deduplikuje przywracanie |
| `useMutation` | samodzielny lub proxy | Wywołanie mutujące z inwalidacją i optymistycznymi aktualizacjami |
| `useInfiniteQuery` | samodzielny | Zapytania stronicowane / oparte na kursorze |
| `useQueries` | samodzielny | Równoległe zapytania — wiele naraz, opcjonalne `combine` |
| `useSubscription` | samodzielny | Subskrypcja zdarzeń na żywo zsynchronizowana ze stanem Reacta |
| `useService` | — | Typowane proxy usługi z `.call` / `.useQuery` / `.useMutation` dla każdej metody |
| `createServiceHook` | — | `useService` z częściowo zaaplikowaną nazwą usługi |

Oraz hooki kontekstowe:

| Hook | Przeznaczenie |
| ---- | ------- |
| `useNetronClient` / `useNetronClientSafe` | Dostęp do surowego klienta z kontekstu |
| `useNetronConnection` | Reaktywny stan połączenia |
| `useDefaults` | Odczyt domyślnych ustawień na poziomie providera |
| `useHydration` | Stan hydratacji SSR |

> **Proxy vs. samodzielne.** Proxy `useService` udostępnia
> `.call`, `.useQuery` oraz `.useMutation` dla każdej metody.
> `useInfiniteQuery`, `useQueries` i `useSubscription` to
> **samodzielne hooki** — nie są metodami na obiekcie proxy. Wywołuj
> je bezpośrednio i samodzielnie konstruuj `queryKey` / `queryFn` (lub `event`).

## `useQuery` — główne narzędzie robocze {#usequery--the-workhorse}

Za pośrednictwem typowanego proxy (zalecane — przekaż tablicę argumentów pozycyjnych,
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

Forma samodzielna — samodzielnie przekaż `queryKey` + `queryFn`:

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

`useQuery`, `useQueries`, `useInfiniteQuery` oraz `useSensitiveQuery` rozszerzają
`QueryRead` (`{ lastReadRevision, isReadConfirmed }`):

- `lastReadRevision` zaczyna się od `0` i rośnie monotonicznie raz na każdy zaakceptowany
  odczyt z pamięci podręcznej we wszystkich obserwatorach (nawet gdy ładunki lub znaczniki czasu są takie same).
- `isReadConfirmed` ma wartość `true` tylko wtedy, gdy wyświetlana wartość pochodzi z
  zaakceptowanego odczytu dla bieżącego klucza: pozostaje `true` podczas odświeżania
  w tle aż do pierwszego błędu i jest czyszczone natychmiast przy wycofywaniu ponownych prób
  (`onBackoff`), lokalnych zapisach w pamięci podręcznej (`set`/`update`), `invalidate`, błędach,
  błędach selekcji, `initialData`/`placeholderData`/`keepPreviousData`, zhydratyzowanych
  migawkach SSR lub przy dołączaniu strony do zinwalidowanego zapytania stronicowanego (`infinite query`).
- **Pasywni wyłączeni obserwatorzy (`QueryObserverOptions`):** `useQuery` i
  `useQueries` dopuszczają `{ queryKey, enabled: false }` **bez** `queryFn`, aby
  obserwować współdzielony klucz bez wysyłania żądań RPC (`refetch()` bez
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

Ponowne próby domyślnie wynoszą 3 podejścia i są sztywno ograniczone przez `MAX_RETRIES = 10`.
Ponawianie zatrzymuje się natychmiast przy błędach niepodlegających ponowieniu (`retryable === false`,
w tym `QueryCapacityError`), błędach przerwania/anulowania, błędach uwierzytelniania lub
kodach HTTP niepodlegających ponowieniu (innych niż `ErrorCode.TOO_EARLY` i kody
podlegające ponowieniu). Gdy serwer zwraca okno ponowienia (`retryAfterMs` lub
`details.retryAfter`), `fetchWithRetry` używa `retryDelayFloorMs(err)` z
`@omnitron-dev/netron-protocol`, aby respektować większą z wartości: opóźnienia backoff
lub okna serwerowego, i odrzuca natychmiast, jeśli wymagany czas oczekiwania przekracza
`maxDelay` lub limit timera (`2_147_483_647` ms). Odpytywanie interwałowe współdzieli jeden
`setInterval` na `(cache, delay, queryKey)` między zamontowanymi obserwatorami, pomija
tyknięcia, gdy `fetchStatus === 'fetching'` (w tym zakolejkowane odczyty i oczekiwania na
ponowienie backoff), oraz wstrzymuje działanie w ukrytych kartach, chyba że ustawiono
`refetchIntervalInBackground: true`.

### Klucz pamięci podręcznej {#cache-key}

W formie proxy klucz ma postać `[service, method, ...args]`. Dwa
komponenty wywołujące to samo zapytanie współdzielą dane; jedna inwalidacja
odświeża oba. W formie samodzielnej przekazujesz `queryKey`
bezpośrednio.

### `keepPreviousData` {#keeppreviousdata}

Gdy zmienia się `queryKey` (stronicowanie, filtrowanie, zmiana
wyboru), zachowuje wyświetlanie danych dla poprzedniego klucza podczas ładowania
nowego, zamiast czyścić widok do stanu ładowania.
Przeniesione renderowanie jest oznaczone flagą `isPreviousData: true`:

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
`previousDataRef` wiąże `{ key, data, dataUpdatedAt }` razem, dzięki czemu nieaktualne dane
są natychmiast unieważniane przy błędzie klucza, zmianie klienta lub usunięciu z pamięci podręcznej.
Obsługiwane w `useQuery`, `useInfiniteQuery` oraz per-zapytanie w
`useQueries`. Wyłącz `keepPreviousData` podczas przekraczania granic konta lub uprawnień,
aby migawka poprzedniego podmiotu nie była wyświetlana podczas ładowania
nieautoryzowanego widoku (zobacz [Buforowanie — granice konta i uprawnień](./caching.md#account-and-permission-boundaries)).

## `useSensitiveQuery` — prywatne odczyty w zakresie wizyty {#usesensitivequery}

Użyj `useSensitiveQuery<TData, TError>(options: SensitiveQueryOptions<TData, TError>)`
(eksportowanego z `@omnitron-dev/netron-react` i `@omnitron-dev/netron-react/hooks`,
oraz reeksportowanego jako `useNetronSensitiveQuery` z `@omnitron-dev/prism/netron`)
podczas wyświetlania poświadczeń, kodów odzyskiwania, sald portfeli lub innych wrażliwych
rekordów, które nie mogą pozostawać w pamięci między ukrytymi kartami, nawigacją ani
zmianami dostępu:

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
oraz `isSessionActive?: () => boolean`, `clearOnWindowBlur?: boolean` (domyślnie
`false`) i `visitKey?: string | number`. Automatyczne ponowne próby (`retry: false`),
odpytywanie, `placeholderData`, `initialData`, `keepPreviousData`,
`refetchOnWindowFocus` oraz `refetchOnReconnect` są celowo pominięte:

- **Bariery SSR i widoczności:** Zwraca stan bezczynności (`idle`) podczas SSR, gdy jest wyłączone lub
  gdy karta jest ukryta/utraciła fokus (automatycznie wykluczane z `QueryCache.dehydrate()`).
  Przy zdarzeniach `pagehide`, ukryciu w `visibilitychange` lub `blur` (gdy
  `clearOnWindowBlur: true`, w tym wymuszanie pominiętego zdarzenia blur przez
  `document.hasFocus()`), wycofuje dane synchronicznie przez `flushSync`, usuwa
  swoje prywatne wpisy w pamięci podręcznej i przerywa oczekujące odczyty. Bariera `pagehide`
  utrzymuje się między odmontowaniami obserwatorów i nowymi wizytami aż do nadejścia `pageshow`.
- **Izolacja wizyt i pamięci podręcznej:** Przechowuje wpisy w prywatnych przestrzeniach nazw pamięci podręcznej
  kluczowanych polityką, generacją i `visitKey`, odizolowanych od zwykłych wpisów `useQuery`
  o tym samym publicznym `queryKey`, nigdy nie inicjowanych przy montowaniu z
  odchodzącego czytnika. Publiczne `remove`, `invalidate`, `cancelAll` oraz unieważnienia 401/403
  nadal docierają do każdego aktywnego wrażliwego wariantu pasującego do tego publicznego
  `queryKey`.
- **Deduplikowane przywracanie i `refetch()`:** Powrót przez `pageshow` / widoczność
  / fokus wyzwala jeden współdzielony świeży odczyt na pamięć podręczną, politykę, wizytę i klucz
  niezależnie od `staleTime`. Wywołanie `refetch()` synchronicznie wycofuje bieżący prywatny
  wynik we wszystkich współdzielących obserwatorach i przerywa każdy wcześniejszy odczyt przed
  ponownym pobraniem (nieudane odświeżenie czyści `data` do `undefined`). Przy ostatnim odmontowaniu
  ukończone wyniki wygasają natychmiast, podczas gdy odczyty w toku zachowują jeden
  mikrotask na potrzeby ponownego połączenia w React StrictMode.

## `useMutation` — do zapisów {#usemutation--for-writes}

Za pośrednictwem proxy (`mutationFn` jest dostarczane automatycznie;
argumentem `mutate` jest krotka argumentów metody `TArgs`):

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
      invite.mutate([new FormData(e.currentTarget).get('email') as string]);
    }}>
      <input name="email" />
      <Button disabled={invite.isLoading}>Invite</Button>
    </form>
  );
}
```

Pola `MutationResult`:

| Pole | Przeznaczenie |
| ----- | ------- |
| `mutate(variables)` | Mutacja typu „wyślij i zapomnij” |
| `mutateAsync(variables)` | Zwraca `Promise` z wynikiem |
| `isLoading` | Aktualnie trwa (**nie** `isPending`) |
| `isIdle` / `isSuccess` / `isError` | Flagi statusu |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | Wynik, błąd, ostatnie zmienne |
| `context` | Wartość zwrócona z `onMutate` |
| `reset()` | Resetuje status z powrotem do bezczynności (`idle`) |

Opcje: `mutationFn` (tylko forma samodzielna), `mutationKey`, `onMutate`,
`onSuccess(data, variables, context)`, `onError(error, variables,
context)`, `onSettled(data, error, variables, context)`, `retry`,
`retryDelay` oraz `invalidateQueries: QueryKey[]` (inwalidowane po
sukcesie).

### Optymistyczne aktualizacje {#optimistic-updates}

Dostęp do pamięci podręcznej uzyskuje się przez `client.getQueryCache()` do bezpośrednich
odczytów/zapisów (`get` / `set`), a sam klient udostępnia
metody pomocnicze `*Queries` (`cancelQueries`, `invalidateQueries`):

```tsx
const client = useNetronClient();
const cache  = client.getQueryCache();
const key    = ['users', 'getUser', userId];

const updateProfile = users.updateProfile.useMutation({
  onMutate: async ([newProfile]) => {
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
metodą na proxy usługi). Wykorzystuje natywne zadania protokołu Netron
(`CORE_TASK_SUBSCRIBE`, `CORE_TASK_UNSUBSCRIBE`, przychodzące `CORE_TASK_EMIT`) przy
pierwszym połączeniu i ponownym połączeniu, działa zarówno pod `<NetronProvider>` (pomiń
`backend`), jak i `<MultiBackendProvider>` (przekaż `backend` wskazujący nazwę backendu
WebSocket) oraz dostarcza argumenty serwerowego `emit` w postaci krotki:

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
elementy, ograniczone do 100), `isConnected`, `isSubscribed`, `status`
(`SubscriptionStatus`: `'idle' | 'disconnected' | 'pending' | 'accepted' | 'refused' | 'unconfirmed'`),
`generation` (monotoniczny licznik dla połączenia), `gap` (licznik pominiętych zdarzeń),
`error`, `unsubscribe()`, `resubscribe()`, `clearHistory()`. Opcje:
`event` (wymagana), `backend` (wymagana w `MultiBackendProvider`, zabroniona
w `NetronProvider`), `filter`, `transform`, `buffer` (`{ size,
timeout, strategy }`), `enabled`, `onData`, `onGap(reason: SubscriptionGap)`,
`onError`, `onConnect`, `onDisconnect`.

`isSubscribed` i `onConnect` uruchamiają się **dopiero po odpowiedzi serwera o statusie `accepted`**
(`null`/`undefined` lub `{ success: true }`): zdalna odpowiedź odmowna ustawia
`status: 'refused'`, natomiast błąd transportu, przekroczenie limitu czasu lub nieprawidłowy ładunek ustawia
`'unconfirmed'`. Wywołanie `resubscribe()` ponawia odrzuconą lub niepotwierdzoną
subskrypcję na żądanie, a anulowanie subskrypcji przerywa buforowane aktualizacje hooka.
Przed wstrzymaniem zapasowego odpytywania HTTP wykonaj autorytatywny odczyt dla bieżącego backendu, zdarzenia, zakresu dostępu,
`generation` oraz `gap`.

## `useInfiniteQuery` — stronicowanie {#useinfinitequery--pagination}

Samodzielny hook. Przekaż `queryKey`, funkcję `queryFn` otrzymującą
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
`isSuccess`, `isPreviousData`, `lastReadRevision`, `isReadConfirmed`, `refetch()`. Opcje przyjmują również
`getPreviousPageParam`, `staleTime`, `cacheTime`, `enabled`,
`retry`, `onSuccess(data)` / `onError`, a także `suspense`,
`useErrorBoundary` i `keepPreviousData` (z tą samą semantyką co w
`useQuery`).

> Typy zapytań nieskończonych (`InfiniteQueryOptions`,
> `InfiniteQueryResult`, `InfiniteData`,
> `InfiniteQueryFunctionContext`) są eksportowane z głównego punktu wejścia
> pakietu.

## `useQueries` — równoległe odczyty {#usequeries--parallel-reads}

Samodzielny hook. Każdy wpis to **pełna konfiguracja zapytania** (`queryKey`
+ `queryFn` oraz opcjonalne ustawienia dla danego zapytania) — nie obiekt o strukturze
`{ service, method, args }`. Opcjonalna funkcja `combine` redukuje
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

Z funkcją `combine`:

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
`QueryResult`, w tym `isPreviousData`, `lastReadRevision` oraz
`isReadConfirmed`, z obsługą pasywnych wpisów `{ queryKey, enabled: false }`
bez `queryFn`); wszystkie zapytania uruchamiają się
równolegle. Opcje `suspense`, `useErrorBoundary` oraz `keepPreviousData`
są respektowane **niezależnie dla każdego zapytania**.

## Suspense i granice błędów {#suspense--error-boundaries}

Nie ma **osobnego** hooka `useSuspenseQuery`. Suspense jest **opcją**
w istniejących hookach — ustawienie `suspense: true` sprawia, że hook rzuca
trwające pobieranie, dzięki czemu najbliższa granica `<Suspense>` wyświetla swój
fallback do czasu rozwiązania danych:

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

`useErrorBoundary` przekazuje błąd zapytania wyżej do najbliższej granicy błędów Reacta
zamiast zwracać go w polu `error`. Przyjmuje wartość logiczną lub
predykat `(error) => boolean` umożliwiający selektywną
eskalację:

```tsx
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => (errorStatus(err) ?? err.httpStatus ?? 0) >= 500, // escalate only server errors
});
```

Zarówno `suspense`, jak i `useErrorBoundary` są obsługiwane w `useQuery`,
`useInfiniteQuery` oraz indywidualnie dla każdego zapytania w `useQueries`. (Gdy `suspense`
jest włączone, błędy zapytań eskalują do granicy błędów automatycznie.)

## `useService` — typowane proxy {#useservice--typed-proxy}

Zalecany punkt wejścia. Zwraca proxy, w którym każda metoda
udostępnia `.call`, `.useQuery` oraz `.useMutation`:

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

Typy wynikają bezpośrednio z zaimportowanego interfejsu — bez synchronizacji schematów,
generowania kodu czy rozbieżności struktur. (`useInfiniteQuery`, `useQueries` i
`useSubscription` to samodzielne hooki — zobacz poświęcone im sekcje.)

### Niestandardowy hook usługi {#custom-service-hook}

```tsx
import { createServiceHook } from '@omnitron-dev/netron-react';

export const useUsers = createServiceHook<UserService>('users');

function Component() {
  const users = useUsers();
  const { data } = users.getUser.useQuery([id]);
}
```

`createServiceHook(name, defaultOptions?)` to funkcja `useService` z częściowo zastosowaną
nazwą usługi — przydatna, gdy wiele komponentów korzysta z tej samej
usługi.

## Uwierzytelnianie {#authentication}

`@omnitron-dev/netron-react/auth` dostarcza kontekst uwierzytelniania oraz strażników
tras. Utwórz **jedną** współdzieloną instancję `AuthenticationClient` i przekaż ją zarówno do
`NetronReactClient({ auth: { client: auth } })`, jak i `<AuthProvider client={auth} ...>`,
aby wychodzące wywołania RPC zawierały token sesji, a `NetronReactClient` czyścił
zapisane w pamięci podręcznej zapytania podczas logowania, wylogowania lub przełączania kont (przekazanie `config={...}`
bez współdzielonego `client` izoluje `AuthProvider` od `NetronReactClient`):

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

`useAuth()` zwraca `{ isAuthenticated, isLoading, user, token, error, login,
logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole,
hasAllRoles }`. (`useUser`, `useIsAuthenticated` i
`useAuthRequired` to wygodne selektory.) `AuthProvider` nasłuchuje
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

Gdy aplikacja komunikuje się z kilkoma serwerami Netron — na przykład jednym dla
tożsamości, drugim dla mediów i trzecim dla analityki — użyj
`createMultiBackendClient` (z **netron-browser**) oraz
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

`MultiBackendClientOptions` akceptuje także `defaultBackend` oraz
blok `shared` (limit czasu / nagłówki / uwierzytelnianie stosowane do wszystkich backendów);
`routing` obsługuje `patterns` oraz jawne mapy `services`.

### Hooki świadome backendu {#backend-aware-hooks}

| Hook | Cel |
| ---- | --- |
| `useBackend(name)` | Pobiera typowanego klienta backendu po nazwie |
| `useBackendConnectionState(name)` | Stan połączenia dla konkretnego backendu |
| `useBackendService(backend, service)` | Typowana usługa z konkretnego backendu |
| `useBackendQuery(backend, query)` | Zapytanie do konkretnego backendu |
| `useBackendMutation(backend, mutation)` | Mutacja na konkretnym backendzie |
| `useAllBackendsConnected()` | Wartość `true` wtedy i tylko wtedy, gdy wszystkie backendy są połączone |
| `useAnyBackendConnected()` | Wartość `true` wtedy i tylko wtedy, gdy co najmniej jeden jest połączony |

### Komponenty świadome backendu {#backend-aware-components}

Zobacz [renderowanie świadome połączenia](./multi-backend.md#connection-aware-rendering), aby zapoznać się z działającym przykładem dla pojedynczego nazwanego backendu, grupy wymaganych backendów oraz pary przełączania awaryjnego.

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

**Klient** udostępnia ogólne operacje na pamięci podręcznej; obiekt
`QueryCache` (przez `client.getQueryCache()`) udostępnia odczyty i zapisy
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

| Metoda | Efekt |
| ------ | ----- |
| `invalidateQueries(filters?)` | Oznacza pasujące zapytania jako nieaktualne; subskrybujące komponenty odświeżają dane |
| `removeQueries(filters?)` | Usuwa pasujące zapytania z pamięci podręcznej |
| `cancelQueries(filters?)` | Przerywa trwające pasujące zapytania |
| `prefetchQuery(queryKey, (signal) => ..., { staleTime? })` | Wstępnie wypełnia pamięć podręczną bez renderowania (deduplikuje wobec zapytań w locie; pomija, gdy kolejka odczytów jest pełna) |
| `resetQueryScope()` / `getQueryScopeRevision()` | Czyści pamięć podręczną zapytań i mutacji oraz zwiększa rewizję zakresu, aby `<NetronProvider>` ponownie zamontował obserwatorów bez ponownego nawiązywania połączenia |
| `clear()` | Usuwa wszystko |
| `getQueryCache()` / `getMutationCache()` | Bazowe pamięci podręczne (`getQueryCache().getReadStats()` zwraca zagregowane liczniki dopuszczania odczytów) |
| `getQueryData(queryKey)` / `setQueryData(queryKey, updater)` | Bezpośrednio odczytuje lub funkcyjnie aktualizuje dane w pamięci podręcznej (emitując `'queryUpdated'`) |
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
| `cancelAll(filters?)` | Przerywa pasujące zapytania w trakcie realizacji |
| `subscribe(queryKey, observer, cacheTime?)` | Niskopoziomowa subskrypcja zmian |

Filtry są obiektem `QueryFilters` — `{ queryKey?, exact?,
status?, stale?, fetching?, predicate? }` — **nie** samą tablicą
kluczy. Domyślne jest częściowe dopasowywanie kluczy:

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

`client.dehydrate()` i `client.hydrate(dehydratedState)` działają bezpośrednio bez
dodatkowych flag SSR (`ssr.enabled` nie jest obecnie używane, a `ssr.dehydrateTimeout` nie
zostało jeszcze zaimplementowane). Przekaż `dehydratedState` do `<NetronProvider>`, aby
`useHydration()` udostępniało flagę hydracji komponentom, które muszą uniknąć
niezgodności hydracji przy pierwszym renderowaniu. `<NetronProvider>` zabezpiecza również
hydrację `dehydratedState` przed zmianami zakresu zapytań zachodzącymi między
początkowym renderowaniem a wykonaniem efektu, dzięki czemu nieaktualne dane SSR nie zostaną zastosowane po
resecie uwierzytelniania lub zakresu.

## Zarządzanie stanem {#state-management}

Pakiet `netron-react` **nie** dostarcza uniwersalnej biblioteki stanów.
(Wcześniejszy nieeksportowany moduł atomów `state/` został usunięty — nie istnieje
podścieżka `@omnitron-dev/netron-react/state`.) Do lokalnego stanu interfejsu
używaj wbudowanych mechanizmów Reacta; dla magazynów na poziomie aplikacji wybieraj
funkcje `createPrismStore` / `createPersistedStore` z
`@omnitron-dev/prism/state` (trwałość świadoma wersji). Stan serwera
należy trzymać w pamięci podręcznej zapytań, a nie w
oddzielnym magazynie.

## Narzędzia deweloperskie {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **Przygotowane szkieletowo, jeszcze nierenderujące.** `NetronDevtools` jest obecnie
> komponentem zastępczym, który renderuje `null` (pełna implementacja panelu
> jest w toku). Podścieżka `/devtools` eksportuje również pomocniki logowania
> (`setLogger`, `getLogger`, `setLogLevel`, `log`) oraz typ
> `DevToolsConfig`. Nie polegaj jeszcze na wizualnym panelu narzędzi
> deweloperskich.

## Testowanie {#testing}

`@omnitron-dev/netron-react/test` dostarcza działającego w pamięci dostawcę testowego
oraz pomocniki do mockowania (bez prawdziwego połączenia WebSocket ani `fetch`):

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
klienta) albo `client` utworzony ręcznie za pomocą
`createTestClient` — nie ma właściwości `services`. Mocki są
dopasowywane na podstawie pary `service.method` i odpowiadają **statyczną** wartością
`response` lub rzuconym błędem `error`; `delay` dotyczy pojedynczego mocka, a
`defaultDelay` stanowi wartość domyślną. Nie ma postaci funkcyjnej dla pojedynczych wywołań,
więc mock, którego odpowiedź musi zależeć od argumentów, powinien trafić do
ręcznie zbudowanego klienta zamiast tutaj.

`createMockService<T>(implementations)` to osobne narzędzie, które
przyjmuje **jeden** argument — obiekt implementacji metod,
mogących działać dynamicznie. Zwraca zwykły obiekt zaślepki do wstrzyknięcia
tam, gdzie oczekiwana jest instancja usługi; nie rejestruje
niczego u dostawcy.

Dla hooków funkcja `createWrapper(client?, testConfig?)` zwraca
opakowanie dla `renderHook` oparte na tym samym dostawcy.

Eksportowane są również: `createTestClient`, pomocniki zapytań
`waitForQuery` / `createQueryKey`, pomocniki asercji
`expectLoading` / `expectSuccess` / `expectError` oraz narzędzia czasowe
`advanceTimersAndFlush` / `nextTick`.

## Podścieżki {#subpaths}

Pakiet udostępnia dokładnie następujące punkty wejścia:

| Podścieżka | Zawartość |
| ------- | -------- |
| `@omnitron-dev/netron-react` | Główny punkt wejścia — klient, provider, wszystkie hooki (`useSensitiveQuery`, `SensitiveQueryOptions`), `QueryRead`, `QueryObserverOptions`, `SubscriptionStatus`, `SubscriptionGap`, `SubscriptionObserver`, `SubscriptionReading`, klasy pamięci podręcznej (`QueryCapacityError`, `QueryLimits`), obsługa wielu backendów, hooki kontekstowe |
| `@omnitron-dev/netron-react/hooks` | Same hooki w izolacji (`useQuery`, `useSensitiveQuery`, `useMutation`, …) |
| `@omnitron-dev/netron-react/cache` | `QueryCache`, `MutationCache`, `SubscriptionManager`, `QueryCapacityError`, `QueryLimits`, narzędzia do obsługi kluczy |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`, `useAuth`, strażnicy (`AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`) |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools` (zastępnik) + funkcje pomocnicze do logowania |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`, `createMockService`, narzędzia testowe |

`NetronReactClient`, `MultiBackendProvider`, hooki do obsługi wielu
backendów oraz `useService` znajdują się w **głównym** punkcie wejścia — nie ma
podścieżek `/core`, `/service`, `/multi-backend` ani `/state`.

## Dobre praktyki {#best-practices}

- **Preferuj `useService` zamiast surowego `useQuery`.** Typy wynikają bezpośrednio
  z interfejsu, dzięki czemu refaktoryzacja jest bezpieczna.
- **Jeden klient na backend.** Traktuj klientów jako długowieczne singletony —
  ponowne tworzenie podczas renderowania niszczy pamięć podręczną i połączenie.
- **Unieważniaj za pomocą najszerszego rozsądnego filtra.** Mutacje wpływające
  na wiele widoków powinny wywoływać `invalidateQueries({ queryKey })`
  z najszerszym wspólnym prefiksem.
- **Używaj `select` do wyodrębniania wycinków danych.** Ogranicza to ponowne
  renderowania, gdy zmienia się tylko część `data`.
- **`keepPreviousData`** przy stronicowaniu i filtrowaniu, aby interfejs użytkownika
  nie mrugał pustym stanem pomiędzy zmianami kluczy.
- **Optymistyczne aktualizacje** dla szybkiej reakcji interfejsu; wycofuj zmiany
  w `onError` i unieważniaj pamięć podręczną w `onSettled`.
- **`enabled: false`** dla zapytań warunkowych — lepsze niż wczesny zwrot
  z komponentu (zachowuje pamięć podręczną oraz kolejność hooków).

## Antywzorce {#anti-patterns}

- **Wywoływanie `useQuery` wewnątrz pętli lub instrukcji warunkowych.** Zasady hooków
  Reacta — dla dynamicznego zbioru użyj `useQueries`.
- **Zapisywanie wyników zapytań w stanie komponentu.** Uniemożliwia to współdzielenie
  pamięci podręcznej; zamiast tego odczytuj dane z pamięci podręcznej.
- **Szukanie hooka `useSuspenseQuery`.** Taki hook nie istnieje —
  przekaż `suspense: true` do `useQuery`.
- **Przekazywanie samej tablicy klucza do `invalidateQueries`.** Metoda przyjmuje
  obiekt `QueryFilters`: `{ queryKey: [...] }`.
- **Własna logika ponowień obok ponowień providera.** Podwojone ponowienia
  zwiększają obciążenie podczas awarii.
- **Montowanie `<MultiBackendProvider>` osobno dla każdej trasy.** To stan na poziomie
  całej aplikacji — zamontuj go raz w głównym komponencie.
- **Odpytywanie (polling) zamiast `useSubscription`**, gdy serwer emituje
  dane zdarzenie. Subskrypcje są tańsze i bardziej responsywne.

## Zobacz też {#see-also}

- [netron-browser](./browser.md) — warstwa transportowa
- [Buforowanie](./caching.md) — mechanizmy wewnętrzne pamięci podręcznej + unieważnianie
- [SSR](./ssr.md) — renderowanie po stronie serwera + hydracja
- [Testowanie](./testing.md) — provider testowy + mocki
- [Wiele backendów](./multi-backend.md) — routing między wieloma serwerami
- [Prism](../prism/index.md) — komponenty UI współpracujące z tymi hookami
- [Przegląd frontendu](../overview.md) — obraz wszystkich trzech pakietów
