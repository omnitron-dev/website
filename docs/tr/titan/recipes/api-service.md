---
sidebar_position: 2
id: "tr/titan/recipes/api-service"
slug: "/tr/docs/titan/recipes/api-service"
title: "API servis yığını"
description: "Açık kimlik doğrulama, önbellekleme, sağlık ve ölçümleme sınırlarıyla API altyapısı oluşturun."
locale: "tr"
canonicalId: "titan/recipes/api-service"
canonicalSha256: "b357f04172e32e06"
---

# API servis yığını {#api-service-stack}

Bu tarif, bir API uygulaması için sağlayıcıları bir araya getirir. Modülleri içe aktarmak bir HTTP sunucusu açmaz, istekleri yetkilendirmez veya her metodu ölçümlemez. Uygulamanın bu sağlayıcıları kendi servis ve aktarım yollarına bağlaması gerekir.

## Yapı {#shape}

| Gereksinim | Uygulama sınırı |
| --- | --- |
| Kimlik doğrulama | Netron kimlik doğrulamasını ve uygulama yetkilendirmesini yapılandırın; `titan-auth` doğrulama temel yapı taşlarını sağlar |
| Veritabanı | Bir bağlantı, şema ve depo politikası sağlayın |
| Önbellek | Yerel bir önbellekle başlayın; paylaşılan L2 için bir `IL2CacheAdapter` gerekir |
| Hız sınırları | Doğrulanmış çağıran kimliğinden türetilen bir anahtarı kontrol edin; paylaşılan depolama gerçekten bağlı olmalıdır |
| Sağlık | Bağımlılık göstergelerini kaydedin ve tüm HTTP yoklama rotalarını açıkça dışa açın |
| Metrikler | Uygulama gözlemlerini kaydedin ve geçmiş depolamasını seçin; isteğe bağlı metin çıktısı ayrıdır |

## Mimari {#architecture}

```mermaid
flowchart LR
  Client[Client] --> Boundary[Configured Netron authentication]
  Boundary --> API[Application authorization and service methods]
  API --> Limit[RateLimitService]
  API --> Cache[Local cache]
  API --> DB[DatabaseManager and repositories]
  API --> Metrics[MetricsService]
  Limit --> Redis[(Configured Redis client)]
  DB --> PG[(PostgreSQL)]
  Metrics --> History[(Selected metric history store)]
  Probe[Application HTTP probe route] --> Health[HealthService indicators]
```

Uygulama; istek işlemeden hız sınırlamaya, önbelleğe ve metriklere giden okları uygular. Hazırlık politikasının ihtiyaç duyduğu bağımlılıklar için sağlık göstergelerini yapılandırın; modül içe aktarımları her bağımlılığı otomatik olarak kaydetmez.

## `AppModule` {#appmodule}

Bu sağlayıcı yapılandırması PostgreSQL ve Redis'in kullanılabilir olduğunu varsayar. Yaşam sürelerinin açık olması için bellek içi önbellek ve metrik geçmişi kullanır.

```typescript
import { Module } from '@omnitron-dev/titan';
import { LoggerModule } from '@omnitron-dev/titan/module/logger';
import { TitanRedisModule } from '@omnitron-dev/titan-redis';
import { TitanDatabaseModule } from '@omnitron-dev/titan-database';
import { TitanCacheModule } from '@omnitron-dev/titan-cache';
import { TitanRateLimitModule } from '@omnitron-dev/titan-ratelimit';
import { TitanHealthModule } from '@omnitron-dev/titan-health';
import { TitanMetricsModule } from '@omnitron-dev/titan-metrics';

@Module({
  imports: [
    LoggerModule.forRoot({ level: 'info', redact: ['password', 'token'] }),
    TitanRedisModule.forRoot({
      config: { host: 'localhost', port: 6379, db: 0 },
    }),
    TitanDatabaseModule.forRoot({
      connection: {
        dialect: 'postgres',
        connection: process.env.DATABASE_URL!,
      },
    }),
    TitanCacheModule.forRoot({ maxSize: 5_000, defaultTtl: 60, evictionPolicy: 'lru' }),
    TitanRateLimitModule.forRoot({
      storageType: 'redis',
      strategy: 'sliding-window',
      defaultLimit: 100,
      defaultWindowMs: 60_000,
    }),
    TitanHealthModule.forRoot({
      enableMemoryIndicator: true,
      enableEventLoopIndicator: true,
      timeout: 3_000,
    }),
    TitanMetricsModule.forRoot({
      appName: 'my-api',
      collection: { process: true, system: false, interval: 10_000 },
      storage: { type: 'memory', batchSize: 500, flushInterval: 10_000 },
    }),
  ],
})
export class AppModule {}
```

Önyüklemeden önce gerekli yapılandırmayı doğrulayın. Bir dinleyici açmadan önce uygulamanın servis sağlayıcılarını kaydedin ve [Netron kimlik doğrulamasını](../netron/authentication.md) yapılandırın. Doğrulama yapılandırması için [auth](../modules/auth.mdx) bölümüne bakın; yalnızca bu modülü içe aktarmak Netron çağrılarının kimliğini doğrulamaz.

Hız sınırı fabrikası, `storageType: 'redis'` yapılandırıldığında varsayılan Redis servisini kullanır. Kayıtlı bir varsayılan Titan Redis istemcisi yoksa fabrika hata fırlatır (belleğe geri **düşmez**); bu nedenle Redis destekli hız sınırlama kullanmadan önce `TitanRedisModule` modülünü kaydedin. Redis adları istemcileri diğer modüllere örtük olarak atamaz. [Depolama bağdaştırıcı sözleşmesini](../modules/metrics.mdx#storage-and-commit-boundaries) kullanarak SQL metrik kalıcılığı ekleyin.

## Tipik bir `@Service` {#a-typical-service}

Bir servis bu okuyucuyu bir kez oluşturabilir ve yetkilendirme ile hız sınırlamadan sonra çağırabilir. Çağıran taraf önbelleği, metrik sağlayıcısını ve depo aramasını sağlar; bu yardımcı uygulama kodudur, Titan tarafından dışa aktarılan bir bileşen değildir.

```typescript
import { createCacheGetOrSet, type ICache } from '@omnitron-dev/titan-cache';
import type { IMetricsService } from '@omnitron-dev/titan-metrics';

export function createCachedReader<T>(
  cache: ICache<T>,
  metrics: IMetricsService,
  load: (id: string) => Promise<T>,
) {
  const getOrSet = createCacheGetOrSet(cache);
  return async (id: string): Promise<T> => {
    const started = performance.now();
    const labels = { app: 'my-api', operation: 'read' };
    try {
      return await getOrSet(`record:${id}`, () => load(id), { ttl: 60 });
    } finally {
      metrics.recordTyped('histogram', 'api_read_duration_seconds', labels,
        (performance.now() - started) / 1000);
    }
  };
}
```

Kiracıya bağlı sonuçlar için doğrulanmış kiracıyı anahtara dahil edin ve veriyi döndürmeden önce deponun erişim politikasını uygulayın. Bir sonucu farklı görünürlüğe sahip çağıranlar tarafından paylaşılan bir anahtar altında önbelleğe almayın. Başarılı bir yazma işleminden sonra etkilenen anahtarları geçersiz kılın. Yardımcı, eşzamanlı yüklemeleri yalnızca o yardımcı örneği içinde birleştirir; dağıtık bir işlem veya eşgüçlülük defteri değildir.

`recordTyped` kayıt defterini günceller ve bir geçmiş örneğini kuyruğa ekler. Buna karşılık `@Metrics`, `attachMetricsService(instance, service)` gerektirir ve yalnızca kayıt defterini günceller. İki yol da `collection.rpc` tarafından otomatik olarak kurulmaz.

## Modüller arası bağlantı notları {#cross-module-wiring-notes}

| Konu | Gerekli bağlantı |
| --- | --- |
| Paylaşılan önbellek | `IL2CacheAdapter` uygulayın/sağlayın; ham bir `ioredis` istemcisi önbellek bağdaştırıcı sözleşmesini karşılamaz |
| Veritabanı sağlığı | Bir bağdaştırıcı aracılığıyla `execute`, `raw` veya `query` sağlayın; bir Kysely nesnesi doğrudan geçirilemez |
| Redis sağlığı | Seçilen istemciyi göstergeye açıkça geçirin |
| JWT iptali | Doğrulama önbelleği süresinin dolması token iptali değildir; gerekli iptal/oturum politikasını ayrı olarak uygulayın |
| Metot kimlik doğrulama dekoratörü | `@RequireAuth`, `__authMiddleware__` ve başlıklara sahip istek benzeri bir argüman gerektirir; rastgele RPC argümanları bu bağlamı sağlamaz |
| Hız sınırı dekoratörü | `__rateLimitService__` veya ortamda yapılandırılmış servisi çözümler; servis yoksa çağrıya izin verir. Anahtar için doğrulanmış kimlik kullanın |
| Sağlık uç noktaları | `HealthService` sonuçları sağlar; HTTP durumunu, erişimi ve canlılık/hazırlık politikasını uygulama rotaları seçer |
| Temizleme | Üreticileri durdurun ve kalıcılığın tamamlanmasını bekleyin; [yaşam döngüsü sözleşmesinin](../modules/lifecycle-reference.mdx) gerektirdiği temizlemeyi açıkça çağırın |

## Üretim kontrol listesi {#production-checklist}

- Kimliği doğrulanmış istemci yolunu ve yetkisiz işlemlerin reddedilmesini doğrulayın.
- Önbellek ıskalarını, yazmaları, geçersiz kılmayı ve kiracı ayrımını servis üzerinden test edin.
- Gerçek paylaşılan arka ucu kullanarak uygulama örnekleri genelinde hız sınırlarını doğrulayın.
- Bağımlılık sağlık göstergelerini kaydedin ve test edin; hazırlığı yalnızca bellek kontrollerine göre işaretlemeyin.
- Bilinen bir metriği kaydedin, boşaltın ve sorgulayın; bellek geçmişi yeniden başlatmada kaybolur.
- Seçilen depolama ve bağlantı sahiplerini kullanarak kapatma ve kurtarma süreçlerini test edin.

Bu modüllerde yerleşik bir `/metrics`, `/healthz` veya `/readyz` HTTP dinleyicisi yoktur. Dağıtımın gerçekten ihtiyaç duyduğu rotaları dışa açın ve güvence altına alın.

## Ayrıca bkz. {#see-also}

- [Worker filosu](./worker-fleet.md) — iş yükü istek işleyiciler değil, asenkron işler olduğunda
- [Gözlemlenebilirlik yığını](./observability-stack.md) — metriklerin ötesinde: podlar arası aktarım için izler + telemetry-relay
- [Çok kiracılı SaaS](./multi-tenant-saas.md) — bu yığını RLS tabanlı kiracı izolasyonuyla genişletir
