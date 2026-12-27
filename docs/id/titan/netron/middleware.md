---
sidebar_position: 3
id: "id/titan/netron/middleware"
slug: "/id/docs/titan/netron/middleware"
title: "Middleware RPC"
description: "Pembungkusan per panggilan untuk kebutuhan lintas-aspek."
locale: "id"
canonicalId: "titan/netron/middleware"
canonicalSha256: "ecf71613ca05ed8b"
---

# Middleware RPC {#rpc-middleware}

Middleware RPC membungkus panggilan Netron melalui HTTP. Middleware ini berjalan di sisi server, di sekitar proses dispatch. Gunakan untuk kebutuhan lintas-aspek (cross-cutting concerns) yang berlaku secara seragam — pemeriksaan autentikasi, pembatasan laju (rate limiting), penelusuran (tracing), pencatatan log (logging), dan metrik.

Middleware adalah **fitur transport HTTP**. Pipeline-nya berada di `netron/transport/http/middleware/`, dan antarmuka aslinya adalah kelas `MiddlewarePipeline` (`MiddlewarePipeline` di `netron/transport/http/middleware/pipeline.ts`) — tidak ada antarmuka `INetronMiddleware` maupun metode `netron.use()`. Transport persisten (WebSocket / TCP / Unix) **tidak** menginstansiasi pipeline ini. Transport tersebut memanggil fungsi otorisasi pemanggilan yang sama pada saat dispatch paket seperti yang digunakan oleh middleware autentikasi HTTP: ACL terdaftar, persyaratan metode yang dideklarasikan, serta opsi default-deny. Pembungkus pemanggilan menerima konteks otoritas yang dihasilkan. Jadi, pola-pola pada halaman ini berlaku saat Anda melayani permintaan melalui HTTP. (Tipe *konteks* agnostik-transport yang digunakan di bawah ini, `NetronMiddlewareContext`, didefinisikan satu kali di `NetronMiddlewareContext` pada `netron/transport/http/middleware/types.ts` dan digunakan kembali oleh ekstensi khusus HTTP.)

> Jangan tertukar dengan **middleware DI**, yang membungkus resolusi kontainer. Lihat [Middleware DI](../di/middleware.md) untuk memahami perbedaannya.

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
- `error` — diatur jika proses dispatch melempar galat.
- `metadata` — sebuah `Map<string, unknown>` untuk data per panggilan; konteks autentikasi dan header otorisasi berada di sini (`ctx.metadata.get('authContext')`).
- `timing` — `{ start, middlewareTimes }`.
- `skipRemaining` — atur ke `true` untuk memotong alur (short-circuit) sisa tahap tersebut.

`HttpMiddlewareContext` yang khusus untuk HTTP memperluasnya dengan `request`, `response`, `route`, `params`, `query`, `body`, `cookies`.

`next()` memanggil middleware berikutnya (atau proses dispatch). Fungsi ini mengembalikan `Promise<void>` — tidak ada hasil yang dikembalikan; baca/tulis `ctx.result` sebagai gantinya.

## Mendaftarkan middleware {#registering-middleware}

Middleware didaftarkan pada `MiddlewarePipeline` milik server HTTP, bukan pada `Netron`. Pipeline ini menyediakan:

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

Setiap pendaftaran menerima `MiddlewareConfig` opsional (`{ name, priority?, condition?, onError?, services?, methods? }`) dan sebuah `MiddlewareStage`. Dalam praktiknya, server HTTP merangkai bawaannya sendiri (request-id, ekstraksi token, `NetronAuthMiddleware`); kode bootstrap aplikasi menambahkan middleware kustom di tempat ia menyusun transport.

## Tahap dan urutan {#stages-and-order}

Pipeline berjalan dalam lima **tahap** (`MiddlewareStage`), dan di dalam satu tahap, middleware diurutkan berdasarkan `priority` (nilai lebih kecil berjalan lebih dulu, bawaan `100`):

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — paling awal; server HTTP mendaftarkan request-id dan ekstraksi token di sini.
- **`PRE_INVOKE`** — sebelum metode berjalan; autentikasi/otorisasi (`NetronAuthMiddleware`), pembatasan laju, dan validasi berada di sini.
- **`POST_INVOKE` / `POST_PROCESS`** — setelah dispatch; pembentukan respons, kompresi, pencatatan log.
- **`ERROR`** — berjalan ketika suatu tahap melempar galat.

Letakkan pemeriksaan yang lebih ringan sebelum pemeriksaan yang berat (pencarian batas laju sebelum penguraian data yang berat) dengan memberikan `priority` yang lebih rendah.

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

Titan juga menyediakan factory siap pakai pada `NetronBuiltinMiddleware` (metrik, logging, circuit-breaker, retry, caching, …) dan `HttpBuiltinMiddleware` (CORS, kompresi, penguraian body, header keamanan).

## Kebijakan per metode melalui dekorator {#per-method-policy-via-decorators}

Dekorator metode (`@Auth`, `@RateLimit`, `@Cache`) **bukan** kelas middleware — dekorator tersebut menempelkan `reflect-metadata` pada metode (dekorator `Auth` di `decorators/core.ts`, `:805`, `:822`, yang menyimpan `METHOD_AUTH` / `METHOD_RATE_LIMIT` / `METHOD_CACHE`). Middleware autentikasi (dan, pada WS/TCP, jalur dispatch sebaris) membaca metadata tersebut dan menerapkannya:

```typescript
@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, window: 60_000 })
async dangerousOp() { /* … */ }
```

Kebijakan yang sama dapat dinyatakan secara sebaris (inline) pada `@Public` itu sendiri (`@Public({ auth: { roles: ['admin'] }, rateLimit: { limit: 5, window: 60_000 } })`); dekorator terpisah hanya menjaga agar tiap aspek tetap terpisah secara visual.

Bagaimanapun caranya, penerapan kebijakan berjalan *di dalam* langkah auth/rate-limit pada pipeline (atau secara sebaris pada WS/TCP) — tidak ada instans middleware per metode yang terpisah. Langkah global melakukan pekerjaan berat (memvalidasi token, me-resolve pengguna); metadata dekorator menyediakan kebijakan spesifiknya.

## Membatasi cakupan middleware ke metode tertentu {#scoping-middleware-to-specific-methods}

Tidak ada dekorator `@Skip`. Untuk membatasi (atau mengecualikan) middleware, gunakan filter pendaftaran pada `MiddlewareConfig` — `services` / `methods` (daftar string atau `RegExp`) dan `condition`:

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

Middleware autentikasi bawaan (`createAuthMiddleware` / `NetronAuthMiddleware`) juga menerima opsi `skipServices` / `skipMethods` (`AuthMiddlewareOptions`), dan middleware mana pun dapat mengatur `ctx.skipRemaining` untuk memotong sisa tahapnya (dipatuhi oleh pipeline pada `ctx.skipRemaining` di `MiddlewarePipeline`).

## Memodifikasi permintaan {#modifying-the-request}

Middleware dapat mengubah `ctx.input` sebelum memanggil `next()` — misalnya, menormalisasi input atau menyuntikkan data turunan:

```typescript
const trim: MiddlewareFunction = async (ctx, next) => {
  if (Array.isArray(ctx.input)) {
    ctx.input = ctx.input.map(a => typeof a === 'string' ? a.trim() : a);
  }
  await next();
};
```

Lakukan mutasi secukupnya. Validasi per metode lebih cocok untuk aturan konten; middleware sebaiknya menangani transformasi lintas-aspek (normalisasi, pemangkasan spasi/trimming, konversi ke bentuk kanonis).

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

Berguna untuk pembungkus respons (response envelope), penandaan versi, dan penyuntingan/redaksi data sensitif.

## Intersepsi galat {#error-interception}

Galat dispatch muncul sebagai lemparan (throw) dari `next()` (dan juga diatur pada `ctx.error`). Pola yang umum digunakan:

```typescript
const mapErrors: MiddlewareFunction = async (ctx, next) => {
  try {
    await next();
  } catch (e) {
    if (e instanceof NotFoundError) {
      // Convert framework error to project-specific shape.
      throw new ProjectNotFoundError(e.message, { /* … */ });
    }
    throw e;
  }
};
```

Hindari menelan galat secara diam-diam. Galat yang ditekan oleh middleware menjadi kegagalan senyap; klien melihat respons berhasil yang sebenarnya tidak memiliki hasil nyata.

## Anti-pola {#anti-patterns}

- **Memanggil `next()` lebih dari sekali.** Hasilnya tidak terdefinisi. Beberapa middleware dalam rantai akan berjalan dua kali; klien dapat menerima dua respons atau respons yang rusak.
- **Melewati `next()` berdasarkan suatu kondisi.** Jika Anda melewati metode, Anda harus menghasilkan nilai kembalian. Melewati pemanggilan adalah pola yang tepat untuk middleware caching (mengembalikan nilai dari cache); untuk guard, lempar galat sebagai gantinya.
- **Pekerjaan asinkron berdurasi lama.** Setiap middleware memperpanjang durasi panggilan. Jaga agar middleware tetap cepat atau jalankan secara asinkron setelah `next()` kembali (misalnya pencatatan log asinkron).
- **Berbagi state antar-middleware melalui variabel global.** Gunakan `ctx.metadata` — sifatnya per panggilan dan terisolasi.
