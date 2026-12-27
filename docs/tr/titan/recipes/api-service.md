---
sidebar_position: 2
id: "tr/titan/recipes/api-service"
slug: "/tr/docs/titan/recipes/api-service"
title: "API servis yığını"
description: "API altyapısını açık kimlik doğrulama, önbellekleme, sağlık kontrolü ve enstrümantasyon sınırlarıyla oluşturun."
locale: "tr"
canonicalId: "titan/recipes/api-service"
canonicalSha256: "c99eacfb70c5a8b5"
---

# API servis yığını {#api-service-stack}

Bu tarif, bir API uygulaması için sağlayıcıları (provider) bir araya getirir. Modülleri içe aktarmak tek başına bir HTTP sunucusu açmaz, istekleri yetkilendirmez veya her metodu enstrümante etmez. Uygulamanın bu sağlayıcıları kendi servis ve aktarım (transport) yollarına bağlaması gerekir.

## Genel yapı {#shape}

| Gereksinim | Uygulama sınırı |
| --- | --- |
| Kimlik doğrulama | Netron kimlik doğrulamasını ve uygulama yetkilendirmesini yapılandırın; `titan-auth` doğrulama temel bileşenlerini sağlar |
| Veritabanı | Bir bağlantı, şema ve repository politikası sağlayın |
| Önbellek | Yerel önbellekle başlayın; paylaşımlı L2 önbellek için bir `IL2CacheAdapter` gerekir |
| Hız sınırları | Doğrulanmış çağıran kimliğinden türetilen bir anahtarı kontrol edin; paylaşımlı depolama gerçekten bağlı olmalıdır |
| Sağlık | Bağımlılık göstergelerini kaydedin ve tüm HTTP probe rotalarını açıkça dışa açın |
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

Uygulama; istek işlemeden hız sınırlamaya, önbelleğe ve metriklere giden akışları implemente eder. Hazır olma (readiness) politikasının ihtiyaç duyduğu bağımlılıklar için sağlık göstergelerini yapılandırın; modül içe aktarımları her bağımlılığı otomatik olarak kaydetmez.

## `AppModule` {#appmodule}

Bu sağlayıcı yapılandırması PostgreSQL ve Redis'in kullanılabilir olduğunu varsayar. Yaşam sürelerinin açıkça belirgin olması için bellek içi önbellek ve metrik geçmişi kullanır.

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

Başlatma öncesinde gerekli yapılandırmayı doğrulayın. Bir dinleyici (listener) açmadan önce uygulamanın servis sağlayıcılarını kaydedin ve [Netron kimlik doğrulamasını](../netron/authentication.md) yapılandırın. Doğrulama yapılandırması için [auth](../modules/auth.mdx) belgesine bakın; yalnızca bu modülü içe aktarmak Netron çağrılarının kimliğini doğrulamaz.

Hız sınırı fabrikası (factory) varsayılan Redis servisini kullanır. Bir istemci edinemezse belleğe geri dönebilir (fallback); bu nedenle çalışan uygulamada seçilen depolamayı doğrulayın. Redis adları diğer modüllere örtük olarak istemci atamaz. [Depolama adaptörü sözleşmesini](../modules/metrics.mdx#storage-and-commit-boundaries) kullanarak SQL metrik kalıcılığı ekleyin.

## Tipik bir `@Service` {#a-typical-service}

Bir servis bu okuyucuyu bir kez oluşturup yetkilendirme ve hız sınırlamadan sonra çağırabilir. Çağıran taraf önbelleği, metrik sağlayıcısını ve repository aramasını sağlar; bu yardımcı uygulama kodudur, Titan tarafından dışa aktarılan bir bileşen değildir.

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

Kiracıya (tenant) bağımlı sonuçlar için doğrulanmış kiracıyı anahtara dahil edin ve veriyi döndürmeden önce repository erişim politikasını uygulayın. Farklı görünürlük yetkilerine sahip çağıranların paylaştığı bir anahtar altında sonuçları önbelleğe almayın. Başarılı bir yazma işleminden sonra etkilenen anahtarları geçersiz kılın (invalidate). Bu yardımcı, eşzamanlı yüklemeleri yalnızca kendi örneği (instance) içinde birleştirir; dağıtık bir işlem (transaction) veya idempotency defteri değildir.

`recordTyped` kayıt defterini (registry) günceller ve bir geçmiş örneği kuyruğa alır. Buna karşılık `@Metrics`, `attachMetricsService(instance, service)` çağrısını gerektirir ve yalnızca kayıt defterini günceller. Her iki yol da `collection.rpc` tarafından otomatik olarak kurulmaz.

## Modüller arası bağlantı notları {#cross-module-wiring-notes}

| Konu | Gerekli bağlantı |
| --- | --- |
| Paylaşımlı önbellek | `IL2CacheAdapter` implemente edin veya sağlayın; ham bir `ioredis` istemcisi önbellek adaptörü sözleşmesini karşılamaz |
| Veritabanı sağlığı | Bir adaptör üzerinden `execute`, `raw` veya `query` sağlayın; bir Kysely nesnesi doğrudan geçirilemez |
| Redis sağlığı | Seçilen istemciyi göstergeye açıkça geçirin |
| JWT iptali | Doğrulama önbelleği süresinin dolması token iptali değildir; gerekli iptal/oturum politikasını ayrı olarak uygulayın |
| Metot kimlik doğrulama dekoratörü | `@RequireAuth` için `__authMiddleware__` ve başlıklar (headers) içeren istek benzeri bir argüman gerekir; rastgele RPC argümanları bu bağlamı sağlamaz |
| Hız sınırı dekoratörü | `__rateLimitService__` veya ortamda yapılandırılmış servisi çözümler; servis yoksa çağrıya izin verilir. Anahtar için doğrulanmış kimliği kullanın |
| Sağlık uç noktaları | Sonuçları `HealthService` sağlar; HTTP durum kodunu, erişimi ve liveness/readiness politikasını uygulama rotaları belirler |
| Temizlik | Üreticileri durdurun ve kalıcılık işlemlerinin tamamlanmasını bekleyin; [yaşam döngüsü sözleşmesinin](../modules/lifecycle-reference.mdx) gerektirdiği temizliği açıkça çağırın |

## Üretim kontrol listesi {#production-checklist}

- Kimliği doğrulanmış istemci yolunu ve yetkisiz işlemlerin reddedildiğini doğrulayın.
- Önbellek ıskalamalarını (miss), yazmaları, geçersiz kılmaları (invalidation) ve kiracı ayrımını servis üzerinden test edin.
- Gerçek paylaşımlı arka ucu kullanarak uygulama örnekleri genelinde hız sınırlarını doğrulayın.
- Bağımlılık sağlık göstergelerini kaydedin ve test edin; hazır olma (readiness) durumunu yalnızca bellek kontrollerine göre işaretlemeyin.
- Bilinen bir metriği kaydedin, diske/hedefe yazın (flush) ve sorgulayın; bellek geçmişi yeniden başlatmada kaybolur.
- Seçilen depolama ve bağlantı sahiplerini kullanarak kapanma ve kurtarma senaryolarını test edin.

Bu modüllerde yerleşik bir `/metrics`, `/healthz` veya `/readyz` HTTP dinleyicisi yoktur. Dağıtımın gerçekten ihtiyaç duyduğu rotaları dışa açın ve güvenliğini sağlayın.

## Ayrıca bakınız {#see-also}

- [Worker filosu](./worker-fleet.md) — iş yükü istek işleyicileri değil,
  asenkron işler olduğunda
- [Gözlemlenebilirlik yığını](./observability-stack.md) — metriklerin ötesi:
  podlar arası aktarım için izler (traces) + telemetry-relay
- [Çok kiracılı SaaS](./multi-tenant-saas.md) — bu yığını RLS tabanlı
  kiracı izolasyonu ile genişletir
