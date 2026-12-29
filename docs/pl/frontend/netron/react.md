---
sidebar_position: 4
id: "pl/frontend/netron/react"
slug: "/pl/docs/frontend/netron/react"
title: "netron-react — powiązania React"
description: "Produkcyjne powiązania React dla Netron RPC — typowane hooki, obsługa wielu backendów i uwierzytelnianie."
locale: "pl"
canonicalId: "frontend/netron/react"
canonicalSha256: "3cd6cc73797288ad"
---

# netron-react {#netron-react}

`@omnitron-dev/netron-react` to **opcjonalna warstwa React** zbudowana na
bazie [netron-browser](./browser.md). Zapewnia powiązania dla React 18+ / 19:
typowane hooki do zapytań, mutacji, subskrypcji i zapytań
nieskończonych; pamięć podręczną (cache) zapytań i mutacji; obsługę wielu
backendów; system uwierzytelniania ze strażnikami tras (route guards) oraz
szkielet narzędzi deweloperskich (devtools).

> **Instaluj wyłącznie wtedy, gdy Twój frontend korzysta z React.** W przypadku Vue / Svelte
> / Solid / Angular / Lit / czystego JS użyj
> [`netron-browser`](./browser.md) bezpośrednio i opakuj wywołania w
> prymitywy reaktywności swojego frameworka.
>
> **Nie myl z serwerowym Netronem** z pakietu
> `@omnitron-dev/titan/netron` — to część frameworka Titan.
> Ten pakiet komunikuje się z serwerem przez
> `netron-browser`.

W aplikacji opartej na React Server Components utwórz klienta Netron wewnątrz
komponentu klienckiego renderującego dostawcę (provider). Główny punkt wejścia
oraz punkty wejścia dla hooków, uwierzytelniania i testów React zachowują
dyrektywę kliencką w opublikowanym pakiecie. Kod serwerowy może importować
`@omnitron-dev/netron-react/cache` bezpośrednio, a odbiorcy CommonJS
rozwiązują te same eksporty `@omnitron-dev/netron-protocol`
(`TitanError`, `ErrorCode`, `isRetryableError`) co odbiorcy ESM.

Zweryfikowano względem `packages/netron-react/src/` (spójna warstwa
danych we wszystkich trzech hookach zapytań; brak zewnętrznej zależności
do pobierania danych).

```bash
pnpm add @omnitron-dev/netron-react @omnitron-dev/netron-browser
```

`netron-browser` jest zależnością równorzędną (peer dependency) — zainstaluj oba pakiety.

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

Wywołanie `new NetronReactClient(config)` oraz fabryka `createNetronClient(config)`
zwracają tego samego klienta React. Użyj wartości `'websocket'` dla punktu końcowego
z nasłuchiwaniem WebSocket Netron. Domyślna wartość `'auto'`, dostępna wyłącznie w React,
inicjalizuje HTTP na serwerze. W przeglądarce musi ona najpierw zakończyć uzgadnianie
(handshake) WebSocket przed zainicjalizowaniem HTTP. Zobacz
[wybór transportu](./transports.md#react-transport-selection).

> Nazwy pól konfiguracji muszą być dokładne: używaj `cacheTime` (nie `gcTime`),
> a `retry` przyjmuje zwykłą liczbę **lub** obiekt `RetryConfig`
> (`{ attempts, initialDelay?, maxDelay?, backoff?,
> retryCondition? }`) — pole `maxAttempts` nie istnieje. `defaults` jest
> płaskim obiektem, a nie `{ queryOptions: … }`.

## Przegląd hooków {#hooks-at-a-glance}

| Hook | Forma | Przeznaczenie |
| ---- | ----- | ------------- |
| `useQuery` | samodzielny lub proxy | Buforowane pobieranie danych z metody usługi |
| `useSensitiveQuery` | samodzielny | Prywatny odczyt w zakresie wizyty, który wycofuje dane przy `pagehide`/ukryciu/utracie fokusu, pomija SSR/dehydratację i deduplikuje odtwarzanie |
| `useMutation` | samodzielny lub proxy | Wywołanie modyfikujące z unieważnianiem pamięci podręcznej i optymistycznymi aktualizacjami |
| `useInfiniteQuery` | samodzielny | Zapytania stronicowane / oparte na kursorze |
| `useQueries` | samodzielny | Zapytania równoległe — wiele naraz, opcjonalna funkcja `combine` |
| `useSubscription` | samodzielny | Subskrypcja zdarzeń na żywo synchronizowana ze stanem React |
| `useService` | — | Typowane proxy usługi udostępniające `.call` / `.useQuery` / `.useMutation` dla każdej metody |
| `createServiceHook` | — | `useService` z częściową aplikacją (curried) nazwy usługi |

Oraz hooki kontekstowe:

| Hook | Przeznaczenie |
| ---- | ------------- |
| `useNetronClient` / `useNetronClientSafe` | Dostęp do surowego klienta z kontekstu |
| `useNetronConnection` | Reaktywny stan połączenia |
| `useDefaults` | Odczyt domyślnych ustawień z poziomu dostawcy (providera) |
| `useHydration` | Stan hydratacji SSR |

> **Proxy a hook samodzielny.** Proxy `useService` udostępnia
> `.call`, `.useQuery` i `.useMutation` dla każdej metody.
> `useInfiniteQuery`, `useQueries` oraz `useSubscription` to
> **samodzielne hooki** — nie są metodami na obiekcie proxy. Wywołuj
> je bezpośrednio i samodzielnie buduj `queryKey` / `queryFn` (lub `event`).

## `useQuery` — główny hook {#usequery--the-workhorse}

Przez typowane proxy (zalecane — przekaż pozycyjną tablicę
argumentów; opcje pomijają `queryKey`/`queryFn`, ponieważ dostarcza
je proxy):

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

Zwracany obiekt (`QueryResult<T>`):

```typescript
interface QueryResult<TData, TError = NetronError> {
  data:           TData | undefined;
  error:          TError | null;
  status:         'idle' | 'loading' | 'success' | 'error';
  isLoading:      boolean;
  isError:        boolean;
  isSuccess:      boolean;
  isIdle:         boolean;
  isFetching:     boolean;   // true also when refetching cached data
  isRefetching:   boolean;   // fetching while not in the initial load
  isStale:        boolean;
  isPreviousData: boolean;   // true while keepPreviousData carries a prior key over
  dataUpdatedAt:  number;
  errorUpdatedAt: number;
  refetch:        () => Promise<QueryResult<TData, TError>>;
  remove:         () => void; // drop this query from the cache
}
```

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

Domyślna liczba ponowień wynosi 3 próby i ma twardy limit `MAX_RETRIES = 10`.
Ponawianie zatrzymuje się natychmiast przy błędach niepodlegających ponowieniu (`retryable === false`,
w tym `QueryCapacityError`), błędach przerwania/anulowania, błędach uwierzytelniania oraz
statusach HTTP niepodlegających ponowieniu (innych niż `ErrorCode.TOO_EARLY` i kody
podlegające ponowieniu). Gdy serwer zwraca okno ponowienia (`retryAfterMs` lub
`details.retryAfter`), `fetchWithRetry` używa funkcji `retryDelayFloorMs(err)` z
`@omnitron-dev/netron-protocol`, aby uwzględnić większą z wartości: opóźnienia backoff oraz
okna serwera, i odrzuca żądanie natychmiast, jeśli wymagany czas oczekiwania przekracza
`maxDelay` lub limit timera (`2_147_483_647` ms). Odpytywanie interwałowe współdzieli jeden
`setInterval` na krotkę `(cache, delay, queryKey)` między zamontowanymi obserwatorami, pomija
tyknięcia, gdy `fetchStatus === 'fetching'` (w tym zakolejkowane odczyty i okresy oczekiwania
backoff przed ponowieniem), oraz wstrzymuje działanie w ukrytych kartach, chyba że ustawiono
`refetchIntervalInBackground: true`.

### Klucz pamięci podręcznej {#cache-key}

W formie proxy kluczem jest `[service, method, ...args]`. Dwa
komponenty wywołujące to samo zapytanie współdzielą dane; jedno
unieważnienie odświeża oba. W formie samodzielnej przekazujesz
`queryKey` bezpośrednio.

### `keepPreviousData` {#keeppreviousdata}

Gdy zmienia się `queryKey` (stronicowanie, filtrowanie, zmiana
wyboru), możesz dalej wyświetlać dane z poprzedniego klucza podczas
ładowania nowych zamiast czyścić widok do stanu ładowania. Renderowanie
przeniesionych danych jest oznaczane flagą `isPreviousData: true`:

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

`isPreviousData` wraca do wartości `false` po rozwiązaniu nowego klucza.
Opcja jest obsługiwana w `useQuery`, `useInfiniteQuery` oraz per zapytanie w
`useQueries`. Wyłącz `keepPreviousData` przy przekraczaniu granic kont lub
uprawnień, aby migawka poprzedniego podmiotu nie była wyświetlana podczas ładowania
nieautoryzowanego widoku (zobacz
[Pamięć podręczna — granice kont i uprawnień](./caching.md#account-and-permission-boundaries)).

## `useSensitiveQuery` — prywatne odczyty w zakresie wizyty {#usesensitivequery}

Użyj `useSensitiveQuery<TData, TError>(options: SensitiveQueryOptions<TData, TError>)`
(eksportowanego z `@omnitron-dev/netron-react` i `@omnitron-dev/netron-react/hooks`
oraz reeksportowanego jako `useNetronSensitiveQuery` z `@omnitron-dev/prism/netron`)
podczas wyświetlania poświadczeń, kodów odzyskiwania, sald portfeli lub innych
wrażliwych rekordów, które nie mogą pozostawać w pamięci po ukryciu karty,
nawigacji ani zmianie uprawnień dostępu:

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
`false`) i `visitKey?: string | number`. Automatyczne ponowienia (`retry: false`),
odpytywanie, `placeholderData`, `initialData`, `keepPreviousData`,
`refetchOnWindowFocus` oraz `refetchOnReconnect` są celowo pominięte:

- **Bariery SSR i widoczności:** Zwraca stan bezczynności podczas SSR, gdy hook jest
  wyłączony lub gdy karta jest ukryta/poza fokusem (automatycznie wykluczane z
  `QueryCache.dehydrate()`). Przy zdarzeniach `pagehide`, ukrytym `visibilitychange`
  lub `blur` (gdy ustawiono `clearOnWindowBlur: true`, w tym egzekwowanie
  pominiętego zdarzenia blur przez `document.hasFocus()`), synchronicznie wycofuje
  dane za pomocą `flushSync`, usuwa swoje prywatne wpisy w pamięci podręcznej i przerywa
  oczekujące odczyty. Bariera `pagehide` utrzymuje się po odmontowaniu obserwatorów i
  przez nowe wizyty aż do nadejścia zdarzenia `pageshow`.
- **Izolacja wizyty i pamięci podręcznej:** Przechowuje wpisy w prywatnych przestrzeniach
  nazw pamięci podręcznej indeksowanych polityką, generacją i `visitKey`, odizolowanych
  od zwykłych wpisów `useQuery` z tym samym publicznym `queryKey`, nigdy nie inicjowanych
  przy montowaniu z odchodzącego czytnika. Publiczne operacje `remove`, `invalidate`,
  `cancelAll` oraz unieważnienia 401/403 nadal docierają do każdego aktywnego wrażliwego
  wariantu pasującego do tego publicznego `queryKey`.
- **Deduplikowane odtwarzanie i `refetch()`:** Powrót przez `pageshow` / widoczność
  / fokus wyzwala jeden współdzielony świeży odczyt na pamięć podręczną, politykę, wizytę
  i klucz niezależnie od `staleTime`. Wywołanie `refetch()` synchronicznie wycofuje bieżący
  prywatny wynik we wszystkich współdzielących obserwatorach i przerywa każdy wcześniejszy
  odczyt przed ponownym pobraniem (nieudane odświeżenie czyści `data` do `undefined`). Przy
  ostatnim odmontowaniu ukończone wyniki wygasają natychmiast, natomiast odczyty w toku
  zachowują jedno mikrozadanie (microtask) na potrzeby ponownego połączenia w React StrictMode.

## `useMutation` — do zapisów {#usemutation--for-writes}

Przez proxy (funkcja `mutationFn` jest dostarczana automatycznie;
argumentem funkcji `mutate` jest argument metody):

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
| `context` | Wartość zwrócona przez `onMutate` |
| `reset()` | Przywraca status do stanu bezczynności |

Opcje: `mutationFn` (tylko forma samodzielna), `mutationKey`, `onMutate`,
`onSuccess(data, variables, context)`, `onError(error, variables,
context)`, `onSettled(data, error, variables, context)`, `retry`,
`retryDelay` oraz `invalidateQueries: QueryKey[]` (unieważniane po
powodzeniu).

### Optymistyczne aktualizacje {#optimistic-updates}

Dostęp do pamięci podręcznej w celu bezpośredniego odczytu/zapisu (`get` / `set`)
uzyskuje się przez `client.getQueryCache()`, a sam klient udostępnia funkcje
pomocnicze `*Queries` (`cancelQueries`, `invalidateQueries`):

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
metodą na proxy usługi). Subskrybuj nazwane zdarzenie serwera
dostarczane przez WebSocket:

```tsx
import { useSubscription } from '@omnitron-dev/netron-react';

function LiveOrders() {
  const { data, history, isConnected, isSubscribed, error } =
    useSubscription<Order>({
      event:  'orders.updated',
      filter: (o) => o.tier === 'pro',
      onData: (o) => console.log('new order', o.id),
    });

  return (
    <div>
      <Status connected={isConnected} />
      <OrderStream items={history} latest={data} />
    </div>
  );
}
```

`SubscriptionResult`: `data` (najnowszy element), `history` (odebrane
elementy, z limitem 100), `isConnected`, `isSubscribed`, `error`,
`unsubscribe()`, `resubscribe()`, `clearHistory()`. Opcje:
`event` (wymagane), `filter`, `transform`, `buffer` (`{ size,
timeout, strategy }`), `enabled`, `onData`, `onError`, `onConnect`,
`onDisconnect`. Menedżer subskrypcji React ponownie rejestruje zdarzenia po ponownym połączeniu WebSocket.
Pominięte zdarzenia odzyskuj z kursora usługi lub ze świeżej migawki (snapshotu).

## `useInfiniteQuery` — paginacja {#useinfinitequery--pagination}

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
`isSuccess`, `isPreviousData`, `refetch()`. Opcje akceptują także
`getPreviousPageParam`, `staleTime`, `cacheTime`, `enabled`,
`retry`, `onSuccess(data)` / `onError` oraz `suspense`,
`useErrorBoundary` i `keepPreviousData` (taka sama semantyka jak w
`useQuery`).

> Typy dla zapytań nieskończonych (`InfiniteQueryOptions`,
> `InfiniteQueryResult`, `InfiniteData`,
> `InfiniteQueryFunctionContext`) są eksportowane z głównego punktu wejścia
> pakietu.

## `useQueries` — równoległe odczyty {#usequeries--parallel-reads}

Samodzielny hook. Każdy wpis jest **pełną konfiguracją zapytania** (`queryKey`
+ `queryFn` oraz dowolne opcje dla danego zapytania) — nie strukturą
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

Z opcją `combine`:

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
`QueryResult`, łącznie z `isPreviousData`); wszystkie zapytania uruchamiają się
równolegle. Opcje `suspense`, `useErrorBoundary` oraz `keepPreviousData`
są respektowane **dla każdego zapytania osobno**.

## Suspense i granice błędów (Error Boundaries) {#suspense--error-boundaries}

Hook `useSuspenseQuery` **nie istnieje**. Suspense jest **opcją**
w istniejących hookach — `suspense: true` sprawia, że hook rzuca
obietnicę trwającego pobierania, dzięki czemu najbliższa granica `<Suspense>`
wyświetla swój widok zastępczy (fallback) do momentu uzyskania danych:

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
błędów React zamiast zwracać go w polu `error`. Przyjmuje wartość
logiczną albo predykat `(error) => boolean` do selektywnej eskalacji:

```tsx
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => (errorStatus(err) ?? err.httpStatus ?? 0) >= 500, // escalate only server errors
});
```

Zarówno `suspense`, jak i `useErrorBoundary` są obsługiwane w `useQuery`,
`useInfiniteQuery` oraz dla każdego zapytania osobno w `useQueries`. (Gdy
`suspense` jest włączone, błędy zapytania eskalują do granicy błędów
automatycznie.)

## `useService` — typowane proxy {#useservice--typed-proxy}

Zalecany punkt wejścia. Zwraca proxy, w którym każda metoda
udostępnia `.call`, `.useQuery` oraz `.useMutation`:

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

Typy przepływają bezpośrednio z zaimportowanego interfejsu — bez synchronizacji schematu,
bez generowania kodu i bez rozbieżności w strukturze danych. (`useInfiniteQuery`, `useQueries` oraz
`useSubscription` są samodzielnymi hookami — zobacz poświęcone im sekcje.)

### Własny hook usługi {#custom-service-hook}

```tsx
import { createServiceHook } from '@omnitron-dev/netron-react';

export const useUsers = createServiceHook<UserService>('users');

function Component() {
  const users = useUsers();
  const { data } = users.getUser.useQuery([id]);
}
```

`createServiceHook(name, defaultOptions?)` to funkcja `useService` w wersji curried
z nazwą usługi — przydatna, gdy wiele komponentów odwołuje się do tej samej
usługi.

## Uwierzytelnianie {#authentication}

`@omnitron-dev/netron-react/auth` dostarcza kontekst uwierzytelniania oraz strażników
tras (route guards). Skonfiguruj provider za pomocą bloku `config` oraz
handlera `onLogin`, który wykonuje właściwe logowanie (np. uruchamiając
zadanie core-task uwierzytelniania w Netron) i zwraca `AuthResult`:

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
hasAllRoles }`. (`useUser`, `useIsAuthenticated` oraz
`useAuthRequired` to pomocnicze selektory.) `AuthProvider` nasłuchuje
zdarzeń `cross-tab-sync` z `AuthenticationClient` i wyodrębnia `user.roles`
oraz `user.permissions` bezpośrednio z `AuthContext.roles` / `permissions`.

### Strażnicy (guards) {#guards}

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

Gdy aplikacja komunikuje się z kilkoma serwerami Netron — np. jednym do
tożsamości, drugim do mediów i trzecim do analityki — użyj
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

`MultiBackendClientOptions` akceptuje także `defaultBackend` oraz
blok `shared` (limit czasu / nagłówki / uwierzytelnianie stosowane do wszystkich backendów);
`routing` obsługuje `patterns` oraz jawne mapy `services`.

### Hooki świadome backendu {#backend-aware-hooks}

| Hook | Przeznaczenie |
| ---- | ------------- |
| `useBackend(name)` | Pobranie typowanego klienta backendu według nazwy |
| `useBackendConnectionState(name)` | Stan połączenia dla konkretnego backendu |
| `useBackendService(backend, service)` | Typowana usługa z wybranego backendu |
| `useBackendQuery(backend, query)` | Zapytanie kierowane do konkretnego backendu |
| `useBackendMutation(backend, mutation)` | Mutacja kierowana do konkretnego backendu |
| `useAllBackendsConnected()` | Prawda wtedy i tylko wtedy, gdy wszystkie backendy są połączone |
| `useAnyBackendConnected()` | Prawda wtedy i tylko wtedy, gdy przynajmniej jeden backend jest połączony |

### Komponenty świadome backendu {#backend-aware-components}

Zobacz [renderowanie zależne od połączenia](./multi-backend.md#connection-aware-rendering), aby zapoznać się z działającym przykładem dla pojedynczego nazwanego backendu, grupy wymaganych backendów oraz pary failover.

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

## Zarządzanie pamięcią podręczną (cache) {#cache-management}

**Klient** udostępnia wysokopoziomowe operacje na pamięci podręcznej;
`QueryCache` (dostępny przez `client.getQueryCache()`) udostępnia odczyty
i zapisy dla pojedynczych kluczy.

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
| `invalidateQueries(filters?)` | Oznacza pasujące zapytania jako nieaktualne (stale); zasubskrybowane komponenty pobierają dane ponownie |
| `removeQueries(filters?)` | Usuwa pasujące zapytania z cache |
| `cancelQueries(filters?)` | Przerywa trwające pasujące zapytania |
| `prefetchQuery(queryKey, (signal) => ..., { staleTime? })` | Wstępnie wypełnia cache bez renderowania (deduplikuje względem trwających żądań; pomija, gdy kolejka odczytów jest pełna) |
| `resetQueryScope()` / `getQueryScopeRevision()` | Czyści cache zapytań i mutacji oraz inkrementuje rewizję zakresu, dzięki czemu `<NetronProvider>` ponownie montuje obserwatorów bez ponownego łączenia |
| `clear()` | Usuwa wszystko |
| `getQueryCache()` / `getMutationCache()` | Bazowe magazyny cache (`getQueryCache().getReadStats()` zwraca zbiorcze liczniki dopuszczania odczytów) |
| `getQueryState(queryKey)` | Odczytuje pełny stan zapytania |
| `dehydrate()` / `hydrate(state)` | SSR (zobacz poniżej) |

Metody `QueryCache` (do bezpośrednich odczytów i zapisów w `onMutate`):

| Metoda | Działanie |
| ------ | --------- |
| `get(queryKey)` | Odczytuje zbuforowane dane bez subskrybowania |
| `set(queryKey, data, staleTime?)` | Zapisuje dane do cache |
| `invalidate(queryKey)` | Oznacza jeden klucz jako nieaktualny (stale) |
| `remove(queryKey)` | Usuwa jeden klucz |
| `findAll(filters?)` | Zwraca listę pasujących zapytań |
| `cancelAll(filters?)` | Przerywa pasujące trwające zapytania |
| `subscribe(queryKey, observer, cacheTime?)` | Niskopoziomowa subskrypcja zmian |

Filtry przekazuje się jako obiekt `QueryFilters` — `{ queryKey?, exact?,
status?, stale?, fetching?, predicate? }` — a **nie** jako samą tablicę
kluczy. Domyślnie stosowane jest częściowe dopasowywanie klucza:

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

Ustaw `ssr: { enabled: true, dehydrateTimeout? }` w konfiguracji
klienta, aby włączyć tryb SSR. `useHydration()` udostępnia flagę hydracji
komponentom, które muszą uniknąć rozbieżności hydracji (hydration mismatch)
przy pierwszym renderowaniu. `<NetronProvider>` zabezpiecza również hydrację
`dehydratedState` przed zmianami zakresu zapytań zachodzącymi między początkowym
renderowaniem a uruchomieniem efektu, dzięki czemu nieaktualne dane SSR nie zostaną
zastosowane po resecie uwierzytelniania lub zakresu.

## Zarządzanie stanem {#state-management}

Pakiet `netron-react` **nie** zawiera biblioteki stanu ogólnego przeznaczenia.
(Wcześniejszy, nieeksportowany moduł atomów `state/` został usunięty — nie
istnieje podścieżka `@omnitron-dev/netron-react/state`.) Do lokalnego stanu UI
użyj wbudowanych prymitywów Reacta; do magazynów stanu (store) na poziomie
aplikacji wybieraj `createPrismStore` / `createPersistedStore` z pakietu
Prism (`@omnitron-dev/prism/state`, trwałość uwzględniająca wersje). Stan
serwera należy trzymać w cache zapytań, a nie w osobnym magazynie.

## Narzędzia deweloperskie (devtools) {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **Przygotowany szkielet, jeszcze nic nie renderuje.** `NetronDevtools` to obecnie
> placeholder zwracający `null` (pełna implementacja panelu oczekuje na
> realizację). Podścieżka `/devtools` eksportuje również pomocnicze funkcje
> logowania (`setLogger`, `getLogger`, `setLogLevel`, `log`) oraz typ
> `DevToolsConfig`. Nie polegaj jeszcze na wizualnym panelu narzędzi
> deweloperskich.

## Testowanie {#testing}

`@omnitron-dev/netron-react/test` dostarcza działający w pamięci provider
testowy oraz funkcje pomocnicze do mockowania (bez prawdziwego WebSocket / fetch):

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
klienta) albo obiekt `client` utworzony samodzielnie za pomocą
`createTestClient` — nie istnieje prop `services`. Mocki są
dopasowywane po parze `service.method` i odpowiadają **statycznym**
obiektem `response` albo rzucanym wyjątkiem `error`; `delay` dotyczy konkretnego mocka,
a `defaultDelay` stanowi wartość domyślną. Nie istnieje wariant z funkcją uruchamianą
dla pojedynczego wywołania, dlatego mock, którego odpowiedź musi zależeć od
argumentów, należy zaimplementować we własnoręcznie zbudowanym kliencie, a nie tutaj.

`createMockService<T>(implementations)` to osobne narzędzie, które
przyjmuje **jeden** argument — obiekt z implementacjami metod,
które mogą być dynamiczne. Zwraca zwykły obiekt stub do wstrzyknięcia
tam, gdzie oczekiwana jest instancja usługi; nie rejestruje niczego
w providerze.

Dla hooków funkcja `createWrapper(client?, testConfig?)` zwraca
wrapper dla `renderHook` oparty na tym samym providerze.

Eksportowane są również: `createTestClient`, funkcje pomocnicze dla zapytań
`waitForQuery` / `createQueryKey`, funkcje asercji
`expectLoading` / `expectSuccess` / `expectError` oraz narzędzia do obsługi
timerów `advanceTimersAndFlush` / `nextTick`.

## Podścieżki {#subpaths}

Pakiet udostępnia dokładnie następujące punkty wejścia:

| Podścieżka | Zawartość |
| ---------- | --------- |
| `@omnitron-dev/netron-react` | Główny punkt wejścia — klient, provider, wszystkie hooki (`useSensitiveQuery`, `SensitiveQueryOptions`), klasy cache (`QueryCapacityError`, `QueryLimits`), obsługa wielu backendów, hooki kontekstu |
| `@omnitron-dev/netron-react/hooks` | Same hooki (`useQuery`, `useSensitiveQuery`, `useMutation`, …) |
| `@omnitron-dev/netron-react/cache` | `QueryCache`, `MutationCache`, `SubscriptionManager`, `QueryCapacityError`, `QueryLimits`, narzędzia do obsługi kluczy |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`, `useAuth`, strażnicy (`AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`) |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools` (placeholder) + pomocnicze funkcje logowania |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`, `createMockService`, narzędzia testowe |

`NetronReactClient`, `MultiBackendProvider`, hooki do obsługi wielu backendów
oraz `useService` znajdują się w **głównym** punkcie wejścia — nie istnieją
podścieżki `/core`, `/service`, `/multi-backend` ani `/state`.

## Dobre praktyki {#best-practices}

- **Preferuj `useService` zamiast surowego `useQuery`.** Typy przepływają z
  interfejsu, dzięki czemu refaktoryzacja jest bezpieczna.
- **Jeden klient na backend.** Traktuj klientów jako długotrwałe singletony —
  ponowne tworzenie przy renderowaniu niszczy cache i połączenie.
- **Unieważniaj najszerszym sensownym filtrem.** Mutacje wpływające
  na wiele widoków powinny wywoływać `invalidateQueries({ queryKey })`
  na najszerszym wspólnym prefiksie.
- **Używaj `select` do wybierania fragmentów danych.** Ogranicza to ponowne
  renderowania, gdy zmienia się tylko część `data`.
- **`keepPreviousData`** przy stronicowaniu i filtrowaniu, aby interfejs nie
  migotał pustym stanem między kolejnymi kluczami.
- **Optymistyczne aktualizacje** zapewniające szybką reakcję; wycofuj zmiany w
  `onError` i unieważniaj dane w `onSettled`.
- **`enabled: false`** dla zapytań warunkowych — lepsze rozwiązanie niż
  wczesne wyjście z komponentu (zachowuje cache oraz kolejność hooków).

## Antywzorce {#anti-patterns}

- **Wywoływanie `useQuery` w pętlach lub instrukcjach warunkowych.** Zasady hooków
  Reacta — dla dynamicznego zestawu zapytań użyj `useQueries`.
- **Zapisywanie wyników zapytań w stanie komponentu.** Niweczy to współdzielenie
  cache; zamiast tego odczytuj dane z cache.
- **Szukanie hooka `useSuspenseQuery`.** Taki hook nie istnieje —
  przekaż `suspense: true` do `useQuery`.
- **Przekazywanie samej tablicy kluczy do `invalidateQueries`.** Ta metoda wymaga
  obiektu `QueryFilters`: `{ queryKey: [...] }`.
- **Własna logika ponawiania ponad mechanizmem ponawiania providera.** Podwójne ponawianie
  zwiększa obciążenie przy awariach.
- **Montowanie `<MultiBackendProvider>` na każdej trasie.** To stan na poziomie
  aplikacji — zamontuj go raz w korzeniu drzewa komponentów.
- **Odpytywanie (polling) zamiast `useSubscription`**, gdy serwer emituje
  zdarzenie. Subskrypcje są tańsze i bardziej responsywne.

## Zobacz też {#see-also}

- [netron-browser](./browser.md) — warstwa transportowa
- [Buforowanie](./caching.md) — szczegóły działania cache i unieważnianie
- [SSR](./ssr.md) — renderowanie po stronie serwera i hydracja
- [Testowanie](./testing.md) — provider testowy i mocki
- [Obsługa wielu backendów](./multi-backend.md) — routing między wieloma serwerami
- [Prism](../prism/index.md) — komponenty UI współpracujące z tymi hookami
- [Przegląd frontendu](../overview.md) — obraz wszystkich trzech pakietów
