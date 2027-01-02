---
sidebar_position: 4
id: "tr/titan/di/tokens"
slug: "/tr/docs/titan/di/tokens"
title: "Token'lar"
description: "Sınıf, sembol, çoklu, tembel, asenkron, isteğe bağlı, yapılandırma ve akış — token ailesi."
locale: "tr"
canonicalId: "titan/di/tokens"
canonicalSha256: "9765d2fbebc03952"
---

# Token'lar {#tokens}

Token, konteynerin bir sağlayıcıyı (provider) bulmak için kullandığı anahtardır. Nexus, farklı kullanım senaryoları için zengin bir token oluşturucu ailesi sunar.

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

Her token şu arayüzü uygular:

```typescript
interface Token<T = any> {
  readonly id:       symbol;
  readonly name:     string;
  readonly metadata: TokenMetadata;
  readonly type?:    T;
  toString(): string;
}
```

Hayali (phantom) `type?: T` alanı, derleme zamanı denetimi için değer türünü taşır; token'lar çalışma zamanında referans eşitliğiyle eşleştirilir (kimlik = `id` sembolü).

## Token türleri {#token-kinds}

### Sınıf token'ı — sınıfın kendisi {#class-token--the-class-itself}

```typescript
@Service({ name: 'users' })
class UsersService {}

container.resolve(UsersService);    // class is the token
```

Somut bir sınıfınız olduğunda, sınıfın **kendisi** token olur. Servis sınıfları için en doğal ve yaygın kullanım biçimi budur.

### Sembol token'ı — `createToken<T>(name)` {#symbol-token--createtokentname}

```typescript
interface ILogger { info(msg: string): void; }
const LOGGER = createToken<ILogger>('Logger');

container.register(LOGGER, { useClass: ConsoleLogger });
const logger = container.resolve(LOGGER);  // ILogger
```

Ad, hem bir hata ayıklama etiketi **hem de** kayıt defteri anahtarıdır: `createToken` ada göre süreç genelinde (process-global) bir kayıt defterinde önbellekleme yapar; bu nedenle (üst veri içermeyen) iki `createToken('Logger')` çağrısı **aynı** token örneğini döndürür. Token'lar çalışma zamanında yine `symbol` kimliğiyle eşleştirilir; kayıt defteri yalnızca belirli bir ad için kimliğin paylaşılmasını garanti eder.

Kullanım alanları: arayüzler, yapılandırma paketleri, üçüncü taraf türleri.

### Çoklu token — `createMultiToken<T>(name)` {#multi-token--createmultitokentname}

```typescript
const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator }, { multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator }, { multi: true });

const validators = container.resolveAll(VALIDATORS);  // IValidator[]
```

`resolveAll(token)` (veya `@omnitron-dev/titan/decorators` paketindeki `@InjectAll(token)`) kullanın — `container.resolve(VALIDATORS)` yalnızca ilk sağlayıcıyı döndürür. Kullanım alanları: eklenti kaydı, ara yazılım (middleware) zincirleri, doğrulayıcılar. Bkz. [Çoklu enjeksiyon](./multi-injection.md).

### İsteğe bağlı token — `createOptionalToken<T>(name)` {#optional-token--createoptionaltokentname}

```typescript
const METRICS = createOptionalToken<IMetrics>('Metrics');

@Service({ name: 'users' })
class UsersService {
  constructor(@Inject(METRICS) private readonly metrics?: IMetrics) {}
  // metrics is undefined if no provider was registered.
}
```

`isOptionalToken(token)` bunları çalışma zamanında ayırt eder.

### Tembel (lazy) token — `createLazyToken<T>(name, metadata?)` {#lazy-token--createlazytokentname-metadata}

```typescript
const AUTH = createLazyToken<AuthService>('Auth');
```

Token'ı tembel olarak işaretler (`isLazy: true`); oluşturmayı ilk kullanıma kadar ertelemek için `container.resolveLazy(AUTH)` ile birlikte kullanın. Döngüsel içe aktarma grafiklerini kırmak için kullanışlıdır. Bkz. [Döngüsel Bağımlılıklar](./circular-dependencies.md).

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

Özellikle yapılandırma paketleri için tasarlanmış tipli bir token'dır; yapılandırma token tanımlarını okuyan tüketiciler için isteğe bağlı `validate` ve `defaults` üst verilerini taşır.

### Akış (stream) token'ı — `createStreamToken<T>(name)` {#stream-token--createstreamtokentname}

Akış değerleri (async iterable) için kullanılan bir token'dır. Sağlayıcının sürekli olarak veri ürettiği gelişmiş kalıplarda kullanılır.

### Kapsamlı (scoped) token — `createScopedToken<T>(name, scope)` {#scoped-token--createscopedtokentname-scope}

Belgeleme ve inceleme amacıyla token'a bir `scope` üst veri alanı ekler (`RegistrationService`, `token.scope` değerini otomatik olarak zorunlu kılmaz — bir yaşam döngüsü kapsamını zorunlu kılmak için `scope` değerini sağlayıcı tanımında, `@Injectable({ scope })` içinde veya kayıt seçeneklerinde belirtin).

## Sınıf → token yardımcısı {#class--token-helper}

```typescript
const token = tokenFromClass(UsersService);
// Equivalent to using UsersService directly as the token,
// but returns the canonical Token<UsersService> object.
```

Token'ı sınıftan yeniden türetmeden başka yerlere (günlükler, hata mesajları vb.) iletmeniz gerektiğinde kullanışlıdır.

## Token'ları enjekte etme {#injecting-tokens}

Bir sınıf içinde, sınıf olmayan token'lar için `@Inject(TOKEN)` kullanın:

```typescript
import { Inject } from '@omnitron-dev/titan';
import { InjectAll } from '@omnitron-dev/titan/decorators';

@Service({ name: 'users' })
class UsersService {
  constructor(
    @Inject(LOGGER)        private readonly logger:     ILogger,
    @InjectAll(VALIDATORS) private readonly validators: IValidator[],
    @Inject(Database)      private readonly db:         Database,  // class token
  ) {}
}
```

Sınıf token'ları için `@Inject` gerekmez — Titan, TypeScript'in ürettiği yapıcı (constructor) üst verilerini kullanır. Sembol tabanlı token'lar ise TypeScript tarafından üretilemediği için her zaman `@Inject` gerektirir.

## Token benzersizliği {#token-uniqueness}

Token'lar çalışma zamanında `symbol` kimliğiyle eşleştirilir ve `createToken` bu kimliği süreç genelinde, ad anahtarlı bir kayıt defteriyle destekler: (üst veri içermeyen) iki `createToken('Logger')` çağrısı **aynı** token'ı döndürür. Üst veri geçilmesi önbelleği atlar ve önbelleğe alınmamış yeni bir token üretir.

Kodun netliği açısından, bağımsız olarak oluşturulmuş token'ları ada göre eşleştiren kayıt defterine güvenmek yerine ortak bir token'ı paylaşılan bir modülde bir kez tanımlayıp her yerden içe aktarın.

## Token adlandırma kuralları {#token-naming-conventions}

| Kural | Örnek |
| ------------------- | ---------------------------------- |
| `SCREAMING_SNAKE` | `LOGGER`, `API_KEY`, `DB_POOL` |
| Açıklayıcı ad | `'Logger'`, `'DatabasePool'` |
| `_TOKEN` son eki | `LOGGER_TOKEN` (ekosistem modülleri) |
| `_OPTIONS` son eki | `LOGGER_OPTIONS`, `CACHE_OPTIONS` |

Ekosistem modülleri (`titan-cache`, `titan-redis` vb.), dışa aktardıkları token'lar için tutarlı biçimde `_TOKEN` son ekini kullanır.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **Yalın dize (string) veya sembol token'ları.** `ServiceIdentifier<T>` derleme ve çalışma zamanında ham `string` ve `symbol` token'larını kabul etse de, yalın dizeler hayali değer türü taşımaz ve sessiz yazım hatası çakışmalarına davetiye çıkarır. Tipli kimlik için `createToken<T>(name)` kullanmayı tercih edin.
- **Uygulama dosyasında tanımlanan token'lar.** `LOGGER` enjekte eden bir tüketici, yalnızca token'ı almak için uygulamanın kendisini içe aktarmak zorunda kalmamalıdır. Token'ları, uygulamanın da içe aktaracağı ayrı bir dosyaya (veya bir `*.tokens.ts` barrel dosyasına) yerleştirin.
- **Tüketim noktalarında token'ların yeniden oluşturulması.** `createToken` yalın adları genel kayıt defteri üzerinden eşleştirse de, her çağrı noktasında bir token'ı yeniden türetmek kırılgandır (en ufak bir yazım yanlışı ya da herhangi bir üst veri parametresi kimlik eşleşmesini geçersiz kılar). Her zaman ortak token örneğini içe aktarın.
