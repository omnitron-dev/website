---
sidebar_position: 8
id: "id/frontend/netron/multi-backend"
slug: "/id/docs/frontend/netron/multi-backend"
title: "Banyak Backend"
description: "Satu frontend, banyak server Netron — perutean, hook, komponen."
locale: "id"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "bac53ce269ea8dc1"
---

# Banyak Backend {#multi-backend}

Saat aplikasi berkomunikasi dengan beberapa backend Netron — yang umum terjadi pada arsitektur *fan-out* — buat satu klien untuk semuanya lalu berikan ke `MultiBackendProvider`.

Dua hal berikut berasal dari bentuk klien tersebut dan penting untuk diketahui sebelum melihat contoh-contohnya. Backend berada di balik **satu `baseUrl`, dipisahkan oleh path** — misalnya sebuah gateway dengan `/auth`, `/media`, `/streams` di bawahnya, bukan satu klien per hostname. Selain itu, provider tidak membuat klien: ia menerima klien yang sudah Anda buat, itulah sebabnya klien yang sama dapat digunakan di luar React (di *worker*, proses SSR, maupun pengujian) tanpa konfigurasi kedua.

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

Pola string mencocokkan berdasarkan **awalan (prefix)**, bukan sebagai *glob* — lihat [Pola perutean](#routing-patterns). Panggilan yang tidak cocok dengan pola apa pun akan diarahkan ke `defaultBackend`; panggilan tersebut tidak melempar galat.

## Backend bawaan {#default-backend}

`defaultBackend` adalah tujuan untuk semua hal yang tidak memiliki rute, dan dalam praktiknya wajib ditentukan — tanpanya, backend pertama dalam konfigurasi yang akan digunakan, yang membuat perilaku *fallback* bergantung pada urutan kunci.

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

Apa pun yang tidak cocok akan dirutekan ke `defaultBackend`. Ini berguna ketika sebagian besar layanan berada di satu backend dan beberapa layanan lainnya dipisahkan.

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

`useBackendService(backend, service)` secara eksplisit menargetkan sebuah backend; pencocokan pola oleh router dilewati. Saat `autoConnect: true` diteruskan ke `useBackend` atau `useBackendService`, koneksi otomatis berhenti jika backend tersebut sudah mencatat galat penolakan koneksi (`backendState?.error`), sehingga mencegah loop koneksi ulang tanpa henti; panggil `connect()` secara eksplisit untuk mencoba kembali setelah penolakan.

## `useService` dengan perutean {#routed-useservice}

Saat Anda menggunakan bentuk yang dirutekan, router menentukan backend dari nama layanan:

```tsx
import { useService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const users = useService<UserService>('users');
  const { data } = users.getUser.useQuery([userId]);
}
```

Bentuk berbasis router lebih disarankan — komponen tidak perlu mengetahui di backend mana suatu layanan berada; konfigurasi perutean adalah kontraknya.

## Hook per backend {#per-backend-hooks}

| Hook | Tujuan |
| ---- | ------ |
| `useBackend(name)` | Mengambil klien backend bertipe berdasarkan nama |
| `useBackendConnectionState(name)` | Status koneksi per backend |
| `useBackendService(backend, service)` | Layanan bertipe dari backend tertentu |
| `useBackendQuery(backend, query)` | Query ke backend tertentu |
| `useBackendMutation(backend, mutation)` | Mutasi ke backend tertentu |
| `useAllBackendsConnected()` | `true` jika dan hanya jika semua backend terhubung |
| `useAnyBackendConnected()` | `true` jika dan hanya jika setidaknya satu backend terhubung |
| `useMultiBackendContext()` / `useMultiBackend()` | Nilai konteks penuh (tingkat lanjut; `useMultiBackend` adalah alias; varian aman nullable `useMultiBackendContextSafe` / `useMultiBackendConnectionStateSafe` serta konteks mentah `MultiBackendContext` / `MultiBackendConnectionContext` juga diekspor) |
| `useMultiBackendConnectionState()` | Status koneksi seluruh backend |

(`@omnitron-dev/netron-react/hooks` juga mengekspor alias hook konteks bawaan `useQueryDefault`, `useQueriesDefault`, `useInfiniteQueryDefault`, `useMutationDefault`, `useSubscriptionDefault`, dan `useServiceDefault`.)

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

Gunakan `RequireAllBackends` atau `RequireAnyBackend` untuk memeriksa setiap backend di dalam provider. Untuk subset backend bernama tertentu, teruskan `backends` dan `requireAll` ke `MultiBackendConnectionAware`. Children-nya akan dirender setelah kondisi yang dipilih terpenuhi saat Anda menyediakan fallback untuk kondisi terputus.

## Autentikasi per backend {#per-backend-auth}

Properti `auth` pada suatu backend menerima instance `AuthenticationClient` yang sudah Anda buat, atau `AuthOptions` agar klien membuatnya secara otomatis:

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

Menghilangkan `auth` adalah cara agar suatu backend berjalan tanpa autentikasi; tidak ada opsi `auth: false`.

Bagikan satu `AuthenticationClient` antar-backend hanya jika semuanya menerima kredensial yang sama. Tetapkan klien terpisah untuk identitas yang berbeda. Contoh di atas menyimpan token di memori. Gunakan adapter `LocalTokenStorage` secara eksplisit apabila aplikasi membutuhkan persistensi di browser.

## Pemeriksaan kesehatan {#health-checks}

`BackendPool` — lapisan di bawah klien — dapat melakukan *polling* terhadap backend-nya: `enableHealthChecks` (nonaktif secara bawaan) dan `healthCheckInterval` (30 detik). Manfaat yang diberikan adalah **observabilitas, bukan pengalihan otomatis**.

Tidak ada komponen di dalam pustaka ini yang membaca flag hasilnya: `invoke(backend, service, method)` mengambil nama backend dari pemanggil, sehingga tidak ada keputusan perutean yang diubah oleh hasil pemeriksaan kesehatan. Satu-satunya penggunanya adalah metode publik `getHealthyBackends()` / `getUnhealthyBackends()` — berguna untuk indikator status, dan sebagai titik awal jika Anda ingin membangun *failover* sendiri.

Oleh karena itu, tidak ada peta `failover`, tidak ada kebijakan `onUnhealthy`, dan tidak ada antrean permintaan. Panggilan ke backend yang sedang mati akan gagal seperti panggilan lainnya.

### Menguras (*draining*) backend bernama {#draining-a-named-backend}

Untuk menjeda RPC baru ke backend tertentu selama pemeliharaan atau penonaktifan sambil tetap mengizinkan panggilan yang sedang berjalan selesai, mulai backend dengan `draining: true` atau panggil `client.setBackendDraining('core', true)` lalu periksa `client.getBackendStatus('core')` (`BackendAdmission`: `{ draining, inFlight }`):

- Panggilan baru (termasuk melalui proxy layanan yang sudah diperoleh sebelumnya) langsung ditolak dengan `TitanError` (`ErrorCode.SERVICE_UNAVAILABLE`, `details: { draining: true }`), percobaan ulang autentikasi/jaringan HTTP dihentikan, dan backend dikecualikan dari `getHealthyBackends()` serta `ServiceRouter.isBackendAvailable()`.
- Layanan bernama **tidak pernah** dialihkan ke backend lain.
- `removeBackend` dan `updateBackend` memensiunkan entri pool sebelumnya secara langsung sebelum menunggu `destroy()`, sehingga proxy yang masih dipegang tidak dapat dibuka kembali pada backend pengganti dengan nama yang sama (`updateBackend` mempertahankan status `draining` kecuali jika `config.draining` diberikan).

### Langganan WebSocket di bawah `MultiBackendProvider` {#multi-backend-subscriptions}

Saat menggunakan [`useSubscription`](./react.md#usesubscription--live-data) di dalam `MultiBackendProvider`, teruskan `backend: '<ws-backend-name>'` yang mengarah ke backend dengan dukungan WebSocket (wajib di bawah `MultiBackendProvider`, dilarang di bawah `NetronProvider` backend tunggal). Jika backend tersebut diinisialisasi secara *lazy*, langganan akan terpasang otomatis pada `connect` pertamanya.

:::note{title="Opsi yang sama memiliki arti berbeda di server"}
Multi-backend pada `@omnitron-dev/titan` memang melakukan perutean berdasarkan kesehatan — ia melewati backend yang ditandai tidak sehat dan memiliki *circuit breaker*. Satu nama opsi, dua paket dalam monorepo yang sama, dan versi browser tidak mengambil keputusan apa pun dari opsi ini.
:::

## Cache bersama {#shared-cache}

Mesin query milik provider memiliki satu `QueryCache` yang dibagikan ke seluruh backend, dibatasi oleh `cacheOptions` (`MultiBackendQueryEngineConfig`, memperluas `QueryLimits` dengan `maxConcurrent` bawaan `16` dan `maxQueued` bawaan `256`). Kunci cache membedakan setiap entri — sertakan nama backend ke dalam kunci (misalnya `['auth', 'users', 'getUser', 'u_42']`) saat nama layanan yang sama berada di lebih dari satu backend.

`MultiBackendProvider` berlangganan ke `client.onQueryScopeChange` (memantau instance `AuthenticationClient` yang terkonfigurasi serta perubahan konfigurasi backend) dan juga menerima prop eksplisit `cacheScope?: string | number` untuk batas tingkat aplikasi (seperti tenant, organisasi, atau revisi izin — jangan pernah meneruskan token). Ketika cakupan autentikasi maupun `cacheScope` berubah, provider membangun `MultiBackendQueryEngine` baru tanpa memutus atau membuka kembali koneksi transport (`pendingConnections` dan kepemilikan transport tetap terikat secara ketat ke `client`).

Invalidasi lintas backend — klien yang dijembatani menginvalidasi melalui cache bersama:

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

Untuk JavaScript murni / *web worker* / SSR:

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

Untuk menjangkau backend berdasarkan nama alih-alih perutean, `client.backend('media')` mengembalikan `BackendClient`-nya. Mengimpor `createMultiBackendClient` / `MultiBackendClient` dari `@omnitron-dev/netron-browser/client/multi-backend` (atau `BackendClient` dari `@omnitron-dev/netron-browser/client/backend`) menunda pemuatan transport sehingga hanya modul klien HTTP atau WebSocket yang terkonfigurasi yang diimpor secara dinamis pada `connect()` / `invoke()` pertama, berbagi inisialisasi konkuren, dan menghentikan impor yang tertunda (`DOMException('Backend disconnected', 'AbortError')`) jika `disconnect()` atau `destroy()` dijalankan lebih dulu. Identitas konstruktor tetap terjaga di seluruh impor root, `/client`, `/client/backend`, dan `/client/multi-backend`. `BackendPool` — lapisan di bawahnya — hanyalah registri: `get(name)`, `connect(name)`, `connectAll()`, tanpa perutean sendiri.

`MultiBackendProvider` menerima klien yang sama ini — logika perutean berada di dalam klien, sedangkan provider menambahkan perekat langganan React. Pemisahan tersebut membuat klien di atas dapat berjalan tanpa perubahan di dalam *worker* maupun proses SSR.

## Pola perutean {#routing-patterns}

Bukan *glob*. Pola string mencocokkan berdasarkan **awalan (prefix)** (atau kecocokan persis); untuk kebutuhan yang lebih ekspresif, gunakan `RegExp`. Pola dicoba sesuai urutan array dan kecocokan pertama yang menang — panjang pola tidak berpengaruh.

| Pola | Cocok dengan | Tidak cocok dengan |
| ---- | ------------ | ------------------ |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | nama tersebut persis, dan apa pun yang diawali olehnya | — |

`'users.*'`, `'*.public'`, dan `'**'` adalah string biasa di sini: `*` tidak memiliki makna khusus, sehingga `'users.*'` hanya cocok dengan layanan yang secara harfiah bernama `users.*…`. Untuk "semua hal lainnya", atur `defaultBackend` — itulah *fallback*-nya, dan berlaku setiap kali tidak ada pemetaan eksplisit maupun pola yang cocok.

Urutan resolusi: `routing.services` (persis, langsung menang) → `routing.patterns` (berurutan) → `defaultBackend`.

Tidak ada bentuk fungsi: `routing` menerima `services` dan `patterns`, dan pola `RegExp` menjadi jalan keluar untuk apa pun yang tidak dapat diekspresikan dengan awalan.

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

`@omnitron-dev/prism/netron` mengekspor ulang `MultiBackendProvider` secara langsung dari `@omnitron-dev/netron-react` (bersama dengan `createMultiBackendClient`, `useNetronSensitiveQuery`, `SensitiveQueryOptions`, `QueryCapacityError`, `QueryLimits`, serta hook Netron lainnya) sebagai satu permukaan impor tunggal di samping komponen UI dan penjaga autentikasi Prism:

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

Ekspor ulang ini bersifat *pass-through* dengan perilaku yang identik dengan `MultiBackendProvider` milik `@omnitron-dev/netron-react` — pasang `<PrismProvider>` secara terpisah untuk tema dan pengaturan Prism.

## Praktik terbaik {#best-practices}

- **Satu `MultiBackendProvider` per aplikasi**, dipasang di root.
- **Konfigurasi perutean adalah kontraknya.** Komponen tidak perlu tahu backend mana yang mereka tuju.
- **Sesuaikan batas backend dengan concern logis.** Jangan memecah secara sembarangan; pisahkan hanya ketika skala, kepemilikan, atau siklus hidupnya benar-benar berbeda.
- **Gunakan `AuthenticationClient` bersama** antar-backend dalam arsitektur *fan-out*.
- **`RequireBackendConnection`** untuk rute yang memerlukan backend tertentu aktif — UX *fail-fast* lebih baik daripada status pemuatan yang membingungkan.
- **Tangani kondisi backend mati di tempat Anda dapat menindaklanjutinya.** Klien tidak mengalihkan rute dari backend yang tidak sehat, sehingga komponen yang harus tetap bertahan saat satu backend mati perlu memiliki *fallback* sendiri.

## Anti-pola {#anti-patterns}

- **`MultiBackendProvider` per rute.** Menghilangkan berbagi koneksi dan cache; terhubung ulang di setiap perpindahan rute.
- **`AuthenticationClient` per backend** dalam arsitektur *fan-out*. Menghasilkan banyak instance, token tidak sinkron, dan *sign-out* tidak merambat.
- **Pola *catch-all*.** Tidak ada sintaks *glob* untuk menuliskannya, dan `defaultBackend` sudah berfungsi sebagai *fallback*.
- **Menulis nama backend secara statis (*hard-coding*) di dalam komponen.** Gunakan `useService` (terute) agar komponen tetap agnostik terhadap transport.

## Lihat juga {#see-also}

- [netron-react](./react.md) — padanan untuk backend tunggal
- [Manajer autentikasi](./auth.md) — autentikasi bersama lintas backend
- [Caching](./caching.md) — cache bersama lintas backend
- [Transport](./transports.md) — transport per backend
