---
sidebar_position: 4
id: "tr/titan/recipes/observability-stack"
slug: "/tr/docs/titan/recipes/observability-stack"
title: "Gözlemlenebilirlik yığını"
description: "Loglar, metrikler, izler, sağlık — telemetri aktarıcısı üzerinden toplanır ve iletilir."
locale: "tr"
canonicalId: "titan/recipes/observability-stack"
canonicalSha256: "d9fc71f442e472e7"
---

# Gözlemlenebilirlik yığını {#observability-stack}

Uygulamanın ihtiyaç duyduğu sinyalleri bir araya getirin: yapılandırılmış loglar, açıkça tanımlanmış metrikler, iz bağlamı (trace context) ve çekme (pull) tabanlı sağlık kontrolleri. İsteğe bağlı telemetri aktarıcısı (telemetry relay), uygulama tarafından sağlanan kayıtları uygulama tarafından sağlanan bir hedefe (sink) taşır. Bu modüllerin hiçbiri otomatik olarak harici bir gözlemlenebilirlik arka ucu kurmaz.

## Yapı {#shape}

| Bileşen | Uygulamanın elde ettiği | Uygulamanın sağladığı |
| --- | --- | --- |
| Logger | Yapılandırılmış Pino logları, işlemciler ve aktarım katmanları (transports) | Hedefler ve varsa iz bağlamı işlemcisi |
| Metrics | Kayıt defteri (registry), süreç örnekleri, geçmiş kuyruğu ve depolama bağdaştırıcıları | İş mantığı/RPC enstrümantasyonu, özel `app` etiketleri ve SQL bağlantısı/şeması |
| Tracing | İz bağlamı ve asenkron kapsam yayılımı | Gerekirse span kaydı ve dışa aktarımı |
| Health | Gösterge sonuçları ve isteğe bağlı Netron RPC servisi | HTTP probe rotaları ve özel bağımlılık kontrolleri |
| Relay | Sınırlı tampon (bounded buffer), isteğe bağlı WAL, yeniden deneme/onay (retry/ack) yönetimi | Sinyallerden köprüler, kimliği doğrulanmış aktarım ve kalıcı hedef (durable sink) |

## Mimari {#architecture}

```mermaid
flowchart LR
  App[Application] --> Logs[Logger]
  App --> Metrics[MetricsService]
  App --> Context[Trace context]
  App --> Health[HealthService]
  Logs -- configured transport --> Dest[Log destination]
  Metrics -- flush --> History[(Metric storage)]
  History -- querySeries --> Charts[Application charts]
  App -- explicit emit calls --> Relay[Telemetry relay]
  Relay -- configured WAL and transport --> Sink[Application sink]
```

Yapılandırılmış veya açıkça tanımlanmış olarak etiketlenen oklar uygulama kodu gerektirir. İz bağlamı tek başına dışa aktarılan bir süre span'ı değildir; metrik geçmişi kayıt defterinin okunmasıyla doldurulmaz.

## `AppModule` — üretici tarafı {#appmodule--producer-side}

```typescript
import { Module } from '@omnitron-dev/titan';
import { LoggerModule } from '@omnitron-dev/titan/module/logger';
import { TitanMetricsModule } from '@omnitron-dev/titan-metrics';
import { TitanHealthModule } from '@omnitron-dev/titan-health';

@Module({
  imports: [
    LoggerModule.forRoot({ level: 'info', redact: ['password', 'token'] }),
    TitanMetricsModule.forRoot({
      appName: 'my-service',
      collection: { enabled: true, process: true, system: false, interval: 10_000 },
      storage: { type: 'memory', batchSize: 500, flushInterval: 10_000 },
      retention: { maxAge: '24h' },
    }),
    TitanHealthModule.forRoot({
      enableMemoryIndicator: true,
      enableEventLoopIndicator: true,
      timeout: 3_000,
      enableCaching: true,
      cacheTtl: 1_000,
    }),
  ],
})
export class AppModule {}
```

Bu yapılandırma, metrik sağlayıcısı oluşturulduğunda yerel süreç toplamayı başlatır. Bellek içi geçmiş yeniden başlatmada kaybolur. Kalıcılık için [metrik depolama](../modules/metrics.mdx#storage-and-commit-boundaries) bölümünde açıklanan SQL bağdaştırıcısını, bağlantıyı ve şemayı sağlayın. `collection.rpc` ve `collection.custom` çalışma zamanı enstrümantasyonunu kontrol etmez.

## Telemetri aktarıcısını bağlama {#wiring-the-telemetry-relay}

```typescript
import { TelemetryRelayService } from '@omnitron-dev/titan-telemetry-relay';

const relay = new TelemetryRelayService({
  role: 'producer',
  nodeId: 'service-node-1',
  buffer: { maxBufferSize: 10_000, flushIntervalMs: 5_000, maxBatchSize: 500 },
  wal: { directory: './data/telemetry-wal', maxSizeBytes: 10 * 1024 * 1024, maxSegments: 7 },
});
relay.setTransport(myAuthenticatedTransport); // application implementation
await relay.start();
relay.emitMetric('jobs_completed_total', 1, { queue: 'default' }, 'my-service');
// After stopping all producers:
await relay.stop();
```

Kararlı bir düğüm kimliği (node ID) ve kalıcı bir dizin kullanın. `record` veriyi başlangıçta belleğe alır; WAL yazma işlemleri flush sırasında gerçekleşir. Bu sınırdan önceki çökmeler, sınırlı tampon düşürmeleri ve WAL segmenti tahliyesi kayıt kaybına yol açabilir. Bu durumlar için `stats()` çıktısını inceleyin. WAL, producer/both rolleri için varsayılan olarak etkindir; `wal: false` ile devre dışı bırakılır. Aktarıcının yerleşik bir Netron aktarımı veya logger/metrics köprüsü yoktur.

## Toplayıcı (aggregator) pod'u {#aggregator-pod}

`TelemetryAggregator.ingest(nodeId, entries)` ve `query(filter)` metotlarını uygulayın, ardından nesneyi `relay.setAggregator(...)` çağrısına verin. Kimliği doğrulanmış bir alıcı işleyici `relay.receive(nodeId, entries)` çağrısı yapar; aktarıcı kendi başına bir port açmaz.

Onaylanan kayıt sayısını yalnızca gerekli kalıcı yazma işlemi tamamlandıktan sonra döndürün. Yeniden denenen yığınlar (batches) kayıtları tekrarlayabilir; bu nedenle kimliği doğrulanmış her üretici için kararlı girdi kimliklerini (entry ID) tekilleştirin. Kısmi onay, yeniden deneme için tüm anlık görüntüyü (snapshot) saklar. Paketlenmiş OTLP, Loki, Tempo veya Prometheus remote-write dışa aktarıcıları yoktur; bu protokolleri kullanmak ayrı bir hedef (sink) uygulaması gerektirir.

## Kodunuzda iz yayılımı {#trace-propagation-in-your-code}

```typescript
import { currentTrace, startSpan, withTrace } from '@omnitron-dev/titan/tracing';

await withTrace(startSpan(), async () => {
  const trace = currentTrace();
  logger.info({ traceId: trace?.traceId, spanId: trace?.spanId }, 'work started');
  await performWork();
});
```

`startSpan` bağlam oluşturur; `withTrace` ise bu bağlamı asenkron işe bağlar. Netron, desteklenen RPC çağrıları boyunca bu bağlamı taşır. Bir logger işlemcisinde `currentTrace()` değerini okumak, kimliklerin tutarlı biçimde eklenmesini sağlayabilir. Bu işlem span süresini ölçmez veya harici bir toplayıcıya iz göndermez.

## Tipik bir enstrümante edilmiş servis {#a-typical-instrumented-service}

Bu sarmalayıcı, bir servis tarafından ölçmek istediği işlemin etrafında çağrılabilir:

```typescript
import type { IMetricsService } from '@omnitron-dev/titan-metrics';

export async function measure<T>(
  metrics: IMetricsService,
  method: string,
  operation: () => Promise<T>,
): Promise<T> {
  const started = performance.now();
  const labels = { app: 'my-service', method };
  try {
    const result = await operation();
    metrics.recordTyped('counter', 'work_completed_total', labels, 1);
    return result;
  } catch (error) {
    metrics.recordTyped('counter', 'work_errors_total', labels, 1);
    throw error;
  } finally {
    metrics.recordTyped('histogram', 'work_duration_seconds', labels,
      (performance.now() - started) / 1000);
  }
}
```

`method` değerlerini sınırlı tutun. `recordTyped` hem kayıt defterine hem de geçmiş kuyruğuna yazar; `await metrics.flush()` kabul edilen gözlemleri geçmiş sorguları için erişilebilir hale getirir. Burada saklanan sayaç gözlemleri artış miktarlarıdır; kayıt defteri ise bunların kümülatif toplamını sunar. `@Metrics` farklı bir yoldur: servisi açıkça bağlayın ve yalnızca kayıt defteri çıktısı bekleyin.

## Modüller arası bağlantı notları {#cross-module-wiring-notes}

| Konu | Sınır |
| --- | --- |
| RPC ölçümü | Açık enstrümantasyon gerekir; `collection.rpc` tarafından otomatik bir işleyici kurulmaz |
| Sağlık probe'ları | `isAlive()` çağrılabilir olduğunda true döndürür; `isReady()` `unhealthy` durumunu reddeder, `degraded` durumunu kabul eder; HTTP yönlendirmesi uygulama kodundadır |
| Metrik metni | `getPrometheusText()` SQL geçmişinden ayrı, isteğe bağlı bir kayıt defteri dışa aktarımıdır |
| Aktarıcı (Relay) | Uygulama yayıcıları (emitters) çağırır veya bir köprü sağlar; otomatik metrik/log/span aboneliği yoktur |
| SQL ve aktarıcı teslimatı | Metrik işleme (commit) ve aktarıcı onayı ayrı işlemlerdir; atomikliğin önemli olduğu yerlerde işlemsel outbox (transactional outbox) kullanın |

## Üretim kontrol listesi {#production-checklist}

- Özel bir gözlemi olağan kaydetme, flush ve sorgulama yolu üzerinden doğrulayın.
- Kuyruk kaybı/hata okumalarını kontrol edin ve seçilen depolama için yeniden başlatma sonrası kurtarmayı kanıtlayın.
- Probe rotalarını ve erişim politikasını gerçek bir istemciden doğrulayın.
- Aktarıcıyı boşaltmadan (drain) önce üreticileri durdurun; bekleyen yazma işlemleri için zaman tanıyın.
- Simüle edilmiş bir kesinti sırasında hedef onayını, yeniden denemeleri ve yinelenen kayıt yönetimini test edin.
- Yalnızca dağıtım gereksinim duyduğunda bir toplayıcı (scraper) veya harici dışa aktarıcı yapılandırın.

## Ayrıca bakınız {#see-also}

- [Loglama / Genel Bakış](../logging/overview.md) ve sayfa bazlı referanslar
- [İzleme](../tracing.md) — tam izleme temel bileşenleri referansı
- [`titan-metrics`](../modules/metrics.mdx) — tam metrik referansı
- [`titan-health`](../modules/health.mdx) — tam sağlık referansı
- [`titan-telemetry-relay`](../modules/telemetry-relay.mdx) — aktarıcı referansı
- [En İyi Uygulamalar / Gözlemlenebilirlik](../best-practices/observability.md)
