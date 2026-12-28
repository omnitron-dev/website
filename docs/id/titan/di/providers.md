---
sidebar_position: 2
id: "id/titan/di/providers"
slug: "/id/docs/titan/di/providers"
title: "Penyedia"
description: "Jenis-jenis provider yang dipahami Nexus beserta helper yang membangunnya."
locale: "id"
canonicalId: "titan/di/providers"
canonicalSha256: "f5ed3b8f9485830b"
---

# Penyedia {#providers}

Sebuah provider memberi tahu container *cara* menghasilkan nilai untuk sebuah token.
Nexus menyediakan empat bentuk inti beserta varian async / kondisional / multi
— serta fungsi helper yang membuatnya.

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

Bentuk bawaan. Container memanggil `new` pada class tersebut, dengan menyelesaikan
dependensi konstruktornya terlebih dahulu.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
  inject:   [],                // explicit dependency list for this provider
  multi:    false,             // single token
});
```

`ClassProvider` juga menerima `condition` (sebuah predikat konteks) dan
`fallback` (provider yang digunakan saat kondisi gagal). `async` serta
`timeout`/`retry` merupakan milik `FactoryProvider`, bukan `ClassProvider`.

Di Titan, bentuk inilah yang dihasilkan oleh `@Module({ providers: [ConsoleLogger] })`.
Penulisan class secara langsung merupakan bentuk singkatnya:

```typescript
@Module({ providers: [ConsoleLogger] })   // same as { useClass: ConsoleLogger }
```

Gunakan saat: nilainya berupa class yang Anda kendalikan dan dapat
dibuat instansinya oleh container.

## 2. ValueProvider — `useValue` {#2-valueprovider--usevalue}

Nilai yang sudah dibuat sebelumnya. Container akan mengembalikan nilai yang sama setiap kali diminta.

```typescript
container.register(API_KEY, { useValue: 'sk_live_…' });
container.register(CONFIG,  { useValue: { tier: 'redis-lru', max: 10_000 } });
```

Atau melalui helper — perhatikan bahwa helper menerima token dan mengembalikan
tuple `[token, provider]` yang siap disebar ke `register`:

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

Gunakan saat: nilainya memerlukan inisialisasi async, logika konstruksi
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
misalnya feature flag yang menentukan implementasi mana yang dipakai, wrapper abstraksi,
atau migrasi bertahap di antara dua antarmuka.

## 5. MultiProvider — `multi: true` (atau `createMultiProvider`) {#5-multiprovider--multi-true-or-createmultiprovider}

Beberapa provider didaftarkan pada multi-token yang sama. Gunakan `resolveAll`
(atau `@InjectAll` dari `@omnitron-dev/titan/decorators` pada konstruktor) untuk
menyelesaikan semuanya sebagai array (`container.resolve(VALIDATORS)` hanya mengembalikan
provider **pertama** yang terdaftar dan melempar `DependencyNotFoundError` jika tidak ada
yang terdaftar):

```typescript
import { createMultiToken } from '@omnitron-dev/titan/nexus';

const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator }, { multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator }, { multi: true });

const validators = container.resolveAll(VALIDATORS);  // IValidator[]
```

Lihat [Multi-injeksi](./multi-injection.md) untuk pola selengkapnya.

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

Predikat `condition` dijalankan pada saat resolusi terhadap
`ResolutionContext`; jika mengembalikan false, provider `fallback` yang akan
digunakan. (`condition` dan `fallback` adalah field tingkat pertama pada setiap
bentuk provider — lihat `types.ts`.)

## Ringkasan opsi provider {#provider-options-summary}

| Opsi         | Bawaan               | Efek                                                        |
| ------------ | -------------------- | ----------------------------------------------------------- |
| `scope`      | `Scope.Singleton`    | Masa hidup — lihat [Scope](./scopes.md)                     |
| `inject`     | `[]`                 | Token untuk argumen `useFactory` atau parameter konstruktor |
| `multi`      | `false`              | Multi-injeksi — beberapa provider per token                 |
| `async`      | `false`              | Khusus `FactoryProvider` — provider menghasilkan Promise    |
| `condition`  | —                    | Predikat konteks; beralih ke `fallback` saat bernilai false |
| `fallback`   | —                    | Provider yang digunakan saat `condition` mengembalikan false |

## Predikat provider {#provider-predicates}

Predikat helper untuk introspeksi:

| Fungsi                         | Yang diperiksa                              |
| ------------------------------ | ------------------------------------------- |
| `isConstructor(value)`         | Apakah nilai tersebut berupa konstruktor class? |
| `isAsyncProvider(provider)`    | Apakah provider menghasilkan Promise?       |
| `isMultiProvider(provider)`    | Apakah terdaftar sebagai `multi: true`?     |
| `hasScope(provider, scope)`    | Apakah `provider` mendeklarasikan `Scope` tertentu (`provider.scope === scope`)? |

## Memilih jenis provider {#choosing-between-provider-types}

| Jika Anda memiliki …                                         | Gunakan                          |
| ------------------------------------------------------------ | -------------------------------- |
| Class yang dapat Anda `new` secara langsung                  | `useClass`                       |
| Objek yang sudah jadi, literal, atau konstanta               | `useValue`                       |
| Fungsi yang menghasilkan nilai (sinkron maupun asinkron)     | `useFactory`                     |
| Satu token yang harus mencerminkan token lain                | `useToken`                       |
| Beberapa kontribusi independen ke satu consumer              | `multi: true`                    |
| Bersyarat berdasarkan konteks / konfigurasi                  | `createConditionalProvider`      |

## Anti-pola {#anti-patterns}

- **`useFactory` untuk konstruksi sederhana.** Jika factory hanya berupa
  `() => new MyClass()`, gunakan `useClass`.
- **`useValue` untuk state bersama yang dapat diubah.** Provider `useValue`
  mengembalikan *referensi yang sama* setiap saat. Jika consumer memutasinya,
  state tersebut bersifat global. Bungkus state yang dapat diubah ke dalam sebuah class.
- **Provider async pada hot path.** Resolusi async melakukan await terhadap
  Promise pada setiap pemanggilan (per scope). Utamakan setup async secara eager di dalam
  hook siklus hidup `onStart`.
