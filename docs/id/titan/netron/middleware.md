---
sidebar_position: 3
id: "id/titan/netron/middleware"
slug: "/id/docs/titan/netron/middleware"
title: "Middleware RPC"
description: "Pembungkusan per panggilan untuk kebutuhan lintas-aspek."
locale: "id"
canonicalId: "titan/netron/middleware"
canonicalSha256: "fbe0f4f73137e58c"
---

# Middleware RPC {#rpc-middleware}

Middleware RPC membungkus panggilan Netron melalui HTTP. Middleware ini berjalan di sisi server, di sekitar dispatch. Gunakan untuk kebutuhan lintas-aspek yang berlaku secara seragam — pemeriksaan autentikasi, rate limiting, tracing, logging, dan metrik.

Middleware adalah **fitur transport HTTP**. Pipeline tersebut berada di `netron/transport/http/middleware/`, dan antarmuka aslinya adalah kelas `MiddlewarePipeline` (`MiddlewarePipeline` di `netron/transport/http/middleware/pipeline.ts`) — tidak ada antarmuka `INetronMiddleware` maupun metode `netron.use()`. Transport persisten (WebSocket / TCP / Unix) **tidak** menginstansiasi pipeline ini. Mereka memanggil fungsi otorisasi pemanggilan yang sama pada dispatch paket seperti yang digunakan oleh middleware autentikasi HTTP: ACL terdaftar, persyaratan metode yang dideklarasikan, dan opsi default-deny. Pembungkus pemanggilan menerima konteks otoritas yang dihasilkan. Jadi, pola-pola pada halaman ini berlaku saat Anda melayani permintaan melalui HTTP. (Tipe *context* yang agnostik terhadap transport yang digunakan di bawah ini, `NetronMiddlewareContext`, didefinisikan satu kali di `NetronMiddlewareContext` dalam `netron/transport/http/middleware/types.ts` dan digunakan kembali oleh ekstensi khusus HTTP.)

> Jangan tertukar dengan **middleware DI**, yang membungkus resolusi container. Lihat [Middleware DI](../di/middleware.md) untuk perbedaannya.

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
- `serviceName` / `methodName` — apa yang sedang dipanggil.
- `input` — input panggilan; `result` — nilai kembalian (ditetapkan di sekitar `next()`).
- `error` — ditetapkan jika dispatch melempar error.
- `metadata` — `Map<string, unknown>` untuk data per panggilan; konteks autentikasi dan header otorisasi berada di sini (`ctx.metadata.get('authContext')`).
- `timing` — `{ start, middlewareTimes }`.
- `signal` / `deadline` — `AbortSignal` opsional dan batas waktu pemanggilan `performance.now()` lokal yang dibagikan dengan `getCurrentInvocationContext()`.
- `skipRemaining` — tetapkan `true` untuk memotong jalur (*short-circuit*) sisa tahap saat ini.

`HttpMiddlewareContext` yang spesifik untuk HTTP memperluas ini dengan `request`, `response`, `route`, `params`, `query`, `body`, `cookies`.

`next()` memanggil middleware berikutnya (atau dispatch). Fungsi ini mengembalikan `Promise<void>` — tidak ada nilai hasil untuk dikembalikan; baca/tulis `ctx.result` sebagai gantinya.

## Mendaftarkan middleware {#registering-middleware}

Middleware didaftarkan pada `MiddlewarePipeline` milik server HTTP (`httpServer.globalPipeline`), bukan pada `Netron`. Pipeline mengekspos:

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

Setiap pendaftaran menerima `MiddlewareConfig` opsional (`{ name, priority?, condition?, onError?, services?, methods? }`) dan `MiddlewareStage`. Dalam praktiknya, server HTTP merangkai bawaannya sendiri (request-id, ekstraksi token, `NetronAuthMiddleware`); kode bootstrap aplikasi menambahkan middleware kustom di tempat ia mengonstruksi transport.

## Tahap dan urutan {#stages-and-order}

Pipeline berjalan dalam lima **tahap** (`MiddlewareStage`), dan di dalam suatu tahap, middleware diurutkan berdasarkan `priority` (angka lebih rendah berjalan lebih dulu, default `100`):

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — paling awal; server HTTP mendaftarkan request-id dan ekstraksi token di sini.
- **`PRE_INVOKE`** — sebelum metode berjalan; autentikasi/otorisasi (`NetronAuthMiddleware`), rate limiting, dan validasi ditempatkan di sini.
- **`POST_INVOKE` / `POST_PROCESS`** — setelah dispatch; pembentukan respons, kompresi, dan logging.
- **`ERROR`** — berjalan ketika suatu tahap melempar error.

Tempatkan pemeriksaan yang lebih ringan sebelum yang lebih berat (misalnya pencarian rate-limit sebelum parsing yang berat) dengan memberikannya `priority` yang lebih rendah.

## Middleware kustom — pengukuran waktu {#a-custom-middleware--timing}

```typescript
import { type MiddlewareFunction, MiddlewareStage } from '@omnitron-dev/titan/netron/transport/http/middleware';

const timingMiddleware: MiddlewareFunction = async (ctx, next) => {
  const t0 = performance.now();
  try {
    await next();
    metrics.recordTyped('histogram', 'rpc_duration_ms', {
      app:     'my-api',
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'ok',
    }, performance.now() - t0);
  } catch (e) {
    metrics.recordTyped('histogram', 'rpc_duration_ms', {
      app:     'my-api',
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'error',
    }, performance.now() - t0);
    throw e;
  }
};

pipeline.use(timingMiddleware, { name: 'timing', priority: 5 }, MiddlewareStage.PRE_INVOKE);
```

Titan juga menyediakan factory middleware siap pakai pada `NetronBuiltinMiddleware` dan `HttpBuiltinMiddleware` (`@omnitron-dev/titan/netron/transport/http`):

| Namespace | Helper middleware siap pakai |
| --- | --- |
| `NetronBuiltinMiddleware` | `requestId`, `logging`, `metrics`, `tracingMiddleware`, `validationMiddleware`, `rateLimit`, `circuitBreaker`, `timeoutMiddleware`, `retryMiddleware`, `cachingMiddleware`, `authenticationMiddleware`, `authorizationMiddleware`, `compressionMiddleware` (ditambah alias `*Middleware`) |
| `HttpBuiltinMiddleware` | `cors`, `compression`, `bodyParserMiddleware`, `securityHeadersMiddleware`, `requestIdMiddleware`, `requestLoggingMiddleware` |

## Kebijakan per metode melalui dekorator {#per-method-policy-via-decorators}

Dekorator metode (`@Auth`, `@RateLimit`, `@Cache`) dari `@omnitron-dev/titan/decorators` **bukanlah** kelas middleware — mereka menempelkan `reflect-metadata` ke metode (`METHOD_AUTH`, `METHOD_RATE_LIMIT`, `METHOD_CACHE`).

- **`@Auth` (dan `@Public({ auth })`)** DITERAPKAN secara otomatis oleh middleware autentikasi HTTP Netron dan oleh jalur dispatch inline pada WebSocket / TCP / Unix.
- **`@RateLimit` dan `@Cache` dari `@omnitron-dev/titan/decorators`** hanya melampirkan metadata di `v0.4.47` — dispatcher Netron **tidak** menerapkannya secara otomatis. Untuk rate limiting per metode, gunakan `@RateLimit` dari [`@omnitron-dev/titan-ratelimit`](../modules/ratelimit.mdx) atau `BuiltInPolicies.rateLimit` di dalam `@Auth({ policies })`; untuk kuota permintaan di seluruh listener, konfigurasikan `TransportRequestLimiter` / `options.rateLimit` pada server transport.

```typescript
import { Public, Auth } from '@omnitron-dev/titan/decorators';
import { RateLimit } from '@omnitron-dev/titan-ratelimit';

@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, windowMs: 60_000 })
async dangerousOp() { /* … */ }
```

Kebijakan otorisasi juga dapat dinyatakan secara inline pada `@Public` itu sendiri (`@Public({ auth: { roles: ['admin'], scopes: ['write:users'] } })`).

## Membatasi cakupan middleware ke metode tertentu {#scoping-middleware-to-specific-methods}

Tidak ada dekorator `@Skip`. Untuk membatasi (atau mengecualikan) middleware, gunakan filter pendaftaran pada `MiddlewareConfig` — `services` / `methods` (daftar string atau `RegExp`) dan `condition`:

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

Middleware autentikasi bawaan (`createAuthMiddleware` / `NetronAuthMiddleware`) juga menerima opsi `skipServices` / `skipMethods` (`AuthMiddlewareOptions`), dan middleware mana pun dapat menetapkan `ctx.skipRemaining` untuk memotong jalur sisa tahapnya (dipatuhi oleh pipeline pada `ctx.skipRemaining` di `MiddlewarePipeline`).

## Memodifikasi permintaan {#modifying-the-request}

Middleware dapat memutasi `ctx.input` sebelum memanggil `next()` — misalnya, menormalisasi input atau menyuntikkan data turunan:

```typescript
const trim: MiddlewareFunction = async (ctx, next) => {
  if (Array.isArray(ctx.input)) {
    ctx.input = ctx.input.map(a => typeof a === 'string' ? a.trim() : a);
  }
  await next();
};
```

Lakukan mutasi seperlunya saja. Validasi per metode lebih cocok untuk aturan konten; middleware sebaiknya menangani transformasi lintas-aspek (normalisasi, pemangkasan spasi/trimming, konversi ke bentuk kanonik).

## Memodifikasi respons {#modifying-the-response}

`next()` menjalankan dispatch dan mengisi `ctx.result`; ubah nilainya setelah itu:

```typescript
const stamp: MiddlewareFunction = async (ctx, next) => {
  await next();
  if (typeof ctx.result === 'object' && ctx.result !== null) {
    ctx.result = { ...ctx.result, _serverTimeMs: Date.now() };
  }
};
```

Berguna untuk amplop respons (*response envelope*), penandaan versi, dan penyensoran data (*redaction*).

## Intersepsi error {#error-interception}

Error dispatch muncul sebagai lemparan (*throw*) dari `next()` (dan juga ditetapkan pada `ctx.error`). Pola yang umum digunakan:

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

const mapErrors: MiddlewareFunction = async (ctx, next) => {
  try {
    await next();
  } catch (e) {
    if (e instanceof TitanError && e.code === ErrorCode.NOT_FOUND) {
      // Convert framework NOT_FOUND error to project-specific shape.
      throw new ProjectNotFoundError(e.message, { /* … */ });
    }
    throw e;
  }
};
```

Hindari menelan error secara diam-diam. Error yang ditekan oleh middleware menjadi kegagalan senyap; klien melihat respons sukses yang tidak memiliki hasil sebenarnya.

## Anti-pola {#anti-patterns}

- **Memanggil `next()` lebih dari sekali.** Hasilnya tidak terdefinisi. Sebagian middleware dalam rantai akan berjalan dua kali; klien mungkin menerima dua respons atau respons yang rusak.
- **Melewatkan `next()` berdasarkan suatu kondisi.** Jika Anda melewati eksekusi metode, Anda harus menghasilkan nilai kembalian. Melewati eksekusi adalah pola yang tepat untuk middleware caching (mengembalikan nilai dari cache); untuk guard, lemparkan error sebagai gantinya.
- **Pekerjaan asinkron yang berjalan lama.** Setiap middleware memperpanjang durasi panggilan. Jaga agar middleware tetap cepat atau jalankan secara asinkron setelah `next()` kembali (misalnya logging asinkron).
- **Berbagi state antar middleware melalui variabel global.** Gunakan `ctx.metadata` — properti ini bersifat per panggilan dan terisolasi.
