---
sidebar_position: 3
id: "id/frontend/netron/browser"
slug: "/id/docs/frontend/netron/browser"
title: "Klien Browser netron-browser"
description: "Klien RPC Netron yang dioptimalkan untuk browser — HTTP / WebSocket / multi-backend."
locale: "id"
canonicalId: "frontend/netron/browser"
canonicalSha256: "532689123ac67d99"
---

# netron-browser {#netron-browser}

`@omnitron-dev/netron-browser` adalah **klien RPC browser yang agnostik terhadap framework** untuk layanan Titan. Dilengkapi transport ganda (HTTP + WebSocket), proksi layanan yang aman secara tipe (*type-safe*), pipeline middleware (auth / logging / timing / error-transform / CSRF), antarmuka HTTP fluent opsional untuk caching / percobaan ulang / pemutus sirkuit, `AuthenticationClient` dengan sinkronisasi lintas tab, serta pool multi-backend saat Anda berkomunikasi dengan lebih dari satu server Netron.

> **Bekerja dengan frontend apa pun.** Vanilla JS, Vue, Svelte, Solid,
> Angular, Lit, React, Web Workers, renderer Electron —
> di mana saja Anda dapat melakukan `import` modul ES. Tidak terikat pada React.
> Untuk integrasi hooks / provider / cache khusus React, lihat
> [netron-react](./react.md) — lapisan **opsional** di atas
> paket ini.
>
> **Sisi server** berada di dalam Titan pada
> `@omnitron-dev/titan/netron` (dengan keempat transport). Pasangkan
> klien ini dengan server tersebut.

Diverifikasi terhadap `packages/netron-browser/src/`.

```bash
pnpm add @omnitron-dev/netron-browser
```

## Arsitektur {#architecture}

```mermaid
flowchart TB
  subgraph App["Your app"]
    Code["Code calls client.service(...)"]
  end

  subgraph Client["NetronClient"]
    Proxy[Service proxy]
    MW[Middleware pipeline<br/>auth / logging / timing / CSRF]
    Auth[AuthenticationClient]
    Transport{Transport selector}
  end

  subgraph Transports
    HTTP[HttpClient<br/>fetch + retry option]
    WS[WebSocketClient<br/>persistent + reconnect]
  end

  Code --> Proxy
  Proxy --> MW
  MW --> Auth
  Auth --> Transport
  Transport -- 'http' --> HTTP
  Transport -- 'websocket' --> WS

  HTTP --> Server[(Netron server<br/>HTTP transport)]
  WS --> Server2[(Netron server<br/>WS transport)]
```

> Caching, percobaan ulang yang lebih kaya, dan pemutus sirkuit **tidak** berada di dalam
> pipeline pemanggilan — fitur-fitur tersebut ada di [antarmuka HTTP
> fluent](#fluent-http-interface--caching-retry-circuit-breaking) opsional
> yang diakses melalui `peer.queryFluentInterface(...)`.

## Mulai cepat {#quick-start}

```typescript
import { createClient, WebSocketClient } from '@omnitron-dev/netron-browser';

const client = createClient({
  url:       'http://localhost:3000',
  transport: 'http',
});

await client.connect();

// 1. Direct invocation
const result = await client.invoke('calculator', 'add', [2, 3]);

// 2. Type-safe proxy
interface Calculator {
  add(a: number, b: number): Promise<number>;
}

const calc = client.service<Calculator>('calculator');
const sum  = await calc.add(2, 3);

// 3. Same call over WebSocket
const ws = new WebSocketClient({ url: 'wss://api.example.com/rpc', enableServiceDiscovery: true });
await ws.connect();
try {
  const liveSum = await ws.invoke('calculator@1.0.0', 'add', [2, 3]);
  console.log(liveSum);
} finally {
  await ws.disconnect();
}
```

## Opsi klien {#client-options}

```typescript
interface NetronClientOptions {
  url:        string;
  transport?: 'http' | 'websocket';      // default 'http'
  timeout?:   number;                     // ms
  headers?:   Record<string, string>;
  http?: {
    redirect?:   RequestRedirect;
    retry?:      boolean;
    maxRetries?: number;
  };
  websocket?: {
    protocols?:            string | string[];
    reconnect?:            boolean;
    reconnectInterval?:    number;
    maxReconnectAttempts?: number;
  };
}
```

## Transport {#transports}

`createClient` memilih HTTP secara default. Pilih `'websocket'` untuk listener
Netron biner. Berikan URL dasar absolut dalam kedua kasus tersebut.

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

Klien HTTP langsung melakukan percobaan ulang pada kegagalan jaringan hanya ketika klien mengaktifkan
percobaan ulang dan panggilan tersebut mendeklarasikan `idempotent: true`. Pembatalan dan habisnya tenggat waktu
mengakhiri pemanggilan. Ketika server merespons dengan HTTP `429` atau `503`, `HttpClient` menerima
penolakan gateway tanpa korelasi (`{ success: false, error: { code, message, details? } }`
tanpa `id`/`data`/`result`), mem-parsing header `Retry-After` berupa angka atau tanggal RFC-UTC,
dan melampirkan `retryAfterMs?: number` ke `HttpRefusalError` yang dilemparkan
(tidak disetel jika `Retry-After` tidak ada atau formatnya salah); amplop RPC campuran
(misalnya `error: true` datar milik Titan yang digabungkan dengan `id`, `success`, `data` atau
`result`) ditolak dengan `InvalidResponseError`. Baik `HttpClient` maupun `WebSocketClient` menangkap revisi sesi `AuthenticationClient` saat ini
sebelum `PRE_REQUEST` dan membatalkan dengan `DOMException('Session changed', 'AbortError')`
jika sesi berubah sebelum transmisi. Penyambungan ulang WebSocket membuka koneksi baru;
panggilan yang masih tertunda pada soket yang tertutup akan ditolak (*reject*).

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

Lihat [Transport](./transports.md) untuk format wire, jabat tangan (*handshake*), event penyambungan ulang,
dan kebijakan percobaan ulang. Untuk caching dan deduplikasi per pembacaan, lihat
[antarmuka HTTP fluent](#fluent-http-interface--caching-retry-circuit-breaking).

## Proksi layanan — RPC bertipe {#service-proxies--typed-rpc}

```typescript
interface UserService {
  findById(id: string):      Promise<User>;
  list(filter: UserFilter):  Promise<User[]>;
  create(input: CreateUser): Promise<User>;
}

const users = client.service<UserService>('users');

await users.findById('u_42');           // Promise<User>
await users.create({ email: '...' });   // Promise<User>
```

Proksi ini adalah sebuah `Proxy` yang menyelesaikan setiap akses properti menjadi pemanggilan
RPC `invoke(...)` yang mengembalikan `Promise` terhadap layanan yang disebutkan
(proksi ini tidak mengembalikan `AsyncIterable` — untuk langganan yang didorong server melalui
WebSocket, gunakan `WebSocketClient.runTask(CORE_TASK_SUBSCRIBE, ...)`,
`WebSocketPeer`, atau `useSubscription` dari `@omnitron-dev/netron-react`). Tidak diperlukan
pembuatan kode (*code generation*) — `.d.ts` bersama Anda sudah cukup.

Untuk menghindari pengulangan nama layanan string dan generik di server dan klien,
teruskan `ServiceDescriptor.of<T>(name, version?)` bersama dari
`@omnitron-dev/netron-protocol` langsung ke `client.service(desc)` atau
`client.invoke(desc, method, args)`:

```typescript
import { ServiceDescriptor } from '@omnitron-dev/netron-protocol';
import { createClient } from '@omnitron-dev/netron-browser';

interface Catalog {
  read(id: string): Promise<string>;
}

const CatalogDesc = ServiceDescriptor.of<Catalog>('Catalog', '1.0.0');

export async function readCatalogItem(url: string, id: string) {
  const client = createClient({ url, transport: 'http' });
  await client.connect();
  return client.service(CatalogDesc).read(id);
}
```

### Deskriptor layanan {#service-descriptor}

```typescript
const desc = await client.getServiceDescriptor('users');
// desc.name, desc.version, desc.methods
```

Berguna untuk membangun UI generik yang memeriksa layanan saat
runtime.

## Pipeline middleware {#middleware-pipeline}

Middleware berjalan di sekitar setiap pemanggilan. Tiga tahap:

```mermaid
flowchart LR
  In[Invoke] --> Pre[pre-request stage]
  Pre --> Send[send to transport]
  Send --> Post[post-response stage]
  Post --> Out[Return value]
  Send -. throws .-> Err[error stage]
  Err --> Out
```

Setiap middleware memiliki `priority` — nilai lebih rendah berjalan lebih dulu di dalam
tahapnya.

### Middleware bawaan {#built-in-middleware}

Semua middleware bawaan adalah **fungsi pabrik** (`create*`):

| Middleware | Tahap | Tujuan |
| ---------- | ----- | ------ |
| `createAuthMiddleware` | pre | Melampirkan `Authorization: Bearer ...` dari penyedia token |
| `createLoggingMiddleware` | pre + post + error | Pencatatan permintaan/respons terstruktur |
| `createTimingMiddleware` | pre + post | Metrik durasi per panggilan |
| `createErrorTransformMiddleware` | error | Menormalkan error transport ke bentuk yang konsisten |
| `createCsrfMiddleware` | pre | Melampirkan header double-submit CSRF (mode cookie) |

> **Tidak ada** middleware percobaan ulang, cache, atau pemutus sirkuit.
> Percobaan ulang adalah opsi `HttpClient`; caching dan pemutus sirkuit
> berada di [antarmuka HTTP
> fluent](#fluent-http-interface--caching-retry-circuit-breaking).
> Lihat [Middleware → Bukan middleware](./middleware.md#not-middleware).

> `createClient(...)` mengembalikan `NetronClient`, yang **tidak** mengekspos `.use()`.
> Daftarkan middleware langsung pada `HttpClient` atau `WebSocketClient`.

```typescript
import {
  HttpClient,
  createAuthMiddleware,
  createLoggingMiddleware,
} from '@omnitron-dev/netron-browser';

const http = new HttpClient({ url: 'https://api.example.com' });
http.use(createAuthMiddleware({ tokenProvider: { getToken: () => localStorage.getItem('token') } }));
http.use(createLoggingMiddleware({ logRequestPayload: false }));
```

### Middleware kustom {#custom-middleware}

Middleware adalah fungsi `(ctx, next) => Promise<void>` biasa;
daftarkan dengan `http.use(fn, config?, stage?)` (atau `ws.use(...)`):

```typescript
import {
  HttpClient,
  type MiddlewareFunction,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser';

const http = new HttpClient({ url: 'https://api.example.com' });

const timingMiddleware: MiddlewareFunction = async (ctx, next) => {
  const start = performance.now();
  try {
    await next();
  } finally {
    console.debug(`${ctx.service}.${ctx.method}`, performance.now() - start, 'ms');
  }
};

http.use(timingMiddleware, { name: 'timing', priority: 100 }, MiddlewareStage.POST_RESPONSE);
```

Lihat [Middleware](./middleware.md) untuk bentuk konteks lengkap,
tahap, dan aturan pendaftaran.

## Antarmuka HTTP fluent — caching, percobaan ulang, pemutus sirkuit {#fluent-http-interface--caching-retry-circuit-breaking}

Untuk panggilan transport HTTP, Anda dapat memilih untuk menggunakan **antarmuka fluent**
yang menambahkan caching, percobaan ulang, deduplikasi, timeout, dan
lainnya per panggilan — tanpa menyentuh pipeline middleware. Antarmuka ini diakses
melalui `queryFluentInterface<T>(...)` milik peer HTTP (khusus transport HTTP;
tidak tersedia melalui WebSocket):

```typescript
import { HttpRemotePeer } from '@omnitron-dev/netron-browser';

// `peer` is the HttpRemotePeer for an HTTP connection.
const users = await peer.queryFluentInterface<UserService>('users@1.0.0');

// Chainable per-call configuration, then call the method:
const user = await users
  .cache(60_000)              // cache for 60s (number → { maxAge })
  .retry({ attempts: 5 })     // fluent RetryOptions
  .timeout(3_000)
  .api.findById('u_42');
```

Setiap metode yang dapat dirangkai (`.cache()`, `.retry()`, `.timeout()`,
`.priority()`, `.dedupe()`, `.transform()`, `.fallback()`, …)
mengembalikan proksi yang dapat dikonfigurasi; akses metode melalui `.api`
(atau panggil langsung pada proksi) untuk mengeksekusi. Konfigurasi
berlaku untuk satu panggilan tersebut.

> Primitif fluent (`FluentInterface`, `HttpCacheManager`,
> `RetryManager`, `QueryBuilder`, `CircuitBreakerOptions`,
> `CacheOptions`, `RetryOptions`) diekspor ulang dari root
> paket dan dibagikan dengan `@omnitron-dev/netron-http-core`.

### Caching {#caching}

Caching disediakan oleh `HttpCacheManager` milik antarmuka fluent,
bukan oleh middleware. Konfigurasikan per panggilan dengan `.cache(...)`:

```typescript
// CacheOptions:
//   { maxAge, staleWhileRevalidate?, tags?, cacheOnError?, key? }
const user = await users
  .cache({
    maxAge:               60_000,
    staleWhileRevalidate: 10_000,        // serve stale up to 10s while refreshing
    tags:                 ['user:u_42', 'tier:pro'],
  })
  .api.findById('u_42');

// Invalidate by cache-key pattern (string = exact/prefix, or a RegExp):
users.invalidate('user:u_42*');
users.clearCache();
```

`HttpCacheManager` bersama dapat dilampirkan ke peer sehingga setiap
antarmuka fluent yang dibuatnya menggunakan cache + statistik yang sama — dan sehingga
Anda dapat melakukan invalidasi berdasarkan **tag** (bentuk array dari `invalidate()`
mencocokkan tag, bukan kunci):

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **Catatan:** `NetronClientOptions.http` (`createClient`) tidak memiliki opsi caching
> bawaan (hanya `{ redirect?, retry?, maxRetries? }`); hanya `HttpBackendOptions`
> multi-backend yang mempertahankan field warisan `caching`/`cacheTTL`/`batching` yang tidak aktif.
> Gunakan antarmuka fluent (`HttpCacheManager`) atau cache kueri milik `netron-react`
> (lihat [Caching](./caching.md)) untuk caching respons.

`LRUCache` (dari `@omnitron-dev/netron-browser/utils`) adalah
utilitas cache terbatas serbaguna — bukan middleware cache
permintaan.

### Percobaan ulang & pemutus sirkuit {#retry--circuit-breaking}

`.retry(...)` milik fluent menerima `RetryOptions` (`shouldRetry` default
mengharuskan `idempotent: true` untuk HTTP `429` serta `408`, `5xx`, reset, dan
timeout; hanya kegagalan pra-koneksi seperti `ECONNREFUSED`/`ENOTFOUND` yang mencoba ulang
tanpa `idempotent: true`, dan `TitanError.responseStatus` lebih diprioritaskan
daripada kode yang didekodekan). `RetryManager` menghormati jendela `retryAfterMs` /
`details.retryAfter` dari server (langsung gagal jika waktu tunggu yang diperlukan melebihi
`maxDelay` atau `2_147_483_647` ms), menggunakan jendela stempel waktu bergulir dengan
satu probe setengah terbuka (*half-open*) untuk pemutus sirkuit, dan mengisolasi pengecualian observer
sehingga error listener tidak pernah memutar ulang panggilan yang sudah di-commit:

```typescript
// RetryOptions:
//   { attempts, backoff?, initialDelay?, maxDelay?, jitter?,
//     shouldRetry?, onRetry?, attemptTimeout?, factor?, idempotent? }
const user = await users
  .retry({
    attempts:     3,
    backoff:      'exponential',         // 'exponential' | 'linear' | 'constant'
    initialDelay: 500,
    maxDelay:     8_000,
    jitter:       0.1,
    idempotent:   true,                  // allow retrying ambiguous failures
  })
  .api.findById('u_42');
```

Pemutus sirkuit dikonfigurasi pada `RetryManager` melalui
`CircuitBreakerOptions` dan dilampirkan ke peer:

```typescript
import { RetryManager } from '@omnitron-dev/netron-browser';

// CircuitBreakerOptions:
//   { threshold, windowTime, cooldownTime, successThreshold? }
const retryManager = new RetryManager({
  circuitBreaker: {
    threshold:    5,           // open after 5 failures…
    windowTime:   10_000,      // …within a 10s window
    cooldownTime: 30_000,      // try half-open after 30s
  },
});

peer.setRetryManager(retryManager);
```

Ketika pemutus terbuka, panggilan gagal cepat dengan `TitanError`
(`code: ErrorCode.SERVICE_UNAVAILABLE`, pesan
`"Circuit breaker is open"`) hingga masa tunggu (*cooldown*) berlalu; setelah
masa tunggu berlalu, satu probe berjalan dan keberhasilan akan menutup pemutus. Tidak
ada kelas `CircuitOpenError` — periksa `e.code ===
ErrorCode.SERVICE_UNAVAILABLE`.

## Autentikasi {#authentication}

Kelas yang sebenarnya adalah **`AuthenticationClient`** (dari
`@omnitron-dev/netron-browser`) — tidak ada `AuthManager`.
Buat satu instans, lampirkan ke klien transport, lalu kendalikan
dengan `setAuth()` / `clearAuth()` / `logout()`:

```typescript
import { HttpClient } from '@omnitron-dev/netron-browser';
import { AuthenticationClient, LocalTokenStorage } from '@omnitron-dev/netron-browser';

const auth = new AuthenticationClient({
  storage:           new LocalTokenStorage('platform:token'),  // or Session/Memory/Noop
  refreshConfig:     { endpoint: '/auth/refresh' },
  inactivityConfig:  { timeout: 30 * 60_000 },                 // 30 min
  crossTabSync:      { enabled: true },                        // storage-event sync
});

// Attach to the transport (HttpClient / WebSocketClient accept `auth`):
const client = new HttpClient({ url: '/api', auth });

// On sign-in — pass the server's AuthResult:
auth.setAuth(result);

// On sign-out:
await auth.logout();   // POSTs logoutConfig.endpoint if set, then clears state
auth.clearAuth();      // local-only clear (no server call)
```

Fitur `AuthenticationClient`:

- **Penyimpanan token** — `LocalTokenStorage` / `SessionTokenStorage`
  / `MemoryTokenStorage` (default) / `NoopTokenStorage` (mode
  cookie).
- **Penyegaran otomatis & isolasi sesi** — menjadwalkan penyegaran sebelum kedaluwarsa melalui
  `refreshConfig`; `refreshToken()` menggabungkan panggilan per token penyegaran dan membatalkan
  penyegaran yang tergantikan saat sesi berubah (`getSessionRevision()`).
- **Pemantauan cakupan (*scope watching*)** — `watchAuthScope(auth, onChange)` memberi tahu pemilik cache
  saat identitas atau izin efektif berubah sambil mengabaikan penyegaran rutin dengan cakupan yang sama.
- **Sinkronisasi lintas tab** — masuk / keluar di satu tab menyebar
  ke semua tab yang terbuka (melalui event `storage`).
- **Timeout ketidakaktifan** — `clearAuth()` otomatis setelah N ms tidak ada
  aktivitas (`inactivityConfig`).
- **Event** — `auth.on('authenticated' | 'token-refreshed' |
  'unauthenticated' | 'error' | 'inactivity', cb)`.

Baca token saat ini dengan `auth.getToken()` (sinkron,
`string | undefined`) dan periksa status dengan
`auth.isAuthenticated()`. Untuk referensi lengkap — backend penyimpanan,
transport token, mode cookie — lihat
[Autentikasi](./auth.md).

## Klien multi-backend {#multi-backend-client}

Ketika aplikasi berkomunikasi dengan beberapa server Netron — misalnya, satu untuk
identitas, satu untuk media, satu untuk analitik — bungkus masing-masing dalam
`BackendClient` dan kelompokkan ke dalam pool:

```typescript
import { createMultiBackendClient } from '@omnitron-dev/netron-browser';

// Backends sit behind one origin, separated by path — a gateway with
// /auth, /media, /analytics under it. One auth client and one middleware
// chain then cover all of them.
const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:      { path: '/auth' },
    media:     { path: '/media' },
    analytics: { path: '/analytics' },
  },
  defaultBackend: 'auth',
  routing: {
    // String patterns match by prefix, not as globs.
    patterns: [
      { pattern: 'objects', backend: 'media' },
      { pattern: 'reports', backend: 'analytics' },
    ],
  },
});

const users = client.service<UserService>('users');
await users.findById('u_42');        // unrouted → defaultBackend, 'auth'
```

Pola string mencocokkan berdasarkan prefiks, bukan sebagai glob; `RegExp`
mencakup hal lain yang lebih kompleks. Panggilan yang tidak cocok dengan aturan apa pun akan diarahkan ke
`defaultBackend` alih-alih melemparkan error. `MultiBackendClient` dan `BackendPool`
juga mengekspos `getQueryScopeRevision()` dan `onQueryScopeChange(listener)` — keduanya
secara otomatis memantau instans `AuthenticationClient` yang dikonfigurasi melalui
`watchAuthScope` dan menaikkan revisi saat backend diperbarui atau
dihapus. Untuk menjeda panggilan baru ke satu backend bernama sambil membiarkan panggilan yang sedang berjalan
selesai (tidak pernah mengalihkan rute ke backend lain), setel `draining: true` dalam konfigurasinya
atau panggil `client.setBackendDraining(name, true)` dan periksa
`client.getBackendStatus(name)` (`BackendAdmission`: `{ draining, inFlight }`):
panggilan baru (termasuk proksi layanan yang ditahan) langsung ditolak dengan `503`
`SERVICE_UNAVAILABLE` (`details: { draining: true }`) dan menghentikan percobaan ulang autentikasi/jaringan
HTTP.

### Pemeriksaan kesehatan {#health-checks}

`enableHealthChecks` (mati secara default) dan `healthCheckInterval`
(30 detik) membuat pool melakukan polling terhadap backend-nya. Tidak ada yang dialihkan
dari backend yang tidak sehat — tidak ada peta failover dan tidak ada
kebijakan `onUnhealthy`; panggilan ke backend yang mati akan gagal seperti
panggilan lainnya.

→ [Multi-backend](./multi-backend.md) untuk perutean, autentikasi per backend,
dan provider React.

## Error {#errors}

Bentuk error bergantung pada lapisan transport yang Anda gunakan:

- **`HttpClient` bawaan** (`createClient({ transport: 'http' })`, `NetronReactClient({ transport: 'http' })`, dan `MultiBackendClient` HTTP) melempar `Error` biasa yang bertipe antarmuka `HttpRefusalError` (`{ status?, code?, details?, retryAfterMs? }`, hanya diekspor sebagai tipe — bukan kelas runtime) untuk penolakan server, dan `Error` biasa dengan `code: 'TIMEOUT'` atau `code: 'NETWORK_ERROR'` untuk timeout klien dan kegagalan jaringan. Melalui HTTP RPC, `code` berupa string status HTTP (`'404'`, `'401'`) atau `details.errorCode` bisnis.
- **`WebSocketClient` biner** dan **`HttpRemotePeer` / `HttpConnection`** tingkat rendah yang fluent merekonstruksi instance `TitanError` (dengan `ErrorCode` numerik) serta melempar `NetworkError` / `TimeoutError`.

Gunakan `errorStatus(e)` dari `@omnitron-dev/netron-browser/middleware` (atau periksa `(e as HttpRefusalError).status` bersamaan dengan `e instanceof TitanError`) agar kode bekerja di kedua transport HTTP dan WebSocket:

```typescript
import { ErrorCode } from '@omnitron-dev/netron-browser/errors';
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

try {
  await users.findById('missing');
} catch (e) {
  switch (errorStatus(e)) {
    case ErrorCode.NOT_FOUND:         return null;
    case ErrorCode.UNAUTHORIZED:      return triggerReauth();
    case ErrorCode.TOO_MANY_REQUESTS: return scheduleRetry(e);
    default:                          throw e;
  }
}
```

→ Lihat [Penanganan error](./errors.md) dan [Titan / Katalog error](../../titan/modules/errors-catalog.mdx)
untuk referensi kode lengkap.

## Subpath {#subpaths}

| Subpath | Isi |
| ------- | --- |
| `@omnitron-dev/netron-browser` | Semuanya, termasuk `AuthenticationClient`, penyimpanan token + helper transport, `ConnectionManager` (`ConnectionManagerState`, `ManagedConnectionState`, `DEFAULT_CONNECTION_MANAGER_CONFIG` untuk manajemen siklus hidup/koneksi ulang WebSocket dalam pool), dan `calculateBackoff` |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `HttpRefusalError`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | `HttpClient` saja |
| `@omnitron-dev/netron-browser/client/websocket` | `WebSocketClient` saja |
| `@omnitron-dev/netron-browser/client/backend` | `BackendClient` saja (hanya memuat transport yang dikonfigurasi secara dinamis pada `connect()`/`invoke()` pertama) |
| `@omnitron-dev/netron-browser/client/multi-backend` | `MultiBackendClient`, `createMultiBackendClient`, `MultiBackendClientEvent` (hanya memuat transport yang diperlukan sesuai kebutuhan) |
| `@omnitron-dev/netron-browser/middleware` | Semua middleware bawaan |
| `@omnitron-dev/netron-browser/packet` | Helper format wire (jarang digunakan secara langsung) |
| `@omnitron-dev/netron-browser/errors` | Cermin hierarki `TitanError` |
| `@omnitron-dev/netron-browser/utils` | Penguraian URL, normalisasi header, `LRUCache`, `calculateBackoff(attempt, baseDelay?, maxDelay?)` |
| `@omnitron-dev/netron-browser/types` | Semua tipe publik (termasuk `BackendAdmission`, `LeaderStatus`) |

Tidak ada subpath `/core`, `/core-tasks`, `/transport`, atau `/routing` — baris-baris
tersebut menggambarkan tata letak yang tidak dimiliki paket ini, dan impor yang mengikuti
salah satu darinya akan gagal diselesaikan. Apa yang dinamainya berada di root atau di bawah `/client`.
`AuthenticationClient` juga berada di root, bukan di bawah subpath `/auth`.

## Karakteristik performa {#performance-characteristics}

| Operasi | Biaya |
| ------- | ----- |
| HTTP RPC melalui LAN | 0.5–2 ms |
| WebSocket RPC setelah terhubung | 0.1–0.5 ms |
| Koneksi ulang WS dari kondisi dingin | 100 ms – 1 detik (bergantung pada backoff) |
| Pemanggilan ter-cache (LRU hit) | ~0.01 ms (tanpa jaringan) |
| Overhead middleware per pemanggilan | ~0.05 ms per middleware terdaftar |
| Akses proxy | ~0.01 ms per pembacaan properti |

Bundle: ~20–30 kB (gzipped) untuk impor root. Impor subpath
dapat mengirimkan hanya transport yang Anda gunakan (khusus HTTP: ~12 kB).

## Contoh {#examples}

`packages/netron-browser/examples/readable-stream-example.ts` mendemonstrasikan
konsumsi `ReadableStream` WebSocket biner; lihat [Transport](./transports.md),
[Autentikasi](./auth.md), [Multi-backend](./multi-backend.md), dan
[Middleware](./middleware.md) untuk resep HTTP, autentikasi, dan perutean.

## Praktik terbaik {#best-practices}

- **Gunakan proxy layanan, bukan `invoke` mentah.** Tipe mengalir secara otomatis;
  refaktor tetap aman.
- **Satu klien per backend.** Jangan membuat ulang pada setiap render —
  perlakukan klien sebagai singleton berumur panjang.
- **Hubungkan `AuthenticationClient` sekali saja.** Sinkronisasi lintas-tab memerlukan
  satu instance tunggal untuk berbagi state melalui event `storage`.
- **Cache pembacaan yang idempoten, bukan penulisan.** Mutasi harus
  melakukan invalidasi berdasarkan tag, bukan di-cache.
- **Circuit breaker sebelum percobaan ulang.** `RetryManager` yang dikonfigurasi
  dengan `circuitBreaker` memeriksa breaker sebelum setiap percobaan,
  sehingga breaker yang terbuka mencegah loop percobaan ulang terus membombardir
  backend yang mati.
- **Tetapkan `timeout`** secara eksplisit. Default fetch browser pada dasarnya
  tidak memiliki batas waktu; munculkan sebagai `TimeoutError` untuk UX
  klien yang bersih.
- **Batasi koneksi ulang.** `maxReconnectAttempts` mencegah tab
  mencoba terhubung terus-menerus setelah gangguan permanen.

## Anti-pola {#anti-patterns}

- **Menyimpan token di cookie + localStorage.** Pilih salah satu. Konteks
  lintas-situs bekerja lebih baik dengan cookie HttpOnly; aplikasi situs yang sama
  bekerja lebih baik dengan localStorage + `AuthenticationClient`.
- **Klien baru per pemanggilan.** Menggagalkan caching, merusak koneksi ulang WS,
  dan memboroskan koneksi.
- **Menangkap `Error` secara umum.** Kehilangan `code` bertipe;
  selalu periksa `instanceof TitanError`.
- **Menumpuk opsi `retry` pada `HttpClient` dengan `.retry(...)` fluent.**
  Percobaan ulang ganda memperbesar beban kegagalan; pilih satu lapisan saja.
- **`maxReconnectAttempts: Infinity`.** Server yang benar-benar mati
  akan terus menerima koneksi terbuka dari setiap tab selamanya.

## Lihat juga {#see-also}

- [netron-react](./react.md) — Hook React yang dibangun di atas klien ini
- [Titan / Netron](../../titan/netron.md) — sisi server
- [Titan / Katalog error](../../titan/modules/errors-catalog.mdx) — error bertipe
- [Prism](../prism/index.md) — komponen UI yang berpasangan dengan klien ini
