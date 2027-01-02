---
sidebar_position: 6
id: "id/frontend/netron/caching"
slug: "/id/docs/frontend/netron/caching"
title: "Penembolokan"
description: "Cache LRU, stale-while-revalidate, invalidasi tag."
locale: "id"
canonicalId: "frontend/netron/caching"
canonicalSha256: "777b917ac7153d66"
---

# Penembolokan {#caching}

netron-browser menyimpan respons HTTP dalam cache melalui **antarmuka HTTP fluent** (`HttpCacheManager`); netron-react menambahkan lapisan query cache di atasnya dengan langganan yang sadar-React.

## Dua lapisan cache {#two-cache-layers}

| Lapisan | Kapan digunakan |
| ------- | --------------- |
| **cache fluent netron-browser** (`HttpCacheManager`) | Vanilla JS / web worker / klien HTTP non-React |
| **QueryCache netron-react** | Aplikasi React — digunakan oleh `useQuery` |

Keduanya berbagi semantik TTL / stale-while-revalidate / invalidasi tag yang sama. Pilih salah satu — jangan lakukan double-cache.

> Cache fluent bersifat opt-in per panggilan (`.cache(...)`) pada layanan yang diperoleh melalui `peer.queryFluentInterface(...)`. Jalur dasar `createClient()` / `HttpClient` **tidak** melakukan caching (`NetronClientOptions.http` tidak memiliki opsi caching; hanya `HttpBackendOptions` multi-backend yang mempertahankan field warisan yang tidak aktif `caching`/`cacheTTL`/`batching`).

## QueryCache netron-react {#netron-react-querycache}

Digunakan secara otomatis oleh setiap `useQuery` / `useService(...).x.useQuery`:

```tsx
const { data, isLoading, isStale } = users.getUser.useQuery([userId], {
  staleTime:    30_000,
  cacheTime:    5 * 60_000,
  refetchOnWindowFocus:  true,
  refetchOnReconnect:    true,
  refetchInterval:       60_000,
});
```

| Opsi | Default | Arti |
| ---- | ------- | ---- |
| `staleTime` | `0` | Data dianggap segar selama N ms; selama segar, tidak ada refetch saat mount/subscribe |
| `cacheTime` | `5 * 60_000` | Hapus dari cache N ms setelah subscriber terakhir melakukan unmount |
| `refetchOnWindowFocus` | `true` | Refetch saat tab kembali mendapatkan fokus |
| `refetchOnReconnect` | `true` | Refetch saat WS / jaringan terhubung kembali |
| `refetchInterval` | `false` | Refetch berkala dalam ms (berbagi satu timer per `(cache, delay, queryKey)` di seluruh observer; melewati tick yang sedang berjalan/antre/backoff serta nilai yang tidak valid/`> 2_147_483_647` ms) |
| `refetchIntervalInBackground` | `false` | Lanjutkan polling interval saat tab tersembunyi (`document.hidden`) |
| `enabled` | `true` | Lewati query jika bernilai `false` |
| `placeholderData` | — | Nilai awal sebelum fetch pertama |
| `select` | — | Transformasi `data` per langganan |

### Kunci cache {#cache-key}

Dihasilkan dari `[service, method, args]`:

```typescript
// All these are the same cache key:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_42']);

// These are different keys:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_43']);
```

Argumen dibandingkan dengan deep-equal — `{a:1, b:2}` dan `{b:2, a:1}` dianggap cocok. Helper pencocokan kunci tingkat rendah dan batching (`hashQueryKey`, `matchQueryKey`, `matchQueryFilters`, `batchUpdates`, `deepEqual`, `calculateRetryDelay`, `createAbortSignal`) juga dapat diimpor langsung dari `@omnitron-dev/netron-react/cache`.

### Akses cache terprogram {#programmatic-cache-access}

```tsx
import { useNetronClient } from '@omnitron-dev/netron-react';

function CacheManager() {
  const client = useNetronClient();
  const cache  = client.getQueryCache();

  return (
    <>
      <Button onClick={() => client.invalidateQueries({ queryKey: ['users'] })}>
        Refresh all users queries
      </Button>
      <Button onClick={() => client.removeQueries({ queryKey: ['users', 'getUser', 'u_42'] })}>
        Drop one specific
      </Button>
      <Button onClick={() => client.setQueryData(['users', 'getUser', 'u_42'], updatedUser)}>
        Patch cached value
      </Button>
      <Button onClick={() => client.clear()}>
        Nuke everything
      </Button>
    </>
  );
}
```

Metode filter bergaya TanStack berada pada **client**; metode baca/tulis tingkat rendah berada pada **QueryCache** (`client.getQueryCache()`):

| Metode | Berada pada | Efek |
| ------ | ----------- | ---- |
| `getQueryCache().get(key)` | cache | Membaca data yang di-cache tanpa berlangganan |
| `getQueryCache().set(key, data)` | cache | Menulis ke cache secara langsung dan menggantikan pembacaan yang sedang berlangsung untuk kunci tersebut |
| `getQueryCache().setError(key, error)` | cache | Mencatat status error eksplisit pada entri query |
| `getQueryCache().getReadStats()` | cache | Mengagregasi penghitung admisi pembacaan (`active`, `queued`, `peak`, `peakQueued`, `started`, `joined`, `rejected`, `cancelled`, `retries`) — tanpa kunci, pengguna, atau payload |
| `invalidateQueries(filters)` | client | Menandai query reguler dan infinite yang cocok sebagai stale sambil tetap menampilkan nilai cache; subscriber aktif melakukan refetch (query infinite menyegarkan halaman yang dipertahankan secara berurutan dan melakukan commit bersama) |
| `removeQueries(filters)` | client | Menghapus dari cache |
| `cancelQueries(filters)` | client | Membatalkan query yang sedang berlangsung yang cocok dengan filter |
| `prefetchQuery(key, (signal) => ..., opts?)` | client | Menghangatkan cache tanpa rendering; bergabung dengan pembacaan yang sudah tertunda meskipun antrean penuh, jika tidak dilewati tanpa mengalokasikan state cache saat jenuh |
| `resetQueryScope()` | client | Menaikkan revisi cakupan query (`getQueryScopeRevision()`), membersihkan cache query + mutasi, dan memberi tahu provider |
| `clear()` | client | Menghapus semuanya |

Penulisan langsung (`set`) dan invalidasi menggantikan pembacaan yang sedang berlangsung serta memberi sinyal pembatalan sehingga respons terlambat dari permintaan sebelumnya tidak dapat menimpa state yang lebih baru. Setiap snapshot query melacak `QueryRead` (`lastReadRevision: number` dan `isReadConfirmed: boolean`): `lastReadRevision` bertambah secara monotonik satu kali per pembacaan cache yang diterima di seluruh observer, sedangkan penulisan lokal (`set`/`update`), `invalidate`, `setError`, retry backoff (`onBackoff`), dan hidrasi SSR mengubah `isReadConfirmed` menjadi `false` tanpa mengembalikan `lastReadRevision`. Melakukan remount dengan data yang dipertahankan dan error yang tercatat akan menampilkan status `'error'` alih-alih menyembunyikan pembacaan latar belakang yang gagal. Query reguler dan query infinite menyimpan entri cache terpisah, sedangkan metode filter client (`invalidateQueries`, `removeQueries`, `cancelQueries`) mencocokkan keduanya dengan `QueryFilters` yang sama.

### Batas akun dan izin {#account-and-permission-boundaries}

Setelah transport menyelesaikan pembaruan token apa pun, respons akhir `401` atau `403` menghapus entri reguler maupun infinite untuk kunci query persis tersebut (termasuk halaman dan kursor yang dipertahankan) serta membuang salinan apa pun yang ditampilkan melalui `keepPreviousData`. Gangguan sementara dapat membiarkan respons sukses terakhir tetap terlihat, sedangkan setelah akses ditolak, gangguan berikutnya tetap membuat hasil kosong.

Saat server mendorong event access-revoked sebelum pembacaan berikutnya, tandai kunci yang terdampak segera:

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` membatalkan pembacaan yang tertunda untuk kunci tersebut sehingga respons yang terlambat tidak dapat mengisinya kembali, dan observer mengabaikan `initialData` serta `placeholderData` selama penolakan masih di-cache hingga pembacaan berikutnya berhasil atau penulisan eksplisit dilakukan.

Sejak Omnitron 0.4.42, `NetronReactClient` secara otomatis memantau `AuthenticationClient` yang dikonfigurasikan melalui `watchAuthScope` (menggunakan `WeakRef` agar client tidak tertahan di memori) dan mereset cache query serta mutasi setiap kali cakupan terautentikasi berubah (ID pengguna, ID sesi, peran, izin, scope, tipe/penerbit/audiens token, opaque token, atau metadata konteks yang tidak kosong). Pembaruan token biasa yang mempertahankan cakupan terverifikasi yang sama tetap menjaga cache tetap utuh.

Saat aplikasi Anda berpindah batas otorisasi di luar token autentikasi itu sendiri (misalnya workspace, tenant, atau organisasi aktif), reset cakupan cache secara eksplisit tanpa memutus koneksi transport:

- Panggil `client.resetQueryScope()` pada `NetronReactClient` single-backend (`<NetronProvider>` memberi kunci pada subtree konteksnya dengan `getQueryScopeRevision()` sehingga observer melakukan remount secara bersih sementara kepemilikan transport tetap berada di luar batas kunci tersebut).
- Teruskan prop `cacheScope` yang buram (revisi tenant/org/izin, bukan token) ke `<MultiBackendProvider cacheScope={scopeRevision}>`.
- Sertakan workspace atau tenant aktif di dalam kunci query dan nonaktifkan `keepPreviousData` saat melintasi batas otorisasi.
- Gunakan [`useSensitiveQuery`](./react.md#usesensitivequery) untuk tampilan yang harus ditarik secara sinkron saat `pagehide`, tab tersembunyi, atau blur jendela. Varian sensitif berada di namespace cache privat yang terisolasi dari entri `useQuery` biasa (dan dikecualikan dari `dehydrate()`), langsung kedaluwarsa saat observer terakhir melakukan unmount, dan tetap dicabut oleh `remove(queryKey)` publik, `invalidate(queryKey)`, `cancelAll`, serta penolakan akses 401/403.

### Pembacaan bersama terbatas dan pembatalan {#bounded-shared-reads-and-cancellation}

Setiap `QueryCache` memberlakukan `QueryScheduler` per-cache setelah koalesensi kunci query dan sebelum pengiriman RPC. Konfigurasikan batas melalui `QueryLimits` pada `NetronReactClient` (`cache: { maxConcurrent, maxQueued }`) atau `<MultiBackendProvider cacheOptions={{ maxConcurrent, maxQueued }}>`:

```typescript
import {
  NetronReactClient,
  QueryCapacityError,
  type QueryLimits,
} from '@omnitron-dev/netron-react';

const limits: QueryLimits = {
  maxConcurrent: 16, // default 16 (safe integer >= 1)
  maxQueued: 256,    // default 256 (safe integer >= 0; 0 rejects immediately when busy)
};

const client = new NetronReactClient({
  url: 'https://api.example.com',
  transport: 'http',
  cache: limits,
});

try {
  // Inspect aggregate admission counters without exposing keys or user data:
  const stats = client.getQueryCache().getReadStats();
  console.log(stats.active, stats.queued, stats.joined, stats.rejected);
} catch (error) {
  if (error instanceof QueryCapacityError) {
    // `retryable === false` — distinct reads exceeded maxConcurrent + maxQueued
  }
}
```

Batas yang tidak valid melempar `RangeError`. Pembacaan berbeda di luar antrean FIFO ditolak dengan `QueryCapacityError` (`retryable === false`), sementara percobaan ulang mempertahankan slot admisi yang sama. `QueryCache` juga melacak pembaca aktif yang diaktifkan secara terpisah dari pendengar pasif: saat observer terakhir yang diaktifkan melakukan unmount atau dinonaktifkan, pembacaan latar belakang yang tidak dipertahankan akan dibatalkan setelah satu microtask (mempertahankan React StrictMode dan langganan ulang saudara). `refetch()` eksplisit, `prefetchQuery()`, dan fetch `suspense: true` tetap dipertahankan di seluruh unmount.

Untuk membaca atau menambal nilai cache secara fungsional secara langsung, gunakan `client.getQueryData(queryKey)` dan `client.setQueryData(queryKey, updater)` (yang memancarkan `'queryUpdated'` ke observer aktif):

```tsx
const prev = client.getQueryData<User>(['users', 'getUser', 'u_42']);
client.setQueryData<User>(['users', 'getUser', 'u_42'], (cur) =>
  cur ? { ...cur, ...patch } : prev,
);
```

### Pola filter {#filter-patterns}

Metode filter client menerima objek `QueryFilters` — `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`. `queryKey` secara default merupakan pencocokan prefiks; tambahkan `exact: true` untuk pencocokan persis.

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

Bentuk `predicate` fungsional memungkinkan Anda melakukan invalidasi berdasarkan usia, state, atau kondisi kustom apa pun.

## Stale-while-revalidate {#stale-while-revalidate}

```tsx
users.getUser.useQuery([userId], {
  staleTime: 30_000,
  cacheTime: 5 * 60_000,
});
```

Alur saat komponen melakukan mount:

```mermaid
flowchart LR
  Mount[Component mounts]
  Mount --> Check{In cache?}
  Check -- no --> Fetch[fetch + return]
  Check -- fresh --> Return[return cached]
  Check -- stale --> Revalidate[return stale + fetch in background]
  Revalidate --> UpdateCache[on success: cache update + re-render]
```

`isStale` diekspos dalam hasil — komponen dapat menampilkan indikator "menyegarkan" yang halus saat stale-while-revalidate berjalan.

## Pembaruan optimistik {#optimistic-updates}

```tsx
const updateProfile = users.updateProfile.useMutation({
  onMutate: async ([newProfile]) => {
    // 1. Cancel any in-flight queries that would clobber the optimistic update
    client.cancelQueries({ queryKey: ['users', 'getUser', userId] });

    // 2. Snapshot the previous value
    const previous = cache.get<User>(['users', 'getUser', userId]);

    // 3. Optimistically update
    if (previous) {
      cache.set(['users', 'getUser', userId], {
        ...previous,
        ...newProfile,
      });
    }

    // 4. Return context for rollback
    return { previous };
  },
  onError: (err, _newProfile, context) => {
    // Rollback to snapshot
    if (context?.previous) {
      cache.set(['users', 'getUser', userId], context.previous);
    }
  },
  onSettled: () => {
    // Always re-fetch authoritative state
    client.invalidateQueries({ queryKey: ['users', 'getUser', userId] });
  },
});
```

Pola:
1. **Cancel** untuk menghindari race condition dengan fetch yang sedang berlangsung.
2. **Snapshot** untuk rollback.
3. **Penulisan optimistik** untuk umpan balik UI instan.
4. **Rollback saat error** — pulihkan snapshot.
5. **Invalidate saat settled** — sinkronkan ulang dengan kebenaran server.

## Invalidasi berbasis tag {#tag-based-invalidation}

Untuk klien HTTP non-React, lampirkan `HttpCacheManager` ke peer dan beri tag pada panggilan melalui `.cache({ tags })` yang fluent:

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

const users = await peer.queryFluentInterface<UserService>('users@1.0.0');

// Tag a cached call with arbitrary labels:
await users
  .cache({
    maxAge:               60_000,
    staleWhileRevalidate: 10_000,
    tags:                 ['user:u_42', 'tier:pro'],
  })
  .getUser('u_42');

// Later, when user u_42 changes — invalidate by tag.
// (The array form of invalidate() matches tags; a bare string
// matches cache keys, so pass tags as an array.)
cache.invalidate(['user:u_42']);

// Or all pro-tier cached data:
cache.invalidate(['tier:pro']);
```

Tag adalah string bebas — pola umum:

- `user:<id>` — invalidasi query satu pengguna
- `tenant:<id>` — invalidasi query satu tenant
- `entity:<type>` — invalidasi satu koleksi
- `feature:<flag>` — invalidasi saat sebuah flag berubah

Satu entri cache dapat membawa beberapa tag; menginvalidasi salah satu tag akan menghapus entri tersebut dan melepaskan pembacaan tertunda yang sedang berlangsung yang cocok. `cache.invalidate()` juga menerima `RegExp` kunci atau string `'prefix*'` untuk invalidasi berbasis pola.

`HttpCacheManager` juga mengekspos objek `scope` yang dirotasi saat `clear()` (mencabut pengisian yang sedang berlangsung dan mereset cakupan deduplikasi), `getShared(key, fetcher, options, onEntry?, signal?)` untuk menggabungkan cache miss bersamaan yang berbagi kebijakan cache dan tag terurut yang cocok, serta eviksi berdasarkan urutan penulisan gabungan `maxEntries` + `maxSizeBytes` (entri berukuran berlebih melewati penyimpanan dan menghapus nilai lama apa pun pada kunci tersebut tanpa mengeluarkan entri yang tidak terkait). Di `QueryBuilder`, `.dedupe(intentId)` membatasi deduplikasi yang sedang berlangsung ke `(transport, cacheManager.scope, service, method, intent, optimistic)` (penulisan optimistik hanya melakukan deduplikasi dengan `.dedupe(intentId)` eksplisit), `.optimistic()` dan `.background()` tidak dapat digabungkan, dan `.invalidateOn(tags)` menginvalidasi tag satu kali saat berhasil di dalam `cacheManager.scope` asal.

## Prefetching {#prefetching}

```tsx
import { useNetronClient, useService } from '@omnitron-dev/netron-react';

function ProjectLink({ id }: { id: string }) {
  const client   = useNetronClient();
  const projects = useService<ProjectService>('projects');
  return (
    <Link
      to={`/projects/${id}`}
      onMouseEnter={() => {
        client.prefetchQuery(
          ['projects', 'getProject', id],
          (signal) => client.invoke('projects', 'getProject', [id], { signal }),
        );
      }}
    >
      {name}
    </Link>
  );
}
```

Saat pengguna mengarahkan kursor ke sebuah tautan, lakukan prefetch data target agar tujuan dirender secara instan. `fetcher` menerima `AbortSignal`; `prefetchQuery` bergabung dengan pembacaan yang sudah tertunda untuk kunci yang sama meskipun antrean pembacaan penuh, dan jika tidak akan melewati tanpa mengalokasikan state cache (menaikkan `getReadStats().rejected`) saat kapasitas jenuh.

## Statistik cache {#cache-stats}

`HttpCacheManager` yang fluent mengekspos statistik hit/miss:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Tampilkan di devtools atau dasbor metrik.

## Kesetaraan React Query {#react-query-parity}

API QueryCache netron-react secara sengaja kompatibel dengan TanStack Query di tingkat tinggi — jika Anda pernah menggunakan React Query, model mentalnya terbawa langsung. Perbedaannya:

- Kunci cache adalah `[service, method, args]`, bukan bentuk bebas.
- Didukung oleh netron-browser, bukan fetch mentah.
- Berlangganan melalui hook `useService` / `useQuery`; bentuknya sama.

## Praktik terbaik {#best-practices}

- **`staleTime` ≥ 30 dtk** untuk sebagian besar query baca — menghemat refetch yang tidak perlu.
- **`refetchOnWindowFocus: true`** untuk dasbor dan antarmuka admin — menjaga data tetap segar setelah kembali ke tab.
- **Pembaruan optimistik** untuk mutasi dengan umpan balik cepat — tetapi selalu lakukan invalidasi saat settled agar selaras dengan kebenaran server.
- **Invalidasi berdasarkan kunci terluas yang masuk akal** setelah mutasi — menginvalidasi `['users']` setelah membuat pengguna menangkap pemanggil `list` + `count` + `getUser`.
- **Gunakan tag untuk klien non-React** — lebih mudah dipahami daripada pola kunci.
- **Jangan cache panggilan mutasi.** `delete` / `update` tidak boleh pernah membaca dari cache.

## Anti-pola {#anti-patterns}

- **`staleTime: 0` di mana-mana.** Menggagalkan caching; setiap mount
  melakukan refetch.
- **`cacheTime: Infinity`.** Cache bertambah tanpa batas; panggilan pertama
  setelah muat ulang halaman tetap dalam kondisi cold.
- **Penulisan cache manual dari beberapa komponen.** Gunakan
  invalidasi; penulisan manual mudah menyimpang.
- **Melakukan caching daftar berhalaman tanpa key yang peka terhadap halaman.**
  `[users, list, {page: 1}]` dan `[users, list, {page: 2}]`
  harus berupa key yang terpisah.
- **Melakukan invalidasi setelah setiap ketikan.** Gunakan debounce atau pindahkan ke
  `onBlur`.

## Lihat juga {#see-also}

- [Klien browser](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — `HttpCacheManager` / `.cache()` yang fluent
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Multi-backend](./multi-backend.md) — cache bersama lintas backend
