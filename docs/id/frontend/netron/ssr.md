---
sidebar_position: 11
id: "id/frontend/netron/ssr"
slug: "/id/docs/frontend/netron/ssr"
title: "Rendering Sisi Server (SSR)"
description: "Rendering sisi server — dehydrate / hydrate, keamanan hidrasi."
locale: "id"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "5b6dee634960657b"
---

# Rendering Sisi Server (SSR) {#ssr}

netron-react mendukung rendering sisi server dengan melakukan serialisasi
QueryCache di server dan melakukan rehidrasi di klien.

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

  // Prefetch everything the page needs:
  const users    = client.service<UserService>('users');
  const projects = client.service<ProjectService>('projects');
  await client.prefetchQuery(['users', 'list', { filter: 'active' }], () => users.list.call({ filter: 'active' }));
  await client.prefetchQuery(['projects', 'getMine'], () => projects.getMine.call());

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

`dehydrate()` di server mengembalikan snapshot objek biasa dari
cache (secara sinkron — tanpa `await`). Metode `hydrate()` di klien
mengisi cache klien yang baru dari snapshot tersebut.

## Semantik hidrasi {#hydration-semantics}

Setelah hidrasi:
- Query yang di-cache dari server **tidak** melakukan refetch saat mount
  (hingga menjadi kedaluwarsa sesuai `staleTime`).
- Langganan tidak terbawa — langganan tersebut akan berlangganan ulang di
  sisi klien.
- State mutasi tidak di-dehydrate (sifatnya lokal terhadap permintaan).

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
bukan boolean. Ketika rendering sisi klien perlu **bercabang** berdasarkan apakah
hidrasi telah selesai, lakukan destructure pada `isHydrating`:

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
menghindari ketidaksesuaian antara SSR dan klien.

## Streaming SSR {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

Untuk streaming, utamakan batas `<Suspense>` di sekitar bagian yang
terikat data; teruskan `{ suspense: true }` ke `useQuery` dan itu
akan terintegrasi dengan bersih.

## Dehidrasi per pengguna {#per-user-dehydration}

Gunakan cache dengan cakupan permintaan (request-scoped) untuk data yang terautentikasi. Untuk layanan upstream
yang menerima kredensial bearer, tempatkan token pada klien HTTP yang melakukan
panggilan. Simpan URL dasar upstream dalam konfigurasi server yang tepercaya.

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

Hanya sertakan data yang boleh diterima oleh pengguna yang meminta di dalam halaman.

## Mengecualikan query dari dehidrasi {#excluding-queries-from-dehydration}

`dehydrate()` tidak menerima argumen — metode ini secara otomatis hanya melakukan dehydrate
pada query yang **berhasil**. Query yang mengalami error / sedang berjalan (in-flight)
dilewati agar klien mencoba ulang dari awal, dan state mutasi bersifat
lokal terhadap permintaan. Untuk menjaga entri sensitif agar tidak masuk ke snapshot,
hapus entri tersebut dari cache sebelum melakukan dehydrate:

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## Pertimbangan ukuran bundel {#bundle-size-considerations}

Browser dan SSR menggunakan titik masuk paket yang sama. Memilih
`transport: 'http'` akan menjalankan jalur HTTP dan menghindari pembukaan socket di server.
Ukuran bundel bergantung pada impor dan output bundler.

## Catatan penting {#caveats}

- **Langganan tidak bertahan.** Di sisi server langganan tidak
  diinisiasi; klien yang mengambil alih.
- **Mutasi optimis** yang sedang berjalan saat waktu dehidrasi akan
  hilang — biarkan mutasi tersebut selesai terlebih dahulu.
- **Data yang sensitif terhadap waktu** (jam, "X menit yang lalu") memerlukan
  `suppressHydrationWarning` pada elemen pembungkus atau
  rendering yang dibatasi oleh `useHydration`.

## Praktik terbaik {#best-practices}

- **Lakukan prefetch data above-the-fold.** Jangan melakukan dehydrate seluruh
  aplikasi — pilih query yang mengisi render awal.
- **Klien per pengguna.** Jangan gunakan ulang klien sisi server
  lintas permintaan.
- **`staleTime > 0` untuk query yang di-dehydrate.** Jika tidak,
  klien akan langsung melakukan refetch, sehingga menghilangkan manfaat SSR.
- **`useHydration` untuk UI khusus browser.** Pengalih tema, geolokasi,
  feature flag — batasi semuanya dengan ini.

## Anti-pola {#anti-patterns}

- **Membagikan cache yang di-dehydrate antar pengguna.** Membocorkan data.
- **Melakukan streaming WebSocket di server.** WS tidak berfungsi
  sebelum hidrasi; cache melakukan rehidrasi, tetapi langganan langsung
  dimulai di klien.
- **`client.hydrate()` tanpa prefetch server yang sesuai.**
  Cache kosong; Anda hanya menambah kompleksitas tanpa hasil.

## Lihat juga {#see-also}

- [Caching](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — semantik SSR `useQuery`
- [Transpor](./transports.md) — HTTP untuk runtime edge
