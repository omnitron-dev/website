---
sidebar_position: 3
id: "id/frontend/netron/browser"
slug: "/id/docs/frontend/netron/browser"
title: "netron-browser — Klien RPC Browser"
description: "Klien RPC Netron yang dioptimalkan untuk browser — HTTP / WebSocket / multi-backend."
locale: "id"
canonicalId: "frontend/netron/browser"
canonicalSha256: "af0dd6a4989e9318"
---

# netron-browser {#netron-browser}

`@omnitron-dev/netron-browser` adalah **klien RPC browser
yang agnostik terhadap framework** untuk layanan Titan. Transpor ganda
(HTTP + WebSocket), proxy layanan yang aman secara tipe (type-safe),
pipeline middleware (auth / logging / timing / error-transform / CSRF),
antarmuka HTTP fluent opsional untuk caching / retry / circuit
breaking, `AuthenticationClient` dengan sinkronisasi lintas tab, serta
pool multi-backend saat Anda berkomunikasi dengan lebih dari satu server Netron.

> **Berfungsi dengan frontend apa pun.** Vanilla JS, Vue, Svelte, Solid,
> Angular, Lit, React, Web Workers, renderer Electron —
> di mana saja Anda dapat melakukan `import` modul ES. Tidak terikat pada React.
> Untuk integrasi hooks / provider / cache khusus React, lihat
> [netron-react](./react.md) — lapisan **opsional** di atas
> paket ini.
>
> **Sisi server** berada di dalam Titan pada
> `@omnitron-dev/titan/netron` (dengan keempat transpor). Pasangkan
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

> Caching, retry yang lebih kaya, dan circuit breaking **tidak** berada di
> dalam pipeline pemanggilan — semuanya berada di [antarmuka HTTP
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

## Transpor {#transports}

`createClient` memilih HTTP secara default. Pilih `'websocket'` untuk
listener Netron biner. Berikan base URL absolut pada kedua kasus tersebut.

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

Klien HTTP langsung melakukan retry pada kegagalan jaringan hanya ketika klien
mengaktifkan retry dan panggilan tersebut mendeklarasikan `idempotent: true`.
Pembatalan dan berakhirnya tenggat waktu (deadline) akan mengakhiri pemanggilan.
Rekoneksi WebSocket membuka koneksi baru; panggilan yang masih tertunda pada
soket yang tertutup akan ditolak (reject).

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

Lihat [Transpor](./transports.md) untuk format wire, handshake, event
rekoneksi, dan kebijakan retry. Untuk caching per pembacaan dan deduplikasi,
lihat [antarmuka HTTP fluent](#fluent-http-interface--caching-retry-circuit-breaking).

## Proxy layanan — RPC bertipe {#service-proxies--typed-rpc}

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

Proxy tersebut adalah `Proxy` yang menyelesaikan setiap akses properti menjadi
panggilan RPC terhadap layanan yang dinamai. Tidak diperlukan pembuatan kode
(code generation) — file `.d.ts` bersama Anda sudah cukup.

### Deskriptor layanan {#service-descriptor}

```typescript
const desc = await client.getServiceDescriptor('users');
// desc.methods, desc.subscriptions, desc.types, ...
```

Berguna untuk membangun UI generik yang menginspeksi layanan saat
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

Setiap middleware memiliki `priority` — nilai yang lebih rendah berjalan
lebih dulu di dalam tahapnya.

### Middleware bawaan {#built-in-middleware}

Semua middleware bawaan adalah **fungsi pabrik** (`create*`):

| Middleware | Tahap | Tujuan |
| ---------- | ----- | ------ |
| `createAuthMiddleware` | pre | Menyematkan `Authorization: Bearer ...` dari penyedia token |
| `createLoggingMiddleware` | pre + post + error | Pencatatan request/response terstruktur |
| `createTimingMiddleware` | pre + post | Metrik durasi per panggilan |
| `createErrorTransformMiddleware` | error | Menormalisasi error transpor ke bentuk yang konsisten |
| `createCsrfMiddleware` | pre | Menyematkan header double-submit CSRF (mode cookie) |

> **Tidak ada** middleware retry, cache, atau circuit-breaker.
> Retry adalah opsi `HttpClient`; caching dan circuit breaking
> berada di [antarmuka HTTP
> fluent](#fluent-http-interface--caching-retry-circuit-breaking).
> Lihat [Middleware → Bukan middleware](./middleware.md#not-middleware).

```typescript
import {
  createAuthMiddleware,
  createLoggingMiddleware,
} from '@omnitron-dev/netron-browser';

client.use(createAuthMiddleware({ tokenProvider: { getToken: () => localStorage.getItem('token') } }));
client.use(createLoggingMiddleware({ logRequestPayload: false }));
```

### Middleware kustom {#custom-middleware}

Middleware adalah fungsi `(ctx, next) => Promise<void>` biasa;
daftarkan dengan `client.use(fn, config?, stage?)`:

```typescript
import {
  type MiddlewareFunction,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser';

const timingMiddleware: MiddlewareFunction = async (ctx, next) => {
  const start = performance.now();
  try {
    await next();
  } finally {
    console.debug(`${ctx.service}.${ctx.method}`, performance.now() - start, 'ms');
  }
};

client.use(timingMiddleware, { name: 'timing', priority: 100 }, MiddlewareStage.POST_RESPONSE);
```

Lihat [Middleware](./middleware.md) untuk bentuk konteks lengkap,
tahap, dan aturan pendaftaran.

## Antarmuka HTTP fluent — caching, retry, circuit breaking {#fluent-http-interface--caching-retry-circuit-breaking}

Untuk panggilan transpor HTTP, Anda dapat memilih menggunakan **antarmuka fluent**
yang menambahkan caching per panggilan, retry, deduplikasi, timeout, dan
lainnya — tanpa menyentuh pipeline middleware. Antarmuka ini diakses
melalui `queryFluentInterface<T>(...)` milik peer HTTP (khusus transpor
HTTP; tidak tersedia melalui WebSocket):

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
mengembalikan proxy yang dapat dikonfigurasi; akses metode melalui `.api`
(atau panggil langsung pada proxy) untuk mengeksekusi. Konfigurasi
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

`HttpCacheManager` bersama dapat dipasang ke peer sehingga setiap
antarmuka fluent yang dibuatnya menggunakan cache + statistik yang sama — dan
agar Anda dapat membatalkan validasi berdasarkan **tag** (bentuk array dari
`invalidate()` mencocokkan tag, bukan key):

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **Catatan:** Opsi `http.caching` / `http.cacheTTL` pada `createClient`
> saat ini tidak aktif — `HttpClient` dasar tidak melakukan
> caching. Gunakan antarmuka fluent (atau cache query milik netron-react —
> lihat [Caching](./caching.md)) untuk caching respons.

`LRUCache` (dari `@omnitron-dev/netron-browser/utils`) adalah utilitas
cache terbatas serbaguna — bukan middleware cache
permintaan.

### Retry & circuit breaking {#retry--circuit-breaking}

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

Circuit breaking dikonfigurasi pada `RetryManager` melalui
`CircuitBreakerOptions` dan dipasang ke peer:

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

Ketika breaker terbuka, panggilan langsung gagal (fail fast) dengan `TitanError`
(`code: ErrorCode.SERVICE_UNAVAILABLE`, pesan
`"Circuit breaker is open"`) hingga waktu cooldown berlalu; setelah
cooldown satu probe dijalankan dan keberhasilan akan menutup breaker. Tidak
ada kelas `CircuitOpenError` — periksa `e.code ===
ErrorCode.SERVICE_UNAVAILABLE`.

## Autentikasi {#authentication}

Kelas yang sebenarnya adalah **`AuthenticationClient`** (dari
`@omnitron-dev/netron-browser`) — tidak ada `AuthManager`.
Buat satu instance, pasang ke klien transpor, lalu kendalikan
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
- **Auto-refresh** — menjadwalkan pembaruan sebelum kedaluwarsa melalui
  `refreshConfig`; `refreshToken()` menggabungkan panggilan yang bersamaan.
- **Sinkronisasi lintas tab** — masuk / keluar di satu tab menyebar
  ke semua tab yang terbuka (melalui event `storage`).
- **Timeout ketidakaktifan** — `clearAuth()` otomatis setelah N ms tanpa
  aktivitas (`inactivityConfig`).
- **Event** — `auth.on('authenticated' | 'token-refreshed' |
  'unauthenticated' | 'error' | 'inactivity', cb)`.

Baca token saat ini dengan `auth.getToken()` (sinkron,
`string | undefined`) dan periksa status dengan
`auth.isAuthenticated()`. Untuk referensi lengkap — backend penyimpanan,
transpor token, mode cookie — lihat
[Autentikasi](./auth.md).

## Klien multi-backend {#multi-backend-client}

Ketika aplikasi berkomunikasi dengan beberapa server Netron — misalnya, satu untuk
identitas, satu untuk media, satu untuk analitik — bungkus masing-masing dalam
`BackendClient` dan gabungkan dalam pool:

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

Pola string mencocokkan berdasarkan awalan (prefix), bukan sebagai glob; `RegExp`
mencakup apa pun yang lebih kompleks. Panggilan yang tidak cocok dengan aturan apa
pun akan diteruskan ke `defaultBackend` alih-alih melempar error.

### Pemeriksaan kesehatan {#health-checks}

`enableHealthChecks` (nonaktif secara default) dan `healthCheckInterval`
(30 detik) membuat pool melakukan polling ke backend-nya. Tidak ada yang mengalihkan
rute dari backend yang tidak sehat — tidak ada peta failover dan tidak ada
kebijakan `onUnhealthy`; panggilan ke backend yang sedang mati akan gagal seperti
panggilan lainnya.

→ [Multi-backend](./multi-backend.md) untuk perutean, autentikasi
per backend, dan provider React.

## Error {#errors}

Subkelas `TitanError` sisi server tiba sebagai kelas yang sama di
klien — format wire mempertahankan nama konstruktor dan
`code`:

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
| `@omnitron-dev/netron-browser` | Semuanya, termasuk `AuthenticationClient` serta helper penyimpanan token + transpor |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | Hanya `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | Hanya `WebSocketClient` |
| `@omnitron-dev/netron-browser/middleware` | Semua middleware bawaan |
| `@omnitron-dev/netron-browser/packet` | Helper format wire (jarang digunakan langsung) |
| `@omnitron-dev/netron-browser/errors` | Cermin hierarki `TitanError` |
| `@omnitron-dev/netron-browser/utils` | Parsing URL, normalisasi header, `LRUCache` |
| `@omnitron-dev/netron-browser/types` | Semua tipe publik |

Tidak ada subpath `/core`, `/core-tasks`, `/transport`, atau `/routing` — baris-baris
tersebut menggambarkan tata letak yang tidak dimiliki paket ini, dan import yang
mengikuti salah satunya akan gagal diselesaikan. Apa yang disebutkan di sana berada
di root atau di bawah `/client`. `AuthenticationClient` juga berada di root, bukan
di bawah subpath `/auth`.

## Karakteristik performa {#performance-characteristics}

| Operasi | Biaya |
| ------- | ----- |
| RPC HTTP melalui LAN | 0.5–2 ms |
| RPC WebSocket setelah terhubung | 0.1–0.5 ms |
| Rekoneksi WS dari kondisi dingin | 100 ms – 1 detik (bergantung pada backoff) |
| Panggilan ter-cache (LRU hit) | ~0.01 ms (tanpa jaringan) |
| Overhead middleware per panggilan | ~0.05 ms per middleware terdaftar |
| Akses proxy | ~0.01 ms per pembacaan properti |

Bundel: ~20–30 kB ter-gzip untuk import root. Import subpath
dapat mengirimkan hanya transpor yang Anda gunakan (khusus HTTP: ~12 kB).

## Contoh {#examples}

Paket ini menyertakan contoh yang dapat dijalankan di
`packages/netron-browser/examples/` yang mencakup:

- Penggunaan HTTP dasar
- Langganan (subscription) WebSocket
- Alur autentikasi
- Perutean multi-backend
- Middleware kustom

## Praktik terbaik {#best-practices}

- **Gunakan proxy layanan, bukan `invoke` mentah.** Tipe mengalir secara otomatis;
  refaktor tetap aman.
- **Satu klien per backend.** Jangan buat ulang pada setiap render —
  perlakukan klien sebagai singleton berumur panjang.
- **Pasang `AuthenticationClient` sekali saja.** Sinkronisasi lintas tab memerlukan
  satu instance tunggal untuk berbagi status melalui event `storage`.
- **Cache pembacaan idempoten, bukan penulisan.** Mutasi harus
  membatalkan validasi berdasarkan tag, bukan melakukan caching.
- **Circuit breaker sebelum retry.** `RetryManager` yang dikonfigurasi
  dengan `circuitBreaker` memeriksa breaker sebelum setiap percobaan,
  sehingga breaker yang terbuka mencegah loop retry membombardir
  backend yang mati.
- **Tetapkan `timeout`** secara eksplisit. Default fetch browser pada dasarnya
  tanpa timeout; munculkan sebagai `TimeoutError` untuk UX klien
  yang bersih.
- **Batasi rekoneksi.** `maxReconnectAttempts` mencegah tab
  terus mencoba terhubung selamanya setelah gangguan permanen.

## Anti-pola {#anti-patterns}

- **Menyimpan token di cookie + localStorage.** Pilih salah satu. Konteks
  lintas situs lebih baik menggunakan cookie HttpOnly; aplikasi situs yang sama
  lebih baik menggunakan localStorage + `AuthenticationClient`.
- **Klien baru per panggilan.** Menggagalkan caching, merusak rekoneksi WS,
  dan memboroskan koneksi.
- **Menangkap `Error` secara umum.** Menghilangkan `code` yang bertipe;
  selalu periksa `instanceof TitanError`.
- **Menumpuk opsi `retry` `HttpClient` dengan `.retry(...)` fluent.**
  Retry ganda memperbesar beban kegagalan; pilih satu
  lapisan saja.
- **`maxReconnectAttempts: Infinity`.** Server yang benar-benar mati
  akan terus menerima koneksi terbuka dari setiap tab selamanya.

## Lihat juga {#see-also}

- [netron-react](./react.md) — hook React yang dibangun di atas klien ini
- [Titan / Netron](../../titan/netron.md) — sisi server
- [Titan / Katalog error](../../titan/modules/errors-catalog.mdx) — error bertipe
- [Prism](../prism/index.md) — komponen UI yang berpasangan dengan klien ini
