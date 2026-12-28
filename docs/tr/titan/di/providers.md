---
sidebar_position: 2
id: "tr/titan/di/providers"
slug: "/tr/docs/titan/di/providers"
title: "Sağlayıcılar"
description: "Nexus'un anladığı sağlayıcı türleri ve bunları oluşturan yardımcı fonksiyonlar."
locale: "tr"
canonicalId: "titan/di/providers"
canonicalSha256: "f5ed3b8f9485830b"
---

# Sağlayıcılar {#providers}

Sağlayıcı (provider), kapsayıcıya (container) bir belirteç (token) için değerin *nasıl* üretileceğini söyler.
Nexus, dört temel biçimin yanı sıra asenkron / koşullu / çoklu varyantları
ve bunları üreten yardımcı fonksiyonları sunar.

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

Varsayılan biçimdir. Kapsayıcı, önce yapıcı (constructor)
bağımlılıklarını çözümleyerek sınıf üzerinde `new` çağrısı yapar.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
  inject:   [],                // explicit dependency list for this provider
  multi:    false,             // single token
});
```

Bir `ClassProvider` ayrıca `condition` (bir bağlam doğrulama fonksiyonu) ve
`fallback` (koşul sağlanmadığında kullanılacak bir sağlayıcı) alanlarını da kabul eder. `async` ve
`timeout`/`retry` özellikleri `ClassProvider`'a değil, `FactoryProvider`'a aittir.

Titan'da `@Module({ providers: [ConsoleLogger] })` ifadesi buna
dönüşür. Yalın sınıf biçimi bir kısayoldur:

```typescript
@Module({ providers: [ConsoleLogger] })   // same as { useClass: ConsoleLogger }
```

Ne zaman kullanılır: değer sizin kontrolünüzdeki bir sınıfsa ve kapsayıcı
bunu örnekleyebiliyorsa.

## 2. ValueProvider — `useValue` {#2-valueprovider--usevalue}

Önceden oluşturulmuş bir değerdir. Kapsayıcı her seferinde aynı değeri döndürür.

```typescript
container.register(API_KEY, { useValue: 'sk_live_…' });
container.register(CONFIG,  { useValue: { tier: 'redis-lru', max: 10_000 } });
```

Veya yardımcı fonksiyon aracılığıyla — yardımcıların belirteci aldığını ve
`register` içine yayılmaya (spread) hazır bir `[token, provider]` demeti döndürdüğünü unutmayın:

```typescript
const [token, provider] = createValueProvider(API_KEY, 'sk_live_…');
container.register(token, provider);
```

Ne zaman kullanılır: değer bir veri, harici bir nesne veya bir sabitse.

## 3. FactoryProvider — `useFactory` {#3-factoryprovider--usefactory}

Değeri üretmek için (kapsam başına) bir kez çağrılan bir fonksiyondur. Fabrika,
kendi bağımlılıklarını `inject` üzerinden bildirebilir.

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

Fabrika bir Promise döndürebilir; `async: true` ile bildirin veya
çağıran tarafta `resolveAsync` kullanın:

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

Ne zaman kullanılır: değer asenkron kurulum, karmaşık oluşturma
mantığı veya çalışma zamanı kararı gerektiriyorsa.

## 4. TokenProvider — `useToken` {#4-tokenprovider--usetoken}

Bir belirteci başka bir belirtece takma ad olarak bağlar. Takma adı çözümlemek,
diğer belirtecin çözümlendiği değeri döndürür.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
});

container.register(AUDIT_LOGGER, {
  useToken: LOGGER,           // same instance as LOGGER
});
```

Ne zaman kullanılır: iki belirtecin aynı nesneye işaret etmesini istediğinizde —
hangi gerçeklemenin kullanılacağını belirleyen özellik bayrakları, soyutlama sarmalayıcıları,
iki arayüz arasında kademeli geçiş durumlarında.

## 5. MultiProvider — `multi: true` (veya `createMultiProvider`) {#5-multiprovider--multi-true-or-createmultiprovider}

Birden fazla sağlayıcı aynı çoklu belirtece (multi-token) kayıt olur. Bunların tümünü bir dizi olarak
çözümlemek için `resolveAll` (veya bir yapıcı içinde `@omnitron-dev/titan/decorators` paketinden `@InjectAll`)
kullanın (`container.resolve(VALIDATORS)` yalnızca **ilk** kayıtlı sağlayıcıyı döndürür ve
hiçbiri kayıtlı değilse `DependencyNotFoundError` hatası fırlatır):

```typescript
import { createMultiToken } from '@omnitron-dev/titan/nexus';

const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator }, { multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator }, { multi: true });

const validators = container.resolveAll(VALIDATORS);  // IValidator[]
```

Tam örüntü için [Çoklu enjeksiyon](./multi-injection.md) belgesine bakın.

## Koşullu sağlayıcılar — `createConditionalProvider` {#conditional-providers--createconditionalprovider}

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

`condition` doğrulama fonksiyonu, çözümleme zamanında `ResolutionContext`
üzerinde çalışır; `false` döndürürse `fallback` sağlayıcısı kullanılır.
(`condition` ve `fallback`, her sağlayıcı biçiminde birinci sınıf alanlardır —
`types.ts` dosyasına bakın.)

## Sağlayıcı seçenekleri özeti {#provider-options-summary}

| Seçenek      | Varsayılan           | Etki                                                        |
| ------------ | -------------------- | ----------------------------------------------------------- |
| `scope`      | `Scope.Singleton`    | Yaşam süresi — bkz. [Kapsamlar](./scopes.md)                |
| `inject`     | `[]`                 | `useFactory` argümanları veya yapıcı parametreleri için belirteçler |
| `multi`      | `false`              | Çoklu enjeksiyon — belirteç başına birden fazla sağlayıcı   |
| `async`      | `false`              | Yalnızca `FactoryProvider` — sağlayıcı bir Promise üretir   |
| `condition`  | —                    | Bağlam doğrulama fonksiyonu; `false` olduğunda `fallback` değerine geçer |
| `fallback`   | —                    | `condition` `false` döndürdüğünde kullanılan sağlayıcı      |

## Sağlayıcı doğrulayıcıları {#provider-predicates}

İç gözlem (introspection) için yardımcı doğrulama fonksiyonları:

| Fonksiyon                      | Neyi kontrol eder                           |
| ------------------------------ | ------------------------------------------- |
| `isConstructor(value)`         | Değer bir sınıf yapıcısı mı?                |
| `isAsyncProvider(provider)`    | Sağlayıcı bir Promise mi üretiyor?          |
| `isMultiProvider(provider)`    | `multi: true` olarak mı kayıtlı?            |
| `hasScope(provider, scope)`    | `provider` belirtilen `Scope` değerini (`provider.scope === scope`) bildiriyor mu? |

## Sağlayıcı türleri arasında seçim yapma {#choosing-between-provider-types}

| Elinizde … varsa                                                 | Kullanın                         |
| ---------------------------------------------------------------- | -------------------------------- |
| Doğrudan `new` ile örnekleyebileceğiniz bir sınıf                | `useClass`                       |
| Önceden oluşturulmuş bir nesne, değişmez değer (literal) veya sabit | `useValue`                       |
| Değeri üreten bir fonksiyon (senkron veya asenkron)              | `useFactory`                     |
| Başka bir belirteci yansıtması gereken bir belirteç              | `useToken`                       |
| Tek bir tüketiciye birden fazla bağımsız katkı                   | `multi: true`                    |
| Bağlama / yapılandırmaya dayalı koşul                            | `createConditionalProvider`      |

## Anti-örüntüler {#anti-patterns}

- **Önemsiz örneklemeler için `useFactory` kullanmak.** Fabrika yalnızca
  `() => new MyClass()` ise `useClass` kullanın.
- **Değiştirilebilir paylaşılan durum için `useValue` kullanmak.** Bir `useValue`
  sağlayıcısı her seferinde *aynı referansı* verir. Tüketiciler bunu değiştirirse
  durum küresel hale gelir. Değiştirilebilir durumu bir sınıf içine sarın.
- **Sıcak yollarda (hot paths) asenkron sağlayıcılar kullanmak.** Asenkron çözümleme her çağrıda
  (kapsam başına) bir Promise bekler. Yaşam döngüsü kancalarında (`onStart`)
  önceden asenkron kurulum yapmayı tercih edin.
