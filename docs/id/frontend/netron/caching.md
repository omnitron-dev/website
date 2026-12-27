---
sidebar_position: 6
id: "id/frontend/netron/caching"
slug: "/id/docs/frontend/netron/caching"
title: "Penyinggahan (Caching)"
description: "Cache LRU, stale-while-revalidate, dan invalidasi berbasis tag."
locale: "id"
canonicalId: "frontend/netron/caching"
canonicalSha256: "d8b21813dec01133"
---

# Penyinggahan (Caching) {#caching}

netron-browser melakukan caching respons HTTP melalui **antarmuka HTTP fluent** (`HttpCacheManager`); netron-react menambahkan lapisan query cache di atasnya dengan subscription yang terintegrasi dengan React.

## Dua lapisan cache {#two-cache-layers}

| Lapisan | Kapan digunakan |
| ------- | --------------- |
| **Cache fluent netron-browser** (`HttpCacheManager`) | Vanilla JS / web worker / klien HTTP non-React |
| **QueryCache netron-react** | Aplikasi React — digunakan oleh `useQuery` |

Keduanya berbagi semantik TTL / stale-while-revalidate / invalidasi tag yang sama. Pilih salah satu — jangan lakukan caching ganda.

> Cache fluent bersifat opt-in per pemanggilan (`.cache(...)`) pada layanan yang diperoleh melalui `peer.queryFluentInterface(...)`. Jalur dasar `createClient()` / `HttpClient` **tidak** melakukan caching — opsi `http.caching` / `http.cacheTTL` miliknya saat ini tidak aktif.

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
| `staleTime` | `0` | Data dianggap segar selama N ms; selama masih segar, tidak ada refetch saat subscribe |
| `cacheTime` | `5 * 60_000` | Hapus dari cache N ms setelah subscriber terakhir melakukan unmount |
| `refetchOnMount` | `true` | Lakukan refetch saat komponen di-mount dan melakukan subscribe ke kunci ini |
| `refetchOnWindowFocus` | `false` | Lakukan refetch saat tab mendapatkan fokus kembali |
| `refetchOnReconnect` | `true` | Lakukan refetch saat WS / jaringan tersambung kembali |
| `refetchInterval` | `false` | Refetch berkala dalam ms |
| `enabled` | `true` | Lewati query jika bernilai `false` |
| `placeholderData` | — | Nilai awal sebelum fetch pertama selesai |
| `select` | — | Transformasi `data` per subscription |

### Kunci cache {#cache-key}

Dibuat dari `[service, method, args]`:

```typescript
// All these are the same cache key:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_42']);

// These are different keys:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_43']);
```

Argumen dibandingkan dengan deep-equal — `{a:1, b:2}` dan `{b:2, a:1}` dianggap cocok.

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

Metode filter bergaya TanStack berada pada **klien** (`client`); metode baca/tulis tingkat rendah berada pada **QueryCache** (`client.getQueryCache()`):

| Metode | Berada pada | Efek |
| ------ | ----------- | ---- |
| `getQueryCache().get(key)` | cache | Membaca data yang di-cache tanpa melakukan subscribe |
| `getQueryCache().set(key, data)` | cache | Menulis ke cache secara langsung dan menggantikan pembacaan yang sedang berjalan (in-flight) untuk kunci tersebut |
| `getQueryCache().setError(key, error)` | cache | Mencatat status error eksplisit pada entri query |
| `invalidateQueries(filters)` | client | Menandai query reguler dan infinite yang cocok sebagai kedaluwarsa (stale) sambil tetap menampilkan nilai yang di-cache; subscriber aktif akan melakukan refetch (query infinite menyegarkan halaman yang dipertahankan secara berurutan dan melakukan commit bersama-sama) |
| `removeQueries(filters)` | client | Menghapus dari cache |
| `cancelQueries(filters)` | client | Membatalkan query yang sedang berjalan (in-flight) yang cocok dengan filter |
| `prefetchQuery(key, fetcher)` | client | Memanaskan (mengisi awal) cache tanpa melakukan render |
| `clear()` | client | Menghapus semuanya |

Penulisan langsung (`set`) dan invalidasi menggantikan pembacaan yang sedang berjalan serta memberi sinyal pembatalan agar respons yang terlambat dari permintaan sebelumnya tidak menimpa state yang lebih baru. Query reguler dan query infinite menyimpan entri cache secara terpisah, sedangkan metode filter klien (`invalidateQueries`, `removeQueries`, `cancelQueries`) mencocokkan keduanya menggunakan `QueryFilters` yang sama.

### Batasan akun dan izin {#account-and-permission-boundaries}

Setelah lapisan transport menyelesaikan pembaruan token apa pun, respons akhir `401` atau `403` akan menghapus baik entri reguler maupun entri infinite untuk kunci query persis tersebut (termasuk halaman dan kursor yang dipertahankan) serta membuang salinan apa pun yang ditampilkan melalui `keepPreviousData`. Gangguan sementara dapat membiarkan respons berhasil terakhir tetap terlihat, sedangkan setelah akses ditolak, gangguan berikutnya akan membuat hasilnya tetap kosong.

Ketika server mengirim event pencabutan akses (access-revoked) sebelum pembacaan berikutnya, tandai kunci yang terdampak segera:

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` membatalkan pembacaan yang tertunda untuk kunci tersebut sehingga respons yang terlambat tidak dapat mengisinya kembali, dan observer mengabaikan `initialData` serta `placeholderData` selama penolakan masih di-cache hingga pembacaan berikutnya berhasil atau terjadi penulisan eksplisit.

Mengubah kredensial autentikasi pada transport yang sudah ada tetap tidak mempartisi `QueryCache` secara otomatis. Untuk mencegah pembacaan yang di-cache milik satu akun atau peran muncul setelah berganti pengguna atau mencabut akses:

- Sertakan akun aktif atau cakupan izin dalam kunci query ketika tampilan yang di-cache dapat bertahan melampaui perubahan identitas.
- Nonaktifkan `keepPreviousData` di seluruh batas workspace atau otorisasi.
- Panggil `client.clear()`, buat instance `NetronReactClient` baru, atau pasang ulang (remount) `NetronProvider` / `MultiBackendProvider` dengan `key` React yang baru saat keluar (sign-out) atau berganti akun.

Untuk menambal (patch) nilai yang di-cache secara fungsional, lakukan baca-lalu-tulis (read-then-set):

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### Pola filter {#filter-patterns}

Metode filter klien menerima objek `QueryFilters` — `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`. `queryKey` secara default mencocokkan awalan (prefix match); tambahkan `exact: true` untuk pencocokan persis.

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

Bentuk fungsional `predicate` memungkinkan Anda melakukan invalidasi berdasarkan usia, state, atau kondisi kustom lainnya.

## Strategi stale-while-revalidate {#stale-while-revalidate}

```tsx
users.getUser.useQuery([userId], {
  staleTime: 30_000,
  cacheTime: 5 * 60_000,
});
```

Alur saat komponen di-mount:

```mermaid
flowchart LR
  Mount[Component mounts]
  Mount --> Check{In cache?}
  Check -- no --> Fetch[fetch + return]
  Check -- fresh --> Return[return cached]
  Check -- stale --> Revalidate[return stale + fetch in background]
  Revalidate --> UpdateCache[on success: cache update + re-render]
```

`isStale` diekspos dalam hasil — komponen dapat menampilkan indikator "menyegarkan" yang halus sementara stale-while-revalidate berjalan.

## Pembaruan optimistis {#optimistic-updates}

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
1. **Batalkan (Cancel)** untuk menghindari race condition dengan fetch yang sedang berjalan.
2. **Snapshot** untuk melakukan rollback.
3. **Penulisan optimistis** untuk umpan balik UI secara instan.
4. **Rollback saat terjadi error** — pulihkan snapshot.
5. **Invalidasi saat selesai (settled)** — sinkronkan ulang dengan kebenaran data di server.

## Invalidasi berbasis tag {#tag-based-invalidation}

Untuk klien HTTP non-React, pasang `HttpCacheManager` ke peer dan beri tag pada pemanggilan melalui `.cache({ tags })` fluent:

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
- `feature:<flag>` — menginvalidasi ketika sebuah flag berubah

Satu entri cache dapat memiliki beberapa tag; menginvalidasi salah satunya akan menghapus entri tersebut. `cache.invalidate()` juga menerima kunci `RegExp` atau string `'prefix*'` untuk invalidasi berbasis pola.

## Pengambilan awal (Prefetching) {#prefetching}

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

Ketika pengguna mengarahkan kursor ke sebuah tautan, lakukan prefetch data target sehingga halaman tujuan langsung dirender secara instan.

## Statistik cache {#cache-stats}

`HttpCacheManager` fluent mengekspos statistik hit/miss:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Tampilkan di devtools atau dasbor metrik.

## Kesetaraan dengan React Query {#react-query-parity}

API QueryCache netron-react sengaja dirancang agar kompatibel dengan TanStack Query di tingkat tinggi — jika Anda pernah menggunakan React Query, model mentalnya dapat langsung diterapkan. Perbedaannya:

- Kunci cache berbentuk `[service, method, args]`, bukan format bebas.
- Didukung oleh netron-browser, bukan `fetch` mentah.
- Melakukan subscribe melalui hook `useService` / `useQuery`; bentuknya sama.

## Praktik terbaik {#best-practices}

- **`staleTime` ≥ 30 detik** untuk sebagian besar query pembacaan — menghemat refetch yang tidak perlu.
- **`refetchOnWindowFocus: true`** untuk dasbor dan tampilan admin — menjaga data tetap segar setelah kembali ke tab.
- **Pembaruan optimistis** untuk mutasi dengan umpan balik cepat — tetapi selalu lakukan invalidasi saat selesai (settled) agar selaras dengan kebenaran data di server.
- **Invalidasi menggunakan kunci terluas yang masuk akal** setelah mutasi — menginvalidasi `['users']` setelah membuat pengguna akan mencakup pemanggil `list` + `count` + `getUser`.
- **Gunakan tag untuk klien non-React** — lebih mudah dipahami daripada pola kunci.
- **Jangan men-cache pemanggilan mutasi.** `delete` / `update` tidak boleh membaca dari cache.

## Anti-pola {#anti-patterns}

- **`staleTime: 0` di mana-mana.** Menghilangkan manfaat caching; setiap mount melakukan refetch.
- **`cacheTime: Infinity`.** Cache tumbuh tanpa batas; pemanggilan pertama setelah muat ulang halaman tetap dingin (cold).
- **Penulisan cache manual dari banyak komponen.** Gunakan invalidasi; penulisan manual rawan menyimpang (drift).
- **Men-cache daftar berhalaman (paginated) tanpa kunci yang memperhitungkan halaman.** `[users, list, {page: 1}]` dan `[users, list, {page: 2}]` harus berupa kunci yang terpisah.
- **Melakukan invalidasi setelah setiap ketukan tombol (keystroke).** Gunakan debounce atau pindahkan ke `onBlur`.

## Lihat juga {#see-also}

- [Klien browser](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — `HttpCacheManager` fluent / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Multi-backend](./multi-backend.md) — cache bersama di berbagai backend
