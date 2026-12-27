---
sidebar_position: 4
id: "tr/titan/migrations/from-prom-client"
slug: "/tr/docs/titan/migrations/from-prom-client"
title: "prom-client'tan Geçiş"
description: "prom-client yerine titan-metrics kullanımı."
locale: "tr"
canonicalId: "titan/migrations/from-prom-client"
canonicalSha256: "2badd730beea2436"
---

# prom-client'tan Geçiş {#from-prom-client}

Bu kılavuz, hâlihazırda `prom-client` kullanan ve Titan süreç içi ölçümleme (in-process instrumentation) ile zaman serisi depolamasından yararlanmak isteyen uygulamalar içindir. `titan-metrics` kendi kayıt defterine (registry) sahiptir; `prom-client` için bir sarmalayıcı veya API'sinin birebir uyumlu bir uygulaması değildir. Metin dışa aktarımı (text exposition) isteğe bağlıdır. Mevcut bir gösterge panelini değiştirmeden önce metrik adlarını, birimleri, kova (bucket) sınırlarını, etiketleri ve sayaç (counter) semantiğini kontrol edin.

## Bir bakışta {#at-a-glance}

| `prom-client`                             | `titan-metrics`                                |
| ----------------------------------------- | ---------------------------------------------- |
| `new Registry()`                          | `MetricsService` (DI tarafından sağlanan singleton) |
| `new Counter({ name, help, labelNames })` | `metrics.recordTyped('counter', name, labels, 1)` |
| `new Gauge(...)`                          | `metrics.recordTyped('gauge', name, labels, v)` |
| `new Histogram({ buckets })`              | `metrics.recordTyped('histogram', name, labels, v)` |
| `register.metrics()`                      | `metrics.getPrometheusText()`                  |
| `collectDefaultMetrics()`                 | `collection: { process: true }` (farklı metrik seti) |
| Uygulama başına özel kayıt defteri        | Toplayıcı `appName`; özel örnekler üzerinde açık `app` etiketleri |
| (yerleşik depolama yok)                   | Varsayılan olarak bellek; kalıcılık için SQL adaptörü + bağlantı + şema |
| (manuel temizlik)                         | `retention: { maxAge: '7d' }` (otomatik)      |
| (manuel dışa aktarım rotası)              | Uygulama HTTP rotası; Netron RPC farklı bir protokoldür |

## Yan yana somut bir örnek {#a-side-by-side-concrete-example}

Şu anda bir HTTP işleyicisini aşağıdaki gibi ölçümlediğinizi varsayalım:

```typescript
// prom-client
import { Counter, Histogram, register, collectDefaultMetrics }
  from 'prom-client';

collectDefaultMetrics();

const httpRequests = new Counter({
  name: 'http_requests_total',
  help: 'HTTP requests',
  labelNames: ['route', 'status'],
});

const httpDuration = new Histogram({
  name: 'http_request_duration_ms',
  help: 'HTTP latency (ms)',
  labelNames: ['route'],
  buckets:    [5, 25, 100, 500, 2500],
});

app.post('/orders', async (req, res) => {
  const end = httpDuration.startTimer({ route: '/orders' });
  try {
    const order = await orders.create(req.body);
    res.json(order);
    httpRequests.inc({ route: '/orders', status: '200' });
  } catch (e) {
    httpRequests.inc({ route: '/orders', status: '500' });
    throw e;
  } finally { end(); }
});

app.get('/metrics', async (_req, res) => {
  res.type(register.contentType).end(await register.metrics());
});
```

Titan örneği açık bir sayaç kaydeder. Metot süre ölçümü için süresini ölçmek istediğiniz işlemin etrafında `recordTyped('histogram', ...)` kullanın:

```typescript
// titan-metrics
import { Module, Service, Inject } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { TitanMetricsModule, MetricsService, METRICS_SERVICE_TOKEN }
  from '@omnitron-dev/titan-metrics';

@Service('orders@1.0.0')
class OrdersService {
  constructor(
    @Inject(METRICS_SERVICE_TOKEN) private readonly metrics: MetricsService,
  ) {}

  @Public()
  async create(input: CreateOrder) {
    const order = await this.repo.create(input);
    // Custom metrics use recordTyped — there is no counter/histogram
    // option on @Metrics.
    this.metrics.recordTyped('counter', 'orders_processed_total', { app: 'orders-api', status: 'ok' }, 1);
    return order;
  }
}

@Module({
  imports: [
    TitanMetricsModule.forRoot({
      appName:    'orders-api',
      collection: { enabled: true, process: true, system: false },
      storage:    { type: 'memory' },
    }),
  ],
  providers: [OrdersService],
})
class AppModule {}
```

:::note
`@Metrics()` yalnızca örnek `attachMetricsService(instance, service)` aracılığıyla `MetricsService` ile ilişkilendirildiğinde kayıt yapar — `forRoot()` bunu sizin yerinize yapmaz. Zorunlu (imperative) `recordTyped` yolu (enjekte edilen servisi kullanarak) ek bir bağlantı gerektirmeden çalışır.
:::

Ham Prometheus metnine ihtiyacınız varsa:

```typescript
const text = await metrics.getPrometheusText();
// Serve from any HTTP route, or expose via the RPC service.
```

## Adım adım geçiş {#step-by-step-migration}

### 1. Modülü kurun, şimdilik `prom-client`'ı tutun {#1-install-the-module-keep-prom-client-for-now}

```bash
pnpm add @omnitron-dev/titan-metrics
```

`prom-client`'ı henüz kaldırmayın — onu en son çıkaracaksınız.

### 2. Modülü başlatın {#2-boot-the-module}

```typescript
TitanMetricsModule.forRoot({
  appName:    'my-service',
  collection: { enabled: true, process: true, system: false },
  storage:    { type: 'memory' },  // try sqlite/postgres later
})
```

`collection.process: true`, `collectDefaultMetrics()`'in yerini alır — RSS, heap, CPU, çalışma süresi (uptime). (Olay döngüsü gecikmesi — event-loop lag — yerleşik değildir; ihtiyacınız varsa kendiniz bir gauge kaydedin.)

### 3. Metrikleri tek tek taşıyın {#3-migrate-one-metric-at-a-time}

Mevcut her sayaç / gauge / histogram için Titan karşılığını yazın:

```typescript
// Before
const userCreated = new Counter({
  name: 'users_created_total',
  help: 'Users created',
  labelNames: ['source'],
});
userCreated.inc({ source: 'web' });

// After
metrics.recordTyped('counter', 'users_created_total', { app: 'my-service', source: 'web' }, 1);
```

`recordTyped` kurallı (canonical) API'dir — Prometheus kayıt defterini ve geçmiş kuyruğunu tek bir çağrıda güncel tutar. Geçmiş, temizleme/aktarma (flush) sonrasında sorgulanabilir hâle gelir; özel `app` etiketleri açıkça belirtilmelidir. Sayaç geçmişi, kayıt defterinin kümülatif değerini değil, sağlanan gözlemleri içerir.

### 4. Dışa aktarım rotasını taşıyın {#4-migrate-the-exposition-route}

```typescript
// Before
app.get('/metrics', async (_req, res) => {
  res.type(register.contentType).end(await register.metrics());
});

// After (HTTP)
app.get('/metrics', async (_req, res) => {
  res.type('text/plain; version=0.0.4').end(await metrics.getPrometheusText());
});

// After (via Netron RPC — what the Omnitron console reads)
// MetricsRpcService (Netron service name 'OmnitronMetrics') is NOT
// auto-registered by the module — expose it yourself, constructing it
// with the injected MetricsService.
```

### 5. `prom-client`'ı kaldırın {#5-drop-prom-client}

Tüm `Counter` / `Gauge` / `Histogram` kullanımları kaldırıldığında:

```bash
pnpm remove prom-client
```

## Adlandırma kuralları {#naming-conventions}

`prom-client`, `snake_case` kullanır. **`titan-metrics` metrik adlarını normalleştirmez** — `getPrometheusText()`, adı tam olarak kaydettiğiniz biçimde üretir. Prometheus metrik adları yalnızca `[a-zA-Z0-9_:]` karakterlerini içerebilir; bu nedenle `users.created.total` gibi noktalı bir ad olduğu gibi üretilir ve **geçersiz** bir dışa aktarım oluşturur.

Çağrı noktasında `snake_case` kullanın:

| Kaydettiğiniz ad         | Prometheus dışa aktarımı    |
| ------------------------ | --------------------------- |
| `users_created_total`    | `users_created_total`       |
| `http_request_duration`  | `http_request_duration`     |
| `orders_processed_total` | `orders_processed_total`    |

Yerleşik toplayıcılar da bu kurala uyar (`rpc_requests_total`, `heap_used_bytes`, …); özel metriklerinizin sorunsuz taranabilmesi (scrape) için bu biçimi izleyin.

## Etiketler {#labels}

`prom-client` ile aynı tavsiye geçerlidir: etiket kardinalitesini düşük tutun.

- **İyi:** `tier`, `region`, `status`, `route`, `version`.
- **Kötü:** `userId`, `requestId`, `email` — her değer yeni bir zaman serisi oluşturur.

`titan-metrics` yüksek kardinaliteli etiketleri sorunsuzca kabul eder ve depolama arka ucunuz dolar. Disiplin çağrı noktalarında sağlanır.

## Histogramlar {#histograms}

`prom-client`, histogram başına kova (bucket) tanımlamanıza izin verir. `titan-metrics` ise bunun yerine **kayıt defteri genelinde** tek bir kova seti uygular: `recordTyped('histogram', …)` kayıt defterinin yapılandırılmış kovalarına göre kayıt yapar (kayıt defteri özel bir `buckets` dizisiyle oluşturulmadıkça varsayılan bir set kullanılır) — çağrı başına kova argümanı yoktur.

Beş ila on kova genellikle uygundur. Her kova ayrı bir zaman serisidir; bu nedenle aşırı kova tanımlamanın gerçek bir maliyeti vardır.

## Varsayılan metrikler {#default-metrics}

| `prom-client`                       | `titan-metrics`                            |
| ----------------------------------- | ------------------------------------------ |
| `collectDefaultMetrics()`           | `collection: { process: true }`            |
| `collectDefaultMetrics({ register })` | (kayıt defteri modül tarafından yönetilir; geçirilecek bir şey yoktur) |
| heap / RSS / CPU / uptime           | `collection.process` ile dâhil edilir; `collection.interval` (varsayılan 5s) aralığıyla örneklenir. Olay döngüsü gecikmesi / GC / dosya tanımlayıcıları (FD) yerleşik değildir. |

## Kalıcılık — `prom-client`'ın yapmadığı kısım {#persistence--the-bit-prom-client-doesnt-do}

`titan-metrics`, örnekleri sabit 5 saniyelik aralıklarla depolama arka ucuna aktarır (flush). Bu sayede uygulamanızın içinden sorgulama yapabilirsiniz:

```typescript
const series = await metrics.querySeries({
  names:    ['orders_process_ms'],   // array; filter by metric name(s)
  from:     Date.now() - 3_600_000,
  to:       Date.now(),
  interval: '1m',                    // bucket size as a duration string
});
```

Kullanım senaryoları:

- Prometheus olmadan **operatör konsolu**.
- Kendi metriklerini okuyan **otomatik performans düşürme (auto-degradation) mantığı**.
- Uygulamanın sahip olduğu bir Kysely bağlantısı ve şemasıyla `PostgresMetricsStorage` sağlayarak **paylaşılan SQL geçmişi**. `storage.type` bir URL veya otomatik filo replikasyon ayarı değildir.

`'memory'` arka ucu sınırlıdır ve uçucudur. Yine de CPU ve bellek tüketir; halka (ring) sınırı bağımsız kayıt defterinin etiket kardinalitesini sınırlamaz.

## Neler farklı {#whats-different}

- **Ayrı kayıt defteri ve geçmiş.** DI, modül için bir servis sağlar; çağıranlar ayrıca bağımsız `MetricsRegistry` örnekleri de oluşturabilir. `appName`, bir kayıt defteri ad alanı oluşturmaz veya özel örnekleri yeniden etiketlemez.
- **Tür güvenli oluşturucular yerine `recordTyped`.** Daha az ayrıntılıdır ve daha az önceden bildirilmiş nesne gerektirir; ancak etiket kümesinin bildirimle eşleştiğine dair derleme zamanı garantisini kaybedersiniz.
- **`@Metrics()` dekoratörü**, bir Netron metodunu sabit `rpc_requests_total` / `rpc_request_duration_seconds` / `rpc_errors_total` setiyle otomatik olarak ölçümler. Yalnızca isteğe bağlı bir metot etiketi dizesi alır ve `attachMetricsService` gerektirir. Yalnızca kayıt defteri metriklerine yazar, geçmişe yazmaz. `collection.rpc: true` bu dekoratörü veya ara yazılımı (middleware) yüklemez.

## Ayrıca bakınız {#see-also}

- [`titan-metrics`](../modules/metrics.mdx) — tam başvuru kılavuzu
- [En İyi Uygulamalar / Gözlemlenebilirlik](../best-practices/observability.md)
- [`titan-telemetry-relay`](../modules/telemetry-relay.mdx) — çevrimdışı/uç (offline/edge) dağıtımlar için sakla-ve-ilet (store-and-forward) aktarımı
