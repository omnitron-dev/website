---
sidebar_position: 11
id: "id/frontend/netron/ssr"
slug: "/id/docs/frontend/netron/ssr"
title: "Rendering Sisi Server (SSR)"
description: "Rendering sisi server — dehydrate / hydrate, keamanan hidrasi."
locale: "id"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "3682854134d75f40"
---

# Rendering Sisi Server (SSR) {#ssr}

netron-react mendukung rendering sisi server dengan melakukan serialisasi
QueryCache di server dan rehidrasi di klien.

## Pola — gaya Next.js / Remix {#pattern--nextjs--remix-style}

```tsx
// server-side route loader:
export async function loader(req) {
  const client = new NetronReactClient({
    url:       process.env.API_URL,
    transport: 'http',
    ssr:       { enabled: true },
  });
  await client.connect();

  // Prefetch everything the page needs via client.invoke():
  await client.prefetchQuery(['users', 'list', { filter: 'active' }], (signal) =>
    client.invoke('users', 'list', [{ filter: 'active' }], { signal }),
  );
  await client.prefetchQuery(['projects', 'getMine'], (signal) =>
    client.invoke('projects', 'getMine', [], { signal }),
  );

  const dehydratedState = client.dehydrate();

  return { dehydratedState };
}

// client-side root:
function App({ dehydratedState }: { dehydratedState: DehydratedState }) {
  const [client] = useState(() => {
    const c = new NetronReactClient({
      url: new URL('/api', window.location.origin).href,
      transport: 'http',
    });
    c.hydrate(dehydratedState);    // populate cache from server
    return c;
  });

  return (
    <NetronProvider client={client}>
      <Outlet />
    </NetronProvider>
  );
}
```

Metode `dehydrate()` di server mengembalikan snapshot plain-object dari
cache (secara sinkron — tanpa `await`). Metode `hydrate()` di klien
mengisi cache klien yang baru dari snapshot tersebut.

## Semantik hidrasi {#hydration-semantics}

Setelah hidrasi:
- Query yang di-cache dari server **tidak** melakukan refetch saat mount
  (hingga menjadi stale sesuai `staleTime`). `DehydratedState` mengecualikan `QueryRead`
  dan `hydrate()` menginisialisasi setiap entri dengan `lastReadRevision: 0` dan
  `isReadConfirmed: false` — snapshot SSR yang terhidrasi tidak pernah menyatakan
  konfirmasi pembacaan sisi klien.
- Subscription tidak terbawa — subscription akan melakukan re-subscribe di
  sisi klien.
- State mutasi tidak ikut di-dehydrate (bersifat lokal terhadap request).

```tsx
useQuery({
  queryKey: ['users', 'list', { filter: 'active' }],
  queryFn: () => users.list.call({ filter: 'active' }),
  staleTime: 30_000,
  // Server-fetched + dehydrated; client mount won't refetch unless > 30s stale.
});
```

## `useHydration` {#usehydration}

`useHydration()` mengembalikan `{ isHydrating, markHydrated }` (`HydrationContextValue`),
bukan sebuah boolean. Ketika rendering sisi klien perlu **bercabang** berdasarkan apakah
hidrasi telah selesai, lakukan destrukturisasi pada `isHydrating`:

```tsx
import { useHydration } from '@omnitron-dev/netron-react';

function ColorMode() {
  const { isHydrating } = useHydration();

  // Avoid a hydration mismatch by deferring browser-only state while hydrating
  // (or on the server, where `window` does not exist).
  if (isHydrating || typeof window === 'undefined') return null;

  const dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  return <span>{dark ? 'dark' : 'light'}</span>;
}
```

Berguna untuk UI apa pun yang bergantung pada state khusus browser (localStorage,
`window.matchMedia`, dll.) — render `null` hingga terhidrasi untuk
menghindari perbedaan antara SSR dan klien.

## Streaming SSR {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

Untuk streaming, prioritaskan penggunaan boundary `<Suspense>` di sekitar bagian
yang terikat data; teruskan `{ suspense: true }` ke `useQuery` dan fitur ini
akan terintegrasi dengan rapi.

## Dehidrasi per pengguna {#per-user-dehydration}

Gunakan cache yang dibatasi per request untuk data terautentikasi. Untuk layanan upstream
yang menerima kredensial bearer, tempatkan token pada klien HTTP yang melakukan
panggilan. Simpan URL dasar upstream di dalam konfigurasi server yang tepercaya.

```typescript
import { HttpClient } from '@omnitron-dev/netron-browser';
import { NetronReactClient } from '@omnitron-dev/netron-react';

async function prefetchWorkspace(apiUrl: string, accessToken: string) {
  const rpc = new HttpClient({
    url: apiUrl,
    redirect: 'error',
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const client = new NetronReactClient({ url: apiUrl, transport: 'http' });
  await rpc.connect();
  try {
    await client.prefetchQuery(['workspace', 'current'], () =>
      rpc.invoke('Workspace', 'current', []),
    );
    return client.dehydrate();
  } finally {
    await rpc.disconnect();
  }
}
```

Hanya sertakan data yang boleh diterima oleh pengguna yang meminta halaman tersebut.

## Mengecualikan query dari dehidrasi {#excluding-queries-from-dehydration}

`dehydrate()` tidak menerima argumen — fungsi ini secara otomatis melakukan dehidrasi
hanya pada query reguler yang **berhasil**. Query yang error / sedang berjalan dan seluruh
entri [`useSensitiveQuery`](./react.md#usesensitivequery) (yang mengembalikan idle
selama SSR dan berada di namespace cache privat) dikecualikan secara otomatis,
serta state mutasi bersifat lokal terhadap request. Untuk mengeluarkan entri cache
biasa lainnya dari snapshot, hapus entri tersebut sebelum melakukan dehidrasi:

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## Pertimbangan ukuran bundle {#bundle-size-considerations}

Browser dan SSR menggunakan entry point paket yang sama. Memilih
`transport: 'http'` akan menjalankan jalur HTTP dan menghindari pembukaan socket di server.
Ukuran bundle bergantung pada impor dan output bundler.

## Catatan penting {#caveats}

- **Subscription tidak bertahan.** Di sisi server, subscription tidak
  dimulai; klien yang akan mengambil alih.
- **Mutasi optimistik** yang sedang berjalan saat waktu dehidrasi akan
  hilang — biarkan mutasi tersebut selesai terlebih dahulu.
- **Data yang sensitif terhadap waktu** (jam, "X menit yang lalu") memerlukan
  `suppressHydrationWarning` pada elemen pembungkus atau
  rendering yang dibatasi oleh `useHydration`.

## Praktik terbaik {#best-practices}

- **Lakukan prefetch pada data above-the-fold.** Jangan melakukan dehidrasi pada seluruh
  aplikasi — pilih query yang mengisi render awal.
- **Klien per pengguna.** Jangan menggunakan kembali klien sisi server
  di lintas request.
- **`staleTime > 0` untuk query yang di-dehydrate.** Jika tidak,
  klien akan langsung melakukan refetch, sehingga menghilangkan manfaat SSR.
- **`useHydration` untuk UI khusus browser.** Tombol tema, geolokasi,
  feature flag — batasi dengan hook ini.

## Anti-pola {#anti-patterns}

- **Berbagi cache yang telah di-dehydrate antar pengguna.** Ini membocorkan data.
- **Streaming WebSocket di server.** WS tidak berfungsi
  sebelum hidrasi; cache memang terhidrasi ulang, tetapi subscription langsung
  dimulai di klien.
- **`client.hydrate()` tanpa prefetch server yang sesuai.** Cache
  tetap kosong; Anda hanya menambah kompleksitas tanpa hasil.

## Lihat juga {#see-also}

- [Caching](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — semantik SSR `useQuery`
- [Transpor](./transports.md) — HTTP untuk runtime edge
