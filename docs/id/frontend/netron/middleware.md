---
sidebar_position: 5
id: "id/frontend/netron/middleware"
slug: "/id/docs/frontend/netron/middleware"
title: "Perantara (Middleware)"
description: "Pipeline middleware tiga tahap, bawaan, dan middleware kustom."
locale: "id"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "dac719923927a666"
---

# Middleware {#middleware}

Pipeline middleware berjalan di sekitar setiap pemanggilan RPC —
autentikasi, logging, pengukuran waktu, transformasi error, CSRF, dan hook kustom.
Tiga tahap, dengan prioritas di dalam masing-masing tahap.

Middleware di `@omnitron-dev/netron-browser` adalah **fungsi
factory yang mengembalikan `MiddlewareFunction`** — tidak ada
class middleware. Anda mendaftarkannya pada `HttpClient` atau
`WebSocketClient` (bukan pada `NetronClient` — lihat
[Mendaftarkan middleware](#registering-middleware)).

## Pipeline tiga tahap {#three-stage-pipeline}

```mermaid
flowchart LR
  Inv["client.invoke(...)"] --> Pre[pre-request stage]
  Pre --> Send[transport.send]
  Send -- ok --> Post[post-response stage]
  Send -- throws --> Err[error stage]
  Post --> Out[return value]
  Err --> Out
```

| Tahap | Konstanta | Waktu Eksekusi | Penggunaan umum |
| ----- | --------- | -------------- | --------------- |
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | Sebelum pemanggilan transport | Melampirkan header auth, melampirkan token CSRF, memulai pengukuran waktu |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | Setelah pemanggilan transport berhasil | Mencatat/mengukur respons, membaca header respons |
| `error` | `MiddlewareStage.ERROR` | Setelah transport melempar error | Refresh-token-dan-coba-lagi (auth), mentransformasi error |

Di dalam suatu tahap, nilai `priority` yang lebih rendah dijalankan terlebih dahulu (default `100`). `HttpClient` dan
`WebSocketClient` mengeksekusi `PRE_REQUEST`, pemanggilan transport, `POST_RESPONSE`,
dan `ERROR` sebagai **lintasan pipeline yang terpisah** — middleware `PRE_REQUEST` tidak
membungkus permintaan jaringan dalam `try { await next(); } catch`, dan pada
tahap `ERROR`, `ctx.error` sudah terisi sementara `next()` tidak melempar error
(pengecualian yang dilempar di dalam middleware `ERROR` ditangkap oleh `HttpClient` untuk
mempertahankan error transport asli). Pada transport HTTP, middleware tahap `ERROR` yang memberi sinyal percobaan ulang auth
memicu paling banyak **satu** pengiriman ulang permintaan ketika sesi `auth:revision`
tidak berubah **dan** server mengembalikan amplop Titan 401 pra-RPC yang eksplisit
(tanpa `id`, `success`, atau `data`) atau pemanggilan tersebut ditandai
`idempotent: true`. Respons HTTP 401 kosong atau kegagalan RPC memerlukan
`idempotent: true`, dan error yang dilempar di dalam middleware `POST_RESPONSE` tidak akan pernah
memutar ulang RPC yang berhasil (lihat
[`createAuthErrorMiddleware`](#createautherrormiddleware)).

> Retry, caching, dan circuit-breaking **bukan** middleware di
> paket ini — lihat [Bukan middleware](#not-middleware).

## Bentuk middleware {#middleware-shape}

Middleware adalah fungsi biasa: `(ctx, next) => …`. Panggil
`await next()` untuk menjalankan sisa rantai.

```typescript
import type {
  MiddlewareFunction,
  ClientMiddlewareContext,
} from '@omnitron-dev/netron-browser';

// type MiddlewareFunction =
//   (ctx: ClientMiddlewareContext, next: () => Promise<void>)
//     => Promise<void> | void;

const myMiddleware: MiddlewareFunction = async (ctx, next) => {
  // ...before
  await next();
  // ...after
};
```

Konteksnya (`ClientMiddlewareContext`):

```typescript
interface ClientMiddlewareContext {
  service: string;
  method: string;
  args: any[];

  request?: {
    headers?: Record<string, string>;
    timeout?: number;
    metadata?: Record<string, any>;
    credentials?: RequestCredentials; // cookie/hybrid mode → 'include'
  };

  response?: {
    data?: any;
    headers?: Record<string, string>;
    metadata?: Record<string, any>;
  };

  error?: Error;                       // populated in the error stage

  timing: {
    start: number;
    end?: number;
    middlewareTimes: Map<string, number>;
  };

  metadata: Map<string, any>;          // shared state across middleware
  skipRemaining?: boolean;             // set to short-circuit the chain
  transport: 'http' | 'websocket';
}
```

Konfigurasi per middleware yang diteruskan ke `client.use(mw, config?, stage?)` adalah
`Partial<MiddlewareConfig>` (setiap field termasuk `name` bersifat opsional):

```typescript
interface MiddlewareConfig {
  name: string;                                       // for metrics/debug
  priority?: number;                                  // default 100; lower runs first
  condition?: (ctx: ClientMiddlewareContext) => boolean;
  onError?: (error: Error, ctx: ClientMiddlewareContext) => void;
  services?: string[] | RegExp;                       // restrict to services
  methods?: string[] | RegExp;                        // restrict to methods
}
```

## Mendaftarkan middleware {#registering-middleware}

`client.use(middleware, config?, stage?)` mendaftarkan middleware
dan mengembalikan `this` (dapat dirangkai/chainable). Tersedia di `HttpClient` dan
`WebSocketClient`. Nilai default `stage` adalah
`MiddlewareStage.PRE_REQUEST`.

```typescript
import { HttpClient } from '@omnitron-dev/netron-browser/client';
import {
  createAuthMiddleware,
  createLoggingMiddleware,
  StorageTokenProvider,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser';

const client = new HttpClient({ url: 'https://api.example.com' });

client
  .use(createAuthMiddleware({
    tokenProvider: new StorageTokenProvider(localStorage, 'token'),
  }))
  .use(createLoggingMiddleware({ logRequestPayload: true }));
```

Atau bangun pipeline di awal dan teruskan. Opsi `middleware`
adalah **satu** instance `IMiddlewareManager` (sebuah instance
`MiddlewarePipeline`) — **bukan array**:

```typescript
import {
  MiddlewarePipeline,
  createLoggingMiddleware,
  createTimingMiddleware,
} from '@omnitron-dev/netron-browser';

const pipeline = new MiddlewarePipeline();
pipeline.use(createLoggingMiddleware());
pipeline.use(createTimingMiddleware());

const client = new HttpClient({
  url: 'https://api.example.com',
  middleware: pipeline,
});
```

**`createClient()` / `NetronClient` tidak memiliki opsi middleware.** API
tingkat tinggi `createClient()` / `NetronClient` **tidak** mengekspos
opsi middleware. Untuk mendaftarkan middleware, buat instance
`HttpClient` atau `WebSocketClient` secara langsung dan gunakan `.use(...)` (atau
opsi pipeline `middleware` di atas).

## Middleware bawaan {#built-in-middleware}

Sebagian besar factory dapat diimpor dari root paket
(`@omnitron-dev/netron-browser`). Dua helper **error** auth
hanya tersedia di subpath `/middleware` — hal tersebut dicatat secara langsung pada bagiannya.

### `createAuthMiddleware` {#createauthmiddleware}

Melampirkan token auth ke permintaan keluar pada tahap
**pre-request**. `tokenProvider` wajib diisi; selebihnya bersifat opsional.
Strategi `transport` (bearer / cookie / hybrid) dapat diberikan
untuk mode cookie T#176; jika dihilangkan, transport bearer akan
disintesis dari opsi lama `headerName` / `tokenPrefix`.

```typescript
import {
  createAuthMiddleware,
  StorageTokenProvider,
  SimpleTokenProvider,
} from '@omnitron-dev/netron-browser';

client.use(createAuthMiddleware({
  tokenProvider: new StorageTokenProvider(localStorage, 'access_token'),
  // headerName:  'Authorization',  // default
  // tokenPrefix: 'Bearer ',        // default
  skipServices: ['public'],
  skipMethods:  ['auth@1.0.0.signin'],
}));
```

| Opsi | Default | Catatan |
| ---- | ------- | ------- |
| `tokenProvider` | — | **Wajib.** `{ getToken(): string \| null \| Promise<string \| null>; getTokenType?(): string }` |
| `transport` | bearer (disintesis) | Strategi `IClientTokenTransport`; cookie/hybrid menyetel `credentials: 'include'` |
| `headerName` | `'Authorization'` | Khusus bearer lama; diabaikan saat `transport` diberikan |
| `tokenPrefix` | `'Bearer '` | Khusus bearer lama; diabaikan saat `transport` diberikan |
| `skipServices` | `[]` | Nama layanan yang dilewati |
| `skipMethods` | `[]` | Pasangan `service.method` yang dilewati |

Helper penyedia token:

- `SimpleTokenProvider(token | () => string | null)` — membungkus
  string statis atau fungsi getter.
- `StorageTokenProvider(storage, key)` — membaca dari
  `localStorage` / `sessionStorage`.

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> Impor dari **subpath `/middleware`** —
> `@omnitron-dev/netron-browser/middleware`. Kedua helper ini
> tidak diekspor ulang dari root paket.

Middleware tahap **error** yang menangani kegagalan auth: pada status 401,
ia memverifikasi bahwa `auth:revision` masih cocok dengan `authClient.getSessionRevision()`
baik sebelum maupun sesudah `refreshToken()` (sehingga 401 usang dari sesi sebelumnya
tidak pernah menghapus atau mencoba ulang ke sesi yang lebih baru) lalu memberi sinyal coba lagi. Transport HTTP
mengirim ulang satu kali hanya jika kegagalannya berupa amplop Titan 401 pra-RPC yang eksplisit
atau pemanggilan menyertakan `idempotent: true` (respons HTTP 401 kosong
dan error RPC memerlukan `idempotent: true`, dan kegagalan `POST_RESPONSE` tidak pernah
memutar ulang pemanggilan yang sudah berkomitmen). Status 403 dan 429 diteruskan melalui callback (menggunakan
jendela `retryAfterMs` / `Retry-After` yang di-parse pada 429/503). Daftarkan pada tahap
`ERROR`.

```typescript
import { AuthenticationClient } from '@omnitron-dev/netron-browser';
import {
  createAuthErrorMiddleware,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser/middleware';

const authClient = new AuthenticationClient({ autoRefresh: true });

client.use(
  createAuthErrorMiddleware({
    authClient,
    onSessionExpired: () => { window.location.href = '/login'; },
    onAccessDenied:   (details) => showNotification(details),
    onRateLimited:    (retryAfter) => warn(`Retry after ${retryAfter}s`),
    maxRetries: 1,
  }),
  { name: 'auth-error-handler', priority: 10 },
  MiddlewareStage.ERROR,
);
```

| Opsi | Default | Catatan |
| ---- | ------- | ------- |
| `authClient` | — | **Wajib.** `AuthenticationClient` yang digunakan untuk refresh |
| `onSessionExpired` | — | Dipanggil pada 401 saat refresh gagal |
| `onAccessDenied` | — | Dipanggil pada 403 dengan `{ service, method, userId?, requiredPermissions?, details? }` |
| `onRateLimited` | — | Dipanggil pada 429 dengan `retryAfter` detik |
| `maxRetries` | `1` | Maksimum percobaan refresh-dan-coba-lagi |
| `retryStatusCodes` | `[401]` | Kode yang memicu refresh+coba lagi |
| `emitEvents` | `true` | Memancarkan event pada klien auth |

Tersedia juga versi ringkas (shorthand):

```typescript
import { createSimpleAuthErrorMiddleware } from '@omnitron-dev/netron-browser/middleware';

client.use(
  createSimpleAuthErrorMiddleware(authClient, {
    onSessionExpired: () => { window.location.href = '/login'; },
  }),
  undefined,
  MiddlewareStage.ERROR,
);
```

Subpath `/middleware` juga mengekspor helper klasifikasi
`errorStatus(error)` (yang memeriksa `TitanError.responseStatus` sebelum `httpStatus`
yang dipetakan), `isAuthError(error)` dan `isRateLimitError(error)`
(`errorStatus` dan `isAuthError` juga diekspor ulang dari
`@omnitron-dev/prism/netron`), serta konstanta nama event `AuthErrorEvents`
yang dipancarkan saat `emitEvents: true`.

### `createLoggingMiddleware` {#createloggingmiddleware}

Mencatat metadata permintaan, respons, atau error bergantung pada tahap tempatnya
didaftarkan. Karena `PRE_REQUEST`, pengiriman transport, `POST_RESPONSE`, dan
`ERROR` berjalan sebagai lintasan pipeline yang terpisah, mendaftarkannya di `PRE_REQUEST` akan mencatat log
sebelum transmisi (dan tidak mencakup latensi transport); daftarkan handler
terpisah atau teruskan ke `POST_RESPONSE` / `ERROR` sesuai kebutuhan.

```typescript
import {
  createLoggingMiddleware,
  ConsoleLogger,
} from '@omnitron-dev/netron-browser';

client.use(createLoggingMiddleware({
  logger: new ConsoleLogger('[netron]'),
  logRequestPayload:  true,
  logResponsePayload: false,
}));
```

| Opsi | Default | Catatan |
| ---- | ------- | ------- |
| `logger` | `new ConsoleLogger()` | `Logger` apa pun (`debug`/`info`/`warn`/`error`) |
| `requestLogLevel` | `'info'` | `LogLevel` |
| `responseLogLevel` | `'info'` | `LogLevel` |
| `errorLogLevel` | `'error'` | `LogLevel` |
| `logRequestPayload` | `false` | Sertakan `ctx.args` — hindari di produksi |
| `logResponsePayload` | `false` | Sertakan `ctx.response.data` |
| `skipServices` / `skipMethods` | `[]` | Daftar lewati |

Turut diekspor: antarmuka `Logger`, class `ConsoleLogger`, dan
tipe `LogLevel`.

### `createTimingMiddleware` {#createtimingmiddleware}

Mengukur eksekusi tahap middleware melalui API `performance`, mencatat ke
collector, dan dapat menandai durasi yang lambat. Karena eksekusi transport berjalan di antara
lintasan `PRE_REQUEST` dan `POST_RESPONSE` alih-alih di dalam `next()` milik `PRE_REQUEST`,
gunakan `ctx.timing.start` di dalam handler `POST_RESPONSE` saat mengukur
latensi transport end-to-end.

```typescript
import {
  createTimingMiddleware,
  InMemoryMetricsCollector,
} from '@omnitron-dev/netron-browser';

const collector = new InMemoryMetricsCollector(1000);

client.use(createTimingMiddleware({
  collector,
  slowThreshold: 1000,
  onSlowRequest: (m) => console.warn('slow', m.service, m.method, m.duration),
  onMeasure:     (m) => analytics.record(m),
}));

collector.getAverageDuration('users', 'findById');
collector.getSlowestCalls(10);
```

| Opsi | Default | Catatan |
| ---- | ------- | ------- |
| `collector` | — | `MetricsCollector`; `InMemoryMetricsCollector` tersedia |
| `onMeasure` | — | `(metrics: PerformanceMetrics) => void` per pemanggilan |
| `slowThreshold` | — | Ambang batas ms untuk callback pemanggilan lambat |
| `onSlowRequest` | console.warn | Dipanggil saat `duration > slowThreshold` |
| `skipServices` / `skipMethods` | `[]` | Daftar lewati |

Turut diekspor: tipe `MetricsCollector` / `PerformanceMetrics` dan
`InMemoryMetricsCollector` (root paket). Untuk mengamati entri
`performance.measure` yang dipancarkan, tersedia juga `createPerformanceObserver(cb)`,
yang diekspor hanya dari subpath `/middleware`
(`@omnitron-dev/netron-browser/middleware`), bukan dari root paket.

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

Helper tahap **error** yang menormalisasi error menjadi bentuk
`NormalizedError` yang konsisten dan (secara opsional) memetakan kode ke pesan yang ramah pengguna.
Daftarkan pada `MiddlewareStage.ERROR` (perhatikan bahwa `HttpClient` dan
`WebSocketClient` menjalankan `ERROR` sebagai lintasan terpisah dengan `ctx.error` yang sudah disetel
alih-alih melempar dari `next()`, jadi periksa `ctx.error` secara langsung saat
menulis middleware tahap error kustom):

```typescript
import {
  createErrorTransformMiddleware,
  CommonErrorMessages,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser';

client.use(
  createErrorTransformMiddleware({
    errorMessages: CommonErrorMessages,
    includeStack:  false,
    onError: (normalized) => Sentry.captureException(normalized),
  }),
  undefined,
  MiddlewareStage.ERROR,
);
```

| Opsi | Default | Catatan |
| ---- | ------- | ------- |
| `transformer` | `defaultErrorTransformer` | `(error, { service, method, transport }) => NormalizedError \| Error` |
| `onError` | — | Dipanggil dengan error yang telah dinormalisasi |
| `includeStack` | `true` | Sertakan `error.stack` |
| `includeContext` | `true` | Sertakan `service` / `method` |
| `errorMessages` | `{}` | Peta kode error → pesan |
| `skipServices` / `skipMethods` | `[]` | Daftar lewati |

Turut diekspor: `defaultErrorTransformer`, `CommonErrorMessages`,
serta guard `isRetryableError`, `isClientError`, dan
`isServerError`.

### `createCsrfMiddleware` {#createcsrfmiddleware}

Middleware pra-permintaan untuk auth mode cookie (T#176). Membaca
cookie CSRF dan menyalinnya ke header `X-CSRF-Token`
(double-submit). Tidak melakukan apa-apa (no-op) di luar browser atau sebelum cookie
disetel.

```typescript
import { createCsrfMiddleware } from '@omnitron-dev/netron-browser';

client.use(createCsrfMiddleware({
  // cookieName: 'omni_csrf',   // default
  // headerName: 'X-CSRF-Token', // default
  skipMethods: ['auth@1.0.0.signin', 'auth@1.0.0.refresh'],
}));
```

| Opsi | Default | Catatan |
| ---- | ------- | ------- |
| `cookieName` | `'omni_csrf'` | Cookie CSRF yang dibaca |
| `headerName` | `'X-CSRF-Token'` | Header untuk menyalinnya |
| `skipMethods` | `[]` | Pasangan `service.method` yang dikecualikan oleh server |

Daftarkan ini bersama `createAuthMiddleware` saat menggunakan
transport token cookie; mode bearer tidak memerlukannya.

## Middleware kustom {#custom-middleware}

Fungsi `(ctx, next)` apa pun dapat digunakan. Baca/tulis `ctx.request.headers`
sebelum `next()`; periksa `ctx.response` / `ctx.error` sesudahnya.

```typescript
import type { MiddlewareFunction } from '@omnitron-dev/netron-browser';

const tenantMiddleware: MiddlewareFunction = async (ctx, next) => {
  if (!ctx.request) ctx.request = {};
  if (!ctx.request.headers) ctx.request.headers = {};
  ctx.request.headers['X-Tenant-ID'] = getCurrentTenant();
  await next();
};

client.use(tenantMiddleware, { name: 'tenant', priority: 50 });
```

### Pola yang berguna {#useful-patterns}

**Lewati transport saat cache hit** (setel `skipRemaining` dan
isi `ctx.response`):

```typescript
const cacheReadMiddleware: MiddlewareFunction = async (ctx, next) => {
  const key = `${ctx.service}.${ctx.method}:${JSON.stringify(ctx.args)}`;
  const hit = memoryCache.get(key);
  if (hit !== undefined) {
    ctx.response = { data: hit };
    ctx.skipRemaining = true;     // short-circuits the chain
    return;                        // do not call next()
  }
  await next();
};
```

**Penandaan error untuk Sentry** (daftarkan pada tahap `ERROR` dan periksa
`ctx.error` secara langsung — error transport dikirim melalui `ctx.error`, bukan
dilempar oleh `next()`):

```typescript
import { MiddlewareStage } from '@omnitron-dev/netron-browser';

const sentryMiddleware: MiddlewareFunction = async (ctx, next) => {
  if (ctx.error) {
    Sentry.withScope((scope) => {
      scope.setTag('rpc.service', ctx.service);
      scope.setTag('rpc.method',  ctx.method);
      scope.setContext('rpc', { args: ctx.args });
      Sentry.captureException(ctx.error);
    });
  }
  await next();
};

client.use(sentryMiddleware, { name: 'sentry', priority: 200 }, MiddlewareStage.ERROR);
```

**Batasi ke layanan/metode tertentu** melalui konfigurasi (`methods` mencocokkan
nama metode murni `ctx.method`, bukan `service.method`):

```typescript
client.use(myMiddleware, {
  name: 'mutations-only',
  methods: /^(create|update|delete)$/,
});
```

## Aturan pengurutan {#ordering-rules}

Di dalam suatu tahap, nilai `priority` yang lebih rendah dijalankan terlebih dahulu (default `100`).
Middleware dengan cakupan layanan dan metode digabungkan dengan middleware
global, lalu seluruh set diurutkan ulang berdasarkan prioritas. Urutan yang
umum digunakan:

| Tahap | Prioritas | Middleware | Alasan |
| ----- | --------- | ---------- | ------ |
| pre-request | 10 | Auth | Melampirkan token sebelum transport |
| pre-request | 20 | CSRF | Melampirkan header CSRF (mode cookie) |
| pre-request | 30 | Timing (mulai) | Mengukur batas pemanggilan |
| pre-request | 50 | Tenant / konteks | Atribut permintaan lainnya |
| post-response | 30 | Logging | Log akhir |
| post-response | 50 | Timing (catat) | Mencatat latensi |
| error | 10 | Penangan error auth | Refresh + coba lagi pada 401 |
| error | 100 | Transformasi error | Menormalisasi error yang dilempar |
| error | 200 | Sentry | Laporkan, lalu lempar ulang |

## Bukan middleware {#not-middleware}

Beberapa kapabilitas yang *terlihat* seperti middleware dikonfigurasi
di tempat lain dalam paket ini — jangan mencari factory middleware
untuk fitur-fitur tersebut.

### Retry — opsi `HttpClient` {#retry--an-httpclient-option}

Retry permintaan **bukan** middleware. Ini adalah opsi bawaan
`HttpClient`: atur `retry: true` dan `maxRetries`, lalu tandai setiap
pemanggilan yang dapat di-retry dengan `{ idempotent: true }` (`HttpClient` tidak pernah
melakukan retry otomatis pada pemanggilan non-idempoten). Backoff bersifat eksponensial
(`2^n × 1000ms`), mematuhi HTTP `429` / `503` `Retry-After` (`retryAfterMs`),
dan berlaku **hanya untuk transport HTTP**.

```typescript
const client = new HttpClient({
  url: 'https://api.example.com',
  retry: true,
  maxRetries: 3,   // default 3 when retry is enabled
});

// Only calls marked idempotent are retried on transient failures:
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

Lihat [Klien browser](./browser.md) untuk opsi klien selengkapnya.

### Circuit-breaking & caching — antarmuka HTTP fluent {#circuit-breaking--caching--the-fluent-http-interface}

Circuit-breaking dan caching respons berada di **antarmuka HTTP fluent
tingkat lanjut** (`HttpRemotePeer` / `FluentInterface`,
permukaan yang sama dengan `@omnitron-dev/netron-http-core`), bukan di
pipeline middleware:

- **Caching** — `HttpCacheManager`, `CacheOptions` (serta
  fluent builder per-pemanggilan `.cache({ ... })`).
- **Circuit breaking** — `CircuitBreakerOptions`.
- **Retry fluent** — `RetryOptions` dengan field `attempts`
  (misalnya `.retry({ attempts: 3 })`). Perhatikan bahwa field `attempts` ini
  adalah opsi retry *fluent* — tidak terkait dengan
  opsi `retry`/`maxRetries` pada `HttpClient` di atas, dan tidak ada
  middleware retry.

Semua ini diekspor dari root paket untuk penggunaan tingkat lanjut
(`HttpCacheManager`, `RetryManager`, `FluentInterface`,
`CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`). Semuanya
didokumentasikan bersama antarmuka fluent, bukan di sini.

## Praktik terbaik {#best-practices}

- **Selalu gunakan `await next()`.** Fire-and-forget merusak urutan eksekusi dan
  menghilangkan respons/error.
- **Inisialisasi `ctx.request.headers` sebelum menulis.** Keduanya bisa bernilai
  `undefined` (`ctx.request ??= {}; ctx.request.headers ??= {}`).
- **Lempar ulang error di middleware error** kecuali Anda benar-benar memulihkannya —
  menelan error akan menyembunyikan kegagalan.
- **Beri nama middleware Anda.** `config.name` muncul di
  metrik per-middleware milik pipeline (`getMetrics()`).
- **Jangan mencatat payload di produksi.** Pastikan `logRequestPayload` tetap
  nonaktif, atau gunakan `skipServices` / `skipMethods` untuk pemanggilan yang sensitif.

## Lihat juga {#see-also}

- [Klien browser](./browser.md) — opsi `HttpClient` termasuk `retry` / `maxRetries`
- [Autentikasi](./auth.md) — `AuthenticationClient`, transport token, mode cookie
- [Penanganan error](./errors.md) — tipe dan kode error
- [Transport](./transports.md) — apa yang dibungkus oleh middleware
