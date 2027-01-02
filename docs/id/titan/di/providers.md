---
sidebar_position: 2
id: "id/titan/di/providers"
slug: "/id/docs/titan/di/providers"
title: "Penyedia"
description: "Jenis-jenis provider yang dipahami Nexus serta helper yang membangunnya."
locale: "id"
canonicalId: "titan/di/providers"
canonicalSha256: "278e75e9c7cb7760"
---

# Penyedia {#providers}

Sebuah provider memberi tahu container *cara* menghasilkan nilai untuk suatu token. Nexus menyediakan empat bentuk inti ditambah varian async / kondisional / multi — serta fungsi helper yang menghasilkannya.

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

Bentuk bawaan. Container memanggil `new` pada kelas tersebut, dengan me-resolve dependensi konstruktornya terlebih dahulu.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
  inject:   [],                // explicit dependency list for this provider
  multi:    false,             // single token
});
```

Sebuah `ClassProvider` juga menerima `condition` (predikat konteks) dan `fallback` (provider yang digunakan saat kondisi gagal). `async` dan `timeout`/`retry` merupakan milik `FactoryProvider`, bukan `ClassProvider`.

Di Titan, bentuk inilah yang dihasilkan oleh `@Module({ providers: [ConsoleLogger] })`. Bentuk kelas polos merupakan penulisan singkat:

```typescript
@Module({ providers: [ConsoleLogger] })   // same as { useClass: ConsoleLogger }
```

Gunakan saat: nilainya berupa kelas yang Anda kendalikan dan dapat dikonstruksi oleh container.

## 2. ValueProvider — `useValue` {#2-valueprovider--usevalue}

Nilai yang sudah dibuat sebelumnya. Container memberikan nilai yang sama setiap kali.

```typescript
container.register(API_KEY, { useValue: 'sk_live_…' });
container.register(CONFIG,  { useValue: { tier: 'redis-lru', max: 10_000 } });
```

Atau melalui helper — perhatikan bahwa helper ini menerima token dan mengembalikan tuple `[token, provider]` yang siap di-spread ke `register`:

```typescript
const [token, provider] = createValueProvider(API_KEY, 'sk_live_…');
container.register(token, provider);
```

Gunakan saat: nilainya berupa data, objek eksternal, atau konstanta.

## 3. FactoryProvider — `useFactory` {#3-factoryprovider--usefactory}

Sebuah fungsi yang dipanggil sekali (per scope) untuk menghasilkan nilai. Factory dapat mendeklarasikan dependensinya sendiri melalui `inject`.

```typescript
container.register(DB_POOL, {
  useFactory: (config: ConfigService) => {
    return createPool({
      url: config.get('database.url'),
      max: config.get('database.pool.max'),
    });
  },
  inject: [CONFIG_SERVICE_TOKEN],
  scope:  Scope.Singleton,
});
```

Factory dapat mengembalikan Promise; deklarasikan dengan `async: true` atau gunakan `resolveAsync` di sisi pemanggil:

```typescript
container.register(REDIS_CLIENT, {
  useFactory: async (config: ConfigService) => {
    const client = createRedisClient({ url: config.get('redis.url') });
    await client.connect();
    return client;
  },
  inject: [CONFIG_SERVICE_TOKEN],
  async:  true,
  scope:  Scope.Singleton,
});

const redis = await container.resolveAsync(REDIS_CLIENT);
```

Saat menggunakan `resolveAsync` (atau `resolveManyAsync`), sebuah `FactoryProvider` juga dapat mendeklarasikan `timeout` (ms) dan `retry`:

- Nilai `timeout` positif membatasi setiap percobaan factory — termasuk fungsi biasa yang mengembalikan Promise meskipun tanpa `async: true` (tetapkan `async: true` pada async factory yang dibungkus untuk mencegah pemanggilan `resolve()` sinkron secara tidak sengaja).
- Dependensi yang di-inject di-resolve sebelum timer batas waktu dimulai: percobaan ke-1 menggunakan kembali dependensi yang sudah di-resolve tersebut tanpa me-resolve ulang dependensi transient secara ganda, sedangkan percobaan ulang berikutnya me-resolve dependensi transient baru. Inisialisasi hanya berjalan setelah factory berhasil, dan timer batas waktu segera dibersihkan saat settlement.
- Terjadinya timeout **tidak** membatalkan isi factory yang sedang berjalan — aktifkan `retry` hanya pada factory yang aman untuk tumpang tindih.
- `clearCache()` membatasi resolusi async yang sudah kedaluwarsa agar factory yang sedang berjalan (in-flight) tidak dapat mengisi ulang cache yang telah dibersihkan sembari tetap menjaga pelacakan disposal; `destroyInstances()` dan `dispose()` menolak pembuatan in-flight yang terlambat dengan `ContainerDisposedError` serta melakukan dispose terhadap resource terlambat yang tidak diklaim.

Gunakan saat: nilai membutuhkan penyiapan async, logika konstruksi yang kompleks, atau keputusan pada waktu runtime.

## 4. TokenProvider — `useToken` {#4-tokenprovider--usetoken}

Membuat alias dari satu token ke token lainnya. Me-resolve alias tersebut akan mengembalikan apa pun yang dihasilkan oleh token lainnya.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
});

container.register(AUDIT_LOGGER, {
  useToken: LOGGER,           // same instance as LOGGER
});
```

Gunakan saat: Anda ingin dua token merujuk pada objek yang sama — feature flag yang menentukan implementasi mana yang dipakai, pembungkus abstraksi, atau migrasi bertahap di antara dua antarmuka.

## 5. MultiProvider — `multi: true` (atau `createMultiProvider`) {#5-multiprovider--multi-true-or-createmultiprovider}

Beberapa provider didaftarkan pada multi-token yang sama. Gunakan `resolveAll` (atau `@InjectAll` from `@omnitron-dev/titan/decorators` di dalam konstruktor) untuk me-resolve semuanya sebagai array (`container.resolve(VALIDATORS)` hanya mengembalikan provider **pertama** yang terdaftar dan melemparkan `DependencyNotFoundError` jika tidak ada yang terdaftar):

```typescript
import { createMultiToken } from '@omnitron-dev/titan/nexus';

const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator }, { multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator }, { multi: true });

const validators = container.resolveAll(VALIDATORS);  // IValidator[]
```

Lihat [Multi-injection](./multi-injection.md) untuk pola lengkapnya.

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

Predikat `condition` dijalankan pada waktu resolusi terhadap `ResolutionContext`; jika mengembalikan nilai false, provider `fallback` yang akan digunakan. (`condition` dan `fallback` adalah field tingkat pertama pada setiap bentuk provider — lihat `types.ts`.)

## Ringkasan opsi provider {#provider-options-summary}

| Opsi         | Default              | Efek                                                        |
| ------------ | -------------------- | ----------------------------------------------------------- |
| `scope`      | `Scope.Singleton`    | Masa hidup (lifetime) — lihat [Scopes](./scopes.md)         |
| `inject`     | `[]`                 | Token untuk argumen `useFactory` atau parameter konstruktor |
| `multi`      | `false`              | Multi-injection — beberapa provider per token               |
| `async`      | `false`              | Khusus `FactoryProvider` — provider menghasilkan Promise (memblokir `resolve()` sinkron) |
| `timeout`    | —                    | Khusus `FactoryProvider` — batas waktu per percobaan dalam ms di bawah `resolveAsync` (juga membatasi factory Promise non-`async`) |
| `retry`      | —                    | Khusus `FactoryProvider` — kebijakan percobaan ulang untuk async factory yang aman terhadap tumpang tindih di bawah `resolveAsync` |
| `condition`  | —                    | Predikat konteks; beralih ke `fallback` saat bernilai false |
| `fallback`   | —                    | Provider yang digunakan saat `condition` mengembalikan nilai false |

## Predikat provider {#provider-predicates}

Predikat helper untuk introspeksi:

| Fungsi                         | Yang diperiksa                              |
| ------------------------------ | ------------------------------------------- |
| `isConstructor(value)`         | Apakah nilai tersebut merupakan konstruktor kelas? |
| `isAsyncProvider(provider)`    | Apakah provider menghasilkan Promise?       |
| `isMultiProvider(provider)`    | Apakah terdaftar sebagai `multi: true`?     |
| `hasScope(provider, scope)`    | Apakah `provider` mendeklarasikan `Scope` yang ditentukan (`provider.scope === scope`)? |

## Memilih di antara jenis provider {#choosing-between-provider-types}

| Jika Anda memiliki …                                         | Gunakan                          |
| ------------------------------------------------------------ | -------------------------------- |
| Kelas yang dapat Anda `new` secara langsung                  | `useClass`                       |
| Objek yang sudah dibuat sebelumnya, literal, atau konstanta  | `useValue`                       |
| Fungsi yang menghasilkan nilai (sinkron atau async)          | `useFactory`                     |
| Satu token yang harus mencerminkan token lain                | `useToken`                       |
| Beberapa kontribusi independen untuk satu konsumen           | `multi: true`                    |
| Kondisional berdasarkan konteks / konfigurasi                | `createConditionalProvider`      |

## Anti-pattern {#anti-patterns}

- **`useFactory` untuk konstruksi sepele.** Jika factory hanya berupa `() => new MyClass()`, gunakan `useClass`.
- **`useValue` untuk state bersama yang dapat diubah.** Provider `useValue` memberikan *referensi yang sama* setiap kali. Jika konsumen memutasinya, state tersebut menjadi global. Bungkus state yang dapat diubah di dalam sebuah kelas.
- **Provider async di jalur kritis (hot path).** Resolusi async melakukan await terhadap Promise pada setiap pemanggilan (per scope). Lebih baik gunakan penyiapan async secara eager di dalam lifecycle hook `onStart`.

## Disposal dan pembersihan cache {#disposal-and-cache-clearing}

`container.clearCache()` membersihkan baik instance yang di-cache oleh container maupun entri `resolutionState.resolved` yang sedang berjalan (in-flight) saat ini tanpa memutasi `scopedInstances` milik induk. Pemanggilan `container.dispose()` secara konkuren melacak graf disposal yang aktif melalui `AsyncLocalStorage`: pemanggil independen menunggu teardown selesai sepenuhnya sebelum `LifecycleEvent.ContainerDisposed` dipicu (dapat diperiksa melalui `LifecycleManager.hasListeners(event)`), sementara pemanggilan `dispose()` bersarang yang siklik langsung kembali alih-alih mengalami deadlock.
