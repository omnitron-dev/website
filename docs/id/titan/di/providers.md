---
sidebar_position: 2
id: "id/titan/di/providers"
slug: "/id/docs/titan/di/providers"
title: "Provider"
description: "Jenis-jenis provider yang dipahami Nexus dan helper untuk membuatnya."
locale: "id"
canonicalId: "titan/di/providers"
canonicalSha256: "8ef7881ccbbc1411"
---

# Provider {#providers}

Sebuah provider memberi tahu container *cara* menghasilkan nilai untuk sebuah token.
Nexus menyediakan empat bentuk inti beserta varian async / kondisional / multi
— serta fungsi helper yang menghasilkannya.

```typescript
import {
  createValueProvider,
  createFactoryProvider,
  createClassProvider,
  createTokenProvider,
  createMultiProvider,
  createConditionalProvider,
  isAsyncProvider,
  isMultiProvider,
  isConstructor,
  hasScope,
} from '@omnitron-dev/titan/nexus';
```

## 1. ClassProvider — `useClass` {#1-classprovider--useclass}

Bawaan (default). Container memanggil `new` pada class tersebut, dengan menyelesaikan
dependensi konstruktornya terlebih dahulu.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
  inject:   [],                // explicit dependency list for this provider
  multi:    false,             // single token
});
```

Sebuah `ClassProvider` juga menerima `condition` (predikat konteks) dan
`fallback` (provider yang digunakan saat kondisi gagal). `async` dan
`timeout`/`retry` dimiliki oleh `FactoryProvider`, bukan `ClassProvider`.

Di Titan, inilah hasil konversi dari `@Module({ providers: [ConsoleLogger] })`.
Bentuk class polos merupakan bentuk ringkas (shorthand):

```typescript
@Module({ providers: [ConsoleLogger] })   // same as { useClass: ConsoleLogger }
```

Gunakan saat: nilainya berupa class yang Anda kendalikan dan container
dapat mengonstruksinya.

## 2. ValueProvider — `useValue` {#2-valueprovider--usevalue}

Nilai yang sudah dibuat sebelumnya. Container mengembalikan nilai yang sama setiap saat.

```typescript
container.register(API_KEY, { useValue: 'sk_live_…' });
container.register(CONFIG,  { useValue: { tier: 'redis-lru', max: 10_000 } });
```

Atau melalui helper — perhatikan bahwa helper menerima token dan mengembalikan
tuple `[token, provider]` yang siap di-spread ke dalam `register`:

```typescript
const [token, provider] = createValueProvider(API_KEY, 'sk_live_…');
container.register(token, provider);
```

Gunakan saat: nilainya berupa data, objek eksternal, atau konstanta.

## 3. FactoryProvider — `useFactory` {#3-factoryprovider--usefactory}

Sebuah fungsi yang dipanggil sekali (per scope) untuk menghasilkan nilai. Factory
dapat mendeklarasikan dependensinya sendiri melalui `inject`.

```typescript
container.register(DB_POOL, {
  useFactory: (config: ConfigService) => {
    return createPool({
      url: config.get('database.url'),
      max: config.get('database.pool.max'),
    });
  },
  inject: [ConfigService],
  scope:  Scope.Singleton,
});
```

Factory dapat mengembalikan Promise; deklarasikan dengan `async: true` atau gunakan
`resolveAsync` di sisi pemanggil:

```typescript
container.register(REDIS_CLIENT, {
  useFactory: async (config: ConfigService) => {
    const client = createRedisClient({ url: config.get('redis.url') });
    await client.connect();
    return client;
  },
  inject: [ConfigService],
  async:  true,
  scope:  Scope.Singleton,
});

const redis = await container.resolveAsync(REDIS_CLIENT);
```

Saat menggunakan `resolveAsync` (atau `resolveManyAsync`), sebuah `FactoryProvider` juga dapat
mendeklarasikan `timeout` (ms) dan `retry`:

- Nilai `timeout` positif membatasi setiap percobaan factory — termasuk fungsi biasa
  yang mengembalikan Promise meskipun tanpa `async: true` (atur `async: true` pada
  async factory yang dibungkus untuk mencegah pemanggilan `resolve()` sinkron secara tidak sengaja).
- Dependensi yang di-inject diselesaikan sebelum timer batas waktu dimulai: percobaan ke-1
  menggunakan kembali dependensi yang telah diselesaikan tersebut tanpa menyelesaikan ulang dependensi transient secara ganda, sedangkan
  percobaan ulang berikutnya menyelesaikan dependensi transient baru. Inisialisasi hanya berjalan
  setelah factory berhasil, dan timer batas waktu langsung dibersihkan
  saat selesai (settlement).
- Terjadinya timeout **tidak** membatalkan body factory yang sudah berjalan — aktifkan
  `retry` hanya pada factory yang aman untuk berjalan tumpang tindih.
- `clearCache()` membatasi (fence) resolusi async yang usang agar factory yang sedang berjalan tidak dapat
  mengisi kembali cache yang sudah dibersihkan sambil tetap menjaga pelacakan disposal;
  `destroyInstances()` dan `dispose()` menolak pembuatan yang terlambat diselesaikan saat masih berjalan dengan
  `ContainerDisposedError` dan membuang (dispose) resource yang terlambat dan tidak diklaim.

Gunakan saat: nilai memerlukan penyiapan async, logika konstruksi
yang kompleks, atau keputusan saat runtime.

## 4. TokenProvider — `useToken` {#4-tokenprovider--usetoken}

Membuat alias dari satu token ke token lainnya. Menyelesaikan alias akan mengembalikan apa pun
yang dihasilkan oleh token tujuan.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
});

container.register(AUDIT_LOGGER, {
  useToken: LOGGER,           // same instance as LOGGER
});
```

Gunakan saat: Anda ingin dua token merujuk pada objek yang sama —
feature flag yang mengatur implementasi mana yang dipakai, pembungkus abstraksi,
atau migrasi bertahap antara dua interface.

## 5. MultiProvider — `multi: true` (atau `createMultiProvider`) {#5-multiprovider--multi-true-or-createmultiprovider}

Beberapa provider didaftarkan pada multi-token yang sama. Gunakan `resolveAll`
(atau `@InjectAll` dari `@omnitron-dev/titan/decorators` di dalam konstruktor) untuk
menyelesaikan semuanya sebagai array (`container.resolve(VALIDATORS)` hanya mengembalikan
provider **pertama** yang terdaftar dan melemparkan `DependencyNotFoundError` jika tidak ada
yang terdaftar):

```typescript
import { createMultiToken } from '@omnitron-dev/titan/nexus';

const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator }, { multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator }, { multi: true });

const validators = container.resolveAll(VALIDATORS);  // IValidator[]
```

Lihat [Multi-injection](./multi-injection.md) untuk pola selengkapnya.

## Provider kondisional — `createConditionalProvider` {#conditional-providers--createconditionalprovider}

```typescript
import { createConditionalProvider } from '@omnitron-dev/titan/nexus';

// createConditionalProvider(token, provider, condition, fallback?)
// returns a [token, provider] tuple with `condition`/`fallback` attached.
const [token, provider] = createConditionalProvider(
  BILLING_SERVICE,
  { useClass: StripeBillingService, scope: Scope.Singleton },
  (ctx) => ctx.metadata?.billingProvider === 'stripe',
  { useClass: NoopBillingService },
);

container.register(token, provider);
```

Predikat `condition` dijalankan saat waktu resolusi terhadap
`ResolutionContext`; jika mengembalikan false, provider `fallback` akan
digunakan. (`condition` dan `fallback` adalah field tingkat pertama pada setiap
bentuk provider — lihat `types.ts`.)

## Ringkasan opsi provider {#provider-options-summary}

| Opsi         | Default              | Efek                                                                      |
| ------------ | -------------------- | ------------------------------------------------------------------------- |
| `scope`      | `Scope.Singleton`    | Masa hidup (lifetime) — lihat [Scope](./scopes.md)                        |
| `inject`     | `[]`                 | Token untuk argumen `useFactory` atau parameter konstruktor               |
| `multi`      | `false`              | Multi-injection — beberapa provider per token                             |
| `async`      | `false`              | Khusus `FactoryProvider` — provider menghasilkan Promise (memblokir `resolve()` sinkron) |
| `timeout`    | —                    | Khusus `FactoryProvider` — batas waktu per percobaan dalam ms di bawah `resolveAsync` (juga membatasi factory Promise non-`async`) |
| `retry`      | —                    | Khusus `FactoryProvider` — kebijakan percobaan ulang untuk async factory yang aman terhadap tumpang tindih di bawah `resolveAsync` |
| `condition`  | —                    | Predikat konteks; beralih ke `fallback` saat bernilai false               |
| `fallback`   | —                    | Provider yang digunakan saat `condition` mengembalikan false              |

## Predikat provider {#provider-predicates}

Predikat helper untuk introspeksi:

| Fungsi                         | Apa yang diperiksa                                                          |
| ------------------------------ | --------------------------------------------------------------------------- |
| `isConstructor(value)`         | Apakah nilai merupakan konstruktor class?                                   |
| `isAsyncProvider(provider)`    | Apakah provider menghasilkan Promise?                                       |
| `isMultiProvider(provider)`    | Apakah terdaftar sebagai `multi: true`?                                     |
| `hasScope(provider, scope)`    | Apakah `provider` mendeklarasikan `Scope` yang ditentukan (`provider.scope === scope`)? |

## Memilih jenis provider {#choosing-between-provider-types}

| Jika Anda memiliki …                                         | Gunakan                          |
| ------------------------------------------------------------ | -------------------------------- |
| Class yang dapat langsung di-`new`                           | `useClass`                       |
| Objek yang sudah dibuat, literal, atau konstanta             | `useValue`                       |
| Fungsi yang menghasilkan nilai (sinkron atau async)          | `useFactory`                     |
| Satu token yang harus mencerminkan token lain                | `useToken`                       |
| Beberapa kontribusi independen ke satu konsumen              | `multi: true`                    |
| Kondisional berdasarkan konteks / konfigurasi                | `createConditionalProvider`      |

## Anti-pola {#anti-patterns}

- **`useFactory` untuk konstruksi sepele.** Jika factory hanya berupa
  `() => new MyClass()`, gunakan `useClass`.
- **`useValue` untuk state bersama yang dapat diubah (mutable).** Provider `useValue`
  memberikan *referensi yang sama* setiap saat. Jika konsumen mengubahnya,
  state tersebut menjadi global. Bungkus state yang dapat diubah ke dalam sebuah class.
- **Async provider di hot path.** Resolusi async menunggu
  Promise pada setiap pemanggilan (per scope). Sebaiknya gunakan penyiapan async secara eager di dalam
  lifecycle hook `onStart`.

## Disposal dan pembersihan cache {#disposal-and-cache-clearing}

`container.clearCache()` membersihkan baik instance yang di-cache container maupun
entri `resolutionState.resolved` yang sedang berjalan tanpa mengubah `scopedInstances`
induk. Pemanggilan `container.dispose()` secara konkuren melacak graf
disposal aktif melalui `AsyncLocalStorage`: pemanggil independen menunggu pembongkaran (teardown) penuh
sebelum `LifecycleEvent.ContainerDisposed` dipicu (dapat diperiksa melalui
`LifecycleManager.hasListeners(event)`), sedangkan pemanggilan `dispose()` bersarang yang siklik
langsung kembali alih-alih mengalami deadlock.
