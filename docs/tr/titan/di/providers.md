---
sidebar_position: 2
id: "tr/titan/di/providers"
slug: "/tr/docs/titan/di/providers"
title: "Sağlayıcılar"
description: "Nexus'un anladığı sağlayıcı türleri ve bunları oluşturan yardımcı fonksiyonlar."
locale: "tr"
canonicalId: "titan/di/providers"
canonicalSha256: "278e75e9c7cb7760"
---

# Sağlayıcılar {#providers}

Bir sağlayıcı (provider), container'a bir token için *nasıl* değer üreteceğini söyler.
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

Varsayılan türdür. Container, sınıf üzerinde `new` çağrısı yapar ve önce
kurucu (constructor) bağımlılıklarını çözer.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
  inject:   [],                // explicit dependency list for this provider
  multi:    false,             // single token
});
```

Bir `ClassProvider` ayrıca `condition` (bir bağlam yüklemi / predicate) ve
`fallback` (koşul başarısız olduğunda kullanılacak sağlayıcı) alanlarını da kabul eder. `async` ve
`timeout`/`retry` seçenekleri `ClassProvider`'a değil, `FactoryProvider`'a aittir.

Titan'da `@Module({ providers: [ConsoleLogger] })` ifadesi bu forma
dönüşür. Yalın sınıf biçimi bir kısayoldur:

```typescript
@Module({ providers: [ConsoleLogger] })   // same as { useClass: ConsoleLogger }
```

Ne zaman kullanılır: Değer sizin kontrolünüzdeki bir sınıf olduğunda ve container
onu oluşturabildiğinde.

## 2. ValueProvider — `useValue` {#2-valueprovider--usevalue}

Önceden oluşturulmuş bir değerdir. Container her seferinde aynı değeri döndürür.

```typescript
container.register(API_KEY, { useValue: 'sk_live_…' });
container.register(CONFIG,  { useValue: { tier: 'redis-lru', max: 10_000 } });
```

Ya da yardımcı fonksiyon aracılığıyla — yardımcıların token'ı alıp `register` içine
yayılmaya (spread) hazır bir `[token, provider]` demeti (tuple) döndürdüğüne dikkat edin:

```typescript
const [token, provider] = createValueProvider(API_KEY, 'sk_live_…');
container.register(token, provider);
```

Ne zaman kullanılır: Değer bir veri, harici bir nesne veya bir sabit olduğunda.

## 3. FactoryProvider — `useFactory` {#3-factoryprovider--usefactory}

Değeri üretmek için (kapsam başına) bir kez çağrılan bir fonksiyondur. Fabrika
fonksiyonu kendi bağımlılıklarını `inject` ile bildirebilir.

```typescript
container.register(DB_POOL, {
  useFactory: (config: ConfigService) => {
    return createPool({
      url: config.get('database.url'),
      max: config.get('database.pool.max'),
    });
  },
  inject: [CONFIG_SERVICE_TOKEN],
  scope:  Scope.Singleton,
});
```

Fabrika bir Promise döndürebilir; `async: true` ile bildirin veya çağıran tarafta
`resolveAsync` kullanın:

```typescript
container.register(REDIS_CLIENT, {
  useFactory: async (config: ConfigService) => {
    const client = createRedisClient({ url: config.get('redis.url') });
    await client.connect();
    return client;
  },
  inject: [CONFIG_SERVICE_TOKEN],
  async:  true,
  scope:  Scope.Singleton,
});

const redis = await container.resolveAsync(REDIS_CLIENT);
```

`resolveAsync` (veya `resolveManyAsync`) kullanılırken bir `FactoryProvider` ayrıca
`timeout` (ms) ve `retry` seçeneklerini de bildirebilir:

- Pozitif bir `timeout`, her fabrika denemesini sınırlar — `async: true` olmasa
  bile Promise döndüren düz fonksiyonlar dahil (yanlışlıkla senkron `resolve()`
  çağrılmasını önlemek için sarmalanmış asenkron fabrikalarda `async: true` ayarlayın).
- Enjekte edilen bağımlılıklar süre sınırı zamanlayıcısı başlamadan önce çözülür: 1. deneme,
  geçici (transient) bağımlılıkları iki kez çözmeden bu çözülmüş bağımlılıkları yeniden kullanır;
  sonraki yeniden denemeler (retries) ise taze transient bağımlılıklar çözer. Başlatma
  yalnızca fabrika başarılı olduktan sonra çalışır ve süre sınırı zamanlayıcıları
  sonuçlanma (settlement) anında hemen temizlenir.
- Zaman aşımına uğramak, halihazırda çalışmakta olan bir fabrika gövdesini iptal **etmez** —
  `retry` seçeneğini yalnızca çakışmaya (overlap) karşı güvenli fabrikalarda etkinleştirin.
- `clearCache()`, imha (disposal) takibini korurken devam eden (in-flight) fabrikaların
  temizlenmiş önbellekleri yeniden dolduramaması için eski asenkron çözümlemeleri engeller;
  `destroyInstances()` ve `dispose()` ise geç kalan devam eden oluşturmaları
  `ContainerDisposedError` ile reddeder ve geç kalan sahipsiz kaynakları imha eder.

Ne zaman kullanılır: Değer asenkron kurulum, karmaşık oluşturma
mantığı veya çalışma zamanı kararı gerektirdiğinde.

## 4. TokenProvider — `useToken` {#4-tokenprovider--usetoken}

Bir token'ı diğerine takma ad (alias) olarak bağlar. Takma adı çözmek,
diğer token'ın çözdüğü değeri döndürür.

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
soyutlama sarmalayıcıları veya iki arayüz arasında kademeli geçiş gibi durumlarda.

## 5. MultiProvider — `multi: true` (veya `createMultiProvider`) {#5-multiprovider--multi-true-or-createmultiprovider}

Birden fazla sağlayıcı aynı çoklu token'a (multi-token) kaydedilir. Hepsini bir dizi olarak
çözmek için `resolveAll` (veya bir kurucu içinde `@omnitron-dev/titan/decorators` paketinden
`@InjectAll`) kullanın (`container.resolve(VALIDATORS)` yalnızca **ilk** kayıtlı
sağlayıcıyı döndürür ve hiç kayıt yoksa `DependencyNotFoundError` fırlatır):

```typescript
import { createMultiToken } from '@omnitron-dev/titan/nexus';

const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator }, { multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator }, { multi: true });

const validators = container.resolveAll(VALIDATORS);  // IValidator[]
```

Tam örüntü için [Çoklu enjeksiyon](./multi-injection.md) bölümüne bakın.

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

`condition` yüklemi (predicate), çözümleme zamanında `ResolutionContext` üzerinde
çalışır; `false` döndürürse `fallback` sağlayıcısı kullanılır. (`condition` ve
`fallback`, her sağlayıcı biçiminde birinci sınıf alanlardır — `types.ts` dosyasına bakın.)

## Sağlayıcı seçenekleri özeti {#provider-options-summary}

| Seçenek      | Varsayılan           | Etki                                                        |
| ------------ | -------------------- | ----------------------------------------------------------- |
| `scope`      | `Scope.Singleton`    | Yaşam döngüsü — bkz. [Kapsamlar](./scopes.md)               |
| `inject`     | `[]`                 | `useFactory` argümanları veya kurucu parametreleri için token'lar |
| `multi`      | `false`              | Çoklu enjeksiyon — token başına birden fazla sağlayıcı      |
| `async`      | `false`              | Yalnızca `FactoryProvider` — sağlayıcı bir Promise üretir (senkron `resolve()` çağrısını engeller) |
| `timeout`    | —                    | Yalnızca `FactoryProvider` — `resolveAsync` altında deneme başına ms cinsinden süre sınırı (`async` olmayan Promise fabrikalarını da sınırlar) |
| `retry`      | —                    | Yalnızca `FactoryProvider` — `resolveAsync` altında çakışmaya karşı güvenli asenkron fabrikalar için yeniden deneme politikası |
| `condition`  | —                    | Bağlam yüklemi; `false` olduğunda `fallback`'e döner        |
| `fallback`   | —                    | `condition` `false` döndürdüğünde kullanılan sağlayıcı      |

## Sağlayıcı yüklemleri {#provider-predicates}

İç gözlem (introspection) için yardımcı yüklem (predicate) fonksiyonları:

| Fonksiyon                      | Neyi kontrol eder                           |
| ------------------------------ | ------------------------------------------- |
| `isConstructor(value)`         | Değer bir sınıf kurucusu (constructor) mu?  |
| `isAsyncProvider(provider)`    | Sağlayıcı bir Promise mi üretiyor?          |
| `isMultiProvider(provider)`    | `multi: true` olarak mı kaydedilmiş?        |
| `hasScope(provider, scope)`    | `provider`, belirtilen `Scope` değerini bildiriyor mu (`provider.scope === scope`)? |

## Sağlayıcı türleri arasında seçim yapma {#choosing-between-provider-types}

| Şuna sahipseniz …                                            | Şunu kullanın                    |
| ------------------------------------------------------------ | -------------------------------- |
| Doğrudan `new` ile oluşturabileceğiniz bir sınıf             | `useClass`                       |
| Önceden oluşturulmuş bir nesne, hazır değer (literal) veya sabit | `useValue`                       |
| Değeri üreten bir fonksiyon (senkron veya asenkron)          | `useFactory`                     |
| Başka bir token'ı yansıtması gereken bir token               | `useToken`                       |
| Tek bir tüketiciye birden fazla bağımsız katkı               | `multi: true`                    |
| Bağlama / yapılandırmaya dayalı koşullu seçim                | `createConditionalProvider`      |

## Kaçınılması gereken örüntüler {#anti-patterns}

- **Basit oluşturma için `useFactory` kullanmak.** Fabrika yalnızca
  `() => new MyClass()` ise `useClass` kullanın.
- **Değiştirilebilir (mutable) paylaşılan durum için `useValue` kullanmak.** Bir `useValue` sağlayıcısı
  her seferinde *aynı referansı* verir. Tüketiciler onu değiştirirse
  durum küresel (global) hale gelir. Değiştirilebilir durumu bir sınıf içinde sarmalayın.
- **Sıcak yollarda (hot paths) asenkron sağlayıcılar kullanmak.** Asenkron çözümleme her
  çağrıda (kapsam başına) bir Promise bekler. Tercihen `onStart` yaşam döngüsü
  kancalarında hevesli (eager) asenkron kurulum yapın.

## İmha ve önbellek temizleme {#disposal-and-cache-clearing}

`container.clearCache()`, üst `scopedInstances` yapısını değiştirmeden hem container'ın
önbelleğe alınmış örneklerini (instances) hem de devam eden mevcut `resolutionState.resolved`
girdilerini temizler. Eşzamanlı `container.dispose()` çağrıları aktif imha grafiğini
`AsyncLocalStorage` üzerinden izler: bağımsız çağrıcılar `LifecycleEvent.ContainerDisposed`
tetiklenmeden önce tam temizliğin (teardown) bitmesini bekler (`LifecycleManager.hasListeners(event)`
ile kontrol edilebilir), döngüsel iç içe `dispose()` çağrıları ise kilitlenmek (deadlock)
yerine hemen döner.
