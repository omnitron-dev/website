---
sidebar_position: 3
id: "tr/titan/di/scopes"
slug: "/tr/docs/titan/di/scopes"
title: "Kapsamlar"
description: "Transient, Singleton, Scoped, Request — Nexus'un bir örneği ne zaman yeniden kullanacağına nasıl karar verdiği."
locale: "tr"
canonicalId: "titan/di/scopes"
canonicalSha256: "605aed8b6f093a03"
---

# Kapsamlar {#scopes}

Kapsam (scope), konteynerin "ne zaman yeni bir örnek (instance) oluşturmalıyım?" sorusuna verdiği yanıttır.
Nexus'ta dört kapsam bulunur:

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

| Kapsam        | Yeni örnek oluşturma sıklığı                       | Kullanım amacı                                         |
| ------------- | -------------------------------------------------- | ------------------------------------------------------ |
| `Singleton`   | Konteyner başına (tüm uygulama için bir tane)      | Durumsuz (stateless) servisler, altyapı (logger, db havuzu) |
| `Transient`   | `resolve()` çağrısı başına (her seferinde)         | Hafif değer nesneleri, oluşturucular (builders)        |
| `Scoped`      | Alt konteyner kapsamı başına                       | Özellik başına durum, istek farkında fabrikalar        |
| `Request`     | İstek kapsamı başına                               | İstek başına veriler — geçerli kullanıcı, istek kimliği |

Varsayılan kapsam `Singleton`'dır. Kapsam önceliği sırası: açık sağlayıcı `scope` değeri >
sınıf dekoratörü üstverisi > kayıt seçenekleri şeklindedir (`useValue` her zaman kendisine
verilen değeri döndürür). Eşzamanlı asenkron çözümlemeler, devam eden promise'leri
`(scopeId, registration)` ikilisine göre ayırır; böylece farklı kapsamlar bekleyen promise'leri asla paylaşmaz.

## Singleton {#singleton}

Konteynerin yaşam süresi boyunca tek bir örnek oluşturulur. Konteyner ilk `resolve()`
çağrısının sonucunu önbelleğe alır ve sonraki her çağrıda aynı sonucu döndürür.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,        // default; can omit
});
```

**Kullanım alanları**: durumsuz (stateless) servisler, paylaşılan altyapıyı
tutan servisler (havuz, istemci, kayıt defteri), oluşturulması maliyetli servisler.

**Kaçınılması gereken durumlar**: istek başına durum tutan servisler (geçerli kullanıcı,
işlem tanıtıcısı). Bunun yerine `Request` kullanın.

## Transient {#transient}

Konteyner belirteci (token) her çözümlediğinde yeni bir örnek oluşturulur.

```typescript
container.register(REQUEST_BUILDER, {
  useClass: RequestBuilder,
  scope:    Scope.Transient,
});

const a = container.resolve(REQUEST_BUILDER);
const b = container.resolve(REQUEST_BUILDER);
a === b;  // false
```

**Kullanım alanları**: örnek oluşturmanın ucuz olduğu hafif değer nesneleri
(oluşturucular, biçimlendiriciler, kısa ömürlü hesaplayıcılar).

**Kaçınılması gereken durumlar**: kaynak ayıran servisler (dosya tanıtıcıları,
soketler, büyük önbellekler). Açıkça elden çıkarılmadıkları (dispose) sürece her örnek bellek sızıntısına yol açar.

## Scoped {#scoped}

Alt konteyner kapsamı başına bir örnek oluşturulur. Bir özellik veya bir istek
işleyicisi (request handler) için durumu izole etmek amacıyla kullanılır.

```typescript
container.register(FEATURE_STATE, {
  useClass: FeatureState,
  scope:    Scope.Scoped,
});
```

Günlük Titan kodlarında `Scoped`, modül düzeyindeki kapsülleme (encapsulation) ile
örtüşür; aynı izolasyonu genellikle sağlayıcıyı kapsamın sahibi olan modülde
bildirip dışa aktarmayarak da elde edebilirsiniz.

## Request {#request}

İstek kapsamı başına bir örnek oluşturulur. Konteyner her istek için (genellikle her
Netron çağrısı başına) bir alt kapsam oluşturur; `Request` kapsamındaki sağlayıcılar
tam olarak bu kapsam kadar yaşar.

```typescript
container.register(REQUEST_CONTEXT, {
  useClass: RequestContext,
  scope:    Scope.Request,
});
```

**Kullanım alanları**:
- Geçerli kullanıcıyı tutma (kimlik doğrulama ara yazılımı tarafından ayarlanır, iş
  mantığı tarafından okunur).
- Tek bir istek içindeki işleyiciler arasında izleme bağlamını (trace context) taşıma.
- Veritabanı modüllerinde istek başına işlem (transaction) tanıtıcıları.

**Kaçınılması gereken durumlar**: paylaşılan altyapı. `Request` kapsamlı bir veritabanı
havuzu, her istek için yeni bir bağlantı oluşturur — ki havuzun amacı tam olarak bunu önlemektir.

## Kapsamları karıştırma — "daha dar olanı daha geniş olana" kuralı {#mixing-scopes--the-narrower-into-wider-rule}

Daha geniş kapsamlı bir sağlayıcı, daha dar kapsamlı bir sağlayıcıya bağımlı **olmamalıdır**
(örneğin, istek kapsamlı bir nesneyi enjekte eden bir singleton):

```typescript
@Service({ name: 'users' })                 // Singleton (wider)
class UsersService {
  constructor(private ctx: RequestContext) {}   // Request (narrower) — avoid
}
```

Nedeni: bir singleton tüm uygulama boyunca yaşar. İstek kapsamlı bir nesneyi yakalarsa,
o nesne kendi kapsamından daha uzun yaşar ve sonraki istekler bayat (stale) veriler görür.

> **Uygulama notu:** `ScopeMismatchError` hatası `@omnitron-dev/titan/nexus`
> paketinden dışa aktarılsa da, konteyner şu anda bir singleton istek kapsamlı
> bir sağlayıcıya bağımlı olduğunda bunu çalışma zamanında algılamaz veya fırlatmaz.
> Bu sınırı kod incelemesi (code review) ve testlerle koruyun.

Çözüm: daha dar kapsamı isteğe bağlı olarak çözümleyen bir *fabrika (factory)*
enjekte edin veya `@Lazy` kullanın (bkz. [Token'lar](./tokens.md)).

## Kapsama göre yaşam süresi {#lifetime-by-scope}

| Kapsam        | Oluşturulma                   | Elden çıkarılma (Dispose)                           |
| ------------- | ----------------------------- | --------------------------------------------------- |
| `Singleton`   | İlk çözümleme                 | `container.dispose()`                               |
| `Transient`   | Her çözümleme                 | Hiçbir zaman (çağıranın sorumluluğundadır)          |
| `Scoped`      | Kapsamdaki ilk çözümleme      | Alt kapsamın elden çıkarılması                      |
| `Request`     | İstekteki ilk çözümleme       | İsteğin sonu                                        |

`Transient` örnekler konteyner tarafından takip edilmez. Kaynak
tutuyorlarsa, onları elden çıkarmak çağıranın sorumluluğundadır.

## Anti-pattern'ler {#anti-patterns}

- **İstek başına durum için `Singleton` kullanmak.** Yapması kolay bir hatadır;
  genellikle durumu, `Request` kapsamlı bir bağlam enjekte eden bir servisin içine
  sararak düzeltilir.
- **Kaynak tutan servisler için `Transient` kullanmak.** Her örnek sızıntıya
  yol açar. `Singleton` veya açık havuzlama (pooling) kullanın.
- **Durumsuz hesaplayıcılar için `Request` kullanmak.** Savurgancadır — hiçbir
  avantajı olmadan her istekte yeni bir örnek oluşturur.
