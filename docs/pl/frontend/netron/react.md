---
sidebar_position: 4
id: "pl/frontend/netron/react"
slug: "/pl/docs/frontend/netron/react"
title: "netron-react — wiązania React"
description: "Produkcyjne wiązania React dla Netron RPC — typowane hooki, obsługa wielu backendów i uwierzytelnianie."
locale: "pl"
canonicalId: "frontend/netron/react"
canonicalSha256: "22a15d53de67f7b4"
---

# netron-react — wiązania React {#netron-react}

`@omnitron-dev/netron-react` to **opcjonalna warstwa React** zbudowana na
bazie pakietu [netron-browser](./browser.md). Udostępnia wiązania dla
React 18+ / 19: typowane hooki do zapytań, mutacji, subskrypcji oraz
zapytań stronicowanych (infinite queries), pamięć podręczną zapytań i
mutacji, obsługę wielu backendów, system uwierzytelniania ze strażnikami
tras (route guards) oraz szkielet narzędzi deweloperskich (devtools).

> **Zainstaluj ten pakiet tylko wtedy, gdy frontend korzysta z React.** W
> przypadku Vue / Svelte / Solid / Angular / Lit / czystego JS użyj
> bezpośrednio [`netron-browser`](./browser.md) i opakuj wywołania w
> prymitywy reaktywności swojego frameworka.
>
> **Nie myl z serwerową częścią Netron** w pakiecie
> `@omnitron-dev/titan/netron` — to element frameworka Titan.
> Ten pakiet komunikuje się z serwerem przez `netron-browser`.

W aplikacji wykorzystującej React Server Components twórz klienta Netron
wewnątrz komponentu klienckiego, który renderuje providera. Główne wejście
pakietu oraz moduły hooków, uwierzytelniania i testów React zachowują
dyrektywę klienta w opublikowanej paczce. Kod po stronie serwera może
bezpośrednio importować `@omnitron-dev/netron-react/cache`.

Zweryfikowano względem katalogu `packages/netron-react/src/` (warstwa danych
jest spójna we wszystkich trzech hookach zapytań; brak zewnętrznych
zależności do pobierania danych).

```bash
pnpm add @omnitron-dev/netron-react @omnitron-dev/netron-browser
```

`netron-browser` jest zależnością równorzędną (peer dependency) — zainstaluj oba pakiety.

## Provider {#provider}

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

Wywołanie `new NetronReactClient(config)` oraz fabryka
`createNetronClient(config)` zwracają tego samego klienta React. Dla punktu
końcowego z nasłuchiwaniem WebSocket w Netron użyj opcji `'websocket'`.
Domyślna wartość `'auto'` (dostępna wyłącznie w React) inicjalizuje HTTP po
stronie serwera. W przeglądarce musi ona zakończyć uzgadnianie połączenia
WebSocket (handshake), zanim zainicjalizuje HTTP. Zobacz
[wybór transportu](./transports.md#react-transport-selection).

> Nazwy pól konfiguracji muszą być dokładnie takie: `cacheTime` (nie
> `gcTime`), a pole `retry` przyjmuje zwykłą liczbę **lub** obiekt
> `RetryConfig` (`{ attempts, initialDelay?, maxDelay?, backoff?,
> retryCondition? }`) — nie ma pola `maxAttempts`. `defaults` jest płaskim
> obiektem, a nie `{ queryOptions: … }`.

## Przegląd hooków {#hooks-at-a-glance}

| Hook | Forma | Przeznaczenie |
| ---- | ----- | ------------- |
| `useQuery` | samodzielny lub proxy | Pobieranie danych z metody usługi z pamięcią podręczną |
| `useMutation` | samodzielny lub proxy | Wywołanie modyfikujące z unieważnianiem cache i optymistycznymi aktualizacjami |
| `useInfiniteQuery` | samodzielny | Zapytania stronicowane / oparte na kursorze |
| `useQueries` | samodzielny | Zapytania równoległe — wiele naraz, opcjonalne `combine` |
| `useSubscription` | samodzielny | Subskrypcja zdarzeń na żywo synchronizowana ze stanem React |
| `useService` | — | Typowane proxy usługi z metodami `.call` / `.useQuery` / `.useMutation` dla każdej operacji |
| `createServiceHook` | — | Funkcja `useService` z częściowo zaaplikowaną nazwą usługi (currying) |

Dodatkowo hooki kontekstowe:

| Hook | Przeznaczenie |
| ---- | ------------- |
| `useNetronClient` / `useNetronClientSafe` | Dostęp do surowego klienta z kontekstu |
| `useNetronConnection` | Reaktywny stan połączenia |
| `useDefaults` | Odczyt domyślnych ustawień providera |
| `useHydration` | Stan hydracji SSR |

> **Proxy a hooki samodzielne.** Proxy `useService` udostępnia dla każdej
> metody operacje `.call`, `.useQuery` oraz `.useMutation`.
> `useInfiniteQuery`, `useQueries` i `useSubscription` to **samodzielne
> hooki** — nie są metodami na proxy. Wywołuj je bezpośrednio i samodzielnie
> buduj `queryKey` / `queryFn` (lub `event`).

## `useQuery` — główny hook {#usequery--the-workhorse}

Poprzez typowane proxy (zalecane — przekaż tablicę argumentów pozycyjnych;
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

W formie proxy kluczem jest `[service, method, ...args]`. Dwa komponenty
wywołujące to samo zapytanie współdzielą dane; jedno unieważnienie cache
odświeża oba. W formie samodzielnej przekazujesz `queryKey` bezpośrednio.

### `keepPreviousData` {#keeppreviousdata}

Gdy zmienia się `queryKey` (stronicowanie, filtrowanie, zmiana wyboru),
podczas ładowania nowych danych zachowuj dane z poprzedniego klucza zamiast
czyścić widok do stanu ładowania. Render z przeniesionymi danymi jest
oznaczany flagą `isPreviousData: true`:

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

`isPreviousData` wraca do `false`, gdy nowy klucz zakończy pobieranie.
Opcja jest obsługiwana w `useQuery`, `useInfiniteQuery` oraz osobno dla
każdego zapytania w `useQueries`.

## `useMutation` — do zapisu danych {#usemutation--for-writes}

Poprzez proxy (`mutationFn` jest dostarczane automatycznie; argumentem
`mutate` jest argument metody):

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
| `mutate(variables)` | Mutacja typu fire-and-forget (bez oczekiwania na wynik) |
| `mutateAsync(variables)` | Zwraca `Promise` z wynikiem |
| `isLoading` | Mutacja w trakcie wykonywania (**nie** `isPending`) |
| `isIdle` / `isSuccess` / `isError` | Flagi statusu |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | Wynik, błąd, ostatnio przekazane zmienne |
| `context` | Wartość zwrócona przez `onMutate` |
| `reset()` | Resetuje status z powrotem do stanu bezczynności (`idle`) |

Opcje: `mutationFn` (tylko w formie samodzielnej), `mutationKey`,
`onMutate`, `onSuccess(data, variables, context)`,
`onError(error, variables, context)`,
`onSettled(data, error, variables, context)`, `retry`, `retryDelay` oraz
`invalidateQueries: QueryKey[]` (unieważniane po sukcesie).

### Optymistyczne aktualizacje {#optimistic-updates}

Dostęp do pamięci podręcznej zapewnia `client.getQueryCache()` dla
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
metodą na proxy usługi). Pozwala subskrybować nazwane zdarzenie serwera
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
elementy, z limitem do 100), `isConnected`, `isSubscribed`, `error`,
`unsubscribe()`, `resubscribe()`, `clearHistory()`. Opcje: `event`
(wymagane), `filter`, `transform`, `buffer` (`{ size, timeout, strategy }`),
`enabled`, `onData`, `onError`, `onConnect`, `onDisconnect`. Menedżer
subskrypcji React ponownie rejestruje zdarzenia po wznowieniu połączenia
WebSocket. Pominięte zdarzenia odzyskuj z kursora usługi lub ze świeżego
zrzutu stanu (snapshot).

## `useInfiniteQuery` — stronicowanie {#useinfinitequery--pagination}

Samodzielny hook. Przekaż `queryKey`, funkcję `queryFn` odbierającą
typowany parametr `pageParam`, funkcję `getNextPageParam` oraz
`initialPageParam`:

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
`isSuccess`, `isPreviousData`, `refetch()`. Opcje przyjmują także
`getPreviousPageParam`, `staleTime`, `cacheTime`, `enabled`, `retry`,
`onSuccess(data)` / `onError` oraz `suspense`, `useErrorBoundary` i
`keepPreviousData` (o takiej samej semantyce jak w `useQuery`).

> Typy dla zapytań stronicowanych (`InfiniteQueryOptions`,
> `InfiniteQueryResult`, `InfiniteData`, `InfiniteQueryFunctionContext`)
> są eksportowane z głównego modułu pakietu.

## `useQueries` — odczyty równoległe {#usequeries--parallel-reads}

Samodzielny hook. Każdy wpis jest **pełną konfiguracją zapytania**
(`queryKey` + `queryFn` oraz opcjonalne ustawienia dla danego zapytania) — nie
strukturą `{ service, method, args }`. Opcjonalna funkcja `combine`
redukuje wyniki do własnej wartości:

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

Każdy wpis to `QueryObserverResult<T>` (ta sama struktura co
`QueryResult`, włącznie z `isPreviousData`); wszystkie zapytania uruchamiają
się równolegle. Opcje `suspense`, `useErrorBoundary` i `keepPreviousData`
są respektowane **osobno dla każdego zapytania**.

## Suspense i granice błędów {#suspense--error-boundaries}

Nie ma osobnego hooka `useSuspenseQuery`. Suspense jest **opcją** w
istniejących hookach — ustawienie `suspense: true` powoduje rzucenie
trwającego żądania (Promise), dzięki czemu najbliższa granica `<Suspense>`
wyświetla widok zastępczy (fallback), dopóki dane nie zostaną pobrane:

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

Opcja `useErrorBoundary` rzuca błąd zapytania dalej do najbliższej granicy
błędów React (error boundary), zamiast zwracać go w polu `error`.
Przyjmuje wartość logiczną lub predykat `(error) => boolean` do
selektywnego propagowania błędów:

```tsx
useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => err.status >= 500,   // escalate only server errors
});
```

Zarówno `suspense`, jak i `useErrorBoundary` są obsługiwane w `useQuery`,
`useInfiniteQuery` oraz osobno dla każdego zapytania w `useQueries`. (Gdy
włączona jest opcja `suspense`, błędy zapytań trafiają do granicy błędów
automatycznie.)

## `useService` — typowane proxy {#useservice--typed-proxy}

Zalecany punkt wejścia. Zwraca proxy, w którym każda metoda udostępnia
`.call`, `.useQuery` oraz `.useMutation`:

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

Typy wynikają bezpośrednio z zaimportowanego interfejsu — bez synchronizacji
schematu, bez generowania kodu i bez rozbieżności struktur.
(`useInfiniteQuery`, `useQueries` i `useSubscription` są samodzielnymi
hookami — zobacz odpowiednie sekcje.)

### Własny hook usługi {#custom-service-hook}

```tsx
import { createServiceHook } from '@omnitron-dev/netron-react';

export const useUsers = createServiceHook<UserService>('users');

function Component() {
  const users = useUsers();
  const { data } = users.getUser.useQuery([id]);
}
```

`createServiceHook(name, defaultOptions?)` to funkcja `useService` z
częściowo zaaplikowaną nazwą usługi (currying) — przydatne, gdy wiele
komponentów korzysta z tej samej usługi.

## Uwierzytelnianie {#authentication}

`@omnitron-dev/netron-react/auth` udostępnia kontekst uwierzytelniania
oraz strażników tras (route guards). Skonfiguruj providera za pomocą bloku
`config` i funkcji obsługi `onLogin`, która wykonuje właściwe logowanie
(np. uruchamiając zadanie uwierzytelniania Netron (core-task)) i zwraca
`AuthResult`:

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
(`useUser`, `useIsAuthenticated` oraz `useAuthRequired` to wygodne
selektory.)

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

Gdy aplikacja komunikuje się z kilkoma serwerami Netron — na przykład
jednym dla tożsamości, drugim dla multimediów i trzecim dla analityki —
użyj funkcji `createMultiBackendClient` (z pakietu **netron-browser**)
oraz komponentu `MultiBackendProvider`:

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

`MultiBackendClientOptions` akceptuje również pole `defaultBackend` oraz
blok `shared` (limit czasu / nagłówki / uwierzytelnianie stosowane dla
wszystkich backendów); `routing` obsługuje wzorce `patterns` oraz jawne
mapowania `services`.

### Hooki powiązane z backendem {#backend-aware-hooks}

| Hook | Przeznaczenie |
| ---- | ------------- |
| `useBackend(name)` | Pobiera typowanego klienta backendu po nazwie |
| `useBackendConnectionState(name)` | Stan połączenia dla konkretnego backendu |
| `useBackendService(backend, service)` | Typowana usługa z wybranego backendu |
| `useBackendQuery(backend, query)` | Zapytanie kierowane do konkretnego backendu |
| `useBackendMutation(backend, mutation)` | Mutacja kierowana do konkretnego backendu |
| `useAllBackendsConnected()` | Zwraca `true` wtedy i tylko wtedy, gdy wszystkie backendy są połączone |
| `useAnyBackendConnected()` | Zwraca `true` wtedy i tylko wtedy, gdy co najmniej jeden backend jest połączony |

### Komponenty powiązane z backendem {#backend-aware-components}

Zobacz [renderowanie zależne od stanu połączenia](./multi-backend.md#connection-aware-rendering),
gdzie znajduje się działający przykład z pojedynczym nazwanym backendem,
grupą wymaganych backendów oraz parą awaryjną (failover).

## Renderowanie zależne od stanu połączenia (pojedynczy backend) {#connection-aware-rendering-single-backend}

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
`QueryCache` (dostępny przez `client.getQueryCache()`) udostępnia
odczyt i zapis dla pojedynczych kluczy.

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
| `invalidateQueries(filters?)` | Oznacz pasujące zapytania jako nieaktualne; subskrybowane komponenty ponownie pobiorą dane |
| `removeQueries(filters?)` | Usuń pasujące zapytania z pamięci podręcznej |
| `cancelQueries(filters?)` | Przerwij pasujące zapytania będące w toku |
| `prefetchQuery(queryKey, fetcher, { staleTime? })` | Wstępnie wypełnij pamięć podręczną bez renderowania (deduplikuje względem zapytań w toku) |
| `clear()` | Usuń wszystko |
| `getQueryCache()` / `getMutationCache()` | Bazowe pamięci podręczne |
| `getQueryState(queryKey)` | Odczytaj pełny stan zapytania |
| `dehydrate()` / `hydrate(state)` | SSR (zobacz poniżej) |

Metody `QueryCache` (do bezpośredniego odczytu/zapisu w `onMutate`):

| Metoda | Działanie |
| ------ | --------- |
| `get(queryKey)` | Odczytaj dane z pamięci podręcznej bez subskrybowania |
| `set(queryKey, data, staleTime?)` | Zapisz w pamięci podręcznej |
| `invalidate(queryKey)` | Oznacz jeden klucz jako nieaktualny |
| `remove(queryKey)` | Usuń jeden klucz |
| `findAll(filters?)` | Zwróć listę pasujących zapytań |
| `cancelAll(filters?)` | Przerwij pasujące zapytania będące w toku |
| `subscribe(queryKey, observer, cacheTime?)` | Niskopoziomowa subskrypcja zmian |

Filtry mają postać obiektu `QueryFilters` — `{ queryKey?, exact?,
status?, stale?, fetching?, predicate? }` — a **nie** samej tablicy
kluczy. Domyślnie stosowane jest częściowe dopasowanie kluczy:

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
w konfiguracji klienta. `useHydration()` udostępnia flagę hydracji
komponentom, które muszą uniknąć niezgodności hydracji przy pierwszym
renderowaniu.

## Zarządzanie stanem {#state-management}

`netron-react` **nie** dostarcza uniwersalnej biblioteki stanu.
(Wcześniejszy, nieeksportowany moduł atomów `state/` został usunięty —
podścieżka `@omnitron-dev/netron-react/state` nie istnieje.) Do
lokalnego stanu interfejsu UI używaj prymitywów samego Reacta; dla
store'ów na poziomie aplikacji preferuj funkcje `createPrismStore` /
`createPersistedStore` z `@omnitron-dev/prism/state` dostarczane przez
Prism (trwałość danych uwzględniająca wersjonowanie). Stan serwera
powinien znajdować się w pamięci podręcznej zapytań, a nie w osobnym
store.

## Narzędzia deweloperskie {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **Szkielet gotowy, jeszcze nie renderuje.** `NetronDevtools` jest
> obecnie elementem zastępczym, który renderuje `null` (pełna
> implementacja panelu nie została jeszcze ukończona). Podścieżka
> `/devtools` eksportuje również funkcje pomocnicze do logowania
> (`setLogger`, `getLogger`, `setLogLevel`, `log`) oraz typ
> `DevToolsConfig`. Nie polegaj jeszcze na wizualnym panelu narzędzi
> deweloperskich.

## Testowanie {#testing}

`@omnitron-dev/netron-react/test` dostarcza działającego w pamięci
providera testowego oraz helpery do tworzenia mocków (bez prawdziwego
WebSocket / fetch):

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
buduje klienta) albo własnego `client` utworzonego za pomocą
`createTestClient` — prop `services` nie istnieje. Mocki są
dopasowywane na podstawie pary `service.method` i odpowiadają
**statycznym** `response` albo rzucanym `error`; `delay` dotyczy
pojedynczego mocka, a `defaultDelay` służy jako wartość domyślna. Nie
ma wariantu z funkcją wywoływaną przy każdym żądaniu, więc mock,
którego odpowiedź musi zależeć od argumentów, lepiej umieścić w
ręcznie zbudowanym kliencie.

`createMockService<T>(implementations)` to osobne narzędzie, które
przyjmuje **jeden** argument — obiekt z implementacjami metod
(mogącymi być dynamicznymi). Zwraca zwykły obiekt zaślepki (stub) do
wstrzyknięcia tam, gdzie oczekiwana jest instancja usługi; nie
rejestruje niczego w providerze.

Dla hooków `createWrapper(client?, testConfig?)` zwraca wrapper dla
`renderHook` opakowujący tego samego providera.

Eksportowane są również: `createTestClient`, helpery zapytań
`waitForQuery` / `createQueryKey`, helpery asercji
`expectLoading` / `expectSuccess` / `expectError` oraz narzędzia do
timerów `advanceTimersAndFlush` / `nextTick`.

## Podścieżki {#subpaths}

Pakiet udostępnia dokładnie następujące punkty wejścia:

| Podścieżka | Zawartość |
| ---------- | --------- |
| `@omnitron-dev/netron-react` | Główny punkt wejścia — klient, provider, wszystkie hooki, klasy pamięci podręcznej, multi-backend, hooki kontekstu |
| `@omnitron-dev/netron-react/hooks` | Same hooki (`useQuery`, `useMutation`, …) |
| `@omnitron-dev/netron-react/cache` | `QueryCache`, `MutationCache`, `SubscriptionManager`, narzędzia do kluczy |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`, `useAuth`, guardy (`AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`) |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools` (element zastępczy) + helpery logowania |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`, `createMockService`, narzędzia testowe |

`NetronReactClient`, `MultiBackendProvider`, hooki multi-backend oraz
`useService` znajdują się w **głównym** punkcie wejścia — nie istnieją
podścieżki `/core`, `/service`, `/multi-backend` ani `/state`.

## Dobre praktyki {#best-practices}

- **Wybieraj `useService` zamiast surowego `useQuery`.** Typy
  przepływają bezpośrednio z interfejsu, dzięki czemu refaktoryzacje są
  bezpieczne.
- **Jeden klient na backend.** Traktuj klientów jak długowieczne
  singletony — ponowne tworzenie podczas renderowania niszczy pamięć
  podręczną i połączenie.
- **Unieważniaj najszerszym sensownym filtrem.** Mutacje wpływające
  na wiele widoków powinny wywoływać `invalidateQueries({ queryKey })`
  z najszerszym wspólnym prefiksem.
- **Używaj `select` do wybierania wycinków.** Ogranicza to ponowne
  renderowanie, gdy zmienia się tylko część `data`.
- **`keepPreviousData`** przy stronicowaniu i filtrowaniu, aby
  interfejs UI nie migał pustym stanem pomiędzy kluczami.
- **Optymistyczne aktualizacje** dla szybkiej odpowiedzi interfejsu;
  wycofuj zmiany w `onError`, a unieważniaj w `onSettled`.
- **`enabled: false`** dla zapytań warunkowych — lepsze niż wczesny
  powrót z komponentu (zachowuje pamięć podręczną i kolejność wywołań
  hooków).

## Antywzorce {#anti-patterns}

- **Wywoływanie `useQuery` w pętlach lub instrukcjach warunkowych.**
  Zasady hooków Reacta — dla dynamicznego zestawu zapytań używaj
  `useQueries`.
- **Przechowywanie wyników zapytań w stanie komponentu.** Niweczy to
  współdzielenie pamięci podręcznej; zamiast tego czytaj z pamięci
  podręcznej.
- **Szukanie hooka `useSuspenseQuery`.** Taki hook nie istnieje —
  przekaż `suspense: true` do `useQuery`.
- **Przekazywanie samej tablicy kluczy do `invalidateQueries`.**
  Metoda przyjmuje obiekt `QueryFilters`: `{ queryKey: [...] }`.
- **Własna logika ponowień obok ponowień providera.** Podwójne
  ponowienia potęgują obciążenie w przypadku awarii.
- **Montowanie `<MultiBackendProvider>` na każdej trasie.** To stan
  na poziomie aplikacji — zamontuj go raz w głównym komponencie
  aplikacji (root).
- **Polling zamiast `useSubscription`**, gdy serwer emituje dane
  zdarzenie. Subskrypcje są tańsze i bardziej responsywne.

## Zobacz też {#see-also}

- [netron-browser](./browser.md) — warstwa transportowa pod spodem
- [Pamięć podręczna](./caching.md) — mechanizmy wewnętrzne pamięci podręcznej i unieważnianie
- [SSR](./ssr.md) — renderowanie po stronie serwera i hydracja
- [Testowanie](./testing.md) — provider testowy i mocki
- [Multi-backend](./multi-backend.md) — routing pomiędzy wieloma serwerami
- [Prism](../prism/index.md) — komponenty UI współpracujące z tymi hookami
- [Przegląd frontendu](../overview.md) — pełny obraz trzech pakietów
