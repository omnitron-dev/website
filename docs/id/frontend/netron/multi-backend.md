---
sidebar_position: 8
id: "id/frontend/netron/multi-backend"
slug: "/id/docs/frontend/netron/multi-backend"
title: "Dukungan Multi-backend"
description: "Satu frontend, banyak server Netron — routing, hook, dan komponen."
locale: "id"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "654edd3a933c7fb5"
---

# Dukungan Multi-backend {#multi-backend}

Saat aplikasi berkomunikasi dengan beberapa backend Netron — yang umum dijumpai pada
arsitektur fan-out — bangun satu klien untuk semuanya dan berikan
ke `MultiBackendProvider`.

Ada dua hal yang berasal dari bentuk klien tersebut dan perlu Anda
ketahui sebelum melihat contohnya. Semua backend berada di balik **satu
`baseUrl`, dipisahkan oleh path** — sebuah gateway dengan `/auth`,
`/media`, `/streams` di bawahnya, bukan satu klien per hostname. Selain itu,
provider tidak membangun kliennya: provider menerima klien yang Anda bangun, sehingga
klien yang sama dapat digunakan di luar React (worker, proses
SSR, pengujian) tanpa konfigurasi kedua.

## Pengaturan {#setup}

```tsx
import {
  createMultiBackendClient,
  type MultiBackendClientEvent,
} from '@omnitron-dev/netron-browser/client/multi-backend';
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

Pola string dicocokkan berdasarkan **prefiks**, bukan sebagai glob — lihat
[Pola routing](#routing-patterns). Pemanggilan yang tidak cocok dengan
apa pun akan diteruskan ke `defaultBackend`; pemanggilan tersebut tidak melempar galat.

## Backend default {#default-backend}

`defaultBackend` adalah tujuan bagi apa pun yang tidak ter-route, dan dalam praktiknya
properti ini wajib diisi — tanpanya, backend pertama dalam konfigurasi
yang akan digunakan, sehingga fallback bergantung pada urutan kunci.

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

Apa pun yang tidak cocok akan diarahkan ke `defaultBackend`. Ini berguna ketika
sebagian besar layanan berada di satu backend dan beberapa layanan lainnya dipisahkan.

## Hook layanan per backend {#per-backend-service-hooks}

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

`useBackendService(backend, service)` secara eksplisit menargetkan sebuah
backend; pencocokan pola oleh router dilewati. Saat `autoConnect: true`
diteruskan ke `useBackend` atau `useBackendService`, koneksi otomatis akan berhenti jika
backend tersebut sudah mencatat galat penolakan koneksi (`backendState?.error`),
sehingga mencegah loop penyambungan ulang tanpa batas; panggil `connect()` secara eksplisit untuk mencoba lagi setelah
penolakan.

## `useService` dengan routing {#routed-useservice}

Saat Anda menggunakan bentuk dengan routing, router menentukan backend
berdasarkan nama layanan:

```tsx
import { useService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const users = useService<UserService>('users');
  const { data } = users.getUser.useQuery([userId]);
}
```

Bentuk berbasis router ini direkomendasikan — komponen tidak perlu
mengetahui di backend mana sebuah layanan berada; konfigurasi routing
menjadi kontraknya.

## Hook per backend {#per-backend-hooks}

| Hook | Tujuan |
| ---- | ------ |
| `useBackend(name)` | Mengambil klien backend bertipe berdasarkan nama |
| `useBackendConnectionState(name)` | Status koneksi per backend |
| `useBackendService(backend, service)` | Layanan bertipe dari backend tertentu |
| `useBackendQuery(backend, query)` | Query ke backend tertentu |
| `useBackendMutation(backend, mutation)` | Mutasi ke backend tertentu |
| `useAllBackendsConnected()` | Bernilai true jika dan hanya jika semua backend terhubung |
| `useAnyBackendConnected()` | Bernilai true jika dan hanya jika setidaknya satu backend terhubung |
| `useMultiBackendContext()` | Nilai konteks lengkap (tingkat lanjut) |
| `useMultiBackendConnectionState()` | Status koneksi semua backend |

## Rendering sadar koneksi {#connection-aware-rendering}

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

Gunakan `RequireAllBackends` atau `RequireAnyBackend` untuk memeriksa setiap backend di dalam provider. Untuk subset bernama tertentu, teruskan `backends` dan `requireAll` ke `MultiBackendConnectionAware`. Anak komponennya akan di-render setelah kondisi yang dipilih terpenuhi ketika Anda menyediakan fallback saat terputus.

## Autentikasi per backend {#per-backend-auth}

Properti `auth` milik suatu backend menerima `AuthenticationClient` yang sudah
Anda bangun, atau `AuthOptions` agar klien membangunnya sendiri:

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

Menghilangkan `auth` adalah cara agar sebuah backend berjalan tanpa autentikasi; tidak ada
opsi `auth: false`.

Bagikan satu `AuthenticationClient` di antara beberapa backend hanya ketika mereka menerima kredensial yang sama. Tetapkan klien terpisah untuk identitas yang terpisah. Contoh ini menyimpan token di memori. Gunakan adaptor `LocalTokenStorage` secara eksplisit saat aplikasi memerlukan persistensi di browser.

## Pemeriksaan kesehatan {#health-checks}

`BackendPool` — lapisan di bawah klien — dapat melakukan polling terhadap
backend-backendnya: `enableHealthChecks` (nonaktif secara default) dan
`healthCheckInterval` (30 detik). Yang diperoleh dari fitur ini adalah **observabilitas,
bukan pengalihan rute**.

Tidak ada bagian di dalam pustaka yang membaca flag hasilnya:
`invoke(backend, service, method)` mengambil nama backend dari
pemanggil, sehingga tidak ada keputusan routing yang dapat diubah oleh hasil
pemeriksaan kesehatan. Satu-satunya konsumen adalah metode publik
`getHealthyBackends()` / `getUnhealthyBackends()` — berguna untuk
indikator status, serta tempat bagi Anda membangun failover sendiri.

Jadi tidak ada peta `failover`, tidak ada kebijakan `onUnhealthy`, dan tidak ada
antrean permintaan. Pemanggilan ke backend yang sedang mati akan gagal seperti pemanggilan
lainnya.

:::note{title="Opsi yang sama memiliki arti berbeda di sisi server"}
Multi-backend milik `@omnitron-dev/titan` memang melakukan routing berdasarkan kesehatan — ia
melewati backend yang ditandai tidak sehat dan memiliki circuit breaker. Satu
nama opsi, dua paket dalam monorepo yang sama, dan versi browser
inilah yang tidak mengambil keputusan apa pun.
:::

## Cache bersama {#shared-cache}

Mesin query milik provider memiliki satu `QueryCache` yang dibagikan
ke setiap backend, dibatasi oleh `cacheOptions`
(`MultiBackendQueryEngineConfig`, memperluas `QueryLimits` dengan default `maxConcurrent`
`16` dan default `maxQueued` `256`). Kunci cache membedakan setiap entri —
sertakan nama backend ke dalam kunci (misalnya `['auth', 'users', 'getUser', 'u_42']`)
ketika nama layanan yang sama berada di lebih dari satu backend.

`MultiBackendProvider` berlangganan pada `client.onQueryScopeChange` (memantau
instans `AuthenticationClient` yang dikonfigurasi dan perubahan konfigurasi backend) serta
menerima prop eksplisit `cacheScope?: string | number` untuk batasan tingkat
aplikasi (seperti tenant, organisasi, atau revisi izin — jangan pernah meneruskan
token). Ketika cakupan autentikasi atau `cacheScope` berubah, provider membangun
`MultiBackendQueryEngine` baru tanpa memutus atau membuka ulang koneksi
transpor (`pendingConnections` dan kepemilikan transpor tetap terikat secara ketat pada
`client`).

Invalidasi lintas backend — klien yang dijembatani melakukan invalidasi terhadap
cache bersama:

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

Untuk menjangkau backend berdasarkan nama alih-alih melalui routing, `client.backend('media')`
mengembalikan `BackendClient` miliknya. Mengimpor `createMultiBackendClient` /
`MultiBackendClient` dari `@omnitron-dev/netron-browser/client/multi-backend`
(atau `BackendClient` dari `@omnitron-dev/netron-browser/client/backend`) akan menunda
pemuatan transpor sehingga hanya modul klien HTTP atau WebSocket yang dikonfigurasi yang
diimpor secara dinamis pada `connect()` / `invoke()` pertama, berbagi inisialisasi
konkuren serta menghentikan impor yang tertunda (`DOMException('Backend disconnected', 'AbortError')`)
jika `disconnect()` atau `destroy()` berjalan lebih dulu. Identitas konstruktor tetap dipertahankan
di seluruh root, `/client`, `/client/backend`, dan `/client/multi-backend`.
`BackendPool` — lapisan di bawahnya — hanyalah registri semata: `get(name)`,
`connect(name)`, `connectAll()`, tanpa logika routing sendiri.

`MultiBackendProvider` menerima klien yang sama ini — logika routing
berada di dalam klien, sedangkan provider menambahkan perekat langganan
React. Pemisahan tersebut menjadi alasan klien di atas dapat bekerja tanpa perubahan di
dalam worker atau proses SSR.

## Pola routing {#routing-patterns}

Bukan glob. Pola string dicocokkan berdasarkan **prefiks** (atau persis sama);
apa pun yang lebih ekspresif menggunakan `RegExp`. Pola dicoba sesuai
urutan array dan kecocokan pertama yang menang — panjang pola tidak berpengaruh.

| Pola | Cocok dengan | Tidak cocok dengan |
| ---- | ------------ | ------------------ |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | nama tersebut persis, dan apa pun yang diawali dengannya | — |

`'users.*'`, `'*.public'`, dan `'**'` hanyalah string biasa di sini:
`*` tidak memiliki arti khusus, sehingga `'users.*'` hanya cocok dengan layanan
yang secara harfiah bernama `users.*…`. Untuk "semua yang lainnya", atur
`defaultBackend` — itulah fallback-nya, yang berlaku setiap kali
tidak ada pemetaan eksplisit maupun pola yang cocok.

Urutan resolusi: `routing.services` (persis sama, langsung menang) →
`routing.patterns` (sesuai urutan) → `defaultBackend`.

Tidak ada bentuk fungsi: `routing` menerima `services` dan
`patterns`, dan pola `RegExp` merupakan jalan keluar untuk
apa pun yang tidak dapat diekspresikan oleh prefiks.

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

`@omnitron-dev/prism/netron` mengekspor ulang `MultiBackendProvider` secara langsung dari
`@omnitron-dev/netron-react` (bersama dengan `createMultiBackendClient`,
`useNetronSensitiveQuery`, `SensitiveQueryOptions`, `QueryCapacityError`,
`QueryLimits`, dan hook Netron lainnya) sebagai satu permukaan impor bersama
komponen UI dan auth-guard milik Prism:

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

Ini adalah ekspor ulang langsung (*pass-through*) dengan perilaku yang identik dengan
`MultiBackendProvider` milik `@omnitron-dev/netron-react` — pasang `<PrismProvider>`
secara terpisah untuk tema dan pengaturan Prism.

## Praktik terbaik {#best-practices}

- **Satu `MultiBackendProvider` per aplikasi**, dipasang di root.
- **Konfigurasi routing adalah kontraknya.** Komponen tidak seharusnya
  mengetahui backend mana yang mereka hubungi.
- **Sesuaikan batas backend dengan fokus logis.** Jangan memisahkan
  secara sembarangan; pisahkan hanya ketika skala, kepemilikan, atau siklus hidup
  benar-benar berbeda.
- **Bagikan `AuthenticationClient`** di seluruh backend dalam arsitektur
  fan-out.
- **`RequireBackendConnection`** untuk rute yang membutuhkan backend tertentu
  aktif — UX fail-fast jauh lebih baik daripada status pemuatan yang membingungkan.
- **Tangani kondisi backend mati di tempat Anda dapat menindaklanjutinya.** Klien
  tidak mengalihkan rute dari backend yang tidak sehat, sehingga
  komponen yang harus tetap bertahan saat salah satu backend tidak tersedia memerlukan
  fallback-nya sendiri.

## Anti-pola {#anti-patterns}

- **`MultiBackendProvider` per rute.** Menghilangkan pembagian
  koneksi dan cache; menyambung ulang pada setiap pergantian rute.
- **`AuthenticationClient` per backend** dalam arsitektur fan-out.
  Banyak instans, token tidak sinkron, dan sign-out tidak
  tersebar.
- **Pola catch-all.** Tidak ada sintaks glob untuk menulisnya,
  dan `defaultBackend` sudah berfungsi sebagai fallback.
- **Menulis nama backend secara statis (*hard-coding*) di dalam komponen.** Gunakan `useService`
  (dengan routing) agar komponen tetap agnostik terhadap transpor.

## Lihat juga {#see-also}

- [netron-react](./react.md) — padanan untuk satu backend
- [Manajer autentikasi](./auth.md) — autentikasi bersama di seluruh backend
- [Caching](./caching.md) — cache bersama di seluruh backend
- [Transpor](./transports.md) — transpor per backend
