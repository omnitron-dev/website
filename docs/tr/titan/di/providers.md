---
sidebar_position: 2
id: "tr/titan/di/providers"
slug: "/tr/docs/titan/di/providers"
title: "Sağlayıcılar"
description: "Nexus'un tanıdığı sağlayıcı türleri ve bunları oluşturan yardımcı fonksiyonlar."
locale: "tr"
canonicalId: "titan/di/providers"
canonicalSha256: "cd0f1b834e9ff4b2"
---

# Sağlayıcılar {#providers}

Bir sağlayıcı (provider), container'a bir token için değerin *nasıl* üretileceğini söyler.
Nexus; dört temel yapının yanı sıra asenkron / koşullu / çoklu (multi) varyantları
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

Varsayılan türdür. Container, önce sınıfın constructor bağımlılıklarını
çözümler, ardından sınıf üzerinde `new` çağrısı yapar.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
  inject:   [],                // explicit dependency list for this provider
  multi:    false,             // single token
});
```

Bir `ClassProvider` ayrıca `condition` (bir bağlam koşul fonksiyonu) ve
`fallback` (koşul başarısız olduğunda kullanılacak sağlayıcı) alanlarını da kabul eder.
`async` ve `timeout`/`retry` seçenekleri `ClassProvider`'a değil, `FactoryProvider`'a aittir.

Titan'da `@Module({ providers: [ConsoleLogger] })` ifadesi buna dönüşür.
Yalın sınıf biçimi bir kısayoldur:

```typescript
@Module({ providers: [ConsoleLogger] })   // same as { useClass: ConsoleLogger }
```

Ne zaman kullanılır: Değer sizin kontrolünüzde olan ve container'ın
örnekleyebileceği bir sınıf olduğunda.

## 2. ValueProvider — `useValue` {#2-valueprovider--usevalue}

Önceden oluşturulmuş bir değerdir. Container her seferinde aynı değeri döndürür.

```typescript
container.register(API_KEY, { useValue: 'sk_live_…' });
container.register(CONFIG,  { useValue: { tier: 'redis-lru', max: 10_000 } });
```

Ya da yardımcı fonksiyon aracılığıyla — yardımcı fonksiyonların token'ı
aldığını ve `register` içine yayılmaya (spread) hazır bir `[token, provider]`
demeti (tuple) döndürdüğünü unutmayın:

```typescript
const [token, provider] = createValueProvider(API_KEY, 'sk_live_…');
container.register(token, provider);
```

Ne zaman kullanılır: Değer bir veri, harici bir nesne veya bir sabit olduğunda.

## 3. FactoryProvider — `useFactory` {#3-factoryprovider--usefactory}

Değeri üretmek için (kapsam başına) bir kez çağrılan bir fonksiyondur.
Factory, kendi bağımlılıklarını `inject` aracılığıyla bildirebilir.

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

Factory bir Promise döndürebilir; bunu `async: true` ile bildirin veya çağıran
tarafta `resolveAsync` kullanın:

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

`resolveAsync` (veya `resolveManyAsync`) kullanılırken bir `FactoryProvider`
ayrıca `timeout` (ms) ve `retry` seçeneklerini de tanımlayabilir:

- Pozitif bir `timeout`, her factory denemesini sınırlar — buna `async: true`
  olmasa bile Promise döndüren düz fonksiyonlar da dahildir (kazara senkron
  `resolve()` çağrılarını önlemek için sarmalanmış asenkron factory'lerde
  `async: true` ayarlayın).
- Enjekte edilen bağımlılıklar, zaman aşımı sayacı başlamadan önce çözümlenir:
  1. deneme bu çözümlenen bağımlılıkları transient bağımlılıkları iki kez
  çözümlemeden yeniden kullanır; sonraki yeniden denemeler ise yeni transient
  bağımlılıklar çözümler. Başlatma (initialization) yalnızca factory başarılı
  olduktan sonra çalışır ve zaman aşımı sayaçları sonuçlanma (settlement)
  anında hemen temizlenir.
- Zaman aşımına uğramak, halihazırda çalışan bir factory gövdesini iptal **etmez** —
  `retry` seçeneğini yalnızca çakışması (overlap) güvenli olan factory'lerde etkinleştirin.
- `clearCache()`, eski asenkron çözümlemeleri izole eder; böylece devam eden
  (in-flight) factory'ler, kaynak serbest bırakma (disposal) takibini korurken
  temizlenmiş önbellekleri yeniden dolduramaz; `destroyInstances()` ve `dispose()`
  ise geç gelen devam eden oluşturma işlemlerini `ContainerDisposedError` ile
  reddeder ve sahipsiz kalan geç kaynakları serbest bırakır.

Ne zaman kullanılır: Değer asenkron kurulum, karmaşık oluşturma mantığı veya
çalışma zamanı kararı gerektirdiğinde.

## 4. TokenProvider — `useToken` {#4-tokenprovider--usetoken}

Bir token'ı başka bir token'a takma ad (alias) olarak bağlar. Takma ad
çözümlendiğinde, diğer token'ın çözümlendiği değer döndürülür.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
});

container.register(AUDIT_LOGGER, {
  useToken: LOGGER,           // same instance as LOGGER
});
```

Ne zaman kullanılır: İki token'ın aynı nesneye işaret etmesini istediğinizde —
hangi implementasyonun kullanılacağını belirleyen özellik bayrakları (feature flags),
soyutlama sarmalayıcıları veya iki arayüz arasında kademeli geçiş durumlarında.

## 5. MultiProvider — `multi: true` (veya `createMultiProvider`) {#5-multiprovider--multi-true-or-createmultiprovider}

Birden fazla sağlayıcı aynı çoklu token'a (multi-token) kaydedilir. Hepsini bir
dizi olarak çözümlemek için `resolveAll` (veya bir constructor içinde
`@omnitron-dev/titan/decorators` paketinden `@InjectAll`) kullanın
(`container.resolve(VALIDATORS)` yalnızca **ilk** kayıtlı sağlayıcıyı döndürür
ve hiçbiri kayıtlı değilse `DependencyNotFoundError` hatası fırlatır):

```typescript
import { createMultiToken } from '@omnitron-dev/titan/nexus';

const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator }, { multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator }, { multi: true });

const validators = container.resolveAll(VALIDATORS);  // IValidator[]
```

Kalıbın tamamı için [Çoklu enjeksiyon](./multi-injection.md) sayfasına bakın.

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

`condition` koşul fonksiyonu, çözümleme zamanında `ResolutionContext` üzerinde
çalışır; eğer `false` döndürürse `fallback` sağlayıcısı kullanılır. (`condition`
ve `fallback` her sağlayıcı yapısında birinci sınıf alanlardır — bkz. `types.ts`.)

## Sağlayıcı seçenekleri özeti {#provider-options-summary}

| Seçenek      | Varsayılan           | Etki                                                        |
| ------------ | -------------------- | ----------------------------------------------------------- |
| `scope`      | `Scope.Singleton`    | Yaşam süresi — bkz. [Kapsamlar](./scopes.md)                |
| `inject`     | `[]`                 | `useFactory` argümanları veya constructor parametreleri için token'lar |
| `multi`      | `false`              | Çoklu enjeksiyon — token başına birden fazla sağlayıcı      |
| `async`      | `false`              | Yalnızca `FactoryProvider` — sağlayıcı bir Promise üretir (senkron `resolve()` çağrısını engeller) |
| `timeout`    | —                    | Yalnızca `FactoryProvider` — `resolveAsync` altında ms cinsinden deneme başına zaman sınırı (`async` olmayan Promise factory'lerini de sınırlar) |
| `retry`      | —                    | Yalnızca `FactoryProvider` — `resolveAsync` altında çakışması güvenli asenkron factory'ler için yeniden deneme politikası |
| `condition`  | —                    | Bağlam koşul fonksiyonu; false olduğunda `fallback`'e geçer |
| `fallback`   | —                    | `condition` false döndürdüğünde kullanılan sağlayıcı        |

## Sağlayıcı doğrulama fonksiyonları {#provider-predicates}

İç gözlem (introspection) için yardımcı doğrulama fonksiyonları:

| Fonksiyon                      | Neyi kontrol eder                           |
| ------------------------------ | ------------------------------------------- |
| `isConstructor(value)`         | Değer bir sınıf constructor'ı mı?           |
| `isAsyncProvider(provider)`    | Sağlayıcı bir Promise mi üretiyor?          |
| `isMultiProvider(provider)`    | `multi: true` olarak mı kayıtlı?            |
| `hasScope(provider, scope)`    | `provider` belirtilen `Scope` değerini tanımlıyor mu (`provider.scope === scope`)? |

## Sağlayıcı türleri arasında seçim yapma {#choosing-between-provider-types}

| Elinizde şu varsa …                                          | Şunu kullanın                    |
| ------------------------------------------------------------ | -------------------------------- |
| Doğrudan `new` ile örnekleyebileceğiniz bir sınıf            | `useClass`                       |
| Önceden oluşturulmuş bir nesne, sabit değer (literal) veya sabit | `useValue`                       |
| Değeri üreten bir fonksiyon (senkron veya asenkron)          | `useFactory`                     |
| Başka bir token'ı yansıtması gereken bir token               | `useToken`                       |
| Tek bir tüketiciye yapılan birden fazla bağımsız katkı       | `multi: true`                    |
| Bağlama / yapılandırmaya dayalı koşul                        | `createConditionalProvider`      |

## Anti-pattern'ler {#anti-patterns}

- **Basit örnekleme için `useFactory` kullanmak.** Factory yalnızca
  `() => new MyClass()` ise `useClass` kullanın.
- **Değiştirilebilir (mutable) paylaşılan durum için `useValue` kullanmak.** Bir
  `useValue` sağlayıcısı her seferinde *aynı referansı* döndürür. Tüketiciler
  bu nesneyi değiştirirse durum küresel (global) hale gelir. Değiştirilebilir
  durumu bir sınıf içine sarmalayın.
- **Sık çağrılan yollarda (hot paths) asenkron sağlayıcılar kullanmak.** Asenkron
  çözümleme her çağrıda (kapsam başına) bir Promise bekler. Mümkünse `onStart`
  yaşam döngüsü kancalarında (lifecycle hooks) önceden (eager) asenkron kurulum
  yapmayı tercih edin.
