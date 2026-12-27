---
sidebar_position: 2
id: "tr/titan/di/providers"
slug: "/tr/docs/titan/di/providers"
title: "Sağlayıcılar"
description: "Nexus'un anladığı sağlayıcı türleri ve bunları oluşturan yardımcı fonksiyonlar."
locale: "tr"
canonicalId: "titan/di/providers"
canonicalSha256: "7f1a3f6a4d0efb5d"
---

# Sağlayıcılar {#providers}

Bir sağlayıcı (provider), container'a bir token için değerin *nasıl* üretileceğini söyler.
Nexus dört temel yapı ile birlikte asenkron / koşullu / çoklu (multi)
varyantlar — ve bunları üreten yardımcı fonksiyonlar sunar.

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

Varsayılan türdür. Container, önce constructor bağımlılıklarını çözümleyerek
sınıf üzerinde `new` çağrısı yapar.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
  inject:   [],                // explicit dependency list for this provider
  multi:    false,             // single token
});
```

Bir `ClassProvider` ayrıca `condition` (bir bağlam yüklemi) ve `fallback`
(koşul başarısız olduğunda kullanılacak sağlayıcı) alanlarını da kabul eder. `async` ve
`timeout`/`retry` seçenekleri `ClassProvider`'a değil, `FactoryProvider`'a aittir.

Titan'da `@Module({ providers: [ConsoleLogger] })` ifadesi buna
dönüşür. Yalın sınıf biçimi bir kısayoldur:

```typescript
@Module({ providers: [ConsoleLogger] })   // same as { useClass: ConsoleLogger }
```

Ne zaman kullanılır: Değer sizin kontrolünüzde olan bir sınıfsa ve container
bunu oluşturabiliyorsa.

## 2. ValueProvider — `useValue` {#2-valueprovider--usevalue}

Önceden oluşturulmuş bir değerdir. Container her seferinde aynı değeri döndürür.

```typescript
container.register(API_KEY, { useValue: 'sk_live_…' });
container.register(CONFIG,  { useValue: { tier: 'redis-lru', max: 10_000 } });
```

Ya da yardımcı fonksiyon aracılığıyla — yardımcıların token'ı alıp `register`
içine spread edilmeye hazır bir `[token, provider]` demeti (tuple) döndürdüğüne dikkat edin:

```typescript
const [token, provider] = createValueProvider(API_KEY, 'sk_live_…');
container.register(token, provider);
```

Ne zaman kullanılır: Değer bir veri, harici bir nesne veya bir sabit ise.

## 3. FactoryProvider — `useFactory` {#3-factoryprovider--usefactory}

Değeri üretmek için (kapsam başına) bir kez çağrılan bir fonksiyondur. Factory,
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

Ne zaman kullanılır: Değer asenkron kurulum, karmaşık oluşturma
mantığı veya çalışma zamanı kararı gerektiriyorsa.

## 4. TokenProvider — `useToken` {#4-tokenprovider--usetoken}

Bir token'ı başka bir token'a takma ad (alias) olarak bağlar. Takma ad çözümlendiğinde,
diğer token'ın çözümlendiği değer döndürülür.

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
hangi implementasyonun kullanılacağını belirleyen feature flag'ler, soyutlama sarmalayıcıları (wrapper),
iki arayüz arasında kademeli geçiş gibi durumlarda.

## 5. MultiProvider — `multi: true` (veya `createMultiProvider`) {#5-multiprovider--multi-true-or-createmultiprovider}

Birden fazla sağlayıcı aynı multi-token'a kaydolur. Çözümleme işlemi
bir dizi (array) döndürür.

```typescript
import { createMultiToken } from '@omnitron-dev/titan/nexus';

const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator, multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator, multi: true });

const validators = container.resolve(VALIDATORS);  // IValidator[]
```

Tam örüntü için [Çoklu enjeksiyon](./multi-injection.md) sayfasına bakın.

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

`condition` yüklemi çözümleme zamanında `ResolutionContext`'e karşı çalışır;
false döndürürse `fallback` sağlayıcısı kullanılır. (`condition` ve `fallback`
her sağlayıcı yapısında birinci sınıf alanlardır — bkz. `types.ts`.)

## Sağlayıcı seçenekleri özeti {#provider-options-summary}

| Seçenek      | Varsayılan           | Etki                                                        |
| ------------ | -------------------- | ----------------------------------------------------------- |
| `scope`      | `Scope.Singleton`    | Yaşam süresi — bkz. [Kapsamlar](./scopes.md)                |
| `inject`     | `[]`                 | `useFactory` argümanları veya constructor parametreleri için token'lar |
| `multi`      | `false`              | Çoklu enjeksiyon — token başına birden fazla sağlayıcı      |
| `async`      | `false`              | Yalnızca `FactoryProvider` — sağlayıcı bir Promise üretir   |
| `condition`  | —                    | Bağlam yüklemi; false olduğunda `fallback` değerine döner   |
| `fallback`   | —                    | `condition` false döndürdüğünde kullanılan sağlayıcı        |

## Sağlayıcı doğrulama fonksiyonları {#provider-predicates}

İç gözlem (introspection) için yardımcı doğrulama fonksiyonları:

| Fonksiyon                      | Neyi kontrol eder                           |
| ------------------------------ | ------------------------------------------- |
| `isConstructor(value)`         | Değer bir sınıf constructor'ı mı?           |
| `isAsyncProvider(provider)`    | Sağlayıcı bir Promise üretiyor mu?          |
| `isMultiProvider(provider)`    | `multi: true` olarak mı kayıtlı?            |
| `hasScope(provider)`           | Sağlayıcının açık bir kapsamı var mı?       |

## Sağlayıcı türleri arasında seçim yapma {#choosing-between-provider-types}

| Elinizde şu varsa …                                          | Şunu kullanın                    |
| ------------------------------------------------------------ | -------------------------------- |
| Doğrudan `new` ile örneklendirebileceğiniz bir sınıf         | `useClass`                       |
| Önceden oluşturulmuş bir nesne, değişmez değer (literal) veya sabit | `useValue`                 |
| Değeri üreten bir fonksiyon (senkron veya asenkron)          | `useFactory`                     |
| Başka bir token'ı yansıtması gereken bir token               | `useToken`                       |
| Tek bir tüketiciye birden fazla bağımsız katkı              | `multi: true`                    |
| Bağlama / yapılandırmaya dayalı koşullu seçim                | `createConditionalProvider`      |

## Anti-kalıplar {#anti-patterns}

- **Basit oluşturma işlemleri için `useFactory`.** Factory yalnızca
  `() => new MyClass()` şeklindeyse `useClass` kullanın.
- **Değiştirilebilir paylaşılan durum için `useValue`.** Bir `useValue` sağlayıcısı
  her seferinde *aynı referansı* verir. Tüketiciler bunu değiştirirse
  durum global hale gelir. Değiştirilebilir durumu bir sınıf içine sarın.
- **Sıcak yollarda (hot paths) asenkron sağlayıcılar.** Asenkron çözümleme her
  çağrıda (kapsam başına) bir Promise bekler. Erken asenkron kurulumu
  `onStart` yaşam döngüsü kancalarında (lifecycle hooks) yapmayı tercih edin.
