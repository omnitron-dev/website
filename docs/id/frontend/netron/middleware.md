---
sidebar_position: 5
id: "id/frontend/netron/middleware"
slug: "/id/docs/frontend/netron/middleware"
title: "Pipeline Middleware"
description: "Pipeline middleware tiga tahap, middleware bawaan, dan middleware kustom."
locale: "id"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "18ff2a1c752fa0cf"
---

# Pipeline Middleware {#middleware}

Pipeline middleware berjalan di sekitar setiap pemanggilan RPC —
autentikasi, logging, pengukuran waktu (*timing*), transformasi error, CSRF, dan hook kustom.
Tiga tahap, dengan prioritas di dalam masing-masing tahap.

Middleware di `@omnitron-dev/netron-browser` adalah **fungsi
factory yang mengembalikan `MiddlewareFunction`** — tidak ada
kelas middleware. Anda mendaftarkannya pada `HttpClient` atau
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

| Tahap | Konstanta | Waktu Eksekusi | Penggunaan Umum |
| ----- | -------- | ---- | ------------ |
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | Sebelum pemanggilan transport | Menyematkan header autentikasi, menyematkan token CSRF, memulai pengukuran waktu |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | Setelah pemanggilan transport berhasil | Mencatat/mengukur respons, membaca header respons |
| `error` | `MiddlewareStage.ERROR` | Setelah transport melempar error | Refresh token dan coba ulang (autentikasi), transformasi error |

Di dalam satu tahap, nilai `priority` yang lebih rendah berjalan lebih dulu (default `100`). Tahap
error menjalankan middleware error Anda; pada transport HTTP,
middleware yang memberi sinyal coba ulang autentikasi akan memicu tepat **satu**
kali pengiriman ulang permintaan (lihat
[`createAuthErrorMiddleware`](#createautherrormiddleware)).

> Retry, caching, dan circuit-breaking **bukan** middleware di
> paket ini — lihat [Bukan middleware](#not-middleware).

## Bentuk middleware {#middleware-shape}

Middleware adalah fungsi biasa: `(ctx, next) => …`. Panggil
`await next()` untuk menjalankan sisa rantai (*chain*).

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

Konteks (`ClientMiddlewareContext`):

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

Konfigurasi per middleware (`MiddlewareConfig`, semuanya opsional kecuali
`name`):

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
dan mengembalikan `this` (dapat dirangkai). Tersedia pada `HttpClient` dan
`WebSocketClient`. `stage` memiliki nilai default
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

Atau bangun pipeline terlebih dahulu lalu teruskan sebagai opsi. Opsi `middleware`
adalah **satu** `IMiddlewareManager` (sebuah instance `MiddlewarePipeline`)
— **bukan array**:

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
opsi middleware. Untuk mendaftarkan middleware, buat
`HttpClient` atau `WebSocketClient` secara langsung dan gunakan `.use(...)` (atau
opsi pipeline `middleware` di atas).

## Middleware bawaan {#built-in-middleware}

Sebagian besar fungsi factory dapat diimpor dari root paket
(`@omnitron-dev/netron-browser`). Dua helper **error** autentikasi
hanya berada di subpath `/middleware` — hal tersebut dicatat langsung pada bagiannya.

### `createAuthMiddleware` {#createauthmiddleware}

Menyematkan token autentikasi ke permintaan keluar pada tahap **pre-request**.
`tokenProvider` wajib diisi; selebihnya bersifat opsional.
Strategi `transport` (bearer / cookie / hybrid) dapat diberikan
untuk mode cookie T#176; jika diabaikan, transport bearer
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
| ------ | ------- | ----- |
| `tokenProvider` | — | **Wajib.** `{ getToken(): string \| null \| Promise<string \| null>; getTokenType?(): string }` |
| `transport` | bearer (disintesis) | Strategi `IClientTokenTransport`; mode cookie/hybrid menetapkan `credentials: 'include'` |
| `headerName` | `'Authorization'` | Khusus mode bearer lama; diabaikan saat `transport` diberikan |
| `tokenPrefix` | `'Bearer '` | Khusus mode bearer lama; diabaikan saat `transport` diberikan |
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

Middleware tahap **error** yang menangani kegagalan autentikasi: pada status 401
middleware ini me-refresh token melalui `AuthenticationClient` dan memberi sinyal
coba ulang (transport HTTP mengirim ulang satu kali); status 403 dan 429 diteruskan
melalui callback. Daftarkan pada tahap `ERROR`.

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
| ------ | ------- | ----- |
| `authClient` | — | **Wajib.** `AuthenticationClient` yang digunakan untuk refresh |
| `onSessionExpired` | — | Dipanggil pada 401 saat refresh gagal |
| `onAccessDenied` | — | Dipanggil pada 403 dengan `{ service, method, userId?, requiredPermissions?, details? }` |
| `onRateLimited` | — | Dipanggil pada 429 dengan `retryAfter` dalam detik |
| `maxRetries` | `1` | Jumlah maksimum percobaan refresh dan coba ulang |
| `retryStatusCodes` | `[401]` | Kode status yang memicu refresh+coba ulang |
| `emitEvents` | `true` | Memancarkan event pada klien autentikasi |

Tersedia juga bentuk singkatnya (*shorthand*):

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
`errorStatus(error)`, `isAuthError(error)`, dan `isRateLimitError(error)`
(`errorStatus` dan `isAuthError` juga diekspor ulang dari
`@omnitron-dev/prism/netron`), serta konstanta nama event `AuthErrorEvents`
yang dipancarkan saat `emitEvents: true`.

### `createLoggingMiddleware` {#createloggingmiddleware}

Mencatat log permintaan, respons, dan error. Membungkus ketiga tahap
di sekitar `next()`.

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
| ------ | ------- | ----- |
| `logger` | `new ConsoleLogger()` | `Logger` apa pun (`debug`/`info`/`warn`/`error`) |
| `requestLogLevel` | `'info'` | `LogLevel` |
| `responseLogLevel` | `'info'` | `LogLevel` |
| `errorLogLevel` | `'error'` | `LogLevel` |
| `logRequestPayload` | `false` | Menyertakan `ctx.args` — hindari di produksi |
| `logResponsePayload` | `false` | Menyertakan `ctx.response.data` |
| `skipServices` / `skipMethods` | `[]` | Daftar pengecualian |

Turut diekspor: antarmuka `Logger`, kelas `ConsoleLogger`, dan
tipe `LogLevel`.

### `createTimingMiddleware` {#createtimingmiddleware}

Mengukur durasi pemanggilan melalui API `performance`, mencatatnya ke
kolektor, dan dapat menandai pemanggilan yang lambat.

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
| ------ | ------- | ----- |
| `collector` | — | `MetricsCollector`; `InMemoryMetricsCollector` tersedia |
| `onMeasure` | — | `(metrics: PerformanceMetrics) => void` per pemanggilan |
| `slowThreshold` | — | Ambang batas ms untuk callback permintaan lambat |
| `onSlowRequest` | console.warn | Dipanggil saat `duration > slowThreshold` |
| `skipServices` / `skipMethods` | `[]` | Daftar pengecualian |

Turut diekspor: tipe `MetricsCollector` / `PerformanceMetrics` dan
`InMemoryMetricsCollector` (root paket). Untuk mengamati entri
`performance.measure` yang dipancarkan, tersedia juga `createPerformanceObserver(cb)`,
yang hanya diekspor dari subpath `/middleware`
(`@omnitron-dev/netron-browser/middleware`), bukan dari root paket.

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

Middleware tahap **error** yang menormalkan error yang dilempar menjadi
bentuk `NormalizedError` yang konsisten dan (secara opsional) memetakan kode error menjadi
pesan yang ramah pengguna.

```typescript
import {
  createErrorTransformMiddleware,
  CommonErrorMessages,
} from '@omnitron-dev/netron-browser';

client.use(createErrorTransformMiddleware({
  errorMessages: CommonErrorMessages,
  includeStack:  false,
  onError: (normalized) => Sentry.captureException(normalized),
}));
```

| Opsi | Default | Catatan |
| ------ | ------- | ----- |
| `transformer` | `defaultErrorTransformer` | `(error, { service, method, transport }) => NormalizedError \| Error` |
| `onError` | — | Dipanggil dengan error yang telah dinormalkan |
| `includeStack` | `true` | Menyertakan `error.stack` |
| `includeContext` | `true` | Menyertakan `service` / `method` |
| `errorMessages` | `{}` | Peta kode error → pesan |
| `skipServices` / `skipMethods` | `[]` | Daftar pengecualian |

Turut diekspor: `defaultErrorTransformer`, `CommonErrorMessages`,
serta guard `isRetryableError`, `isClientError`,
`isServerError`.

### `createCsrfMiddleware` {#createcsrfmiddleware}

Middleware pre-request untuk autentikasi mode cookie (T#176). Membaca
cookie CSRF dan mengirimkannya kembali di header `X-CSRF-Token`
(*double-submit*). Tidak melakukan apa pun di luar browser atau sebelum cookie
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
| ------ | ------- | ----- |
| `cookieName` | `'omni_csrf'` | Cookie CSRF yang dibaca |
| `headerName` | `'X-CSRF-Token'` | Header tempat menyalin nilainya |
| `skipMethods` | `[]` | Pasangan `service.method` yang dikecualikan oleh server |

Daftarkan middleware ini bersama `createAuthMiddleware` saat menggunakan
transport token cookie; mode bearer tidak memerlukannya.

## Middleware kustom {#custom-middleware}

Fungsi `(ctx, next)` apa pun dapat digunakan. Baca/tulis `ctx.request.headers`
sebelum `next()`; periksa `ctx.response` / `ctx.error` setelahnya.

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

**Penandaan error untuk Sentry** (daftarkan pada tahap `ERROR`):

```typescript
import { MiddlewareStage } from '@omnitron-dev/netron-browser';

const sentryMiddleware: MiddlewareFunction = async (ctx, next) => {
  try {
    await next();
  } catch (error) {
    Sentry.withScope((scope) => {
      scope.setTag('rpc.service', ctx.service);
      scope.setTag('rpc.method',  ctx.method);
      scope.setContext('rpc', { args: ctx.args });
      Sentry.captureException(error);
    });
    throw error;                   // re-throw
  }
};

client.use(sentryMiddleware, { name: 'sentry', priority: 200 }, MiddlewareStage.ERROR);
```

**Batasi ke layanan/metode tertentu** melalui konfigurasi:

```typescript
client.use(myMiddleware, {
  name: 'mutations-only',
  methods: /\.(create|update|delete)$/,
});
```

## Aturan pengurutan {#ordering-rules}

Di dalam satu tahap, nilai `priority` yang lebih rendah berjalan lebih dulu (default `100`).
Middleware dengan cakupan layanan dan metode digabungkan dengan middleware
global, lalu seluruh rangkaian diurutkan ulang berdasarkan prioritas. Contoh urutan
umum:

| Tahap | Prioritas | Middleware | Alasan |
| ----- | -------- | ---------- | --- |
| pre-request | 10 | Auth | Menyematkan token sebelum transport |
| pre-request | 20 | CSRF | Menyematkan header CSRF (mode cookie) |
| pre-request | 30 | Timing (mulai) | Mengukur durasi keseluruhan pemanggilan |
| pre-request | 50 | Tenant / konteks | Atribut permintaan lainnya |
| post-response | 30 | Logging | Log akhir |
| post-response | 50 | Timing (catat) | Mencatat latensi |
| error | 10 | Penangan error Auth | Refresh + coba ulang pada 401 |
| error | 100 | Transformasi error | Menormalkan error yang dilempar |
| error | 200 | Sentry | Melaporkan, lalu melempar ulang |

## Bukan middleware {#not-middleware}

Beberapa kapabilitas yang *terlihat* seperti middleware dikonfigurasi
di tempat lain dalam paket ini — jangan mencari fungsi factory middleware
untuk kapabilitas tersebut.

### Retry — opsi `HttpClient` {#retry--an-httpclient-option}

Percobaan ulang permintaan (*request retry*) **bukan** middleware. Fitur ini adalah
opsi bawaan `HttpClient`: setel `retry: true` dan `maxRetries`. Backoff
bersifat eksponensial (`2^n × 1000ms`) dan hanya berlaku untuk **transport
HTTP saja**.

```typescript
const client = new HttpClient({
  url: 'https://api.example.com',
  retry: true,
  maxRetries: 3,   // default 3 when retry is enabled
});
```

Lihat [Klien browser](./browser.md) untuk daftar lengkap opsi klien.

### Circuit-breaking & caching — antarmuka HTTP fluent {#circuit-breaking--caching--the-fluent-http-interface}

Circuit-breaking dan caching respons berada di **antarmuka HTTP
fluent tingkat lanjut** (`HttpRemotePeer` / `FluentInterface`,
antarmuka yang sama dengan `@omnitron-dev/netron-http-core`), bukan di dalam
pipeline middleware:

- **Caching** — `HttpCacheManager`, `CacheOptions` (dan
  builder fluent per pemanggilan `.cache({ ... })`).
- **Circuit breaking** — `CircuitBreakerOptions`.
- **Retry fluent** — `RetryOptions` dengan field `attempts`
  (misalnya `.retry({ attempts: 3 })`). Perhatikan bahwa field `attempts` ini adalah
  opsi retry *fluent* — tidak terkait dengan opsi
  `retry`/`maxRetries` pada `HttpClient` di atas, dan tidak
  ada middleware retry.

Semua ini diekspor dari root paket untuk penggunaan tingkat lanjut
(`HttpCacheManager`, `RetryManager`, `FluentInterface`,
`CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`). Dokumentasinya
dibahas bersama antarmuka fluent, bukan di sini.

## Praktik terbaik {#best-practices}

- **Selalu `await next()`.** Pemanggilan tanpa `await` (*fire-and-forget*) merusak urutan eksekusi dan
  menghilangkan respons/error.
- **Inisialisasi `ctx.request.headers` sebelum menulis.** Keduanya bisa bernilai
  `undefined` (`ctx.request ??= {}; ctx.request.headers ??= {}`).
- **Lempar ulang error di middleware error** kecuali Anda benar-benar memulihkannya —
  menelan error akan menyembunyikan kegagalan.
- **Beri nama middleware Anda.** `config.name` muncul dalam
  metrik per middleware pada pipeline (`getMetrics()`).
- **Jangan mencatat log payload di produksi.** Nonaktifkan `logRequestPayload`,
  atau gunakan `skipServices` / `skipMethods` untuk pemanggilan sensitif.

## Lihat juga {#see-also}

- [Klien browser](./browser.md) — opsi `HttpClient` termasuk `retry` / `maxRetries`
- [Autentikasi](./auth.md) — `AuthenticationClient`, transport token, mode cookie
- [Penanganan error](./errors.md) — tipe dan kode error
- [Transport](./transports.md) — lapisan yang dibungkus oleh middleware
