---
sidebar_position: 4
id: "pl/frontend/netron/react"
slug: "/pl/docs/frontend/netron/react"
title: "Integracja netron-react"
description: "Produkcyjne powiązania React dla Netron RPC — typowane hooki, obsługa wielu backendów i uwierzytelnianie."
locale: "pl"
canonicalId: "frontend/netron/react"
canonicalSha256: "03f0acc9acf86184"
---

# Integracja netron-react {#netron-react}

`@omnitron-dev/netron-react` to **opcjonalna warstwa dla Reacta** zbudowana na
bazie [netron-browser](./browser.md). Zapewnia powiązania dla Reacta 18+ / 19:
typowane hooki do zapytań, mutacji, subskrypcji i zapytań nieskończonych; pamięć
podręczną zapytań i mutacji; obsługę wielu backendów; system uwierzytelniania ze
strażnikami tras oraz szkielet narzędzi deweloperskich.

> **Zainstaluj ten pakiet tylko wtedy, gdy Twój frontend korzysta z Reacta.** W przypadku Vue / Svelte
> / Solid / Angular / Lit / czystego JS — użyj bezpośrednio
> [`netron-browser`](./browser.md) i opakuj wywołania w
> prymitywy reaktywności swojego frameworka.
>
> **Nie myl z serwerową wersją Netron** dostępną w
> `@omnitron-dev/titan/netron` — to część frameworka Titan.
> Ten pakiet komunikuje się z serwerem za pośrednictwem
> `netron-browser`.

W aplikacji korzystającej z React Server Components utwórz klienta Netron wewnątrz
komponentu klienckiego renderującego dostawcę (`Provider`). Główny punkt wejścia, hooki,
moduł uwierzytelniania oraz wejścia testowe Reacta zachowują dyrektywę klienta w opublikowanym pakiecie.
Kod po stronie serwera może bezpośrednio importować `@omnitron-dev/netron-react/cache`, a
konsumenci CommonJS uzyskują dostęp do tych samych eksportów `@omnitron-dev/netron-protocol`
(`TitanError`, `ErrorCode`, `isRetryableError`), co konsumenci ESM.

Zweryfikowano względem `packages/netron-react/src/` (warstwa danych o
pełnej zgodności we wszystkich trzech hookach zapytań; brak zewnętrznych zależności
do pobierania danych).

```bash
pnpm add @omnitron-dev/netron-react @omnitron-dev/netron-browser
```

`netron-browser` jest zależnością równorzędną (`peer dependency`) — zainstaluj oba pakiety.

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

`new NetronReactClient(config)` oraz fabryka `createNetronClient(config)`
zwracają tego samego klienta Reacta. Użyj `'websocket'` dla punktu końcowego z
nasłuchem Netron WebSocket. Domyślna wartość `'auto'`, dostępna wyłącznie w Reactcie,
inicjalizuje HTTP na serwerze. W przeglądarce musi najpierw ukończyć uzgadnianie
WebSocket przed inicjalizacją HTTP. Zobacz [wybór transportu](./transports.md#react-transport-selection).

> Nazwy pól konfiguracji są ścisłe: używa się `cacheTime` (a nie `gcTime`),
> a `retry` przyjmuje zwykłą liczbę **lub** obiekt `RetryConfig`
> (`{ attempts, initialDelay?, maxDelay?, backoff?,
> retryCondition? }`) — nie ma pola `maxAttempts`. `defaults` to
> płaski obiekt, a nie `{ queryOptions: … }`.

## Przegląd hooków {#hooks-at-a-glance}

| Hook | Forma | Przeznaczenie |
| ---- | ----- | ------------- |
| `useQuery` | samodzielny lub proxy | Pobieranie danych z metody usługi z pamięcią podręczną |
| `useMutation` | samodzielny lub proxy | Wywołanie mutujące z unieważnianiem cache i optymistycznymi aktualizacjami |
| `useInfiniteQuery` | samodzielny | Zapytania stronicowane / oparte na kursorach |
| `useQueries` | samodzielny | Zapytania równoległe — wiele naraz, opcjonalne `combine` |
| `useSubscription` | samodzielny | Subskrypcja zdarzeń na żywo zsynchronizowana ze stanem Reacta |
| `useService` | — | Typowane proxy usługi z `.call` / `.useQuery` / `.useMutation` dla każdej metody |
| `createServiceHook` | — | `useService` z częściowo zastosowaną nazwą usługi (currying) |

Oraz hooki kontekstowe:

| Hook | Przeznaczenie |
| ---- | ------------- |
| `useNetronClient` / `useNetronClientSafe` | Dostęp do surowego klienta z kontekstu |
| `useNetronConnection` | Reaktywny stan połączenia |
| `useDefaults` | Odczyt ustawień domyślnych na poziomie dostawcy |
| `useHydration` | Stan hydracji SSR |

> **Proxy a hooki samodzielne.** Proxy `useService` udostępnia
> `.call`, `.useQuery` oraz `.useMutation` dla każdej metody.
> `useInfiniteQuery`, `useQueries` i `useSubscription` to
> **samodzielne hooki** — nie są metodami na proxy. Wywołuj
> je bezpośrednio i samodzielnie konstruuj `queryKey` / `queryFn` (lub `event`).

## `useQuery` — podstawa pracy {#usequery--the-workhorse}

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

Forma samodzielna — podaj samodzielnie `queryKey` + `queryFn`:

```tsx
import { useQuery, useNetronClient } from '@omnitron-dev/netron-react';

const client = useNetronClient();
const { data } = useQuery<User>({
  queryKey: ['users', 'getUser', userId],
  queryFn: ({ signal }) => client.invoke('users', 'getUser', [userId], { signal }),
});
```

Co otrzymujesz z powrotem (`QueryResult<T>`):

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

Ponawianie domyślnie wykonuje do 3 prób i ma sztywny limit `MAX_RETRIES = 10`.
Ponawianie zatrzymuje się natychmiast przy błędach niepodlegających ponowieniu (`retryable === false`,
w tym `QueryCapacityError`), błędach przerwania/anulowania, błędach uwierzytelniania lub
nieponawialnych statusach HTTP (innych niż `ErrorCode.TOO_EARLY` i kody ponawialne).
Gdy serwer zwraca okno ponowienia (`retryAfterMs` lub `details.retryAfter`),
opóźnienie ponowienia uwzględnia większą z wartości: opóźnienia backoff
oraz okna serwera, i natychmiast odrzuca żądanie, jeśli wymagany czas oczekiwania przekracza
`maxDelay` lub limit timera (`2_147_483_647` ms). Cykliczne odpytywanie (polling) pomija klucze,
które są już w trakcie pobierania, i wstrzymuje się w ukrytych kartach, chyba że
ustawiono `refetchIntervalInBackground: true`.

### Klucz pamięci podręcznej {#cache-key}

W formie proxy kluczem jest `[service, method, ...args]`. Dwa
komponenty wywołujące to samo zapytanie współdzielą dane; jedno unieważnienie
odświeża oba. W formie samodzielnej podajesz `queryKey`
bezpośrednio.

### `keepPreviousData` {#keeppreviousdata}

Gdy `queryKey` ulega zmianie (stronicowanie, filtrowanie, zmiana
wyboru), zachowaj wyświetlanie danych poprzedniego klucza podczas ładowania
nowego zamiast czyszczenia widoku do stanu ładowania. Przeniesione
renderowanie jest oznaczone flagą `isPreviousData: true`:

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

`isPreviousData` wraca do `false`, gdy nowy klucz zostanie rozwiązany.
Funkcja jest obsługiwana w `useQuery`, `useInfiniteQuery` oraz na poziomie pojedynczego zapytania w
`useQueries`. Wyłącz `keepPreviousData` przy przekraczaniu granic konta lub uprawnień,
aby migawka poprzedniego podmiotu nie była wyświetlana podczas ładowania
nieautoryzowanego widoku (zobacz [Pamięć podręczna — granice kont i uprawnień](./caching.md#account-and-permission-boundaries)).

## `useMutation` — do operacji zapisu {#usemutation--for-writes}

Przez proxy (`mutationFn` jest dostarczane automatycznie;
argumentem `mutate` jest argument metody):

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
| `mutate(variables)` | Mutacja typu „wyślij i zapomnij” |
| `mutateAsync(variables)` | Zwraca `Promise` z wynikiem |
| `isLoading` | Aktualnie trwa wykonywanie (**nie** `isPending`) |
| `isIdle` / `isSuccess` / `isError` | Flagi statusu |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | Wynik, błąd, ostatnie zmienne |
| `context` | Wartość zwrócona z `onMutate` |
| `reset()` | Resetuje status z powrotem do bezczynności (`idle`) |

Opcje: `mutationFn` (tylko w formie samodzielnej), `mutationKey`, `onMutate`,
`onSuccess(data, variables, context)`, `onError(error, variables,
context)`, `onSettled(data, error, variables, context)`, `retry`,
`retryDelay` oraz `invalidateQueries: QueryKey[]` (unieważniane po
zakończeniu sukcesem).

### Optymistyczne aktualizacje {#optimistic-updates}

Dostęp do pamięci podręcznej uzyskuje się przez `client.getQueryCache()` w celu bezpośrednich
odczytów/zapisów (`get` / `set`), a sam klient udostępnia funkcje pomocnicze
`*Queries` (`cancelQueries`, `invalidateQueries`):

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

`SubscriptionResult`: `data` (najnowszy element), `history` (otrzymane
elementy, z limitem do 100), `isConnected`, `isSubscribed`, `error`,
`unsubscribe()`, `resubscribe()`, `clearHistory()`. Opcje:
`event` (wymagane), `filter`, `transform`, `buffer` (`{ size,
timeout, strategy }`), `enabled`, `onData`, `onError`, `onConnect`,
`onDisconnect`. Menedżer subskrypcji Reacta ponownie rejestruje zdarzenia po ponownym nawiązaniu połączenia WebSocket.
Odzyskuj pominięte zdarzenia za pomocą kursora usługi lub świeżej migawki.

## `useInfiniteQuery` — stronicowanie {#useinfinitequery--pagination}

Samodzielny hook. Podaj `queryKey`, funkcję `queryFn` otrzymującą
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
`isSuccess`, `isPreviousData`, `refetch()`. Opcje przyjmują również
`getPreviousPageParam`, `staleTime`, `cacheTime`, `enabled`,
`retry`, `onSuccess(data)` / `onError`, a także `suspense`,
`useErrorBoundary` i `keepPreviousData` (taka sama semantyka jak w
`useQuery`).

> Typy zapytań nieskończonych (`InfiniteQueryOptions`,
> `InfiniteQueryResult`, `InfiniteData`,
> `InfiniteQueryFunctionContext`) są eksportowane z głównego punktu wejścia
> pakietu.

## `useQueries` — odczyty równoległe {#usequeries--parallel-reads}

Samodzielny hook. Każdy wpis to **pełna konfiguracja zapytania** (`queryKey`
+ `queryFn` oraz dowolne opcje specyficzne dla danego zapytania) — nie kształt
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

Każdy wpis to `QueryObserverResult<T>` (ten sam kształt co
`QueryResult`, wliczając `isPreviousData`); wszystkie zapytania uruchamiają się
równolegle. Opcje `suspense`, `useErrorBoundary` i `keepPreviousData`
są respektowane **dla każdego zapytania osobno**.

## Suspense i granice błędów (error boundaries) {#suspense--error-boundaries}

Nie ma hooka `useSuspenseQuery`. Suspense jest **opcją**
w istniejących hookach — `suspense: true` sprawia, że hook rzuca trwającą
obietnicę pobierania, dzięki czemu najbliższa granica `<Suspense>` wyświetla swój
fallback do momentu rozwiązania danych:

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

`useErrorBoundary` przekazuje błąd zapytania ponownie do najbliższej granicy błędów
Reacta zamiast zwracać go w polu `error`. Przyjmuje wartość
logiczną lub predykat `(error) => boolean` w celu selektywnej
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
`useInfiniteQuery` oraz na poziomie pojedynczego zapytania w `useQueries`. (Gdy `suspense`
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

Typy płyną bezpośrednio z zaimportowanego interfejsu — bez synchronizacji schematu,
bez generowania kodu i bez rozbieżności struktur. (`useInfiniteQuery`, `useQueries` i
`useSubscription` są hookami samodzielnymi — zobacz poświęcone im sekcje.)

### Niestandardowy hook usługi {#custom-service-hook}

```tsx
import { createServiceHook } from '@omnitron-dev/netron-react';

export const useUsers = createServiceHook<UserService>('users');

function Component() {
  const users = useUsers();
  const { data } = users.getUser.useQuery([id]);
}
```

`createServiceHook(name, defaultOptions?)` to `useService` z częściowo
zastosowaną nazwą usługi — przydatne, gdy wiele komponentów korzysta z tej samej
usługi.

## Uwierzytelnianie {#authentication}

`@omnitron-dev/netron-react/auth` dostarcza kontekst uwierzytelniania oraz strażników
tras. Skonfiguruj dostawcę blokiem `config` i funkcją obsługi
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
hasAllRoles }`. (`useUser`, `useIsAuthenticated` i
`useAuthRequired` to wygodne selektory.) `AuthProvider` nasłuchuje
zdarzeń `cross-tab-sync` z `AuthenticationClient` i wyodrębnia `user.roles`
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

Gdy aplikacja komunikuje się z kilkoma serwerami Netron — np. jednym do
tożsamości, drugim do mediów, a trzecim do analityki — użyj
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

`MultiBackendClientOptions` przyjmuje również `defaultBackend` oraz blok
`shared` (limit czasu / nagłówki / uwierzytelnianie stosowane do wszystkich backendów);
`routing` obsługuje `patterns` oraz jawne mapy `services`.

### Hooki świadome backendu {#backend-aware-hooks}

| Hook | Przeznaczenie |
| ---- | ------------- |
| `useBackend(name)` | Pobranie typowanego klienta backendu według nazwy |
| `useBackendConnectionState(name)` | Stan połączenia dla konkretnego backendu |
| `useBackendService(backend, service)` | Typowana usługa z konkretnego backendu |
| `useBackendQuery(backend, query)` | Zapytanie kierowane do konkretnego backendu |
| `useBackendMutation(backend, mutation)` | Mutacja kierowana do konkretnego backendu |
| `useAllBackendsConnected()` | Wartość `true` wtedy i tylko wtedy, gdy wszystkie backendy są połączone |
| `useAnyBackendConnected()` | Wartość `true` wtedy i tylko wtedy, gdy co najmniej jeden jest połączony |

### Komponenty świadome backendu {#backend-aware-components}

Zobacz [renderowanie świadome połączenia](./multi-backend.md#connection-aware-rendering), aby zapoznać się z działającym przykładem dla pojedynczego nazwanego backendu, grupy wymaganych backendów oraz pary awaryjnej (failover).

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
`QueryCache` (przez `client.getQueryCache()`) udostępnia odczyty/zapisy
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
| `invalidateQueries(filters?)` | Oznacza pasujące zapytania jako nieaktualne; subskrybowane komponenty pobierają dane ponownie |
| `removeQueries(filters?)` | Usuwa pasujące zapytania z pamięci podręcznej |
| `cancelQueries(filters?)` | Przerywa pasujące zapytania w trakcie realizacji |
| `prefetchQuery(queryKey, (signal) => ..., { staleTime? })` | Wstępnie wypełnia pamięć podręczną bez renderowania (deduplikuje względem zapytań w trakcie realizacji; pomija, gdy kolejka odczytów jest pełna) |
| `resetQueryScope()` / `getQueryScopeRevision()` | Czyści pamięć podręczną zapytań i mutacji oraz zwiększa rewizję zakresu, aby `<NetronProvider>` ponownie zamontował obserwatorów bez ponownego łączenia |
| `clear()` | Usuwa wszystko |
| `getQueryCache()` / `getMutationCache()` | Bazowe pamięci podręczne (`getQueryCache().getReadStats()` zwraca zagregowane liczniki dopuszczania odczytów) |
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

Filtry to obiekt `QueryFilters` — `{ queryKey?, exact?,
status?, stale?, fetching?, predicate? }` — a **nie** sama tablica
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
komponentom, które muszą uniknąć niezgodności hydracji przy pierwszym
renderowaniu. `<NetronProvider>` zabezpiecza również hydrację `dehydratedState` przed
zmianami zakresu zapytań zachodzącymi między początkowym renderowaniem a wykonaniem efektu, dzięki czemu
nieaktualne dane SSR nie są stosowane po resecie uwierzytelniania lub zakresu.

## Zarządzanie stanem {#state-management}

`netron-react` **nie** dostarcza uniwersalnego rozwiązania do obsługi stanu.
(Wcześniejszy nieeksportowany moduł atomów `state/` został usunięty —
podścieżka `@omnitron-dev/netron-react/state` nie istnieje.) Do lokalnego stanu UI
używaj wbudowanych prymitywów Reacta; w przypadku magazynów na poziomie aplikacji preferuj
`createPrismStore` / `createPersistedStore` z
`@omnitron-dev/prism/state` (trwałość świadoma wersji). Stan serwera
powinien znajdować się w pamięci podręcznej zapytań, a nie w
oddzielnym magazynie.

## Narzędzia deweloperskie {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **Przygotowane, jeszcze nie renderuje.** `NetronDevtools` jest obecnie
> elementem zastępczym, który renderuje `null` (pełna implementacja panelu
> oczekuje na realizację). Podścieżka `/devtools` eksportuje również pomocnicze
> funkcje logowania (`setLogger`, `getLogger`, `setLogLevel`, `log`) oraz
> typ `DevToolsConfig`. Nie polegaj jeszcze na wizualnym panelu narzędzi
> deweloperskich.

## Testowanie {#testing}

`@omnitron-dev/netron-react/test` dostarcza działającego w pamięci
dostawcę testowego oraz pomocniki makiet (bez prawdziwego połączenia WebSocket / fetch):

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
klienta) lub obiekt `client` zbudowany samodzielnie za pomocą
`createTestClient` — nie ma właściwości `services`. Makiety są
dopasowywane po parze `service.method` i odpowiadają **statyczną**
wartością `response` albo rzuconym błędem `error`; `delay` dotyczy konkretnej makiety,
a `defaultDelay` jest wartością zapasową. Nie ma wariantu z funkcją wywoływaną per żądanie,
więc makietę, której odpowiedź musi zależeć od argumentów, należy umieścić we
własnoręcznie zbudowanym kliencie zamiast tutaj.

`createMockService<T>(implementations)` to osobne narzędzie, które
przyjmuje **jeden** argument — obiekt implementacji metod,
które mogą być dynamiczne. Zwraca zwykły obiekt zaślepki do wstrzyknięcia
tam, gdzie oczekiwana jest instancja usługi; nie rejestruje
niczego u dostawcy.

Dla hooków `createWrapper(client?, testConfig?)` zwraca
opakowanie `renderHook` wokół tego samego dostawcy.

Eksportowane są również: `createTestClient`, pomocniki zapytań
`waitForQuery` / `createQueryKey`, pomocniki asercji
`expectLoading` / `expectSuccess` / `expectError` oraz narzędzia
czasowe `advanceTimersAndFlush` / `nextTick`.

## Podścieżki {#subpaths}

Pakiet udostępnia dokładnie następujące punkty wejścia:

| Podścieżka | Zawartość |
| ---------- | --------- |
| `@omnitron-dev/netron-react` | Główny punkt — klient, dostawca, wszystkie hooki, klasy pamięci podręcznej (`QueryCapacityError`, `QueryLimits`), obsługa wielu backendów, hooki kontekstowe |
| `@omnitron-dev/netron-react/hooks` | Same hooki w izolacji (`useQuery`, `useMutation`, …) |
| `@omnitron-dev/netron-react/cache` | `QueryCache`, `MutationCache`, `SubscriptionManager`, `QueryCapacityError`, `QueryLimits`, narzędzia do kluczy |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`, `useAuth`, strażnicy (`AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`) |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools` (element zastępczy) + pomocniki logowania |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`, `createMockService`, narzędzia testowe |

`NetronReactClient`, `MultiBackendProvider`, hooki dla wielu backendów
oraz `useService` znajdują się w **głównym** punkcie wejścia — nie ma
podścieżki `/core`, `/service`, `/multi-backend` ani `/state`.

## Dobre praktyki {#best-practices}

- **Preferuj `useService` zamiast surowego `useQuery`.** Typy wynikają z
  interfejsu; refaktoryzacje są bezpieczne.
- **Jeden klient na backend.** Traktuj je jako długowieczne singletony —
  ponowne tworzenie przy renderowaniu niszczy pamięć podręczną i połączenie.
- **Unieważniaj możliwie najszerszym sensownym filtrem.** Mutacje, które
  wpływają na wiele widoków, powinny wywoływać `invalidateQueries({ queryKey })`
  z najszerszym wspólnym prefiksem.
- **Używaj `select` do wyodrębniania wycinków.** Ogranicza ponowne renderowania, gdy
  zmienia się tylko część `data`.
- **`keepPreviousData`** przy stronicowaniu/filtrowaniu, aby UI nie
  migało pustką między kluczami.
- **Optymistyczne aktualizacje** dla szybkiej informacji zwrotnej; wycofuj w
  `onError`; unieważniaj w `onSettled`.
- **`enabled: false`** dla zapytań warunkowych — lepsze niż
  wczesny `return` z komponentu (zachowuje pamięć podręczną i kolejność hooków).

## Antywzorce {#anti-patterns}

- **Wywoływanie `useQuery` wewnątrz pętli lub instrukcji warunkowych.** Zasady
  hooków Reacta — użyj `useQueries` dla dynamicznego zestawu.
- **Przechowywanie wyników zapytań w stanie komponentu.** Niweczy współdzielenie
  pamięci podręcznej; zamiast tego odczytuj z pamięci podręcznej.
- **Sięganie po hook `useSuspenseQuery`.** Nie istnieje —
  przekaż `suspense: true` do `useQuery`.
- **Przekazywanie samej tablicy kluczy do `invalidateQueries`.** Metoda przyjmuje
  obiekt `QueryFilters`: `{ queryKey: [...] }`.
- **Własne ponawianie na warstwie ponawiania dostawcy.** Podwojone ponowienia
  zwiększają obciążenie przy awariach.
- **Montowanie `<MultiBackendProvider>` na każdą trasę.** To stan na poziomie
  aplikacji — montuj go raz w korzeniu.
- **Odpytywanie (polling) zamiast `useSubscription`**, gdy serwer emituje
  zdarzenie. Subskrypcje są tańsze i bardziej responsywne.

## Zobacz także {#see-also}

- [netron-browser](./browser.md) — bazowa warstwa transportowa
- [Buforowanie](./caching.md) — szczegóły pamięci podręcznej i unieważnianie
- [SSR](./ssr.md) — renderowanie po stronie serwera i hydracja
- [Testowanie](./testing.md) — dostawca testowy i makiety
- [Wiele backendów](./multi-backend.md) — routing między wieloma serwerami
- [Prism](../prism/index.md) — komponenty UI współpracujące z tymi hookami
- [Przegląd frontendu](../overview.md) — obraz wszystkich trzech pakietów
