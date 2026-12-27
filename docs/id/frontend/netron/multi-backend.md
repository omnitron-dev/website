---
sidebar_position: 8
id: "id/frontend/netron/multi-backend"
slug: "/id/docs/frontend/netron/multi-backend"
title: "Banyak Backend"
description: "Satu frontend, banyak server Netron — perutean, hook, komponen."
locale: "id"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "afb47bc04ce00130"
---

# Banyak Backend {#multi-backend}

Saat aplikasi berkomunikasi dengan beberapa backend Netron — yang umum dalam arsitektur fan-out — bangun sebuah klien untuk semuanya dan serahkan ke `MultiBackendProvider`.

Dua hal berasal dari bentuk klien tersebut dan perlu diketahui sebelum melihat contoh-contohnya. Backend berada di balik **satu `baseUrl`, dipisahkan berdasarkan path** — sebuah gateway dengan `/auth`, `/media`, `/streams` di bawahnya, bukan satu klien per nama host. Dan provider tidak membangun klien: provider menerima klien yang Anda bangun, sehingga klien yang sama dapat digunakan di luar React (worker, proses SSR, pengujian) tanpa konfigurasi kedua.

## Penyiapan {#setup}

```tsx
import { createMultiBackendClient } from '@omnitron-dev/netron-browser';
import { MultiBackendProvider, useBackendService }
  from '@omnitron-dev/netron-react';

const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:    { path: '/auth' },
    media:   { path: '/media' },
    streams: { path: '/streams', transport: 'websocket' },
    reports: { path: '/reports', transport: 'http' },
  },
  defaultBackend: 'auth',
  routing: {
    services: { objects: 'media', transforms: 'media' },
    patterns: [
      { pattern: 'users',    backend: 'auth' },
      { pattern: 'sessions', backend: 'auth' },
      { pattern: /^events\./, backend: 'streams' },
    ],
  },
});

function App() {
  return (
    <MultiBackendProvider client={client} autoConnect>
      <Outlet />
    </MultiBackendProvider>
  );
}
```

Pola string mencocokkan berdasarkan **awalan (prefix)**, bukan sebagai glob — lihat [Pola perutean](#routing-patterns). Pemanggilan yang tidak cocok dengan apa pun akan dikirim ke `defaultBackend`; pemanggilan tersebut tidak melempar error.

## Backend bawaan {#default-backend}

`defaultBackend` adalah tujuan untuk segala sesuatu yang tidak dirutekan, dan dalam praktiknya wajib diisi — tanpanya, backend pertama dalam konfigurasi yang digunakan, yang membuat fallback bergantung pada urutan kunci.

```tsx
const client = createMultiBackendClient({
  baseUrl: '/api',
  backends: {
    main:  { path: '/main' },
    media: { path: '/media' },
  },
  defaultBackend: 'main',
  routing: { services: { objects: 'media' } },
});
```

Apa pun yang tidak cocok akan dirutekan ke `defaultBackend`. Berguna saat sebagian besar layanan berada di satu backend dan beberapa layanan diekstrak ke backend lain.

## Hook layanan per-backend {#per-backend-service-hooks}

```tsx
import { useBackendService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  const users = useBackendService<UserService>('auth', 'users');
  const { data } = users.getUser.useQuery([userId]);
  return data ? <div>{data.email}</div> : null;
}

function MediaPreview({ id }: { id: string }) {
  const media = useBackendService<MediaService>('media', 'objects');
  const { data } = media.getMetadata.useQuery([id]);
  return data ? <img src={data.thumbnailUrl} /> : null;
}
```

`useBackendService(backend, service)` secara eksplisit menargetkan sebuah backend; pencocokan pola router dilewati.

## `useService` yang dirutekan {#routed-useservice}

Saat Anda menggunakan bentuk yang dirutekan, router menentukan backend dari nama layanan:

```tsx
import { useService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const users = useService<UserService>('users');
  const { data } = users.getUser.useQuery([userId]);
}
```

Bentuk berbasis router lebih direkomendasikan — komponen tidak perlu mengetahui di backend mana sebuah layanan berada; konfigurasi peruteanlah yang menjadi kontraknya.

## Hook per-backend {#per-backend-hooks}

| Hook | Tujuan |
| ---- | ------ |
| `useBackend(name)` | Mendapatkan klien backend bertipe berdasarkan nama |
| `useBackendConnectionState(name)` | Status koneksi per-backend |
| `useBackendService(backend, service)` | Layanan bertipe dari backend tertentu |
| `useBackendQuery(backend, query)` | Query terhadap backend tertentu |
| `useBackendMutation(backend, mutation)` | Mutasi terhadap backend tertentu |
| `useAllBackendsConnected()` | Bernilai true jika dan hanya jika semua backend terhubung |
| `useAnyBackendConnected()` | Bernilai true jika dan hanya jika setidaknya satu backend terhubung |
| `useMultiBackendContext()` | Nilai konteks lengkap (lanjutan) |
| `useMultiBackendConnectionState()` | Status koneksi semua backend |

## Rendering sadar-koneksi {#connection-aware-rendering}

```tsx
import {
  BackendConnectionAware, BackendStatus, MultiBackendConnectionAware, RequireBackendConnection,
} from '@omnitron-dev/netron-react';

function Operations() {
  return (
    <>
      <RequireBackendConnection backend="media" fallback={<MediaOffline />}>
        <UploadForm />
      </RequireBackendConnection>
      <BackendConnectionAware backend="reports" connecting={<Spinner />}
        disconnected={<OfflineBanner />} error={(cause, retry) => <ErrorCard error={cause} onRetry={retry} />}>
        <Reports />
      </BackendConnectionAware>
      <MultiBackendConnectionAware backends={['auth', 'media']} requireAll disconnected={<OfflineBanner />}>
        <Dashboard />
      </MultiBackendConnectionAware>
      <MultiBackendConnectionAware backends={['auth-primary', 'auth-backup']} requireAll={false} disconnected={<OfflineBanner />}>
        <SignInButton />
      </MultiBackendConnectionAware>
      <BackendStatus backend="streams" showError />
    </>
  );
}
```

Gunakan `RequireAllBackends` atau `RequireAnyBackend` untuk memeriksa setiap backend di dalam provider. Untuk subset bernamakan tertentu, teruskan `backends` dan `requireAll` ke `MultiBackendConnectionAware`. Child-nya akan dirender setelah kondisi yang dipilih terpenuhi ketika Anda menyediakan fallback saat terputus.

## Autentikasi per-backend {#per-backend-auth}

Properti `auth` sebuah backend menerima `AuthenticationClient` yang sudah Anda bangun, atau `AuthOptions` agar klien membangunnya:

```tsx
import { AuthenticationClient, createMultiBackendClient } from '@omnitron-dev/netron-browser';

const jwtAuth = new AuthenticationClient();

const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:   { path: '/auth',   auth: jwtAuth },
    public: { path: '/public' },          // omit `auth` — no credentials sent
  },
  defaultBackend: 'auth',
});
```

Menghilangkan `auth` adalah cara agar sebuah backend tidak terautentikasi; tidak ada opsi `auth: false`.

Bagikan `AuthenticationClient` antarbackend hanya jika backend-backend tersebut menerima kredensial yang sama. Tetapkan klien terpisah untuk identitas yang terpisah. Contoh di atas menyimpan token di memori. Gunakan adaptor `LocalTokenStorage` secara eksplisit saat aplikasi membutuhkan persistensi di browser.

## Pemeriksaan kesehatan {#health-checks}

`BackendPool` — lapisan di bawah klien — dapat melakukan polling terhadap backend-backendnya: `enableHealthChecks` (nonaktif secara bawaan) dan `healthCheckInterval` (30 detik). Yang didapat dari hal ini adalah **observabilitas, bukan pengalihan (switching)**.

Tidak ada bagian di dalam pustaka yang membaca flag hasilnya: `invoke(backend, service, method)` mengambil nama backend dari pemanggil, sehingga tidak ada keputusan perutean yang dapat diubah oleh hasil pemeriksaan kesehatan. Satu-satunya konsumennya adalah API publik `getHealthyBackends()` / `getUnhealthyBackends()` — berguna untuk indikator status, dan tempat untuk membangun failover sendiri.

Jadi tidak ada peta `failover`, tidak ada kebijakan `onUnhealthy`, dan tidak ada antrean permintaan. Pemanggilan ke backend yang sedang mati akan gagal seperti pemanggilan lainnya.

:::note{title="Opsi yang sama memiliki arti berbeda di server"}
Multi-backend milik `@omnitron-dev/titan` memang melakukan perutean berdasarkan kesehatan — ia melewati backend yang ditandai tidak sehat dan memiliki circuit breaker. Satu nama opsi, dua paket dalam monorepo yang sama, dan versi browser adalah tempat di mana opsi ini tidak memutuskan apa pun.
:::

## Cache bersama {#shared-cache}

Mesin query milik provider memiliki satu QueryCache tunggal yang dibagikan ke setiap backend. Kunci cache membedakan entri — sertakan nama backend ke dalam kunci (misalnya `['auth', 'users', 'getUser', 'u_42']`) saat nama layanan yang sama berada di lebih dari satu backend.

Invalidasi lintas-backend — klien yang dijembatani (bridged client) melakukan invalidasi atas cache bersama:

```tsx
import { useNetronClient } from '@omnitron-dev/netron-react';

function CacheManager() {
  const client = useNetronClient();
  return (
    <Button onClick={() => client.invalidateQueries({ queryKey: ['users'] })}>
      Refresh users everywhere
    </Button>
  );
}
```

## Pool backend (tanpa React) {#backend-pool-no-react}

Untuk vanilla JS / web worker / SSR:

```typescript
import { createMultiBackendClient } from '@omnitron-dev/netron-browser';

// One gateway, several backends behind it — the model is a shared origin
// with a path per backend, not a client per host. That is what makes one
// auth client, one middleware chain and one set of shared options apply
// across all of them.
const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:    { path: '/auth' },
    media:   { path: '/media' },
    streams: { path: '/streams', transport: 'websocket' },
  },
  defaultBackend: 'auth',
  routing: {
    // Explicit mappings win over patterns.
    services: { objects: 'media' },
    // A string pattern is a PREFIX, not a glob — 'users' matches
    // `users`, `users.admin`, `usersLegacy`. Use a RegExp when you need
    // more than that.
    patterns: [
      { pattern: 'users',        backend: 'auth' },
      { pattern: /^events\./,    backend: 'streams' },
    ],
  },
});

const users = client.service<UserService>('users');
const user = await users.getUser('u_42');   // routed to 'auth'
```

Untuk menjangkau backend berdasarkan nama alih-alih melalui perutean, `client.backend('media')` mengembalikan `BackendClient`-nya. `BackendPool` — lapisan di bawahnya — hanyalah registri semata: `get(name)`, `connect(name)`, `connectAll()`, tanpa peruteannya sendiri.

`MultiBackendProvider` menerima klien yang sama ini — perutean berada di dalam klien, sedangkan provider menambahkan perekat langganan (subscription) React. Pemisahan itulah yang membuat klien di atas bekerja tanpa perubahan di dalam worker atau proses SSR.

## Pola perutean {#routing-patterns}

Bukan glob. Pola string mencocokkan berdasarkan **awalan (prefix)** (atau sama persis); apa pun yang lebih ekspresif menggunakan `RegExp`. Pola dicoba sesuai urutan array dan kecocokan pertama yang menang — panjang pola tidak berpengaruh.

| Pola | Cocok dengan | Tidak cocok dengan |
| ---- | ------------ | ------------------ |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | nama tersebut persis, dan apa pun yang diawali dengannya | — |

`'users.*'`, `'*.public'`, dan `'**'` adalah string biasa di sini: `*` tidak memiliki arti khusus, sehingga `'users.*'` hanya cocok dengan layanan yang benar-benar bernama `users.*…`. Untuk "segala sesuatu lainnya", atur `defaultBackend` — itulah fallback-nya, dan berlaku kapan pun tidak ada pemetaan eksplisit maupun pola yang cocok.

Urutan resolusi: `routing.services` (persis, langsung menang) → `routing.patterns` (secara berurutan) → `defaultBackend`.

Tidak ada bentuk fungsi: `routing` menerima `services` dan `patterns`, dan pola `RegExp` adalah jalur alternatif untuk apa pun yang tidak dapat diekspresikan oleh awalan.

```typescript
routing: {
  patterns: [
    { pattern: /^Auth/,  backend: 'auth' },
    { pattern: /^Media/, backend: 'media' },
  ],
},
defaultBackend: 'default',
```

## Integrasi Prism {#prism-integration}

Prism mengekspor ulang `MultiBackendProvider` dengan bawaan tambahan (tema, hook store pengaturan, host snackbar):

```tsx
import { createMultiBackendClient, MultiBackendProvider }
  from '@omnitron-dev/prism/netron';

const client = createMultiBackendClient({
  baseUrl:        '',
  backends: {
    main:    { path: '/api/main' },
    storage: { path: '/api/storage' },
  },
  defaultBackend: 'main',
});

<MultiBackendProvider client={client} autoConnect>
  <Outlet />
</MultiBackendProvider>
```

Pilih versi Prism untuk aplikasi yang sudah menggunakan Prism — versi tersebut terhubung ke konteks Prism.

## Praktik terbaik {#best-practices}

- **Satu `MultiBackendProvider` per aplikasi**, dipasang di root.
- **Konfigurasi perutean adalah kontraknya.** Komponen tidak seharusnya tahu backend mana yang ditujunya.
- **Sesuaikan batas backend dengan tanggung jawab logis.** Jangan memisahkan secara sembarangan; pisahkan saat penskalaan / kepemilikan / siklus hidup benar-benar berbeda.
- **`AuthenticationClient` bersama** antarbackend dalam arsitektur fan-out.
- **`RequireBackendConnection`** untuk rute yang membutuhkan backend tertentu tetap aktif — UX fail-fast lebih baik daripada status pemuatan yang misterius.
- **Tangani backend yang mati di tempat Anda bisa menindaklanjutinya.** Klien tidak mengalihkan rute dari backend yang tidak sehat, sehingga komponen yang harus bertahan saat satu backend mati membutuhkan fallback-nya sendiri.

## Anti-pola {#anti-patterns}

- **`MultiBackendProvider` per-rute.** Menghilangkan berbagi koneksi dan cache; terhubung ulang pada setiap perubahan rute.
- **`AuthenticationClient` per-backend** dalam arsitektur fan-out. Banyak instans, token tidak cocok, sign-out tidak menyebar.
- **Pola penangkap semua (catch-all).** Tidak ada glob untuk menuliskannya, dan `defaultBackend` sudah menjadi fallback-nya.
- **Menulis nama backend secara hard-code di komponen.** Gunakan `useService` (yang dirutekan) agar komponen tetap agnostik terhadap transport.

## Lihat juga {#see-also}

- [netron-react](./react.md) — padanan single-backend
- [Manajer autentikasi](./auth.md) — autentikasi bersama antarbackend
- [Caching](./caching.md) — cache bersama antarbackend
- [Transport](./transports.md) — transport per backend
