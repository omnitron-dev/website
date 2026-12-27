---
sidebar_position: 4
id: "id/frontend/netron/react"
slug: "/id/docs/frontend/netron/react"
title: "Binding React netron-react"
description: "Binding React tingkat produksi untuk Netron RPC — hook type-safe, multi-backend, dan autentikasi."
locale: "id"
canonicalId: "frontend/netron/react"
canonicalSha256: "99d164b8eb74e245"
---

# netron-react {#netron-react}

`@omnitron-dev/netron-react` adalah **lapisan React opsional** di
atas [netron-browser](./browser.md). Paket ini menyediakan binding React 18+ / 19:
hook yang type-safe untuk kueri, mutasi, langganan,
dan kueri tak terbatas; cache kueri + mutasi; dukungan
multi-backend; sistem autentikasi dengan route guard; serta
scaffolding devtools.

> **Instal hanya jika frontend Anda menggunakan React.** Untuk Vue / Svelte
> / Solid / Angular / Lit / vanilla JS — gunakan
> [`netron-browser`](./browser.md) secara langsung dan bungkus pemanggilannya dalam
> primitif reaktivitas framework Anda.
>
> **Jangan tertukar dengan Netron sisi server** di
> `@omnitron-dev/titan/netron` — paket tersebut merupakan bagian dari framework
> Titan. Paket ini mengonsumsi server melalui
> `netron-browser`.

Dalam aplikasi React Server Component, buat klien Netron di dalam
komponen klien yang me-render provider. Entry root, hook, autentikasi, dan
pengujian React mempertahankan direktif client pada paket yang dipublikasikan.
Kode sisi server dapat mengimpor `@omnitron-dev/netron-react/cache` secara langsung.

Diverifikasi terhadap `packages/netron-react/src/` (lapisan data berada pada
paritas di ketiga hook kueri; tanpa dependensi pengambilan data
eksternal).

```bash
pnpm add @omnitron-dev/netron-react @omnitron-dev/netron-browser
```

`netron-browser` adalah peer dependency — instal keduanya.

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

`new NetronReactClient(config)` dan factory `createNetronClient(config)`
mengembalikan klien React yang sama. Gunakan `'websocket'` untuk endpoint dengan
listener WebSocket Netron. Default `'auto'` khusus React menginisialisasi HTTP
di server. Di browser, opsi ini harus menyelesaikan handshake WebSocket sebelum
menginisialisasi HTTP. Lihat [pemilihan transport](./transports.md#react-transport-selection).

> Nama field konfigurasi bersifat persis: gunakan `cacheTime` (bukan `gcTime`),
> dan `retry` menerima angka biasa **atau** objek `RetryConfig`
> (`{ attempts, initialDelay?, maxDelay?, backoff?,
> retryCondition? }`) — tidak ada `maxAttempts`. `defaults` adalah
> objek datar, bukan `{ queryOptions: … }`.

## Sekilas tentang hook {#hooks-at-a-glance}

| Hook | Bentuk | Tujuan |
| ---- | ------ | ------ |
| `useQuery` | standalone atau proxy | Pengambilan data ter-cache dari metode layanan |
| `useMutation` | standalone atau proxy | Pemanggilan mutasi dengan invalidasi + pembaruan optimistik |
| `useInfiniteQuery` | standalone | Kueri berhalaman / berbasis kursor |
| `useQueries` | standalone | Kueri paralel — banyak sekaligus, opsional `combine` |
| `useSubscription` | standalone | Langganan event langsung yang disinkronkan ke state React |
| `useService` | — | Proxy layanan bertipe dengan `.call` / `.useQuery` / `.useMutation` per metode |
| `createServiceHook` | — | `useService` yang di-curry dengan nama layanan |

Ditambah hook konteks:

| Hook | Tujuan |
| ---- | ------ |
| `useNetronClient` / `useNetronClientSafe` | Mengakses klien mentah dari konteks |
| `useNetronConnection` | State koneksi reaktif |
| `useDefaults` | Membaca default tingkat provider |
| `useHydration` | State hidrasi SSR |

> **Proxy vs. standalone.** Proxy `useService` mengekspos
> `.call`, `.useQuery`, dan `.useMutation` per metode.
> `useInfiniteQuery`, `useQueries`, dan `useSubscription` adalah
> **hook standalone** — semuanya bukan metode pada proxy. Panggil
> secara langsung dan bangun `queryKey` / `queryFn` (atau `event`)
> sendiri.

## `useQuery` — tulang punggung pengambilan data {#usequery--the-workhorse}

Melalui proxy bertipe (direkomendasikan — kirimkan array argumen
posisional, opsi menghilangkan `queryKey`/`queryFn` karena proxy
yang menyediakannya):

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

Bentuk standalone — sediakan sendiri `queryKey` + `queryFn`:

```tsx
import { useQuery, useNetronClient } from '@omnitron-dev/netron-react';

const client = useNetronClient();
const { data } = useQuery<User>({
  queryKey: ['users', 'getUser', userId],
  queryFn: ({ signal }) => client.invoke('users', 'getUser', [userId], { signal }),
});
```

Yang Anda dapatkan kembali (`QueryResult<T>`):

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

### Opsi kueri {#query-options}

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

`RetryConfig` (saat `retry` berupa objek):

```typescript
interface RetryConfig {
  attempts:        number;
  initialDelay?:   number;
  maxDelay?:       number;
  backoff?:        'exponential' | 'linear' | 'constant';
  retryCondition?: (error: Error, attempt: number) => boolean;
}
```

### Kunci cache {#cache-key}

Dalam bentuk proxy, kuncinya adalah `[service, method, ...args]`. Dua
komponen yang memanggil kueri yang sama berbagi data; satu invalidasi
menyegarkan keduanya. Dalam bentuk standalone, Anda memberikan `queryKey`
secara langsung.

### `keepPreviousData` {#keeppreviousdata}

Ketika `queryKey` berubah (paginasi, pemfilteran, pergantian
pilihan), tetap tampilkan data kunci sebelumnya saat data kunci baru
dimuat alih-alih mengosongkannya ke status pemuatan. Render
yang dipertahankan ditandai dengan `isPreviousData: true`:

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

`isPreviousData` kembali menjadi `false` setelah kunci baru selesai dimuat.
Didukung pada `useQuery`, `useInfiniteQuery`, dan per kueri pada
`useQueries`. Nonaktifkan `keepPreviousData` saat melintasi batas akun atau
izin agar snapshot milik prinsipal sebelumnya tidak ditampilkan saat memuat
tampilan yang tidak berwenang (lihat [Caching — batas akun dan izin](./caching.md#account-and-permission-boundaries)).

## `useMutation` — untuk operasi tulis {#usemutation--for-writes}

Melalui proxy (`mutationFn` disediakan secara otomatis;
argumen `mutate` adalah argumen metode):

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

Field `MutationResult`:

| Field | Tujuan |
| ----- | ------ |
| `mutate(variables)` | Mutasi fire-and-forget |
| `mutateAsync(variables)` | Mengembalikan `Promise` dari hasil |
| `isLoading` | Sedang berjalan (**bukan** `isPending`) |
| `isIdle` / `isSuccess` / `isError` | Flag status |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | Hasil, error, variabel terakhir |
| `context` | Nilai yang dikembalikan dari `onMutate` |
| `reset()` | Mengatur ulang status kembali ke idle |

Opsi: `mutationFn` (khusus standalone), `mutationKey`, `onMutate`,
`onSuccess(data, variables, context)`, `onError(error, variables,
context)`, `onSettled(data, error, variables, context)`, `retry`,
`retryDelay`, dan `invalidateQueries: QueryKey[]` (diinvalidasi saat
berhasil).

### Pembaruan optimistik {#optimistic-updates}

Cache diakses melalui `client.getQueryCache()` untuk pembacaan/penulisan
langsung (`get` / `set`), dan klien itu sendiri mengekspos helper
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

## `useSubscription` — data langsung {#usesubscription--live-data}

`useSubscription` adalah hook **standalone berbasis event** (bukan
metode pada proxy layanan). Berlangganan event server bernama
yang dikirimkan melalui WebSocket:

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

`SubscriptionResult`: `data` (item terbaru), `history` (item yang
diterima, dibatasi hingga 100), `isConnected`, `isSubscribed`, `error`,
`unsubscribe()`, `resubscribe()`, `clearHistory()`. Opsi:
`event` (wajib), `filter`, `transform`, `buffer` (`{ size,
timeout, strategy }`), `enabled`, `onData`, `onError`, `onConnect`,
`onDisconnect`. Manajer langganan React mendaftarkan ulang event setelah WebSocket tersambung kembali.
Pulihkan event yang terlewat dari kursor layanan atau snapshot baru.

## `useInfiniteQuery` — paginasi {#useinfinitequery--pagination}

Hook standalone. Sediakan `queryKey`, `queryFn` yang menerima
`pageParam` bertipe, `getNextPageParam`, dan `initialPageParam`:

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
`isSuccess`, `isPreviousData`, `refetch()`. Opsi juga menerima
`getPreviousPageParam`, `staleTime`, `cacheTime`, `enabled`,
`retry`, `onSuccess(data)` / `onError`, serta `suspense`,
`useErrorBoundary`, dan `keepPreviousData` (semantik yang sama seperti
`useQuery`).

> Tipe kueri tak terbatas (`InfiniteQueryOptions`,
> `InfiniteQueryResult`, `InfiniteData`,
> `InfiniteQueryFunctionContext`) diekspor dari root
> paket.

## `useQueries` — pembacaan paralel {#usequeries--parallel-reads}

Hook standalone. Setiap entri adalah **konfigurasi kueri lengkap** (`queryKey`
+ `queryFn`, ditambah opsi per kueri apa pun) — bukan
bentuk `{ service, method, args }`. Opsional `combine` mereduksi
hasil menjadi nilai kustom:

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

Dengan `combine`:

```tsx
const { users, posts } = useQueries({
  queries: [
    { queryKey: ['users', 'list'], queryFn: () => client.invoke('users', 'list', []) },
    { queryKey: ['posts', 'list'], queryFn: () => client.invoke('posts', 'list', []) },
  ],
  combine: ([u, p]) => ({ users: u.data ?? [], posts: p.data ?? [] }),
});
```

Setiap entri adalah `QueryObserverResult<T>` (bentuk yang sama seperti
`QueryResult`, termasuk `isPreviousData`); semua kueri dijalankan secara paralel.
`suspense`, `useErrorBoundary`, dan `keepPreviousData`
dihormati **per kueri**.

## Suspense + error boundary {#suspense--error-boundaries}

**Tidak ada** hook `useSuspenseQuery`. Suspense adalah sebuah **opsi**
pada hook yang sudah ada — `suspense: true` membuat hook melempar
fetch yang sedang berjalan sehingga batas `<Suspense>` terdekat menampilkan
fallback-nya hingga data selesai dimuat:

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

`useErrorBoundary` melempar ulang error kueri ke error boundary React
terdekat alih-alih mengembalikannya di `error`. Opsi ini menerima
boolean atau predikat `(error) => boolean` untuk eskalasi
selektif:

```tsx
useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => err.status >= 500,   // escalate only server errors
});
```

Baik `suspense` maupun `useErrorBoundary` didukung pada `useQuery`,
`useInfiniteQuery`, dan per kueri pada `useQueries`. (Saat `suspense`
aktif, error kueri dieskalasi ke error boundary secara otomatis.)

## `useService` — proxy bertipe {#useservice--typed-proxy}

Titik masuk yang direkomendasikan. Mengembalikan proxy di mana setiap metode
mengekspos `.call`, `.useQuery`, dan `.useMutation`:

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

Tipe mengalir dari antarmuka yang diimpor — tanpa sinkronisasi skema,
tanpa codegen, tanpa pergeseran bentuk. (`useInfiniteQuery`, `useQueries`, dan
`useSubscription` bersifat standalone — lihat bagiannya masing-masing.)

### Hook layanan kustom {#custom-service-hook}

```tsx
import { createServiceHook } from '@omnitron-dev/netron-react';

export const useUsers = createServiceHook<UserService>('users');

function Component() {
  const users = useUsers();
  const { data } = users.getUser.useQuery([id]);
}
```

`createServiceHook(name, defaultOptions?)` adalah `useService` yang di-curry
dengan nama layanan — berguna ketika banyak komponen mengakses
layanan yang sama.

## Autentikasi {#authentication}

`@omnitron-dev/netron-react/auth` menyediakan konteks autentikasi + route
guard. Konfigurasikan provider dengan blok `config` dan
handler `onLogin` yang menjalankan proses masuk aktual (misalnya dengan menjalankan
core-task autentikasi Netron Anda) dan mengembalikan `AuthResult`:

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

`useAuth()` mengembalikan `{ isAuthenticated, user, login, logout,
refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole,
hasAllRoles }`. (`useUser`, `useIsAuthenticated`, dan `useAuthRequired`
adalah selektor praktis.)

### Guard {#guards}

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

Guard yang diekspor: `AuthGuard`, `GuestGuard`, `RoleGuard`,
`PermissionGuard`, `Show`, `Hide`.

## Dukungan multi-backend {#multi-backend-support}

Ketika aplikasi berkomunikasi dengan beberapa server Netron — misalnya satu untuk
identitas, satu untuk media, satu untuk analitik — gunakan
`createMultiBackendClient` (dari **netron-browser**) +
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

`MultiBackendClientOptions` juga menerima `defaultBackend` dan blok
`shared` (timeout / header / autentikasi yang diterapkan ke semua backend);
`routing` mendukung `patterns` dan peta `services` eksplisit.

### Hook yang sadar backend {#backend-aware-hooks}

| Hook | Tujuan |
| ---- | ------ |
| `useBackend(name)` | Mendapatkan klien backend bertipe berdasarkan nama |
| `useBackendConnectionState(name)` | State koneksi per backend |
| `useBackendService(backend, service)` | Layanan bertipe dari backend tertentu |
| `useBackendQuery(backend, query)` | Kueri terhadap backend tertentu |
| `useBackendMutation(backend, mutation)` | Mutasi terhadap backend tertentu |
| `useAllBackendsConnected()` | True jika dan hanya jika semua backend terhubung |
| `useAnyBackendConnected()` | True jika dan hanya jika setidaknya satu backend terhubung |

### Komponen yang sadar backend {#backend-aware-components}

Lihat [rendering sadar koneksi](./multi-backend.md#connection-aware-rendering) untuk contoh kerja dengan satu backend bernama, sekumpulan backend yang diwajibkan, dan pasangan failover.

## Rendering sadar koneksi (backend tunggal) {#connection-aware-rendering-single-backend}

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

## Manajemen cache {#cache-management}

**Klien** mengekspos operasi cache berskala luas; `QueryCache` (melalui
`client.getQueryCache()`) mengekspos pembacaan/penulisan per kunci.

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

Metode klien:

| Metode | Efek |
| ------ | ------ |
| `invalidateQueries(filters?)` | Menandai query yang cocok sebagai kedaluwarsa; komponen yang berlangganan akan mengambil ulang data |
| `removeQueries(filters?)` | Menghapus query yang cocok dari cache |
| `cancelQueries(filters?)` | Membatalkan query yang cocok dan sedang berjalan |
| `prefetchQuery(queryKey, fetcher, { staleTime? })` | Menghangatkan cache tanpa merender (dideduplikasi terhadap permintaan yang sedang berjalan) |
| `clear()` | Menghapus semuanya |
| `getQueryCache()` / `getMutationCache()` | Cache yang mendasarinya |
| `getQueryState(queryKey)` | Membaca status lengkap sebuah query |
| `dehydrate()` / `hydrate(state)` | SSR (lihat di bawah) |

Metode `QueryCache` (untuk pembacaan/penulisan langsung di `onMutate`):

| Metode | Efek |
| ------ | ------ |
| `get(queryKey)` | Membaca data dalam cache tanpa berlangganan |
| `set(queryKey, data, staleTime?)` | Menulis ke cache |
| `invalidate(queryKey)` | Menandai satu kunci sebagai kedaluwarsa |
| `remove(queryKey)` | Menghapus satu kunci |
| `findAll(filters?)` | Mendaftar query yang cocok |
| `cancelAll(filters?)` | Membatalkan query yang cocok dan sedang berjalan |
| `subscribe(queryKey, observer, cacheTime?)` | Langganan perubahan tingkat rendah |

Filter adalah objek `QueryFilters` — `{ queryKey?, exact?,
status?, stale?, fetching?, predicate? }` — **bukan** array
kunci polos. Pencocokan kunci parsial adalah perilaku bawaannya:

```tsx
client.invalidateQueries({ queryKey: ['users'] });                       // every users query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });            // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', id], exact: true }); // one
client.invalidateQueries({ stale: true });                               // every stale query
```

## Dukungan SSR {#ssr-support}

```tsx
// On the server, after running your queries:
const dehydratedState = client.dehydrate();   // synchronous; returns DehydratedState

// Serialize `dehydratedState` into the HTML, then on the client:
const client = createNetronClient({ url });
client.hydrate(dehydratedState);               // a method call, not a config field
```

Atur `ssr: { enabled: true, dehydrateTimeout? }` pada konfigurasi
klien untuk mode SSR. `useHydration()` mengekspos flag hidrasi
bagi komponen yang harus menghindari ketidakcocokan hidrasi pada
render pertama.

## Manajemen state {#state-management}

`netron-react` **tidak** menyertakan pustaka state serbaguna.
(Modul atom `state/` sebelumnya yang tidak diekspor telah dihapus —
tidak ada subjalur `@omnitron-dev/netron-react/state`.) Untuk state
UI lokal, gunakan primitif bawaan React; untuk store tingkat aplikasi,
sebaiknya gunakan `createPrismStore` / `createPersistedStore` milik
Prism dari `@omnitron-dev/prism/state` (persistensi sadar-versi).
State server tempatnya di query cache, bukan di store terpisah.

## Devtools {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **Baru kerangka dasar, belum merender.** `NetronDevtools` saat
> ini merupakan placeholder yang merender `null` (implementasi panel
> penuh masih tertunda). Subjalur `/devtools` juga mengekspor helper
> pencatatan log (`setLogger`, `getLogger`, `setLogLevel`, `log`)
> dan tipe `DevToolsConfig`. Jangan mengandalkan panel devtools
> visual untuk saat ini.

## Pengujian {#testing}

`@omnitron-dev/netron-react/test` menyediakan penyedia pengujian
dalam memori + helper mock (tanpa WebSocket / fetch sungguhan):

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

`TestNetronProvider` menerima `testConfig` (yang digunakan untuk
membangun klien) atau `client` yang Anda bangun sendiri dengan
`createTestClient` — tidak ada prop `services`. Mock dicocokkan
berdasarkan pasangan `service.method` dan merespons dengan `response`
**statis** atau `error` yang dilempar; `delay` berlaku per mock,
dengan `defaultDelay` sebagai cadangan. Tidak ada bentuk fungsi
per pemanggilan, sehingga mock yang jawabannya harus bergantung pada
argumen lebih tepat ditempatkan pada klien yang dibangun manual
daripada di sini.

`createMockService<T>(implementations)` adalah alat terpisah dan
menerima **satu** argumen — objek implementasi metode, yang boleh
bersifat dinamis. Fungsi ini mengembalikan objek stub polos untuk
disuntikkan di tempat instance layanan diharapkan; alat ini tidak
mendaftarkan apa pun ke penyedia.

Untuk hook, `createWrapper(client?, testConfig?)` mengembalikan
pembungkus `renderHook` di sekitar penyedia yang sama.

Turut diekspor: `createTestClient`, helper query
`waitForQuery` / `createQueryKey`, helper asersi
`expectLoading` / `expectSuccess` / `expectError`, dan utilitas
pewaktu `advanceTimersAndFlush` / `nextTick`.

## Subjalur {#subpaths}

Paket ini mengekspos titik masuk berikut secara persis:

| Subjalur | Isi |
| ------- | -------- |
| `@omnitron-dev/netron-react` | Root — klien, penyedia, semua hook, kelas cache, multi-backend, hook konteks |
| `@omnitron-dev/netron-react/hooks` | Hook secara terisolasi (`useQuery`, `useMutation`, …) |
| `@omnitron-dev/netron-react/cache` | `QueryCache`, `MutationCache`, `SubscriptionManager`, utilitas kunci |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`, `useAuth`, guard (`AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`) |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools` (placeholder) + helper pencatatan log |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`, `createMockService`, utilitas pengujian |

`NetronReactClient`, `MultiBackendProvider`, hook multi-backend,
dan `useService` semuanya berada di titik masuk **root** — tidak ada
subjalur `/core`, `/service`, `/multi-backend`, atau `/state`.

## Praktik terbaik {#best-practices}

- **Utamakan `useService` daripada `useQuery` mentah.** Tipe mengalir
  dari antarmuka; refaktor menjadi aman.
- **Satu klien per backend.** Perlakukan sebagai singleton berumur
  panjang — membuat ulang saat render akan merusak cache dan koneksi.
- **Lakukan invalidasi dengan filter terluas yang masuk akal.** Mutasi
  yang memengaruhi beberapa tampilan sebaiknya memanggil
  `invalidateQueries({ queryKey })` pada prefiks bersama terluas.
- **Gunakan `select` untuk mengekstrak irisan data.** Mengurangi
  render ulang saat hanya sebagian `data` yang berubah.
- **`keepPreviousData`** untuk paginasi/pemfilteran agar UI tidak
  berkedip kosong di antara pergantian kunci.
- **Pembaruan optimistis** untuk umpan balik cepat; kembalikan
  perubahan di `onError`; lakukan invalidasi di `onSettled`.
- **`enabled: false`** untuk query kondisional — lebih baik daripada
  pengembalian awal dari komponen (menjaga cache + urutan hook).

## Anti-pola {#anti-patterns}

- **Memanggil `useQuery` di dalam perulangan/kondisional.** Aturan
  React hooks — gunakan `useQueries` untuk kumpulan dinamis.
- **Menyimpan hasil query di state komponen.** Menggagalkan pembagian
  cache; baca langsung dari cache sebagai gantinya.
- **Mencari hook `useSuspenseQuery`.** Hook tersebut tidak ada —
  teruskan `suspense: true` ke `useQuery`.
- **Meneruskan array kunci polos ke `invalidateQueries`.** Metode
  ini menerima objek `QueryFilters`: `{ queryKey: [...] }`.
- **Percobaan ulang kustom di atas percobaan ulang penyedia.**
  Percobaan ulang ganda memperbesar beban kegagalan.
- **Memasang `<MultiBackendProvider>` per rute.** Ini adalah state
  tingkat aplikasi — pasang sekali saja di root.
- **Melakukan polling alih-alih `useSubscription`** saat server
  memancarkan event. Langganan lebih hemat biaya dan lebih responsif.

## Lihat juga {#see-also}

- [netron-browser](./browser.md) — transport yang mendasarinya
- [Caching](./caching.md) — internal cache + invalidasi
- [SSR](./ssr.md) — rendering server + hidrasi
- [Pengujian](./testing.md) — penyedia pengujian + mock
- [Multi-backend](./multi-backend.md) — perutean multi-server
- [Prism](../prism/index.md) — komponen UI yang berpasangan dengan hook ini
- [Ikhtisar frontend](../overview.md) — gambaran tiga paket
