---
sidebar_position: 6
id: "id/frontend/netron/caching"
slug: "/id/docs/frontend/netron/caching"
title: "Penyimpanan Cache"
description: "Cache LRU, stale-while-revalidate, dan invalidasi berbasis tag."
locale: "id"
canonicalId: "frontend/netron/caching"
canonicalSha256: "a9a7d139dab3f450"
---

# Penyimpanan Cache {#caching}

netron-browser menyimpan cache respons HTTP melalui **antarmuka HTTP
fluent** miliknya (`HttpCacheManager`); netron-react menambahkan
lapisan query cache di atasnya dengan langganan (subscription) yang
sadar-React.

## Dua lapisan cache {#two-cache-layers}

| Lapisan | Kapan digunakan |
| ------- | --------------- |
| **Cache fluent netron-browser** (`HttpCacheManager`) | Aplikasi Vanilla JS / web worker / klien HTTP non-React |
| **QueryCache netron-react** | Aplikasi React — digunakan oleh `useQuery` |

Keduanya berbagi semantik TTL / stale-while-revalidate / invalidasi
tag yang sama. Pilih salah satu — jangan lakukan double-cache.

> Cache fluent bersifat opsional per pemanggilan (`.cache(...)`) pada
> layanan yang diperoleh melalui `peer.queryFluentInterface(...)`. Jalur
> dasar `createClient()` / `HttpClient` **tidak** melakukan caching —
> opsi `http.caching` / `http.cacheTTL` miliknya saat ini tidak aktif.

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

| Opsi | Bawaan | Arti |
| ---- | ------ | ---- |
| `staleTime` | `0` | Data dianggap segar selama N ms; selama masih segar, tidak ada refetch saat subscribe |
| `cacheTime` | `5 * 60_000` | Hapus dari cache N ms setelah subscriber terakhir melakukan unmount |
| `refetchOnMount` | `true` | Lakukan refetch saat komponen melakukan mount dan berlangganan key ini |
| `refetchOnWindowFocus` | `true` | Lakukan refetch saat tab mendapatkan fokus kembali |
| `refetchOnReconnect` | `true` | Lakukan refetch saat WS / jaringan tersambung kembali |
| `refetchInterval` | `false` | Refetch berkala dalam satuan ms |
| `enabled` | `true` | Lewati query saat bernilai `false` |
| `placeholderData` | — | Nilai awal sebelum fetch pertama |
| `select` | — | Transformasi `data` per langganan |

### Key cache {#cache-key}

Dibuat dari `[service, method, args]`:

```typescript
// All these are the same cache key:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_42']);

// These are different keys:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_43']);
```

Argumen dibandingkan dengan kesetaraan mendalam (deep-equal) — `{a:1, b:2}`
dan `{b:2, a:1}` dianggap cocok. Helper pencocokan key tingkat rendah dan
batching (`hashQueryKey`, `matchQueryKey`, `matchQueryFilters`,
`batchUpdates`, `deepEqual`, `calculateRetryDelay`, `createAbortSignal`)
juga dapat diimpor langsung dari `@omnitron-dev/netron-react/cache`.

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

Metode filter bergaya TanStack berada pada **client**; metode
baca/tulis tingkat rendah berada pada **QueryCache**
(`client.getQueryCache()`):

| Metode | Berada pada | Efek |
| ------ | ----------- | ---- |
| `getQueryCache().get(key)` | cache | Membaca data yang di-cache tanpa berlangganan |
| `getQueryCache().set(key, data)` | cache | Menulis langsung ke cache dan menggantikan pembacaan yang sedang berlangsung (in-flight) untuk key tersebut |
| `getQueryCache().setError(key, error)` | cache | Mencatat status error eksplisit pada entri query |
| `invalidateQueries(filters)` | client | Menandai query reguler dan infinite yang cocok sebagai usang (stale) sembari tetap menampilkan nilai cache yang ada; subscriber aktif melakukan refetch (query infinite menyegarkan halaman yang dipertahankan secara berurutan dan melakukan commit bersamaan) |
| `removeQueries(filters)` | client | Menghapus dari cache |
| `cancelQueries(filters)` | client | Membatalkan query yang sedang berlangsung yang cocok dengan filter |
| `prefetchQuery(key, fetcher)` | client | Memanaskan cache tanpa melakukan rendering |
| `clear()` | client | Menghapus semuanya |

Penulisan langsung (`set`) dan invalidasi menggantikan pembacaan yang sedang
berlangsung serta memberi sinyal pembatalan agar respons terlambat dari
permintaan sebelumnya tidak dapat menimpa status yang lebih baru. Query
reguler dan query infinite menyimpan entri cache terpisah, sedangkan metode
filter client (`invalidateQueries`, `removeQueries`, `cancelQueries`)
mencocokkan keduanya menggunakan `QueryFilters` yang sama.

### Batas akun dan izin {#account-and-permission-boundaries}

Setelah transport menyelesaikan pembaruan token apa pun, respons akhir `401`
atau `403` menghapus baik entri reguler maupun infinite untuk key query
tersebut secara persis (termasuk halaman dan kursor yang dipertahankan) dan
membuang salinan apa pun yang ditampilkan melalui `keepPreviousData`. Gangguan
sementara dapat membiarkan respons sukses terakhir tetap terlihat, sedangkan
begitu akses ditolak, gangguan berikutnya akan mempertahankan hasil tetap
kosong.

Saat server mengirimkan event pencabutan akses sebelum pembacaan berikutnya,
segera tandai key yang terdampak:

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` membatalkan pembacaan yang tertunda untuk key tersebut sehingga
respons yang terlambat tidak dapat mengisinya kembali, dan observer mengabaikan
`initialData` serta `placeholderData` selama penolakan di-cache hingga ada
pembacaan sukses berikutnya atau penulisan eksplisit.

Mengubah kredensial autentikasi pada transport yang sudah ada tetap tidak
mempartisi `QueryCache` secara otomatis. Untuk mencegah pembacaan yang di-cache
milik satu akun atau peran muncul setelah berganti pengguna atau mencabut
akses:

- Sertakan cakupan akun atau izin aktif dalam key query ketika tampilan yang
  di-cache dapat bertahan melewati perubahan identitas.
- Nonaktifkan `keepPreviousData` di lintas batas ruang kerja (workspace) atau
  otorisasi.
- Panggil `client.clear()`, buat `NetronReactClient` baru, atau lakukan remount
  `NetronProvider` / `MultiBackendProvider` dengan `key` React baru saat
  keluar (sign-out) atau berganti akun.

Untuk menambal (patch) nilai yang di-cache secara fungsional, lakukan baca-lalu-tulis:

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### Pola filter {#filter-patterns}

Metode filter client menerima objek `QueryFilters` —
`{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`.
`queryKey` secara bawaan berupa pencocokan awalan (prefix match);
tambahkan `exact: true` untuk pencocokan persis.

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

Bentuk `predicate` fungsional memungkinkan Anda melakukan invalidasi
berdasarkan usia, status, atau kondisi kustom apa pun.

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

`isStale` diekspos dalam hasil — komponen dapat menampilkan
indikator "memperbarui" yang halus saat stale-while-revalidate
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
1. **Cancel** untuk menghindari race condition dengan fetch yang sedang berlangsung.
2. **Snapshot** untuk rollback.
3. **Penulisan optimistik** untuk umpan balik UI instan.
4. **Rollback saat error** — kembalikan snapshot.
5. **Invalidate saat selesai (settled)** — sinkronkan ulang dengan kebenaran server.

## Invalidasi berbasis tag {#tag-based-invalidation}

Untuk klien HTTP non-React, lampirkan `HttpCacheManager` ke
peer dan beri tag pada pemanggilan melalui `.cache({ tags })` fluent:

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

Tag berupa string bebas — pola umumnya:

- `user:<id>` — menginvalidasi query milik satu pengguna
- `tenant:<id>` — menginvalidasi query milik satu tenant
- `entity:<type>` — menginvalidasi satu koleksi
- `feature:<flag>` — menginvalidasi saat sebuah flag berubah

Satu entri cache dapat membawa banyak tag; menginvalidasi salah satu
saja akan menghapus entri tersebut. `cache.invalidate()` juga menerima
key `RegExp` atau string `'prefix*'` untuk invalidasi berbasis pola.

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
          () => projects.getProject.call(id),
        );
      }}
    >
      {name}
    </Link>
  );
}
```

Saat pengguna mengarahkan kursor ke tautan, lakukan prefetch data
target agar halaman tujuan langsung dirender secara instan.

## Statistik cache {#cache-stats}

`HttpCacheManager` fluent mengekspos statistik hit/miss:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Tampilkan di devtools atau dasbor metrik.

## Kesetaraan dengan React Query {#react-query-parity}

API QueryCache milik netron-react sengaja dibuat kompatibel dengan
TanStack Query pada level tinggi — jika Anda pernah menggunakan React
Query, model mentalnya tetap berlaku. Perbedaannya:

- Key cache berupa `[service, method, args]`, bukan bentuk bebas.
- Didukung oleh netron-browser, bukan fetch mentah.
- Berlangganan melalui hook `useService` / `useQuery`; bentuknya sama.

## Praktik terbaik {#best-practices}

- **`staleTime` ≥ 30 detik** untuk sebagian besar query baca — menghemat
  refetch yang tidak perlu.
- **`refetchOnWindowFocus: true`** untuk dasbor dan tampilan admin —
  menjaga data tetap segar setelah kembali ke tab.
- **Pembaruan optimistik** untuk mutasi dengan umpan balik cepat — namun
  selalu lakukan invalidasi saat selesai (settled) agar selaras dengan
  kebenaran server.
- **Lakukan invalidasi dengan key terluas yang masuk akal** setelah mutasi —
  menginvalidasi `['users']` setelah membuat pengguna mencakup pemanggil
  `list` + `count` + `getUser`.
- **Gunakan tag untuk klien non-React** — lebih mudah dipahami
  daripada pola key.
- **Jangan lakukan cache pada pemanggilan mutasi.** `delete` / `update`
  tidak boleh membaca dari cache.

## Anti-pola {#anti-patterns}

- **`staleTime: 0` di mana-mana.** Menggagalkan tujuan caching; setiap
  mount melakukan refetch.
- **`cacheTime: Infinity`.** Cache tumbuh tanpa batas; pemanggilan pertama
  setelah muat ulang halaman tetap dingin (cold).
- **Penulisan cache manual dari banyak komponen.** Gunakan
  invalidasi; penulisan manual rentan menyimpang.
- **Melakukan cache daftar berhalaman (paginated) tanpa key yang sadar-halaman.**
  `[users, list, {page: 1}]` dan `[users, list, {page: 2}]`
  harus menjadi key yang terpisah.
- **Melakukan invalidasi setelah setiap ketukan tombol.** Gunakan debounce
  atau pindahkan ke `onBlur`.

## Lihat juga {#see-also}

- [Klien browser](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — `HttpCacheManager` / `.cache()` fluent
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Multi-backend](./multi-backend.md) — cache bersama lintas backend
