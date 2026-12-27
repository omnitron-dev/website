---
sidebar_position: 6
id: "id/frontend/netron/caching"
slug: "/id/docs/frontend/netron/caching"
title: "Penembolokan"
description: "Cache LRU, stale-while-revalidate, dan invalidasi tag."
locale: "id"
canonicalId: "frontend/netron/caching"
canonicalSha256: "f693e04b7bcd3f4d"
---

# Penembolokan {#caching}

netron-browser men-cache respons HTTP melalui **antarmuka HTTP fluent** (`HttpCacheManager`); netron-react menambahkan lapisan query cache di atasnya dengan langganan yang sadar-React.

## Dua lapisan cache {#two-cache-layers}

| Lapisan | Kapan digunakan |
| ------- | --------------- |
| **Cache fluent netron-browser** (`HttpCacheManager`) | Vanilla JS / web worker / klien HTTP non-React |
| **QueryCache netron-react** | Aplikasi React — digunakan oleh `useQuery` |

Keduanya berbagi semantik TTL / stale-while-revalidate / invalidasi tag yang sama. Pilih salah satu — jangan melakukan caching ganda.

> Cache fluent bersifat opt-in per panggilan (`.cache(...)`) pada layanan yang diperoleh melalui `peer.queryFluentInterface(...)`. Jalur dasar `createClient()` / `HttpClient` **tidak** melakukan caching — opsi `http.caching` / `http.cacheTTL` miliknya saat ini tidak aktif.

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
| `staleTime` | `0` | Data dianggap segar selama N ms; selama masih segar, tidak ada refetch saat berlangganan |
| `cacheTime` | `5 * 60_000` | Hapus dari cache N ms setelah subscriber terakhir melakukan unmount |
| `refetchOnMount` | `true` | Refetch saat komponen melakukan mount dan berlangganan ke key ini |
| `refetchOnWindowFocus` | `false` | Refetch saat tab kembali mendapatkan fokus |
| `refetchOnReconnect` | `true` | Refetch saat WS / jaringan terhubung kembali |
| `refetchInterval` | `false` | Refetch berkala dalam ms |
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

Metode filter bergaya TanStack berada pada **klien**; metode baca/tulis tingkat rendah berada pada **QueryCache** (`client.getQueryCache()`):

| Metode | Berada pada | Efek |
| ------ | ----------- | ---- |
| `getQueryCache().get(key)` | cache | Membaca data yang di-cache tanpa berlangganan |
| `getQueryCache().set(key, data)` | cache | Menulis langsung ke cache |
| `invalidateQueries(filters)` | client | Tandai stale → subscriber melakukan refetch |
| `removeQueries(filters)` | client | Hapus dari cache |
| `cancelQueries(filters)` | client | Batalkan query yang sedang berjalan sesuai filter |
| `prefetchQuery(key, fetcher)` | client | Hangatkan cache tanpa melakukan render |
| `clear()` | client | Hapus semuanya |

Untuk memperbarui nilai cache secara fungsional, lakukan baca-lalu-tulis (read-then-set):

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### Pola filter {#filter-patterns}

Metode filter klien menerima objek `QueryFilters` — `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`. `queryKey` secara default melakukan pencocokan awalan (prefix match); tambahkan `exact: true` untuk pencocokan persis.

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

Bentuk `predicate` fungsional memungkinkan Anda melakukan invalidasi berdasarkan usia, status, atau kondisi kustom apa pun.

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

`isStale` diekspos pada hasil — komponen dapat menampilkan indikator "sedang menyegarkan" yang halus saat stale-while-revalidate berjalan.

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
1. **Batalkan** untuk menghindari race condition dengan fetch yang sedang berjalan.
2. **Snapshot** untuk rollback.
3. **Penulisan optimistik** untuk umpan balik UI instan.
4. **Rollback saat galat** — pulihkan snapshot.
5. **Invalidasi saat selesai (settled)** — sinkronkan ulang dengan kebenaran server.

## Invalidasi berbasis tag {#tag-based-invalidation}

Untuk klien HTTP non-React, lampirkan `HttpCacheManager` ke peer dan beri tag pada panggilan melalui `.cache({ tags })` fluent:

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

Tag adalah string bebas — pola umumnya:

- `user:<id>` — invalidasi query satu pengguna
- `tenant:<id>` — invalidasi query satu tenant
- `entity:<type>` — invalidasi satu koleksi
- `feature:<flag>` — invalidasi saat flag berubah

Satu entri cache dapat membawa beberapa tag; menginvalidasi salah satunya akan menghapus entri tersebut. `cache.invalidate()` juga menerima key `RegExp` atau string `'prefix*'` untuk invalidasi berbasis pola.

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

Saat pengguna mengarahkan kursor ke tautan, lakukan prefetch data target sehingga halaman tujuan langsung dirender secara instan.

## Statistik cache {#cache-stats}

`HttpCacheManager` fluent mengekspos statistik hit/miss:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Tampilkan di devtools atau dasbor metrik.

## Paritas React Query {#react-query-parity}

API QueryCache milik netron-react sengaja dibuat kompatibel dengan TanStack Query pada tingkat tinggi — jika Anda pernah menggunakan React Query, model mentalnya tetap sama. Perbedaannya:

- Key cache berupa `[service, method, args]`, bukan bentuk bebas.
- Didukung oleh netron-browser, bukan fetch mentah.
- Berlangganan melalui hook `useService` / `useQuery`; bentuknya sama.

## Praktik terbaik {#best-practices}

- **`staleTime` ≥ 30 detik** untuk sebagian besar query baca — menghemat refetch yang tidak perlu.
- **`refetchOnWindowFocus: true`** untuk dasbor dan tampilan admin — menjaga data tetap segar setelah kembali ke tab.
- **Pembaruan optimistik** untuk mutasi dengan umpan balik cepat — tetapi selalu lakukan invalidasi saat selesai (settled) agar selaras dengan kebenaran server.
- **Invalidasi dengan key terluas yang masuk akal** setelah mutasi — menginvalidasi `['users']` setelah membuat pengguna akan mencakup pemanggil `list` + `count` + `getUser`.
- **Gunakan tag untuk klien non-React** — lebih mudah dipahami daripada pola key.
- **Jangan men-cache panggilan mutasi.** `delete` / `update` tidak boleh membaca dari cache.

## Anti-pola {#anti-patterns}

- **`staleTime: 0` di mana-mana.** Menghilangkan manfaat caching; setiap mount melakukan refetch.
- **`cacheTime: Infinity`.** Cache tumbuh tanpa batas; panggilan pertama setelah muat ulang halaman tetap dingin (cold).
- **Penulisan cache manual dari banyak komponen.** Gunakan invalidasi; penulisan manual rentan tidak sinkron.
- **Men-cache daftar berhalaman (paginated) tanpa key yang sadar halaman.** `[users, list, {page: 1}]` dan `[users, list, {page: 2}]` harus menjadi key terpisah.
- **Melakukan invalidasi setelah setiap ketukan tombol.** Gunakan debounce atau pindahkan ke `onBlur`.

## Lihat juga {#see-also}

- [Klien browser](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — `HttpCacheManager` fluent / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Multi-backend](./multi-backend.md) — cache bersama lintas backend
