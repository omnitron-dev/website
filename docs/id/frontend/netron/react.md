---
sidebar_position: 4
id: "id/frontend/netron/react"
slug: "/id/docs/frontend/netron/react"
title: "Binding React netron-react"
description: "Binding React siap produksi untuk Netron RPC — hook yang type-safe, multi-backend, dan autentikasi."
locale: "id"
canonicalId: "frontend/netron/react"
canonicalSha256: "e114239e381a9887"
---

# netron-react {#netron-react}

`@omnitron-dev/netron-react` adalah **lapisan React opsional** di atas
[netron-browser](./browser.md). Paket ini menyediakan binding React 18+ / 19:
hook yang type-safe untuk query, mutation, subscription, dan infinite query;
cache untuk query + mutation; dukungan multi-backend; sistem autentikasi
dengan route guard; serta perancah devtools.

> **Pasang hanya jika frontend Anda menggunakan React.** Untuk Vue / Svelte
> / Solid / Angular / Lit / JS murni — gunakan
> [`netron-browser`](./browser.md) secara langsung dan bungkus pemanggilannya
> dengan primitif reaktivitas framework Anda.
>
> **Jangan tertukar dengan Netron sisi server** di
> `@omnitron-dev/titan/netron` — paket tersebut merupakan bagian dari framework
> Titan. Paket ini mengakses server melalui `netron-browser`.

Pada aplikasi React Server Component, buat klien Netron di dalam komponen
klien yang me-render provider. Entry point root, hook, autentikasi, dan
pengujian React mempertahankan direktif klien pada paket yang dipublikasikan.
Kode sisi server dapat mengimpor `@omnitron-dev/netron-react/cache` secara
langsung, dan konsumen CommonJS me-resolve ekspor `@omnitron-dev/netron-protocol`
yang sama (`TitanError`, `ErrorCode`, `isRetryableError`) seperti konsumen ESM.

Diverifikasi terhadap `packages/netron-react/src/` (lapisan data setara di
ketiga query hook; tanpa dependensi pengambilan data eksternal).

```bash
pnpm add @omnitron-dev/netron-react @omnitron-dev/netron-browser
```

`netron-browser` merupakan dependensi langsung dari `netron-react` (memasang keduanya secara eksplisit direkomendasikan jika Anda mengimpor `AuthenticationClient` atau helper transpor secara langsung).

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

`new NetronReactClient(config)` dan factory `createNetronClient(config)`
mengembalikan klien React yang sama. Gunakan `'websocket'` untuk endpoint dengan
listener WebSocket Netron. Default `'auto'` yang hanya berlaku di React akan
menginisialisasi HTTP di server. Di browser, opsi ini harus menyelesaikan
handshake WebSocket terlebih dahulu sebelum menginisialisasi HTTP. Lihat
[pemilihan transpor](./transports.md#react-transport-selection).

> Nama field konfigurasi harus tepat: gunakan `cacheTime` (bukan `gcTime`),
> dan `retry` menerima angka biasa **atau** objek `RetryConfig`
> (`{ attempts, initialDelay?, maxDelay?, backoff?,
> retryCondition? }`) — tidak ada `maxAttempts`. `defaults` adalah
> objek datar, bukan `{ queryOptions: … }`.

## Sekilas tentang Hook {#hooks-at-a-glance}

| Hook | Bentuk | Tujuan |
| ---- | ---- | ------- |
| `useQuery` | mandiri atau proxy | Pengambilan data ter-cache dari metode layanan |
| `useSensitiveQuery` | mandiri | Pembacaan privat berlingkup kunjungan yang ditarik saat `pagehide`/hidden/blur, mengecualikan SSR/dehidrasi, dan mendeduplikasi pemulihan |
| `useMutation` | mandiri atau proxy | Pemanggilan mutasi dengan invalidasi + pembaruan optimistik |
| `useInfiniteQuery` | mandiri | Query berhalaman / berbasis kursor |
| `useQueries` | mandiri | Query paralel — banyak sekaligus, opsional `combine` |
| `useSubscription` | mandiri | Langganan event langsung yang disinkronkan ke state React |
| `useService` | — | Proxy layanan bertipe dengan `.call` / `.useQuery` / `.useMutation` per metode |
| `createServiceHook` | — | `useService` yang di-curry dengan nama layanan |

Ditambah hook konteks:

| Hook | Tujuan |
| ---- | ------- |
| `useNetronClient` / `useNetronClientSafe` | Mengakses klien mentah dari konteks |
| `useNetronConnection` | State koneksi reaktif |
| `useDefaults` | Membaca default tingkat provider |
| `useHydration` | State hidrasi SSR |

> **Proxy vs. mandiri.** Proxy `useService` mengekspos
> `.call`, `.useQuery`, dan `.useMutation` per metode.
> `useInfiniteQuery`, `useQueries`, dan `useSubscription` adalah
> **hook mandiri** — ketiganya bukan metode pada proxy. Panggil
> secara langsung dan bangun sendiri `queryKey` / `queryFn` (atau `event`).

## `useQuery` — andalan utama {#usequery--the-workhorse}

Melalui proxy bertipe (direkomendasikan — kirimkan array argumen
posisional, opsi mengabaikan `queryKey`/`queryFn` karena proxy
sudah menyediakannya):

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

Bentuk mandiri — sediakan sendiri `queryKey` + `queryFn`:

```tsx
import { useQuery, useNetronClient } from '@omnitron-dev/netron-react';

const client = useNetronClient();
const { data } = useQuery<User>({
  queryKey: ['users', 'getUser', userId],
  queryFn: ({ signal }) => client.invoke('users', 'getUser', [userId], { signal }),
});
```

Nilai yang Anda terima kembali (`QueryResult<T>`):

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

### Mengamati pembacaan yang diterima (`QueryRead`) {#observing-an-accepted-read}

`useQuery`, `useQueries`, `useInfiniteQuery`, dan `useSensitiveQuery` memperluas
`QueryRead` (`{ lastReadRevision, isReadConfirmed }`):

- `lastReadRevision` dimulai dari `0` dan bertambah secara monotonik satu kali
  per pembacaan cache yang diterima di seluruh observer (bahkan ketika payload
  atau timestamp bernilai sama).
- `isReadConfirmed` bernilai `true` hanya ketika nilai yang ditampilkan berasal
  dari pembacaan yang diterima untuk key saat ini: nilainya tetap `true` selama
  refresh latar belakang hingga kegagalan pertama, dan langsung dibersihkan saat
  backoff percobaan ulang (`onBackoff`), penulisan cache lokal (`set`/`update`),
  `invalidate`, error, error seleksi, `initialData`/`placeholderData`/`keepPreviousData`,
  snapshot SSR yang terhidrasi, atau penambahan halaman pada infinite query yang
  telah diinvalidasi.
- **Observer nonaktif pasif (`QueryObserverOptions`):** `useQuery` dan
  `useQueries` mengizinkan `{ queryKey, enabled: false }` **tanpa** `queryFn`
  untuk mengamati key bersama tanpa mengirimkan pekerjaan RPC (`refetch()`
  tanpa `queryFn` mengembalikan snapshot yang sudah di-commit saat ini).

### Opsi query {#query-options}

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

`RetryConfig` (ketika `retry` berupa objek):

```typescript
interface RetryConfig {
  attempts:        number;
  initialDelay?:   number;
  maxDelay?:       number;
  backoff?:        'exponential' | 'linear' | 'constant';
  retryCondition?: (error: Error, attempt: number) => boolean;
}
```

Percobaan ulang default ke 3 kali dan dibatasi keras pada `MAX_RETRIES = 10`.
Percobaan ulang langsung berhenti pada error yang tidak dapat dicoba ulang
(`retryable === false`, termasuk `QueryCapacityError`), error pembatalan/abort,
kegagalan autentikasi, atau status HTTP yang tidak dapat dicoba ulang (selain
`ErrorCode.TOO_EARLY` dan kode yang dapat dicoba ulang). Ketika server
mengembalikan jendela percobaan ulang (`retryAfterMs` atau
`details.retryAfter`), `fetchWithRetry` menggunakan `retryDelayFloorMs(err)`
dari `@omnitron-dev/netron-protocol` untuk menghormati nilai yang lebih besar
antara jeda backoff dan jendela server, lalu langsung menolak jika waktu tunggu
yang dibutuhkan melebihi `maxDelay` atau batas timer (`2_147_483_647` ms).
Polling interval berbagi satu `setInterval` per `(cache, delay, queryKey)` di
seluruh observer yang terpasang, melewati tick saat
`fetchStatus === 'fetching'` (termasuk pembacaan dalam antrean dan waktu tunggu
backoff percobaan ulang), serta berhenti sementara di tab tersembunyi kecuali
`refetchIntervalInBackground: true` diatur.

### Cache key {#cache-key}

Pada bentuk proxy, key-nya adalah `[service, method, ...args]`. Dua
komponen yang memanggil query yang sama akan berbagi data; satu invalidasi
akan menyegarkan keduanya. Pada bentuk mandiri, Anda menyediakan `queryKey`
secara langsung.

### `keepPreviousData` {#keeppreviousdata}

Ketika `queryKey` berubah (paginasi, pemfilteran, pergantian pilihan),
pertahankan tampilan data dari key sebelumnya selama key baru sedang dimuat
alih-alih mengosongkannya ke state pemuatan. Render yang dipertahankan
tersebut ditandai dengan `isPreviousData: true`:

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

`isPreviousData` kembali menjadi `false` setelah key baru terselesaikan, dan
`previousDataRef` mengikat `{ key, data, dataUpdatedAt }` bersama-sama sehingga
data basi langsung dicabut saat terjadi error key, pergantian klien, atau
penghapusan cache. Didukung pada `useQuery`, `useInfiniteQuery`, dan per query
di `useQueries`. Nonaktifkan `keepPreviousData` saat melintasi batas akun atau
izin agar snapshot principal sebelumnya tidak ditampilkan ketika memuat
tampilan yang tidak diizinkan (lihat [Caching — batas akun dan izin](./caching.md#account-and-permission-boundaries)).

## `useSensitiveQuery` — pembacaan privat berlingkup kunjungan {#usesensitivequery}

Gunakan `useSensitiveQuery<TData, TError>(options: SensitiveQueryOptions<TData, TError>)`
(diekspor dari `@omnitron-dev/netron-react` dan `@omnitron-dev/netron-react/hooks`,
serta diekspor ulang sebagai `useNetronSensitiveQuery` dari `@omnitron-dev/prism/netron`)
saat menampilkan kredensial, kode pemulihan, saldo dompet, atau catatan sensitif
lainnya yang tidak boleh bertahan di memori di seluruh tab tersembunyi,
navigasi, atau perubahan akses:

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

`SensitiveQueryOptions` menerima `'queryKey' | 'queryFn' | 'enabled' | 'staleTime' | 'select' | 'onSuccess' | 'onError' | 'onSettled'`
ditambah `isSessionActive?: () => boolean`, `clearOnWindowBlur?: boolean`
(default `false`), dan `visitKey?: string | number`. Percobaan ulang otomatis
(`retry: false`), polling, `placeholderData`, `initialData`,
`keepPreviousData`, `refetchOnWindowFocus`, dan `refetchOnReconnect` sengaja
dihilangkan:

- **Pembatas SSR & visibilitas:** Mengembalikan status idle saat SSR, saat
  dinonaktifkan, atau saat tersembunyi/blur (otomatis dikecualikan dari
  `QueryCache.dehydrate()`). Pada `pagehide`, `visibilitychange` tersembunyi,
  atau `blur` (ketika `clearOnWindowBlur: true`, termasuk penegakan blur yang
  terlewat melalui `document.hasFocus()`), hook ini menarik data secara sinkron
  melalui `flushSync`, menghapus entri cache privatnya, dan membatalkan
  pembacaan yang tertunda. Pembatas `pagehide` bertahan melintasi unmount
  observer dan kunjungan baru hingga `pageshow` tiba.
- **Isolasi kunjungan & cache:** Menyimpan entri dalam namespace cache privat
  yang diindeks berdasarkan kebijakan, generasi, dan `visitKey`, terisolasi
  dari entri `useQuery` biasa dengan `queryKey` publik yang sama, dan tidak
  pernah diisi awal saat mount dari pembaca yang pergi. Pencabutan publik
  `remove`, `invalidate`, `cancelAll`, serta 401/403 tetap menjangkau setiap
  varian sensitif aktif yang cocok dengan `queryKey` publik tersebut.
- **Pemulihan terdeduplikasi & `refetch()`:** Kembali melalui `pageshow` /
  visible / focus memicu satu pembacaan segar bersama per cache, kebijakan,
  kunjungan, dan key tanpa memandang `staleTime`. Memanggil `refetch()`
  menarik hasil privat saat ini secara sinkron di seluruh observer yang
  berbagi dan membatalkan pembacaan sebelumnya sebelum mengambil ulang
  (penyegaran yang gagal menghapus `data` menjadi `undefined`). Pada unmount
  terakhir, hasil yang sudah selesai langsung kedaluwarsa sementara pembacaan
  yang sedang berlangsung mempertahankan satu microtask untuk penyambungan ulang
  React StrictMode.

## `useMutation` — untuk penulisan {#usemutation--for-writes}

Melalui proxy (`mutationFn` disediakan secara otomatis; argumen `mutate`
adalah tuple argumen metode `TArgs`):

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

Field `MutationResult`:

| Field | Tujuan |
| ----- | ------- |
| `mutate(variables)` | Mutasi fire-and-forget |
| `mutateAsync(variables)` | Mengembalikan `Promise` dari hasil |
| `isLoading` | Sedang berjalan (**bukan** `isPending`) |
| `isIdle` / `isSuccess` / `isError` | Penanda status |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | Hasil, error, variabel terakhir |
| `context` | Nilai yang dikembalikan dari `onMutate` |
| `reset()` | Mengatur ulang status kembali ke idle |

Opsi: `mutationFn` (hanya mandiri), `mutationKey`, `onMutate`,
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

## `useSubscription` — data langsung {#usesubscription--live-data}

`useSubscription` adalah hook **mandiri berbasis peristiwa (event-based)** (bukan metode pada proxy layanan). Hook ini menggunakan task wire Netron bawaan (`CORE_TASK_SUBSCRIBE`, `CORE_TASK_UNSUBSCRIBE`, `CORE_TASK_EMIT` masuk) pada koneksi pertama dan koneksi ulang, bekerja baik di bawah `<NetronProvider>` (abaikan `backend`) maupun `<MultiBackendProvider>` (berikan `backend` yang menamai backend WebSocket), serta mengirimkan argumen `emit` server sebagai tuple:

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

`SubscriptionResult`: `data` (item terbaru), `history` (item yang diterima, dibatasi hingga 100), `isConnected`, `isSubscribed`, `status` (`SubscriptionStatus`: `'idle' | 'disconnected' | 'pending' | 'accepted' | 'refused' | 'unconfirmed'`), `generation` (penghitung monotonik per koneksi), `gap` (penghitung peristiwa yang terlewat), `error`, `unsubscribe()`, `resubscribe()`, `clearHistory()`. Opsi: `event` (wajib), `backend` (wajib di bawah `MultiBackendProvider`, dilarang di bawah `NetronProvider`), `filter`, `transform`, `buffer` (`{ size, timeout, strategy }`), `enabled`, `onData`, `onGap(reason: SubscriptionGap)`, `onError`, `onConnect`, `onDisconnect`.

`isSubscribed` dan `onConnect` dipicu **hanya setelah balasan server `accepted`** (`null`/`undefined` atau `{ success: true }`): balasan negatif jarak jauh menetapkan `status: 'refused'`, sedangkan galat transport/timeout atau payload yang tidak valid menetapkan `'unconfirmed'`. Memanggil `resubscribe()` mencoba ulang langganan yang ditolak atau belum terkonfirmasi sesuai permintaan, dan berhenti berlangganan akan membatalkan pembaruan hook yang di-buffer. Selesaikan pembacaan otoritatif untuk backend, event, cakupan akses, `generation`, dan `gap` saat ini sebelum menangguhkan polling HTTP fallback.

## `useInfiniteQuery` — paginasi {#useinfinitequery--pagination}

Hook mandiri. Berikan `queryKey`, `queryFn` yang menerima `pageParam` bertipe, `getNextPageParam`, dan `initialPageParam`:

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

`InfiniteQueryResult`: `data` (`{ pages, pageParams }`), `fetchNextPage()` / `fetchPreviousPage()`, `hasNextPage` / `hasPreviousPage`, `isFetching` / `isFetchingNextPage` / `isFetchingPreviousPage`, `status`, `isLoading` / `isError` / `isSuccess`, `isPreviousData`, `lastReadRevision`, `isReadConfirmed`, `refetch()`. Opsi juga menerima `getPreviousPageParam`, `staleTime`, `cacheTime`, `enabled`, `retry`, `onSuccess(data)` / `onError`, ditambah `suspense`, `useErrorBoundary`, dan `keepPreviousData` (semantik yang sama seperti `useQuery`).

> Tipe infinite-query (`InfiniteQueryOptions`, `InfiniteQueryResult`, `InfiniteData`, `InfiniteQueryFunctionContext`) diekspor dari root paket.

## `useQueries` — pembacaan paralel {#usequeries--parallel-reads}

Hook mandiri. Setiap entri adalah **konfigurasi query lengkap** (`queryKey` + `queryFn`, ditambah opsi per-query apa pun) — bukan bentuk `{ service, method, args }`. `combine` opsional mereduksi hasil menjadi nilai kustom:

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

Setiap entri adalah `QueryObserverResult<T>` (bentuk yang sama dengan `QueryResult`, termasuk `isPreviousData`, `lastReadRevision`, dan `isReadConfirmed`, serta menerima entri pasif `{ queryKey, enabled: false }` tanpa `queryFn`); semua query dijalankan secara paralel. `suspense`, `useErrorBoundary`, dan `keepPreviousData` dipatuhi **per query**.

## Suspense + error boundary {#suspense--error-boundaries}

**Tidak ada** hook `useSuspenseQuery`. Suspense adalah sebuah **opsi** pada hook yang sudah ada — `suspense: true` membuat hook melempar fetch yang sedang berjalan sehingga boundary `<Suspense>` terdekat menampilkan fallback-nya hingga data selesai dimuat:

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

`useErrorBoundary` melempar ulang galat query ke React error boundary terdekat alih-alih mengembalikannya di `error`. Opsi ini menerima boolean atau predikat `(error) => boolean` untuk eskalasi selektif:

```tsx
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => (errorStatus(err) ?? err.httpStatus ?? 0) >= 500, // escalate only server errors
});
```

Baik `suspense` maupun `useErrorBoundary` didukung pada `useQuery`, `useInfiniteQuery`, dan per-query di `useQueries`. (Saat `suspense` aktif, galat query otomatis dieskalasikan ke error boundary.)

## `useService` — proxy bertipe {#useservice--typed-proxy}

Titik masuk yang direkomendasikan. Mengembalikan proxy di mana setiap metode mengekspos `.call`, `.useQuery`, dan `.useMutation`:

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

Tipe mengalir dari antarmuka yang diimpor — tanpa sinkronisasi skema, tanpa codegen, tanpa penyimpangan bentuk. (`useInfiniteQuery`, `useQueries`, dan `useSubscription` bersifat mandiri — lihat bagiannya masing-masing.)

### Hook layanan kustom {#custom-service-hook}

```tsx
import { createServiceHook } from '@omnitron-dev/netron-react';

export const useUsers = createServiceHook<UserService>('users');

function Component() {
  const users = useUsers();
  const { data } = users.getUser.useQuery([id]);
}
```

`createServiceHook(name, defaultOptions?)` adalah `useService` yang di-curry dengan nama layanan — berguna ketika banyak komponen mengakses layanan yang sama.

## Autentikasi {#authentication}

`@omnitron-dev/netron-react/auth` menyediakan konteks autentikasi + guard rute. Buat **satu** `AuthenticationClient` bersama dan berikan ke `NetronReactClient({ auth: { client: auth } })` maupun `<AuthProvider client={auth} ...>` sehingga panggilan RPC keluar membawa token sesi dan `NetronReactClient` membersihkan query yang di-cache saat login, logout, atau pergantian akun (memberikan `config={...}` tanpa `client` bersama akan mengisolasi `AuthProvider` dari `NetronReactClient`):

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

`useAuth()` mengembalikan `{ isAuthenticated, isLoading, user, token, error, login, logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole, hasAllRoles }`. (`useUser`, `useIsAuthenticated`, dan `useAuthRequired` adalah selektor praktis.) `AuthProvider` mendengarkan event `cross-tab-sync` dari `AuthenticationClient` dan mengekstrak `user.roles` serta `user.permissions` langsung dari `AuthContext.roles` / `permissions`.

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

Guard yang diekspor: `AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`.

## Dukungan multi-backend {#multi-backend-support}

Ketika aplikasi berkomunikasi dengan beberapa server Netron — misalnya, satu untuk identitas, satu untuk media, satu untuk analitik — gunakan `createMultiBackendClient` (dari **netron-browser**) + `MultiBackendProvider`:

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

`MultiBackendClientOptions` juga menerima `defaultBackend` dan blok `shared` (timeout / header / autentikasi yang diterapkan ke semua backend); `routing` mendukung `patterns` dan peta `services` eksplisit.

### Hook sadar-backend {#backend-aware-hooks}

| Hook | Tujuan |
| ---- | ------ |
| `useBackend(name)` | Mendapatkan klien backend bertipe berdasarkan nama |
| `useBackendConnectionState(name)` | Status koneksi per backend |
| `useBackendService(backend, service)` | Layanan bertipe dari backend tertentu |
| `useBackendQuery(backend, query)` | Query terhadap backend tertentu |
| `useBackendMutation(backend, mutation)` | Mutasi terhadap backend tertentu |
| `useAllBackendsConnected()` | True jika dan hanya jika semua backend terhubung |
| `useAnyBackendConnected()` | True jika dan hanya jika setidaknya satu terhubung |

### Komponen sadar-backend {#backend-aware-components}

Lihat [rendering sadar-koneksi](./multi-backend.md#connection-aware-rendering) untuk contoh kerja dengan satu backend bernama, sekelompok backend wajib, dan pasangan failover.

## Rendering sadar-koneksi (backend tunggal) {#connection-aware-rendering-single-backend}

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

**Klien** mengekspos operasi cache garis besar; `QueryCache` (melalui `client.getQueryCache()`) mengekspos pembacaan/penulisan per kunci.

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
| ------ | ---- |
| `invalidateQueries(filters?)` | Menandai query yang cocok sebagai stale; komponen yang berlangganan akan melakukan refetch |
| `removeQueries(filters?)` | Menghapus query yang cocok dari cache |
| `cancelQueries(filters?)` | Membatalkan query yang cocok yang sedang berjalan |
| `prefetchQuery(queryKey, (signal) => ..., { staleTime? })` | Memanaskan cache tanpa melakukan rendering (mendeduplikasi terhadap yang sedang berjalan; melewati saat antrean baca penuh) |
| `resetQueryScope()` / `getQueryScopeRevision()` | Membersihkan cache query + mutasi dan menaikkan revisi cakupan sehingga `<NetronProvider>` me-remount observer tanpa menyambung ulang |
| `clear()` | Menghapus semuanya |
| `getQueryCache()` / `getMutationCache()` | Cache yang mendasarinya (`getQueryCache().getReadStats()` mengembalikan penghitung admisi baca agregat) |
| `getQueryData(queryKey)` / `setQueryData(queryKey, updater)` | Membaca atau memperbarui secara fungsional data cache secara langsung (memancarkan `'queryUpdated'`) |
| `getQueryState(queryKey)` | Membaca status lengkap suatu query |
| `dehydrate()` / `hydrate(state)` | SSR (lihat di bawah) |

Metode `QueryCache` (untuk pembacaan/penulisan langsung di `onMutate`):

| Metode | Efek |
| ------ | ---- |
| `get(queryKey)` | Membaca data cache tanpa berlangganan |
| `set(queryKey, data, staleTime?)` | Menulis ke cache |
| `invalidate(queryKey)` | Menandai satu kunci sebagai stale |
| `remove(queryKey)` | Menghapus satu kunci |
| `findAll(filters?)` | Mencantumkan query yang cocok |
| `cancelAll(filters?)` | Membatalkan query yang cocok yang sedang berjalan |
| `subscribe(queryKey, observer, cacheTime?)` | Langganan perubahan tingkat rendah |

Filter adalah objek `QueryFilters` — `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }` — **bukan** array kunci mentah. Pencocokan kunci parsial adalah default-nya:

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

`client.dehydrate()` dan `client.hydrate(dehydratedState)` bekerja langsung tanpa flag SSR tambahan (`ssr.enabled` saat ini tidak digunakan dan `ssr.dehydrateTimeout` belum diimplementasikan). Berikan `dehydratedState` ke `<NetronProvider>` sehingga `useHydration()` mengekspos flag hidrasi bagi komponen yang harus menghindari ketidakcocokan hidrasi pada render pertama. `<NetronProvider>` juga menjaga hidrasi `dehydratedState` terhadap perubahan cakupan query yang terjadi antara render awal dan eksekusi efek sehingga data SSR yang usang tidak diterapkan setelah reset autentikasi atau cakupan.

## Manajemen state {#state-management}

`netron-react` **tidak** menyertakan pustaka state serbaguna. (Modul atom `state/` yang sebelumnya tidak diekspor telah dihapus — tidak ada subjalur `@omnitron-dev/netron-react/state`.) Untuk state UI lokal, gunakan primitif milik React sendiri; untuk store tingkat aplikasi, pilih `createPrismStore` / `createPersistedStore` milik Prism dari `@omnitron-dev/prism/state` (persistensi sadar-versi). State server berada di cache query, bukan di store terpisah.

## Devtools {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **Sudah dibuat kerangkanya (scaffolded), belum merender.** `NetronDevtools` saat ini adalah placeholder yang merender `null` (implementasi panel lengkap masih tertunda). Subjalur `/devtools` juga mengekspor helper logging (`setLogger`, `getLogger`, `setLogLevel`, `log`) dan tipe `DevToolsConfig`. Jangan bergantung pada panel devtools visual terlebih dahulu.

## Pengujian {#testing}

`@omnitron-dev/netron-react/test` menyertakan provider pengujian dalam-memori + helper mock (tanpa WebSocket / fetch sungguhan):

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

`TestNetronProvider` menerima `testConfig` (yang darinya provider membangun klien) atau `client` yang Anda bangun sendiri dengan `createTestClient` — tidak ada prop `services`. Mock dicocokkan pada pasangan `service.method` dan menjawab dengan `response` **statis** atau `error` yang dilempar; `delay` bersifat per-mock, dengan `defaultDelay` sebagai fallback. Tidak ada bentuk fungsi per-panggilan, sehingga mock yang jawabannya harus bergantung pada argumen lebih tepat ditempatkan di klien buatan sendiri daripada di sini.

`createMockService<T>(implementations)` adalah alat terpisah dan menerima **satu** argumen — objek implementasi metode, yang boleh dinamis. Alat ini mengembalikan objek stub biasa untuk diinjeksikan di tempat instance layanan diharapkan; alat ini tidak mendaftarkan apa pun ke provider.

Untuk hook, `createWrapper(client?, testConfig?)` mengembalikan wrapper `renderHook` di sekitar provider yang sama.

Juga diekspor: `createTestClient`, helper query `waitForQuery` / `createQueryKey`, helper asersi `expectLoading` / `expectSuccess` / `expectError`, serta utilitas timer `advanceTimersAndFlush` / `nextTick`.

## Subpath {#subpaths}

Paket ini mengekspos entry point berikut secara persis:

| Subpath | Isi |
| ------- | --- |
| `@omnitron-dev/netron-react` | Root — client, provider, semua hook (`useSensitiveQuery`, `SensitiveQueryOptions`), `QueryRead`, `QueryObserverOptions`, `SubscriptionStatus`, `SubscriptionGap`, `SubscriptionObserver`, `SubscriptionReading`, class cache (`QueryCapacityError`, `QueryLimits`), multi-backend, context hook |
| `@omnitron-dev/netron-react/hooks` | Hook secara terisolasi (`useQuery`, `useSensitiveQuery`, `useMutation`, …) |
| `@omnitron-dev/netron-react/cache` | `QueryCache`, `MutationCache`, `SubscriptionManager`, `QueryCapacityError`, `QueryLimits`, utilitas key |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`, `useAuth`, guard (`AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`) |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools` (placeholder) + helper logging |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`, `createMockService`, utilitas pengujian |

`NetronReactClient`, `MultiBackendProvider`, hook multi-backend,
dan `useService` semuanya berada di entri **root** — tidak ada
subpath `/core`, `/service`, `/multi-backend`, atau `/state`.

## Praktik terbaik {#best-practices}

- **Pilih `useService` daripada `useQuery` mentah.** Tipe mengalir dari
  antarmuka; refactor menjadi aman.
- **Satu client per backend.** Perlakukan sebagai singleton berumur panjang —
  membuatnya ulang saat render akan menghancurkan cache dan koneksi.
- **Lakukan invalidasi dengan filter seluas mungkin yang masuk akal.** Mutasi yang
  memengaruhi beberapa tampilan harus memanggil `invalidateQueries({ queryKey })`
  pada prefiks bersama yang paling luas.
- **Gunakan `select` untuk mengekstrak potongan data.** Mengurangi re-render ketika
  hanya sebagian dari `data` yang berubah.
- **`keepPreviousData`** untuk pagination/filtering agar UI tidak
  berkedip kosong di antara perubahan key.
- **Optimistic update** untuk umpan balik yang cepat; lakukan rollback di
  `onError`; lakukan invalidasi di `onSettled`.
- **`enabled: false`** untuk query kondisional — lebih baik daripada
  early return dari komponen (mempertahankan cache + urutan hook).

## Anti-pattern {#anti-patterns}

- **Memanggil `useQuery` di dalam loop/kondisional.** Aturan hook
  React — gunakan `useQueries` untuk kumpulan yang dinamis.
- **Menyimpan hasil query di state komponen.** Menggagalkan pembagian
  cache; baca langsung dari cache sebagai gantinya.
- **Mencari hook `useSuspenseQuery`.** Hook tersebut tidak ada —
  berikan `suspense: true` ke `useQuery`.
- **Memberikan array key mentah ke `invalidateQueries`.** Fungsi ini menerima
  objek `QueryFilters`: `{ queryKey: [...] }`.
- **Retry kustom di atas retry provider.** Retry ganda akan
  memperbesar beban kegagalan.
- **Me-mount `<MultiBackendProvider>` per rute.** Ini adalah state
  tingkat aplikasi — mount sekali saja di root.
- **Polling alih-alih `useSubscription`** saat server memancarkan
  event tersebut. Subscription lebih hemat dan lebih responsif.

## Lihat juga {#see-also}

- [netron-browser](./browser.md) — transport yang mendasarinya
- [Caching](./caching.md) — internal cache + invalidasi
- [SSR](./ssr.md) — rendering server + hidrasi
- [Pengujian](./testing.md) — provider pengujian + mock
- [Multi-backend](./multi-backend.md) — routing multi-server
- [Prism](../prism/index.md) — komponen UI yang berpasangan dengan hook ini
- [Ringkasan frontend](../overview.md) — gambaran tiga paket
