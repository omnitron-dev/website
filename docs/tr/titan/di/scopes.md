---
sidebar_position: 3
id: "tr/titan/di/scopes"
slug: "/tr/docs/titan/di/scopes"
title: "Kapsamlar"
description: "Transient, Singleton, Scoped, Request — Nexus'un bir örneği ne zaman yeniden kullanacağına nasıl karar verdiği."
locale: "tr"
canonicalId: "titan/di/scopes"
canonicalSha256: "262ad769fe9bf46b"
---

# Kapsamlar {#scopes}

Kapsam, konteynerin "ne zaman yeni bir örnek oluşturmalıyım?" sorusuna verdiği yanıttır.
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

| Kapsam        | Yeni örnek oluşturma sıklığı                       | Kullanım alanı                                      |
| ------------- | -------------------------------------------------- | --------------------------------------------------- |
| `Singleton`   | Konteyner başına (tüm uygulama için tek)           | Durumsuz servisler, altyapı (logger, db havuzu)     |
| `Transient`   | Her `resolve()` çağrısında                         | Hafif değer nesneleri, oluşturucular (builder)      |
| `Scoped`      | Alt konteyner kapsamı başına                       | Özellik bazlı durum, istek farkındalıklı fabrikalar |
| `Request`     | İstek kapsamı başına                               | İstek bazlı veri — mevcut kullanıcı, istek kimliği  |

Varsayılan kapsam `Singleton`'dır.

## Singleton {#singleton}

Konteynerin yaşam süresi boyunca tek bir örnek oluşturulur. Konteyner,
ilk `resolve()` çağrısının sonucunu önbelleğe alır ve sonraki her
çağrıda aynı sonucu döndürür.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,        // default; can omit
});
```

**Kullanım alanları**: durumsuz servisler, paylaşılan altyapı tutan
servisler (havuz, istemci, kayıt defteri), oluşturulması maliyetli servisler.

**Kaçınılması gereken durumlar**: istek bazlı durum tutan servisler (mevcut kullanıcı,
işlem tutamacı). Bunun yerine `Request` kullanın.

## Transient {#transient}

Konteyner belirteci her çözümlediğinde yeni bir örnek oluşturulur.

```typescript
container.register(REQUEST_BUILDER, {
  useClass: RequestBuilder,
  scope:    Scope.Transient,
});

const a = container.resolve(REQUEST_BUILDER);
const b = container.resolve(REQUEST_BUILDER);
a === b;  // false
```

**Kullanım alanları**: örneklenmesinin ucuz olduğu hafif değer nesneleri
(oluşturucular, biçimlendiriciler, kısa ömürlü hesaplayıcılar).

**Kaçınılması gereken durumlar**: kaynak tahsis eden servisler (dosya tutamaçları,
soketler, büyük önbellekler). Açıkça elden çıkarılmadığı (dispose) sürece her örnek sızıntıya yol açar.

## Scoped {#scoped}

Alt konteyner kapsamı başına tek bir örnek oluşturulur. Bir özellik
veya bir istek işleyicisi için durumu izole etmek amacıyla kullanılır.

```typescript
container.register(FEATURE_STATE, {
  useClass: FeatureState,
  scope:    Scope.Scoped,
});
```

Günlük Titan kodlarında `Scoped`, modül düzeyindeki kapsülleme ile
örtüşür; genellikle kapsamın sahibi olan modülde sağlayıcıyı
bildirip dışa aktarmayarak da aynı izolasyonu sağlayabilirsiniz.

## Request {#request}

İstek kapsamı başına tek bir örnek oluşturulur. Konteyner, her istek için
(genellikle her Netron çağrısı için) bir alt kapsam oluşturur; `Request`
kapsamındaki sağlayıcılar tam olarak o kapsamın ömrü boyunca yaşar.

```typescript
container.register(REQUEST_CONTEXT, {
  useClass: RequestContext,
  scope:    Scope.Request,
});
```

**Kullanım alanları**:
- Mevcut kullanıcıyı tutma (kimlik doğrulama ara katmanı tarafından atanır,
  iş mantığı tarafından okunur).
- Tek bir istek içindeki işleyiciler arasında izleme bağlamını (trace context) taşıma.
- Veritabanı modüllerinde istek bazlı işlem (transaction) tutamaçları.

**Kaçınılması gereken durumlar**: paylaşılan altyapı. `Request` kapsamlı
bir veritabanı havuzu her istekte yeni bir bağlantı oluşturur — bu da
havuzun önlemeyi amaçladığı şeyin tam tersidir.

## Kapsamları karıştırma — "daha dar kapsamı daha geniş kapsamın içine alma" kuralı {#mixing-scopes--the-narrower-into-wider-rule}

Daha geniş kapsamlı bir sağlayıcı, daha dar kapsamlı bir sağlayıcıya
bağımlı **olmamalıdır**. Bu durum bir `ScopeMismatchError` hatasıdır:

```typescript
@Service({ name: 'users' })                 // Singleton (wider)
class UsersService {
  constructor(private ctx: RequestContext) {}   // Request (narrower) — invalid
}
```

Nedeni: bir singleton tüm uygulama boyunca yaşar. İstek kapsamlı
bir nesneyi yakalarsa, o nesne kendi kapsamından daha uzun süre yaşar.
Sonraki istekler bayat veri görür.

Çözüm: gerektiğinde daha dar kapsamı çözümleyen bir *fabrika* (factory)
enjekte edin veya `Lazy` kullanın (bkz. [Belirteçler](./tokens.md)).

## Kapsama göre yaşam süresi {#lifetime-by-scope}

| Kapsam        | Oluşturulma                   | Elden Çıkarılma (Dispose)                           |
| ------------- | ----------------------------- | --------------------------------------------------- |
| `Singleton`   | İlk çözümleme                 | `container.dispose()`                               |
| `Transient`   | Her çözümleme                 | Hiçbir zaman (çağıranın sorumluluğundadır)          |
| `Scoped`      | Kapsamdaki ilk çözümleme      | Alt kapsamın elden çıkarılması                      |
| `Request`     | İstekteki ilk çözümleme       | İsteğin sonu                                        |

`Transient` örnekler konteyner tarafından izlenmez. Kaynak
tutuyorlarsa, çağıranın bunları elden çıkarması (dispose) gerekir.

## Anti-kalıplar {#anti-patterns}

- **İstek bazlı durum için `Singleton` kullanımı.** Yapılması kolay bir hatadır;
  genellikle durumu `Request` kapsamlı bir bağlam enjekte eden bir servise
  sararak düzeltilir.
- **Kaynak tutan servisler için `Transient` kullanımı.** Her örnek
  sızıntıya yol açar. `Singleton` veya açık havuzlama kullanın.
- **Durumsuz hesaplayıcılar için `Request` kullanımı.** Savurgandır — hiçbir
  artısı olmadan her istekte yeni bir örnek oluşturulur.
