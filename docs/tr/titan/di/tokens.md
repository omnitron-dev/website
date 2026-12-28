---
sidebar_position: 4
id: "tr/titan/di/tokens"
slug: "/tr/docs/titan/di/tokens"
title: "Tokenlar"
description: "Sınıf, sembol, çoklu, tembel, asenkron, isteğe bağlı, yapılandırma ve akış — token ailesi."
locale: "tr"
canonicalId: "titan/di/tokens"
canonicalSha256: "bef9f4e5b56d1a44"
---

# Tokenlar {#tokens}

Bir token, konteynerin bir sağlayıcıyı (provider) aramak için kullandığı anahtardır. Nexus, farklı kullanım senaryoları için zengin bir token yapıcısı (constructor) ailesi sunar.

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

Hayalet `type?: T` özelliği, derleme zamanı denetimi için değer türünü taşır; token'lar çalışma zamanında referans eşitliğiyle eşleştirilir (kimlik = `id` sembolü).

## Token türleri {#token-kinds}

### Sınıf token'ı — sınıfın kendisi {#class-token--the-class-itself}

```typescript
@Service({ name: 'users' })
class UsersService {}

container.resolve(UsersService);    // class is the token
```

Somut bir sınıfınız olduğunda, sınıfın kendisi token **olur**. Servis sınıfları için en doğal biçim budur.

### Sembol token — `createToken<T>(name)` {#symbol-token--createtokentname}

```typescript
interface ILogger { info(msg: string): void; }
const LOGGER = createToken<ILogger>('Logger');

container.register(LOGGER, { useClass: ConsoleLogger });
const logger = container.resolve(LOGGER);  // ILogger
```

Ad hem bir hata ayıklama etiketi **hem de** kayıt defteri anahtarıdır: `createToken` işlem genelindeki bir kayıt defterinde ada göre önbellekleme yapar; dolayısıyla (metadata içermeyen) iki `createToken('Logger')` çağrısı **aynı** token örneğini döndürür. Token'lar çalışma zamanında hâlâ `symbol` kimliğiyle eşleştirilir — kayıt defteri yalnızca belirli bir ad için bu kimliğin paylaşılmasını garanti eder.

Kullanım alanları: arayüzler, yapılandırma paketleri, üçüncü taraf türler.

### Çoklu token — `createMultiToken<T>(name)` {#multi-token--createmultitokentname}

```typescript
const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator }, { multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator }, { multi: true });

const validators = container.resolveAll(VALIDATORS);  // IValidator[]
```

`resolveAll(token)` (veya `@omnitron-dev/titan/decorators` içinden `@InjectAll(token)`) kullanın — `container.resolve(VALIDATORS)` yalnızca ilk sağlayıcıyı döndürür. Kullanım alanları: eklenti kaydı, ara yazılım (middleware) zincirleri, doğrulayıcılar. Bkz. [Çoklu enjeksiyon](./multi-injection.md).

### İsteğe bağlı token — `createOptionalToken<T>(name)` {#optional-token--createoptionaltokentname}

```typescript
const METRICS = createOptionalToken<IMetrics>('Metrics');

@Service({ name: 'users' })
class UsersService {
  constructor(@Inject(METRICS) private readonly metrics?: IMetrics) {}
  // metrics is undefined if no provider was registered.
}
```

`isOptionalToken(token)` çalışma zamanında bunları ayırt eder.

### Tembel token — `createLazyToken<T>(name, metadata?)` {#lazy-token--createlazytokentname-metadata}

```typescript
const AUTH = createLazyToken<AuthService>('Auth');
```

Token'ı tembel (`isLazy: true`) olarak işaretler; oluşturma işlemini ilk kullanıma kadar ertelemek için `container.resolveLazy(AUTH)` ile birlikte kullanın. Döngüsel içe aktarma grafiklerini kırmak için kullanışlıdır. Bkz. [Döngüsel Bağımlılıklar](./circular-dependencies.md).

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

Özellikle yapılandırma paketleri için tür tanımlı bir token. `@omnitron-dev/titan/module/config` modülü bunları dahili olarak kullanır.

### Akış token'ı — `createStreamToken<T>(name)` {#stream-token--createstreamtokentname}

Akış değerleri (asenkron yinelenebilirler) için bir token. Sağlayıcının sürekli olarak veri ürettiği ileri düzey kalıplarda kullanılır.

### Kapsamlı token — `createScopedToken<T>(name, scope)` {#scoped-token--createscopedtokentname-scope}

Token'ın içine varsayılan bir kapsam (scope) yerleştirir; ona karşı kaydedilen sağlayıcılar açıkça geçersiz kılınmadıkça bu kapsamı devralır.

## Sınıf → token yardımcısı {#class--token-helper}

```typescript
const token = tokenFromClass(UsersService);
// Equivalent to using UsersService directly as the token,
// but returns the canonical Token<UsersService> object.
```

Token'ı sınıftan yeniden türetmeden etrafta dolaştırmanız (loglar, hata mesajları) gerektiğinde kullanışlıdır.

## Token enjekte etme {#injecting-tokens}

Bir sınıf içinde, sınıf dışındaki token'lar için `@Inject(TOKEN)` kullanın:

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

Sınıf token'ları `@Inject` gerektirmez — Titan, TypeScript tarafından üretilen constructor metadata'sını kullanır. Sembol tabanlı token'lar ise TypeScript bunları üretemediği için her zaman `@Inject` gerektirir.

## Token tekilliği {#token-uniqueness}

Token'lar çalışma zamanında `symbol` kimliğiyle eşleştirilir ve `createToken` bu kimliği işlem genelinde, ada dayalı bir kayıt defteriyle destekler: (metadata içermeyen) iki `createToken('Logger')` çağrısı **aynı** token'ı döndürür. Metadata geçirmek önbelleği atlar ve yeni, önbelleğe alınmamış bir token üretir.

Netlik sağlamak adına, bağımsız olarak oluşturulan token'ları uzlaştırmak için ada göre çalışan kayıt defterine güvenmek yerine paylaşılan bir token'ı yine de ortak bir modülde bir kez tanımlayıp her yerde içe aktarın.

## Token adlandırma kuralları {#token-naming-conventions}

| Kural               | Örnek                                |
| ------------------- | ------------------------------------ |
| `SCREAMING_SNAKE`   | `LOGGER`, `API_KEY`, `DB_POOL`       |
| Açıklayıcı ad       | `'Logger'`, `'DatabasePool'`         |
| `_TOKEN` soneki     | `LOGGER_TOKEN` (ekosistem modülleri) |
| `_OPTIONS` soneki   | `LOGGER_OPTIONS`, `CACHE_OPTIONS`    |

Ekosistem modülleri (`titan-cache`, `titan-redis` vb.) dışa aktardıkları token'lar için tutarlı bir şekilde `_TOKEN` sonekini kullanır.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **Yalın dize veya sembol token'lar.** `ServiceIdentifier<T>` derleme ve çalışma zamanında ham `string` ve `symbol` token'ları kabul etse de yalın dizeler hayalet değer türü taşımaz ve sessiz yazım hatası çakışmalarına davetiye çıkarır. Tür güvenli tanımlama için `createToken<T>(name)` kullanmayı tercih edin.
- **Uygulama dosyasında tanımlanan token'lar.** `LOGGER` enjekte eden bir tüketici, yalnızca token'ı almak için uygulamayı içe aktarmak zorunda kalmamalıdır. Token'ları, uygulamanın da içe aktardığı ayrı bir dosyaya (veya bir `*.tokens.ts` varil dosyasına) yerleştirin.
- **Tüketim noktalarında token'ları yeniden oluşturmak.** `createToken` yalın adları global kayıt defteri üzerinden uzlaştırsa da her çağrı noktasında bir token'ı yeniden türetmek kırılgandır (bir yazım hatası veya herhangi bir metadata parametresi eşleşmeyi geçersiz kılar). Daima aynı token örneğini içe aktarın.
