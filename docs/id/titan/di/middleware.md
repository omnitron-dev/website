---
sidebar_position: 7
id: "id/titan/di/middleware"
slug: "/id/docs/titan/di/middleware"
title: "Middleware DI"
description: "Bungkus proses resolusi kontainer itu sendiri — coba ulang, caching, pembatasan laju, pemutus sirkuit, pencatatan log, validasi, dan transaksi."
locale: "id"
canonicalId: "titan/di/middleware"
canonicalSha256: "264a7e3a70fa8598"
---

# Middleware DI {#di-middleware}

Middleware DI membungkus **resolusi kontainer**. Middleware ini berjalan pada waktu konstruksi, bukan pada waktu pemanggilan. Gunakan untuk menambahkan perilaku lintas bagian (cross-cutting) terhadap cara provider dikonstruksi, bukan terhadap cara metode mereka dipanggil.

```typescript
import {
  type Middleware,
  type MiddlewareFunction,
  type MiddlewareNext,
  type MiddlewareResult,
  createMiddleware,
  composeMiddleware,
  MiddlewarePipeline,
  // Built-ins
  RetryMiddleware,
  LoggingMiddleware,
  CachingMiddleware,
  RateLimitMiddleware,
  ValidationMiddleware,
  TransactionMiddleware,
  CircuitBreakerMiddleware,
} from '@omnitron-dev/titan/nexus';
```

> **Middleware DI ≠ middleware Netron.** Halaman ini membahas pembungkusan
> resolusi provider. Untuk membungkus pengiriman RPC per panggilan,
> lihat [Middleware Netron](../netron/middleware.md).

## Antarmuka `Middleware` {#the-middleware-interface}

```typescript
interface Middleware<T = unknown> {
  name:     string;
  execute:  (context: MiddlewareContext<T>, next: () => T | Promise<T>) => T | Promise<T>;
  priority?: number;
  condition?: (context: MiddlewareContext<T>) => boolean;
  onError?:   (error: Error, context: MiddlewareContext<T>) => void;
}
```

`context` membawa:

- `token` — token yang sedang diresolusi.
- `scope` — cakupan (scope) resolusi saat ini.
- `parent` — resolusi yang memicu resolusi ini (pelacakan kedalaman + siklus).

`next()` meresolusi provider; panggil tepat satu kali dan kembalikan nilainya.

## Middleware bawaan {#built-in-middleware}

```mermaid
flowchart LR
  Resolve[container.resolve]
  Resolve --> M1[Logging]
  M1 --> M2[Retry]
  M2 --> M3[Caching]
  M3 --> M4[CircuitBreaker]
  M4 --> M5[Provider executes]
```

| Middleware                 | Tujuan                                                                     |
| -------------------------- | -------------------------------------------------------------------------- |
| `RetryMiddleware`          | Mencoba ulang konstruksi jika melempar error                               |
| `LoggingMiddleware`        | Mencatat setiap resolusi beserta waktu eksekusinya                         |
| `CachingMiddleware`        | Meng-cache instance yang telah diresolusi berdasarkan token + konteks      |
| `RateLimitMiddleware`      | Menolak resolusi yang melebihi ambang batas                                |
| `ValidationMiddleware`     | Memvalidasi instance yang telah diresolusi terhadap sebuah skema           |
| `TransactionMiddleware`    | Membungkus resolusi dalam transaksi (konteks yang sadar DB)                |
| `CircuitBreakerMiddleware` | Membuka sirkuit setelah terjadi kegagalan resolusi secara berturut-turut   |

Middleware ini hadir dalam dua bentuk. `LoggingMiddleware`, `CachingMiddleware`,
`RetryMiddleware`, `ValidationMiddleware`, dan `TransactionMiddleware`
adalah **objek middleware siap pakai** (`export const … = createMiddleware(…)`)
— tambahkan secara langsung. `CircuitBreakerMiddleware` dan
`RateLimitMiddleware` adalah **class** yang Anda instansiasi dengan `new`
(misalnya `new RateLimitMiddleware(100, 60000)`).

## Menerapkan middleware {#applying-middleware}

Middleware ditambahkan satu per satu melalui `container.addMiddleware()`,
yang mengembalikan kontainer untuk chaining:

```typescript
const container = createContainer();

container.addMiddleware(LoggingMiddleware);
container.addMiddleware(CachingMiddleware);
container.addMiddleware(new CircuitBreakerMiddleware({ threshold: 5 }));
container.addMiddleware(new RateLimitMiddleware(100, 60000)); // 100/min
```

Urutan eksekusi diatur oleh field `priority` masing-masing middleware
(prioritas yang lebih tinggi berjalan lebih dulu); kontainer mengurutkannya saat penyisipan. Tidak ada pengurutan berdasarkan posisi array — tetapkan `priority` secara eksplisit saat urutan eksekusi penting.

## Middleware kustom melalui `createMiddleware` {#custom-middleware-via-createmiddleware}

```typescript
import { createMiddleware, getTokenName } from '@omnitron-dev/titan/nexus';

const InstrumentationMiddleware = createMiddleware({
  name:    'instrumentation',
  execute: async (ctx, next) => {
    const t0 = performance.now();
    try {
      const instance = await next();
      // `ctx.token` is a ServiceIdentifier: a class, a string, a symbol or a
      // Token. Only two of those have `.name`, so use the exported helper.
      metrics.histogram('di.resolve.ms', { token: getTokenName(ctx.token) })
        .observe(performance.now() - t0);
      return instance;
    } catch (e) {
      metrics.counter('di.resolve.errors', { token: getTokenName(ctx.token) }).inc();
      throw e;
    }
  },
});

container.addMiddleware(InstrumentationMiddleware);
```

## Menyusun middleware {#composing-middleware}

`composeMiddleware(...middlewares)` menerima middleware sebagai rest argument
dan menghasilkan satu middleware tunggal yang merangkainya. Berguna untuk mengelompokkan
middleware terkait sebagai satu unit tunggal, lalu menambahkan komposit tersebut dengan satu
panggilan `addMiddleware()`.

`MiddlewarePipeline` adalah class yang menggerakkan eksekusi; kontainer
membuatnya secara internal, tetapi Anda dapat membuat instance-nya
sendiri jika perlu menguji middleware secara terisolasi.

## Eksekusi kondisional {#conditional-execution}

Middleware dapat memilih untuk tidak ikut serta pada setiap resolusi melalui `condition`:

```typescript
const ExpensiveMiddleware: Middleware = {
  name: 'expensive',
  condition: (ctx) => ctx.token === MY_TOKEN,
  execute: async (ctx, next) => { /* … */ return next(); },
};
```

Ketika `condition(ctx)` mengembalikan nilai false, middleware tersebut dilewati untuk
resolusi itu dan `next()` berjalan secara langsung.

## Middleware per token {#per-token-middleware}

Beberapa rangkaian middleware mendukung penerapan per token. Periksa
middleware bawaan spesifik untuk mengetahui apakah ia menerima filter `tokens`, dan periksa definisi
provider untuk field `middleware:`. Permukaan API pastinya bervariasi dan didokumentasikan di kode sumber masing-masing middleware.

## Kapan harus menulis middleware DI {#when-to-write-di-middleware}

Middleware DI kustom *jarang* diperlukan. Middleware bawaan sudah mencakup sebagian besar kasus.
Tulis middleware Anda sendiri saat Anda membutuhkan:

- **Telemetri spesifik proyek** — mengirim data ke backend metrik yang
  tidak diketahui oleh middleware bawaan.
- **Validasi lintas bagian** — memastikan setiap provider yang diresolusi
  sesuai dengan suatu skema.
- **Instrumentasi tracing** — melampirkan span ke setiap resolusi.
- **Middleware khusus pengujian** — menangkap graf resolusi untuk
  assertion pengujian.

Sebagian besar kode aplikasi tidak memerlukan middleware DI sama sekali.

## Anti-pola {#anti-patterns}

- **Menempatkan logika bisnis di middleware DI.** Middleware ini berjalan pada
  waktu konstruksi, bukan per panggilan. Urusan pemanggilan metode seharusnya berada di
  middleware Netron.
- **Efek samping di dalam middleware.** Middleware seharusnya mengamati dan
  mendekorasi, bukan memutasi aplikasi. Middleware yang
  mendaftarkan lebih banyak provider adalah tanda desain yang kurang baik (code smell).
- **Pekerjaan asinkron yang seharusnya berada di `onStart`.** Persiapan berat semestinya
  berada di hook siklus hidup (lifecycle hook) tempat framework dapat mengatur urutannya.
