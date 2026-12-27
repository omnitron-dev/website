---
sidebar_position: 4
id: "tr/titan/di/tokens"
slug: "/tr/docs/titan/di/tokens"
title: "Token'lar"
description: "Sınıf, sembol, çoklu, tembel, asenkron, isteğe bağlı, yapılandırma ve akış — token ailesi."
locale: "tr"
canonicalId: "titan/di/tokens"
canonicalSha256: "b2d4b07cb53edce3"
---

# Token'lar {#tokens}

Token, kapsayıcının (container) bir sağlayıcıyı (provider) aramak için kullandığı anahtardır. Nexus, farklı kullanım senaryoları için zengin bir token kurucu ailesi sunar.

```typescript
import {
  createToken,
  createMultiToken,
  createLazyToken,
  createOptionalToken,
  createAsyncToken,
  createConfigToken,
  createScopedToken,
  createStreamToken,
  isToken,
  isMultiToken,
  isOptionalToken,
  tokenFromClass,
  getTokenName,
} from '@omnitron-dev/titan/nexus';
```

## Token arayüzü {#token-interface}

Her token aşağıdaki arayüzü uygular:

```typescript
interface Token<T = any> {
  readonly id:       symbol;
  readonly name:     string;
  readonly metadata: TokenMetadata;
  readonly type?:    T;
  toString(): string;
}
```

Hayalet `type?: T` alanı derleme zamanı tür denetimi için değer türünü taşır; çalışma zamanında ise token'lar referans eşitliğiyle eşleştirilir (kimlik = `id` sembolü).

## Token türleri {#token-kinds}

### Sınıf token'ı — sınıfın kendisi {#class-token--the-class-itself}

```typescript
@Service({ name: 'users' })
class UsersService {}

container.resolve(UsersService);    // class is the token
```

Somut bir sınıfınız olduğunda, sınıfın **kendisi** token'dır. Servis sınıfları için en doğal (idiomatic) kullanım biçimi budur.

### Sembol token'ı — `createToken<T>(name)` {#symbol-token--createtokentname}

```typescript
interface ILogger { info(msg: string): void; }
const LOGGER = createToken<ILogger>('Logger');

container.register(LOGGER, { useClass: ConsoleLogger });
const logger = container.resolve(LOGGER);  // ILogger
```

Verilen ad hem bir hata ayıklama etiketi **hem de** kayıt defteri anahtarıdır: `createToken` ada göre süreç-genelinde (process-global) bir kayıt defterinde önbellekleme yapar; bu nedenle (meta veri olmadan) yapılan iki `createToken('Logger')` çağrısı **aynı** token örneğini döndürür. Çalışma zamanında token'lar yine `symbol` kimliğiyle eşleştirilir — kayıt defteri yalnızca belirli bir ad için bu kimliğin paylaşılmasını garanti eder.

Kullanım alanları: arayüzler, yapılandırma paketleri, üçüncü taraf türler.

### Çoklu token — `createMultiToken<T>(name)` {#multi-token--createmultitokentname}

```typescript
const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator,    multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator, multi: true });

container.resolve(VALIDATORS);  // IValidator[]
```

Kullanım alanları: eklenti kaydı, ara katman (middleware) zincirleri, doğrulayıcılar (validators). Bkz. [Çoklu enjeksiyon](./multi-injection.md).

### İsteğe bağlı token — `createOptionalToken<T>(name)` {#optional-token--createoptionaltokentname}

```typescript
const METRICS = createOptionalToken<IMetrics>('Metrics');

@Service({ name: 'users' })
class UsersService {
  constructor(@Inject(METRICS) private readonly metrics?: IMetrics) {}
  // metrics is undefined if no provider was registered.
}
```

`isOptionalToken(token)` çalışma zamanında bu token'ları ayırt eder.

### Tembel (Lazy) token — `createLazyToken<T>(name, metadata?)` {#lazy-token--createlazytokentname-metadata}

```typescript
const AUTH = createLazyToken<AuthService>('Auth');
```

Token'ı tembel (`isLazy: true`) olarak işaretler; ilk kullanıma kadar nesne oluşturmayı ertelemek için `container.resolveLazy(AUTH)` ile birlikte kullanın. Döngüsel içe aktarma graflarını kırmak için kullanışlıdır. Bkz. [Döngüsel Bağımlılıklar](./circular-dependencies.md).

### Asenkron token — `createAsyncToken<T>(name)` {#async-token--createasynctokentname}

```typescript
const REMOTE = createAsyncToken<RemoteService>('Remote');

container.register(REMOTE, {
  useFactory: async () => connectRemote(),
  async:      true,
});

const remote = await container.resolveAsync(REMOTE);
```

### Yapılandırma token'ı — `createConfigToken<T>(name, { validate?, defaults? })` {#config-token--createconfigtokentname--validate-defaults-}

Özellikle yapılandırma paketleri için tür güvenli bir token'dır. `@omnitron-dev/titan/module/config` modülü bunları dahili olarak kullanır.

### Akış (Stream) token'ı — `createStreamToken<T>(name)` {#stream-token--createstreamtokentname}

Akış değerleri (asenkron yinelenebilirler / async iterables) için bir token'dır. Sağlayıcının sürekli olarak veri ürettiği gelişmiş kalıplarda kullanılır.

### Kapsamlı (Scoped) token — `createScopedToken<T>(name, scope)` {#scoped-token--createscopedtokentname-scope}

Token'a varsayılan bir kapsam (scope) yerleştirir; açıkça geçersiz kılınmadığı sürece bu token'a kaydedilen sağlayıcılar bu kapsamı miras alır.

## Sınıf → token yardımcısı {#class--token-helper}

```typescript
const token = tokenFromClass(UsersService);
// Equivalent to using UsersService directly as the token,
// but returns the canonical Token<UsersService> object.
```

Token'ı sınıftan yeniden türetmeden sağa sola (günlük kayıtları, hata mesajları) iletmeniz gerektiğinde kullanışlıdır.

## Token'ları enjekte etme {#injecting-tokens}

Bir sınıf içinde, sınıf dışındaki token'lar için `@Inject(TOKEN)` dekoratörünü kullanın:

```typescript
import { Inject } from '@omnitron-dev/titan';

@Service({ name: 'users' })
class UsersService {
  constructor(
    @Inject(LOGGER)     private readonly logger:     ILogger,
    @Inject(VALIDATORS) private readonly validators: IValidator[],
    @Inject(Database) private readonly db: Database,  // class token
  ) {}
}
```

Sınıf token'ları `@Inject` gerektirmez — Titan, TypeScript'in ürettiği kurucu (constructor) meta verilerini kullanır. Sembol tabanlı token'lar ise TypeScript tarafından üretilemediği için her zaman `@Inject` gerektirir.

## Token benzersizliği {#token-uniqueness}

Token'lar çalışma zamanında `symbol` kimliğiyle eşleştirilir ve `createToken` bu kimliği süreç-genelinde, ad anahtarlı bir kayıt defteriyle destekler: (meta veri olmadan) yapılan iki `createToken('Logger')` çağrısı **aynı** token'ı döndürür. Meta veri geçmek önbelleği atlar ve yeni, önbelleğe alınmamış bir token üretir.

Netlik açısından, bağımsız olarak oluşturulan token'ları uzlaştırmak için ada dayalı kayıt defterine güvenmek yerine paylaşılan bir token'ı ortak bir modülde bir kez tanımlayıp her yerde oradan içe aktarın.

## Token adlandırma kuralları {#token-naming-conventions}

| Kural              | Örnek                                |
| ------------------ | ------------------------------------ |
| `SCREAMING_SNAKE`  | `LOGGER`, `API_KEY`, `DB_POOL`       |
| Açıklayıcı ad      | `'Logger'`, `'DatabasePool'`         |
| `_TOKEN` son eki   | `LOGGER_TOKEN` (ekosistem modülleri) |
| `_OPTIONS` son eki | `LOGGER_OPTIONS`, `CACHE_OPTIONS`    |

Ekosistem modülleri (`titan-cache`, `titan-redis` vb.) dışa aktardıkları token'lar için tutarlı bir şekilde `_TOKEN` son ekini kullanır.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **String token'lar.** Bazı DI çerçeveleri token olarak `'logger'` değerini kabul eder; Nexus kabul etmez. Tür güvenli kimlik için `createToken` kullanın.
- **Uygulama dosyasında tanımlanan token'lar.** `LOGGER` token'ını enjekte eden bir tüketici, yalnızca token'a erişmek için uygulama dosyasını içe aktarmak zorunda kalmamalıdır. Token'ları uygulamanın da içe aktardığı ayrı bir dosyaya (veya bir `*.tokens.ts` barrel dosyasına) yerleştirin.
- **Kullanım noktalarında token'ları yeniden oluşturmak.** `createToken` yalın adları genel kayıt defteri aracılığıyla eşleştirse de her çağrı noktasında bir token'ı yeniden türetmek kırılgandır; ufak bir yazım hatası ya da eklenen herhangi bir meta veri parametresi token özdeşliğini bozabilir. Daima paylaşılan aynı token örneğini içe aktarın.
