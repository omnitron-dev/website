---
sidebar_position: 1
id: "tr/titan/decorators/index"
slug: "/tr/docs/titan/decorators"
title: "Dekoratörler"
description: "Titan'ın sunduğu her dekoratör — ne işe yarar, ne zaman kullanılır, nereden içe aktarılır."
locale: "tr"
canonicalId: "titan/decorators/index"
canonicalSha256: "f3f8f07f288bd5f0"
---

# Dekoratörler {#decorators}

Titan'ın dekoratörleri iki konumdan gelir:

| İçe aktarma yolu                       | Kapsam                                                      |
| -------------------------------------- | ----------------------------------------------------------- |
| `@omnitron-dev/titan`                  | Çekirdek set: `Service`, `Injectable`, `Inject`, `Optional`, `Singleton`, `Transient`, `Module`, `PostConstruct`, `PreDestroy` |
| `@omnitron-dev/titan/decorators`       | Tam set: yukarıdakilerin tümüne ek olarak `Public`, `Auth`, `RateLimit`, `Cache`, `Scoped`, `Request`, `Global`, `Memoize`, `Retry`, `Deprecated`, `Validate`, `Contract`, `NoValidation`, `ValidateInput`, `ValidateOutput`, `contract`, `Timeout`, `Retryable`, `Log`, `Monitor` |

Günlük kodlamada çekirdek seti ana giriş noktasından içe aktarın.
Ekstralara ihtiyaç duyduğunuzda `/decorators` alt yolunu kullanın.

## Sınıf düzeyi {#class-level}

### `@Module(options)` {#moduleoptions}

Bir sınıfı modül olarak işaretler. Bu dekoratör olmadan sınıf, modül
kayıt defteri için görünmez olur.

```typescript
@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

→ [Modül Tanımlama](../modules-system/defining-modules.md)

### `@Injectable(options?)` {#injectableoptions}

Bir sınıfı DI ile çözümlenebilir olarak işaretler. Konteyner bu sınıfı
oluşturabilir; yapıcı (constructor) parametreleri bağımlılık olarak çözümlenir.

```typescript
@Injectable()
export class UsersRepository {
  constructor(private readonly db: Database) {}
}
```

`@Service` dolaylı olarak `@Injectable()` içerir. Servis olmayan yardımcılar
(repository'ler, mapper'lar, dahili yardımcı araçlar) için `@Injectable()` kullanın.

→ [Sağlayıcılar](../di/providers.md)

### `@Service(options?)` {#serviceoptions}

Bir sınıfı Netron RPC servisi olarak işaretler.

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

Nitelikli tanımlayıcı `name@version` biçimindedir. Ad yalnızca
`/^[a-zA-Z0-9]+(\.[a-zA-Z0-9]+)*$/` desenine uymalıdır — yalnızca Latin
harfleri, rakamlar ve noktalar (ad alanı oluşturmak için noktalar). Sürüm
belirtilmişse geçerli bir semver olmalıdır.

`@Service` dolaylı olarak `@Injectable()` içerir.

→ [Netron Servisleri](../netron/services.md)

### Kapsam kısayolları {#scope-shorthands}

```typescript
import { Singleton, Transient, Scoped, Request } from '@omnitron-dev/titan/decorators';

@Singleton()
class CacheService {}

@Transient()
class RequestBuilder {}

@Request()
class RequestContext {}
```

`Singleton` ve `Transient` ana giriş noktasından da yeniden dışa aktarılır;
`Scoped` ve `Request` ise `/decorators` içinde yer alır.

→ [Kapsamlar](../di/scopes.md)

### `@Global()` {#global}

Bir modülü global olarak işaretler — dışa aktarımları, açıkça içe aktarmaya
gerek kalmadan uygulamadaki her modül tarafından görülebilir olur.

```typescript
@Global()
@Module({
  providers: [LoggerService],
  exports:   [LoggerService],
})
class LoggerModule {}
```

İdareli kullanın. Çerçeve (framework) altyapısı için ayrılmıştır.

## Metot düzeyi — RPC {#method-level--rpc}

### `@Public(options?)` {#publicoptions}

Bir metodu (veya özelliği) Netron üzerinden dışa açar. Seçenek nesnesi `auth`,
`rateLimit`, `cache`, `audit`, `prefetch`, `transports`, `readonly`
yapılandırmalarını taşıyabilir. `@Public` olmadan tanımlanan metotlar süreç
içinde görünürdür ancak RPC üzerinden çağrılamaz.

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

`@Public` **isteğe bağlı (opt-in)** bir mekanizmadır. Varsayılan davranış
dahili olmaktır — süreç içinde sorunsuz görünen metotlar açık bir karar
olmadan sessizce RPC üzerinden çağrılabilir hale gelmemelidir.

Bir üyenin `transports` listesi servisin kendi listesini daraltır; genişletemez.
Belirtilmemesi kısıtlama olmadığı anlamına gelir, `[]` ise tüm uzak aktarımları
reddeder. Aynı kural metotlar ve özellikler, HTTP ve kalıcı aktarımlar için de
geçerlidir. Bkz. [aktarım sınırları](../netron/transports.md#configuring-transports).
`@Public({ transports: [...] })` ve ayrı bir `@Auth(...)` dekoratörü her iki
dekoratör sırasında da birleştirilebilir; aktarım seçenekleri hiçbir zaman
yetkilendirme gereksinimlerini ortadan kaldırmaz.

### `@Auth(config)` {#authconfig}

Bir metot için kimlik doğrulama ve yetkilendirmeyi yapılandırır. Sorumlulukların
daha temiz ayrılması için `@Public()` ile birlikte kullanın. `AuthConfig` yapısı:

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

İlke çerçevesi (bkz. `@omnitron-dev/titan/netron/auth` içindeki `BuiltInPolicies`),
yeniden kullanılabilir `requireRole`, `requireAnyRole`, `requireAllRoles`,
`requirePermission` ve benzeri ilkeler sunar.

→ [Netron Kimlik Doğrulaması](../netron/authentication.md)

### `@RateLimit(config)` {#ratelimitconfig}

Hız sınırlandırmayı yapılandırır. Temel yapı:

```typescript
@Public()
@RateLimit({ limit: 100, window: 60_000 })   // 100 requests per minute
async searchDocuments(query: string) { /* … */ }
```

Gelişmiş (katman tabanlı) yapı:

```typescript
@Public()
@RateLimit({
  defaultTier: { name: 'free',    limit: 10,  burst: 20  },
  tiers:       { premium:        { limit: 100, burst: 150 } },
  window:      60_000,
})
async searchDocuments(query: string) { /* … */ }
```

Asıl `RateLimitConfig`, `@omnitron-dev/titan/netron/auth/rate-limiter.ts`
dosyasında yer alır.

Bu dekoratör sınırı KAYDEDER: Netron'un yetkilendirme katmanının okuduğu
meta verileri yazar. `@omnitron-dev/titan-ratelimit` paketinden dışa aktarılan
aynı ada sahip ikinci bir dekoratör ise metodu SARAR ve sınırı doğrudan kendisi
uygular. İkisi içe aktarma yoluna ve seçeneklerine göre ayırt edilir — burada
`window`, orada `windowMs` — bu nedenle bunları karıştıran bir yığın derlenir
ancak okunduğundan farklı bir davranış sergiler.

→ [titan-ratelimit](../modules/ratelimit.mdx)

### `@Cache(config)` {#cacheconfig}

Metot sonucunu önbelleğe alır. Yapısı:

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

### `@Validate({ input, output })` ve `@Contract(contract)` {#validateschema-options-and-contractcontract}

Girdiyi (ve isteğe bağlı olarak çıktıyı) Zod şemalarına göre doğrular.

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

`@Validate` bir **metot** dekoratörüdür. Yalın bir şema veya parametre
dekoratörü değil; Zod şemalarından oluşan bir `MethodContract` seçenek nesnesi
(`{ input?, output?, errors?, stream?, options? }`) alır.

Diğer doğrulama dekoratörleri: `ValidateInput`, `ValidateOutput`,
`NoValidation`, `Contracts` (sınıf düzeyi), `contract` (oluşturucu).

→ [Doğrulama](../validation/overview.md)

## Metot düzeyi — yardımcı araçlar {#method-level--utilities}

### `@Memoize()` {#memoize}

Metot sonuçlarının örnek başına (per-instance), argümanların `JSON.stringify`
çıktısıyla anahtarlanarak önbelleklenmesi (memoisation). Yalnızca bellek
içindedir; örnek yaşadığı sürece varlığını korur.

```typescript
@Memoize()
private computeHash(input: string) { /* … */ }
```

### `@Retry({ attempts?, delay? })` {#retry-attempts-delay-}

Başarısızlık durumunda metodu denemeler arasında **sabit** bir gecikmeyle
yeniden dener. `attempts` varsayılan olarak 3, `delay` ise 1000 ms'dir.

```typescript
@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() { /* … */ }
```

Üstel geri çekilme (exponential backoff) ve sınıflandırıcı güdümlü kararlar
için kendi yeniden deneme döngünüzle `@omnitron-dev/titan/utils` içindeki
`computeBackoff` yardımcısını kullanın. Bkz. [Dayanıklılık / Yeniden Deneme](../resilience/retry.md).

### `@Deprecated({ message?, version? })` {#deprecated-message-version-}

Metodu kullanımdan kaldırılmış (deprecated) olarak işaretler. Yalnızca meta
veridir; çerçeve uyarı günlüğü yazmaz.

```typescript
@Deprecated({ message: 'Use findById instead', version: '2.0.0' })
async getUser(id: string) { /* … */ }
```

### `@Timeout({ ms })`, `@Retryable(...)`, `@Log({...})`, `@Monitor({...})` {#timeout-ms--retryable-log-monitor}

`@omnitron-dev/titan/decorators/utility.ts` içinde bulunan ek yardımcı
kesiciler (interceptor). Daha az yaygın kullanılır; güncel imzalar için
kaynak koda bakın.

## Parametre düzeyi {#parameter-level}

### `@Inject(token)` {#injecttoken}

Bu parametre için DI token'ını belirtir. Symbol token'ları ve çoklu token'lar
için zorunludur; sınıf token'ları için isteğe bağlıdır (yapıcı meta verilerinden
otomatik algılanır).

```typescript
constructor(
  @Inject(LOGGER_TOKEN) private readonly logger: ILogger,
  private readonly db: Database,                            // class token; @Inject not needed
) {}
```

### `@Optional()` {#optional}

Bağımlılığı isteğe bağlı hale getirir. Kayıtlı bir sağlayıcı yoksa parametre
`undefined` değerini alır.

```typescript
constructor(
  @Optional() @Inject(METRICS_TOKEN) private readonly metrics?: IMetrics,
) {}
```

### `@InjectAll(token)`, `@InjectMany(token)` {#injectalltoken-injectmanytoken}

Çoklu token'a kayıtlı tüm sağlayıcıları enjekte eder.

### `@Value(path, default?)`, `@InjectEnv(key, default?)`, `@InjectConfig(path)` {#valuepath-default-injectenvkey-default-injectconfigpath}

Yapılandırma kaynaklarından enjeksiyon yapar. `@Value` bir yapılandırma ağacı
üzerinden çözümler; `@InjectEnv` `process.env` okur; `@InjectConfig` ise
`ConfigService` üzerinden okur (bkz. [Yapılandırma](../configuration/overview.md)).

### `@Lazy(tokenFactory)` {#lazytokenfactory}

İlk kullanımda tembel (lazy) olarak çözümlenen bir token enjekte eder. Döngüsel
bağımlılıkları kırmak için kullanılır.

→ [Döngüsel Bağımlılıklar](../di/circular-dependencies.md)

## Yaşam döngüsü dekoratörleri {#lifecycle-decorators}

### `@PostConstruct()`, `@PreDestroy()` {#postconstruct-predestroy}

`onInit` / `onDestroy` yaşam döngüsü aşamalarında çalışan metotları işaretler.

```typescript
@PostConstruct()
async warm() { /* … */ }

@PreDestroy()
async drain() { /* … */ }
```

`OnInit` / `OnDestroy` arayüzlerini uygulamaya eşdeğerdir. Bkz.
[Yaşam Döngüsü Dekoratörleri](./lifecycle.md).

## Dekoratör sırası {#decorator-order}

Dekoratörleri üst üste yığarken bildirim sırası **en dıştan en içe**, çağrı
anındaki yürütme sırası ise **içten dışa** doğrudur:

```typescript
@Public()                                              //  ← outer
@Auth({ roles: ['admin'] })                            //
@RateLimit({ limit: 10, window: 60_000 })              //
@Validate({ input: InputSchema })                      //  ← inner, runs first
async dangerousOp(input: Input) { /* … */ }
```

→ Yığma rehberi için bkz. [Metot Özellikleri](./method-traits.md).

## Anti-kalıplar {#anti-patterns}

- **Private metotları `@Public` ile dekore etmek.** Private metotlar dışarıdan
  çağrılmak üzere tasarlanmamıştır; bunları RPC üzerinden çağrılabilir yapmak
  bir güvenlik riskidir.
- **Satır içi yapılandırma ile dekoratörleri karıştırmak.** `@Public({ auth: …,
  rateLimit: …, cache: … })` kullanımı `@Public() @Auth(…) @RateLimit(…)
  @Cache(…)` yığınıyla eşdeğerdir. Proje başına tek bir stil seçin ve ona
  bağlı kalın.
- **Örnekler arası önbellekleme için `@Memoize` kullanmak.** Memoisation örnek
  başınadır. Çağrılar ve istemciler arasında paylaşılan önbellekleme için
  `@Cache` kullanın.
- **Yapıcıları (constructor) dekore etmek.** Titan'da yapıcılar üzerindeki
  dekoratörler hiçbir şey yapmaz — çerçeve yapıcı düzeyindeki değil, sınıf
  düzeyindeki dekoratörleri okur. Meta verileri sınıfa taşıyın.
