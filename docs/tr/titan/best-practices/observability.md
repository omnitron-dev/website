---
sidebar_position: 3
id: "tr/titan/best-practices/observability"
slug: "/tr/docs/titan/best-practices/observability"
title: "Gözlemlenebilirlik"
description: "Loglar, metrikler, izler — üç temel bileşen ve her birinin nasıl kullanılacağı."
locale: "tr"
canonicalId: "titan/best-practices/observability"
canonicalSha256: "4383fb4b669e4644"
---

# Gözlemlenebilirlik {#observability}

Üç temel bileşen, üç amaç:

| Bileşen   | Yanıtladığı soru                                           | Olay başına maliyet |
| --------- | ---------------------------------------------------------- | ------------------- |
| Loglar    | "Ne oldu?" — tek bir olay için kesin bağlam                | En yüksek           |
| Metrikler | "Ne kadar, ne sıklıkla?" — birçok olay üzerinden toplamlar | En düşük            |
| İzler     | "İş nasıl aktı?" — olaylar arasındaki ilişki               | Orta                |

Her bileşen, diğerlerinin yanıtlayamadığı bir soruyu yanıtlar. Üçüne de ihtiyacınız vardır.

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

- Örnekleme olmadan sıkı döngüler içinde log yazmayın.
- Gizli bilgileri loglamayın (`RedactionProcessor` kullanın).
- Boyutu sınırlandırılmamış nesneleri loglamayın — megabaytlarca uzunluğa ulaşırlar.

→ Bkz. [Loglama](../logging/overview.md).

## Metrikler {#metrics}

Grafiğini çizmek, üzerinde uyarı oluşturmak veya toplu olarak sorgulamak
istediğiniz her nicelik için.

```typescript
metrics.recordTyped('histogram', 'order_processing_ms', { tier: order.tier }, durationMs);
metrics.recordTyped('counter', 'order_created_total', { source: 'web' }, 1);
metrics.recordTyped('gauge', 'cache_size', {}, this.cache.size);
```

Üç metrik türü:

- **Counter** — tekdüze olarak artar. Olayların toplam sayısı.
- **Gauge** — belirli bir andaki değer. Mevcut boyut, aktif bağlantı sayısı.
- **Histogram** — değerlerin dağılımı. Gecikmeler, boyutlar.

Kardinalite önemlidir: etiket değerlerinin her benzersiz kombinasyonu
ayrı bir zaman serisi oluşturur. `tier=basic|pro|enterprise` uygundur
(3 seri); `userId=…` uygun değildir (milyonlarca seri).

→ Bkz. [titan-metrics](../modules/metrics).

## İzler {#traces}

Yavaşlığa veya hataya hangi servise yapılan hangi çağrının neden olduğunu
bulmak için. İstek başına bir iz (trace), alt işlemler için span'ler.

```typescript
import { startSpan, withTrace } from '@omnitron-dev/titan/tracing';

// startSpan(parent?) returns a child TraceContext; withTrace installs
// it for the duration of the work. The propagation layer carries the
// context — span timing/attributes/export belong to a telemetry layer
// (the relay module or an OTel sink) on top.
const span = startSpan();
return await withTrace(span, () => this.fetch());
```

Her fonksiyon çağrısı için span oluşturmayın. Şunlar için span oluşturun:

- Gelen RPC / HTTP çağrıları (giriş katmanı ara yazılımınızda
  `extractTraceparent(req.headers)` + `withTrace` bağlantısını kurun —
  Netron, `v0.4.48` sürümünde `traceparent` başlığını otomatik olarak çıkarmaz).
- Giden HTTP / DB / RPC çağrıları (`formatTraceparent(currentTrace())`
  değerini açıkça enjekte edin).
- Başarısız olabilecek uzun iş birimleri.

→ Bkz. [İzleme](../tracing.md).

## Neler ölçümlenmeli {#what-to-instrument}

Kanonik bir servis şunları dışa aktarır:

| Sinyal                                         | Tür       | Neden                                |
| ---------------------------------------------- | --------- | ------------------------------------ |
| `rpc_requests_total{method,status}`            | Counter   | İş hacmi, hata oranı                 |
| `rpc_request_duration_seconds{method}`         | Histogram | Gecikme dağılımı                     |
| `db.query.duration_ms{table}`                  | Histogram | Veritabanı kuyruk gecikmesi          |
| `outbound.duration_ms{provider}`               | Histogram | Üçüncü taraf performansı             |
| `cache.hit_rate{cache}`                        | Gauge     | Önbellek etkinliği                   |
| `app.active_connections{transport}`            | Gauge     | Kaynak kullanımı                     |
| `lifecycle.boot_ms`                            | Histogram | Başlatma SLA'sı                      |

`rpc_requests_total` / `rpc_request_duration_seconds` çifti,
`@omnitron-dev/titan-metrics` paketindeki `@TrackMetrics` dekoratörüyle
işaretlenmiş metotlar için `titan-metrics` tarafından üretilir
(dekoratörsüz RPC metotları için otomatik olarak üretilmez; Prometheus
geleneğine uygun olarak sürelerin **saniye** cinsinden olduğuna dikkat
edin). Geri kalanlar, servis bazında bağlayacağınız sinyaller için örnek
adlardır. Özel metrikler alana özgü nicelikler içindir.

## Uyarı politikası {#alerting-policy}

Şunlar için uyarı oluşturun:

- **Hata oranı** — `rpc_requests_total{status=error}` değerinin
  `rpc_requests_total` değerine oranı eşiği aşarsa.
- **Gecikme** — `rpc_request_duration_seconds` p99 > SLO.
- **Kaynak tükenmesi** — bağlantı havuzu doluysa, kuyruk derinliği yüksekse.
- **Sağlık durumu** — hazırlık (readiness) durumunun `unhealthy` olarak değişmesi.

Şunlar için uyarı oluşturmayın:

- Tekil log satırları (logları uyarı için değil, inceleme için kullanın).
- Hata olmayan sayaç hızı değişiklikleri (bilgi düzeyindeki değişiklikler
  kimseyi uyandırmamalıdır).
- Kozmetik sapmalar (%5'lik bir gecikme artışı normal gürültüdür).

## Korelasyon {#correlation}

Üç bileşen paylaşılan tanımlayıcılar aracılığıyla birbirine bağlanır:

- **`traceId`** — tek bir iz içindeki her log satırında ve her span'de
  aynıdır.
- **`service` / `method`** — metriklerde etiket, loglarda alan olarak yer alır.
- **`userId` / `requestId`** — loglarda alan ve span özniteliği olarak yer alır.

Pratikte: panonuzdaki (metrik) yavaş bir isteğin bir `traceId` değeri
vardır; zamanın nerede harcandığını görmek için izi (span'leri) çekin;
her span'de ne olduğunu görmek için `traceId` ile logları sorgulayın.

## Anti-pattern'ler {#anti-patterns}

- **Tek bileşen.** Tek başına loglar: toplulaştırılamaz. Tek başına metrikler:
  derinlemesine incelenemez. Tek başına izler: nicelendirilemez. Üçünü birden kullanın.
- **Metrik yerine log kullanmak.** `grep error /var/log/app.log` sayımı
  yavaş, kırılgan ve kayıplıdır. Bir sayaç üretin; sayaç üzerinden uyarı verin.
- **Log yerine metrik kullanmak.** `userId` etiketine sahip bir metrik,
  metrik arka ucunu patlatan yüksek kardinaliteli bir zaman serisidir.
  Kullanıcı bazlı veriler için logları kullanın.
- **Örnekleme olmadan izleme.** Her span toplayıcıya ulaşır; bunun
  maliyeti gerçektir. Büyük ölçekte örnekleme yapın (bunu relay halleder).
