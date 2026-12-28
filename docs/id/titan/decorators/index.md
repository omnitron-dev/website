---
sidebar_position: 1
id: "id/titan/decorators/index"
slug: "/id/docs/titan/decorators"
title: "Dekorator"
description: "Setiap dekorator yang disediakan oleh Titan — fungsinya, kapan menggunakannya, dan apa yang harus diimpor."
locale: "id"
canonicalId: "titan/decorators/index"
canonicalSha256: "238700796648601c"
---

# Dekorator {#decorators}

Dekorator milik Titan berasal dari dua lokasi:

| Jalur impor                            | Cakupan                                                     |
| -------------------------------------- | ----------------------------------------------------------- |
| `@omnitron-dev/titan`                  | Set inti: `Service`, `Injectable`, `Inject`, `Optional`, `Singleton`, `Transient`, `Module`, `PostConstruct`, `PreDestroy` |
| `@omnitron-dev/titan/decorators`       | Set lengkap: semua yang di atas ditambah `Public`, `Auth`, `RateLimit`, `Cache`, `Scoped`, `Request`, `Global`, `Lazy`, `InjectAll`, `InjectMany`, `ConditionalInject`, `Memoize`, `Retry`, `Deprecated`, `Validate`, `Contract`, `NoValidation`, `ValidateInput`, `ValidateOutput`, `WithValidationOptions`, `contract`, `Timeout`, `TimeoutError`, `Retryable`, `Log`, `Monitor`, serta helper dekorator kustom (`createDecorator`, `createMethodInterceptor`, `createPropertyInterceptor`, `createParameterizedDecorator`, `combineDecorators`, `getCustomMetadata`, `getAllCustomMetadata`, `hasDecorator`, `getDecoratorOptions`) |

Untuk kode sehari-hari, impor set inti dari entri utama. Gunakan
subpath `/decorators` saat Anda membutuhkan fitur tambahan.

## Tingkat Kelas {#class-level}

### `@Module(options)` {#moduleoptions}

Menandai kelas sebagai sebuah modul. Tanpanya, kelas tersebut tidak akan terlihat oleh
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

Menandai kelas sebagai dapat di-resolve oleh DI. Container dapat mengonstruksinya;
parameter konstruktornya di-resolve sebagai dependensi.

```typescript
@Injectable()
export class UsersRepository {
  constructor(private readonly db: Database) {}
}
```

`@Service` menyiratkan `@Injectable()`. Gunakan `@Injectable()` untuk
helper non-layanan (repositori, mapper, utilitas internal).

→ [Provider](../di/providers.md)

### `@Service(options?)` {#serviceoptions}

Menandai kelas sebagai layanan RPC Netron.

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

// Shared ServiceDescriptor form (from @omnitron-dev/netron-protocol)
@Service(UsersDescriptor)
class UsersService {}

// Defaults — derived from class name
@Service()
class UsersService {}
```

Pengenal terkualifikasinya adalah `name@version`. Nama harus cocok dengan
`/^[a-zA-Z0-9]+(\.[a-zA-Z0-9]+)*$/` — hanya huruf Latin, angka, dan
titik (titik untuk namespacing). Versi harus berupa semver yang valid
jika disediakan.

`@Service` menyiratkan `@Injectable()`.

→ [Layanan Netron](../netron/services.md)

### Singkatan Scope {#scope-shorthands}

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

Menandai modul sebagai global — ekspornya terlihat oleh setiap modul
dalam aplikasi tanpa impor eksplisit.

```typescript
@Global()
@Module({
  providers: [LoggerService],
  exports:   [LoggerService],
})
class LoggerModule {}
```

Gunakan seperlunya. Dikhususkan untuk infrastruktur framework.

## Tingkat Metode — RPC {#method-level--rpc}

### `@Public(options?)` {#publicoptions}

Mengekspos metode (atau properti) melalui Netron. Objek opsi dapat
memuat `auth`, `transports`, `readonly`, `holds`, serta slot khusus metadata
(`rateLimit`, `cache`, `audit`, `prefetch`). Metode tanpa `@Public` hanya
terlihat di dalam proses, tetapi tidak dapat dipanggil via RPC.

> **Field yang diberlakukan vs khusus metadata:** Saat runtime, Netron memberlakukan `auth`,
> `transports`, `readonly`, dan `holds` (`holds: true` mengecualikan durasi tunggu
> long-poll dari jendela latensi HTTP). Field `rateLimit`, `cache`, `audit`, dan
> `prefetch` hanya mencatat metadata Reflect — Titan/Netron **tidak**
> memberlakukan rate limiting, caching respons, audit, atau prefetching dari field
> ini secara otomatis. Gunakan `TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit`,
> `@omnitron-dev/titan-cache`, atau middleware Netron saat Anda membutuhkan pemberlakuan saat runtime.

```typescript
@Service('users@1.0.0')
class UsersService {
  // Plain exposure.
  @Public()
  async findById(id: string) { /* … */ }

  // Enforced RPC options:
  @Public({
    auth:       { roles: ['admin'] },
    transports: ['ws', 'tcp'],
    holds:      false,
  })
  async heavyMethod(query: string) { /* … */ }

  private internalHelper() { /* not exposed */ }
}
```

`@Public` bersifat **opt-in**. Default-nya adalah internal — metode yang
terlihat aman di dalam proses tidak boleh diam-diam menjadi dapat dipanggil via RPC
tanpa keputusan yang eksplisit.

Daftar `transports` milik anggota akan mempersempit daftar milik layanan itu sendiri; ia tidak dapat memperluasnya.
Jika dihilangkan berarti tidak dibatasi, dan `[]` menolak semua transport jarak jauh. Aturan yang sama
berlaku untuk metode maupun properti, transport HTTP maupun persisten. Lihat
[batasan transport](../netron/transports.md#configuring-transports).
`@Public({ transports: [...] })` dan `@Auth(...)` yang terpisah dapat disusun dalam urutan
dekorator mana pun; opsi transport tidak pernah menghapus persyaratan otorisasi.

### `@Auth(config)` {#authconfig}

Mengonfigurasi autentikasi dan otorisasi untuk sebuah metode. Gunakan
bersama `@Public()` untuk pemisahan tanggung jawab yang lebih rapi. Bentuk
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
`@omnitron-dev/titan/netron/auth`) menyediakan kebijakan yang dapat digunakan kembali seperti
`requireRole`, `requireAnyRole`, `requireAllRoles`,
`requirePermission`, dan sejenisnya.

→ [Autentikasi Netron](../netron/authentication.md)

### `@RateLimit(config)` {#ratelimitconfig}

Mencatat metadata rate-limit Reflect (`method:rateLimit`) pada sebuah metode menggunakan
`RateLimitConfig` dari `@omnitron-dev/titan/netron/auth`:

```typescript
@Public()
@RateLimit({
  defaultTier: { name: 'free', limit: 10, burst: 20 },
  tiers: {
    premium: { name: 'premium', limit: 100, burst: 150 },
  },
  window: 60_000,
})
async searchDocuments(query: string) { /* … */ }
```

`RateLimitConfig` tidak memiliki properti `limit` di tingkat atas — batas dikonfigurasi melalui
`defaultTier` dan `tiers` (setiap `RateLimitTier` memerlukan `name: string`).

> **Khusus metadata:** `@RateLimit` dari `@omnitron-dev/titan/decorators` hanya
> melampirkan metadata Reflect; Netron **tidak** secara otomatis memberlakukannya selama
> dispatch. Untuk memberlakukan rate limit saat runtime, gunakan `TransportRequestLimiter` pada
> transport, middleware rate-limit HTTP Netron, atau dekorator pembungkus `@RateLimit`
> yang diekspor dari `@omnitron-dev/titan-ratelimit` (yang menerima `windowMs`
> alih-alih `window`).

→ [titan-ratelimit](../modules/ratelimit.mdx)

### `@Cache(config)` {#cacheconfig}

Mencatat metadata cache Reflect (`method:cache`) pada sebuah metode:

```typescript
@Public()
@Cache({
  ttl:          30_000,                          // ms
  keyGenerator: (args) => `user:${args[0]}`,     // optional
  invalidateOn: ['user:updated'],                // optional
  maxSize:      1_000,
})
async findById(id: string) { /* … */ }
```

> **Khusus metadata:** `@Cache` dari `@omnitron-dev/titan/decorators` **tidak**
> membungkus atau melakukan cache pada pemanggilan metode itu sendiri — ia hanya menyimpan metadata untuk interceptor
> kustom atau perkakas. Untuk caching yang sebenarnya, injeksikan `CacheService` dari
> `@omnitron-dev/titan-cache` atau gunakan `@Memoize()` untuk memoisasi dalam memori per instance.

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

`@Validate` adalah dekorator **metode**. Ia menerima objek opsi `MethodContract`
(`{ input?, output?, errors?, stream?, options? }`) yang berisi
skema Zod — bukan skema telanjang, dan bukan dekorator parameter.

Ekspor validasi lainnya dari `@omnitron-dev/titan/decorators`: `ValidateInput`,
`ValidateOutput`, `NoValidation`, `WithValidationOptions`, `Contract`
(dekorator tingkat kelas), `contract` (builder), dan `Contracts` (namespace dari
templat kontrak seperti `Contracts.crud(...)`).

→ [Validasi](../validation/overview.md)

## Tingkat Metode — Utilitas {#method-level--utilities}

### `@Memoize()` {#memoize}

Memoisasi hasil metode per instance, dengan kunci berupa `JSON.stringify`
dari argumen. Hanya dalam memori; bertahan selama instance hidup.

```typescript
@Memoize()
private computeHash(input: string) { /* … */ }
```

### `@Retry({ attempts?, delay? })` {#retry-attempts-delay-}

Mencoba ulang metode saat gagal dengan jeda **tetap** antar
percobaan. `attempts` default-nya adalah 3, `delay` 1000 ms.

```typescript
@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() { /* … */ }
```

Untuk backoff eksponensial dan penyaringan predikat langsung sebagai dekorator, gunakan
`@Retryable({ attempts?, delay?, maxDelay?, backoff?, retryOn? })` dari
`@omnitron-dev/titan/decorators`, atau gabungkan `computeBackoff` dari
`@omnitron-dev/titan/utils` dengan loop percobaan ulang Anda sendiri. Lihat
[Ketahanan / Percobaan Ulang](../resilience/retry.md).

### `@Deprecated({ message?, version? })` {#deprecated-message-version-}

Menandai metode sebagai usang (deprecated) dan **mencatat peringatan pada setiap pemanggilan** (melalui
`logger` / `_logger` / `log` milik instance, atau peringatan konsol cadangan).

```typescript
@Deprecated({ message: 'Use findById instead', version: '2.0.0' })
async getUser(id: string) { /* … */ }
```

### `@Timeout({ ms })`, `@Retryable(...)`, `@Log({...})`, `@Monitor({...})` {#timeout-ms--retryable-log-monitor}

Interceptor metode utilitas tambahan (ditambah `TimeoutError`) yang diekspor dari
`@omnitron-dev/titan/decorators`. Tidak seperti dekorator RPC khusus metadata, dekorator ini
membungkus `descriptor.value` saat runtime.

## Tingkat Parameter {#parameter-level}

### `@Inject(token)` {#injecttoken}

Menentukan token DI untuk parameter ini. Diperlukan untuk token simbol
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
parameter menerima `undefined`.

```typescript
constructor(
  @Optional() @Inject(METRICS_TOKEN) private readonly metrics?: IMetrics,
) {}
```

### `@InjectAll(token)`, `@InjectMany(token)` {#injectalltoken-injectmanytoken}

Menginjeksikan semua provider yang terdaftar pada suatu multi-token.

### `@ConditionalInject(token, condition, fallback?)` {#conditionalinject}

Secara kondisional menginjeksikan `token` ketika `condition(context)` terpenuhi, atau beralih
ke `fallback` jika tidak.

### `@Value(path, default?)`, `@InjectEnv(key, default?)`, `@InjectConfig(path)` {#valuepath-default-injectenvkey-default-injectconfigpath}

Menginjeksikan dari sumber konfigurasi. `@Value` melakukan resolve melalui
pohon konfigurasi; `@InjectEnv` membaca `process.env`; `@InjectConfig` membaca
melalui `ConfigService` (lihat [Konfigurasi](../configuration/overview.md)).

## Tingkat Properti {#property-level}

### `@Lazy(tokenFactory)` {#lazytokenfactory}

**Dekorator properti** (bukan dekorator parameter konstruktor) yang mendefinisikan
lazy getter pada properti kelas dan me-resolve dependensi pada akses pertama.
Digunakan untuk memutus dependensi sirkular.

→ [Dependensi Sirkular](../di/circular-dependencies.md)

## Dekorator Siklus Hidup {#lifecycle-decorators}

### `@PostConstruct()`, `@PreDestroy()` {#postconstruct-predestroy}

Menandai metode yang berjalan selama fase siklus hidup `onInit` / `onDestroy`.

```typescript
@PostConstruct()
async warm() { /* … */ }

@PreDestroy()
async drain() { /* … */ }
```

Setara dengan mengimplementasikan antarmuka `OnInit` / `OnDestroy`. Lihat
[Dekorator Siklus Hidup](./lifecycle.md).

## Urutan Dekorator {#decorator-order}

Bedakan **dekorator metadata** dari **interceptor pembungkus**:

- `@Public`, `@Auth`, `@RateLimit`, `@Cache`, dan `@Validate` hanya memanggil
  `Reflect.defineMetadata(...)`. Menumpuknya dalam urutan apa pun menghasilkan metadata yang
  sama persis; urutan eksekusi saat pemanggilan ditentukan oleh pipeline permintaan Netron,
  bukan oleh urutan deklarasi.
- Interceptor pembungkus yang dibangun dengan `createMethodInterceptor` (`@Memoize`,
  `@Retry`, `@Retryable`, `@Timeout`, `@Log`, `@Monitor`, `@Deprecated`) membungkus
  `descriptor.value`, sehingga pembungkus terluar berjalan pertama saat masuk dan terakhir saat
  kembali.

```typescript
@Public()
@Auth({ roles: ['admin'] })
@Validate({ input: InputSchema })
@Timeout({ ms: 5_000 })
async dangerousOp(input: Input) { /* … */ }
```

→ Lihat [Trait Metode](./method-traits.md) untuk panduan penumpukan.

## Anti-pattern {#anti-patterns}

- **Mendekorasi metode privat dengan `@Public`.** Metode privat
  tidak dimaksudkan untuk dipanggil dari luar; menjadikannya dapat dipanggil via RPC
  merupakan risiko keamanan.
- **Mengharapkan `@RateLimit` atau `@Cache` dari `@omnitron-dev/titan/decorators`
  untuk memberlakukan batas atau caching saat runtime.** Keduanya hanya menulis metadata Reflect; gunakan
  `TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit` dan
  `@omnitron-dev/titan-cache` untuk pemberlakuan saat runtime.
- **Menggunakan `@Memoize` untuk caching lintas instance.** Memoisasi bersifat
  per instance. Untuk caching bersama di seluruh pemanggilan dan instance, injeksikan
  `CacheService` dari `@omnitron-dev/titan-cache`.
- **Mendekorasi konstruktor.** Dekorator pada konstruktor tidak
  melakukan apa pun di Titan — framework membaca dekorator tingkat kelas,
  bukan tingkat konstruktor. Pindahkan metadata ke kelas.
