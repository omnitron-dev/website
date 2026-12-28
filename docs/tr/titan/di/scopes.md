---
sidebar_position: 3
id: "tr/titan/di/scopes"
slug: "/tr/docs/titan/di/scopes"
title: "Kapsamlar"
description: "Transient, Singleton, Scoped, Request — Nexus'un bir örneği ne zaman yeniden kullanacağına nasıl karar verdiği."
locale: "tr"
canonicalId: "titan/di/scopes"
canonicalSha256: "988d770355a2a23a"
---

# Kapsamlar {#scopes}

Kapsam (scope), kapsayıcının "yeni bir örneği ne zaman oluşturmalıyım?" sorusuna verdiği yanıttır.
Nexus dört kapsama sahiptir:

```typescript
import { Scope } from '@omnitron-dev/titan/nexus';

Scope.Transient   // 'transient'
Scope.Singleton   // 'singleton'  (default)
Scope.Scoped      // 'scoped'
Scope.Request     // 'request'
```

```mermaid
flowchart LR
  Resolve[container.resolve]
  Resolve --> CheckScope{Scope?}
  CheckScope -->|Singleton| GlobalCache[(Global instance cache)]
  CheckScope -->|Transient| New[Construct fresh]
  CheckScope -->|Scoped| ChildCache[(Child-container cache)]
  CheckScope -->|Request| ReqCache[(Per-request cache)]
  GlobalCache --> Return
  New --> Return
  ChildCache --> Return
  ReqCache --> Return
```

| Kapsam        | Yeni örnek oluşturma birimi                        | Kullanım alanı                                     |
| ------------- | -------------------------------------------------- | -------------------------------------------------- |
| `Singleton`   | Kapsayıcı (tüm uygulama için tek bir örnek)        | Durumsuz servisler, altyapı (logger, db havuzu)    |
| `Transient`   | `resolve()` çağrısı (her seferinde)                | Hafif değer nesneleri, builder'lar                 |
| `Scoped`      | Alt kapsayıcı kapsamı                              | Özellik bazlı durum, isteğe duyarlı factory'ler    |
| `Request`     | İstek kapsamı                                      | İstek bazlı veri — mevcut kullanıcı, istek kimliği |

Varsayılan kapsam `Singleton`'dır.

## Singleton {#singleton}

Kapsayıcının yaşam süresi boyunca tek bir örnek. Kapsayıcı, ilk
`resolve()` çağrısının sonucunu önbelleğe alır ve sonraki her çağrıda
aynı örneği döndürür.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,        // default; can omit
});
```

**Kullanım alanı**: durumsuz servisler, paylaşılan altyapıyı (havuz,
istemci, kayıt defteri) tutan servisler ve oluşturulması maliyetli
olan servisler.

**Kaçınılması gerekenler**: istek bazlı durum tutan servisler (mevcut
kullanıcı, işlem tutamacı). Bunun yerine `Request` kullanın.

## Transient {#transient}

Kapsayıcı belirteci (token) her çözümlediğinde yeni bir örnek oluşturulur.

```typescript
container.register(REQUEST_BUILDER, {
  useClass: RequestBuilder,
  scope:    Scope.Transient,
});

const a = container.resolve(REQUEST_BUILDER);
const b = container.resolve(REQUEST_BUILDER);
a === b;  // false
```

**Kullanım alanı**: örnek oluşturma maliyetinin düşük olduğu hafif değer
nesneleri (builder'lar, biçimlendiriciler, kısa ömürlü hesaplayıcılar).

**Kaçınılması gerekenler**: kaynak ayıran servisler (dosya tutamaçları,
soketler, büyük önbellekler). Açıkça serbest bırakılmadığı (dispose
edilmediği) sürece her örnek kaynak sızıntısına yol açar.

## Scoped {#scoped}

Her alt kapsayıcı kapsamı başına bir örnek. Bir özellik veya bir istek
işleyicisi (handler) için durumu izole etmek amacıyla kullanılır.

```typescript
container.register(FEATURE_STATE, {
  useClass: FeatureState,
  scope:    Scope.Scoped,
});
```

Günlük Titan kodlamasında `Scoped`, modül düzeyindeki kapsülleme ile
örtüşür; aynı izolasyonu genellikle sağlayıcıyı (provider) kapsamın
sahibi olan modülde tanımlayıp dışa aktarmayarak (export etmeyerek)
sağlayabilirsiniz.

## Request {#request}

Her istek kapsamı başına bir örnek. Kapsayıcı, istek başına (genellikle
Netron çağrısı başına) bir alt kapsam oluşturur; `Request` kapsamındaki
sağlayıcılar tam olarak bu kapsamın ömrü boyunca yaşar.

```typescript
container.register(REQUEST_CONTEXT, {
  useClass: RequestContext,
  scope:    Scope.Request,
});
```

**Kullanım alanı**:
- Mevcut kullanıcıyı tutmak (kimlik doğrulama ara yazılımı tarafından
  ayarlanır, iş mantığı tarafından okunur).
- Tek bir istek içindeki işleyiciler arasında izleme (trace) bağlamını
  taşımak.
- Veritabanı modüllerinde istek bazlı işlem (transaction) tutamaçları.

**Kaçınılması gerekenler**: paylaşılan altyapı. `Request` kapsamlı bir
veritabanı havuzu her istek için yeni bir bağlantı oluşturur — ki
havuzun amacı tam olarak bunu önlemektir.

## Kapsamları karıştırma — "daha dardan daha genişe" kuralı {#mixing-scopes--the-narrower-into-wider-rule}

Daha geniş kapsamlı bir sağlayıcı, daha dar kapsamlı bir sağlayıcıya
bağımlı **olmamalıdır** (örneğin, istek kapsamlı bir nesneyi enjekte
eden bir singleton):

```typescript
@Service({ name: 'users' })                 // Singleton (wider)
class UsersService {
  constructor(private ctx: RequestContext) {}   // Request (narrower) — avoid
}
```

Nedeni: bir singleton tüm uygulama boyunca yaşar. İstek kapsamlı bir
nesneyi yakalarsa, o nesne kendi kapsamından daha uzun süre hayatta
kalır ve sonraki istekler bayat (stale) veri görür.

> **Uygulama notu:** `ScopeMismatchError` sınıfı `@omnitron-dev/titan/nexus` üzerinden
> dışa aktarılsa da, kapsayıcı şu anda bir singleton istek kapsamlı bir sağlayıcıya
> bağımlı olduğunda bunu çalışma zamanında tespit **etmez** veya hata fırlatmaz.
> Bu sınırı kod incelemesi ve testlerle uygulayın.

Çözüm: daha dar kapsamı talep üzerine çözümleyen bir *factory* enjekte
edin veya `@Lazy` kullanın (bkz. [Belirteçler](./tokens.md)).

## Kapsama göre yaşam süresi {#lifetime-by-scope}

| Kapsam        | Oluşturulma zamanı            | Serbest bırakılma (dispose) zamanı                  |
| ------------- | ----------------------------- | --------------------------------------------------- |
| `Singleton`   | İlk çözümleme                 | `container.dispose()`                               |
| `Transient`   | Her çözümleme                 | Asla (çağıranın sorumluluğundadır)                  |
| `Scoped`      | Kapsamdaki ilk çözümleme      | Alt kapsamın serbest bırakılması                    |
| `Request`     | İstekteki ilk çözümleme       | İsteğin sonu                                        |

`Transient` örnekler kapsayıcı tarafından izlenmez. Kaynak
tutuyorlarsa, çağıran tarafından serbest bırakılmalıdırlar.

## Anti-pattern'ler {#anti-patterns}

- **İstek bazlı durum için `Singleton`.** Yapılması kolay bir hatadır;
  genellikle durumu `Request` kapsamlı bir bağlam enjekte eden bir
  servise sararak düzeltilir.
- **Kaynak tutan servisler için `Transient`.** Her örnek sızıntıya yol
  açar. `Singleton` veya açık havuzlama (pooling) kullanın.
- **Durumsuz hesaplayıcılar için `Request`.** İsraftır — hiçbir getirisi
  olmadan her istek başına yeni bir örnek oluşturulur.
