---
sidebar_position: 3
id: "tr/titan/best-practices/observability"
slug: "/tr/docs/titan/best-practices/observability"
title: "Gözlemlenebilirlik"
description: "Loglar, metrikler, izler — üç temel sütun ve her birinin nasıl kullanılacağı."
locale: "tr"
canonicalId: "titan/best-practices/observability"
canonicalSha256: "505af4955782612e"
---

# Gözlemlenebilirlik {#observability}

Üç temel sütun, üç amaç:

| Sütun     | Yanıtladığı soru                                              | Olay başına maliyet |
| --------- | ------------------------------------------------------------- | ------------------- |
| Loglar    | "Ne oldu?" — tek bir olay için kesin bağlam                   | En yüksek           |
| Metrikler | "Ne kadar, ne sıklıkla?" — birçok olay üzerinden toplamlar    | En düşük            |
| İzler     | "İş nasıl aktı?" — olaylar arasındaki ilişki                  | Orta                |

Her sütun, diğerlerinin yanıtlayamadığı bir soruyu yanıtlar. Üçüne de ihtiyacınız vardır.

## Loglar {#logs}

Bir gün incelemeniz gerekebilecek her olay için. Yapılandırılmış,
bağlamsal ve düzeye uygun.

```typescript
this.logger.info({
  orderId:  order.id,
  userId:   order.userId,
  amount:   order.total,
  currency: order.currency,
}, 'order created');
```

Yapmayın:

- Örnekleme olmadan sıkı döngüler içinde log yazmayın.
- Gizli bilgileri loglamayın (bir `RedactionProcessor` kullanın).
- Boyutu sınırlandırılmamış nesneleri loglamayın — megabaytlarca uzunluğa ulaşırlar.

→ Bkz. [Loglama](../logging/overview.md).

## Metrikler {#metrics}

Grafiğini çizmek, uyarı tanımlamak veya toplu olarak sorgulamak
istediğiniz her nicelik için.

```typescript
metrics.histogram('order.processing.ms', { tier: order.tier }, durationMs);
metrics.counter('order.created.total', { source: 'web' }, 1);
metrics.gauge('cache.size', {}, this.cache.size);
```

Üç metrik türü:

- **Counter** — monoton olarak artan değer. Olayların toplam sayısı.
- **Gauge** — anlık değer. Mevcut boyut, aktif bağlantılar.
- **Histogram** — değerlerin dağılımı. Gecikmeler, boyutlar.

Kardinalite önemlidir: etiket değerlerinin her benzersiz kombinasyonu
ayrı bir zaman serisi oluşturur. `tier=basic|pro|enterprise` uygundur
(3 seri); `userId=…` uygun değildir (milyonlarca seri).

→ Bkz. [titan-metrics](../modules/metrics).

## İzler {#traces}

Yavaşlığa veya hataya hangi servise yapılan hangi çağrının neden
olduğunu bulmak için. İstek başına bir iz, alt işlemler için span'lar.

```typescript
import { startSpan, withTrace } from '@omnitron-dev/titan/tracing';

// startSpan(parent?) returns a child TraceContext; withTrace installs
// it for the duration of the work. The propagation layer carries the
// context — span timing/attributes/export belong to a telemetry layer
// (the relay module or an OTel sink) on top.
const span = startSpan();
return await withTrace(span, () => this.fetch());
```

Her fonksiyon çağrısını span içine almayın. Şunları span içine alın:

- Gelen RPC / HTTP çağrıları (giriş katmanı ara yazılımınızda
  `extractTraceparent(req.headers)` + `withTrace` bağlantısını kurun — Netron,
  `v0.4.48` sürümünde `traceparent` başlığını otomatik olarak çıkarmaz).
- Giden HTTP / DB / RPC çağrıları (`formatTraceparent(currentTrace())`
  çağrısını açıkça enjekte edin).
- Başarısız olabilecek uzun iş birimleri.

→ Bkz. [İzleme](../tracing.md).

## Neleri ölçümlemeli {#what-to-instrument}

Standart bir servis şunları dışa aktarır:

| Sinyal                                         | Tür       | Neden                              |
| ---------------------------------------------- | --------- | ---------------------------------- |
| `rpc_requests_total{method,status}`            | Counter   | İşlem hacmi, hata oranı            |
| `rpc_request_duration_seconds{method}`         | Histogram | Gecikme dağılımı                   |
| `db.query.duration_ms{table}`                  | Histogram | Veritabanı kuyruk gecikmesi        |
| `outbound.duration_ms{provider}`               | Histogram | Üçüncü taraf performansı           |
| `cache.hit_rate{cache}`                        | Gauge     | Önbellek etkinliği                 |
| `app.active_connections{transport}`            | Gauge     | Kaynak kullanımı                   |
| `lifecycle.boot_ms`                            | Histogram | Başlatma SLA'sı                    |

`rpc_requests_total` / `rpc_request_duration_seconds` çifti `titan-metrics`
tarafından otomatik olarak üretilir (not: Prometheus geleneğine uygun olarak
süreler **saniye** cinsindendir). Geri kalanlar, servis başına bağladığınız
sinyaller için örnek adlardır. Özel metrikler ise alana özgü nicelikler içindir.

## Uyarı politikası {#alerting-policy}

Şunlar için uyarı oluşturun:

- **Hata oranı** — `rpc_requests_total{status=error}` değerinin
  `rpc_requests_total` değerine oranı eşiği aştığında.
- **Gecikme** — `rpc_request_duration_seconds` p99 > SLO.
- **Kaynak tükenmesi** — bağlantı havuzu dolduğunda, kuyruk derinliği yükseldiğinde.
- **Sağlık** — hazırlık (readiness) durumu `unhealthy` değerine geçtiğinde.

Şunlar için uyarı oluşturmayın:

- Tekil log satırları (logları uyarı için değil, inceleme için kullanın).
- Hata olmayan sayaç hızı değişiklikleri (bilgi düzeyindeki değişiklikler
  kimseye çağrı düşürmemelidir).
- Kozmetik sapmalar (%5'lik bir gecikme artışı normal gürültüdür).

## Korelasyon {#correlation}

Üç sütun, paylaşılan tanımlayıcılar üzerinden ilişkilendirilir:

- **`traceId`** — tek bir izdeki her log satırında ve her span'da aynıdır.
- **`service` / `method`** — metriklerde etiket, loglarda alan olarak yer alır.
- **`userId` / `requestId`** — loglarda alan ve span öznitelikleri olarak yer alır.

Pratikte: panonuzdaki (metrik) yavaş bir isteğin bir `traceId` değeri vardır;
zamanın nerede harcandığını görmek için izi (span'ları) çekin; her span'da
ne olduğunu görmek için `traceId` ile logları çekin.

## Anti-desenler {#anti-patterns}

- **Tek sütun.** Yalnızca loglar: toplulaştırma yapılamaz. Yalnızca metrikler:
  kök neden incelenemez. Yalnızca izler: nicelik ölçülemez. Üçünü birden kullanın.
- **Metrik yerine loglar.** `grep error /var/log/app.log` sayımı yavaş,
  kırılgan ve kayıplıdır. Bir sayaç üretin; uyarıyı sayaç üzerinden verin.
- **Log yerine metrikler.** `userId` etiketine sahip bir metrik, metrik
  arka ucunu patlatan yüksek kardinaliteli bir zaman serisidir. Kullanıcı
  bazlı veriler için logları kullanın.
- **Örnekleme olmadan izleme.** Her span toplayıcıya gider; maliyeti
  gerçektir. Büyük ölçekte örnekleme yapın (bunu aktarıcı yönetir).
