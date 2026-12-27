---
sidebar_position: 11
id: "id/frontend/netron/ssr"
slug: "/id/docs/frontend/netron/ssr"
title: "Rendering Sisi Server (SSR)"
description: "Rendering sisi server — dehydrate / hydrate, keamanan hidrasi."
locale: "id"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "01184e44694e36b9"
---

# Rendering Sisi Server (SSR) {#ssr}

netron-react mendukung rendering sisi server dengan melakukan serialisasi
QueryCache di server dan merehidrasi ulang di sisi klien.

## Pola — Gaya Next.js / Remix {#pattern--nextjs--remix-style}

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

Metode `dehydrate()` di server mengembalikan snapshot objek polos dari
cache (secara sinkron — tanpa `await`). Metode `hydrate()` di klien
mengisi cache klien yang baru dari snapshot tersebut.

## Semantik hidrasi {#hydration-semantics}

Setelah hidrasi:
- Kueri yang sudah di-cache dari server **tidak** mengambil ulang data saat mount
  (hingga menjadi basi sesuai `staleTime`).
- Langganan (subscription) tidak terbawa — mereka berlangganan ulang di
  sisi klien.
- Status mutasi tidak di-dehydrate (sifatnya lokal per permintaan).

```tsx
useQuery(['users','list', { filter: 'active' }], {
  staleTime: 30_000,
  // Server-fetched + dehydrated; client mount won't refetch unless > 30s stale.
});
```

## `useHydration` {#usehydration}

Saat rendering sisi klien perlu melakukan **percabangan** berdasarkan apakah
hidrasi telah selesai:

```tsx
import { useHydration } from '@omnitron-dev/netron-react';

function ColorMode() {
  const isHydrated = useHydration();

  // Avoid a hydration mismatch by deferring browser-only state entirely.
  // Reading it above this line would run it on the server too, where
  // `window` does not exist.
  if (!isHydrated) return null;

  const dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  return <Icon name={dark ? 'sun' : 'moon'} />;
}
```

Berguna untuk UI apa pun yang bergantung pada state khusus peramban (localStorage,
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

Untuk streaming, gunakan batas `<Suspense>` di sekitar bagian yang terikat
data; teruskan `{ suspense: true }` ke `useQuery` agar
terintegrasi dengan rapi.

## Dehydration per pengguna {#per-user-dehydration}

Gunakan cache dengan cakupan per permintaan (request-scoped) untuk data terautentikasi. Untuk layanan upstream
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

## Mengecualikan kueri dari dehydration {#excluding-queries-from-dehydration}

`dehydrate()` tidak menerima argumen apa pun — metode ini secara otomatis hanya melakukan dehydrate
pada kueri yang **berhasil**. Kueri yang gagal atau sedang berjalan (in-flight)
dilewati agar klien mencoba ulang dari awal, dan status mutasi bersifat
lokal per permintaan. Untuk menjaga entri sensitif agar tidak masuk ke snapshot,
hapus entri tersebut dari cache sebelum melakukan dehydrate:

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## Pertimbangan ukuran bundel {#bundle-size-considerations}

Peramban dan SSR menggunakan titik masuk paket yang sama. Memilih
`transport: 'http'` menjalankan jalur HTTP dan menghindari pembukaan socket di server.
Ukuran bundel bergantung pada impor dan keluaran bundler.

## Hal yang perlu diperhatikan {#caveats}

- **Langganan tidak bertahan.** Di sisi server langganan tidak
  dimulai; klien yang mengambil alih.
- **Mutasi optimistik** yang sedang berjalan saat waktu dehydration akan
  hilang — biarkan prosesnya selesai terlebih dahulu.
- **Data yang sensitif terhadap waktu** (jam, "X menit yang lalu") memerlukan
  `suppressHydrationWarning` pada elemen pembungkus atau
  rendering yang dibatasi oleh `useHydration`.

## Praktik terbaik {#best-practices}

- **Prefetch data above-the-fold.** Jangan melakukan dehydrate pada seluruh
  aplikasi — pilih kueri yang mengisi render awal.
- **Klien per pengguna.** Jangan gunakan kembali klien sisi server
  di berbagai permintaan.
- **`staleTime > 0` untuk kueri yang di-dehydrate.** Jika tidak,
  klien akan langsung mengambil ulang data, sehingga meniadakan manfaat SSR.
- **`useHydration` untuk UI khusus peramban.** Pengalih tema, geolokasi,
  feature flag — batasi render-nya dengan hook ini.

## Anti-pola {#anti-patterns}

- **Berbagi cache yang sudah di-dehydrate antar pengguna.** Ini membocorkan data.
- **Streaming WebSocket di server.** WS tidak berfungsi
  sebelum hidrasi; cache memang melakukan rehidrasi, tetapi langganan langsung
  baru dimulai di klien.
- **`client.hydrate()` tanpa prefetch server yang sesuai.** Cache
  menjadi kosong; Anda hanya menambah kompleksitas tanpa hasil.

## Lihat juga {#see-also}

- [Caching](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — semantik SSR `useQuery`
- [Transpor](./transports.md) — HTTP untuk runtime edge
