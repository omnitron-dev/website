---
sidebar_position: 8
id: "id/frontend/netron/multi-backend"
slug: "/id/docs/frontend/netron/multi-backend"
title: "Banyak Backend"
description: "Satu frontend, banyak server Netron — perutean, hook, komponen."
locale: "id"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "57ad42965d2df352"
---

# Banyak Backend {#multi-backend}

Saat aplikasi berkomunikasi dengan beberapa backend Netron — hal yang umum dalam arsitektur *fan-out* — bangun sebuah klien untuk semuanya dan berikan ke `MultiBackendProvider`.

Ada dua hal yang muncul dari bentuk klien tersebut dan perlu Anda ketahui sebelum melihat contoh-contohnya. Semua backend berada di balik **satu `baseUrl`, dipisahkan oleh path** — sebuah gateway dengan `/auth`, `/media`, `/streams` di bawahnya, bukan satu klien per hostname. Selain itu, provider tidak membangun kliennya: provider menerima klien yang Anda bangun, sehingga klien yang sama dapat digunakan di luar React (worker, SSR pass, pengujian) tanpa konfigurasi kedua.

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

Pola string dicocokkan berdasarkan **prefiks**, bukan sebagai glob — lihat [Pola perutean](#routing-patterns). Pemanggilan yang tidak cocok dengan pola apa pun akan diarahkan ke `defaultBackend`; pemanggilan tersebut tidak akan melempar error.

## Backend default {#default-backend}

`defaultBackend` adalah tujuan untuk setiap permintaan yang tidak dirutekan, dan dalam praktiknya wajib ditentukan — tanpanya, backend pertama dalam konfigurasi yang akan digunakan, yang membuat fallback bergantung pada urutan key.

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

Apa pun yang tidak cocok akan dirutekan ke `defaultBackend`. Ini berguna saat sebagian besar layanan berada di satu backend dan beberapa lainnya dipisahkan.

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

`useBackendService(backend, service)` secara eksplisit menargetkan sebuah backend; pencocokan pola router dilewati. Saat `autoConnect: true` diteruskan ke `useBackend` atau `useBackendService`, koneksi otomatis berhenti jika backend tersebut sudah mencatat error penolakan koneksi (`backendState?.error`), sehingga mencegah loop penyambungan ulang tanpa batas; panggil `connect()` secara eksplisit untuk mencoba lagi setelah penolakan.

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

Bentuk berbasis router ini direkomendasikan — komponen tidak perlu tahu di backend mana suatu layanan berada; konfigurasi peruteanlah yang menjadi kontraknya.

## Hook per-backend {#per-backend-hooks}

| Hook | Tujuan |
| ---- | ------ |
| `useBackend(name)` | Mengambil klien backend bertipe berdasarkan nama |
| `useBackendConnectionState(name)` | Status koneksi per-backend |
| `useBackendService(backend, service)` | Layanan bertipe dari backend tertentu |
| `useBackendQuery(backend, query)` | Kueri terhadap backend tertentu |
| `useBackendMutation(backend, mutation)` | Mutasi terhadap backend tertentu |
| `useAllBackendsConnected()` | Bernilai true jika dan hanya jika semua backend terhubung |
| `useAnyBackendConnected()` | Bernilai true jika dan hanya jika setidaknya satu backend terhubung |
| `useMultiBackendContext()` / `useMultiBackend()` | Nilai konteks penuh (lanjutan; `useMultiBackend` adalah alias; varian aman nullable `useMultiBackendContextSafe` / `useMultiBackendConnectionStateSafe` serta konteks mentah `MultiBackendContext` / `MultiBackendConnectionContext` juga diekspor) |
| `useMultiBackendConnectionState()` | Status koneksi semua backend |

(`@omnitron-dev/netron-react/hooks` juga mengekspor alias hook konteks default `useQueryDefault`, `useQueriesDefault`, `useInfiniteQueryDefault`, `useMutationDefault`, `useSubscriptionDefault`, dan `useServiceDefault`.)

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

Gunakan `RequireAllBackends` atau `RequireAnyBackend` untuk memeriksa setiap backend di dalam provider. Untuk subset bernama tertentu, teruskan `backends` dan `requireAll` ke `MultiBackendConnectionAware`. Child-nya akan dirender setelah kondisi yang dipilih terpenuhi ketika Anda menyediakan fallback untuk kondisi terputus.

## Autentikasi per-backend {#per-backend-auth}

Properti `auth` milik backend menerima `AuthenticationClient` yang sudah Anda bangun, atau `AuthOptions` agar klien dapat membangunnya:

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

Menghilangkan `auth` adalah cara agar suatu backend tidak terautentikasi; tidak ada opsi `auth: false`.

Bagikan satu `AuthenticationClient` antar-backend hanya jika semuanya menerima kredensial yang sama. Tetapkan klien terpisah untuk identitas yang terpisah. Contoh ini menyimpan token di memori. Gunakan adapter `LocalTokenStorage` secara eksplisit jika aplikasi memerlukan persistensi browser.

## Pemeriksaan kesehatan {#health-checks}

`BackendPool` — lapisan di bawah klien — dapat melakukan polling ke backend-backend-nya: `enableHealthChecks` (nonaktif secara default) dan `healthCheckInterval` (30 detik). Manfaat yang diberikan adalah **observabilitas, bukan pengalihan**.

Tidak ada bagian di dalam pustaka yang membaca flag hasilnya: `invoke(backend, service, method)` mengambil nama backend dari pemanggil, sehingga tidak ada keputusan perutean yang dapat diubah oleh hasil pemeriksaan kesehatan. Satu-satunya konsumennya adalah metode publik `getHealthyBackends()` / `getUnhealthyBackends()` — berguna untuk indikator status, sekaligus tempat untuk membangun failover sendiri.

Jadi tidak ada peta `failover`, tidak ada kebijakan `onUnhealthy`, dan tidak ada antrean permintaan. Pemanggilan ke backend yang sedang mati akan gagal seperti pemanggilan lainnya.

:::note{title="Opsi yang sama berarti hal lain di server"}
Multi-backend milik `@omnitron-dev/titan` memang merutekan berdasarkan kesehatan — ia melewati backend yang ditandai tidak sehat dan memiliki circuit breaker. Satu nama opsi, dua paket dalam monorepo yang sama, dan versi browser adalah tempat di mana opsi ini tidak memutuskan apa pun.
:::

## Cache bersama {#shared-cache}

Mesin kueri milik provider memiliki satu `QueryCache` yang dibagikan ke seluruh backend, dibatasi oleh `cacheOptions` (`MultiBackendQueryEngineConfig`, yang memperluas `QueryLimits` dengan `maxConcurrent` default `16` dan `maxQueued` default `256`). Key cache membedakan setiap entri — masukkan nama backend ke dalam key (misalnya `['auth', 'users', 'getUser', 'u_42']`) ketika nama layanan yang sama ada di lebih dari satu backend.

`MultiBackendProvider` berlangganan ke `client.onQueryScopeChange` (memantau instans `AuthenticationClient` yang dikonfigurasi dan perubahan konfigurasi backend) serta menerima prop `cacheScope?: string | number` eksplisit untuk batasan tingkat aplikasi (seperti tenant, organisasi, atau revisi izin — jangan pernah meneruskan token). Ketika cakupan autentikasi atau `cacheScope` berubah, provider membangun `MultiBackendQueryEngine` baru tanpa memutus atau membuka kembali koneksi transport (`pendingConnections` dan kepemilikan transport tetap terikat ketat pada `client`).

Invalidasi lintas-backend — klien yang dijembatani melakukan invalidasi di seluruh cache bersama:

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

## Backend pool (tanpa React) {#backend-pool-no-react}

Untuk JavaScript murni / web worker / SSR:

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

Untuk menjangkau backend berdasarkan nama alih-alih perutean, `client.backend('media')` mengembalikan `BackendClient`-nya. Mengimpor `createMultiBackendClient` / `MultiBackendClient` dari `@omnitron-dev/netron-browser/client/multi-backend` (atau `BackendClient` dari `@omnitron-dev/netron-browser/client/backend`) menunda pemuatan transport sehingga hanya modul klien HTTP atau WebSocket yang dikonfigurasi yang diimpor secara dinamis saat `connect()` / `invoke()` pertama kali dipanggil, berbagi inisialisasi konkuren, dan menghentikan impor yang tertunda (`DOMException('Backend disconnected', 'AbortError')`) jika `disconnect()` atau `destroy()` berjalan lebih dulu. Identitas konstruktor tetap terjaga di seluruh root, `/client`, `/client/backend`, dan `/client/multi-backend`. `BackendPool` — lapisan di bawahnya — hanyalah registri saja: `get(name)`, `connect(name)`, `connectAll()`, tanpa perutean sendiri.

`MultiBackendProvider` menerima klien yang sama ini — peruteannya berada di dalam klien, sedangkan provider menambahkan perekat langganan React. Pemisahan inilah yang membuat klien di atas bekerja tanpa perubahan di dalam worker maupun SSR pass.

## Pola perutean {#routing-patterns}

Bukan glob. Pola string dicocokkan berdasarkan **prefiks** (atau persis sama); apa pun yang lebih ekspresif menggunakan `RegExp`. Pola dicoba sesuai urutan array dan kecocokan pertama yang menang — panjang pola tidak berpengaruh.

| Pola | Cocok dengan | Tidak cocok dengan |
| ---- | ------------ | ------------------ |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | nama tersebut persis, dan apa pun yang dimulai dengannya | — |

`'users.*'`, `'*.public'`, dan `'**'` di sini adalah string biasa: `*` tidak memiliki arti khusus, jadi `'users.*'` hanya cocok dengan layanan yang secara harfiah bernama `users.*…`. Untuk "semuanya yang lain", atur `defaultBackend` — itulah fallback-nya, dan akan berlaku setiap kali tidak ada pemetaan eksplisit maupun pola yang cocok.

Urutan resolusi: `routing.services` (persis, langsung menang) → `routing.patterns` (sesuai urutan) → `defaultBackend`.

Tidak ada bentuk fungsi: `routing` menerima `services` dan `patterns`, dan pola `RegExp` adalah jalan keluar untuk hal apa pun yang tidak dapat diekspresikan oleh prefiks.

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

`@omnitron-dev/prism/netron` mengekspor ulang `MultiBackendProvider` secara langsung dari `@omnitron-dev/netron-react` (bersama dengan `createMultiBackendClient`, `useNetronSensitiveQuery`, `SensitiveQueryOptions`, `QueryCapacityError`, `QueryLimits`, dan hook Netron) sebagai satu permukaan impor di samping komponen UI dan penjaga autentikasi Prism:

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

Ekspor ini adalah *pass-through* dengan perilaku identik terhadap `MultiBackendProvider` milik `@omnitron-dev/netron-react` — pasang `<PrismProvider>` secara terpisah untuk tema dan pengaturan Prism.

## Praktik terbaik {#best-practices}

- **Satu `MultiBackendProvider` per aplikasi**, dipasang di root.
- **Konfigurasi perutean adalah kontraknya.** Komponen tidak seharusnya tahu backend mana yang mereka hubungi.
- **Sesuaikan batas backend dengan urusan logis.** Jangan membagi secara sembarangan; pisahkan hanya ketika penskalaan / kepemilikan / siklus hidup benar-benar berbeda.
- **Gunakan `AuthenticationClient` bersama** di seluruh backend dalam arsitektur *fan-out*.
- **`RequireBackendConnection`** untuk rute yang membutuhkan backend tertentu dalam keadaan aktif — UX *fail-fast* lebih baik daripada status pemuatan yang membingungkan.
- **Tangani kondisi backend mati di tempat Anda bisa bertindak.** Klien tidak merutekan ulang menjauh dari backend yang tidak sehat, sehingga komponen yang harus tetap berjalan saat salah satu backend mati memerlukan fallback sendiri.

## Anti-pola {#anti-patterns}

- **`MultiBackendProvider` per rute.** Kehilangan pembagian koneksi dan cache; terhubung ulang pada setiap perubahan rute.
- **`AuthenticationClient` per-backend** dalam arsitektur *fan-out*. Banyak instans, token tidak cocok, dan keluar (sign-out) tidak menyebar.
- **Pola penangkap semua (catch-all).** Tidak ada glob untuk menulisnya, dan `defaultBackend` sudah berfungsi sebagai fallback.
- **Menulis nama backend secara statis (hard-code) di dalam komponen.** Gunakan `useService` (yang dirutekan) agar komponen tetap agnostik terhadap transport.

## Lihat juga {#see-also}

- [netron-react](./react.md) — padanan untuk satu backend
- [Manajer autentikasi](./auth.md) — autentikasi bersama di seluruh backend
- [Caching](./caching.md) — cache bersama di seluruh backend
- [Transport](./transports.md) — transport per backend
