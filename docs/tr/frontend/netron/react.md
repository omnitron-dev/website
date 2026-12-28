---
sidebar_position: 4
id: "tr/frontend/netron/react"
slug: "/tr/docs/frontend/netron/react"
title: "netron-react — React Bağlamaları"
description: "Netron RPC için üretime hazır React bağlamaları — tür güvenli hook'lar, çoklu backend ve kimlik doğrulama."
locale: "tr"
canonicalId: "frontend/netron/react"
canonicalSha256: "03f0acc9acf86184"
---

# netron-react {#netron-react}

`@omnitron-dev/netron-react`, [netron-browser](./browser.md) üzerinde yer alan
**isteğe bağlı React katmanıdır**. React 18+ / 19 bağlamalarını sağlar:
sorgular, mutasyonlar, abonelikler ve sonsuz sorgular (infinite queries) için
tür güvenli hook'lar; bir sorgu + mutasyon önbelleği; çoklu backend desteği;
rota korumalı (route guards) bir kimlik doğrulama sistemi ve devtools altyapısı.

> **Yalnızca önyüzünüzde React kullanıyorsanız kurun.** Vue / Svelte / Solid /
> Angular / Lit / saf JS için doğrudan [`netron-browser`](./browser.md) paketini
> kullanın ve çağrıları kendi çerçevenizin reaktiflik ilkel yapılarıyla sarmalayın.
>
> **`@omnitron-dev/titan/netron` adresindeki sunucu tarafı Netron ile
> karıştırmayın** — o, Titan çatısının bir parçasıdır. Bu paket sunucuyu
> `netron-browser` üzerinden tüketir.

Bir React Server Component uygulamasında, Netron istemcisini sağlayıcıyı (provider)
işleyen istemci bileşeninin içinde oluşturun. Yayınlanan paketteki kök, hook'lar,
kimlik doğrulama ve React test giriş noktaları istemci yönergesini korur.
Sunucu tarafı kodu doğrudan `@omnitron-dev/netron-react/cache` modülünü içe
aktarabilir ve CommonJS tüketicileri ESM tüketicileriyle aynı
`@omnitron-dev/netron-protocol` dışa aktarımlarını (`TitanError`, `ErrorCode`,
`isRetryableError`) çözümler.

`packages/netron-react/src/` üzerinde doğrulanmıştır (üç sorgu hook'unun
tamamında veri katmanı eşdeğerdir; harici bir veri çekme bağımlılığı yoktur).

```bash
pnpm add @omnitron-dev/netron-react @omnitron-dev/netron-browser
```

`netron-browser` bir eş bağımlılıktır (peer dependency) — ikisini birden kurun.

## Sağlayıcı {#provider}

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

`new NetronReactClient(config)` ve `createNetronClient(config)` fabrika
fonksiyonu aynı React istemcisini döndürür. Netron WebSocket dinleyicisine
sahip bir uç nokta için `'websocket'` kullanın. Yalnızca React'e özgü olan
`'auto'` varsayılanı sunucuda HTTP'yi başlatır. Tarayıcıda ise HTTP'yi
başlatmadan önce WebSocket el sıkışmasını tamamlaması gerekir. Bkz.
[aktarım seçimi](./transports.md#react-transport-selection).

> Yapılandırma alan adları birebirdir: adı `cacheTime` şeklindedir (`gcTime` değil)
> ve `retry` düz bir sayı **veya** bir `RetryConfig` nesnesi
> (`{ attempts, initialDelay?, maxDelay?, backoff?, retryCondition? }`)
> kabul eder — `maxAttempts` diye bir alan yoktur. `defaults` ise
> `{ queryOptions: … }` şeklinde değil, düz bir nesnedir.

## Bir bakışta hook'lar {#hooks-at-a-glance}

| Hook | Biçim | Amaç |
| ---- | ---- | ------- |
| `useQuery` | bağımsız veya proxy | Bir servis metodundan önbellekli veri çekme |
| `useMutation` | bağımsız veya proxy | Geçersiz kılma (invalidation) + iyimser güncellemelerle mutasyon çağrısı |
| `useInfiniteQuery` | bağımsız | Sayfalı / imleç (cursor) tabanlı sorgular |
| `useQueries` | bağımsız | Paralel sorgular — aynı anda birden fazla, isteğe bağlı `combine` |
| `useSubscription` | bağımsız | React durumuna senkronize edilen canlı olay aboneliği |
| `useService` | — | Metot başına `.call` / `.useQuery` / `.useMutation` içeren tür güvenli servis proxy'si |
| `createServiceHook` | — | Bir servis adıyla önceden bağlanmış (curried) `useService` |

Ayrıca bağlam (context) hook'ları:

| Hook | Amaç |
| ---- | ------- |
| `useNetronClient` / `useNetronClientSafe` | Bağlamdan ham istemciye erişim |
| `useNetronConnection` | Reaktif bağlantı durumu |
| `useDefaults` | Sağlayıcı düzeyindeki varsayılanları okuma |
| `useHydration` | SSR hidrasyon durumu |

> **Proxy vs. bağımsız (standalone).** `useService` proxy'si metot başına
> `.call`, `.useQuery` ve `.useMutation` sunar. `useInfiniteQuery`, `useQueries`
> ve `useSubscription` **bağımsız hook'lardır** — proxy üzerinde metot olarak
> bulunmazlar. Bunları doğrudan çağırın ve `queryKey` / `queryFn` (veya
> `event`) değerlerini kendiniz oluşturun.

## `useQuery` — temel yapı taşı {#usequery--the-workhorse}

Tür güvenli proxy üzerinden (önerilen — konumsal argüman dizisi geçin;
proxy bunları sağladığı için seçeneklerde `queryKey`/`queryFn` yer almaz):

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

Yeniden denemeler varsayılan olarak 3 denemedir ve kesin sınır olarak
`MAX_RETRIES = 10` ile kısıtlanmıştır. Yeniden denenemeyen hatalarda
(`retryable === false`, `QueryCapacityError` dahil), iptal/durdurma
hatalarında, kimlik doğrulama hatalarında veya yeniden denenemeyen HTTP
durumlarında (`ErrorCode.TOO_EARLY` ve yeniden denenebilir kodlar hariç)
yeniden deneme derhal durdurulur. Bir sunucu yeniden deneme penceresi
(`retryAfterMs` veya `details.retryAfter`) döndürdüğünde, yeniden deneme
gecikmesi geri çekilme (backoff) gecikmesi ile sunucu penceresinden büyük
olanını esas alır ve gereken bekleme süresi `maxDelay` değerini veya
zamanlayıcı sınırını (`2_147_483_647` ms) aşarsa derhal reddeder. Aralıklı
yoklama (interval polling), halihazırda çekilmekte olan anahtarları atlar
ve `refetchIntervalInBackground: true` ayarlanmadıkça gizli sekmelerde
duraklatılır.

### Önbellek anahtarı {#cache-key}

Proxy biçiminde anahtar `[service, method, ...args]` şeklindedir. Aynı
sorguyu çağıran iki bileşen veriyi paylaşır; tek bir geçersiz kılma
(invalidation) her ikisini de yeniler. Bağımsız biçimde ise `queryKey`
değerini doğrudan siz sağlarsınız.

### `keepPreviousData` {#keeppreviousdata}

`queryKey` değiştiğinde (sayfalama, filtreleme, seçim değiştirme), yenisi
yüklenirken yükleme durumuna geçip ekranı boşaltmak yerine önceki anahtarın
verisini göstermeye devam eder. Taşınan bu işleme (render) `isPreviousData: true`
bayrağıyla işaretlenir:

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

Yeni anahtar çözümlendiğinde `isPreviousData` değeri `false` olur.
`useQuery`, `useInfiniteQuery` ve `useQueries` içinde sorgu bazında
desteklenir. Yetkisiz bir görünüm yüklenirken önceki bir yetkilinin anlık
görüntüsünün görüntülenmemesi için hesap veya yetki sınırlarını geçerken
`keepPreviousData` seçeneğini devre dışı bırakın (bkz.
[Önbellekleme — hesap ve yetki sınırları](./caching.md#account-and-permission-boundaries)).

## `useMutation` — yazma işlemleri için {#usemutation--for-writes}

Proxy üzerinden (`mutationFn` otomatik olarak sağlanır; `mutate`
çağrısının argümanı, metodun kendi argümanıdır):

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
| ----- | ------- |
| `mutate(variables)` | Ateşle ve unut (fire-and-forget) mutasyonu |
| `mutateAsync(variables)` | Sonucun bir `Promise` nesnesini döndürür |
| `isLoading` | Şu anda çalışıyor (`isPending` **değildir**) |
| `isIdle` / `isSuccess` / `isError` | Durum bayrakları |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | Sonuç, hata, son değişkenler |
| `context` | `onMutate` çağrısından dönen değer |
| `reset()` | Durumu temizleyip boşta (idle) durumuna döndürür |

Seçenekler: `mutationFn` (yalnızca bağımsız biçimde), `mutationKey`,
`onMutate`, `onSuccess(data, variables, context)`,
`onError(error, variables, context)`, `onSettled(data, error, variables, context)`,
`retry`, `retryDelay` ve `invalidateQueries: QueryKey[]` (başarılı olduğunda
geçersiz kılınır).

### İyimser güncellemeler {#optimistic-updates}

Önbelleğe doğrudan okuma/yazma (`get` / `set`) için `client.getQueryCache()`
üzerinden ulaşılır ve istemcinin kendisi `*Queries` yardımcılarını
(`cancelQueries`, `invalidateQueries`) sunar:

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
üzerinde bir metot değildir). WebSocket üzerinden iletilen adlandırılmış bir
sunucu olayına abone olun:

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

`SubscriptionResult`: `data` (en son öğe), `history` (alınan öğeler, 100 ile
sınırlıdır), `isConnected`, `isSubscribed`, `error`, `unsubscribe()`,
`resubscribe()`, `clearHistory()`. Seçenekler: `event` (zorunlu), `filter`,
`transform`, `buffer` (`{ size, timeout, strategy }`), `enabled`, `onData`,
`onError`, `onConnect`, `onDisconnect`. React abonelik yöneticisi, WebSocket
yeniden bağlandıktan sonra olayları tekrar kaydeder. Kaçırılan olayları
servisin imlecinden (cursor) veya yeni bir anlık görüntüden (snapshot)
kurtarabilirsiniz.

## `useInfiniteQuery` — sayfalama {#useinfinitequery--pagination}

Bağımsız hook. `queryKey`, tiplenmiş `pageParam` alan bir `queryFn`,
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

`InfiniteQueryResult`: `data` (`{ pages, pageParams }`), `fetchNextPage()` /
`fetchPreviousPage()`, `hasNextPage` / `hasPreviousPage`, `isFetching` /
`isFetchingNextPage` / `isFetchingPreviousPage`, `status`, `isLoading` /
`isError` / `isSuccess`, `isPreviousData`, `refetch()`. Seçenekler ayrıca
`getPreviousPageParam`, `staleTime`, `cacheTime`, `enabled`, `retry`,
`onSuccess(data)` / `onError` ile `suspense`, `useErrorBoundary` ve
`keepPreviousData` (`useQuery` ile aynı anlambilime sahiptir) alanlarını da
kabul eder.

> Sonsuz sorgu tipleri (`InfiniteQueryOptions`, `InfiniteQueryResult`,
> `InfiniteData`, `InfiniteQueryFunctionContext`) paket kökünden dışa
> aktarılır.

## `useQueries` — paralel okumalar {#usequeries--parallel-reads}

Bağımsız hook. Her girdi **eksiksiz bir sorgu yapılandırmasıdır** (`queryKey` +
`queryFn` ve isteğe bağlı sorgu bazlı seçenekler) — `{ service, method, args }`
biçiminde değildir. İsteğe bağlı bir `combine`, sonuçları özel bir değere
indirger:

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

Her girdi bir `QueryObserverResult<T>` nesnesidir (`isPreviousData` dahil olmak
üzere `QueryResult` ile aynı yapıdadır); tüm sorgular paralel olarak tetiklenir.
`suspense`, `useErrorBoundary` ve `keepPreviousData` seçenekleri **sorgu bazında**
uygulanır.

## Suspense + hata sınırları {#suspense--error-boundaries}

`useSuspenseQuery` diye bir hook **yoktur**. Suspense, mevcut hook'larda bir
**seçenektir** — `suspense: true` ayarı, veri çözümlenene kadar en yakın
`<Suspense>` sınırının yedek (fallback) içeriğini göstermesi için hook'un
devam eden çekme işlemini fırlatmasını sağlar:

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

`useErrorBoundary`, bir sorgu hatasını `error` içinde döndürmek yerine en yakın
React hata sınırına (error boundary) yeniden fırlatır. Seçici yönlendirme için
bir boolean veya `(error) => boolean` yüklemi (predicate) alır:

```tsx
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => (errorStatus(err) ?? err.httpStatus ?? 0) >= 500, // escalate only server errors
});
```

Hem `suspense` hem de `useErrorBoundary`, `useQuery`, `useInfiniteQuery` ve
`useQueries` içinde sorgu bazında desteklenir. (`suspense` açık olduğunda sorgu
hataları otomatik olarak hata sınırına yükseltilir.)

## `useService` — tür güvenli proxy {#useservice--typed-proxy}

Önerilen giriş noktasıdır. Her metodun `.call`, `.useQuery` ve `.useMutation`
sunduğu bir proxy döndürür:

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

Tipler doğrudan içe aktarılan arayüzden akar — şema senkronizasyonu yok, kod
üretimi (codegen) yok, yapı sapması (shape drift) yok. (`useInfiniteQuery`,
`useQueries` ve `useSubscription` bağımsızdır — ilgili bölümlerine bakın.)

### Özel servis hook'u {#custom-service-hook}

```tsx
import { createServiceHook } from '@omnitron-dev/netron-react';

export const useUsers = createServiceHook<UserService>('users');

function Component() {
  const users = useUsers();
  const { data } = users.getUser.useQuery([id]);
}
```

`createServiceHook(name, defaultOptions?)`, bir servis adıyla önceden bağlanmış
(curried) `useService` fonksiyonudur — birçok bileşenin aynı servisi çağırdığı
durumlarda kullanışlıdır.

## Kimlik doğrulama {#authentication}

`@omnitron-dev/netron-react/auth`, bir kimlik doğrulama bağlamı + rota
korumaları (route guards) sağlar. Sağlayıcıyı bir `config` bloğu ve gerçek
oturum açma işlemini gerçekleştiren (ör. Netron kimlik doğrulama çekirdek
görevini çalıştırarak) ve bir `AuthResult` döndüren `onLogin` işleyicisiyle
yapılandırın:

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

`useAuth()`, `{ isAuthenticated, user, login, logout, refresh,
getAuthHeaders, hasRole, hasPermission, hasAnyRole, hasAllRoles }` döndürür.
(`useUser`, `useIsAuthenticated` ve `useAuthRequired` kolaylık sağlayan seçicilerdir.)
`AuthProvider`, `AuthenticationClient` üzerindeki `cross-tab-sync` olaylarını
dinler ve `user.roles` ile `user.permissions` değerlerini doğrudan
`AuthContext.roles` / `permissions` üzerinden çıkarır.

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

Dışa aktarılan korumalar: `AuthGuard`, `GuestGuard`, `RoleGuard`,
`PermissionGuard`, `Show`, `Hide`.

## Çoklu backend desteği {#multi-backend-support}

Uygulama birden fazla Netron sunucusuyla konuştuğunda — örneğin biri kimlik,
biri medya, biri analitik için — `createMultiBackendClient` (**netron-browser**
paketinden) + `MultiBackendProvider` kullanın:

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

`MultiBackendClientOptions` ayrıca `defaultBackend` ve bir `shared` bloğu
(tüm backend'lere uygulanan zaman aşımı / üstbilgiler / kimlik doğrulama) kabul
eder; `routing` ise `patterns` ve açık `services` eşlemelerini destekler.

### Backend farkındalıklı hook'lar {#backend-aware-hooks}

| Hook | Amaç |
| ---- | ------- |
| `useBackend(name)` | Ada göre tiplenmiş backend istemcisini al |
| `useBackendConnectionState(name)` | Backend bazlı bağlantı durumu |
| `useBackendService(backend, service)` | Belirli bir backend'den tiplenmiş servis |
| `useBackendQuery(backend, query)` | Belirli bir backend'e karşı sorgu |
| `useBackendMutation(backend, mutation)` | Belirli bir backend'e karşı mutasyon |
| `useAllBackendsConnected()` | Yalnızca tüm backend'ler bağlıysa true |
| `useAnyBackendConnected()` | En az biri bağlıysa true |

### Backend farkındalıklı bileşenler {#backend-aware-components}

Tek bir adlandırılmış backend, zorunlu backend grubu ve bir yük devretme
(failover) çifti içeren çalışan bir örnek için
[bağlantı farkındalıklı işleme](./multi-backend.md#connection-aware-rendering)
bölümüne bakın.

## Bağlantı duyarlı render (tek arka uç) {#connection-aware-rendering-single-backend}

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

**İstemci** (`client`), genel kapsamlı önbellek işlemlerini sunar;
`QueryCache` ise (`client.getQueryCache()` aracılığıyla) anahtar bazlı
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

İstemci yöntemleri:

| Yöntem | Etki |
| ------ | ------ |
| `invalidateQueries(filters?)` | Eşleşen sorguları bayat (stale) olarak işaretler; abone bileşenler yeniden veri çeker |
| `removeQueries(filters?)` | Eşleşen sorguları önbellekten kaldırır |
| `cancelQueries(filters?)` | Devam eden eşleşen sorguları iptal eder |
| `prefetchQuery(queryKey, (signal) => ..., { staleTime? })` | Render etmeden önbelleği ısıtır (devam eden sorgularla tekilleştirme yapar; okuma kuyruğu doluysa atlar) |
| `resetQueryScope()` / `getQueryScopeRevision()` | Sorgu + mutasyon önbelleklerini temizler ve kapsam revizyonunu artırır; böylece `<NetronProvider>` yeniden bağlanmadan gözlemcileri (observer) yeniden bağlar |
| `clear()` | Her şeyi temizler |
| `getQueryCache()` / `getMutationCache()` | Altta yatan önbellekler (`getQueryCache().getReadStats()` toplu okuma kabul sayaçlarını döndürür) |
| `getQueryState(queryKey)` | Bir sorgunun tam durumunu okur |
| `dehydrate()` / `hydrate(state)` | SSR (aşağıya bakın) |

`QueryCache` yöntemleri (`onMutate` içinde doğrudan okuma/yazma işlemleri için):

| Yöntem | Etki |
| ------ | ------ |
| `get(queryKey)` | Abone olmadan önbellekteki veriyi okur |
| `set(queryKey, data, staleTime?)` | Önbelleğe yazar |
| `invalidate(queryKey)` | Tek bir anahtarı bayat (stale) olarak işaretler |
| `remove(queryKey)` | Tek bir anahtarı kaldırır |
| `findAll(filters?)` | Eşleşen sorguları listeler |
| `cancelAll(filters?)` | Devam eden eşleşen sorguları iptal eder |
| `subscribe(queryKey, observer, cacheTime?)` | Düşük seviyeli değişiklik aboneliği |

Filtreler düz bir anahtar dizisi **değil**, bir `QueryFilters` nesnesidir — `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`. Varsayılan olarak kısmi anahtar eşleştirme uygulanır:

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

SSR modu için istemci yapılandırmasında `ssr: { enabled: true, dehydrateTimeout? }`
ayarlayın. `useHydration()`, ilk render'da hidrasyon uyumsuzluğundan kaçınması
gereken bileşenler için hidrasyon bayrağını dışa aktarır. `<NetronProvider>`,
kimlik doğrulama veya kapsam sıfırlaması sonrasında bayat SSR verilerinin
uygulanmaması için `dehydratedState` hidrasyonunu ilk render ile efekt yürütmesi
arasında gerçekleşen sorgu kapsamı değişikliklerine karşı da korur.

## Durum yönetimi {#state-management}

`netron-react` genel amaçlı bir durum (state) kütüphanesi **içermez**.
(Daha önce dışa aktarılmayan `state/` atom modülü kaldırılmıştır —
`@omnitron-dev/netron-react/state` alt yolu yoktur.) Yerel arayüz durumu için
React'in kendi ilkellerini kullanın; uygulama düzeyindeki store'lar için
`@omnitron-dev/prism/state` içindeki Prism'in `createPrismStore` / `createPersistedStore`
(sürüm farkındalıklı kalıcılık) yardımcılarını tercih edin. Sunucu durumu
ayrı bir store'a değil, sorgu önbelleğine aittir.

## Geliştirici araçları {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **İskeleti oluşturuldu, henüz render edilmiyor.** `NetronDevtools` şu anda
> `null` render eden bir yer tutucudur (tam panel uygulaması
> beklenmektedir). `/devtools` alt yolu ayrıca günlükleme yardımcılarını
> (`setLogger`, `getLogger`, `setLogLevel`, `log`) ve `DevToolsConfig`
> türünü dışa aktarır. Henüz görsel bir geliştirici araçları paneline
> güvenmeyin.

## Test etme {#testing}

`@omnitron-dev/netron-react/test` bellek içi bir test sağlayıcısı
+ sahte (mock) yardımcıları sunar (gerçek WebSocket / fetch olmadan):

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

`TestNetronProvider`, `testConfig` (bunun üzerinden bir istemci oluşturur)
veya `createTestClient` ile kendinizin oluşturduğu bir `client` alır —
`services` prop'u yoktur. Mock'lar `service.method` çiftine göre eşleştirilir
ve **statik** bir `response` ile yanıt verir veya `error` fırlatır; `delay`
mock bazındadır, `defaultDelay` ise varsayılan yedektir. Çağrı başına
fonksiyon biçimi yoktur; bu nedenle yanıtı argümanlara bağlı olan bir mock
burada değil, elle oluşturulmuş bir istemcide yer almalıdır.

`createMockService<T>(implementations)` ayrı bir araçtır ve
**tek** bir argüman alır — dinamik olabilen metot uygulamalarının nesnesi.
Bir servis örneğinin beklendiği yere enjekte edilmek üzere düz bir stub
nesnesi döndürür; sağlayıcıya hiçbir şey kaydetmez.

Hook'lar için `createWrapper(client?, testConfig?)`, aynı sağlayıcıyı
saran bir `renderHook` sarmalayıcısı döndürür.

Ayrıca dışa aktarılanlar: `createTestClient`, sorgu yardımcıları
`waitForQuery` / `createQueryKey`, doğrulama yardımcıları
`expectLoading` / `expectSuccess` / `expectError` ve zamanlayıcı
yardımcıları `advanceTimersAndFlush` / `nextTick`.

## Alt yollar {#subpaths}

Paket tam olarak şu giriş noktalarını sunar:

| Alt yol | İçerik |
| ------- | -------- |
| `@omnitron-dev/netron-react` | Kök — istemci, sağlayıcı, tüm hook'lar, önbellek sınıfları (`QueryCapacityError`, `QueryLimits`), çoklu arka uç, bağlam hook'ları |
| `@omnitron-dev/netron-react/hooks` | Tek başına hook'lar (`useQuery`, `useMutation`, …) |
| `@omnitron-dev/netron-react/cache` | `QueryCache`, `MutationCache`, `SubscriptionManager`, `QueryCapacityError`, `QueryLimits`, anahtar yardımcıları |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`, `useAuth`, korumalar (`AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`) |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools` (yer tutucu) + günlükleme yardımcıları |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`, `createMockService`, test yardımcıları |

`NetronReactClient`, `MultiBackendProvider`, çoklu arka uç hook'ları
ve `useService` tamamen **kök** giriş noktasındadır — `/core`,
`/service`, `/multi-backend` veya `/state` alt yolu yoktur.

## En iyi uygulamalar {#best-practices}

- **Ham `useQuery` yerine `useService` tercih edin.** Türler arayüzden
  akar; yeniden düzenlemeler (refactoring) güvenlidir.
- **Arka uç başına tek istemci.** Uzun ömürlü tekil nesneler (singleton)
  olarak ele alın — render sırasında yeniden oluşturmak önbelleği ve
  bağlantıyı yok eder.
- **Anlamlı en geniş filtreyle geçersiz kılın.** Birden fazla görünümü
  etkileyen mutasyonlar, en geniş ortak önek üzerinden
  `invalidateQueries({ queryKey })` çağırmalıdır.
- **Dilimleri ayıklamak için `select` kullanın.** `data`'nın yalnızca bir
  bölümü değiştiğinde yeniden render sayısını azaltır.
- Sayfalama ve filtreleme için **`keepPreviousData`** kullanın; böylece
  anahtarlar arasında geçiş yaparken arayüz boş yanıp sönmez.
- Hızlı geri bildirim için **iyimser güncellemeler (optimistic updates)**
  kullanın; `onError` içinde geri alın; `onSettled` içinde geçersiz kılın.
- Koşullu sorgular için **`enabled: false`** kullanın — bileşenden erken
  dönmekten daha iyidir (önbelleği + hook sırasını korur).

## Kaçınılması gereken kalıplar {#anti-patterns}

- **Döngülerin veya koşulların içinde `useQuery` çağırmak.** React hook
  kurallarına aykırıdır — dinamik bir küme için `useQueries` kullanın.
- **Sorgu sonuçlarını bileşen durumunda (state) saklamak.** Önbellek
  paylaşımını boşa çıkarır; bunun yerine önbellekten okuyun.
- **`useSuspenseQuery` hook'u aramak.** Böyle bir hook yoktur —
  `useQuery` çağrısına `suspense: true` geçin.
- **`invalidateQueries` içine düz anahtar dizisi vermek.** Bir
  `QueryFilters` nesnesi alır: `{ queryKey: [...] }`.
- **Sağlayıcı yeniden denemesinin üzerine özel yeniden deneme eklemek.**
  İkiye katlanan denemeler hata yükünü büyütür.
- **`<MultiBackendProvider>` bileşenini rota başına bağlamak.** Uygulama
  düzeyinde durumdur — kökte bir kez bağlayın.
- Sunucu olayı yayımladığında **`useSubscription` yerine yoklama (polling)
  yapmak.** Abonelikler daha az maliyetli ve daha hızlı tepki verir.

## Ayrıca bakınız {#see-also}

- [netron-browser](./browser.md) — altta yatan aktarım katmanı
- [Önbellekleme](./caching.md) — önbellek iç yapısı + geçersiz kılma
- [SSR](./ssr.md) — sunucu tarafı render + hidrasyon
- [Test etme](./testing.md) — test sağlayıcısı + mock'lar
- [Çoklu arka uç](./multi-backend.md) — çoklu sunucu yönlendirme
- [Prism](../prism/index.md) — bu hook'larla eşleşen arayüz bileşenleri
- [Frontend genel bakışı](../overview.md) — üç paketli büyük resim
