---
sidebar_position: 4
id: "tr/frontend/netron/react"
slug: "/tr/docs/frontend/netron/react"
title: "netron-react — React Bağlamaları"
description: "Netron RPC için üretime hazır React bağlamaları — tip güvenli hook'lar, çoklu arka uç, kimlik doğrulama."
locale: "tr"
canonicalId: "frontend/netron/react"
canonicalSha256: "22a15d53de67f7b4"
---

# netron-react {#netron-react}

`@omnitron-dev/netron-react`, [netron-browser](./browser.md) üzerinde yer alan **isteğe bağlı React katmanıdır**. React 18+ / 19 bağlamalarını sunar: sorgular, mutasyonlar, abonelikler ve sonsuz sorgular için tip güvenli hook'lar; bir sorgu + mutasyon önbelleği; çoklu arka uç (multi-backend) desteği; rota korumaları (route guards) içeren bir kimlik doğrulama sistemi ve geliştirici araçları (devtools) iskelesi.

> **Yalnızca önyüzünüz React kullanıyorsa kurun.** Vue / Svelte
> / Solid / Angular / Lit / saf JS için doğrudan
> [`netron-browser`](./browser.md) paketini kullanın ve çağrıları
> kendi çerçevenizin reaktiflik temelleriyle sarmalayın.
>
> **`@omnitron-dev/titan/netron` adresindeki sunucu tarafı Netron ile
> karıştırmayın** — o, Titan çerçevesinin bir parçasıdır. Bu paket,
> sunucuyu `netron-browser` aracılığıyla tüketir.

Bir React Server Component uygulamasında Netron istemcisini,
sağlayıcıyı (provider) işleyen istemci bileşeninin (client component)
içinde oluşturun. Kök, hook, kimlik doğrulama ve React test girişleri,
yayınlanan pakette istemci yönergesini (client directive) korur.
Sunucu tarafı kodu `@omnitron-dev/netron-react/cache` modülünü doğrudan içe aktarabilir.

`packages/netron-react/src/` üzerinde doğrulandı (veri katmanı
üç sorgu hook'unun tümünde eşdeğerdir; harici bir veri çekme
bağımlılığı yoktur).

```bash
pnpm add @omnitron-dev/netron-react @omnitron-dev/netron-browser
```

`netron-browser` bir eş bağımlılıktır (peer dependency) — ikisini birlikte kurun.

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

`new NetronReactClient(config)` ve `createNetronClient(config)`
fabrikası aynı React istemcisini döndürür. Netron WebSocket dinleyicisine sahip bir
uç nokta için `'websocket'` kullanın. Yalnızca React'e özgü `'auto'` varsayılanı,
sunucuda HTTP'yi başlatır. Tarayıcıda ise HTTP'yi başlatmadan önce
WebSocket el sıkışmasını (handshake) tamamlaması gerekir. Bkz. [aktarım seçimi](./transports.md#react-transport-selection).

> Yapılandırma alan adları birebir aynıdır: `gcTime` değil `cacheTime`
> kullanılır ve `retry` düz bir sayı **veya** bir `RetryConfig`
> nesnesi (`{ attempts, initialDelay?, maxDelay?, backoff?,
> retryCondition? }`) kabul eder — `maxAttempts` yoktur. `defaults`,
> `{ queryOptions: … }` şeklinde değil, düz bir nesnedir.

## Hook'lara genel bakış {#hooks-at-a-glance}

| Hook | Biçim | Amaç |
| ---- | ----- | ---- |
| `useQuery` | bağımsız veya proxy | Bir servis metodundan önbellekli veri çekme |
| `useMutation` | bağımsız veya proxy | Geçersiz kılma + iyimser güncellemelerle değişiklik çağrısı |
| `useInfiniteQuery` | bağımsız | Sayfalı / imleç (cursor) tabanlı sorgular |
| `useQueries` | bağımsız | Paralel sorgular — aynı anda birden fazla, isteğe bağlı `combine` |
| `useSubscription` | bağımsız | React durumuna eşitlenen canlı olay aboneliği |
| `useService` | — | Metot bazında `.call` / `.useQuery` / `.useMutation` sunan tipli servis proxy'si |
| `createServiceHook` | — | Bir servis adıyla kısmi uygulanmış (curried) `useService` |

Ek bağlam (context) hook'ları:

| Hook | Amaç |
| ---- | ---- |
| `useNetronClient` / `useNetronClientSafe` | Bağlamdan ham istemciye erişim |
| `useNetronConnection` | Reaktif bağlantı durumu |
| `useDefaults` | Sağlayıcı düzeyindeki varsayılanları okuma |
| `useHydration` | SSR hidrasyon durumu |

> **Proxy ve bağımsız (standalone) kullanım.** `useService` proxy'si
> her metot için `.call`, `.useQuery` ve `.useMutation` sunar.
> `useInfiniteQuery`, `useQueries` ve `useSubscription` ise
> **bağımsız hook'lardır** — proxy üzerinde metot olarak bulunmazlar. Bunları
> doğrudan çağırın ve `queryKey` / `queryFn` (veya `event`) değerlerini
> kendiniz oluşturun.

## `useQuery` — temel araç {#usequery--the-workhorse}

Tipli proxy aracılığıyla (önerilen — konumsal bir argüman
dizisi geçirin; seçeneklerde `queryKey`/`queryFn` belirtilmez çünkü proxy
bunları sağlar):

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

### Sorgu seçenekleri {#query-options}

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

### Önbellek anahtarı {#cache-key}

Proxy biçiminde anahtar `[service, method, ...args]` şeklindedir. Aynı
sorguyu çağıran iki bileşen veriyi paylaşır; tek bir geçersiz kılma (invalidation)
ikisini de yeniler. Bağımsız biçimde ise `queryKey`'i
doğrudan siz sağlarsınız.

### `keepPreviousData` {#keeppreviousdata}

`queryKey` değiştiğinde (sayfalama, filtreleme, seçim değiştirme),
yeni anahtar yüklenirken ekranı yükleniyor durumuna sıfırlamak yerine
önceki anahtarın verisini göstermeye devam edin. Aktarılan bu
işleme (render) `isPreviousData: true` ile işaretlenir:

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

Yeni anahtar çözümlendiğinde `isPreviousData` tekrar `false` olur.
`useQuery`, `useInfiniteQuery` üzerinde ve `useQueries` içinde sorgu bazında desteklenir.

## `useMutation` — yazma işlemleri için {#usemutation--for-writes}

Proxy aracılığıyla (`mutationFn` otomatik olarak sağlanır;
`mutate`'in argümanı metodun argümanıdır):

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
| `mutate(variables)` | Ateşle-ve-unut (fire-and-forget) mutasyonu |
| `mutateAsync(variables)` | Sonucun bir `Promise`'ini döndürür |
| `isLoading` | Şu anda çalışıyor (`isPending` **değil**) |
| `isIdle` / `isSuccess` / `isError` | Durum bayrakları |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | Sonuç, hata, son değişkenler |
| `context` | `onMutate`'ten döndürülen değer |
| `reset()` | Durumu sıfırlayıp boşta (idle) durumuna döndürür |

Seçenekler: `mutationFn` (yalnızca bağımsız biçimde), `mutationKey`, `onMutate`,
`onSuccess(data, variables, context)`, `onError(error, variables,
context)`, `onSettled(data, error, variables, context)`, `retry`,
`retryDelay` ve `invalidateQueries: QueryKey[]` (başarı durumunda
geçersiz kılınır).

### İyimser güncellemeler {#optimistic-updates}

Önbelleğe doğrudan okuma/yazma (`get` / `set`) için
`client.getQueryCache()` üzerinden erişilir ve istemcinin kendisi
`*Queries` yardımcılarını (`cancelQueries`, `invalidateQueries`) sunar:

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

## `useSubscription` — canlı veri {#usesubscription--live-data}

`useSubscription`, **bağımsız, olay tabanlı** bir hook'tur (servis proxy'si
üzerinde bir metot değildir). WebSocket üzerinden iletilen adlandırılmış
bir sunucu olayına abone olun:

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

`SubscriptionResult`: `data` (en son öğe), `history` (alınan
öğeler, en fazla 100 ile sınırlı), `isConnected`, `isSubscribed`, `error`,
`unsubscribe()`, `resubscribe()`, `clearHistory()`. Seçenekler:
`event` (zorunlu), `filter`, `transform`, `buffer` (`{ size,
timeout, strategy }`), `enabled`, `onData`, `onError`, `onConnect`,
`onDisconnect`. React abonelik yöneticisi, WebSocket yeniden bağlandıktan sonra olayları yeniden kaydeder.
Kaçırılan olayları servisin imlecinden (cursor) veya yeni bir anlık görüntüden (snapshot) kurtarın.

## `useInfiniteQuery` — sayfalama {#useinfinitequery--pagination}

Bağımsız hook. `queryKey`, tipli `pageParam` alan bir `queryFn`,
`getNextPageParam` ve `initialPageParam` sağlayın:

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
`isSuccess`, `isPreviousData`, `refetch()`. Seçenekler ayrıca
`getPreviousPageParam`, `staleTime`, `cacheTime`, `enabled`,
`retry`, `onSuccess(data)` / `onError`, ek olarak `suspense`,
`useErrorBoundary` ve `keepPreviousData` (`useQuery` ile aynı anlambilim) kabul eder.

> Sonsuz sorgu tipleri (`InfiniteQueryOptions`,
> `InfiniteQueryResult`, `InfiniteData`,
> `InfiniteQueryFunctionContext`) paket kökünden dışa aktarılır.

## `useQueries` — paralel okumalar {#usequeries--parallel-reads}

Bağımsız hook. Her girdi **tam bir sorgu yapılandırmasıdır** (`queryKey`
+ `queryFn` ve sorgu bazındaki diğer seçenekler) — `{ service, method, args }`
biçiminde değildir. İsteğe bağlı bir `combine`, sonuçları
özel bir değere indirger:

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

Her girdi bir `QueryObserverResult<T>`'dir (`isPreviousData` dahil
`QueryResult` ile aynı biçimde); tüm sorgular paralel çalışır. `suspense`,
`useErrorBoundary` ve `keepPreviousData` **sorgu bazında** dikkate alınır.

## Suspense + hata sınırları {#suspense--error-boundaries}

`useSuspenseQuery` diye bir hook **yoktur**. Suspense, mevcut hook'larda
bir **seçenektir** — `suspense: true` hook'un devam eden getirme işlemini (fetch)
fırlatmasını sağlar, böylece en yakın `<Suspense>` sınırı veri çözümlenene
kadar yedek (fallback) içeriğini gösterir:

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

`useErrorBoundary`, bir sorgu hatasını `error` içinde döndürmek yerine
en yakın React hata sınırına yeniden fırlatır. Seçici yükseltme için
bir boolean veya `(error) => boolean` yüklemi (predicate) alır:

```tsx
useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => err.status >= 500,   // escalate only server errors
});
```

Hem `suspense` hem de `useErrorBoundary`, `useQuery`,
`useInfiniteQuery` üzerinde ve `useQueries` içinde sorgu bazında desteklenir. (`suspense`
açık olduğunda, sorgu hataları otomatik olarak hata sınırına yükseltilir.)

## `useService` — tipli proxy {#useservice--typed-proxy}

Önerilen giriş noktasıdır. Her metodun `.call`, `.useQuery` ve
`.useMutation` sunduğu bir proxy döndürür:

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

Tipler içe aktarılan arayüzden akar — şema eşitleme yok,
kod üretimi (codegen) yok, biçim sapması yok. (`useInfiniteQuery`, `useQueries` ve
`useSubscription` bağımsızdır — kendi bölümlerine bakın.)

### Özel servis hook'u {#custom-service-hook}

```tsx
import { createServiceHook } from '@omnitron-dev/netron-react';

export const useUsers = createServiceHook<UserService>('users');

function Component() {
  const users = useUsers();
  const { data } = users.getUser.useQuery([id]);
}
```

`createServiceHook(name, defaultOptions?)`, bir servis adıyla kısmi uygulanmış
(curried) `useService`'tir — birçok bileşenin aynı servise bağlandığı
durumlarda kullanışlıdır.

## Kimlik doğrulama {#authentication}

`@omnitron-dev/netron-react/auth` bir kimlik doğrulama bağlamı + rota
korumaları sağlar. Sağlayıcıyı bir `config` bloğu ve gerçek oturum açma işlemini
gerçekleştiren (ör. Netron auth core-task'ınızı çalıştırarak) ve bir
`AuthResult` döndüren `onLogin` işleyicisi ile yapılandırın:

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

`useAuth()`, `{ isAuthenticated, user, login, logout,
refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole,
hasAllRoles }` döndürür. (`useUser`, `useIsAuthenticated` ve
`useAuthRequired` kolaylık seçicileridir.)

### Korumalar {#guards}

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

Dışa aktarılan korumalar: `AuthGuard`, `GuestGuard`, `RoleGuard`,
`PermissionGuard`, `Show`, `Hide`.

## Çoklu arka uç desteği {#multi-backend-support}

Uygulama birden fazla Netron sunucusuyla konuştuğunda — örneğin biri
kimlik, biri medya, biri analitik için — (**netron-browser**'dan)
`createMultiBackendClient` + `MultiBackendProvider` kullanın:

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

`MultiBackendClientOptions` ayrıca `defaultBackend` ve bir
`shared` bloğu (tüm arka uçlara uygulanan zaman aşımı / üstbilgiler / kimlik doğrulama)
kabul eder; `routing` ise `patterns` ve açık `services` eşlemelerini destekler.

### Arka uç farkındalıklı hook'lar {#backend-aware-hooks}

| Hook | Amaç |
| ---- | ---- |
| `useBackend(name)` | Ada göre tipli arka uç istemcisini alır |
| `useBackendConnectionState(name)` | Arka uç bazında bağlantı durumu |
| `useBackendService(backend, service)` | Belirli bir arka uçtan tipli servis |
| `useBackendQuery(backend, query)` | Belirli bir arka uca karşı sorgu |
| `useBackendMutation(backend, mutation)` | Belirli bir arka uca karşı mutasyon |
| `useAllBackendsConnected()` | Yalnızca tüm arka uçlar bağlıysa `true` |
| `useAnyBackendConnected()` | En az bir arka uç bağlıysa `true` |

### Arka uç farkındalıklı bileşenler {#backend-aware-components}

Tek bir adlandırılmış arka uç, bir zorunlu arka uç grubu ve bir yük devretme (failover) çifti içeren çalışan bir örnek için [bağlantı farkındalıklı işleme](./multi-backend.md#connection-aware-rendering) bölümüne bakın.

## Bağlantı farkındalıklı işleme (tek arka uç) {#connection-aware-rendering-single-backend}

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

**İstemci**, genel kapsamlı önbellek işlemlerini sunar; `QueryCache` ise (`client.getQueryCache()` aracılığıyla) anahtar bazında okuma/yazma işlemlerini sunar.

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
| `invalidateQueries(filters?)` | Eşleşen sorguları bayat (stale) olarak işaretler; abone olan bileşenler yeniden veri çeker |
| `removeQueries(filters?)` | Eşleşen sorguları önbellekten kaldırır |
| `cancelQueries(filters?)` | Eşleşen devam eden sorguları iptal eder |
| `prefetchQuery(queryKey, fetcher, { staleTime? })` | Bileşen render edilmeden önbelleği ısıtır (devam eden sorgularla tekilleştirme yapar) |
| `clear()` | Her şeyi temizler |
| `getQueryCache()` / `getMutationCache()` | Alttaki önbellek örneklerini döndürür |
| `getQueryState(queryKey)` | Bir sorgunun tam durumunu okur |
| `dehydrate()` / `hydrate(state)` | SSR desteği (aşağıya bakın) |

`QueryCache` metotları (`onMutate` içinde doğrudan okuma/yazma için):

| Metot | Etki |
| ----- | ---- |
| `get(queryKey)` | Abone olmadan önbellekteki veriyi okur |
| `set(queryKey, data, staleTime?)` | Önbelleğe yazar |
| `invalidate(queryKey)` | Tek bir anahtarı bayat (stale) olarak işaretler |
| `remove(queryKey)` | Tek bir anahtarı kaldırır |
| `findAll(filters?)` | Eşleşen sorguları listeler |
| `cancelAll(filters?)` | Eşleşen devam eden sorguları iptal eder |
| `subscribe(queryKey, observer, cacheTime?)` | Düşük seviyeli değişiklik aboneliği |

Filtreler yalın bir anahtar dizisi **değil**, bir `QueryFilters` nesnesidir: `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`. Varsayılan olarak kısmi anahtar eşleştirmesi uygulanır:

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

SSR modu için istemci yapılandırmasında `ssr: { enabled: true, dehydrateTimeout? }` seçeneğini ayarlayın. `useHydration()`, ilk render'da hidrasyon uyuşmazlığından (hydration mismatch) kaçınması gereken bileşenler için hidrasyon bayrağını sunar.

## Durum yönetimi {#state-management}

`netron-react` genel amaçlı bir durum yönetimi kütüphanesi **içermez**. (Daha önce dışa aktarılmayan `state/` atom modülü kaldırılmıştır; `@omnitron-dev/netron-react/state` alt yolu yoktur.) Yerel arayüz durumu için React'ın kendi temel yapılarını kullanın; uygulama düzeyindeki store'lar için `@omnitron-dev/prism/state` içinden Prism'in `createPrismStore` / `createPersistedStore` (sürüm farkındalıklı kalıcılık) yardımcılarını tercih edin. Sunucu durumu ayrı bir store'a değil, sorgu önbelleğine aittir.

## Geliştirici araçları {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **İskeleti oluşturuldu, henüz render edilmiyor.** `NetronDevtools` şu anda yalnızca `null` döndüren bir yer tutucudur (tam panel implementasyonu henüz tamamlanmamıştır). `/devtools` alt yolu ayrıca günlükleme yardımcılarını (`setLogger`, `getLogger`, `setLogLevel`, `log`) ve `DevToolsConfig` tipini dışa aktarır. Henüz görsel bir geliştirici araçları paneline bel bağlamayın.

## Test etme {#testing}

`@omnitron-dev/netron-react/test`, bellek içi bir test sağlayıcısı ve mock yardımcıları sunar (gerçek WebSocket / fetch kullanılmaz):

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

`TestNetronProvider`, kendisinden bir istemci oluşturduğu `testConfig` prop'unu veya `createTestClient` ile kendi oluşturduğunuz bir `client` prop'unu alır — `services` prop'u yoktur. Mock'lar `service.method` çifti üzerinden eşleştirilir ve **statik** bir `response` ya da fırlatılan bir `error` ile yanıt verir; `delay` mock bazındadır, `defaultDelay` ise varsayılan yedek değerdir. Çağrı bazlı fonksiyon biçimi bulunmadığından, yanıtı argümanlara göre değişmesi gereken bir mock'u burada değil, elle oluşturulmuş bir istemcide tanımlamalısınız.

`createMockService<T>(implementations)` ayrı bir araçtır ve **tek** bir argüman alır — dinamik olabilen metot implementasyonlarını içeren bir nesne. Bir servis örneğinin beklendiği yere enjekte edilmek üzere düz bir stub nesnesi döndürür; sağlayıcıya herhangi bir kayıt yapmaz.

Hook'lar için `createWrapper(client?, testConfig?)`, aynı sağlayıcıyı saran bir `renderHook` sarmalayıcısı döndürür.

Ayrıca şunlar da dışa aktarılır: `createTestClient`, sorgu yardımcıları `waitForQuery` / `createQueryKey`, doğrulama yardımcıları `expectLoading` / `expectSuccess` / `expectError` ve zamanlayıcı araçları `advanceTimersAndFlush` / `nextTick`.

## Alt yollar {#subpaths}

Paket yalnızca şu giriş noktalarını dışa aktarır:

| Alt yol | İçerik |
| ------- | ------ |
| `@omnitron-dev/netron-react` | Kök — istemci, sağlayıcı, tüm hook'lar, önbellek sınıfları, çoklu arka uç (multi-backend), bağlam hook'ları |
| `@omnitron-dev/netron-react/hooks` | Yalnızca hook'lar (`useQuery`, `useMutation`, …) |
| `@omnitron-dev/netron-react/cache` | `QueryCache`, `MutationCache`, `SubscriptionManager`, anahtar yardımcıları |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`, `useAuth`, korumalar (`AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`) |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools` (yer tutucu) + günlükleme yardımcıları |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`, `createMockService`, test araçları |

`NetronReactClient`, `MultiBackendProvider`, çoklu arka uç hook'ları ve `useService` **kök** giriş noktasında yer alır — `/core`, `/service`, `/multi-backend` veya `/state` alt yolları yoktur.

## En iyi uygulamalar {#best-practices}

- **Ham `useQuery` yerine `useService` tercih edin.** Tipler doğrudan arayüzden akar; yeniden düzenlemeler (refactor) güvenli olur.
- **Her arka uç için tek bir istemci kullanın.** İstemcileri uzun ömürlü singleton'lar olarak ele alın; her render'da yeniden oluşturmak önbelleği ve bağlantıyı yok eder.
- **Mantıklı olan en geniş filtreyle geçersiz kılın.** Birden fazla görünümü etkileyen mutasyonlar, en geniş ortak önekte `invalidateQueries({ queryKey })` çağırmalıdır.
- **Alt dilimleri çıkarmak için `select` kullanın.** `data`'nın yalnızca bir kısmı değiştiğinde gereksiz yeniden render'ları azaltır.
- Anahtarlar arasında geçiş yaparken arayüzün boş yanıp sönmesini önlemek amacıyla sayfalama ve filtreleme için **`keepPreviousData`** kullanın.
- Hızlı geri bildirim için **iyimser güncellemeler (optimistic updates)** kullanın; `onError` içinde geri alın; `onSettled` içinde geçersiz kılın.
- Koşullu sorgular için **`enabled: false`** kullanın — bileşenden erken dönüş yapmaktan daha iyidir (önbelleği ve hook sırasını korur).

## Kaçınılması gereken yaklaşımlar {#anti-patterns}

- **Döngü veya koşullu ifadeler içinde `useQuery` çağırmak.** React hook kurallarına aykırıdır; dinamik bir küme için `useQueries` kullanın.
- **Sorgu sonuçlarını bileşen durumunda (state) saklamak.** Önbellek paylaşımını boşa çıkarır; bunun yerine doğrudan önbellekten okuyun.
- **`useSuspenseQuery` hook'unu aramak.** Böyle bir hook yoktur; `useQuery`'ye `suspense: true` parametresini geçin.
- **`invalidateQueries`'e yalın bir anahtar dizisi geçmek.** Bu metot bir `QueryFilters` nesnesi alır: `{ queryKey: [...] }`.
- **Sağlayıcı yeniden denemesi üzerine özel yeniden deneme eklemek.** Çift katmanlı yeniden denemeler hata yükünü katlar.
- **Her rota için `<MultiBackendProvider>` bağlamak.** Bu uygulama düzeyinde bir durumdur; yalnızca kök bileşende bir kez bağlayın.
- Sunucu olayı yayınladığında **`useSubscription` yerine yoklama (polling) kullanmak**. Abonelikler daha düşük maliyetli ve daha hızlı tepki verir.

## Ayrıca bakınız {#see-also}

- [netron-browser](./browser.md) — alttaki aktarım katmanı
- [Önbellekleme](./caching.md) — önbellek iç yapısı + geçersiz kılma
- [SSR](./ssr.md) — sunucu tarafı render + hidrasyon
- [Test etme](./testing.md) — test sağlayıcısı + mock'lar
- [Çoklu arka uç](./multi-backend.md) — çoklu sunucu yönlendirmesi
- [Prism](../prism/index.md) — bu hook'larla eşleşen arayüz bileşenleri
- [Ön uç genel bakış](../overview.md) — üç paketli genel mimari
