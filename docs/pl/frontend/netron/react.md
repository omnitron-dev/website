---
sidebar_position: 4
id: "pl/frontend/netron/react"
slug: "/pl/docs/frontend/netron/react"
title: "netron-react — wiązania React"
description: "Produkcyjne wiązania React dla Netron RPC — typowane hooki, obsługa wielu backendów i uwierzytelnianie."
locale: "pl"
canonicalId: "frontend/netron/react"
canonicalSha256: "99d164b8eb74e245"
---

# netron-react {#netron-react}

`@omnitron-dev/netron-react` to **opcjonalna warstwa dla Reacta** zbudowana
na bazie [netron-browser](./browser.md). Zapewnia wiązania dla Reacta 18+ / 19:
typowane hooki do zapytań, mutacji, subskrypcji i zapytań nieskończonych
(infinite queries), pamięć podręczną zapytań i mutacji, obsługę wielu backendów,
system uwierzytelniania ze strażnikami tras oraz szkielet narzędzi deweloperskich.

> **Zainstaluj tylko wtedy, gdy Twój frontend korzysta z Reacta.** W przypadku
> Vue / Svelte / Solid / Angulara / Lit / czystego JS — użyj bezpośrednio
> [`netron-browser`](./browser.md) i opakuj wywołania w prymitywy reaktywności
> swojego frameworka.
>
> **Nie myl z serwerową wersją Netron** w `@omnitron-dev/titan/netron` — to
> część frameworka Titan. Ten pakiet komunikuje się z serwerem za pośrednictwem
> `netron-browser`.

W aplikacji korzystającej z React Server Components utwórz klienta Netron
wewnątrz komponentu klienckiego, który renderuje providera. Punkty wejścia
głównego modułu, hooków, uwierzytelniania oraz narzędzi testowych Reacta
zachowują dyrektywę kliencką w opublikowanym pakiecie. Kod po stronie serwera
może bezpośrednio importować `@omnitron-dev/netron-react/cache`.

Zweryfikowano względem `packages/netron-react/src/` (warstwa danych jest
spójna dla wszystkich trzech hooków zapytań; brak zewnętrznych zależności do
pobierania danych).

```bash
pnpm add @omnitron-dev/netron-react @omnitron-dev/netron-browser
```

`netron-browser` jest zależnością równorzędną (peer dependency) — zainstaluj oba pakiety.

## Provider (dostawca kontekstu) {#provider}

```tsx
import { NetronReactClient, NetronProvider } from '@omnitron-dev/netron-react';

const client = new NetronReactClient({
  url:       'https://api.example.com',
  transport: 'http',                 // matches this HTTP RPC endpoint
  timeout:   30_000,
  cache: {
    maxEntries: 1000,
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
zwracają tego samego klienta Reacta. Użyj `'websocket'` dla punktu końcowego
z nasłuchem Netron WebSocket. Domyślna wartość `'auto'` (dostępna tylko dla Reacta)
inicjalizuje HTTP na serwerze. W przeglądarce musi ona zakończyć uzgadnianie
WebSocket przed inicjalizacją HTTP. Zobacz [wybór transportu](./transports.md#react-transport-selection).

> Nazwy pól konfiguracyjnych są ścisłe: jest to `cacheTime` (nie `gcTime`),
> a `retry` przyjmuje zwykłą liczbę **lub** obiekt `RetryConfig`
> (`{ attempts, initialDelay?, maxDelay?, backoff?, retryCondition? }`) — nie ma
> pola `maxAttempts`. Pole `defaults` jest płaskim obiektem, a nie
> `{ queryOptions: … }`.

## Przegląd hooków {#hooks-at-a-glance}

| Hook | Forma | Przeznaczenie |
| ---- | ---- | ------- |
| `useQuery` | samodzielny lub proxy | Pobieranie danych z metody serwisu z buforowaniem |
| `useMutation` | samodzielny lub proxy | Wywołanie mutacji z unieważnianiem cache i aktualizacjami optymistycznymi |
| `useInfiniteQuery` | samodzielny | Zapytania stronicowane / oparte na kursorze |
| `useQueries` | samodzielny | Zapytania równoległe — wiele naraz, opcjonalny `combine` |
| `useSubscription` | samodzielny | Subskrypcja zdarzeń na żywo synchronizowana ze stanem Reacta |
| `useService` | — | Typowane proxy serwisu z metodami `.call` / `.useQuery` / `.useMutation` dla każdej operacji |
| `createServiceHook` | — | `useService` z częściową aplikacją nazwy serwisu |

Oraz hooki kontekstowe:

| Hook | Przeznaczenie |
| ---- | ------- |
| `useNetronClient` / `useNetronClientSafe` | Dostęp do surowego klienta z kontekstu |
| `useNetronConnection` | Reaktywny stan połączenia |
| `useDefaults` | Odczyt domyślnych ustawień na poziomie providera |
| `useHydration` | Stan hydracji SSR |

> **Proxy vs. forma samodzielna.** Proxy `useService` udostępnia
> `.call`, `.useQuery` oraz `.useMutation` dla każdej metody.
> `useInfiniteQuery`, `useQueries` i `useSubscription` to
> **hooki samodzielne** — nie są metodami na proxy. Wywołuj
> je bezpośrednio i samodzielnie buduj `queryKey` / `queryFn` (lub `event`).

## `useQuery` — główny hook do zapytań {#usequery--the-workhorse}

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

Forma samodzielna — podaj `queryKey` + `queryFn` samodzielnie:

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
  refetchOnWindowFocus: true,
  refetchOnReconnect:   true,
  refetchInterval:      60_000,          // number | false
  retry:                3,               // number | boolean | RetryConfig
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

### Klucz pamięci podręcznej {#cache-key}

W formie proxy klucz ma postać `[service, method, ...args]`. Dwa komponenty
wywołujące to samo zapytanie współdzielą dane; jedno unieważnienie odświeża oba.
W formie samodzielnej podajesz `queryKey` bezpośrednio.

### `keepPreviousData` {#keeppreviousdata}

Gdy `queryKey` się zmienia (stronicowanie, filtrowanie, zmiana wyboru),
zachowuj wyświetlanie danych z poprzedniego klucza podczas ładowania nowego,
zamiast przechodzić do pustego stanu ładowania. Przeniesiony render jest
oznaczony flagą `isPreviousData: true`:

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
Obsługiwane w `useQuery`, `useInfiniteQuery` oraz per zapytanie w `useQueries`.
Wyłącz `keepPreviousData` przy przekraczaniu granic konta lub uprawnień, aby
migawka poprzedniego podmiotu nie była wyświetlana podczas ładowania
nieautoryzowanego widoku (zobacz [Buforowanie — granice kont i uprawnień](./caching.md#account-and-permission-boundaries)).

## `useMutation` — operacje zapisu {#usemutation--for-writes}

Przez proxy (`mutationFn` jest dostarczana automatycznie; argumentem `mutate`
jest argument metody):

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

Pola obiektu `MutationResult`:

| Pole | Przeznaczenie |
| ----- | ------- |
| `mutate(variables)` | Mutacja typu fire-and-forget |
| `mutateAsync(variables)` | Zwraca `Promise` z wynikiem |
| `isLoading` | Aktualnie wykonywana (**nie** `isPending`) |
| `isIdle` / `isSuccess` / `isError` | Flagi statusu |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | Wynik, błąd, ostatnie zmienne |
| `context` | Wartość zwrócona z `onMutate` |
| `reset()` | Czyści status z powrotem do stanu bezczynności |

Opcje: `mutationFn` (tylko forma samodzielna), `mutationKey`, `onMutate`,
`onSuccess(data, variables, context)`, `onError(error, variables, context)`,
`onSettled(data, error, variables, context)`, `retry`, `retryDelay` oraz
`invalidateQueries: QueryKey[]` (unieważniane po sukcesie).

### Aktualizacje optymistyczne {#optimistic-updates}

Dostęp do pamięci podręcznej uzyskuje się przez `client.getQueryCache()`
w celu bezpośrednich odczytów/zapisów (`get` / `set`), a sam klient udostępnia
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

`useSubscription` to **samodzielny hook oparty na zdarzeniach** (nie jest
metodą na proxy serwisu). Subskrybuj nazwane zdarzenie serwerowe dostarczane
przez WebSocket:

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

`SubscriptionResult`: `data` (najnowszy element), `history` (odebrane elementy,
z limitem do 100), `isConnected`, `isSubscribed`, `error`, `unsubscribe()`,
`resubscribe()`, `clearHistory()`. Opcje: `event` (wymagane), `filter`,
`transform`, `buffer` (`{ size, timeout, strategy }`), `enabled`, `onData`,
`onError`, `onConnect`, `onDisconnect`. Menedżer subskrypcji Reacta ponownie
rejestruje zdarzenia po ponownym nawiązaniu połączenia WebSocket. Pominięte
zdarzenia należy odzyskać z kursora serwisu lub ze świeżej migawki.

## `useInfiniteQuery` — paginacja {#useinfinitequery--pagination}

Hook samodzielny. Podaj `queryKey`, funkcję `queryFn` otrzymującą typowany
`pageParam`, funkcję `getNextPageParam` oraz `initialPageParam`:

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
`fetchNextPage()` / `fetchPreviousPage()`, `hasNextPage` / `hasPreviousPage`,
`isFetching` / `isFetchingNextPage` / `isFetchingPreviousPage`, `status`,
`isLoading` / `isError` / `isSuccess`, `isPreviousData`, `refetch()`. Opcje
przyjmują również `getPreviousPageParam`, `staleTime`, `cacheTime`, `enabled`,
`retry`, `onSuccess(data)` / `onError`, a także `suspense`, `useErrorBoundary`
i `keepPreviousData` (taka sama semantyka jak w `useQuery`).

> Typy dla zapytań nieskończonych (`InfiniteQueryOptions`,
> `InfiniteQueryResult`, `InfiniteData`, `InfiniteQueryFunctionContext`)
> są eksportowane z głównego punktu wejścia pakietu.

## `useQueries` — równoległe odczyty {#usequeries--parallel-reads}

Hook samodzielny. Każdy wpis to **pełna konfiguracja zapytania** (`queryKey`
+ `queryFn` oraz opcje per zapytanie) — a nie obiekt w kształcie
`{ service, method, args }`. Opcjonalny parametr `combine` redukuje wyniki
do niestandardowej wartości:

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

Z parametrem `combine`:

```tsx
const { users, posts } = useQueries({
  queries: [
    { queryKey: ['users', 'list'], queryFn: () => client.invoke('users', 'list', []) },
    { queryKey: ['posts', 'list'], queryFn: () => client.invoke('posts', 'list', []) },
  ],
  combine: ([u, p]) => ({ users: u.data ?? [], posts: p.data ?? [] }),
});
```

Każdy wpis to `QueryObserverResult<T>` (ten sam kształt co `QueryResult`, w tym
`isPreviousData`); wszystkie zapytania są uruchamiane równolegle. Opcje
`suspense`, `useErrorBoundary` i `keepPreviousData` są respektowane
**per zapytanie**.

## Suspense i granice błędów {#suspense--error-boundaries}

Nie ma hooka `useSuspenseQuery`. Suspense jest **opcją** w istniejących
hookach — `suspense: true` sprawia, że hook rzuca trwające pobieranie, dzięki
czemu najbliższa granica `<Suspense>` wyświetla swój widok zastępczy
(fallback) do czasu rozwiązania danych:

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
błędów Reacta zamiast zwracać go w `error`. Przyjmuje wartość logiczną lub
predykat `(error) => boolean` do selektywnej eskalacji:

```tsx
useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => err.status >= 500,   // escalate only server errors
});
```

Zarówno `suspense`, jak i `useErrorBoundary` są obsługiwane w `useQuery`,
`useInfiniteQuery` oraz per zapytanie w `useQueries`. (Gdy `suspense` jest
włączone, błędy zapytań eskalują do granicy błędów automatycznie.)

## `useService` — typowane proxy {#useservice--typed-proxy}

Zalecany punkt wejścia. Zwraca proxy, w którym każda metoda udostępnia
`.call`, `.useQuery` oraz `.useMutation`:

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

Typy przepływają bezpośrednio z zaimportowanego interfejsu — bez synchronizacji
schematów, bez generowania kodu i bez rozbieżności struktur. (`useInfiniteQuery`,
`useQueries` i `useSubscription` są samodzielne — zobacz poświęcone im sekcje.)

### Własny hook serwisu {#custom-service-hook}

```tsx
import { createServiceHook } from '@omnitron-dev/netron-react';

export const useUsers = createServiceHook<UserService>('users');

function Component() {
  const users = useUsers();
  const { data } = users.getUser.useQuery([id]);
}
```

`createServiceHook(name, defaultOptions?)` to `useService` z częściową
aplikacją nazwy serwisu — przydatne, gdy wiele komponentów korzysta z tego
samego serwisu.

## Uwierzytelnianie {#authentication}

`@omnitron-dev/netron-react/auth` dostarcza kontekst uwierzytelniania i
strażników tras. Skonfiguruj providera za pomocą bloku `config` oraz procedury
obsługi `onLogin`, która wykonuje właściwe logowanie (np. uruchamiając zadanie
bazowe uwierzytelniania Netron) i zwraca `AuthResult`:

```tsx
import { AuthProvider, AuthGuard, GuestGuard, useAuth }
  from '@omnitron-dev/netron-react/auth';

function App() {
  return (
    <NetronProvider client={client}>
      <AuthProvider
        config={{
          refreshEndpoint: 'OmnitronAuth.refreshSession',
          logoutEndpoint:  'OmnitronAuth.signOut',
          storage:         'local',           // 'local' | 'session' | 'memory'
          autoRefresh:     true,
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

`useAuth()` zwraca `{ isAuthenticated, user, login, logout, refresh,
getAuthHeaders, hasRole, hasPermission, hasAnyRole, hasAllRoles }`.
(`useUser`, `useIsAuthenticated` i `useAuthRequired` to wygodne selektory.)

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
obsługi tożsamości, jednym do mediów i jednym do analityki — użyj
`createMultiBackendClient` (z **netron-browser**) + `MultiBackendProvider`:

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

`MultiBackendClientOptions` akceptuje również `defaultBackend` oraz blok
`shared` (limit czasu / nagłówki / uwierzytelnianie stosowane do wszystkich
backendów); `routing` obsługuje `patterns` oraz jawne mapy `services`.

### Hooki świadome backendu {#backend-aware-hooks}

| Hook | Przeznaczenie |
| ---- | ------- |
| `useBackend(name)` | Pobiera typowanego klienta backendu po nazwie |
| `useBackendConnectionState(name)` | Stan połączenia dla konkretnego backendu |
| `useBackendService(backend, service)` | Typowany serwis z konkretnego backendu |
| `useBackendQuery(backend, query)` | Zapytanie do konkretnego backendu |
| `useBackendMutation(backend, mutation)` | Mutacja do konkretnego backendu |
| `useAllBackendsConnected()` | Wartość true wtedy i tylko wtedy, gdy wszystkie backendy są połączone |
| `useAnyBackendConnected()` | Wartość true wtedy i tylko wtedy, gdy co najmniej jeden backend jest połączony |

### Komponenty świadome backendu {#backend-aware-components}

Zobacz przykład działania z pojedynczym nazwanym backendem, grupą wymaganych backendów oraz parą failover w sekcji [renderowania zależnego od połączenia](./multi-backend.md#connection-aware-rendering).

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

## Zarządzanie pamięcią podręczną {#cache-management}

**Klient** udostępnia ogólne operacje na pamięci podręcznej, natomiast
`QueryCache` (dostępny przez `client.getQueryCache()`) udostępnia
odczyty i zapisy dla poszczególnych kluczy.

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
| `invalidateQueries(filters?)` | Oznacza pasujące zapytania jako nieaktualne; subskrybowane komponenty wykonują ponowne pobranie |
| `removeQueries(filters?)` | Usuwa pasujące zapytania z pamięci podręcznej |
| `cancelQueries(filters?)` | Przerywa pasujące zapytania będące w trakcie wykonywania |
| `prefetchQuery(queryKey, fetcher, { staleTime? })` | Wstępnie wypełnia pamięć podręczną bez renderowania (deduplikuje względem zapytań w toku) |
| `clear()` | Czyści całą pamięć podręczną |
| `getQueryCache()` / `getMutationCache()` | Zwraca bazowe pamięci podręczne |
| `getQueryState(queryKey)` | Odczytuje pełny stan zapytania |
| `dehydrate()` / `hydrate(state)` | Obsługa SSR (zobacz poniżej) |

Metody `QueryCache` (do bezpośrednich odczytów i zapisów w `onMutate`):

| Metoda | Efekt |
| ------ | ----- |
| `get(queryKey)` | Odczytuje dane z pamięci podręcznej bez subskrybowania |
| `set(queryKey, data, staleTime?)` | Zapisuje dane do pamięci podręcznej |
| `invalidate(queryKey)` | Oznacza pojedynczy klucz jako nieaktualny |
| `remove(queryKey)` | Usuwa pojedynczy klucz |
| `findAll(filters?)` | Zwraca listę pasujących zapytań |
| `cancelAll(filters?)` | Przerywa pasujące zapytania będące w trakcie wykonywania |
| `subscribe(queryKey, observer, cacheTime?)` | Niskopoziomowa subskrypcja zmian |

Filtry są obiektem `QueryFilters` — `{ queryKey?, exact?,
status?, stale?, fetching?, predicate? }` — a **nie** samą tablicą
kluczy. Domyślnie stosowane jest częściowe dopasowywanie kluczy:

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

Aby włączyć tryb SSR, ustaw `ssr: { enabled: true, dehydrateTimeout? }`
w konfiguracji klienta. Hook `useHydration()` udostępnia flagę hydracji
dla komponentów, które muszą uniknąć niezgodności hydracji przy
pierwszym renderowaniu.

## Zarządzanie stanem {#state-management}

`netron-react` **nie** dostarcza uniwersalnego modułu do obsługi stanu.
(Wcześniejszy nieeksportowany moduł atomów `state/` został usunięty —
podścieżka `@omnitron-dev/netron-react/state` nie istnieje.) Do
lokalnego stanu interfejsu używaj wbudowanych mechanizmów Reacta; w
przypadku magazynów na poziomie aplikacji wybieraj `createPrismStore` /
`createPersistedStore` z `@omnitron-dev/prism/state` w pakiecie Prism
(trwałość z obsługą wersji). Miejsce stanu serwerowego jest w pamięci
podręcznej zapytań, a nie w osobnym magazynie.

## Narzędzia deweloperskie {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **Przygotowane szkieletowo, jeszcze nie renderuje.** `NetronDevtools`
> jest obecnie zaślepką zwracającą `null` (pełna implementacja panelu
> jest w toku). Podścieżka `/devtools` eksportuje również funkcje
> pomocnicze do logowania (`setLogger`, `getLogger`, `setLogLevel`,
> `log`) oraz typ `DevToolsConfig`. Nie polegaj jeszcze na wizualnym
> panelu narzędzi deweloperskich.

## Testowanie {#testing}

`@omnitron-dev/netron-react/test` dostarcza dostawcę testowego
działającego w pamięci oraz funkcje pomocnicze do mockowania (bez
prawdziwego połączenia WebSocket / fetch):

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

`TestNetronProvider` przyjmuje `testConfig` (na podstawie którego
buduje klienta) albo obiekt `client` utworzony ręcznie za pomocą
`createTestClient` — nie ma właściwości `services`. Mocki są
dopasowywane na podstawie pary `service.method` i odpowiadają
**statyczną** wartością `response` albo rzuconym błędem `error`;
`delay` definiuje opóźnienie dla konkretnego mocka, a `defaultDelay`
stanowi wartość domyślną. Nie ma postaci funkcyjnej wywoływanej dla
każdego zapytania, więc mock, którego odpowiedź musi zależeć od
argumentów, powinien trafić do ręcznie zbudowanego klienta, a nie tutaj.

`createMockService<T>(implementations)` to osobne narzędzie, które
przyjmuje **jeden** argument — obiekt z implementacjami metod, które
mogą być dynamiczne. Zwraca zwykły obiekt zaślepki (stub) do
wstrzyknięcia w miejscu oczekiwanym dla instancji usługi; nie
rejestruje niczego u dostawcy.

W przypadku hooków `createWrapper(client?, testConfig?)` zwraca
wrapper dla `renderHook` oparty na tym samym dostawcy.

Eksportowane są również: `createTestClient`, funkcje pomocnicze dla
zapytań `waitForQuery` / `createQueryKey`, funkcje pomocnicze do asercji
`expectLoading` / `expectSuccess` / `expectError` oraz narzędzia do
obsługi timerów `advanceTimersAndFlush` / `nextTick`.

## Podścieżki {#subpaths}

Pakiet udostępnia dokładnie następujące punkty wejścia:

| Podścieżka | Zawartość |
| ---------- | --------- |
| `@omnitron-dev/netron-react` | Punkt główny — klient, dostawca, wszystkie hooki, klasy pamięci podręcznej, obsługa wielu backendów, hooki kontekstu |
| `@omnitron-dev/netron-react/hooks` | Same hooki w izolacji (`useQuery`, `useMutation`, …) |
| `@omnitron-dev/netron-react/cache` | `QueryCache`, `MutationCache`, `SubscriptionManager`, narzędzia do kluczy |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`, `useAuth`, strażnicy (`AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`) |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools` (zaślepka) + funkcje pomocnicze do logowania |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`, `createMockService`, narzędzia testowe |

`NetronReactClient`, `MultiBackendProvider`, hooki dla wielu backendów
oraz `useService` znajdują się w **głównym** punkcie wejścia — nie ma
podścieżek `/core`, `/service`, `/multi-backend` ani `/state`.

## Dobre praktyki {#best-practices}

- **Wybieraj `useService` zamiast surowego `useQuery`.** Typy wynikają
  bezpośrednio z interfejsu, a refaktoryzacje są bezpieczne.
- **Jeden klient na backend.** Traktuj klientów jak długowieczne
  singletony — ponowne tworzenie podczas renderowania niszczy pamięć
  podręczną i połączenie.
- **Unieważniaj za pomocą najszerszego rozsądnego filtra.** Mutacje
  wpływające na wiele widoków powinny wywoływać
  `invalidateQueries({ queryKey })` na najszerszym wspólnym prefiksie.
- **Używaj `select` do wyodrębniania fragmentów danych.** Ogranicza to
  ponowne renderowania, gdy zmienia się tylko część `data`.
- **`keepPreviousData` przy stronicowaniu i filtrowaniu**, aby
  interfejs nie migał pustym stanem pomiędzy zmianami kluczy.
- **Optymistyczne aktualizacje** dla szybkiej reakcji interfejsu;
  wycofuj zmiany w `onError` i unieważniaj pamięć podręczną w
  `onSettled`.
- **`enabled: false`** dla zapytań warunkowych — to lepsze niż wczesny
  powrót z komponentu (zachowuje pamięć podręczną i kolejność wywołań
  hooków).

## Antywzorce {#anti-patterns}

- **Wywoływanie `useQuery` wewnątrz pętli lub instrukcji warunkowych.**
  Zasady hooków Reacta — dla dynamicznego zbioru użyj `useQueries`.
- **Przechowywanie wyników zapytań w stanie komponentu.** Niweczy
  współdzielenie pamięci podręcznej; zamiast tego odczytuj dane z
  pamięci podręcznej.
- **Szukanie hooka `useSuspenseQuery`.** Taki hook nie istnieje —
  przekaż `suspense: true` do `useQuery`.
- **Przekazywanie samej tablicy kluczy do `invalidateQueries`.**
  Funkcja przyjmuje obiekt `QueryFilters`: `{ queryKey: [...] }`.
- **Własna logika ponawiania ponad mechanizmem ponawiania dostawcy.**
  Podwójne ponawianie potęguje obciążenie w przypadku awarii.
- **Montowanie `<MultiBackendProvider>` dla każdej trasy osobno.**
  Jest to stan na poziomie całej aplikacji — zamontuj go raz w korzeniu
  aplikacji.
- **Odpytywanie (polling) zamiast `useSubscription`**, gdy serwer
  emituje dane zdarzenie. Subskrypcje są tańsze i szybciej reagują.

## Zobacz też {#see-also}

- [netron-browser](./browser.md) — warstwa transportowa pod spodem
- [Buforowanie](./caching.md) — mechanizmy wewnętrzne pamięci podręcznej + unieważnianie
- [SSR](./ssr.md) — renderowanie po stronie serwera + hydracja
- [Testowanie](./testing.md) — dostawca testowy + mocki
- [Wiele backendów](./multi-backend.md) — routing między wieloma serwerami
- [Prism](../prism/index.md) — komponenty UI współpracujące z tymi hookami
- [Przegląd frontendu](../overview.md) — obraz wszystkich trzech pakietów
