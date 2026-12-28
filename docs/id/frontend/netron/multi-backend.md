---
sidebar_position: 8
id: "id/frontend/netron/multi-backend"
slug: "/id/docs/frontend/netron/multi-backend"
title: "Dukungan Multi-backend"
description: "Satu frontend, banyak server Netron — perutean, hook, komponen."
locale: "id"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "d56c856310254e5c"
---

# Dukungan Multi-backend {#multi-backend}

Ketika aplikasi berkomunikasi dengan beberapa backend Netron — yang umum dijumpai pada arsitektur *fan-out* — buat satu klien untuk semuanya dan berikan ke `MultiBackendProvider`.

Ada dua hal yang mengikuti bentuk klien tersebut dan perlu Anda ketahui sebelum melihat contoh-contohnya. Semua backend berada di balik **satu `baseUrl`, dipisahkan oleh path** — sebuah gateway dengan `/auth`, `/media`, dan `/streams` di bawahnya, bukan satu klien per nama host. Selain itu, provider tidak membuat kliennya sendiri: ia menerima klien yang sudah Anda buat, itulah sebabnya klien yang sama dapat digunakan di luar React (seperti worker, proses SSR, atau pengujian) tanpa konfigurasi kedua.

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

function App({ workspaceRevision }: { workspaceRevision: string }) {
  return (
    <MultiBackendProvider
      client={client}
      autoConnect
      cacheScope={workspaceRevision}
      cacheOptions={{ maxConcurrent: 16, maxQueued: 256 }}
    >
      <Outlet />
    </MultiBackendProvider>
  );
}
```

Pola string dicocokkan berdasarkan **awalan (prefix)**, bukan sebagai glob — lihat [Pola perutean](#routing-patterns). Pemanggilan yang tidak cocok dengan apa pun akan diarahkan ke `defaultBackend`; hal ini tidak memicu galat.

## Backend bawaan {#default-backend}

`defaultBackend` adalah tujuan untuk setiap permintaan yang tidak memiliki aturan rute, dan dalam praktiknya wajib diisi — tanpanya, backend pertama dalam konfigurasi yang akan digunakan, sehingga fallback bergantung pada urutan kunci.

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

Apa pun yang tidak cocok akan dirutekan ke `defaultBackend`. Ini berguna ketika sebagian besar layanan berada pada satu backend dan hanya beberapa yang dipisahkan.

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

`useBackendService(backend, service)` secara eksplisit menargetkan suatu backend; pencocokan pola oleh router dilewati. Saat `autoConnect: true` diberikan ke `useBackend` atau `useBackendService`, koneksi otomatis akan berhenti jika backend tersebut sudah mencatat galat penolakan koneksi (`backendState?.error`), sehingga mencegah loop penyambungan ulang tanpa henti; panggil `connect()` secara eksplisit untuk mencoba kembali setelah penolakan.

## `useService` yang dirutekan {#routed-useservice}

Saat Anda menggunakan bentuk yang dirutekan, router menentukan backend berdasarkan nama layanan:

```tsx
import { useService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const users = useService<UserService>('users');
  const { data } = users.getUser.useQuery([userId]);
}
```

Bentuk berbasis router ini direkomendasikan — komponen tidak perlu tahu di backend mana suatu layanan berada; konfigurasi perutean menjadi kontraknya.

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

## Rendering berbasis status koneksi {#connection-aware-rendering}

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

Gunakan `RequireAllBackends` atau `RequireAnyBackend` untuk memeriksa setiap backend di dalam provider. Untuk subset backend tertentu, berikan `backends` dan `requireAll` ke `MultiBackendConnectionAware`. Komponen anaknya akan dirender setelah kondisi yang dipilih terpenuhi apabila Anda menyediakan fallback saat terputus.

## Autentikasi per-backend {#per-backend-auth}

Properti `auth` milik sebuah backend menerima `AuthenticationClient` yang sudah Anda buat, atau `AuthOptions` agar klien membuatkannya:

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

Menghilangkan `auth` adalah cara agar suatu backend tidak menggunakan autentikasi; tidak ada opsi `auth: false`.

Bagikan satu `AuthenticationClient` antar-backend hanya jika keduanya menerima kredensial yang sama. Tetapkan klien terpisah untuk identitas yang berbeda. Contoh di atas menyimpan token di memori. Gunakan adaptor `LocalTokenStorage` secara eksplisit apabila aplikasi membutuhkan persistensi di browser.

## Pemeriksaan kesehatan {#health-checks}

`BackendPool` — lapisan di bawah klien — dapat melakukan polling terhadap backend-backend-nya: `enableHealthChecks` (nonaktif secara bawaan) dan `healthCheckInterval` (30 detik). Hal ini memberikan **observabilitas, bukan pengalihan rute**.

Tidak ada bagian di dalam pustaka yang membaca flag hasilnya: `invoke(backend, service, method)` menerima nama backend dari pemanggil, sehingga tidak ada keputusan perutean yang dapat diubah oleh hasil pemeriksaan kesehatan. Satu-satunya penggunanya adalah metode publik `getHealthyBackends()` / `getUnhealthyBackends()` — berguna untuk indikator status, dan sebagai tempat bagi Anda untuk membangun mekanisme failover sendiri.

Jadi, tidak ada peta `failover`, tidak ada kebijakan `onUnhealthy`, dan tidak ada antrean permintaan. Pemanggilan ke backend yang sedang mati akan gagal seperti pemanggilan lainnya.

:::note{title="Opsi yang sama memiliki arti berbeda di server"}
Multi-backend milik `@omnitron-dev/titan` memang merutekan berdasarkan kesehatan — ia melewati backend yang ditandai tidak sehat dan memiliki circuit breaker. Satu nama opsi, dua paket dalam monorepo yang sama, dan versi browser-nya tidak mengambil keputusan apa pun.
:::

## Cache bersama {#shared-cache}

Mesin query milik provider memiliki satu `QueryCache` yang digunakan bersama di seluruh backend, dibatasi oleh `cacheOptions` (`MultiBackendQueryEngineConfig`, yang memperluas `QueryLimits` dengan nilai bawaan `maxConcurrent` sebesar `16` dan `maxQueued` sebesar `256`). Kunci cache membedakan setiap entri — sertakan nama backend ke dalam kunci (misalnya `['auth', 'users', 'getUser', 'u_42']`) ketika nama layanan yang sama berada di lebih dari satu backend.

`MultiBackendProvider` berlangganan ke `client.onQueryScopeChange` (memantau instans `AuthenticationClient` yang dikonfigurasi dan perubahan konfigurasi backend) serta menerima prop eksplisit `cacheScope?: string | number` untuk batas tingkat aplikasi (seperti tenant, organisasi, atau revisi izin — jangan pernah memberikan token). Ketika cakupan autentikasi atau `cacheScope` berubah, provider membangun `MultiBackendQueryEngine` baru tanpa memutus atau membuka kembali koneksi transport (`pendingConnections` dan kepemilikan transport tetap terikat ketat pada `client`).

Invalidasi lintas-backend — klien yang dijembatani melakukan invalidasi pada cache bersama:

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

Untuk mengakses backend berdasarkan nama alih-alih perutean, `client.backend('media')` mengembalikan `BackendClient`-nya. `BackendPool` — lapisan di bawahnya — hanya berfungsi sebagai registri: `get(name)`, `connect(name)`, `connectAll()`, tanpa perutean sendiri.

`MultiBackendProvider` menerima klien yang sama ini — peruteannya berada di dalam klien, sedangkan provider menambahkan penghubung langganan React. Pemisahan inilah yang membuat klien di atas bekerja tanpa perubahan di dalam worker maupun proses SSR.

## Pola perutean {#routing-patterns}

Bukan glob. Pola string mencocokkan berdasarkan **awalan (prefix)** (atau sama persis); apa pun yang lebih ekspresif menggunakan `RegExp`. Pola dicoba sesuai urutan array dan kecocokan pertama yang menang — panjang pola tidak berpengaruh.

| Pola | Cocok | Tidak cocok |
| ---- | ----- | ----------- |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | nama tersebut persis, serta apa pun yang diawali dengannya | — |

`'users.*'`, `'*.public'`, dan `'**'` hanyalah string biasa di sini: `*` tidak memiliki arti khusus, sehingga `'users.*'` hanya cocok dengan layanan yang secara harfiah bernama `users.*…`. Untuk "sisanya", tetapkan `defaultBackend` — itulah fallback-nya, dan akan diterapkan setiap kali tidak ada pemetaan eksplisit maupun pola yang cocok.

Urutan resolusi: `routing.services` (persis, langsung menang) → `routing.patterns` (berurutan) → `defaultBackend`.

Tidak ada bentuk fungsi: `routing` menerima `services` dan `patterns`, dan pola `RegExp` adalah jalan keluar untuk hal-hal yang tidak dapat diungkapkan oleh awalan.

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

`@omnitron-dev/prism/netron` mengekspor ulang `MultiBackendProvider` secara langsung dari `@omnitron-dev/netron-react` (bersama `createMultiBackendClient`, `QueryCapacityError`, `QueryLimits`, dan hook-hook Netron) sebagai satu permukaan impor bersama komponen UI dan penjaga autentikasi milik Prism:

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

Ini adalah ekspor ulang langsung (*pass-through*) dengan perilaku yang identik dengan `MultiBackendProvider` milik `@omnitron-dev/netron-react` — pasang `<PrismProvider>` secara terpisah untuk tema dan pengaturan Prism.

## Praktik terbaik {#best-practices}

- **Satu `MultiBackendProvider` per aplikasi**, dipasang di root.
- **Konfigurasi perutean adalah kontraknya.** Komponen tidak seharusnya tahu backend mana yang dituju.
- **Sesuaikan batas backend dengan kebutuhan logis.** Jangan memisahkan secara sembarangan; pisahkan ketika penskalaan, kepemilikan, atau siklus hidup benar-benar berbeda.
- **`AuthenticationClient` bersama** di seluruh backend dalam arsitektur *fan-out*.
- **`RequireBackendConnection`** untuk rute yang membutuhkan backend tertentu dalam kondisi aktif — UX gagal-cepat (*fail-fast*) lebih baik daripada status pemuatan yang membingungkan.
- **Tangani kondisi backend yang mati di tempat Anda dapat menindaknya.** Klien tidak mengalihkan rute dari backend yang tidak sehat, sehingga komponen yang harus tetap berjalan saat salah satu backend mati memerlukan fallback-nya sendiri.

## Anti-pola {#anti-patterns}

- **`MultiBackendProvider` per rute.** Menghilangkan berbagi koneksi dan cache; melakukan koneksi ulang di setiap perpindahan rute.
- **`AuthenticationClient` per backend** dalam arsitektur *fan-out*. Banyak instans, token tidak sinkron, dan proses keluar (*sign-out*) tidak merambat.
- **Pola penangkap semua (*catch-all*).** Tidak ada glob untuk menuliskannya, dan `defaultBackend` sudah berfungsi sebagai fallback.
- **Menuliskan nama backend secara statis (*hard-code*) di dalam komponen.** Gunakan `useService` (dirutekan) agar komponen tetap agnostik terhadap transport.

## Lihat juga {#see-also}

- [netron-react](./react.md) — padanan untuk backend tunggal
- [Manajer autentikasi](./auth.md) — autentikasi bersama lintas backend
- [Caching](./caching.md) — cache bersama lintas backend
- [Transport](./transports.md) — transport per backend
