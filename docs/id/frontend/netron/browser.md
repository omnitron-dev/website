---
sidebar_position: 3
id: "id/frontend/netron/browser"
slug: "/id/docs/frontend/netron/browser"
title: "Klien Browser netron-browser"
description: "Klien RPC Netron yang dioptimalkan untuk browser — HTTP / WebSocket / multi-backend."
locale: "id"
canonicalId: "frontend/netron/browser"
canonicalSha256: "160e9def2ac419a2"
---

# netron-browser {#netron-browser}

`@omnitron-dev/netron-browser` adalah **klien RPC browser
yang agnostik terhadap framework** untuk layanan Titan. Dilengkapi
transport ganda (HTTP + WebSocket), proksi layanan yang type-safe,
pipeline middleware (autentikasi / logging / pengaturan waktu /
transformasi error / CSRF), antarmuka HTTP fluent opsional untuk
caching / percobaan ulang / pemutusan sirkuit (circuit breaking),
`AuthenticationClient` dengan sinkronisasi lintas tab, serta pool
multi-backend ketika Anda berkomunikasi dengan lebih dari satu server Netron.

> **Bekerja dengan frontend apa pun.** Vanilla JS, Vue, Svelte, Solid,
> Angular, Lit, React, Web Workers, renderer Electron — di mana pun
> Anda dapat melakukan `import` modul ES. Tidak terikat pada React.
> Untuk hook / provider / integrasi cache khusus React, lihat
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

> Caching, percobaan ulang yang lebih kaya, dan pemutusan sirkuit
> **tidak** berada di dalam pipeline pemanggilan — semuanya berada
> di dalam [antarmuka HTTP fluent](#fluent-http-interface--caching-retry-circuit-breaking)
> opsional yang diakses melalui `peer.queryFluentInterface(...)`.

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

`createClient` memilih HTTP secara default. Pilih `'websocket'` untuk
listener Netron biner. Berikan URL dasar absolut pada kedua kasus.

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

Klien HTTP langsung hanya mencoba ulang kegagalan jaringan ketika klien
mengaktifkan percobaan ulang dan pemanggilan tersebut mendeklarasikan
`idempotent: true`. Pembatalan dan habisnya tenggat waktu mengakhiri
pemanggilan. Ketika server merespons dengan HTTP `429` atau `503`,
`HttpClient` mengurai header `Retry-After` numerik atau tanggal RFC-UTC
dan melampirkan `retryAfterMs?: number` ke `RefusalError` yang dilemparkan.
Baik `HttpClient` maupun `WebSocketClient` menangkap revisi sesi
`AuthenticationClient` saat ini sebelum `PRE_REQUEST` dan membatalkan
dengan `DOMException('Session changed', 'AbortError')` jika sesi berubah
sebelum transmisi. Penyambungan ulang WebSocket membuka koneksi baru;
pemanggilan yang masih tertunda pada soket yang ditutup akan ditolak.

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

Lihat [Transport](./transports.md) untuk format wire, handshake, event
penyambungan ulang, dan kebijakan percobaan ulang. Untuk caching dan
deduplikasi per pembacaan, lihat
[antarmuka HTTP fluent](#fluent-http-interface--caching-retry-circuit-breaking).

## Proksi layanan — RPC bertipe {#service-proxies--typed-rpc}

```typescript
interface UserService {
  findById(id: string):                    Promise<User>;
  list(filter: UserFilter):                Promise<User[]>;
  create(input: CreateUser):               Promise<User>;
  subscribe(filter: UserFilter):           AsyncIterable<UserEvent>;
}

const users = client.service<UserService>('users');

await users.findById('u_42');           // Promise<User>
await users.create({ email: '...' });   // Promise<User>

for await (const evt of users.subscribe({ tier: 'pro' })) {
  console.log(evt);                       // streamed over WS
}
```

Proksi tersebut adalah `Proxy` yang menyelesaikan setiap akses properti
menjadi pemanggilan RPC terhadap layanan bernama tersebut. Tidak
memerlukan pembuatan kode — `.d.ts` bersama Anda sudah cukup.

Agar tidak mengulang nama layanan string dan generik di server dan klien,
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
// desc.methods, desc.subscriptions, desc.types, ...
```

Berguna untuk membangun UI generik yang memeriksa layanan pada waktu
eksekusi (runtime).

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

Setiap middleware memiliki `priority` — nilai yang lebih rendah berjalan
lebih dulu dalam tahapnya.

### Middleware bawaan {#built-in-middleware}

Semua middleware bawaan adalah **fungsi pabrik** (`create*`):

| Middleware | Tahap | Tujuan |
| ---------- | ----- | ------ |
| `createAuthMiddleware` | pre | Melampirkan `Authorization: Bearer ...` dari penyedia token |
| `createLoggingMiddleware` | pre + post + error | Pencatatan (logging) permintaan/respons terstruktur |
| `createTimingMiddleware` | pre + post | Metrik durasi per pemanggilan |
| `createErrorTransformMiddleware` | error | Menormalkan error transport menjadi bentuk yang konsisten |
| `createCsrfMiddleware` | pre | Melampirkan header double-submit CSRF (mode cookie) |

> **Tidak ada** middleware percobaan ulang, cache, atau pemutus sirkuit.
> Percobaan ulang adalah opsi `HttpClient`; caching dan pemutusan sirkuit
> berada di dalam [antarmuka HTTP
> fluent](#fluent-http-interface--caching-retry-circuit-breaking).
> Lihat [Middleware → Bukan middleware](./middleware.md#not-middleware).

> `createClient(...)` mengembalikan `NetronClient`, yang **tidak**
> mengekspos `.use()`. Daftarkan middleware langsung pada `HttpClient`
> atau `WebSocketClient`.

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

Untuk pemanggilan transport HTTP, Anda dapat memilih menggunakan
**antarmuka fluent** yang menambahkan caching per pemanggilan, percobaan
ulang, deduplikasi, timeout, dan lainnya — tanpa menyentuh pipeline
middleware. Antarmuka ini diakses melalui `queryFluentInterface<T>(...)`
milik peer HTTP (hanya transport HTTP; tidak tersedia melalui WebSocket):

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
mengembalikan proksi yang dapat dikonfigurasi; akses metode tersebut
melalui `.api` (atau panggil langsung pada proksi) untuk mengeksekusinya.
Konfigurasi berlaku untuk satu pemanggilan tersebut.

> Primitif fluent (`FluentInterface`, `HttpCacheManager`,
> `RetryManager`, `QueryBuilder`, `CircuitBreakerOptions`,
> `CacheOptions`, `RetryOptions`) diekspor ulang dari root paket
> dan dibagikan dengan `@omnitron-dev/netron-http-core`.

### Caching {#caching}

Caching disediakan oleh `HttpCacheManager` milik antarmuka fluent,
bukan oleh middleware. Konfigurasikan per pemanggilan dengan `.cache(...)`:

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
antarmuka fluent yang dibuatnya menggunakan cache + statistik yang sama —
dan agar Anda dapat membatalkan validasi berdasarkan **tag** (bentuk array
dari `invalidate()` mencocokkan tag, bukan kunci):

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **Catatan:** Opsi `http.caching` / `http.cacheTTL` milik `createClient`
> saat ini tidak aktif — `HttpClient` dasar tidak melakukan cache.
> Gunakan antarmuka fluent (atau query cache milik netron-react —
> lihat [Caching](./caching.md)) untuk caching respons.

`LRUCache` (dari `@omnitron-dev/netron-browser/utils`) adalah
utilitas cache terbatas serbaguna — bukan middleware cache permintaan.

### Percobaan ulang & pemutusan sirkuit {#retry--circuit-breaking}

Metode fluent `.retry(...)` menerima `RetryOptions`:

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

Pemutusan sirkuit dikonfigurasikan pada `RetryManager` melalui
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

Ketika pemutus terbuka, pemanggilan langsung gagal dengan `TitanError`
(`code: ErrorCode.SERVICE_UNAVAILABLE`, pesan `"Circuit breaker is open"`)
hingga masa jeda (cooldown) berakhir; setelah cooldown, satu probe
dijalankan dan keberhasilan akan menutup pemutus kembali. Tidak ada kelas
`CircuitOpenError` — periksa `e.code === ErrorCode.SERVICE_UNAVAILABLE`.

## Autentikasi {#authentication}

Kelas yang sebenarnya adalah **`AuthenticationClient`** (dari
`@omnitron-dev/netron-browser`) — tidak ada `AuthManager`.
Buat instance-nya, lampirkan ke klien transport, lalu kendalikan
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
  / `MemoryTokenStorage` (default) / `NoopTokenStorage` (mode cookie).
- **Pembaruan otomatis & isolasi sesi** — menjadwalkan pembaruan sebelum
  kedaluwarsa melalui `refreshConfig`; `refreshToken()` menggabungkan
  pemanggilan per refresh token dan membatalkan pembaruan yang
  tergantikan ketika sesi berubah (`getSessionRevision()`).
- **Pemantauan cakupan (scope watching)** — `watchAuthScope(auth, onChange)`
  memberi tahu pemilik cache ketika identitas efektif atau izin (grants)
  berubah sambil mengabaikan pembaruan rutin pada cakupan yang sama.
- **Sinkronisasi lintas tab** — masuk / keluar di satu tab menyebar ke
  semua tab yang terbuka (melalui event `storage`).
- **Batas waktu tidak aktif** — memanggil `clearAuth()` secara otomatis
  setelah N ms tanpa aktivitas (`inactivityConfig`).
- **Event** — `auth.on('authenticated' | 'token-refreshed' |
  'unauthenticated' | 'error' | 'inactivity', cb)`.

Baca token saat ini dengan `auth.getToken()` (sinkron,
`string | undefined`) dan periksa status dengan
`auth.isAuthenticated()`. Untuk referensi lengkap — backend penyimpanan,
transport token, mode cookie — lihat [Autentikasi](./auth.md).

## Klien multi-backend {#multi-backend-client}

Ketika aplikasi berkomunikasi dengan beberapa server Netron — misalnya,
satu untuk identitas, satu untuk media, satu untuk analitik — bungkus
masing-masing ke dalam `BackendClient` dan kumpulkan dalam pool:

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

Pola string mencocokkan berdasarkan awalan (prefix), bukan sebagai glob;
`RegExp` mencakup hal lain yang lebih kompleks. Pemanggilan yang tidak
cocok dengan aturan mana pun diarahkan ke `defaultBackend` alih-alih
melempar error. `MultiBackendClient` dan `BackendPool` juga mengekspos
`getQueryScopeRevision()` dan `onQueryScopeChange(listener)` — keduanya
secara otomatis memantau instance `AuthenticationClient` yang dikonfigurasi
melalui `watchAuthScope` dan menaikkan revisi ketika backend diperbarui
atau dihapus.

### Pemeriksaan kesehatan {#health-checks}

`enableHealthChecks` (nonaktif secara default) dan `healthCheckInterval`
(30 dtk) membuat pool melakukan polling ke backend-nya. Tidak ada yang
mengalihkan rute dari backend yang tidak sehat — tidak ada peta failover
dan tidak ada kebijakan `onUnhealthy`; pemanggilan ke backend yang mati
gagal seperti pemanggilan lainnya.

→ [Multi-backend](./multi-backend.md) untuk perutean, autentikasi
per backend, dan provider React.

## Error {#errors}

Subkelas `TitanError` di sisi server tiba sebagai kelas yang sama di
klien — format wire mempertahankan nama konstruktor dan `code`:

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/netron-browser/errors';

try {
  await users.findById('missing');
} catch (e) {
  if (!(e instanceof TitanError)) throw e;

  switch (e.code) {
    case ErrorCode.NOT_FOUND:        return null;
    case ErrorCode.UNAUTHORIZED:     return triggerReauth();
    case ErrorCode.TOO_MANY_REQUESTS: return scheduleRetry(e);
    default:                          throw e;
  }
}
```

→ Lihat [Titan / Katalog error](../../titan/modules/errors-catalog.mdx)
untuk referensi kode lengkap.

## Subpath {#subpaths}

| Subpath | Isi |
| ------- | --- |
| `@omnitron-dev/netron-browser` | Semuanya, termasuk `AuthenticationClient` serta helper penyimpanan + transport token |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | Hanya `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | Hanya `WebSocketClient` |
| `@omnitron-dev/netron-browser/middleware` | Semua middleware bawaan |
| `@omnitron-dev/netron-browser/packet` | Helper format wire (jarang digunakan langsung) |
| `@omnitron-dev/netron-browser/errors` | Cerminan hierarki `TitanError` |
| `@omnitron-dev/netron-browser/utils` | Penguraian URL, normalisasi header, `LRUCache` |
| `@omnitron-dev/netron-browser/types` | Semua tipe publik |

Tidak ada subpath `/core`, `/core-tasks`, `/transport`, atau `/routing` —
baris-baris tersebut mendeskripsikan tata letak yang tidak dimiliki paket ini,
dan impor yang mengikuti salah satunya akan gagal diselesaikan. Apa yang
disebutkan berada di root atau di bawah `/client`. `AuthenticationClient`
juga berada di root, bukan di bawah subpath `/auth`.

## Karakteristik performa {#performance-characteristics}

| Operasi | Biaya |
| ------- | ----- |
| RPC HTTP melalui LAN | 0,5–2 ms |
| RPC WebSocket setelah terhubung | 0,1–0,5 ms |
| Penyambungan ulang WS dari awal (cold) | 100 ms – 1 dtk (tergantung backoff) |
| Pemanggilan ter-cache (hit LRU) | ~0,01 ms (tanpa jaringan) |
| Overhead middleware per pemanggilan | ~0,05 ms per middleware terdaftar |
| Akses proksi | ~0,01 ms per pembacaan properti |

Bundel: ~20–30 kB terkompresi gzip untuk impor root. Impor subpath
dapat hanya menyertakan transport yang Anda gunakan (khusus HTTP: ~12 kB).

## Contoh {#examples}

Paket ini menyertakan contoh yang dapat dijalankan di
`packages/netron-browser/examples/` yang mencakup:

- Penggunaan HTTP dasar
- Langganan (subscription) WebSocket
- Alur autentikasi
- Perutean multi-backend
- Middleware kustom

## Praktik terbaik {#best-practices}

- **Gunakan proxy layanan, bukan `invoke` mentah.** Tipe tetap mengalir secara utuh; refaktor tetap aman.
- **Satu klien per backend.** Jangan buat ulang di setiap render — perlakukan klien sebagai singleton berumur panjang.
- **Pasang `AuthenticationClient` sekali saja.** Sinkronisasi lintas tab memerlukan satu instance tunggal untuk berbagi state melalui event `storage`.
- **Cache pembacaan idempoten, bukan penulisan.** Mutasi harus menginvalidasi berdasarkan tag, bukan melakukan caching.
- **Circuit breaker sebelum percobaan ulang.** `RetryManager` yang dikonfigurasi dengan `circuitBreaker` memeriksa breaker sebelum setiap percobaan, sehingga breaker yang aktif mencegah loop percobaan ulang terus-menerus membebani backend yang mati.
- **Tetapkan `timeout` secara eksplisit.** Default fetch browser pada dasarnya tidak memiliki timeout; tampilkan sebagai `TimeoutError` untuk UX klien yang rapi.
- **Batasi penyambungan ulang.** `maxReconnectAttempts` mencegah tab terus mencoba terhubung selamanya setelah gangguan permanen.

## Anti-pola {#anti-patterns}

- **Menyimpan token di cookie + localStorage.** Pilih salah satu. Konteks lintas situs bekerja lebih baik dengan cookie HttpOnly; aplikasi situs yang sama bekerja lebih baik dengan localStorage + `AuthenticationClient`.
- **Membuat klien baru per panggilan.** Menggagalkan caching, merusak penyambungan ulang WS, dan membuang-buang koneksi.
- **Menangkap `Error` secara generik.** Anda kehilangan `code` bertipe; selalu periksa `instanceof TitanError`.
- **Menumpuk opsi `retry` pada `HttpClient` dengan `.retry(...)` fluent.** Percobaan ulang ganda melipatgandakan beban kegagalan; pilih satu lapisan saja.
- **`maxReconnectAttempts: Infinity`.** Server yang benar-benar mati akan memiliki koneksi terbuka dari setiap tab selamanya.

## Lihat juga {#see-also}

- [netron-react](./react.md) — hook React yang dibangun di atas klien ini
- [Titan / Netron](../../titan/netron.md) — sisi server
- [Titan / Katalog error](../../titan/modules/errors-catalog.mdx) — error bertipe
- [Prism](../prism/index.md) — komponen UI yang berpasangan dengan klien ini
