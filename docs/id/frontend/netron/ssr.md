---
sidebar_position: 11
id: "id/frontend/netron/ssr"
slug: "/id/docs/frontend/netron/ssr"
title: "Rendering Sisi Server (SSR)"
description: "Rendering sisi server — dehydrate / hydrate, keamanan hidrasi."
locale: "id"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "05d05fa15bc76ea4"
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
- Query yang di-cache dari server **tidak** mengambil ulang data saat mount
  (hingga kedaluwarsa sesuai `staleTime`).
- Langganan tidak terbawa — langganan tersebut akan berlangganan ulang di
  sisi klien.
- State mutasi tidak di-dehydrate (bersifat lokal per permintaan).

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
bukan boolean. Ketika rendering sisi klien perlu melakukan **percabangan** berdasarkan apakah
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
menghindari perbedaan antara SSR dan klien.

## Streaming SSR {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

Untuk streaming, utamakan pembatas `<Suspense>` di sekitar bagian yang
terikat data; teruskan `{ suspense: true }` ke `useQuery` agar
terintegrasi dengan rapi.

## Dehidrasi per pengguna {#per-user-dehydration}

Gunakan cache dengan cakupan per permintaan untuk data terautentikasi. Untuk layanan upstream
yang menerima kredensial bearer, tempatkan token pada klien HTTP yang melakukan
pemanggilan. Simpan URL dasar upstream dalam konfigurasi server yang tepercaya.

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

`dehydrate()` tidak menerima argumen apa pun — metode ini secara otomatis hanya melakukan
dehidrasi pada query reguler yang **berhasil**. Query yang mengalami error / sedang berjalan dan seluruh
entri [`useSensitiveQuery`](./react.md#usesensitivequery) (yang mengembalikan idle
selama SSR dan berada di namespace cache privat) dikecualikan secara otomatis,
dan state mutasi bersifat lokal per permintaan. Untuk mencegah entri cache biasa tambahan
masuk ke dalam snapshot, hapus entri tersebut sebelum melakukan dehidrasi:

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

## Hal yang perlu diperhatikan {#caveats}

- **Langganan tidak bertahan.** Di sisi server langganan tidak
  dimulai; klien yang mengambil alih.
- **Mutasi optimistik** yang sedang berjalan saat dehidrasi akan
  hilang — biarkan prosesnya selesai terlebih dahulu.
- **Data yang sensitif terhadap waktu** (jam, "X menit yang lalu") memerlukan
  `suppressHydrationWarning` pada elemen pembungkus atau
  rendering yang dibatasi dengan `useHydration`.

## Praktik terbaik {#best-practices}

- **Prefetch data above-the-fold.** Jangan melakukan dehidrasi untuk seluruh
  aplikasi — pilih query yang mengisi render awal.
- **Klien per pengguna.** Jangan menggunakan ulang klien sisi server
  lintas permintaan.
- **`staleTime > 0` untuk query yang di-dehydrate.** Jika tidak,
  klien akan langsung mengambil ulang data, sehingga meniadakan manfaat SSR.
- **`useHydration` untuk UI khusus browser.** Pengalih tema, geolokasi,
  feature flag — batasi dengan hook ini.

## Anti-pola {#anti-patterns}

- **Berbagi cache yang di-dehydrate antar pengguna.** Membocorkan data.
- **Streaming WebSocket di server.** WS tidak berfungsi
  sebelum hidrasi; cache mengalami rehidrasi, tetapi langganan langsung
  dimulai di klien.
- **`client.hydrate()` tanpa prefetch server yang sesuai.**
  Cache kosong; Anda hanya menambah kompleksitas tanpa manfaat.

## Lihat juga {#see-also}

- [Caching](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — semantik SSR `useQuery`
- [Transport](./transports.md) — HTTP untuk runtime edge
