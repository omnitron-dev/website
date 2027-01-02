---
sidebar_position: 8
id: "id/frontend/netron/multi-backend"
slug: "/id/docs/frontend/netron/multi-backend"
title: "Banyak Backend"
description: "Satu frontend, banyak server Netron — perutean, hook, komponen."
locale: "id"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "c4bcf2ed3f196b59"
---

# Banyak Backend {#multi-backend}

Ketika aplikasi berkomunikasi dengan beberapa backend Netron — yang umum pada
arsitektur fan-out — buat satu klien untuk semuanya dan berikan
ke `MultiBackendProvider`.

Ada dua hal yang mengikuti bentuk klien tersebut dan perlu diketahui
sebelum melihat contoh-contohnya. Semua backend berada di balik **satu
`baseUrl`, dipisahkan berdasarkan path** — sebuah gateway dengan `/auth`,
`/media`, `/streams` di bawahnya, bukan satu klien per nama host. Selain itu,
provider tidak membangun klien: ia menerima klien yang Anda bangun, sehingga
klien yang sama dapat digunakan di luar React (worker,
proses SSR, atau pengujian) tanpa konfigurasi kedua.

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

Pola string dicocokkan berdasarkan **awalan (prefix)**, bukan sebagai glob — lihat
[Pola perutean](#routing-patterns). Panggilan yang tidak cocok dengan apa pun
akan dikirim ke `defaultBackend`; panggilan tersebut tidak melempar error.

## Backend default {#default-backend}

`defaultBackend` adalah tujuan untuk apa pun yang tidak memiliki rute, dan dalam
praktiknya wajib diisi — tanpanya, backend pertama dalam konfigurasi
yang akan digunakan, yang membuat fallback bergantung pada urutan kunci.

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

Apa pun yang tidak cocok akan dirutekan ke `defaultBackend`. Berguna ketika
sebagian besar layanan berada di satu backend dan beberapa lainnya dipisahkan.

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

`useBackendService(backend, service)` secara eksplisit menargetkan suatu
backend; pencocokan pola router dilewati. Ketika `autoConnect: true`
diteruskan ke `useBackend` atau `useBackendService`, koneksi otomatis berhenti jika
backend tersebut sudah mencatat error penolakan koneksi (`backendState?.error`),
mencegah loop penyambungan ulang tanpa henti; panggil `connect()` secara eksplisit untuk mencoba lagi setelah
penolakan.

## `useService` yang dirutekan {#routed-useservice}

`useService` ditujukan untuk konteks `<NetronProvider>` backend tunggal — memanggilnya
di dalam `<MultiBackendProvider>` akan gagal karena `MultiBackendQueryEngine` tidak
mengekspos `invoke()`. Di dalam `<MultiBackendProvider>`, gunakan
`useBackendService(backend, service)` (atau `useBackendQuery` /
`useBackendMutation`) saat menargetkan backend tertentu, atau dapatkan
proxy layanan yang diselesaikan router dari `useMultiBackend().client.service<T>(name)`
dan teruskan panggilannya ke `useQuery` / `useMutation`:

```tsx
import { useMultiBackend, useQuery } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const { client } = useMultiBackend();
  const users = client.service<UserService>('users');
  const { data } = useQuery({
    queryKey: ['users', 'getUser', userId],
    queryFn: () => users.getUser(userId),
  });
}
```

Perutean melalui `client.service<T>()` menjaga komponen tetap terpisah dari nama
backend — konfigurasi perutean tetap menjadi kontraknya.

## Hook per-backend {#per-backend-hooks}

| Hook | Tujuan |
| ---- | ------ |
| `useBackend(name)` | Mengambil klien backend bertipe berdasarkan nama |
| `useBackendConnectionState(name)` | Status koneksi per-backend |
| `useBackendService(backend, service)` | Layanan bertipe dari backend tertentu |
| `useBackendQuery(backend, query)` | Query ke backend tertentu |
| `useBackendMutation(backend, mutation)` | Mutasi ke backend tertentu |
| `useAllBackendsConnected()` | Bernilai true jika dan hanya jika semua backend terhubung |
| `useAnyBackendConnected()` | Bernilai true jika dan hanya jika setidaknya satu backend terhubung |
| `useMultiBackendContext()` / `useMultiBackend()` | Nilai konteks lengkap (tingkat lanjut; `useMultiBackend` adalah alias; varian nullable yang aman `useMultiBackendContextSafe` / `useMultiBackendConnectionStateSafe` serta konteks mentah `MultiBackendContext` / `MultiBackendConnectionContext` juga diekspor) |
| `useMultiBackendConnectionState()` | Status koneksi semua backend |

(`@omnitron-dev/netron-react/hooks` juga mengekspor alias hook konteks default
`useQueryDefault`, `useQueriesDefault`, `useInfiniteQueryDefault`,
`useMutationDefault`, `useSubscriptionDefault`, dan `useServiceDefault`.)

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

Gunakan `RequireAllBackends` atau `RequireAnyBackend` untuk memeriksa setiap backend di dalam provider. Untuk subset bernama, teruskan `backends` dan `requireAll` ke `MultiBackendConnectionAware`. Elemen anaknya akan dirender setelah kondisi yang dipilih terpenuhi ketika Anda menyediakan fallback saat terputus.

## Autentikasi per-backend {#per-backend-auth}

`auth` milik backend menerima `AuthenticationClient` yang sudah Anda
bangun, atau `AuthOptions` agar klien dapat membangunnya:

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

Menghilangkan `auth` adalah cara agar backend berjalan tanpa autentikasi; tidak
ada opsi `auth: false`.

Bagikan `AuthenticationClient` antar-backend hanya jika keduanya menerima kredensial yang sama. Tetapkan klien terpisah untuk identitas yang terpisah. Contoh di atas menyimpan token di memori. Gunakan adaptor `LocalTokenStorage` secara eksplisit saat aplikasi membutuhkan persistensi di browser.

## Pemeriksaan kesehatan {#health-checks}

`BackendPool` — lapisan di bawah klien — dapat melakukan polling terhadap
backend-nya: `enableHealthChecks` (nonaktif secara default) dan
`healthCheckInterval` (30 detik). Manfaat yang diberikannya adalah **observabilitas,
bukan pengalihan (switching)**.

Tidak ada bagian di dalam pustaka yang membaca flag hasilnya:
`invoke(backend, service, method)` mengambil nama backend dari
pemanggil, sehingga tidak ada keputusan perutean yang dapat diubah oleh hasil
pemeriksaan kesehatan. Satu-satunya konsumen adalah metode publik
`getHealthyBackends()` / `getUnhealthyBackends()` — berguna untuk
indikator status, dan sebagai tempat untuk membangun failover Anda sendiri.

Jadi tidak ada peta `failover`, tidak ada kebijakan `onUnhealthy`, dan tidak ada
antrean permintaan. Panggilan ke backend yang sedang mati akan gagal seperti panggilan
lainnya.

### Menguras (draining) backend bernama {#draining-a-named-backend}

Untuk menjeda RPC baru ke backend tertentu selama pemeliharaan atau penonaktifan sambil
membiarkan panggilan yang sedang berjalan selesai, mulai dengan `draining: true` atau panggil
`client.setBackendDraining('core', true)` dan periksa
`client.getBackendStatus('core')` (`BackendAdmission`: `{ draining, inFlight }`):

- Panggilan baru (termasuk melalui proxy layanan yang diperoleh sebelumnya) langsung
  ditolak dengan `TitanError` (`ErrorCode.SERVICE_UNAVAILABLE`,
  `details: { draining: true }`), percobaan ulang autentikasi/jaringan HTTP berhenti, dan
  backend dikecualikan dari `getHealthyBackends()` dan
  `ServiceRouter.isBackendAvailable()`.
- Layanan bernama **tidak pernah** dirutekan ulang ke backend lain.
- `BackendPool.removeBackend` dan `BackendPool.updateBackend` segera menonaktifkan entri pool sebelumnya
  sebelum menunggu `destroy()`, sehingga proxy yang masih dipegang tidak dapat dibuka kembali pada
  backend pengganti dengan nama yang sama (`updateBackend` mempertahankan `draining`
  kecuali `config.draining` diberikan).

### Langganan WebSocket di dalam `MultiBackendProvider` {#multi-backend-subscriptions}

Saat menggunakan [`useSubscription`](./react.md#usesubscription--live-data) di dalam
`MultiBackendProvider`, teruskan `backend: '<ws-backend-name>'` yang mengarah ke
backend dengan dukungan WebSocket (wajib di dalam `MultiBackendProvider`, dilarang
di dalam `NetronProvider` backend tunggal). Jika backend tersebut diinisialisasi secara lazy,
langganan akan terpasang secara otomatis pada `connect` pertamanya.

:::note{title="Opsi yang sama berarti hal lain di server"}
Multi-backend milik `@omnitron-dev/titan` memang melakukan perutean berdasarkan kesehatan — ia
melewati backend yang ditandai tidak sehat dan memiliki circuit breaker. Satu
nama opsi, dua paket dalam monorepo yang sama, dan versi browser
inilah yang tidak memutuskan apa pun.
:::

## Cache bersama {#shared-cache}

Query engine milik provider memiliki satu `QueryCache` yang digunakan bersama
di setiap backend, dibatasi oleh `cacheOptions`
(`MultiBackendQueryEngineConfig`, yang memperluas `QueryLimits` dengan default `maxConcurrent`
sebesar `16` dan default `maxQueued` sebesar `256`). Kunci cache membedakan entri —
sertakan nama backend ke dalam kunci (misalnya `['auth', 'users', 'getUser', 'u_42']`)
ketika nama layanan yang sama berada di lebih dari satu backend.

`MultiBackendProvider` berlangganan `client.onQueryScopeChange` (memantau
instans `AuthenticationClient` yang dikonfigurasi serta perubahan konfigurasi backend) dan juga
menerima prop eksplisit `cacheScope?: string | number` untuk batas tingkat
aplikasi (seperti tenant, organisasi, atau revisi izin — jangan pernah meneruskan
token). Ketika cakupan autentikasi atau `cacheScope` berubah, provider membangun
`MultiBackendQueryEngine` baru tanpa memutus atau membuka kembali koneksi
transport (`pendingConnections` dan kepemilikan transport tetap terikat secara ketat pada
`client`).

Invalidasi lintas-backend — klien yang dijembatani melakukan invalidasi melalui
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

Untuk menjangkau backend berdasarkan nama alih-alih perutean, `client.backend('media')`
mengembalikan `BackendClient`-nya. Mengimpor `createMultiBackendClient` /
`MultiBackendClient` dari `@omnitron-dev/netron-browser/client/multi-backend`
(atau `BackendClient` dari `@omnitron-dev/netron-browser/client/backend`) menunda
pemuatan transport sehingga hanya modul klien HTTP atau WebSocket yang dikonfigurasi yang
diimpor secara dinamis pada `connect()` / `invoke()` pertama, berbagi inisialisasi
konkuren dan menghentikan impor yang tertunda (`DOMException('Backend disconnected', 'AbortError')`)
jika `disconnect()` atau `destroy()` berjalan lebih dulu. Identitas konstruktor tetap dipertahankan
di seluruh root, `/client`, `/client/backend`, dan `/client/multi-backend`.
`BackendPool` — lapisan di bawahnya — hanyalah registri: `get(name)`,
`connect(name)`, `connectAll()`, tanpa perutean miliknya sendiri.

`MultiBackendProvider` menerima klien yang sama ini — perutean
berada di dalam klien, sedangkan provider menambahkan perekat langganan
React. Pemisahan inilah yang membuat klien di atas bekerja tanpa perubahan di dalam
worker atau proses SSR.

## Pola perutean {#routing-patterns}

Bukan glob. Pola string dicocokkan berdasarkan **awalan (prefix)** (atau secara persis);
apa pun yang lebih ekspresif menggunakan `RegExp`. Pola dicoba sesuai
urutan array dan kecocokan pertama yang menang — panjang pola tidak berpengaruh.

| Pola | Cocok | Tidak cocok |
| ---- | ----- | ----------- |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | nama tersebut secara persis, dan apa pun yang diawali dengannya | — |

`'users.*'`, `'*.public'`, dan `'**'` di sini adalah string biasa:
`*` tidak memiliki arti khusus, sehingga `'users.*'` hanya cocok dengan layanan
yang secara harfiah bernama `users.*…`. Untuk "semua hal lainnya", atur
`defaultBackend` — itulah fallback-nya, dan berlaku setiap kali
tidak ada pemetaan eksplisit maupun pola yang cocok.

Urutan resolusi: `routing.services` (persis, langsung menang) →
`routing.patterns` (berurutan) → `defaultBackend`.

Tidak ada bentuk fungsi: `routing` menerima `services` dan
`patterns`, dan pola `RegExp` menjadi jalur keluar untuk
apa pun yang tidak dapat diekspresikan oleh awalan.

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
`@omnitron-dev/netron-react` (bersama `createMultiBackendClient`,
`useNetronSensitiveQuery`, `SensitiveQueryOptions`, `QueryCapacityError`,
`QueryLimits`, dan hook Netron lainnya) sebagai satu permukaan impor tunggal di samping
komponen UI dan penjaga autentikasi Prism:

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

Ini adalah ekspor ulang langsung (pass-through) dengan perilaku yang identik dengan
`MultiBackendProvider` milik `@omnitron-dev/netron-react` — pasang `<PrismProvider>`
secara terpisah untuk tema dan pengaturan Prism.

## Praktik terbaik {#best-practices}

- **Satu `MultiBackendProvider` per aplikasi**, dipasang di root.
- **Konfigurasi perutean adalah kontraknya.** Komponen sebaiknya tidak perlu
  tahu backend mana yang dituju.
- **Sesuaikan batas backend dengan tanggung jawab logis.** Jangan memecah
  secara sembarangan; pisahkan ketika penskalaan / kepemilikan / siklus hidup
  benar-benar berbeda.
- **`AuthenticationClient` bersama** di seluruh backend pada arsitektur
  fan-out.
- **`RequireBackendConnection`** untuk rute yang membutuhkan backend tertentu
  aktif — UX fail-fast jauh lebih baik daripada status pemuatan yang membingungkan.
- **Tangani backend yang mati di tempat Anda dapat menindaklanjutinya.** Klien
  tidak merutekan ulang menjauh dari backend yang tidak sehat, sehingga
  komponen yang harus bertahan saat salah satunya mati membutuhkan fallback-nya
  sendiri.

## Anti-pola {#anti-patterns}

- **`MultiBackendProvider` per-rute.** Menghilangkan berbagi
  koneksi dan cache; menyambung ulang pada setiap perubahan rute.
- **`AuthenticationClient` per-backend** dalam arsitektur fan-out.
  Banyak instans, token tidak sinkron, proses keluar (sign-out) tidak
  menyebar.
- **Pola catch-all.** Tidak ada glob untuk membuatnya,
  dan `defaultBackend` sudah berfungsi sebagai fallback.
- **Memanggil `useService` di dalam `MultiBackendProvider` atau menulis nama backend secara hard-code di seluruh komponen.** `useService` hanya untuk `<NetronProvider>` backend tunggal; di dalam `<MultiBackendProvider>`, rutekan melalui `useMultiBackend().client.service<T>(name)` atau pusatkan nama backend dalam hook domain yang membungkus `useBackendService`.

## Lihat juga {#see-also}

- [netron-react](./react.md) — padanan single-backend
- [Manajer autentikasi](./auth.md) — autentikasi bersama lintas backend
- [Caching](./caching.md) — cache bersama lintas backend
- [Transport](./transports.md) — transport per backend
