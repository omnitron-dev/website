---
sidebar_position: 3
id: "tr/titan/best-practices/observability"
slug: "/tr/docs/titan/best-practices/observability"
title: "Gözlemlenebilirlik"
description: "Loglar, metrikler, izler — üç temel sütun ve her birinin nasıl kullanılacağı."
locale: "tr"
canonicalId: "titan/best-practices/observability"
canonicalSha256: "3aaf409da85e542b"
---

# Gözlemlenebilirlik {#observability}

Üç temel sütun, üç amaç:

| Sütun     | Yanıtladığı soru                                            | Olay başına maliyet |
| --------- | ----------------------------------------------------------- | ------------------- |
| Loglar    | "Ne oldu?" — tek bir olay için tam bağlam                   | En yüksek           |
| Metrikler | "Ne kadar, ne sıklıkla?" — birçok olay üzerindeki toplamlar | En düşük            |
| İzler     | "İş nasıl aktı?" — olaylar arasındaki ilişki                | Orta                |

Her sütun, diğerlerinin yanıtlayamadığı bir soruyu yanıtlar. Üçüne de ihtiyacınız var.

## Loglar {#logs}

Bir gün incelemeniz gerekebilecek her olay için. Yapılandırılmış,
bağlamsal ve uygun seviyede.

```typescript
this.logger.info({
  orderId:  order.id,
  userId:   order.userId,
  amount:   order.total,
  currency: order.currency,
}, 'order created');
```

Yapmayın:

- Örnekleme olmadan sıkı döngülerde log yazmayın.
- Gizli bilgileri loglamayın (bir `RedactionProcessor` kullanın).
- Boyutu sınırlandırılmamış nesneleri loglamayın — megabaytlarca uzunluğa ulaşabilirler.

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

- **Counter (Sayaç)** — monoton olarak artar. Olayların toplam sayısı.
- **Gauge (Gösterge)** — anlık değer. Mevcut boyut, mevcut bağlantılar.
- **Histogram** — değerlerin dağılımı. Gecikmeler, boyutlar.

Kardinalite önemlidir: etiket değerlerinin her benzersiz kombinasyonu
ayrı bir zaman serisi oluşturur. `tier=basic|pro|enterprise` uygundur
(3 seri); `userId=…` uygun değildir (milyonlarca seri).

→ Bkz. [titan-metrics](../modules/metrics).

## İzler {#traces}

Yavaşlığa veya hataya hangi servise yapılan hangi çağrının yol açtığını
bulmak için. İstek başına bir iz (trace), alt işlemler için aralıklar (span).

```typescript
import { startSpan, withTrace } from '@omnitron-dev/titan/tracing';

// startSpan(parent?) returns a child TraceContext; withTrace installs
// it for the duration of the work. The propagation layer carries the
// context — span timing/attributes/export belong to a telemetry layer
// (the relay module or an OTel sink) on top.
const span = startSpan();
return await withTrace(span, () => this.fetch());
```

Her fonksiyon çağrısı için span oluşturmayın. Span oluşturun:

- Gelen RPC çağrıları için (Netron bunu otomatik olarak yapar).
- Giden HTTP / DB çağrıları için (sizin sorumluluğunuz).
- Başarısız olabilecek uzun iş birimleri için.

→ Bkz. [İzleme](../tracing.md).

## Neleri ölçümlemeli {#what-to-instrument}

Standart bir servis şunları dışa aktarır:

| Sinyal                                         | Tür       | Neden                              |
| ---------------------------------------------- | --------- | ---------------------------------- |
| `rpc_requests_total{method,status}`            | Counter   | İş hacmi, hata oranı               |
| `rpc_request_duration_seconds{method}`         | Histogram | Gecikme dağılımı                   |
| `db.query.duration_ms{table}`                  | Histogram | Veritabanı kuyruk gecikmesi        |
| `outbound.duration_ms{provider}`               | Histogram | Üçüncü taraf performansı           |
| `cache.hit_rate{cache}`                        | Gauge     | Önbellek etkinliği                 |
| `app.active_connections{transport}`            | Gauge     | Kaynak kullanımı                   |
| `lifecycle.boot_ms`                            | Histogram | Başlatma SLA'sı                    |

`rpc_requests_total` / `rpc_request_duration_seconds` çifti
`titan-metrics` tarafından otomatik olarak üretilir (not: Prometheus
kuralına uygun olarak süreler **saniye** cinsindendir). Geri kalanlar,
servis başına bağladığınız sinyaller için örnek adlardır. Özel metrikler
alana özgü nicelikler içindir.

## Uyarı politikası {#alerting-policy}

Şunlar için uyarı oluşturun:

- **Hata oranı** — `rpc_requests_total{status=error}` değerinin
  `rpc_requests_total` değerine bölümü eşiği aştığında.
- **Gecikme** — `rpc_request_duration_seconds` p99 > SLO olduğunda.
- **Kaynak tükenmesi** — bağlantı havuzu dolduğunda, kuyruk derinliği yüksek olduğunda.
- **Sağlık** — hazırlık durumu (readiness) `unhealthy` durumuna geçtiğinde.

Şunlar için uyarı oluşturmayın:

- Tekil log satırları (logları uyarı için değil, inceleme için kullanın).
- Hata olmayan sayaç hızı değişiklikleri (bilgi düzeyindeki değişiklikler
  kimseyi çağırmamalıdır).
- Kozmetik sapmalar (%5'lik bir gecikme artışı normal gürültüdür).

## Korelasyon {#correlation}

Üç sütun, paylaşılan tanımlayıcılar aracılığıyla ilişkilendirilir:

- **`traceId`** — tek bir izdeki her log satırında ve her span'de aynıdır.
- **`service` / `method`** — metriklerde etiketler, loglarda alanlar.
- **`userId` / `requestId`** — loglarda alanlar ve span öznitelikleri.

Pratikte: panonuzdaki (metrik) yavaş bir isteğin bir `traceId`'si vardır;
zamanın nerede harcandığını görmek için izi (span'leri) çekin; her
span'de ne olduğunu görmek için `traceId`'ye göre logları çekin.

## Anti-pattern'ler {#anti-patterns}

- **Tek sütun.** Yalnızca loglar: toplulaştırma yapılamaz. Yalnızca
  metrikler: inceleme yapılamaz. Yalnızca izler: nicelik belirlenemez.
  Üçünü de kullanın.
- **Metrik olarak loglar.** `grep error /var/log/app.log` saymak
  yavaştır, kırılgandır ve veri kaybına açıktır. Bir sayaç yayınlayın;
  sayaç üzerinden uyarı verin.
- **Log olarak metrikler.** `userId` etiketine sahip bir metrik, metrik
  arka ucunu patlatan yüksek kardinaliteli bir zaman serisidir.
  Kullanıcı başına veriler için logları kullanın.
- **Örnekleme olmadan izleme.** Her span toplayıcıya (collector) ulaşır;
  maliyeti gerçektir. Büyük ölçekte örnekleme yapın (bunu relay
  halleder).
