---
sidebar_position: 3
id: "id/titan/netron/middleware"
slug: "/id/docs/titan/netron/middleware"
title: "Middleware RPC"
description: "Pembungkus per panggilan untuk kebutuhan lintas-fungsi."
locale: "id"
canonicalId: "titan/netron/middleware"
canonicalSha256: "a5b6c4846798488b"
---

# Middleware RPC {#rpc-middleware}

Middleware RPC membungkus panggilan Netron melalui HTTP. Middleware ini berjalan di sisi server, di sekitar proses dispatch. Gunakan untuk kebutuhan lintas-fungsi yang berlaku secara seragam — pemeriksaan autentikasi, pembatasan laju (rate limiting), pelacakan (tracing), pencatatan log, dan metrik.

Middleware adalah **fitur transport HTTP**. Pipeline-nya berada di `netron/transport/http/middleware/`, dan antarmuka aslinya adalah kelas `MiddlewarePipeline` (`MiddlewarePipeline` di `netron/transport/http/middleware/pipeline.ts`) — tidak ada antarmuka `INetronMiddleware` dan tidak ada metode `netron.use()`. Transport persisten (WebSocket / TCP / Unix) **tidak** menginstansiasi pipeline ini. Transport tersebut memanggil fungsi otorisasi pemanggilan yang sama saat dispatch paket seperti yang digunakan oleh middleware autentikasi HTTP: ACL terdaftar, persyaratan metode yang dideklarasikan, dan opsi default-deny. Pembungkus pemanggilan menerima konteks otoritas yang dihasilkan. Jadi, pola pada halaman ini berlaku saat Anda melayani permintaan melalui HTTP. (Tipe *konteks* agnostik-transport yang digunakan di bawah ini, `NetronMiddlewareContext`, didefinisikan satu kali di `NetronMiddlewareContext` dalam `netron/transport/http/middleware/types.ts` dan digunakan kembali oleh ekstensi khusus HTTP.)

> Jangan tertukar dengan **middleware DI**, yang membungkus resolusi
> container. Lihat [Middleware DI](../di/middleware.md) untuk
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
- `serviceName` / `methodName` — apa yang sedang dipanggil.
- `input` — input panggilan; `result` — nilai kembalian (diatur di sekitar `next()`).
- `error` — diatur jika dispatch melempar error.
- `metadata` — `Map<string, unknown>` untuk data per panggilan; konteks
  autentikasi dan header otorisasi berada di sini
  (`ctx.metadata.get('authContext')`).
- `timing` — `{ start, middlewareTimes }`.
- `skipRemaining` — atur `true` untuk memintas (short-circuit) sisa stage.

`HttpMiddlewareContext` khusus HTTP memperluas tipe ini dengan `request`,
`response`, `route`, `params`, `query`, `body`, `cookies`.

`next()` memanggil middleware berikutnya (atau dispatch). Fungsi ini
mengembalikan `Promise<void>` — tidak ada hasil yang perlu dikembalikan;
sebagai gantinya, baca/tulis melalui `ctx.result`.

## Mendaftarkan middleware {#registering-middleware}

Middleware didaftarkan pada `MiddlewarePipeline` milik server HTTP
(`httpServer.globalPipeline`), bukan pada `Netron`. Pipeline tersebut menyediakan:

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

Setiap pendaftaran menerima `MiddlewareConfig` opsional
(`{ name, priority?, condition?, onError?, services?, methods? }`) dan
sebuah `MiddlewareStage`. Dalam praktiknya, server HTTP menghubungkan
bawaannya sendiri (request-id, ekstraksi token, `NetronAuthMiddleware`);
kode bootstrap aplikasi menambahkan middleware kustom di tempat
transport dibangun.

## Stage dan urutan {#stages-and-order}

Pipeline berjalan dalam lima **stage** (`MiddlewareStage`), dan di dalam
satu stage, middleware diurutkan berdasarkan `priority` (nilai lebih kecil
berjalan lebih dulu, default `100`):

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — paling awal; server HTTP mendaftarkan request-id
  dan ekstraksi token di sini.
- **`PRE_INVOKE`** — sebelum metode dijalankan; autentikasi/otorisasi
  (`NetronAuthMiddleware`), pembatasan laju (rate limiting), dan validasi berada di sini.
- **`POST_INVOKE` / `POST_PROCESS`** — setelah dispatch; pembentukan
  respons, kompresi, dan pencatatan log.
- **`ERROR`** — berjalan ketika sebuah stage melempar error.

Tempatkan pemeriksaan yang lebih ringan sebelum yang berat (pengecekan
batas laju sebelum parsing yang berat) dengan memberinya nilai `priority` yang lebih rendah.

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

Titan juga menyertakan factory middleware siap pakai pada `NetronBuiltinMiddleware`
dan `HttpBuiltinMiddleware` (`@omnitron-dev/titan/netron/transport/http`):

| Namespace | Helper middleware siap pakai |
| --- | --- |
| `NetronBuiltinMiddleware` | `requestId`, `logging`, `metrics`, `tracingMiddleware`, `validationMiddleware`, `rateLimit`, `circuitBreaker`, `timeoutMiddleware`, `retryMiddleware`, `cachingMiddleware`, `authenticationMiddleware`, `authorizationMiddleware`, `compressionMiddleware` (ditambah alias `*Middleware`) |
| `HttpBuiltinMiddleware` | `cors`, `compression`, `bodyParserMiddleware`, `securityHeadersMiddleware`, `requestIdMiddleware`, `requestLoggingMiddleware` |

## Kebijakan per metode melalui dekorator {#per-method-policy-via-decorators}

Dekorator metode (`@Auth`, `@RateLimit`, `@Cache`) dari
`@omnitron-dev/titan/decorators` **bukan** kelas middleware — dekorator tersebut
menempelkan `reflect-metadata` ke metode (`METHOD_AUTH`, `METHOD_RATE_LIMIT`,
`METHOD_CACHE`).

- **`@Auth` (dan `@Public({ auth })`)** DITERAPKAN secara otomatis oleh
  middleware autentikasi HTTP Netron dan oleh jalur dispatch inline pada WebSocket / TCP / Unix.
- **`@RateLimit` dan `@Cache` dari `@omnitron-dev/titan/decorators`** hanya
  menyematkan metadata pada `v0.4.43` — dispatcher Netron **tidak**
  menerapkannya secara otomatis. Untuk pembatasan laju per metode, gunakan `@RateLimit`
  dari [`@omnitron-dev/titan-ratelimit`](../modules/ratelimit.mdx) atau
  `BuiltInPolicies.rateLimit` di dalam `@Auth({ policies })`; untuk anggaran permintaan
  di seluruh listener, konfigurasikan `TransportRequestLimiter` / `options.rateLimit` pada
  server transport.

```typescript
import { Public, Auth } from '@omnitron-dev/titan/decorators';
import { RateLimit } from '@omnitron-dev/titan-ratelimit';

@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, windowMs: 60_000 })
async dangerousOp() { /* … */ }
```

Kebijakan otorisasi juga dapat dinyatakan secara inline pada `@Public` itu sendiri
(`@Public({ auth: { roles: ['admin'], scopes: ['write:users'] } })`).

## Membatasi cakupan middleware ke metode tertentu {#scoping-middleware-to-specific-methods}

Tidak ada dekorator `@Skip`. Untuk membatasi (atau mengecualikan) middleware,
gunakan filter pendaftaran pada `MiddlewareConfig` — `services` /
`methods` (daftar string atau `RegExp`) dan `condition`:

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

Middleware autentikasi bawaan (`createAuthMiddleware` /
`NetronAuthMiddleware`) juga menerima opsi
`skipServices` / `skipMethods` (`AuthMiddlewareOptions`), dan middleware
mana pun dapat mengatur `ctx.skipRemaining` untuk memintas sisa
stage-nya (dipatuhi oleh pipeline pada `ctx.skipRemaining` di `MiddlewarePipeline`).

## Memodifikasi permintaan {#modifying-the-request}

Middleware dapat mengubah `ctx.input` sebelum memanggil `next()` — misalnya,
menormalisasi input atau menyuntikkan data turunan:

```typescript
const trim: MiddlewareFunction = async (ctx, next) => {
  if (Array.isArray(ctx.input)) {
    ctx.input = ctx.input.map(a => typeof a === 'string' ? a.trim() : a);
  }
  await next();
};
```

Lakukan mutasi seperlunya saja. Validasi per metode lebih cocok untuk
aturan konten; middleware sebaiknya menangani transformasi lintas-fungsi
(normalisasi, pemangkasan spasi/trimming, konversi ke bentuk kanonik).

## Memodifikasi respons {#modifying-the-response}

`next()` menjalankan dispatch dan mengisi `ctx.result`; lakukan transformasi setelahnya:

```typescript
const stamp: MiddlewareFunction = async (ctx, next) => {
  await next();
  if (typeof ctx.result === 'object' && ctx.result !== null) {
    ctx.result = { ...ctx.result, _serverTimeMs: Date.now() };
  }
};
```

Berguna untuk pembungkus respons, penyematan versi, dan redaksi data.

## Intersepsi error {#error-interception}

Error saat dispatch muncul sebagai lemparan (throw) dari `next()` (dan juga diatur
pada `ctx.error`). Pola yang umum digunakan:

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

Hindari menelan error begitu saja. Error yang ditekan oleh middleware menjadi
kegagalan senyap; klien melihat respons berhasil yang tidak memiliki
hasil sebenarnya.

## Anti-pola {#anti-patterns}

- **Memanggil `next()` lebih dari sekali.** Hasilnya tidak terdefinisi.
  Beberapa middleware dalam rantai akan berjalan dua kali; klien dapat menerima
  dua respons atau respons yang rusak.
- **Melewati `next()` berdasarkan suatu kondisi.** Jika Anda memintas
  metode tersebut, Anda harus menghasilkan nilai kembalian. Melewati `next()` adalah
  pola yang tepat untuk middleware caching (mengembalikan nilai dari cache); untuk
  guard, lempar error sebagai gantinya.
- **Pekerjaan asinkron berdurasi panjang.** Setiap middleware memperpanjang durasi
  panggilan. Jaga agar middleware tetap cepat atau jalankan secara asinkron setelah
  `next()` selesai (misalnya pencatatan log asinkron).
- **Berbagi state antar-middleware melalui variabel global.** Gunakan
  `ctx.metadata` — sifatnya per panggilan dan terisolasi.
