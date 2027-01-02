---
sidebar_position: 1
id: "tr/titan/decorators/index"
slug: "/tr/docs/titan/decorators"
title: "Dekoratörler"
description: "Titan ile birlikte gelen tüm dekoratörler — ne işe yaradıkları, ne zaman kullanılacakları ve nereden içe aktarılacakları."
locale: "tr"
canonicalId: "titan/decorators/index"
canonicalSha256: "ad88120cf59749de"
---

# Dekoratörler {#decorators}

Titan'ın dekoratörleri iki kaynaktan gelir:

| İçe aktarma yolu                       | Kapsam                                                      |
| -------------------------------------- | ----------------------------------------------------------- |
| `@omnitron-dev/titan`                  | Çekirdek set: `Service`, `Injectable`, `Inject`, `Optional`, `Singleton`, `Transient`, `Module`, `PostConstruct`, `PreDestroy` |
| `@omnitron-dev/titan/decorators`       | Tam set: yukarıdakilerin tümüne ek olarak `Public`, `Auth`, `RateLimit`, `Cache`, `Scoped`, `Request`, `Global`, `Lazy`, `InjectAll`, `InjectMany`, `ConditionalInject`, `Value`, `InjectEnv`, `InjectConfig`, `Memoize`, `Retry`, `Deprecated`, `Validate`, `Contract`, `NoValidation`, `ValidateInput`, `ValidateOutput`, `WithValidationOptions`, `contract`, `Contracts`, `contractBuilder`, `Timeout`, `TimeoutError`, `Retryable`, `Log`, `Monitor` ve özel dekoratör yardımcıları (`createDecorator`, `createMethodInterceptor`, `createPropertyInterceptor`, `createParameterizedDecorator`, `combineDecorators`, `getCustomMetadata`, `getAllCustomMetadata`, `hasDecorator`, `getDecoratorOptions` — `CustomDecoratorConfig.hooks.onResolve` öğesinin `v0.4.47` sürümünde çalışma zamanında uygulanmadığını unutmayın) |

Günlük kodlamada çekirdek seti ana giriş noktasından içe aktarın. Ek özelliklere ihtiyaç duyduğunuzda `/decorators` alt yolunu kullanın.

## Sınıf Düzeyi {#class-level}

### `@Module(options)` {#moduleoptions}

Bir sınıfı modül olarak işaretler. Bu dekoratör olmadan sınıf, modül kayıt defteri tarafından görünmez olur.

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

Bir sınıfı DI ile çözümlenebilir olarak işaretler. Konteyner bu sınıfı oluşturabilir; yapıcı (constructor) parametreleri bağımlılık olarak çözümlenir.

```typescript
@Injectable()
export class UsersRepository {
  constructor(private readonly db: Database) {}
}
```

`@Service` dolaylı olarak `@Injectable()` içerir. Servis olmayan yardımcılar (repository'ler, eşleyiciler, dahili yardımcı sınıflar) için `@Injectable()` kullanın.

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

Tam nitelikli tanımlayıcı `name@version` biçimindedir. Ad `/^[a-zA-Z0-9]+(\.[a-zA-Z0-9]+)*$/` desenine uymalıdır — yalnızca Latin harfleri, rakamlar ve noktalar kullanılabilir (ad alanları için nokta). Sürüm belirtilirse geçerli semver biçiminde olmalıdır.

`@Service` dolaylı olarak `@Injectable()` içerir.

→ [Netron Servisleri](../netron/services.md)

### Kapsam Kısaltmaları {#scope-shorthands}

```typescript
import { Singleton, Transient, Scoped, Request } from '@omnitron-dev/titan/decorators';

@Singleton()
class CacheService {}

@Transient()
class RequestBuilder {}

@Request()
class RequestContext {}
```

`Singleton` ve `Transient` ana giriş noktasından da yeniden dışa aktarılır; `Scoped` ve `Request` ise `/decorators` içinde yer alır.

→ [Kapsamlar](../di/scopes.md)

### `@Global()` {#global}

Bir modülü global olarak işaretler — dışa aktardığı öğeler, açıkça içe aktarma yapılmadan uygulamadaki her modül tarafından görülebilir.

```typescript
@Global()
@Module({
  providers: [LoggerService],
  exports:   [LoggerService],
})
class LoggerModule {}
```

Ölçülü kullanın. Çatı (framework) altyapısı için ayrılmıştır.

## Metot Düzeyi — RPC {#method-level--rpc}

### `@Public(options?)` {#publicoptions}

Bir metodu (veya özelliği) Netron üzerinden dışa açar. Seçenekler nesnesi `auth`, `transports`, `readonly`, `holds` ve yalnızca meta veri alanlarını (`rateLimit`, `cache`, `audit`, `prefetch`) taşıyabilir. `@Public` olmayan metotlar süreç içinde görünürdür ancak RPC üzerinden çağrılamaz.

> **Zorunlu tutulan ve yalnızca meta veri olan alanlar:** Çalışma zamanında Netron `auth`, `transports`, `readonly` ve `holds` alanlarını uygular (`holds: true`, long-poll bekleme süresini HTTP gecikme pencerelerinin dışında tutar). `rateLimit`, `cache`, `audit` ve `prefetch` alanları yalnızca Reflect meta verisi kaydeder — Titan/Netron bu alanlardan hız sınırlama, yanıt önbellekleme, denetim veya önceden getirme işlemlerini otomatik olarak **uygulamaz**. Çalışma zamanı uygulaması gerektiğinde `TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit`, `@omnitron-dev/titan-cache` veya Netron ara yazılımını (middleware) kullanın.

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

`@Public` **isteğe bağlı katılım (opt-in)** modelindedir. Varsayılan davranış dahilidir — süreç içinde sorunsuz görünen metotlar, açık bir karar olmadan sessizce RPC üzerinden çağrılabilir hale gelmemelidir.

Bir üyenin `transports` listesi servisin kendi listesini daraltır; genişletemez. Belirtilmemesi kısıtlama olmadığı anlamına gelir; `[]` ise tüm uzak aktarım katmanlarını reddeder. Aynı kural metotlar ve özellikler ile HTTP ve kalıcı aktarım katmanları için de geçerlidir. Bkz. [aktarım sınırları](../netron/transports.md#configuring-transports).
`@Public({ transports: [...] })` ve ayrı bir `@Auth(...)` dekoratörü her iki dekoratör sırasında da birlikte çalışır; aktarım seçenekleri yetkilendirme gereksinimlerini hiçbir zaman geçersiz kılmaz.

### `@Auth(config)` {#authconfig}

Bir metot için kimlik doğrulama ve yetkilendirmeyi yapılandırır. Sorumlulukların daha temiz ayrılması için `@Public()` ile birlikte kullanın. `AuthConfig` yapısı:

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

İlke çatısı (bkz. `@omnitron-dev/titan/netron/auth` içindeki `BuiltInPolicies`), yeniden kullanılabilir `requireRole`, `requireAnyRole`, `requireAllRoles`, `requirePermission` ve benzeri ilkeler sağlar.

→ [Netron Kimlik Doğrulama](../netron/authentication.md)

### `@RateLimit(config)` {#ratelimitconfig}

`@omnitron-dev/titan/netron/auth` içindeki `RateLimitConfig` kullanarak bir metot üzerine Reflect hız sınırı meta verisi (`method:rateLimit`) kaydeder:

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

`RateLimitConfig` üst düzey bir `limit` özelliğine sahip değildir — sınırlar `defaultTier` ve `tiers` aracılığıyla yapılandırılır (her `RateLimitTier` bir `name: string` gerektirir).

> **Yalnızca meta veri:** `@omnitron-dev/titan/decorators` içindeki `@RateLimit` yalnızca Reflect meta verisi ekler; Netron yönlendirme (dispatch) sırasında bunu otomatik olarak **uygulamaz**. Çalışma zamanında hız sınırlarını uygulamak için aktarım katmanında `TransportRequestLimiter`, Netron HTTP hız sınırı ara yazılımı veya `@omnitron-dev/titan-ratelimit` tarafından dışa aktarılan sarmalayıcı `@RateLimit` dekoratörünü (`window` yerine `windowMs` alır) kullanın.

→ [titan-ratelimit](../modules/ratelimit.mdx)

### `@Cache(config)` {#cacheconfig}

Bir metot üzerine Reflect önbellek meta verisi (`method:cache`) kaydeder:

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

> **Yalnızca meta veri:** `@omnitron-dev/titan/decorators` içindeki `@Cache` metot çağrısını **sarmalamaz veya önbelleğe almaz** — yalnızca özel kesiciler (interceptor) veya araçlar için meta veri saklar. Gerçek önbellekleme için `@omnitron-dev/titan-cache` içinden `CacheService` enjekte edin veya örnek başına bellek içi memoizasyon için `@Memoize()` kullanın.

→ [titan-cache](../modules/cache.mdx)

### `@Validate({ input, output })` ve `@Contract(contract)` {#validateschema-options-and-contractcontract}

Zod şemalarını bir servis sınıfına (`@Contract`) veya tekil metotlara (`@Validate`, `@ValidateInput`, `@ValidateOutput`) ekler:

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

> **Otomatik RPC yönlendirmesi vs `ValidationMiddleware`:** `v0.4.47` sürümünde Netron RPC yönlendirmesi **yalnızca** sınıf düzeyindeki `@Contract(...)` `input` şemalarını zorunlu kılar (`TitanError` `400 INVALID_ARGUMENT` fırlatarak). WebSocket / TCP / Unix aktarım katmanlarının sözleşme meta verisini alabilmesi için `@Contract` dekoratörünü `@Service` **üstüne** yerleştirin (veya `contract` değerini `@Service({ name, version, contract })` içine geçirin). Metot dekoratörleri (`@Validate`, `@ValidateInput`, `@ValidateOutput`, `@NoValidation`, `@WithValidationOptions`) ile `output`/`stream` kontrolleri yalnızca `@omnitron-dev/titan/validation` içinden `new ValidationMiddleware(new ValidationEngine())` (`applyToInstance` / `wrapService` / `wrapMethod`) ile sarmalandığında çalışır.

`@Validate`, yalın bir şema veya parametre dekoratörü değil; bir `MethodContract` nesnesi (`{ input?, output?, errors?, stream?, options? }`) alan bir **metot** dekoratörüdür. `@omnitron-dev/titan/decorators` içindeki diğer doğrulama dışa aktarımları: `ValidateInput`, `ValidateOutput`, `NoValidation`, `WithValidationOptions`, `Contract`, `contract`, `contractBuilder` ve `Contracts` (`Contracts.crud(...)` gibi şablonların ad alanı).

→ [Doğrulama](../validation/overview.md)

## Metot Düzeyi — Yardımcı Araçlar {#method-level--utilities}

### `@Memoize()` {#memoize}

Argümanların `JSON.stringify` çıktısıyla anahtarlanan, örnek başına metot sonucu memoizasyonu sağlar. Yalnızca bellek içindedir; örnek yaşadığı sürece var olur.

```typescript
@Memoize()
private computeHash(input: string) { /* … */ }
```

### `@Retry({ attempts?, delay? })` {#retry-attempts-delay-}

Hata durumunda metodu, denemeler arasında **sabit** bir gecikme ile yeniden dener. `attempts` varsayılan olarak 3, `delay` ise 1000 ms'dir.

```typescript
@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() { /* … */ }
```

Üstel geri çekilme (exponential backoff) ve koşul filtrelemeyi doğrudan dekoratör olarak kullanmak için `@omnitron-dev/titan/decorators` içinden `@Retryable({ attempts?, delay?, maxDelay?, backoff?, retryOn? })` kullanın veya `@omnitron-dev/titan/utils` içinden `computeBackoff` fonksiyonunu kendi yeniden deneme döngünüzle birleştirin. Bkz. [Dayanıklılık / Yeniden Deneme](../resilience/retry.md).

### `@Deprecated({ message?, version? })` {#deprecated-message-version-}

Metodu kullanımdan kaldırılmış (deprecated) olarak işaretler ve **her çağrıda bir uyarı günlüğe yazar** (örneğin `logger` / `_logger` / `log` özelliği üzerinden veya yedek olarak konsol uyarısı şeklinde).

```typescript
@Deprecated({ message: 'Use findById instead', version: '2.0.0' })
async getUser(id: string) { /* … */ }
```

### `@Timeout({ ms })`, `@Retryable(...)`, `@Log({...})`, `@Monitor({...})` {#timeout-ms--retryable-log-monitor}

`@omnitron-dev/titan/decorators` tarafından dışa aktarılan ek yardımcı metot kesicileridir (ve `TimeoutError`). Yalnızca meta veri ekleyen RPC dekoratörlerinden farklı olarak bunlar çalışma zamanında `descriptor.value` değerini sarmalar.

## Parametre Düzeyi {#parameter-level}

### `@Inject(token)` {#injecttoken}

Bu parametre için DI belirtecini (token) belirtir. Symbol belirteçleri ve çoklu belirteçler (multi-token) için zorunludur; sınıf belirteçleri için isteğe bağlıdır (yapıcı meta verisinden otomatik algılanır).

```typescript
constructor(
  @Inject(LOGGER_TOKEN) private readonly logger: ILogger,
  private readonly db: Database,                            // class token; @Inject not needed
) {}
```

### `@Optional()` {#optional}

Bağımlılığı isteğe bağlı hale getirir. Kayıtlı bir sağlayıcı yoksa parametre `undefined` değerini alır.

```typescript
constructor(
  @Optional() @Inject(METRICS_TOKEN) private readonly metrics?: IMetrics,
) {}
```

### `@InjectAll(token)`, `@InjectMany(token)` {#injectalltoken-injectmanytoken}

Bir çoklu belirtece (multi-token) kayıtlı tüm sağlayıcıları enjekte eder.

### `@ConditionalInject(token, condition, fallback?)` {#conditionalinject}

Sıfır argümanlı `condition(): boolean` koşulu `true` döndürdüğünde `token` bağımlılığını koşullu olarak enjekte eder; aksi halde `fallback` değerine düşer.

### `@Value(path, default?)`, `@InjectEnv(key, default?)`, `@InjectConfig(path)` {#valuepath-default-injectenvkey-default-injectconfigpath}

Yapılandırma kaynaklarından enjeksiyon yapar. `@Value` bir yapılandırma ağacı üzerinden çözümler; `@InjectEnv` `process.env` okur; `@InjectConfig` ise `ConfigService` üzerinden okur (bkz. [Yapılandırma](../configuration/overview.md)).

## Özellik Düzeyi {#property-level}

### `@Lazy(tokenFactory)` {#lazytokenfactory}

Sınıf özelliği üzerinde tembel (lazy) bir getter tanımlayan ve bağımlılığı ilk erişimde çözümleyen bir **özellik dekoratörüdür** (yapıcı parametre dekoratörü değildir). Döngüsel bağımlılıkları kırmak için kullanılır.

→ [Döngüsel Bağımlılıklar](../di/circular-dependencies.md)

## Yaşam Döngüsü Dekoratörleri {#lifecycle-decorators}

### `@PostConstruct()`, `@PreDestroy()` {#postconstruct-predestroy}

`onInit` / `onDestroy` yaşam döngüsü aşamalarında çalışan metotları işaretler.

```typescript
@PostConstruct()
async warm() { /* … */ }

@PreDestroy()
async drain() { /* … */ }
```

`OnInit` / `OnDestroy` arayüzlerini uygulamakla eşdeğerdir. Bkz. [Yaşam Döngüsü Dekoratörleri](./lifecycle.md).

## Dekoratör Sırası {#decorator-order}

**Meta veri dekoratörlerini** **sarmalayıcı kesicilerden** ayırt edin:

- `@Public`, `@Auth`, `@RateLimit`, `@Cache` ve `@Validate` yalnızca `Reflect.defineMetadata(...)` çağrısı yapar. Metot meta veri dekoratörlerini herhangi bir sırada üst üste koymak tamamen aynı meta veriyi üretir; çağrı zamanındaki yürütme sırası bildirim sırasına göre değil, Netron'un istek ardışık düzeni (pipeline) tarafından belirlenir. (Sınıf düzeyinde doğrulama için `@Contract(...)` dekoratörünü `@Service(...)` **üstüne** yerleştirin — veya `contract` değerini `@Service({ name, version, contract })` içinde geçirin — çünkü sınıf dekoratörleri aşağıdan yukarıya doğru değerlendirilir ve `@Contract` mevcut `'netron:service'` meta verisiyle birleşir.)
- `createMethodInterceptor` ile oluşturulan sarmalayıcı kesiciler (`@Memoize`, `@Retry`, `@Retryable`, `@Timeout`, `@Log`, `@Monitor`, `@Deprecated`) `descriptor.value` değerini sarmalar; bu nedenle en dıştaki sarmalayıcı girişte ilk, dönüşte ise son çalışır.

```typescript
@Public()
@Auth({ roles: ['admin'] })
@Validate({ input: InputSchema })
@Timeout({ ms: 5_000 })
async dangerousOp(input: Input) { /* … */ }
```

→ Üst üste kullanım rehberi için bkz. [Metot Özellikleri](./method-traits.md).

## Anti-pattern'ler {#anti-patterns}

- **Özel (private) metotları `@Public` ile süslemek.** Özel metotlar dışarıdan çağrılmak üzere tasarlanmamıştır; bunları RPC üzerinden çağrılabilir hale getirmek güvenlik riski oluşturur.
- **`@omnitron-dev/titan/decorators` içindeki `@RateLimit` veya `@Cache` dekoratörlerinin çalışma zamanı sınırları ya da önbellekleme uygulamasını beklemek.** Bunlar yalnızca Reflect meta verisi yazar; çalışma zamanı uygulaması için `TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit` ve `@omnitron-dev/titan-cache` kullanın.
- **Örnekler arası önbellekleme için `@Memoize` kullanmak.** Memoizasyon örnek başına çalışır. Çağrılar ve örnekler arasında paylaşılan önbellekleme için `@omnitron-dev/titan-cache` içinden `CacheService` enjekte edin.
- **Yapıcıları (constructor) dekoratör ile süslemek.** Yapıcılar üzerindeki dekoratörler Titan'da hiçbir işlev görmez — çatı yapıcı düzeyindeki değil, sınıf düzeyindeki dekoratörleri okur. Meta veriyi sınıfa taşıyın.
