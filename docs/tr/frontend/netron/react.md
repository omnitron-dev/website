---
sidebar_position: 4
id: "tr/frontend/netron/react"
slug: "/tr/docs/frontend/netron/react"
title: "Netron React Bağlayıcıları"
description: "Netron RPC için üretim düzeyinde React bağlayıcıları — tip güvenli hook'lar, çoklu backend, kimlik doğrulama."
locale: "tr"
canonicalId: "frontend/netron/react"
canonicalSha256: "99d164b8eb74e245"
---

# netron-react {#netron-react}

`@omnitron-dev/netron-react`, [netron-browser](./browser.md) üzerine kurulu **isteğe bağlı React katmanıdır**. React 18+ / 19 bağlayıcılarını sunar: sorgular, mutasyonlar, abonelikler ve sonsuz sorgular için tip güvenli hook'lar; bir sorgu + mutasyon önbelleği; çoklu backend desteği; rota korumaları içeren bir kimlik doğrulama sistemi ve geliştirici araçları (devtools) iskeleti.

> **Yalnızca frontend uygulamanız React kullanıyorsa kurun.** Vue / Svelte / Solid / Angular / Lit / saf JS için doğrudan [`netron-browser`](./browser.md) paketini kullanın ve çağrıları kendi framework'ünüzün reaktif yapılarına sarın.
>
> **`@omnitron-dev/titan/netron` adresindeki sunucu tarafı Netron ile karıştırmayın** — o, Titan framework'ünün bir parçasıdır. Bu paket ise sunucuyu `netron-browser` üzerinden tüketir.

Bir React Server Component uygulamasında Netron istemcisini, provider'ı render eden istemci bileşeni içinde oluşturun. Kök giriş noktası, hook'lar, kimlik doğrulama ve React test giriş noktaları yayınlanan pakette istemci yönergesini korur. Sunucu tarafı kodu `@omnitron-dev/netron-react/cache` modülünü doğrudan içe aktarabilir.

`packages/netron-react/src/` üzerinde doğrulanmıştır (veri katmanı her üç sorgu hook'unda da eşit yetenektedir; harici bir veri çekme bağımlılığı yoktur).

```bash
pnpm add @omnitron-dev/netron-react @omnitron-dev/netron-browser
```

`netron-browser` bir eş bağımlılıktır (peer dependency) — her ikisini de kurun.

## Sağlayıcı (Provider) {#provider}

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

`new NetronReactClient(config)` ve `createNetronClient(config)` fabrika fonksiyonu aynı React istemcisini döndürür. Bir Netron WebSocket dinleyicisine sahip uç nokta için `'websocket'` kullanın. Yalnızca React'e özgü `'auto'` varsayılanı sunucuda HTTP'yi başlatır. Tarayıcıda ise HTTP'yi başlatmadan önce WebSocket el sıkışmasını tamamlaması gerekir. Bkz. [taşıma katmanı seçimi](./transports.md#react-transport-selection).

> Yapılandırma alan adları birebir aynıdır: `gcTime` değil `cacheTime` kullanılır ve `retry` düz bir sayı **veya** bir `RetryConfig` nesnesi (`{ attempts, initialDelay?, maxDelay?, backoff?, retryCondition? }`) kabul eder — `maxAttempts` diye bir alan yoktur. `defaults`, `{ queryOptions: … }` şeklinde değil düz bir nesnedir.

## Bir Bakışta Hook'lar {#hooks-at-a-glance}

| Hook | Biçim | Amaç |
| ---- | ----- | ---- |
| `useQuery` | bağımsız veya proxy | Bir servis metodundan önbellekli veri çekme |
| `useMutation` | bağımsız veya proxy | Önbellek geçersiz kılma + iyimser güncellemelerle mutasyon çağrısı |
| `useInfiniteQuery` | bağımsız | Sayfalı / imleç tabanlı sorgular |
| `useQueries` | bağımsız | Paralel sorgular — aynı anda çoklu sorgu, isteğe bağlı `combine` |
| `useSubscription` | bağımsız | React durumuna senkronize edilen canlı olay aboneliği |
| `useService` | — | Metot başına `.call` / `.useQuery` / `.useMutation` sunan tipli servis proxy'si |
| `createServiceHook` | — | Bir servis adıyla önceden bağlanmış (curried) `useService` |

Ek olarak bağlam (context) hook'ları:

| Hook | Amaç |
| ---- | ---- |
| `useNetronClient` / `useNetronClientSafe` | Bağlamdan ham istemciye erişim |
| `useNetronConnection` | Reaktif bağlantı durumu |
| `useDefaults` | Provider düzeyindeki varsayılanları okuma |
| `useHydration` | SSR hidrasyon durumu |

> **Proxy ve bağımsız kullanım farkı.** `useService` proxy'si her metot için `.call`, `.useQuery` ve `.useMutation` sunar. `useInfiniteQuery`, `useQueries` ve `useSubscription` ise **bağımsız hook'lardır** — proxy üzerinde metot olarak bulunmazlar. Bunları doğrudan çağırın ve `queryKey` / `queryFn` (veya `event`) değerlerini kendiniz oluşturun.

## `useQuery` — Temel Veri Çekme Aracı {#usequery--the-workhorse}

Tipli proxy üzerinden (önerilen — konumsal bir argüman dizisi geçin; proxy bunları kendisi sağladığı için seçeneklerde `queryKey`/`queryFn` belirtilmez):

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

Bağımsız biçim — `queryKey` + `queryFn` değerlerini kendiniz sağlayın:

```tsx
import { useQuery, useNetronClient } from '@omnitron-dev/netron-react';

const client = useNetronClient();
const { data } = useQuery<User>({
  queryKey: ['users', 'getUser', userId],
  queryFn: ({ signal }) => client.invoke('users', 'getUser', [userId], { signal }),
});
```

Geri dönen değer (`QueryResult<T>`):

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

### Sorgu Seçenekleri {#query-options}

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

`RetryConfig` (`retry` bir nesne olduğunda):

```typescript
interface RetryConfig {
  attempts:        number;
  initialDelay?:   number;
  maxDelay?:       number;
  backoff?:        'exponential' | 'linear' | 'constant';
  retryCondition?: (error: Error, attempt: number) => boolean;
}
```

### Önbellek Anahtarı {#cache-key}

Proxy biçiminde anahtar `[service, method, ...args]` şeklindedir. Aynı sorguyu çağıran iki bileşen veriyi paylaşır; tek bir geçersiz kılma (invalidation) ikisini de yeniler. Bağımsız biçimde ise `queryKey` değerini doğrudan siz sağlarsınız.

### `keepPreviousData` {#keeppreviousdata}

`queryKey` değiştiğinde (sayfalama, filtreleme, seçim değiştirme), yeni veri yüklenirken yükleniyor durumuna geçip ekranı boşaltmak yerine önceki anahtarın verisini göstermeye devam eder. Taşınan bu render `isPreviousData: true` ile işaretlenir:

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

Yeni anahtar çözümlendiğinde `isPreviousData` tekrar `false` olur. `useQuery`, `useInfiniteQuery` hook'larında ve `useQueries` içindeki her bir sorguda desteklenir. Hesap veya izin sınırlarını geçerken `keepPreviousData` seçeneğini devre dışı bırakın; böylece yetkisiz bir görünüm yüklenirken önceki kullanıcıya ait anlık görüntünün ekranda kalması önlenir (bkz. [Önbellekleme — hesap ve izin sınırları](./caching.md#account-and-permission-boundaries)).

## `useMutation` — Yazma İşlemleri İçin {#usemutation--for-writes}

Proxy üzerinden (`mutationFn` otomatik olarak sağlanır; `mutate`'in argümanı metodun argümanıdır):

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

`MutationResult` alanları:

| Alan | Amaç |
| ---- | ---- |
| `mutate(variables)` | Sonuç beklemeden (fire-and-forget) mutasyon başlatma |
| `mutateAsync(variables)` | Sonucu içeren bir `Promise` döndürür |
| `isLoading` | Şu anda çalışıyor (`isPending` **değil**) |
| `isIdle` / `isSuccess` / `isError` | Durum bayrakları |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | Sonuç, hata, son kullanılan değişkenler |
| `context` | `onMutate` tarafından döndürülen değer |
| `reset()` | Durumu tekrar `idle` durumuna sıfırlar |

Seçenekler: `mutationFn` (yalnızca bağımsız kullanımda), `mutationKey`, `onMutate`, `onSuccess(data, variables, context)`, `onError(error, variables, context)`, `onSettled(data, error, variables, context)`, `retry`, `retryDelay` ve `invalidateQueries: QueryKey[]` (başarı durumunda geçersiz kılınır).

### İyimser Güncellemeler (Optimistic Updates) {#optimistic-updates}

Önbelleğe doğrudan okuma/yazma (`get` / `set`) için `client.getQueryCache()` üzerinden erişilir ve istemcinin kendisi `*Queries` yardımcılarını (`cancelQueries`, `invalidateQueries`) sunar:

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

## `useSubscription` — Canlı Veri {#usesubscription--live-data}

`useSubscription`, **bağımsız, olay tabanlı** bir hook'tur (servis proxy'si üzerinde bir metot değildir). WebSocket üzerinden iletilen adlandırılmış bir sunucu olayına abone olun:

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

`SubscriptionResult`: `data` (en son öğe), `history` (alınan öğeler, 100 ile sınırlıdır), `isConnected`, `isSubscribed`, `error`, `unsubscribe()`, `resubscribe()`, `clearHistory()`. Seçenekler: `event` (zorunlu), `filter`, `transform`, `buffer` (`{ size, timeout, strategy }`), `enabled`, `onData`, `onError`, `onConnect`, `onDisconnect`. React abonelik yöneticisi, WebSocket yeniden bağlandıktan sonra olayları tekrar kaydeder. Kaçırılan olayları servisin imlecinden veya yeni bir anlık görüntüden kurtarın.

## `useInfiniteQuery` — Sayfalama {#useinfinitequery--pagination}

Bağımsız hook. `queryKey`, tipli `pageParam` alan bir `queryFn`, `getNextPageParam` ve `initialPageParam` sağlayın:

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

`InfiniteQueryResult`: `data` (`{ pages, pageParams }`), `fetchNextPage()` / `fetchPreviousPage()`, `hasNextPage` / `hasPreviousPage`, `isFetching` / `isFetchingNextPage` / `isFetchingPreviousPage`, `status`, `isLoading` / `isError` / `isSuccess`, `isPreviousData`, `refetch()`. Seçenekler ayrıca `getPreviousPageParam`, `staleTime`, `cacheTime`, `enabled`, `retry`, `onSuccess(data)` / `onError` ile birlikte `suspense`, `useErrorBoundary` ve `keepPreviousData` (`useQuery` ile aynı anlama sahip) alanlarını da kabul eder.

> Sonsuz sorgu tipleri (`InfiniteQueryOptions`, `InfiniteQueryResult`, `InfiniteData`, `InfiniteQueryFunctionContext`) paket kökünden dışa aktarılır.

## `useQueries` — Paralel Okumalar {#usequeries--parallel-reads}

Bağımsız hook. Her giriş bir `{ service, method, args }` biçimi değil, **tam bir sorgu yapılandırmasıdır** (`queryKey` + `queryFn` ve sorgu bazlı seçenekler). İsteğe bağlı `combine`, sonuçları özel bir değere indirger:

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

`combine` ile:

```tsx
const { users, posts } = useQueries({
  queries: [
    { queryKey: ['users', 'list'], queryFn: () => client.invoke('users', 'list', []) },
    { queryKey: ['posts', 'list'], queryFn: () => client.invoke('posts', 'list', []) },
  ],
  combine: ([u, p]) => ({ users: u.data ?? [], posts: p.data ?? [] }),
});
```

Her giriş bir `QueryObserverResult<T>` nesnesidir (`isPreviousData` dahil `QueryResult` ile aynı yapıdadır); tüm sorgular paralel olarak tetiklenir. `suspense`, `useErrorBoundary` ve `keepPreviousData` **sorgu bazında** uygulanır.

## Suspense + Hata Sınırları (Error Boundaries) {#suspense--error-boundaries}

`useSuspenseQuery` diye bir hook **yoktur**. Suspense, mevcut hook'lar üzerinde bir **seçenektir** — `suspense: true` ayarı, veri çözümlenene kadar en yakın `<Suspense>` sınırının fallback arayüzünü göstermesi için hook'un devam eden fetch işlemini fırlatmasını sağlar:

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

`useErrorBoundary`, bir sorgu hatasını `error` içinde döndürmek yerine en yakın React hata sınırına yeniden fırlatır. Seçici yönlendirme için bir boolean veya `(error) => boolean` yüklemi (predicate) alır:

```tsx
useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => err.status >= 500,   // escalate only server errors
});
```

Hem `suspense` hem de `useErrorBoundary`, `useQuery`, `useInfiniteQuery` ve `useQueries` içindeki her bir sorguda desteklenir. (`suspense` açık olduğunda sorgu hataları otomatik olarak hata sınırına iletilir.)

## `useService` — Tip Güvenli Proxy {#useservice--typed-proxy}

Önerilen giriş noktası. Her metodun `.call`, `.useQuery` ve `.useMutation` sunduğu bir proxy döndürür:

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

Tipler doğrudan içe aktarılan arayüzden akar — şema senkronizasyonu, kod üretimi (codegen) veya yapı sapması yoktur. (`useInfiniteQuery`, `useQueries` ve `useSubscription` bağımsızdır — ilgili bölümlere bakın.)

### Özel Servis Hook'u {#custom-service-hook}

```tsx
import { createServiceHook } from '@omnitron-dev/netron-react';

export const useUsers = createServiceHook<UserService>('users');

function Component() {
  const users = useUsers();
  const { data } = users.getUser.useQuery([id]);
}
```

`createServiceHook(name, defaultOptions?)`, bir servis adıyla önceden bağlanmış (curried) `useService` fonksiyonudur — birçok bileşen aynı servisi çağırdığında kullanışlıdır.

## Kimlik Doğrulama {#authentication}

`@omnitron-dev/netron-react/auth`, bir kimlik doğrulama bağlamı + rota korumaları sağlar. Provider'ı bir `config` bloğu ve gerçek oturum açma işlemini gerçekleştiren (örneğin Netron auth core-task'ınızı çalıştırarak) ve `AuthResult` döndüren bir `onLogin` işleyicisiyle yapılandırın:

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

`useAuth()`, `{ isAuthenticated, user, login, logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole, hasAllRoles }` değerlerini döndürür. (`useUser`, `useIsAuthenticated` ve `useAuthRequired` kullanışlı seçicilerdir.)

### Korumalar (Guards) {#guards}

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

Dışa aktarılan korumalar: `AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`.

## Çoklu Backend Desteği {#multi-backend-support}

Uygulama birden fazla Netron sunucusuyla konuştuğunda — örneğin biri kimlik, biri medya, biri analitik için — `createMultiBackendClient` (**netron-browser** içinden) + `MultiBackendProvider` kullanın:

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

`MultiBackendClientOptions` ayrıca `defaultBackend` ve tüm backend'lere uygulanan bir `shared` bloğu (zaman aşımı / başlıklar / kimlik doğrulama) kabul eder; `routing` ise `patterns` ve açık `services` eşlemelerini destekler.

### Backend Farkındalıklı Hook'lar {#backend-aware-hooks}

| Hook | Amaç |
| ---- | ---- |
| `useBackend(name)` | Ada göre tipli backend istemcisini alır |
| `useBackendConnectionState(name)` | Backend başına bağlantı durumu |
| `useBackendService(backend, service)` | Belirli bir backend'den tipli servis |
| `useBackendQuery(backend, query)` | Belirli bir backend'e karşı sorgu |
| `useBackendMutation(backend, mutation)` | Belirli bir backend'e karşı mutasyon |
| `useAllBackendsConnected()` | Yalnızca tüm backend'ler bağlıysa true |
| `useAnyBackendConnected()` | En az bir backend bağlıysa true |

### Backend Farkındalıklı Bileşenler {#backend-aware-components}

Tek bir adlandırılmış backend, zorunlu backend grubu ve bir yük devretme (failover) çifti içeren çalışan örnek için [bağlantı farkındalıklı render işlemi](./multi-backend.md#connection-aware-rendering) bölümüne bakın.

## Bağlantı Farkındalıklı Render İşlemi (Tek Backend) {#connection-aware-rendering-single-backend}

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

## Önbellek yönetimi {#cache-management}

**İstemci** (`client`) genel kapsamlı önbellek işlemlerini sunar;
`QueryCache` (`client.getQueryCache()` üzerinden) ise anahtar bazlı
okuma/yazma işlemlerini sağlar.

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

İstemci metotları:

| Metot | Etki |
| ----- | ---- |
| `invalidateQueries(filters?)` | Eşleşen sorguları bayat (`stale`) olarak işaretler; abone olan bileşenler yeniden veri çeker |
| `removeQueries(filters?)` | Eşleşen sorguları önbellekten siler |
| `cancelQueries(filters?)` | Devam eden eşleşen sorguları iptal eder |
| `prefetchQuery(queryKey, fetcher, { staleTime? })` | Render etmeden önbelleği ısıtır (devam eden isteklerle tekilleştirilir) |
| `clear()` | Her şeyi temizler |
| `getQueryCache()` / `getMutationCache()` | Altta yatan önbellekler |
| `getQueryState(queryKey)` | Bir sorgunun tam durumunu okur |
| `dehydrate()` / `hydrate(state)` | SSR (aşağıya bakın) |

`QueryCache` metotları (`onMutate` içinde doğrudan okuma/yazma için):

| Metot | Etki |
| ----- | ---- |
| `get(queryKey)` | Abone olmadan önbelleğe alınmış veriyi okur |
| `set(queryKey, data, staleTime?)` | Önbelleğe yazar |
| `invalidate(queryKey)` | Tek bir anahtarı bayat olarak işaretler |
| `remove(queryKey)` | Tek bir anahtarı siler |
| `findAll(filters?)` | Eşleşen sorguları listeler |
| `cancelAll(filters?)` | Devam eden eşleşen sorguları iptal eder |
| `subscribe(queryKey, observer, cacheTime?)` | Düşük seviyeli değişiklik aboneliği |

Filtreler çıplak bir anahtar dizisi **değil**, bir `QueryFilters` nesnesidir:
`{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`. Kısmi anahtar
eşleştirme varsayılandır:

```tsx
client.invalidateQueries({ queryKey: ['users'] });                       // every users query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });            // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', id], exact: true }); // one
client.invalidateQueries({ stale: true });                               // every stale query
```

## SSR desteği {#ssr-support}

```tsx
// On the server, after running your queries:
const dehydratedState = client.dehydrate();   // synchronous; returns DehydratedState

// Serialize `dehydratedState` into the HTML, then on the client:
const client = createNetronClient({ url });
client.hydrate(dehydratedState);               // a method call, not a config field
```

SSR modu için istemci yapılandırmasında
`ssr: { enabled: true, dehydrateTimeout? }` ayarını yapın. `useHydration()`,
ilk render sırasında hidrasyon uyuşmazlığından (`hydration mismatch`) kaçınması
gereken bileşenler için hidrasyon bayrağını sunar.

## Durum yönetimi {#state-management}

`netron-react` genel amaçlı bir durum (state) kütüphanesi **içermez**.
(Daha önceki dışa aktarılmamış `state/` atom modülü kaldırılmıştır —
`@omnitron-dev/netron-react/state` alt yolu yoktur.) Yerel arayüz durumu için
React'ın kendi ilkellerini kullanın; uygulama düzeyindeki depolar için
`@omnitron-dev/prism/state` içindeki Prism'in `createPrismStore` /
`createPersistedStore` (sürüm duyarlı kalıcılık) yapılarını tercih edin. Sunucu
durumu ayrı bir depoya değil, sorgu önbelleğine aittir.

## Geliştirici araçları {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **İskeleti oluşturuldu, henüz render edilmiyor.** `NetronDevtools` şu anda
> `null` döndüren bir yer tutucudur (tam panel implementasyonu henüz
> tamamlanmamıştır). `/devtools` alt yolu ayrıca günlükleme yardımcılarını
> (`setLogger`, `getLogger`, `setLogLevel`, `log`) ve `DevToolsConfig` tipini
> dışa aktarır. Henüz görsel bir geliştirici araçları paneline güvenmeyin.

## Test etme {#testing}

`@omnitron-dev/netron-react/test` bellek içi bir test sağlayıcısı ve sahte
(mock) yardımcıları sunar (gerçek WebSocket / fetch kullanılmaz):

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

`TestNetronProvider`, `testConfig` (bundan bir istemci oluşturur) veya
`createTestClient` ile kendinizin oluşturduğu bir `client` alır — `services`
prop'u yoktur. Sahte yanıtlar (mock) `service.method` çiftine göre eşleştirilir
ve **statik** bir `response` ile ya da fırlatılan bir `error` ile yanıt verir;
`delay` her mock için ayrı belirlenir, `defaultDelay` ise geri dönüş
(fallback) değeridir. Çağrı başına fonksiyon biçimi yoktur; bu nedenle yanıtı
argümanlara bağlı olması gereken bir mock, burası yerine elle oluşturulmuş bir
istemcide yer almalıdır.

`createMockService<T>(implementations)` ayrı bir araçtır ve **tek** bir
argüman alır — dinamik olabilen metot implementasyonları nesnesi. Bir servis
örneğinin beklendiği yere enjekte edilmek üzere sade bir taslak (stub) nesne
döndürür; sağlayıcıya herhangi bir şey kaydetmez.

Hook'lar için `createWrapper(client?, testConfig?)`, aynı sağlayıcıyı saran bir
`renderHook` sarmalayıcısı döndürür.

Ayrıca şunlar da dışa aktarılır: `createTestClient`, sorgu yardımcıları
`waitForQuery` / `createQueryKey`, doğrulama yardımcıları `expectLoading` /
`expectSuccess` / `expectError` ve zamanlayıcı araçları `advanceTimersAndFlush` /
`nextTick`.

## Alt yollar {#subpaths}

Paket tam olarak şu giriş noktalarını dışa aktarır:

| Alt yol | İçerik |
| ------- | ------ |
| `@omnitron-dev/netron-react` | Kök — istemci, sağlayıcı, tüm hook'lar, önbellek sınıfları, çoklu arka uç, bağlam (context) hook'ları |
| `@omnitron-dev/netron-react/hooks` | Yalnızca hook'lar (`useQuery`, `useMutation`, …) |
| `@omnitron-dev/netron-react/cache` | `QueryCache`, `MutationCache`, `SubscriptionManager`, anahtar yardımcıları |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`, `useAuth`, korumalar (`AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`) |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools` (yer tutucu) + günlükleme yardımcıları |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`, `createMockService`, test araçları |

`NetronReactClient`, `MultiBackendProvider`, çoklu arka uç hook'ları ve
`useService` tümüyle **kök** giriş noktasındadır — `/core`, `/service`,
`/multi-backend` veya `/state` alt yolu yoktur.

## En iyi uygulamalar {#best-practices}

- **Ham `useQuery` yerine `useService` tercih edin.** Tipler arayüzden akar;
  yeniden düzenlemeler (refactor) güvenlidir.
- **Her arka uç için tek bir istemci kullanın.** Uzun ömürlü tekil nesneler
  (singleton) olarak ele alın — her render'da yeniden oluşturmak önbelleği ve
  bağlantıyı yok eder.
- **Mümkün olan en geniş anlamlı filtreyle geçersiz kılın.** Birden fazla
  görünümü etkileyen mutasyonlar, en geniş ortak önekte
  `invalidateQueries({ queryKey })` çağırmalıdır.
- **Alt dilimleri çıkarmak için `select` kullanın.** `data` içindeki yalnızca
  bir kısım değiştiğinde yeniden render sayısını azaltır.
- **Sayfalama/filtreleme için `keepPreviousData`** kullanın; böylece arayüz
  anahtarlar arasında boş yanıp sönmez.
- **Hızlı geri bildirim için iyimser güncellemeler (optimistic updates)**
  yapın; `onError` içinde geri alın; `onSettled` içinde geçersiz kılın.
- **Koşullu sorgular için `enabled: false`** kullanın — bileşenden erken
  dönmekten daha iyidir (önbelleği ve hook sırasını korur).

## Anti-desenler {#anti-patterns}

- **Döngüler/koşullu ifadeler içinde `useQuery` çağırmak.** React hook kuralları
  gereği — dinamik bir küme için `useQueries` kullanın.
- **Sorgu sonuçlarını bileşen durumunda (component state) saklamak.** Önbellek
  paylaşımını boşa çıkarır; bunun yerine doğrudan önbellekten okuyun.
- **`useSuspenseQuery` hook'u aramak.** Böyle bir hook yoktur — `useQuery`
  içine `suspense: true` geçin.
- **`invalidateQueries`'e çıplak bir anahtar dizisi geçmek.** `QueryFilters`
  nesnesi alır: `{ queryKey: [...] }`.
- **Sağlayıcı yeniden denemesinin (retry) üzerine özel yeniden deneme eklemek.**
  Çift yeniden denemeler hata yükünü katlar.
- **`<MultiBackendProvider>` bileşenini rota (route) başına bağlamak.** Uygulama
  düzeyinde bir durumdur — yalnızca kökte bir kez bağlayın.
- **Sunucu olayı yayınladığında `useSubscription` yerine yoklama (polling)
  kullanmak.** Abonelikler daha ucuz ve daha duyarlıdır.

## Ayrıca bakınız {#see-also}

- [netron-browser](./browser.md) — altta yatan aktarım katmanı
- [Önbellekleme](./caching.md) — önbellek iç yapısı ve geçersiz kılma
- [SSR](./ssr.md) — sunucu tarafı render ve hidrasyon
- [Test etme](./testing.md) — test sağlayıcısı ve mock'lar
- [Çoklu arka uç](./multi-backend.md) — çoklu sunucu yönlendirmesi
- [Prism](../prism/index.md) — bu hook'larla eşleşen arayüz bileşenleri
- [Ön yüz genel bakış](../overview.md) — üç paketli genel yapı
