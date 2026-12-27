---
sidebar_position: 1
id: "tr/titan/recipes/index"
slug: "/tr/docs/titan/recipes"
title: "Reçeteler"
description: "Yaygın arka uçlar için uçtan uca çoklu modül birleşimleri."
locale: "tr"
canonicalId: "titan/recipes/index"
canonicalSha256: "b202da88fce0e083"
---

# Reçeteler {#recipes}

Modül sayfaları her modülün ne yaptığını ele alır. Bu bölüm ise
bunların nasıl **birleştiğini** gösterir — en yaygın arka uç yapıları
için tam `forRoot` yapılandırmaları ve birlikte çalışmalarını sağlayan
modüller arası bağlantılarla gerçek yığınlar sunar.

Her reçete baştan sona okunur: iş yükünüze uyanı seçin, `AppModule`
örneğini kopyalayın, ortam (env) değerlerini değiştirin ve yayınlayın.

## Reçeteler {#recipes-1}

| Reçete                                                                       | Kullanım senaryosu                                                              |
| ---------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| [API servis yığını](./api-service.md)                                        | Genel HTTP / WS API: kimlik doğrulama, veritabanı, önbellek, hız sınırlama, sağlık, metrikler |
| [Worker filosu](./worker-fleet.md)                                            | Pod'lar arası arka plan işleri: süreç yöneticisi, dağıtık kilit, zamanlayıcı, metrikler |
| [Gözlemlenebilirlik yığını](./observability-stack.md)                              | Relay üzerinden gönderilen günlükler / metrikler / izlemeler / sağlık |
| [Bildirim ardışık düzeni](./notifications-pipeline.md)                        | Üretici → kuyruk → worker → kanallar, hız sınırı + tercihlerle |
| [Çok kiracılı SaaS](./multi-tenant-saas.md)                                  | RLS yalıtımlı veritabanı, bağlamsal enjeksiyon, kiracı kapsamlı hız sınırları |

## Bir reçete nasıl okunur {#how-to-read-a-recipe}

Her reçete aynı yapıya sahiptir:

1. **Yapı (Shape)** — bunun ne tür bir arka uç olduğu ve ne zaman tercih edileceği.
2. **Mimari diyagram** — dahil olan modüller ve veriyi nasıl aktardıkları.
3. **`AppModule`** — ihtiyacınız olan tüm `forRoot` çağrılarını içeren kanonik kök modül.
4. **Modüller arası bağlantı notları** — ilk bakışta belli olmayan ayrıntılar: A modülünden hangi token'ın B modülü tarafından tüketildiği, hangi sıranın önemli olduğu, hangi yapılandırma değerlerinin uyuşması gerektiği.
5. **Üretim kontrol listesi** — yayına almadan önce doğrulanacaklar.

## Modül bağımlılık haritası {#module-dependency-map}

```mermaid
flowchart LR
  subgraph Foundation
    Redis[titan-redis]
    Logger[LoggerModule built-in]
    Config[ConfigModule built-in]
  end

  subgraph Storage
    DB[titan-database]
    Cache[titan-cache]
  end

  subgraph Coordination
    Lock[titan-lock]
    Discovery[titan-discovery]
    Scheduler[titan-scheduler]
  end

  subgraph Edge
    Auth[titan-auth]
    RateLimit[titan-ratelimit]
  end

  subgraph Workflows
    Events[titan-events]
    Notify[titan-notifications]
    PM[titan-pm]
  end

  subgraph Observability
    Health[titan-health]
    Metrics[titan-metrics]
    Relay[titan-telemetry-relay]
  end

  Cache -.L2.-> Redis
  Lock --> Redis
  Discovery --> Redis
  RateLimit -.optional.-> Redis
  Notify --> Redis
  Notify --> Events
  Scheduler -.distributed.-> Lock
  Health -.indicator.-> DB
  Health -.indicator.-> Redis
  Metrics -.ships via.-> Relay
```

Yığınınızı planlamak için bu haritayı kullanın: iş yükünden (API /
worker / bildirimler) başlayın ve bağımlılıkları izleyin.
