---
sidebar_position: 3
id: "id/titan/netron/middleware"
slug: "/id/docs/titan/netron/middleware"
title: "Middleware RPC"
description: "Pembungkusan per panggilan untuk kebutuhan lintas-aspek."
locale: "id"
canonicalId: "titan/netron/middleware"
canonicalSha256: "dcd77b3bb2a25a96"
---

# Middleware RPC {#rpc-middleware}

Middleware RPC membungkus panggilan Netron melalui HTTP. Middleware ini berjalan di sisi server, di sekitar proses dispatch. Gunakan untuk kebutuhan lintas-aspek yang berlaku secara seragam — pemeriksaan autentikasi, pembatasan laju (rate limiting), pelacakan (tracing), pencatatan log, dan metrik.

Middleware adalah **fitur transport HTTP**. Pipeline-nya berada di `netron/transport/http/middleware/`, dan permukaan sebenarnya adalah kelas `MiddlewarePipeline` (`MiddlewarePipeline` di `netron/transport/http/middleware/pipeline.ts`) — tidak ada antarmuka `INetronMiddleware` dan tidak ada metode `netron.use()`. Transport persisten (WebSocket / TCP / Unix) **tidak** membuat instansiasi pipeline ini. Transport tersebut memanggil fungsi otorisasi pemanggilan yang sama pada saat dispatch paket sebagaimana yang digunakan oleh middleware autentikasi HTTP: ACL yang terdaftar, persyaratan metode yang dideklarasikan, dan opsi default-deny. Pembungkus pemanggilan menerima konteks otoritas yang dihasilkan. Jadi, pola-pola pada halaman ini berlaku saat Anda melayani permintaan melalui HTTP. (Tipe *konteks* yang agnostik terhadap transport yang digunakan di bawah ini, `NetronMiddlewareContext`, didefinisikan satu kali pada `NetronMiddlewareContext` di `netron/transport/http/middleware/types.ts` dan digunakan kembali oleh ekstensi khusus HTTP.)

> Jangan tertukar dengan **middleware DI**, yang membungkus resolusi container. Lihat [Middleware DI](../di/middleware.md) untuk memahami perbedaannya.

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
- `input` — masukan panggilan; `result` — nilai kembalian (diatur di sekitar `next()`).
- `error` — diatur jika dispatch melempar galat.
- `metadata` — `Map<string, unknown>` untuk data per panggilan; konteks autentikasi dan header otorisasi berada di sini (`ctx.metadata.get('authContext')`).
- `timing` — `{ start, middlewareTimes }`.
- `skipRemaining` — atur ke `true` untuk memutus sirkuit (short-circuit) sisa tahapan.

`HttpMiddlewareContext` yang khusus HTTP memperluasnya dengan `request`, `response`, `route`, `params`, `query`, `body`, dan `cookies`.

`next()` memanggil middleware berikutnya (atau dispatch). Fungsi ini mengembalikan `Promise<void>` — tidak ada hasil yang dikembalikan; baca/tulis `ctx.result` sebagai gantinya.

## Mendaftarkan middleware {#registering-middleware}

Middleware didaftarkan pada `MiddlewarePipeline` milik server HTTP, bukan pada `Netron`. Pipeline mengekspos:

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

Setiap pendaftaran menerima `MiddlewareConfig` opsional (`{ name, priority?, condition?, onError?, services?, methods? }`) dan sebuah `MiddlewareStage`. Dalam praktiknya, server HTTP menghubungkan bawaannya sendiri (request-id, ekstraksi token, `NetronAuthMiddleware`); kode bootstrap aplikasi menambahkan middleware kustom di tempat konstruksi transport dilakukan.

## Tahapan dan urutan {#stages-and-order}

Pipeline berjalan dalam lima **tahapan** (`MiddlewareStage`), dan di dalam satu tahapan, middleware diurutkan berdasarkan `priority` (nilai lebih rendah berjalan lebih dulu, bawaan `100`):

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — paling awal; server HTTP mendaftarkan request-id dan ekstraksi token di sini.
- **`PRE_INVOKE`** — sebelum metode berjalan; autentikasi/otorisasi (`NetronAuthMiddleware`), pembatasan laju, dan validasi berada di sini.
- **`POST_INVOKE` / `POST_PROCESS`** — setelah dispatch; pembentukan respons, kompresi, dan pencatatan log.
- **`ERROR`** — berjalan ketika suatu tahapan melempar galat.

Letakkan pemeriksaan yang lebih ringan sebelum pemeriksaan yang berat (pencarian rate-limit sebelum parsing yang berat) dengan memberikan nilai `priority` yang lebih rendah.

## Middleware kustom — pencatatan waktu {#a-custom-middleware--timing}

```typescript
import { type MiddlewareFunction, MiddlewareStage } from '@omnitron-dev/titan/netron/transport/http/middleware';

const timingMiddleware: MiddlewareFunction = async (ctx, next) => {
  const t0 = performance.now();
  try {
    await next();
    metrics.histogram('rpc.duration_ms', {
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'ok',
    }).observe(performance.now() - t0);
  } catch (e) {
    metrics.histogram('rpc.duration_ms', {
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'error',
    }).observe(performance.now() - t0);
    throw e;
  }
};

pipeline.use(timingMiddleware, { name: 'timing', priority: 5 }, MiddlewareStage.PRE_INVOKE);
```

Titan juga menyediakan factory middleware siap pakai pada `NetronBuiltinMiddleware` dan `HttpBuiltinMiddleware` (`@omnitron-dev/titan/netron/transport/http`):

| Namespace | Helper middleware siap pakai |
| --- | --- |
| `NetronBuiltinMiddleware` | `requestId`, `logging`, `metrics`, `tracingMiddleware`, `validationMiddleware`, `rateLimit`, `circuitBreaker`, `timeoutMiddleware`, `retryMiddleware`, `cachingMiddleware` |
| `HttpBuiltinMiddleware` | `cors`, `compression`, `bodyParserMiddleware`, `securityHeadersMiddleware`, `requestIdMiddleware`, `requestLoggingMiddleware` |

## Kebijakan per metode melalui dekorator {#per-method-policy-via-decorators}

Dekorator metode (`@Auth`, `@RateLimit`, `@Cache`) **bukanlah** kelas middleware — mereka menempelkan `reflect-metadata` ke metode (dekorator `Auth` di `decorators/core.ts`, `:805`, `:822`, yang menyimpan `METHOD_AUTH` / `METHOD_RATE_LIMIT` / `METHOD_CACHE`). Middleware autentikasi (dan, pada WS/TCP, jalur dispatch inline) membaca metadata tersebut dan menerapkannya:

```typescript
@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, window: 60_000 })
async dangerousOp() { /* … */ }
```

Kebijakan yang sama dapat dinyatakan secara inline pada `@Public` itu sendiri (`@Public({ auth: { roles: ['admin'] }, rateLimit: { limit: 5, window: 60_000 } })`); dekorator terpisah hanya membuat pemisahan kekhawatiran terlihat lebih jelas secara visual.

Dengan cara mana pun, penerapannya berjalan *di dalam* langkah autentikasi/pembatasan laju pada pipeline (atau secara inline pada WS/TCP) — tidak ada instans middleware per metode yang terpisah. Langkah global melakukan pekerjaan utama (memvalidasi token, menyelesaikan pengguna); metadata dekorator menyediakan kebijakan spesifiknya.

## Membatasi cakupan middleware ke metode tertentu {#scoping-middleware-to-specific-methods}

Tidak ada dekorator `@Skip`. Untuk membatasi (atau mengecualikan) middleware, gunakan filter pendaftaran pada `MiddlewareConfig` — `services` / `methods` (daftar string atau `RegExp`) dan `condition`:

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

Middleware autentikasi bawaan (`createAuthMiddleware` / `NetronAuthMiddleware`) juga menerima opsi `skipServices` / `skipMethods` (`AuthMiddlewareOptions`), dan middleware apa pun dapat mengatur `ctx.skipRemaining` untuk memutus sirkuit sisa tahapannya (dihormati oleh pipeline pada `ctx.skipRemaining` di `MiddlewarePipeline`).

## Memodifikasi permintaan {#modifying-the-request}

Middleware dapat memutasi `ctx.input` sebelum memanggil `next()` — misalnya, menormalisasi masukan atau menyuntikkan data turunan:

```typescript
const trim: MiddlewareFunction = async (ctx, next) => {
  if (Array.isArray(ctx.input)) {
    ctx.input = ctx.input.map(a => typeof a === 'string' ? a.trim() : a);
  }
  await next();
};
```

Lakukan mutasi secukupnya. Validasi per metode lebih cocok untuk aturan konten; middleware sebaiknya menangani transformasi lintas-aspek (normalisasi, pemangkasan spasi, konversi ke bentuk kanonik).

## Memodifikasi respons {#modifying-the-response}

`next()` menjalankan dispatch dan mengisi `ctx.result`; transformasikan hasilnya setelah itu:

```typescript
const stamp: MiddlewareFunction = async (ctx, next) => {
  await next();
  if (typeof ctx.result === 'object' && ctx.result !== null) {
    ctx.result = { ...ctx.result, _serverTimeMs: Date.now() };
  }
};
```

Berguna untuk amplop respons (response envelope), pencantuman versi, dan redaksi data.

## Intersepsi galat {#error-interception}

Galat dispatch muncul sebagai lemparan dari `next()` (dan juga diatur pada `ctx.error`). Pola umum:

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

Hindari menelan galat secara diam-diam. Galat yang ditekan oleh middleware menjadi kegagalan senyap; klien melihat respons berhasil yang tidak memiliki hasil sebenarnya.

## Anti-pola {#anti-patterns}

- **Memanggil `next()` lebih dari sekali.** Hasilnya tidak terdefinisi. Beberapa middleware dalam rantai akan berjalan dua kali; klien mungkin menerima dua respons atau respons yang rusak.
- **Melewatkan `next()` berdasarkan suatu kondisi.** Jika Anda melewati metode, Anda harus menghasilkan nilai kembalian. Melewati eksekusi adalah pola yang tepat untuk middleware caching (mengembalikan nilai dari cache); untuk guard, lempar galat sebagai gantinya.
- **Pekerjaan asinkron yang berjalan lama.** Setiap middleware memperpanjang durasi panggilan. Jaga agar middleware tetap cepat atau jalankan secara asinkron setelah `next()` kembali (misalnya pencatatan log asinkron).
- **Berbagi state antar middleware melalui variabel global.** Gunakan `ctx.metadata` — ini bersifat per panggilan dan terisolasi.
