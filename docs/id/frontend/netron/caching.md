---
sidebar_position: 6
id: "id/frontend/netron/caching"
slug: "/id/docs/frontend/netron/caching"
title: "Penyimpanan Cache"
description: "Cache LRU, stale-while-revalidate, dan invalidasi berbasis tag."
locale: "id"
canonicalId: "frontend/netron/caching"
canonicalSha256: "301ea4e9f384857b"
---

# Penyimpanan Cache {#caching}

netron-browser menyimpan respons HTTP dalam cache melalui **antarmuka HTTP fluent**-nya
(`HttpCacheManager`); netron-react menambahkan lapisan query
cache di atasnya dengan langganan (subscription) yang sadar-React.

## Dua lapisan cache {#two-cache-layers}

| Lapisan | Kapan digunakan |
| ------- | --------------- |
| **Cache fluent netron-browser** (`HttpCacheManager`) | Vanilla JS / web worker / klien HTTP non-React |
| **QueryCache netron-react** | Aplikasi React — digunakan oleh `useQuery` |

Keduanya berbagi semantik TTL / stale-while-revalidate / invalidasi tag
yang sama. Pilih salah satu — jangan melakukan double-cache.

> Cache fluent bersifat opt-in per panggilan (`.cache(...)`) pada
> layanan yang diperoleh melalui `peer.queryFluentInterface(...)`. Jalur
> dasar `createClient()` / `HttpClient` **tidak** melakukan cache —
> opsi `http.caching` / `http.cacheTTL`-nya saat ini tidak
> aktif.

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
| `staleTime` | `0` | Data tetap segar selama N ms; selama masih segar, tidak ada pengambilan ulang saat berlangganan |
| `cacheTime` | `5 * 60_000` | Hapus dari cache N ms setelah subscriber terakhir melakukan unmount |
| `refetchOnMount` | `true` | Ambil ulang saat komponen melakukan mount dan berlangganan ke kunci ini |
| `refetchOnWindowFocus` | `true` | Ambil ulang saat tab kembali mendapatkan fokus |
| `refetchOnReconnect` | `true` | Ambil ulang saat WS / jaringan tersambung kembali |
| `refetchInterval` | `false` | Pengambilan ulang berkala dalam ms (melewati kunci yang sedang berjalan dan nilai tidak valid/`> 2_147_483_647` ms) |
| `refetchIntervalInBackground` | `false` | Lanjutkan polling interval saat tab tersembunyi (`document.hidden`) |
| `enabled` | `true` | Lewati query jika bernilai `false` |
| `placeholderData` | — | Nilai awal sebelum pengambilan pertama |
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

Argumen dibandingkan menggunakan deep-equal — `{a:1, b:2}` dan `{b:2, a:1}`
dianggap cocok. Helper pencocokan kunci tingkat rendah dan batching (`hashQueryKey`,
`matchQueryKey`, `matchQueryFilters`, `batchUpdates`, `deepEqual`,
`calculateRetryDelay`, `createAbortSignal`) juga dapat diimpor langsung dari
`@omnitron-dev/netron-react/cache`.

### Akses cache secara terprogram {#programmatic-cache-access}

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
      <Button onClick={() => cache.set(['users', 'getUser', 'u_42'], updatedUser)}>
        Patch cached value
      </Button>
      <Button onClick={() => client.clear()}>
        Nuke everything
      </Button>
    </>
  );
}
```

Metode filter bergaya TanStack berada pada **klien**; metode
baca/tulis tingkat rendah berada pada **QueryCache**
(`client.getQueryCache()`):

| Metode | Berada pada | Efek |
| ------ | ----------- | ---- |
| `getQueryCache().get(key)` | cache | Membaca data cache tanpa berlangganan |
| `getQueryCache().set(key, data)` | cache | Menulis ke cache secara langsung dan menggantikan pembacaan yang sedang berjalan untuk kunci tersebut |
| `getQueryCache().setError(key, error)` | cache | Mencatat status error eksplisit pada entri query |
| `getQueryCache().getReadStats()` | cache | Mengagregasi penghitung penerimaan pembacaan (`active`, `queued`, `peak`, `peakQueued`, `started`, `joined`, `rejected`, `cancelled`, `retries`) — tanpa kunci, pengguna, atau payload |
| `invalidateQueries(filters)` | client | Menandai query reguler dan infinite yang cocok sebagai basi sambil tetap menampilkan nilai cache; subscriber aktif mengambil ulang (query infinite menyegarkan halaman yang dipertahankan secara berurutan dan melakukan commit bersama) |
| `removeQueries(filters)` | client | Menghapus dari cache |
| `cancelQueries(filters)` | client | Membatalkan query yang sedang berjalan yang cocok dengan filter |
| `prefetchQuery(key, (signal) => ..., opts?)` | client | Menghangatkan cache tanpa rendering; bergabung dengan pembacaan yang sudah tertunda meskipun antrean penuh, jika tidak akan dilewati tanpa mengalokasikan state cache saat kapasitas penuh |
| `resetQueryScope()` | client | Menaikkan revisi cakupan query (`getQueryScopeRevision()`), membersihkan cache query + mutasi, dan memberi tahu provider |
| `clear()` | client | Menghapus semuanya |

Penulisan langsung (`set`) dan invalidasi menggantikan pembacaan yang sedang berjalan serta memberi sinyal
pembatalan sehingga respons terlambat dari permintaan sebelumnya tidak dapat menimpa state
yang lebih baru. Query reguler dan query infinite menyimpan entri cache yang terpisah, sedangkan
metode filter klien (`invalidateQueries`, `removeQueries`, `cancelQueries`)
mencocokkan keduanya dengan `QueryFilters` yang sama.

### Batas akun dan izin {#account-and-permission-boundaries}

Setelah transport menyelesaikan pembaruan token apa pun, respons akhir `401` atau `403` akan menghapus
entri reguler maupun infinite untuk kunci query persis tersebut (termasuk halaman dan kursor yang
dipertahankan) serta membuang salinan yang ditampilkan melalui `keepPreviousData`. Gangguan sementara
dapat membiarkan respons sukses terakhir tetap terlihat, sedangkan begitu akses ditolak,
gangguan berikutnya akan menjaga hasilnya tetap kosong.

Saat server mengirimkan event pencabutan akses sebelum pembacaan berikutnya, tandai
kunci yang terdampak segera:

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` membatalkan pembacaan yang tertunda untuk kunci tersebut sehingga respons yang terlambat tidak dapat
mengisinya kembali, dan observer mengabaikan `initialData` serta `placeholderData` selama
penolakan tersimpan di cache hingga pembacaan berikutnya berhasil atau terjadi penulisan eksplisit.

Mulai Omnitron 0.4.42, `NetronReactClient` secara otomatis memantau
`AuthenticationClient` yang dikonfigurasi melalui `watchAuthScope` (menggunakan `WeakRef` agar klien
tidak tertahan di memori) dan mereset cache query serta mutasi setiap kali
cakupan terautentikasi berubah (ID pengguna, ID sesi, peran, izin, cakupan,
jenis/penerbit/audiens token, token opaque, atau metadata konteks yang tidak kosong).
Pembaruan token biasa yang mempertahankan cakupan terverifikasi yang sama akan menjaga cache
tetap utuh.

Saat aplikasi Anda mengganti batas otorisasi di luar token autentikasi itu
sendiri (misalnya workspace, tenant, atau organisasi yang aktif), reset
cakupan cache secara eksplisit tanpa memutus koneksi transport:

- Panggil `client.resetQueryScope()` pada `NetronReactClient` backend tunggal
  (`<NetronProvider>` memberi kunci pada subtree konteksnya dengan `getQueryScopeRevision()` sehingga
  observer melakukan remount dengan bersih sementara kepemilikan transport tetap berada di luar batas
  berkunci tersebut).
- Teruskan prop `cacheScope` opaque (revisi tenant/organisasi/izin, bukan
  token) ke `<MultiBackendProvider cacheScope={scopeRevision}>`.
- Sertakan workspace atau tenant yang aktif dalam kunci query dan nonaktifkan
  `keepPreviousData` saat melintasi batas otorisasi.

### Pembatasan pembacaan bersama dan pembatalan {#bounded-shared-reads-and-cancellation}

Setiap `QueryCache` memberlakukan `QueryScheduler` per-cache setelah penggabungan kunci
query dan sebelum pengiriman RPC. Konfigurasikan batas melalui `QueryLimits` pada
`NetronReactClient` (`cache: { maxConcurrent, maxQueued }`) atau
`<MultiBackendProvider cacheOptions={{ maxConcurrent, maxQueued }}>`:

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

Batas yang tidak valid melempar `RangeError`. Pembacaan berbeda di luar antrean FIFO ditolak
dengan `QueryCapacityError` (`retryable === false`), sementara percobaan ulang tetap menggunakan slot
penerimaan yang sama. `QueryCache` juga melacak pembaca aktif yang diaktifkan secara terpisah dari
pendengar pasif: ketika observer terakhir yang aktif melakukan unmount atau dinonaktifkan, pembacaan
latar belakang yang tidak dipertahankan dibatalkan setelah satu microtask (menjaga React
StrictMode dan langganan ulang sibling). Pengambilan eksplisit `refetch()`,
`prefetchQuery()`, dan `suspense: true` tetap dipertahankan meskipun terjadi unmount.

Untuk menambal nilai cache secara fungsional, lakukan baca-lalu-tulis (read-then-set):

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### Pola filter {#filter-patterns}

Metode filter klien menerima objek `QueryFilters` —
`{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`.
`queryKey` berupa pencocokan awalan (prefix match) secara default; tambahkan `exact: true` untuk
pencocokan persis.

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

Bentuk fungsional `predicate` memungkinkan Anda melakukan invalidasi berdasarkan usia,
status, atau kondisi khusus lainnya.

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

`isStale` diekspos pada hasil — komponen dapat menampilkan indikator
"sedang menyegarkan" yang halus saat stale-while-revalidate
berjalan.

## Pembaruan optimistik {#optimistic-updates}

```tsx
const updateProfile = users.updateProfile.useMutation({
  onMutate: async (newProfile) => {
    // 1. Cancel any in-flight queries that would clobber the optimistic update
    client.cancelQueries({ queryKey: ['users', 'getUser', userId] });

    // 2. Snapshot the previous value
    const previous = cache.get(['users', 'getUser', userId]);

    // 3. Optimistically update
    cache.set(['users', 'getUser', userId], {
      ...previous,
      ...newProfile,
    });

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
1. **Batalkan** untuk menghindari race condition dengan pengambilan yang sedang berjalan.
2. **Snapshot** untuk rollback.
3. **Penulisan optimistik** untuk umpan balik UI yang instan.
4. **Rollback saat error** — pulihkan snapshot.
5. **Invalidasi saat selesai (settled)** — sinkronkan ulang dengan kebenaran server.

## Invalidasi berbasis tag {#tag-based-invalidation}

Untuk klien HTTP non-React, lampirkan `HttpCacheManager` ke
peer dan beri tag pada panggilan melalui fluent `.cache({ tags })`:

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
  .api.getUser('u_42');

// Later, when user u_42 changes — invalidate by tag.
// (The array form of invalidate() matches tags; a bare string
// matches cache keys, so pass tags as an array.)
cache.invalidate(['user:u_42']);

// Or all pro-tier cached data:
cache.invalidate(['tier:pro']);
```

Tag berupa string bebas — pola umum:

- `user:<id>` — menginvalidasi query milik satu pengguna
- `tenant:<id>` — menginvalidasi query milik satu tenant
- `entity:<type>` — menginvalidasi satu koleksi
- `feature:<flag>` — menginvalidasi saat suatu flag berubah

Satu entri cache dapat memiliki banyak tag; menginvalidasi salah satu
tag akan menghapus entri tersebut. `cache.invalidate()` juga menerima kunci
`RegExp` atau string `'prefix*'` untuk invalidasi berbasis pola.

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

Saat pengguna mengarahkan kursor ke tautan, lakukan prefetch data target agar
halaman tujuan langsung dirender secara instan. `fetcher` menerima `AbortSignal`;
`prefetchQuery` bergabung dengan pembacaan yang sudah tertunda untuk kunci yang sama meskipun antrean
pembacaan penuh, dan jika tidak akan dilewati tanpa mengalokasikan state cache (menaikkan
`getReadStats().rejected`) saat kapasitas jenuh.

## Statistik cache {#cache-stats}

`HttpCacheManager` fluent mengekspos statistik hit/miss:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Tampilkan di devtools atau dasbor metrik.

## Paritas React Query {#react-query-parity}

API QueryCache netron-react sengaja dirancang kompatibel dengan TanStack
Query pada tingkat tinggi — jika Anda pernah menggunakan React
Query, model mentalnya tetap berlaku. Perbedaannya:

- Kunci cache adalah `[service, method, args]`, bukan bentuk bebas.
- Didukung oleh netron-browser, bukan fetch mentah.
- Berlangganan melalui hook `useService` / `useQuery`; bentuknya sama.

## Praktik terbaik {#best-practices}

- **`staleTime` ≥ 30 d** untuk sebagian besar query baca — menghemat
  pengambilan ulang yang tidak perlu.
- **`refetchOnWindowFocus: true`** untuk dasbor dan tampilan
  admin — menjaga data tetap segar setelah kembali ke tab.
- **Pembaruan optimistik** untuk mutasi dengan umpan balik cepat — tetapi
  selalu lakukan invalidasi saat selesai agar selaras dengan kebenaran server.
- **Invalidasi dengan kunci terluas yang masuk akal** setelah mutasi —
  menginvalidasi `['users']` setelah membuat pengguna mencakup pemanggil `list`
  + `count` + `getUser`.
- **Gunakan tag untuk klien non-React** — lebih mudah dipahami
  dibandingkan pola kunci.
- **Jangan men-cache panggilan mutasi.** `delete` / `update` tidak boleh
  pernah membaca dari cache.

## Anti-pattern {#anti-patterns}

- **`staleTime: 0` di mana-mana.** Mengalahkan tujuan caching; setiap mount
  melakukan pengambilan ulang.
- **`cacheTime: Infinity`.** Cache tumbuh tanpa batas; panggilan pertama
  setelah memuat ulang halaman tetap dingin (cold).
- **Penulisan cache manual dari banyak komponen.** Gunakan
  invalidasi; penulisan manual mudah menyimpang.
- **Men-cache daftar berhalaman tanpa kunci yang sadar-halaman.**
  `[users, list, {page: 1}]` dan `[users, list, {page: 2}]`
  harus menjadi kunci yang terpisah.
- **Menginvalidasi setelah setiap ketukan tombol.** Lakukan debounce atau pindahkan ke
  `onBlur`.

## Lihat juga {#see-also}

- [Klien browser](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — `HttpCacheManager` fluent / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Multi-backend](./multi-backend.md) — cache bersama antar backend
