---
sidebar_position: 1
id: "id/titan/decorators/index"
slug: "/id/docs/titan/decorators"
title: "Dekorator"
description: "Setiap dekorator yang disediakan Titan — fungsi, waktu penggunaan, dan cara mengimpornya."
locale: "id"
canonicalId: "titan/decorators/index"
canonicalSha256: "f3f8f07f288bd5f0"
---

# Dekorator {#decorators}

Dekorator Titan berasal dari dua lokasi:

| Jalur impor                            | Cakupan                                                     |
| -------------------------------------- | ----------------------------------------------------------- |
| `@omnitron-dev/titan`                  | Set inti: `Service`, `Injectable`, `Inject`, `Optional`, `Singleton`, `Transient`, `Module`, `PostConstruct`, `PreDestroy` |
| `@omnitron-dev/titan/decorators`       | Set lengkap: semua dekorator di atas ditambah `Public`, `Auth`, `RateLimit`, `Cache`, `Scoped`, `Request`, `Global`, `Memoize`, `Retry`, `Deprecated`, `Validate`, `Contract`, `NoValidation`, `ValidateInput`, `ValidateOutput`, `contract`, `Timeout`, `Retryable`, `Log`, `Monitor` |

Untuk kode sehari-hari, impor set inti dari entri utama. Gunakan
subpath `/decorators` saat Anda membutuhkan dekorator tambahan.

## Tingkat kelas {#class-level}

### `@Module(options)` {#moduleoptions}

Menandai sebuah kelas sebagai modul. Tanpanya, kelas tersebut tidak terlihat oleh
registri modul.

```typescript
@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

→ [Mendefinisikan Modul](../modules-system/defining-modules.md)

### `@Injectable(options?)` {#injectableoptions}

Menandai sebuah kelas agar dapat di-resolve oleh DI. Container dapat membuatnya;
parameter konstruktornya di-resolve sebagai dependensi.

```typescript
@Injectable()
export class UsersRepository {
  constructor(private readonly db: Database) {}
}
```

`@Service` secara implisit menyertakan `@Injectable()`. Gunakan `@Injectable()` untuk
helper non-layanan (repositori, mapper, utilitas internal).

→ [Provider](../di/providers.md)

### `@Service(options?)` {#serviceoptions}

Menandai sebuah kelas sebagai layanan Netron RPC.

```typescript
// String form — name + optional version
@Service('users@1.0.0')
class UsersService {}

// Object form
@Service({ name: 'users', version: '1.0.0' })
class UsersService {}

// Just a name (version becomes empty / unversioned)
@Service('users')
class UsersService {}

// Defaults — derived from class name
@Service()
class UsersService {}
```

Pengenal lengkapnya (qualified identifier) adalah `name@version`. Namanya harus cocok dengan
`/^[a-zA-Z0-9]+(\.[a-zA-Z0-9]+)*$/` — hanya huruf Latin, angka, dan
titik (titik untuk namespacing). Versinya harus berupa semver yang valid
jika disediakan.

`@Service` secara implisit menyertakan `@Injectable()`.

→ [Layanan Netron](../netron/services.md)

### Pintasan scope {#scope-shorthands}

```typescript
import { Singleton, Transient, Scoped, Request } from '@omnitron-dev/titan/decorators';

@Singleton()
class CacheService {}

@Transient()
class RequestBuilder {}

@Request()
class RequestContext {}
```

`Singleton` dan `Transient` juga diekspor ulang dari entri utama;
`Scoped` dan `Request` berada di `/decorators`.

→ [Scope](../di/scopes.md)

### `@Global()` {#global}

Menandai sebuah modul sebagai global — ekspornya terlihat oleh setiap modul
di dalam aplikasi tanpa perlu impor eksplisit.

```typescript
@Global()
@Module({
  providers: [LoggerService],
  exports:   [LoggerService],
})
class LoggerModule {}
```

Gunakan seperlunya. Dikhususkan untuk infrastruktur framework.

## Tingkat metode — RPC {#method-level--rpc}

### `@Public(options?)` {#publicoptions}

Mengekspos sebuah metode (atau properti) melalui Netron. Objek opsi dapat
memuat konfigurasi `auth`, `rateLimit`, `cache`, `audit`, `prefetch`, `transports`,
`readonly`. Metode tanpa `@Public` terlihat di dalam proses, tetapi tidak dapat dipanggil melalui RPC.

```typescript
@Service('users@1.0.0')
class UsersService {
  // Plain exposure.
  @Public()
  async findById(id: string) { /* … */ }

  // Inline configuration of everything @Public knows about.
  @Public({
    auth:      { roles: ['admin'] },
    rateLimit: { limit: 100, window: 60_000 },
    cache:     { ttl: 30_000 },
    transports: ['ws', 'tcp'],
  })
  async heavyMethod(query: string) { /* … */ }

  private internalHelper() { /* not exposed */ }
}
```

`@Public` bersifat **opt-in**. Default-nya adalah internal — metode yang
tampak aman di dalam proses tidak boleh secara diam-diam menjadi dapat dipanggil melalui RPC
tanpa keputusan yang eksplisit.

Daftar `transports` milik anggota mempersempit daftar milik layanan itu sendiri; daftar ini tidak dapat
memperluasnya. Jika dihilangkan berarti tidak dibatasi, dan `[]` menolak semua transport jarak jauh. Aturan yang sama
berlaku untuk metode dan properti, transport HTTP, serta transport persisten. Lihat
[batasan transport](../netron/transports.md#configuring-transports).
`@Public({ transports: [...] })` dan `@Auth(...)` yang terpisah dapat dikomposisikan dalam urutan dekorator mana pun; opsi transport tidak pernah menghapus persyaratan otorisasi.

### `@Auth(config)` {#authconfig}

Mengonfigurasi autentikasi dan otorisasi untuk sebuah metode. Gunakan
bersama `@Public()` untuk pemisahan tanggung jawab (separation of concerns) yang lebih bersih. Bentuk
dari `AuthConfig`:

```typescript
@Public()
@Auth({
  roles:       ['admin'],          // ANY role grants access
  permissions: ['users:read'],     // ALL permissions required
  scopes:      ['user.read'],      // ALL OAuth2 scopes required
  policies:    ['policy.name'],    // or { all: [...] } / { any: [...] } / expression
  allowAnonymous: false,
  inherit:        true,
  override:       false,
})
async findById(id: string) { /* … */ }
```

Framework kebijakan (lihat `BuiltInPolicies` di
`@omnitron-dev/titan/netron/auth`) menyediakan kebijakan yang dapat digunakan ulang seperti
`requireRole`, `requireAnyRole`, `requireAllRoles`,
`requirePermission`, dan kebijakan serupa.

→ [Autentikasi Netron](../netron/authentication.md)

### `@RateLimit(config)` {#ratelimitconfig}

Mengonfigurasi pembatasan laju (rate limiting). Bentuk dasarnya:

```typescript
@Public()
@RateLimit({ limit: 100, window: 60_000 })   // 100 requests per minute
async searchDocuments(query: string) { /* … */ }
```

Bentuk lanjutan (berbasis tier):

```typescript
@Public()
@RateLimit({
  defaultTier: { name: 'free',    limit: 10,  burst: 20  },
  tiers:       { premium:        { limit: 100, burst: 150 } },
  window:      60_000,
})
async searchDocuments(query: string) { /* … */ }
```

`RateLimitConfig` yang sebenarnya berada di
`@omnitron-dev/titan/netron/auth/rate-limiter.ts`.

Dekorator ini MENCATAT batasnya: ia menulis metadata yang dibaca oleh lapisan otorisasi
Netron. Dekorator kedua dengan nama yang sama, yang diekspor dari
`@omnitron-dev/titan-ratelimit`, MEMBUNGKUS metode dan menegakkan batasnya
sendiri. Keduanya dibedakan oleh jalur impor dan opsinya — `window`
di sini, `windowMs` di sana — sehingga stack yang mencampurkannya tetap dapat dikompilasi dan melakukan sesuatu
yang berbeda dari apa yang terlihat saat dibaca.

→ [titan-ratelimit](../modules/ratelimit.mdx)

### `@Cache(config)` {#cacheconfig}

Melakukan caching pada hasil metode. Bentuknya:

```typescript
@Public()
@Cache({
  ttl:          30_000,                          // ms
  keyGenerator: (args) => `user:${args[0]}`,     // optional; default uses args hash
  invalidateOn: ['user:updated'],                // events that bust this cache
  maxSize:      1_000,
})
async findById(id: string) { /* … */ }
```

→ [titan-cache](../modules/cache.mdx)

### `@Validate({ input, output })` dan `@Contract(contract)` {#validateschema-options-and-contractcontract}

Memvalidasi input (dan secara opsional output) terhadap skema Zod.

```typescript
import { z } from '@omnitron-dev/titan/validation';
import { Validate, ValidateInput } from '@omnitron-dev/titan/decorators';

@Public()
@Validate({ input: CreateUserSchema })
async create(input: z.infer<typeof CreateUserSchema>) {
  // input is parsed and trusted here.
}

// Input-only shorthand — equivalent to @Validate({ input: schema })
@Public()
@ValidateInput(CreateUserSchema)
async createAlt(input: z.infer<typeof CreateUserSchema>) { /* … */ }

@Public()
@Validate({ input: FindByIdInput, output: UserSchema })
async findById(input: { id: string }) { /* input and output validated */ }
```

`@Validate` adalah dekorator **metode**. Dekorator ini menerima objek opsi `MethodContract`
(`{ input?, output?, errors?, stream?, options? }`)
yang berisi skema Zod — bukan skema polos, dan bukan dekorator parameter.

Dekorator validasi lainnya: `ValidateInput`, `ValidateOutput`,
`NoValidation`, `Contracts` (tingkat kelas), `contract` (builder).

→ [Validasi](../validation/overview.md)

## Tingkat metode — utilitas {#method-level--utilities}

### `@Memoize()` {#memoize}

Memoisasi hasil metode per instans, dengan kunci berupa `JSON.stringify`
dari argumennya. Hanya di dalam memori; bertahan selama instans masih hidup.

```typescript
@Memoize()
private computeHash(input: string) { /* … */ }
```

### `@Retry({ attempts?, delay? })` {#retry-attempts-delay-}

Mengulang metode saat terjadi kegagalan dengan jeda **tetap** di antara
percobaan. Nilai default `attempts` adalah 3, dan `delay` adalah 1000 ms.

```typescript
@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() { /* … */ }
```

Untuk exponential backoff dan keputusan berbasis classifier, gunakan
helper `computeBackoff` di `@omnitron-dev/titan/utils` bersama loop
percobaan ulang Anda sendiri. Lihat [Resilience / Retry](../resilience/retry.md).

### `@Deprecated({ message?, version? })` {#deprecated-message-version-}

Menandai metode sebagai usang (deprecated). Hanya berupa metadata; framework tidak
mencatat peringatan.

```typescript
@Deprecated({ message: 'Use findById instead', version: '2.0.0' })
async getUser(id: string) { /* … */ }
```

### `@Timeout({ ms })`, `@Retryable(...)`, `@Log({...})`, `@Monitor({...})` {#timeout-ms--retryable-log-monitor}

Interceptor utilitas tambahan di
`@omnitron-dev/titan/decorators/utility.ts`. Lebih jarang digunakan; lihat
kode sumber untuk signature terbarunya.

## Tingkat parameter {#parameter-level}

### `@Inject(token)` {#injecttoken}

Menentukan token DI untuk parameter ini. Wajib untuk token symbol
dan multi-token; opsional untuk token kelas (terdeteksi otomatis
dari metadata konstruktor).

```typescript
constructor(
  @Inject(LOGGER_TOKEN) private readonly logger: ILogger,
  private readonly db: Database,                            // class token; @Inject not needed
) {}
```

### `@Optional()` {#optional}

Membuat dependensi bersifat opsional. Jika tidak ada provider yang terdaftar,
parameter akan menerima `undefined`.

```typescript
constructor(
  @Optional() @Inject(METRICS_TOKEN) private readonly metrics?: IMetrics,
) {}
```

### `@InjectAll(token)`, `@InjectMany(token)` {#injectalltoken-injectmanytoken}

Menyuntikkan semua provider yang terdaftar pada suatu multi-token.

### `@Value(path, default?)`, `@InjectEnv(key, default?)`, `@InjectConfig(path)` {#valuepath-default-injectenvkey-default-injectconfigpath}

Menyuntikkan nilai dari sumber konfigurasi. `@Value` melakukan resolve melalui
pohon konfigurasi; `@InjectEnv` membaca `process.env`; `@InjectConfig` membaca
melalui `ConfigService` (lihat [Konfigurasi](../configuration/overview.md)).

### `@Lazy(tokenFactory)` {#lazytokenfactory}

Menyuntikkan token yang di-resolve secara lazy saat pertama kali digunakan. Digunakan untuk memutus
dependensi melingkar.

→ [Dependensi Melingkar](../di/circular-dependencies.md)

## Dekorator lifecycle {#lifecycle-decorators}

### `@PostConstruct()`, `@PreDestroy()` {#postconstruct-predestroy}

Menandai metode yang berjalan selama fase lifecycle `onInit` / `onDestroy`.

```typescript
@PostConstruct()
async warm() { /* … */ }

@PreDestroy()
async drain() { /* … */ }
```

Setara dengan mengimplementasikan antarmuka `OnInit` / `OnDestroy`. Lihat
[Dekorator Lifecycle](./lifecycle.md).

## Urutan dekorator {#decorator-order}

Saat menumpuk dekorator, urutannya adalah **dari luar ke dalam (outermost-first)** dalam deklarasi;
eksekusi saat pemanggilan berlangsung **dari dalam ke luar (inside-out)**:

```typescript
@Public()                                              //  ← outer
@Auth({ roles: ['admin'] })                            //
@RateLimit({ limit: 10, window: 60_000 })              //
@Validate({ input: InputSchema })                      //  ← inner, runs first
async dangerousOp(input: Input) { /* … */ }
```

→ Lihat [Trait Metode](./method-traits.md) untuk panduan penumpukan dekorator.

## Anti-pattern {#anti-patterns}

- **Mendekorasi metode privat dengan `@Public`.** Metode privat
  tidak dimaksudkan untuk dipanggil dari luar; menjadikannya dapat dipanggil melalui RPC
  merupakan risiko keamanan.
- **Konfigurasi inline vs dekorator.** `@Public({ auth: …,
  rateLimit: …, cache: … })` setara dengan menumpuk `@Public()
  @Auth(…) @RateLimit(…) @Cache(…)`. Pilih satu gaya per proyek
  dan konsistenlah dengannya.
- **Menggunakan `@Memoize` untuk caching lintas instans.** Memoisasi bersifat
  per instans. Untuk caching bersama di seluruh pemanggilan dan klien, gunakan
  `@Cache`.
- **Mendekorasi konstruktor.** Dekorator pada konstruktor tidak melakukan
  apa pun di Titan — framework membaca dekorator tingkat kelas,
  bukan tingkat konstruktor. Pindahkan metadata tersebut ke kelas.
