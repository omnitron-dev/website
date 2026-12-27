---
sidebar_position: 3
id: "tr/titan/recipes/worker-fleet"
slug: "/tr/docs/titan/recipes/worker-fleet"
title: "Worker filosu"
description: "Pod'lar genelinde arka plan işi işleme — süreç yöneticisi, dağıtık kilit, zamanlayıcı, metrikler."
locale: "tr"
canonicalId: "titan/recipes/worker-fleet"
canonicalSha256: "dccf9408940b1294"
---

# Worker filosu {#worker-fleet}

Arka plan işleri için zamanlayıcı dağıtımını, Redis kira kilitlerini (lease) ve denetlenen worker'ları kullanın.
Kira kilidi yalnızca belirli bir zaman penceresini koordine eder; iş etkisinin tam olarak
bir kez gerçekleşmesini sağlamaz. Eşetkililik (idempotency) ve tamamlanma durumunu işlemin sahibi olan depolama katmanında kalıcı olarak saklayın.

## Yapı {#shape}

- `titan-scheduler`, cron, aralık (interval) ve zaman aşımı (timeout) işleyicilerini kaydeder ve çağırır.
- `titan-lock`, zamanlayıcının tetikleme başına koordinasyon kira kilidini sağlayabilir.
- `titan-pm`, açık API çağrıları aracılığıyla denetlenen worker'lar veya havuzlar oluşturur.
- `titan-metrics`, açıkça enstrümante edilmiş işleri kaydeder ve işlenmiş geçmişi sorgular.

İşleyicileri her başlatmada kaydedin. Serileştirilmiş zamanlayıcı durumu rastgele
fonksiyon closure'larını yeniden oluşturamaz. Bir süreç yeniden başlatması, kabul edilmiş bir işi kesintiye uğratabilir.

## Mimari {#architecture}

```mermaid
flowchart TB
  subgraph "Pod A"
    SchedA[titan-scheduler<br/>cron tick]
    SchedA --> WL_A{distributed lock?}
    WL_A -- acquired --> RunA[run job]
    WL_A -- held --> SkipA[skip]
    RunA --> PoolA[titan-pm worker pool]
    PoolA --> WorkerA1[Worker]
    PoolA --> WorkerA2[Worker]
  end

  subgraph "Pod B"
    SchedB[titan-scheduler<br/>cron tick]
    SchedB --> WL_B{distributed lock?}
    WL_B -- held --> SkipB[skip]
  end

  WL_A -.atomic.-> Redis[(Redis)]
  WL_B -.atomic.-> Redis
  RunA --> Metrics[titan-metrics]
  Health[titan-health] -.indicators.-> Redis
```

## `AppModule` {#appmodule}

```typescript
import { Module } from '@omnitron-dev/titan';
import { TitanRedisModule } from '@omnitron-dev/titan-redis';
import { TitanLockModule, LOCK_SERVICE_TOKEN, type IDistributedLockService }
  from '@omnitron-dev/titan-lock';
import { SchedulerModule } from '@omnitron-dev/titan-scheduler';
import { ProcessManagerModule } from '@omnitron-dev/titan-pm';
import { TitanMetricsModule } from '@omnitron-dev/titan-metrics';

@Module({
  imports: [
    TitanRedisModule.forRoot({ config: { url: process.env.REDIS_URL } }),
    TitanLockModule.forRoot({ keyPrefix: 'worker-locks', defaultTtl: 60_000 }),
    SchedulerModule.forRootAsync({
      inject: [LOCK_SERVICE_TOKEN],
      useFactory: (lockProvider: IDistributedLockService) => ({
        enabled: true,
        timezone: 'UTC',
        distributed: { enabled: true, lockTTL: 60_000 },
        lockProvider,
        shutdownTimeout: 30_000,
      }),
    }),
    ProcessManagerModule.forRoot({ isolation: 'worker', handleSignals: false }),
    TitanMetricsModule.forRoot({ appName: 'worker-fleet', storage: { type: 'memory' } }),
  ],
})
export class AppModule {}
```

İş sağlayıcılarınızı bir özellik modülüne veya `SchedulerModule.forFeature([...])` içine ekleyin.
Örnekte bilinçli olarak geçici (volatile) metrik geçmişi kullanılmaktadır: SQL açık bir
adaptör/bağlantı/şema gerektirir. Redis zamanlayıcı kalıcılığı da açıkça oluşturulmuş
bir sağlayıcıya ihtiyaç duyar ve işleyicileri dayanıklı iş akışlarına dönüştürmez.

## Koordine edilmiş zamanlanmış görev {#a-scheduled-task-exactly-once}

```typescript
import { Injectable } from '@omnitron-dev/titan';
import { Schedulable, Cron, CronExpression } from '@omnitron-dev/titan-scheduler';

@Injectable()
@Schedulable()
class CleanupTasks {
  @Cron(CronExpression.EVERY_HOUR, { name: 'cleanup:hourly', timezone: 'UTC' })
  async hourlyCleanup() {
    await deleteExpiredRecords(); // application operation with idempotent effects
  }
}
```

Yukarıda `distributed.enabled` ve `lockProvider` yapılandırıldığında, zamanlanmış tetiklemeler
işten ve zaman penceresinden türetilen bir anahtar için yarışır. Zamanlayıcı bu kira kilidini
hızlı bir işleyici sonrasında serbest bırakmak yerine TTL süresine kadar elinde tutar. Yalın bir
`@WithDistributedLock` dönüşte kilidi serbest bırakır; dolayısıyla sonraki bir pod kilidi alıp
aynı saat içinde yeniden çalışabilir. Her iki yaklaşım da tam olarak bir kez (exactly-once) garantisi vermez: duraksamalar,
TTL süresinin dolması, başarısız yan etkiler ve çöken bir kazanan düğüm yine de kurtarma mantığı gerektirir.
Manuel `triggerJob` çağrısı zamanlanmış tetikleme koordinasyonunu atlar.

## CPU yoğun worker havuzu {#a-cpu-bound-worker-pool}

Havuzu bir kez oluşturun ve istekler arasında yeniden kullanın. Havuzun kendisi servis
vekilidir (proxy); worker'ın genel metodunu doğrudan onun üzerinden çağırın:

```typescript
import { Process, Public, ProcessManager } from '@omnitron-dev/titan-pm';

@Process({ name: 'calculation-worker' })
export class CalculationWorker {
  @Public()
  sumSquares(limit: number): number {
    if (!Number.isInteger(limit) || limit < 0 || limit > 100_000) {
      throw new RangeError('limit must be an integer from 0 to 100000');
    }
    let total = 0;
    for (let i = 0; i < limit; i++) total += i * i;
    return total;
  }
}

export async function createCalculationPool(pm: ProcessManager) {
  return pm.pool(CalculationWorker, { size: 2 });
}
```

Worker sınıflarını [PM giriş noktası
gereksinimleri](../modules/pm.mdx) doğrultusunda içe aktarılabilir modüllerde tutun. Konak uygulama yeni iş kabulünü durdurur ve
bağımlılıklar hâlâ erişilebilirken `pm.shutdown()` çağrısını bekler. `ProcessManagerModule`
bu kapanma köprüsünü otomatik olarak kurmaz; `handleSignals: true` ayrıca etkinleştirilen bir seçenektir.
Her istek için yeni bir havuz oluşturmayın.

## Modüller arası bağlantı notları {#cross-module-wiring-notes}

| Konu | Gerekli davranış |
| --- | --- |
| Zamanlayıcı koordinasyonu | Bir kilit sağlayıcısı verin ve dağıtık modu etkinleştirin; tek başına Redis bağlantısı yeterli değildir |
| İşleyici kurtarma | Çağrılabilir işleyicileri her başlatmada kaydedin; kalıcılık closure'ları geri yükleyemez |
| İş etkileri | Eşetkililik/tamamlanma durumunu işlemsel (transactional) olarak saklayın; kira kilidi sahipliği tamamlanma makbuzu değildir |
| PM kapanışı | Konak uygulama `shutdown` çağrısını bekler; sinyal işleyicileri isteğe bağlı olarak etkinleştirilir |
| Kaynak sınırları | Seçilen başlatıcının (spawner) yaptırımını doğrulayın; `resources.maxCpu` bir CPU kotası uygulaması değildir |
| Metrikler | Özel `app` etiketleri ve açık enstrümantasyon sağlayın; kalıcılık için bir SQL adaptörü yapılandırın |

## Üretim kontrol listesi {#production-checklist}

- Askıda kalmış bir kira sahibi düğüm dahil olmak üzere, yarışan düğümler üzerinde zamanlanmış tetikleme yolunu test edin.
- İş operasyonunun kendisi için yeniden başlatma kurtarmasını ve eşetkililiği (idempotency) doğrulayın.
- Başlatmada işleyicileri yeniden kaydedin ve beklenen işlerin keşfedildiğini gözlemleyin.
- Havuzları yeniden kullanın, yeni iş kabulünü durdurun, PM kapanışını bekleyin ve ardından paylaşılan bağlantıları kapatın.
- Metrik geçmişini kayıt, boşaltma (flush) ve sorgulama adımları boyunca doğrulayın; depolama hatalarını ve veri kayıplarını kontrol edin.
- İşletim sistemi kotasının gerektiği yerlerde konak/konteyner kaynak sınırlarını ayarlayın.

## Ayrıca bkz. {#see-also}

- [`titan-scheduler`](../modules/scheduler.mdx) — tam zamanlayıcı referansı
- [`titan-lock`](../modules/lock.mdx) — dağıtık kilit semantiği
- [`titan-pm`](../modules/pm.mdx) — süreç yöneticisi tam referansı
- [Dayanıklılık / Yeniden Deneme](../resilience/retry.md) — geçici hatalar için yeniden deneme ile birlikte kullanın
