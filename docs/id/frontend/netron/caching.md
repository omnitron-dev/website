---
sidebar_position: 6
id: "id/frontend/netron/caching"
slug: "/id/docs/frontend/netron/caching"
title: "Penyimpanan Cache"
description: "Cache LRU, stale-while-revalidate, invalidasi berbasis tag."
locale: "id"
canonicalId: "frontend/netron/caching"
canonicalSha256: "e41e5fa6d7a7bd78"
---

# Penyimpanan Cache {#caching}

netron-browser menyimpan cache respons HTTP melalui **antarmuka
HTTP fluent** (`HttpCacheManager`); netron-react menambahkan lapisan
cache kueri di atasnya dengan langganan yang sadar React (*React-aware*).

## Dua lapisan cache {#two-cache-layers}

| Lapisan | Kapan digunakan |
| ------- | --------------- |
| **Cache fluent netron-browser** (`HttpCacheManager`) | Vanilla JS / web worker / klien HTTP non-React |
| **QueryCache netron-react** | Aplikasi React — digunakan oleh `useQuery` |

Keduanya berbagi semantik TTL / stale-while-revalidate / invalidasi
tag yang sama. Pilih salah satu — jangan melakukan cache ganda.

> Cache fluent bersifat opt-in per panggilan (`.cache(...)`) pada
> layanan yang diperoleh melalui `peer.queryFluentInterface(...)`. Jalur
> dasar `createClient()` / `HttpClient` **tidak** melakukan cache —
> opsi `http.caching` / `http.cacheTTL` miliknya saat ini
> bersifat inert (tidak aktif).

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
| `refetchOnMount` | `true` | Lakukan refetch saat komponen di-mount dan berlangganan kunci ini |
| `refetchOnWindowFocus` | `false` | Lakukan refetch saat tab mendapatkan fokus kembali |
| `refetchOnReconnect` | `true` | Lakukan refetch saat WS / jaringan tersambung kembali |
| `refetchInterval` | `false` | Refetch berkala dalam ms |
| `enabled` | `true` | Lewati kueri saat bernilai `false` |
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

Argumen dibandingkan menggunakan *deep-equal* — `{a:1, b:2}` dan `{b:2, a:1}`
dianggap cocok.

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
| `getQueryCache().set(key, data)` | cache | Menulis ke cache secara langsung dan menggantikan pembacaan yang sedang berlangsung (*in-flight*) untuk kunci tersebut |
| `getQueryCache().setError(key, error)` | cache | Mencatat status error eksplisit pada entri kueri |
| `invalidateQueries(filters)` | klien | Menandai kueri reguler dan *infinite* yang cocok sebagai kedaluwarsa (*stale*) sambil menjaga nilai cache tetap terlihat; subscriber aktif akan melakukan refetch (kueri *infinite* menyegarkan halaman yang dipertahankan secara berurutan dan melakukan commit bersama) |
| `removeQueries(filters)` | klien | Menghapus dari cache |
| `cancelQueries(filters)` | klien | Membatalkan kueri yang sedang berlangsung (*in-flight*) yang cocok dengan filter |
| `prefetchQuery(key, fetcher)` | klien | Menghangatkan cache tanpa melakukan render |
| `clear()` | klien | Menghapus semuanya |

Penulisan langsung (`set`) dan invalidasi menggantikan pembacaan yang sedang
berlangsung dan memberi sinyal pembatalan sehingga respons terlambat dari
permintaan sebelumnya tidak dapat menimpa status yang lebih baru. Kueri reguler
dan kueri *infinite* menyimpan entri cache terpisah, sementara metode filter klien
(`invalidateQueries`, `removeQueries`, `cancelQueries`) mencocokkan keduanya
dengan `QueryFilters` yang sama.

### Batas akun dan izin {#account-and-permission-boundaries}

Mengubah kredensial autentikasi pada transport yang sudah ada tidak
secara otomatis mempartisi `QueryCache`. Untuk mencegah hasil baca cache dari satu
akun atau peran muncul setelah berganti pengguna atau mencabut akses:

- Sertakan cakupan akun atau izin yang aktif dalam kunci cache ketika tampilan
  yang di-cache dapat bertahan melewati perubahan identitas.
- Nonaktifkan `keepPreviousData` di lintas batas ruang kerja (*workspace*) atau otorisasi.
- Panggil `client.clear()`, buat `NetronReactClient` baru, atau pasang ulang (*remount*)
  `NetronProvider` / `MultiBackendProvider` dengan `key` React baru saat keluar (*sign-out*)
  atau berganti akun.

Untuk menambal nilai cache secara fungsional, baca-lalu-tetapkan (*read-then-set*):

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### Pola filter {#filter-patterns}

Metode filter klien menerima objek `QueryFilters` —
`{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`.
`queryKey` berupa pencocokan awalan (*prefix match*) secara default; tambahkan `exact: true` untuk
pencocokan persis.

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

Bentuk fungsional `predicate` memungkinkan Anda melakukan invalidasi berdasarkan usia,
status, atau kondisi kustom apa pun.

## Stale-while-revalidate {#stale-while-revalidate}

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

`isStale` diekspos pada hasil — komponen dapat menampilkan
indikator "menyegarkan" (*refreshing*) yang halus saat stale-while-revalidate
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
1. **Batalkan** untuk menghindari kondisi balapan (*race condition*) dengan fetch yang sedang berlangsung.
2. **Snapshot** untuk pemulihan (*rollback*).
3. **Penulisan optimistik** untuk umpan balik UI yang instan.
4. **Pulihkan saat terjadi error** — kembalikan snapshot.
5. **Validasi ulang saat selesai** (*invalidate on settled*) — sinkronkan ulang dengan kebenaran server.

## Invalidasi berbasis tag {#tag-based-invalidation}

Untuk klien HTTP non-React, lampirkan `HttpCacheManager` ke
peer dan beri tag pada panggilan melalui `.cache({ tags })` yang fluent:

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

Tag adalah string arbitrer — pola umum:

- `user:<id>` — menginvalidasi kueri satu pengguna
- `tenant:<id>` — menginvalidasi kueri satu tenant
- `entity:<type>` — menginvalidasi satu koleksi
- `feature:<flag>` — menginvalidasi saat sebuah flag berubah

Satu entri cache dapat membawa beberapa tag; menginvalidasi salah satu
saja akan menghapus entri tersebut. `cache.invalidate()` juga menerima kunci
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
          () => projects.getProject.call(id),
        );
      }}
    >
      {name}
    </Link>
  );
}
```

Saat pengguna mengarahkan kursor ke sebuah tautan, lakukan prefetch data target agar
halaman tujuan langsung ter-render secara instan.

## Statistik cache {#cache-stats}

`HttpCacheManager` yang fluent mengekspos statistik hit/miss:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Tampilkan di devtools atau dasbor metrik.

## Kesesuaian dengan React Query {#react-query-parity}

API QueryCache netron-react sengaja dirancang agar kompatibel dengan TanStack
Query pada tingkat tinggi — jika Anda pernah menggunakan React
Query, model mentalnya tetap sama. Perbedaannya:

- Kunci cache berbentuk `[service, method, args]`, bukan bentuk bebas.
- Didukung oleh netron-browser, bukan fetch mentah.
- Berlangganan melalui hook `useService` / `useQuery`; bentuk responsnya sama.

## Praktik terbaik {#best-practices}

- **`staleTime` ≥ 30 dtk** untuk sebagian besar kueri baca — menghemat
  refetch yang tidak perlu.
- **`refetchOnWindowFocus: true`** untuk dasbor dan antarmuka
  admin — menjaga data tetap segar setelah kembali ke tab.
- **Pembaruan optimistik** untuk mutasi dengan umpan balik cepat — tetapi
  selalu lakukan invalidasi saat selesai agar selaras dengan kebenaran server.
- **Invalidasi dengan kunci terluas yang masuk akal** setelah mutasi —
  menginvalidasi `['users']` setelah membuat pengguna akan mencakup pemanggil `list`
  + `count` + `getUser`.
- **Gunakan tag untuk klien non-React** — lebih mudah dipahami
  dibanding pola kunci.
- **Jangan lakukan cache pada panggilan mutasi.** `delete` / `update` tidak boleh
  pernah membaca dari cache.

## Anti-pola {#anti-patterns}

- **`staleTime: 0` di mana-mana.** Menghilangkan manfaat caching; setiap mount
  melakukan refetch.
- **`cacheTime: Infinity`.** Cache membengkak tanpa batas; panggilan pertama
  setelah halaman dimuat ulang tetap bersifat dingin (*cold*).
- **Penulisan cache manual dari beberapa komponen.** Gunakan
  invalidasi; penulisan manual rawan tidak sinkron.
- **Melakukan cache daftar berhalaman tanpa kunci yang sadar halaman.**
  `[users, list, {page: 1}]` dan `[users, list, {page: 2}]`
  harus menjadi kunci yang terpisah.
- **Menginvalidasi setiap kali tombol ditekan.** Gunakan debounce atau pindahkan ke
  `onBlur`.

## Lihat juga {#see-also}

- [Klien browser](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — `HttpCacheManager` fluent / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Multi-backend](./multi-backend.md) — cache bersama lintas backend
