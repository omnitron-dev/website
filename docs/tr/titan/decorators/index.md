---
sidebar_position: 1
id: "tr/titan/decorators/index"
slug: "/tr/docs/titan/decorators"
title: "Dekoratörler"
description: "Titan'ın sunduğu tüm dekoratörler — ne işe yaradıkları, ne zaman kullanılacakları ve nereden içe aktarılacakları."
locale: "tr"
canonicalId: "titan/decorators/index"
canonicalSha256: "238700796648601c"
---

# Dekoratörler {#decorators}

Titan'ın dekoratörleri iki konumdan gelir:

| İçe aktarma yolu                       | Kapsam                                                      |
| -------------------------------------- | ----------------------------------------------------------- |
| `@omnitron-dev/titan`                  | Çekirdek küme: `Service`, `Injectable`, `Inject`, `Optional`, `Singleton`, `Transient`, `Module`, `PostConstruct`, `PreDestroy` |
| `@omnitron-dev/titan/decorators`       | Tam küme: yukarıdakilerin tamamına ek olarak `Public`, `Auth`, `RateLimit`, `Cache`, `Scoped`, `Request`, `Global`, `Lazy`, `InjectAll`, `InjectMany`, `ConditionalInject`, `Memoize`, `Retry`, `Deprecated`, `Validate`, `Contract`, `NoValidation`, `ValidateInput`, `ValidateOutput`, `WithValidationOptions`, `contract`, `Timeout`, `TimeoutError`, `Retryable`, `Log`, `Monitor` ve özel dekoratör yardımcıları (`createDecorator`, `createMethodInterceptor`, `createPropertyInterceptor`, `createParameterizedDecorator`, `combineDecorators`, `getCustomMetadata`, `getAllCustomMetadata`, `hasDecorator`, `getDecoratorOptions`) |

Günlük kodlamada çekirdek kümeyi ana giriş noktasından içe aktarın. Ek
özelliklere ihtiyaç duyduğunuzda `/decorators` alt yolunu kullanın.

## Sınıf düzeyi {#class-level}

### `@Module(options)` {#moduleoptions}

Bir sınıfı modül olarak işaretler. Bu dekoratör olmadan sınıf, modül
kayıt defterine görünmez olur.

```typescript
@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

→ [Modülleri Tanımlama](../modules-system/defining-modules.md)

### `@Injectable(options?)` {#injectableoptions}

Bir sınıfı DI ile çözümlenebilir olarak işaretler. Kapsayıcı bu sınıfı
oluşturabilir; yapıcı (constructor) parametreleri bağımlılık olarak çözümlenir.

```typescript
@Injectable()
export class UsersRepository {
  constructor(private readonly db: Database) {}
}
```

`@Service`, `@Injectable()` dekoratörünü ima eder. Servis olmayan yardımcılar
(depolar, eşleyiciler, dahili araçlar) için `@Injectable()` kullanın.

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

// Shared ServiceDescriptor form (from @omnitron-dev/netron-protocol)
@Service(UsersDescriptor)
class UsersService {}

// Defaults — derived from class name
@Service()
class UsersService {}
```

Tam nitelikli tanımlayıcı `name@version` biçimindedir. Ad
`/^[a-zA-Z0-9]+(\.[a-zA-Z0-9]+)*$/` ifadesiyle eşleşmelidir — yalnızca Latin
harfleri, rakamlar ve noktalar (ad alanı oluşturmak için noktalar) kullanılabilir.
Sürüm sağlanmışsa geçerli bir semver olmalıdır.

`@Service`, `@Injectable()` dekoratörünü ima eder.

→ [Netron Servisleri](../netron/services.md)

### Kapsam kısaltmaları {#scope-shorthands}

```typescript
import { Singleton, Transient, Scoped, Request } from '@omnitron-dev/titan/decorators';

@Singleton()
class CacheService {}

@Transient()
class RequestBuilder {}

@Request()
class RequestContext {}
```

`Singleton` ve `Transient` ayrıca ana giriş noktasından da yeniden dışa aktarılır;
`Scoped` ve `Request` ise `/decorators` altında yer alır.

→ [Kapsamlar](../di/scopes.md)

### `@Global()` {#global}

Bir modülü global olarak işaretler — dışa aktarımları, açıkça içe aktarma
yapılmadan uygulamadaki her modül tarafından görülebilir olur.

```typescript
@Global()
@Module({
  providers: [LoggerService],
  exports:   [LoggerService],
})
class LoggerModule {}
```

Ölçülü kullanın. Çatı altyapısı için ayrılmıştır.

## Metot düzeyi — RPC {#method-level--rpc}

### `@Public(options?)` {#publicoptions}

Bir metodu (veya özelliği) Netron üzerinden dışa açar. Seçenekler nesnesi
`auth`, `transports`, `readonly`, `holds` ve yalnızca üstveri (metadata)
alanlarını (`rateLimit`, `cache`, `audit`, `prefetch`) taşıyabilir. `@Public`
olmayan metotlar süreç içinde görünürdür ancak RPC üzerinden çağrılamaz.

> **Uygulanan alanlar ve yalnızca üstveri olan alanlar:** Çalışma zamanında
> Netron; `auth`, `transports`, `readonly` ve `holds` alanlarını uygular
> (`holds: true`, long-poll bekleme süresini HTTP gecikme pencerelerinden hariç
> tutar). `rateLimit`, `cache`, `audit` ve `prefetch` alanları yalnızca Reflect
> üstverisi kaydeder — Titan/Netron bu alanlardan hareketle hız sınırlama, yanıt
> önbellekleme, denetim veya önceden getirme işlemlerini **otomatik olarak
> uygulamaz**. Çalışma zamanında zorunlu uygulama gerektiğinde
> `TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit`,
> `@omnitron-dev/titan-cache` veya Netron ara yazılımı (middleware) kullanın.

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

`@Public` **tercihe bağlıdır (opt-in)**. Varsayılan davranış dahilidir — süreç
içinde sorunsuz görünen metotlar, açık bir karar olmadan sessizce RPC üzerinden
çağrılabilir hale gelmemelidir.

Bir üyenin `transports` listesi, servisin kendi listesini daraltır; onu
genişletemez. Belirtilmemesi kısıtlama olmadığı anlamına gelir, `[]` ise tüm
uzak aktarımları reddeder. Aynı kural metotlar ve özellikler ile HTTP ve kalıcı
aktarımlar için geçerlidir. Bkz.
[aktarım sınırları](../netron/transports.md#configuring-transports).
`@Public({ transports: [...] })` ve ayrı bir `@Auth(...)` dekoratörü her iki
dekoratör sırasında da birleştirilebilir; aktarım seçenekleri yetkilendirme
gereksinimlerini asla ortadan kaldırmaz.

### `@Auth(config)` {#authconfig}

Bir metot için kimlik doğrulama ve yetkilendirmeyi yapılandırır. Sorumlulukların
daha temiz ayrılması için `@Public()` ile birlikte kullanın. `AuthConfig`
yapısı:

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

İlke çatısı (`@omnitron-dev/titan/netron/auth` içindeki `BuiltInPolicies`
bölümüne bakın) yeniden kullanılabilir `requireRole`, `requireAnyRole`,
`requireAllRoles`, `requirePermission` ve benzeri ilkeler sunar.

→ [Netron Kimlik Doğrulama](../netron/authentication.md)

### `@RateLimit(config)` {#ratelimitconfig}

`@omnitron-dev/titan/netron/auth` içinden gelen `RateLimitConfig` kullanarak bir
metot üzerinde Reflect hız sınırı üstverisi (`method:rateLimit`) kaydeder:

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

`RateLimitConfig` üst düzey bir `limit` özelliğine sahip değildir — sınırlar
`defaultTier` ve `tiers` aracılığıyla yapılandırılır (her `RateLimitTier` için
`name: string` zorunludur).

> **Yalnızca üstveri:** `@omnitron-dev/titan/decorators` içindeki `@RateLimit`
> yalnızca Reflect üstverisi ekler; Netron yönlendirme sırasında bunu **otomatik
> olarak uygulamaz**. Çalışma zamanında hız sınırlarını uygulamak için aktarım
> üzerinde `TransportRequestLimiter`, Netron HTTP hız sınırı ara yazılımı veya
> `@omnitron-dev/titan-ratelimit` tarafından dışa aktarılan sarmalayıcı
> `@RateLimit` dekoratörünü (`window` yerine `windowMs` alır) kullanın.

→ [titan-ratelimit](../modules/ratelimit.mdx)

### `@Cache(config)` {#cacheconfig}

Bir metot üzerinde Reflect önbellek üstverisi (`method:cache`) kaydeder:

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

> **Yalnızca üstveri:** `@omnitron-dev/titan/decorators` içindeki `@Cache` metot
> çağrısının kendisini sarmalamaz veya önbelleğe **almaz** — yalnızca özel
> kesiciler (interceptor) veya araçlar için üstveri depolar. Gerçek önbellekleme
> için `@omnitron-dev/titan-cache` içinden `CacheService` enjekte edin ya da
> örnek başına bellek içi memoizasyon için `@Memoize()` kullanın.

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
dekoratörü değil, Zod şemalarından oluşan bir `MethodContract` seçenekler
nesnesi (`{ input?, output?, errors?, stream?, options? }`) alır.

`@omnitron-dev/titan/decorators` içinden diğer doğrulama dışa aktarımları:
`ValidateInput`, `ValidateOutput`, `NoValidation`, `WithValidationOptions`,
`Contract` (sınıf düzeyi dekoratör), `contract` (oluşturucu) ve `Contracts`
(`Contracts.crud(...)` gibi sözleşme şablonlarının ad alanı).

→ [Doğrulama](../validation/overview.md)

## Metot düzeyi — yardımcılar {#method-level--utilities}

### `@Memoize()` {#memoize}

Argümanların `JSON.stringify` çıktısına göre anahtarlanan, örnek başına metot
sonucu memoizasyonu. Yalnızca bellek içidir; örnek yaşadığı sürece varlığını
sürdürür.

```typescript
@Memoize()
private computeHash(input: string) { /* … */ }
```

### `@Retry({ attempts?, delay? })` {#retry-attempts-delay-}

Hata durumunda metodu denemeler arasında **sabit** bir gecikmeyle yeniden dener.
`attempts` varsayılan olarak 3, `delay` ise 1000 ms'dir.

```typescript
@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() { /* … */ }
```

Üstel geri çekilme (exponential backoff) ve koşul filtrelemeyi doğrudan bir
dekoratör olarak kullanmak için `@omnitron-dev/titan/decorators` içinden
`@Retryable({ attempts?, delay?, maxDelay?, backoff?, retryOn? })` kullanın
veya `@omnitron-dev/titan/utils` içinden `computeBackoff` fonksiyonunu kendi
yeniden deneme döngünüzle birleştirin. Bkz.
[Dayanıklılık / Yeniden Deneme](../resilience/retry.md).

### `@Deprecated({ message?, version? })` {#deprecated-message-version-}

Metodu kullanımdan kaldırılmış (deprecated) olarak işaretler ve **her çağrıda bir
uyarı günlüğe kaydeder** (örneğin `logger` / `_logger` / `log` alanı veya yedek
olarak konsol uyarısı aracılığıyla).

```typescript
@Deprecated({ message: 'Use findById instead', version: '2.0.0' })
async getUser(id: string) { /* … */ }
```

### `@Timeout({ ms })`, `@Retryable(...)`, `@Log({...})`, `@Monitor({...})` {#timeout-ms--retryable-log-monitor}

`@omnitron-dev/titan/decorators` tarafından dışa aktarılan ek yardımcı metot
kesicileri (ayrıca `TimeoutError`). Yalnızca üstveri ekleyen RPC dekoratörlerinin
aksine bunlar çalışma zamanında `descriptor.value` özelliğini sarmalar.

## Parametre düzeyi {#parameter-level}

### `@Inject(token)` {#injecttoken}

Bu parametre için DI belirtecini (token) belirtir. Sembol belirteçleri ve
çoklu belirteçler için zorunludur; sınıf belirteçleri için isteğe bağlıdır
(yapıcı üstverisinden otomatik algılanır).

```typescript
constructor(
  @Inject(LOGGER_TOKEN) private readonly logger: ILogger,
  private readonly db: Database,                            // class token; @Inject not needed
) {}
```

### `@Optional()` {#optional}

Bağımlılığı isteğe bağlı hale getirir. Kayıtlı bir sağlayıcı yoksa parametre
`undefined` alır.

```typescript
constructor(
  @Optional() @Inject(METRICS_TOKEN) private readonly metrics?: IMetrics,
) {}
```

### `@InjectAll(token)`, `@InjectMany(token)` {#injectalltoken-injectmanytoken}

Çoklu bir belirtece kayıtlı tüm sağlayıcıları enjekte eder.

### `@ConditionalInject(token, condition, fallback?)` {#conditionalinject}

`condition(context)` sağlandığında `token` belirtecini koşullu olarak enjekte
eder; aksi halde `fallback` değerine geri döner.

### `@Value(path, default?)`, `@InjectEnv(key, default?)`, `@InjectConfig(path)` {#valuepath-default-injectenvkey-default-injectconfigpath}

Yapılandırma kaynaklarından enjeksiyon yapar. `@Value` bir yapılandırma ağacı
üzerinden çözümler; `@InjectEnv` `process.env` okur; `@InjectConfig` ise
`ConfigService` üzerinden okur (bkz. [Yapılandırma](../configuration/overview.md)).

## Özellik düzeyi {#property-level}

### `@Lazy(tokenFactory)` {#lazytokenfactory}

Sınıf özelliği üzerinde tembel (lazy) bir getter tanımlayan ve bağımlılığı ilk
erişimde çözümleyen **özellik dekoratörüdür** (yapıcı parametre dekoratörü
değildir). Döngüsel bağımlılıkları kırmak için kullanılır.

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

**Üstveri dekoratörlerini** **sarmalayıcı kesicilerden** ayırt edin:

- `@Public`, `@Auth`, `@RateLimit`, `@Cache` ve `@Validate` yalnızca
  `Reflect.defineMetadata(...)` çağırır. Bunları herhangi bir sırada üst üste
  koymak birebir aynı üstveriyi üretir; çağrı anındaki yürütme sırası bildirim
  sırasına göre değil, Netron'un istek ardışık düzeni (pipeline) tarafından
  belirlenir.
- `createMethodInterceptor` ile oluşturulan sarmalayıcı kesiciler (`@Memoize`,
  `@Retry`, `@Retryable`, `@Timeout`, `@Log`, `@Monitor`, `@Deprecated`)
  `descriptor.value` özelliğini sarmalar; bu nedenle en dıştaki sarmalayıcı
  girişte ilk, dönüşte ise son çalışır.

```typescript
@Public()
@Auth({ roles: ['admin'] })
@Validate({ input: InputSchema })
@Timeout({ ms: 5_000 })
async dangerousOp(input: Input) { /* … */ }
```

→ Üst üste dizme yönergeleri için [Metot Nitelikleri](./method-traits.md)
sayfasına bakın.

## Anti-kalıplar {#anti-patterns}

- **Özel (private) metotları `@Public` ile dekore etmek.** Özel metotlar
  dışarıdan çağrılmak üzere tasarlanmamıştır; bunları RPC üzerinden çağrılabilir
  hale getirmek bir güvenlik riskidir.
- **`@omnitron-dev/titan/decorators` içindeki `@RateLimit` veya `@Cache`
  dekoratörlerinin çalışma zamanı sınırları ya da önbellekleme uygulamasını
  beklemek.** Bunlar yalnızca Reflect üstverisi yazar; çalışma zamanında
  uygulama için `TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit` ve
  `@omnitron-dev/titan-cache` kullanın.
- **Örnekler arası önbellekleme için `@Memoize` kullanmak.** Memoizasyon örnek
  başına yapılır. Çağrılar ve örnekler arasında paylaşılan önbellekleme için
  `@omnitron-dev/titan-cache` içinden `CacheService` enjekte edin.
- **Yapıcıları (constructor) dekore etmek.** Yapıcılar üzerindeki dekoratörler
  Titan'da hiçbir işlev görmez — çatı, yapıcı düzeyi değil sınıf düzeyi
  dekoratörleri okur. Üstveriyi sınıfa taşıyın.
