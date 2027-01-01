---
sidebar_position: 2
id: "tr/titan/di/providers"
slug: "/tr/docs/titan/di/providers"
title: "Sağlayıcılar"
description: "Nexus'un anladığı sağlayıcı türleri ve bunları oluşturan yardımcı fonksiyonlar."
locale: "tr"
canonicalId: "titan/di/providers"
canonicalSha256: "8ef7881ccbbc1411"
---

# Sağlayıcılar {#providers}

Bir sağlayıcı (provider), kapsayıcıya bir token için değerin *nasıl* üretileceğini bildirir.
Nexus dört temel biçimin yanı sıra asenkron / koşullu / çoklu (multi)
varyantları ve bunları üreten yardımcı fonksiyonları sunar.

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

Varsayılan türdür. Kapsayıcı, önce sınıfın constructor bağımlılıklarını çözümleyerek
sınıf üzerinde `new` çağrısı yapar.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
  inject:   [],                // explicit dependency list for this provider
  multi:    false,             // single token
});
```

Bir `ClassProvider` ayrıca `condition` (bir bağlam koşul fonksiyonu) ve
`fallback` (koşul başarısız olduğunda kullanılacak bir sağlayıcı) alanlarını da kabul eder. `async` ve
`timeout`/`retry` özellikleri `ClassProvider` değil, `FactoryProvider` için geçerlidir.

Titan'da `@Module({ providers: [ConsoleLogger] })` ifadesi buna dönüşür.
Yalın sınıf biçimi bir kısayoldur:

```typescript
@Module({ providers: [ConsoleLogger] })   // same as { useClass: ConsoleLogger }
```

Kullanım durumu: Değer kontrolünüzdeki bir sınıf olduğunda ve kapsayıcı tarafından
oluşturulabildiğinde.

## 2. ValueProvider — `useValue` {#2-valueprovider--usevalue}

Önceden oluşturulmuş bir değerdir. Kapsayıcı her seferinde aynı değeri döndürür.

```typescript
container.register(API_KEY, { useValue: 'sk_live_…' });
container.register(CONFIG,  { useValue: { tier: 'redis-lru', max: 10_000 } });
```

Ya da yardımcı fonksiyon aracılığıyla — yardımcıların token'ı alıp `register` içine yayılmaya (spread)
hazır bir `[token, provider]` ikilisi (tuple) döndürdüğüne dikkat edin:

```typescript
const [token, provider] = createValueProvider(API_KEY, 'sk_live_…');
container.register(token, provider);
```

Kullanım durumu: Değer bir veri, harici bir nesne veya sabit olduğunda.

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

Fabrika bir Promise döndürebilir; bunu `async: true` ile bildirin veya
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

`resolveAsync` (veya `resolveManyAsync`) kullanılırken, bir `FactoryProvider` ayrıca
`timeout` (ms) ve `retry` alanlarını da bildirebilir:

- Pozitif bir `timeout`, her fabrika denemesini sınırlar — buna `async: true` olmadan
  bile Promise döndüren düz fonksiyonlar dahildir (yanlışlıkla senkron `resolve()`
  çağrılmasını önlemek için sarmalanmış asenkron fabrikalarda `async: true` ayarlayın).
- Enjekte edilen bağımlılıklar süre sınırı zamanlayıcısı başlamadan önce çözümlenir: 1. deneme,
  geçici (transient) bağımlılıkları iki kez çözümlemeden bu çözümlenmiş bağımlılıkları yeniden
  kullanır; sonraki yeniden denemeler ise yeni geçici bağımlılıklar çözümler. Başlatma
  yalnızca fabrika başarılı olduktan sonra çalışır ve süre sınırı zamanlayıcıları
  tamamlanma (settlement) anında hemen temizlenir.
- Zaman aşımına uğramak, halihazırda çalışmakta olan bir fabrika gövdesini **iptal etmez** —
  `retry` seçeneğini yalnızca üst üste çalışması (overlap) güvenli olan fabrikalarda etkinleştirin.
- `clearCache()`, elden çıkarma (disposal) takibini korurken beklemedeki (in-flight)
  fabrikaların temizlenmiş önbellekleri yeniden doldurmasını önlemek için bayat asenkron
  çözümlemeleri sınırlar; `destroyInstances()` ve `dispose()` ise gecikmiş beklemedeki
  oluşturma işlemlerini `ContainerDisposedError` ile reddeder ve gecikmiş sahipsiz
  kaynakları elden çıkarır.

Kullanım durumu: Değer asenkron kurulum, karmaşık oluşturma
mantığı veya çalışma zamanı kararı gerektirdiğinde.

## 4. TokenProvider — `useToken` {#4-tokenprovider--usetoken}

Bir token'ı başka bir token'a takma ad (alias) olarak bağlar. Takma ad çözümlendiğinde,
diğer token'ın çözümlendiği değeri döndürür.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
});

container.register(AUDIT_LOGGER, {
  useToken: LOGGER,           // same instance as LOGGER
});
```

Kullanım durumu: İki token'ın aynı nesneyi işaret etmesini istediğinizde —
hangi implementasyonun kullanılacağını belirleyen özellik bayrakları (feature flags),
soyutlama sarmalayıcıları, iki arayüz arasında kademeli geçiş.

## 5. MultiProvider — `multi: true` (veya `createMultiProvider`) {#5-multiprovider--multi-true-or-createmultiprovider}

Aynı çoklu token'a (multi-token) birden fazla sağlayıcı kaydedilir. Hepsini bir dizi olarak
çözümlemek için `resolveAll` (veya bir constructor içinde `@omnitron-dev/titan/decorators`
paketinden `@InjectAll`) kullanın (`container.resolve(VALIDATORS)` yalnızca **ilk** kayıtlı
sağlayıcıyı döndürür ve hiç kayıt yoksa `DependencyNotFoundError` fırlatır):

```typescript
import { createMultiToken } from '@omnitron-dev/titan/nexus';

const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator }, { multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator }, { multi: true });

const validators = container.resolveAll(VALIDATORS);  // IValidator[]
```

Tam desen için [Çoklu enjeksiyon](./multi-injection.md) belgesine bakın.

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
çalışır; false döndürürse `fallback` sağlayıcısı kullanılır. (`condition` ve
`fallback`, her sağlayıcı biçiminde birinci sınıf alanlardır — bkz. `types.ts`.)

## Sağlayıcı seçenekleri özeti {#provider-options-summary}

| Seçenek      | Varsayılan           | Etki                                                        |
| ------------ | -------------------- | ----------------------------------------------------------- |
| `scope`      | `Scope.Singleton`    | Yaşam süresi — bkz. [Kapsamlar](./scopes.md)                |
| `inject`     | `[]`                 | `useFactory` argümanları veya constructor parametreleri için token'lar |
| `multi`      | `false`              | Çoklu enjeksiyon — token başına birden fazla sağlayıcı      |
| `async`      | `false`              | Yalnızca `FactoryProvider` — sağlayıcı bir Promise üretir (senkron `resolve()` çağrısını engeller) |
| `timeout`    | —                    | Yalnızca `FactoryProvider` — `resolveAsync` altında ms cinsinden deneme başına süre sınırı (`async` olmayan Promise fabrikalarını da sınırlar) |
| `retry`      | —                    | Yalnızca `FactoryProvider` — `resolveAsync` altında üst üste çalışmaya güvenli asenkron fabrikalar için yeniden deneme politikası |
| `condition`  | —                    | Bağlam koşul fonksiyonu; false olduğunda `fallback` sağlayıcısına geçer |
| `fallback`   | —                    | `condition` false döndürdüğünde kullanılan sağlayıcı        |

## Sağlayıcı yüklemleri {#provider-predicates}

İç gözlem (introspection) için yardımcı koşul fonksiyonları:

| Fonksiyon                      | Neyi kontrol eder                           |
| ------------------------------ | ------------------------------------------- |
| `isConstructor(value)`         | Değer bir sınıf constructor'ı mı?           |
| `isAsyncProvider(provider)`    | Sağlayıcı bir Promise üretiyor mu?          |
| `isMultiProvider(provider)`    | `multi: true` olarak mı kaydedilmiş?        |
| `hasScope(provider, scope)`    | `provider`, belirtilen `Scope` değerini bildiriyor mu (`provider.scope === scope`)? |

## Sağlayıcı türleri arasında seçim yapma {#choosing-between-provider-types}

| Elinizde şu varsa …                                          | Bunu kullanın                    |
| ------------------------------------------------------------ | -------------------------------- |
| Doğrudan `new` ile oluşturabileceğiniz bir sınıf             | `useClass`                       |
| Önceden oluşturulmuş bir nesne, sabit değer veya değişmez    | `useValue`                       |
| Değeri üreten bir fonksiyon (senkron veya asenkron)          | `useFactory`                     |
| Başka bir token'ı yansıtması gereken bir token               | `useToken`                       |
| Tek bir tüketiciye yapılan birden fazla bağımsız katkı       | `multi: true`                    |
| Bağlama / yapılandırmaya dayalı koşullu seçim                | `createConditionalProvider`      |

## Kaçınılması gereken desenler {#anti-patterns}

- **Önemsiz oluşturma işlemleri için `useFactory`.** Fabrika yalnızca
  `() => new MyClass()` ise `useClass` kullanın.
- **Değiştirilebilir paylaşılan durum (mutable shared state) için `useValue`.** Bir `useValue`
  sağlayıcısı her seferinde *aynı referansı* verir. Tüketiciler bunu
  değiştirirse durum küresel hale gelir. Değiştirilebilir durumu bir sınıf içinde sarmalayın.
- **Sıcak yollarda (hot paths) asenkron sağlayıcılar.** Asenkron çözümleme her
  çağrıda (kapsam başına) bir Promise bekler. Erken asenkron kurulumları
  `onStart` yaşam döngüsü kancalarında yapmayı tercih edin.

## Elden çıkarma ve önbellek temizleme {#disposal-and-cache-clearing}

`container.clearCache()`, üst `scopedInstances` alanını değiştirmeden hem kapsayıcının
önbelleğe alınmış örneklerini hem de mevcut beklemedeki `resolutionState.resolved`
girdilerini temizler. Eşzamanlı `container.dispose()` çağrıları aktif elden çıkarma
grafiğini `AsyncLocalStorage` üzerinden izler: bağımsız çağırıcılar `LifecycleEvent.ContainerDisposed`
olayı tetiklenmeden önce tam temizliğin tamamlanmasını bekler (`LifecycleManager.hasListeners(event)`
ile kontrol edilebilir), döngüsel iç içe `dispose()` çağrıları ise kilitlenmek (deadlock)
yerine hemen geri döner.
