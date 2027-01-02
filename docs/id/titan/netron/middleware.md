---
sidebar_position: 3
id: "id/titan/netron/middleware"
slug: "/id/docs/titan/netron/middleware"
title: "Middleware RPC"
description: "Pembungkusan per panggilan untuk kebutuhan lintas-aspek."
locale: "id"
canonicalId: "titan/netron/middleware"
canonicalSha256: "e85bbfabd38ec128"
---

# Middleware RPC {#rpc-middleware}

Middleware RPC membungkus panggilan Netron melalui HTTP. Middleware ini berjalan di sisi
server, di sekitar proses dispatch. Gunakan untuk kebutuhan lintas-aspek (*cross-cutting concerns*)
yang berlaku secara seragam — pemeriksaan autentikasi, pembatasan laju (*rate limiting*), penelusuran (*tracing*), pencatatan log (*logging*), dan metrik.

Middleware adalah **fitur transpor HTTP**. Pipeline-nya berada di
`netron/transport/http/middleware/`, dan permukaan API yang sebenarnya adalah kelas
`MiddlewarePipeline` (`MiddlewarePipeline` di `netron/transport/http/middleware/pipeline.ts`) — tidak ada
antarmuka `INetronMiddleware` maupun metode `netron.use()`.
Transpor persisten (WebSocket / TCP / Unix) **tidak** menginstansiasi
pipeline ini. Transpor tersebut memanggil fungsi otorisasi pemanggilan (*invocation authorization*) yang sama saat
dispatch paket seperti yang digunakan middleware autentikasi HTTP: ACL terdaftar, persyaratan metode yang dideklarasikan,
dan *default-deny* opsional. Pembungkus pemanggilan menerima
konteks otoritas yang dihasilkan. Jadi, pola-pola di halaman ini berlaku saat Anda melayani permintaan
melalui HTTP. (Tipe *konteks* agnostik-transpor yang digunakan di bawah ini,
`NetronMiddlewareContext`, didefinisikan satu kali di
`NetronMiddlewareContext` dalam `netron/transport/http/middleware/types.ts` dan digunakan kembali oleh ekstensi khusus HTTP.)

> Jangan tertukar dengan **middleware DI**, yang membungkus resolusi
> kontainer. Lihat [Middleware DI](../di/middleware.md) untuk mengetahui
> perbedaannya.

## Fungsi middleware {#the-middleware-function}

Middleware adalah fungsi biasa, bukan kelas dengan `handle()`:

```typescript
import {
  type MiddlewareFunction,
  type NetronMiddlewareContext,
  MiddlewareStage,
} from '@omnitron-dev/titan/netron/transport/http/middleware';

const timing: MiddlewareFunction = async (ctx, next) => {
  const t0 = performance.now();
  await next();                       // returns void; result lives on ctx.result
  record(ctx.serviceName, ctx.methodName, performance.now() - t0);
};
```

`ctx` (`NetronMiddlewareContext`) membawa:

- `peer` — `LocalPeer | RemotePeer` yang menangani panggilan.
- `serviceName` / `methodName` — layanan dan metode yang sedang dipanggil.
- `input` — input panggilan; `result` — nilai kembalian (diatur di sekitar `next()`).
- `error` — diatur jika dispatch melempar galat (*throw*).
- `metadata` — `Map<string, unknown>` untuk data per panggilan; konteks
  autentikasi dan header otorisasi berada di sini
  (`ctx.metadata.get('authContext')`).
- `timing` — `{ start, middlewareTimes }`.
- `signal` / `deadline` — `AbortSignal` opsional dan batas waktu pemanggilan `performance.now()`
  lokal yang dibagikan dengan `getCurrentInvocationContext()`.
- `skipRemaining` — atur ke `true` untuk menghentikan (*short-circuit*) sisa tahapan.

`HttpMiddlewareContext` yang khusus HTTP memperluasnya dengan `request`,
`response`, `route`, `params`, `query`, `body`, dan `cookies`.

`next()` hanya memanggil middleware berikutnya di dalam **tahapan yang sama** —
`HttpServer` mengeksekusi `PRE_PROCESS`, `PRE_INVOKE`, dispatch metode,
`POST_INVOKE`, `POST_PROCESS`, dan `ERROR` sebagai lintasan pipeline yang terpisah, sehingga
`next()` tidak pernah membungkus dispatch metode. Fungsi ini mengembalikan `Promise<void>` (untuk muatan respons HTTP,
`HttpServer` melakukan serialisasi terhadap `(ctx as { output?: unknown }).output`,
bukan `ctx.result`).

## Mendaftarkan middleware {#registering-middleware}

Middleware didaftarkan pada `MiddlewarePipeline` milik server HTTP
(`httpServer.globalPipeline`), bukan pada `Netron`. Pipeline menyediakan:

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

Setiap pendaftaran menerima `MiddlewareConfig` opsional
(`{ name, priority?, condition?, onError?, services?, methods? }`) dan
sebuah `MiddlewareStage`. Dalam praktiknya, server HTTP merangkai bawaannya sendiri
(request-id, ekstraksi token, serta `NetronAuthMiddleware`);
kode bootstrap aplikasi menambahkan middleware kustom di tempat ia mengonstruksi
transpor.

## Tahapan dan urutan {#stages-and-order}

Pipeline berjalan dalam lima **tahapan** (`MiddlewareStage`), dan di dalam sebuah
tahapan, middleware diurutkan berdasarkan `priority` (nilai lebih kecil berjalan lebih dulu, default
`100`):

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — paling awal; server HTTP mendaftarkan request-id
  dan ekstraksi token di sini.
- **`PRE_INVOKE`** — sebelum metode berjalan; autentikasi/otorisasi
  (`NetronAuthMiddleware`), pembatasan laju, dan validasi ditempatkan di sini.
- **`POST_INVOKE` / `POST_PROCESS`** — setelah dispatch; pembentukan
  respons, kompresi, dan pencatatan log.
- **`ERROR`** — berjalan saat suatu tahapan melempar galat.

Tempatkan pemeriksaan yang lebih ringan sebelum pemeriksaan yang lebih berat (pencarian batas laju sebelum
penguraian yang berat) dengan memberinya nilai `priority` yang lebih rendah.

## Middleware kustom — pengukuran waktu {#a-custom-middleware--timing}

```typescript
import { type MiddlewareFunction, MiddlewareStage } from '@omnitron-dev/titan/netron/transport/http/middleware';

// Because each MiddlewareStage runs as a separate pass (next() does not wrap
// dispatch), measure end-to-end call duration using ctx.timing.start across
// POST_INVOKE (success) and ERROR (failure):
const recordSuccessTiming: MiddlewareFunction = async (ctx, next) => {
  metrics.recordTyped('histogram', 'rpc_duration_ms', {
    app:     'my-api',
    service: ctx.serviceName,
    method:  ctx.methodName,
    outcome: 'ok',
  }, performance.now() - ctx.timing.start);
  await next();
};

const recordErrorTiming: MiddlewareFunction = async (ctx, next) => {
  metrics.recordTyped('histogram', 'rpc_duration_ms', {
    app:     'my-api',
    service: ctx.serviceName,
    method:  ctx.methodName,
    outcome: 'error',
  }, performance.now() - ctx.timing.start);
  await next();
};

pipeline.use(recordSuccessTiming, { name: 'timing-ok', priority: 5 }, MiddlewareStage.POST_INVOKE);
pipeline.use(recordErrorTiming,   { name: 'timing-err', priority: 5 }, MiddlewareStage.ERROR);
```

Titan juga menyediakan *factory* middleware siap pakai pada `NetronBuiltinMiddleware`
dan `HttpBuiltinMiddleware` (`@omnitron-dev/titan/netron/transport/http`):

| Namespace | Helper middleware siap pakai |
| --- | --- |
| `NetronBuiltinMiddleware` | `requestId`, `logging`, `metrics`, `tracingMiddleware`, `validationMiddleware`, `rateLimit`, `circuitBreaker`, `timeoutMiddleware`, `retryMiddleware`, `cachingMiddleware`, `authenticationMiddleware`, `authorizationMiddleware`, `compressionMiddleware` (beserta alias `*Middleware`) |
| `HttpBuiltinMiddleware` | `cors`, `compression`, `bodyParserMiddleware`, `securityHeadersMiddleware`, `requestIdMiddleware`, `requestLoggingMiddleware` |

## Kebijakan per metode melalui dekorator {#per-method-policy-via-decorators}

Dekorator metode (`@Auth`, `@RateLimit`, `@Cache`) dari
`@omnitron-dev/titan/decorators` **bukanlah** kelas middleware — dekorator ini menempelkan
`reflect-metadata` ke metode (`METHOD_AUTH`, `METHOD_RATE_LIMIT`,
`METHOD_CACHE`).

- **`@Auth` (dan `@Public({ auth })`)** DITERAPKAN secara otomatis oleh
  middleware autentikasi HTTP Netron dan oleh jalur dispatch sebaris (*inline*) pada WebSocket / TCP / Unix.
- **`@RateLimit` dan `@Cache` dari `@omnitron-dev/titan/decorators`** hanya
  melampirkan metadata di `v0.4.48` — dispatcher Netron **tidak**
  menerapkannya secara otomatis. Untuk pembatasan laju per metode, gunakan `@RateLimit`
  dari [`@omnitron-dev/titan-ratelimit`](../modules/ratelimit.mdx) atau
  `BuiltInPolicies.rateLimit` di dalam `@Auth({ policies })`; untuk anggaran permintaan
  di seluruh listener, konfigurasikan `TransportRequestLimiter` / `options.rateLimit` pada
  server transpor.

```typescript
import { Public, Auth } from '@omnitron-dev/titan/decorators';
import { RateLimit } from '@omnitron-dev/titan-ratelimit';

@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, windowMs: 60_000 })
async dangerousOp() { /* … */ }
```

Kebijakan otorisasi juga dapat dinyatakan secara sebaris pada `@Public` itu sendiri
(`@Public({ auth: { roles: ['admin'], scopes: ['write:users'] } })`).

## Membatasi cakupan middleware ke metode tertentu {#scoping-middleware-to-specific-methods}

Tidak ada dekorator `@Skip`. Untuk membatasi (atau mengecualikan) middleware, gunakan
filter pendaftaran pada `MiddlewareConfig` — `services` /
`methods` (daftar string atau `RegExp`) dan `condition`:

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

Middleware autentikasi bawaan (`createAuthMiddleware` /
`NetronAuthMiddleware`) juga menerima
opsi `skipServices` / `skipMethods` (`AuthMiddlewareOptions`), dan setiap
middleware dapat mengatur `ctx.skipRemaining` untuk menghentikan (*short-circuit*) sisa
tahapannya (dihormati oleh pipeline pada `ctx.skipRemaining` di `MiddlewarePipeline`).

## Memodifikasi permintaan {#modifying-the-request}

Pada `v0.4.48`, `HttpServer.invokeMethod` memvalidasi `message.input` setelah
`PRE_PROCESS` dan `PRE_INVOKE`, menimpa `ctx.input`, dan meneruskan muatan yang telah divalidasi
ke handler layanan — sehingga memodifikasi `ctx.input` di dalam middleware **tidak** akan
sampai ke metode layanan. Untuk meneruskan data turunan per permintaan ke bagian pipeline
berikutnya, lampirkan ke `ctx.metadata`; untuk menormalisasi atau memangkas argumen RPC,
terapkan skema Zod `.transform(...)` pada kontrak atau lakukan normalisasi di dalam
handler:

```typescript
const attachRequestMeta: MiddlewareFunction = async (ctx, next) => {
  ctx.metadata.set('receivedAt', Date.now());
  await next();
};

pipeline.use(attachRequestMeta, { name: 'request-meta' }, MiddlewareStage.PRE_INVOKE);
```

## Memodifikasi respons {#modifying-the-response}

Daftarkan middleware pembentuk respons di `MiddlewareStage.POST_INVOKE` (atau
`POST_PROCESS`). `HttpServer` melakukan serialisasi terhadap `(ctx as { output?: unknown }).output`
ke dalam respons HTTP (bukan `ctx.result`):

```typescript
const stamp: MiddlewareFunction = async (ctx, next) => {
  const httpCtx = ctx as { output?: unknown };
  if (typeof httpCtx.output === 'object' && httpCtx.output !== null) {
    httpCtx.output = { ...httpCtx.output, _serverTimeMs: Date.now() };
  }
  await next();
};

pipeline.use(stamp, { name: 'stamp' }, MiddlewareStage.POST_INVOKE);
```

Berguna untuk amplop respons (*response envelope*), penandaan versi, dan penyensoran data (*redaction*).

## Intersepsi galat {#error-interception}

Karena `PRE_INVOKE` selesai sebelum dispatch, `try { await next(); } catch`
di dalam `PRE_INVOKE` tidak menangkap galat yang dilempar handler. Sebaliknya, `HttpServer` menetapkan
`TitanError` yang tertangkap ke `ctx.error` dan menjalankan `MiddlewareStage.ERROR` untuk
pencatatan log, metrik, dan peringatan (respons HTTP tetap diformat dari
`TitanError` asli yang tertangkap, sehingga `MiddlewareStage.ERROR` mengamati galat alih-alih
memetakan ulang isi respons di `v0.4.48`):

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

const observeErrors: MiddlewareFunction = async (ctx, next) => {
  if (ctx.error instanceof TitanError && ctx.error.code === ErrorCode.NOT_FOUND) {
    logger.warn({ service: ctx.serviceName, method: ctx.methodName }, ctx.error.message);
  }
  await next();
};

pipeline.use(observeErrors, { name: 'observe-errors' }, MiddlewareStage.ERROR);
```

## Anti-pola {#anti-patterns}

- **Memanggil `next()` lebih dari sekali.** Hasilnya tidak terdefinisi.
  Sebagian middleware dalam rantai akan berjalan dua kali; klien dapat menerima
  dua respons atau respons yang rusak.
- **Melewati `next()` berdasarkan suatu kondisi.** Jika Anda memotong jalur (*bypass*)
  metode, Anda harus menghasilkan nilai kembalian. Memotong jalur adalah pola
  yang tepat untuk middleware caching (mengembalikan nilai dari cache); untuk
  penjaga (*guard*), lempar galat saja.
- **Pekerjaan asinkron berdurasi lama.** Setiap middleware memperpanjang durasi
  panggilan. Jaga agar middleware tetap cepat atau jalankan secara asinkron setelah
  `next()` kembali (misalnya pencatatan log asinkron).
- **Berbagi state antar-middleware melalui variabel global.** Gunakan
  `ctx.metadata` — sifatnya per panggilan dan terisolasi.
