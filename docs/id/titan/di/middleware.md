---
sidebar_position: 7
id: "id/titan/di/middleware"
slug: "/id/docs/titan/di/middleware"
title: "Middleware DI"
description: "Membungkus resolusi container itu sendiri — retry, caching, rate-limit, circuit-breaker, logging, validasi, dan transaksi."
locale: "id"
canonicalId: "titan/di/middleware"
canonicalSha256: "2c2b58316a4fa4aa"
---

# Middleware DI {#di-middleware}

Middleware DI membungkus **resolusi container**. Middleware ini berjalan pada
waktu konstruksi, bukan pada waktu pemanggilan. Gunakan untuk menambahkan
perilaku lintas-fungsi pada cara provider dikonstruksi, bukan pada cara
metodenya dipanggil.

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
> resolusi provider. Untuk membungkus pengiriman RPC per pemanggilan,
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
- `scope` — cakupan resolusi saat ini.
- `parent` — resolusi yang memicu resolusi ini (pelacakan kedalaman +
  siklus).

`next()` meresolusi provider; panggil tepat satu kali dan kembalikan
nilainya.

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

| Middleware                 | Tujuan                                                    |
| -------------------------- | --------------------------------------------------------- |
| `RetryMiddleware`          | Mengulang konstruksi jika melemparkan error               |
| `LoggingMiddleware`        | Mencatat setiap resolusi beserta waktunya (menggunakan `createNullLogger()` — senyap kecuali diganti oleh middleware logging kustom) |
| `CachingMiddleware`        | Menyimpan cache instance yang telah diresolusi berdasarkan nama token ketika sebuah `Map` dilampirkan ke `(container as any).__middlewareCache` (jika tidak, tidak melakukan apa-apa) |
| `RateLimitMiddleware`      | Menolak resolusi yang melampaui ambang batas (**asinkron** — memerlukan `resolveAsync()`) |
| `ValidationMiddleware`     | Memvalidasi instance yang telah diresolusi terhadap skema |
| `TransactionMiddleware`    | Membungkus resolusi dalam transaksi (konteks yang sadar DB) |
| `CircuitBreakerMiddleware` | Membuka sirkuit setelah kegagalan resolusi berturut-turut |

Middleware ini hadir dalam dua bentuk. `LoggingMiddleware`, `CachingMiddleware`,
`RetryMiddleware`, `ValidationMiddleware`, dan `TransactionMiddleware`
adalah **objek middleware siap pakai** (`export const … = createMiddleware(…)`)
— tambahkan secara langsung. `CircuitBreakerMiddleware` dan
`RateLimitMiddleware` adalah **kelas** yang Anda instansiasi dengan `new`
(misalnya `new RateLimitMiddleware(100, 60000)`).

## Menerapkan middleware {#applying-middleware}

Middleware ditambahkan satu per satu melalui `container.addMiddleware()`,
yang mengembalikan container untuk chaining:

```typescript
const container = createContainer();

container.addMiddleware(LoggingMiddleware);
container.addMiddleware(CachingMiddleware);
container.addMiddleware(new CircuitBreakerMiddleware({ threshold: 5 }));
// Note: RateLimitMiddleware is async — once added, resolve tokens with
// `await container.resolveAsync(token)` (sync `container.resolve()` throws
// `Middleware async/sync mismatch`).
container.addMiddleware(new RateLimitMiddleware(100, 60000)); // 100/min
```

> **Middleware sinkron vs asinkron:** Setiap middleware yang fungsi `execute`-nya
> mengembalikan `Promise` (termasuk `RateLimitMiddleware` dan middleware kustom
> `async` mana pun) hanya dapat berjalan di bawah `await container.resolveAsync(token)`.
> Memanggil `container.resolve(token)` secara sinkron saat middleware asinkron terdaftar
> akan melemparkan `TitanError('Middleware async/sync mismatch: ...')`. Tulis
> fungsi `execute` yang sinkron ketika pemanggil menggunakan `container.resolve()`.

Urutan eksekusi diatur oleh field `priority` masing-masing middleware
(prioritas lebih tinggi berjalan lebih dulu); container mengurutkannya saat penyisipan.
Tidak ada pengurutan berdasarkan posisi array — tetapkan `priority` secara eksplisit
ketika urutan penting.

## Middleware kustom melalui `createMiddleware` {#custom-middleware-via-createmiddleware}

```typescript
import { createMiddleware, getTokenName } from '@omnitron-dev/titan/nexus';

// Async middleware — invoke resolutions via `await container.resolveAsync(...)`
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

## Mengomposisikan middleware {#composing-middleware}

`composeMiddleware(...middlewares)` menerima middleware sebagai argumen rest
dan menghasilkan satu middleware yang merangkaikannya. Berguna untuk mengelompokkan
middleware yang saling terkait sebagai satu unit, lalu menambahkan komposit tersebut
dengan satu pemanggilan `addMiddleware()`.

`MiddlewarePipeline` adalah kelas yang menjalankan eksekusi;
container membuatnya secara internal, tetapi Anda dapat mengonstruksinya
sendiri jika perlu menguji middleware secara terisolasi.

## Eksekusi kondisional {#conditional-execution}

Middleware dapat memilih untuk dilewati pada setiap resolusi melalui `condition`:

```typescript
const ExpensiveMiddleware: Middleware = {
  name: 'expensive',
  condition: (ctx) => ctx.token === MY_TOKEN,
  execute: async (ctx, next) => { /* … */ return next(); },
};
```

Ketika `condition(ctx)` mengembalikan false, middleware dilewati untuk
resolusi tersebut dan `next()` berjalan secara langsung.

## Middleware per token {#per-token-middleware}

Nexus tidak memiliki filter `tokens` bawaan pada konstruktor middleware maupun
field `middleware:` pada definisi provider. Batasi cakupan middleware ke token
tertentu menggunakan `condition: (ctx) => ctx.token === MY_TOKEN` (atau
`condition: (ctx) => TARGET_TOKENS.has(ctx.token)`) seperti yang ditunjukkan di atas.

## Kapan menulis middleware DI {#when-to-write-di-middleware}

Middleware DI kustom tergolong *jarang*. Middleware bawaan sudah mencakup sebagian besar kasus.
Tulis milik Anda sendiri ketika Anda membutuhkan:

- **Telemetri khusus proyek** — mengirim ke backend metrik yang
  tidak diketahui oleh middleware bawaan.
- **Validasi lintas-fungsi** — memastikan setiap provider yang
  diresolusi sesuai dengan skema.
- **Instrumentasi tracing** — melampirkan span pada setiap resolusi.
- **Middleware khusus pengujian** — menangkap grafik resolusi untuk
  asersi pengujian.

Sebagian besar kode aplikasi tidak memerlukan middleware DI sama sekali.

## Anti-pola {#anti-patterns}

- **Menempatkan logika bisnis di dalam middleware DI.** Middleware ini berjalan
  pada waktu konstruksi, bukan per pemanggilan. Urusan pemanggilan metode termasuk
  dalam ranah middleware Netron.
- **Efek samping di dalam middleware.** Middleware seharusnya mengamati dan
  mendekorasi, bukan memutasi aplikasi. Middleware yang mendaftarkan
  lebih banyak provider merupakan indikasi kode yang kurang baik.
- **Pekerjaan asinkron yang seharusnya berada di `onStart`.** Penyiapan yang berat
  seharusnya berada di dalam hook siklus hidup di mana framework dapat mengurutkannya.
