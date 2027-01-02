---
sidebar_position: 1
id: "id/titan/decorators/index"
slug: "/id/docs/titan/decorators"
title: "Dekorator"
description: "Setiap dekorator yang disediakan Titan — fungsi, waktu penggunaan, dan jalur impornya."
locale: "id"
canonicalId: "titan/decorators/index"
canonicalSha256: "299358f01b185fce"
---

# Dekorator {#decorators}

Dekorator Titan berasal dari dua lokasi:

| Jalur impor                            | Cakupan                                                     |
| -------------------------------------- | ----------------------------------------------------------- |
| `@omnitron-dev/titan`                  | Set inti: `Service`, `Injectable`, `Inject`, `Optional`, `Singleton`, `Transient`, `Module`, `PostConstruct`, `PreDestroy` |
| `@omnitron-dev/titan/decorators`       | Set lengkap: semua yang di atas ditambah `Public`, `Auth`, `RateLimit`, `Cache`, `Scoped`, `Request`, `Global`, `Lazy`, `InjectAll`, `InjectMany`, `ConditionalInject`, `Value`, `InjectEnv`, `InjectConfig`, `Memoize`, `Retry`, `Deprecated`, `Validate`, `Contract`, `NoValidation`, `ValidateInput`, `ValidateOutput`, `WithValidationOptions`, `contract`, `Contracts`, `contractBuilder`, `Timeout`, `TimeoutError`, `Retryable`, `Log`, `Monitor`, serta helper dekorator kustom (`createDecorator`, `createMethodInterceptor`, `createPropertyInterceptor`, `createParameterizedDecorator`, `combineDecorators`, `getCustomMetadata`, `getAllCustomMetadata`, `hasDecorator`, `getDecoratorOptions` — catatan: `CustomDecoratorConfig.hooks.onResolve` belum diimplementasikan saat runtime pada `v0.4.51`) |

Untuk kode sehari-hari, impor set inti dari titik masuk utama. Gunakan
subjalur `/decorators` saat Anda membutuhkan fitur tambahan.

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

Menandai sebuah kelas agar dapat diselesaikan melalui DI. Container dapat mengonstruksinya;
parameter konstruktornya diselesaikan sebagai dependensi.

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

Menandai sebuah kelas sebagai layanan RPC Netron.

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

Pengenal lengkapnya adalah `name@version`. Nama harus cocok dengan pola
`/^[a-zA-Z0-9]+(\.[a-zA-Z0-9]+)*$/` — hanya huruf Latin, angka, dan
titik (titik untuk namespacing). Versi harus berupa semver yang valid
jika disediakan.

`@Service` menyiratkan `@Injectable()`.

→ [Layanan Netron](../netron/services.md)

### Singkatan scope {#scope-shorthands}

```typescript
import { Singleton, Transient, Scoped, Request } from '@omnitron-dev/titan/decorators';

@Singleton()
class CacheService {}

@Transient()
class RequestBuilder {}

@Request()
class RequestContext {}
```

`Singleton` dan `Transient` juga diekspor ulang dari titik masuk utama;
`Scoped` dan `Request` berada di `/decorators`.

→ [Scope](../di/scopes.md)

### `@Global()` {#global}

Menandai sebuah modul sebagai global — ekspornya terlihat oleh setiap modul
di aplikasi tanpa impor eksplisit.

```typescript
@Global()
@Module({
  providers: [LoggerService],
  exports:   [LoggerService],
})
class LoggerModule {}
```

Gunakan secara hemat. Dikhususkan untuk infrastruktur framework.

## Tingkat metode — RPC {#method-level--rpc}

### `@Public(options?)` {#publicoptions}

Mengekspos metode (atau properti) melalui Netron. Objek opsi dapat
membawa `auth`, `transports`, `readonly`, `holds`, dan slot khusus metadata
(`rateLimit`, `cache`, `audit`, `prefetch`). Metode tanpa `@Public` tetap
terlihat di dalam proses tetapi tidak dapat dipanggil melalui RPC.

> **Field yang diberlakukan vs khusus metadata:** Saat runtime, Netron memberlakukan `auth`,
> `transports`, `readonly`, dan `holds` (`holds: true` mengecualikan durasi tunggu long-poll
> dari jendela latensi HTTP). Field `rateLimit`, `cache`, `audit`, dan
> `prefetch` hanya mencatat metadata Reflect — Titan/Netron **tidak**
> memberlakukan pembatasan laju (rate limiting), caching respons, audit, atau prefetching dari
> field-field ini secara otomatis. Gunakan `TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit`,
> `@omnitron-dev/titan-cache`, atau middleware Netron saat Anda membutuhkan pemberlakuan runtime.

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

`@Public` bersifat **opt-in**. Bawaannya adalah internal — metode yang
tampak aman di dalam proses tidak boleh diam-diam menjadi dapat dipanggil melalui RPC
tanpa keputusan yang eksplisit.

Daftar `transports` pada anggota mempersempit daftar milik layanan itu sendiri; daftar ini tidak dapat memperluasnya.
Jika dihilangkan berarti tidak dibatasi, dan `[]` menolak semua transport jarak jauh. Aturan yang sama
berlaku untuk metode maupun properti, transport HTTP maupun persisten. Lihat
[batasan transport](../netron/transports.md#configuring-transports).
`@Public({ transports: [...] })` dan `@Auth(...)` yang terpisah dapat digabungkan dalam urutan
dekorator mana pun; opsi transport tidak pernah menghapus persyaratan otorisasi.

### `@Auth(config)` {#authconfig}

Mengonfigurasi autentikasi dan otorisasi untuk sebuah metode. Gunakan
bersama `@Public()` untuk pemisahan tanggung jawab yang lebih rapi. Bentuk
`AuthConfig`:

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

Mencatat metadata batas laju Reflect (`method:rateLimit`) pada sebuah metode menggunakan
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

`RateLimitConfig` tidak memiliki properti `limit` tingkat atas — batas dikonfigurasi melalui
`defaultTier` dan `tiers` (setiap `RateLimitTier` memerlukan `name: string`).

> **Khusus metadata:** `@RateLimit` dari `@omnitron-dev/titan/decorators` hanya
> melampirkan metadata Reflect; Netron **tidak** memberlakukannya secara otomatis saat
> dispatch. Untuk memberlakukan batas laju saat runtime, gunakan `TransportRequestLimiter` pada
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
> membungkus atau meng-cache pemanggilan metode itu sendiri — ia hanya menyimpan metadata untuk
> interceptor atau perkakas kustom. Untuk caching yang sesungguhnya, injeksikan `CacheService` dari
> `@omnitron-dev/titan-cache` atau gunakan `@Memoize()` untuk memoisasi dalam memori
> per instans.

→ [titan-cache](../modules/cache.mdx)

### `@Validate({ input, output })` dan `@Contract(contract)` {#validateschema-options-and-contractcontract}

Melampirkan skema Zod ke kelas layanan (`@Contract`) atau metode individual
(`@Validate`, `@ValidateInput`, `@ValidateOutput`):

```typescript
import { contract, z } from '@omnitron-dev/titan/validation';
import { Contract, Public, Service, Validate, ValidateInput } from '@omnitron-dev/titan/decorators';

const UsersContract = contract(
  {
    create:   { input: CreateUserSchema },
    findById: { input: FindByIdInput, output: UserSchema },
  },
  { name: 'users', version: '1.0.0' },
);

// Place @Contract ABOVE @Service (or pass @Service({ name, version, contract })).
// Netron RPC dispatch automatically validates `contract.input` (failing with 400 INVALID_ARGUMENT).
@Contract(UsersContract)
@Service('users@1.0.0')
class UsersService {
  @Public()
  async create(input: z.infer<typeof CreateUserSchema>) {
    // input has been validated against UsersContract.methods.create.input.
  }

  // @Validate / @ValidateInput / @ValidateOutput record method metadata;
  // enforce them (and `output` / `stream` schemas, throwing 422 ValidationError)
  // via `new ValidationMiddleware(new ValidationEngine())` (`applyToInstance` / `wrapService` / `wrapMethod`).
  @ValidateInput(CreateUserSchema)
  async createLocal(input: z.infer<typeof CreateUserSchema>) { /* … */ }

  @Validate({ input: FindByIdInput, output: UserSchema })
  async findByIdLocal(input: { id: string }) { /* … */ }
}
```

> **Dispatch RPC otomatis vs `ValidationMiddleware`:** Pada `v0.4.51`, dispatch RPC Netron
> **hanya** memberlakukan skema `input` dari `@Contract(...)` tingkat kelas
> (melempar `TitanError` `400 INVALID_ARGUMENT`). Tempatkan `@Contract` **di atas**
> `@Service` (atau teruskan `contract` di dalam `@Service({ name, version, contract })`)
> agar transport WebSocket / TCP / Unix menerima metadata kontrak tersebut. Dekorator metode
> (`@Validate`, `@ValidateInput`, `@ValidateOutput`, `@NoValidation`,
> `@WithValidationOptions`) dan pemeriksaan `output`/`stream` hanya berjalan ketika dibungkus
> melalui `new ValidationMiddleware(new ValidationEngine())` (`applyToInstance` /
> `wrapService` / `wrapMethod`) dari `@omnitron-dev/titan/validation`.

`@Validate` adalah dekorator **metode** yang menerima objek `MethodContract`
(`{ input?, output?, errors?, stream?, options? }`) — bukan skema polos dan bukan
dekorator parameter. Ekspor validasi lainnya dari
`@omnitron-dev/titan/decorators`: `ValidateInput`, `ValidateOutput`,
`NoValidation`, `WithValidationOptions`, `Contract`, `contract`,
`contractBuilder`, dan `Contracts` (namespace templat seperti
`Contracts.crud(...)`).

→ [Validasi](../validation/overview.md)

## Tingkat metode — utilitas {#method-level--utilities}

### `@Memoize()` {#memoize}

Memoisasi hasil metode per instans, dengan kunci berupa `JSON.stringify`
dari argumen. Hanya di dalam memori; bertahan selama instans masih hidup.

```typescript
@Memoize()
private computeHash(input: string) { /* … */ }
```

### `@Retry({ attempts?, delay? })` {#retry-attempts-delay-}

Mengulang metode saat terjadi kegagalan dengan jeda **tetap** antar
percobaan. `attempts` bawaannya adalah 3, dan `delay` adalah 1000 ms.

```typescript
@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() { /* … */ }
```

Untuk exponential backoff dan penyaringan predikat langsung sebagai dekorator, gunakan
`@Retryable({ attempts?, delay?, maxDelay?, backoff?, retryOn? })` dari
`@omnitron-dev/titan/decorators`, atau gabungkan `computeBackoff` dari
`@omnitron-dev/titan/utils` dengan loop percobaan ulang Anda sendiri. Lihat
[Ketahanan / Percobaan Ulang](../resilience/retry.md).

### `@Deprecated({ message?, version? })` {#deprecated-message-version-}

Menandai metode sebagai usang (deprecated) dan **mencatat peringatan pada setiap pemanggilan** (melalui
`logger` / `_logger` / `log` milik instans, atau peringatan konsol cadangan).

```typescript
@Deprecated({ message: 'Use findById instead', version: '2.0.0' })
async getUser(id: string) { /* … */ }
```

### `@Timeout({ ms })`, `@Retryable(...)`, `@Log({...})`, `@Monitor({...})` {#timeout-ms--retryable-log-monitor}

Interceptor metode utilitas tambahan (serta `TimeoutError`) yang diekspor dari
`@omnitron-dev/titan/decorators`. Berbeda dengan dekorator RPC khusus metadata, dekorator ini
membungkus `descriptor.value` saat runtime.

## Tingkat parameter {#parameter-level}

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

Menjadikan dependensi bersifat opsional. Jika tidak ada provider yang terdaftar,
parameter akan menerima `undefined`.

```typescript
constructor(
  @Optional() @Inject(METRICS_TOKEN) private readonly metrics?: IMetrics,
) {}
```

### `@InjectAll(token)`, `@InjectMany(token)` {#injectalltoken-injectmanytoken}

Menginjeksikan semua provider yang terdaftar pada sebuah multi-token.

### `@ConditionalInject(token, condition, fallback?)` {#conditionalinject}

Menginjeksikan `token` secara kondisional ketika predikat tanpa argumen
`condition(): boolean` mengembalikan `true`, jika tidak maka beralih ke `fallback`.

### `@Value(path, default?)`, `@InjectEnv(key, default?)`, `@InjectConfig(path)` {#valuepath-default-injectenvkey-default-injectconfigpath}

Menginjeksikan dari sumber konfigurasi. `@Value` menyelesaikan nilai melalui
pohon konfigurasi; `@InjectEnv` membaca `process.env`; `@InjectConfig` membaca
melalui `ConfigService` (lihat [Konfigurasi](../configuration/overview.md)).

## Tingkat properti {#property-level}

### `@Lazy(tokenFactory)` {#lazytokenfactory}

**Dekorator properti** (bukan dekorator parameter konstruktor) yang mendefinisikan
getter malas (lazy getter) pada properti kelas dan menyelesaikan dependensi saat akses pertama.
Digunakan untuk memutus dependensi melingkar.

→ [Dependensi Melingkar](../di/circular-dependencies.md)

## Dekorator siklus hidup {#lifecycle-decorators}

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

## Urutan dekorator {#decorator-order}

Bedakan antara **dekorator metadata** dan **interceptor pembungkus**:

- `@Public`, `@Auth`, `@RateLimit`, `@Cache`, dan `@Validate` hanya memanggil
  `Reflect.defineMetadata(...)`. Menumpuk dekorator metadata metode dalam urutan
  mana pun menghasilkan metadata yang persis sama; urutan eksekusi saat pemanggilan
  ditentukan oleh pipeline permintaan Netron, bukan oleh urutan deklarasi. (Untuk
  validasi tingkat kelas, tempatkan `@Contract(...)` **di atas** `@Service(...)` — atau
  teruskan `contract` di dalam `@Service({ name, version, contract })` — karena dekorator kelas
  dievaluasi dari bawah ke atas dan `@Contract` menggabungkan ke dalam metadata
  `'netron:service'` yang sudah ada.)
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

## Anti-pola {#anti-patterns}

- **Mendekorasi metode privat dengan `@Public`.** Metode privat
  tidak dimaksudkan untuk dipanggil dari luar; menjadikannya dapat dipanggil melalui RPC
  merupakan risiko keamanan.
- **Mengharapkan `@RateLimit` atau `@Cache` dari `@omnitron-dev/titan/decorators`
  untuk memberlakukan batas atau caching saat runtime.** Keduanya hanya menulis metadata Reflect; gunakan
  `TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit` dan
  `@omnitron-dev/titan-cache` untuk pemberlakuan saat runtime.
- **Menggunakan `@Memoize` untuk caching lintas instans.** Memoisasi bersifat
  per instans. Untuk caching bersama di seluruh pemanggilan dan instans, injeksikan
  `CacheService` dari `@omnitron-dev/titan-cache`.
- **Mendekorasi konstruktor.** Dekorator pada konstruktor tidak melakukan
  apa pun di Titan — framework membaca dekorator tingkat kelas,
  bukan tingkat konstruktor. Pindahkan metadata ke kelas.
